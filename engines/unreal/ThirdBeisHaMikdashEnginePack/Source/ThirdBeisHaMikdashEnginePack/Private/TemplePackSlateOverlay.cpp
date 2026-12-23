#include "TemplePackSlateOverlay.h"
#include "TempleAccountClient.h"
#include "TempleExperienceBootstrap.h"
#include "TempleExplorerPawn.h"
#include "TemplePackData.h"
#include "TemplePackLoader.h"
#include "Brushes/SlateColorBrush.h"
#include "Brushes/SlateRoundedBoxBrush.h"
#include "Fonts/CompositeFont.h"
#include "Framework/Text/TextLayout.h"
#include "GameFramework/Pawn.h"
#include "HAL/PlatformApplicationMisc.h"
#include "Kismet/GameplayStatics.h"
#include "Misc/Paths.h"
#include "Rendering/DrawElements.h"
#include "Styling/CoreStyle.h"
#include "Styling/SlateTypes.h"
#include "Widgets/Input/SButton.h"
#include "Widgets/Input/SEditableTextBox.h"
#include "Widgets/Input/SSlider.h"
#include "Widgets/Layout/SBorder.h"
#include "Widgets/Layout/SBox.h"
#include "Widgets/Layout/SScrollBox.h"
#include "Widgets/SBoxPanel.h"
#include "Widgets/SLeafWidget.h"
#include "Widgets/Text/STextBlock.h"

namespace
{
// Documentary HUD palette synced 1:1 with web src/styles/main.css tokens.
const FLinearColor Gold = FLinearColor::FromSRGBColor(FColor(224, 190, 90));          // --hud-gold (#e0be5a)
const FLinearColor GoldBright = FLinearColor::FromSRGBColor(FColor(246, 216, 120));   // badge highlight (#f6d878)
const FLinearColor Obsidian = FLinearColor::FromSRGBColor(FColor(12, 10, 8, 236));     // rail & top bar rgba(12,10,8,0.92)
const FLinearColor Glass = FLinearColor::FromSRGBColor(FColor(14, 12, 9, 222));       // --hud-glass rgba(14,12,9,0.87)
const FLinearColor MenuGlass = FLinearColor::FromSRGBColor(FColor(15, 13, 10, 248));  // .hud-era-menu rgba(15,13,10,0.97)
const FLinearColor Surface = FLinearColor::FromSRGBColor(FColor(24, 20, 15, 232));    // recessed card (#18140f)
const FLinearColor CardShade = FLinearColor::FromSRGBColor(FColor(13, 11, 8, 198));   // .hud-card backdrop
const FLinearColor Ivory = FLinearColor::FromSRGBColor(FColor(246, 239, 224));        // --hud-ivory (#f6efe0)
const FLinearColor Dim = FLinearColor::FromSRGBColor(FColor(196, 185, 164));          // --hud-dim (#c4b9a4)
const FLinearColor LiveGreen = FLinearColor::FromSRGBColor(FColor(79, 208, 138));     // .is-following .live-dot (#4fd08a)
const FLinearColor Hairline(Gold.R, Gold.G, Gold.B, .30f);                            // subtle warm gold panel border
const FLinearColor IdleBorder(Ivory.R, Ivory.G, Ivory.B, .13f);                       // restrained idle control border
const FLinearColor SubtleHair(Gold.R, Gold.G, Gold.B, .18f);
const FLinearColor ActiveFill(Gold.R, Gold.G, Gold.B, .17f);
const FLinearColor HoverFill(Ivory.R, Ivory.G, Ivory.B, .08f);
const FLinearColor PressedFill(Gold.R, Gold.G, Gold.B, .26f);
const FLinearColor PillBase(Ivory.R, Ivory.G, Ivory.B, .05f);
const FLinearColor DarkInk = FLinearColor::FromSRGBColor(FColor(26, 22, 16));
const FLinearColor GoogleBg = FLinearColor::FromSRGBColor(FColor(248, 245, 238));
const FLinearColor GoogleBgHover = FLinearColor::FromSRGBColor(FColor(255, 253, 248));
const FLinearColor GoogleBlue = FLinearColor::FromSRGBColor(FColor(66, 133, 244));
const FLinearColor GoogleGreen = FLinearColor::FromSRGBColor(FColor(52, 168, 83));
const FLinearColor GoogleYellow = FLinearColor::FromSRGBColor(FColor(251, 188, 5));
const FLinearColor GoogleRed = FLinearColor::FromSRGBColor(FColor(234, 67, 53));

enum class ETempleIcon : uint8
{
    ChevronDown,
    ChevronUp,
    ChevronLeft,
    ChevronRight,
    Play,
    Pause,
    Close,
    Explore,
    Shittos,
    Avodah,
    Views,
    Sources,
    Settings,
    GoogleG
};

// Crisp anti-aliased vector icon leaf widget (zero ASCII fallbacks, HiDPI sharp on every OS/font).
class STempleVectorIcon : public SLeafWidget
{
public:
    SLATE_BEGIN_ARGS(STempleVectorIcon)
        : _Icon(ETempleIcon::ChevronDown)
        , _Size(14.f)
        , _Color(Gold)
        , _Thickness(1.6f)
    {}
        SLATE_ARGUMENT(ETempleIcon, Icon)
        SLATE_ARGUMENT(float, Size)
        SLATE_ARGUMENT(FLinearColor, Color)
        SLATE_ARGUMENT(float, Thickness)
    SLATE_END_ARGS()

    void Construct(const FArguments &InArgs)
    {
        Icon = InArgs._Icon;
        Size = InArgs._Size;
        Color = InArgs._Color;
        Thickness = InArgs._Thickness;
        SetVisibility(EVisibility::HitTestInvisible);
    }

    virtual FVector2D ComputeDesiredSize(float) const override { return FVector2D(Size, Size); }

