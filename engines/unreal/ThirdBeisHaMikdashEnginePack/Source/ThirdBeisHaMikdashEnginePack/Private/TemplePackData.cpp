#include "TemplePackData.h"
#include "TempleJson.h"
#include "Components/SceneComponent.h"
#include "HAL/FileManager.h"
THIRD_PARTY_INCLUDES_START
#include <openssl/sha.h>
THIRD_PARTY_INCLUDES_END

namespace Temple
{
static FTempleText Label(FString En, FString He)
{
    for (TCHAR C : He)
        if ((C >= 'a' && C <= 'z') || (C >= 'A' && C <= 'Z'))
        {
            He.Empty();
            break;
        }
    FTempleText T;
    T.En = En;
    T.He = He;
    return T;
}
static FTempleText Pair(J A)
{
    return Label(A["en"].Str(), A["he"].Str());
}
static FTempleFile Entry(J V, bool Model)
{
    FTempleFile F;
    F.Path = V.Get("path", V.Get("glb"));
    F.Id = V.Get("id");
    Require(Safe(F.Path) && F.Path.StartsWith(Model ? TEXT("models/") : TEXT("data/")) &&
                F.Path.EndsWith(Model ? TEXT(".glb") : TEXT(".json")) && (!Model || !F.Id.IsEmpty()),
            F.Path);
    F.Sha256 = V.Get("sha256");
    if (V["bytes"].Has())
        F.Bytes = V["bytes"].Int();
    if (V["rawBytes"].Has())
        F.RawBytes = V["rawBytes"].Int();
    F.Compression = V.Get("compression");
    F.Textures = V.Get("textures");
    return F;
}
static void Solids(J A, TArray<FTempleColliderSolid> &Out)
{
    for (J V : A.List())
    {
        auto &S = Out.AddDefaulted_GetRef();
        S.X0 = V["x0"].Num();
        S.X1 = V["x1"].Num();
        S.Y0 = V["y0"].Num();
        S.Y1 = V["y1"].Num();
        S.Z0 = V["z0"].Num();
        S.Z1 = V["z1"].Num();
        S.bNoFloor = V["noFloor"].Flag();
        S.bSurveyed = V["surveyed"].Flag();
        S.Shape = V.Get("shape");
        if (S.Shape == "slope")
        {
            S.Axis = V["axis"].Str();
            S.From = V["from"].Num();
            S.To = V["to"].Num();
            S.FromY = V["fromY"].Num();
            S.ToY = V["toY"].Num();
            Require((S.Axis == "x" || S.Axis == "z") && S.From != S.To);
        }
        else if (S.Shape == "circle" || S.Shape == "semicircle")
        {
            S.Cx = V["cx"].Num();
            S.Cz = V["cz"].Num();
            S.Radius = V["radius"].Num();
            if (V["innerRadius"].Has())
                S.InnerRadius = V["innerRadius"].Num();
            Require(S.Radius > S.InnerRadius && S.InnerRadius >= 0);
        }
        else if (S.Shape == "heightfield")
        {
            S.Nx = V["nx"].Int();
            S.Nz = V["nz"].Int();
            auto Rows = V["rows"].List();
            Require(S.Nx && S.Nz && Rows.Num() == S.Nz);
            for (int32 Z = 0; Z < S.Nz; ++Z)
                for (J Row : Rows[Z].List())
                {
                    auto R = Row.List();
                    Require(R.Num() == 4);
                    auto &Run = S.Runs.AddDefaulted_GetRef();
                    Run.First = R[0].Int();
                    Run.End = R[1].Int();
                    Run.Z = Z;
                    Run.Y = R[2].Num();
                    Run.Step = R[3].Num();
                    Require(Run.First < Run.End && Run.End <= S.Nx);
                }
        }
        else
            Require(S.Shape.IsEmpty());
    }
}
static void Modular(FTempleData &D, J A, J C)
{
    auto &B = D.Assembly;
    B.BaseAmahMeters = A["baseAmahMeters"].Num();
    Require(B.BaseAmahMeters > 0);
    B.ScalePivotMeters = A["scalePivotMeters"].Vec();
    B.Defaults = A["defaults"].Map();
    B.UnscaledNodes = A["unscaledNodes"].Strings();
    for (auto &P : A["amahStandards"].Obj()->Values)
    {
        J V{P.Value};
        auto &S = B.AmahStandards.Add(P.Key);
        S.Id = P.Key;
        S.Label = Pair(V["label"]);
        S.Meters = V["meters"].Num();
        Require(S.Meters > 0);
    }
    for (J V : A["sharedLayers"].List())
    {
        auto &S = B.SharedLayers.AddDefaulted_GetRef();
        S.Path = V["path"].Str();
        S.Eras = V["eras"].Strings();
        Require(Safe(S.Path));
    }
    Require(C["unit"].Str() == "amos" && C["removeBy"].Str() == "baseIndex");
    for (auto &P : C["eras"].Obj()->Values)
    {
        J E{P.Value};
        auto &H = D.Physics.Add(P.Key);
        Solids(E["base"], H.Base);
        for (auto &Q : E["deltas"].Obj()->Values)
        {
            J V{Q.Value};
            auto &Delta = H.Deltas.Add(Q.Key);
            Solids(V["add"], Delta.Add);
            for (J I : V["remove"].List())
            {
                Require(H.Base.IsValidIndex(I.Int()));
                Delta.Remove.Add(I.Int());
            }
        }
    }
    for (J V : A["rules"].List())
    {
        auto &R = B.Rules.AddDefaulted_GetRef();
        R.When = V["when"].Map();
        R.HideNodes = V["hideNodes"].Strings();
        R.MountGlbs = V["mountGlbs"].Strings();
        R.ColliderDelta = V.Get("colliderDelta");
        auto H = D.Physics.Find(R.When.FindRef(TEXT("eraId")));
        Require(H && (R.ColliderDelta.IsEmpty() || H->Deltas.Contains(R.ColliderDelta)));
        for (auto &P : R.MountGlbs)
            Require(Safe(P) && P.StartsWith(TEXT("models/shittos/")));
        for (J T : V["nodeTransformsAmos"].List(true))
        {
            auto &M = R.NodeTransformsAmos.AddDefaulted_GetRef();
            M.Node = T["node"].Str();
            M.bHasPosition = T["position"].Has();
            if (M.bHasPosition)
                M.Position = T["position"].Vec();
            if (T["rotationYDeltaRadians"].Has())
                M.RotationYDeltaRadians = T["rotationYDeltaRadians"].Num();
        }
    }
}
static TArray<J> Records(J V, std::initializer_list<const char *> Keys)
{
    if (V.V->Type == EJson::Array)
        return V.List();
    for (auto K : Keys)
        if (V[K].Has())
            return V[K].List();
    throw FString(TEXT("Missing catalog"));
}
static FString Cite(J V)
{
    return V.Get("work") + TEXT(" ") + V.Get("ref") + TEXT(" ") + V.Get("note");
}
static FTempleKorbanosLaw Law(J V)
{
    FTempleKorbanosLaw L;
    L.Badge = Pair(V["badge"]);
    L.Slaughter = Pair(V["slaughter"]);
    L.Eating = Pair(V["eating"]);
    L.Source = Pair(V["source"]);
    L.bTzafon = V["tzafon"].Flag();
    return L;
}

static void ReadKedushah(FTempleData &D, J K)
{
    for (J V : K["zones"].List())
    {
        auto &Z = D.Zones.AddDefaulted_GetRef();
        Z.Id = V["id"].Str();
        Z.Level = V["level"].Int();
        Z.Title = Pair(V);
        Z.Rule = Pair(V["rule"]);
        Z.SourceId = V["sourceId"].Str();
        Z.Law = Law(V["korbanosLaw"]);
        for (J A : V["access"].List())
        {
            Z.Access.Add(A["role"].Str(), A["access"].Str());
            Z.Rules.Add(A["role"].Str(), Pair(A["rule"]));
        }
    }
    for (J P : K["plans"].List())
    {
        const FString Era = P["era"].Str();
        for (J A : P["areas"].List())
        {
            const int32 Index = A["zone"].Int();
            Require(D.Zones.IsValidIndex(Index));
            D.Zones[Index].Eras.AddUnique(Era);
        }
    }
    for (J V : K["strips"].List())
    {
        auto &S = D.Strips.AddDefaulted_GetRef();
        S.Era = V["era"].Str();
        S.ZoneId = V["zoneId"].Str();
        S.XMin = V["xMin"].Num();
        S.XMax = V["xMax"].Num();
        S.ZMin = V["zMin"].Num();
        S.ZMaxExclusive = V["zMaxExclusive"].Num();
        S.Law = Law(V["korbanosLaw"]);
    }
}

static void ReadSequences(FTempleData &D, J Catalog, const FString &Era)
{
    for (const auto &Item : Catalog.Obj()->Values)
    {
        J Sequence{Item.Value};
        for (J V : Sequence["stages"].List())
        {
            auto &S = D.Stages.AddDefaulted_GetRef();
            S.Era = Era;
            S.SequenceId = Item.Key;
            S.Id = V["id"].Str();
            S.DurationSec = V["durationSec"].Num();
            J Camera = V["cameraAmos"];
            S.PositionAmos = Camera["pos"].Vec();
            S.TargetAmos = Camera["target"].Vec();
            S.Fov = Camera["fov"].Num();
            J En = V["en"], He = V["he"];
            S.Title = Label(En.Get("title"), He.Get("title"));
            S.Subtitle = Label(En.Get("subtitle"), He.Get("subtitle"));
            S.Narration = Label(En.Get("narration"), He.Get("narration"));
            auto E = En["citations"].List(true), H = He["citations"].List(true);
            for (int32 I = 0; I < FMath::Max(E.Num(), H.Num()); ++I)
                S.Citations.Add(Label(E.IsValidIndex(I) ? Cite(E[I]) : FString(),
                                      H.IsValidIndex(I) ? Cite(H[I]) : FString()));
        }
    }
}
} // namespace Temple
bool FTempleData::Read(const FString &Root, FString &Error)
{
    using namespace Temple;
    try
    {
        J M = J::File(Root / TEXT("manifest.json"));
        auto &F = Manifest;
        F.Json = M.Dump();
        F.SchemaVersion = M.Get("schemaVersion");
        F.GeneratedAt = M.Get("generatedAt");
        F.Mode = M.Get("mode");
        F.Profile = M.Get("profile");
        F.Textures = M.Get("textures");
        F.Compression = M.Get("compression");
        F.bModular = M["modular"].Flag();
        if (M["maxTextureSize"].Has())
            F.MaxTextureSize = M["maxTextureSize"].Int();
        J Coord = M["coordinateSystem"].Has() ? M["coordinateSystem"] : M;
        F.AmahMeters = Coord["amahMeters"].Has() ? Coord["amahMeters"].Num() : 0.48;
        Require(F.AmahMeters > 0);
        if (M["data"].Has())
            for (auto &P : M["data"].Obj()->Values)
                F.Data.Add(P.Key, Entry({P.Value}, false));
        J Models = M["models"].Has() ? M["models"] : M;
        for (J I : Models["eras"].List(false))
            F.Eras.Add(Entry(I, true));
        for (J I : Models["keilim"].List(true))
            F.Keilim.Add(Entry(I, true));
        for (J I : Models["shared"].List(true))
            F.Shared.Add(Entry(I, true));
        for (J I : Models["shittos"].List(true))
            F.Shittos.Add(Entry(I, true));
        // Validate exact on-disk bytes, including models not selected yet.
        TSet<FString> Seen;
        auto Verify = [&](const FTempleFile &Item) {
            const FString Path = Root / Item.Path;
            Require(!Seen.Contains(Item.Path.ToLower()), Item.Path);
            Seen.Add(Item.Path.ToLower());
            int64 Size = IFileManager::Get().FileSize(*Path);
            Require(Size > 0 && Size <= 256ll * 1024 * 1024 && (!Item.Bytes || Size == Item.Bytes), Item.Path);
            if (F.bModular || !Item.Sha256.IsEmpty())
            {
                TArray<uint8> Bytes;
                Require(Item.Sha256.Len() == 64 && FFileHelper::LoadFileToArray(Bytes, *Path), Item.Path);
                uint8 Hash[32];
                SHA256(Bytes.GetData(), Bytes.Num(), Hash);
                Require(BytesToHex(Hash, 32).Equals(Item.Sha256, ESearchCase::IgnoreCase), Item.Path);
            }
        };
        for (auto &P : F.Data)
            Verify(P.Value);
        for (auto ModelsList : {&F.Eras, &F.Shared, &F.Shittos, &F.Keilim})
            for (auto &Model : *ModelsList)
                Verify(Model);
        auto Data = [&](FString Key) {
            auto File = F.Data.Find(Key);
            FString Path = File ? File->Path : TEXT("data/") + Key + TEXT(".json");
            if (!File && M["files"].Has())
                Path = M["files"].Get(TCHAR_TO_UTF8(*Key), Path);
            Require(Safe(Path));
            return J::File(Root / Path);
        };
        Assembly.BaseAmahMeters = F.AmahMeters;
        if (F.bModular)
        {
            Modular(*this, Data(TEXT("assemblies")), Data(TEXT("colliders")));
            if (F.Mode != "data-only")
            {
                for (auto &L : Assembly.SharedLayers)
                    Require(Seen.Contains(L.Path.ToLower()) && L.Path.StartsWith(TEXT("models/shared/")), L.Path);
                for (auto &R : Assembly.Rules)
                    for (auto &P : R.MountGlbs)
                        Require(Seen.Contains(P.ToLower()), P);
                for (auto &E : F.Eras)
                    Require(Physics.Contains(E.Id), E.Id);
            }
        }
        else
        {
            J Dimensions = Data(TEXT("dimensions"));
            for (J V :
                 (Dimensions["WALL_COLLIDERS"].Has() ? Dimensions["WALL_COLLIDERS"] : Dimensions["wallColliders"])
                     .List(true))
            {
                auto &S = Physics.FindOrAdd(TEXT("bayis_shlishi")).Base.AddDefaulted_GetRef();
                auto x = V["x"].List();
                Require(x.Num() == 2);
                S.X0 = x[0].Num();
                S.X1 = x[1].Num();
                auto y = V["y"].List();
                Require(y.Num() == 2);
                S.Y0 = y[0].Num();
                S.Y1 = y[1].Num();
                auto z = V["z"].List();
                Require(z.Num() == 2);
                S.Z0 = z[0].Num();
                S.Z1 = z[1].Num();
            }
        }
        if (F.Data.Contains(TEXT("kedushah")))
            ReadKedushah(*this, Data(TEXT("kedushah")));
        if (F.Data.Contains(TEXT("sequences")))
        {
            J Catalog = Data(TEXT("sequences"));
            if (Catalog["byEra"].Has())
                for (const auto &P : Catalog["byEra"].Obj()->Values)
                    ReadSequences(*this, J{P.Value}, P.Key);
            else if (Catalog["AVODAH_SEQUENCES"].Has())
                ReadSequences(*this, Catalog["AVODAH_SEQUENCES"], TEXT("all"));
        }
        for (J V : Records(Data(TEXT("sources")), {"entries", "sources", "items"}))
        {
            auto &S = Sources.AddDefaulted_GetRef();
            S.Id = V["id"].Str();
            S.Era = V.Get("era");
            S.Category = V.Get("category");
            S.PoiId = V.Get("poiId");
            S.Json = V.Dump();
            J H = V["he"].Has() ? V["he"] : V["hebrew"];
            S.Title = Label(V.Get("titleEn"), V.Get("titleHe"));
            S.Dimension = Label(V.Get("dimension"), H.Has() ? H.Get("dimension") : FString());
            S.Summary = Label(V.Get("summary"), H.Has() ? H.Get("summary") : FString());
            S.Reconciliation = Label(V.Get("reconciliation"), H.Has() ? H.Get("reconciliation") : FString());
            auto En = V["citations"].List(true);
            auto He = H.Has() ? H["citations"].List(true) : TArray<J>();
            for (int32 I = 0; I < FMath::Max(En.Num(), He.Num()); ++I)
                S.Citations.Add(Label(En.IsValidIndex(I) ? Cite(En[I]) : FString(),
                                      He.IsValidIndex(I) ? Cite(He[I]) : FString()));
        }
        auto Add = [&](FString Group, FString Id, FTempleText T, J V) {
            auto &C = Choices.AddDefaulted_GetRef();
            C.ControlId = Group;
            C.Id = Id;
            C.Label = T;
            C.Json = V.Dump();
        };
        for (J V : Records(Data(TEXT("eras")), {"TEMPLE_ERAS", "eras", "items"}))
            Add(TEXT("era"), V["id"].Str(), Label(V["en"]["name"].Str(), V["he"]["name"].Str()), V);
        if (F.Keilim.Num())
            for (J V : Records(Data(TEXT("keilim")), {"keilim", "vessels", "items"}))
                Add(TEXT("kli"), V["id"].Str(), Pair(V["title"]), V);
        if (F.bModular)
            for (J V : Data(TEXT("shittos"))["SHITTAH_CONTROLS"].List())
            {
                FString Key = V["key"].Str();
                Add(TEXT("control"), Key, Label(V["en"]["title"].Str(), V["he"]["title"].Str()), V);
                int I = 0;
                for (J Val : V["values"].List())
                {
                    Require(I < 3);
                    auto K = I == 0 ? "optionA" : I == 1 ? "optionB" : "optionC";
                    ++I;
                    Add(Key, Val.Str(), Label(V["en"][K]["label"].Str(), V["he"][K]["label"].Str()), V);
                }
            }
        return true;
    }
    catch (const FString &Why)
    {
        Error = Why;
        return false;
    }
}
