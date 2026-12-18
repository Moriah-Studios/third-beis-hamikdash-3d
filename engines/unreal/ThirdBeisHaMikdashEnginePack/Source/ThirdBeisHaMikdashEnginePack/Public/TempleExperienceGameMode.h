// SPDX-License-Identifier: MIT
#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "TempleExperienceGameMode.generated.h"

UCLASS()
class THIRDBEISHAMIKDASHENGINEPACK_API ATempleExperienceGameMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    ATempleExperienceGameMode();

protected:
    virtual void BeginPlay() override;
};
