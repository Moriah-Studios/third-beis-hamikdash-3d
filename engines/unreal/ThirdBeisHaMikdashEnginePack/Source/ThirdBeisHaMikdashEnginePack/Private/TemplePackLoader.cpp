#include "TemplePackLoader.h"
#include "TempleGlb.h"
#include "Async/Async.h"
#include "Components/StaticMeshComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Engine/StaticMesh.h"
#include "InterchangeManager.h"
#include "Misc/Paths.h"
#include "UObject/Package.h"

namespace
{
template <class T> T *Part(ATemplePackLoader *Owner, USceneComponent *Parent)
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
} // namespace
ATemplePackLoader::ATemplePackLoader()
{
    SetRootComponent(CreateDefaultSubobject<USceneComponent>(TEXT("Pack")));
    TempleRoot = CreateDefaultSubobject<USceneComponent>(TEXT("TempleRoot"));
    TempleRoot->SetupAttachment(RootComponent);
    InspectionRoot = CreateDefaultSubobject<USceneComponent>(TEXT("InspectionRoot"));
    InspectionRoot->SetupAttachment(RootComponent);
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
    return true;
}
bool ATemplePackLoader::LoadEra(FString EraId)
{
    if (!FindModel(Pack.Manifest.Eras, EraId))
        return false;
    ActiveEra = EraId;
    Refresh();
    OnLayersChanged.Broadcast();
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
    Options.Add(ControlId, OptionId);
    Refresh();
    OnLayersChanged.Broadcast();
    return true;
}
bool ATemplePackLoader::ApplyAmahStandard(FString StandardId)
{
    auto S = Pack.Assembly.AmahStandards.Find(StandardId);
    if (!S)
        return false;
    Options.Add(TEXT("amahStandard"), StandardId);
    double Scale = S->Meters / Pack.Assembly.BaseAmahMeters;
    FVector Pivot = GltfMetersToUnrealCm(Pack.Assembly.ScalePivotMeters);
    TempleRoot->SetRelativeTransform(FTransform(FQuat::Identity, Pivot * (1. - Scale), FVector(Scale)));
    return true;
}
bool ATemplePackLoader::InspectKli(FString KliId)
{
    auto Model = FindModel(Pack.Manifest.Keilim, KliId);
    if (!KliId.IsEmpty() && !Model)
        return false;
    for (auto &Item : Pack.Manifest.Keilim)
        RemoveLayer(Item.Path);
    if (Model)
        Mount(Model->Path, InspectionRoot);
    return true;
}
void ATemplePackLoader::RemoveLayer(const FString &Path)
{
    auto Survey = SurveyLayers.FindRef(Path).Get();
    SurveyLayers.Remove(Path);
    auto Main = Layers.FindRef(Path).Get();
    Layers.Remove(Path);
    Pending.Remove(Path);
    for (auto Layer : {Main, Survey})
    {
        if (!Layer)
            continue;
        TArray<USceneComponent *> All;
        Layer->GetChildrenComponents(true, All);
        for (int I = All.Num() - 1; I >= 0; --I)
            if (IsValid(All[I]))
            {
                Originals.Remove(All[I]);
                All[I]->DestroyComponent();
            }
        Layer->DestroyComponent();
    }
}
void ATemplePackLoader::UnloadPack()
{
    TArray<FString> Paths;
    Layers.GetKeys(Paths);
    for (auto &Path : Paths)
        RemoveLayer(Path);
    Originals.Reset();
    Anchors.Reset();
    ActiveRules.Reset();
    ActiveEra.Empty();
    Options.Reset();
    Pack = FTempleData();
    Directory.Empty();
    TempleRoot->SetRelativeTransform(FTransform::Identity);
    RebuildColliders();
}
void ATemplePackLoader::EndPlay(const EEndPlayReason::Type Reason)
{
    UnloadPack();
    Super::EndPlay(Reason);
}
void ATemplePackLoader::Refresh()
{
    auto Era = FindModel(Pack.Manifest.Eras, ActiveEra);
    if (!Era)
        return;
    ActiveRules.Reset();
    TSet<FString> Wanted;
    Wanted.Add(Era->Path);
    for (auto &R : Pack.Assembly.Rules)
    {
        bool Match = true;
        for (auto &P : R.When)
            if ((P.Key == "eraId" ? ActiveEra : Options.FindRef(P.Key)) != P.Value)
            {
                Match = false;
                break;
            }
        if (Match)
        {
            ActiveRules.Add(&R);
            for (auto &Path : R.MountGlbs)
                Wanted.Add(Path);
        }
    }
    TArray<FString> Paths;
    Layers.GetKeys(Paths);
    for (auto &Path : Paths)
        if (!Wanted.Contains(Path) && !Path.StartsWith(TEXT("models/shared/")) &&
            !Path.StartsWith(TEXT("models/keilim/")))
            RemoveLayer(Path);
    for (auto &S : Pack.Assembly.SharedLayers)
    {
        bool Show = S.Eras.Contains(ActiveEra);
        if (Show)
            Mount(S.Path, RootComponent);
        if (auto L = Layers.FindRef(S.Path).Get())
            L->SetVisibility(Show, true);
    }
    for (auto &Path : Wanted)
        Mount(Path, TempleRoot);
    ResetNodes();
    RebuildColliders();
    DiscoverVfxAnchors();
}
void ATemplePackLoader::Mount(FString Path, USceneComponent *Parent)
{
    if (Layers.FindRef(Path).IsValid())
        return;
    auto Layer = Part<USceneComponent>(this, Parent);
    Layers.Add(Path, Layer);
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
            if (!Weak.IsValid() || !Ticket.IsValid() || Weak->Layers.FindRef(Path) != Ticket)
                return;
            if (!Failure.IsEmpty())
            {
                Weak->RemoveLayer(Path);
                Weak->OnError.Broadcast(Path + TEXT(" ") + Failure);
                return;
            }
            Weak->Import(Path, Ticket.Get(), File);
        });
    });
}
void ATemplePackLoader::Import(FString Path, USceneComponent *Layer, TSharedPtr<FTempleGlb> File)
{
    auto &Manager = UInterchangeManager::GetInterchangeManager();
    auto Source = UInterchangeManager::CreateSourceData(File->Temporary);
    FImportAssetParameters Params;
    Params.bIsAutomated = true;
    FString Destination = TEXT("/Game/TempleRuntime/") + FGuid::NewGuid().ToString();
    auto Result = Manager.ImportAssetAsync(Destination, Source, Params);
    TWeakObjectPtr<ATemplePackLoader> Weak(this);
    TWeakObjectPtr<USceneComponent> Ticket(Layer);
    Result->OnDone([Weak, Ticket, Path, File, Destination](auto &Done) {
        TMap<int32, UStaticMesh *> Meshes;
        for (UObject *Asset : Done.GetImportedObjects())
        {
            if (!IsValid(Asset) || !Asset->GetOutermost()->GetName().StartsWith(Destination))
                continue;
            Asset->ClearFlags(RF_Standalone);
            Asset->SetFlags(RF_Transient);
            if (auto Mesh = Cast<UStaticMesh>(Asset))
            {
                int32 At = Mesh->GetName().Find(TEXT("TBMesh"));
                if (At >= 0)
                    Meshes.Add(FCString::Atoi(*Mesh->GetName().Mid(At + 6, 8)), Mesh);
                else if (File->MeshCount == 1)
                    Meshes.Add(0, Mesh);
            }
        }
        if (!Weak.IsValid() || !Ticket.IsValid() || Weak->Layers.FindRef(Path) != Ticket)
            return;
        auto Owner = Weak.Get();
#if WITH_EDITOR
        if (Owner->bEnableNaniteOnImportedMeshes)
            for (auto& Entry : Meshes)
            {
                UStaticMesh* Mesh = Entry.Value;
                if (Mesh->GetNumSourceModels() && Mesh->IsMeshDescriptionValid(0) && !Mesh->NaniteSettings.bEnabled)
                {
                    Mesh->NaniteSettings.bEnabled = true;
                    Mesh->Build(false);
                }
            }
#endif
        if (Meshes.Num() != File->MeshCount)
        {
            Owner->RemoveLayer(Path);
            Owner->OnError.Broadcast(TEXT("Interchange mesh mapping failed for ") + Path);
            return;
        }
        TArray<USceneComponent *> Nodes;
        for (auto &N : File->Nodes)
        {
            auto C = Part<USceneComponent>(Owner, Ticket.Get());
            Nodes.Add(C);
            if (!N.Name.IsEmpty())
                C->ComponentTags.Add(FName(*N.Name));
            if (N.Mesh >= 0)
            {
                auto M = Part<UStaticMeshComponent>(Owner, C);
                M->SetCollisionEnabled(ECollisionEnabled::NoCollision);
                M->SetStaticMesh(Meshes.FindRef(N.Mesh));
            }
        }
        for (int I = 0; I < Nodes.Num(); ++I)
        {
            auto C = Nodes[I];
            auto &N = File->Nodes[I];
            if (N.Parent >= 0)
                C->AttachToComponent(Nodes[N.Parent], FAttachmentTransformRules::KeepRelativeTransform);
            C->SetRelativeTransform(N.Local);
            Owner->Originals.Add(C, N.Local);
        }
        if (Ticket->IsAttachedTo(Owner->TempleRoot))
        {
            auto Transform = Owner->TempleRoot->GetRelativeTransform();
            Owner->TempleRoot->SetRelativeTransform(FTransform::Identity);
            for (int I = 0; I < Nodes.Num(); ++I)
                if (Owner->Pack.Assembly.UnscaledNodes.Contains(File->Nodes[I].Name))
                {
                    auto &Survey = Owner->SurveyLayers.FindOrAdd(Path);
                    if (!Survey.IsValid())
                        Survey = Part<USceneComponent>(Owner, Owner->GetRootComponent());
                    Nodes[I]->AttachToComponent(Survey.Get(), FAttachmentTransformRules::KeepWorldTransform);
                }
            Owner->TempleRoot->SetRelativeTransform(Transform);
        }
        Owner->Pending.Remove(Path);
        Owner->ResetNodes();
        Owner->DiscoverVfxAnchors();
        Owner->OnLayersChanged.Broadcast();
    });
}
void ATemplePackLoader::ResetNodes()
{
    TArray<USceneComponent *> Hidden;
    auto Era = FindModel(Pack.Manifest.Eras, ActiveEra);
    auto Layer = Era ? Layers.FindRef(Era->Path).Get() : nullptr;
    for (auto &P : Originals)
        if (auto C = P.Key.Get())
        {

            if (!Layer || !C->IsAttachedTo(Layer))
                continue;
            C->SetRelativeTransform(P.Value);
            C->SetVisibility(true);
            if (C->ComponentTags.IsEmpty())
                continue;
            FString Id = C->ComponentTags[0].ToString();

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
    for (auto &L : Layers)
        if (auto C = L.Value.Get())
            C->SetVisibility(C->IsVisible(), true);
    for (auto C : Hidden)
        C->SetVisibility(false, true);
}
void ATemplePackLoader::DiscoverVfxAnchors()
{
    Anchors.Reset();
    TArray<USceneComponent *> All;
    TempleRoot->GetChildrenComponents(true, All);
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
void ATemplePackLoader::ConfigureTempleAtmosphere()
{
    if (FindComponentByClass<USkyAtmosphereComponent>())
        return;
    Part<USkyAtmosphereComponent>(this, RootComponent);
    auto Sun = Part<UDirectionalLightComponent>(this, RootComponent);
    Sun->SetAtmosphereSunLight(true);
    Sun->SetWorldRotation(FRotator(-28, -35, 0));
    Sun->SetIntensity(45000.f);
    Sun->SetLightColor(FLinearColor(1.f, .84f, .68f));
    auto Sky = Part<USkyLightComponent>(this, RootComponent);
    Sky->RecaptureSky();
}
