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
struct FTempleVfxAnchor;

/** Geometry is local to the scaled Temple branch, except surveyed water. */
UCLASS()
class THIRDBEISHAMIKDASHENGINEPACK_API UTemplePackFxComponent : public USceneComponent
{
    GENERATED_BODY()
public:
    UTemplePackFxComponent();
    void BindWater(USceneComponent *Root);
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
    struct FImportedWater
    {
        TWeakObjectPtr<UStaticMeshComponent> Mesh;
        TWeakObjectPtr<UMaterialInstanceDynamic> Material;
        FVector Rest;
        double Phase;
    };
    TArray<FImportedWater> Imported;
    TArray<FFireLight> FireLights;
    double Seconds = 0;
    void Animate(bool bCreate);
    void Tongue(int32 Layer, FVector At, double Radius, double Height, double Phase);
    void EmberCluster(FVector At, double Radius, double RiseHeight, int32 SparkCount, double Seed);
    void SpawnFireLight(FVector LocalAt, float IntensityCd, float TempK, float AttenuationCm,
                        float SourceRadiusCm, float IndirectScale, float VolumetricScale,
                        bool bCastShadows, float JitterCm, double Phase);
    void Basin(FVector At, double Radius);
    void Pool(FVector At, double HalfX, double HalfY);
    void Stream(const TArray<FVector> &Path, double Unit);
};
