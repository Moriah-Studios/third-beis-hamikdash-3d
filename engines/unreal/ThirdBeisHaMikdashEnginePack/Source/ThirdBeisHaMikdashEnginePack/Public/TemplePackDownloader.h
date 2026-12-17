#pragma once
#include "CoreMinimal.h"
#include "UObject/Object.h"
#include "Interfaces/IHttpRequest.h"
#include "TemplePackDownloader.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FTempleProgress, int64, ReceivedBytes);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FTempleCompletion, bool, Success, FString, DirectoryOrError);

UCLASS(Blueprintable, BlueprintType)
class THIRDBEISHAMIKDASHENGINEPACK_API UTemplePackDownloader : public UObject
{
    GENERATED_BODY()
  public:
    UPROPERTY(BlueprintAssignable, Category = "Temple")
    FTempleProgress OnProgress;
    UPROPERTY(BlueprintAssignable, Category = "Temple")
    FTempleCompletion OnCompleted;
    UFUNCTION(BlueprintCallable, Category = "Temple")
    void Download(FString ReleaseTag);
    UFUNCTION(BlueprintCallable, Category = "Temple")
    void Cancel();
    virtual void BeginDestroy() override;

  private:
    FHttpRequestPtr Request;
    FString Tag;
    uint32 Generation = 0;
    void Fetch(bool Hd, FString Expected);
};
