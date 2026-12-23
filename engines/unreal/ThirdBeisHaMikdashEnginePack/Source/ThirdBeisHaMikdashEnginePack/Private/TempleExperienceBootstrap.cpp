#include "TempleExperienceBootstrap.h"
#include "TempleRendering.h"
#include "TempleAccountClient.h"
#include "TempleExplorerPawn.h"
#include "TemplePackDownloader.h"
#include "TemplePackLoader.h"
#include "TemplePackSlateOverlay.h"
#include "Camera/CameraComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/PostProcessComponent.h"
#include "Components/RectLightComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/VolumetricCloudComponent.h"
#include "Engine/Engine.h"
#include "Engine/GameViewportClient.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "TimerManager.h"
#include "GameFramework/GameUserSettings.h"
#include "GameFramework/PlayerController.h"
#include "HAL/IConsoleManager.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Misc/App.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "NiagaraComponent.h"
#include "NiagaraFunctionLibrary.h"
#include "NiagaraSystem.h"
#include "UObject/ConstructorHelpers.h"
#include <cstdio>

namespace
{
struct FService
{
    float Until;
    const TCHAR* Id;
    const TCHAR* English;
    const TCHAR* Hebrew;
};
constexpr FService Services[] = {
    {9, TEXT("tamid_morning"), TEXT("Morning Tamid"), TEXT("תמיד של שחר")},
    {14.5f, TEXT("midday_korbanos"), TEXT("Midday offerings"), TEXT("קרבנות היום")},
    {17.25f, TEXT("tamid_afternoon"), TEXT("Afternoon Tamid"), TEXT("תמיד של בין הערביים")},
    {19, TEXT("evening_lamps"), TEXT("Evening lamps"), TEXT("הדלקת הנרות")},
    {24, TEXT("night_watch"), TEXT("Night watch"), TEXT("שמירת הלילה")}
};
}

