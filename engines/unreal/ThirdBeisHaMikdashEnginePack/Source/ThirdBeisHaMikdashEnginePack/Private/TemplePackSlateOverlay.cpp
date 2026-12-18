#include "TemplePackSlateOverlay.h"
#include "TempleExperienceBootstrap.h"
#include "TemplePackLoader.h"
#include "Widgets/Input/SButton.h"
#include "Widgets/Input/SSlider.h"
#include "Widgets/Layout/SBorder.h"
#include "Widgets/Layout/SBox.h"
#include "Widgets/Layout/SScrollBox.h"
#include "Widgets/SBoxPanel.h"
#include "Widgets/Text/STextBlock.h"

FText STemplePackOverlay::ClockLabel() const
{
    if (!Host.IsValid())
        return FText::GetEmpty();
    int32 Minutes = FMath::RoundToInt(Host->SolarHour * 60) % 1440;
    return FText::FromString(FString::Printf(TEXT("%02d:%02d  %s"), Minutes / 60, Minutes % 60,
        *Host->AvodahLabel(bHebrew)));
}

void STemplePackOverlay::Construct(const FArguments& Args)
{
    Host = Args._Bootstrap;
    SetVisibility(EVisibility::SelfHitTestInvisible);
    ChildSlot.HAlign(HAlign_Left).Padding(12)
    [
        SNew(SBox).WidthOverride(265)
        [
            SNew(SBorder).BorderBackgroundColor(FLinearColor(.04,.05,.08,.92)).Padding(10)
            [
                SNew(SVerticalBox)
                + SVerticalBox::Slot().AutoHeight()
                [
                    SNew(SButton).IsFocusable(false)
                    .Text_Lambda([this]{ return FText::FromString(bHebrew ? TEXT("English") : TEXT("עברית")); })
                    .OnClicked_Lambda([this]{ bHebrew = !bHebrew; Rebuild(); return FReply::Handled(); })
                ]
                + SVerticalBox::Slot().AutoHeight().Padding(0,8)
                [ SNew(STextBlock).Text(this, &STemplePackOverlay::ClockLabel) ]
                + SVerticalBox::Slot().AutoHeight()
                [
                    SNew(SSlider).MinValue(0).MaxValue(23.75f).StepSize(.25f).MouseUsesStep(true)
                    .Value_Lambda([this]{ return Host.IsValid() ? Host->SolarHour : 0.f; })
                    .OnValueChanged_Lambda([this](float Hour){
                        if (Host.IsValid())
                            Host->SetSolarHour(FMath::GridSnap(Hour, .25f));
                    })
                ]
                + SVerticalBox::Slot().FillHeight(1)
                [ SNew(SScrollBox) + SScrollBox::Slot()[ SAssignNew(Menu, SVerticalBox) ] ]
            ]
        ]
    ];
    Rebuild();
}

void STemplePackOverlay::Choose(FString Group, FString Id)
{
    if (!Host.IsValid() || !IsValid(Host->Loader))
        return;
    auto Loader = Host->Loader.Get();
    if (Group == "study" || Group == "detail")
    {
        if (Group == "detail")
            Detail = Detail == Id ? FString() : Id;
        else
        {
            Detail.Reset();
            if (Id == "filter")
                bAllEras = !bAllEras;
            else
                Study = Study == Id ? FString() : Id;
        }
        Rebuild();
        return;
    }
    if (Group == "era")
        Loader->LoadEra(Id);
    else if (Group == "amahStandard")
    {
        Loader->ApplyAmahStandard(Id);
        Rebuild();
    }
    else
        Loader->ApplyShittah(Group, Id);
}

