#include "TemplePackLoader.h"
#include "TempleGlb.h"
#include "TemplePackFx.h"
#include "TempleExplorerPawn.h"
#include "TempleExperienceBootstrap.h"
#include "Camera/CameraComponent.h"
#include "UObject/ConstructorHelpers.h"
#include "Materials/MaterialInterface.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Async/Async.h"
#include "Components/StaticMeshComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/Texture2D.h"
#include "TextureResource.h"
#include "IImageWrapper.h"
#include "IImageWrapperModule.h"
#include "Modules/ModuleManager.h"
#include "InterchangeManager.h"
#include "InterchangeSourceData.h"
#include "InterchangeGenericAssetsPipeline.h"
#include "InterchangeGenericMaterialPipeline.h"
#include "InterchangeGenericMeshPipeline.h"
#include "InterchangeGenericTexturePipeline.h"
#include "Misc/Paths.h"
#include "Runtime/Launch/Resources/Version.h"
#include "UObject/Package.h"
#include "UObject/StrongObjectPtr.h"
#include "UObject/UnrealType.h"
#include <cstdio>
#include <initializer_list>

namespace
{
template <class T> T *Part(AActor *Owner, USceneComponent *Parent)
{
    auto C = NewObject<T>(Owner);
    C->SetMobility(EComponentMobility::Movable);
    C->SetupAttachment(Parent);
    C->RegisterComponent();
    return C;
}
const FTempleFile *FindModel(const TArray<FTempleFile> &Items, const FString &Id)
{
    return Items.FindByPredicate([&](const auto &V) { return V.Id == Id; });
}

enum class ETempleCharacterMaterial : uint8
{
    None,
    Skin,
    Eye,
    Hair,
    ClothSilk,
    ClothWoven,
    ClothVelvet,
    ContactShadow
};

bool HasMaterialToken(const FString &Lower, const TCHAR *Token)
{
    const int32 Len = FCString::Strlen(Token);
    int32 Start = 0;
    while (Start <= Lower.Len() - Len)
    {
        const int32 At = Lower.Find(Token, ESearchCase::CaseSensitive, ESearchDir::FromStart, Start);
        if (At == INDEX_NONE)
            return false;
        const bool bLeftOk = (At == 0) || !FChar::IsAlnum(Lower[At - 1]);
        const int32 End = At + Len;
        const bool bRightOk = (End >= Lower.Len()) || !FChar::IsAlnum(Lower[End]);
        if (bLeftOk && bRightOk)
            return true;
        Start = At + 1;
    }
    return false;
}

ETempleCharacterMaterial ClassifyCharacterMaterial(const FString &RawName)
{
    const FString Lower = RawName.ToLower();
    if (Lower.Contains(TEXT("contact-shadow")) || Lower.Contains(TEXT("contact_shadow")) ||
        Lower.Contains(TEXT("contactshadow")) || Lower.Contains(TEXT("figure-shadow")) ||
        Lower.Contains(TEXT("ao-disc")) || Lower.Contains(TEXT("foot-ao")))
        return ETempleCharacterMaterial::ContactShadow;

    // Exclude Mishkan tent coverings and non-character props from human classification.
    if (Lower.Contains(TEXT("goat-hair")) || Lower.Contains(TEXT("ram-skin")) ||
        Lower.Contains(TEXT("tachash")) || Lower.Contains(TEXT("yerios")) ||
        Lower.Contains(TEXT("paroch")) || Lower.Contains(TEXT("tapestry")) ||
        Lower.Contains(TEXT("tzeltzal")) || Lower.Contains(TEXT("cymbal")) ||
        Lower.Contains(TEXT("wick")))
        return ETempleCharacterMaterial::None;

    // Check hair/beard/brow before eye so "eyebrow" maps to hair; token-match "brow" to skip "brown".
    if (Lower.Contains(TEXT("hair")) || Lower.Contains(TEXT("beard")) ||
        Lower.Contains(TEXT("eyebrow")) || HasMaterialToken(Lower, TEXT("brow")) ||
        HasMaterialToken(Lower, TEXT("brows")) || Lower.Contains(TEXT("peyah")) ||
        Lower.Contains(TEXT("peyos")) || Lower.Contains(TEXT("mustache")) ||
        Lower.Contains(TEXT("shtreimel")))
        return ETempleCharacterMaterial::Hair;

    if (HasMaterialToken(Lower, TEXT("eye")) || HasMaterialToken(Lower, TEXT("eyes")) ||
        Lower.Contains(TEXT("cornea")) || Lower.Contains(TEXT("iris")) ||
        Lower.Contains(TEXT("sclera")) || Lower.Contains(TEXT("pupil")))
        return ETempleCharacterMaterial::Eye;

    if (!Lower.Contains(TEXT("surface")) && !Lower.Contains(TEXT("interface")) &&
        !Lower.Contains(TEXT("facade")) && !Lower.Contains(TEXT("handle")) &&
        (Lower.Contains(TEXT("skin")) || Lower.Contains(TEXT("face")) ||
         Lower.Contains(TEXT("cheek")) || Lower.Contains(TEXT("neck")) ||
         HasMaterialToken(Lower, TEXT("hand")) || HasMaterialToken(Lower, TEXT("hands")) ||
         HasMaterialToken(Lower, TEXT("ear")) || HasMaterialToken(Lower, TEXT("ears"))))
        return ETempleCharacterMaterial::Skin;

    if (Lower.Contains(TEXT("bekishe")) || Lower.Contains(TEXT("silk")) ||
        Lower.Contains(TEXT("kapota")) || Lower.Contains(TEXT("satin-coat")) ||
        Lower.Contains(TEXT("gartel")))
        return ETempleCharacterMaterial::ClothSilk;

    if (Lower.Contains(TEXT("velvet")) || Lower.Contains(TEXT("kippah")) ||
        Lower.Contains(TEXT("kippot")) || Lower.Contains(TEXT("yarmulke")) ||
        Lower.Contains(TEXT("spodik")))
        return ETempleCharacterMaterial::ClothVelvet;

    if (Lower.Contains(TEXT("linen")) || Lower.Contains(TEXT("tashbetz")) ||
        Lower.Contains(TEXT("techeiles")) || Lower.Contains(TEXT("argaman")) ||
        Lower.Contains(TEXT("meil")) || Lower.Contains(TEXT("kesones")) ||
        Lower.Contains(TEXT("avnet")) || Lower.Contains(TEXT("ephod")) ||
        Lower.Contains(TEXT("bigdei-lavan")) || Lower.Contains(TEXT("levi-robe")) ||
        Lower.Contains(TEXT("levi-sash")) || Lower.Contains(TEXT("dyed-wool")) ||
        Lower.Contains(TEXT("wool")) || Lower.Contains(TEXT("robe")) ||
        Lower.Contains(TEXT("tunic")) || Lower.Contains(TEXT("har-habayis-cloth")) ||
        Lower.Contains(TEXT("har-habayis-far-cloth")) || Lower.Contains(TEXT("cloth")))
        return ETempleCharacterMaterial::ClothWoven;

    return ETempleCharacterMaterial::None;
}

void TuneCharacterMeshMaterials(UStaticMeshComponent *MeshComp, const FString &NodeName,
                                const TArray<FString> &SlotNames,
                                TMap<UMaterialInterface *, UMaterialInstanceDynamic *> &MidCache)
{
    if (!MeshComp || !MeshComp->GetStaticMesh())
        return;

    const FString LowerNode = NodeName.ToLower();
    bool bIsCharacterMesh = LowerNode.Contains(TEXT("kohen")) || LowerNode.Contains(TEXT("levi")) ||
                            LowerNode.Contains(TEXT("figure")) || LowerNode.Contains(TEXT("pilgrim")) ||
                            LowerNode.Contains(TEXT("person")) || LowerNode.Contains(TEXT("human")) ||
                            LowerNode.Contains(TEXT("melech")) || LowerNode.Contains(TEXT("har-habayis-life"));
    bool bIsContactShadowMesh = LowerNode.Contains(TEXT("contact-shadow")) ||
                                LowerNode.Contains(TEXT("contact_shadow")) ||
                                LowerNode.Contains(TEXT("contactshadow")) ||
                                LowerNode.Contains(TEXT("figure-shadow")) ||
                                LowerNode.Contains(TEXT("ao-disc")) ||
                                LowerNode.Contains(TEXT("foot-ao"));

    const int32 SlotCount = MeshComp->GetNumMaterials();
    for (int32 Slot = 0; Slot < SlotCount; ++Slot)
    {
        UMaterialInterface *Mat = MeshComp->GetMaterial(Slot);
        if (!Mat)
            continue;

        const FString EffectiveName = SlotNames.IsValidIndex(Slot) && !SlotNames[Slot].IsEmpty()
            ? SlotNames[Slot]
            : Mat->GetName();
        const ETempleCharacterMaterial Kind = ClassifyCharacterMaterial(EffectiveName);
        if (Kind == ETempleCharacterMaterial::None)
            continue;

        if (Kind == ETempleCharacterMaterial::ContactShadow)
        {
            bIsContactShadowMesh = true;
            continue;
        }

        bIsCharacterMesh = true;
        UMaterialInstanceDynamic *MID = Cast<UMaterialInstanceDynamic>(Mat);
        if (!MID)
        {
            if (UMaterialInstanceDynamic **Existing = MidCache.Find(Mat))
            {
                MeshComp->SetMaterial(Slot, *Existing);
                continue;
            }
            MID = MeshComp->CreateDynamicMaterialInstance(Slot, Mat);
            if (!MID)
                continue;
            MidCache.Add(Mat, MID);
        }

        switch (Kind)
        {
        case ETempleCharacterMaterial::Skin:
            MID->SetScalarParameterValue(TEXT("Skin"), 1.f);
            // Satin skin with warm coral-amber wrap/subsurface tint so faces stay natural under Jerusalem sun.
            MID->SetScalarParameterValue(TEXT("Roughness"), 0.54f);
            MID->SetScalarParameterValue(TEXT("RoughnessFactor"), 0.54f);
            MID->SetScalarParameterValue(TEXT("Specular"), 0.42f);
            MID->SetScalarParameterValue(TEXT("Metallic"), 0.0f);
            MID->SetScalarParameterValue(TEXT("MetallicFactor"), 0.0f);
            MID->SetScalarParameterValue(TEXT("SubsurfaceAmount"), 0.35f);
            MID->SetVectorParameterValue(TEXT("SubsurfaceColor"), FLinearColor(0.95f, 0.46f, 0.34f, 1.0f));
            MID->SetVectorParameterValue(TEXT("WrapTint"), FLinearColor(0.95f, 0.46f, 0.34f, 1.0f));
            break;
        case ETempleCharacterMaterial::Eye:
            // Glossy cornea for live sky/sun catch-lights.
            MID->SetScalarParameterValue(TEXT("Roughness"), 0.09f);
            MID->SetScalarParameterValue(TEXT("RoughnessFactor"), 0.09f);
            MID->SetScalarParameterValue(TEXT("Specular"), 0.65f);
            MID->SetScalarParameterValue(TEXT("Metallic"), 0.0f);
            MID->SetScalarParameterValue(TEXT("MetallicFactor"), 0.0f);
            MID->SetScalarParameterValue(TEXT("ClearCoat"), 1.0f);
            MID->SetScalarParameterValue(TEXT("ClearCoatRoughness"), 0.03f);
            break;
        case ETempleCharacterMaterial::Hair:
            // Matte anisotropic hair, brows, and beards with sculptural root-to-tip depth.
            MID->SetScalarParameterValue(TEXT("Roughness"), 0.85f);
            MID->SetScalarParameterValue(TEXT("RoughnessFactor"), 0.85f);
            MID->SetScalarParameterValue(TEXT("Specular"), 0.20f);
            MID->SetScalarParameterValue(TEXT("Metallic"), 0.0f);
            MID->SetScalarParameterValue(TEXT("MetallicFactor"), 0.0f);
            MID->SetScalarParameterValue(TEXT("Anisotropy"), 0.45f);
            MID->SetScalarParameterValue(TEXT("OcclusionStrength"), 1.0f);
            break;
        case ETempleCharacterMaterial::ClothSilk:
            MID->SetScalarParameterValue(TEXT("Cloth"), 1.f);
            MID->SetScalarParameterValue(TEXT("RoughnessFloor"), .78f);
            // Satin-silk bekishe / lapelled coat sheen without flat black crush.
            MID->SetScalarParameterValue(TEXT("Roughness"), 0.78f);
            MID->SetScalarParameterValue(TEXT("RoughnessFactor"), 0.78f);
            MID->SetScalarParameterValue(TEXT("Specular"), 0.45f);
            MID->SetScalarParameterValue(TEXT("Metallic"), 0.0f);
            MID->SetScalarParameterValue(TEXT("MetallicFactor"), 0.0f);
            MID->SetScalarParameterValue(TEXT("Sheen"), 0.38f);
            MID->SetScalarParameterValue(TEXT("SheenRoughness"), 0.55f);
            break;
        case ETempleCharacterMaterial::ClothWoven:
            MID->SetScalarParameterValue(TEXT("Cloth"), 1.f);
            MID->SetScalarParameterValue(TEXT("RoughnessFloor"), .78f);
            // Woven Tashbetz linen, Techeiles wool, Argaman & period garments.
            MID->SetScalarParameterValue(TEXT("Roughness"), 0.86f);
            MID->SetScalarParameterValue(TEXT("RoughnessFactor"), 0.86f);
            MID->SetScalarParameterValue(TEXT("Specular"), 0.28f);
            MID->SetScalarParameterValue(TEXT("Metallic"), 0.0f);
            MID->SetScalarParameterValue(TEXT("MetallicFactor"), 0.0f);
            MID->SetScalarParameterValue(TEXT("Sheen"), 0.55f);
            MID->SetScalarParameterValue(TEXT("SheenRoughness"), 0.65f);
            break;
        case ETempleCharacterMaterial::ClothVelvet:
            MID->SetScalarParameterValue(TEXT("Cloth"), 1.f);
            MID->SetScalarParameterValue(TEXT("RoughnessFloor"), .78f);
            // Plush velvet kippot, spodik crowns, and trim.
            MID->SetScalarParameterValue(TEXT("Roughness"), 0.88f);
            MID->SetScalarParameterValue(TEXT("RoughnessFactor"), 0.88f);
            MID->SetScalarParameterValue(TEXT("Specular"), 0.22f);
            MID->SetScalarParameterValue(TEXT("Metallic"), 0.0f);
            MID->SetScalarParameterValue(TEXT("MetallicFactor"), 0.0f);
            MID->SetScalarParameterValue(TEXT("Sheen"), 0.72f);
            MID->SetScalarParameterValue(TEXT("SheenRoughness"), 0.80f);
            break;
        default:
            break;
        }
    }

    if (bIsContactShadowMesh && !bIsCharacterMesh)
    {
        MeshComp->SetCastShadow(false);
        MeshComp->bCastContactShadow = false;
    }
    else if (bIsCharacterMesh)
    {
        // Keep character feet firmly grounded on courtyard flagstones via contact shadows.
        MeshComp->SetCastShadow(true);
        MeshComp->bCastContactShadow = true;
    }
}

void TuneSanctuaryFloorAndWetStone(UStaticMeshComponent *MeshComp, const FString &NodeName,
                                   const TArray<FString> &SlotNames,
                                   TMap<UMaterialInterface *, UMaterialInstanceDynamic *> &MidCache)
{
    if (!MeshComp || !MeshComp->GetStaticMesh())
        return;

    const FString LowerNode = NodeName.ToLower();
    const int32 SlotCount = MeshComp->GetNumMaterials();
    for (int32 Slot = 0; Slot < SlotCount; ++Slot)
    {
        UMaterialInterface *Mat = MeshComp->GetMaterial(Slot);
        if (!Mat)
            continue;
        const FString EffectiveName = SlotNames.IsValidIndex(Slot) && !SlotNames[Slot].IsEmpty()
            ? SlotNames[Slot]
            : Mat->GetName();
        const FString LowerMat = EffectiveName.ToLower();
        const bool bGoldFloor = LowerMat.Contains(TEXT("infloor")) || LowerMat.Contains(TEXT("goldfloor")) ||
                                LowerMat.Contains(TEXT("sanctuary-floor")) || LowerNode.Contains(TEXT("sanctuary-floor"));
        const bool bWetStone = LowerMat.Contains(TEXT("wet-stone")) || LowerMat.Contains(TEXT("wet_stone")) ||
                               LowerMat.Contains(TEXT("kiyor-basin")) || LowerMat.Contains(TEXT("stream-edge"));
        if (!bGoldFloor && !bWetStone)
            continue;
        UMaterialInstanceDynamic *MID = Cast<UMaterialInstanceDynamic>(Mat);
        if (!MID)
        {
            if (UMaterialInstanceDynamic **Existing = MidCache.Find(Mat))
            {
                MeshComp->SetMaterial(Slot, *Existing);
                continue;
            }
            MID = MeshComp->CreateDynamicMaterialInstance(Slot, Mat);
            if (!MID)
                continue;
            MidCache.Add(Mat, MID);
        }
        if (bGoldFloor)
        {
            MID->SetScalarParameterValue(TEXT("Metallic"), 0.96f);
            MID->SetScalarParameterValue(TEXT("MetallicFactor"), 0.96f);
            MID->SetScalarParameterValue(TEXT("Roughness"), 0.34f);
            MID->SetScalarParameterValue(TEXT("RoughnessFactor"), 0.34f);
            MID->SetScalarParameterValue(TEXT("NormalScale"), 0.04f);
        }
        else if (bWetStone)
        {
            MID->SetScalarParameterValue(TEXT("Metallic"), 0.0f);
            MID->SetScalarParameterValue(TEXT("MetallicFactor"), 0.0f);
            MID->SetScalarParameterValue(TEXT("Roughness"), 0.22f);
            MID->SetScalarParameterValue(TEXT("RoughnessFactor"), 0.22f);
        }
    }
}

void TuneTempleArchitectureMaterials(UStaticMeshComponent *MeshComp, const FString &NodeName,
                                     const TArray<FString> &SlotNames,
                                     TMap<UMaterialInterface *, UMaterialInstanceDynamic *> &MidCache)
{
    if (!MeshComp || !MeshComp->GetStaticMesh())
        return;

    const FString LowerNode = NodeName.ToLower();
    const bool bIsDecalOrFx = LowerNode.Contains(TEXT("contact-shadow")) || LowerNode.Contains(TEXT("ao-disc")) ||
                              LowerNode.Contains(TEXT("sunbeam")) || LowerNode.Contains(TEXT("halo")) ||
                              LowerNode.Contains(TEXT("smoke")) || LowerNode.Contains(TEXT("flame")) ||
                              LowerNode.Contains(TEXT("ari-ravutz"));
    if (!bIsDecalOrFx)
    {
        // Ensure every solid architectural surface participates in Lumen GI surface cache & contact shadows.
        MeshComp->bAffectDynamicIndirectLighting = true;
        MeshComp->bAffectDistanceFieldLighting = true;
        MeshComp->bCastContactShadow = true;
    }

    const int32 SlotCount = MeshComp->GetNumMaterials();
    for (int32 Slot = 0; Slot < SlotCount; ++Slot)
    {
        UMaterialInterface *Mat = MeshComp->GetMaterial(Slot);
        if (!Mat)
            continue;
        const FString EffectiveName = SlotNames.IsValidIndex(Slot) && !SlotNames[Slot].IsEmpty()
            ? SlotNames[Slot]
            : Mat->GetName();
        const FString LowerMat = EffectiveName.ToLower();
        // Skip materials already tuned by TuneCharacterMeshMaterials or TuneSanctuaryFloorAndWetStone.
        if (ClassifyCharacterMaterial(EffectiveName) != ETempleCharacterMaterial::None)
            continue;
        if (LowerMat.Contains(TEXT("infloor")) || LowerMat.Contains(TEXT("goldfloor")) ||
            LowerMat.Contains(TEXT("sanctuary-floor")) || LowerMat.Contains(TEXT("wet-stone")) ||
            LowerMat.Contains(TEXT("wet_stone")) || LowerMat.Contains(TEXT("ari-ravutz")))
            continue;

        enum class EArchMat : uint8 { None, ParochesWool, Gold, BronzeSilver, HonedMarble, AshlarStone, MattePlaster, CedarWood, OliveFoliage, CypressFoliage, MaquisFoliage, TussockGrass, TreeBark };
        EArchMat Kind = EArchMat::None;

        // Paroches & Yerios must stay strictly matte four-yarn wool with zero metallic sheen (CONSTITUTION Art. II).
        if (LowerMat.Contains(TEXT("paroches")) || LowerMat.Contains(TEXT("yerios")) || LowerMat.Contains(TEXT("tapestry")))
            Kind = EArchMat::ParochesWool;
        else if (LowerMat.Contains(TEXT("olive_foliage")) || LowerMat.Contains(TEXT("era-olive-leaves")))
            Kind = EArchMat::OliveFoliage;
        else if (LowerMat.Contains(TEXT("cypress_foliage")))
            Kind = EArchMat::CypressFoliage;
        else if (LowerMat.Contains(TEXT("maquis_foliage")))
            Kind = EArchMat::MaquisFoliage;
        else if (LowerMat.Contains(TEXT("tussock_grass")))
            Kind = EArchMat::TussockGrass;
        else if (LowerMat.Contains(TEXT("olive_bark")) || LowerMat.Contains(TEXT("cypress_bark")))
            Kind = EArchMat::TreeBark;
        else if (LowerMat.Contains(TEXT("gold")) || LowerMat.Contains(TEXT("zahav")) ||
                 LowerMat.Contains(TEXT("heichal-wall")) || LowerMat.Contains(TEXT("devir-wall")) ||
                 LowerMat.Contains(TEXT("heichal-cornice")) || LowerMat.Contains(TEXT("devir-cornice")) ||
                 LowerMat.Contains(TEXT("inrelief")) || LowerMat.Contains(TEXT("incarved")))
            Kind = EArchMat::Gold;
        else if (LowerMat.Contains(TEXT("bronze")) || LowerMat.Contains(TEXT("nikanor")) ||
                 LowerMat.Contains(TEXT("silver")) || LowerMat.Contains(TEXT("kesef")))
            Kind = EArchMat::BronzeSilver;
        else if (LowerMat.Contains(TEXT("shish")) || LowerMat.Contains(TEXT("kachal")) ||
                 LowerMat.Contains(TEXT("marmora")) || LowerMat.Contains(TEXT("marble")) ||
                 LowerMat.Contains(TEXT("wave")) || LowerMat.Contains(TEXT("opus")))
            Kind = EArchMat::HonedMarble;
        else if (LowerMat.Contains(TEXT("cedar")) || LowerMat.Contains(TEXT("coffer")) ||
                 LowerMat.Contains(TEXT("timber")) || LowerMat.Contains(TEXT("wood")))
            Kind = EArchMat::CedarWood;
        else if (LowerMat.Contains(TEXT("whitewash")) || LowerMat.Contains(TEXT("plaster")) ||
                 LowerMat.Contains(TEXT("soot")) || LowerMat.Contains(TEXT("tapuach")) ||
                 HasMaterialToken(LowerMat, TEXT("ash")) || HasMaterialToken(LowerMat, TEXT("ashes")) ||
                 LowerMat.Contains(TEXT("hearth")))
            Kind = EArchMat::MattePlaster;
        else if (LowerMat.Contains(TEXT("limestone")) || LowerMat.Contains(TEXT("ashlar")) ||
                 LowerMat.Contains(TEXT("masonry")) || LowerMat.Contains(TEXT("judean")) ||
                 LowerMat.Contains(TEXT("stone")) || LowerMat.Contains(TEXT("bedrock")) ||
                 LowerMat.Contains(TEXT("altar")) || LowerMat.Contains(TEXT("mizbeach")) ||
                 LowerMat.Contains(TEXT("pavement")) || LowerMat.Contains(TEXT("courtyard")) ||
                 LowerMat.Contains(TEXT("stair")) || LowerMat.Contains(TEXT("step")) ||
                 LowerMat.Contains(TEXT("ramp")) || LowerMat.Contains(TEXT("wall")) ||
                 LowerMat.Contains(TEXT("facade")) || HasMaterialToken(LowerMat, TEXT("sid")))
            Kind = EArchMat::AshlarStone;

        if (Kind == EArchMat::None)
            continue;

        UMaterialInstanceDynamic *MID = Cast<UMaterialInstanceDynamic>(Mat);
        if (!MID)
        {
            if (UMaterialInstanceDynamic **Existing = MidCache.Find(Mat))
            {
                MeshComp->SetMaterial(Slot, *Existing);
                continue;
            }
            MID = MeshComp->CreateDynamicMaterialInstance(Slot, Mat);
            if (!MID)
                continue;
            MidCache.Add(Mat, MID);
        }

        auto SetPbr = [MID](float Metal, float Rough) {
            MID->SetScalarParameterValue(TEXT("Metallic"), Metal);
            MID->SetScalarParameterValue(TEXT("MetallicFactor"), Metal);
            MID->SetScalarParameterValue(TEXT("Roughness"), Rough);
            MID->SetScalarParameterValue(TEXT("RoughnessFactor"), Rough);
        };
        switch (Kind)
        {
        case EArchMat::ParochesWool:
            SetPbr(0.0f, 0.94f);
            MID->SetScalarParameterValue(TEXT("RoughnessFloor"), .94f);
            MID->SetScalarParameterValue(TEXT("Specular"), 0.f);
            MID->SetScalarParameterValue(TEXT("Sheen"), 0.f);
            MID->SetScalarParameterValue(TEXT("SheenRoughness"), 0.75f);
            break;
        case EArchMat::Gold:
        {
            const bool bWallPlate = LowerMat.Contains(TEXT("wall")) || LowerMat.Contains(TEXT("satin"));
            SetPbr(0.95f, bWallPlate ? 0.34f : 0.27f);
            MID->SetScalarParameterValue(TEXT("RoughnessFloor"), bWallPlate ? .24f : .18f);
            MID->SetScalarParameterValue(TEXT("Specular"), 0.72f);
            break;
        }
        case EArchMat::BronzeSilver:
        {
            const bool bSilver = LowerMat.Contains(TEXT("silver")) || LowerMat.Contains(TEXT("kesef"));
            SetPbr(bSilver ? 0.92f : 0.82f, bSilver ? 0.24f : 0.34f);
            MID->SetScalarParameterValue(TEXT("RoughnessFloor"), bSilver ? .16f : .23f);
            MID->SetScalarParameterValue(TEXT("Specular"), 0.70f);
            break;
        }
        case EArchMat::HonedMarble:
            SetPbr(0.0f, 0.43f);
            MID->SetScalarParameterValue(TEXT("Specular"), 0.54f);
            break;
        case EArchMat::CedarWood:
            SetPbr(0.0f, 0.62f);
            MID->SetScalarParameterValue(TEXT("Specular"), 0.38f);
            break;
        case EArchMat::MattePlaster:
            SetPbr(0.0f, 0.94f);
            MID->SetScalarParameterValue(TEXT("Specular"), 0.22f);
            MID->SetScalarParameterValue(TEXT("OcclusionStrength"), 1.0f);
            break;
        case EArchMat::AshlarStone:
            SetPbr(0.0f, 0.85f);
            MID->SetScalarParameterValue(TEXT("RoughnessFloor"), .62f);
            MID->SetScalarParameterValue(TEXT("Specular"), 0.26f);
            MID->SetScalarParameterValue(TEXT("OcclusionStrength"), 1.0f);
            break;
        case EArchMat::OliveFoliage:
        case EArchMat::CypressFoliage:
        case EArchMat::MaquisFoliage:
        case EArchMat::TussockGrass:
        case EArchMat::TreeBark:
        {
            const bool bBark = (Kind == EArchMat::TreeBark);
            SetPbr(0.0f, bBark ? 0.92f : 0.88f);
            MID->SetScalarParameterValue(TEXT("Specular"), bBark ? 0.20f : 0.24f);
            UTexture *BoundBase = nullptr;
            const bool bHasUserBase = MID->GetTextureParameterValue(FMaterialParameterInfo(TEXT("BaseColorTexture")), BoundBase)
                && BoundBase
                && !BoundBase->GetPathName().StartsWith(TEXT("/InterchangeAssets/"))
                && !BoundBase->GetPathName().StartsWith(TEXT("/Engine/"));
            if (!bHasUserBase)
            {
                const FLinearColor Tint =
                    (Kind == EArchMat::OliveFoliage) ? FLinearColor(0.18f, 0.27f, 0.12f, 1.f)
                    : (Kind == EArchMat::CypressFoliage) ? FLinearColor(0.08f, 0.17f, 0.08f, 1.f)
                    : (Kind == EArchMat::MaquisFoliage) ? FLinearColor(0.22f, 0.25f, 0.13f, 1.f)
                    : (Kind == EArchMat::TussockGrass) ? FLinearColor(0.42f, 0.34f, 0.18f, 1.f)
                    : FLinearColor(0.19f, 0.15f, 0.11f, 1.f);
                MID->SetVectorParameterValue(TEXT("BaseColorFactor"), Tint);
                MID->SetVectorParameterValue(TEXT("BaseColor"), Tint);
            }
            break;
        }
        default:
            break;
        }
    }
}
} // namespace
ATemplePackLoader::ATemplePackLoader()
{
    PrimaryActorTick.bCanEverTick = true;
    SetRootComponent(CreateDefaultSubobject<USceneComponent>(TEXT("Pack")));
    TempleRoot = CreateDefaultSubobject<USceneComponent>(TEXT("TempleRoot"));
    TempleRoot->SetupAttachment(RootComponent);
    InspectionRoot = CreateDefaultSubobject<USceneComponent>(TEXT("InspectionRoot"));
    InspectionRoot->SetupAttachment(RootComponent);
    MeasureBar = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("AmahRuler"));
    MeasureBar->SetupAttachment(RootComponent);
    MeasureBar->SetVisibility(false);
    MeasureBar->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    MeasureBar->SetCastShadow(false);
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Cylinder(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    MeasureBar->SetStaticMesh(Cylinder.Object);
}
FString ATemplePackLoader::BundledPackDirectory()
{
    const FString Root = FPaths::ConvertRelativePathToFull(FPaths::ProjectContentDir() / TEXT("TemplePack"));
    return FPaths::FileExists(Root / TEXT("manifest.json")) ? Root : FString();
}

