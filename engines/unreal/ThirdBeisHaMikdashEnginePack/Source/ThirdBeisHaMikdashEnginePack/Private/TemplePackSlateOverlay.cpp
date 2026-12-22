#include "TemplePackSlateOverlay.h"
#include "TempleExperienceBootstrap.h"
#include "TemplePackData.h"
#include "TemplePackLoader.h"
#include "Brushes/SlateRoundedBoxBrush.h"
#include "Framework/Text/TextLayout.h"
#include "GameFramework/Pawn.h"
#include "Kismet/GameplayStatics.h"
#include "Styling/CoreStyle.h"
#include "Styling/SlateTypes.h"
#include "Widgets/Input/SButton.h"
#include "Widgets/Input/SSlider.h"
#include "Widgets/Layout/SBorder.h"
#include "Widgets/Layout/SBox.h"
#include "Widgets/Layout/SScrollBox.h"
#include "Widgets/SBoxPanel.h"
#include "Widgets/Text/STextBlock.h"

namespace
{
const FLinearColor Gold = FLinearColor::FromSRGBColor(FColor(216, 177, 94));
const FLinearColor Ink = FLinearColor::FromSRGBColor(FColor(14, 13, 11, 232));
const FLinearColor Ivory(.94f, .88f, .75f);
const FLinearColor Honey(.19f, .117f, .044f, .92f);
const FLinearColor Hairline(Gold.R, Gold.G, Gold.B, .31f);

// Match READING_ERAS in src/ui/sourcesView.ts, including its Bayis Shlishi fallback.
bool ShittahAppliesToEra(const FString &Key, const FString &Era)
{
    if (Key == "amahStandard" || Key == "menorahBranches" || Key == "meilBells")
        return true;
    if (Key == "vesselOrientation")
        return Era != "bayis_rishon";
    if (Key == "seferTorahPosition")
        return Era == "mishkan" || Era == "shiloh" || Era == "bayis_rishon" || Era == "bayis_shlishi";
    if (Key == "heichalDoors")
        return Era == "bayis_sheni_ezra" || Era == "bayis_sheni" || Era == "bayis_shlishi";
    if (Key == "lionFootprint" || Key == "sheniChambersOrder" || Key == "taimPlan")
        return Era == "bayis_sheni";
    if (Key == "evenHashtiyah")
        return Era == "bayis_rishon" || Era == "bayis_sheni_ezra" || Era == "bayis_sheni" || Era == "bayis_shlishi";
    if (Key == "ulamRovadin")
        return Era == "bayis_sheni_ezra" || Era == "bayis_sheni";
    if (Key == "gateEilim" || Key == "lishkosHakodesh" || Key == "masterLayout")
        return Era == "bayis_shlishi";
    return Era == "bayis_shlishi";
}

const FButtonStyle &Pill(bool Active)
{
    static const FButtonStyle Normal = FButtonStyle()
        .SetNormal(FSlateRoundedBoxBrush(FLinearColor(.032f, .028f, .022f), 12.f, Hairline, 1.f))
        .SetHovered(FSlateRoundedBoxBrush(Honey, 12.f, Gold, 1.f))
        .SetPressed(FSlateRoundedBoxBrush(FLinearColor(.26f, .14f, .04f), 12.f));
    static const FButtonStyle Selected = FButtonStyle(Normal)
        .SetNormal(FSlateRoundedBoxBrush(Honey, 12.f, Gold, 1.f));
    return Active ? Selected : Normal;
}

TSharedRef<SWidget> Card(TSharedRef<SWidget> Body)
{
    static const FSlateRoundedBoxBrush Background(Ink, 16.f, Hairline, 1.f);
    return SNew(SBorder).BorderImage(&Background).Padding(FMargin(14, 11))
        .OnMouseButtonDown_Lambda([](const FGeometry &, const FPointerEvent &) { return FReply::Handled(); })
        [Body];
}

TSharedRef<SWidget> Caption(const FString &Text, bool Hebrew, bool Accent = false)
{
    return SNew(STextBlock).Text(FText::FromString(Text)).AutoWrapText(true)
        .Font(FCoreStyle::GetDefaultFontStyle(Accent ? "Bold" : "Regular", Accent ? 12 : 11))
        .ColorAndOpacity(Accent ? Gold : Ivory)
        .Justification(Hebrew ? ETextJustify::Right : ETextJustify::Left);
}
} // namespace

