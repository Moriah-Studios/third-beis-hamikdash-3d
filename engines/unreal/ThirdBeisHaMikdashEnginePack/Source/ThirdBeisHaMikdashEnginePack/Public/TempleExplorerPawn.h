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
private:
    FVector2D Stick = FVector2D::ZeroVector;
    float TurnAxis = 0;
    void Forward(float V) { Stick.X = V; }
    void Strafe(float V) { Stick.Y = V; }
    void TurnStick(float V) { TurnAxis = V; }
    bool bTurnHeld = false;
    float FallSpeed = 0;
};
