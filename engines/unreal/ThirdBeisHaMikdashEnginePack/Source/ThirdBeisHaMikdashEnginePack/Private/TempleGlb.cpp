#include "TempleGlb.h"
#include "TempleJson.h"
#include "TemplePackData.h"
#include "HAL/FileManager.h"
#if __has_include("Codec/meshoptimizer.h")
THIRD_PARTY_INCLUDES_START
#include "Codec/meshoptimizer.h"
THIRD_PARTY_INCLUDES_END
#endif

namespace Temple
{
static int32 Offset(J V)
{
    return V["byteOffset"].Has() ? V["byteOffset"].Int() : 0;
}
static void Decode(J View, J E, TArray<uint8> &Bin, int32 Original)
{
#if __has_include("Codec/meshoptimizer.h")
    int32 Start = Offset(E), Length = E["byteLength"].Int(), Stride = E["byteStride"].Int(),
          Count = E["count"].Int();
    int32 Size = View["byteLength"].Int();
    Require(E["buffer"].Int() == 0 && Start <= Original - Length && Length && Count &&
            int64(Stride) * Count == Size && Size <= 536870912 - Bin.Num());
    int32 Dest = Bin.AddZeroed(Align(Size, 4));
    uint8 *Out = Bin.GetData() + Dest;
    const uint8 *In = Bin.GetData() + Start;
    FString Mode = E["mode"].Str();
    FString Filter = E.Get("filter", TEXT("NONE"));
    if (Mode == "ATTRIBUTES")
    {
        Require(Stride > 0 && Stride <= 256 && Stride % 4 == 0 &&
                meshopt_decodeVertexBuffer(Out, Count, Stride, In, Length) == 0);
        if (Filter == "OCTAHEDRAL")
        {
            Require(Stride == 4 || Stride == 8);
            meshopt_decodeFilterOct(Out, Count, Stride);
        }
        else if (Filter == "QUATERNION")
        {
            Require(Stride == 8);
            meshopt_decodeFilterQuat(Out, Count, Stride);
        }
        else if (Filter == "EXPONENTIAL")
            meshopt_decodeFilterExp(Out, Count, Stride);
        else
            Require(Filter == "NONE");
    }
    else
    {
        Require(Stride == 2 || Stride == 4);
        if (Mode == "TRIANGLES")
            Require(Count % 3 == 0 && meshopt_decodeIndexBuffer(Out, Count, Stride, In, Length) == 0);
        else
            Require(Mode == "INDICES" && meshopt_decodeIndexSequence(Out, Count, Stride, In, Length) == 0);
    }
    View.Obj()->SetNumberField(TEXT("buffer"), 0);
    View.Obj()->SetNumberField(TEXT("byteOffset"), Dest);
    View.Obj()->RemoveField(TEXT("extensions"));
#else
    throw FString(TEXT("Run install_codec.py and rebuild for compressed GLBs"));
#endif
}
// Expand quantized attributes for GLTFCore versions that require FLOAT positions and normals.
static void ExpandAttributes(J Doc, TArray<uint8> &Bin)
{
    auto Views = Doc["bufferViews"].List();
    auto Accessors = Doc["accessors"].List();
    TArray<TSharedPtr<FJsonValue>> Output = Doc["bufferViews"].V->AsArray();
    for (J Mesh : Doc["meshes"].List())
        for (J Primitive : Mesh["primitives"].List())
            for (auto &P : Primitive["attributes"].Obj()->Values)
            {
                int32 Index = J{P.Value}.Int();
                Require(Accessors.IsValidIndex(Index));
                J A = Accessors[Index];
                int32 Type = A["componentType"].Int();
                if (Type == 5126 || P.Key.StartsWith(TEXT("JOINTS_")))
                    continue;
                Require(Type >= 5120 && Type <= 5123);
                int32 Width = Type < 5122 ? 1 : 2;
                bool Signed = Type % 2 == 0;
                FString Kind = A["type"].Str();
                int32 Channels = Kind == "VEC2" ? 2 : Kind == "VEC3" ? 3 : Kind == "VEC4" ? 4 : 0;
                int32 Count = A["count"].Int(), View = A["bufferView"].Int();
                Require(Channels && Count && Views.IsValidIndex(View));
                J B = Views[View];
                int32 Stride = B["byteStride"].Has() ? B["byteStride"].Int() : Width * Channels;
                int64 Start = int64(Offset(B)) + Offset(A), Bytes = int64(Count) * Channels * 4;
                Require(Stride >= Channels * Width &&
                        Start + int64(Count - 1) * Stride + Channels * Width <= Bin.Num() &&
                        Bytes <= 536870912 - Bin.Num());
                int32 Dest = Bin.AddUninitialized(int32(Bytes));
                bool Normalized = A["normalized"].Flag();
                double Divisor = Normalized ? double((1 << (Width * 8 - int(Signed))) - 1) : 1.;
                FVector Min(MAX_dbl), Max(-MAX_dbl);
                for (int I = 0; I < Count; ++I)
                    for (int K = 0; K < Channels; ++K)
                    {
                        int32 Value = 0;
                        FMemory::Memcpy(&Value, Bin.GetData() + Start + I * Stride + K * Width, Width);
                        if (Signed)
                            Value = Width == 1 ? int8(Value) : int16(Value);
                        float Out = float(Normalized ? FMath::Max(-1., Value / Divisor) : double(Value));
                        FMemory::Memcpy(Bin.GetData() + Dest + (I * Channels + K) * 4, &Out, 4);
                        if (K < 3)
                        {
                            Min[K] = FMath::Min(Min[K], double(Out));
                            Max[K] = FMath::Max(Max[K], double(Out));
                        }
                    }
                auto NewView = MakeShared<FJsonObject>();
                NewView->SetNumberField(TEXT("buffer"), 0);
                NewView->SetNumberField(TEXT("byteLength"), Bytes);
                NewView->SetNumberField(TEXT("byteOffset"), Dest);
                A.Obj()->SetNumberField(TEXT("bufferView"), Output.Num());
                Output.Add(MakeShared<FJsonValueObject>(NewView));
                A.Obj()->SetNumberField(TEXT("byteOffset"), 0);
                A.Obj()->SetNumberField(TEXT("componentType"), 5126);
                A.Obj()->RemoveField(TEXT("normalized"));
                A.Obj()->RemoveField(TEXT("min"));
                A.Obj()->RemoveField(TEXT("max"));
                if (P.Key == "POSITION")
                {
                    TArray<TSharedPtr<FJsonValue>> Lo, Hi;
                    for (int K = 0; K < 3; ++K)
                    {
                        Lo.Add(MakeShared<FJsonValueNumber>(Min[K]));
                        Hi.Add(MakeShared<FJsonValueNumber>(Max[K]));
                    }
                    A.Obj()->SetArrayField(TEXT("min"), Lo);
                    A.Obj()->SetArrayField(TEXT("max"), Hi);
                }
            }
    Doc.Obj()->SetArrayField(TEXT("bufferViews"), Output);
}
static FTransform Local(J V)
{
    if (V["matrix"].Has())
    {
        auto A = V["matrix"].List();
        Require(A.Num() == 16);
        int Order[] = {0, 2, 1, 3};
        FMatrix M;
        for (int I = 0; I < 4; ++I)
            for (int K = 0; K < 4; ++K)
                M.M[I][K] = A[Order[I] * 4 + Order[K]].Num();
        M.SetOrigin(M.GetOrigin() * 100.);
        return FTransform(M);
    }
    FTransform T = FTransform::Identity;
    if (V["translation"].Has())
        T.SetLocation(GltfMetersToUnrealCm(V["translation"].Vec()));
    if (V["scale"].Has())
    {
        auto S = V["scale"].Vec();
        T.SetScale3D(FVector(S.X, S.Z, S.Y));
    }
    if (V["rotation"].Has())
    {
        auto Q = V["rotation"].List();
        Require(Q.Num() == 4);
        T.SetRotation(FQuat(-Q[0].Num(), -Q[2].Num(), -Q[1].Num(), Q[3].Num()).GetNormalized());
    }
    return T;
}
} // namespace Temple
FTempleGlb::~FTempleGlb()
{
    if (!Temporary.IsEmpty())
        IFileManager::Get().Delete(*Temporary);
}
void FTempleGlb::Prepare(const FString &Source)
{
    using namespace Temple;
    TArray<uint8> Raw;
    Require(FFileHelper::LoadFileToArray(Raw, *Source) && Raw.Num() >= 28, Source);
    auto Read = [&](int32 I) {
        uint32 Word;
        FMemory::Memcpy(&Word, Raw.GetData() + I, 4);
        return Word;
    };
    Require(Read(0) == 0x46546c67 && Read(4) == 2 && Read(8) == uint32(Raw.Num()) && Read(16) == 0x4e4f534a &&
            Read(12) <= uint32(Raw.Num() - 28));
    int32 N = Read(12);
    FUTF8ToTCHAR Text(reinterpret_cast<const ANSICHAR *>(Raw.GetData() + 20), N);
    J Doc = J::Parse(FString(FStringView(Text.Get(), Text.Length())));
    Require(Read(24 + N) == 0x004e4942 && Read(20 + N) == uint32(Raw.Num() - 28 - N));
    TArray<uint8> Bin;
    Bin.Append(Raw.GetData() + 28 + N, Raw.Num() - 28 - N);
    Raw.Empty();
    int32 Original = Bin.Num();
    for (J I : Doc["images"].List(true))
        Require(!I["uri"].Has());
    for (J B : Doc["buffers"].List())
        Require(!B["uri"].Has());
    for (J V : Doc["bufferViews"].List())
    {
        J E = V["extensions"];
        if (E.Has() && E["EXT_meshopt_compression"].Has())
            Decode(V, E["EXT_meshopt_compression"], Bin, Original);
        else
            Require(V["buffer"].Int() == 0 && Offset(V) <= Original - V["byteLength"].Int());
    }
    ExpandAttributes(Doc, Bin);
    auto Buffer = MakeShared<FJsonObject>();
    Buffer->SetNumberField(TEXT("byteLength"), Bin.Num());
    Doc.Obj()->SetArrayField(TEXT("buffers"), {MakeShared<FJsonValueObject>(Buffer)});
    for (auto K : {"extensionsRequired", "extensionsUsed"})
    {
        TArray<TSharedPtr<FJsonValue>> Keep;
        for (J E : Doc[K].List(true))
            if (E.Str() != "EXT_meshopt_compression" && E.Str() != "KHR_mesh_quantization")
                Keep.Add(E.V);
        if (Keep.Num())
            Doc.Obj()->SetArrayField(UTF8_TO_TCHAR(K), Keep);
        else
            Doc.Obj()->RemoveField(UTF8_TO_TCHAR(K));
    }
    // Preserve original hierarchy separately. Import one identity instance per distinct mesh,
    // so even a pipeline that bakes transforms cannot bake the era or variant into vertices.
    auto Meshes = Doc["meshes"].List();
    MeshCount = Meshes.Num();
    Require(MeshCount > 0);
    auto Input = Doc["nodes"].List();
    Nodes.SetNum(Input.Num());
    for (int32 I = 0; I < Input.Num(); ++I)
    {
        J V = Input[I];
        auto &Node = Nodes[I];
        Node.Name = V.Get("name");
        Node.Local = Local(V);
        if (V["mesh"].Has())
        {
            Node.Mesh = V["mesh"].Int();
            Require(Meshes.IsValidIndex(Node.Mesh));
        }
        for (J C : V["children"].List(true))
        {
            int32 K = C.Int();
            Require(Nodes.IsValidIndex(K) && Nodes[K].Parent == INDEX_NONE);
            Nodes[K].Parent = I;
        }
    }
    for (auto &Node : Nodes)
    {
        int Depth = 0;
        for (int32 I = Node.Parent; I >= 0; I = Nodes[I].Parent)
            Require(++Depth <= 256);
    }
    TArray<TSharedPtr<FJsonValue>> Flat, Roots;
    for (int32 I = 0; I < MeshCount; ++I)
    {
        auto V = MakeShared<FJsonObject>();
        FString Name = FString::Printf(TEXT("TBMesh%08d"), I);
        V->SetStringField(TEXT("name"), Name);
        Meshes[I].Obj()->SetStringField(TEXT("name"), Name);
        V->SetNumberField(TEXT("mesh"), I);
        Flat.Add(MakeShared<FJsonValueObject>(V));
        Roots.Add(MakeShared<FJsonValueNumber>(I));
    }
    auto Scene = MakeShared<FJsonObject>();
    Scene->SetArrayField(TEXT("nodes"), Roots);
    Doc.Obj()->SetArrayField(TEXT("nodes"), Flat);
    Doc.Obj()->SetArrayField(TEXT("scenes"), {MakeShared<FJsonValueObject>(Scene)});
    Doc.Obj()->SetNumberField(TEXT("scene"), 0);
    Doc.Obj()->RemoveField(TEXT("animations"));
    Doc.Obj()->RemoveField(TEXT("skins"));
    // Tune the temporary glTF before translation, preserving all authored texture maps.
    for (auto Material : Doc["materials"].List(true))
    {
        const FString Name = Material.Get("name");
        auto Pbr = Material["pbrMetallicRoughness"];
        if (!Pbr.Has())
            continue;
        double Metal = 0, Rough = .84;
        if (Name.Contains(TEXT("paroch")) || Name.Contains(TEXT("curtain")))
        {
            // Keep independent front and back tapestry primitives single-sided.
            if (!Name.Contains(TEXT("Tapestry")))
                Material.Obj()->SetBoolField(TEXT("doubleSided"), true);
            Rough = .98;
        }
        else if (Name.Contains(TEXT("inGold")) || Name.Contains(TEXT("inCarved")) ||
                 Name.Contains(TEXT("inSatin")) || Name.Contains(TEXT("pureGold (room)")) ||
                 Name.Contains(TEXT("pureGold (carved)")) || Name.Contains(TEXT("pureGold (satin)")))
        {
            Metal = .97;
            Rough = Name.Contains(TEXT("satin")) ? .32 : .19;
        }
        else if (Name.Contains(TEXT("water")))
            Rough = .08;
        else if (!Name.Contains(TEXT("limestone")))
            continue;
        Pbr.Obj()->SetNumberField(TEXT("metallicFactor"), Metal);
        Pbr.Obj()->SetNumberField(TEXT("roughnessFactor"), Rough);
    }
    FString Json = Doc.Dump();
    FTCHARToUTF8 Utf(*Json);
    int32 Len = Align(Utf.Length(), 4);
    auto Put = [&](uint32 Word) { Raw.Append(reinterpret_cast<const uint8 *>(&Word), 4); };
    Put(0x46546c67);
    Put(2);
    Put(28 + Len + Bin.Num());
    Put(Len);
    Put(0x4e4f534a);
    Raw.Append(reinterpret_cast<const uint8 *>(Utf.Get()), Utf.Length());
    while (Raw.Num() % 4)
        Raw.Add(32);
    Put(Bin.Num());
    Put(0x004e4942);
    Raw.Append(Bin);
    Temporary = FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir() /
                                                  (FGuid::NewGuid().ToString() + TEXT(".glb")));
    Require(FFileHelper::SaveArrayToFile(Raw, *Temporary));
}
