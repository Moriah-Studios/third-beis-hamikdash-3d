#include "TempleAccountClient.h"
#include "TempleJson.h"
#include "Dom/JsonObject.h"
#include "Dom/JsonValue.h"
#include "GenericPlatform/GenericPlatformHttp.h"
#include "HAL/FileManager.h"
#include "HAL/PlatformProcess.h"
#include "HttpModule.h"
#include "Interfaces/IHttpRequest.h"
#include "Interfaces/IHttpResponse.h"
#include "Misc/Base64.h"
#include "Misc/DateTime.h"
#include "Misc/FileHelper.h"
#include "Misc/Guid.h"
#include "Misc/Paths.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "Serialization/JsonWriter.h"

#if PLATFORM_LINUX || PLATFORM_MAC
#include <fcntl.h>
#include <sys/stat.h>
#include <unistd.h>
#endif

namespace
{
constexpr const TCHAR *NativeClientOrigin = TEXT("app://mikdash");
constexpr const TCHAR *NativeGoogleRedirectUri = TEXT("https://mikdash.app/auth/native/done");

FString Base64UrlEncode(const uint8 *Data, int32 Len)
{
    FString Encoded = FBase64::Encode(Data, Len);
    Encoded.ReplaceInline(TEXT("+"), TEXT("-"));
    Encoded.ReplaceInline(TEXT("/"), TEXT("_"));
    while (Encoded.EndsWith(TEXT("=")))
        Encoded.LeftChopInline(1);
    return Encoded;
}

FString RandomBase64Url32()
{
    uint8 Bytes[32];
    bool bGotOsRandom = false;
#if PLATFORM_LINUX || PLATFORM_MAC
    const int Fd = open("/dev/urandom", O_RDONLY);
    if (Fd >= 0)
    {
        bGotOsRandom = read(Fd, Bytes, sizeof(Bytes)) == static_cast<ssize_t>(sizeof(Bytes));
        close(Fd);
    }
#endif
    if (!bGotOsRandom)
    {
        const FGuid G0 = FGuid::NewGuid();
        const FGuid G1 = FGuid::NewGuid();
        FMemory::Memcpy(Bytes, &G0, 16);
        FMemory::Memcpy(Bytes + 16, &G1, 16);
    }
    return Base64UrlEncode(Bytes, 32);
}

// Self-contained RFC 6234 SHA-256 for RFC 7636 PKCE S256 challenge (zero external header dependency).
void ComputeSha256(const uint8 *Data, size_t Len, uint8 Out[32])
{
    static constexpr uint32 K[64] = {
        0x428a2f98u, 0x71374491u, 0xb5c0fbcfu, 0xe9b5dba5u, 0x3956c25bu, 0x59f111f1u, 0x923f82a4u, 0xab1c5ed5u,
        0xd807aa98u, 0x12835b01u, 0x243185beu, 0x550c7dc3u, 0x72be5d74u, 0x80deb1feu, 0x9bdc06a7u, 0xc19bf174u,
        0xe49b69c1u, 0xefbe4786u, 0x0fc19dc6u, 0x240ca1ccu, 0x2de92c6fu, 0x4a7484aau, 0x5cb0a9dcu, 0x76f988dau,
        0x983e5152u, 0xa831c66du, 0xb00327c8u, 0xbf597fc7u, 0xc6e00bf3u, 0xd5a79147u, 0x06ca6351u, 0x14292967u,
        0x27b70a85u, 0x2e1b2138u, 0x4d2c6dfcu, 0x53380d13u, 0x650a7354u, 0x766a0abbu, 0x81c2c92eu, 0x92722c85u,
        0xa2bfe8a1u, 0xa81a664bu, 0xc24b8b70u, 0xc76c51a3u, 0xd192e819u, 0xd6990624u, 0xf40e3585u, 0x106aa070u,
        0x19a4c116u, 0x1e376c08u, 0x2748774cu, 0x34b0bcb5u, 0x391c0cb3u, 0x4ed8aa4au, 0x5b9cca4fu, 0x682e6ff3u,
        0x748f82eeu, 0x78a5636fu, 0x84c87814u, 0x8cc70208u, 0x90befffau, 0xa4506cebu, 0xbef9a3f7u, 0xc67178f2u
    };
    auto RotR = [](uint32 X, uint32 N) -> uint32 { return (X >> N) | (X << (32u - N)); };
    uint32 H[8] = {
        0x6a09e667u, 0xbb67ae85u, 0x3c6ef372u, 0xa54ff53au,
        0x510e527fu, 0x9b05688cu, 0x1f83d9abu, 0x5be0cd19u
    };
    const uint64 BitLen = static_cast<uint64>(Len) * 8ull;
    const size_t PaddedLen = ((Len + 9 + 63) / 64) * 64;
    TArray<uint8> Buf;
    Buf.SetNumZeroed(static_cast<int32>(PaddedLen));
    if (Len > 0)
        FMemory::Memcpy(Buf.GetData(), Data, Len);
    Buf[Len] = 0x80;
    for (int32 I = 0; I < 8; ++I)
        Buf[PaddedLen - 1 - I] = static_cast<uint8>((BitLen >> (I * 8)) & 0xffu);

    for (size_t Offset = 0; Offset < PaddedLen; Offset += 64)
    {
        uint32 W[64];
        for (int32 I = 0; I < 16; ++I)
        {
            const uint8 *P = Buf.GetData() + Offset + I * 4;
            W[I] = (uint32(P[0]) << 24) | (uint32(P[1]) << 16) | (uint32(P[2]) << 8) | uint32(P[3]);
        }
        for (int32 I = 16; I < 64; ++I)
        {
            const uint32 S0 = RotR(W[I - 15], 7) ^ RotR(W[I - 15], 18) ^ (W[I - 15] >> 3);
            const uint32 S1 = RotR(W[I - 2], 17) ^ RotR(W[I - 2], 19) ^ (W[I - 2] >> 10);
            W[I] = W[I - 16] + S0 + W[I - 7] + S1;
        }
        uint32 A = H[0], B = H[1], C = H[2], D = H[3], E = H[4], F = H[5], G = H[6], HH = H[7];
        for (int32 I = 0; I < 64; ++I)
        {
            const uint32 S1 = RotR(E, 6) ^ RotR(E, 11) ^ RotR(E, 25);
            const uint32 Ch = (E & F) ^ ((~E) & G);
            const uint32 T1 = HH + S1 + Ch + K[I] + W[I];
            const uint32 S0 = RotR(A, 2) ^ RotR(A, 13) ^ RotR(A, 22);
            const uint32 Maj = (A & B) ^ (A & C) ^ (B & C);
            const uint32 T2 = S0 + Maj;
            HH = G; G = F; F = E; E = D + T1; D = C; C = B; B = A; A = T1 + T2;
        }
        H[0] += A; H[1] += B; H[2] += C; H[3] += D;
        H[4] += E; H[5] += F; H[6] += G; H[7] += HH;
    }
    for (int32 I = 0; I < 8; ++I)
    {
        Out[I * 4 + 0] = static_cast<uint8>((H[I] >> 24) & 0xffu);
        Out[I * 4 + 1] = static_cast<uint8>((H[I] >> 16) & 0xffu);
        Out[I * 4 + 2] = static_cast<uint8>((H[I] >> 8) & 0xffu);
        Out[I * 4 + 3] = static_cast<uint8>(H[I] & 0xffu);
    }
}

FString QueryParamFromUrl(const FString &Url, const FString &Key)
{
    int32 QIdx = INDEX_NONE;
    if (!Url.FindChar(TEXT('?'), QIdx))
        return FString();
    FString Query = Url.Mid(QIdx + 1);
    int32 HashIdx = INDEX_NONE;
    if (Query.FindChar(TEXT('#'), HashIdx))
        Query = Query.Left(HashIdx);
    TArray<FString> Pairs;
    Query.ParseIntoArray(Pairs, TEXT("&"), true);
    for (const FString &Pair : Pairs)
    {
        FString K, V;
        if (Pair.Split(TEXT("="), &K, &V) && K == Key)
            return FGenericPlatformHttp::UrlDecode(V);
    }
    return FString();
}

FString SerializeJsonObject(const TSharedPtr<FJsonObject> &Obj)
{
    FString Out;
    if (!Obj.IsValid())
        return Out;
    auto Writer = TJsonWriterFactory<>::Create(&Out);
    FJsonSerializer::Serialize(Obj.ToSharedRef(), Writer);
    return Out;
}

TSharedPtr<FJsonObject> ParseJsonObject(const FString &Raw)
{
    TSharedPtr<FJsonObject> Obj;
    auto Reader = TJsonReaderFactory<>::Create(Raw);
    if (FJsonSerializer::Deserialize(Reader, Obj) && Obj.IsValid())
        return Obj;
    return nullptr;
}

void AddUniqueStrings(TArray<FString> &Dest, const TArray<TSharedPtr<FJsonValue>> *Arr)
{
    if (!Arr)
        return;
    for (const auto &Item : *Arr)
    {
        FString Val;
        if (Item.IsValid() && Item->TryGetString(Val) && !Val.IsEmpty())
            Dest.AddUnique(Val);
    }
}

TArray<TSharedPtr<FJsonValue>> ToJsonStringArray(const TArray<FString> &Items)
{
    TArray<TSharedPtr<FJsonValue>> Out;
    Out.Reserve(Items.Num());
    for (const FString &S : Items)
        Out.Add(MakeShared<FJsonValueString>(S));
    return Out;
}

bool ParseBookmark(const TSharedPtr<FJsonObject> &Obj, FTempleCloudBookmark &Out)
{
    if (!Obj.IsValid())
        return false;
    Out = FTempleCloudBookmark();
    Obj->TryGetStringField(TEXT("id"), Out.Id);
    Obj->TryGetStringField(TEXT("kind"), Out.Kind);
    Obj->TryGetStringField(TEXT("title"), Out.Title);
    Obj->TryGetStringField(TEXT("note"), Out.Note);
    Obj->TryGetStringField(TEXT("eraId"), Out.EraId);
    Obj->TryGetStringField(TEXT("sourceId"), Out.SourceId);
    Obj->TryGetStringField(TEXT("updatedAt"), Out.UpdatedAt);

    const TSharedPtr<FJsonObject> *PayloadPtr = nullptr;
    if (Obj->TryGetObjectField(TEXT("payload"), PayloadPtr) && PayloadPtr && PayloadPtr->IsValid())
    {
        const TSharedPtr<FJsonObject> &Payload = *PayloadPtr;
        const TSharedPtr<FJsonObject> *CamPtr = nullptr;
        if (Payload->TryGetObjectField(TEXT("cameraAmos"), CamPtr) && CamPtr && CamPtr->IsValid())
        {
            const TArray<TSharedPtr<FJsonValue>> *PosArr = nullptr;
            const TArray<TSharedPtr<FJsonValue>> *TgtArr = nullptr;
            if ((*CamPtr)->TryGetArrayField(TEXT("pos"), PosArr) && PosArr && PosArr->Num() == 3 &&
                (*CamPtr)->TryGetArrayField(TEXT("target"), TgtArr) && TgtArr && TgtArr->Num() == 3)
            {
                Out.PosAmos = FVector((*PosArr)[0]->AsNumber(), (*PosArr)[1]->AsNumber(), (*PosArr)[2]->AsNumber());
                Out.TargetAmos = FVector((*TgtArr)[0]->AsNumber(), (*TgtArr)[1]->AsNumber(), (*TgtArr)[2]->AsNumber());
                double FovVal = 55.;
                if ((*CamPtr)->TryGetNumberField(TEXT("fov"), FovVal))
                    Out.Fov = static_cast<float>(FMath::Clamp(FovVal, 15., 110.));
                Out.bHasCamera = true;
            }
        }
        double HourVal = 12.;
        if (Payload->TryGetNumberField(TEXT("solarHour"), HourVal))
        {
            Out.SolarHour = static_cast<float>(FMath::Clamp(HourVal, 0., 24.));
            Out.bHasSolarHour = true;
        }
        const TSharedPtr<FJsonObject> *OverlaysPtr = nullptr;
        if (Payload->TryGetObjectField(TEXT("overlays"), OverlaysPtr) && OverlaysPtr && OverlaysPtr->IsValid())
            (*OverlaysPtr)->TryGetBoolField(TEXT("sanctuaryCutaway"), Out.bCutaway);
        const TSharedPtr<FJsonObject> *ShittahPtr = nullptr;
        if (Payload->TryGetObjectField(TEXT("shittah"), ShittahPtr) && ShittahPtr && ShittahPtr->IsValid())
        {
            for (const auto &Entry : (*ShittahPtr)->Values)
            {
                FString Val;
                if (Entry.Value.IsValid() && Entry.Value->TryGetString(Val))
                    Out.ShittahOptions.Add(Temple::JsonKey(Entry.Key), Val);
            }
        }
    }
    return !Out.Id.IsEmpty();
}

bool ParsePreset(const TSharedPtr<FJsonObject> &Obj, FTempleCloudPreset &Out)
{
    if (!Obj.IsValid())
        return false;
    Out = FTempleCloudPreset();
    Obj->TryGetStringField(TEXT("id"), Out.Id);
    Obj->TryGetStringField(TEXT("name"), Out.Name);
    Obj->TryGetStringField(TEXT("note"), Out.Note);
    Obj->TryGetStringField(TEXT("updatedAt"), Out.UpdatedAt);
    const TSharedPtr<FJsonObject> *OptPtr = nullptr;
    if (Obj->TryGetObjectField(TEXT("options"), OptPtr) && OptPtr && OptPtr->IsValid())
    {
        for (const auto &Entry : (*OptPtr)->Values)
        {
            FString Val;
            if (Entry.Value.IsValid() && Entry.Value->TryGetString(Val))
                Out.Options.Add(Temple::JsonKey(Entry.Key), Val);
        }
    }
    return !Out.Id.IsEmpty();
}
} // namespace

