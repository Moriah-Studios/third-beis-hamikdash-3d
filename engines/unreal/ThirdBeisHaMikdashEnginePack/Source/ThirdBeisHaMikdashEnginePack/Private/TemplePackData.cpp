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
        const FString StdKey = JsonKey(P.Key);
        J V{P.Value};
        auto &S = B.AmahStandards.Add(StdKey);
        S.Id = StdKey;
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
        auto &H = D.Physics.Add(JsonKey(P.Key));
        Solids(E["base"], H.Base);
        for (auto &Q : E["deltas"].Obj()->Values)
        {
            J V{Q.Value};
            auto &Delta = H.Deltas.Add(JsonKey(Q.Key));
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
    if (!V.Has())
        return FString();
    if (V.V->Type == EJson::String)
        return V.Str();
    if (V.V->Type == EJson::Object)
        return (V.Get("work") + TEXT(" ") + V.Get("ref") + TEXT(" ") + V.Get("note")).TrimStartAndEnd();
    return FString();
}
static TArray<J> CiteList(J V)
{
    TArray<J> Out;
    if (!V.Has())
        return Out;
    if (V.V->Type == EJson::Array)
        return V.List();
    if (V.V->Type == EJson::String || V.V->Type == EJson::Object)
        Out.Add(V);
    return Out;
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
    D.Outside = K["outside"].Int();
    D.Jerusalem = K["jerusalem"].Int();
    for (J Point : K["cityOutline"].List())
        D.City.Emplace(Point["x"].Num(), Point["z"].Num());
    for (J P : K["plans"].List())
    {
        const FString Era = P["era"].Str();
        auto &Plan = D.Plans.AddDefaulted_GetRef();
        Plan.Era = Era;
        for (J Cond : P["when"].List())
            Plan.When.Add(Cond["key"].Str(), Cond["value"].Str());
        for (J A : P["areas"].List())
        {
            const int32 Index = A["zone"].Int();
            Require(D.Zones.IsValidIndex(Index));
            D.Zones[Index].Eras.AddUnique(Era);
            auto &Area = Plan.Areas.AddDefaulted_GetRef();
            Area.Zone = Index;
            Area.bUnbounded = A["unbounded"].Flag();
            if (!Area.bUnbounded)
                Area.Bounds = FBox2D(FVector2D(A["x0"].Num(), A["z0"].Num()),
                                     FVector2D(A["x1"].Num(), A["z1"].Num()));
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

static FTempleText Field(J V, const char *Key)
{
    return Label(V["en"].Get(Key), V["he"].Get(Key));
}
static FTempleCameraKey Camera(J V)
{
    FTempleCameraKey Key;
    Key.Time = V["t"].Has() ? V["t"].Num() : 0.;
    Key.Position = V["pos"].Vec();
    Key.Target = V["target"].Vec();
    if (V["fov"].Has())
        Key.Fov = V["fov"].Num();
    return Key;
}
static void Pose(FTempleSequenceStage &S, const FTempleCameraKey &Key)
{
    S.PositionAmos = Key.Position;
    S.TargetAmos = Key.Target;
    S.Fov = Key.Fov;
}
static FTempleProgram &Program(FTempleData &D, J V, FString Mode, FString Era, FTempleText Title)
{
    auto &P = D.Programs.AddDefaulted_GetRef();
    P.Id = V["id"].Str();
    P.Mode = Mode;
    P.Era = Era;
    P.Title = Title;
    return P;
}
static FTempleSequenceStage &Step(FTempleProgram &P, J V)
{
    auto &S = P.Steps.AddDefaulted_GetRef();
    S.SequenceId = P.Id;
    S.Id = V["id"].Str();
    S.Era = V.Get("era", P.Era);
    S.DurationSec = V["durationSec"].Has() ? V["durationSec"].Num() : 0.;
    S.Lighting = V["sceneState"].Has() ? V["sceneState"].Get("lighting") : V.Get("lighting");
    S.Json = V.Dump();
    return S;
}
static void ReadStages(FTempleProgram &P, J V)
{
    P.Overview = Field(V, "overview");
    P.Badge = Field(V, "badge");
    for (J Item : V["stages"].List())
    {
        auto &S = Step(P, Item);
        Pose(S, Camera(Item["cameraAmos"]));
        S.Title = Field(Item, "title");
        S.Subtitle = Field(Item, "subtitle");
        S.Narration = Field(Item, "narration");
        S.Garment = Field(Item, "garmentBadge");
        auto E = Item["en"]["citations"].List(true), H = Item["he"]["citations"].List(true);
        for (int32 I = 0; I < FMath::Max(E.Num(), H.Num()); ++I)
            S.Citations.Add(Label(E.IsValidIndex(I) ? Cite(E[I]) : FString(),
                                  H.IsValidIndex(I) ? Cite(H[I]) : FString()));
    }
}
static void ReadSequences(FTempleData &D, J Catalog, const FString &Era)
{
    for (const auto &Item : Catalog.Obj()->Values)
    {
        J V{Item.Value};
        auto &P = Program(D, V, TEXT("sequence"), Era, Field(V, "title"));
        ReadStages(P, V);
        D.Stages.Append(P.Steps);
    }
}
static void ReadStories(FTempleData &D, J Catalog)
{
    for (const auto &Item : Catalog["TANACH_STORIES"].Obj()->Values)
    {
        J V{Item.Value};
        auto &P = Program(D, V, TEXT("story"), TEXT("all"), Pair(V["title"]));
        P.Badge = Pair(V["sourceBadge"]);
        for (J Scene : V["scenes"].List())
        {
            auto &S = Step(P, Scene);
            S.Title = Pair(Scene["title"]);
            S.Narration = Pair(Scene["narration"]);
            S.Citations.Add(Pair(Scene["citation"]));
            S.SourceId = Scene.Get("sourceId");
            for (J Key : Scene["glide"].List())
                S.Glide.Add(Camera(Key));
            Require(!S.Glide.IsEmpty(), S.Id);
            Pose(S, S.Glide[0]);
        }
    }
}
static void ReadJourneys(FTempleData &D, J Catalog)
{
    for (const auto &Item : Catalog["PLAYTHROUGHS"].Obj()->Values)
    {
        J V{Item.Value};
        J Layouts = Catalog["stepLayoutsByEra"][TCHAR_TO_UTF8(*Item.Key)];
        J Contexts = Catalog["eraStepContexts"][TCHAR_TO_UTF8(*Item.Key)];
        for (const auto &LayoutEntry : Layouts.Obj()->Values)
        {
            const FString LayoutKey = JsonKey(LayoutEntry.Key);
            auto &P = Program(D, V, TEXT("play"), LayoutKey, Pair(V["title"]));
            P.Badge = Pair(V["roleBadge"]);
            P.Overview = Pair(V["subtitle"]);
            P.CompletionTitle = Pair(V["completionTitle"]);
            P.CompletionSummary = Pair(V["completionSummary"]);
            auto Places = J{LayoutEntry.Value}.List();
            auto Notes = Contexts[TCHAR_TO_UTF8(*LayoutEntry.Key)].List(true);
            for (J Task : V["steps"].List())
            {
                int32 I = P.Steps.Num();
                auto &S = Step(P, Task);
                S.Title = Pair(Task["title"]);
                S.Subtitle = Pair(Task["location"]);
                S.Narration = Pair(Task["narrative"]);
                S.Prompt = Pair(Task["prompt"]);
                if (Notes.IsValidIndex(I) && Notes[I].Has())
                    S.Context = Pair(Notes[I]);
                J Shot = Places.IsValidIndex(I) ? Places[I]["storyCamera"] : J{};
                Pose(S, Camera(Shot.Has() ? Shot : Task["camera"]));
                for (J Choice : Task["choices"].List())
                {
                    auto &A = S.Answers.AddDefaulted_GetRef();
                    A.Id = Choice["id"].Str();
                    A.Label = Pair(Choice["label"]);
                    A.Feedback = Pair(Choice["feedback"]);
                    A.bCorrect = Choice["correct"].Flag();
                    if (Choice["citation"].Has())
                        A.Citation = Pair(Choice["citation"]);
                }
            }
        }
    }
}
static void ReadEvents(FTempleData &D, J Catalog)
{
    // The exporter includes the Third Temple shots and a map of corresponding sites in every era.
    J Sites = Catalog["FESTIVAL_SITES"];
    for (J V : Catalog["FESTIVAL_EVENTS"].List())
    {
        J Base = Sites[TCHAR_TO_UTF8(*V["era"].Str())];
        for (const auto &SiteEntry : Sites.Obj()->Values)
        {
            const FString SiteKey = JsonKey(SiteEntry.Key);
            auto &P = Program(D, V, TEXT("festival"), SiteKey, Field(V, "title"));
            ReadStages(P, V);
            if (SiteKey == V.Get("era"))
                continue;
            J To{SiteEntry.Value};
            const double Scale = To["scale"].Num() / Base["scale"].Num();
            for (auto &S : P.Steps)
            {
                FVector Origin = Base["altar"]["center"].Vec(), Dest = To["altar"]["center"].Vec();
                for (const auto &Site : Base.Obj()->Values)
                {
                    J From{Site.Value}, Match = To[TCHAR_TO_UTF8(*Site.Key)];
                    if (From.V->Type != EJson::Array || !Match.Has() || Match.V->Type != EJson::Array)
                        continue;
                    if (FVector::DistSquared(S.TargetAmos, From.Vec()) < FVector::DistSquared(S.TargetAmos, Origin))
                    {
                        Origin = From.Vec();
                        Dest = Match.Vec();
                    }
                }
                S.PositionAmos = Dest + (S.PositionAmos - Origin) * Scale;
                S.TargetAmos = Dest + (S.TargetAmos - Origin) * Scale;
            }
        }
    }
}
// Concise study prompts for packs without a separate commentary catalog.
static void StudyNotes(FTempleData &D)
{
    auto Note = [&](const TCHAR *Id, const TCHAR *En, const TCHAR *He) {
        D.Commentaries.Add(Id, Label(En, He));
    };
    Note(TEXT("mishkan_eighth_day"), TEXT("Rashi, Vayikra 9:7 · Moshe reminds the hesitant Aharon that he was chosen for this service."), TEXT("רש״י ויקרא ט׳ ז׳ · משה מזכיר לאהרן החושש כי לכך נבחר."));
    Note(TEXT("mishkan_nesiim"), TEXT("Rashi, Bamidbar 7:2 · The leaders were first to give at the dedication after waiting until last to contribute to the Mishkan."), TEXT("רש״י במדבר ז׳ ב׳ · הנשיאים הקדימו בחנוכה לאחר שאיחרו בנדבת המשכן."));
    Note(TEXT("chanah_shiloh"), TEXT("Rashi, Berachos 31a · Chanah formed the words of prayer with her lips while keeping her voice low."), TEXT("רש״י ברכות ל״א ע״א · חנה ביטאה את מילות התפילה בשפתיה וקולה לא נשמע."));
    Note(TEXT("david_aravnah"), TEXT("Radak, I Divrei HaYamim 21:25 · Fifty shekalim from each tribe account for the total of six hundred."), TEXT("רד״ק דברי הימים א׳ כ״א כ״ה · חמישים שקל מכל שבט מצטרפים לשש מאות."));
    Note(TEXT("shlomo_dedication"), TEXT("Rashi, I Melachim 8:8 · The ends of the Badim made their outline visible through the Paroches."), TEXT("רש״י מלכים א׳ ח׳ ח׳ · ראשי הבדים בלטו וניכרו מבעד לפרוכת."));
    Note(TEXT("yehoyada_yoash"), TEXT("Rashi, II Melachim 11:2 · Yoash was hidden in the chamber above the Kodesh HaKodashim."), TEXT("רש״י מלכים ב׳ י״א ב׳ · יואש הסתתר בעלייה שמעל קודש הקודשים."));
    Note(TEXT("yoshiyahu_aron"), TEXT("Rambam, Beis HaBechirah 4:1 · Shlomo prepared the place where Yoshiyahu would conceal the Aron."), TEXT("רמב״ם בית הבחירה ד׳ א׳ · שלמה הכין את המקום שבו גנז יאשיהו את הארון."));
    Note(TEXT("ezra_foundation"), TEXT("Rashi, Ezra 3:12 · The elders remembered the grandeur of the First House and wept."), TEXT("רש״י עזרא ג׳ י״ב · הזקנים בכו בזוכרם את תפארת הבית הראשון."));
    Note(TEXT("shimon_hatzaddik"), TEXT("Rashi, Yoma 39a · The crimson strip was wool tied to the head of the departing goat."), TEXT("רש״י יומא ל״ט ע״א · לשון הזהורית הייתה צמר שנקשר בראש השעיר המשתלח."));
    Note(TEXT("chanukah_menorah"), TEXT("Rambam, Chanukah 3:1–3 · One flask of pure oil sustained eight days of lighting."), TEXT("רמב״ם חנוכה ג׳ א׳–ג׳ · מפך אחד של שמן טהור הדליקו שמונה ימים."));
    Note(TEXT("nikanor_doors"), TEXT("Rashi, Yoma 38a · Nikanor held the second door as the sailors prepared to cast it into the sea."), TEXT("רש״י יומא ל״ח ע״א · ניקנור נאחז בדלת השנייה כשהמלחים עמדו להשליכה לים."));
    Note(TEXT("sanhedrin_gazis"), TEXT("Rambam, Mamrim 1:4 · A question unresolved by the lower courts reached the Great Court."), TEXT("רמב״ם ממרים א׳ ד׳ · שאלה שלא הכריעו בה בתי הדין הגיעה לבית הדין הגדול."));
    Note(TEXT("parah_adumah"), TEXT("Rashi, Bamidbar 19:4 · From the east the Kohen looked toward the Heichal entrance."), TEXT("רש״י במדבר י״ט ד׳ · הכהן עמד במזרח והביט אל פתח ההיכל."));
    Note(TEXT("hakhel_king"), TEXT("Rashi, Devarim 31:12 · Bringing the children earns reward for those who bring them."), TEXT("רש״י דברים ל״א י״ב · הבאת הטף מזכה את מביאיו בשכר."));
    Note(TEXT("agrippas_bikkurim"), TEXT("Rambam, Bikkurim 3:12 · On Har HaBayis even a king carries his own basket."), TEXT("רמב״ם ביכורים ג׳ י״ב · בהר הבית גם המלך נושא בעצמו את הסל."));
    Note(TEXT("esrog_nisuch"), TEXT("Rambam, Temidin UMusafin 10:6–8 · Water flows from the southwest corner to the Shittin."), TEXT("רמב״ם תמידין ומוספין י׳ ו׳–ח׳ · המים יורדים מן הקרן הדרומית מערבית לשיתין."));
    Note(TEXT("rabban_gamliel_shohevah"), TEXT("Rambam, Lulav 8:12–15 · Sages and elders dance before the people in joy at the mitzvah."), TEXT("רמב״ם לולב ח׳ י״ב–ט״ו · החכמים והזקנים רוקדים לפני העם בשמחת המצווה."));
    Note(TEXT("rabbi_akiva_promise"), TEXT("Maharsha, Makkos 24b · Yeshayahu joins Uriah and Zechariah as witnesses, linking the two prophecies."), TEXT("מהרש״א מכות כ״ד ע״ב · ישעיהו מצרף את אוריה וזכריה לעדים וקושר את נבואותיהם."));
    Note(TEXT("shechinah_return"), TEXT("Malbim, Yechezkel 43:3 · The visions trace destruction, exile and the return of the Shechinah."), TEXT("מלבי״ם יחזקאל מ״ג ג׳ · המראות מתארים חורבן, גלות ושיבת השכינה."));
    Note(TEXT("asarah_beteves"), TEXT("Rambam, Taaniyos 5:1 · Remembering the suffering of earlier generations awakens teshuvah."), TEXT("רמב״ם תעניות ה׳ א׳ · זיכרון צרות הדורות מעורר את הלב לתשובה."));
    Note(TEXT("shivah_asar_betammuz"), TEXT("Rambam, Taaniyos 5:2 · The Tamid ceased in the First House and the wall was breached in the Second."), TEXT("רמב״ם תעניות ה׳ ב׳ · התמיד בטל בבית ראשון והחומה הובקעה בבית שני."));
    Note(TEXT("tishah_beav"), TEXT("Rambam, Beis HaBechirah 6:16 · The sanctity of the site endures because the Shechinah endures."), TEXT("רמב״ם בית הבחירה ו׳ ט״ז · קדושת המקום קיימת מפני שהשכינה אינה בטלה."));
    Note(TEXT("tzom_gedalyah"), TEXT("Rambam, Taaniyos 5:2 · The death of Gedalyah completed the exile of the remaining community."), TEXT("רמב״ם תעניות ה׳ ב׳ · במות גדליה נשלמה גלות שארית העם."));
    auto Rite = [&](const TCHAR *Id, const TCHAR *En, const TCHAR *He) {
        D.RealisticNotes.Add(Id, Label(En, He));
    };
    Rite(TEXT("korban_olah_semichah"), TEXT("The Kohen catches the flowing blood directly in a consecrated vessel."), TEXT("הכהן מקבל את הדם הזורם ישירות בכלי שרת."));
    Rite(TEXT("korban_olah_zerikah"), TEXT("The Kohen casts the blood from the Mizrak itself."), TEXT("הכהן זורק את הדם מן המזרק עצמו."));
    Rite(TEXT("korban_chatas_karnos"), TEXT("The Kohen dips his finger again before each horn as he walks the Sovev."), TEXT("הכהן הולך על הסובב וטובל את אצבעו מחדש לכל קרן."));
    Rite(TEXT("korban_chatas_pnimis"), TEXT("Each sprinkling requires a fresh dip before the service at the golden altar."), TEXT("לכל הזאה טובלים מחדש לפני העבודה על מזבח הזהב."));
    Rite(TEXT("korban_hefsheit_tables"), TEXT("Each limb is salted before it reaches the fire."), TEXT("מולחים כל איבר לפני העלאתו לאש."));
    Rite(TEXT("korban_shelamim_todah"), TEXT("The Kohen places his hands under the owner’s hands for Tenufah."), TEXT("בתנופה ידי הכהן מתחת לידי הבעלים."));
    Rite(TEXT("korban_menachos"), TEXT("The three middle fingers gather the flour, and the thumb and little finger level it."), TEXT("שלוש האצבעות האמצעיות קומצות את הסולת והאגודל והזרת מיישרים אותה."));
    Rite(TEXT("korban_haof"), TEXT("The Kohen performs melikah with his thumbnail at the back of the neck."), TEXT("הכהן מולק בציפורן האגודל ממול העורף."));
}

static void ReadSupplement(FTempleData &D, J Notes)
{
    for (const auto &Item : Notes["korbanNotes"].Obj()->Values)
    {
        const FString NoteKey = JsonKey(Item.Key);
        J V{Item.Value};
        D.ClassroomNotes.Add(NoteKey, Pair(V["classroom"]));
        D.RealisticNotes.Add(NoteKey, Pair(V["realistic"]));
    }
    for (const auto &Item : Notes["commentaries"].Obj()->Values)
    {
        FTempleText Text;
        for (J V : J{Item.Value}.List())
        {
            auto Who = Pair(V["commentator"]), Work = Pair(V["work"]), Explanation = Pair(V["explanation"]);
            Text.En += Who.En + TEXT(" · ") + Work.En + TEXT("\n") + Explanation.En + TEXT("\n\n");
            Text.He += Who.He + TEXT(" · ") + Work.He + TEXT("\n") + Explanation.He + TEXT("\n\n");
        }
        D.Commentaries.Add(JsonKey(Item.Key), Text);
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
                F.Data.Add(JsonKey(P.Key), Entry({P.Value}, false));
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
        if (F.Data.Contains(TEXT("dimensions")))
            for (J V : Data(TEXT("dimensions"))["WATER_PATH"].List(true))
                WaterPath.Add(V.Vec());
        StudyNotes(*this);
        if (F.Data.Contains(TEXT("studyNotes")))
            ReadSupplement(*this, Data(TEXT("studyNotes")));
        else if (FPaths::FileExists(FPaths::ProjectContentDir() / TEXT("TemplePack/StudyNotes.json")))
            ReadSupplement(*this, J::File(FPaths::ProjectContentDir() / TEXT("TemplePack/StudyNotes.json")));
        if (F.Data.Contains(TEXT("stories")))
            ReadStories(*this, Data(TEXT("stories")));
        if (F.Data.Contains(TEXT("playthroughs")))
            ReadJourneys(*this, Data(TEXT("playthroughs")));
        if (F.Data.Contains(TEXT("events")))
            ReadEvents(*this, Data(TEXT("events")));
        if (F.Data.Contains(TEXT("kedushah")))
            ReadKedushah(*this, Data(TEXT("kedushah")));
        if (F.Data.Contains(TEXT("sequences")))
        {
            J Catalog = Data(TEXT("sequences"));
            if (Catalog["byEra"].Has())
                for (const auto &P : Catalog["byEra"].Obj()->Values)
                    ReadSequences(*this, J{P.Value}, JsonKey(P.Key));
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
            J C = V["certainty"];
            if (C.Has())
            {
                const FTempleText CertText = Label(C.Get("en"), C.Get("he"));
                S.Certainty.Level = C.Get("level");
                S.Certainty.En = CertText.En;
                S.Certainty.He = CertText.He;
            }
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
            {
                Add(TEXT("kli"), V["id"].Str(), Pair(V["title"]), V);
                if (V["cameraPreset"].Has())
                    KliCameras.Add(V["id"].Str(), Camera(V["cameraPreset"]));
            }
        if (F.bModular)
        {
            J ShittosJson = Data(TEXT("shittos"));
            for (J V : ShittosJson["SHITTAH_CONTROLS"].List())
            {
                FString Key = V["key"].Str();
                Add(TEXT("control"), Key, Label(V["en"]["title"].Str(), V["he"]["title"].Str()), V);
                int I = 0;
                for (J Val : V["values"].List())
                {
                    Require(I < 3);
                    auto K = I == 0 ? "optionA" : I == 1 ? "optionB" : "optionC";
                    ++I;
                    J En = V["en"][K], He = V["he"][K];
                    Add(Key, Val.Str(), Label(En["label"].Str(), He["label"].Str()), V);
                    Choices.Last().Description = Label(En.Get("description"), He.Get("description"));
                    Choices.Last().Citation = Label(En.Get("citation"), He.Get("citation"));
                }
            }
            for (J PresetVal : ShittosJson["SHITTAH_PRESETS"].List(true))
            {
                auto &Preset = ShittahPresets.AddDefaulted_GetRef();
                Preset.Id = PresetVal["id"].Str();
                J PresetEn = PresetVal["en"];
                J PresetHe = PresetVal["he"];
                Preset.Name = Label(PresetEn["name"].Str(), PresetHe["name"].Str());
                Preset.Summary = Label(PresetEn.Get("summary"), PresetHe.Get("summary"));
                auto PresetEnCites = CiteList(PresetEn["citations"]);
                auto PresetHeCites = CiteList(PresetHe["citations"]);
                for (int32 CiteIdx = 0; CiteIdx < FMath::Max(PresetEnCites.Num(), PresetHeCites.Num()); ++CiteIdx)
                    Preset.Citations.Add(Label(PresetEnCites.IsValidIndex(CiteIdx) ? Cite(PresetEnCites[CiteIdx]) : FString(),
                                               PresetHeCites.IsValidIndex(CiteIdx) ? Cite(PresetHeCites[CiteIdx]) : FString()));
                if (PresetVal["options"].Has())
                    Preset.Options = PresetVal["options"].Map();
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

// Middos 4:6 and Hilchos Beis HaBechirah 4:3, read down from the blade.
TArray<FTempleStackLayer> FTempleData::SanctuaryStack()
{
    TArray<FTempleStackLayer> Layers;
    auto Add = [&](int32 Height, const TCHAR *En, const TCHAR *He, bool Hollow = false) {
        auto &L = Layers.AddDefaulted_GetRef();
        L.Height = Height;
        L.Label = Temple::Label(En, He);
        L.bHollow = Hollow;
    };
    Add(1, TEXT("Koleh Orev · iron blade"), TEXT("כלה עורב · להב ברזל"));
    Add(3, TEXT("Ma’akeh · parapet"), TEXT("מעקה · גדר הגג"));
    for (bool Upper : {true, false})
    {
        Add(1, Upper ? TEXT("Ma’azivah · roof") : TEXT("Ma’azivah · floor"),
               Upper ? TEXT("מעזיבה · גג") : TEXT("מעזיבה · רצפת העלייה"));
        Add(1, TEXT("Tikrah · cedar beams"), TEXT("תקרה · קורות ארז"));
        Add(2, TEXT("Beis Dilfa · hollow drainage space"), TEXT("בית דלפה · חלל לניקוז מים"), true);
        Add(1, TEXT("Kiyor · carved cornice"), TEXT("כיור · כרכוב מגולף"));
        Add(40, Upper ? TEXT("Aliyah · upper chamber") : TEXT("Heichal · Sanctuary"),
                Upper ? TEXT("עלייה · החדר העליון") : TEXT("היכל · הקודש"));
    }
    Add(6, TEXT("Otem · stone podium"), TEXT("אוטם · מסד אבן"));
    return Layers;
}
