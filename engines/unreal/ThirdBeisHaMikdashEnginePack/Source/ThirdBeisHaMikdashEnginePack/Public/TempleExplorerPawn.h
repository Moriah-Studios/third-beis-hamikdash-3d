#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "TempleExplorerPawn.generated.h"

UCLASS()
class THIRDBEISHAMIKDASHENGINEPACK_API ATempleExplorerPawn : public APawn
{
    GENERATED_BODY()
public:
    ATempleExplorerPawn();
    virtual void SetupPlayerInputComponent(UInputComponent* Input) override;
    virtual void Tick(float DeltaSeconds) override;
    virtual UPawnMovementComponent* GetMovementComponent() const override;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Temple")
    bool bWalk = false;
    UPROPERTY(EditAnywhere, Category="Temple", meta=(ClampMin="1", ClampMax="90"))
    float SnapDegrees = 30;
    UPROPERTY(VisibleAnywhere, Category="Temple")
    TObjectPtr<class UFloatingPawnMovement> Movement;
    UPROPERTY(VisibleAnywhere, Category="Temple")
    TObjectPtr<class USceneComponent> VROrigin;
    UPROPERTY(VisibleAnywhere, Category="Temple")
    TObjectPtr<class UCameraComponent> Camera;
    UFUNCTION(BlueprintCallable, Category="Temple")
    void FlyTo(FVector Position, FVector Target, double Fov, double Duration);
    void StopFlight();
    void SetFlightPaused(bool bPause) { bFlightPaused = bPause; }
    void RegroundAfterEraChange(const FString& EraId);
private:
    TWeakObjectPtr<class ATemplePackLoader> Loader;
    FVector FromEye = FVector::ZeroVector;
    FVector ToEye = FVector::ZeroVector;
    FQuat FromRotation = FQuat::Identity;
    FQuat ToRotation = FQuat::Identity;
    double FromFov = 90;
    double ToFov = 90;
    double FlightTime = 0;
    double FlightLength = 0;
    bool bFlightPaused = false;
    bool bCut = false;
    bool bDragging = false;
    bool bPanning = false;
    bool bHasLastMouse = false;
    FVector2D LastMouse = FVector2D::ZeroVector;
    bool bInputReady = false;
    FVector2D Stick = FVector2D::ZeroVector;
    float TurnAxis = 0;
    void Forward(float V) { Stick.X = V; }
    void Strafe(float V) { Stick.Y = V; }
    void TurnStick(float V) { TurnAxis = V; }
    bool bTurnHeld = false;
    bool bOnWalkGround = false;
    float FallSpeed = 0;
    bool StepUpMove(const FVector& DeltaXY);
};