FString UTempleAccountClient::SessionFilePath() const
{
    return FPaths::ProjectSavedDir() / TEXT("TempleAccount/session.json");
}

void UTempleAccountClient::LoadStoredSession()
{
    FString Raw;
    if (!FFileHelper::LoadFileToString(Raw, *SessionFilePath()))
        return;
    if (auto Obj = ParseJsonObject(Raw))
    {
        Obj->TryGetStringField(TEXT("token"), BearerToken);
        const TSharedPtr<FJsonObject> *PassportObj = nullptr;
        if (Obj->TryGetObjectField(TEXT("passport"), PassportObj) && PassportObj)
            MergeRemotePassport(*PassportObj);
    }
}

void UTempleAccountClient::SaveStoredSession() const
{
    const FString Path = SessionFilePath();
    IFileManager::Get().MakeDirectory(*FPaths::GetPath(Path), true);
    auto Root = MakeShared<FJsonObject>();
    if (!BearerToken.IsEmpty())
        Root->SetStringField(TEXT("token"), BearerToken);
    Root->SetObjectField(TEXT("passport"), SerializePassport());
    FFileHelper::SaveStringToFile(SerializeJsonObject(Root), *Path, FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM);
#if PLATFORM_LINUX || PLATFORM_MAC
    chmod(TCHAR_TO_UTF8(*Path), S_IRUSR | S_IWUSR);
#endif
}

