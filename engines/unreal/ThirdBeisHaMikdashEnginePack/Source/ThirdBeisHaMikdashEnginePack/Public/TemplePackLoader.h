#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "TemplePackData.h"
#include "TemplePackLoader.generated.h"

struct FTempleGlb;
struct FTempleTerrain;
class UTexture2D;
class UMaterialInstanceDynamic;
DECLARE_DYNAMIC_MULTICAST_DELEGATE(FTempleChanged);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FTempleFailure, FString, Reason);

USTRUCT()
struct FTempleLayerAssets
{
    GENERATED_BODY()
    UPROPERTY(Transient)
    TArray<TObjectPtr<UTexture2D>> Textures;
    UPROPERTY(Transient)
    TArray<TObjectPtr<UMaterialInstanceDynamic>> Materials;
    TSharedPtr<FTempleTerrain> Terrain;
};

UCLASS(Blueprintable)
class THIRDBEISHAMIKDASHENGINEPACK_API ATemplePackLoader : public AActor
{
    GENERATED_BODY()
  public:
    static FString BundledPackDirectory();
    bool TerrainFloor(const FVector &World, double &FloorZ) const;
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
    UFUNCTION(BlueprintPure, Category = "Temple")
    int32 GetPendingLayerCount() const
    {
        return Pending.Num();
    }
    UFUNCTION(BlueprintPure, Category = "Temple")
    int32 GetWantedLayerCount() const
    {
        return Wanted.Num();
    }
    UFUNCTION(BlueprintPure, Category = "Temple")
    float GetImportProgress() const
    {
        if (Wanted.IsEmpty())
        {
            return Pending.IsEmpty() ? 1.f : 0.f;
        }
        int32 Done = 0;
        for (const FString &Path : Wanted)
        {
            if (!Pending.Contains(Path) && MountedLayers.FindRef(Path).IsValid())
            {
                ++Done;
            }
        }
        return FMath::Clamp(float(Done) / float(Wanted.Num()), 0.f, 1.f);
    }
    virtual void Tick(float DeltaSeconds) override;
    UPROPERTY(BlueprintAssignable, Category = "Temple")
    FTempleChanged OnLayersChanged;
    UPROPERTY(BlueprintAssignable, Category = "Temple")
    FTempleChanged OnExperienceChanged;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double CurrentAmahScale = 1.;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    bool bPanelOpen = false;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    bool bCutaway = false;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    bool bRuler = false;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    int32 RulerPoints = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double DistanceMeters = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double DistanceAmos = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    int32 StepIndex = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    int32 AnswerIndex = INDEX_NONE;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    bool bPlaying = false;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    bool bRealistic = false;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    bool bCommentaries = false;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString RequestedEra;
    UFUNCTION(BlueprintCallable, Category = "Temple")
    void TogglePanel();
    UFUNCTION(BlueprintCallable, Category = "Temple")
    void ToggleCutaway();
    UFUNCTION(BlueprintCallable, Category = "Temple")
    void ToggleRuler();
    UFUNCTION(BlueprintCallable, Category = "Temple")
    void MeasurePoint(FVector Point);
    UFUNCTION(BlueprintCallable, Category = "Temple")
    bool StartProgram(FString Mode, FString Id);
    UFUNCTION(BlueprintCallable, Category = "Temple")
    void StopProgram();
    UFUNCTION(BlueprintCallable, Category = "Temple")
    void TogglePlayback();
    UFUNCTION(BlueprintCallable, Category = "Temple")
    void ToggleNotes();
    UFUNCTION(BlueprintCallable, Category = "Temple")
    bool Advance(int32 Direction);
    UFUNCTION(BlueprintCallable, Category = "Temple")
    bool Answer(int32 Index);
    UFUNCTION(BlueprintPure, Category = "Temple")
    FTempleText ZoneAt(FVector WorldPoint) const;
    UFUNCTION(BlueprintPure, Category = "Temple")
    FTempleSequenceStage CurrentStep() const;
    UFUNCTION(BlueprintPure, Category = "Temple")
    FTempleText StudyNote() const;
    const FTempleProgram *Program() const;
    const FTempleSequenceStage *Step() const;
    FVector WorldAmos(FVector Amos) const;
    FVector WorldToAmos(FVector WorldPoint) const;
    int32 UiRevision = 0;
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
    TMap<FString, TWeakObjectPtr<USceneComponent>> MountedLayers;
    TMap<FString, TWeakObjectPtr<USceneComponent>> SurveyLayers;
    UPROPERTY(Transient)
    TMap<FString, FTempleLayerAssets> LayerAssets;
    UPROPERTY(Transient)
    TObjectPtr<UTexture2D> NeutralWhiteLinearTex;
    UPROPERTY(Transient)
    TObjectPtr<UTexture2D> NeutralWhiteSrgbTex;
    UPROPERTY(Transient)
    TObjectPtr<UTexture2D> NeutralFlatNormalTex;
    TMap<TWeakObjectPtr<USceneComponent>, FTransform> Originals;
    TArray<TWeakObjectPtr<USceneComponent>> Collisions;
    TArray<const FTempleShittahRule *> ActiveRules;
    TSet<FString> Wanted;
    TMap<FString, FString> AppliedOptions;
    UPROPERTY(Transient)
    TObjectPtr<class UTemplePackFxComponent> Effects;
    int32 ProgramIndex = INDEX_NONE;
    double Elapsed = 0;
    int32 GlideIndex = 0;
    UPROPERTY()
    TObjectPtr<class UStaticMeshComponent> MeasureBar;
    FVector RulerStart = FVector::ZeroVector;
    FVector RulerEnd = FVector::ZeroVector;
    FString InspectedKli;
    void Notify();
    void Refresh();
    void CommitLayers();
    void FailedLayer(const FString &Path, const FString &Reason);
    bool RequestEra(const FString &Era);
    bool ShowStep(int32 Index);
    void FrameStep();
    void UpdatePicking();
    void CancelPending();
    void ResetNodes();
    void RemoveLayer(const FString &Path);
    struct FQueuedImport
    {
        FString Path;
        TWeakObjectPtr<USceneComponent> Layer;
        TSharedPtr<FTempleGlb> File;
    };
    TArray<FQueuedImport> ImportQueue;
    bool bImportBusy = false;
    void Mount(FString Path, USceneComponent *Parent);
    void EnqueueImport(FString Path, USceneComponent *Layer, TSharedPtr<FTempleGlb> File);
    void PumpImportQueue();
    void Import(FString Path, USceneComponent *Layer, TSharedPtr<FTempleGlb> File);
};