bool ATemplePackLoader::LoadPackFromDirectory(FString PackRootPath)
{
    if (PackRootPath.IsEmpty())
    {
        PackRootPath = BundledPackDirectory();
        if (PackRootPath.IsEmpty())
        {
            OnError.Broadcast(TEXT("Missing bundled Temple Pack"));
            return false;
        }
    }
    FTempleData Next;
    FString Error;
    if (!Next.Read(PackRootPath, Error))
    {
        OnError.Broadcast(Error);
        return false;
    }
    UnloadPack();
    Directory = FPaths::ConvertRelativePathToFull(PackRootPath);
    Pack = MoveTemp(Next);
    Options = Pack.Assembly.Defaults;
    AppliedOptions = Options;
    return true;
}
bool ATemplePackLoader::LoadEra(FString EraId)
{
    if (!FindModel(Pack.Manifest.Eras, EraId))
        return false;
    StopProgram();
    if (!InspectedKli.IsEmpty())
        InspectKli(FString());
    return RequestEra(EraId);
}
bool ATemplePackLoader::RequestEra(const FString &Era)
{
    if (!FindModel(Pack.Manifest.Eras, Era))
        return false;
    CancelPending();
    RequestedEra = Era;
    Refresh();
    return true;
}
bool ATemplePackLoader::ApplyShittah(FString ControlId, FString OptionId)
{
    if (ControlId == "amahStandard")
        return ApplyAmahStandard(OptionId);
    if (!Options.Contains(ControlId) || !Pack.Choices.ContainsByPredicate([&](const auto &C) {
            return C.ControlId == ControlId && C.Id == OptionId;
        }))
        return false;
    const FString Era = RequestedEra.IsEmpty() ? ActiveEra : RequestedEra;
    Options.Add(ControlId, OptionId);
    if (!Era.IsEmpty())
        RequestEra(Era);
    return true;
}
bool ATemplePackLoader::ApplyAmahStandard(FString StandardId)
{
    auto S = Pack.Assembly.AmahStandards.Find(StandardId);
    if (!S)
        return false;
    Options.Add(TEXT("amahStandard"), StandardId);
    double Scale = S->Meters / Pack.Assembly.BaseAmahMeters;
    CurrentAmahScale = Scale;
    AppliedOptions.Add(TEXT("amahStandard"), StandardId);
    FVector Pivot = GltfMetersToUnrealCm(Pack.Assembly.ScalePivotMeters);
    TempleRoot->SetRelativeTransform(FTransform(FQuat::Identity, Pivot * (1. - Scale), FVector(Scale)));
    RulerPoints = 0;
    DistanceMeters = DistanceAmos = 0.;
    MeasureBar->SetVisibility(false);
    FrameStep();
    Notify();
    return true;
}
bool ATemplePackLoader::InspectKli(FString KliId)
{
    auto Model = FindModel(Pack.Manifest.Keilim, KliId);
    if (!KliId.IsEmpty() && !Model)
        return false;
    InspectedKli = KliId;
    if (Model)
    {
        StopProgram();
        // Reserve a separate display area above the architecture for the built-in viewer.
        if (InspectionRoot->GetRelativeLocation().IsNearlyZero() &&
            UGameplayStatics::GetActorOfClass(this, ATempleExperienceBootstrap::StaticClass()))
            InspectionRoot->SetRelativeLocation(FVector(0, 0, 18000));
    }
    for (auto &Item : Pack.Manifest.Keilim)
        RemoveLayer(Item.Path);
    if (Model)
        Mount(Model->Path, InspectionRoot);
    else if (auto Pawn = Cast<ATempleExplorerPawn>(UGameplayStatics::GetPlayerPawn(this, 0)))
        Pawn->FlyTo(WorldAmos(FVector(260, 88, 0)), WorldAmos(FVector(-50, 10, 0)), 70., 1.25);
    return true;
}
void ATemplePackLoader::RemoveLayer(const FString &Path)
{
    auto Survey = SurveyLayers.FindRef(Path).Get();
    SurveyLayers.Remove(Path);
    LayerAssets.Remove(Path);
    auto Main = MountedLayers.FindRef(Path).Get();
    MountedLayers.Remove(Path);
    Pending.Remove(Path);
    for (auto Layer : {Main, Survey})
    {
        if (!Layer)
            continue;
        TArray<USceneComponent *> All;
        Layer->GetChildrenComponents(true, All);
        for (auto C : All)
            Originals.Remove(C);
    }
    if (Main && Main->GetOwner() != this)
        Main->GetOwner()->Destroy();
}
void ATemplePackLoader::CancelPending()
{
    // A cancelled import may already have completed one hidden layer.
    for (const auto &Path : Wanted)
        if (auto Layer = MountedLayers.FindRef(Path).Get())
            if (Layer->GetOwner()->IsHidden() &&
                (Pending.Contains(Path) || !Path.StartsWith(TEXT("models/shared/"))))
                RemoveLayer(Path);
    RequestedEra.Reset();
    Wanted.Reset();
    ImportQueue.Reset();
    for (const auto &Entry : MountedLayers)
        if (Entry.Value.IsValid() && !Entry.Value->GetOwner()->IsHidden() &&
            !Entry.Key.StartsWith(TEXT("models/keilim/")))
            Wanted.Add(Entry.Key);
}
void ATemplePackLoader::FailedLayer(const FString &Path, const FString &Reason)
{
    RemoveLayer(Path);
    if (!Path.StartsWith(TEXT("models/keilim/")))
    {
        CancelPending();
        Options = AppliedOptions;
        StopProgram();
    }
    OnError.Broadcast(Reason);
}
void ATemplePackLoader::UnloadPack()
{
    if (Program())
        if (auto Pawn = Cast<ATempleExplorerPawn>(UGameplayStatics::GetPlayerPawn(this, 0)))
            Pawn->StopFlight();
    ProgramIndex = INDEX_NONE;
    bPlaying = false;
    bRuler = false;
    RulerPoints = 0;
    DistanceMeters = DistanceAmos = 0.;
    MeasureBar->SetVisibility(false);
    CurrentAmahScale = 1.;
    InspectedKli.Reset();
    AppliedOptions.Reset();
    CancelPending();
    if (IsValid(Effects))
        Effects->DestroyComponent();
    Effects = nullptr;
    TArray<FString> Paths;
    MountedLayers.GetKeys(Paths);
    for (auto &Path : Paths)
        RemoveLayer(Path);
    Originals.Reset();
    LayerAssets.Reset();
    Anchors.Reset();
    ActiveRules.Reset();
    Wanted.Reset();
    ActiveEra.Empty();
    Options.Reset();
    Pack = FTempleData();
    Directory.Empty();
    TempleRoot->SetRelativeTransform(FTransform::Identity);
    RebuildColliders();
    ++UiRevision;
}
void ATemplePackLoader::EndPlay(const EEndPlayReason::Type Reason)
{
    UnloadPack();
    Super::EndPlay(Reason);
}
void ATemplePackLoader::Refresh()
{
    auto Era = FindModel(Pack.Manifest.Eras, RequestedEra);
    if (!Era)
        return;
    Wanted.Reset();
    Wanted.Add(Era->Path);
    for (auto &R : Pack.Assembly.Rules)
    {
        bool Match = true;
        for (auto &P : R.When)
            if ((P.Key == "eraId" ? RequestedEra : Options.FindRef(P.Key)) != P.Value)
                Match = false;
        if (Match)
            for (auto &Path : R.MountGlbs)
                Wanted.Add(Path);
    }
    for (const auto &Shared : Pack.Assembly.SharedLayers)
        if (Shared.Eras.Contains(RequestedEra))
            Wanted.Add(Shared.Path);
    for (const auto &Path : Wanted.Array())
    {
        Mount(Path, Path.StartsWith(TEXT("models/shared/")) ? GetRootComponent() : TempleRoot.Get());
        if (RequestedEra.IsEmpty())
            return;
    }
    CommitLayers();
}

