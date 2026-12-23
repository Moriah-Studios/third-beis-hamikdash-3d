#include "TemplePackFx.h"
#include "TemplePackData.h"
#include "Components/PointLightComponent.h"
#include "Engine/Texture2D.h"
#include "Engine/World.h"
#include "Components/StaticMeshComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "CollisionQueryParams.h"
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
            I == 0 ? (Tent ? 450.f : 1200.f) : 260.f,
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
        SpawnFireLight(MenorahCenter, 36.f, 2200.f, 1400.f, 38.f, 1.6f, 0.20f, true, 1.5f, 9.3);
    }
    for (int32 I = 0; I < Incense.Num(); ++I)
    {
        const FVector P = Incense[I];
        for (int32 K = 0; K < 3; ++K)
            Tongue(Smoke, P * U, U * .16, U * 3.6, K * 2.1);
        EmberCluster(P * U + FVector(0., 0., U * 0.08), U * 0.22, U * 1.4, 8, 21.0 + I);
        SpawnFireLight(P * U + FVector(0., 0., U * 0.14), 3.5f, 1950.f, 280.f, 14.f, 1.1f, 0.15f, false, 0.6f, 17.5 + I);
    }

    if (Third && !bHasStream)
        Stream(Path, AmahMeters);
    if (!bHasBasin)
    {
        if (First)
            Basin(FVector(-38, 46, 7.98) * U, U * (15. / UE_DOUBLE_PI - 1. / 6.));
        else if (Tent)
            Basin(FVector(-80, 3.8, .04 + 1.86 * 1.2) * U, U * 1.39 * 1.2);
        else if (Ezra)
            Basin(FVector(-35, 16.5, 16.04 + 1.86 * 1.3) * U, U * 1.39 * 1.3);
        else
            Basin((Third ? FVector(-24, 16, 6.756) : FVector(-35, 16.5, 18.796)) * U, U * 1.813);
    }
    if (!bHasShiloach && Ezra)
        Pool(FVector(-1300, 62600, -6184), 1490, 1590);
    else if (!bHasShiloach && (Third || Era == "bayis_sheni"))
        Pool(FVector(-1200, 63000, -6234), 1620, 1820);

    Batches[Amber].Color = FLinearColor(4800.f, 1275.f, 120.f, .52f);
    Batches[Core].Color = FLinearColor(9750.f, 5700.f, 1350.f, .86f);
    Batches[Embers].Color = FLinearColor(8250.f, 2850.f, 375.f, .84f);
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
        const bool bFlow = FlowingWater && (&B == &Batches[Water] || &B == &Batches[SurveyWater]);
        B.Tint = Mesh->CreateDynamicMaterialInstance(0, bFlow ? FlowingWater.Get() : Surface && White ? Surface.Get() : Solid.Get());
        if (!bFlow && B.Tint.IsValid() && White)
            B.Tint->SetTextureParameterValue(TEXT("SlateUI"), White);
    }
    Animate(true);
}

