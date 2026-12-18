#pragma once
#include "CoreMinimal.h"
#include "Blueprint/UserWidget.h"
#include "TemplePackData.h"
#include "TemplePackHudWidget.generated.h"

class ATemplePackLoader;

UCLASS(Blueprintable)
class THIRDBEISHAMIKDASHENGINEPACK_API UTemplePackHudWidget : public UUserWidget
{
    GENERATED_BODY()
  public:
    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Temple", meta = (ExposeOnSpawn = "true"))
    TObjectPtr<ATemplePackLoader> Loader;
    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Temple")
    bool bHebrew = false;
    UFUNCTION(BlueprintPure, Category = "Temple")
    FText Localize(const FTempleText &Value) const;
    UFUNCTION(BlueprintPure, Category = "Temple")
    FText Heading(FString Group) const;
    UFUNCTION(BlueprintPure, Category = "Temple")
    TArray<FTempleChoice> Choices(FString Group) const;
    UFUNCTION(BlueprintCallable, Category = "Temple")
    bool SelectChoice(FString Group, FString Id);
    UFUNCTION(BlueprintPure, Category = "Temple")
    TArray<FTempleSourceEntry> Sources(FString EraId) const;
    UFUNCTION(BlueprintPure, Category = "Temple")
    TArray<FTempleSourceEntry> SourceSection(FString EraId, bool bArchaeology) const;
    UFUNCTION(BlueprintPure, Category = "Temple")
    TArray<FTempleKedushahZone> KedushahZones(FString EraId) const;
    UFUNCTION(BlueprintPure, Category = "Temple")
    TArray<FTempleTzafonStrip> TzafonStrips() const;
    UFUNCTION(BlueprintPure, Category = "Temple")
    TArray<FTempleSequenceStage> SequenceStages(FString EraId, FString SequenceId) const;
    UFUNCTION(BlueprintPure, Category = "Temple")
    TArray<FTempleStackLayer> SanctuaryStack() const;
    UFUNCTION(BlueprintPure, Category = "Temple")
    FTempleProgram ActiveProgram() const;
    UFUNCTION(BlueprintImplementableEvent, Category = "Temple")
    void ShowSource(const FTempleSourceEntry &Entry);
};
