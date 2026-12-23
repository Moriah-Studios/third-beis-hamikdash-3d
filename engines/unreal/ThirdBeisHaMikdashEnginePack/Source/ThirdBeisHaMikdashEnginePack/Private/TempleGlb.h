#pragma once
#include "CoreMinimal.h"

struct FTempleNode
{
    FString Name;
    int32 Mesh = INDEX_NONE, Parent = INDEX_NONE;
    FTransform Local;
    TArray<FTransform> Instances;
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
    FVector2f BaseUvScale = FVector2f(1.f, 1.f);
    FVector2f BaseUvOffset = FVector2f(0.f, 0.f);
    FString AlphaMode = TEXT("OPAQUE");
    bool bDoubleSided = false;
    bool bUnlit = false;
};
struct FTempleGlb
{
    TArray<FTempleNode> Nodes;
    TArray<FTempleGlbImage> RawImages;
    TArray<FTempleGlbMaterial> Materials;
    TArray<TArray<int32>> MeshMaterials;
    int32 MeshCount = 0;
    FString Temporary;
    ~FTempleGlb();
    void Prepare(const FString &Source);
};