FString STemplePackOverlay::Local(const FTempleText &Value) const
{
    return bHebrew ? Value.He : Value.En;
}

FText STemplePackOverlay::ClockLabel() const
{
    if (!Host.IsValid())
        return FText::GetEmpty();
    int32 Minutes = FMath::RoundToInt(Host->SolarHour * 60) % 1440;
    return FText::FromString(FString::Printf(TEXT("%02d:%02d  %s"), Minutes / 60, Minutes % 60,
        *Host->AvodahLabel(bHebrew)));
}

FText STemplePackOverlay::ZoneLabel() const
{
    if (Host.IsValid() && IsValid(Host->Loader))
        if (auto Pawn = UGameplayStatics::GetPlayerPawn(Host.Get(), 0))
            return FText::FromString(Local(Host->Loader->ZoneAt(Pawn->GetActorLocation())));
    return FText::GetEmpty();
}

FText STemplePackOverlay::StatusLabel() const
{
    if (!Host.IsValid() || !IsValid(Host->Loader))
        return FText::GetEmpty();
    auto L = Host->Loader.Get();
    if (L->IsImporting() || (L->ActiveEra.IsEmpty() && !Host->bFailed))
        return FText::FromString(bHebrew ? TEXT("טוען…") : TEXT("Loading…"));
    if (Host->bFailed)
        return FText::FromString(bHebrew ? TEXT("שגיאה בטעינה") : TEXT("Load error · see Output Log"));
    if (!L->bRuler)
        return FText::GetEmpty();
    if (L->RulerPoints == 2)
        return FText::FromString(FString::Printf(TEXT("%.3f"), L->DistanceAmos)
            + (bHebrew ? TEXT(" אמות · ") : TEXT(" amos · "))
            + FString::Printf(TEXT("%.3f"), L->DistanceMeters) + (bHebrew ? TEXT(" מטר") : TEXT(" m")));
    return FText::FromString(L->RulerPoints ? (bHebrew ? TEXT("בחר נקודה שנייה") : TEXT("Pick the second point"))
                                           : (bHebrew ? TEXT("בחר נקודה ראשונה") : TEXT("Pick the first point")));
}

TSharedRef<SWidget> STemplePackOverlay::Button(FString Label, FString Group, FString Id, bool Selected)
{
    return SNew(SButton).IsFocusable(false).ButtonStyle(&Pill(Selected))
        .ContentPadding(FMargin(11, 7)).HAlign(HAlign_Center)
        .OnClicked_Lambda([this, Group, Id] { Choose(Group, Id); return FReply::Handled(); })
        [Caption(Label, bHebrew, Selected)];
}

void STemplePackOverlay::Construct(const FArguments &Args)
{
    Host = Args._Bootstrap;
    SetVisibility(EVisibility::SelfHitTestInvisible);
    Rebuild();
}

void STemplePackOverlay::Tick(const FGeometry &Geometry, const double Time, const float Delta)
{
    SCompoundWidget::Tick(Geometry, Time, Delta);
    if (Host.IsValid() && IsValid(Host->Loader) && Revision != Host->Loader->UiRevision)
        Rebuild();
}