void UTempleAccountClient::ClearStoredSession()
{
    BearerToken.Reset();
    SaveStoredSession();
}

void UTempleAccountClient::ClearUserData()
{
    bSignedIn = false;
    bBusy = false;
    bSyncing = false;
    bHasFreshRemotePrefs = false;
    User = FTempleAccountUser();
    Bookmarks.Reset();
    Presets.Reset();
    LastSyncedAt.Reset();
}

void UTempleAccountClient::Initialize(FString InApiBaseUrl)
{
    ApiBaseUrl = InApiBaseUrl.TrimStartAndEnd();
    while (ApiBaseUrl.EndsWith(TEXT("/")))
        ApiBaseUrl.LeftChopInline(1);
    if (ApiBaseUrl.IsEmpty())
        ApiBaseUrl = TEXT("https://mikdash.app");
    LoadStoredSession();
    if (!BearerToken.IsEmpty())
        ProbeSession(true);
    Notify();
}

void UTempleAccountClient::CancelPending()
{
    for (auto &Req : ActiveRequests)
        if (Req.IsValid())
            Req->CancelRequest();
    ActiveRequests.Reset();
}

void UTempleAccountClient::SendJson(const FString &Method, const FString &Path, const TSharedPtr<FJsonObject> &Body,
    TFunction<void(bool, int32, TSharedPtr<FJsonObject>, const FString &)> Callback)
{
    auto Req = FHttpModule::Get().CreateRequest();
    Req->SetURL(ApiBaseUrl + Path);
    Req->SetVerb(Method);
    Req->SetHeader(TEXT("Origin"), NativeClientOrigin);
    Req->SetHeader(TEXT("X-Mikdash-Native"), TEXT("1"));
    Req->SetHeader(TEXT("Accept"), TEXT("application/json"));
    if (!BearerToken.IsEmpty())
        Req->SetHeader(TEXT("Authorization"), TEXT("Bearer ") + BearerToken);
    if (Body.IsValid())
    {
        Req->SetHeader(TEXT("Content-Type"), TEXT("application/json"));
        Req->SetContentAsString(SerializeJsonObject(Body));
    }
    ActiveRequests.Add(Req);
    TWeakObjectPtr<UTempleAccountClient> Weak(this);
    Req->OnProcessRequestComplete().BindLambda(
        [Weak, Callback = MoveTemp(Callback)](FHttpRequestPtr Request, FHttpResponsePtr Response, bool bConnected) {
            if (!Weak.IsValid())
                return;
            auto Self = Weak.Get();
            Self->ActiveRequests.Remove(Request);
            if (!bConnected || !Response.IsValid())
            {
                Callback(false, 0, nullptr, TEXT("network_error"));
                return;
            }
            const int32 Code = Response->GetResponseCode();
            auto Json = ParseJsonObject(Response->GetContentAsString());
            bool bBodyOk = true;
            if (Json.IsValid())
                Json->TryGetBoolField(TEXT("ok"), bBodyOk);
            if (Code < 200 || Code >= 300 || !bBodyOk)
            {
                FString Err = FString::Printf(TEXT("http_%d"), Code);
                if (Json.IsValid())
                    Json->TryGetStringField(TEXT("error"), Err);
                Callback(false, Code, Json, Err);
                return;
            }
            // Capture renewed Bearer token when server rotates or issues a native session token.
            FString NewToken;
            if (Json.IsValid() && Json->TryGetStringField(TEXT("token"), NewToken) && !NewToken.IsEmpty())
            {
                Self->BearerToken = NewToken;
                Self->SaveStoredSession();
            }
            Callback(true, Code, Json, FString());
        });
    Req->ProcessRequest();
}

