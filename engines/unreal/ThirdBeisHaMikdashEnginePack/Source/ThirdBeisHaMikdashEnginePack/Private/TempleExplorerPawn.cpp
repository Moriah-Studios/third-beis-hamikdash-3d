#include "TempleExplorerPawn.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/InputComponent.h"
#include "GameFramework/FloatingPawnMovement.h"
#include "GameFramework/PlayerController.h"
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
    Movement->MaxSpeed = 350;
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

void ATempleExplorerPawn::Tick(float Dt)
{
    Super::Tick(Dt);
    auto PC = Cast<APlayerController>(GetController());
    if (!PC || !PC->IsLocalController())
        return;
    if (PC->WasInputKeyJustPressed(EKeys::Escape))
    {
        PC->bShowMouseCursor = !PC->bShowMouseCursor;
        if (PC->bShowMouseCursor)
            PC->SetInputMode(FInputModeGameAndUI());
        else
            PC->SetInputMode(FInputModeGameOnly());
    }
    const bool VR = UHeadMountedDisplayFunctionLibrary::IsHeadMountedDisplayEnabled();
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
    if (!VR && (PC->IsInputKeyDown(EKeys::RightMouseButton) || !PC->bShowMouseCursor))
    {
        float X, Y;
        PC->GetInputMouseDelta(X, Y);
        AddActorWorldRotation(FRotator(0, X * .2, 0));
        Camera->SetRelativeRotation(FRotator(FMath::Clamp(Camera->GetRelativeRotation().Pitch + Y * .2, -85., 85.), 0, 0));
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
    AddMovementInput(View.Vector(), Stick.X + Pair(EKeys::W, EKeys::S) + Axis(EKeys::Gamepad_LeftY));
    AddMovementInput(FRotationMatrix(View).GetUnitAxis(EAxis::Y), Stick.Y + Pair(EKeys::D, EKeys::A) + Axis(EKeys::Gamepad_LeftX));
    if (!bWalk)
    {
        FallSpeed = 0;
        AddMovementInput(FVector::UpVector, Pair(EKeys::E, EKeys::Q) + Axis(EKeys::Gamepad_RightY));
        return;
    }
    Movement->Velocity.Z = 0;
    FallSpeed = FMath::Min(1200.f, FallSpeed + Dt * 980.f);
    FHitResult Hit;
    AddActorWorldOffset(FVector(0, 0, -FallSpeed * Dt), true, &Hit);
    if (Hit.IsValidBlockingHit())
        FallSpeed = 0;
}