void STemplePackOverlay::Choose(FString Group, FString Id)
{
    if (!Host.IsValid() || !IsValid(Host->Loader))
        return;
    auto L = Host->Loader.Get();
    if (Group == "nav")
    {
        Tab = Id;
        bResetScroll = true;
        Detail.Reset();
    }
    else if (Group == "action")
    {
        if (Id == "language") bHebrew = !bHebrew;
        if (Id == "timelapse") Host->SetTimelapse(!Host->bSolarTimelapse);
        if (Id == "otherEraShittos") bShowOtherEraShittos = !bShowOtherEraShittos;
        if (Id == "compact") bCompact = !bCompact;
        if (Id == "panel") L->TogglePanel();
        if (Id == "cut") L->ToggleCutaway();
        if (Id == "ruler") L->ToggleRuler();
        if (Id == "toggle") L->TogglePlayback();
        if (Id == "notes") L->ToggleNotes();
        if (Id == "next") L->Advance(1);
        if (Id == "prev") L->Advance(-1);
        if (Id == "close") L->StopProgram();
    }
    else if (Group == "study")
    {
        if (Id == "filter") bAllEras = !bAllEras;
        else Study = Id;
        Detail.Reset();
    }
    else if (Group == "detail") Detail = Detail == Id ? FString() : Id;
    else if (Group == "era") L->LoadEra(Id);
    else if (Group == "kli") L->InspectKli(Id);
    else if (Group == "answer") L->Answer(FCString::Atoi(*Id));
    else if (Group == "story" || Group == "sequence" || Group == "play" || Group == "festival")
    {
        bCompact = false;
        L->StartProgram(Group, Id);
    }
    else if (Group == "preset")
    {
        const FTempleShittahPreset *Preset = L->GetPack().ShittahPresets.FindByPredicate(
            [&](const FTempleShittahPreset &PresetEntry) { return PresetEntry.Id == Id; });
        if (Preset)
        {
            FString LastKey;
            FString LastVal;
            for (const auto &Opt : Preset->Options)
            {
                if (Opt.Key == TEXT("amahStandard"))
                {
                    L->ApplyAmahStandard(Opt.Value);
                    continue;
                }
                const bool bValid = L->Options.Contains(Opt.Key) && L->GetPack().Choices.ContainsByPredicate(
                    [&](const FTempleChoice &ChoiceEntry) { return ChoiceEntry.ControlId == Opt.Key && ChoiceEntry.Id == Opt.Value; });
                if (bValid)
                {
                    L->Options.Add(Opt.Key, Opt.Value);
                    LastKey = Opt.Key;
                    LastVal = Opt.Value;
                }
            }
            if (!LastKey.IsEmpty())
                L->ApplyShittah(LastKey, LastVal);
        }
    }
    else L->ApplyShittah(Group, Id);
    Revision = INDEX_NONE;
}

