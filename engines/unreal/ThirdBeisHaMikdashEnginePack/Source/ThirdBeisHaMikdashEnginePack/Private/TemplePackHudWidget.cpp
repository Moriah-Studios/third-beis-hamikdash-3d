#include "TemplePackHudWidget.h"
#include "TemplePackLoader.h"

FText UTemplePackHudWidget::Localize(const FTempleText &Value) const
{
    return FText::FromString(bHebrew ? Value.He : Value.En);
}
FText UTemplePackHudWidget::Heading(FString Group) const
{
    if (Group == "era")
        return FText::FromString(bHebrew ? TEXT("תקופה") : TEXT("Era"));
    if (Group == "control")
        return FText::FromString(bHebrew ? TEXT("שיטות") : TEXT("Shittos"));
    if (Group == "amahStandard")
        return FText::FromString(bHebrew ? TEXT("שיעור האמה") : TEXT("Shiur HaAmah"));
    if (Group == "kli")
        return FText::FromString(bHebrew ? TEXT("עיון בכלים") : TEXT("Inspect Keilim"));
    if (Group == "torah")
        return FText::FromString(bHebrew ? TEXT("מקורות התורה") : TEXT("Torah Sources"));
    if (Group == "archaeology")
        return FText::FromString(bHebrew ? TEXT("הקשר ארכאולוגי") : TEXT("Archaeological Context"));
    if (Group == "source")
        return FText::FromString(bHebrew ? TEXT("עיון במקורות") : TEXT("Source Inspector"));
    return FText::GetEmpty();
}
TArray<FTempleChoice> UTemplePackHudWidget::Choices(FString Group) const
{
    TArray<FTempleChoice> Out;
    if (!IsValid(Loader))
        return Out;
    auto &D = Loader->GetPack();
    if (Group == "amahStandard")
    {
        for (auto &P : D.Assembly.AmahStandards)
        {
            auto &C = Out.AddDefaulted_GetRef();
            C.Id = P.Key;
            C.Label = P.Value.Label;
            C.ControlId = Group;
        }
        return Out;
    }
    for (auto &C : D.Choices)
        if (C.ControlId == Group)
        {
            if (Group == "era" || Group == "kli")
            {
                auto &Models = Group == "era" ? D.Manifest.Eras : D.Manifest.Keilim;
                if (!Models.ContainsByPredicate([&](const auto &V) { return V.Id == C.Id; }))
                    continue;
            }
            Out.Add(C);
        }
    return Out;
}
bool UTemplePackHudWidget::SelectChoice(FString Group, FString Id)
{
    if (!IsValid(Loader))
        return false;
    if (Group == "era")
        return Loader->LoadEra(Id);
    if (Group == "kli")
        return Loader->InspectKli(Id);
    if (Group == "source")
    {
        for (auto &S : Loader->GetPack().Sources)
            if (S.Id == Id)
            {
                ShowSource(S);
                return true;
            }
        return false;
    }
    return Loader->ApplyShittah(Group, Id);
}
TArray<FTempleSourceEntry> UTemplePackHudWidget::Sources(FString EraId) const
{
    TArray<FTempleSourceEntry> Out;
    if (IsValid(Loader))
        for (auto &S : Loader->GetPack().Sources)
            if (S.MatchesEra(EraId))
                Out.Add(S);
    return Out;
}

TArray<FTempleSourceEntry> UTemplePackHudWidget::SourceSection(FString EraId, bool bArchaeology) const
{
    return Sources(EraId).FilterByPredicate([bArchaeology](const auto &S) {
        return (S.Category == "archaeology") == bArchaeology;
    });
}

TArray<FTempleKedushahZone> UTemplePackHudWidget::KedushahZones(FString EraId) const
{
    TArray<FTempleKedushahZone> Out;
    if (IsValid(Loader))
        for (const auto &Z : Loader->GetPack().Zones)
            if (EraId.IsEmpty() || Z.Eras.IsEmpty() || Z.Eras.Contains(EraId))
                Out.Add(Z);
    return Out;
}

TArray<FTempleTzafonStrip> UTemplePackHudWidget::TzafonStrips() const
{
    return IsValid(Loader) ? Loader->GetPack().Strips : TArray<FTempleTzafonStrip>();
}

TArray<FTempleSequenceStage> UTemplePackHudWidget::SequenceStages(FString EraId, FString SequenceId) const
{
    TArray<FTempleSequenceStage> Out;
    if (IsValid(Loader))
        for (const auto &S : Loader->GetPack().Stages)
            if ((S.Era == EraId || S.Era == "all") && S.SequenceId == SequenceId)
                Out.Add(S);
    return Out;
}
