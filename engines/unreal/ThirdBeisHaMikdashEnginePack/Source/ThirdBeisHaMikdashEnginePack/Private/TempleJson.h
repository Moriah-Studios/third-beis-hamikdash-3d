#pragma once
#include "CoreMinimal.h"
#include "Dom/JsonObject.h"
#include "Dom/JsonValue.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "Serialization/JsonWriter.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"

namespace Temple
{
inline void Require(bool Ok, FString Reason = TEXT("Invalid Engine Pack data"))
{
    if (!Ok)
        throw Reason;
}
template <typename KeyT>
inline FString JsonKey(const KeyT &Key)
{
    return FString(*Key);
}
inline bool Safe(const FString &Path)
{
    if (Path.IsEmpty() || Path.Len() > 240 || Path.StartsWith(TEXT("/")) || Path.Contains(TEXT("..")) ||
        Path.Contains(TEXT("//")))
        return false;
    for (TCHAR C : Path)
        if (!FChar::IsAlnum(C) && C != '/' && C != '_' && C != '-' && C != '.')
            return false;
    return true;
}
struct J
{
    TSharedPtr<FJsonValue> V;
    static J Parse(const FString &S)
    {
        J R;
        Require(FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(S), R.V), TEXT("Invalid JSON"));
        return R;
    }
    static J File(const FString &P)
    {
        FString S;
        Require(FFileHelper::LoadFileToString(S, *P), P);
        return Parse(S);
    }
    FString Dump() const
    {
        FString S;
        FJsonSerializer::Serialize(Obj().ToSharedRef(), TJsonWriterFactory<>::Create(&S));
        return S;
    }
    bool Has() const
    {
        return V.IsValid() && !V->IsNull();
    }
    TSharedPtr<FJsonObject> Obj() const
    {
        Require(Has() && V->Type == EJson::Object);
        return V->AsObject();
    }
    J operator[](const char *K) const
    {
        return {Obj()->Values.FindRef(UTF8_TO_TCHAR(K))};
    }
    TArray<J> List(bool Optional = false) const
    {
        TArray<J> Out;
        if (Optional && !Has())
            return Out;
        Require(Has() && V->Type == EJson::Array);
        for (auto &I : V->AsArray())
            Out.Add(J{I});
        return Out;
    }
    FString Str() const
    {
        Require(Has() && V->Type == EJson::String);
        return V->AsString();
    }
    FString Get(const char *K, FString Default = {}) const
    {
        J A = (*this)[K];
        return A.Has() ? A.Str() : Default;
    }
    double Num() const
    {
        Require(Has() && V->Type == EJson::Number && FMath::IsFinite(V->AsNumber()));
        return V->AsNumber();
    }
    int32 Int() const
    {
        double D = Num();
        Require(D >= 0 && D <= MAX_int32 && int32(D) == D);
        return int32(D);
    }
    bool Flag() const
    {
        if (!Has())
            return false;
        Require(V->Type == EJson::Boolean);
        return V->AsBool();
    }
    FVector Vec() const
    {
        auto A = List();
        Require(A.Num() == 3);
        return FVector(A[0].Num(), A[1].Num(), A[2].Num());
    }
    TArray<FString> Strings() const
    {
        TArray<FString> A;
        for (J I : List())
            A.Add(I.Str());
        return A;
    }
    TMap<FString, FString> Map() const
    {
        TMap<FString, FString> A;
        for (auto &I : Obj()->Values)
            A.Add(JsonKey(I.Key), J{I.Value}.Str());
        return A;
    }
};
} // namespace Temple
