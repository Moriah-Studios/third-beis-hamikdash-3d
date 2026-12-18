#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "TemplePackData.h"
#include "TemplePackLoader.generated.h"

struct FTempleGlb;
DECLARE_DYNAMIC_MULTICAST_DELEGATE(FTempleChanged);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FTempleFailure, FString, Reason);

UCLASS(Blueprintable)
class THIRDBEISHAMIKDASHENGINEPACK_API ATemplePackLoader : public AActor
{
    GENERATED_BODY()
  public:
    static FString BundledPackDirectory();
    ATemplePackLoader();
    UPROPERTY(EditAnywhere, Category = "Temple")
    bool bEnableNaniteOnImportedMeshes = false;
    UFUNCTION(BlueprintCallable, Category = "Temple")
    bool LoadPackFromDirectory(FString PackRootPath);
    UFUNCTION(BlueprintCallable, Category = "Temple")
    bool LoadEra(FString EraId);
    UFUNCTION(BlueprintCallable, Category = "Temple")
    bool ApplyShittah(FString ControlId, FString OptionId);
    UFUNCTION(BlueprintCallable, Category = "Temple")
    bool ApplyAmahStandard(FString StandardId);
    UFUNCTION(BlueprintCallable, Category = "Temple")
    void RebuildColliders();
    UFUNCTION(BlueprintCallable, Category = "Temple")
    void DiscoverVfxAnchors();
    UFUNCTION(BlueprintCallable, Category = "Temple")
    void ConfigureTempleAtmosphere();
    UFUNCTION(BlueprintCallable, Category = "Temple")
    bool InspectKli(FString KliId);
    UFUNCTION(BlueprintCallable, Category = "Temple")
    void UnloadPack();
    UFUNCTION(BlueprintPure, Category = "Temple")
    bool IsImporting() const
    {
        return Pending.Num() != 0;
    }
    UPROPERTY(BlueprintAssignable, Category = "Temple")
    FTempleChanged OnLayersChanged;
    UPROPERTY(BlueprintAssignable, Category = "Temple")
    FTempleFailure OnError;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FTempleVfxAnchor> Anchors;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString ActiveEra;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TMap<FString, FString> Options;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Temple")
    TObjectPtr<USceneComponent> TempleRoot;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Temple")
    TObjectPtr<USceneComponent> InspectionRoot;
    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Temple")
    TArray<int32> SurveyedBaseIndices;
    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Temple")
    FString SurveyedEra = TEXT("bayis_shlishi");
    const FTempleData &GetPack() const
    {
        return Pack;
    }

  protected:
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;

  private:
    FTempleData Pack;
    FString Directory;
    TSet<FString> Pending;
    TMap<FString, TWeakObjectPtr<USceneComponent>> Layers;
    TMap<FString, TWeakObjectPtr<USceneComponent>> SurveyLayers;
    TMap<TWeakObjectPtr<USceneComponent>, FTransform> Originals;
    TArray<TWeakObjectPtr<USceneComponent>> Collisions;
    TArray<const FTempleShittahRule *> ActiveRules;
    void Refresh();
    void ResetNodes();
    void RemoveLayer(const FString &Path);
    void Mount(FString Path, USceneComponent *Parent);
    void Import(FString Path, USceneComponent *Layer, TSharedPtr<FTempleGlb> File);
};
