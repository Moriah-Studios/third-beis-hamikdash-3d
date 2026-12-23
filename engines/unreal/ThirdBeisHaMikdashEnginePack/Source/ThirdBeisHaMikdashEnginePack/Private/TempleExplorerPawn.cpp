#include "TempleExplorerPawn.h"
#include "Camera/CameraComponent.h"
#include "Camera/PlayerCameraManager.h"
#include "TemplePackLoader.h"
#include "Engine/World.h"
#include "Engine/EngineTypes.h"
#include "Engine/HitResult.h"
#include "CollisionQueryParams.h"
#include "CollisionShape.h"
#include "Kismet/GameplayStatics.h"
#include "Components/CapsuleComponent.h"
#include "Components/InputComponent.h"
#include "GameFramework/FloatingPawnMovement.h"
#include "GameFramework/PlayerController.h"
#include "Framework/Application/SlateApplication.h"
#include "Layout/WidgetPath.h"
#include "HeadMountedDisplayFunctionLibrary.h"
#include "InputCoreTypes.h"
#include "MotionControllerComponent.h"

ATempleExplorerPawn::ATempleExplorerPawn()
{
    PrimaryActorTick.bCanEverTick = true;
    auto Capsule = CreateDefaultSubobject<UCapsuleComponent>(TEXT("Body"));
    Capsule->InitCapsuleSize(22, 88);
    Capsule->SetCollisionProfileName(TEXT("Pawn"));
    SetRootComponent(Capsule);
    Movement = CreateDefaultSubobject<UFloatingPawnMovement>(TEXT("Movement"));
    Movement->SetUpdatedComponent(Capsule);
    Movement->MaxSpeed = 2400.f;
    Movement->Acceleration = 16000.f;
    Movement->Deceleration = 28000.f;
    Movement->TurningBoost = 12.f;
    VROrigin = CreateDefaultSubobject<USceneComponent>(TEXT("VROrigin"));
    VROrigin->SetupAttachment(Capsule);
    VROrigin->SetRelativeLocation(FVector(0, 0, -88));
    Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("View"));
    Camera->SetupAttachment(VROrigin);
    Camera->SetRelativeRotation(FRotator(-15, 0, 0));
    Camera->SetRelativeLocation(FVector(0, 0, 165));
    for (FName Hand : {FName(TEXT("Left")), FName(TEXT("Right"))})
    {
        auto Motion = CreateDefaultSubobject<UMotionControllerComponent>(Hand);
        Motion->SetupAttachment(VROrigin);
        Motion->SetTrackingMotionSource(Hand);
    }
}

UPawnMovementComponent* ATempleExplorerPawn::GetMovementComponent() const
{
    return Movement;
}

void ATempleExplorerPawn::SetupPlayerInputComponent(UInputComponent* Input)
{
    Super::SetupPlayerInputComponent(Input);
    Input->BindAxis(TEXT("TempleForward"), this, &ATempleExplorerPawn::Forward);
    Input->BindAxis(TEXT("TempleStrafe"), this, &ATempleExplorerPawn::Strafe);
    Input->BindAxis(TEXT("TempleTurn"), this, &ATempleExplorerPawn::TurnStick);
}

void ATempleExplorerPawn::StopFlight()
{
    if (bCut && FlightLength > 0 && FlightTime < FlightLength * .5)
        if (auto PC = Cast<APlayerController>(GetController()))
            if (PC->PlayerCameraManager)
                PC->PlayerCameraManager->StopCameraFade();
    FlightLength = 0;
    bFlightPaused = false;
}

void ATempleExplorerPawn::FlyTo(FVector Position, FVector Target, double Fov, double Duration)
{
    if (UHeadMountedDisplayFunctionLibrary::IsHeadMountedDisplayEnabled())
        return;
    StopFlight();
    Movement->StopMovementImmediately();
    bWalk = false;
    FromEye = Camera->GetComponentLocation();
    FromRotation = Camera->GetComponentQuat();
    FromFov = Camera->FieldOfView;
    ToEye = Position;
    ToRotation = (Target - Position).Rotation().Quaternion();
    ToFov = FMath::Clamp(Fov, 15., 110.);
    FlightLength = FMath::Max(.01, Duration);
    FlightTime = 0.;
    bFlightPaused = false;
    // A dissolve across an obstructed segment avoids a camera travelling through a solid.
    FCollisionQueryParams Query;
    Query.AddIgnoredActor(this);
    bCut = GetWorld()->LineTraceTestByChannel(FromEye, ToEye, ECC_Pawn, Query);
    if (bCut)
    {
        FlightLength = FMath::Min(.48, FlightLength);
        if (auto PC = Cast<APlayerController>(GetController()))
            if (PC->PlayerCameraManager)
                PC->PlayerCameraManager->StartCameraFade(0, 1, FlightLength * .5, FLinearColor::Black, false, true);
    }
}