void UTempleAccountClient::ProbeSession(bool bApplyRemotePrefs)
{
    bBusy = true;
    LastError.Reset();
    Notify();
    TWeakObjectPtr<UTempleAccountClient> Weak(this);
    SendJson(TEXT("GET"), TEXT("/auth/me"), nullptr,
        [Weak, bApplyRemotePrefs](bool bOk, int32, TSharedPtr<FJsonObject> Json, const FString &Err) {
            if (!Weak.IsValid())
                return;
            auto Self = Weak.Get();
            Self->bBusy = false;
            if (!bOk || !Json.IsValid())
            {
                Self->LastError = Err;
                Self->Notify();
                return;
            }
            bool bIsSignedIn = false;
            Json->TryGetBoolField(TEXT("signedIn"), bIsSignedIn);
            const TSharedPtr<FJsonObject> *UserPtr = nullptr;
            if (!bIsSignedIn || !Json->TryGetObjectField(TEXT("user"), UserPtr) || !UserPtr || !UserPtr->IsValid())
            {
                Self->ClearStoredSession();
                Self->ClearUserData();
                Self->Notify();
                return;
            }
            Self->bSignedIn = true;
            (*UserPtr)->TryGetStringField(TEXT("sub"), Self->User.Sub);
            (*UserPtr)->TryGetStringField(TEXT("email"), Self->User.Email);
            (*UserPtr)->TryGetStringField(TEXT("name"), Self->User.Name);
            Json->TryGetBoolField(TEXT("emailVerified"), Self->User.bEmailVerified);
            Self->LastError.Reset();
            Self->Notify();
            Self->RefreshCloudData(bApplyRemotePrefs);
        });
}

void UTempleAccountClient::Login(FString Email, FString Password)
{
    Email = Email.TrimStartAndEnd();
    if (Email.IsEmpty() || Password.IsEmpty())
    {
        LastError = TEXT("missing_credentials");
        Notify();
        return;
    }
    bBusy = true;
    LastError.Reset();
    StatusMessage.Reset();
    Notify();
    auto Body = MakeShared<FJsonObject>();
    Body->SetStringField(TEXT("email"), Email);
    Body->SetStringField(TEXT("password"), Password);
    TWeakObjectPtr<UTempleAccountClient> Weak(this);
    SendJson(TEXT("POST"), TEXT("/auth/login"), Body,
        [Weak](bool bOk, int32, TSharedPtr<FJsonObject>, const FString &Err) {
            if (!Weak.IsValid())
                return;
            auto Self = Weak.Get();
            if (!bOk)
            {
                Self->bBusy = false;
                Self->LastError = Err;
                Self->Notify();
                return;
            }
            Self->ProbeSession(true);
        });
}