    virtual int32 OnPaint(const FPaintArgs &Args, const FGeometry &AllottedGeometry, const FSlateRect &MyCullingRect,
                          FSlateWindowElementList &OutDrawElements, int32 LayerId, const FWidgetStyle &InWidgetStyle,
                          bool bParentEnabled) const override
    {
        const FVector2D DimPx = AllottedGeometry.GetLocalSize();
        const float W = DimPx.X > 1.f ? DimPx.X : Size;
        const float H = DimPx.Y > 1.f ? DimPx.Y : Size;
        const auto Pt = [&](float Nx, float Ny) { return FVector2D(Nx * W, Ny * H); };
        const auto Stroke = [&](const TArray<FVector2D> &Pts, FLinearColor Tint, float Th = -1.f) {
            FSlateDrawElement::MakeLines(OutDrawElements, LayerId, AllottedGeometry.ToPaintGeometry(), Pts,
                                         ESlateDrawEffect::None, Tint, true, Th > 0.f ? Th : Thickness);
        };
        const auto Arc = [&](float Cx, float Cy, float Rx, float Ry, float Deg0, float Deg1, int32 Segs, FLinearColor Tint, float Th = -1.f) {
            TArray<FVector2D> Pts;
            Pts.Reserve(Segs + 1);
            for (int32 I = 0; I <= Segs; ++I)
            {
                const float A = FMath::DegreesToRadians(FMath::Lerp(Deg0, Deg1, float(I) / float(Segs)));
                Pts.Add(Pt(Cx + FMath::Cos(A) * Rx, Cy + FMath::Sin(A) * Ry));
            }
            Stroke(Pts, Tint, Th);
        };

        switch (Icon)
        {
        case ETempleIcon::ChevronDown:
            Stroke({Pt(0.20f, 0.36f), Pt(0.50f, 0.66f), Pt(0.80f, 0.36f)}, Color);
            break;
        case ETempleIcon::ChevronUp:
            Stroke({Pt(0.20f, 0.64f), Pt(0.50f, 0.34f), Pt(0.80f, 0.64f)}, Color);
            break;
        case ETempleIcon::ChevronLeft:
            Stroke({Pt(0.64f, 0.20f), Pt(0.34f, 0.50f), Pt(0.64f, 0.80f)}, Color);
            break;
        case ETempleIcon::ChevronRight:
            Stroke({Pt(0.36f, 0.20f), Pt(0.66f, 0.50f), Pt(0.36f, 0.80f)}, Color);
            break;
        case ETempleIcon::Play:
            // Filled crisp play triangle via nested strokes + sharp outline
            Stroke({Pt(0.32f, 0.20f), Pt(0.78f, 0.50f), Pt(0.32f, 0.80f), Pt(0.32f, 0.20f)}, Color, Thickness);
            Stroke({Pt(0.39f, 0.31f), Pt(0.66f, 0.50f), Pt(0.39f, 0.69f), Pt(0.39f, 0.31f)}, Color, Thickness);
            Stroke({Pt(0.45f, 0.41f), Pt(0.56f, 0.50f), Pt(0.45f, 0.59f), Pt(0.45f, 0.41f)}, Color, Thickness);
            break;
        case ETempleIcon::Pause:
            Stroke({Pt(0.34f, 0.22f), Pt(0.34f, 0.78f)}, Color, 2.4f);
            Stroke({Pt(0.66f, 0.22f), Pt(0.66f, 0.78f)}, Color, 2.4f);
            break;
        case ETempleIcon::Close:
            Stroke({Pt(0.24f, 0.24f), Pt(0.76f, 0.76f)}, Color);
            Stroke({Pt(0.76f, 0.24f), Pt(0.24f, 0.76f)}, Color);
            break;
        case ETempleIcon::Explore:
            // Compass ring + diamond needle
            Arc(0.50f, 0.50f, 0.40f, 0.40f, 0.f, 360.f, 20, Color, 1.4f);
            Stroke({Pt(0.66f, 0.34f), Pt(0.55f, 0.55f), Pt(0.34f, 0.66f), Pt(0.45f, 0.45f), Pt(0.66f, 0.34f)}, Color, 1.4f);
            break;
        case ETempleIcon::Shittos:
            // Three architectural slider tracks with offset markers
            Stroke({Pt(0.14f, 0.26f), Pt(0.86f, 0.26f)}, Color, 1.3f);
            Arc(0.34f, 0.26f, 0.09f, 0.09f, 0.f, 360.f, 10, Color, 1.6f);
            Stroke({Pt(0.14f, 0.52f), Pt(0.86f, 0.52f)}, Color, 1.3f);
            Arc(0.68f, 0.52f, 0.09f, 0.09f, 0.f, 360.f, 10, Color, 1.6f);
            Stroke({Pt(0.14f, 0.78f), Pt(0.86f, 0.78f)}, Color, 1.3f);
            Arc(0.44f, 0.78f, 0.09f, 0.09f, 0.f, 360.f, 10, Color, 1.6f);
            break;
        case ETempleIcon::Avodah:
            // Stylized 7-branch Menorah silhouette
            Stroke({Pt(0.50f, 0.16f), Pt(0.50f, 0.86f)}, Color, 1.5f);
            Stroke({Pt(0.30f, 0.86f), Pt(0.70f, 0.86f)}, Color, 1.6f);
            Arc(0.50f, 0.36f, 0.34f, 0.24f, 0.f, 180.f, 14, Color, 1.3f);
            Arc(0.50f, 0.32f, 0.22f, 0.16f, 0.f, 180.f, 12, Color, 1.3f);
            Stroke({Pt(0.16f, 0.20f), Pt(0.16f, 0.36f)}, Color, 1.3f);
            Stroke({Pt(0.84f, 0.20f), Pt(0.84f, 0.36f)}, Color, 1.3f);
            Stroke({Pt(0.28f, 0.20f), Pt(0.28f, 0.32f)}, Color, 1.3f);
            Stroke({Pt(0.72f, 0.20f), Pt(0.72f, 0.32f)}, Color, 1.3f);
            break;
        case ETempleIcon::Views:
            // Clean documentary eye / camera aperture
            Arc(0.50f, 0.64f, 0.42f, 0.34f, 210.f, 330.f, 14, Color, 1.4f);
            Arc(0.50f, 0.36f, 0.42f, 0.34f, 30.f, 150.f, 14, Color, 1.4f);
            Arc(0.50f, 0.50f, 0.13f, 0.13f, 0.f, 360.f, 12, Color, 1.5f);
            break;
        case ETempleIcon::Sources:
            // Open sefer (two book pages with center spine)
            Stroke({Pt(0.50f, 0.24f), Pt(0.50f, 0.82f)}, Color, 1.4f);
            Stroke({Pt(0.50f, 0.26f), Pt(0.26f, 0.20f), Pt(0.12f, 0.24f), Pt(0.12f, 0.78f), Pt(0.28f, 0.75f), Pt(0.50f, 0.82f)}, Color, 1.4f);
            Stroke({Pt(0.50f, 0.26f), Pt(0.74f, 0.20f), Pt(0.88f, 0.24f), Pt(0.88f, 0.78f), Pt(0.72f, 0.75f), Pt(0.50f, 0.82f)}, Color, 1.4f);
            break;
        case ETempleIcon::Settings:
            // Crisp gear: inner hub + outer ring + 8 radial teeth
            Arc(0.50f, 0.50f, 0.14f, 0.14f, 0.f, 360.f, 12, Color, 1.4f);
            Arc(0.50f, 0.50f, 0.31f, 0.31f, 0.f, 360.f, 16, Color, 1.4f);
            for (int32 I = 0; I < 8; ++I)
            {
                const float A = FMath::DegreesToRadians(I * 45.f);
                Stroke({Pt(0.50f + FMath::Cos(A) * 0.32f, 0.50f + FMath::Sin(A) * 0.32f),
                        Pt(0.50f + FMath::Cos(A) * 0.43f, 0.50f + FMath::Sin(A) * 0.43f)}, Color, 1.7f);
            }
            break;
        case ETempleIcon::GoogleG:
            // Crisp 4-color Google G mark
            Arc(0.50f, 0.50f, 0.36f, 0.36f, -45.f, 0.f, 6, GoogleRed, 2.6f);
            Arc(0.50f, 0.50f, 0.36f, 0.36f, 215.f, 315.f, 10, GoogleRed, 2.6f);
            Arc(0.50f, 0.50f, 0.36f, 0.36f, 145.f, 218.f, 8, GoogleYellow, 2.6f);
            Arc(0.50f, 0.50f, 0.36f, 0.36f, 45.f, 148.f, 10, GoogleGreen, 2.6f);
            Arc(0.50f, 0.50f, 0.36f, 0.36f, -5.f, 48.f, 8, GoogleBlue, 2.6f);
            Stroke({Pt(0.50f, 0.50f), Pt(0.86f, 0.50f)}, GoogleBlue, 2.5f);
            break;
        }
        return LayerId + 1;
    }

private:
    ETempleIcon Icon = ETempleIcon::ChevronDown;
    float Size = 14.f;
    FLinearColor Color = Gold;
    float Thickness = 1.6f;
};

TSharedRef<SWidget> VectorIcon(ETempleIcon Icon, float Size = 14.f, FLinearColor Color = Gold, float Thickness = 1.6f)
{
    return SNew(STempleVectorIcon).Icon(Icon).Size(Size).Color(Color).Thickness(Thickness);
}

FString FindFirstExistingFont(const TArray<FString> &Candidates)
{
    for (const FString &Path : Candidates)
        if (!Path.IsEmpty() && FPaths::FileExists(Path))
            return Path;
    return FString();
}

// Build a persistent Latin + Hebrew composite font so Hebrew glyphs never render as tofu in Shipping.
FSlateFontInfo DocFont(bool bBold, int32 Size)
{
    static bool bInitialized = false;
    static TSharedPtr<FCompositeFont> RegularFont;
    static TSharedPtr<FCompositeFont> BoldFont;
    if (!bInitialized)
    {
        bInitialized = true;
        const FString PackFonts = FPaths::ProjectContentDir() / TEXT("TempleFonts");
        const FString EngFonts = FPaths::EngineContentDir() / TEXT("Slate/Fonts");

        const FString LatinReg = FindFirstExistingFont({
            PackFonts / TEXT("Roboto-Regular.ttf"),
            EngFonts / TEXT("Roboto-Regular.ttf"),
            TEXT("/usr/share/fonts/TTF/DejaVuSans.ttf"),
            TEXT("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")
        });
        const FString LatinBold = FindFirstExistingFont({
            PackFonts / TEXT("Roboto-Bold.ttf"),
            EngFonts / TEXT("Roboto-Bold.ttf"),
            LatinReg
        });
        const FString HebrewReg = FindFirstExistingFont({
            PackFonts / TEXT("NotoSansHebrew-Regular.ttf"),
            EngFonts / TEXT("NotoSansHebrew-Regular.ttf"),
            PackFonts / TEXT("DroidSansFallback.ttf"),
            EngFonts / TEXT("DroidSansFallback.ttf"),
            TEXT("/usr/share/fonts/noto/NotoSansHebrew-Regular.ttf"),
            TEXT("/usr/share/fonts/TTF/DejaVuSans.ttf"),
            TEXT("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
            TEXT("/usr/share/fonts/liberation/LiberationSans-Regular.ttf"),
            TEXT("C:/Windows/Fonts/arial.ttf")
        });
        const FString HebrewBold = FindFirstExistingFont({
            PackFonts / TEXT("NotoSansHebrew-Bold.ttf"),
            EngFonts / TEXT("NotoSansHebrew-Bold.ttf"),
            HebrewReg
        });

        auto MakeComposite = [](const FString &PrimaryPath, const FString &HebrewPath) -> TSharedPtr<FCompositeFont> {
            const FString Base = PrimaryPath.IsEmpty() ? HebrewPath : PrimaryPath;
            if (Base.IsEmpty())
                return nullptr;
            TSharedPtr<FCompositeFont> Comp = MakeShared<FCompositeFont>();
            Comp->DefaultTypeface.Fonts.Add(
                FTypefaceEntry(FName(TEXT("Regular")), Base, EFontHinting::Default, EFontLoadingPolicy::LazyLoad));
            if (!HebrewPath.IsEmpty())
            {
                FCompositeSubFont Sub;
                Sub.CharacterRanges.Add(FInt32Range::Inclusive(0x0590, 0x05FF));
                Sub.CharacterRanges.Add(FInt32Range::Inclusive(0xFB1D, 0xFB4F));
                Sub.Typeface.Fonts.Add(
                    FTypefaceEntry(FName(TEXT("Regular")), HebrewPath, EFontHinting::Default, EFontLoadingPolicy::LazyLoad));
                Comp->SubTypefaces.Add(MoveTemp(Sub));
                Comp->FallbackTypeface.Typeface.Fonts.Add(
                    FTypefaceEntry(FName(TEXT("Regular")), HebrewPath, EFontHinting::Default, EFontLoadingPolicy::LazyLoad));
            }
            return Comp;
        };

        RegularFont = MakeComposite(LatinReg, HebrewReg);
        BoldFont = MakeComposite(LatinBold, HebrewBold);
    }

    const TSharedPtr<FCompositeFont> &Chosen = bBold ? BoldFont : RegularFont;
    if (Chosen.IsValid())
        return FSlateFontInfo(Chosen, static_cast<float>(Size), FName(TEXT("Regular")));
    return FCoreStyle::GetDefaultFontStyle(bBold ? "Bold" : "Regular", Size);
}

struct FRailItemDef
{
    const TCHAR *Id;
    const TCHAR *En;
    const TCHAR *He;
};

// Matches RAIL_ITEMS in src/ui/hud.ts (5 primary items + Settings anchored at bottom).
constexpr FRailItemDef PrimaryRailItems[] = {
    {TEXT("explore"), TEXT("Explore"), TEXT("סיור")},
    {TEXT("shittos"), TEXT("Shittos"), TEXT("שיטות")},
    {TEXT("avodah"), TEXT("Avodah"), TEXT("עבודה")},
    {TEXT("views"), TEXT("Views"), TEXT("תצוגות")},
    {TEXT("sources"), TEXT("Sources"), TEXT("מקורות")},
};

// Crisp anti-aliased vector rail icons matching mikdash.app's documentary SVG rail.
TSharedRef<SWidget> RailIcon(const FString &Id, bool Selected)
{
    const FLinearColor Tint = Selected ? Gold : Dim;
    if (Id == TEXT("explore")) return VectorIcon(ETempleIcon::Explore, 17.f, Tint, 1.5f);
    if (Id == TEXT("shittos")) return VectorIcon(ETempleIcon::Shittos, 17.f, Tint, 1.5f);
    if (Id == TEXT("avodah")) return VectorIcon(ETempleIcon::Avodah, 18.f, Tint, 1.5f);
    if (Id == TEXT("views")) return VectorIcon(ETempleIcon::Views, 17.f, Tint, 1.5f);
    if (Id == TEXT("sources")) return VectorIcon(ETempleIcon::Sources, 17.f, Tint, 1.5f);
    return VectorIcon(ETempleIcon::Settings, 17.f, Tint, 1.5f);
}

const FSliderStyle &TimelineSliderStyle()
{
    static const FSlateRoundedBoxBrush TrackIdle(FLinearColor(Ivory.R, Ivory.G, Ivory.B, 0.16f), 2.f);
    static const FSlateRoundedBoxBrush TrackHover(FLinearColor(Gold.R, Gold.G, Gold.B, 0.34f), 2.f);
    static const FSlateRoundedBoxBrush ThumbIdle(Gold, 6.f, DarkInk, 1.f);
    static const FSlateRoundedBoxBrush ThumbHover(GoldBright, 7.f, DarkInk, 1.f);
    static const FSliderStyle Style = FSliderStyle()
        .SetNormalBarImage(TrackIdle)
        .SetHoveredBarImage(TrackHover)
        .SetDisabledBarImage(TrackIdle)
        .SetNormalThumbImage(ThumbIdle)
        .SetHoveredThumbImage(ThumbHover)
        .SetDisabledThumbImage(ThumbIdle)
        .SetBarThickness(3.f);
    return Style;
}

const FButtonStyle &GoogleButtonStyle()
{
    static const FButtonStyle Style = FButtonStyle()
        .SetNormal(FSlateRoundedBoxBrush(GoogleBg, 6.f, FLinearColor(0.f, 0.f, 0.f, 0.12f), 1.f))
        .SetHovered(FSlateRoundedBoxBrush(GoogleBgHover, 6.f, Gold, 1.f))
        .SetPressed(FSlateRoundedBoxBrush(Ivory, 6.f, Gold, 1.f));
    return Style;
}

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

const FButtonStyle &DocButton(bool Active)
{
    static const FButtonStyle Normal = FButtonStyle()
        .SetNormal(FSlateRoundedBoxBrush(PillBase, 6.f, IdleBorder, 1.f))
        .SetHovered(FSlateRoundedBoxBrush(HoverFill, 6.f, Hairline, 1.f))
        .SetPressed(FSlateRoundedBoxBrush(PressedFill, 6.f, Gold, 1.f));
    static const FButtonStyle Selected = FButtonStyle(Normal)
        .SetNormal(FSlateRoundedBoxBrush(ActiveFill, 6.f, Gold, 1.f));
    return Active ? Selected : Normal;
}

const FButtonStyle &GoldSolidButton(bool Active)
{
    static const FButtonStyle Normal = FButtonStyle()
        .SetNormal(FSlateRoundedBoxBrush(FLinearColor(0.f, 0.f, 0.f, 0.f), 5.f, FLinearColor::Transparent, 0.f))
        .SetHovered(FSlateRoundedBoxBrush(HoverFill, 5.f, IdleBorder, 1.f))
        .SetPressed(FSlateRoundedBoxBrush(PressedFill, 5.f, Gold, 1.f));
    static const FButtonStyle Selected = FButtonStyle(Normal)
        .SetNormal(FSlateRoundedBoxBrush(ActiveFill, 5.f, Hairline, 1.f));
    return Active ? Selected : Normal;
}

const FButtonStyle &CapsuleButtonStyle(bool Active)
{
    static const FButtonStyle Normal = FButtonStyle()
        .SetNormal(FSlateRoundedBoxBrush(PillBase, 14.f, IdleBorder, 1.f))
        .SetHovered(FSlateRoundedBoxBrush(HoverFill, 14.f, Hairline, 1.f))
        .SetPressed(FSlateRoundedBoxBrush(PressedFill, 14.f, Gold, 1.f));
    static const FButtonStyle Selected = FButtonStyle(Normal)
        .SetNormal(FSlateRoundedBoxBrush(ActiveFill, 14.f, Gold, 1.f));
    return Active ? Selected : Normal;
}

const FButtonStyle &RailButtonStyle(bool Active)
{
    static const FButtonStyle Normal = FButtonStyle()
        .SetNormal(FSlateRoundedBoxBrush(FLinearColor(0.f, 0.f, 0.f, 0.f), 7.f, FLinearColor::Transparent, 0.f))
        .SetHovered(FSlateRoundedBoxBrush(HoverFill, 7.f, IdleBorder, 1.f))
        .SetPressed(FSlateRoundedBoxBrush(PressedFill, 7.f, Gold, 1.f));
    static const FButtonStyle Selected = FButtonStyle(Normal)
        .SetNormal(FSlateRoundedBoxBrush(ActiveFill, 7.f, Hairline, 1.f));
    return Active ? Selected : Normal;
}

const FButtonStyle &BrandTriggerStyle(bool Open)
{
    static const FButtonStyle Normal = FButtonStyle()
        .SetNormal(FSlateRoundedBoxBrush(FLinearColor(0.f, 0.f, 0.f, 0.f), 7.f, FLinearColor::Transparent, 0.f))
        .SetHovered(FSlateRoundedBoxBrush(HoverFill, 7.f, IdleBorder, 1.f))
        .SetPressed(FSlateRoundedBoxBrush(PressedFill, 7.f, Gold, 1.f));
    static const FButtonStyle Selected = FButtonStyle(Normal)
        .SetNormal(FSlateRoundedBoxBrush(HoverFill, 7.f, Hairline, 1.f));
    return Open ? Selected : Normal;
}

const FButtonStyle &RowButtonStyle(bool Active)
{
    static const FButtonStyle Normal = FButtonStyle()
        .SetNormal(FSlateRoundedBoxBrush(FLinearColor(Ivory.R, Ivory.G, Ivory.B, 0.03f), 6.f, IdleBorder, 1.f))
        .SetHovered(FSlateRoundedBoxBrush(HoverFill, 6.f, Hairline, 1.f))
        .SetPressed(FSlateRoundedBoxBrush(PressedFill, 6.f, Gold, 1.f));
    static const FButtonStyle Selected = FButtonStyle(Normal)
        .SetNormal(FSlateRoundedBoxBrush(ActiveFill, 6.f, Gold, 1.f));
    return Active ? Selected : Normal;
}

const FButtonStyle &EraMenuRowStyle(bool Current)
{
    static const FButtonStyle Normal = FButtonStyle()
        .SetNormal(FSlateRoundedBoxBrush(FLinearColor::Transparent, 8.f, FLinearColor::Transparent, 0.f))
        .SetHovered(FSlateRoundedBoxBrush(HoverFill, 8.f, IdleBorder, 1.f))
        .SetPressed(FSlateRoundedBoxBrush(PressedFill, 8.f, Gold, 1.f));
    static const FButtonStyle Selected = FButtonStyle(Normal)
        .SetNormal(FSlateRoundedBoxBrush(ActiveFill, 8.f, Gold, 1.f));
    return Current ? Selected : Normal;
}

TSharedRef<SWidget> GlassPanel(TSharedRef<SWidget> Body, FMargin Pad = FMargin(12, 8), bool bObsidian = false, float Radius = 8.f)
{
    static const FSlateRoundedBoxBrush GlassBrush(Glass, 8.f, Hairline, 1.f);
    static const FSlateRoundedBoxBrush ObsidianBrush(Obsidian, 8.f, Hairline, 1.f);
    static const FSlateRoundedBoxBrush MenuBrush(MenuGlass, 12.f, Hairline, 1.f);
    const FSlateBrush *Brush = Radius >= 10.f ? &MenuBrush : (bObsidian ? &ObsidianBrush : &GlassBrush);
    return SNew(SBorder).BorderImage(Brush).Padding(Pad)
        .OnMouseButtonDown_Lambda([](const FGeometry &, const FPointerEvent &) { return FReply::Handled(); })
        [Body];
}

TSharedRef<SWidget> InsetBox(TSharedRef<SWidget> Body, FMargin Pad = FMargin(11, 9))
{
    static const FSlateRoundedBoxBrush Background(Surface, 7.f, IdleBorder, 1.f);
    return SNew(SBorder).BorderImage(&Background).Padding(Pad)[Body];
}

TSharedRef<SWidget> GoldBadge(const FString &Text)
{
    static const FSlateRoundedBoxBrush PillBrush(ActiveFill, 12.f, Hairline, 1.f);
    return SNew(SBorder).BorderImage(&PillBrush).Padding(FMargin(10, 3))
    [
        SNew(STextBlock).Text(FText::FromString(Text))
            .Font(DocFont(true, 9))
            .ColorAndOpacity(GoldBright)
    ];
}

TSharedRef<SWidget> VDivider()
{
    static const FSlateColorBrush Line(Hairline);
    return SNew(SBox).WidthOverride(1.f).HeightOverride(22.f)[SNew(SBorder).BorderImage(&Line)];
}

TSharedRef<SWidget> HDivider()
{
    static const FSlateColorBrush Line(SubtleHair);
    return SNew(SBox).HeightOverride(1.f)[SNew(SBorder).BorderImage(&Line)];
}

TSharedRef<SWidget> Caption(const FString &Text, bool Hebrew, bool Accent = false, bool Muted = false, int32 Size = 10)
{
    return SNew(STextBlock).Text(FText::FromString(Text)).AutoWrapText(true)
        .Font(DocFont(Accent, Size))
        .ColorAndOpacity(Accent ? Gold : Muted ? Dim : Ivory)
        .Justification(Hebrew ? ETextJustify::Right : ETextJustify::Left);
}

FString LocalizedAccountError(const FString &Code, bool bHe)
{
    if (Code.IsEmpty())
        return FString();
    if (Code == TEXT("invalid_credentials") || Code == TEXT("http_401"))
        return bHe ? TEXT("דוא״ל או סיסמה שגויים") : TEXT("Invalid email or password");
    if (Code == TEXT("missing_credentials"))
        return bHe ? TEXT("נא למלא דוא״ל וסיסמה") : TEXT("Enter your email and password");
    if (Code == TEXT("password_too_short"))
        return bHe ? TEXT("הסיסמה חייבת להכיל לפחות 8 תווים") : TEXT("Password must be at least 8 characters");
    if (Code == TEXT("email_in_use") || Code == TEXT("http_409"))
        return bHe ? TEXT("כתובת הדוא״ל כבר רשומה") : TEXT("That email is already registered");
    if (Code == TEXT("oauth_cancelled"))
        return bHe ? TEXT("ההתחברות בוטלה") : TEXT("Google sign-in was cancelled");
    if (Code == TEXT("invalid_google_code") || Code == TEXT("missing_google_code") || Code == TEXT("invalid_grant"))
        return bHe ? TEXT("קוד ההתחברות אינו תקף או שפג תוקפו · נסה שוב") : TEXT("Invalid or expired Google sign-in code · try again");
    if (Code == TEXT("oauth_state_mismatch"))
        return bHe ? TEXT("קישור ההתחברות אינו תואם להפעלה זו · נסה שוב") : TEXT("Sign-in link did not match this request · try again");
    if (Code == TEXT("browser_launch_failed"))
        return bHe ? TEXT("לא ניתן לפתוח את הדפדפן באופן אוטומטי") : TEXT("Could not open your browser automatically");
    if (Code == TEXT("network_error"))
        return bHe ? TEXT("לא ניתן להתחבר לשרת · בדוק את החיבור") : TEXT("Could not reach server · check connection");
    return bHe ? TEXT("שגיאת חשבון · נסה שוב") : (TEXT("Account error: ") + Code);
}
} // namespace

FString STemplePackOverlay::Local(const FTempleText &Value) const
{
    return bHebrew ? Value.He : Value.En;
}

FString STemplePackOverlay::ActiveEraTitle(const ATemplePackLoader *Loader) const
{
    if (!Loader || Loader->ActiveEra.IsEmpty())
        return bHebrew ? TEXT("בית המקדש השלישי") : TEXT("The Third Beis HaMikdash");
    for (const auto &C : Loader->GetPack().Choices)
        if (C.ControlId == "era" && C.Id == Loader->ActiveEra)
            return Local(C.Label);
    return bHebrew ? TEXT("בית המקדש") : TEXT("Beis HaMikdash");
}

FString STemplePackOverlay::ActiveEraHebrewTitle(const ATemplePackLoader *Loader) const
{
    if (!Loader || Loader->ActiveEra.IsEmpty())
        return TEXT("בית המקדש השלישי");
    for (const auto &C : Loader->GetPack().Choices)
        if (C.ControlId == "era" && C.Id == Loader->ActiveEra && !C.Label.He.IsEmpty())
            return C.Label.He;
    return TEXT("בית המקדש השלישי");
}

FString STemplePackOverlay::AmahBadgeText(const ATemplePackLoader *Loader) const
{
    if (!Loader)
        return FString();
    const FString ActiveStd = Loader->Options.FindRef(TEXT("amahStandard"));
    if (const auto *Std = Loader->GetPack().Assembly.AmahStandards.Find(ActiveStd))
        return FString::SanitizeFloat(Std->Meters * 100., 0) + (bHebrew ? TEXT(" ס״מ") : TEXT(" cm"));
    return bHebrew ? TEXT("48 ס״מ") : TEXT("48 cm");
}

bool STemplePackOverlay::IsWalking() const
{
    if (Host.IsValid())
        if (auto Pawn = Cast<ATempleExplorerPawn>(UGameplayStatics::GetPlayerPawn(Host.Get(), 0)))
            return Pawn->bWalk;
    return false;
}

FText STemplePackOverlay::ClockLabel() const
{
    if (!Host.IsValid())
        return FText::GetEmpty();
    int32 Minutes = FMath::RoundToInt(Host->SolarHour * 60) % 1440;
    return FText::FromString(FString::Printf(TEXT("%02d:%02d · %s"), Minutes / 60, Minutes % 60,
        *Host->AvodahLabel(bHebrew)));
}

FText STemplePackOverlay::ClockShortLabel() const
{
    if (!Host.IsValid())
        return FText::GetEmpty();
    int32 Minutes = FMath::RoundToInt(Host->SolarHour * 60) % 1440;
    return FText::FromString(FString::Printf(TEXT("%02d:%02d"), Minutes / 60, Minutes % 60));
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
    {
        if (L->GetWantedLayerCount() > 0)
        {
            const int32 Pct = FMath::RoundToInt(L->GetImportProgress() * 100.f);
            const FString PctStr = FString::FromInt(Pct) + TEXT("%");
            return FText::FromString(
                (bHebrew ? FString(TEXT("טוען את בית המקדש… ")) : FString(TEXT("Loading Beis HaMikdash… "))) + PctStr);
        }
        return FText::FromString(bHebrew ? TEXT("טוען את בית המקדש…") : TEXT("Loading Beis HaMikdash…"));
    }
    if (Host->bFailed)
    {
        if (!Host->FailureReason.IsEmpty())
            return FText::FromString(bHebrew ? (FString(TEXT("שגיאה בטעינה: ")) + Host->FailureReason)
                                             : (FString(TEXT("Load error: ")) + Host->FailureReason));
        return FText::FromString(bHebrew ? TEXT("שגיאה בטעינה") : TEXT("Load error"));
    }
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
    return SNew(SButton).IsFocusable(false).ButtonStyle(&DocButton(Selected))
        .ContentPadding(FMargin(10, 5)).HAlign(HAlign_Center).VAlign(VAlign_Center)
        .OnClicked_Lambda([this, Group, Id] { Choose(Group, Id); return FReply::Handled(); })
        [Caption(Label, bHebrew, Selected, false, 10)];
}

TSharedRef<SWidget> STemplePackOverlay::PillButton(FString Label, FString Group, FString Id, bool Selected)
{
    return SNew(SButton).IsFocusable(false).ButtonStyle(&CapsuleButtonStyle(Selected))
        .ContentPadding(FMargin(11, 4)).HAlign(HAlign_Center).VAlign(VAlign_Center)
        .OnClicked_Lambda([this, Group, Id] { Choose(Group, Id); return FReply::Handled(); })
        [Caption(Label, bHebrew, Selected, !Selected, 9)];
}

TSharedRef<SWidget> STemplePackOverlay::SubTabButton(FString Label, FString Group, FString Id, bool Selected)
{
    static const FSlateColorBrush GoldUnderline(Gold);
    static const FSlateColorBrush ClearUnderline(FLinearColor::Transparent);
    return SNew(SButton).IsFocusable(false).ButtonStyle(&GoldSolidButton(false))
        .ContentPadding(FMargin(6, 4, 6, 0)).HAlign(HAlign_Fill).VAlign(VAlign_Bottom)
        .OnClicked_Lambda([this, Group, Id] { Choose(Group, Id); return FReply::Handled(); })
    [
        SNew(SVerticalBox)
        + SVerticalBox::Slot().AutoHeight().HAlign(HAlign_Center).Padding(2, 2, 2, 5)
          [Caption(Label, bHebrew, Selected, !Selected, 10)]
        + SVerticalBox::Slot().AutoHeight()
          [SNew(SBox).HeightOverride(2.f)[SNew(SBorder).BorderImage(Selected ? &GoldUnderline : &ClearUnderline)]]
    ];
}

TSharedRef<SWidget> STemplePackOverlay::RailButton(FString Label, FString Id, bool Selected)
{
    return SNew(SBox).WidthOverride(68.f).MinDesiredHeight(52.f)
    [
        SNew(SButton).IsFocusable(false).ButtonStyle(&RailButtonStyle(Selected))
            .ContentPadding(FMargin(2, 6)).HAlign(HAlign_Center).VAlign(VAlign_Center)
            .OnClicked_Lambda([this, Id] { Choose(TEXT("rail"), Id); return FReply::Handled(); })
        [
            SNew(SVerticalBox)
            + SVerticalBox::Slot().AutoHeight().HAlign(HAlign_Center).Padding(0, 0, 0, 4)
              [RailIcon(Id, Selected)]
            + SVerticalBox::Slot().AutoHeight().HAlign(HAlign_Center)
              [SNew(STextBlock).Text(FText::FromString(Label)).Font(DocFont(Selected, 8))
                  .ColorAndOpacity(Selected ? Ivory : Dim)]
        ]
    ];
}

TSharedRef<SWidget> STemplePackOverlay::DrawerItem(FString Label, FString Group, FString Id, bool Selected)
{
    static const FSlateColorBrush GoldBar(Gold);
    static const FSlateColorBrush ClearBar(FLinearColor::Transparent);
    auto Row = SNew(SHorizontalBox);
    if (!bHebrew)
        Row->AddSlot().AutoWidth().Padding(0, 0, 8, 0)
            [SNew(SBox).WidthOverride(3.f)[SNew(SBorder).BorderImage(Selected ? &GoldBar : &ClearBar)]];
    Row->AddSlot().FillWidth(1).VAlign(VAlign_Center)
        [Caption(Label, bHebrew, Selected, false, 10)];
    if (bHebrew)
        Row->AddSlot().AutoWidth().Padding(8, 0, 0, 0)
            [SNew(SBox).WidthOverride(3.f)[SNew(SBorder).BorderImage(Selected ? &GoldBar : &ClearBar)]];
    return SNew(SButton).IsFocusable(false).ButtonStyle(&RowButtonStyle(Selected))
        .ContentPadding(FMargin(7, 8)).HAlign(HAlign_Fill)
        .OnClicked_Lambda([this, Group, Id] { Choose(Group, Id); return FReply::Handled(); })
        [Row];
}

void STemplePackOverlay::Construct(const FArguments &Args)
{
    Host = Args._Bootstrap;
    SetVisibility(EVisibility::SelfHitTestInvisible);
    Rebuild();
}

void STemplePackOverlay::ApplyRemoteLanguage(const FString &LangCode)
{
    const bool bWantHe = LangCode == TEXT("he") || LangCode == TEXT("yi");
    if (bHebrew != bWantHe)
    {
        bHebrew = bWantHe;
        Revision = INDEX_NONE;
    }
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
    if (Group == "rail")
    {
        bEraMenuOpen = false;
        if (L->bPanelOpen && RailTab == Id)
            L->TogglePanel();
        else
        {
            RailTab = Id;
            bResetScroll = true;
            Detail.Reset();
            if (!L->bPanelOpen)
                L->TogglePanel();
        }
    }
    else if (Group == "exploreSub")
    {
        ExploreSub = Id;
        bResetScroll = true;
    }
    else if (Group == "avodahSub")
    {
        AvodahSub = Id;
        bResetScroll = true;
    }
    else if (Group == "solarStop")
    {
        if (Host->bSolarTimelapse)
            Host->SetTimelapse(false);
        Host->SetSolarHour(FCString::Atof(*Id));
    }
    else if (Group == "action")
    {
        if (Id == "eraMenu")
            bEraMenuOpen = !bEraMenuOpen;
        if (Id == "language")
        {
            bHebrew = !bHebrew;
            if (IsValid(Host->Account) && Host->Account->bSignedIn)
                Host->Account->SyncStateNow(bHebrew ? TEXT("he") : TEXT("en"));
        }
        if (Id == "timelapse") Host->SetTimelapse(!Host->bSolarTimelapse);
        if (Id == "modeExplore")
        {
            if (auto Pawn = Cast<ATempleExplorerPawn>(UGameplayStatics::GetPlayerPawn(Host.Get(), 0)))
                Pawn->bWalk = false;
        }
        if (Id == "modeWalk")
        {
            if (auto Pawn = Cast<ATempleExplorerPawn>(UGameplayStatics::GetPlayerPawn(Host.Get(), 0)))
                Pawn->bWalk = true;
        }
        if (Id == "otherEraShittos") bShowOtherEraShittos = !bShowOtherEraShittos;
        if (Id == "compact") bCompact = !bCompact;
        if (Id == "hideHud") { bHudHidden = !bHudHidden; bEraMenuOpen = false; }
        if (Id == "panel") L->TogglePanel();
        if (Id == "cut") L->ToggleCutaway();
        if (Id == "ruler") L->ToggleRuler();
        if (Id == "toggle") L->TogglePlayback();
        if (Id == "notes") L->ToggleNotes();
        if (Id == "next") L->Advance(1);
        if (Id == "prev") L->Advance(-1);
        if (Id == "close") L->StopProgram();
        if (Id == "authModeLogin") bRegisterMode = false;
        if (Id == "authModeRegister") bRegisterMode = true;
        if (Id == "authSubmit" && IsValid(Host->Account))
        {
            if (bRegisterMode)
                Host->Account->Register(InputEmail, InputPassword, InputDisplayName, false);
            else
                Host->Account->Login(InputEmail, InputPassword);
            InputPassword.Reset();
        }
        if (Id == "authGoogleStart" && IsValid(Host->Account))
        {
            InputGoogleCode.Reset();
            Host->Account->StartGoogleSignIn();
        }
        if (Id == "authGoogleComplete" && IsValid(Host->Account))
        {
            Host->Account->CompleteGoogleSignIn(InputGoogleCode);
            InputGoogleCode.Reset();
        }
        if (Id == "authGooglePaste" && IsValid(Host->Account))
        {
            FString Clip;
            FPlatformApplicationMisc::ClipboardPaste(Clip);
            InputGoogleCode = Clip.TrimStartAndEnd();
            Host->Account->CompleteGoogleSignIn(InputGoogleCode);
            InputGoogleCode.Reset();
        }
        if (Id == "authGoogleCancel" && IsValid(Host->Account))
        {
            InputGoogleCode.Reset();
            Host->Account->CancelGoogleSignIn();
        }
        if (Id == "authSync" && IsValid(Host->Account))
            Host->Account->SyncStateNow(bHebrew ? TEXT("he") : TEXT("en"), L->Options.FindRef(TEXT("amahStandard")),
                                        L->bRealistic ? TEXT("realistic") : TEXT("classroom"));
        if (Id == "authLogout" && IsValid(Host->Account))
            Host->Account->Logout(false);
        if (Id == "saveView")
        {
            Host->SaveCurrentViewToCloud(InputBookmarkTitle);
            InputBookmarkTitle.Reset();
        }
        if (Id == "savePreset")
        {
            Host->SaveCurrentShittosToCloud(InputPresetName);
            InputPresetName.Reset();
        }
    }
    else if (Group == "cloudView" && IsValid(Host->Account))
    {
        if (const auto *Bm = Host->Account->Bookmarks.FindByPredicate([&](const FTempleCloudBookmark &B) { return B.Id == Id; }))
            Host->ApplyCloudBookmark(*Bm);
    }
    else if (Group == "delView" && IsValid(Host->Account))
    {
        Host->Account->DeleteBookmark(Id);
    }
    else if (Group == "cloudPreset" && IsValid(Host->Account))
    {
        if (const auto *Preset = Host->Account->Presets.FindByPredicate([&](const FTempleCloudPreset &P) { return P.Id == Id; }))
            Host->ApplyCloudPreset(*Preset);
    }
    else if (Group == "delPreset" && IsValid(Host->Account))
    {
        Host->Account->DeleteShittahPreset(Id);
    }
    else if (Group == "study")
    {
        if (Id == "filter") bAllEras = !bAllEras;
        else Study = Id;
        Detail.Reset();
    }
    else if (Group == "detail")
    {
        Detail = Detail == Id ? FString() : Id;
        if (!Detail.IsEmpty() && IsValid(Host->Account))
            Host->Account->RecordProgress(TEXT("source"), Detail);
    }
    else if (Group == "quality")
    {
        Host->SetGraphicsQuality(FCString::Atoi(*Id));
    }
    else if (Group == "era")
    {
        bEraMenuOpen = false;
        L->LoadEra(Id);
        if (IsValid(Host->Account))
            Host->Account->RecordProgress(TEXT("era"), Id);
    }
    else if (Group == "kli")
    {
        L->InspectKli(Id);
        if (!Id.IsEmpty() && IsValid(Host->Account))
            Host->Account->RecordProgress(TEXT("kli"), Id);
    }
    else if (Group == "answer") L->Answer(FCString::Atoi(*Id));
    else if (Group == "story" || Group == "sequence" || Group == "play" || Group == "festival")
    {
        bCompact = false;
        bEraMenuOpen = false;
        L->StartProgram(Group, Id);
        if (IsValid(Host->Account) && (Group == "story" || Group == "play"))
            Host->Account->RecordProgress(Group, Id);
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
    else
    {
        L->ApplyShittah(Group, Id);
        if (IsValid(Host->Account))
        {
            Host->Account->RecordProgress(TEXT("shittah"), Group);
            if (Group == TEXT("amahStandard") && Host->Account->bSignedIn)
                Host->Account->SyncStateNow(FString(), Id);
        }
    }
    Revision = INDEX_NONE;
}

TSharedRef<SWidget> STemplePackOverlay::EraMenuCard(ATemplePackLoader *Loader)
{
    auto List = SNew(SVerticalBox);
    const auto &Eras = Loader->GetPack().Manifest.Eras;
    for (const auto &C : Loader->GetPack().Choices)
    {
        if (C.ControlId != "era")
            continue;
        if (!Eras.ContainsByPredicate([&](const auto &E) { return E.Id == C.Id; }))
            continue;
        const bool Current = Loader->ActiveEra == C.Id;
        auto Names = SNew(SVerticalBox)
            + SVerticalBox::Slot().AutoHeight()
              [SNew(STextBlock).Text(FText::FromString(C.Label.He.IsEmpty() ? C.Label.En : C.Label.He))
                  .Font(DocFont(true, 11)).ColorAndOpacity(Gold)
                  .Justification(bHebrew ? ETextJustify::Right : ETextJustify::Left)];
        if (!bHebrew)
            Names->AddSlot().AutoHeight().Padding(0, 1, 0, 0)
                [SNew(STextBlock).Text(FText::FromString(C.Label.En))
                    .Font(DocFont(false, 9)).ColorAndOpacity(Current ? Ivory : Dim)];
        static const FSlateRoundedBoxBrush ActiveDotBrush(Gold, 4.f);
        auto Row = SNew(SHorizontalBox)
            + SHorizontalBox::Slot().FillWidth(1).VAlign(VAlign_Center)[Names];
        if (Current)
            Row->AddSlot().AutoWidth().VAlign(VAlign_Center).Padding(10, 0, 2, 0)
                [SNew(SBox).WidthOverride(7.f).HeightOverride(7.f)[SNew(SBorder).BorderImage(&ActiveDotBrush)]];
        List->AddSlot().AutoHeight().Padding(0, 1)
        [
            SNew(SButton).IsFocusable(false).ButtonStyle(&EraMenuRowStyle(Current))
                .ContentPadding(FMargin(10, 7)).HAlign(HAlign_Fill)
                .OnClicked_Lambda([this, Id = C.Id] { Choose(TEXT("era"), Id); return FReply::Handled(); })
                [Row]
        ];
    }
    return SNew(SBox).MinDesiredWidth(268.f).MaxDesiredWidth(320.f)[GlassPanel(List, FMargin(8, 8), false, 12.f)];
}

TSharedRef<SWidget> STemplePackOverlay::LivePillRow()
{
    static const FSlateRoundedBoxBrush LivePillBrush(Glass, 15.f, Hairline, 1.f);
    static const FSlateRoundedBoxBrush DotBrush(LiveGreen, 4.f);
    auto LivePill = SNew(SBorder).BorderImage(&LivePillBrush).Padding(FMargin(11, 5))
        .OnMouseButtonDown_Lambda([this](const FGeometry &, const FPointerEvent &) {
            Choose(TEXT("rail"), TEXT("views"));
            return FReply::Handled();
        })
    [
        SNew(SHorizontalBox)
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(0, 0, 7, 0)
          [SNew(SBox).WidthOverride(8.f).HeightOverride(8.f)[SNew(SBorder).BorderImage(&DotBrush)]]
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(0, 0, 6, 0)
          [SNew(STextBlock).Text(FText::FromString(bHebrew ? TEXT("עכשיו") : TEXT("LIVE")))
              .Font(DocFont(true, 9)).ColorAndOpacity(Gold)]
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
          [SNew(STextBlock).Font(DocFont(false, 9)).ColorAndOpacity(Ivory).Text(this, &STemplePackOverlay::ClockLabel)]
    ];

    const bool bSweeping = Host.IsValid() && Host->bSolarTimelapse;
    auto Row = SNew(SHorizontalBox).Visibility(EVisibility::SelfHitTestInvisible)
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(0, 0, 6, 0)[LivePill]
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
          [PillButton(bHebrew ? TEXT("רצף יום") : TEXT("Timelapse"), TEXT("action"), TEXT("timelapse"), bSweeping)];
    return Row;
}

TSharedRef<SWidget> STemplePackOverlay::TitleCard(ATemplePackLoader *Loader)
{
    static const FSlateColorBrush GoldAccent(Gold);
    static const FSlateRoundedBoxBrush ShadeBrush(CardShade, 6.f, IdleBorder, 1.f);
    auto TextCol = SNew(SVerticalBox)
        + SVerticalBox::Slot().AutoHeight()
          [SNew(STextBlock).Text(FText::FromString(ActiveEraHebrewTitle(Loader)))
              .Font(DocFont(true, 16)).ColorAndOpacity(Gold)
              .Justification(bHebrew ? ETextJustify::Right : ETextJustify::Left)];
    if (!bHebrew)
        TextCol->AddSlot().AutoHeight().Padding(0, 2, 0, 0)
            [SNew(STextBlock).Text(FText::FromString(ActiveEraTitle(Loader)))
                .Font(DocFont(false, 12)).ColorAndOpacity(Ivory)];
    TextCol->AddSlot().AutoHeight().Padding(0, 4, 0, 0)
        [SNew(STextBlock).Font(DocFont(false, 9)).ColorAndOpacity(Dim).Text(this, &STemplePackOverlay::ZoneLabel)
            .Justification(bHebrew ? ETextJustify::Right : ETextJustify::Left)];

    auto CardRow = SNew(SHorizontalBox);
    if (!bHebrew)
        CardRow->AddSlot().AutoWidth().Padding(0, 0, 14, 0)
            [SNew(SBox).WidthOverride(2.f)[SNew(SBorder).BorderImage(&GoldAccent)]];
    CardRow->AddSlot().AutoWidth().VAlign(VAlign_Center)[TextCol];
    if (bHebrew)
        CardRow->AddSlot().AutoWidth().Padding(14, 0, 0, 0)
            [SNew(SBox).WidthOverride(2.f)[SNew(SBorder).BorderImage(&GoldAccent)]];

    return SNew(SBorder).BorderImage(&ShadeBrush).Padding(FMargin(14, 10, 22, 10))
        .Visibility(EVisibility::HitTestInvisible)[CardRow];
}

TSharedRef<SWidget> STemplePackOverlay::ModesFloatPill(ATemplePackLoader *Loader)
{
    const bool bWalk = IsWalking();
    static const FSlateRoundedBoxBrush SegBrush(PillBase, 6.f, IdleBorder, 1.f);
    auto ModeSeg = SNew(SBorder).BorderImage(&SegBrush).Padding(FMargin(2))
    [
        SNew(SHorizontalBox)
        + SHorizontalBox::Slot().AutoWidth()
          [SNew(SButton).IsFocusable(false).ButtonStyle(&GoldSolidButton(!bWalk)).ContentPadding(FMargin(11, 5))
              .OnClicked_Lambda([this] { Choose(TEXT("action"), TEXT("modeExplore")); return FReply::Handled(); })
              [Caption(bHebrew ? TEXT("סיור חופשי") : TEXT("Explore"), bHebrew, !bWalk, bWalk, 9)]]
        + SHorizontalBox::Slot().AutoWidth()
          [SNew(SButton).IsFocusable(false).ButtonStyle(&GoldSolidButton(bWalk)).ContentPadding(FMargin(11, 5))
              .OnClicked_Lambda([this] { Choose(TEXT("action"), TEXT("modeWalk")); return FReply::Handled(); })
              [Caption(bHebrew ? TEXT("הליכה") : TEXT("Walk"), bHebrew, bWalk, !bWalk, 9)]]
    ];
    auto Row = SNew(SHorizontalBox)
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)[ModeSeg]
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(6, 0, 0, 0)
          [Button(bHebrew ? TEXT("חתך") : TEXT("Cutaway"), TEXT("action"), TEXT("cut"), Loader->bCutaway)]
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(4, 0, 0, 0)
          [Button(bHebrew ? TEXT("סרגל") : TEXT("Ruler"), TEXT("action"), TEXT("ruler"), Loader->bRuler)];
    return GlassPanel(Row, FMargin(6, 5), true, 8.f);
}

TSharedRef<SWidget> STemplePackOverlay::VerticalRail(ATemplePackLoader *Loader)
{
    auto Col = SNew(SVerticalBox);
    for (const auto &Item : PrimaryRailItems)
    {
        Col->AddSlot().AutoHeight().Padding(0, 2)
            [RailButton(bHebrew ? Item.He : Item.En, Item.Id, Loader->bPanelOpen && RailTab == Item.Id)];
    }
    Col->AddSlot().FillHeight(1)[SNew(SBox)];
    Col->AddSlot().AutoHeight().Padding(0, 2)
        [RailButton(bHebrew ? TEXT("הגדרות") : TEXT("Settings"), TEXT("settings"),
                    Loader->bPanelOpen && RailTab == TEXT("settings"))];
    return SNew(SBox).WidthOverride(76.f)[GlassPanel(Col, FMargin(4, 8), true, 8.f)];
}

void STemplePackOverlay::Rebuild()
{
    if (!Host.IsValid() || !IsValid(Host->Loader))
        return;
    auto L = Host->Loader.Get();
    Revision = L->UiRevision;
    const float Offset = Scroll && !bResetScroll ? Scroll->GetScrollOffset() : 0.f;
    bResetScroll = false;

    if (bHudHidden && L->bPanelOpen)
        bHudHidden = false;

    // Minimal .hud-restore button when HUD is hidden
    if (bHudHidden)
    {
        ChildSlot.Padding(12)
        [
            SNew(SVerticalBox).Visibility(EVisibility::SelfHitTestInvisible)
            + SVerticalBox::Slot().AutoHeight().HAlign(bHebrew ? HAlign_Left : HAlign_Right)
            [
                GlassPanel(Button(bHebrew ? TEXT("הצג תפריט") : TEXT("Show HUD"), TEXT("action"), TEXT("hideHud"), true),
                           FMargin(4), true, 4.f)
            ]
        ];
        return;
    }

    // 1. Compact Website Top Bar (.hud-top) — Brand/Era dropdown + Amah pill + minimal actions
    auto BrandRow = SNew(SHorizontalBox)
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
          [SNew(STextBlock).Text(FText::FromString(ActiveEraHebrewTitle(L)))
              .Font(DocFont(true, 13)).ColorAndOpacity(Gold)]
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(7, 1, 0, 0)
          [VectorIcon(bEraMenuOpen ? ETempleIcon::ChevronUp : ETempleIcon::ChevronDown, 12.f, Gold, 1.8f)];
    auto BrandStack = SNew(SVerticalBox)
        + SVerticalBox::Slot().AutoHeight()[BrandRow];
    if (!bHebrew)
        BrandStack->AddSlot().AutoHeight().Padding(0, 1, 0, 0)
            [SNew(STextBlock).Text(FText::FromString(ActiveEraTitle(L)))
                .Font(DocFont(false, 9)).ColorAndOpacity(Dim)];

    const bool bSignedIn = IsValid(Host->Account) && Host->Account->bSignedIn;
    const FString AccountBtnLabel = bSignedIn
        ? Host->Account->UserInitials()
        : (bHebrew ? TEXT("התחברות") : TEXT("Sign in"));

    auto TopBar = SNew(SHorizontalBox)
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(0, 0, 8, 0)
        [
            SNew(SButton).IsFocusable(false).ButtonStyle(&BrandTriggerStyle(bEraMenuOpen))
                .ContentPadding(FMargin(6, 2))
                .OnClicked_Lambda([this] { Choose(TEXT("action"), TEXT("eraMenu")); return FReply::Handled(); })
                [BrandStack]
        ]
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(2, 0, 8, 0)
          [GoldBadge(AmahBadgeText(L))]
        + SHorizontalBox::Slot().FillWidth(1)[SNew(SBox)]
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(3, 0)
          [Button(AccountBtnLabel, TEXT("rail"), TEXT("account"), bSignedIn || (L->bPanelOpen && RailTab == TEXT("account")))]
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(3, 0)
          [Button(bHebrew ? TEXT("EN") : TEXT("עב"), TEXT("action"), TEXT("language"))]
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(3, 0)
          [Button(bHebrew ? TEXT("הסתר") : TEXT("Hide"), TEXT("action"), TEXT("hideHud"))];

    // 2. Main Left/Center Canvas Workspace (completely unobstructed when drawer is closed!)
    auto Workspace = SNew(SVerticalBox).Visibility(EVisibility::SelfHitTestInvisible);
    Workspace->AddSlot().AutoHeight()[GlassPanel(TopBar, FMargin(12, 7), true, 8.f)];

    // Second row: Era picker dropdown (when open) OR Live Avodah pill + Status banner
    auto SubHeader = SNew(SVerticalBox).Visibility(EVisibility::SelfHitTestInvisible);
    if (bEraMenuOpen)
    {
        SubHeader->AddSlot().AutoHeight().HAlign(bHebrew ? HAlign_Right : HAlign_Left).Padding(0, 6, 0, 0)
            [EraMenuCard(L)];
    }
    else
    {
        SubHeader->AddSlot().AutoHeight().HAlign(bHebrew ? HAlign_Right : HAlign_Left).Padding(0, 8, 0, 0)
            [LivePillRow()];
    }
    SubHeader->AddSlot().AutoHeight().HAlign(HAlign_Center).Padding(0, 8, 0, 0)
    [
        SNew(SBox).MaxDesiredWidth(640.f)
            .Visibility_Lambda([this] { return StatusLabel().IsEmpty() ? EVisibility::Collapsed : EVisibility::HitTestInvisible; })
        [
            GlassPanel(SNew(STextBlock).Font(DocFont(true, 10)).AutoWrapText(true)
                .Text(this, &STemplePackOverlay::StatusLabel).ColorAndOpacity(Gold), FMargin(14, 8), true, 4.f)
        ]
    ];
    Workspace->AddSlot().AutoHeight()[SubHeader];

    // Center area: clear 3D viewport (plus optional 13-layer Cutaway stack when Cutaway is enabled)
    if (L->bCutaway)
    {
        auto Stack = SNew(SVerticalBox);
        Stack->AddSlot().AutoHeight().Padding(0, 0, 0, 6)
            [Caption(bHebrew ? TEXT("בית שני · מאה אמה") : TEXT("Bayis Sheni · 100 amos"), bHebrew, true, false, 11)];
        Stack->AddSlot().AutoHeight().Padding(0, 0, 0, 6)[HDivider()];
        for (const auto &Layer : FTempleData::SanctuaryStack())
            Stack->AddSlot().AutoHeight().Padding(2, 2)
                [Caption(FString::FromInt(Layer.Height) + TEXT("   ") + Local(Layer.Label), bHebrew, Layer.bHollow, false, 10)];
        Stack->AddSlot().AutoHeight().Padding(0, 6, 0, 4)[HDivider()];
        Stack->AddSlot().AutoHeight()
            [Caption(bHebrew ? TEXT("מידות ד׳ ו׳ · בית הבחירה ד׳ ג׳") : TEXT("Middos 4:6 · Beis HaBechirah 4:3"), bHebrew, false, true, 9)];
        Workspace->AddSlot().FillHeight(1).HAlign(bHebrew ? HAlign_Left : HAlign_Right).VAlign(VAlign_Top).Padding(0, 8)
            [SNew(SBox).WidthOverride(305.f)[GlassPanel(SNew(SScrollBox) + SScrollBox::Slot()[Stack], FMargin(12, 10))]];
    }
    else
        Workspace->AddSlot().FillHeight(1)[SNew(SBox).Visibility(EVisibility::HitTestInvisible)];

    // Bottom HUD: Story/Avodah Cinema Stage OR Website Title Card + Modes Float + Bottom Timeline
    if (L->Step())
    {
        Workspace->AddSlot().AutoHeight().HAlign(HAlign_Center).Padding(0, 0, 0, 4)[Cinema(L)];
    }
    else
    {
        if (!L->ActiveEra.IsEmpty())
        {
            Workspace->AddSlot().AutoHeight().HAlign(bHebrew ? HAlign_Right : HAlign_Left).Padding(8, 0, 8, 8)
                [TitleCard(L)];
        }
        Workspace->AddSlot().AutoHeight().HAlign(bHebrew ? HAlign_Right : HAlign_Left).Padding(0, 0, 0, 8)
            [ModesFloatPill(L)];
        Workspace->AddSlot().AutoHeight()[BottomTimeline(L)];
    }

    // 3. Optional Slide-Out Right-Docked Drawer (.hud-drawer) next to the vertical rail
    TSharedPtr<SWidget> DrawerWidget;
    if (L->bPanelOpen)
    {
        FString DrawerTitle = RailTab == TEXT("account")
            ? (bHebrew ? TEXT("חשבון וסנכרון ענן") : TEXT("Account & Cloud Sync"))
            : RailTab == TEXT("settings")
                ? (bHebrew ? TEXT("הגדרות") : TEXT("Settings"))
                : (bHebrew ? TEXT("סיור") : TEXT("Explore"));
        for (const auto &Item : PrimaryRailItems)
            if (RailTab == Item.Id)
                DrawerTitle = bHebrew ? Item.He : Item.En;

        auto DrawerHeader = SNew(SHorizontalBox)
            + SHorizontalBox::Slot().FillWidth(1).VAlign(VAlign_Center)
              [Caption(DrawerTitle, bHebrew, true, false, 12)]
            + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
            [
                SNew(SBox).WidthOverride(28.f).HeightOverride(28.f)
                [
                    SNew(SButton).IsFocusable(false).ButtonStyle(&GoldSolidButton(false))
                        .HAlign(HAlign_Center).VAlign(VAlign_Center)
                        .OnClicked_Lambda([this] { Choose(TEXT("action"), TEXT("panel")); return FReply::Handled(); })
                        [VectorIcon(ETempleIcon::Close, 12.f, Dim, 1.7f)]
                ]
            ];

        auto DrawerBox = SNew(SVerticalBox)
            + SVerticalBox::Slot().AutoHeight().Padding(4, 2, 4, 6)[DrawerHeader];

        // Website .hud-explore-subtabs underlined bar inside Explore drawer
        if (RailTab == TEXT("explore"))
        {
            auto SubBar = SNew(SHorizontalBox)
                + SHorizontalBox::Slot().FillWidth(1)[SubTabButton(bHebrew ? TEXT("תקופות") : TEXT("Eras"), TEXT("exploreSub"), TEXT("era"), ExploreSub == TEXT("era"))]
                + SHorizontalBox::Slot().FillWidth(1)[SubTabButton(bHebrew ? TEXT("סיפורים") : TEXT("Stories"), TEXT("exploreSub"), TEXT("story"), ExploreSub == TEXT("story"))]
                + SHorizontalBox::Slot().FillWidth(1)[SubTabButton(bHebrew ? TEXT("מסעות") : TEXT("Play"), TEXT("exploreSub"), TEXT("play"), ExploreSub == TEXT("play"))]
                + SHorizontalBox::Slot().FillWidth(1)[SubTabButton(bHebrew ? TEXT("כלים") : TEXT("Keilim"), TEXT("exploreSub"), TEXT("kli"), ExploreSub == TEXT("kli"))];
            DrawerBox->AddSlot().AutoHeight().Padding(0, 0, 0, 4)[SubBar];
        }

        DrawerBox->AddSlot().AutoHeight().Padding(0, 0, 0, 8)[HDivider()];
        DrawerBox->AddSlot().FillHeight(1)
            [SAssignNew(Scroll, SScrollBox) + SScrollBox::Slot()[SAssignNew(Menu, SVerticalBox)]];
        BuildDrawerContent(L);
        Scroll->SetScrollOffset(Offset);
        DrawerWidget = SNew(SBox).WidthOverride(390.f)[GlassPanel(DrawerBox, FMargin(14, 12), false, 8.f)];
    }

    // 4. Root Horizontal Shell: Workspace + [Drawer] + Vertical Rail (mirrored for Hebrew RTL)
    auto RootRow = SNew(SHorizontalBox).Visibility(EVisibility::SelfHitTestInvisible);
    if (bHebrew)
    {
        RootRow->AddSlot().AutoWidth().Padding(0, 0, 8, 0)[VerticalRail(L)];
        if (DrawerWidget.IsValid())
            RootRow->AddSlot().AutoWidth().Padding(0, 0, 10, 0)[DrawerWidget.ToSharedRef()];
        RootRow->AddSlot().FillWidth(1)[Workspace];
    }
    else
    {
        RootRow->AddSlot().FillWidth(1)[Workspace];
        if (DrawerWidget.IsValid())
            RootRow->AddSlot().AutoWidth().Padding(10, 0, 0, 0)[DrawerWidget.ToSharedRef()];
        RootRow->AddSlot().AutoWidth().Padding(8, 0, 0, 0)[VerticalRail(L)];
    }

    ChildSlot.Padding(12)[RootRow];
}

TSharedRef<SWidget> STemplePackOverlay::BottomTimeline(ATemplePackLoader *Loader)
{
    const bool bSweeping = Host.IsValid() && Host->bSolarTimelapse;
    static const FSlateRoundedBoxBrush PlayCircle(ActiveFill, 17.f, Gold, 1.f);
    static const FSlateRoundedBoxBrush PlayIdle(FLinearColor::Transparent, 17.f, Gold, 1.f);
    static const FButtonStyle PlayStyleIdle = FButtonStyle()
        .SetNormal(PlayIdle).SetHovered(PlayCircle).SetPressed(PlayCircle);
    static const FButtonStyle PlayStyleOn = FButtonStyle()
        .SetNormal(PlayCircle).SetHovered(PlayCircle).SetPressed(PlayCircle);

    TSharedRef<SWidget> PlayIcon = VectorIcon(
        bSweeping ? ETempleIcon::Pause : ETempleIcon::Play, 13.f, Gold, 1.6f);

    auto Transport = SNew(SHorizontalBox)
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(0, 0, 10, 0)
        [
            SNew(SBox).WidthOverride(32.f).HeightOverride(32.f)
            [
                SNew(SButton).IsFocusable(false).ButtonStyle(bSweeping ? &PlayStyleOn : &PlayStyleIdle)
                    .HAlign(HAlign_Center).VAlign(VAlign_Center)
                    .OnClicked_Lambda([this] { Choose(TEXT("action"), TEXT("timelapse")); return FReply::Handled(); })
                    [PlayIcon]
            ]
        ]
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(0, 0, 10, 0)
          [SNew(STextBlock).Font(DocFont(true, 10)).ColorAndOpacity(Gold).Text(this, &STemplePackOverlay::ClockShortLabel)]
        + SHorizontalBox::Slot().FillWidth(1).VAlign(VAlign_Center).Padding(4, 0)
        [
            SNew(SSlider).Style(&TimelineSliderStyle())
                .MinValue(0.f).MaxValue(23.75f).StepSize(.25f).MouseUsesStep(true)
                .IsFocusable(false)
                .Value_Lambda([this] { return Host.IsValid() ? Host->SolarHour : 12.f; })
                .OnValueChanged_Lambda([this](float Hour) {
                    if (Host.IsValid())
                    {
                        if (Host->bSolarTimelapse) Host->SetTimelapse(false);
                        Host->SetSolarHour(FMath::GridSnap(Hour, .25f));
                    }
                })
        ]
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(10, 0, 0, 0)
          [SNew(STextBlock).Font(DocFont(false, 9)).ColorAndOpacity(Dim).Text(FText::FromString(TEXT("24:00")))];

    auto EraPills = SNew(SHorizontalBox);
    const auto &Eras = Loader->GetPack().Manifest.Eras;
    for (const auto &C : Loader->GetPack().Choices)
    {
        if (C.ControlId != "era")
            continue;
        if (!Eras.ContainsByPredicate([&](const auto &E) { return E.Id == C.Id; }))
            continue;
        // Keep bottom timeline pills crisp single-line labels with distinct Ezra vs Herod names.
        FString ShortLabel;
        if (C.Id == TEXT("bayis_sheni_ezra"))
            ShortLabel = bHebrew ? TEXT("בית שני · עזרא") : TEXT("Bayis Sheni · Ezra");
        else if (C.Id == TEXT("bayis_sheni"))
            ShortLabel = bHebrew ? TEXT("בית שני · הורדוס") : TEXT("Bayis Sheni · Herod");
        else
        {
            ShortLabel = Local(C.Label);
            int32 ParenIdx = INDEX_NONE;
            if (ShortLabel.FindChar(TEXT('('), ParenIdx) && ParenIdx > 0)
                ShortLabel = ShortLabel.Left(ParenIdx).TrimEnd();
            int32 DotIdx = ShortLabel.Find(TEXT(" · "));
            if (DotIdx > 0 && ShortLabel.Len() > 22)
                ShortLabel = ShortLabel.Left(DotIdx).TrimEnd();
        }
        EraPills->AddSlot().AutoWidth().Padding(2, 0)
            [PillButton(ShortLabel, TEXT("era"), C.Id, Loader->ActiveEra == C.Id)];
    }

    auto Col = SNew(SVerticalBox)
        + SVerticalBox::Slot().AutoHeight().Padding(0, 0, 0, 6)[Transport]
        + SVerticalBox::Slot().AutoHeight()[SNew(SScrollBox).Orientation(Orient_Horizontal) + SScrollBox::Slot()[EraPills]];
    return GlassPanel(Col, FMargin(14, 10), false, 8.f);
}

void STemplePackOverlay::BuildTimeControls(ATemplePackLoader *Loader)
{
    Menu->AddSlot().AutoHeight().Padding(4, 8, 6, 4)
        [Caption(bHebrew ? TEXT("שעון מקומי") : TEXT("Local time"), bHebrew, true, false, 11)];
    auto StopsRow = SNew(SHorizontalBox)
        + SHorizontalBox::Slot().FillWidth(1).Padding(1)[Button(TEXT("06:30"), TEXT("solarStop"), TEXT("6.5"), false)]
        + SHorizontalBox::Slot().FillWidth(1).Padding(1)[Button(TEXT("12:00"), TEXT("solarStop"), TEXT("12.0"), false)]
        + SHorizontalBox::Slot().FillWidth(1).Padding(1)[Button(TEXT("15:30"), TEXT("solarStop"), TEXT("15.5"), false)]
        + SHorizontalBox::Slot().FillWidth(1).Padding(1)[Button(TEXT("18:00"), TEXT("solarStop"), TEXT("18.0"), false)]
        + SHorizontalBox::Slot().FillWidth(1).Padding(1)[Button(TEXT("21:30"), TEXT("solarStop"), TEXT("21.5"), false)];

    auto TimeBox = SNew(SVerticalBox)
        + SVerticalBox::Slot().AutoHeight().Padding(0, 0, 0, 6)
          [SNew(STextBlock).Font(DocFont(true, 11)).Text(this, &STemplePackOverlay::ClockLabel).ColorAndOpacity(Gold)]
        + SVerticalBox::Slot().AutoHeight().Padding(0, 2, 0, 6)
        [
            SNew(SSlider).Style(&TimelineSliderStyle())
                .MinValue(0.f).MaxValue(23.75f).StepSize(.25f).MouseUsesStep(true)
                .IsFocusable(false)
                .Value_Lambda([this] { return Host.IsValid() ? Host->SolarHour : 12.f; })
                .OnValueChanged_Lambda([this](float Hour) {
                    if (Host.IsValid())
                    {
                        if (Host->bSolarTimelapse) Host->SetTimelapse(false);
                        Host->SetSolarHour(FMath::GridSnap(Hour, .25f));
                    }
                })
        ]
        + SVerticalBox::Slot().AutoHeight().Padding(0, 0, 0, 6)[StopsRow]
        + SVerticalBox::Slot().AutoHeight()
        [
            Button(bHebrew ? TEXT("רצף יום") : TEXT("Timelapse"), TEXT("action"), TEXT("timelapse"),
                   Host.IsValid() && Host->bSolarTimelapse)
        ];
    Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 8)[InsetBox(TimeBox, FMargin(10, 9))];
}

