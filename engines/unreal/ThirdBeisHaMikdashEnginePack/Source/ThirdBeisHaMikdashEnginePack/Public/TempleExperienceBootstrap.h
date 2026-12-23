#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "TempleExperienceBootstrap.generated.h"

class UNiagaraSystem;
class ATemplePackLoader;
class STemplePackOverlay;
class UTempleAccountClient;
struct FTempleCloudBookmark;
struct FTempleCloudPreset;

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleVfxBinding
{
    GENERATED_BODY()
    UPROPERTY(EditAnywhere, Category="Temple")
    TSoftObjectPtr<UNiagaraSystem> AltarFire;
    UPROPERTY(EditAnywhere, Category="Temple")
    TSoftObjectPtr<UNiagaraSystem> SmokePillar;
    UPROPERTY(EditAnywhere, Category="Temple")
    TSoftObjectPtr<UNiagaraSystem> Menorah;
    UPROPERTY(EditAnywhere, Category="Temple")
    TSoftObjectPtr<UNiagaraSystem> Ketores;
    UPROPERTY(EditAnywhere, Category="Temple")
    TSoftObjectPtr<UNiagaraSystem> Spring;
};

UCLASS(Config=Game)
class THIRDBEISHAMIKDASHENGINEPACK_API ATempleExperienceBootstrap : public AActor
{
    GENERATED_BODY()
public:
    ATempleExperienceBootstrap();
    UPROPERTY(EditAnywhere, Category="Temple")
    FString PackDirectory;
    UPROPERTY(Config, EditAnywhere, Category="Temple")
    FString ReleaseTag = TEXT("v1.4.0");
    UPROPERTY(Config, EditAnywhere, Category="Temple|Account")
    FString ApiBaseUrl;
    UPROPERTY(EditAnywhere, Category="Temple")
    bool bShowBuiltInSlateHud = true;
    UPROPERTY(EditAnywhere, Category="Temple")
    bool bEnableNaniteOnImportedMeshes = false;
    UPROPERTY(EditAnywhere, Category="Temple")
    FTempleVfxBinding Effects;
    UPROPERTY(EditAnywhere, Category="Temple", meta=(ClampMin="0", ClampMax="24"))
    float SolarHour = 9.5f;
    UPROPERTY(EditAnywhere, Category="Temple")
    bool bSolarTimelapse = false;
    /** -1 = Auto (hardware benchmark + dynamic TSR), 0 = Low, 1 = Medium, 2 = High, 3 = Epic */
    UPROPERTY(EditAnywhere, Category="Temple", meta=(ClampMin="-1", ClampMax="3"))
    int32 GraphicsQuality = -1;
    UPROPERTY(Transient)
    TObjectPtr<ATemplePackLoader> Loader;
    UPROPERTY(Transient, BlueprintReadOnly, Category="Temple|Account")
    TObjectPtr<UTempleAccountClient> Account;
    UFUNCTION(BlueprintCallable, Category="Temple")
    void SetSolarHour(float Hour);
    UFUNCTION(BlueprintCallable, Category="Temple")
    void SetTimelapse(bool bEnabled);
    UFUNCTION(BlueprintCallable, Category="Temple")
    void SetGraphicsQuality(int32 Level);
    UFUNCTION(BlueprintCallable, Category="Temple|Account")
    void SaveCurrentViewToCloud(FString Title);
    UFUNCTION(BlueprintCallable, Category="Temple|Account")
    void SaveCurrentShittosToCloud(FString Name);
    void ApplyCloudBookmark(const FTempleCloudBookmark &Bookmark);
    void ApplyCloudPreset(const FTempleCloudPreset &Preset);
    FString AvodahLabel(bool Hebrew) const;
    bool bFailed = false;
    FString FailureReason;

protected:
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;
private:
    UPROPERTY(Transient)
    TObjectPtr<class UTemplePackDownloader> Downloader;
    UPROPERTY(VisibleAnywhere, Category="Temple")
    TObjectPtr<class UDirectionalLightComponent> Sun;
    UPROPERTY(VisibleAnywhere, Category="Temple")
    TObjectPtr<class UDirectionalLightComponent> Moon;
    UPROPERTY(VisibleAnywhere, Category="Temple")
    TObjectPtr<class UExponentialHeightFogComponent> Fog;
    UPROPERTY(VisibleAnywhere, Category="Temple")
    TObjectPtr<class UPostProcessComponent> PostProcess;
    UPROPERTY()
    TObjectPtr<class UStaticMesh> Shape;
    UPROPERTY()
    TObjectPtr<class UMaterialInterface> Tint;
    TArray<TWeakObjectPtr<USceneComponent>> Spawned;
    TSharedPtr<STemplePackOverlay> Overlay;
    TWeakObjectPtr<APawn> Previous;
    TWeakObjectPtr<APawn> Explorer;
    bool bOwnLoader = false;
    bool bOldCursor = false;
    int32 Window = INDEX_NONE;
    UFUNCTION()
    void Ready(bool Success, FString Path);
    UFUNCTION()
    void Failed(FString Reason);
    UFUNCTION()
    void Refresh();
    UFUNCTION()
    void OnAccountUpdated();
    void RebindEffects();
    void ClearEffects();
};
