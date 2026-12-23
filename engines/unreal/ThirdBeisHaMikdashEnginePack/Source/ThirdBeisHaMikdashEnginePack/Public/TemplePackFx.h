#pragma once

#include "CoreMinimal.h"
#include "Components/SceneComponent.h"
#include "TemplePackFx.generated.h"

class UMaterialInterface;
class UMaterialInstanceDynamic;
class UPointLightComponent;
class UProceduralMeshComponent;
class UTexture2D;
class UStaticMeshComponent;
class UInstancedStaticMeshComponent;
struct FTempleVfxAnchor;

/** Geometry is local to the scaled Temple branch, except surveyed water. */
UCLASS()
class THIRDBEISHAMIKDASHENGINEPACK_API UTemplePackFxComponent : public USceneComponent
{
    GENERATED_BODY()
public:
    UTemplePackFxComponent();
    void BindWater(USceneComponent *Root);
    void BindLivingPeople(USceneComponent *Root);
    void Build(const FString &Era, const TArray<FTempleVfxAnchor> &Anchors,
               const TArray<FVector> &Path, double AmahMeters, USceneComponent *SurveyRoot);
    virtual void TickComponent(float Delta, ELevelTick Type, FActorComponentTickFunction *Function) override;
    virtual void OnComponentDestroyed(bool bDestroyingHierarchy) override;

private:
    struct FVertex
    {
        FVector Base;
        double Phase;
        double Height;
        double Radius;
    };
    struct FBatch
    {
        TArray<FVertex> Rest;
        TArray<FVector> Points;
        TArray<int32> Triangles;
        TArray<FVector> Normals;
        TArray<FVector2D> UV;
        TWeakObjectPtr<UProceduralMeshComponent> Mesh;
        TWeakObjectPtr<UMaterialInstanceDynamic> Tint;
        FLinearColor Color;
        void Quad(int32 A, int32 B, int32 C, int32 D);
    };
    struct FFireLight
    {
        TWeakObjectPtr<UPointLightComponent> Light;
        FVector RestLocation;
        float BaseIntensity = 100.f;
        float JitterCm = 0.f;
        double Phase = 0.;
    };
    enum { Amber, Core, Embers, Smoke, Water, SurveyWater, Count };
    FBatch Batches[Count];
    UPROPERTY()
    TObjectPtr<UMaterialInterface> Surface;
    UPROPERTY()
    TObjectPtr<UTexture2D> White;
    UPROPERTY()
    TObjectPtr<UMaterialInterface> Solid;
    UPROPERTY()
    TObjectPtr<UMaterialInterface> FlowingWater;
    bool bHasStream = false;
    bool bHasBasin = false;
    bool bHasShiloach = false;
    struct FImportedWater
    {
        TWeakObjectPtr<UStaticMeshComponent> Mesh;
        TWeakObjectPtr<UMaterialInstanceDynamic> Material;
        TWeakObjectPtr<UMaterialInterface> Original;
        int32 Slot;
    };
    struct FFireStatue
    {
        TWeakObjectPtr<UStaticMeshComponent> Mesh;
        TWeakObjectPtr<UMaterialInstanceDynamic> Material;
        FVector RestScale = FVector::OneVector;
        bool bCore = false;
        double Phase = 0.;
    };
    enum class EPersonPartRole : uint8 { Body, Head, Arm, Foot, Prop };
    struct FPersonPartRef
    {
        TWeakObjectPtr<UInstancedStaticMeshComponent> Ism;
        int32 InstanceIndex = INDEX_NONE;
        FVector LocalOffset = FVector::ZeroVector;
        FQuat LocalRot = FQuat::Identity;
        FVector RestScale = FVector::OneVector;
        EPersonPartRole Role = EPersonPartRole::Body;
        float SideSign = 0.f;
    };
    struct FPersonCluster
    {
        FVector Pivot = FVector::ZeroVector;
        float BaseYawRad = 0.f;
        double Phase = 0.;
        bool bSeated = false;
        bool bStroller = false;
        FVector WalkAxis = FVector::ForwardVector;
        double WalkSpanCm = 0.;
        double WalkSpeedCm = 0.;
        TArray<FPersonPartRef> Parts;
    };
    struct FStandaloneFigure
    {
        TWeakObjectPtr<USceneComponent> Root;
        FTransform Rest = FTransform::Identity;
        double Phase = 0.;
    };
    TArray<FImportedWater> Imported;
    TArray<FFireStatue> FireStatues;
    TArray<FPersonCluster> PersonClusters;
    TArray<FStandaloneFigure> StandaloneFigures;
    TArray<TWeakObjectPtr<UInstancedStaticMeshComponent>> AnimatedIsms;
    TArray<FFireLight> FireLights;
    double Seconds = 0;
    double PeopleTickAccum = 0.;
    void Animate(bool bCreate);
    void AnimatePeople();
    void Tongue(int32 Layer, FVector At, double Radius, double Height, double Phase);
    void EmberCluster(FVector At, double Radius, double RiseHeight, int32 SparkCount, double Seed);
    void SpawnFireLight(FVector LocalAt, float IntensityCd, float TempK, float AttenuationCm,
                        float SourceRadiusCm, float IndirectScale, float VolumetricScale,
                        bool bCastShadows, float JitterCm, double Phase);
    void Basin(FVector At, double Radius);
    void Pool(FVector At, double HalfX, double HalfY);
    void Stream(const TArray<FVector> &Path, double Unit);
};
