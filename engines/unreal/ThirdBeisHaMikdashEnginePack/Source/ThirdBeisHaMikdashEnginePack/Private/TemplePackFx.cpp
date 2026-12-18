#include "TemplePackFx.h"
#include "TemplePackData.h"
#include "Engine/Texture2D.h"
#include "Components/StaticMeshComponent.h"
#include "GameFramework/Actor.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"
#include "ProceduralMeshComponent.h"
#include "UObject/ConstructorHelpers.h"

UTemplePackFxComponent::UTemplePackFxComponent()
{
    PrimaryComponentTick.bCanEverTick = true;
    // The engine's world-widget material is unlit and translucent. A white texture
    // makes TintColorAndOpacity a uniform HDR colour, including in cooked games.
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> Glass(
        TEXT("/Engine/EngineMaterials/Widget3DPassThrough.Widget3DPassThrough"));
    static ConstructorHelpers::FObjectFinder<UTexture2D> Pixel(
        TEXT("/Engine/EngineResources/WhiteSquareTexture.WhiteSquareTexture"));
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> Basic(
        TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    Surface = Glass.Object;
    White = Pixel.Object;
    Solid = Basic.Object;
}

void UTemplePackFxComponent::FBatch::Quad(int32 A, int32 B, int32 C, int32 D)
{
    Triangles.Append({A, C, B, B, C, D});
}

void UTemplePackFxComponent::Tongue(int32 Layer, FVector At, double Radius, double Height, double Phase)
{
    auto &B = Batches[Layer];
    constexpr int32 Sides = 9;
    const int32 Rows = Layer == Smoke ? 26 : 8;
    for (int32 I = 0; I <= Rows; ++I)
    {
        const double T = double(I) / Rows;
        const int32 Start = B.Rest.Num();
        for (int32 J = 0; J < Sides; ++J)
        {
            const double A = 2. * UE_DOUBLE_PI * J / Sides;
            const double Width = Layer == Smoke ? (.22 + T) * FMath::Sin(UE_DOUBLE_PI * T)
                : (.65 + .6 * FMath::Sin(UE_DOUBLE_PI * T)) * (1. - T);
            const FVector P = At + FVector(FMath::Cos(A), FMath::Sin(A), 0) * (Radius * Width);
            B.Rest.Add(FVertex{P, Phase, Height * T, Radius * T});
            if (I)
            {
                const int32 L = Start + J, R = Start + (J + 1) % Sides;
                B.Quad(L - Sides, R - Sides, L, R);
            }
        }
    }
}

void UTemplePackFxComponent::Basin(FVector At, double Radius)
{
    auto &B = Batches[Water];
    constexpr int32 N = 48;
    for (int32 I = 0; I <= 10; ++I)
    {
        const int32 Start = B.Rest.Num();
        for (int32 J = 0; J < N; ++J)
        {
            const double A = 2. * UE_DOUBLE_PI * J / N;
            FVector P = At + FVector(FMath::Cos(A), FMath::Sin(A), 0) * (Radius * I / 10.);
            B.Rest.Add(FVertex{P, I * .7, 0, .7});
            if (I)
            {
                const int32 L = Start + J, R = Start + (J + 1) % N;
                B.Quad(L - N, L, R - N, R);
            }
        }
    }
}

void UTemplePackFxComponent::Pool(FVector At, double HalfX, double HalfY)
{
    auto &B = Batches[SurveyWater];
    constexpr int32 N = 40;
    for (int32 I = 0; I <= N; ++I)
        for (int32 J = 0; J <= N; ++J)
        {
            const FVector P = At + FVector(HalfX * (2. * J / N - 1.), HalfY * (2. * I / N - 1.), 0);
            int32 K = B.Rest.Add(FVertex{P, I * .65, 0, 3.});
            if (I && J)
                B.Quad(K - N - 2, K - N - 1, K - 1, K);
        }
}

void UTemplePackFxComponent::Stream(const TArray<FVector> &Path, double Unit)
{
    auto &B = Batches[Water];
    double Distance = 0.;
    bool bFirst = true;
    for (int32 I = 1; I < Path.Num(); ++I)
    {
        const FVector A = GltfMetersToUnrealCm(Path[I-1] * Unit);
        const FVector End = GltfMetersToUnrealCm(Path[I] * Unit);
        const FVector Across = FVector::CrossProduct(FVector::UpVector, End - A).GetSafeNormal();
        const double Length = (End - A).Size();
        const int32 N = FMath::Clamp(FMath::CeilToInt(Length / 65.), 1, 128);
        for (int32 J = I == 1 ? 0 : 1; J <= N; ++J)
        {
            const FVector P = FMath::Lerp(A, End, double(J) / N);
            const double Width = FMath::Clamp(9. + Distance * .002, 9., 68.);
            for (int32 Side = -2; Side <= 2; ++Side)
            {
                int32 K = B.Rest.Add(FVertex{P + Across * (Width * Side * .5), Distance * .025, 0, 1.3});
                if (!bFirst && Side > -2)
                    B.Quad(K - 6, K - 1, K - 5, K);
            }
            bFirst = false;
            Distance += Length / N;
        }
    }
}

void UTemplePackFxComponent::Build(const FString &Era, const TArray<FTempleVfxAnchor> &Anchors,
    const TArray<FVector> &Path, double AmahMeters, USceneComponent *SurveyRoot)
{
    const double U = AmahMeters * 100.;
    const bool Third = Era == "bayis_shlishi", First = Era == "bayis_rishon", Ezra = Era == "bayis_sheni_ezra";
    const bool Tent = Era == "mishkan" || Era == "shiloh";
    const double Floor = Tent ? (Era == "mishkan" ? .04 : .06) : First ? .08 : Third ? 10.08 : 22.08;
    const FVector Lamp = Tent ? FVector(-112, 2.5, Floor) : First ? FVector(-103.5, 5.65, Floor)
        : FVector(Third ? -99 : -100, 7.5, Floor);
    const double Top = First ? 10.1 : Third ? 12.833333333333334 : 24.833333333333336;
    TArray<FVector> Fires, Lamps, Incense;
    for (const auto &A : Anchors)
    {
        if (!IsValid(A.Component))
            continue;
        const FVector P = GetComponentTransform().InverseTransformPosition(A.Component->GetComponentLocation()) / U;
        if (A.Id == "vfx-altar-fire")
            Fires.Add(P);
        else if (A.Id == "vfx-ketores")
            Incense.Add(P);
        else if (A.Id.StartsWith(TEXT("vfx-menorah-lamp-")))
            Lamps.Add(P);
    }
    // Older exports have only the main pyre. Keep additional hearths on the
    // stone bed, in the same quadrants as the exported three-hearth plan.
    if (Fires.IsEmpty())
        Fires.Add(Tent ? FVector(-59, 0, Era == "mishkan" ? 2.9 : 3.05) : First ? FVector(-13, 2.2, Top)
            : Third ? FVector(7, 0, Top) : FVector(-11, Ezra ? 4.9 : 6.6, Top));
    if (!Tent)
    {
        const double Center = Third ? 0. : -13.;
        if (Fires.Num() == 1)
            Fires.Add(FVector(Center - (First ? 6. : 8.), First ? 5. : 8., Top));
        if (Fires.Num() == 2)
            Fires.Add(FVector(Center - (First ? 5. : 7.), First ? -5. : Third ? -7. : -7.4, Top));
    }
    if (Lamps.IsEmpty())
        for (int32 I = -3; I <= 3; ++I)
            Lamps.Add(Lamp + FVector(I ? 0. : -.18, I * .6 - FMath::Sign(double(I)) * .18, 3.178));
    if (Incense.IsEmpty())
        Incense.Add(FVector(Tent ? -110. : First ? -96. : -95., 0., Floor + 2.15));

    for (int32 I = 0; I < Fires.Num(); ++I)
    {
        const double R = U * (Tent ? 1.35 : I == 0 ? (First ? 3.9 : 4.) : I == 1 ? 2. : 1.6);
        for (int32 J = 0; J < 13; ++J)
        {
            const double A = J * 2.4 + I;
            const FVector P = Fires[I] * U + FVector(FMath::Cos(A), FMath::Sin(A), .14) * (R * .06 * J);
            const double H = R * (1.7 - J * .064);
            Tongue(Amber, P, R * .34, H, A);
            Tongue(Core, P, R * .22, H * .68, A);
        }
        Tongue(Smoke, Fires[I] * U, R * .78, I ? R * 4. : U * (Tent ? 26. : First ? 55. : Ezra ? 60. : 85.), I);
    }
    for (int32 I = 0; I < Lamps.Num(); ++I)
    {
        Tongue(Amber, Lamps[I] * U, U * .047, U * .24, I * 1.3);
        Tongue(Core, Lamps[I] * U, U * .028, U * .16, I * 1.3);
    }
    for (FVector P : Incense)
        for (int32 I = 0; I < 3; ++I)
            Tongue(Smoke, P * U, U * .19, U * 4.2, I * 2.1);

    if (Third)
        Stream(Path, AmahMeters);
    if (First)
        Basin(FVector(-38, 46, 7.98) * U, U * (15. / UE_DOUBLE_PI - 1. / 6.));
    else if (Tent)
        Basin(FVector(-80, 3.8, .04 + 1.86 * 1.2) * U, U * 1.39 * 1.2);
    else if (Ezra)
        Basin(FVector(-35, 16.5, 16.04 + 1.86 * 1.3) * U, U * 1.39 * 1.3);
    else
        Basin((Third ? FVector(-24, 16, 6.756) : FVector(-35, 16.5, 18.796)) * U, U * 1.813);
    if (Ezra)
        Pool(FVector(-1300, 62600, -6184), 1490, 1590);
    else if (Third || Era == "bayis_sheni")
        Pool(FVector(-1200, 63000, -6234), 1620, 1820);

    Batches[Amber].Color = FLinearColor(9.f, 1.6f, .035f, .48f);
    Batches[Core].Color = FLinearColor(24.f, 16.f, 4.f, .94f);
    Batches[Smoke].Color = FLinearColor(.56f, .51f, .46f, .115f);
    Batches[Water].Color = Batches[SurveyWater].Color = FLinearColor(.024f, .44f, .64f, .63f);
    for (auto &B : Batches)
    {
        if (B.Rest.IsEmpty())
            continue;
        auto Mesh = NewObject<UProceduralMeshComponent>(GetOwner());
        Mesh->SetupAttachment(&B == &Batches[SurveyWater] ? SurveyRoot : this);
        Mesh->SetTranslucentSortPriority(&B == &Batches[Core] ? 2 : &B == &Batches[Amber] ? 1 : 0);
        Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Mesh->SetCanEverAffectNavigation(false);
        Mesh->SetCastShadow(false);
        Mesh->RegisterComponent();
        B.Mesh = Mesh;
        B.Points.SetNum(B.Rest.Num());
        B.Normals.Init(FVector::UpVector, B.Rest.Num());
        B.UV.Init(FVector2D(.5, .5), B.Rest.Num());
        B.Tint = Mesh->CreateDynamicMaterialInstance(0, Surface && White ? Surface.Get() : Solid.Get());
        if (B.Tint.IsValid() && White)
            B.Tint->SetTextureParameterValue(TEXT("SlateUI"), White);
    }
    Animate(true);
}

void UTemplePackFxComponent::BindWater(USceneComponent *Root)
{
    TArray<USceneComponent *> Children;
    Root->GetChildrenComponents(true, Children);
    for (auto Child : Children)
    {
        auto Mesh = Cast<UStaticMeshComponent>(Child);
        if (!Mesh || !Mesh->IsVisible() || !Surface || !White)
            continue;
        auto Node = Mesh->GetAttachParent();
        if (!Node || Node->ComponentTags.IsEmpty())
            continue;
        const FString Name = Node->ComponentTags[0].ToString().ToLower();
        const bool Named = Name.Contains(TEXT("water")) || Name.Contains(TEXT("stream")) ||
            Name.Contains(TEXT("kiyor")) || Name.Contains(TEXT("shiloach")) || Name.Contains(TEXT("mikveh"));
        // Do not recolour pool coping, stone steps, bronze vessels or water gates.
        if (!Named || Name.Contains(TEXT("stone")) || Name.Contains(TEXT("pave")) || Name.Contains(TEXT("gate")) ||
            Name.Contains(TEXT("steps")) || Name.Contains(TEXT("shish")))
            continue;
        const FVector Extent = Mesh->Bounds.BoxExtent;
        if (!Name.Contains(TEXT("water")) && !Name.Contains(TEXT("stream")) &&
            Extent.Z > .12 * FMath::Min(Extent.X, Extent.Y))
            continue;
        for (int32 Slot = 0; Slot < Mesh->GetNumMaterials(); ++Slot)
        {
            auto Tint = Mesh->CreateDynamicMaterialInstance(Slot, Surface);
            if (!Tint)
                continue;
            Tint->SetTextureParameterValue(TEXT("SlateUI"), White);
            Tint->SetVectorParameterValue(TEXT("TintColorAndOpacity"), Batches[Water].Color);
            Imported.Add(FImportedWater{Mesh, Tint, FVector::ZeroVector, Imported.Num() * 1.71});
        }
    }
}

void UTemplePackFxComponent::Animate(bool bCreate)
{
    for (int32 Layer = 0; Layer < Count; ++Layer)
    {
        auto &B = Batches[Layer];
        if (!B.Mesh.IsValid())
            continue;
        const bool Wet = Layer >= Water;
        for (int32 I = 0; I < B.Rest.Num(); ++I)
        {
            const auto &V = B.Rest[I];
            FVector &P = B.Points[I];
            P = V.Base;
            const double T = V.Phase + Seconds * (Layer == Smoke ? -1.6 : 5.);
            if (Wet)
            {
                const double X = P.X * .055 + V.Phase - Seconds * 2.;
                const double Y = P.Y * .061 + Seconds * 1.3;
                P.Z += V.Radius * (1.5 + .6 * FMath::Sin(X) + .4 * FMath::Cos(Y));
                B.Normals[I] = FVector(-.16 * FMath::Cos(X), .1 * FMath::Sin(Y), 1.).GetSafeNormal();
            }
            else
            {
                const double Wave = T + V.Height * (Layer == Smoke ? .005 : .021);
                P.X += V.Radius * .6 * FMath::Sin(Wave);
                P.Y += V.Radius * .35 * FMath::Cos(Wave * 1.23);
                P.Z += V.Height * (Layer == Smoke ? 1. : 1. + .14 * FMath::Sin(T) + .08 * FMath::Cos(T * 1.7));
            }
        }
        if (B.Tint.IsValid())
        {
            FLinearColor C = B.Color;
            if (Wet)
                C.G += .065f * FMath::Sin(float(Seconds * 2.3));
            B.Tint->SetVectorParameterValue(TEXT("TintColorAndOpacity"), C);
            if (!Surface || !White)
                B.Tint->SetVectorParameterValue(TEXT("Color"), C);
        }
        static const TArray<FColor> EmptyColors;
        static const TArray<FProcMeshTangent> EmptyTangents;
        if (bCreate)
            B.Mesh->CreateMeshSection(0, B.Points, B.Triangles, B.Normals, B.UV, EmptyColors, EmptyTangents, false);
        else
            B.Mesh->UpdateMeshSection(0, B.Points, B.Normals, B.UV, EmptyColors, EmptyTangents);
    }
}

void UTemplePackFxComponent::TickComponent(float Delta, ELevelTick Type, FActorComponentTickFunction *Function)
{
    Super::TickComponent(Delta, Type, Function);
    Seconds += Delta;
    for (auto &Item : Imported)
        if (Item.Mesh.IsValid() && Item.Material.IsValid())
        {
            const double Wave = FMath::Sin(Item.Phase + Seconds * 1.85);
            Item.Mesh->SetRelativeLocation(Item.Rest + FVector(0, 0, Wave * .48));
            Item.Material->SetVectorParameterValue(TEXT("TintColorAndOpacity"),
                FLinearColor(.035f, .41f + .06f * Wave, .6f + .08f * Wave, .58f));
        }
    Animate(false);
}

void UTemplePackFxComponent::OnComponentDestroyed(bool bDestroyingHierarchy)
{
    for (auto &Item : Imported)
        if (Item.Mesh.IsValid() && !bDestroyingHierarchy)
            Item.Mesh->SetRelativeLocation(Item.Rest);
    for (auto &B : Batches)
        if (B.Mesh.IsValid() && !bDestroyingHierarchy)
            B.Mesh->DestroyComponent();
    Super::OnComponentDestroyed(bDestroyingHierarchy);
}
