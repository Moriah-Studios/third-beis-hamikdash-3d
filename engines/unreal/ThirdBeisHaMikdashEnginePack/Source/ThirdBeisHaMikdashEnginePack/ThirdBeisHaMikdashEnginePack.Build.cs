using UnrealBuildTool;

public class ThirdBeisHaMikdashEnginePack : ModuleRules
{
    public ThirdBeisHaMikdashEnginePack(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new[] {
            "Core", "CoreUObject", "Engine", "UMG", "HTTP"
        });
        PrivateDependencyModuleNames.AddRange(new[] {
            "Json", "JsonUtilities", "InterchangeCore", "InterchangeEngine",
            "InterchangeImport", "ProceduralMeshComponent", "Slate", "SlateCore"
        });
        AddEngineThirdPartyPrivateStaticDependencies(Target, "zlib", "OpenSSL");
        bUseUnity = false;
        bEnableExceptions = true;
    }
}