void ATemplePackLoader::CommitLayers()
{
    if (RequestedEra.IsEmpty())
        return;
    for (const auto &Path : Wanted)
        if (Pending.Contains(Path) || !MountedLayers.FindRef(Path).IsValid())
            return;

    // All Interchange callbacks and this transaction run on the game thread.
    // Old actors and their collision remain live until the last layer is ready.
    const bool ChangedEra = ActiveEra != RequestedEra;
    ActiveEra = RequestedEra;
    AppliedOptions = Options;
    ActiveRules.Reset();
    for (const auto &R : Pack.Assembly.Rules)
    {
        bool Match = true;
        for (const auto &P : R.When)
            if ((P.Key == "eraId" ? ActiveEra : Options.FindRef(P.Key)) != P.Value)
                Match = false;
        if (Match)
            ActiveRules.Add(&R);
    }
    if (IsValid(Effects.Get()))
        Effects->DestroyComponent();
    ResetNodes();
    RebuildColliders();
    DiscoverVfxAnchors();
    auto Main = MountedLayers.FindChecked(FindModel(Pack.Manifest.Eras, ActiveEra)->Path).Get();
    Effects = Part<UTemplePackFxComponent>(Main->GetOwner(), Main);
    for (const auto &Path : Wanted)
    {
        USceneComponent *LayerComp = MountedLayers.FindChecked(Path).Get();
        Effects->BindWater(LayerComp);
        if (auto *SurveyRoot = SurveyLayers.FindRef(Path).Get())
            Effects->BindWater(SurveyRoot);
        Effects->BindLivingPeople(LayerComp);
    }
    Effects->Build(ActiveEra, Anchors, Pack.WaterPath, Pack.Assembly.BaseAmahMeters, RootComponent);
    // Do not let the bootstrap add opaque placeholder shapes over native effects.
    if (auto Host = Cast<ATempleExperienceBootstrap>(UGameplayStatics::GetActorOfClass(
        this, ATempleExperienceBootstrap::StaticClass())))
    {
        Anchors.RemoveAll([Host](const FTempleVfxAnchor &A) {
            const auto &V = Host->Effects;
            if (A.Id == "vfx-altar-fire")
                return V.AltarFire.IsNull() && V.SmokePillar.IsNull();
            if (A.Id == "vfx-ketores")
                return V.Ketores.IsNull();
            return A.Id == "vfx-water-source" ? V.Spring.IsNull() : V.Menorah.IsNull();
        });
        Host->bFailed = false;
        Host->FailureReason.Empty();
    }
    for (const auto &Path : Wanted)
        MountedLayers.FindChecked(Path)->GetOwner()->SetActorHiddenInGame(false);

    TArray<FString> Paths;
    MountedLayers.GetKeys(Paths);
    for (const auto &Path : Paths)
        if (!Wanted.Contains(Path) && !Path.StartsWith(TEXT("models/keilim/")))
        {
            if (Path.StartsWith(TEXT("models/shared/")))
                MountedLayers.FindChecked(Path)->GetOwner()->SetActorHiddenInGame(true);
            else
                RemoveLayer(Path);
        }
    RequestedEra.Reset();
    RulerPoints = 0;
    DistanceMeters = DistanceAmos = 0.;
    MeasureBar->SetVisibility(false);
    UpdatePicking();
    if (ChangedEra)
    {
        if (UWorld *World = GetWorld())
            for (TActorIterator<ATempleExplorerPawn> It(World); It; ++It)
                It->RegroundAfterEraChange(ActiveEra);
        FrameStep();
    }
    Notify();
    OnLayersChanged.Broadcast();
    std::fprintf(stderr, "TemplePack: CommitLayers complete for %s\n", TCHAR_TO_UTF8(*ActiveEra));
    std::fflush(stderr);
}

