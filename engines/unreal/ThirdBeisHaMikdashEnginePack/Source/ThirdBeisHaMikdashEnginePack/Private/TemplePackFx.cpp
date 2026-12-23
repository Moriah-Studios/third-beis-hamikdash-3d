#include "TemplePackFx.h"
#include "TemplePackData.h"
#include "Components/PointLightComponent.h"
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

void UTemplePackFxComponent::EmberCluster(FVector At, double Radius, double RiseHeight, int32 SparkCount, double Seed)
{
    auto &B = Batches[Embers];
    const double SparkSize = FMath::Clamp(Radius * 0.055, 1.4, 9.0);
    for (int32 K = 0; K < SparkCount; ++K)
    {
        const double H1 = FMath::Frac((Seed * 13.7 + K * 0.6180339887) * 3.17);
        const double H2 = FMath::Frac((Seed * 29.3 + K * 0.7548776662) * 5.23);
        const double Drift = Radius * (0.25 + 0.95 * H2);
        const double Rise = RiseHeight * (0.65 + 0.55 * H1);
        const int32 BaseIdx = B.Rest.Num();
        // Tiny vertical incandescent diamond quad for each drifting spark.
        B.Rest.Add(FVertex{At + FVector(-SparkSize, 0., 0.), H1, Rise, Drift});
        B.Rest.Add(FVertex{At + FVector(0., -SparkSize, SparkSize * 1.4), H1, Rise, Drift});
        B.Rest.Add(FVertex{At + FVector(SparkSize, 0., 0.), H1, Rise, Drift});
        B.Rest.Add(FVertex{At + FVector(0., SparkSize, -SparkSize * 1.4), H1, Rise, Drift});
        B.Quad(BaseIdx, BaseIdx + 1, BaseIdx + 3, BaseIdx + 2);
    }
}

