#pragma once
#include "CoreMinimal.h"
#include "Widgets/SCompoundWidget.h"

class ATempleExperienceBootstrap;
class SVerticalBox;

class THIRDBEISHAMIKDASHENGINEPACK_API STemplePackOverlay : public SCompoundWidget
{
public:
    SLATE_BEGIN_ARGS(STemplePackOverlay) {}
        SLATE_ARGUMENT(ATempleExperienceBootstrap*, Bootstrap)
    SLATE_END_ARGS()
    void Construct(const FArguments& Args);
    void Rebuild();
private:
    TWeakObjectPtr<ATempleExperienceBootstrap> Host;
    TSharedPtr<SVerticalBox> Menu;
    bool bHebrew = false;
    bool bAllEras = false;
    FString Study;
    FString Detail;
    FText ClockLabel() const;
    void Choose(FString Group, FString Id);
};
