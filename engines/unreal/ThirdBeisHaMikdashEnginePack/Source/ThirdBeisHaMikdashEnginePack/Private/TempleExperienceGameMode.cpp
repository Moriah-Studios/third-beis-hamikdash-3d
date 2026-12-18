// SPDX-License-Identifier: MIT
#include "TempleExperienceGameMode.h"
#include "TempleExperienceBootstrap.h"
#include "TempleExplorerPawn.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"

ATempleExperienceGameMode::ATempleExperienceGameMode()
{
    DefaultPawnClass = ATempleExplorerPawn::StaticClass();
}

void ATempleExperienceGameMode::BeginPlay()
{
    Super::BeginPlay();
    // The bootstrap owns cursor state and resolves local content before HTTP.
    if (!UGameplayStatics::GetActorOfClass(this, ATempleExperienceBootstrap::StaticClass()))
        GetWorld()->SpawnActor<ATempleExperienceBootstrap>(FVector::ZeroVector, FRotator::ZeroRotator);
}