void STemplePackOverlay::Rebuild()
{
    Menu->ClearChildren();
    if (!Host.IsValid() || !IsValid(Host->Loader))
        return;
    auto Loader = Host->Loader.Get();
    const auto& Pack = Loader->GetPack();
    auto Heading = [this](FString Text)
    {
        Menu->AddSlot().AutoHeight().Padding(0,9,0,3)
        [ SNew(STextBlock).AutoWrapText(true).Text(FText::FromString(Text)) ];
    };
    auto Button = [this, Loader](FString Group, FString Id, FString Text)
    {
        const bool Selected = (Group == "era" ? Loader->ActiveEra : Loader->Options.FindRef(Group)) == Id;
        Menu->AddSlot().AutoHeight().Padding(0,1)
        [
            SNew(SButton).IsFocusable(false).IsEnabled(!Selected)
            .OnClicked_Lambda([this, Group, Id]{ Choose(Group, Id); return FReply::Handled(); })
            [ SNew(STextBlock).AutoWrapText(true).Text(FText::FromString(Text)) ]
        ];
    };
    if (Host->bFailed)
        Heading(bHebrew ? TEXT("שגיאה בטעינה") : TEXT("Load error · see Output Log"));
    if (Loader->ActiveEra.IsEmpty())
    {
        if (!Host->bFailed)
            Heading(bHebrew ? TEXT("טוען") : TEXT("Loading…"));
        return;
    }
    Heading(bHebrew ? TEXT("תקופה") : TEXT("Era"));
    for (const auto& C : Pack.Choices)
        if (C.ControlId == "era" && Pack.Manifest.Eras.ContainsByPredicate([&](const auto& E){ return E.Id == C.Id; }))
            Button(C.ControlId, C.Id, bHebrew ? C.Label.He : C.Label.En);
    auto Local = [this](const FTempleText& Value) { return bHebrew ? Value.He : Value.En; };
    Button(TEXT("study"), TEXT("torah"), bHebrew ? TEXT("מקורות התורה") : TEXT("Torah Sources"));
    Button(TEXT("study"), TEXT("archaeology"), bHebrew ? TEXT("הקשר ארכאולוגי") : TEXT("Archaeological Context"));
    if (!Pack.Zones.IsEmpty())
        Button(TEXT("study"), TEXT("zones"), bHebrew ? TEXT("דרגות הקדושה") : TEXT("Levels of Kedushah"));
    auto IsGuideStage = [&](const FTempleSequenceStage& S) {
        return S.SequenceId == "korbanos" && (S.Era == Loader->ActiveEra || S.Era == "all");
    };
    if (Pack.Stages.ContainsByPredicate(IsGuideStage))
        Button(TEXT("study"), TEXT("korbanos"), bHebrew ? TEXT("סדר הקרבנות") : TEXT("Seder HaKorbanos"));
    if (Study == "torah" || Study == "archaeology")
    {
        const bool Archaeology = Study == "archaeology";
        Heading(Archaeology ? (bHebrew ? TEXT("הקשר ארכאולוגי") : TEXT("Archaeological Context"))
                            : (bHebrew ? TEXT("מקורות התורה") : TEXT("Torah Sources")));
        Button(TEXT("study"), TEXT("filter"), bAllEras ? (bHebrew ? TEXT("תקופה זו") : TEXT("This era"))
                                                      : (bHebrew ? TEXT("כל התקופות") : TEXT("All eras")));
        for (const auto& Source : Pack.Sources)
        {
            if ((!bAllEras && !Source.MatchesEra(Loader->ActiveEra)) || (Source.Category == "archaeology") != Archaeology)
                continue;
            Button(TEXT("detail"), Source.Id, Local(Source.Title));
            if (Detail == Source.Id)
            {
                Heading(Local(Source.Dimension));
                Heading(Local(Source.Summary));
                for (const auto& Citation : Source.Citations)
                    Heading(Local(Citation));
            }
        }
    }
    else if (Study == "zones")
    {
        auto ShowLaw = [&](const FTempleKorbanosLaw& Law) {
            Heading(Local(Law.Badge));
            Heading(Local(Law.Slaughter));
            Heading(Local(Law.Eating));
            Heading(Local(Law.Source));
        };
        for (const auto& Zone : Pack.Zones)
        {
            if (!Zone.Eras.IsEmpty() && !Zone.Eras.Contains(Loader->ActiveEra))
                continue;
            const FString Key = Zone.Id + TEXT("/") + Zone.SourceId;
            Button(TEXT("detail"), Key, FString::FromInt(Zone.Level) + TEXT(" · ") + Local(Zone.Title));
            if (Detail == Key)
            {
                Heading(Local(Zone.Rule));
                ShowLaw(Zone.Law);
                for (const auto& Strip : Pack.Strips)
                    if (Strip.Era == Loader->ActiveEra && Strip.ZoneId == Zone.Id)
                        ShowLaw(Strip.Law);
            }
        }
    }
    else if (Study == "korbanos")
    {
        for (const auto& Stage : Pack.Stages)
            if (IsGuideStage(Stage))
            {
                Button(TEXT("detail"), Stage.Id, Local(Stage.Title));
                if (Detail == Stage.Id)
                {
                    Heading(Local(Stage.Subtitle));
                    Heading(Local(Stage.Narration));
                    for (const auto& Citation : Stage.Citations)
                        Heading(Local(Citation));
                }
            }
    }
    if (Pack.Assembly.AmahStandards.Num())
    {
        Heading(bHebrew ? TEXT("שיעור האמה") : TEXT("Shiur HaAmah"));
        for (const auto& P : Pack.Assembly.AmahStandards)
            Button(TEXT("amahStandard"), P.Key, (bHebrew ? P.Value.Label.He : P.Value.Label.En)
                + TEXT(" · ") + FString::SanitizeFloat(P.Value.Meters * 100, 0) + (bHebrew ? TEXT(" ס״מ") : TEXT(" cm")));
    }
    for (const auto& Control : Pack.Choices)
    {
        if (Control.ControlId != "control" || Control.Id == "amahStandard" || !Loader->Options.Contains(Control.Id))
            continue;
        if (!Pack.Assembly.Rules.ContainsByPredicate([&](const auto& Rule){
            auto Era = Rule.When.Find(TEXT("eraId"));
            return (!Era || *Era == Loader->ActiveEra) && Rule.When.Contains(Control.Id);
        }))
            continue;
        Heading(bHebrew ? Control.Label.He : Control.Label.En);
        for (const auto& C : Pack.Choices)
            if (C.ControlId == Control.Id)
                Button(Control.Id, C.Id, bHebrew ? C.Label.He : C.Label.En);
    }
}
