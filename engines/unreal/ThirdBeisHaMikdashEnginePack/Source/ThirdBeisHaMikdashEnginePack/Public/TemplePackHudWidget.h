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
    UFUNCTION(BlueprintImplementableEvent, Category = "Temple")
    void ShowSource(const FTempleSourceEntry &Entry);
};
