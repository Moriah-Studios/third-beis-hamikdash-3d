#pragma once
#include "CoreMinimal.h"
#include "Widgets/SCompoundWidget.h"

class ATempleExperienceBootstrap;
class SVerticalBox;
class SScrollBox;
class ATemplePackLoader;
struct FTempleText;

class THIRDBEISHAMIKDASHENGINEPACK_API STemplePackOverlay : public SCompoundWidget
{
public:
    SLATE_BEGIN_ARGS(STemplePackOverlay) {}
        SLATE_ARGUMENT(ATempleExperienceBootstrap*, Bootstrap)
    SLATE_END_ARGS()
    void Construct(const FArguments& Args);
    void Rebuild();
    void ApplyRemoteLanguage(const FString& LangCode);
    virtual void Tick(const FGeometry& Geometry, const double Time, const float Delta) override;
private:
    TWeakObjectPtr<ATempleExperienceBootstrap> Host;
    TSharedPtr<SVerticalBox> Menu;
    TSharedPtr<SScrollBox> Scroll;
    int32 Revision = INDEX_NONE;
    bool bCompact = false;
    bool bHudHidden = false;
    bool bResetScroll = true;
    FString Tab = TEXT("era");
    FString Local(const FTempleText& Value) const;
    FString ActiveEraTitle(const ATemplePackLoader *Loader) const;
    FString AmahBadgeText(const ATemplePackLoader *Loader) const;
    TSharedRef<SWidget> Button(FString Label, FString Group, FString Id, bool Selected = false);
    TSharedRef<SWidget> TopTabButton(FString Label, FString Id, bool Selected);
    TSharedRef<SWidget> DrawerItem(FString Label, FString Group, FString Id, bool Selected);
    TSharedRef<SWidget> Cinema(ATemplePackLoader *Loader);
    TSharedRef<SWidget> BottomTimeline(ATemplePackLoader *Loader);
    void BuildRail(ATemplePackLoader *Loader);
    void BuildAccountPanel(ATemplePackLoader *Loader);
    FText ZoneLabel() const;
    FText StatusLabel() const;
    FText ClockShortLabel() const;
    bool bHebrew = false;
    bool bAllEras = false;
    bool bShowOtherEraShittos = false;
    bool bRegisterMode = false;
    FString InputEmail;
    FString InputPassword;
    FString InputDisplayName;
    FString InputBookmarkTitle;
    FString InputPresetName;
    FString Study;
    FString Detail;
    FText ClockLabel() const;
    void Choose(FString Group, FString Id);
};
