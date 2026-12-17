#pragma once
#include "CoreMinimal.h"

struct FTempleNode
{
    FString Name;
    int32 Mesh = INDEX_NONE, Parent = INDEX_NONE;
    FTransform Local;
};
struct FTempleGlb
{
    TArray<FTempleNode> Nodes;
    int32 MeshCount = 0;
    FString Temporary;
    ~FTempleGlb();
    void Prepare(const FString &Source);
};