void ATemplePackLoader::Mount(FString Path, USceneComponent *Parent)
{
    if (MountedLayers.FindRef(Path).IsValid())
        return;
    std::fprintf(stderr, "TemplePack: Mounting %s\n", TCHAR_TO_UTF8(*Path));
    std::fflush(stderr);
    auto Actor = GetWorld()->SpawnActor<AActor>();
    if (!Actor)
    {
        FailedLayer(Path, TEXT("Could not create layer ") + Path);
        return;
    }
    Actor->SetActorHiddenInGame(true);
    Actor->SetOwner(this);
    auto Layer = NewObject<USceneComponent>(Actor);
    Actor->SetRootComponent(Layer);
    Layer->SetupAttachment(Parent);
    Layer->RegisterComponent();
    MountedLayers.Add(Path, Layer);
    Pending.Add(Path);
    TWeakObjectPtr<ATemplePackLoader> Weak(this);
    TWeakObjectPtr<USceneComponent> Ticket(Layer);
    Async(EAsyncExecution::ThreadPool, [Weak, Ticket, Path, Source = Directory / Path]() {
        auto File = MakeShared<FTempleGlb>();
        FString Failure;
        try
        {
            File->Prepare(Source);
        }
        catch (const FString &Why)
        {
            Failure = Why;
        }
        AsyncTask(ENamedThreads::GameThread, [Weak, Ticket, File, Path, Failure]() {
            if (!Weak.IsValid() || !Ticket.IsValid() || Weak->MountedLayers.FindRef(Path) != Ticket)
                return;
            if (!Failure.IsEmpty())
            {
                Weak->FailedLayer(Path, Path + TEXT(" ") + Failure);
                return;
            }
            Weak->EnqueueImport(Path, Ticket.Get(), File);
        });
    });
}
void ATemplePackLoader::EnqueueImport(FString Path, USceneComponent *Layer, TSharedPtr<FTempleGlb> File)
{
    ImportQueue.Add(FQueuedImport{MoveTemp(Path), Layer, MoveTemp(File)});
    PumpImportQueue();
}
void ATemplePackLoader::PumpImportQueue()
{
    if (bImportBusy)
        return;
    while (!ImportQueue.IsEmpty())
    {
        FQueuedImport Next = MoveTemp(ImportQueue[0]);
        ImportQueue.RemoveAt(0);
        if (!Next.Layer.IsValid() || MountedLayers.FindRef(Next.Path) != Next.Layer)
            continue;
        bImportBusy = true;
        Import(MoveTemp(Next.Path), Next.Layer.Get(), MoveTemp(Next.File));
        return;
    }
}
void ATemplePackLoader::Import(FString Path, USceneComponent *Layer, TSharedPtr<FTempleGlb> File)
{
    auto &Manager = UInterchangeManager::GetInterchangeManager();
    auto Source = UInterchangeManager::CreateSourceData(File->Temporary);
    if (!Source)
    {
        bImportBusy = false;
        FailedLayer(Path, TEXT("Interchange could not create source data for ") + Path);
        PumpImportQueue();
        return;
    }
    FImportAssetParameters Params;
    Params.bIsAutomated = true;
    auto SetBoolProp = [](UObject *TargetObj, const TCHAR *PropName, bool Value) {
        if (!TargetObj)
            return;
        if (FBoolProperty *Prop = FindFProperty<FBoolProperty>(TargetObj->GetClass(), PropName))
            Prop->SetPropertyValue_InContainer(TargetObj, Value);
    };
    // Build a clean AssetsPipeline (proven to preserve every static mesh 1:1 without DefaultGLTFAssetsPipeline's
    // degenerate-triangle culling or scene baking), and enable ImportAsMaterialInstances so Shipping reuses UE's
    // pre-cooked /InterchangeAssets/gltf/MaterialInstances/MI_Default_* shaders with full embedded PBR textures.
    TStrongObjectPtr<UInterchangeGenericAssetsPipeline> AssetsPipeline(
        NewObject<UInterchangeGenericAssetsPipeline>(GetTransientPackage()));
    UInterchangeGenericAssetsPipeline *GltfTemplate = LoadObject<UInterchangeGenericAssetsPipeline>(
        nullptr, TEXT("/Interchange/Pipelines/DefaultGLTFAssetsPipeline.DefaultGLTFAssetsPipeline"));
    if (!GltfTemplate)
        GltfTemplate = LoadObject<UInterchangeGenericAssetsPipeline>(
            nullptr, TEXT("/Interchange/Pipelines/DefaultGLTFPipeline.DefaultGLTFPipeline"));
    if (AssetsPipeline.IsValid())
    {
        AssetsPipeline->bUseSourceNameForAsset = false;
        if (FObjectProperty *CommonProp = FindFProperty<FObjectProperty>(
                AssetsPipeline->GetClass(), TEXT("CommonMeshesProperties")))
        {
            if (UObject *CommonObj = CommonProp->GetObjectPropertyValue_InContainer(AssetsPipeline.Get()))
            {
                SetBoolProp(CommonObj, TEXT("bRemoveDegenerates"), false);
                SetBoolProp(CommonObj, TEXT("bBakeMeshes"), false);
                SetBoolProp(CommonObj, TEXT("bImportLods"), false);
                SetBoolProp(CommonObj, TEXT("bRecomputeTangents"), true);
                SetBoolProp(CommonObj, TEXT("bUseMikkTSpace"), true);
                // The city and crowds rely on source vertex colour, including the dye mask.
                if (auto *Option = FindFProperty<FEnumProperty>(CommonObj->GetClass(), TEXT("VertexColorImportOption")))
                {
                    const int64 Replace = Option->GetEnum()->GetValueByNameString(TEXT("IVCIO_Replace"));
                    if (Replace != INDEX_NONE)
                        Option->GetUnderlyingProperty()->SetIntPropertyValue(Option->ContainerPtrToValuePtr<void>(CommonObj), Replace);
                }
            }
        }
        if (AssetsPipeline->MeshPipeline)
        {
            // Disable static mesh combining across UE 5.4-5.9 even if Epic renames the UPROPERTY.
            SetBoolProp(AssetsPipeline->MeshPipeline, TEXT("bCombineStaticMeshes"), false);
            SetBoolProp(AssetsPipeline->MeshPipeline, TEXT("CombineStaticMeshes"), false);
            SetBoolProp(AssetsPipeline->MeshPipeline, TEXT("bImportStaticMeshes"), true);
            SetBoolProp(AssetsPipeline->MeshPipeline, TEXT("bImportSkeletalMeshes"), false);
            SetBoolProp(AssetsPipeline->MeshPipeline, TEXT("bImportCollisionAccordingToMeshName"), false);
            AssetsPipeline->MeshPipeline->bBuildNanite = false;
            AssetsPipeline->MeshPipeline->bGenerateLightmapUVs = false;
        }
        if (AssetsPipeline->MaterialPipeline)
        {
            AssetsPipeline->MaterialPipeline->bImportMaterials = true;
            AssetsPipeline->MaterialPipeline->MaterialImport = EInterchangeMaterialImportOption::ImportAsMaterialInstances;
            if (!AssetsPipeline->MaterialPipeline->TexturePipeline)
                AssetsPipeline->MaterialPipeline->TexturePipeline = NewObject<UInterchangeGenericTexturePipeline>(
                    AssetsPipeline->MaterialPipeline, UInterchangeGenericTexturePipeline::StaticClass(), TEXT("TexturePipeline"));
            if (AssetsPipeline->MaterialPipeline->TexturePipeline)
                AssetsPipeline->MaterialPipeline->TexturePipeline->bImportTextures = true;
            if (GltfTemplate && GltfTemplate->MaterialPipeline)
            {
                if (FProperty *ParentProp = FindFProperty<FProperty>(
                        AssetsPipeline->MaterialPipeline->GetClass(), TEXT("ParentMaterial")))
                {
                    ParentProp->CopyCompleteValue_InContainer(
                        AssetsPipeline->MaterialPipeline, GltfTemplate->MaterialPipeline);
                }
            }
        }
        Params.OverridePipelines.Add(FSoftObjectPath(AssetsPipeline.Get()));
    }
    std::fprintf(stderr, "TemplePack: Interchange start %s (matRef=%s)\n",
        TCHAR_TO_UTF8(*Path), GltfTemplate ? TCHAR_TO_UTF8(*GltfTemplate->GetName()) : "none");
    std::fflush(stderr);
    FString Destination = TEXT("/Game/TempleRuntime/") + FGuid::NewGuid().ToString();
    auto Result = Manager.ImportAssetAsync(Destination, Source, Params);
    TWeakObjectPtr<ATemplePackLoader> Weak(this);
    TWeakObjectPtr<USceneComponent> Ticket(Layer);
    Result->OnDone([Weak, Ticket, Path, File, Destination, AssetsPipeline](auto &Done) {
        TMap<int32, UStaticMesh *> Meshes;
        const TArray<UObject *> Imported = Done.GetImportedObjects();
        int32 StaticCount = 0, MatCount = 0, TexCount = 0, OtherCount = 0;
        TArray<FString> SampleNames;
        for (UObject *Asset : Imported)
        {
            if (!IsValid(Asset))
                continue;
            if (SampleNames.Num() < 4)
                SampleNames.Add(Asset->GetClass()->GetName() + TEXT(":") + Asset->GetName());
            Asset->ClearFlags(RF_Standalone);
            Asset->SetFlags(RF_Transient);
            if (auto Mesh = Cast<UStaticMesh>(Asset))
            {
                ++StaticCount;
                int32 At = Mesh->GetName().Find(TEXT("TBMesh"));
                if (At >= 0)
                    Meshes.Add(FCString::Atoi(*Mesh->GetName().Mid(At + 6, 8)), Mesh);
                else if (File->MeshCount == 1)
                    Meshes.Add(0, Mesh);
            }
            else if (Cast<UMaterialInterface>(Asset))
                ++MatCount;
            else if (Asset->GetClass()->GetName().Contains(TEXT("Texture")))
                ++TexCount;
            else
                ++OtherCount;
        }
        std::fprintf(stderr, "TemplePack: Interchange done %s (meshes=%d/%d static=%d mats=%d tex=%d other=%d total=%d)\n",
            TCHAR_TO_UTF8(*Path), Meshes.Num(), File->MeshCount, StaticCount, MatCount, TexCount, OtherCount, Imported.Num());
        std::fflush(stderr);
        if (!Weak.IsValid())
            return;
        auto Self = Weak.Get();
        Self->bImportBusy = false;
        if (!Ticket.IsValid() || Self->MountedLayers.FindRef(Path) != Ticket)
        {
            Self->PumpImportQueue();
            return;
        }
#if WITH_EDITOR
        if (Self->bEnableNaniteOnImportedMeshes)
            for (auto& Entry : Meshes)
            {
                UStaticMesh* Mesh = Entry.Value;
#if ENGINE_MAJOR_VERSION > 5 || (ENGINE_MAJOR_VERSION == 5 && ENGINE_MINOR_VERSION >= 7)
                FMeshNaniteSettings NaniteCfg = Mesh->GetNaniteSettings();
                if (Mesh->GetNumSourceModels() && Mesh->IsMeshDescriptionValid(0) && !NaniteCfg.bEnabled)
                {
                    NaniteCfg.bEnabled = true;
                    Mesh->SetNaniteSettings(NaniteCfg);
                    Mesh->Build(false);
                }
#else
                if (Mesh->GetNumSourceModels() && Mesh->IsMeshDescriptionValid(0) && !Mesh->NaniteSettings.bEnabled)
                {
                    Mesh->NaniteSettings.bEnabled = true;
                    Mesh->Build(false);
                }
#endif
            }
#endif
        if (Meshes.IsEmpty())
        {
            const FString Sample = SampleNames.IsEmpty() ? TEXT("none") : FString::Join(SampleNames, TEXT(", "));
            Self->FailedLayer(Path, FString::Printf(
                TEXT("Interchange mesh mapping failed for %s (meshes %d/%d, objs %d: %s)"),
                *Path, Meshes.Num(), File->MeshCount, Imported.Num(), *Sample));
            Self->PumpImportQueue();
            return;
        }
        if (Meshes.Num() != File->MeshCount)
        {
            FString MissingSample;
            int32 MissingCount = 0;
            for (int32 Idx = 0; Idx < File->MeshCount; ++Idx)
                if (!Meshes.Contains(Idx))
                {
                    if (MissingCount < 6)
                        MissingSample += FString::Printf(TEXT("%s%d"), MissingCount ? TEXT(",") : TEXT(""), Idx);
                    ++MissingCount;
                }
            std::fprintf(stderr, "TemplePack WARN: %s skipped %d/%d meshes (sample: %s)\n",
                TCHAR_TO_UTF8(*Path), MissingCount, File->MeshCount, TCHAR_TO_UTF8(*MissingSample));
            std::fflush(stderr);
        }
        // Shipping-safe GLB texture & PBR hydration (bypasses Interchange Shipping texture-drop bugs).
        auto MakeSolidTex = [](UObject *Outer, uint8 B, uint8 G, uint8 R, uint8 A, bool bSRGB, TextureCompressionSettings Comp) -> UTexture2D *
        {
            UTexture2D *Tex = UTexture2D::CreateTransient(1, 1, PF_B8G8R8A8);
            if (!Tex)
                return nullptr;
            Tex->Rename(nullptr, Outer);
            Tex->NeverStream = true;
            Tex->SRGB = bSRGB;
            Tex->CompressionSettings = Comp;
            Tex->Filter = TF_Nearest;
            Tex->AddressX = TA_Wrap;
            Tex->AddressY = TA_Wrap;
            if (FTexturePlatformData *PD = Tex->GetPlatformData())
            {
                if (PD->Mips.IsEmpty())
                {
                    FTexture2DMipMap *Mip0 = new FTexture2DMipMap();
                    Mip0->SizeX = 1;
                    Mip0->SizeY = 1;
                    PD->Mips.Add(Mip0);
                }
                FTexture2DMipMap &Mip = PD->Mips[0];
                Mip.BulkData.Lock(LOCK_READ_WRITE);
                uint8 *Dst = static_cast<uint8 *>(Mip.BulkData.Realloc(4));
                Dst[0] = B;
                Dst[1] = G;
                Dst[2] = R;
                Dst[3] = A;
                Mip.BulkData.Unlock();
            }
            Tex->UpdateResource();
            return Tex;
        };
        if (!Self->NeutralWhiteLinearTex)
            Self->NeutralWhiteLinearTex = MakeSolidTex(Self, 255, 255, 255, 255, false, TC_Masks);
        if (!Self->NeutralWhiteSrgbTex)
            Self->NeutralWhiteSrgbTex = MakeSolidTex(Self, 255, 255, 255, 255, true, TC_Default);
        if (!Self->NeutralFlatNormalTex)
            Self->NeutralFlatNormalTex = MakeSolidTex(Self, 255, 128, 128, 255, false, TC_Normalmap);

        FTempleLayerAssets &Assets = Self->LayerAssets.FindOrAdd(Path);
        Assets.Terrain = File->Terrain;
        TMap<int32, UTexture2D *> DecodedTexCache;
        TMap<int64, UMaterialInstanceDynamic *> HydratedMatCache;
        IImageWrapperModule &ImageWrapperMod = FModuleManager::LoadModuleChecked<IImageWrapperModule>(TEXT("ImageWrapper"));

        auto DecodeGlbTexture = [&](int32 ImgIdx, uint8 UsageTag, bool bClampS, bool bClampT) -> UTexture2D *
        {
            if (!File->RawImages.IsValidIndex(ImgIdx) || File->RawImages[ImgIdx].Compressed.IsEmpty())
                return nullptr;
            const int32 CacheKey = (ImgIdx << 4) | (UsageTag & 3) | (bClampS ? 4 : 0) | (bClampT ? 8 : 0);
            if (UTexture2D **Found = DecodedTexCache.Find(CacheKey))
                return *Found;
            const FTempleGlbImage &Img = File->RawImages[ImgIdx];
            const EImageFormat ImgFmt = Img.bPng ? EImageFormat::PNG : EImageFormat::JPEG;
            TSharedPtr<IImageWrapper> Wrapper = ImageWrapperMod.CreateImageWrapper(ImgFmt);
            if (!Wrapper.IsValid() || !Wrapper->SetCompressed(Img.Compressed.GetData(), Img.Compressed.Num()))
            {
                DecodedTexCache.Add(CacheKey, nullptr);
                return nullptr;
            }
            TArray64<uint8> RawBGRA;
            if (!Wrapper->GetRaw(ERGBFormat::BGRA, 8, RawBGRA))
            {
                DecodedTexCache.Add(CacheKey, nullptr);
                return nullptr;
            }
            const int32 W = Wrapper->GetWidth();
            const int32 H = Wrapper->GetHeight();
            if (W <= 0 || H <= 0 || RawBGRA.Num() < int64(W) * int64(H) * 4)
            {
                DecodedTexCache.Add(CacheKey, nullptr);
                return nullptr;
            }
            const bool bNormal = (UsageTag == 2);
            const bool bSRGB = (UsageTag == 0);
            if (bNormal)
            {
                // Flip green channel (OpenGL +Y -> DirectX -Y normal convention in UE5).
                const int64 PixelCount = int64(W) * int64(H);
                for (int64 P = 0; P < PixelCount; ++P)
                    RawBGRA[P * 4 + 1] = uint8(255 - RawBGRA[P * 4 + 1]);
            }
            UTexture2D *Tex = UTexture2D::CreateTransient(W, H, PF_B8G8R8A8);
            if (!Tex || !Tex->GetPlatformData())
            {
                DecodedTexCache.Add(CacheKey, nullptr);
                return nullptr;
            }
            Tex->Rename(nullptr, Self);
            Tex->NeverStream = true;
            Tex->SRGB = bSRGB;
            Tex->CompressionSettings = bNormal ? TC_Normalmap : (bSRGB ? TC_Default : TC_Masks);
            Tex->LODGroup = TEXTUREGROUP_World;
            Tex->Filter = TF_Trilinear;
            Tex->AddressX = bClampS ? TA_Clamp : TA_Wrap;
            Tex->AddressY = bClampT ? TA_Clamp : TA_Wrap;

            FTexturePlatformData *PD = Tex->GetPlatformData();
            if (PD->Mips.IsEmpty())
            {
                FTexture2DMipMap *Mip0 = new FTexture2DMipMap();
                Mip0->SizeX = W;
                Mip0->SizeY = H;
                PD->Mips.Add(Mip0);
            }
            {
                FTexture2DMipMap &Mip0 = PD->Mips[0];
                Mip0.SizeX = W;
                Mip0.SizeY = H;
                const int64 Bytes0 = int64(W) * int64(H) * 4;
                Mip0.BulkData.Lock(LOCK_READ_WRITE);
                void *Dst0 = Mip0.BulkData.Realloc(Bytes0);
                FMemory::Memcpy(Dst0, RawBGRA.GetData(), Bytes0);
                Mip0.BulkData.Unlock();
            }

            // Generate box-filtered mipmaps down to 1x1 so distant stone/marble never shimmers.
            TArray<uint8> PrevMip;
            PrevMip.Append(RawBGRA.GetData(), W * H * 4);
            int32 PrevW = W;
            int32 PrevH = H;
            for (int32 MipLevel = 1; MipLevel < 12 && (PrevW > 1 || PrevH > 1); ++MipLevel)
            {
                const int32 CurW = FMath::Max(1, PrevW >> 1);
                const int32 CurH = FMath::Max(1, PrevH >> 1);
                TArray<uint8> CurMip;
                CurMip.SetNumUninitialized(CurW * CurH * 4);
                for (int32 Y = 0; Y < CurH; ++Y)
                {
                    const int32 Y0 = FMath::Min(PrevH - 1, Y * 2);
                    const int32 Y1 = FMath::Min(PrevH - 1, Y * 2 + 1);
                    for (int32 X = 0; X < CurW; ++X)
                    {
                        const int32 X0 = FMath::Min(PrevW - 1, X * 2);
                        const int32 X1 = FMath::Min(PrevW - 1, X * 2 + 1);
                        const int32 Idx[4] = {
                            (Y0 * PrevW + X0) * 4,
                            (Y0 * PrevW + X1) * 4,
                            (Y1 * PrevW + X0) * 4,
                            (Y1 * PrevW + X1) * 4
                        };
                        const int32 DstIdx = (Y * CurW + X) * 4;
                        if (bNormal)
                        {
                            float NX = 0.f, NY = 0.f, NZ = 0.f;
                            for (int32 K = 0; K < 4; ++K)
                            {
                                NX += (float(PrevMip[Idx[K] + 2]) / 127.5f) - 1.f;
                                NY += (float(PrevMip[Idx[K] + 1]) / 127.5f) - 1.f;
                                NZ += (float(PrevMip[Idx[K] + 0]) / 127.5f) - 1.f;
                            }
                            const float Len = FMath::Sqrt(NX * NX + NY * NY + NZ * NZ);
                            if (Len > 1e-5f) { NX /= Len; NY /= Len; NZ /= Len; }
                            else { NX = 0.f; NY = 0.f; NZ = 1.f; }
                            CurMip[DstIdx + 2] = uint8(FMath::Clamp(FMath::RoundToInt((NX * 0.5f + 0.5f) * 255.f), 0, 255));
                            CurMip[DstIdx + 1] = uint8(FMath::Clamp(FMath::RoundToInt((NY * 0.5f + 0.5f) * 255.f), 0, 255));
                            CurMip[DstIdx + 0] = uint8(FMath::Clamp(FMath::RoundToInt((NZ * 0.5f + 0.5f) * 255.f), 0, 255));
                            CurMip[DstIdx + 3] = 255;
                        }
                        else
                        {
                            for (int32 C = 0; C < 4; ++C)
                            {
                                const int32 Sum = PrevMip[Idx[0] + C] + PrevMip[Idx[1] + C]
                                    + PrevMip[Idx[2] + C] + PrevMip[Idx[3] + C];
                                CurMip[DstIdx + C] = uint8((Sum + 2) >> 2);
                            }
                        }
                    }
                }
                FTexture2DMipMap *NewMip = new FTexture2DMipMap();
                NewMip->SizeX = CurW;
                NewMip->SizeY = CurH;
                NewMip->BulkData.Lock(LOCK_READ_WRITE);
                void *DstM = NewMip->BulkData.Realloc(CurMip.Num());
                FMemory::Memcpy(DstM, CurMip.GetData(), CurMip.Num());
                NewMip->BulkData.Unlock();
                PD->Mips.Add(NewMip);
                PrevMip = MoveTemp(CurMip);
                PrevW = CurW;
                PrevH = CurH;
            }
            Tex->UpdateResource();
            Assets.Textures.Add(Tex);
            DecodedTexCache.Add(CacheKey, Tex);
            return Tex;
        };

        struct FGlTfParamMap
        {
            FName BaseColorTex, NormalTex, MRTex, OccTex, EmissiveTex;
            FName MetallicScalar, RoughnessScalar, NormalScaleScalar, OccStrengthScalar, AlphaCutoffScalar;
            FName BaseColorVec, EmissiveVec, BaseColorTilingVec;
        };
        static TMap<FString, FGlTfParamMap> CachedParamMaps;
        auto GetParamMap = [&](UMaterialInterface *Parent) -> const FGlTfParamMap &
        {
            const FString Key = Parent->GetPathName();
            if (const FGlTfParamMap *Existing = CachedParamMaps.Find(Key))
                return *Existing;
            FGlTfParamMap Map;
            TArray<FMaterialParameterInfo> TexInfos, ScalInfos, VecInfos;
            TArray<FGuid> Ids;
            Parent->GetAllTextureParameterInfo(TexInfos, Ids);
            Parent->GetAllScalarParameterInfo(ScalInfos, Ids);
            Parent->GetAllVectorParameterInfo(VecInfos, Ids);
            auto PickTex = [&](const TCHAR *Exact, std::initializer_list<const TCHAR *> Alts) -> FName {
                for (const auto &I : TexInfos)
                    if (I.Name.ToString().Equals(Exact, ESearchCase::IgnoreCase))
                        return I.Name;
                for (const auto &I : TexInfos)
                {
                    const FString Low = I.Name.ToString().ToLower();
                    for (const TCHAR *Alt : Alts)
                        if (Low.Contains(Alt))
                            return I.Name;
                }
                return FName(Exact);
            };
            auto PickScalar = [&](const TCHAR *Exact, const TCHAR *Alt) -> FName {
                for (const auto &I : ScalInfos)
                    if (I.Name.ToString().Equals(Exact, ESearchCase::IgnoreCase))
                        return I.Name;
                if (Alt)
                    for (const auto &I : ScalInfos)
                        if (I.Name.ToString().Equals(Alt, ESearchCase::IgnoreCase))
                            return I.Name;
                return FName(Exact);
            };
            auto PickVec = [&](const TCHAR *Exact, const TCHAR *Alt) -> FName {
                for (const auto &I : VecInfos)
                    if (I.Name.ToString().Equals(Exact, ESearchCase::IgnoreCase))
                        return I.Name;
                if (Alt)
                    for (const auto &I : VecInfos)
                        if (I.Name.ToString().Equals(Alt, ESearchCase::IgnoreCase))
                            return I.Name;
                return FName(Exact);
            };
            Map.BaseColorTex = PickTex(TEXT("BaseColorTexture"), {TEXT("basecolor"), TEXT("albedo"), TEXT("diffuse")});
            Map.NormalTex = PickTex(TEXT("NormalTexture"), {TEXT("normal")});
            Map.MRTex = PickTex(TEXT("MetallicRoughnessTexture"), {TEXT("metallicroughness"), TEXT("roughnessmetallic")});
            Map.OccTex = PickTex(TEXT("OcclusionTexture"), {TEXT("occlusion")});
            Map.EmissiveTex = PickTex(TEXT("EmissiveTexture"), {TEXT("emissive")});
            Map.MetallicScalar = PickScalar(TEXT("MetallicFactor"), TEXT("Metallic"));
            Map.RoughnessScalar = PickScalar(TEXT("RoughnessFactor"), TEXT("Roughness"));
            Map.NormalScaleScalar = PickScalar(TEXT("NormalScale"), nullptr);
            Map.OccStrengthScalar = PickScalar(TEXT("OcclusionStrength"), nullptr);
            Map.AlphaCutoffScalar = PickScalar(TEXT("AlphaCutoff"), nullptr);
            Map.BaseColorVec = PickVec(TEXT("BaseColorFactor"), TEXT("BaseColor"));
            Map.EmissiveVec = PickVec(TEXT("EmissiveFactor"), TEXT("EmissiveColor"));
            for (const auto &I : VecInfos)
            {
                const FString Low = I.Name.ToString().ToLower();
                if (Low.Contains(TEXT("basecolor")) && (Low.Contains(TEXT("tiling")) || Low.Contains(TEXT("transform")) || Low.Contains(TEXT("scale"))))
                {
                    Map.BaseColorTilingVec = I.Name;
                    break;
                }
            }
            if (CachedParamMaps.IsEmpty())
            {
                FString TexNames, ScalNames, VecNames;
                for (const auto &I : TexInfos) TexNames += (TexNames.IsEmpty() ? TEXT("") : TEXT(",")) + I.Name.ToString();
                for (const auto &I : ScalInfos) ScalNames += (ScalNames.IsEmpty() ? TEXT("") : TEXT(",")) + I.Name.ToString();
                for (const auto &I : VecInfos) VecNames += (VecNames.IsEmpty() ? TEXT("") : TEXT(",")) + I.Name.ToString();
                std::fprintf(stderr, "TemplePack: Parent %s params tex=[%s] scalar=[%s] vec=[%s]\n",
                    TCHAR_TO_UTF8(*Key), TCHAR_TO_UTF8(*TexNames), TCHAR_TO_UTF8(*ScalNames), TCHAR_TO_UTF8(*VecNames));
                std::fflush(stderr);
            }
            return CachedParamMaps.Add(Key, Map);
        };

        TMap<FString, UMaterialInterface *> TempleParents;
        auto PickParentMaterial = [&](const FTempleGlbMaterial &GM) -> UMaterialInterface *
        {
            const bool bBlend = GM.AlphaMode == TEXT("BLEND");
            const bool bMask = GM.AlphaMode == TEXT("MASK");
            if (!GM.bUnlit)
            {
                FString Name = bBlend ? TEXT("M_Temple_TRANSLUCENT") : bMask ? TEXT("M_Temple_MASKED") : TEXT("M_Temple_OPAQUE");
                if (GM.bDoubleSided) Name += TEXT("_DS");
                if (!TempleParents.Contains(Name))
                {
                    const FString Asset = FString::Printf(TEXT("/Game/TempleMaterials/%s.%s"), *Name, *Name);
                    TempleParents.Add(Name, LoadObject<UMaterialInterface>(nullptr, *Asset, nullptr, LOAD_NoWarn));
                }
                if (auto *Parent = TempleParents.FindRef(Name)) return Parent;
            }
            // Standalone plugin projects without the generated hosts retain Interchange parents.
            const TCHAR *ObjPath = nullptr;
            if (GM.bUnlit)
            {
                if (bBlend)
                    ObjPath = GM.bDoubleSided
                        ? TEXT("/InterchangeAssets/gltf/MaterialInstances/MI_Unlit_Blend_DS.MI_Unlit_Blend_DS")
                        : TEXT("/InterchangeAssets/gltf/MaterialInstances/MI_Unlit_Blend.MI_Unlit_Blend");
                else if (bMask)
                    ObjPath = GM.bDoubleSided
                        ? TEXT("/InterchangeAssets/gltf/MaterialInstances/MI_Unlit_Mask_DS.MI_Unlit_Mask_DS")
                        : TEXT("/InterchangeAssets/gltf/MaterialInstances/MI_Unlit_Mask.MI_Unlit_Mask");
                else
                    ObjPath = GM.bDoubleSided
                        ? TEXT("/InterchangeAssets/gltf/MaterialInstances/MI_Unlit_Opaque_DS.MI_Unlit_Opaque_DS")
                        : TEXT("/InterchangeAssets/gltf/M_Unlit.M_Unlit");
            }
            else if (bBlend)
            {
                ObjPath = GM.bDoubleSided
                    ? TEXT("/InterchangeAssets/gltf/MaterialInstances/MI_Default_Blend_DS.MI_Default_Blend_DS")
                    : TEXT("/InterchangeAssets/gltf/MaterialInstances/MI_Default_Blend.MI_Default_Blend");
            }
            else if (bMask)
            {
                ObjPath = GM.bDoubleSided
                    ? TEXT("/InterchangeAssets/gltf/MaterialInstances/MI_Default_Mask_DS.MI_Default_Mask_DS")
                    : TEXT("/InterchangeAssets/gltf/MaterialInstances/MI_Default_Mask.MI_Default_Mask");
            }
            else
            {
                ObjPath = GM.bDoubleSided
                    ? TEXT("/InterchangeAssets/gltf/MaterialInstances/MI_Default_Opaque_DS.MI_Default_Opaque_DS")
                    : TEXT("/InterchangeAssets/gltf/M_Default.M_Default");
            }
            UMaterialInterface *Loaded = LoadObject<UMaterialInterface>(nullptr, ObjPath);
            if (!Loaded)
                Loaded = LoadObject<UMaterialInterface>(nullptr, TEXT("/InterchangeAssets/gltf/M_Default.M_Default"));
            return Loaded;
        };

        TMap<UMaterialInterface *, UMaterialInstanceDynamic *> MidCache;
        TArray<USceneComponent *> Nodes;
        for (auto &N : File->Nodes)
        {
            auto C = Part<USceneComponent>(Ticket->GetOwner(), Ticket.Get());
            Nodes.Add(C);
            if (!N.Name.IsEmpty())
                C->ComponentTags.Add(FName(*N.Name));
            if (N.Mesh >= 0)
            {
                UStaticMesh *SM = Meshes.FindRef(N.Mesh);
                if (!SM)
                    continue;
                UStaticMeshComponent *M = nullptr;
                if (!N.Instances.IsEmpty())
                {
                    auto ISM = Part<UInstancedStaticMeshComponent>(Ticket->GetOwner(), C);
                    ISM->SetCollisionEnabled(ECollisionEnabled::NoCollision);
                    ISM->SetStaticMesh(SM);
                    ISM->SetCanEverAffectNavigation(false);
                    if (!N.InstanceColors.IsEmpty()) ISM->SetNumCustomDataFloats(3);
                    ISM->AddInstances(N.Instances, false);
                    for (int32 I = 0; I < N.InstanceColors.Num(); ++I)
                    {
                        const FLinearColor &Color = N.InstanceColors[I];
                        ISM->SetCustomDataValue(I, 0, Color.R, false);
                        ISM->SetCustomDataValue(I, 1, Color.G, false);
                        ISM->SetCustomDataValue(I, 2, Color.B, false);
                    }
                    if (!N.InstanceColors.IsEmpty()) ISM->MarkRenderStateDirty();
                    M = ISM;
                }
                else
                {
                    M = Part<UStaticMeshComponent>(Ticket->GetOwner(), C);
                    M->SetCollisionEnabled(ECollisionEnabled::NoCollision);
                    M->SetStaticMesh(SM);
                    M->SetCanEverAffectNavigation(false);
                }

                TArray<FString> SlotNames;
                const int32 NumSlots = M->GetNumMaterials();
                SlotNames.SetNum(NumSlots);
                if (File->MeshMaterials.IsValidIndex(N.Mesh))
                {
                    const TArray<int32> &MeshMats = File->MeshMaterials[N.Mesh];
                    for (int32 Slot = 0; Slot < NumSlots; ++Slot)
                    {
                        if (!MeshMats.IsValidIndex(Slot))
                            continue;
                        const int32 GlbMatIdx = MeshMats[Slot];
                        if (!File->Materials.IsValidIndex(GlbMatIdx))
                            continue;
                        const FTempleGlbMaterial &GM = File->Materials[GlbMatIdx];
                        SlotNames[Slot] = GM.Name;
                        const FTemplePrimitive &Prim = File->Primitives[N.Mesh][Slot];
                        // Classify per primitive. A water gate, coping, basin or the
                        // crimson channel bed must keep its own material.
                        const FString Name = N.Name.ToLower();
                        if ((Prim.bShore && GM.AlphaMode == TEXT("BLEND")) ||
                            GM.Name == TEXT("Flowing Gihon") || GM.Name == TEXT("city-spring-water") ||
                            Name.EndsWith(TEXT("-water")) || Name.StartsWith(TEXT("water:")) ||
                            (GM.AlphaMode == TEXT("BLEND") && GM.Name.Contains(TEXT("water"))))
                        {
                            const TCHAR *Flow = Name.Contains(TEXT("falling")) ? TEXT("Fall")
                                : GM.Name == TEXT("Flowing Gihon") ? TEXT("Path")
                                : Name.Contains(TEXT("river")) || Name.Contains(TEXT("stream")) ? TEXT("River")
                                : Name.Contains(TEXT("amah")) || Name.Contains(TEXT("aqueduct")) ? TEXT("Channel")
                                : Name.Contains(TEXT("shiloach")) ? TEXT("Shiloach")
                                : Name.Contains(TEXT("kiyor")) || Name == TEXT("era-surface") ? TEXT("Basin")
                                : TEXT("Pool");
                            M->ComponentTags.Add(FName(*FString::Printf(TEXT("Water%d_%s"), Slot, Flow)));
                        }
                        // Hydrate every primitive. Texture imports on unrelated meshes
                        // say nothing about this slot's factors, colours or data maps.
                        const int64 Key = int64(GlbMatIdx)*16 + 8*int(Prim.bAlpha) + int(Prim.bColor) +
                            2*int(Prim.bDye) + 4*int(!N.InstanceColors.IsEmpty());
                        if (UMaterialInstanceDynamic **CachedMid = HydratedMatCache.Find(Key))
                        {
                            M->SetMaterial(Slot, *CachedMid);
                            continue;
                        }
                        UMaterialInterface *ParentMat = PickParentMaterial(GM);
                        if (!ParentMat)
                            continue;
                        UMaterialInstanceDynamic *MID = UMaterialInstanceDynamic::Create(ParentMat, Self);
                        if (!MID)
                            continue;
                        const FGlTfParamMap &PM = GetParamMap(ParentMat);
                        if (UTexture2D *BaseTex = DecodeGlbTexture(GM.BaseColorImage, 0, GM.BaseClampS, GM.BaseClampT))
                            MID->SetTextureParameterValue(PM.BaseColorTex, BaseTex);
                        else if (Self->NeutralWhiteSrgbTex)
                            MID->SetTextureParameterValue(PM.BaseColorTex, Self->NeutralWhiteSrgbTex);
                        if (UTexture2D *NormTex = DecodeGlbTexture(GM.NormalImage, 2, GM.NormalClampS, GM.NormalClampT))
                            MID->SetTextureParameterValue(PM.NormalTex, NormTex);
                        else if (Self->NeutralFlatNormalTex)
                            MID->SetTextureParameterValue(PM.NormalTex, Self->NeutralFlatNormalTex);
                        if (UTexture2D *MRTex = DecodeGlbTexture(GM.MetallicRoughnessImage, 1, GM.MRClampS, GM.MRClampT))
                            MID->SetTextureParameterValue(PM.MRTex, MRTex);
                        else if (Self->NeutralWhiteLinearTex)
                            MID->SetTextureParameterValue(PM.MRTex, Self->NeutralWhiteLinearTex);
                        if (UTexture2D *OccTex = DecodeGlbTexture(GM.OcclusionImage, 1, GM.OccClampS, GM.OccClampT))
                            MID->SetTextureParameterValue(PM.OccTex, OccTex);
                        else if (Self->NeutralWhiteLinearTex)
                            MID->SetTextureParameterValue(PM.OccTex, Self->NeutralWhiteLinearTex);
                        if (UTexture2D *EmTex = DecodeGlbTexture(GM.EmissiveImage, 0, GM.EmissiveClampS, GM.EmissiveClampT))
                            MID->SetTextureParameterValue(PM.EmissiveTex, EmTex);
                        else if (Self->NeutralWhiteSrgbTex)
                            MID->SetTextureParameterValue(PM.EmissiveTex, Self->NeutralWhiteSrgbTex);

                        MID->SetVectorParameterValue(PM.BaseColorVec, GM.BaseColorFactor);
                        MID->SetScalarParameterValue(TEXT("Opacity"), GM.BaseColorFactor.A);
                        MID->SetScalarParameterValue(TEXT("HasVertexColor"), Prim.bColor ? 1.f : 0.f);
                        MID->SetScalarParameterValue(TEXT("HasVertexAlpha"), Prim.bAlpha && !Prim.bDye ? 1.f : 0.f);
                        MID->SetScalarParameterValue(TEXT("HasInstanceTint"), N.InstanceColors.IsEmpty() ? 0.f : 1.f);
                        MID->SetScalarParameterValue(TEXT("UseDyeMask"), Prim.bDye ? 1.f : 0.f);
                        MID->SetScalarParameterValue(TEXT("Roof"), GM.Name == TEXT("modern-aerial-roofs") ? 1.f : 0.f);
                        MID->SetScalarParameterValue(TEXT("Paving"), GM.Name.Contains(TEXT("courtyardPavement")) ? 1.f : 0.f);
                        MID->SetScalarParameterValue(TEXT("bUseBaseColorTexture"), GM.BaseColorImage != INDEX_NONE ? 1.f : 0.f);
                        MID->SetVectorParameterValue(PM.EmissiveVec, GM.EmissiveFactor);
                        MID->SetScalarParameterValue(PM.MetallicScalar, GM.MetallicFactor);
                        MID->SetScalarParameterValue(PM.RoughnessScalar, GM.RoughnessFactor);
                        MID->SetScalarParameterValue(PM.NormalScaleScalar, GM.NormalScale);
                        MID->SetScalarParameterValue(PM.OccStrengthScalar, GM.OcclusionStrength);
                        if (GM.AlphaMode == TEXT("MASK"))
                            MID->SetScalarParameterValue(PM.AlphaCutoffScalar, GM.AlphaCutoff);
                        auto SetUV = [&](const FString &Map, const TempleRendering::UvTransform &UV) {
                            MID->SetVectorParameterValue(FName(*(Map + TEXT("U"))), FLinearColor(UV.u[0], UV.u[1], UV.u[2]));
                            MID->SetVectorParameterValue(FName(*(Map + TEXT("V"))), FLinearColor(UV.v[0], UV.v[1], UV.v[2]));
                            MID->SetScalarParameterValue(FName(*(Map + TEXT("UVIndex"))), UV.channel == 1 ? 1.f : 0.f);
                        };
                        SetUV(TEXT("BaseColor"), GM.BaseUv);
                        SetUV(TEXT("Normal"), GM.NormalUv);
                        SetUV(TEXT("MetallicRoughness"), GM.MRUv);
                        SetUV(TEXT("Occlusion"), GM.OccUv);
                        SetUV(TEXT("Emissive"), GM.EmissiveUv);
                        if (!PM.BaseColorTilingVec.IsNone())
                            MID->SetVectorParameterValue(PM.BaseColorTilingVec,
                                FLinearColor(GM.BaseUv.u[0], GM.BaseUv.v[1], GM.BaseUv.u[2], GM.BaseUv.v[2]));
                        // Set standard parameter aliases too so both M_Default and MI_Default_* pick them up.
                        MID->SetScalarParameterValue(TEXT("Metallic"), GM.MetallicFactor);
                        MID->SetScalarParameterValue(TEXT("Roughness"), GM.RoughnessFactor);
                        Assets.Materials.Add(MID);
                        HydratedMatCache.Add(Key, MID);
                        M->SetMaterial(Slot, MID);
                        ++HydratedCount;
                    }
                }
                TuneCharacterMeshMaterials(M, N.Name, SlotNames, MidCache);
                TuneSanctuaryFloorAndWetStone(M, N.Name, SlotNames, MidCache);
                TuneTempleArchitectureMaterials(M, N.Name, SlotNames, MidCache);
            }
        }
        File->RawImages.Empty();
        if (HydratedCount > 0 || Assets.Textures.Num() > 0)
        {
            std::fprintf(stderr, "TemplePack: Hydrated %s (mats=%d, decodedTex=%d, interchangeTex=%d)\n",
                TCHAR_TO_UTF8(*Path), HydratedCount, Assets.Textures.Num(), TexCount);
            std::fflush(stderr);
        }
        for (int I = 0; I < Nodes.Num(); ++I)
        {
            auto C = Nodes[I];
            auto &N = File->Nodes[I];
            if (N.Parent >= 0)
                C->AttachToComponent(Nodes[N.Parent], FAttachmentTransformRules::KeepRelativeTransform);
            C->SetRelativeTransform(N.Local);
            Self->Originals.Add(C, N.Local);
        }
        if (Ticket->IsAttachedTo(Self->TempleRoot))
        {
            // Reparent survey nodes using their unscaled transform without moving
            // the visible era even temporarily.
            for (int I = 0; I < Nodes.Num(); ++I)
                if (Self->Pack.Assembly.UnscaledNodes.Contains(File->Nodes[I].Name))
                {
                    auto &Survey = Self->SurveyLayers.FindOrAdd(Path);
                    if (!Survey.IsValid())
                        Survey = Part<USceneComponent>(Ticket->GetOwner(), Self->GetRootComponent());
                    auto Local = Nodes[I]->GetComponentTransform().GetRelativeTransform(Ticket->GetComponentTransform());
                    Nodes[I]->AttachToComponent(Survey.Get(), FAttachmentTransformRules::KeepRelativeTransform);
                    Nodes[I]->SetRelativeTransform(Local);
                }

        }
        Self->Pending.Remove(Path);
        if (Ticket->IsAttachedTo(Self->InspectionRoot))
        {
            Ticket->GetOwner()->SetActorHiddenInGame(false);
            if (IsValid(Self->Effects.Get()))
                Self->Effects->BindWater(Ticket.Get());
            if (auto Key = Self->Pack.KliCameras.Find(Self->InspectedKli))
                if (auto Pawn = Cast<ATempleExplorerPawn>(UGameplayStatics::GetPlayerPawn(Self, 0)))
                {
                    auto Transform = Self->InspectionRoot->GetComponentTransform();
                    Pawn->FlyTo(Transform.TransformPosition(GltfMetersToUnrealCm(Key->Position)),
                                Transform.TransformPosition(GltfMetersToUnrealCm(Key->Target)), Key->Fov, 1.2);
                }
            Self->OnLayersChanged.Broadcast();
        }
        else
            Self->CommitLayers();
        Self->PumpImportQueue();
    });
}
void ATemplePackLoader::ResetNodes()
{
    TArray<USceneComponent *> Hidden;
    auto Era = FindModel(Pack.Manifest.Eras, ActiveEra);
    auto Layer = Era ? MountedLayers.FindRef(Era->Path).Get() : nullptr;
    TSet<FString> Names;
    TArray<USceneComponent *> Turn;
    TSet<AActor *> VariantActors;
    for (const auto &Path : Wanted)
        if (Path.StartsWith(TEXT("models/shittos/")))
            if (auto Variant = MountedLayers.FindRef(Path).Get())
                VariantActors.Add(Variant->GetOwner());
    const FString Orientation = Options.FindRef(TEXT("vesselOrientation"));
    const bool Lamp = Orientation == "east_west";
    const bool Third = ActiveEra == "bayis_shlishi";
    const bool Tent = ActiveEra == "mishkan" || ActiveEra == "shiloh";
    for (auto &P : Originals)
        if (auto C = P.Key.Get())
            if (Layer && C->IsAttachedTo(Layer) && !C->ComponentTags.IsEmpty())
                Names.Add(C->ComponentTags[0].ToString());
    for (auto &P : Originals)
        if (auto C = P.Key.Get())
        {

            if (!Layer)
                continue;
            const bool Base = C->IsAttachedTo(Layer);
            if (!Base && !VariantActors.Contains(C->GetOwner()))
                continue;
            C->SetRelativeTransform(P.Value);
            C->SetVisibility(true);
            if (C->ComponentTags.IsEmpty())
                continue;
            FString Id = C->ComponentTags[0].ToString();

            if (bCutaway && (Id.Contains(TEXT("sanctuary-roof")) || Id == "devir_20" ||
                              Id.Contains(TEXT("upper-story")) || Id.Contains(TEXT("aliyah"))))
                Hidden.Add(C);
            if (Id == "Olivewood cheruv" && ActiveEra == "bayis_shlishi" &&
                Options.FindRef(TEXT("thirdTempleCheruvim")) == "omitted")
                Hidden.Add(C);
            if (Id == "inner_east_straight_steps" && ActiveEra == "bayis_shlishi" &&
                Options.FindRef(TEXT("ezrasNashim")) == "included")
                Hidden.Add(C);
            if (ActiveEra != "bayis_rishon")
            {
                if (Lamp && (Id == "menorah_straight" || Id == "menorah_curved" ||
                    Id == "copy: Menorah" || Id == "lamps" || Id == TEXT("Even HaMa\u2019alos") ||
                    Id == TEXT("copy: Even HaMa\u2019alos") || Id == "lights"))
                    Turn.Add(C);
                if (Orientation == "north_south" && (Id == "copy: Shulchan" || Id == "bread" ||
                    (Third && (Id == "Shulchan" || Id == "Senifim" || Id == "Kanim" ||
                               Id == "Lechem HaPanim" || Id == "Bazichei Levonah"))))
                    Turn.Add(C);
            }
            if (!Base)
                continue;
            // Older packs omit some alternatives. Keep the default visible in that case.
            auto Pair = [&](const TCHAR *Key, const TCHAR *Value, const TCHAR *A, const TCHAR *B) {
                if ((Id == A || Id == B) && Names.Contains(A) && Names.Contains(B) &&
                    ((Id == A) != (Options.FindRef(Key) == Value)))
                    Hidden.Add(C);
            };
            Pair(TEXT("heichalDoors"), TEXT("tanna_kamma"), TEXT("heichal-doors-tanna-kamma"), TEXT("heichal-doors-rabbi-yehudah"));
            Pair(TEXT("lionFootprint"), TEXT("stepped"), TEXT("sheni-lion-stepped"), TEXT("sheni-lion-rambam-taper"));
            Pair(TEXT("sheniChambersOrder"), TEXT("middos"), TEXT("sheni-chambers-middos"), TEXT("sheni-chambers-rambam"));
            Pair(TEXT("ulamRovadin"), TEXT("stair_landings"), TEXT("sheni-ulam-landings"), TEXT("sheni-ulam-wall-bands"));
            if (Id == "sheni-pishpesh-wall-walk" && Options.FindRef(TEXT("heichalDoors")) != "rabbi_yehudah")
                Hidden.Add(C);
            for (auto Rule : ActiveRules)
            {
                if (Rule->HideNodes.Contains(Id))
                    Hidden.Add(C);
                for (auto &Move : Rule->NodeTransformsAmos)
                    if (Id == Move.Node)
                    {
                        if (Move.bHasPosition)
                            C->SetRelativeLocation(
                                GltfMetersToUnrealCm(Move.Position * Pack.Assembly.BaseAmahMeters));
                        C->SetRelativeRotation(C->GetRelativeRotation().Quaternion() *
                                               FQuat(FVector::UpVector, -Move.RotationYDeltaRadians));
                    }
            }
        }
    // Rotate whole assemblies, including their flame anchors, about the vessel
    // rather than the origin of a GLB or its material batches.
    const FVector Pivot = WorldAmos(FVector(Tent ? -112. : Third ? -99. : -100., 0.,
        (Tent ? 2.5 : 7.5) * (Lamp ? 1. : -1.)));
    const FQuat Rotation(TempleRoot->GetUpVector(), (Lamp ? -1. : 1.) * UE_DOUBLE_PI * .5);
    for (auto C : Turn)
    {
        if (Turn.ContainsByPredicate([C](auto Parent) { return C != Parent && C->IsAttachedTo(Parent); }))
            continue;
        C->SetWorldLocationAndRotation(Pivot + Rotation.RotateVector(C->GetComponentLocation() - Pivot),
                                       Rotation * C->GetComponentQuat());
    }
    for (const auto &Path : Wanted)
        if (auto C = MountedLayers.FindRef(Path).Get())
            C->SetVisibility(true, true);
    for (auto C : Hidden)
        C->SetVisibility(false, true);
}
void ATemplePackLoader::DiscoverVfxAnchors()
{
    Anchors.Reset();
    TArray<USceneComponent *> All;
    for (const auto &Path : Wanted)
        if (auto Layer = MountedLayers.FindRef(Path).Get())
        {
            TArray<USceneComponent *> LayerChildren;
            Layer->GetChildrenComponents(true, LayerChildren);
            All.Append(LayerChildren);
        }
    for (auto C : All)
        if (C->IsVisible())
            for (auto Tag : C->ComponentTags)
            {
                FString Id = Tag.ToString();
                if (Id == "vfx-altar-fire" || Id == "vfx-ketores" || Id.StartsWith(TEXT("vfx-menorah-lamp-")) ||
                    Id == "vfx-water-source")
                {
                    auto &A = Anchors.AddDefaulted_GetRef();
                    A.Id = Id;
                    A.Component = C;
                }
            }
}
bool ATemplePackLoader::TerrainFloor(const FVector &World, double &FloorZ) const
{
    for (const auto &Entry : LayerAssets)
    {
        if (!Entry.Value.Terrain) continue;
        const auto Layer = MountedLayers.FindRef(Entry.Key);
        if (!Layer.IsValid() || Layer->GetOwner()->IsHidden()) continue;
        const FTransform &Transform = Layer->GetComponentTransform();
        FVector Local = Transform.InverseTransformPosition(World);
        if (Entry.Value.Terrain->HeightAt(Local, Local.Z))
        {
            FloorZ = Transform.TransformPosition(Local).Z;
            return true;
        }
    }
    return false;
}