void UTempleAccountClient::Register(FString Email, FString Password, FString DisplayName, bool bEmailConsent)
{
    Email = Email.TrimStartAndEnd();
    DisplayName = DisplayName.TrimStartAndEnd();
    if (Email.IsEmpty() || Password.Len() < 8)
    {
        LastError = Password.Len() < 8 ? TEXT("password_too_short") : TEXT("missing_credentials");
        Notify();
        return;
    }
    bBusy = true;
    LastError.Reset();
    StatusMessage.Reset();
    Notify();
    auto Body = MakeShared<FJsonObject>();
    Body->SetStringField(TEXT("email"), Email);
    Body->SetStringField(TEXT("password"), Password);
    Body->SetStringField(TEXT("name"), DisplayName.IsEmpty() ? Email.Left(Email.Find(TEXT("@"))) : DisplayName);
    Body->SetBoolField(TEXT("emailConsent"), bEmailConsent);
    TWeakObjectPtr<UTempleAccountClient> Weak(this);
    SendJson(TEXT("POST"), TEXT("/auth/register"), Body,
        [Weak](bool bOk, int32, TSharedPtr<FJsonObject>, const FString &Err) {
            if (!Weak.IsValid())
                return;
            auto Self = Weak.Get();
            if (!bOk)
            {
                Self->bBusy = false;
                Self->LastError = Err;
                Self->Notify();
                return;
            }
            Self->ProbeSession(false);
        });
}

void UTempleAccountClient::StartGoogleSignIn()
{
    PendingGoogleState = RandomBase64Url32();
    PendingGoogleVerifier = RandomBase64Url32();
    FTCHARToUTF8 VerifierUtf8(*PendingGoogleVerifier);
    uint8 Digest[32];
    ComputeSha256(reinterpret_cast<const uint8 *>(VerifierUtf8.Get()), static_cast<size_t>(VerifierUtf8.Length()), Digest);
    const FString Challenge = Base64UrlEncode(Digest, 32);

    const FString Url = FString::Printf(
        TEXT("%s/auth/native/start?state=%s&code_challenge=%s&code_challenge_method=S256&redirect_uri=%s&email_consent=1"),
        *ApiBaseUrl,
        *FGenericPlatformHttp::UrlEncode(PendingGoogleState),
        *FGenericPlatformHttp::UrlEncode(Challenge),
        *FGenericPlatformHttp::UrlEncode(NativeGoogleRedirectUri));

    bGoogleAuthPending = true;
    LastError.Reset();
    StatusMessage.Reset();
    FString LaunchErr;
    FPlatformProcess::LaunchURL(*Url, nullptr, &LaunchErr);
    if (!LaunchErr.IsEmpty())
        LastError = TEXT("browser_launch_failed");
    Notify();
}

void UTempleAccountClient::CancelGoogleSignIn()
{
    bGoogleAuthPending = false;
    PendingGoogleState.Reset();
    PendingGoogleVerifier.Reset();
    LastError.Reset();
    Notify();
}

void UTempleAccountClient::CompleteGoogleSignIn(FString CallbackUrlOrCode)
{
    CallbackUrlOrCode = CallbackUrlOrCode.TrimStartAndEnd();
    if (!bGoogleAuthPending || PendingGoogleVerifier.IsEmpty())
    {
        LastError = TEXT("google_not_started");
        Notify();
        return;
    }
    if (CallbackUrlOrCode.IsEmpty())
    {
        LastError = TEXT("missing_google_code");
        Notify();
        return;
    }

    FString Code;
    if (CallbackUrlOrCode.Contains(TEXT("?")))
    {
        const FString UrlError = QueryParamFromUrl(CallbackUrlOrCode, TEXT("error"));
        if (!UrlError.IsEmpty())
        {
            bGoogleAuthPending = false;
            PendingGoogleState.Reset();
            PendingGoogleVerifier.Reset();
            LastError = UrlError;
            Notify();
            return;
        }
        const FString UrlState = QueryParamFromUrl(CallbackUrlOrCode, TEXT("state"));
        if (!UrlState.IsEmpty() && UrlState != PendingGoogleState)
        {
            LastError = TEXT("oauth_state_mismatch");
            Notify();
            return;
        }
        Code = QueryParamFromUrl(CallbackUrlOrCode, TEXT("code"));
    }
    else
    {
        Code = CallbackUrlOrCode;
    }

    if (Code.Len() != 43)
    {
        LastError = TEXT("invalid_google_code");
        Notify();
        return;
    }

    const FString Verifier = PendingGoogleVerifier;
    bBusy = true;
    LastError.Reset();
    Notify();

    auto Body = MakeShared<FJsonObject>();
    Body->SetStringField(TEXT("code"), Code);
    Body->SetStringField(TEXT("code_verifier"), Verifier);
    Body->SetStringField(TEXT("redirect_uri"), NativeGoogleRedirectUri);

    TWeakObjectPtr<UTempleAccountClient> Weak(this);
    SendJson(TEXT("POST"), TEXT("/auth/native/token"), Body,
        [Weak](bool bOk, int32, TSharedPtr<FJsonObject>, const FString &Err) {
            if (!Weak.IsValid())
                return;
            auto Self = Weak.Get();
            Self->bGoogleAuthPending = false;
            Self->PendingGoogleState.Reset();
            Self->PendingGoogleVerifier.Reset();
            if (!bOk)
            {
                Self->bBusy = false;
                Self->LastError = Err;
                Self->Notify();
                return;
            }
            Self->ProbeSession(true);
        });
}

void UTempleAccountClient::Logout(bool bAllSessions)
{
    if (!bSignedIn && BearerToken.IsEmpty())
        return;
    bBusy = true;
    Notify();
    auto Body = MakeShared<FJsonObject>();
    Body->SetBoolField(TEXT("allSessions"), bAllSessions);
    TWeakObjectPtr<UTempleAccountClient> Weak(this);
    SendJson(TEXT("POST"), TEXT("/auth/logout"), Body,
        [Weak](bool, int32, TSharedPtr<FJsonObject>, const FString &) {
            if (!Weak.IsValid())
                return;
            auto Self = Weak.Get();
            Self->ClearStoredSession();
            Self->ClearUserData();
            Self->LastError.Reset();
            Self->StatusMessage.Reset();
            Self->Notify();
        });
}