void STemplePackOverlay::BuildDrawerContent(ATemplePackLoader *Loader)
{
    const auto &Pack = Loader->GetPack();
    auto Heading = [&](const FString &Text, bool Accent = false) {
        if (!Text.IsEmpty())
            Menu->AddSlot().AutoHeight().Padding(4, Accent ? 10 : 3, 6, 4)[Caption(Text, bHebrew, Accent, !Accent, Accent ? 11 : 10)];
    };
    auto NoteCard = [&](const FString &Primary, const FString &Secondary = FString()) {
        if (Primary.IsEmpty() && Secondary.IsEmpty())
            return;
        auto Box = SNew(SVerticalBox);
        if (!Primary.IsEmpty())
            Box->AddSlot().AutoHeight().Padding(0, 0, 0, Secondary.IsEmpty() ? 0 : 4)[Caption(Primary, bHebrew, false, false, 10)];
        if (!Secondary.IsEmpty())
            Box->AddSlot().AutoHeight()[Caption(Secondary, bHebrew, false, true, 9)];
        Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 6)[InsetBox(Box)];
    };
    auto Item = [&](FString Group, FString Id, FString Label) {
        const bool Active = Group == "era" ? Loader->ActiveEra == Id :
            Group == "detail" ? Detail == Id : Group == "study" ? Study == Id : Loader->Options.FindRef(Group) == Id;
        Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 2)[DrawerItem(Label, Group, Id, Active)];
    };

    if (RailTab == TEXT("account"))
    {
        BuildAccountPanel(Loader);
        return;
    }

    if (RailTab == TEXT("explore"))
    {
        if (ExploreSub == TEXT("era") || ExploreSub == TEXT("kli"))
        {
            const auto &Models = ExploreSub == TEXT("era") ? Pack.Manifest.Eras : Pack.Manifest.Keilim;
            for (const auto &C : Pack.Choices)
            {
                if (C.ControlId != ExploreSub)
                    continue;
                if (!Models.ContainsByPredicate([&](const auto &E) { return E.Id == C.Id; }))
                    continue;
                if (ExploreSub == TEXT("era"))
                {
                    const bool Current = Loader->ActiveEra == C.Id;
                    auto Names = SNew(SVerticalBox)
                        + SVerticalBox::Slot().AutoHeight()
                          [SNew(STextBlock).Text(FText::FromString(C.Label.He.IsEmpty() ? C.Label.En : C.Label.He))
                              .Font(DocFont(true, 11)).ColorAndOpacity(Gold)
                              .Justification(bHebrew ? ETextJustify::Right : ETextJustify::Left)];
                    if (!bHebrew)
                        Names->AddSlot().AutoHeight().Padding(0, 1, 0, 0)
                            [SNew(STextBlock).Text(FText::FromString(C.Label.En))
                                .Font(DocFont(false, 9)).ColorAndOpacity(Current ? Ivory : Dim)];
                    static const FSlateRoundedBoxBrush EraDotBrush(Gold, 4.f);
                    auto Row = SNew(SHorizontalBox)
                        + SHorizontalBox::Slot().FillWidth(1).VAlign(VAlign_Center)[Names];
                    if (Current)
                        Row->AddSlot().AutoWidth().VAlign(VAlign_Center).Padding(8, 0, 2, 0)
                            [SNew(SBox).WidthOverride(7.f).HeightOverride(7.f)[SNew(SBorder).BorderImage(&EraDotBrush)]];
                    Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 2)
                    [
                        SNew(SButton).IsFocusable(false).ButtonStyle(&RowButtonStyle(Current))
                            .ContentPadding(FMargin(10, 8)).HAlign(HAlign_Fill)
                            .OnClicked_Lambda([this, Id = C.Id] { Choose(TEXT("era"), Id); return FReply::Handled(); })
                            [Row]
                    ];
                }
                else
                {
                    Item(ExploreSub, C.Id, Local(C.Label));
                }
            }
            if (ExploreSub == TEXT("kli"))
                Item(TEXT("kli"), FString(), bHebrew ? TEXT("סיום העיון") : TEXT("Close inspection"));
            return;
        }
        TSet<FString> Seen;
        for (const auto &P : Pack.Programs)
            if (P.Mode == ExploreSub && !Seen.Contains(P.Id))
            {
                Seen.Add(P.Id);
                Item(ExploreSub, P.Id, Local(P.Title));
            }
        return;
    }

    if (RailTab == TEXT("avodah"))
    {
        auto ToggleRow = SNew(SHorizontalBox)
            + SHorizontalBox::Slot().FillWidth(1).Padding(1)
              [Button(bHebrew ? TEXT("יומי וקרבנות") : TEXT("Daily & Korbanos"), TEXT("avodahSub"), TEXT("sequence"), AvodahSub == TEXT("sequence"))]
            + SHorizontalBox::Slot().FillWidth(1).Padding(1)
              [Button(bHebrew ? TEXT("מועדים") : TEXT("Festivals"), TEXT("avodahSub"), TEXT("festival"), AvodahSub == TEXT("festival"))];
        Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 8)[ToggleRow];
        TSet<FString> Seen;
        for (const auto &P : Pack.Programs)
            if (P.Mode == AvodahSub && !Seen.Contains(P.Id))
            {
                Seen.Add(P.Id);
                Item(AvodahSub, P.Id, Local(P.Title));
            }
        return;
    }

    if (RailTab == TEXT("views"))
    {
        Heading(bHebrew ? TEXT("מבנה וחתכים") : TEXT("Structure & Overlays"), true);
        auto ToolsGrid = SNew(SHorizontalBox)
            + SHorizontalBox::Slot().FillWidth(1).Padding(1)
              [Button(bHebrew ? TEXT("חתך ההיכל") : TEXT("Sanctuary cutaway"), TEXT("action"), TEXT("cut"), Loader->bCutaway)]
            + SHorizontalBox::Slot().FillWidth(1).Padding(1)
              [Button(bHebrew ? TEXT("סרגל אמות") : TEXT("Amah ruler"), TEXT("action"), TEXT("ruler"), Loader->bRuler)];
        Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 8)[ToolsGrid];

        Heading(bHebrew ? TEXT("מצב מצלמה") : TEXT("Camera mode"), true);
        const bool bWalk = IsWalking();
        auto CamRow = SNew(SHorizontalBox)
            + SHorizontalBox::Slot().FillWidth(1).Padding(1)
              [Button(bHebrew ? TEXT("סיור חופשי") : TEXT("Explore"), TEXT("action"), TEXT("modeExplore"), !bWalk)]
            + SHorizontalBox::Slot().FillWidth(1).Padding(1)
              [Button(bHebrew ? TEXT("הליכה רגלית") : TEXT("Walk on foot"), TEXT("action"), TEXT("modeWalk"), bWalk)];
        Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 8)[CamRow];

        BuildTimeControls(Loader);
        return;
    }

    if (RailTab == TEXT("settings"))
    {
        BuildTimeControls(Loader);
        Heading(bHebrew ? TEXT("איכות גרפיקה ורזולוציה") : TEXT("Graphics quality & resolution"), true);
        const int32 ActiveQual = Host.IsValid() ? Host->GraphicsQuality : -1;
        auto QualRow = SNew(SHorizontalBox)
            + SHorizontalBox::Slot().FillWidth(1).Padding(1)[Button(bHebrew ? TEXT("אוטומטי") : TEXT("Auto"), TEXT("quality"), TEXT("-1"), ActiveQual < 0)]
            + SHorizontalBox::Slot().FillWidth(1).Padding(1)[Button(bHebrew ? TEXT("נמוך") : TEXT("Low"), TEXT("quality"), TEXT("0"), ActiveQual == 0)]
            + SHorizontalBox::Slot().FillWidth(1).Padding(1)[Button(bHebrew ? TEXT("בינוני") : TEXT("Med"), TEXT("quality"), TEXT("1"), ActiveQual == 1)]
            + SHorizontalBox::Slot().FillWidth(1).Padding(1)[Button(bHebrew ? TEXT("גבוה") : TEXT("High"), TEXT("quality"), TEXT("2"), ActiveQual == 2)]
            + SHorizontalBox::Slot().FillWidth(1).Padding(1)[Button(bHebrew ? TEXT("מירבי") : TEXT("Epic"), TEXT("quality"), TEXT("3"), ActiveQual == 3)];
        Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 8)[QualRow];

        if (!Pack.Assembly.AmahStandards.IsEmpty())
        {
            Heading(bHebrew ? TEXT("שיעור האמה") : TEXT("Amah standard"), true);
            for (const auto &Pair : Pack.Assembly.AmahStandards)
                Item(TEXT("amahStandard"), Pair.Key, Local(Pair.Value.Label) + TEXT(" · ") +
                    FString::SanitizeFloat(Pair.Value.Meters * 100., 0) + (bHebrew ? TEXT(" ס״מ") : TEXT(" cm")));
        }

        Heading(bHebrew ? TEXT("חשבון וסנכרון") : TEXT("Account & Cloud Sync"), true);
        Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 8)
            [Button(bHebrew ? TEXT("פתח הגדרות חשבון") : TEXT("Open Account & Cloud Sync"), TEXT("rail"), TEXT("account"), false)];

        NoteCard(
            bHebrew ? TEXT("גרירה בלחצן הימני לסיבוב · מקש רווח להפעלה ולעצירה · 1–6 לבחירת תקופה")
                    : TEXT("Right drag to look · WASD to move · E/Q to rise or descend · F to walk"),
            bHebrew ? TEXT("בחר שתי נקודות למדידה בסרגל")
                    : TEXT("1–6 eras · Tab or M drawer · C cutaway · R ruler · Space play/pause"));
        return;
    }

    if (RailTab == TEXT("shittos"))
    {
        if (!Pack.ShittahPresets.IsEmpty())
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
                Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 2)
                    [DrawerItem(Local(Preset.Name), TEXT("preset"), Preset.Id, bMatched)];
            }
            if (ActivePreset)
            {
                TArray<FString> Cites;
                for (const auto &PresetCite : ActivePreset->Citations)
                    Cites.Add(Local(PresetCite));
                NoteCard(Local(ActivePreset->Summary), FString::Join(Cites, TEXT(" · ")));
            }
        }
        if (!Loader->ActiveEra.IsEmpty())
        {
            const auto *Era = Pack.Choices.FindByPredicate([&](const FTempleChoice &C) {
                return C.ControlId == "era" && C.Id == Loader->ActiveEra;
            });
            Heading(bHebrew ? FString(TEXT("רלוונטי לתקופה זו")) :
                FString(TEXT("Relevant to ")) + (Era ? Era->Label.En : FString(TEXT("this era"))), true);
        }
        if (!Pack.Assembly.AmahStandards.IsEmpty())
        {
            Heading(bHebrew ? TEXT("שיעור האמה") : TEXT("Amah standard"), true);
            for (const auto &Pair : Pack.Assembly.AmahStandards)
                Item(TEXT("amahStandard"), Pair.Key, Local(Pair.Value.Label) + TEXT(" · ") +
                    FString::SanitizeFloat(Pair.Value.Meters * 100., 0) + (bHebrew ? TEXT(" ס״מ") : TEXT(" cm")));
        }

        auto AddControl = [&](const FTempleChoice &Control, bool bShowEras) {
            Heading(Local(Control.Label), true);
            if (bShowEras)
            {
                TArray<FString> Names;
                for (const auto &Era : Pack.Choices)
                    if (Era.ControlId == "era" && ShittahAppliesToEra(Control.Id, Era.Id))
                        Names.Add(Local(Era.Label));
                Menu->AddSlot().AutoHeight().Padding(4, 0, 6, 4)[GoldBadge(FString::Join(Names, TEXT(" · ")))];
            }
            for (const auto &C : Pack.Choices)
            {
                if (C.ControlId != Control.Id)
                    continue;
                Item(C.ControlId, C.Id, Local(C.Label));
                if (Loader->Options.FindRef(C.ControlId) == C.Id)
                    NoteCard(Local(C.Description), Local(C.Citation));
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
            Label += TEXT(" (") + FString::FromInt(Others.Num()) + TEXT(")");
            Menu->AddSlot().AutoHeight().Padding(2, 10, 6, 3)
                [Button(Label, TEXT("action"), TEXT("otherEraShittos"), bShowOtherEraShittos)];
            if (bShowOtherEraShittos)
                for (const auto *Control : Others)
                    AddControl(*Control, true);
        }
        return;
    }

    // Sources tab
    if (Study.IsEmpty()) Study = TEXT("torah");
    auto StudyBar = SNew(SHorizontalBox)
        + SHorizontalBox::Slot().FillWidth(1).Padding(1)[Button(bHebrew ? TEXT("מקורות") : TEXT("Torah"), TEXT("study"), TEXT("torah"), Study == "torah")]
        + SHorizontalBox::Slot().FillWidth(1).Padding(1)[Button(bHebrew ? TEXT("ארכאולוגיה") : TEXT("Archaeology"), TEXT("study"), TEXT("archaeology"), Study == "archaeology")]
        + SHorizontalBox::Slot().FillWidth(1).Padding(1)[Button(bHebrew ? TEXT("קדושה") : TEXT("Kedushah"), TEXT("study"), TEXT("zones"), Study == "zones")];
    Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 8)[StudyBar];
    if (Study == "zones")
    {
        auto Law = [&](const FTempleKorbanosLaw &V) {
            NoteCard(Local(V.Badge) + TEXT(" · ") + Local(V.Slaughter) + TEXT(" ") + Local(V.Eating), Local(V.Source));
        };
        for (const auto &Zone : Pack.Zones)
        {
            if (!Zone.Eras.IsEmpty() && !Zone.Eras.Contains(Loader->ActiveEra))
                continue;
            const FString Key = Zone.Id + TEXT("/") + Zone.SourceId;
            Item(TEXT("detail"), Key, FString::FromInt(Zone.Level) + TEXT(" · ") + Local(Zone.Title));
            if (Detail == Key)
            {
                NoteCard(Local(Zone.Rule));
                Law(Zone.Law);
                for (const auto &Strip : Pack.Strips)
                    if (Strip.Era == Loader->ActiveEra && Strip.ZoneId == Zone.Id)
                        Law(Strip.Law);
            }
        }
        return;
    }
    Menu->AddSlot().AutoHeight().Padding(2, 0, 6, 6)
        [Button(bAllEras ? (bHebrew ? TEXT("סנן: כל התקופות") : TEXT("Scope: All eras"))
                         : (bHebrew ? TEXT("סנן: תקופה זו") : TEXT("Scope: This era")),
                TEXT("study"), TEXT("filter"), bAllEras)];
    for (const auto &Source : Pack.Sources)
    {
        if ((!bAllEras && !Source.MatchesEra(Loader->ActiveEra)) || (Source.Category == "archaeology") != (Study == "archaeology"))
            continue;
        Item(TEXT("detail"), Source.Id, Local(Source.Title));
        if (Detail == Source.Id)
        {
            TArray<FString> Cites;
            for (const auto &Citation : Source.Citations)
                Cites.Add(Local(Citation));
            NoteCard(Local(Source.Dimension) + (Source.Dimension.En.IsEmpty() ? TEXT("") : TEXT(" — ")) + Local(Source.Summary),
                     Local(Source.Reconciliation) + (Cites.IsEmpty() ? TEXT("") : TEXT("\n") + FString::Join(Cites, TEXT(" · "))));
        }
    }
}