void UTemplePackFxComponent::BindWater(USceneComponent *Root)
{
    if (!FlowingWater)
        FlowingWater = LoadObject<UMaterialInterface>(nullptr,
            TEXT("/Game/TempleMaterials/M_FlowingWater.M_FlowingWater"), nullptr, LOAD_NoWarn);
    TArray<USceneComponent *> Children;
    Root->GetChildrenComponents(true, Children);
    for (auto Child : Children)
    {
        auto Mesh = Cast<UStaticMeshComponent>(Child);
        if (!Mesh || !Mesh->IsVisible())
            continue;
        auto Node = Mesh->GetAttachParent();
        const FString Name = Node && !Node->ComponentTags.IsEmpty()
            ? Node->ComponentTags[0].ToString().ToLower() : FString();
        // Convert the custom-shader Fire Lion (ari-ravutz, Yoma 21b) into glowing translucent HDR fire.
        if (Surface && White && Name.Contains(TEXT("ari-ravutz")))
        {
            const bool bCore = Name.Contains(TEXT("core"));
            Mesh->SetCastShadow(false);
            Mesh->bCastContactShadow = false;
            Mesh->SetTranslucentSortPriority(bCore ? 2 : 1);
            const FLinearColor FireCol = bCore
                ? FLinearColor(9300.f, 5100.f, 975.f, 0.86f)
                : FLinearColor(5400.f, 1425.f, 150.f, 0.54f);
            for (int32 Slot = 0; Slot < Mesh->GetNumMaterials(); ++Slot)
            {
                auto Tint = Mesh->CreateDynamicMaterialInstance(Slot, Surface);
                if (!Tint)
                    continue;
                Tint->SetTextureParameterValue(TEXT("SlateUI"), White);
                Tint->SetVectorParameterValue(TEXT("TintColorAndOpacity"), FireCol);
                FireStatues.Add(FFireStatue{Mesh, Tint, Mesh->GetRelativeScale3D(), bCore, FireStatues.Num() * 1.3});
            }
            continue;
        }
        if (!FlowingWater || Mesh->ComponentTags.IsEmpty()) continue;
        for (int32 Slot = 0; Slot < Mesh->GetNumMaterials(); ++Slot)
        {
            const FString Prefix = FString::Printf(TEXT("Water%d_"), Slot);
            const FName *Tag = Mesh->ComponentTags.FindByPredicate([&](const FName &T) {
                return T.ToString().StartsWith(Prefix);
            });
            if (!Tag) continue;
            const FString Flow = Tag->ToString().Mid(Prefix.Len());
            auto *Original = Mesh->GetMaterial(Slot);
            auto *Tint = Mesh->CreateDynamicMaterialInstance(Slot, FlowingWater);
            if (!Tint) continue;
            const bool Falls = Flow == TEXT("Fall");
            const bool Path = Flow == TEXT("Path");
            bHasStream |= Flow == TEXT("River");
            bHasBasin |= Flow == TEXT("Basin");
            bHasShiloach |= Flow == TEXT("Shiloach");
            const bool Current = Flow == TEXT("River") || Flow == TEXT("Channel");
            const float Speed = Falls ? 1.35f : Path ? .29f : Current ? .36f : .085f;
            Tint->SetScalarParameterValue(TEXT("FlowSpeed"), Speed);
            Tint->SetScalarParameterValue(TEXT("UsePath"), Path ? 1.f : 0.f);
            Tint->SetVectorParameterValue(TEXT("FlowDirection"), Falls ? FLinearColor(0, 0, -1) : FLinearColor(1, 0, 0));
            Imported.Add(FImportedWater{Mesh, Tint, Original, Slot});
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
        if (Wet && FlowingWater && B.Tint.IsValid())
        {
            B.Tint->SetScalarParameterValue(TEXT("FlowTime"), float(Seconds));
            if (!bCreate) continue; // do not re-upload the same water vertices per frame
        }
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
        if (B.Tint.IsValid() && !(Wet && FlowingWater))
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

void UTemplePackFxComponent::BindLivingPeople(USceneComponent *Root)
{
    if (!Root)
        return;
    UWorld *World = GetWorld();
    TArray<USceneComponent *> Children;
    Root->GetChildrenComponents(true, Children);

    auto ClassifyPart = [](const FString &LowerName, EPersonPartRole &OutRole, bool &OutSeated) -> bool
    {
        if (!LowerName.StartsWith(TEXT("har-habayis:")) && !LowerName.StartsWith(TEXT("har-habayis-far:")))
            return false;
        const int32 ColonIdx = LowerName.Find(TEXT(":"));
        const FString Part = (ColonIdx >= 0 ? LowerName.Mid(ColonIdx + 1) : LowerName).TrimStartAndEnd();
        if (Part == TEXT("flame") || Part == TEXT("steam") || Part == TEXT("coin")
            || Part == TEXT("stone") || Part == TEXT("bronze") || Part == TEXT("wares"))
            return false;
        OutSeated = (Part == TEXT("seated") || Part == TEXT("sacredseated"));
        if (Part == TEXT("head") || Part == TEXT("flathat") || Part == TEXT("spodik")
            || Part == TEXT("kippah") || Part == TEXT("serugah") || Part == TEXT("sacredhead")
            || Part == TEXT("shorn") || Part == TEXT("bare") || Part == TEXT("childhead")
            || Part == TEXT("womanveil") || Part == TEXT("womansheitel") || Part == TEXT("womanhat")
            || Part == TEXT("man") || Part == TEXT("elder"))
            OutRole = EPersonPartRole::Head;
        else if (Part == TEXT("arm") || Part == TEXT("sleeve") || Part == TEXT("hand"))
            OutRole = EPersonPartRole::Arm;
        else if (Part == TEXT("foot"))
            OutRole = EPersonPartRole::Foot;
        else if (Part == TEXT("rod") || Part == TEXT("cage") || Part == TEXT("basket")
                 || Part == TEXT("satchel") || Part == TEXT("scroll") || Part == TEXT("patch"))
            OutRole = EPersonPartRole::Prop;
        else
            OutRole = EPersonPartRole::Body;
        return true;
    };

    struct FPendingPart
    {
        UInstancedStaticMeshComponent *Ism = nullptr;
        int32 Index = INDEX_NONE;
        FTransform RestWorld = FTransform::Identity;
        EPersonPartRole Role = EPersonPartRole::Body;
        bool bSeated = false;
    };
    TArray<FPendingPart> PendingParts;
    TSet<UInstancedStaticMeshComponent *> IsmSet;
    TArray<const AActor *> IgnoreActors;
    IgnoreActors.Add(Root->GetOwner());

    for (USceneComponent *Child : Children)
    {
        if (!Child || !Child->IsVisible())
            continue;
        if (auto Ism = Cast<UInstancedStaticMeshComponent>(Child))
        {
            USceneComponent *TagNode = Ism->GetAttachParent();
            if (!TagNode || TagNode->ComponentTags.IsEmpty())
                continue;
            const FString LowerName = TagNode->ComponentTags[0].ToString().ToLower();
            EPersonPartRole Role = EPersonPartRole::Body;
            bool bSeated = false;
            if (!ClassifyPart(LowerName, Role, bSeated))
                continue;
            const int32 Count = Ism->GetInstanceCount();
            if (Count <= 0)
                continue;
            IsmSet.Add(Ism);
            for (int32 I = 0; I < Count; ++I)
            {
                FTransform InstWorld;
                if (Ism->GetInstanceTransform(I, InstWorld, true))
                    PendingParts.Add(FPendingPart{Ism, I, InstWorld, Role, bSeated});
            }
            continue;
        }
        // Individual sculpted/articulated figures (Kohanim/Levi'im on Mizbeach, ramp, duchan).
        if (!Child->ComponentTags.IsEmpty())
        {
            bool bHasBody = false;
            bool bHasRootJoint = false;
            for (USceneComponent *Sub : Child->GetAttachChildren())
            {
                if (!Sub || Sub->ComponentTags.IsEmpty())
                    continue;
                const FString SubTag = Sub->ComponentTags[0].ToString().ToLower();
                if (SubTag == TEXT("body"))
                    bHasBody = true;
                else if (SubTag == TEXT("joint: root"))
                    bHasRootJoint = true;
            }
            if (bHasBody && bHasRootJoint)
                StandaloneFigures.Add(FStandaloneFigure{Child, Child->GetRelativeTransform(), StandaloneFigures.Num() * 1.73});
        }
    }

    // Sort body parts first so each cluster pivots on its torso/robe anchor.
    PendingParts.Sort([](const FPendingPart &A, const FPendingPart &B) {
        return static_cast<uint8>(A.Role) < static_cast<uint8>(B.Role);
    });

    constexpr double ClusterXY2 = 42.0 * 42.0;
    constexpr double ClusterZ = 195.0;
    constexpr int32 MaxClusters = 900;
    struct FBuildCluster
    {
        FVector Pivot = FVector::ZeroVector;
        float YawRad = 0.f;
        TArray<FPendingPart> Parts;
    };
    TArray<FBuildCluster> Built;
    for (const FPendingPart &Part : PendingParts)
    {
        const FVector Pos = Part.RestWorld.GetLocation();
        int32 Match = INDEX_NONE;
        for (int32 C = 0; C < Built.Num(); ++C)
        {
            const double DX = Pos.X - Built[C].Pivot.X;
            const double DY = Pos.Y - Built[C].Pivot.Y;
            if (DX * DX + DY * DY <= ClusterXY2 && FMath::Abs(Pos.Z - Built[C].Pivot.Z) <= ClusterZ)
            {
                Match = C;
                break;
            }
        }
        if (Match == INDEX_NONE)
        {
            if (Built.Num() >= MaxClusters)
                continue;
            Match = Built.Num();
            FBuildCluster NewCluster;
            NewCluster.Pivot = Pos;
            NewCluster.YawRad = FMath::DegreesToRadians(static_cast<float>(Part.RestWorld.Rotator().Yaw));
            Built.Add(MoveTemp(NewCluster));
        }
        else if (Pos.Z < Built[Match].Pivot.Z)
        {
            Built[Match].Pivot.Z = Pos.Z;
        }
        Built[Match].Parts.Add(Part);
    }

    for (int32 C = 0; C < Built.Num(); ++C)
    {
        const FBuildCluster &Src = Built[C];
        FPersonCluster Cls;
        Cls.Pivot = Src.Pivot;
        Cls.BaseYawRad = Src.YawRad;
        Cls.Phase = double(C) * 1.937 + 0.41;
        for (const FPendingPart &P : Src.Parts)
            if (P.bSeated)
                Cls.bSeated = true;
        const FQuat BaseYawQuat(FVector::UpVector, Cls.BaseYawRad);
        const FQuat InvYawQuat = BaseYawQuat.Inverse();
        for (const FPendingPart &P : Src.Parts)
        {
            FPersonPartRef Ref;
            Ref.Ism = P.Ism;
            Ref.InstanceIndex = P.Index;
            Ref.LocalOffset = InvYawQuat.RotateVector(P.RestWorld.GetLocation() - Cls.Pivot);
            Ref.LocalRot = (InvYawQuat * P.RestWorld.GetRotation()).GetNormalized();
            Ref.RestScale = P.RestWorld.GetScale3D();
            Ref.Role = P.Role;
            Ref.SideSign = Ref.LocalOffset.Y >= 0.0 ? 1.f : -1.f;
            Cls.Parts.Add(Ref);
        }

        // Bind-time clearance trace so standing strollers only patrol open paved lanes.
        const uint32 Hash = static_cast<uint32>(C) * 2654435761u;
        if (!Cls.bSeated && World && (Hash % 100u) < 45u)
        {
            const FVector Axis(FMath::Cos(Cls.BaseYawRad), FMath::Sin(Cls.BaseYawRad), 0.0);
            const FVector ProbeStart = Cls.Pivot + FVector(0.0, 0.0, 95.0);
            FCollisionQueryParams Params(SCENE_QUERY_STAT(TempleCrowdPath), false);
            for (const AActor *Ign : IgnoreActors)
                if (Ign) Params.AddIgnoredActor(Ign);
            FHitResult FwdHit, BackHit, FloorFwd, FloorBack;
            const bool bWallFwd = World->LineTraceSingleByChannel(FwdHit, ProbeStart, ProbeStart + Axis * 180.0, ECC_Visibility, Params);
            const bool bWallBack = World->LineTraceSingleByChannel(BackHit, ProbeStart, ProbeStart - Axis * 180.0, ECC_Visibility, Params);
            const FVector EndFwd = Cls.Pivot + Axis * 140.0;
            const FVector EndBack = Cls.Pivot - Axis * 140.0;
            const bool bFloorFwd = World->LineTraceSingleByChannel(FloorFwd, EndFwd + FVector(0, 0, 120), EndFwd - FVector(0, 0, 120), ECC_Visibility, Params)
                && FloorFwd.ImpactNormal.Z >= 0.55f && FMath::Abs(FloorFwd.ImpactPoint.Z - Cls.Pivot.Z) <= 32.0;
            const bool bFloorBack = World->LineTraceSingleByChannel(FloorBack, EndBack + FVector(0, 0, 120), EndBack - FVector(0, 0, 120), ECC_Visibility, Params)
                && FloorBack.ImpactNormal.Z >= 0.55f && FMath::Abs(FloorBack.ImpactPoint.Z - Cls.Pivot.Z) <= 32.0;
            if (!bWallFwd && !bWallBack && bFloorFwd && bFloorBack)
            {
                Cls.bStroller = true;
                Cls.WalkAxis = Axis;
                Cls.WalkSpanCm = 140.0 + double(Hash % 120u);
                Cls.WalkSpeedCm = 95.0 + double((Hash >> 8) % 35u);
            }
        }
        PersonClusters.Add(MoveTemp(Cls));
    }

    for (UInstancedStaticMeshComponent *Ism : IsmSet)
        AnimatedIsms.AddUnique(Ism);
}

void UTemplePackFxComponent::AnimatePeople()
{
    if (PersonClusters.IsEmpty() && StandaloneFigures.IsEmpty())
        return;

    for (const FStandaloneFigure &Fig : StandaloneFigures)
    {
        USceneComponent *Comp = Fig.Root.Get();
        if (!Comp)
            continue;
        const double T = Seconds + Fig.Phase;
        const float Breath = 1.f + 0.010f * static_cast<float>(FMath::Sin(T * 1.9));
        const float SwayYaw = 3.2f * static_cast<float>(FMath::Sin(T * 0.55));
        const float SwayPitch = 1.1f * static_cast<float>(FMath::Sin(T * 0.92 + 0.7));
        FTransform Cur = Fig.Rest;
        Cur.SetRotation((Fig.Rest.GetRotation() * FRotator(SwayPitch, SwayYaw, 0.f).Quaternion()).GetNormalized());
        const FVector BaseScale = Fig.Rest.GetScale3D();
        Cur.SetScale3D(FVector(BaseScale.X, BaseScale.Y, BaseScale.Z * Breath));
        Comp->SetRelativeTransform(Cur);
    }

    if (PersonClusters.IsEmpty())
        return;

    TSet<UInstancedStaticMeshComponent *> DirtyIsms;
    for (const FPersonCluster &Cls : PersonClusters)
    {
        const double T = Seconds + Cls.Phase;
        double WalkOffset = 0.0;
        double YawOffset = 0.0;
        double StrideAmp = 0.0;
        double StepPhase = 0.0;
        if (Cls.bStroller && Cls.WalkSpeedCm > 1.0 && Cls.WalkSpanCm > 1.0)
        {
            const double LegDur = Cls.WalkSpanCm / Cls.WalkSpeedCm;
            constexpr double TurnDur = 0.9;
            const double Period = 2.0 * (LegDur + TurnDur);
            const double Mod = FMath::Fmod(T, Period);
            if (Mod < LegDur)
            {
                const double U = Mod / LegDur;
                WalkOffset = (U - 0.5) * Cls.WalkSpanCm;
                YawOffset = 0.0;
                StrideAmp = FMath::Clamp(FMath::Min(U, 1.0 - U) * 8.0, 0.0, 1.0);
            }
            else if (Mod < LegDur + TurnDur)
            {
                const double U = (Mod - LegDur) / TurnDur;
                const double Ease = U * U * (3.0 - 2.0 * U);
                WalkOffset = 0.5 * Cls.WalkSpanCm;
                YawOffset = UE_DOUBLE_PI * Ease;
                StrideAmp = 0.0;
            }
            else if (Mod < 2.0 * LegDur + TurnDur)
            {
                const double U = (Mod - LegDur - TurnDur) / LegDur;
                WalkOffset = (0.5 - U) * Cls.WalkSpanCm;
                YawOffset = UE_DOUBLE_PI;
                StrideAmp = FMath::Clamp(FMath::Min(U, 1.0 - U) * 8.0, 0.0, 1.0);
            }
            else
            {
                const double U = (Mod - 2.0 * LegDur - TurnDur) / TurnDur;
                const double Ease = U * U * (3.0 - 2.0 * U);
                WalkOffset = -0.5 * Cls.WalkSpanCm;
                YawOffset = UE_DOUBLE_PI * (1.0 + Ease);
                StrideAmp = 0.0;
            }
            StepPhase = T * 5.6;
        }
        const double Sway = Cls.bStroller ? 0.0 : FMath::Sin(T * 0.72) * 0.035;
        const double Breath = 1.0 + 0.012 * FMath::Sin(T * 1.85);
        const double Bob = StrideAmp * 2.2 * FMath::Abs(FMath::Sin(StepPhase));
        const double HeadGlance = FMath::Sin(T * 0.61 + Cls.Phase * 0.3) * (Cls.bStroller ? 0.08 : 0.15);
        const FQuat ClusterYawQuat(FVector::UpVector, Cls.BaseYawRad + YawOffset + Sway);
        const FVector ClusterBasePos = Cls.Pivot + Cls.WalkAxis * WalkOffset + FVector(0.0, 0.0, Bob);

        for (const FPersonPartRef &Part : Cls.Parts)
        {
            UInstancedStaticMeshComponent *Ism = Part.Ism.Get();
            if (!Ism || Part.InstanceIndex < 0 || Part.InstanceIndex >= Ism->GetInstanceCount())
                continue;
            FVector Local = Part.LocalOffset;
            FQuat ExtraRot = FQuat::Identity;
            FVector Scale = Part.RestScale;
            if (Part.Role == EPersonPartRole::Head)
            {
                ExtraRot = FQuat(FVector::UpVector, HeadGlance);
            }
            else if (Part.Role == EPersonPartRole::Arm)
            {
                const double Swing = StrideAmp * Part.SideSign * 0.27 * FMath::Sin(StepPhase);
                ExtraRot = FQuat(FVector::RightVector, Swing);
                Local.X += StrideAmp * Part.SideSign * 7.5 * FMath::Sin(StepPhase);
            }
            else if (Part.Role == EPersonPartRole::Foot)
            {
                const double Stride = StrideAmp * Part.SideSign * FMath::Sin(StepPhase);
                Local.X += Stride * 11.0;
                Local.Z += FMath::Max(0.0, StrideAmp * Part.SideSign * FMath::Cos(StepPhase)) * 3.5;
            }
            else if (Part.Role == EPersonPartRole::Body)
            {
                Scale.Z *= static_cast<float>(Breath);
            }
            const FVector WorldPos = ClusterBasePos + ClusterYawQuat.RotateVector(Local);
            const FQuat WorldRot = (ClusterYawQuat * ExtraRot * Part.LocalRot).GetNormalized();
            Ism->UpdateInstanceTransform(Part.InstanceIndex, FTransform(WorldRot, WorldPos, Scale), true, false, true);
            DirtyIsms.Add(Ism);
        }
    }
    for (UInstancedStaticMeshComponent *Ism : DirtyIsms)
        if (Ism)
            Ism->MarkRenderStateDirty();
}

void UTemplePackFxComponent::TickComponent(float Delta, ELevelTick Type, FActorComponentTickFunction *Function)
{
    Super::TickComponent(Delta, Type, Function);
    Seconds += Delta;
    Imported.RemoveAllSwap([](const FImportedWater &Item) { return !Item.Mesh.IsValid(); });
    for (auto &Item : Imported)
        if (Item.Material.IsValid())
            Item.Material->SetScalarParameterValue(TEXT("FlowTime"), float(Seconds));
    for (auto &Statue : FireStatues)
    {
        if (!Statue.Mesh.IsValid() || !Statue.Material.IsValid())
            continue;
        const double T = Seconds + Statue.Phase;
        const float Flicker = 1.f + 0.10f * static_cast<float>(FMath::Sin(T * 5.7))
            + 0.06f * static_cast<float>(FMath::Cos(T * 11.3));
        const float Breath = 1.f + 0.015f * static_cast<float>(FMath::Sin(T * 2.4));
        Statue.Mesh->SetRelativeScale3D(FVector(
            Statue.RestScale.X * (1.f + 0.008f * static_cast<float>(FMath::Sin(T * 2.4))),
            Statue.RestScale.Y * (1.f + 0.008f * static_cast<float>(FMath::Sin(T * 2.4))),
            Statue.RestScale.Z * Breath));
        const FLinearColor BaseCol = Statue.bCore
            ? FLinearColor(9300.f, 5100.f, 975.f, 0.86f)
            : FLinearColor(5400.f, 1425.f, 150.f, 0.54f);
        Statue.Material->SetVectorParameterValue(TEXT("TintColorAndOpacity"),
            FLinearColor(BaseCol.R * Flicker, BaseCol.G * Flicker, BaseCol.B * Flicker, BaseCol.A));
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
    PeopleTickAccum += Delta;
    if (PeopleTickAccum >= 1.0 / 30.0)
    {
        PeopleTickAccum = 0.0;
        AnimatePeople();
    }
    Animate(false);
}

void UTemplePackFxComponent::OnComponentDestroyed(bool bDestroyingHierarchy)
{
    for (auto &Item : Imported)
        if (Item.Mesh.IsValid() && !bDestroyingHierarchy && Item.Mesh->GetMaterial(Item.Slot) == Item.Material.Get())
            Item.Mesh->SetMaterial(Item.Slot, Item.Original.Get());
    Imported.Reset();
    for (auto &Statue : FireStatues)
        if (Statue.Mesh.IsValid() && !bDestroyingHierarchy)
            Statue.Mesh->SetRelativeScale3D(Statue.RestScale);
    for (auto &Fig : StandaloneFigures)
        if (Fig.Root.IsValid() && !bDestroyingHierarchy)
            Fig.Root->SetRelativeTransform(Fig.Rest);
    FireStatues.Reset();
    PersonClusters.Reset();
    StandaloneFigures.Reset();
    AnimatedIsms.Reset();
    for (auto &Fire : FireLights)
        if (Fire.Light.IsValid() && !bDestroyingHierarchy)
            Fire.Light->DestroyComponent();
    FireLights.Reset();
    for (auto &B : Batches)
        if (B.Mesh.IsValid() && !bDestroyingHierarchy)
            B.Mesh->DestroyComponent();
    Super::OnComponentDestroyed(bDestroyingHierarchy);
}