void ATemplePackLoader::ConfigureTempleAtmosphere()
{
    if (FindComponentByClass<USkyAtmosphereComponent>())
        return;
    Part<USkyAtmosphereComponent>(this, RootComponent);
    auto Sun = Part<UDirectionalLightComponent>(this, RootComponent);
    Sun->SetAtmosphereSunLight(true);
    Sun->SetWorldRotation(FRotator(-28, -35, 0));
    Sun->SetIntensity(TempleRendering::NoonLux * .8f);
    Sun->SetLightColor(FLinearColor(1.f, .84f, .68f));
    Sun->ContactShadowLength = 0.045f;
    Sun->ContactShadowCastingIntensity = 0.85f;
    auto Sky = Part<USkyLightComponent>(this, RootComponent);
    Sky->RecaptureSky();
}

void ATemplePackLoader::Notify()
{
    ++UiRevision;
    OnExperienceChanged.Broadcast();
}

FVector ATemplePackLoader::WorldAmos(FVector Amos) const
{
    return TempleRoot->GetComponentTransform().TransformPosition(GltfMetersToUnrealCm(Amos * Pack.Assembly.BaseAmahMeters));
}

FVector ATemplePackLoader::WorldToAmos(FVector WorldPoint) const
{
    const FVector LocalCm = TempleRoot->GetComponentTransform().InverseTransformPosition(WorldPoint);
    const double Scale = 100. * FMath::Max(Pack.Assembly.BaseAmahMeters, 0.01);
    return FVector(LocalCm.X / Scale, LocalCm.Z / Scale, LocalCm.Y / Scale);
}

