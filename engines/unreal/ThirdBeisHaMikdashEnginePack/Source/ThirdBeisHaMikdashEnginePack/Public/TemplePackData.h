#pragma once
#include "CoreMinimal.h"
#include "TemplePackData.generated.h"

class USceneComponent;

inline FVector GltfMetersToUnrealCm(const FVector &V)
{
    return FVector(V.X, V.Z, V.Y) * 100.;
}

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleText
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString En;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString He;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleFile
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Id;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Path;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Sha256;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Compression;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Textures;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    int64 Bytes = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    int64 RawBytes = 0;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTemplePackManifest
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString SchemaVersion;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString GeneratedAt;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Mode;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Compression;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Textures;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Profile;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    int32 MaxTextureSize = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    bool bModular = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double AmahMeters = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TMap<FString, FTempleFile> Data;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FTempleFile> Eras;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FTempleFile> Shared;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FTempleFile> Shittos;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FTempleFile> Keilim;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Json;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleAmahStandard
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Id;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double Meters = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Label;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleMove
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Node;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FVector Position = FVector::ZeroVector;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    bool bHasPosition = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double RotationYDeltaRadians = 0;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleSharedLayer
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Path;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FString> Eras;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleShittahRule
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TMap<FString, FString> When;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FString> HideNodes;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FString> MountGlbs;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FTempleMove> NodeTransformsAmos;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString ColliderDelta;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleAssemblies
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double BaseAmahMeters = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FVector ScalePivotMeters = FVector::ZeroVector;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TMap<FString, FTempleAmahStandard> AmahStandards;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TMap<FString, FString> Defaults;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FTempleSharedLayer> SharedLayers;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FString> UnscaledNodes;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FTempleShittahRule> Rules;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleRun
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    int32 First = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    int32 End = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    int32 Z = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double Y = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double Step = 0;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleColliderSolid
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double X0 = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double X1 = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double Y0 = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double Y1 = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double Z0 = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double Z1 = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Shape;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Axis;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double From = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double To = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double FromY = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double ToY = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double Cx = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double Cz = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double Radius = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double InnerRadius = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    int32 Nx = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    int32 Nz = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FTempleRun> Runs;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    bool bNoFloor = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    bool bSurveyed = 0;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleSourceCertaintyData
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Level;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString En;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString He;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleSourceEntry
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Id;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Era;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Category;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString PoiId;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Title;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Dimension;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Summary;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Reconciliation;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FTempleText> Citations;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleSourceCertaintyData Certainty;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Json;
    bool MatchesEra(const FString &Filter) const
    {
        return Filter.IsEmpty() || Filter == "all" || Era == "all" ||
               (Era.IsEmpty() ? Filter == "bayis_shlishi" : Era == Filter);
    }
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleChoice
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Id;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString ControlId;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Label;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Description;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Citation;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Json;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleShittahPreset
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Id;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Name;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Summary;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FTempleText> Citations;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TMap<FString, FString> Options;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleVfxAnchor
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Id;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TObjectPtr<USceneComponent> Component;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleKorbanosLaw
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Badge;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Slaughter;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Eating;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Source;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    bool bTzafon = false;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleKedushahZone
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Id;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    int32 Level = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString SourceId;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FString> Eras;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Title;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Rule;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TMap<FString, FString> Access;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TMap<FString, FTempleText> Rules;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleKorbanosLaw Law;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleTzafonStrip
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Era;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString ZoneId;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double XMin = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double XMax = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double ZMin = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double ZMaxExclusive = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleKorbanosLaw Law;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleCameraKey
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double Time = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FVector Position = FVector::ZeroVector;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FVector Target = FVector::ZeroVector;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double Fov = 55;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleAnswer
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Id;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Label;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Feedback;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Citation;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    bool bCorrect = false;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleSequenceStage
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Era;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString SequenceId;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Id;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double DurationSec = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FVector PositionAmos = FVector::ZeroVector;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FVector TargetAmos = FVector::ZeroVector;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    double Fov = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Title;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Subtitle;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Narration;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FTempleText> Citations;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString SourceId;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Lighting;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Prompt;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Context;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Garment;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FTempleAnswer> Answers;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FTempleCameraKey> Glide;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Json;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleProgram
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Mode;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Id;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FString Era;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Title;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Overview;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Badge;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText CompletionTitle;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText CompletionSummary;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    TArray<FTempleSequenceStage> Steps;
};

USTRUCT(BlueprintType)
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleStackLayer
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    int32 Height = 0;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    bool bHollow = false;
    UPROPERTY(BlueprintReadOnly, Category = "Temple")
    FTempleText Label;
};

struct FTempleZonePlan
{
    FString Era;
    TMap<FString, FString> When;
    struct FArea
    {
        int32 Zone;
        FBox2D Bounds;
        bool bUnbounded;
    };
    TArray<FArea> Areas;
};
struct FTempleDelta
{
    TArray<int32> Remove;
    TArray<FTempleColliderSolid> Add;
};
struct FTemplePhysics
{
    TArray<FTempleColliderSolid> Base;
    TMap<FString, FTempleDelta> Deltas;
};
struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleData
{
    FTemplePackManifest Manifest;
    FTempleAssemblies Assembly;
    TMap<FString, FTemplePhysics> Physics;
    TArray<FTempleSourceEntry> Sources;
    TArray<FTempleKedushahZone> Zones;
    TArray<FTempleTzafonStrip> Strips;
    TArray<FTempleSequenceStage> Stages;
    TArray<FTempleChoice> Choices;
    TArray<FTempleShittahPreset> ShittahPresets;
    TArray<FTempleProgram> Programs;
    TMap<FString, FTempleText> Commentaries;
    TMap<FString, FTempleText> ClassroomNotes;
    TMap<FString, FTempleText> RealisticNotes;
    TArray<FTempleZonePlan> Plans;
    TArray<FVector2D> City;
    int32 Outside = INDEX_NONE;
    int32 Jerusalem = INDEX_NONE;
    TArray<FVector> WaterPath;
    TMap<FString, FTempleCameraKey> KliCameras;
    static TArray<FTempleStackLayer> SanctuaryStack();
    bool Read(const FString &Root, FString &Error);
};