void STemplePackOverlay::Rebuild()
{
    if (!Host.IsValid() || !IsValid(Host->Loader))
        return;
    auto L = Host->Loader.Get();
    Revision = L->UiRevision;
    const float Offset = Scroll && !bResetScroll ? Scroll->GetScrollOffset() : 0.f;
    bResetScroll = false;
    auto Bar = SNew(SHorizontalBox);
    Bar->AddSlot().AutoWidth().VAlign(VAlign_Center).Padding(5, 0, 18, 0)
        [Caption(bHebrew ? TEXT("בית המקדש") : TEXT("Beis HaMikdash"), bHebrew, true)];
    Bar->AddSlot().FillWidth(1).VAlign(VAlign_Center)
        [SNew(STextBlock).ColorAndOpacity(Ivory).Text(this, &STemplePackOverlay::ZoneLabel)];
    auto Action = [&](FString Text, FString Id, bool Active = false) {
        Bar->AddSlot().AutoWidth().Padding(3, 0)[Button(Text, TEXT("action"), Id, Active)];
    };
    Action(bHebrew ? TEXT("חתך") : TEXT("Cutaway"), TEXT("cut"), L->bCutaway);
    Action(bHebrew ? TEXT("סרגל") : TEXT("Ruler"), TEXT("ruler"), L->bRuler);
    Action(bHebrew ? TEXT("EN") : TEXT("עב"), TEXT("language"));
    Action(L->bPanelOpen ? (bHebrew ? TEXT("הסתר") : TEXT("Hide panel")) : (bHebrew ? TEXT("תפריט") : TEXT("Show panel")),
        TEXT("panel"), L->bPanelOpen);
    auto Body = SNew(SHorizontalBox).Visibility(EVisibility::SelfHitTestInvisible);
    if (L->bPanelOpen)
    {
        auto Rail = SNew(SVerticalBox);
        struct FPage { const TCHAR *Id; const TCHAR *En; const TCHAR *He; };
        const FPage Pages[] = {
            {TEXT("era"), TEXT("Eras"), TEXT("תקופות")}, {TEXT("story"), TEXT("Stories"), TEXT("סיפורים")},
            {TEXT("sequence"), TEXT("Avodah"), TEXT("עבודה")}, {TEXT("play"), TEXT("Play"), TEXT("מסעות")},
            {TEXT("festival"), TEXT("Festivals"), TEXT("מועדים")}, {TEXT("kli"), TEXT("Keilim"), TEXT("כלים")},
            {TEXT("sources"), TEXT("Sources"), TEXT("מקורות")}, {TEXT("control"), TEXT("Shittos"), TEXT("שיטות")},
            {TEXT("settings"), TEXT("Settings"), TEXT("הגדרות")}
        };
        for (int32 I = 0; I < 9; I += 3)
        {
            auto Row = SNew(SHorizontalBox);
            for (int32 J = 0; J < 3; ++J)
            {
                auto &P = Pages[I + J];
                Row->AddSlot().FillWidth(1).Padding(2)[Button(bHebrew ? P.He : P.En, TEXT("nav"), P.Id, Tab == P.Id)];
            }
            Rail->AddSlot().AutoHeight()[Row];
        }
        Rail->AddSlot().FillHeight(1).Padding(0, 12, 0, 0)
            [SAssignNew(Scroll, SScrollBox) + SScrollBox::Slot()[SAssignNew(Menu, SVerticalBox)]];
        BuildRail(L);
        Scroll->SetScrollOffset(Offset);
        Body->AddSlot().AutoWidth().Padding(0, 0, 12, 0)[SNew(SBox).WidthOverride(350)[Card(Rail)]];
    }
    auto View = SNew(SVerticalBox).Visibility(EVisibility::SelfHitTestInvisible);
    View->AddSlot().AutoHeight().HAlign(HAlign_Center)
    [
        SNew(SBox).Visibility_Lambda([this] { return StatusLabel().IsEmpty() ? EVisibility::Collapsed : EVisibility::HitTestInvisible; })
        [Card(SNew(STextBlock).Text(this, &STemplePackOverlay::StatusLabel).ColorAndOpacity(Gold))]
    ];
    if (L->bCutaway)
    {
        auto Stack = SNew(SVerticalBox);
        Stack->AddSlot().AutoHeight().Padding(0, 0, 0, 7)
            [Caption(bHebrew ? TEXT("בית שני · מאה אמה") : TEXT("Bayis Sheni · 100 amos"), bHebrew, true)];
        for (const auto &Layer : FTempleData::SanctuaryStack())
            Stack->AddSlot().AutoHeight().Padding(2)
                [Caption(FString::FromInt(Layer.Height) + TEXT("   ") + Local(Layer.Label), bHebrew, Layer.bHollow)];
        Stack->AddSlot().AutoHeight().Padding(0, 7, 0, 0)
            [Caption(bHebrew ? TEXT("מידות ד׳ ו׳ · בית הבחירה ד׳ ג׳") : TEXT("Middos 4:6 · Beis HaBechirah 4:3"), bHebrew)];
        View->AddSlot().FillHeight(1).HAlign(HAlign_Right).VAlign(VAlign_Top).Padding(0, 8)
            [SNew(SBox).WidthOverride(305)[Card(SNew(SScrollBox) + SScrollBox::Slot()[Stack])]];
    }
    else
        View->AddSlot().FillHeight(1)[SNew(SBox).Visibility(EVisibility::HitTestInvisible)];
    if (L->Step())
        View->AddSlot().AutoHeight().HAlign(HAlign_Center)[Cinema(L)];
    Body->AddSlot().FillWidth(1)[View];
    ChildSlot.Padding(14)
    [
        SNew(SVerticalBox).Visibility(EVisibility::SelfHitTestInvisible)
        + SVerticalBox::Slot().AutoHeight()[Card(Bar)]
        + SVerticalBox::Slot().FillHeight(1).Padding(0, 12, 0, 0)[Body]
    ];
}