void UTempleAccountClient::RefreshCloudData(bool bApplyRemotePrefs)
{
    if (!bSignedIn)
        return;
    FetchState(bApplyRemotePrefs);
    FetchBookmarks();
    FetchPresets();
}

void UTempleAccountClient::FetchState(bool bApplyRemotePrefs)
{
    bSyncing = true;
    Notify();
    TWeakObjectPtr<UTempleAccountClient> Weak(this);
    SendJson(TEXT("GET"), TEXT("/api/account/state"), nullptr,
        [Weak, bApplyRemotePrefs](bool bOk, int32, TSharedPtr<FJsonObject> Json, const FString &Err) {
            if (!Weak.IsValid())
                return;
            auto Self = Weak.Get();
            Self->bSyncing = false;
            if (!bOk || !Json.IsValid())
            {
                Self->LastError = Err;
                Self->Notify();
                return;
            }
            const TSharedPtr<FJsonObject> *PassportPtr = nullptr;
            if (Json->TryGetObjectField(TEXT("passport"), PassportPtr) && PassportPtr)
                Self->MergeRemotePassport(*PassportPtr);
            Json->TryGetStringField(TEXT("passportUpdatedAt"), Self->LastSyncedAt);
            if (Self->LastSyncedAt.IsEmpty())
                Self->LastSyncedAt = FDateTime::UtcNow().ToIso8601();

            const TSharedPtr<FJsonObject> *PrefsPtr = nullptr;
            if (bApplyRemotePrefs && Json->TryGetObjectField(TEXT("prefs"), PrefsPtr) && PrefsPtr && PrefsPtr->IsValid())
            {
                (*PrefsPtr)->TryGetStringField(TEXT("lang"), Self->RemoteLang);
                (*PrefsPtr)->TryGetStringField(TEXT("amahStandard"), Self->RemoteAmahStandard);
                (*PrefsPtr)->TryGetStringField(TEXT("realismMode"), Self->RemoteRealismMode);
                Self->bHasFreshRemotePrefs = !Self->RemoteLang.IsEmpty() || !Self->RemoteAmahStandard.IsEmpty() || !Self->RemoteRealismMode.IsEmpty();
            }
            Self->SaveStoredSession();
            Self->LastError.Reset();
            Self->Notify();
        });
}

void UTempleAccountClient::FetchBookmarks()
{
    TWeakObjectPtr<UTempleAccountClient> Weak(this);
    SendJson(TEXT("GET"), TEXT("/api/bookmarks"), nullptr,
        [Weak](bool bOk, int32, TSharedPtr<FJsonObject> Json, const FString &) {
            if (!Weak.IsValid() || !bOk || !Json.IsValid())
                return;
            auto Self = Weak.Get();
            const TArray<TSharedPtr<FJsonValue>> *Arr = nullptr;
            if (!Json->TryGetArrayField(TEXT("bookmarks"), Arr) || !Arr)
                return;
            Self->Bookmarks.Reset();
            for (const auto &Item : *Arr)
            {
                FTempleCloudBookmark Bm;
                if (Item.IsValid() && Item->Type == EJson::Object && ParseBookmark(Item->AsObject(), Bm))
                    Self->Bookmarks.Add(MoveTemp(Bm));
            }
            Self->Notify();
        });
}

void UTempleAccountClient::FetchPresets()
{
    TWeakObjectPtr<UTempleAccountClient> Weak(this);
    SendJson(TEXT("GET"), TEXT("/api/shittah-presets"), nullptr,
        [Weak](bool bOk, int32, TSharedPtr<FJsonObject> Json, const FString &) {
            if (!Weak.IsValid() || !bOk || !Json.IsValid())
                return;
            auto Self = Weak.Get();
            const TArray<TSharedPtr<FJsonValue>> *Arr = nullptr;
            if (!Json->TryGetArrayField(TEXT("presets"), Arr) || !Arr)
                return;
            Self->Presets.Reset();
            for (const auto &Item : *Arr)
            {
                FTempleCloudPreset Preset;
                if (Item.IsValid() && Item->Type == EJson::Object && ParsePreset(Item->AsObject(), Preset))
                    Self->Presets.Add(MoveTemp(Preset));
            }
            Self->Notify();
        });
}

void UTempleAccountClient::SyncStateNow(FString LangCode, FString AmahStandard, FString RealismMode)
{
    if (!bSignedIn)
        return;
    bSyncing = true;
    Notify();
    auto Body = MakeShared<FJsonObject>();
    Body->SetObjectField(TEXT("passport"), SerializePassport());
    if (!LangCode.IsEmpty() || !AmahStandard.IsEmpty() || !RealismMode.IsEmpty())
    {
        auto Prefs = MakeShared<FJsonObject>();
        if (!LangCode.IsEmpty())
            Prefs->SetStringField(TEXT("lang"), LangCode);
        if (!AmahStandard.IsEmpty())
            Prefs->SetStringField(TEXT("amahStandard"), AmahStandard);
        if (!RealismMode.IsEmpty())
            Prefs->SetStringField(TEXT("realismMode"), RealismMode);
        Body->SetObjectField(TEXT("prefs"), Prefs);
    }
    TWeakObjectPtr<UTempleAccountClient> Weak(this);
    SendJson(TEXT("PUT"), TEXT("/api/account/state"), Body,
        [Weak](bool bOk, int32, TSharedPtr<FJsonObject> Json, const FString &Err) {
            if (!Weak.IsValid())
                return;
            auto Self = Weak.Get();
            Self->bSyncing = false;
            if (!bOk)
            {
                Self->LastError = Err;
                Self->Notify();
                return;
            }
            if (Json.IsValid())
            {
                const TSharedPtr<FJsonObject> *PassportPtr = nullptr;
                if (Json->TryGetObjectField(TEXT("passport"), PassportPtr) && PassportPtr)
                    Self->MergeRemotePassport(*PassportPtr);
                Json->TryGetStringField(TEXT("passportUpdatedAt"), Self->LastSyncedAt);
            }
            if (Self->LastSyncedAt.IsEmpty())
                Self->LastSyncedAt = FDateTime::UtcNow().ToIso8601();
            Self->SaveStoredSession();
            Self->LastError.Reset();
            Self->Notify();
        });
}