FTempleText ATemplePackLoader::ZoneAt(FVector WorldPoint) const
{
    if (ActiveEra.IsEmpty())
        return {};
    const FVector Local = TempleRoot->GetComponentTransform().InverseTransformPosition(WorldPoint)
        / (100. * Pack.Assembly.BaseAmahMeters);
    const FVector2D P(Local.X, Local.Y);
    for (const auto &Plan : Pack.Plans)
    {
        if (Plan.Era != ActiveEra)
            continue;
        bool Match = true;
        for (const auto &Cond : Plan.When)
            if (AppliedOptions.Contains(Cond.Key) && AppliedOptions.FindRef(Cond.Key) != Cond.Value)
                Match = false;
        if (!Match)
            continue;
        for (int32 I = Plan.Areas.Num() - 1; I >= 0; --I)
        {
            const auto &Area = Plan.Areas[I];
            if (Area.bUnbounded || (P.X >= Area.Bounds.Min.X && P.X <= Area.Bounds.Max.X &&
                                    P.Y >= Area.Bounds.Min.Y && P.Y <= Area.Bounds.Max.Y))
                return Pack.Zones[Area.Zone].Title;
        }
        break;
    }
    bool Inside = false;
    for (int32 I = 0, J = Pack.City.Num() - 1; I < Pack.City.Num(); J = I++)
    {
        const auto &A = Pack.City[J], &B = Pack.City[I];
        if ((A.Y > P.Y) != (B.Y > P.Y) && P.X < A.X + (P.Y - A.Y) * (B.X - A.X) / (B.Y - A.Y))
            Inside = !Inside;
    }
    const int32 Index = Inside ? Pack.Jerusalem : Pack.Outside;
    return Pack.Zones.IsValidIndex(Index) ? Pack.Zones[Index].Title : FTempleText();
}