void ATempleExplorerPawn::Tick(float Dt)
{
    Super::Tick(Dt);
    auto PC = Cast<APlayerController>(GetController());
    if (!PC || !PC->IsLocalController())
        return;
    const bool VR = UHeadMountedDisplayFunctionLibrary::IsHeadMountedDisplayEnabled();
    bool bTypingInUi = false;
    if (!VR && FSlateApplication::IsInitialized())
    {
        if (TSharedPtr<SWidget> Focused = FSlateApplication::Get().GetKeyboardFocusedWidget())
        {
            const FName WidgetType = Focused->GetType();
            bTypingInUi = WidgetType == TEXT("SEditableText") ||
                          WidgetType == TEXT("SEditableTextBox") ||
                          WidgetType == TEXT("SMultiLineEditableText") ||
                          WidgetType == TEXT("SMultiLineEditableTextBox");
        }
    }
    if (bTypingInUi)
    {
        Movement->StopMovementImmediately();
        return;
    }
    if (!VR && !bInputReady)
    {
        bInputReady = true;
        PC->bShowMouseCursor = true;
        FInputModeGameAndUI Mode;
        Mode.SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock);
        Mode.SetHideCursorDuringCapture(false);
        PC->SetInputMode(Mode);
    }
    if (!Loader.IsValid())
        Loader = Cast<ATemplePackLoader>(UGameplayStatics::GetActorOfClass(this, ATemplePackLoader::StaticClass()));
    const bool bRulerActive = Loader.IsValid() && Loader->bRuler;
    bool bUiCapture = !VR && FSlateApplication::IsInitialized() && FSlateApplication::Get().HasAnyMouseCaptor();
    if (!bUiCapture && !VR && FSlateApplication::IsInitialized() && !bDragging && !bPanning)
    {
        // Ignore viewport drags/wheel zoom when the cursor is hovering over a Slate HUD panel or open drawer.
        const FWidgetPath UnderCursor = FSlateApplication::Get().LocateWindowUnderMouse(
            FSlateApplication::Get().GetCursorPos(), FSlateApplication::Get().GetInteractiveTopLevelWindows());
        if (UnderCursor.IsValid())
        {
            const FName TopType = UnderCursor.GetLastWidget()->GetType();
            bUiCapture = TopType != TEXT("SViewport") && TopType != TEXT("SGameLayerManager") && TopType != TEXT("SWindow");
        }
    }
    const bool bRightDown = !VR && PC->IsInputKeyDown(EKeys::RightMouseButton);
    const bool bLeftDown = !VR && !bRulerActive && PC->IsInputKeyDown(EKeys::LeftMouseButton);
    const bool bMidDown = !VR && PC->IsInputKeyDown(EKeys::MiddleMouseButton);
    const bool bShiftDown = PC->IsInputKeyDown(EKeys::LeftShift) || PC->IsInputKeyDown(EKeys::RightShift);
    const bool bSlowDown = PC->IsInputKeyDown(EKeys::LeftControl) || PC->IsInputKeyDown(EKeys::RightControl) ||
                           PC->IsInputKeyDown(EKeys::LeftAlt) || PC->IsInputKeyDown(EKeys::RightAlt);
    const bool Drag = !bUiCapture && (bRightDown || (bLeftDown && !bShiftDown));
    const bool Pan = !bUiCapture && (bMidDown || (bLeftDown && bShiftDown));
    if (!Drag && !Pan)
    {
        bDragging = false;
        bPanning = false;
        bHasLastMouse = false;
    }
    if (auto L = Loader.Get())
    {
        if (PC->WasInputKeyJustPressed(EKeys::M) || PC->WasInputKeyJustPressed(EKeys::Tab))
            L->TogglePanel();
        if (PC->WasInputKeyJustPressed(EKeys::C))
            L->ToggleCutaway();
        if (PC->WasInputKeyJustPressed(EKeys::R))
            L->ToggleRuler();
        if (PC->WasInputKeyJustPressed(EKeys::SpaceBar) && L->Program())
            L->TogglePlayback();
        if (PC->WasInputKeyJustPressed(EKeys::Escape))
            L->StopProgram();
        const FKey Keys[] = {EKeys::One, EKeys::Two, EKeys::Three, EKeys::Four, EKeys::Five, EKeys::Six};
        const TCHAR *Eras[] = {TEXT("mishkan"), TEXT("shiloh"), TEXT("bayis_rishon"),
                               TEXT("bayis_sheni_ezra"), TEXT("bayis_sheni"), TEXT("bayis_shlishi")};
        for (int32 I = 0; I < 6; ++I)
            if (PC->WasInputKeyJustPressed(Keys[I]))
                L->LoadEra(Eras[I]);
        if (L->bRuler && !bRightDown && !bUiCapture && PC->WasInputKeyJustPressed(EKeys::LeftMouseButton))
        {
            FHitResult Pick;
            if (PC->GetHitResultUnderCursorByChannel(UEngineTypes::ConvertToTraceType(ECC_Visibility), true, Pick))
                L->MeasurePoint(Pick.ImpactPoint);
        }
    }
    if (!VR && FlightLength > 0.)
    {
        if (bFlightPaused && !bCut)
            return;
        const double Old = FlightTime;
        FlightTime += Dt;
        const double T = FMath::Min(1., FlightTime / FlightLength);
        if (bCut && Old < FlightLength * .5 && T >= .5 && PC->PlayerCameraManager)
            PC->PlayerCameraManager->StartCameraFade(1, 0, FlightLength * .5, FLinearColor::Black);
        const double Alpha = bCut ? (T >= .5 ? 1. : 0.) : T * T * (3. - 2. * T);
        const FRotator ViewAngle = FQuat::Slerp(FromRotation, ToRotation, Alpha).Rotator();
        const FVector Eye = FMath::Lerp(FromEye, ToEye, Alpha);
        SetActorLocationAndRotation(Eye - FVector(0, 0, 77), FRotator(0, ViewAngle.Yaw, 0));
        Camera->SetRelativeRotation(FRotator(ViewAngle.Pitch, 0, 0));
        Camera->SetFieldOfView(FMath::Lerp(FromFov, ToFov, Alpha));
        if (T >= 1.)
            StopFlight();
        return;
    }
    auto Axis = [PC](FKey Key) { return PC->GetInputAnalogKeyState(Key); };
    auto Pair = [PC](FKey A, FKey B) { return int(PC->IsInputKeyDown(A)) - int(PC->IsInputKeyDown(B)); };
    if (VR)
    {
        Camera->SetRelativeRotation(FRotator::ZeroRotator);
        Camera->SetRelativeLocation(FVector::ZeroVector);
    }
    else
        Camera->SetRelativeLocation(FVector(0, 0, 165));
    if (PC->WasInputKeyJustPressed(EKeys::F))
        bWalk = !bWalk;
    float Turn = TurnAxis + Axis(EKeys::Gamepad_RightX);
    if (FMath::Abs(Turn) < .3f)
        bTurnHeld = false;
    if (FMath::Abs(Turn) > .7f && !bTurnHeld)
    {
        AddActorWorldRotation(FRotator(0, FMath::Sign(Turn) * SnapDegrees, 0));
        bTurnHeld = true;
    }
    if (Drag || Pan)
    {
        // Use viewport cursor delta (works reliably on Linux Wayland/Hyprland, X11, and Windows without cursor capture).
        float DX = 0.f, DY = 0.f;
        float MX = 0.f, MY = 0.f;
        if (PC->GetMousePosition(MX, MY))
        {
            if (bHasLastMouse)
            {
                DX = MX - LastMouse.X;
                DY = MY - LastMouse.Y;
            }
            LastMouse = FVector2D(MX, MY);
            bHasLastMouse = true;
        }
        else
        {
            PC->GetInputMouseDelta(DX, DY);
            DY = -DY;
        }
        if (Drag)
        {
            bDragging = true;
            AddActorWorldRotation(FRotator(0, DX * 0.18, 0));
            Camera->SetRelativeRotation(FRotator(FMath::Clamp(Camera->GetRelativeRotation().Pitch - DY * 0.18, -85., 85.), 0, 0));
        }
        else if (Pan && !bWalk)
        {
            bPanning = true;
            const FRotator PanRot = Camera->GetComponentRotation();
            const FVector RightDir = FRotationMatrix(PanRot).GetUnitAxis(EAxis::Y);
            const FVector UpDir = FRotationMatrix(PanRot).GetUnitAxis(EAxis::Z);
            const float PanScale = bShiftDown ? 18.f : 10.f;
            AddActorWorldOffset((-RightDir * DX + UpDir * DY) * PanScale, false);
        }
    }
    // Mouse wheel zoom / dolly forward-back along camera sightline (matches website scroll zoom).
    if (!VR && !bUiCapture)
    {
        const float Wheel = Axis(EKeys::MouseWheelAxis)
            + (PC->WasInputKeyJustPressed(EKeys::MouseScrollUp) ? 1.f : 0.f)
            - (PC->WasInputKeyJustPressed(EKeys::MouseScrollDown) ? 1.f : 0.f);
        if (FMath::Abs(Wheel) > 0.01f)
        {
            FRotator ZoomRot = Camera->GetComponentRotation();
            if (bWalk)
                ZoomRot.Pitch = 0.f;
            const float StepCm = bWalk ? 240.f : (bShiftDown ? 2200.f : 950.f);
            AddActorWorldOffset(ZoomRot.Vector() * (Wheel * StepCm), bWalk);
        }
    }
    // Snappy, zero-float speed tuning for Explore vs Walk mode.
    if (bWalk)
    {
        Movement->MaxSpeed = bShiftDown ? 900.f : (bSlowDown ? 220.f : 440.f);
        Movement->Acceleration = 10000.f;
        Movement->Deceleration = 20000.f;
    }
    else
    {
        Movement->MaxSpeed = bShiftDown ? 6000.f : (bSlowDown ? 550.f : 2400.f);
        Movement->Acceleration = 18000.f;
        Movement->Deceleration = 32000.f;
    }
    FRotator View = Camera->GetComponentRotation();
    if (VR)
    {
        FRotator Head;
        FVector Offset;
        UHeadMountedDisplayFunctionLibrary::GetOrientationAndPosition(Head, Offset);
        View = (GetActorQuat() * Head.Quaternion()).Rotator();
    }
    View.Roll = 0;
    if (bWalk)
        View.Pitch = 0;
    const float FwdInput = Stick.X + Pair(EKeys::W, EKeys::S) + Pair(EKeys::Up, EKeys::Down) + Axis(EKeys::Gamepad_LeftY);
    const float RightInput = Stick.Y + Pair(EKeys::D, EKeys::A) + Pair(EKeys::Right, EKeys::Left) + Axis(EKeys::Gamepad_LeftX);
    AddMovementInput(View.Vector(), FwdInput);
    AddMovementInput(FRotationMatrix(View).GetUnitAxis(EAxis::Y), RightInput);
    if (!bWalk)
    {
        FallSpeed = 0;
        const bool bRiseSpace = (!Loader.IsValid() || !Loader->Program()) && PC->IsInputKeyDown(EKeys::SpaceBar);
        const float UpInput = Pair(EKeys::E, EKeys::Q) + (bRiseSpace ? 1.f : 0.f) + Axis(EKeys::Gamepad_RightY);
        AddMovementInput(FVector::UpVector, UpInput);
        return;
    }
    Movement->Velocity.Z = 0;
    FallSpeed = FMath::Min(1200.f, FallSpeed + Dt * 980.f);
    FHitResult Hit;
    AddActorWorldOffset(FVector(0, 0, -FallSpeed * Dt), true, &Hit);
    if (Hit.IsValidBlockingHit())
        FallSpeed = 0;
}