void UTempleAccountClient::RecordProgress(FString Category, FString ItemId)
{
    if (ItemId.IsEmpty())
        return;
    bool bChanged = false;
    auto Add = [&](TArray<FString> &List) {
        if (!List.Contains(ItemId))
        {
            List.Add(ItemId);
            bChanged = true;
        }
    };
    if (Category == "era") Add(Passport.ErasVisited);
    else if (Category == "kli") Add(Passport.KeilimInspected);
    else if (Category == "story") Add(Passport.StoriesWatched);
    else if (Category == "play") Add(Passport.PlaythroughsCompleted);
    else if (Category == "shittah") Add(Passport.ShittosExplored);
    else if (Category == "source") Add(Passport.SourcesRead);

    if (bChanged)
    {
        SaveStoredSession();
        if (bSignedIn && !bSyncing)
            SyncStateNow();
    }
}

void UTempleAccountClient::SaveViewBookmark(FString Title, FString EraId, FVector PosAmos, FVector TargetAmos, float Fov,
    float SolarHour, bool bCutaway, const TMap<FString, FString> &Shittah)
{
    if (!bSignedIn)
        return;
    bBusy = true;
    Notify();
    auto Body = MakeShared<FJsonObject>();
    Body->SetStringField(TEXT("kind"), TEXT("view"));
    Body->SetStringField(TEXT("title"), Title.TrimStartAndEnd().IsEmpty() ? EraId : Title.TrimStartAndEnd());
    Body->SetStringField(TEXT("note"), TEXT(""));
    Body->SetStringField(TEXT("eraId"), EraId);
    Body->SetStringField(TEXT("sourceId"), TEXT(""));

    auto Payload = MakeShared<FJsonObject>();
    auto Cam = MakeShared<FJsonObject>();
    Cam->SetArrayField(TEXT("pos"), {
        MakeShared<FJsonValueNumber>(PosAmos.X),
        MakeShared<FJsonValueNumber>(PosAmos.Y),
        MakeShared<FJsonValueNumber>(PosAmos.Z)
    });
    Cam->SetArrayField(TEXT("target"), {
        MakeShared<FJsonValueNumber>(TargetAmos.X),
        MakeShared<FJsonValueNumber>(TargetAmos.Y),
        MakeShared<FJsonValueNumber>(TargetAmos.Z)
    });
    Cam->SetNumberField(TEXT("fov"), Fov);
    Payload->SetObjectField(TEXT("cameraAmos"), Cam);
    Payload->SetNumberField(TEXT("solarHour"), SolarHour);

    auto Overlays = MakeShared<FJsonObject>();
    Overlays->SetBoolField(TEXT("sanctuaryCutaway"), bCutaway);
    Payload->SetObjectField(TEXT("overlays"), Overlays);

    auto ShittahObj = MakeShared<FJsonObject>();
    for (const auto &Pair : Shittah)
        ShittahObj->SetStringField(Pair.Key, Pair.Value);
    Payload->SetObjectField(TEXT("shittah"), ShittahObj);
    Body->SetObjectField(TEXT("payload"), Payload);

    TWeakObjectPtr<UTempleAccountClient> Weak(this);
    SendJson(TEXT("POST"), TEXT("/api/bookmarks"), Body,
        [Weak](bool bOk, int32, TSharedPtr<FJsonObject> Json, const FString &Err) {
            if (!Weak.IsValid())
                return;
            auto Self = Weak.Get();
            Self->bBusy = false;
            if (!bOk)
            {
                Self->LastError = Err;
                Self->Notify();
                return;
            }
            const TSharedPtr<FJsonObject> *BmPtr = nullptr;
            FTempleCloudBookmark Bm;
            if (Json.IsValid() && Json->TryGetObjectField(TEXT("bookmark"), BmPtr) && BmPtr && ParseBookmark(*BmPtr, Bm))
            {
                Self->Bookmarks.RemoveAll([&](const FTempleCloudBookmark &B) { return B.Id == Bm.Id; });
                Self->Bookmarks.Insert(MoveTemp(Bm), 0);
            }
            Self->LastError.Reset();
            Self->Notify();
        });
}

void UTempleAccountClient::DeleteBookmark(FString BookmarkId)
{
    if (!bSignedIn || BookmarkId.IsEmpty())
        return;
    TWeakObjectPtr<UTempleAccountClient> Weak(this);
    SendJson(TEXT("DELETE"), TEXT("/api/bookmarks/") + BookmarkId, nullptr,
        [Weak, BookmarkId](bool bOk, int32, TSharedPtr<FJsonObject>, const FString &Err) {
            if (!Weak.IsValid())
                return;
            auto Self = Weak.Get();
            if (!bOk)
            {
                Self->LastError = Err;
                Self->Notify();
                return;
            }
            Self->Bookmarks.RemoveAll([&](const FTempleCloudBookmark &B) { return B.Id == BookmarkId; });
            Self->Notify();
        });
}

