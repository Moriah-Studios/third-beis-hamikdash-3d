#include "TemplePackDownloader.h"
#include "TemplePackData.h"
#include "Async/Async.h"
#include "HttpModule.h"
#include "Interfaces/IHttpResponse.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "HAL/FileManager.h"
THIRD_PARTY_INCLUDES_START
#include <openssl/sha.h>
#include "TempleArchive.h"
THIRD_PARTY_INCLUDES_END

void UTemplePackDownloader::Cancel()
{
    ++Generation;
    if (Request)
    {
        auto Old = MoveTemp(Request);
        Old->OnRequestProgress64().Unbind();
        Old->OnProcessRequestComplete().Unbind();
        Old->CancelRequest();
    }
}
void UTemplePackDownloader::BeginDestroy()
{
    Cancel();
    Super::BeginDestroy();
}
void UTemplePackDownloader::Download(FString ReleaseTag)
{
    Cancel();
    if (ReleaseTag.IsEmpty() || ReleaseTag.Len() > 80 || ReleaseTag.Contains(TEXT("..")) ||
        !ReleaseTag.StartsWith(TEXT("v")))
    {
        OnCompleted.Broadcast(false, TEXT("Invalid tag"));
        return;
    }
    for (TCHAR C : ReleaseTag)
        if (!FChar::IsAlnum(C) && C != '-' && C != '.' && C != '_')
        {
            OnCompleted.Broadcast(false, TEXT("Invalid tag"));
            return;
        }
    Tag = ReleaseTag;
    Fetch(true, {});
}
void UTemplePackDownloader::Fetch(bool Hd, FString Expected)
{
    FString Url = FString::Printf(TEXT("https://github.com/Moriah-Studios/third-beis-hamikdash-3d/releases/download/%s/"
                                       "third-beis-hamikdash-engine-pack-%s-%s.zip"),
                                  *Tag, *Tag, Hd ? TEXT("desktop-hd") : TEXT("meshopt"));
    if (Expected.IsEmpty())
        Url += TEXT(".sha256");
    auto Http = FHttpModule::Get().CreateRequest();
    Request = Http;
    Http->SetURL(Url);
    Http->SetVerb(TEXT("GET"));
    const uint32 Token = Generation;
    const uint64 Limit = Expected.IsEmpty() ? 4096ull : 512ull * 1024ull * 1024ull;
    Http->OnRequestProgress64().BindWeakLambda(this, [this, Limit](FHttpRequestPtr R, uint64, uint64 Bytes) {
        if (Request != R)
            return;
        if (Bytes > Limit)
        {
            Cancel();
            OnCompleted.Broadcast(false, TEXT("Download limit exceeded"));
            return;
        }
        OnProgress.Broadcast(static_cast<int64>(Bytes));
    });
    Http->OnProcessRequestComplete().BindWeakLambda(this, [this, Hd, Expected, Token, Limit](
                                                              FHttpRequestPtr R, FHttpResponsePtr Reply, bool Ok) {
        if (Request != R)
            return;
        Request.Reset();
        if (Hd && Reply && Reply->GetResponseCode() == 404)
        {
            Fetch(false, {});
            return;
        }
        if (!Ok || !Reply || Reply->GetResponseCode() != 200 || uint64(Reply->GetContent().Num()) > Limit)
        {
            OnCompleted.Broadcast(false, TEXT("Release request failed"));
            return;
        }
        if (Expected.IsEmpty())
        {
            FString Sum = Reply->GetContentAsString().TrimStartAndEnd();
            bool Valid = Sum.Len() >= 64 && (Sum.Len() == 64 || FChar::IsWhitespace(Sum[64]));
            Sum = Sum.Left(64);
            for (TCHAR C : Sum)
                Valid &= FChar::IsHexDigit(C);
            if (!Valid)
            {
                OnCompleted.Broadcast(false, TEXT("Invalid SHA-256 sidecar"));
                return;
            }
            Fetch(Hd, Sum);
            return;
        }
        TWeakObjectPtr<UTemplePackDownloader> Weak(this);
        FString Root = FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir() / TEXT("TemplePacks") /
                                                         FGuid::NewGuid().ToString());
        Async(EAsyncExecution::ThreadPool, [Weak, Reply, Expected, Root, Token]() {
            auto &Bytes = Reply->GetContent();
            uint8 Digest[32];
            SHA256(Bytes.GetData(), Bytes.Num(), Digest);
            FString Error = TEXT("Checksum or archive validation failed");
            bool Created = BytesToHex(Digest, 32).Equals(Expected, ESearchCase::IgnoreCase) &&
                           !IFileManager::Get().DirectoryExists(*Root) &&
                           IFileManager::Get().MakeDirectory(*Root, true);
            bool Success =
                Created && TempleArchive::Extract(
                               Bytes.GetData(), Bytes.Num(),
                               [&](const std::string &Name, const std::vector<unsigned char> &Content) {
                                   FString P = Root / UTF8_TO_TCHAR(Name.c_str());
                                   return IFileManager::Get().MakeDirectory(*FPaths::GetPath(P), true) &&
                                          FFileHelper::SaveArrayToFile(
                                              TArrayView<const uint8>(Content.data(), int32(Content.size())), *P);
                               });
            if (Success)
            {
                FTempleData Data;
                Success = Data.Read(Root, Error);
            }
            AsyncTask(ENamedThreads::GameThread, [Weak, Token, Success, Created, Root, Error]() {
                bool Live = Weak.IsValid() && Weak->Generation == Token;
                if (Created && (!Success || !Live))
                    IFileManager::Get().DeleteDirectory(*Root, false, true);
                if (Live)
                    Weak->OnCompleted.Broadcast(Success, Success ? Root : Error);
            });
        });
    });
    if (!Http->ProcessRequest() && Request == Http)
    {
        Request.Reset();
        OnCompleted.Broadcast(false, TEXT("Unable to start request"));
    }
}
