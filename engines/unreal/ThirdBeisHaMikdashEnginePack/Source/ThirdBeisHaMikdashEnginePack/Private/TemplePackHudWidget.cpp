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
            if (EraId.IsEmpty() || S.Era == EraId)
                Out.Add(S);
    return Out;
}