void UTempleAccountClient::SaveShittahPreset(FString Name, const TMap<FString, FString> &Options)
{
    if (!bSignedIn)
        return;
    bBusy = true;
    Notify();
    auto Body = MakeShared<FJsonObject>();
    Body->SetStringField(TEXT("name"), Name.TrimStartAndEnd().IsEmpty() ? TEXT("Unreal Preset") : Name.TrimStartAndEnd());
    Body->SetStringField(TEXT("note"), TEXT(""));
    auto OptObj = MakeShared<FJsonObject>();
    for (const auto &Pair : Options)
        OptObj->SetStringField(Pair.Key, Pair.Value);
    Body->SetObjectField(TEXT("options"), OptObj);

    TWeakObjectPtr<UTempleAccountClient> Weak(this);
    SendJson(TEXT("POST"), TEXT("/api/shittah-presets"), Body,
        [Weak](bool bOk, int32, TSharedPtr<FJsonObject> Json, const FString &Err) {
            if (!Weak.IsValid())
                return;
            auto Self = Weak.Get();
            Self->bBusy = false;
            if (!bOk)
            {
                Self->LastError = Err;
                Self->Notify();
                return;
            }
            const TSharedPtr<FJsonObject> *PresetPtr = nullptr;
            FTempleCloudPreset Preset;
            if (Json.IsValid() && Json->TryGetObjectField(TEXT("preset"), PresetPtr) && PresetPtr && ParsePreset(*PresetPtr, Preset))
            {
                Self->Presets.RemoveAll([&](const FTempleCloudPreset &P) { return P.Id == Preset.Id; });
                Self->Presets.Insert(MoveTemp(Preset), 0);
            }
            Self->LastError.Reset();
            Self->Notify();
        });
}

void UTempleAccountClient::DeleteShittahPreset(FString PresetId)
{
    if (!bSignedIn || PresetId.IsEmpty())
        return;
    TWeakObjectPtr<UTempleAccountClient> Weak(this);
    SendJson(TEXT("DELETE"), TEXT("/api/shittah-presets/") + PresetId, nullptr,
        [Weak, PresetId](bool bOk, int32, TSharedPtr<FJsonObject>, const FString &Err) {
            if (!Weak.IsValid())
                return;
            auto Self = Weak.Get();
            if (!bOk)
            {
                Self->LastError = Err;
                Self->Notify();
                return;
            }
            Self->Presets.RemoveAll([&](const FTempleCloudPreset &P) { return P.Id == PresetId; });
            Self->Notify();
        });
}

FString UTempleAccountClient::UserInitials() const
{
    FString Source = (User.Name.IsEmpty() ? User.Email : User.Name).TrimStartAndEnd();
    if (Source.IsEmpty())
        return TEXT("ME");
    TArray<FString> Parts;
    Source.ParseIntoArray(Parts, TEXT(" .@_-"), true);
    if (Parts.Num() >= 2 && !Parts[0].IsEmpty() && !Parts[1].IsEmpty())
        return (Parts[0].Left(1) + Parts[1].Left(1)).ToUpper();
    return Source.Left(2).ToUpper();
}

void UTempleAccountClient::MergeRemotePassport(const TSharedPtr<FJsonObject> &PassportObj)
{
    if (!PassportObj.IsValid())
        return;
    const TArray<TSharedPtr<FJsonValue>> *Arr = nullptr;
    if (PassportObj->TryGetArrayField(TEXT("erasVisited"), Arr)) AddUniqueStrings(Passport.ErasVisited, Arr);
    if (PassportObj->TryGetArrayField(TEXT("keilimInspected"), Arr)) AddUniqueStrings(Passport.KeilimInspected, Arr);
    if (PassportObj->TryGetArrayField(TEXT("storiesWatched"), Arr)) AddUniqueStrings(Passport.StoriesWatched, Arr);
    if (PassportObj->TryGetArrayField(TEXT("playthroughsCompleted"), Arr)) AddUniqueStrings(Passport.PlaythroughsCompleted, Arr);
    if (PassportObj->TryGetArrayField(TEXT("shittosExplored"), Arr)) AddUniqueStrings(Passport.ShittosExplored, Arr);
    if (PassportObj->TryGetArrayField(TEXT("sourcesRead"), Arr)) AddUniqueStrings(Passport.SourcesRead, Arr);
}

TSharedPtr<FJsonObject> UTempleAccountClient::SerializePassport() const
{
    auto Obj = MakeShared<FJsonObject>();
    Obj->SetArrayField(TEXT("erasVisited"), ToJsonStringArray(Passport.ErasVisited));
    Obj->SetArrayField(TEXT("keilimInspected"), ToJsonStringArray(Passport.KeilimInspected));
    Obj->SetArrayField(TEXT("storiesWatched"), ToJsonStringArray(Passport.StoriesWatched));
    Obj->SetArrayField(TEXT("playthroughsCompleted"), ToJsonStringArray(Passport.PlaythroughsCompleted));
    Obj->SetArrayField(TEXT("shittosExplored"), ToJsonStringArray(Passport.ShittosExplored));
    Obj->SetArrayField(TEXT("sourcesRead"), ToJsonStringArray(Passport.SourcesRead));
    Obj->SetStringField(TEXT("updatedAtIso"), FDateTime::UtcNow().ToIso8601());
    return Obj;
}

void UTempleAccountClient::Notify()
{
    OnAccountChanged.Broadcast();
}
