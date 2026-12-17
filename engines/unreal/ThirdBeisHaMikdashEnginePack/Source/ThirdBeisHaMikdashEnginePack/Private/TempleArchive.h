#pragma once
#include <cstdint>
#include <string>
#include <vector>
#include <set>
#include <algorithm>
#include <cstring>
#include <zlib.h>

// Release archives use classic single-disk ZIP with stored or raw DEFLATE entries.
namespace TempleArchive
{
template <class Write> bool Extract(const unsigned char *Data, size_t Size, Write Save)
{
    if (Size < 22 || Size > 512ull * 1024 * 1024)
        return false;
    auto Word = [&](size_t I) -> uint32_t { return Data[I] | uint32_t(Data[I + 1]) << 8; };
    auto Dword = [&](size_t I) { return Word(I) | (Word(I + 2) << 16); };
    const size_t End = Size - 22;
    if (Dword(End) != 0x06054b50 || Dword(End + 4) || Word(End + 20) || Word(End + 8) != Word(End + 10) ||
        Word(End + 10) > 512)
        return false;
    const size_t Central = Dword(End + 16);
    if (Central + Dword(End + 12) != End)
        return false;
    size_t Pos = Central, Total = 0;
    std::set<std::string> Seen;
    for (unsigned I = 0; I < Word(End + 10); ++I)
    {
        if (Pos + 46 > End || Dword(Pos) != 0x02014b50 || Word(Pos + 34))
            return false;
        const size_t Local = Dword(Pos + 42), Len = Word(Pos + 28), Packed = Dword(Pos + 20),
                     Raw = Dword(Pos + 24);
        const unsigned Attr = Dword(Pos + 38), Type = (Attr >> 16) & 0170000, Method = Word(Pos + 10);
        if ((Attr & 0x400) || (Type && Type != 0100000 && Type != 0040000) || (Word(Pos + 8) & ~0x806u) ||
            (Method != 0 && Method != 8))
            return false;
        if (!Len || Len > 240 || Pos + 46 + Len > End || Local + 30 + Len > Central ||
            Dword(Local) != 0x04034b50 || Word(Local + 26) != Len || Word(Local + 6) != Word(Pos + 8) ||
            Word(Local + 8) != Method || Dword(Local + 14) != Dword(Pos + 16) || Dword(Local + 18) != Packed ||
            Dword(Local + 22) != Raw || std::memcmp(Data + Local + 30, Data + Pos + 46, Len))
            return false;
        std::string Name(reinterpret_cast<const char *>(Data + Pos + 46), Len), Key = Name;
        for (char &C : Key)
        {
            if (C >= 'A' && C <= 'Z')
                C += 32;
            if (!(C >= 'a' && C <= 'z') && !(C >= '0' && C <= '9') && C != '/' && C != '-' && C != '_' && C != '.')
                return false;
        }
        if (!Seen.insert(Key).second || Key.front() == '/' || Key.front() == '.' || Key.find("..") != Key.npos ||
            Key.find("/.") != Key.npos || Key.find("./") != Key.npos || Key.find("//") != Key.npos ||
            Key.back() == '.')
            return false;
        for (size_t Start = 0; Start < Key.size();)
        {
            auto Slash = Key.find('/', Start);
            auto Part = Key.substr(Start, Slash - Start);
            Part.resize(Part.find('.') == Part.npos ? Part.size() : Part.find('.'));
            if (Part == "nul" || Part == "con" || Part == "prn" || Part == "aux" ||
                (Part.size() == 4 && (Part.substr(0, 3) == "com" || Part.substr(0, 3) == "lpt")))
                return false;
            if (Slash == Key.npos)
                break;
            Start = Slash + 1;
        }
        const size_t Offset = Local + 30 + Len + Word(Local + 28);
        if (Offset + Packed > Central || Raw > 256ull * 1024 * 1024 || (Total += Raw) > 1024ull * 1024 * 1024 ||
            Raw > 100 * Packed)
            return false;
        auto Crc = Dword(Pos + 16);
        Pos += 46 + Len + Word(Pos + 30) + Word(Pos + 32);
        if (Name.back() == '/')
        {
            if (Raw || Packed)
                return false;
            continue;
        }
        if (Type == 0040000 || !Raw)
            return false;
        std::vector<unsigned char> Buffer(Raw);
        if (Method == 0)
        {
            if (Raw != Packed)
                return false;
            std::memcpy(Buffer.data(), Data + Offset, Raw);
        }
        else
        {
            z_stream Stream{};
            Stream.next_in = const_cast<unsigned char *>(Data + Offset);
            Stream.avail_in = static_cast<uInt>(Packed);
            Stream.next_out = Buffer.data();
            Stream.avail_out = static_cast<uInt>(Raw);
            if (inflateInit2(&Stream, -MAX_WBITS) != Z_OK)
                return false;
            int Result = inflate(&Stream, Z_FINISH);
            inflateEnd(&Stream);
            if (Result != Z_STREAM_END || Stream.total_out != Raw || Stream.total_in != Packed)
                return false;
        }
        if (crc32(0, Buffer.data(), static_cast<uInt>(Raw)) != Crc || !Save(Name, Buffer))
            return false;
    }
    return Pos == End && Seen.count("manifest.json");
}
} // namespace TempleArchive