void STemplePackOverlay::BuildRail(ATemplePackLoader *Loader)
{
    const auto &Pack = Loader->GetPack();
    auto Heading = [&](const FString &Text, bool Accent = false) {
        if (!Text.IsEmpty())
            Menu->AddSlot().AutoHeight().Padding(6, 8, 8, 5)[Caption(Text, bHebrew, Accent)];
    };
    auto Item = [&](FString Group, FString Id, FString Label) {
        const bool Active = Group == "era" ? Loader->ActiveEra == Id :
            Group == "detail" ? Detail == Id : Group == "study" ? Study == Id : Loader->Options.FindRef(Group) == Id;
        Menu->AddSlot().AutoHeight().Padding(2, 3, 7, 3)[Button(Label, Group, Id, Active)];
    };
    if (Tab == "settings")
    {
        Heading(bHebrew ? TEXT("שעון מקומי") : TEXT("Local time"), true);
        Menu->AddSlot().AutoHeight().Padding(6)[SNew(STextBlock).Text(this, &STemplePackOverlay::ClockLabel).ColorAndOpacity(Ivory)];
        Menu->AddSlot().AutoHeight().Padding(8)
        [
            SNew(SSlider).MinValue(0).MaxValue(23.75f).StepSize(.25f).MouseUsesStep(true)
            .SliderHandleColor(Gold).IsFocusable(false)
            .Value_Lambda([this] { return Host.IsValid() ? Host->SolarHour : 0.f; })
            .OnValueChanged_Lambda([this](float Hour) {
                if (Host.IsValid())
                {
                    if (Host->bSolarTimelapse) Host->SetTimelapse(false);
                    Host->SetSolarHour(FMath::GridSnap(Hour, .25f));
                }
            })
        ];
        Menu->AddSlot().AutoHeight().Padding(2, 2, 7, 6)
        [
            Button(bHebrew ? TEXT("רצף יום") : TEXT("Timelapse"), TEXT("action"), TEXT("timelapse"),
                   Host.IsValid() && Host->bSolarTimelapse)
        ];
        Heading(bHebrew ? TEXT("גרירה בלחצן הימני לסיבוב · מקש רווח להפעלה ולעצירה · 1–6 לבחירת תקופה")
                        : TEXT("Right drag to look · WASD to move · E/Q to rise or descend · F to walk"));
        Heading(bHebrew ? TEXT("בחר שתי נקודות למדידה בסרגל") :
            TEXT("1–6 eras · Tab or M panel · C cutaway · R ruler · Space play/pause"));
    }
    if (Tab == "settings" || Tab == "control")
    {
        if (Tab == "control" && !Pack.ShittahPresets.IsEmpty())
        {
            Heading(bHebrew ? TEXT("מערכות שיטות") : TEXT("Shittah presets"), true);
            const FTempleShittahPreset *ActivePreset = nullptr;
            for (const auto &Preset : Pack.ShittahPresets)
            {
                bool bMatched = !Preset.Options.IsEmpty();
                int32 ComparedKeys = 0;
                for (const auto &Opt : Preset.Options)
                {
                    const FString *CurrentVal = Loader->Options.Find(Opt.Key);
                    if (!CurrentVal)
                        continue;
                    ++ComparedKeys;
                    if (*CurrentVal != Opt.Value)
                    {
                        bMatched = false;
                        break;
                    }
                }
                bMatched = bMatched && ComparedKeys > 0;
                if (bMatched)
                    ActivePreset = &Preset;
                Menu->AddSlot().AutoHeight().Padding(2, 2, 7, 2)
                    [Button(Local(Preset.Name), TEXT("preset"), Preset.Id, bMatched)];
            }
            if (ActivePreset)
            {
                Heading(Local(ActivePreset->Summary));
                for (const auto &PresetCite : ActivePreset->Citations)
                    Heading(Local(PresetCite));
            }
        }
        if (Tab == "control" && !Loader->ActiveEra.IsEmpty())
        {
            const auto *Era = Pack.Choices.FindByPredicate([&](const FTempleChoice &C) {
                return C.ControlId == "era" && C.Id == Loader->ActiveEra;
            });
            Heading(bHebrew ? FString(TEXT("רלוונטי לתקופה זו")) :
                FString(TEXT("Relevant to ")) + (Era ? Era->Label.En : FString(TEXT("this era"))), true);
        }
        if (!Pack.Assembly.AmahStandards.IsEmpty())
            Heading(bHebrew ? TEXT("שיעור האמה") : TEXT("Amah standard"), true);
        for (const auto &Pair : Pack.Assembly.AmahStandards)
            Item(TEXT("amahStandard"), Pair.Key, Local(Pair.Value.Label) + TEXT(" · ") +
                FString::SanitizeFloat(Pair.Value.Meters * 100., 0) + (bHebrew ? TEXT(" ס״מ") : TEXT(" cm")));
        if (Tab == "settings")
            return;

        auto AddControl = [&](const FTempleChoice &Control, bool bShowEras) {
            Heading(Local(Control.Label), true);
            if (bShowEras)
            {
                TArray<FString> Names;
                for (const auto &Era : Pack.Choices)
                    if (Era.ControlId == "era" && ShittahAppliesToEra(Control.Id, Era.Id))
                        Names.Add(Local(Era.Label));
                static const FSlateRoundedBoxBrush Badge(Honey, 6.f, Hairline, 1.f);
                Menu->AddSlot().AutoHeight().Padding(6, 0, 8, 4)
                    [SNew(SBorder).BorderImage(&Badge).Padding(FMargin(7, 3))
                        [Caption(FString::Join(Names, TEXT(" · ")), bHebrew)]];
            }
            for (const auto &C : Pack.Choices)
            {
                if (C.ControlId != Control.Id)
                    continue;
                Item(C.ControlId, C.Id, Local(C.Label));
                if (Loader->Options.FindRef(C.ControlId) == C.Id)
                {
                    Heading(Local(C.Description));
                    Heading(Local(C.Citation));
                }
            }
        };
        TArray<const FTempleChoice *> Others;
        for (const auto &Control : Pack.Choices)
        {
            if (Control.ControlId != "control" || Control.Id == "amahStandard")
                continue;
            if (Loader->ActiveEra.IsEmpty() || ShittahAppliesToEra(Control.Id, Loader->ActiveEra))
                AddControl(Control, false);
            else
                Others.Add(&Control);
        }
        if (!Others.IsEmpty())
        {
            FString Label = bShowOtherEraShittos ? TEXT("− ") : TEXT("+ ");
            Label += bHebrew ? TEXT("תקופות אחרות") : TEXT("Other Eras");
            Label += FString::Printf(TEXT(" (%d)"), Others.Num());
            Menu->AddSlot().AutoHeight().Padding(2, 12, 7, 3)
                [Button(Label, TEXT("action"), TEXT("otherEraShittos"), bShowOtherEraShittos)];
            if (bShowOtherEraShittos)
                for (const auto *Control : Others)
                    AddControl(*Control, true);
        }
        return;
    }
    if (Tab == "era" || Tab == "kli")
    {
        const auto &Models = Tab == "era" ? Pack.Manifest.Eras : Pack.Manifest.Keilim;
        for (const auto &C : Pack.Choices)
            if (C.ControlId == Tab && Models.ContainsByPredicate([&](const auto &E) { return E.Id == C.Id; }))
                Item(Tab, C.Id, Local(C.Label));
        if (Tab == "kli")
            Item(Tab, FString(), bHebrew ? TEXT("סיום העיון") : TEXT("Close inspection"));
        return;
    }
    if (Tab != "sources")
    {
        TSet<FString> Seen;
        for (const auto &P : Pack.Programs)
            if (P.Mode == Tab && !Seen.Contains(P.Id))
            {
                Seen.Add(P.Id);
                Item(Tab, P.Id, Local(P.Title));
            }
        return;
    }
    if (Study.IsEmpty()) Study = TEXT("torah");
    Item(TEXT("study"), TEXT("torah"), bHebrew ? TEXT("מקורות התורה") : TEXT("Torah sources"));
    Item(TEXT("study"), TEXT("archaeology"), bHebrew ? TEXT("הקשר ארכאולוגי") : TEXT("Archaeological context"));
    Item(TEXT("study"), TEXT("zones"), bHebrew ? TEXT("דרגות הקדושה") : TEXT("Levels of Kedushah"));
    if (Study == "zones")
    {
        auto Law = [&](const FTempleKorbanosLaw &V) {
            Heading(Local(V.Badge), true);
            Heading(Local(V.Slaughter));
            Heading(Local(V.Eating));
            Heading(Local(V.Source));
        };
        for (const auto &Zone : Pack.Zones)
        {
            if (!Zone.Eras.IsEmpty() && !Zone.Eras.Contains(Loader->ActiveEra))
                continue;
            const FString Key = Zone.Id + TEXT("/") + Zone.SourceId;
            Item(TEXT("detail"), Key, FString::FromInt(Zone.Level) + TEXT(" · ") + Local(Zone.Title));
            if (Detail == Key)
            {
                Heading(Local(Zone.Rule));
                Law(Zone.Law);
                for (const auto &Strip : Pack.Strips)
                    if (Strip.Era == Loader->ActiveEra && Strip.ZoneId == Zone.Id)
                        Law(Strip.Law);
            }
        }
        return;
    }
    Item(TEXT("study"), TEXT("filter"), bAllEras ? (bHebrew ? TEXT("תקופה זו") : TEXT("This era"))
                                                    : (bHebrew ? TEXT("כל התקופות") : TEXT("All eras")));
    for (const auto &Source : Pack.Sources)
    {
        if ((!bAllEras && !Source.MatchesEra(Loader->ActiveEra)) || (Source.Category == "archaeology") != (Study == "archaeology"))
            continue;
        Item(TEXT("detail"), Source.Id, Local(Source.Title));
        if (Detail == Source.Id)
        {
            Heading(Local(Source.Dimension), true);
            Heading(Local(Source.Summary));
            Heading(Local(Source.Reconciliation));
            for (const auto &Citation : Source.Citations)
                Heading(Local(Citation));
        }
    }
}

