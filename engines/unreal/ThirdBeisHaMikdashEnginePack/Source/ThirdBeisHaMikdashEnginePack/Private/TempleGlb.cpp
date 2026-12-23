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
// Expand quantized attributes for GLTFCore versions that require FLOAT positions and normals,
// and strip custom WebGL shader attributes (_ADYE, _ASHORE, etc.) unused by Unreal Interchange.
static void ExpandAttributes(J Doc, TArray<uint8> &Bin)
{
    auto Views = Doc["bufferViews"].List();
    auto Accessors = Doc["accessors"].List();
    TArray<TSharedPtr<FJsonValue>> Output = Doc["bufferViews"].V->AsArray();
    for (J Mesh : Doc["meshes"].List())
        for (J Primitive : Mesh["primitives"].List())
        {
            TArray<FString> RemoveAttrs;
            for (auto &P : Primitive["attributes"].Obj()->Values)
            {
                const FString AttrKey = JsonKey(P.Key);
                if (AttrKey.StartsWith(TEXT("_")) || AttrKey.StartsWith(TEXT("JOINTS_")) ||
                    AttrKey.StartsWith(TEXT("WEIGHTS_")))
                {
                    RemoveAttrs.Add(AttrKey);
                    continue;
                }
                int32 Index = J{P.Value}.Int();
                Require(Accessors.IsValidIndex(Index));
                J A = Accessors[Index];
                int32 Type = A["componentType"].Int();
                if (Type == 5126)
                    continue;
                Require(Type >= 5120 && Type <= 5123);
                int32 Width = Type < 5122 ? 1 : 2;
                bool Signed = Type % 2 == 0;
                FString Kind = A["type"].Str();
                int32 Channels = Kind == "SCALAR" ? 1 : Kind == "VEC2" ? 2 : Kind == "VEC3" ? 3 : Kind == "VEC4" ? 4 : 0;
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
                if (AttrKey == TEXT("POSITION"))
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
            for (const FString &Key : RemoveAttrs)
                Primitive["attributes"].Obj()->RemoveField(Key);
        }
    Doc.Obj()->SetArrayField(TEXT("bufferViews"), Output);
}

static void ReadGpuInstances(J NodeVal, J Doc, const TArray<uint8> &Bin, TArray<FTransform> &OutInstances)
{
    J Ext = NodeVal["extensions"];
    if (!Ext.Has())
        return;
    J Inst = Ext["EXT_mesh_gpu_instancing"];
    if (!Inst.Has() || !Inst["attributes"].Has())
        return;
    J Attrs = Inst["attributes"];
    auto Accessors = Doc["accessors"].List();
    auto Views = Doc["bufferViews"].List();

    auto ReadFloatVec = [&](const char *Name, int32 ExpectedChannels, TArray<float> &Out, int32 &OutCount) -> bool {
        if (!Attrs[Name].Has())
            return false;
        const int32 AccIdx = Attrs[Name].Int();
        Require(Accessors.IsValidIndex(AccIdx));
        J A = Accessors[AccIdx];
        const int32 Count = A["count"].Int();
        const int32 ViewIdx = A["bufferView"].Int();
        const int32 CompType = A["componentType"].Int();
        Require(Count > 0 && Views.IsValidIndex(ViewIdx) && CompType == 5126);
        J B = Views[ViewIdx];
        const int32 Stride = B["byteStride"].Has() ? B["byteStride"].Int() : ExpectedChannels * 4;
        const int64 Start = int64(Offset(B)) + Offset(A);
        Require(Stride >= ExpectedChannels * 4 &&
                Start + int64(Count - 1) * Stride + ExpectedChannels * 4 <= Bin.Num());
        Out.SetNumUninitialized(Count * ExpectedChannels);
        for (int32 I = 0; I < Count; ++I)
            FMemory::Memcpy(Out.GetData() + I * ExpectedChannels, Bin.GetData() + Start + int64(I) * Stride, ExpectedChannels * 4);
        OutCount = Count;
        return true;
    };

    TArray<float> Pos, Rot, Scl;
    int32 CountPos = 0, CountRot = 0, CountScl = 0;
    const bool bPos = ReadFloatVec("TRANSLATION", 3, Pos, CountPos);
    const bool bRot = ReadFloatVec("ROTATION", 4, Rot, CountRot);
    const bool bScl = ReadFloatVec("SCALE", 3, Scl, CountScl);
    const int32 Count = FMath::Max3(CountPos, CountRot, CountScl);
    if (Count <= 0)
        return;
    OutInstances.Reserve(Count);
    for (int32 I = 0; I < Count; ++I)
    {
        FTransform T = FTransform::Identity;
        if (bPos && I < CountPos)
            T.SetLocation(GltfMetersToUnrealCm(FVector(Pos[I * 3], Pos[I * 3 + 1], Pos[I * 3 + 2])));
        if (bRot && I < CountRot)
            T.SetRotation(FQuat(-Rot[I * 4], -Rot[I * 4 + 2], -Rot[I * 4 + 1], Rot[I * 4 + 3]).GetNormalized());
        if (bScl && I < CountScl)
            T.SetScale3D(FVector(Scl[I * 3], Scl[I * 3 + 2], Scl[I * 3 + 1]));
        OutInstances.Add(T);
    }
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
    RawImages.Reset();
    {
        auto ImgViews = Doc["bufferViews"].List(true);
        for (J Img : Doc["images"].List(true))
        {
            FTempleGlbImage OutImg;
            if (Img["bufferView"].Has())
            {
                const int32 VIdx = Img["bufferView"].Int();
                if (ImgViews.IsValidIndex(VIdx))
                {
                    J BV = ImgViews[VIdx];
                    const int64 Start = Offset(BV);
                    const int64 Len = BV["byteLength"].Int();
                    if (Start >= 0 && Len > 0 && Start + Len <= Bin.Num())
                    {
                        OutImg.Compressed.Append(Bin.GetData() + Start, int32(Len));
                        const FString Mime = Img.Get("mimeType").ToLower();
                        OutImg.bPng = Mime.Contains(TEXT("png"))
                            || (Len >= 8 && OutImg.Compressed[0] == 0x89 && OutImg.Compressed[1] == 0x50
                                && OutImg.Compressed[2] == 0x4E && OutImg.Compressed[3] == 0x47);
                    }
                }
            }
            RawImages.Add(MoveTemp(OutImg));
        }
    }
    auto Buffer = MakeShared<FJsonObject>();
    Buffer->SetNumberField(TEXT("byteLength"), Bin.Num());
    Doc.Obj()->SetArrayField(TEXT("buffers"), {MakeShared<FJsonValueObject>(Buffer)});
    for (auto K : {"extensionsRequired", "extensionsUsed"})
    {
        TArray<TSharedPtr<FJsonValue>> Keep;
        for (J E : Doc[K].List(true))
        {
            const FString ExtName = E.Str();
            if (ExtName != "EXT_meshopt_compression" && ExtName != "KHR_mesh_quantization" &&
                ExtName != "EXT_mesh_gpu_instancing" && ExtName != "KHR_materials_sheen" &&
                ExtName != "KHR_materials_clearcoat" && ExtName != "KHR_materials_ior" &&
                ExtName != "KHR_materials_specular")
                Keep.Add(E.V);
        }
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
    MeshMaterials.SetNum(MeshCount);
    for (int32 I = 0; I < MeshCount; ++I)
    {
        for (J Prim : Meshes[I]["primitives"].List(true))
            MeshMaterials[I].Add(Prim["material"].Has() ? Prim["material"].Int() : INDEX_NONE);
    }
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
            ReadGpuInstances(V, Doc, Bin, Node.Instances);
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
    auto HasToken = [](const FString &Lower, const TCHAR *Token) -> bool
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
    };

    auto TexList = Doc["textures"].List(true);
    auto SamplerList = Doc["samplers"].List(true);
    auto ResolveTex = [&](J TexInfo, int32 &OutImg, bool &OutClampS, bool &OutClampT)
    {
        if (!TexInfo.Has() || !TexInfo["index"].Has())
            return;
        const int32 TexIdx = TexInfo["index"].Int();
        if (!TexList.IsValidIndex(TexIdx))
            return;
        J TexObj = TexList[TexIdx];
        if (TexObj["source"].Has())
        {
            const int32 ImgIdx = TexObj["source"].Int();
            if (RawImages.IsValidIndex(ImgIdx) && !RawImages[ImgIdx].Compressed.IsEmpty())
                OutImg = ImgIdx;
        }
        if (TexObj["sampler"].Has())
        {
            const int32 SampIdx = TexObj["sampler"].Int();
            if (SamplerList.IsValidIndex(SampIdx))
            {
                J Samp = SamplerList[SampIdx];
                if (Samp["wrapS"].Has())
                    OutClampS = Samp["wrapS"].Int() == 33071;
                if (Samp["wrapT"].Has())
                    OutClampT = Samp["wrapT"].Int() == 33071;
            }
        }
    };

    Materials.Reset();
    for (auto Material : Doc["materials"].List(true))
    {
        FTempleGlbMaterial MatInfo;
        MatInfo.Name = Material.Get("name");
        MatInfo.AlphaMode = Material.Get("alphaMode", TEXT("OPAQUE"));
        if (Material["alphaCutoff"].Has())
            MatInfo.AlphaCutoff = float(Material["alphaCutoff"].Num());
        MatInfo.bDoubleSided = Material["doubleSided"].Has() && Material["doubleSided"].Flag();
        if (J MatExtPre = Material["extensions"]; MatExtPre.Has() && MatExtPre.Obj().IsValid())
        {
            MatInfo.bUnlit = MatExtPre["KHR_materials_unlit"].Has();
            float EmissiveMult = 1.f;
            if (J EmExt = MatExtPre["KHR_materials_emissive_strength"]; EmExt.Has() && EmExt["emissiveStrength"].Has())
                EmissiveMult = FMath::Max(0.f, float(EmExt["emissiveStrength"].Num()));
            if (J Em = Material["emissiveFactor"]; Em.Has() && Em.V.IsValid() && Em.V->Type == EJson::Array)
            {
                auto EA = Em.V->AsArray();
                if (EA.Num() >= 3)
                    MatInfo.EmissiveFactor = FLinearColor(
                        float(EA[0]->AsNumber()) * EmissiveMult,
                        float(EA[1]->AsNumber()) * EmissiveMult,
                        float(EA[2]->AsNumber()) * EmissiveMult, 1.f);
            }
        }
        else if (J Em = Material["emissiveFactor"]; Em.Has() && Em.V.IsValid() && Em.V->Type == EJson::Array)
        {
            auto EA = Em.V->AsArray();
            if (EA.Num() >= 3)
                MatInfo.EmissiveFactor = FLinearColor(
                    float(EA[0]->AsNumber()), float(EA[1]->AsNumber()), float(EA[2]->AsNumber()), 1.f);
        }

        // Strip heavy optional glTF shader extensions so runtime Shipping builds reuse the single fast pre-cooked
        // MI_Default_* PBR master shader instead of JIT-compiling M_Sheen/M_ClearCoat/M_SpecularGlossiness on Vulkan.
        if (J MatExt = Material["extensions"]; MatExt.Has() && MatExt.Obj().IsValid())
        {
            MatExt.Obj()->RemoveField(TEXT("KHR_materials_sheen"));
            MatExt.Obj()->RemoveField(TEXT("KHR_materials_clearcoat"));
            MatExt.Obj()->RemoveField(TEXT("KHR_materials_ior"));
            MatExt.Obj()->RemoveField(TEXT("KHR_materials_specular"));
            if (MatExt.Obj()->Values.IsEmpty())
                Material.Obj()->RemoveField(TEXT("extensions"));
        }

        const FString Name = MatInfo.Name;
        const FString Lower = Name.ToLower();

        // Preserve foot/figure contact shadow decals as unlit/transparent grounding planes.
        const bool bContactShadow = Lower.Contains(TEXT("contact-shadow")) ||
                                    Lower.Contains(TEXT("contact_shadow")) ||
                                    Lower.Contains(TEXT("contactshadow")) ||
                                    Lower.Contains(TEXT("figure-shadow")) ||
                                    Lower.Contains(TEXT("ao-disc")) ||
                                    Lower.Contains(TEXT("foot-ao"));
        auto RecordTexturesAndPush = [&]()
        {
            ResolveTex(Material["normalTexture"], MatInfo.NormalImage, MatInfo.NormalClampS, MatInfo.NormalClampT);
            ResolveTex(Material["occlusionTexture"], MatInfo.OcclusionImage, MatInfo.OccClampS, MatInfo.OccClampT);
            ResolveTex(Material["emissiveTexture"], MatInfo.EmissiveImage, MatInfo.EmissiveClampS, MatInfo.EmissiveClampT);
            if (J Norm = Material["normalTexture"]; Norm.Has() && Norm["scale"].Has())
                MatInfo.NormalScale = float(Norm["scale"].Num());
            if (J Occ = Material["occlusionTexture"]; Occ.Has() && Occ["strength"].Has())
                MatInfo.OcclusionStrength = float(Occ["strength"].Num());
            if (J PbrRead = Material["pbrMetallicRoughness"]; PbrRead.Has())
            {
                ResolveTex(PbrRead["baseColorTexture"], MatInfo.BaseColorImage, MatInfo.BaseClampS, MatInfo.BaseClampT);
                ResolveTex(PbrRead["metallicRoughnessTexture"], MatInfo.MetallicRoughnessImage, MatInfo.MRClampS, MatInfo.MRClampT);
                if (J BT = PbrRead["baseColorTexture"]; BT.Has() && BT["extensions"].Has())
                {
                    if (J Xf = BT["extensions"]["KHR_texture_transform"]; Xf.Has())
                    {
                        if (J Sc = Xf["scale"]; Sc.Has() && Sc.V.IsValid() && Sc.V->Type == EJson::Array && Sc.V->AsArray().Num() >= 2)
                            MatInfo.BaseUvScale = FVector2f(float(Sc.V->AsArray()[0]->AsNumber()), float(Sc.V->AsArray()[1]->AsNumber()));
                        if (J Of = Xf["offset"]; Of.Has() && Of.V.IsValid() && Of.V->Type == EJson::Array && Of.V->AsArray().Num() >= 2)
                            MatInfo.BaseUvOffset = FVector2f(float(Of.V->AsArray()[0]->AsNumber()), float(Of.V->AsArray()[1]->AsNumber()));
                    }
                }
                if (J BC = PbrRead["baseColorFactor"]; BC.Has() && BC.V.IsValid() && BC.V->Type == EJson::Array)
                {
                    auto CA = BC.V->AsArray();
                    if (CA.Num() >= 3)
                        MatInfo.BaseColorFactor = FLinearColor(
                            float(CA[0]->AsNumber()), float(CA[1]->AsNumber()), float(CA[2]->AsNumber()),
                            CA.Num() >= 4 ? float(CA[3]->AsNumber()) : 1.f);
                }
                if (PbrRead["metallicFactor"].Has())
                    MatInfo.MetallicFactor = float(PbrRead["metallicFactor"].Num());
                if (PbrRead["roughnessFactor"].Has())
                    MatInfo.RoughnessFactor = float(PbrRead["roughnessFactor"].Num());
            }
            MatInfo.bDoubleSided = Material["doubleSided"].Has() && Material["doubleSided"].Flag();
            Materials.Add(MoveTemp(MatInfo));
        };
        if (bContactShadow)
        {
            RecordTexturesAndPush();
            continue;
        }

        const bool bCloth = Name.Contains(TEXT("paroch")) || Name.Contains(TEXT("curtain"));
        const bool bTapestry = Name.Contains(TEXT("Tapestry"));
        const bool bOpaque = Material.Get("alphaMode", TEXT("OPAQUE")) == TEXT("OPAQUE");
        const bool bExplicitDoubleSided = Material["doubleSided"].Has() && Material["doubleSided"].Flag();

        // AAA Phase 5 character material classification (check hair/beard/brow before eye so
        // "eyebrow" maps to hair; use token matching for brow/eye/hand/ear so words like "brown",
        // "hearth", "earth", or "Tzeltzal of the left hand" never misclassify).
        const bool bMishkanCovering = Lower.Contains(TEXT("goat-hair")) || Lower.Contains(TEXT("ram-skin")) ||
                                      Lower.Contains(TEXT("tachash")) || Lower.Contains(TEXT("yerios"));
        const bool bNonCharacterProp = Lower.Contains(TEXT("tzeltzal")) || Lower.Contains(TEXT("cymbal")) ||
                                       Lower.Contains(TEXT("surface")) || Lower.Contains(TEXT("interface")) ||
                                       Lower.Contains(TEXT("facade")) || Lower.Contains(TEXT("handle")) ||
                                       Lower.Contains(TEXT("wick"));
        const bool bCharHair = !bMishkanCovering && (
            Lower.Contains(TEXT("hair")) || Lower.Contains(TEXT("beard")) ||
            Lower.Contains(TEXT("eyebrow")) || HasToken(Lower, TEXT("brow")) ||
            HasToken(Lower, TEXT("brows")) || Lower.Contains(TEXT("peyah")) ||
            Lower.Contains(TEXT("peyos")) || Lower.Contains(TEXT("mustache")) ||
            Lower.Contains(TEXT("shtreimel")));
        const bool bCharEye = !bCharHair && (
            HasToken(Lower, TEXT("eye")) || HasToken(Lower, TEXT("eyes")) ||
            Lower.Contains(TEXT("cornea")) || Lower.Contains(TEXT("iris")) ||
            Lower.Contains(TEXT("sclera")) || Lower.Contains(TEXT("pupil")));
        const bool bCharSkin = !bMishkanCovering && !bNonCharacterProp && !bCharHair && !bCharEye && (
            Lower.Contains(TEXT("skin")) || Lower.Contains(TEXT("face")) ||
            Lower.Contains(TEXT("cheek")) || Lower.Contains(TEXT("neck")) ||
            HasToken(Lower, TEXT("hand")) || HasToken(Lower, TEXT("hands")) ||
            HasToken(Lower, TEXT("ear")) || HasToken(Lower, TEXT("ears")));
        const bool bCharSilk = !bCloth && !bNonCharacterProp && (
            Lower.Contains(TEXT("bekishe")) || Lower.Contains(TEXT("silk")) ||
            Lower.Contains(TEXT("kapota")) || Lower.Contains(TEXT("satin-coat")) ||
            Lower.Contains(TEXT("gartel")));
        const bool bCharVelvet = !bCloth && !bNonCharacterProp && !bCharSilk && (
            Lower.Contains(TEXT("velvet")) || Lower.Contains(TEXT("kippah")) ||
            Lower.Contains(TEXT("kippot")) || Lower.Contains(TEXT("yarmulke")) ||
            Lower.Contains(TEXT("spodik")));
        const bool bCharCloth = !bCloth && !bNonCharacterProp && !bCharSilk && !bCharVelvet && !bCharHair && (
            Lower.Contains(TEXT("linen")) || Lower.Contains(TEXT("tashbetz")) ||
            Lower.Contains(TEXT("techeiles")) || Lower.Contains(TEXT("argaman")) ||
            Lower.Contains(TEXT("meil")) || Lower.Contains(TEXT("kesones")) ||
            Lower.Contains(TEXT("avnet")) || Lower.Contains(TEXT("ephod")) ||
            Lower.Contains(TEXT("bigdei-lavan")) || Lower.Contains(TEXT("levi-robe")) ||
            Lower.Contains(TEXT("levi-sash")) || Lower.Contains(TEXT("dyed-wool")) ||
            Lower.Contains(TEXT("wool")) || Lower.Contains(TEXT("robe")) ||
            Lower.Contains(TEXT("tunic")) || Lower.Contains(TEXT("har-habayis-cloth")) ||
            Lower.Contains(TEXT("har-habayis-far-cloth")) || Lower.Contains(TEXT("cloth")));

        // Keep opaque masonry and independent front/back tapestry primitives single-sided
        // unless the source glTF explicitly marks the material double-sided.
        if ((bCloth || bCharCloth || bCharSilk || bCharVelvet) && !bTapestry)
            Material.Obj()->SetBoolField(TEXT("doubleSided"), true);
        else if (bOpaque && !bExplicitDoubleSided)
            Material.Obj()->SetBoolField(TEXT("doubleSided"), false);

        // Preserve occlusionTexture and default strength when unset.
        auto Occlusion = Material["occlusionTexture"];
        if (Occlusion.Has())
        {
            const double Strength = Occlusion["strength"].Has()
                ? FMath::Clamp(Occlusion["strength"].Num(), 0.0, 1.0)
                : 0.85;
            Occlusion.Obj()->SetNumberField(TEXT("strength"), Strength);
        }

        // Preserve authored normalTexture scale cleanly.
        auto Normal = Material["normalTexture"];
        if (Normal.Has() && Normal["scale"].Has())
            Normal.Obj()->SetNumberField(TEXT("scale"), FMath::Max(0.0, Normal["scale"].Num()));

        auto Pbr = Material["pbrMetallicRoughness"];
        if (!Pbr.Has())
        {
            RecordTexturesAndPush();
            continue;
        }

        const bool bWater = Lower.Contains(TEXT("water"));
        const bool bGoldFloor = Name.Contains(TEXT("inFloor")) || Name.Contains(TEXT("goldFloor")) ||
                                Lower.Contains(TEXT("sanctuary-floor"));
        const bool bWetStone = Lower.Contains(TEXT("wet-stone")) || Lower.Contains(TEXT("wet_stone")) ||
                               Lower.Contains(TEXT("kiyor-basin")) || Lower.Contains(TEXT("stream-edge"));
        const bool bGold = Lower.Contains(TEXT("gold")) || Lower.Contains(TEXT("zahav")) ||
                           Lower.Contains(TEXT("tzitz")) || Name.Contains(TEXT("inGold")) ||
                           Name.Contains(TEXT("inCarved")) || Name.Contains(TEXT("inSatin")) ||
                           Lower.Contains(TEXT("heichal-wall")) || Lower.Contains(TEXT("devir-wall"));
        const bool bBronzeSilver = Lower.Contains(TEXT("bronze")) || Lower.Contains(TEXT("silver")) ||
                                   Lower.Contains(TEXT("nikanor")) || Lower.Contains(TEXT("kesef")) ||
                                   Lower.Contains(TEXT("brass")) || Lower.Contains(TEXT("copper")) ||
                                   Lower.Contains(TEXT("metal"));
        const bool bMarble = Lower.Contains(TEXT("shish")) || Lower.Contains(TEXT("kachal")) ||
                             Lower.Contains(TEXT("marmora")) || Lower.Contains(TEXT("marble")) ||
                             Lower.Contains(TEXT("wave")) || Lower.Contains(TEXT("opus"));
        const bool bCedarWood = Lower.Contains(TEXT("cedar")) || Lower.Contains(TEXT("wood")) ||
                                Lower.Contains(TEXT("timber")) || Lower.Contains(TEXT("coffer"));
        const bool bAltPlaster = Lower.Contains(TEXT("whitewash")) || Lower.Contains(TEXT("soot")) ||
                                 Lower.Contains(TEXT("tapuach")) || HasToken(Lower, TEXT("ash")) ||
                                 HasToken(Lower, TEXT("ashes")) || Lower.Contains(TEXT("plaster")) ||
                                 Lower.Contains(TEXT("hearth"));
        const bool bLimestone = bAltPlaster ||
                                Lower.Contains(TEXT("limestone")) || Lower.Contains(TEXT("pavement")) ||
                                Lower.Contains(TEXT("courtyard")) || Lower.Contains(TEXT("stone")) ||
                                Lower.Contains(TEXT("evenhashtiyah")) || Lower.Contains(TEXT("masonry")) ||
                                Lower.Contains(TEXT("ashlar")) || Lower.Contains(TEXT("bedrock")) ||
                                Lower.Contains(TEXT("sikra")) || Lower.Contains(TEXT("altar")) ||
                                Lower.Contains(TEXT("mizbeach")) || Lower.Contains(TEXT("stair")) ||
                                Lower.Contains(TEXT("step")) || Lower.Contains(TEXT("ramp")) ||
                                Lower.Contains(TEXT("wall")) || Lower.Contains(TEXT("facade")) ||
                                HasToken(Lower, TEXT("sid"));

        // Keep brushed Sanctuary gold floor micro-relief whisper-subtle so reflections stay smooth.
        if (bGoldFloor && Normal.Has())
        {
            const double CurrentScale = Normal["scale"].Has() ? Normal["scale"].Num() : 1.0;
            Normal.Obj()->SetNumberField(TEXT("scale"), FMath::Min(CurrentScale, 0.04));
        }

        // glTF 2.0 defaults omitted metallicFactor to 1.0 (pure mirror metal).
        // Default non-metal architectural materials to dielectric 0.0 so marble/stone never turns into blue chrome.
        const bool bExplicitMetal = Pbr["metallicFactor"].Has();
        double Metal = bExplicitMetal ? FMath::Clamp(Pbr["metallicFactor"].Num(), 0.0, 1.0) : 0.0;
        double Rough = Pbr["roughnessFactor"].Has() ? FMath::Clamp(Pbr["roughnessFactor"].Num(), 0.08, 1.0) : 0.78;
        bool bWriteMetal = !bExplicitMetal || (Pbr["metallicFactor"].Num() > 1.0) || (Pbr["metallicFactor"].Num() < 0.0);
        bool bWriteRough = !Pbr["roughnessFactor"].Has() || (Pbr["roughnessFactor"].Num() > 1.0);

        if (bCloth || bTapestry || Lower.Contains(TEXT("ephod")))
        {
            Metal = 0.0;
            Rough = 0.94;
            bWriteMetal = bWriteRough = true;
        }
        else if (bCharSkin)
        {
            // AAA Phase 5 satin skin calibrated for warm coral-amber wrap/SSS shading.
            Metal = 0.0;
            Rough = 0.54;
            bWriteMetal = bWriteRough = true;
        }
        else if (bCharEye)
        {
            // Crisp glossy cornea for live sky/sun catch-lights.
            Metal = 0.0;
            Rough = 0.09;
            bWriteMetal = bWriteRough = true;
        }
        else if (bCharHair)
        {
            // Matte anisotropic hair/beard/brow for root-to-tip sculptural depth.
            Metal = 0.0;
            Rough = 0.85;
            bWriteMetal = bWriteRough = true;
        }
        else if (bCharSilk)
        {
            Metal = 0.0;
            Rough = 0.68;
            bWriteMetal = bWriteRough = true;
        }
        else if (bCharVelvet)
        {
            Metal = 0.0;
            Rough = 0.90;
            bWriteMetal = bWriteRough = true;
        }
        else if (bCharCloth)
        {
            Metal = 0.0;
            Rough = 0.86;
            bWriteMetal = bWriteRough = true;
        }
        else if (bGoldFloor)
        {
            // Phase 6 brushed reflective gilded Sanctuary floor synced with web inFloor/goldFloor.
            Metal = 0.96;
            Rough = 0.34;
            bWriteMetal = bWriteRough = true;
        }
        else if (bWetStone)
        {
            // Wet stone margins beside the Kiyor and prophetic water channel.
            Metal = 0.0;
            Rough = 0.22;
            bWriteMetal = bWriteRough = true;
        }
        else if (bGold)
        {
            Metal = 0.95;
            Rough = Lower.Contains(TEXT("satin")) ? 0.34 : 0.24;
            bWriteMetal = bWriteRough = true;
        }
        else if (bBronzeSilver)
        {
            Metal = 0.92;
            Rough = Lower.Contains(TEXT("silver")) ? 0.24 : 0.30;
            bWriteMetal = bWriteRough = true;
        }
        else if (bWater)
        {
            Metal = 0.0;
            Rough = 0.08;
            bWriteMetal = bWriteRough = true;
        }
        else if (bMarble)
        {
            // Honed Jerusalem marble (Avnei Shish, Kachal, Marmora) — strictly dielectric, never chrome.
            Metal = 0.0;
            Rough = 0.44;
            bWriteMetal = bWriteRough = true;
        }
        else if (bCedarWood)
        {
            Metal = 0.0;
            Rough = 0.64;
            bWriteMetal = bWriteRough = true;
        }
        else if (bLimestone)
        {
            Metal = 0.0;
            Rough = bAltPlaster ? 0.94 : 0.84;
            bWriteMetal = bWriteRough = true;
        }

        // Clamp baseColorFactor RGB to valid glTF [0, 1] and prevent flat black crush on dark woven garments.
        auto BaseColor = Pbr["baseColorFactor"];
        if (BaseColor.Has() && BaseColor.V.IsValid() && BaseColor.V->Type == EJson::Array)
        {
            auto Channels = BaseColor.V->AsArray();
            if (Channels.Num() >= 3)
            {
                bool bChanged = false;
                const bool bLiftCloth = (bCharSilk || bCharVelvet || bCharCloth);
                for (int32 C = 0; C < 3; ++C)
                {
                    if (!Channels[C].IsValid() || Channels[C]->Type != EJson::Number)
                        continue;
                    const double Val = Channels[C]->AsNumber();
                    if (!FMath::IsFinite(Val))
                        continue;
                    const double Clamped = FMath::Clamp(Val, bLiftCloth ? 0.045 : 0.0, 1.0);
                    if (Clamped != Val)
                    {
                        Channels[C] = MakeShared<FJsonValueNumber>(Clamped);
                        bChanged = true;
                    }
                }
                if (bChanged)
                    Pbr.Obj()->SetArrayField(TEXT("baseColorFactor"), Channels);
            }
        }

        // Enforce Specular-AA roughness floor (>= 0.08 metals/water/eyes, >= 0.24 dielectric masonry/stone).
        const double MinRough = (bWater || bCharEye || Metal >= 0.5) ? 0.08 : 0.24;
        if (Rough < MinRough)
        {
            Rough = MinRough;
            bWriteRough = true;
        }
        Rough = FMath::Clamp(Rough, MinRough, 1.0);
        Metal = FMath::Clamp(Metal, 0.0, 1.0);

        if (bWriteMetal)
            Pbr.Obj()->SetNumberField(TEXT("metallicFactor"), Metal);
        if (bWriteRough)
            Pbr.Obj()->SetNumberField(TEXT("roughnessFactor"), Rough);
        RecordTexturesAndPush();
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
