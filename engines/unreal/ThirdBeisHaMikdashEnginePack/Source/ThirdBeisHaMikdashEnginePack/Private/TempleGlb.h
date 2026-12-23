#pragma once
#include "CoreMinimal.h"
#include "TempleRendering.h"

struct FTempleNode
{
    FString Name;
    int32 Mesh = INDEX_NONE, Parent = INDEX_NONE;
    FTransform Local;
    TArray<FTransform> Instances;
    TArray<FLinearColor> InstanceColors;
};
struct FTempleGlbImage
{
    TArray<uint8> Compressed;
    bool bPng = false;
};
struct FTempleGlbMaterial
{
    FString Name;
    int32 BaseColorImage = INDEX_NONE;
    int32 NormalImage = INDEX_NONE;
    int32 MetallicRoughnessImage = INDEX_NONE;
    int32 OcclusionImage = INDEX_NONE;
    int32 EmissiveImage = INDEX_NONE;
    bool BaseClampS = false;
    bool BaseClampT = false;
    bool NormalClampS = false;
    bool NormalClampT = false;
    bool MRClampS = false;
    bool MRClampT = false;
    bool OccClampS = false;
    bool OccClampT = false;
    bool EmissiveClampS = false;
    bool EmissiveClampT = false;
    FLinearColor BaseColorFactor = FLinearColor::White;
    FLinearColor EmissiveFactor = FLinearColor::Black;
    float MetallicFactor = 0.f;
    float RoughnessFactor = 0.78f;
    float NormalScale = 1.f;
    float OcclusionStrength = 1.f;
    float AlphaCutoff = 0.5f;
    TempleRendering::UvTransform BaseUv, NormalUv, MRUv, OccUv, EmissiveUv;
    FString AlphaMode = TEXT("OPAQUE");
    bool bDoubleSided = false;
    bool bUnlit = false;
};
// A query-only copy of the exported ground, indexed in 32 metre squares.
// Never add a solid physics slab across tunnel entrances or below the Mount.
struct FTempleTerrain
{
    TArray<FVector3f> Points;
    TArray<FIntVector> Faces;
    TMap<FIntPoint, TArray<int32>> Cells;
    bool HeightAt(const FVector &Point, double &Z) const;
};

struct FTemplePrimitive
{
    bool bColor = false, bAlpha = false, bDye = false, bShore = false;
};

struct FTempleGlb
{
    TSharedPtr<FTempleTerrain> Terrain;
    TArray<FTempleNode> Nodes;
    TArray<FTempleGlbImage> RawImages;
    TArray<FTempleGlbMaterial> Materials;
    TArray<TArray<int32>> MeshMaterials;
    TArray<TArray<FTemplePrimitive>> Primitives;
    int32 MeshCount = 0;
    FString Temporary;
    ~FTempleGlb();
    void Prepare(const FString &Source);
};