TSharedRef<SWidget> STemplePackOverlay::Cinema(ATemplePackLoader *Loader)
{
    auto P = Loader->Program();
    auto S = Loader->Step();
    auto Column = SNew(SVerticalBox);
    auto Row = SNew(SHorizontalBox);
    auto Action = [&](FString Label, FString Id, bool Active = false) {
        Row->AddSlot().AutoWidth().Padding(2)[Button(Label, TEXT("action"), Id, Active)];
    };
    Action(bHebrew ? TEXT("הקודם") : TEXT("Prev"), TEXT("prev"));
    Action(Loader->bPlaying ? (bHebrew ? TEXT("השהה") : TEXT("Pause")) : (bHebrew ? TEXT("הפעל") : TEXT("Play")),
           TEXT("toggle"), true);
    Action(bHebrew ? TEXT("הבא") : TEXT("Next"), TEXT("next"));
    if (P->Mode == "story")
        Action(bHebrew ? TEXT("מפרשים") : TEXT("Commentaries"), TEXT("notes"), Loader->bCommentaries);
    if (P->Mode == "sequence")
        Action(Loader->bRealistic ? (bHebrew ? TEXT("מציאותי") : TEXT("Realistic")) :
            (bHebrew ? TEXT("לימודי") : TEXT("Classroom")), TEXT("notes"), Loader->bRealistic);
    Action(bCompact ? (bHebrew ? TEXT("קרא") : TEXT("Read")) : (bHebrew ? TEXT("מזער") : TEXT("Hide")), TEXT("compact"));
    Action(bHebrew ? TEXT("סיום") : TEXT("Close"), TEXT("close"));
    FString Dots;
    for (int32 I = 0; I < P->Steps.Num(); ++I)
        Dots += I == Loader->StepIndex ? TEXT("● ") : TEXT("· ");
    Column->AddSlot().AutoHeight().Padding(8, 3)
        [Caption(Dots + TEXT("    ") + Local(P->Title), bHebrew, true)];
    if (!bCompact)
    {
        auto Content = SNew(SVerticalBox);
        auto Line = [&](FString Text, bool Accent = false) {
            if (!Text.IsEmpty())
                Content->AddSlot().AutoHeight().Padding(8, 4)[Caption(Text, bHebrew, Accent)];
        };
        if (!Loader->StepIndex)
        {
            Line(Local(P->Badge));
            if (P->Mode == "festival" || P->Mode == "play")
                Line(Local(P->Overview));
        }
        Line(Local(S->Title), true);
        if (P->Mode != "sequence")
            Line(Local(S->Subtitle));
        Line(Local(S->Narration));
        Line(Local(Loader->StudyNote()), true);
        for (const auto &Citation : S->Citations)
            if (Local(Citation) != Local(Loader->StudyNote()))
                Line(Local(Citation));
        Line(Local(S->Prompt), true);
        if (S->Answers.IsValidIndex(Loader->AnswerIndex))
        {
            const auto &A = S->Answers[Loader->AnswerIndex];
            Line(Local(A.Feedback), true);
            Line(Local(A.Citation));
            if (A.bCorrect && Loader->StepIndex == P->Steps.Num() - 1)
            {
                Line(Local(P->CompletionTitle), true);
                Line(Local(P->CompletionSummary));
            }
        }
        for (int32 I = 0; I < S->Answers.Num(); ++I)
            Content->AddSlot().AutoHeight().Padding(6, 2)
                [Button(Local(S->Answers[I].Label), TEXT("answer"), FString::FromInt(I), Loader->AnswerIndex == I)];
        Column->AddSlot().AutoHeight().Padding(0, 4)
            [SNew(SBox).MaxDesiredHeight(270)[SNew(SScrollBox) + SScrollBox::Slot()[Content]]];
    }
    Column->AddSlot().AutoHeight().HAlign(HAlign_Center).Padding(0, 5)[Row];
    return SNew(SBox).WidthOverride(690)[Card(Column)];
}
