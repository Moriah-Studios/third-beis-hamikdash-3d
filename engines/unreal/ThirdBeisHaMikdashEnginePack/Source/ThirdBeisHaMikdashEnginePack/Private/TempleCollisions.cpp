#include "TemplePackLoader.h"
#include "Components/BoxComponent.h"
#include "Engine/EngineTypes.h"
#include "ProceduralMeshComponent.h"

namespace
{
// Each closed prism is one convex hull. Batch the hulls by walkability and scale.
struct FTempleHulls
{
    TArray<TArray<FVector>> Pieces;
    void Add(const FTempleColliderSolid &S, double Unit)
    {
        auto Prism = [&](FVector A, FVector B, FVector C, FVector D) {
            auto &Hull = Pieces.AddDefaulted_GetRef();
            for (FVector P : {A, B, C, D})
            {
                Hull.Add(GltfMetersToUnrealCm(P * Unit));
                P.Y = S.Y0;
                Hull.Add(GltfMetersToUnrealCm(P * Unit));
            }
        };
        auto Rect = [&](double X, double U, double Z, double V, double Left, double Right, bool AlongX) {
            Prism({X, Left, Z}, {U, AlongX ? Right : Left, Z}, {U, Right, V}, {X, AlongX ? Left : Right, V});
        };
        if (S.Shape == "heightfield")
        {
            double DX = (S.X1 - S.X0) / S.Nx, DZ = (S.Z1 - S.Z0) / S.Nz;
            for (auto &R : S.Runs)
            {
                double Z = S.Z0 + R.Z * DZ;
                Rect(S.X0 + R.First * DX, S.X0 + R.End * DX, Z, Z + DZ, R.Y, R.Y + (R.End - R.First - 1) * R.Step,
                     true);
            }
        }
        else if (S.Shape == "slope")
        {
            bool X = S.Axis == "x";
            auto Top = [&](double T) {
                return S.FromY + (S.ToY - S.FromY) * FMath::Clamp((T - S.From) / (S.To - S.From), 0., 1.);
            };
            Rect(S.X0, S.X1, S.Z0, S.Z1, Top(X ? S.X0 : S.Z0), Top(X ? S.X1 : S.Z1), X);
        }
        else
        {
            auto Point = [&](int I, double R) {
                double A = I * UE_DOUBLE_PI / 48.;
                return FVector(S.Cx + FMath::Cos(A) * R, S.Y1, S.Cz + FMath::Sin(A) * R);
            };
            int End = S.Shape == "circle" ? 72 : 24;
            for (int I = -24; I < End; ++I)
                Prism(Point(I, S.InnerRadius), Point(I, S.Radius), Point(I + 1, S.Radius),
                      Point(I + 1, S.InnerRadius));
        }
    }
};
} // namespace
void ATemplePackLoader::RebuildColliders()
{
    for (auto C : Collisions)
        if (C.IsValid())
            C->DestroyComponent();
    Collisions.Reset();
    auto H = Pack.Physics.Find(ActiveEra);
    if (!H)
        return;
    const double Unit = Pack.Assembly.BaseAmahMeters;
    FTempleHulls Groups[4];
    auto Setup = [&](UPrimitiveComponent *C, bool Fixed, bool Wall) {
        C->SetupAttachment(Fixed ? GetRootComponent() : TempleRoot.Get());
        C->SetVisibility(false);
        C->SetHiddenInGame(true);
        C->SetCollisionProfileName(TEXT("BlockAll"));
        C->SetCanEverAffectNavigation(!Wall);
        if (Wall)
        {
            C->CanCharacterStepUpOn = ECB_No;
            C->SetWalkableSlopeOverride(FWalkableSlopeOverride(WalkableSlope_Unwalkable, 0.f));
        }
        Collisions.Add(C);
    };
    auto Add = [&](const FTempleColliderSolid &S, bool Survey) {
        bool Fixed = Survey || S.bSurveyed;
        if (!S.Shape.IsEmpty())
        {
            Groups[2 * int(Fixed) + int(S.bNoFloor)].Add(S, Unit);
            return;
        }
        FVector A = GltfMetersToUnrealCm(FVector(S.X0, S.Y0, S.Z0) * Unit);
        FVector B = GltfMetersToUnrealCm(FVector(S.X1, S.Y1, S.Z1) * Unit);
        auto Box = NewObject<UBoxComponent>(this);
        Setup(Box, Fixed, S.bNoFloor);
        Box->SetRelativeLocation((A + B) * .5);
        Box->InitBoxExtent((B - A).GetAbs() * .5);
        Box->RegisterComponent();
    };
    TSet<int32> Remove;
    for (auto Rule : ActiveRules)
        if (auto Delta = H->Deltas.Find(Rule->ColliderDelta))
        {
            for (int Index : Delta->Remove)
                Remove.Add(Index);
            for (auto &S : Delta->Add)
                Add(S, false);
        }
    for (int I = 0; I < H->Base.Num(); ++I)
        if (!Remove.Contains(I))
            Add(H->Base[I], ActiveEra == SurveyedEra && SurveyedBaseIndices.Contains(I));
    for (int I = 0; I < 4; ++I)
        if (Groups[I].Pieces.Num())
        {
            auto C = NewObject<UProceduralMeshComponent>(this);
            Setup(C, I >= 2, I % 2 != 0);
            C->bUseComplexAsSimpleCollision = false;
            C->RegisterComponent();
            C->SetCollisionConvexMeshes(Groups[I].Pieces);
        }
}