void ATemplePackLoader::TogglePanel()
{
    bPanelOpen = !bPanelOpen;
    Notify();
}

void ATemplePackLoader::ToggleCutaway()
{
    if (!RequestedEra.IsEmpty() || ActiveEra.IsEmpty())
        return;
    bCutaway = !bCutaway;
    if (bCutaway && !Program())
        if (auto Pawn = Cast<ATempleExplorerPawn>(UGameplayStatics::GetPlayerPawn(this, 0)))
        {
            const bool Tent = ActiveEra == "mishkan" || ActiveEra == "shiloh";
            const double Floor = ActiveEra.StartsWith(TEXT("bayis_sheni")) ? 22.08 :
                ActiveEra == "bayis_shlishi" ? 10.08 : ActiveEra == "mishkan" ? .04 : ActiveEra == "shiloh" ? .06 : .08;
            const FVector Eye = Tent ? FVector(-100, Floor + 40., 22) : FVector(-85, Floor + 95., 12);
            Pawn->FlyTo(WorldAmos(Eye), WorldAmos(FVector(-112, Floor + (Tent ? 3. : 2.), 0)), Tent ? 50. : 55., 1.3);
        }
    ResetNodes();
    UpdatePicking();
    Notify();
}

void ATemplePackLoader::UpdatePicking()
{
    for (const auto &Entry : MountedLayers)
    {
        if (!Entry.Value.IsValid())
            continue;
        auto Actor = Entry.Value->GetOwner();
        TInlineComponentArray<UStaticMeshComponent *> Meshes(Actor);
        for (auto M : Meshes)
        {
            const bool Pick = bRuler && !Actor->IsHidden() && M->IsVisible();
            M->SetCollisionResponseToAllChannels(ECR_Ignore);
            M->SetCollisionResponseToChannel(ECC_Visibility, ECR_Block);
            M->SetCollisionEnabled(Pick ? ECollisionEnabled::QueryOnly : ECollisionEnabled::NoCollision);
        }
    }
}

