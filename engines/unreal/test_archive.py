"""Run with Python 3, g++ and zlib development headers. No Unreal SDK required."""
import io
import pathlib
import subprocess
import tempfile
import zipfile

root = pathlib.Path(__file__).resolve().parent
header = next(root.glob("*/Source/*/Private/TempleArchive.h"))
with tempfile.TemporaryDirectory(dir=root) as directory:
    exe = pathlib.Path(directory) / "probe"
    subprocess.run(["g++", "-std=c++17", "-Wall", "-Wextra", "-Werror", "-x", "c++",
                    "-I", str(header.parent), "-", "-lz", "-o", str(exe)], check=True,
                   input=b"""
#include "TempleArchive.h"
#include <iostream>
int main() {
    std::vector<unsigned char> b(std::istreambuf_iterator<char>(std::cin), {});
    return TempleArchive::Extract(b.data(), b.size(), [](auto&, auto&){return true;}) ? 0 : 1;
}
""")

    def build(name="data/test.json", content=b"some data", mode=0o100644, count=0):
        out = io.BytesIO()
        with zipfile.ZipFile(out, "w") as z:
            z.writestr("manifest.json", "{}")
            entry = zipfile.ZipInfo(name)
            entry.external_attr = mode << 16
            z.writestr(entry, content, zipfile.ZIP_DEFLATED)
            for index in range(count):
                z.writestr(str(index), "x")
        return out.getvalue()

    def verify(data, valid=False):
        assert subprocess.run([str(exe)], input=data).returncode == int(not valid)

    verify(build(), True)
    for path in ["../oops", "a/../../b", "/abs", "C:/abs", "data\\test", "MANIFEST.json", "con.txt"]:
        verify(build(path))
    verify(build(mode=0o120777))
    verify(build(content=b"0" * 1000000))
    verify(build(count=511))
    verify(build()[:-1])
    verify(build().replace(b"{}", b"[]"))
    print("Archive checks passed")