ATempleExperienceBootstrap::ATempleExperienceBootstrap()
{
    PrimaryActorTick.bCanEverTick = true;
    ApiBaseUrl = TEXT("https://mikdash.app");
    SetRootComponent(CreateDefaultSubobject<USceneComponent>(TEXT("Rig")));
    Sun = CreateDefaultSubobject<UDirectionalLightComponent>(TEXT("Sun"));
    Moon = CreateDefaultSubobject<UDirectionalLightComponent>(TEXT("Moon"));
    auto Sky = CreateDefaultSubobject<USkyLightComponent>(TEXT("Sky"));
    auto Air = CreateDefaultSubobject<USkyAtmosphereComponent>(TEXT("Air"));
    Fog = CreateDefaultSubobject<UExponentialHeightFogComponent>(TEXT("Fog"));
    auto Clouds = CreateDefaultSubobject<UVolumetricCloudComponent>(TEXT("Clouds"));
    PostProcess = CreateDefaultSubobject<UPostProcessComponent>(TEXT("PostProcess"));
    USceneComponent* Parts[] = {Sun, Moon, Sky, Air, Fog, Clouds, PostProcess};
    for (auto Part : Parts)
    {
        Part->SetupAttachment(RootComponent);
        Part->SetMobility(EComponentMobility::Movable);
    }
    Sun->SetAtmosphereSunLight(true);
    Moon->SetAtmosphereSunLight(true);
    Moon->SetAtmosphereSunLightIndex(1);
    Sun->SetUseTemperature(true);
    Moon->SetUseTemperature(true);
    // Screen-space contact shadows keep thin vessel legs, Menorah branches, columns, and character feet grounded.
    Sun->DynamicShadowDistanceMovableLight = 35000.f;
    Sun->DynamicShadowCascades = 4;
    Sun->ContactShadowLength = 0.035f;
    Sun->bCastCloudShadows = true;
    Sun->CloudShadowStrength = 0.35f;
    if (auto* CloudMaterial = LoadObject<UMaterialInterface>(nullptr,
        TEXT("/Engine/EngineSky/VolumetricClouds/m_SimpleVolumetricCloud_Inst.m_SimpleVolumetricCloud_Inst"),
        nullptr, LOAD_NoWarn))
        Clouds->SetMaterial(CloudMaterial);
    else
        Clouds->SetVisibility(false);
    Sun->ContactShadowCastingIntensity = 0.85f;
    Moon->ContactShadowLength = 0.025f;
    Moon->ContactShadowCastingIntensity = 0.65f;
    // Golden-hour volumetric atmospheric light shafts through the Temple gates and colonnades (synced with web GodraysPass).
    Sun->bEnableLightShaftOcclusion = true;
    Sun->OcclusionMaskDarkness = 0.30f;
    Sun->bEnableLightShaftBloom = true;
    Sun->BloomScale = 0.18f;
    Sun->BloomThreshold = 1.6f;
    // Jerusalem (~750 m ASL) clear Mediterranean atmosphere with warm limestone ground bounce and ozone Chappuis parity.
    Air->BottomRadius = 6360.0f;
    Air->GroundAlbedo = FColor(214, 196, 166);
    Air->RayleighScatteringScale = 0.0331f;
    Air->MieScatteringScale = 0.0021f;
    Air->MieAnisotropy = 0.78f;
    Air->OtherAbsorptionScale = 0.001881f; // Earth ozone Chappuis absorption (km^-1); 1.0 was 531x too strong.
    Air->MultiScatteringFactor = 1.0f;
    Air->AerialPespectiveViewDistanceScale = 0.85f;
    // Crisp Jerusalem dry-air aerial perspective: 140 m clear foreground keeps the entire Temple Mount sharp and warm.
    Fog->FogDensity = 0.00055f;
    Fog->FogHeightFalloff = 0.22f;
    Fog->StartDistance = 14000.0f;
    Fog->FogInscatteringLuminance = FLinearColor(0.72f, 0.78f, 0.86f);
    Fog->bEnableVolumetricFog = true;
    Fog->VolumetricFogScatteringDistribution = 0.25f;
    Fog->VolumetricFogExtinctionScale = 0.35f;
    Fog->VolumetricFogDistance = 24000.0f;
    // Warm sunlit Jerusalem limestone bounce in the lower sky hemisphere (keep bLowerHemisphereIsBlack=false so shadows stay warm).
    Sky->bRealTimeCapture = true;
    Sky->Intensity = 1.0f;
    Sky->bLowerHemisphereIsBlack = false;
    Sky->LowerHemisphereColor = FLinearColor(0.46f, 0.39f, 0.29f, 1.0f);
    // Unbound filmic tone curve, Lumen GI & reflections, balanced bloom, SSAO, vignette, and clamped auto-exposure.
    PostProcess->bUnbound = true;
    PostProcess->bEnabled = true;
    auto& PP = PostProcess->Settings;
    PP.bOverride_DynamicGlobalIlluminationMethod = true;
    PP.DynamicGlobalIlluminationMethod = EDynamicGlobalIlluminationMethod::Lumen;
    PP.bOverride_ReflectionMethod = true;
    PP.ReflectionMethod = EReflectionMethod::Lumen;
    PP.bOverride_LumenSceneLightingQuality = true;
    PP.LumenSceneLightingQuality = 1.5f;
    PP.bOverride_LumenFinalGatherQuality = true;
    PP.LumenFinalGatherQuality = 1.5f;
    PP.bOverride_LumenReflectionQuality = true;
    PP.LumenReflectionQuality = 1.5f;
    PP.bOverride_LumenFrontLayerTranslucencyReflections = true;
    PP.LumenFrontLayerTranslucencyReflections = true;
    PP.bOverride_ToneCurveAmount = true;
    PP.ToneCurveAmount = 1.0f;
    PP.bOverride_FilmSlope = true;
    PP.FilmSlope = 0.92f;
    PP.bOverride_FilmToe = true;
    PP.FilmToe = 0.56f;
    PP.bOverride_FilmShoulder = true;
    PP.FilmShoulder = 0.26f;
    PP.bOverride_FilmBlackClip = true;
    PP.FilmBlackClip = 0.0f;
    PP.bOverride_FilmWhiteClip = true;
    PP.FilmWhiteClip = 0.04f;
    PP.bOverride_VignetteIntensity = true;
    PP.VignetteIntensity = 0.14f;
    PP.bOverride_BloomIntensity = true;
    PP.BloomIntensity = 0.22f;
    PP.bOverride_BloomThreshold = true;
    PP.BloomThreshold = 1.35f;
    PP.bOverride_AmbientOcclusionIntensity = true;
    PP.AmbientOcclusionIntensity = 0.45f;
    PP.bOverride_AmbientOcclusionRadius = true;
    PP.AmbientOcclusionRadius = 140.0f;
    PP.bOverride_AutoExposureMethod = true;
    PP.AutoExposureMethod = EAutoExposureMethod::AEM_Histogram;
    PP.bOverride_AutoExposureBias = true;
    PP.AutoExposureBias = TempleRendering::DayBias;
    PP.bOverride_AutoExposureMinBrightness = true;
    PP.AutoExposureMinBrightness = TempleRendering::MinEV;
    PP.bOverride_AutoExposureMaxBrightness = true;
    PP.AutoExposureMaxBrightness = TempleRendering::MaxEV;
    PP.bOverride_HistogramLogMin = PP.bOverride_HistogramLogMax = true;
    PP.HistogramLogMin = -6.f;
    PP.HistogramLogMax = 22.f;
    PP.bOverride_AutoExposureSpeedUp = PP.bOverride_AutoExposureSpeedDown = true;
    PP.AutoExposureSpeedUp = 8.f;
    PP.AutoExposureSpeedDown = 3.f;
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Sphere(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> Material(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    Shape = Sphere.Object;
    Tint = Material.Object;
}

void ATempleExperienceBootstrap::BeginPlay()
{
    Super::BeginPlay();
    std::fprintf(stderr, "TemplePack: Bootstrap BeginPlay\n");
    std::fflush(stderr);
    auto PC = GetWorld()->GetFirstPlayerController();
    if (!PC || !PC->IsLocalController())
        return;
    Loader = Cast<ATemplePackLoader>(UGameplayStatics::GetActorOfClass(this, ATemplePackLoader::StaticClass()));
    bOwnLoader = !Loader;
    if (bOwnLoader)
        Loader = GetWorld()->SpawnActor<ATemplePackLoader>();
    if (!Loader)
        return;
    Loader->bEnableNaniteOnImportedMeshes = bEnableNaniteOnImportedMeshes;
    Loader->OnLayersChanged.AddDynamic(this, &ATempleExperienceBootstrap::Refresh);
    Loader->OnError.AddDynamic(this, &ATempleExperienceBootstrap::Failed);
    Account = NewObject<UTempleAccountClient>(this);
    Account->OnAccountChanged.AddDynamic(this, &ATempleExperienceBootstrap::OnAccountUpdated);
    Account->Initialize(ApiBaseUrl);
    SetGraphicsQuality(GraphicsQuality);
    std::fprintf(stderr, "TemplePack: GraphicsQuality ready\n");
    std::fflush(stderr);
    SetSolarHour(SolarHour);
    const FVector Start = Loader->GetActorLocation() + FVector(12500, 0, 4200);
    const FRotator Facing(0, 180, 0);
    if (auto Existing = Cast<ATempleExplorerPawn>(PC->GetPawn()))
        Existing->SetActorLocationAndRotation(Start, Facing);
    else
    {
        Previous = PC->GetPawn();
        Explorer = GetWorld()->SpawnActor<ATempleExplorerPawn>(Start, Facing);
        if (Explorer.IsValid())
            PC->Possess(Explorer.Get());
    }
    PC->SetControlRotation(Facing);
    if (bShowBuiltInSlateHud && GetWorld()->GetGameViewport())
    {
        Overlay = SNew(STemplePackOverlay).Bootstrap(this);
        GetWorld()->GetGameViewport()->AddViewportWidgetContent(Overlay.ToSharedRef());
        bOldCursor = PC->bShowMouseCursor;
        PC->bShowMouseCursor = true;
        PC->SetInputMode(FInputModeGameAndUI());
    }
    if (PackDirectory.IsEmpty())
        PackDirectory = ATemplePackLoader::BundledPackDirectory();
    if (!PackDirectory.IsEmpty())
    {
        std::fprintf(stderr, "TemplePack: Deferring bundled pack load (%s) until first frame presents\n", TCHAR_TO_UTF8(*PackDirectory));
        std::fflush(stderr);
        const FString BundledPath = PackDirectory;
        TWeakObjectPtr<ATempleExperienceBootstrap> WeakSelf(this);
        FTimerHandle LaunchTimer;
        GetWorld()->GetTimerManager().SetTimer(LaunchTimer, [WeakSelf, BundledPath]() {
            if (WeakSelf.IsValid())
                WeakSelf->Ready(true, BundledPath);
        }, 0.15f, false);
    }
    else
    {
        Downloader = NewObject<UTemplePackDownloader>(this);
        Downloader->OnCompleted.AddDynamic(this, &ATempleExperienceBootstrap::Ready);
        Downloader->Download(ReleaseTag);
    }
}

void ATempleExperienceBootstrap::Ready(bool Success, FString Path)
{
    if (!Success)
        Failed(Path);
    else if (IsValid(Loader) && Loader->LoadPackFromDirectory(Path) && !Loader->LoadEra(TEXT("bayis_shlishi")))
        Failed(TEXT("Missing initial era"));
}

void ATempleExperienceBootstrap::Failed(FString Reason)
{
    UE_LOG(LogTemp, Error, TEXT("Temple Pack: %s"), *Reason);
    FailureReason = Reason;
    bFailed = true;
    // Always surface errors in Shipping builds where UE_LOG is compiled out.
    std::fprintf(stderr, "TemplePack ERROR: %s\n", TCHAR_TO_UTF8(*Reason));
    std::fflush(stderr);
    FFileHelper::SaveStringToFile(Reason + LINE_TERMINATOR, *(FPaths::ProjectSavedDir() / TEXT("TemplePackError.txt")));
    if (Overlay)
        Overlay->Rebuild();
}

FString ATempleExperienceBootstrap::AvodahLabel(bool Hebrew) const
{
    const auto& Service = Services[Window == INDEX_NONE ? 4 : Window];
    return Hebrew ? Service.Hebrew : Service.English;
}

void ATempleExperienceBootstrap::SetTimelapse(bool bEnabled)
{
    bSolarTimelapse = bEnabled;
    if (Overlay)
        Overlay->Rebuild();
}

void ATempleExperienceBootstrap::SetGraphicsQuality(int32 Level)
{
    GraphicsQuality = FMath::Clamp(Level, -1, 3);
    if (!FApp::CanEverRender() || IsRunningCommandlet())
        return;

    auto SetCVarInt = [](const TCHAR *Name, int32 Value) {
        if (IConsoleVariable *Var = IConsoleManager::Get().FindConsoleVariable(Name))
            Var->Set(Value, ECVF_SetByGameSetting);
    };
    auto SetCVarFloat = [](const TCHAR *Name, float Value) {
        if (IConsoleVariable *Var = IConsoleManager::Get().FindConsoleVariable(Name))
            Var->Set(Value, ECVF_SetByGameSetting);
    };

    if (UGameUserSettings *Settings = GEngine ? GEngine->GetGameUserSettings() : nullptr)
    {
        const FIntPoint DesktopRes = Settings->GetDesktopResolution();
        if (DesktopRes.X >= 640 && DesktopRes.Y >= 480 && Settings->GetScreenResolution().X < 640)
        {
            Settings->SetScreenResolution(DesktopRes);
            Settings->SetFullscreenMode(EWindowMode::WindowedFullscreen);
        }

        if (GraphicsQuality < 0)
        {
            // Auto: benchmark actual CPU/GPU once (reuse cached benchmark on subsequent launches) + TSR Dynamic Resolution.
            if (Settings->GetLastGPUBenchmarkResult() <= 0.f)
            {
                Settings->RunHardwareBenchmark(4, 1.0f, 1.0f);
                Settings->ApplyHardwareBenchmarkResults();
            }
            Settings->SetDynamicResolutionEnabled(true);
            const int32 Detected = Settings->GetOverallScalabilityLevel();
            SetCVarInt(TEXT("r.DynamicRes.OperationMode"), 2);
            SetCVarFloat(TEXT("r.DynamicRes.MinScreenPercentage"), Detected <= 1 ? 55.f : 65.f);
            SetCVarFloat(TEXT("r.DynamicRes.MaxScreenPercentage"), 100.f);
            SetCVarFloat(TEXT("r.DynamicRes.FrameTimeBudget"), 16.6f);
#if !PLATFORM_LINUX
            SetCVarInt(TEXT("r.Lumen.HardwareRayTracing"), Detected >= 2 ? 1 : 0);
#else
            SetCVarInt(TEXT("r.Lumen.HardwareRayTracing"), 0);
#endif
            SetCVarInt(TEXT("r.VolumetricFog"), Detected >= 1 ? 1 : 0);
            if (Fog)
                Fog->bEnableVolumetricFog = Detected >= 1;
        }
        else
        {
            Settings->SetOverallScalabilityLevel(GraphicsQuality);
            const bool bUseDynRes = GraphicsQuality <= 2;
            Settings->SetDynamicResolutionEnabled(bUseDynRes);
            static constexpr float Scales[] = {0.65f, 0.80f, 0.90f, 1.0f};
            Settings->SetResolutionScaleNormalized(Scales[GraphicsQuality]);
            SetCVarInt(TEXT("r.DynamicRes.OperationMode"), bUseDynRes ? 2 : 0);
            SetCVarFloat(TEXT("r.DynamicRes.MinScreenPercentage"), GraphicsQuality == 0 ? 50.f : GraphicsQuality == 1 ? 60.f : 75.f);
            SetCVarFloat(TEXT("r.DynamicRes.MaxScreenPercentage"), GraphicsQuality == 0 ? 75.f : GraphicsQuality == 1 ? 88.f : 100.f);
            SetCVarFloat(TEXT("r.DynamicRes.FrameTimeBudget"), 16.6f);
#if !PLATFORM_LINUX
            SetCVarInt(TEXT("r.Lumen.HardwareRayTracing"), GraphicsQuality >= 2 ? 1 : 0);
#else
            SetCVarInt(TEXT("r.Lumen.HardwareRayTracing"), 0);
#endif
            SetCVarInt(TEXT("r.VolumetricFog"), GraphicsQuality >= 1 ? 1 : 0);
            if (Fog)
                Fog->bEnableVolumetricFog = GraphicsQuality >= 1;
        }
        Settings->ApplySettings(false);
    }

    if (Overlay)
        Overlay->Rebuild();
}

void ATempleExperienceBootstrap::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    if (!bSolarTimelapse || DeltaSeconds <= 0.f)
        return;
    const bool bScenicWindow = (SolarHour >= 5.0f && SolarHour <= 7.0f) || (SolarHour >= 16.5f && SolarHour <= 19.5f);
    const float Rate = bScenicWindow ? 0.28f : 0.56f;
    SetSolarHour(FMath::Fmod(SolarHour + DeltaSeconds * Rate, 24.f));
}

void ATempleExperienceBootstrap::SetSolarHour(float Hour)
{
    SolarHour = FMath::IsFinite(Hour) ? FMath::Clamp(Hour, 0.f, 24.f) : 12.f;
    // Equinox at Jerusalem latitude, local solar noon due south.
    const double Angle = (SolarHour - 12.) * PI / 12.;
    const double Lat = FMath::DegreesToRadians(31.78);
    const FVector ToSun(-FMath::Sin(Angle), FMath::Sin(Lat)*FMath::Cos(Angle), FMath::Cos(Lat)*FMath::Cos(Angle));
    Sun->SetWorldRotation((-ToSun).Rotation());
    Moon->SetWorldRotation(ToSun.Rotation());
    // Incident lux. Keep a twilight overlap as the two lights cross the horizon.
    const float SunZ = static_cast<float>(ToSun.Z);
    Sun->SetIntensity(TempleRendering::NoonLux * FMath::SmoothStep(-0.08f, 0.52f, SunZ));
    Moon->SetIntensity(TempleRendering::MoonLux * (1.f - FMath::SmoothStep(-0.25f, 0.02f, SunZ)));
    Sun->SetTemperature(3100.f + 2500.f * FMath::Clamp(SunZ * 1.8f, 0.f, 1.f));
    Moon->SetTemperature(7200.f - 600.f * SunZ);
    // Low-sun golden-hour god-rays and dawn Kidron Valley mist bank (burns off cleanly by midday).
    const float GoldenBand = FMath::SmoothStep(-0.04f, 0.14f, SunZ) * (1.f - FMath::SmoothStep(0.24f, 0.58f, SunZ));
    const float DawnMist = (SolarHour >= 4.75f && SolarHour <= 8.5f)
        ? FMath::SmoothStep(4.75f, 6.0f, SolarHour) * (1.f - FMath::SmoothStep(6.8f, 8.5f, SolarHour))
        : 0.f;
    Sun->BloomScale = FMath::Lerp(0.025f, 0.09f, GoldenBand);
    if (PostProcess)
    {
        const float NightAlpha = 1.f - FMath::SmoothStep(-0.08f, 0.12f, SunZ);
        PostProcess->Settings.BloomIntensity = FMath::Lerp(0.18f, 0.32f, FMath::Max(NightAlpha, GoldenBand * 0.7f));
        PostProcess->Settings.AutoExposureBias = FMath::Lerp(TempleRendering::DayBias, 0.30f, NightAlpha);
    }
    if (Fog)
    {
        const FLinearColor NightAir(0.05f, 0.07f, 0.14f);
        const FLinearColor GoldenAir(0.92f, 0.64f, 0.38f);
        const FLinearColor MiddayAir(0.72f, 0.78f, 0.86f);
        const float DawnAlpha = FMath::SmoothStep(-0.12f, 0.08f, SunZ);
        const float DayAlpha = FMath::SmoothStep(0.06f, 0.45f, SunZ);
        Fog->SetFogInscatteringColor(FMath::Lerp(FMath::Lerp(NightAir, GoldenAir, DawnAlpha), MiddayAir, DayAlpha));
        Fog->SetFogDensity(FMath::Lerp(0.00025f, 0.0012f, FMath::Max(DawnMist, GoldenBand * 0.40f)));
        Fog->VolumetricFogExtinctionScale = FMath::Lerp(0.20f, 0.53f, FMath::Max(GoldenBand, DawnMist * 0.85f));
    }
    int32 Next = SolarHour < 5.5f ? 4 : 0;
    while (Next < 4 && SolarHour >= Services[Next].Until)
        ++Next;
    if (Next != Window)
    {
        Window = Next;
        RebindEffects();
    }
}

void ATempleExperienceBootstrap::ClearEffects()
{
    for (auto Part : Spawned)
        if (Part.IsValid())
            Part->DestroyComponent();
    Spawned.Reset();
}

void ATempleExperienceBootstrap::Refresh()
{
    if (Overlay)
        Overlay->Rebuild();
    RebindEffects();
}

void ATempleExperienceBootstrap::OnAccountUpdated()
{
    if (IsValid(Account) && Account->bHasFreshRemotePrefs)
    {
        Account->bHasFreshRemotePrefs = false;
        if (IsValid(Loader))
        {
            if (!Account->RemoteAmahStandard.IsEmpty())
                Loader->ApplyAmahStandard(Account->RemoteAmahStandard);
            if (!Account->RemoteRealismMode.IsEmpty())
                Loader->bRealistic = Account->RemoteRealismMode == TEXT("realistic");
        }
        if (Overlay && !Account->RemoteLang.IsEmpty())
            Overlay->ApplyRemoteLanguage(Account->RemoteLang);
    }
    if (Overlay)
        Overlay->Rebuild();
}

void ATempleExperienceBootstrap::SaveCurrentViewToCloud(FString Title)
{
    if (!IsValid(Account) || !Account->bSignedIn || !IsValid(Loader))
        return;
    auto Pawn = Cast<ATempleExplorerPawn>(UGameplayStatics::GetPlayerPawn(this, 0));
    FVector EyeWorld = Pawn ? Pawn->GetActorLocation() + FVector(0, 0, 77) : FVector::ZeroVector;
    FVector ForwardWorld = FVector::ForwardVector;
    float Fov = 55.f;
    if (Pawn)
    {
        if (auto Cam = Pawn->FindComponentByClass<UCameraComponent>())
        {
            EyeWorld = Cam->GetComponentLocation();
            ForwardWorld = Cam->GetForwardVector();
            Fov = Cam->FieldOfView;
        }
    }
    const FVector PosAmos = Loader->WorldToAmos(EyeWorld);
    const FVector TargetAmos = Loader->WorldToAmos(EyeWorld + ForwardWorld * 2400.);
    Account->SaveViewBookmark(Title, Loader->ActiveEra, PosAmos, TargetAmos, Fov, SolarHour, Loader->bCutaway, Loader->Options);
}

void ATempleExperienceBootstrap::SaveCurrentShittosToCloud(FString Name)
{
    if (!IsValid(Account) || !Account->bSignedIn || !IsValid(Loader))
        return;
    Account->SaveShittahPreset(Name, Loader->Options);
}

void ATempleExperienceBootstrap::ApplyCloudBookmark(const FTempleCloudBookmark &Bookmark)
{
    if (!IsValid(Loader))
        return;
    if (!Bookmark.EraId.IsEmpty() && Bookmark.EraId != Loader->ActiveEra)
        Loader->LoadEra(Bookmark.EraId);
    if (Bookmark.bHasSolarHour)
    {
        if (bSolarTimelapse)
            SetTimelapse(false);
        SetSolarHour(Bookmark.SolarHour);
    }
    if (Bookmark.bCutaway != Loader->bCutaway)
        Loader->ToggleCutaway();
    FString LastKey, LastVal;
    for (const auto &Opt : Bookmark.ShittahOptions)
    {
        if (Opt.Key == TEXT("amahStandard"))
        {
            Loader->ApplyAmahStandard(Opt.Value);
            continue;
        }
        if (Loader->Options.Contains(Opt.Key))
        {
            Loader->Options.Add(Opt.Key, Opt.Value);
            LastKey = Opt.Key;
            LastVal = Opt.Value;
        }
    }
    if (!LastKey.IsEmpty())
        Loader->ApplyShittah(LastKey, LastVal);
    if (Bookmark.bHasCamera)
    {
        if (auto Pawn = Cast<ATempleExplorerPawn>(UGameplayStatics::GetPlayerPawn(this, 0)))
            Pawn->FlyTo(Loader->WorldAmos(Bookmark.PosAmos), Loader->WorldAmos(Bookmark.TargetAmos), Bookmark.Fov, 1.25);
    }
}

void ATempleExperienceBootstrap::ApplyCloudPreset(const FTempleCloudPreset &Preset)
{
    if (!IsValid(Loader))
        return;
    FString LastKey, LastVal;
    for (const auto &Opt : Preset.Options)
    {
        if (Opt.Key == TEXT("amahStandard"))
        {
            Loader->ApplyAmahStandard(Opt.Value);
            continue;
        }
        if (Loader->Options.Contains(Opt.Key))
        {
            Loader->Options.Add(Opt.Key, Opt.Value);
            LastKey = Opt.Key;
            LastVal = Opt.Value;
        }
    }
    if (!LastKey.IsEmpty())
        Loader->ApplyShittah(LastKey, LastVal);
}

void ATempleExperienceBootstrap::RebindEffects()
{
    ClearEffects();
    if (!IsValid(Loader))
        return;
    bool bLampGlow = false;
    for (const auto& Anchor : Loader->Anchors)
    {
        USceneComponent* Socket = Anchor.Component;
        if (!IsValid(Socket))
            continue;
        auto Spawn = [&](const TSoftObjectPtr<UNiagaraSystem>& Asset, FVector Size, FLinearColor Color)
        {
            if (auto System = Asset.LoadSynchronous())
            {
                auto FX = UNiagaraFunctionLibrary::SpawnSystemAttached(System, Socket, NAME_None, FVector::ZeroVector,
                    FRotator::ZeroRotator, EAttachLocation::KeepRelativeOffset, false);
                if (FX)
                    Spawned.Add(FX);
                return;
            }
            auto Marker = NewObject<UStaticMeshComponent>(this);
            Marker->SetupAttachment(Socket);
            Marker->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            Marker->SetCastShadow(false);
            Marker->SetStaticMesh(Shape);
            Marker->SetAbsolute(false, true, true);
            Marker->RegisterComponent();
            Marker->SetWorldScale3D(Size / 100.);
            Marker->SetWorldLocation(Socket->GetComponentLocation() + FVector(0, 0, Size.Z / 2));
            if (auto MID = Marker->CreateDynamicMaterialInstance(0, Tint))
                MID->SetVectorParameterValue(TEXT("Color"), Color);
            Spawned.Add(Marker);

            // Limit fallback lighting to the altar and one shared lamp glow.
            const bool Lamp = Anchor.Id.StartsWith(TEXT("vfx-menorah-lamp-"));
            if (Color.R > 1 && (!Lamp || !bLampGlow))
            {
                bLampGlow |= Lamp;
                auto Glow = NewObject<URectLightComponent>(this);
                Glow->SetMobility(EComponentMobility::Movable);
                Glow->SetupAttachment(Socket);
                Glow->SetAbsolute(false, true, true);
                Glow->SetCastShadows(false);
                Glow->SetLightColor(FLinearColor(1.f, .42f, .12f));
                Glow->SetIntensity(Lamp ? 18.f : 450.f);
                Glow->SetAttenuationRadius(Lamp ? 120.f : 450.f);
                Glow->SetSourceWidth(Lamp ? 8.f : 80.f);
                Glow->SetSourceHeight(Lamp ? 4.f : 80.f);
                Glow->RegisterComponent();
                Glow->SetWorldLocationAndRotation(Socket->GetComponentLocation() +
                    FVector(0, 0, Lamp ? 6 : 65), FRotator(-90, 0, 0));
                Spawned.Add(Glow);
            }
        };
        if (Anchor.Id == "vfx-altar-fire")
        {
            Spawn(Effects.AltarFire, FVector(95,95,140), FLinearColor(12,3,.1));
            // Avos 5:5, upright above the same exported fire anchor.
            Spawn(Effects.SmokePillar, FVector(24,24,900), FLinearColor(.3,.3,.3));
        }
        else if (Anchor.Id == "vfx-ketores" && (Window == 0 || Window == 2))
            Spawn(Effects.Ketores, FVector(8,8,100), FLinearColor(.6,.6,.55));
        else if (Anchor.Id.StartsWith(TEXT("vfx-menorah-lamp-")) && Window >= 3)
            Spawn(Effects.Menorah, FVector(2,2,5), FLinearColor(24,9,.3));
        else if (Anchor.Id == "vfx-water-source")
            Spawn(Effects.Spring, FVector(40,40,5), FLinearColor(.05,.45,.9));
    }
}

void ATempleExperienceBootstrap::EndPlay(const EEndPlayReason::Type Reason)
{
    if (Downloader)
        Downloader->Cancel();
    if (Account)
    {
        Account->OnAccountChanged.RemoveAll(this);
        Account->CancelPending();
    }
    ClearEffects();
    if (auto PC = GetWorld()->GetFirstPlayerController())
    {
        if (Explorer.IsValid() && PC->GetPawn() == Explorer.Get() && Previous.IsValid())
            PC->Possess(Previous.Get());
        if (Overlay)
        {
            PC->bShowMouseCursor = bOldCursor;
            PC->SetInputMode(FInputModeGameOnly());
        }
    }
    if (Overlay && GetWorld()->GetGameViewport())
        GetWorld()->GetGameViewport()->RemoveViewportWidgetContent(Overlay.ToSharedRef());
    Overlay.Reset();
    if (Explorer.IsValid())
        Explorer->Destroy();
    if (IsValid(Loader))
    {
        Loader->OnLayersChanged.RemoveAll(this);
        Loader->OnError.RemoveAll(this);
        if (bOwnLoader)
            Loader->Destroy();
    }
    Super::EndPlay(Reason);
}
