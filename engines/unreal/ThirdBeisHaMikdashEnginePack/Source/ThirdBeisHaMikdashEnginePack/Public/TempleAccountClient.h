#pragma once

#include "CoreMinimal.h"
#include "UObject/Object.h"
#include "TempleAccountClient.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE(FTempleAccountChanged);

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleAccountUser
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString Sub;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString Email;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString Name;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    bool bEmailVerified = false;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleCloudBookmark
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString Id;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString Kind;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString Title;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString Note;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString EraId;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString SourceId;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    bool bHasCamera = false;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FVector PosAmos = FVector::ZeroVector;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FVector TargetAmos = FVector::ZeroVector;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    float Fov = 55.f;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    bool bHasSolarHour = false;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    float SolarHour = 12.f;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    bool bCutaway = false;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    TMap<FString, FString> ShittahOptions;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString UpdatedAt;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleCloudPreset
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString Id;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString Name;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString Note;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    TMap<FString, FString> Options;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString UpdatedAt;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleLearningPassport
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    TArray<FString> ErasVisited;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    TArray<FString> KeilimInspected;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    TArray<FString> StoriesWatched;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    TArray<FString> PlaythroughsCompleted;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    TArray<FString> ShittosExplored;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    TArray<FString> SourcesRead;
};

/** Optional Bearer-token cloud account & sync client talking directly to mikdash.app's nativeAuth Worker API. */
UCLASS(BlueprintType)
class THIRDBEISHAMIKDASHENGINEPACK_API UTempleAccountClient : public UObject
{
    GENERATED_BODY()
public:
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString ApiBaseUrl;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    bool bSignedIn = false;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    bool bBusy = false;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    bool bSyncing = false;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    bool bGoogleAuthPending = false;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FTempleAccountUser User;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FTempleLearningPassport Passport;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    TArray<FTempleCloudBookmark> Bookmarks;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    TArray<FTempleCloudPreset> Presets;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString RemoteLang;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString RemoteAmahStandard;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString RemoteRealismMode;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    bool bHasFreshRemotePrefs = false;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString LastSyncedAt;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString StatusMessage;
    UPROPERTY(BlueprintReadOnly, Category="Temple|Account")
    FString LastError;

    UPROPERTY(BlueprintAssignable, Category="Temple|Account")
    FTempleAccountChanged OnAccountChanged;

    UFUNCTION(BlueprintCallable, Category="Temple|Account")
    void Initialize(FString InApiBaseUrl = TEXT(""));
    UFUNCTION(BlueprintCallable, Category="Temple|Account")
    void Login(FString Email, FString Password);
    UFUNCTION(BlueprintCallable, Category="Temple|Account")
    void Register(FString Email, FString Password, FString DisplayName, bool bEmailConsent = false);
    UFUNCTION(BlueprintCallable, Category="Temple|Account")
    void StartGoogleSignIn();
    UFUNCTION(BlueprintCallable, Category="Temple|Account")
    void CompleteGoogleSignIn(FString CallbackUrlOrCode);
    UFUNCTION(BlueprintCallable, Category="Temple|Account")
    void CancelGoogleSignIn();
    UFUNCTION(BlueprintCallable, Category="Temple|Account")
    void Logout(bool bAllSessions = false);
    UFUNCTION(BlueprintCallable, Category="Temple|Account")
    void RefreshCloudData(bool bApplyRemotePrefs = false);
    UFUNCTION(BlueprintCallable, Category="Temple|Account")
    void SyncStateNow(FString LangCode = TEXT(""), FString AmahStandard = TEXT(""), FString RealismMode = TEXT(""));
    UFUNCTION(BlueprintCallable, Category="Temple|Account")
    void RecordProgress(FString Category, FString ItemId);
    UFUNCTION(BlueprintCallable, Category="Temple|Account")
    void SaveViewBookmark(FString Title, FString EraId, FVector PosAmos, FVector TargetAmos, float Fov,
                          float SolarHour, bool bCutaway, const TMap<FString, FString> &Shittah);
    UFUNCTION(BlueprintCallable, Category="Temple|Account")
    void DeleteBookmark(FString BookmarkId);
    UFUNCTION(BlueprintCallable, Category="Temple|Account")
    void SaveShittahPreset(FString Name, const TMap<FString, FString> &Options);
    UFUNCTION(BlueprintCallable, Category="Temple|Account")
    void DeleteShittahPreset(FString PresetId);
    UFUNCTION(BlueprintPure, Category="Temple|Account")
    FString UserInitials() const;

    void CancelPending();

private:
    FString BearerToken;
    FString PendingGoogleState;
    FString PendingGoogleVerifier;
    TArray<TSharedPtr<class IHttpRequest, ESPMode::ThreadSafe>> ActiveRequests;

    FString SessionFilePath() const;
    void LoadStoredSession();
    void SaveStoredSession() const;
    void ClearStoredSession();
    void ClearUserData();
    void ProbeSession(bool bApplyRemotePrefs);
    void FetchState(bool bApplyRemotePrefs);
    void FetchBookmarks();
    void FetchPresets();
    void SendJson(const FString &Method, const FString &Path, const TSharedPtr<class FJsonObject> &Body,
                  TFunction<void(bool, int32, TSharedPtr<class FJsonObject>, const FString &)> Callback);
    void MergeRemotePassport(const TSharedPtr<class FJsonObject> &PassportObj);
    TSharedPtr<class FJsonObject> SerializePassport() const;
    void Notify();
};