void STemplePackOverlay::BuildAccountPanel(ATemplePackLoader *Loader)
{
    UTempleAccountClient *Acc = Host.IsValid() ? Host->Account.Get() : nullptr;
    if (!IsValid(Acc))
        return;

    auto Heading = [&](const FString &Text) {
        Menu->AddSlot().AutoHeight().Padding(4, 10, 6, 4)[Caption(Text, bHebrew, true, false, 11)];
    };
    auto InputField = [&](const FString &Hint, const FString &Initial, bool bPassword, TFunction<void(const FText &)> OnChange) {
        return SNew(SBox).Padding(FMargin(0, 2, 0, 5))
        [
            SNew(SEditableTextBox)
                .Text(FText::FromString(Initial))
                .HintText(FText::FromString(Hint))
                .IsPassword(bPassword)
                .BackgroundColor(Surface)
                .ForegroundColor(Ivory)
                .Font(DocFont(false, 10))
                .OnTextChanged_Lambda([OnChange = MoveTemp(OnChange)](const FText &Val) { OnChange(Val); })
        ];
    };

    if (!Acc->LastError.IsEmpty())
    {
        Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 8)
            [InsetBox(Caption(LocalizedAccountError(Acc->LastError, bHebrew), bHebrew, true, false, 10))];
    }

    if (!Acc->bSignedIn)
    {
        // Primary Google Sign-In button matching .acct-btn-google on mikdash.app
        auto GoogleBtnContent = SNew(SHorizontalBox)
            + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(0, 0, 10, 0)
              [VectorIcon(ETempleIcon::GoogleG, 16.f, GoogleBlue, 2.5f)]
            + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
              [SNew(STextBlock)
                  .Text(FText::FromString(bHebrew ? TEXT("המשך עם חשבון גוגל") : TEXT("Continue with Google")))
                  .Font(DocFont(true, 10)).ColorAndOpacity(DarkInk)];
        Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 8)
        [
            SNew(SButton).IsFocusable(false).ButtonStyle(&GoogleButtonStyle())
                .ContentPadding(FMargin(14, 9)).HAlign(HAlign_Center).VAlign(VAlign_Center)
                .OnClicked_Lambda([this] { Choose(TEXT("action"), TEXT("authGoogleStart")); return FReply::Handled(); })
                [GoogleBtnContent]
        ];

        if (Acc->bGoogleAuthPending)
        {
            auto GoogleStep = SNew(SVerticalBox)
                + SVerticalBox::Slot().AutoHeight().Padding(0, 0, 0, 6)
                  [Caption(bHebrew
                      ? TEXT("סיים את ההתחברות בדפדפן, ולאחר מכן העתק את הכתובת או הקוד מהדף והדבק כאן:")
                      : TEXT("Finish Google sign-in in your browser, then copy the Return-to-app page address (or code) and paste it here:"),
                      bHebrew, false, false, 9)]
                + SVerticalBox::Slot().AutoHeight()
                  [InputField(bHebrew ? TEXT("הדבק קישור או קוד התחברות…") : TEXT("Paste return URL or sign-in code…"),
                              InputGoogleCode, false,
                              [this](const FText &V) { InputGoogleCode = V.ToString(); })]
                + SVerticalBox::Slot().AutoHeight().Padding(0, 2, 0, 4)
                  [Button(bHebrew ? TEXT("הדבק מהלוח והתחבר") : TEXT("Paste from clipboard & Sign in"),
                          TEXT("action"), TEXT("authGooglePaste"), true)]
                + SVerticalBox::Slot().AutoHeight()
                [
                    SNew(SHorizontalBox)
                    + SHorizontalBox::Slot().FillWidth(1).Padding(0, 0, 3, 0)
                      [Button(bHebrew ? TEXT("אשר קוד") : TEXT("Complete sign-in"), TEXT("action"), TEXT("authGoogleComplete"), false)]
                    + SHorizontalBox::Slot().AutoWidth()
                      [Button(bHebrew ? TEXT("ביטול") : TEXT("Cancel"), TEXT("action"), TEXT("authGoogleCancel"), false)]
                ];
            Menu->AddSlot().AutoHeight().Padding(2, 0, 6, 10)[InsetBox(GoogleStep, FMargin(10, 9))];
        }

        auto OrDivider = SNew(SHorizontalBox)
            + SHorizontalBox::Slot().FillWidth(1).VAlign(VAlign_Center)[HDivider()]
            + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center).Padding(10, 0)
              [Caption(bHebrew ? TEXT("או בדוא״ל") : TEXT("or with email"), bHebrew, false, true, 9)]
            + SHorizontalBox::Slot().FillWidth(1).VAlign(VAlign_Center)[HDivider()];
        Menu->AddSlot().AutoHeight().Padding(4, 2, 8, 8)[OrDivider];

        auto ModeRow = SNew(SHorizontalBox)
            + SHorizontalBox::Slot().FillWidth(1).Padding(1)
              [Button(bHebrew ? TEXT("התחברות") : TEXT("Sign in"), TEXT("action"), TEXT("authModeLogin"), !bRegisterMode)]
            + SHorizontalBox::Slot().FillWidth(1).Padding(1)
              [Button(bHebrew ? TEXT("חשבון חדש") : TEXT("Create account"), TEXT("action"), TEXT("authModeRegister"), bRegisterMode)];
        Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 8)[ModeRow];

        auto Form = SNew(SVerticalBox);
        if (bRegisterMode)
        {
            Form->AddSlot().AutoHeight()
                [InputField(bHebrew ? TEXT("שם מלא") : TEXT("Display name"), InputDisplayName, false,
                            [this](const FText &V) { InputDisplayName = V.ToString(); })];
        }
        Form->AddSlot().AutoHeight()
            [InputField(bHebrew ? TEXT("כתובת דוא״ל") : TEXT("Email"), InputEmail, false,
                        [this](const FText &V) { InputEmail = V.ToString(); })];
        Form->AddSlot().AutoHeight()
            [InputField(bHebrew ? TEXT("סיסמה") : TEXT("Password"), InputPassword, true,
                        [this](const FText &V) { InputPassword = V.ToString(); })];
        const FString SubmitText = Acc->bBusy
            ? (bHebrew ? TEXT("מתחבר…") : TEXT("Connecting…"))
            : (bRegisterMode ? (bHebrew ? TEXT("צור חשבון") : TEXT("Create account"))
                             : (bHebrew ? TEXT("התחבר") : TEXT("Sign in")));
        Form->AddSlot().AutoHeight().Padding(0, 4, 0, 0)
            [Button(SubmitText, TEXT("action"), TEXT("authSubmit"), true)];
        Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 8)[InsetBox(Form, FMargin(10, 10))];

        Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 6)
            [InsetBox(Caption(
                bHebrew ? TEXT("התחבר עם חשבון האתר כדי לסנכרן דרכוני לימוד, מראות שמורים, ומערכות שיטות בין המחשב לאתר.")
                        : TEXT("Sign in with your mikdash.app account to sync your Learning Passport, saved 3D views, and Shittah presets across web and Unreal."),
                bHebrew, false, true, 9))];
        return;
    }

    auto ProfileBox = SNew(SVerticalBox)
        + SVerticalBox::Slot().AutoHeight().Padding(0, 0, 0, 2)
          [Caption(Acc->User.Name.IsEmpty() ? Acc->User.Email : Acc->User.Name, bHebrew, true, false, 11)]
        + SVerticalBox::Slot().AutoHeight().Padding(0, 0, 0, 6)
          [Caption(Acc->User.Email, bHebrew, false, true, 9)]
        + SVerticalBox::Slot().AutoHeight().Padding(0, 0, 0, 6)
          [Caption(Acc->bSyncing ? (bHebrew ? TEXT("מסנכרן עם הענן…") : TEXT("Syncing with cloud…"))
                                 : (bHebrew ? TEXT("מסונכרן עם הענן") : TEXT("Synced with cloud")),
                   bHebrew, false, true, 9)]
        + SVerticalBox::Slot().AutoHeight()
        [
            SNew(SHorizontalBox)
            + SHorizontalBox::Slot().FillWidth(1).Padding(1)
              [Button(bHebrew ? TEXT("סנכרן עכשיו") : TEXT("Sync now"), TEXT("action"), TEXT("authSync"), true)]
            + SHorizontalBox::Slot().FillWidth(1).Padding(1)
              [Button(bHebrew ? TEXT("התנתק") : TEXT("Sign out"), TEXT("action"), TEXT("authLogout"), false)]
        ];
    Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 8)[InsetBox(ProfileBox, FMargin(10, 9))];

    Heading(bHebrew ? TEXT("דרכון הלימוד") : TEXT("Learning Passport"));
    const auto &Pass = Acc->Passport;
    const FString PassSummary = bHebrew
        ? FString(TEXT("תקופות: ")) + FString::FromInt(Pass.ErasVisited.Num())
          + TEXT(" · כלים: ") + FString::FromInt(Pass.KeilimInspected.Num())
          + TEXT(" · סיפורים: ") + FString::FromInt(Pass.StoriesWatched.Num())
          + TEXT(" · שיטות: ") + FString::FromInt(Pass.ShittosExplored.Num())
          + TEXT(" · מקורות: ") + FString::FromInt(Pass.SourcesRead.Num())
        : FString::Printf(TEXT("Eras: %d · Keilim: %d · Stories: %d · Shittos: %d · Sources: %d"),
                          Pass.ErasVisited.Num(), Pass.KeilimInspected.Num(), Pass.StoriesWatched.Num(),
                          Pass.ShittosExplored.Num(), Pass.SourcesRead.Num());
    Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 8)[InsetBox(Caption(PassSummary, bHebrew, false, false, 10))];

    Heading(bHebrew ? TEXT("מראות שמורים") : TEXT("Saved 3D views"));
    auto SaveViewBox = SNew(SVerticalBox)
        + SVerticalBox::Slot().AutoHeight()
          [InputField(bHebrew ? TEXT("שם למראה הנוכחי…") : TEXT("Name this view…"), InputBookmarkTitle, false,
                      [this](const FText &V) { InputBookmarkTitle = V.ToString(); })]
        + SVerticalBox::Slot().AutoHeight()
          [Button(bHebrew ? TEXT("שמור מראה נוכחי בענן") : TEXT("Save current view to cloud"), TEXT("action"), TEXT("saveView"), true)];
    Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 6)[InsetBox(SaveViewBox, FMargin(8, 7))];

    int32 ViewCount = 0;
    for (const auto &Bm : Acc->Bookmarks)
    {
        if (Bm.Kind != TEXT("view"))
            continue;
        ++ViewCount;
        auto Row = SNew(SHorizontalBox)
            + SHorizontalBox::Slot().FillWidth(1).Padding(0, 0, 4, 0)
              [DrawerItem(Bm.Title.IsEmpty() ? Bm.EraId : Bm.Title, TEXT("cloudView"), Bm.Id, false)]
            + SHorizontalBox::Slot().AutoWidth()
              [Button(TEXT("×"), TEXT("delView"), Bm.Id, false)];
        Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 2)[Row];
    }
    if (ViewCount == 0)
        Menu->AddSlot().AutoHeight().Padding(6, 2, 6, 6)
            [Caption(bHebrew ? TEXT("אין עדיין מראות שמורים") : TEXT("No saved 3D views yet"), bHebrew, false, true, 9)];

    Heading(bHebrew ? TEXT("מערכות שיטות שמורות") : TEXT("Cloud Shittah presets"));
    auto SavePresetBox = SNew(SVerticalBox)
        + SVerticalBox::Slot().AutoHeight()
          [InputField(bHebrew ? TEXT("שם למערכת השיטות…") : TEXT("Preset name…"), InputPresetName, false,
                      [this](const FText &V) { InputPresetName = V.ToString(); })]
        + SVerticalBox::Slot().AutoHeight()
          [Button(bHebrew ? TEXT("שמור שיטות נוכחיות בענן") : TEXT("Save current Shittos to cloud"), TEXT("action"), TEXT("savePreset"), true)];
    Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 6)[InsetBox(SavePresetBox, FMargin(8, 7))];

    for (const auto &Preset : Acc->Presets)
    {
        auto Row = SNew(SHorizontalBox)
            + SHorizontalBox::Slot().FillWidth(1).Padding(0, 0, 4, 0)
              [DrawerItem(Preset.Name, TEXT("cloudPreset"), Preset.Id, false)]
            + SHorizontalBox::Slot().AutoWidth()
              [Button(TEXT("×"), TEXT("delPreset"), Preset.Id, false)];
        Menu->AddSlot().AutoHeight().Padding(2, 2, 6, 2)[Row];
    }
    if (Acc->Presets.IsEmpty())
        Menu->AddSlot().AutoHeight().Padding(6, 2, 6, 6)
            [Caption(bHebrew ? TEXT("אין עדיין מערכות שמורות") : TEXT("No custom presets saved yet"), bHebrew, false, true, 9)];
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
    auto IconAction = [&](ETempleIcon Icon, FString Label, FString Id, bool bIconAfter = false) {
        auto Content = SNew(SHorizontalBox);
        if (!bIconAfter)
            Content->AddSlot().AutoWidth().VAlign(VAlign_Center).Padding(0, 0, 5, 0)
                [VectorIcon(Icon, 11.f, Ivory, 1.6f)];
        Content->AddSlot().AutoWidth().VAlign(VAlign_Center)[Caption(Label, bHebrew, false, false, 10)];
        if (bIconAfter)
            Content->AddSlot().AutoWidth().VAlign(VAlign_Center).Padding(5, 0, 0, 0)
                [VectorIcon(Icon, 11.f, Ivory, 1.6f)];
        Row->AddSlot().AutoWidth().Padding(2)
        [
            SNew(SButton).IsFocusable(false).ButtonStyle(&DocButton(false))
                .ContentPadding(FMargin(10, 5)).HAlign(HAlign_Center).VAlign(VAlign_Center)
                .OnClicked_Lambda([this, Id] { Choose(TEXT("action"), Id); return FReply::Handled(); })
                [Content]
        ];
    };
    IconAction(bHebrew ? ETempleIcon::ChevronRight : ETempleIcon::ChevronLeft, bHebrew ? TEXT("הקודם") : TEXT("Prev"), TEXT("prev"), false);
    Action(Loader->bPlaying ? (bHebrew ? TEXT("השהה") : TEXT("Pause")) : (bHebrew ? TEXT("הפעל") : TEXT("Play")),
           TEXT("toggle"), true);
    IconAction(bHebrew ? ETempleIcon::ChevronLeft : ETempleIcon::ChevronRight, bHebrew ? TEXT("הבא") : TEXT("Next"), TEXT("next"), true);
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
    auto HeaderRow = SNew(SHorizontalBox)
        + SHorizontalBox::Slot().FillWidth(1).VAlign(VAlign_Center)
          [Caption(Dots + TEXT("  ") + Local(P->Title), bHebrew, true, false, 11)]
        + SHorizontalBox::Slot().AutoWidth().VAlign(VAlign_Center)
          [GoldBadge(FString::Printf(TEXT("%d / %d"), Loader->StepIndex + 1, P->Steps.Num()))];
    Column->AddSlot().AutoHeight().Padding(4, 2, 4, 6)[HeaderRow];
    Column->AddSlot().AutoHeight().Padding(0, 0, 0, 6)[HDivider()];
    if (!bCompact)
    {
        auto Content = SNew(SVerticalBox);
        auto Line = [&](FString Text, bool Accent = false, bool Muted = false) {
            if (!Text.IsEmpty())
                Content->AddSlot().AutoHeight().Padding(6, 3)[Caption(Text, bHebrew, Accent, Muted, Accent ? 11 : 10)];
        };
        if (!Loader->StepIndex)
        {
            Line(Local(P->Badge), false, true);
            if (P->Mode == "festival" || P->Mode == "play")
                Line(Local(P->Overview));
        }
        Line(Local(S->Title), true);
        if (P->Mode != "sequence")
            Line(Local(S->Subtitle), false, true);
        Line(Local(S->Narration));
        Line(Local(Loader->StudyNote()), true);
        for (const auto &Citation : S->Citations)
            if (Local(Citation) != Local(Loader->StudyNote()))
                Line(Local(Citation), false, true);
        Line(Local(S->Prompt), true);
        if (S->Answers.IsValidIndex(Loader->AnswerIndex))
        {
            const auto &A = S->Answers[Loader->AnswerIndex];
            Line(Local(A.Feedback), true);
            Line(Local(A.Citation), false, true);
            if (A.bCorrect && Loader->StepIndex == P->Steps.Num() - 1)
            {
                Line(Local(P->CompletionTitle), true);
                Line(Local(P->CompletionSummary));
            }
        }
        for (int32 I = 0; I < S->Answers.Num(); ++I)
            Content->AddSlot().AutoHeight().Padding(4, 2)
                [DrawerItem(Local(S->Answers[I].Label), TEXT("answer"), FString::FromInt(I), Loader->AnswerIndex == I)];
        Column->AddSlot().AutoHeight().Padding(0, 2, 0, 6)
            [SNew(SBox).MaxDesiredHeight(260)[InsetBox(SNew(SScrollBox) + SScrollBox::Slot()[Content], FMargin(6, 4))]];
    }
    Column->AddSlot().AutoHeight().HAlign(HAlign_Center).Padding(0, 2)[Row];
    return SNew(SBox).WidthOverride(700)[GlassPanel(Column, FMargin(16, 12), false, 8.f)];
}