void ATempleExplorerPawn::RegroundAfterEraChange(const FString& EraId)
{
    UWorld* World = GetWorld();
    if (!World)
        return;

    const FVector Cur = GetActorLocation();
    const UCapsuleComponent* Capsule = Cast<UCapsuleComponent>(GetRootComponent());
    const float HalfHeight = Capsule ? Capsule->GetScaledCapsuleHalfHeight() : 88.f;
    const float Radius = Capsule ? Capsule->GetScaledCapsuleRadius() : 34.f;

    FCollisionQueryParams Params;
    Params.AddIgnoredActor(this);

    auto TraceFloor = [&](double X, double Y, FHitResult& OutHit) -> bool {
        const FVector Start(X, Y, 6000.0);
        const FVector End(X, Y, -4000.0);
        return World->LineTraceSingleByChannel(OutHit, Start, End, ECC_Visibility, Params)
               && OutHit.bBlockingHit
               && OutHit.ImpactNormal.Z >= 0.55f;
    };

    auto TryFindClearFloor = [&](double X, double Y, FVector& OutLocation) -> bool {
        FHitResult Hit;
        if (!TraceFloor(X, Y, Hit))
            return false;
        const FVector Candidate(X, Y, Hit.ImpactPoint.Z + HalfHeight + 4.0);
        const FCollisionShape Probe = FCollisionShape::MakeCapsule(Radius * 0.85f, HalfHeight * 0.9f);
        if (World->OverlapBlockingTestByChannel(Candidate, FQuat::Identity, ECC_Pawn, Probe, Params))
            return false;
        OutLocation = Candidate;
        return true;
    };

    if (!bWalk)
    {
        FHitResult Hit;
        if (TraceFloor(Cur.X, Cur.Y, Hit))
        {
            const double MinZ = Hit.ImpactPoint.Z + HalfHeight + 25.0;
            if (Cur.Z < MinZ)
            {
                SetActorLocation(FVector(Cur.X, Cur.Y, MinZ), false, nullptr, ETeleportType::TeleportPhysics);
                FallSpeed = 0.f;
                if (Movement)
                    Movement->Velocity = FVector::ZeroVector;
            }
        }
        return;
    }

    FVector TargetLoc = Cur;
    bool bFound = false;
    const bool bTentEra = (EraId == TEXT("mishkan") || EraId == TEXT("shiloh"));
    const bool bSkipLocal = bTentEra && FVector2D(Cur.X, Cur.Y).Size() > 3500.0;

    if (!bSkipLocal)
    {
        bFound = TryFindClearFloor(Cur.X, Cur.Y, TargetLoc);
        if (!bFound)
        {
            constexpr double Radii[] = {100.0, 200.0, 350.0, 550.0};
            constexpr int32 Angles = 8;
            for (double RingRadius : Radii)
            {
                for (int32 i = 0; i < Angles; ++i)
                {
                    const double Angle = i * (UE_TWO_PI / Angles);
                    const double ProbeX = Cur.X + FMath::Cos(Angle) * RingRadius;
                    const double ProbeY = Cur.Y + FMath::Sin(Angle) * RingRadius;
                    if (TryFindClearFloor(ProbeX, ProbeY, TargetLoc))
                    {
                        bFound = true;
                        break;
                    }
                }
                if (bFound)
                    break;
            }
        }
    }

    if (!bFound)
    {
        if (!Loader.IsValid())
            Loader = Cast<ATemplePackLoader>(UGameplayStatics::GetActorOfClass(this, ATemplePackLoader::StaticClass()));

        auto AmosToWorldXY = [&](double AmahX, double AmahZ) -> FVector2D {
            if (const ATemplePackLoader* L = Loader.Get())
            {
                const FVector P = L->WorldAmos(FVector(AmahX, 0.0, AmahZ));
                return FVector2D(P.X, P.Y);
            }
            return FVector2D(AmahX * 48.0, AmahZ * 48.0);
        };

        // Era-specific open courtyard fallback coordinates in amos (East X, South Z).
        FVector2D Fallbacks[3];
        if (bTentEra)
        {
            Fallbacks[0] = AmosToWorldXY(-45.0, 12.0);
            Fallbacks[1] = AmosToWorldXY(-48.0, 0.0);
            Fallbacks[2] = AmosToWorldXY(-70.0, 14.0);
        }
        else if (EraId == TEXT("bayis_rishon"))
        {
            Fallbacks[0] = AmosToWorldXY(10.0, 18.0);
            Fallbacks[1] = AmosToWorldXY(-32.0, 28.0);
            Fallbacks[2] = AmosToWorldXY(10.0, 0.0);
        }
        else if (EraId == TEXT("bayis_sheni_ezra") || EraId == TEXT("bayis_sheni"))
        {
            Fallbacks[0] = AmosToWorldXY(95.0, 0.0);
            Fallbacks[1] = AmosToWorldXY(60.0, 0.0);
            Fallbacks[2] = AmosToWorldXY(10.0, 22.0);
        }
        else
        {
            Fallbacks[0] = AmosToWorldXY(140.0, 0.0);
            Fallbacks[1] = AmosToWorldXY(120.0, 25.0);
            Fallbacks[2] = AmosToWorldXY(28.0, 18.0);
        }

        for (const FVector2D& Fallback : Fallbacks)
        {
            if (TryFindClearFloor(Fallback.X, Fallback.Y, TargetLoc))
            {
                bFound = true;
                break;
            }
        }
    }

    if (bFound)
    {
        SetActorLocation(TargetLoc, false, nullptr, ETeleportType::TeleportPhysics);
        FallSpeed = 0.f;
        if (Movement)
            Movement->Velocity = FVector::ZeroVector;
    }
}