void ATemplePackLoader::ToggleRuler()
{
    bRuler = !bRuler;
    RulerPoints = 0;
    DistanceMeters = DistanceAmos = 0.;
    MeasureBar->SetVisibility(false);
    UpdatePicking();
    Notify();
}

void ATemplePackLoader::MeasurePoint(FVector Point)
{
    if (!bRuler || ActiveEra.IsEmpty() || Point.ContainsNaN())
        return;
    if (RulerPoints != 1)
    {
        RulerStart = Point;
        RulerPoints = 1;
        DistanceMeters = DistanceAmos = 0.;
        MeasureBar->SetVisibility(false);
    }
    else
    {
        RulerEnd = Point;
        RulerPoints = 2;
        const FVector Line = RulerEnd - RulerStart;
        DistanceMeters = Line.Size() / 100.;
        DistanceAmos = DistanceMeters / (CurrentAmahScale * Pack.Assembly.BaseAmahMeters);
        if (DistanceMeters <= UE_SMALL_NUMBER)
        {
            Notify();
            return;
        }
        MeasureBar->SetWorldLocationAndRotation((RulerStart + RulerEnd) * .5, FRotationMatrix::MakeFromZ(Line).Rotator());
        MeasureBar->SetWorldScale3D(FVector(.035, .035, DistanceMeters));
        auto Tint = Cast<UMaterialInstanceDynamic>(MeasureBar->GetMaterial(0));
        if (!Tint)
            Tint = MeasureBar->CreateDynamicMaterialInstance(0);
        if (Tint)
            Tint->SetVectorParameterValue(TEXT("Color"), FLinearColor(1.f, .57f, .09f));
        MeasureBar->SetVisibility(DistanceMeters > 0.);
    }
    Notify();
}

const FTempleProgram *ATemplePackLoader::Program() const
{
    return Pack.Programs.IsValidIndex(ProgramIndex) ? &Pack.Programs[ProgramIndex] : nullptr;
}
const FTempleSequenceStage *ATemplePackLoader::Step() const
{
    auto P = Program();
    return P && P->Steps.IsValidIndex(StepIndex) ? &P->Steps[StepIndex] : nullptr;
}
FTempleSequenceStage ATemplePackLoader::CurrentStep() const
{
    auto S = Step();
    return S ? *S : FTempleSequenceStage();
}

bool ATemplePackLoader::StartProgram(FString Mode, FString Id)
{
    if (ActiveEra.IsEmpty())
        return false;
    auto Index = Pack.Programs.IndexOfByPredicate([&](const auto &P) {
        return P.Id == Id && P.Mode == Mode && (P.Era == ActiveEra || P.Era == "all");
    });
    if (Index == INDEX_NONE)
        Index = Pack.Programs.IndexOfByPredicate([&](const auto &P) {
            return P.Id == Id && P.Mode == Mode && FindModel(Pack.Manifest.Eras, P.Era);
        });
    if (Index == INDEX_NONE || Pack.Programs[Index].Steps.IsEmpty())
        return false;
    for (const auto &S : Pack.Programs[Index].Steps)
        if (S.Era != "all" && !FindModel(Pack.Manifest.Eras, S.Era))
        {
            OnError.Broadcast(TEXT("Missing era for ") + Id + TEXT(" / ") + S.Era);
            return false;
        }
    StopProgram();
    if (!InspectedKli.IsEmpty())
        InspectKli(FString());
    ProgramIndex = Index;
    bPlaying = Mode != "play";
    bPanelOpen = false;
    return ShowStep(0);
}

void ATemplePackLoader::StopProgram()
{
    if (Program())
    {
        CancelPending();
        Options = AppliedOptions;
        if (auto Pawn = Cast<ATempleExplorerPawn>(UGameplayStatics::GetPlayerPawn(this, 0)))
            Pawn->StopFlight();
    }
    ProgramIndex = AnswerIndex = INDEX_NONE;
    StepIndex = 0;
    bPlaying = bCommentaries = false;
    Notify();
}

bool ATemplePackLoader::ShowStep(int32 Index)
{
    if (!Program() || !Program()->Steps.IsValidIndex(Index))
        return false;
    StepIndex = Index;
    AnswerIndex = INDEX_NONE;
    GlideIndex = 0;
    Elapsed = 0;
    const FString Era = Step()->Era;
    if (Era != "all" && Era != ActiveEra)
    {
        if (!RequestEra(Era))
            return false;
    }
    else
    {
        if (!RequestedEra.IsEmpty())
            CancelPending();
        FrameStep();
    }
    Notify();
    return true;
}

void ATemplePackLoader::FrameStep()
{
    auto S = Step();
    if (!S || !RequestedEra.IsEmpty())
        return;
    auto Pawn = Cast<ATempleExplorerPawn>(UGameplayStatics::GetPlayerPawn(this, 0));
    if (Pawn)
        Pawn->FlyTo(WorldAmos(S->PositionAmos), WorldAmos(S->TargetAmos), S->Fov, 1.15);
    if (auto Host = Cast<ATempleExperienceBootstrap>(UGameplayStatics::GetActorOfClass(
        this, ATempleExperienceBootstrap::StaticClass())))
    {
        if (Host->bSolarTimelapse)
            Host->SetTimelapse(false);
        const auto &Light = S->Lighting;
        Host->SetSolarHour(Light == "night" ? 21.f : Light == "twilight" ? 17.75f
            : Light == "tamid_morning" ? 7.f : Light == "tamid_afternoon" ? 15.f : 12.f);
    }
}

void ATemplePackLoader::TogglePlayback()
{
    if (!Step())
        return;
    if (!bPlaying && Step()->DurationSec > 0. && Elapsed >= Step()->DurationSec)
        ShowStep(0);
    bPlaying = !bPlaying;
    if (auto Pawn = Cast<ATempleExplorerPawn>(UGameplayStatics::GetPlayerPawn(this, 0)))
        Pawn->SetFlightPaused(!bPlaying);
    Notify();
}

void ATemplePackLoader::ToggleNotes()
{
    if (Program() && Program()->Mode == "story")
        bCommentaries = !bCommentaries;
    else
        bRealistic = !bRealistic;
    Notify();
}

bool ATemplePackLoader::Answer(int32 Index)
{
    auto S = Step();
    if (!S || !S->Answers.IsValidIndex(Index) || !RequestedEra.IsEmpty())
        return false;
    AnswerIndex = Index;
    Elapsed = 0.;
    const bool Correct = S->Answers[Index].bCorrect;
    Notify();
    return Correct;
}

bool ATemplePackLoader::Advance(int32 Direction)
{
    auto S = Step();
    if (!S || Direction == 0)
        return false;
    if (Direction > 0 && !S->Answers.IsEmpty() &&
        (!S->Answers.IsValidIndex(AnswerIndex) || !S->Answers[AnswerIndex].bCorrect))
        return false;
    return ShowStep(StepIndex + (Direction > 0 ? 1 : -1));
}

FTempleText ATemplePackLoader::StudyNote() const
{
    auto S = Step();
    if (!S)
        return {};
    if (Program()->Mode == "story" && bCommentaries)
    {
        if (auto Notes = Pack.Commentaries.Find(Program()->Id))
            return *Notes;
        for (const auto &Entry : Pack.Sources)
            if (!S->SourceId.IsEmpty() && Entry.Id == S->SourceId)
                return Entry.Reconciliation.En.IsEmpty() ? Entry.Summary : Entry.Reconciliation;
        return Program()->Badge;
    }
    if (Program()->Mode != "sequence")
        return S->Context;
    if (auto Note = (bRealistic ? Pack.RealisticNotes : Pack.ClassroomNotes).Find(S->Id))
        return *Note;
    if (!bRealistic)
        return S->Subtitle;
    return S->Citations.IsEmpty() ? S->Garment : S->Citations[0];
}

void ATemplePackLoader::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    auto S = Step();
    if (!S || !bPlaying || !RequestedEra.IsEmpty())
        return;
    Elapsed += DeltaSeconds;
    if (!S->Answers.IsEmpty())
    {
        if (Elapsed >= 4. && S->Answers.IsValidIndex(AnswerIndex) && S->Answers[AnswerIndex].bCorrect)
            if (!Advance(1))
                TogglePlayback();
        return;
    }
    if (S->Glide.IsValidIndex(GlideIndex + 1) && Elapsed >= S->Glide[GlideIndex].Time + 1.15)
    {
        const auto &Key = S->Glide[++GlideIndex];
        if (auto Pawn = Cast<ATempleExplorerPawn>(UGameplayStatics::GetPlayerPawn(this, 0)))
            Pawn->FlyTo(WorldAmos(Key.Position), WorldAmos(Key.Target), Key.Fov, FMath::Max(.1, Key.Time + 1.15 - Elapsed));
    }
    if (Elapsed >= S->DurationSec && !Advance(1))
    {
        bPlaying = false;
        Notify();
    }
}
