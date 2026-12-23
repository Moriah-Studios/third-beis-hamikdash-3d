using UnrealBuildTool;

public class ThirdBeisHaMikdashEnginePack : ModuleRules
{
    public ThirdBeisHaMikdashEnginePack(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new[] {
            "Core", "CoreUObject", "Engine", "UMG", "HTTP", "Slate", "SlateCore", "Niagara"
        });
        PrivateDependencyModuleNames.AddRange(new[] {
            "ApplicationCore", "Json", "JsonUtilities", "ImageWrapper", "InterchangeCore", "InterchangeEngine",
            "InterchangeImport", "InterchangePipelines", "ProceduralMeshComponent", "InputCore", "HeadMountedDisplay", "XRBase"
        });
        AddEngineThirdPartyPrivateStaticDependencies(Target, "zlib", "OpenSSL");
        bUseUnity = false;
        bEnableExceptions = true;
    }
}