void UTemplePackFxComponent::SpawnFireLight(FVector LocalAt, float IntensityCd, float TempK, float AttenuationCm,
    float SourceRadiusCm, float IndirectScale, float VolumetricScale, bool bCastShadows, float JitterCm, double Phase)
{
    auto *Light = NewObject<UPointLightComponent>(GetOwner());
    Light->SetMobility(EComponentMobility::Movable);
    Light->SetupAttachment(this);
    Light->SetRelativeLocation(LocalAt);
    Light->SetIntensityUnits(ELightUnits::Candelas);
    Light->SetIntensity(IntensityCd);
    Light->SetUseTemperature(true);
    Light->SetTemperature(TempK);
    Light->SetAttenuationRadius(AttenuationCm);
    Light->SetSourceRadius(SourceRadiusCm);
    Light->SetSoftSourceRadius(SourceRadiusCm * 1.6f);
    Light->SetCastShadows(bCastShadows);
    Light->bUseInverseSquaredFalloff = true;
    Light->SetIndirectLightingIntensity(IndirectScale);
    Light->SetVolumetricScatteringIntensity(VolumetricScale);
    Light->RegisterComponent();
    FireLights.Add(FFireLight{Light, LocalAt, IntensityCd, JitterCm, Phase});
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
        Tongue(Smoke, Fires[I] * U, R * .48, I ? R * 3.2 : U * (Tent ? 22. : First ? 44. : Ezra ? 48. : 68.), I);
        EmberCluster(Fires[I] * U + FVector(0., 0., R * 0.45), R * 0.95, I == 0 ? R * 3.4 : R * 2.0, I == 0 ? 22 : 10, I + 1.0);
        // Balanced warm firelight calibrated to UE5 default SkyAtmosphere luminance scale (no fog glare blowout).
        SpawnFireLight(
            Fires[I] * U + FVector(0., 0., R * 0.68),
            I == 0 ? (Tent ? 18.f : 28.f) : 10.f,
            2100.f,
            I == 0 ? (Tent ? 900.f : 1400.f) : 800.f,
            static_cast<float>(R * 0.55),
            I == 0 ? 1.15f : 1.0f,
            I == 0 ? 0.25f : 0.15f,
            false,
            I == 0 ? 6.0f : 3.5f,
            I * 3.7 + 1.1);
    }
    FVector MenorahSum = FVector::ZeroVector;
    for (int32 I = 0; I < Lamps.Num(); ++I)
    {
        MenorahSum += Lamps[I];
        Tongue(Amber, Lamps[I] * U, U * .047, U * .24, I * 1.3);
        Tongue(Core, Lamps[I] * U, U * .028, U * .16, I * 1.3);
    }
    if (!Lamps.IsEmpty())
    {
        // Warm golden Lumen bounce light centered over the 7-branched Menorah inside the Heichal.
        const FVector MenorahCenter = (MenorahSum / double(Lamps.Num())) * U + FVector(0., 0., U * 0.25);
        SpawnFireLight(MenorahCenter, 14.f, 2200.f, 1400.f, 38.f, 1.6f, 0.20f, true, 1.5f, 9.3);
    }
    for (int32 I = 0; I < Incense.Num(); ++I)
    {
        const FVector P = Incense[I];
        for (int32 K = 0; K < 3; ++K)
            Tongue(Smoke, P * U, U * .16, U * 3.6, K * 2.1);
        EmberCluster(P * U + FVector(0., 0., U * 0.08), U * 0.22, U * 1.4, 8, 21.0 + I);
        SpawnFireLight(P * U + FVector(0., 0., U * 0.14), 3.5f, 1950.f, 280.f, 14.f, 1.1f, 0.15f, false, 0.6f, 17.5 + I);
    }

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

    Batches[Amber].Color = FLinearColor(3.2f, 0.85f, 0.08f, .52f);
    Batches[Core].Color = FLinearColor(6.5f, 3.8f, 0.9f, .86f);
    Batches[Embers].Color = FLinearColor(5.5f, 1.9f, 0.25f, .84f);
    Batches[Smoke].Color = FLinearColor(.78f, .74f, .68f, .052f);
    Batches[Water].Color = Batches[SurveyWater].Color = FLinearColor(.08f, .27f, .38f, .54f);
    for (auto &B : Batches)
    {
        if (B.Rest.IsEmpty())
            continue;
        auto Mesh = NewObject<UProceduralMeshComponent>(GetOwner());
        Mesh->SetupAttachment(&B == &Batches[SurveyWater] ? SurveyRoot : this);
        Mesh->SetTranslucentSortPriority(&B == &Batches[Embers] ? 3 : &B == &Batches[Core] ? 2 : &B == &Batches[Amber] ? 1 : 0);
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
            if (Layer == Embers)
            {
                const double Cycle = FMath::Frac(Seconds * (0.24 + 0.16 * FMath::Frac(V.Phase * 7.13)) + V.Phase);
                const double Spin = V.Phase * 2. * UE_DOUBLE_PI + Cycle * 5.2;
                const double Radial = V.Radius * (0.22 + 0.95 * FMath::Pow(Cycle, 0.75));
                P.X += FMath::Cos(Spin) * Radial;
                P.Y += FMath::Sin(Spin) * Radial;
                P.Z += Cycle * V.Height;
                continue;
            }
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
                FLinearColor(.08f, .26f + .03f * Wave, .37f + .04f * Wave, .52f));
        }
    for (auto &Fire : FireLights)
    {
        if (!Fire.Light.IsValid())
            continue;
        const double T = Seconds + Fire.Phase;
        const float Flicker = 1.f
            + 0.08f * static_cast<float>(FMath::Sin(T * 7.3))
            + 0.05f * static_cast<float>(FMath::Sin(T * 13.7 + 1.4))
            + 0.04f * static_cast<float>(FMath::Cos(T * 3.1));
        Fire.Light->SetIntensity(Fire.BaseIntensity * Flicker);
        if (Fire.JitterCm > 0.f)
        {
            Fire.Light->SetRelativeLocation(Fire.RestLocation + FVector(
                Fire.JitterCm * FMath::Sin(T * 5.9),
                Fire.JitterCm * FMath::Cos(T * 4.7 + 0.9),
                Fire.JitterCm * 0.45f * FMath::Sin(T * 8.3)));
        }
    }
    Animate(false);
}

void UTemplePackFxComponent::OnComponentDestroyed(bool bDestroyingHierarchy)
{
    for (auto &Item : Imported)
        if (Item.Mesh.IsValid() && !bDestroyingHierarchy)
            Item.Mesh->SetRelativeLocation(Item.Rest);
    for (auto &Fire : FireLights)
        if (Fire.Light.IsValid() && !bDestroyingHierarchy)
            Fire.Light->DestroyComponent();
    FireLights.Reset();
    for (auto &B : Batches)
        if (B.Mesh.IsValid() && !bDestroyingHierarchy)
            B.Mesh->DestroyComponent();
    Super::OnComponentDestroyed(bDestroyingHierarchy);
}
