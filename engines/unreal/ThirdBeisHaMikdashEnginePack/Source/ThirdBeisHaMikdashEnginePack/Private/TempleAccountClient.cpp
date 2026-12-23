#include "TempleAccountClient.h"
#include "TempleJson.h"
#include "Dom/JsonObject.h"
#include "Dom/JsonValue.h"
#include "HAL/FileManager.h"
#include "HttpModule.h"
#include "Interfaces/IHttpRequest.h"
#include "Interfaces/IHttpResponse.h"
#include "Misc/DateTime.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "Serialization/JsonWriter.h"

#if PLATFORM_LINUX || PLATFORM_MAC
#include <sys/stat.h>
#endif

namespace
{
constexpr const TCHAR *NativeClientOrigin = TEXT("app://mikdash");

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
