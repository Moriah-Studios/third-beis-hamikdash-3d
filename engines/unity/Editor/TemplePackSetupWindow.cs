// SPDX-License-Identifier: GPL-3.0-or-later
// Unity Editor one-click setup window and headless CI build script for the
// Third Beis HaMikdash Engine Pack.

using System;
using System.Collections.Generic;
using System.IO;
using System.Reflection;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.PackageManager;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.SceneManagement;

namespace ThirdBeisHaMikdash.EnginePack.Editor
{
    public sealed class TemplePackSetupWindow : EditorWindow
    {
        private string _releaseTag = TemplePackDownloader.DefaultReleaseTag;
        private string _variant = "meshopt";
        private bool _isDownloading;
        private float _progress;
        private string _status = "";

        [MenuItem("Tools/Third Beis HaMikdash/Setup Scene & Engine Pack")]
        public static void ShowWindow()
        {
            var window = GetWindow<TemplePackSetupWindow>("Beis HaMikdash Setup");
            window.minSize = new Vector2(440f, 320f);
        }

        private void OnGUI()
        {
            EditorGUILayout.LabelField("Third Beis HaMikdash — Unity URP Setup", EditorStyles.boldLabel);
            EditorGUILayout.Space(6f);

            EditorGUILayout.HelpBox(
                "1. Install com.unity.meshopt.decompress so glTFast decodes compressed -meshopt.zip GLBs.\n" +
                "2. Configure URP / glTFast runtime shaders and create the playable scene.\n" +
                "3. Optionally download the offline Engine Pack into Assets/StreamingAssets/engine-pack/ (or let the app download it on first launch).",
                MessageType.Info);

            EditorGUILayout.Space(6f);
            if (GUILayout.Button("1. Install com.unity.meshopt.decompress", GUILayout.Height(28f)))
            {
                Client.Add("com.unity.meshopt.decompress");
                _status = "Requested com.unity.meshopt.decompress via Unity Package Manager.";
            }

            EditorGUILayout.Space(4f);
            if (GUILayout.Button("2. Create Playable Scene (Assets/Scenes/Main.unity)", GUILayout.Height(28f)))
            {
                if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())
                {
                    _status = "Scene creation cancelled.";
                    return;
                }

                if (File.Exists(TemplePackBuildScript.DefaultScenePath))
                {
                    bool overwrite = EditorUtility.DisplayDialog(
                        "Overwrite Existing Scene?",
                        $"'{TemplePackBuildScript.DefaultScenePath}' already exists. Overwrite it with a fresh Third Beis HaMikdash starter scene?",
                        "Overwrite",
                        "Cancel");
                    if (!overwrite)
                    {
                        _status = "Kept existing scene.";
                        return;
                    }
                }

                TemplePackBuildScript.EnsurePlayerIdentity(EditorUserBuildSettings.activeBuildTarget);
                TemplePackBuildScript.EnsureRenderPipelineAndShaders();
                string scenePath = TemplePackBuildScript.CreatePlayableScene(TemplePackBuildScript.DefaultScenePath);
                _status = $"Configured shaders and created {scenePath}";
            }

            EditorGUILayout.Space(8f);
            EditorGUILayout.LabelField("Optional XR Packages (Meta Quest / PCVR / Apple Vision Pro)", EditorStyles.boldLabel);
            EditorGUILayout.BeginHorizontal();
            if (GUILayout.Button("Install OpenXR (Quest/PCVR)", GUILayout.Height(24f)))
            {
                // The versions CI pins for Unity 6000.3 (checked against packages.unity.com).
                Client.AddAndRemove(TempleXrEditorSetup.PinnedPackages);
                _status = "Requested OpenXR, XR Plug-in Management and Input System via Unity Package Manager.";
            }
            if (GUILayout.Button("Install PolySpatial (VisionOS)", GUILayout.Height(24f)))
            {
                Client.Add("com.unity.polyspatial.visionos");
                _status = "Requested com.unity.polyspatial.visionos via Unity Package Manager.";
            }
            EditorGUILayout.EndHorizontal();

            EditorGUILayout.BeginHorizontal();
            if (GUILayout.Button("Configure Meta Quest (Android OpenXR)", GUILayout.Height(24f)))
            {
                _status = TempleXrEditorSetup.Configure(TempleXrTarget.Quest);
            }
            if (GUILayout.Button("Configure PCVR (Windows OpenXR)", GUILayout.Height(24f)))
            {
                _status = TempleXrEditorSetup.Configure(TempleXrTarget.PCVR);
            }
            EditorGUILayout.EndHorizontal();

            EditorGUILayout.Space(8f);
            _releaseTag = EditorGUILayout.TextField("Release Tag", _releaseTag);
            _variant = EditorGUILayout.TextField("Pack Variant", _variant);

            EditorGUI.BeginDisabledGroup(_isDownloading);
            if (GUILayout.Button("3. Download Offline Pack to StreamingAssets/engine-pack", GUILayout.Height(28f)))
            {
                DownloadToStreamingAssetsAsync();
            }
            EditorGUI.EndDisabledGroup();

            if (_isDownloading)
            {
                EditorGUI.ProgressBar(EditorGUILayout.GetControlRect(false, 18f), _progress, _status);
            }
            else if (!string.IsNullOrEmpty(_status))
            {
                EditorGUILayout.Space(4f);
                EditorGUILayout.HelpBox(_status, MessageType.None);
            }
        }

        private async void DownloadToStreamingAssetsAsync()
        {
            _isDownloading = true;
            _progress = 0f;
            _status = "Starting download...";
            Repaint();

            try
            {
                string dest = Path.Combine(Application.streamingAssetsPath, "engine-pack");
                await TemplePackDownloader.DownloadAndExtractAsync(
                    _releaseTag,
                    dest,
                    _variant,
                    (p, msg) =>
                    {
                        _progress = p;
                        _status = msg;
                        Repaint();
                    });

                AssetDatabase.Refresh();
                _status = $"Downloaded and verified Engine Pack in {dest}";
            }
            catch (Exception ex)
            {
                _status = $"Download failed: {ex.Message}";
                Debug.LogException(ex);
            }
            finally
            {
                _isDownloading = false;
                Repaint();
            }
        }
    }

    /// <summary>
    /// Headless Unity batch-mode entry points for GitHub Actions (`game-ci/unity-builder`).
    /// </summary>
    public static class TemplePackBuildScript
    {
        public const string DefaultScenePath = "Assets/Scenes/Main.unity";
        public const string DefaultApplicationId = "app.mikdash";
        private const string UrpAssetPath = "Assets/Settings/TempleURPAsset.asset";
        private const string UrpRendererPath = "Assets/Settings/TempleURPRenderer.asset";

        private const string GltfPbr = "Shader Graphs/glTF-pbrMetallicRoughness";
        private const string GltfClearcoat = GltfPbr + "-Clearcoat";
        private const string GltfUnlit = "Shader Graphs/glTF-unlit";
        private const string ShaderKeepPath = "Assets/Resources/TempleShaderKeep";

        private static readonly string[] RequiredRuntimeShaders =
        {
            GltfPbr,
            GltfClearcoat,
            GltfUnlit,
            "glTF/PbrMetallicRoughness",
            "glTF/Unlit",
            "Universal Render Pipeline/Lit",
            "Universal Render Pipeline/Unlit",
            TemplePackFx.ParticleShader,
            TemplePackFx.ParticleLitShader,
            TempleAtmosphere.SkyShaderName,
            "Hidden/Universal Render Pipeline/UberPost",
            "Hidden/Universal Render Pipeline/LutBuilderLdr",
            "Hidden/Universal Render Pipeline/LutBuilderHdr",
            "Sprites/Default"
        };

        /// <summary>
        /// Ensures a URP RenderPipelineAsset is active (when URP is installed) and registers
        /// glTFast / URP runtime shaders in AlwaysIncludedShaders so Unity does not strip
        /// shaders needed to load runtime .glb models in player builds.
        /// </summary>
        public static void EnsureRenderPipelineAndShaders()
        {
            EnsureUrpAssetAssigned();
            EnsureAlwaysIncludedShaders();
            if (Application.isBatchMode) CreateShaderKeepMaterials();
        }

        public static string CreatePlayableScene(string scenePath = DefaultScenePath)
        {
            string dir = Path.GetDirectoryName(scenePath);
            if (!string.IsNullOrEmpty(dir))
            {
                Directory.CreateDirectory(dir);
            }

            Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            var camGo = new GameObject("Main Camera");
            camGo.tag = "MainCamera";
            Camera cam = camGo.AddComponent<Camera>();
            cam.clearFlags = CameraClearFlags.Skybox;
            cam.nearClipPlane = 0.15f;
            cam.farClipPlane = 4000f;
            cam.fieldOfView = 50f;
            cam.allowHDR = true;
            camGo.AddComponent<AudioListener>();
            // Post-processing on, so the global volume's ACES tonemapping applies (UniversalAdditionalCameraData).
            TempleAtmosphere.EnablePostProcessing(cam);

            // Warm Jerusalem sun: 1.35 intensity instead of a blown-out 2+, soft shadows tuned for the 240 m Mount.
            var sunGo = new GameObject("Directional Light");
            Light sun = sunGo.AddComponent<Light>();
            TempleAtmosphere.TuneSun(sun);
            sunGo.transform.rotation = Quaternion.Euler(42f, -35f, 0f);
            RenderSettings.sun = sun;

            // Trilight ambient, warm procedural sky (a saved asset, so the shader is never stripped) and haze.
            TempleAtmosphere.ApplyRenderSettings(CreateOrUpdateSkyMaterial());
            CreateGlobalVolume();

            var appGo = new GameObject("ThirdBeisHaMikdash");
            TemplePackLoader loader = appGo.AddComponent<TemplePackLoader>();
            loader.TargetCamera = cam;
            loader.LoadOnStart = false;
            TemplePackAppController controller = appGo.AddComponent<TemplePackAppController>();
            controller.ShowBuiltInHud = false;
            appGo.AddComponent<TemplePackHud>();
            appGo.AddComponent<TemplePackXrRig>();

            EditorSceneManager.SaveScene(scene, scenePath);
            AssetDatabase.Refresh();

            var scenes = new List<EditorBuildSettingsScene>(EditorBuildSettings.scenes);
            bool found = false;
            for (int i = 0; i < scenes.Count; i++)
            {
                if (string.Equals(scenes[i].path, scenePath, StringComparison.OrdinalIgnoreCase))
                {
                    scenes[i].enabled = true;
                    found = true;
                    break;
                }
            }
            if (!found)
            {
                scenes.Insert(0, new EditorBuildSettingsScene(scenePath, true));
            }
            EditorBuildSettings.scenes = scenes.ToArray();
            return scenePath;
        }

        private const string SkyMaterialPath = "Assets/Settings/TempleSky.mat";
        private const string VolumeProfilePath = "Assets/Settings/TempleVolumeProfile.asset";

        private static Material CreateOrUpdateSkyMaterial()
        {
            Directory.CreateDirectory("Assets/Settings");
            var material = AssetDatabase.LoadAssetAtPath<Material>(SkyMaterialPath);
            if (material == null)
            {
                material = TempleAtmosphere.CreateSkyMaterial();
                if (material == null) return null;
                AssetDatabase.CreateAsset(material, SkyMaterialPath);
            }
            TempleAtmosphere.ConfigureSkyMaterial(material);
            EditorUtility.SetDirty(material);
            return material;
        }

        /// <summary>A saved VolumeProfile (ACES tonemapping, post exposure -0.35, gentle warm grade) on a global Volume.</summary>
        private static void CreateGlobalVolume()
        {
            var profile = AssetDatabase.LoadAssetAtPath<ScriptableObject>(VolumeProfilePath);
            if (profile == null)
            {
                profile = TempleAtmosphere.BuildVolumeProfile();
                if (profile == null) return; // URP is not installed
                Directory.CreateDirectory("Assets/Settings");
                AssetDatabase.CreateAsset(profile, VolumeProfilePath);
                // The effects are sub-assets of the profile, or they would be lost on reload.
                FieldInfo components = profile.GetType().GetField("components", BindingFlags.Public | BindingFlags.Instance);
                if (components?.GetValue(profile) is System.Collections.IEnumerable list)
                {
                    foreach (object item in list)
                    {
                        if (item is ScriptableObject effect) AssetDatabase.AddObjectToAsset(effect, profile);
                    }
                }
                EditorUtility.SetDirty(profile);
                AssetDatabase.SaveAssets();
            }
            TempleAtmosphere.CreateVolume(null, profile);
        }

        /// <summary>
        /// Custom build method invoked by `game-ci/unity-builder` (`buildMethod`).
        /// Configures URP + glTFast runtime shaders, ensures Assets/Scenes/Main.unity exists,
        /// and builds the active target.
        /// </summary>
        public static void BuildFromCommandLine()
        {
            BuildTarget target = EditorUserBuildSettings.activeBuildTarget;
            string[] args = Environment.GetCommandLineArgs();
            TempleXrTarget xr = TempleXrEditorSetup.ResolveTarget(args, target);
            EnsurePlayerIdentity(target);
            if (target == BuildTarget.Android)
                PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android, ScriptingImplementation.IL2CPP);
            EnsureRenderPipelineAndShaders();
            Debug.Log($"[TemplePackBuildScript] {TempleXrEditorSetup.Configure(xr)}");

            string rawOutputPath = GetArgValue(args, "-customBuildPath")
                ?? GetArgValue(args, "-buildPath")
                ?? "build/ThirdBeisHaMikdash";
            string outputPath = EnsureTargetOutputPath(rawOutputPath, target);

            if (!File.Exists(DefaultScenePath))
            {
                CreatePlayableScene(DefaultScenePath);
            }

            string outDir = Path.GetDirectoryName(outputPath);
            if (!string.IsNullOrEmpty(outDir))
            {
                Directory.CreateDirectory(outDir);
            }

            var options = new BuildPlayerOptions
            {
                scenes = new[] { DefaultScenePath },
                locationPathName = outputPath,
                target = target,
                options = BuildOptions.None
            };

            BuildReport report = BuildPipeline.BuildPlayer(options);
            if (report.summary.result != BuildResult.Succeeded)
            {
                throw new Exception(
                    $"Unity build failed for {target}: {report.summary.result} ({report.summary.totalErrors} errors).");
            }

            Debug.Log($"[TemplePackBuildScript] Built {target} -> {outputPath} ({report.summary.totalSize} bytes)");
        }

        internal static void EnsureBothInputBackends()
        {
            // Unity 6.3 exposes the native PlayerSettings object through this internal editor API.
            MethodInfo getter = typeof(PlayerSettings).GetMethod("GetSerializedObject",
                BindingFlags.NonPublic | BindingFlags.Static);
            var settings = getter?.Invoke(null, null) as SerializedObject;
            settings?.Update();
            SerializedProperty input = settings?.FindProperty("activeInputHandler");
            if (input == null)
                throw new BuildFailedException("Cannot configure Active Input Handling in PlayerSettings.");
            if (input.intValue == 2) return;
            if (Application.isBatchMode)
            {
                Debug.LogWarning($"[TemplePackBuildScript] Active Input Handling is {input.intValue}. "
                    + "Set activeInputHandler to 2 (Both) in ProjectSettings.asset before starting Unity batch mode "
                    + "so Editor and Player assemblies compile with matching input defines.");
                return;
            }

            input.intValue = 2;
            settings.ApplyModifiedPropertiesWithoutUndo();
            AssetDatabase.SaveAssets();
        }

        public static void EnsurePlayerIdentity(BuildTarget target)
        {
            EnsureBothInputBackends();
            if (string.IsNullOrWhiteSpace(PlayerSettings.companyName)
                || string.Equals(PlayerSettings.companyName, "DefaultCompany", StringComparison.OrdinalIgnoreCase))
            {
                PlayerSettings.companyName = "Farbreng";
            }

            if (string.IsNullOrWhiteSpace(PlayerSettings.productName)
                || string.Equals(PlayerSettings.productName, "ci-unity-project", StringComparison.OrdinalIgnoreCase))
            {
                PlayerSettings.productName = "Third Beis HaMikdash";
            }

            // The Unity splash on an obsidian background, so the start is not a flash of another colour.
            PlayerSettings.SplashScreen.backgroundColor = new Color32(11, 10, 13, 255);

            BuildTargetGroup group = BuildPipeline.GetBuildTargetGroup(target);
            if (group == BuildTargetGroup.Unknown) return;

            NamedBuildTarget namedTarget = NamedBuildTarget.FromBuildTargetGroup(group);
            PlayerSettings.SetApplicationIdentifier(namedTarget, DefaultApplicationId);
            if (PlayerSettings.GetApplicationIdentifier(namedTarget) != DefaultApplicationId)
                throw new BuildFailedException($"Could not set {namedTarget.TargetName} identifier to {DefaultApplicationId}.");

            if (target == BuildTarget.Android)
            {
                // GameCI forwards its androidVersionCode input under ANDROID_VERSION_CODE.
                string value = Environment.GetEnvironmentVariable("UNITY_ANDROID_VERSION_CODE")
                    ?? Environment.GetEnvironmentVariable("ANDROID_VERSION_CODE");
                int code = PlayerSettings.Android.bundleVersionCode;
                if (!string.IsNullOrEmpty(value) && !int.TryParse(value, out code))
                    throw new BuildFailedException("Invalid Android version code.");
                PlayerSettings.Android.bundleVersionCode = Math.Max(2, code);
            }

            // The CI host provides the icons. Leave existing artwork alone in other projects.
            if (!Application.isBatchMode && !File.Exists("Assets/Icons/icon-legacy.png")) return;
            Texture2D legacy = ImportIcon("icon-legacy");
            PlayerSettings.SetIcons(NamedBuildTarget.Unknown, new[] { legacy }, IconKind.Any);
#if UNITY_ANDROID
            if (target == BuildTarget.Android)
            {
                SetAndroidIcons(UnityEditor.Android.AndroidPlatformIconKind.Adaptive,
                    ImportIcon("icon-adaptive-bg"), ImportIcon("icon-adaptive-fg"));
                // Unity 6.3 deprecates these APIs but still exports both pre-26 icon sets.
#pragma warning disable CS0618
                SetAndroidIcons(UnityEditor.Android.AndroidPlatformIconKind.Legacy, legacy);
                SetAndroidIcons(UnityEditor.Android.AndroidPlatformIconKind.Round, legacy);
#pragma warning restore CS0618
            }
#endif
        }

        private static Texture2D ImportIcon(string name)
        {
            string path = $"Assets/Icons/{name}.png";
            if (!(AssetImporter.GetAtPath(path) is TextureImporter importer))
                throw new BuildFailedException($"Missing icon asset {path}.");
            importer.npotScale = TextureImporterNPOTScale.None;
            importer.textureCompression = TextureImporterCompression.Uncompressed;
            importer.isReadable = true;
            importer.alphaIsTransparency = true;
            importer.mipmapEnabled = false;
            importer.SaveAndReimport();
            return AssetDatabase.LoadAssetAtPath<Texture2D>(path)
                ?? throw new BuildFailedException($"Cannot load icon {path}.");
        }

#if UNITY_ANDROID
        private static void SetAndroidIcons(PlatformIconKind kind, params Texture2D[] layers)
        {
            PlatformIcon[] icons = PlayerSettings.GetPlatformIcons(NamedBuildTarget.Android, kind);
            if (icons.Length == 0) throw new BuildFailedException($"No Android icon slots for {kind}.");
            foreach (PlatformIcon icon in icons) icon.SetTextures(layers);
            PlayerSettings.SetPlatformIcons(NamedBuildTarget.Android, kind, icons);
        }
#endif

        /// <summary>Soft shadows out to 350 m and four-wide shadow cascades. Only our own asset is touched.</summary>
        private static void TuneUrpAsset(RenderPipelineAsset asset)
        {
            if (asset == null || AssetDatabase.GetAssetPath(asset) != UrpAssetPath) return;
            TempleAtmosphere.TuneRenderPipelineAsset(asset);
            EditorUtility.SetDirty(asset);
        }

        private static void EnsurePostProcessResources(ScriptableObject rendererData)
        {
            using var serialized = new SerializedObject(rendererData);
            // URP 17.3 serializes this public field without an m_ prefix.
            SerializedProperty postProcess = serialized.FindProperty("postProcessData")
                ?? serialized.FindProperty("m_PostProcessData");
            if (postProcess == null || postProcess.objectReferenceValue != null) return;

            const string package = "Packages/com.unity.render-pipelines.universal";
            var resources = AssetDatabase.LoadAssetAtPath<ScriptableObject>(package + "/Runtime/Data/PostProcessData.asset");
            if (resources == null)
                throw new BuildFailedException("Cannot find URP's PostProcessData asset.");

            postProcess.objectReferenceValue = resources;
            serialized.ApplyModifiedPropertiesWithoutUndo();
            EditorUtility.SetDirty(rendererData);
        }

        private static void EnsurePipelinePostProcessResources(RenderPipelineAsset pipeline)
        {
            if (pipeline == null) return;
            using var serialized = new SerializedObject(pipeline);
            SerializedProperty renderers = serialized.FindProperty("m_RendererDataList");
            if (renderers == null) return;

            for (int i = 0; i < renderers.arraySize; i++)
            {
                if (renderers.GetArrayElementAtIndex(i).objectReferenceValue is ScriptableObject renderer)
                    EnsurePostProcessResources(renderer);
            }
            AssetDatabase.SaveAssets();
        }

        private static void EnsureUrpAssetAssigned()
        {
            if (GraphicsSettings.defaultRenderPipeline != null)
            {
                TuneUrpAsset(GraphicsSettings.defaultRenderPipeline);
                EnsurePipelinePostProcessResources(GraphicsSettings.defaultRenderPipeline);
                if (QualitySettings.renderPipeline != GraphicsSettings.defaultRenderPipeline)
                    EnsurePipelinePostProcessResources(QualitySettings.renderPipeline);
                return;
            }

            Type urpAssetType = Type.GetType(
                "UnityEngine.Rendering.Universal.UniversalRenderPipelineAsset, Unity.RenderPipelines.Universal.Runtime");
            Type rendererDataType = Type.GetType(
                "UnityEngine.Rendering.Universal.UniversalRendererData, Unity.RenderPipelines.Universal.Runtime");
            if (urpAssetType == null || rendererDataType == null) return;

            Directory.CreateDirectory(Path.GetDirectoryName(UrpAssetPath) ?? "Assets/Settings");

            var existingAsset = AssetDatabase.LoadAssetAtPath<RenderPipelineAsset>(UrpAssetPath);
            if (existingAsset == null)
            {
                ScriptableObject rendererData = AssetDatabase.LoadAssetAtPath<ScriptableObject>(UrpRendererPath);
                if (rendererData == null)
                {
                    rendererData = ScriptableObject.CreateInstance(rendererDataType);
                    AssetDatabase.CreateAsset(rendererData, UrpRendererPath);
                }

                EnsurePostProcessResources(rendererData);

                MethodInfo createMethod = urpAssetType.GetMethod(
                    "Create",
                    BindingFlags.Public | BindingFlags.Static,
                    null,
                    new[] { rendererDataType.BaseType ?? rendererDataType },
                    null);

                if (createMethod != null)
                {
                    existingAsset = createMethod.Invoke(null, new object[] { rendererData }) as RenderPipelineAsset;
                    if (existingAsset != null)
                    {
                        AssetDatabase.CreateAsset(existingAsset, UrpAssetPath);
                    }
                }
            }

            if (existingAsset != null)
            {
                TuneUrpAsset(existingAsset);
                EnsurePipelinePostProcessResources(existingAsset);
                GraphicsSettings.defaultRenderPipeline = existingAsset;
                QualitySettings.renderPipeline = existingAsset;
                AssetDatabase.SaveAssets();
                Debug.Log($"[TemplePackBuildScript] Assigned URP RenderPipelineAsset: {UrpAssetPath}");
            }
        }

        // Runtime imports and X-Ray/highlight clones are invisible to the build-time
        // shader stripper. Reference each combination through tiny Resources assets.
        private static void CreateShaderKeepMaterials()
        {
            Directory.CreateDirectory(ShaderKeepPath);
            AssetDatabase.Refresh();
            foreach (string shaderName in new[] { GltfPbr, GltfClearcoat, GltfUnlit,
                "Universal Render Pipeline/Lit", "Universal Render Pipeline/Unlit" })
            {
                Shader shader = Shader.Find(shaderName);
                if (shader == null)
                {
                    if (shaderName == GltfClearcoat) continue;
                    throw new BuildFailedException($"Required runtime shader missing: {shaderName}");
                }

                bool gltf = shaderName.StartsWith("Shader Graphs/", StringComparison.Ordinal);
                bool lit = shaderName != GltfUnlit && shaderName != "Universal Render Pipeline/Unlit";
                string label = shaderName.Substring(shaderName.LastIndexOf('/') + 1);
                foreach (RenderQueue queue in new[] { RenderQueue.Geometry, RenderQueue.AlphaTest, RenderQueue.Transparent })
                for (int features = 0; features < (lit ? 4 : 1); features++)
                {
                    var material = new Material(shader) { renderQueue = (int)queue };
                    if (queue == RenderQueue.AlphaTest)
                    {
                        material.SetFloat("_AlphaClip", 1);
                        material.EnableKeyword("_ALPHATEST_ON");
                    }
                    if (queue == RenderQueue.Transparent)
                    {
                        material.SetFloat("_Surface", 1);
                        material.SetFloat("_SrcBlend", (int)BlendMode.SrcAlpha);
                        material.SetFloat("_DstBlend", (int)BlendMode.OneMinusSrcAlpha);
                        material.SetFloat("_ZWrite", 0);
                        material.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
                    }
                    if ((features & 1) != 0)
                    {
                        material.EnableKeyword(gltf ? "_EMISSIVE" : "_EMISSION");
                        material.SetColor(gltf ? "emissiveFactor" : "_EmissionColor", Color.white);
                    }
                    if ((features & 2) != 0)
                        material.EnableKeyword(gltf ? "_OCCLUSION" : "_OCCLUSIONMAP");
                    if (shaderName == GltfClearcoat)
                    {
                        material.EnableKeyword("_CLEARCOAT");
                        material.SetFloat("clearcoatFactor", 1);
                    }
                    AssetDatabase.CreateAsset(material, $"{ShaderKeepPath}/{label}-{queue}-{features}.mat");
                    // glTFast enables this independently for tiled or offset textures.
                    if (gltf)
                    {
                        var transformed = new Material(material);
                        transformed.EnableKeyword("_TEXTURE_TRANSFORM");
                        AssetDatabase.CreateAsset(transformed, $"{ShaderKeepPath}/{label}-{queue}-{features}-UV.mat");
                    }
                }
            }
            CreateFxKeepMaterials();
            AssetDatabase.SaveAssets();
        }

        // Fire, smoke and water. The runtime makes its materials with the same method, so the shader variants
        // in the player are the ones it asks for.
        private static void CreateFxKeepMaterials()
        {
            foreach (string shaderName in new[] { TemplePackFx.ParticleShader, TemplePackFx.ParticleLitShader, TemplePackFx.WaterShader })
            {
                if (Shader.Find(shaderName) == null)
                    throw new BuildFailedException($"Required runtime shader missing: {shaderName}");
                string label = shaderName.Substring("Universal Render Pipeline/".Length).Replace('/', '-');
                foreach (TemplePackFx.Blend blend in new[] { TemplePackFx.Blend.Alpha, TemplePackFx.Blend.Additive })
                {
                    AssetDatabase.CreateAsset(TemplePackFx.CreateMaterial(shaderName, blend), $"{ShaderKeepPath}/Fx-{label}-{blend}.mat");
                }
            }
        }

        private static void EnsureAlwaysIncludedShaders()
        {
            using var serialized = new SerializedObject(GraphicsSettings.GetGraphicsSettings());
            SerializedProperty prop = serialized.FindProperty("m_AlwaysIncludedShaders");
            if (prop == null || !prop.isArray)
                throw new BuildFailedException("Cannot configure Always Included Shaders.");

            var existing = new HashSet<Shader>();
            for (int i = 0; i < prop.arraySize; i++)
            {
                if (prop.GetArrayElementAtIndex(i).objectReferenceValue is Shader s)
                {
                    existing.Add(s);
                }
            }

            bool modified = false;
            foreach (string shaderName in RequiredRuntimeShaders)
            {
                Shader shader = Shader.Find(shaderName);
                if (shader == null || existing.Contains(shader)) continue;
                int idx = prop.arraySize;
                prop.InsertArrayElementAtIndex(idx);
                prop.GetArrayElementAtIndex(idx).objectReferenceValue = shader;
                existing.Add(shader);
                modified = true;
            }

            if (modified)
            {
                serialized.ApplyModifiedProperties();
                AssetDatabase.SaveAssets();
                Debug.Log("[TemplePackBuildScript] Registered glTFast / URP runtime shaders in AlwaysIncludedShaders.");
            }
        }

        private static string EnsureTargetOutputPath(string path, BuildTarget target)
        {
            if (target == BuildTarget.iOS || target == BuildTarget.WebGL)
            {
                return path;
            }

            string expectedExt = target switch
            {
                BuildTarget.StandaloneWindows => ".exe",
                BuildTarget.StandaloneWindows64 => ".exe",
                BuildTarget.StandaloneLinux64 => ".x86_64",
                BuildTarget.StandaloneOSX => ".app",
                BuildTarget.Android => EditorUserBuildSettings.buildAppBundle ? ".aab" : ".apk",
                _ => string.Empty
            };

            if (string.IsNullOrEmpty(expectedExt))
            {
                return path;
            }

            if (path.EndsWith(expectedExt, StringComparison.OrdinalIgnoreCase))
            {
                return path;
            }

            if (Directory.Exists(path) || path.EndsWith("/", StringComparison.Ordinal) || path.EndsWith("\\", StringComparison.Ordinal))
            {
                return Path.Combine(path, "ThirdBeisHaMikdash" + expectedExt);
            }

            return Path.HasExtension(path) ? path : path + expectedExt;
        }

        private static string GetArgValue(string[] args, string flag)
        {
            for (int i = 0; i < args.Length - 1; i++)
            {
                if (string.Equals(args[i], flag, StringComparison.Ordinal))
                {
                    return args[i + 1];
                }
            }
            return null;
        }
    }

    public enum TempleXrTarget { None, Quest, PCVR }

    /// <summary>
    /// Editor setup for Meta Quest (Android OpenXR) and PCVR (Windows OpenXR) builds. XR Plug-in Management and the
    /// OpenXR plug-in are only in the project for these two targets, and this assembly does not reference them, so
    /// they are reached by reflection (names checked against com.unity.xr.management 4.6.1 and com.unity.xr.openxr
    /// 1.18.1). Without the packages every method here reports that and leaves the project alone.
    /// </summary>
    public static class TempleXrEditorSetup
    {
        /// <summary>Versions CI pins for Unity 6000.3 (verified on packages.unity.com).</summary>
        public static readonly string[] PinnedPackages =
        {
            "com.unity.xr.management@4.6.1",
            "com.unity.xr.openxr@1.18.1",
            "com.unity.inputsystem@1.20.2"
        };

        private const string QuestManifestPath = "Assets/Plugins/Android/AndroidManifest.xml";
        private const string QuestManifestMarker = "ThirdBeisHaMikdash:quest-manifest";
        private const string XrSettingsAssetPath = "Assets/XR/XRGeneralSettingsPerBuildTarget.asset";

        private const string ManagementAssembly = "Unity.XR.Management";
        private const string ManagementEditorAssembly = "Unity.XR.Management.Editor";
        private const string OpenXrAssembly = "Unity.XR.OpenXR";
        private const string OpenXrEditorAssembly = "Unity.XR.OpenXR.Editor";

        /// <summary>-xrTarget Quest|PCVR on the command line, else UNITY_XR_TARGET, else xr-target.txt in the project.</summary>
        public static TempleXrTarget ResolveTarget(string[] args, BuildTarget buildTarget)
        {
            string value = null;
            for (int i = 0; i < args.Length - 1; i++)
            {
                if (string.Equals(args[i], "-xrTarget", StringComparison.Ordinal)) value = args[i + 1];
            }
            if (string.IsNullOrWhiteSpace(value)) value = Environment.GetEnvironmentVariable("UNITY_XR_TARGET");
            if (string.IsNullOrWhiteSpace(value) && File.Exists("xr-target.txt")) value = File.ReadAllText("xr-target.txt");

            TempleXrTarget parsed = TempleXrTarget.None;
            if (!string.IsNullOrWhiteSpace(value)) Enum.TryParse(value.Trim(), true, out parsed);
            // Quest only exists on Android and PCVR only on Windows. Anything else is a plain build.
            if (parsed == TempleXrTarget.Quest && buildTarget != BuildTarget.Android) return TempleXrTarget.None;
            if (parsed == TempleXrTarget.PCVR && buildTarget != BuildTarget.StandaloneWindows64) return TempleXrTarget.None;
            return parsed;
        }

        /// <summary>Configures the project for a target. For None it removes what an earlier Quest build left behind.</summary>
        public static string Configure(TempleXrTarget target)
        {
            TemplePackBuildScript.EnsureBothInputBackends();
            if (target == TempleXrTarget.None)
            {
                RemoveQuestManifest();
                return "Plain build: no XR setup, no VR launcher category.";
            }

            var report = new List<string>();
            if (target == TempleXrTarget.Quest)
            {
                ConfigureQuestAndroid(report);
            }
            else
            {
                PlayerSettings.SetUseDefaultGraphicsAPIs(BuildTarget.StandaloneWindows64, true);
                report.Add("PCVR: Windows 64-bit standalone");
                RemoveQuestManifest();
            }

            BuildTargetGroup group = target == TempleXrTarget.Quest ? BuildTargetGroup.Android : BuildTargetGroup.Standalone;
            report.Add(ConfigureOpenXr(group, target == TempleXrTarget.Quest));
            return string.Join("; ", report);
        }

        private static void ConfigureQuestAndroid(List<string> report)
        {
            // Quest 2, Pro, 3 and 3S run Android 10 or later, 64-bit only, and OpenXR needs Vulkan or OpenGL ES 3.
            PlayerSettings.Android.minSdkVersion = AndroidSdkVersions.AndroidApiLevel29;
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
            PlayerSettings.SetUseDefaultGraphicsAPIs(BuildTarget.Android, false);
            PlayerSettings.SetGraphicsAPIs(BuildTarget.Android, new[] { GraphicsDeviceType.Vulkan });
            // The manifest below names UnityPlayerActivity, so the player must be built with the Activity entry point.
#if UNITY_2023_1_OR_NEWER
            PlayerSettings.Android.applicationEntry = AndroidApplicationEntry.Activity;
#endif
            SetStereoRenderingInstancing();
            WriteQuestManifest();
            string msaa = TuneQuestUrpAsset();
            report.Add($"Quest: minSdk 29, ARM64, Vulkan, Activity entry, instanced stereo, VR manifest, {msaa}");
        }

        /// <summary>
        /// 4x MSAA on the Engine Pack's own URP asset, which keeps edges clean in the headset. Quest GPUs resolve MSAA
        /// in tile memory, so it is cheap there. Only the asset this package created is changed, never the host project's own.
        /// The property is set by name, so a project without URP, or a URP without the property, is left alone.
        /// </summary>
        private static string TuneQuestUrpAsset()
        {
            const string UrpAssetPath = "Assets/Settings/TempleURPAsset.asset";
            var asset = AssetDatabase.LoadAssetAtPath<RenderPipelineAsset>(UrpAssetPath);
            if (asset == null) return "MSAA unchanged (no Engine Pack URP asset yet)";
            if (!TempleAtmosphere.TrySet(asset, "msaaSampleCount", 4)) return "MSAA unchanged (not available in this URP)";
            EditorUtility.SetDirty(asset);
            return "4x MSAA";
        }

        /// <summary>PlayerSettings.stereoRenderingPath is obsolete in newer editors, so it is set by name when present.</summary>
        private static void SetStereoRenderingInstancing()
        {
            PropertyInfo property = typeof(PlayerSettings).GetProperty("stereoRenderingPath", BindingFlags.Public | BindingFlags.Static);
            if (property == null || !property.CanWrite) return;
            try
            {
                property.SetValue(null, Enum.Parse(property.PropertyType, "Instancing"));
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[TempleXrEditorSetup] stereoRenderingPath not set: {ex.Message}");
            }
        }

        private static void WriteQuestManifest()
        {
            Directory.CreateDirectory(Path.GetDirectoryName(QuestManifestPath) ?? "Assets/Plugins/Android");
            // Only the activity, the Quest launcher category, the device list and the permissions. Unity adds the rest.
            const string manifest = @"<?xml version=""1.0"" encoding=""utf-8""?>
<!-- " + QuestManifestMarker + @": written by the Engine Pack for Meta Quest builds. Deleted for phone and tablet builds. -->
<manifest xmlns:android=""http://schemas.android.com/apk/res/android"" xmlns:tools=""http://schemas.android.com/tools"">
  <uses-permission android:name=""android.permission.INTERNET"" />
  <uses-permission android:name=""android.permission.ACCESS_NETWORK_STATE"" />
  <uses-feature android:name=""android.hardware.vr.headtracking"" android:version=""1"" android:required=""true"" />
  <application android:label=""@string/app_name"">
    <activity android:name=""com.unity3d.player.UnityPlayerActivity""
              android:label=""@string/app_name""
              android:exported=""true""
              android:configChanges=""density|fontScale|keyboard|keyboardHidden|layoutDirection|locale|mcc|mnc|navigation|orientation|screenLayout|screenSize|smallestScreenSize|touchscreen|uiMode""
              android:launchMode=""singleTask""
              android:screenOrientation=""landscape"">
      <intent-filter>
        <action android:name=""android.intent.action.MAIN"" />
        <category android:name=""android.intent.category.LAUNCHER"" />
        <category android:name=""com.oculus.intent.category.VR"" />
      </intent-filter>
      <meta-data android:name=""com.oculus.vr.focusaware"" android:value=""true"" />
      <meta-data android:name=""com.oculus.supportedDevices"" android:value=""quest2|questpro|quest3|quest3s"" />
    </activity>
  </application>
</manifest>
";
            File.WriteAllText(QuestManifestPath, manifest);
            AssetDatabase.ImportAsset(QuestManifestPath);
        }

        /// <summary>Deletes the Quest manifest if this script wrote it, so a phone build never carries the VR category.</summary>
        private static void RemoveQuestManifest()
        {
            if (!File.Exists(QuestManifestPath)) return;
            if (!File.ReadAllText(QuestManifestPath).Contains(QuestManifestMarker)) return; // somebody else's manifest
            AssetDatabase.DeleteAsset(QuestManifestPath);
        }

        // ------------------------------------------------------------------ XR Plug-in Management and OpenXR

        private static string ConfigureOpenXr(BuildTargetGroup group, bool quest)
        {
            Type perTarget = Type.GetType("UnityEditor.XR.Management.XRGeneralSettingsPerBuildTarget, " + ManagementEditorAssembly);
            Type general = Type.GetType("UnityEngine.XR.Management.XRGeneralSettings, " + ManagementAssembly);
            Type store = Type.GetType("UnityEditor.XR.Management.Metadata.XRPackageMetadataStore, " + ManagementEditorAssembly);
            Type loader = Type.GetType("UnityEngine.XR.OpenXR.OpenXRLoader, " + OpenXrAssembly);
            Type openXrSettings = Type.GetType("UnityEngine.XR.OpenXR.OpenXRSettings, " + OpenXrAssembly);
            if (perTarget == null || general == null || store == null || loader == null || openXrSettings == null)
            {
                const string message = "OpenXR / XR Plug-in Management are not installed in this project, so no loader was configured. "
                    + "Use 'Install OpenXR (Quest/PCVR)' first.";
                if (Application.isBatchMode)
                    throw new BuildFailedException($"0 OpenXR features enabled for {group}. {message}");
                return message;
            }

            try
            {
                // XRGeneralSettingsPerBuildTarget + XRManagerSettings: create them when the project has none yet.
                string settingsKey = (string)general.GetField("k_SettingsKey", BindingFlags.Public | BindingFlags.Static).GetValue(null);
                UnityEngine.Object container = FindOrCreateXrSettings(perTarget, settingsKey);
                MethodInfo hasManager = RequireMethod(perTarget, "HasManagerSettingsForBuildTarget", BindingFlags.Instance, typeof(BuildTargetGroup));
                if (!(bool)hasManager.Invoke(container, new object[] { group }))
                {
                    RequireMethod(perTarget, "CreateDefaultManagerSettingsForBuildTarget", BindingFlags.Instance, typeof(BuildTargetGroup)).Invoke(container, new object[] { group });
                }

                object manager = RequireMethod(perTarget, "ManagerSettingsForBuildTarget", BindingFlags.Instance, typeof(BuildTargetGroup)).Invoke(container, new object[] { group });
                object generalSettings = RequireMethod(perTarget, "SettingsForBuildTarget", BindingFlags.Instance, typeof(BuildTargetGroup)).Invoke(container, new object[] { group });
                general.GetProperty("InitManagerOnStart").SetValue(generalSettings, true);

                Type managerType = Type.GetType("UnityEngine.XR.Management.XRManagerSettings, " + ManagementAssembly, true);
                MethodInfo assign = RequireMethod(store, "AssignLoader", BindingFlags.Static,
                    managerType, typeof(string), typeof(BuildTargetGroup));
                bool assigned = (bool)assign.Invoke(null, new object[] { manager, loader.FullName, group });
                EditorUtility.SetDirty(container);

                string features = EnableOpenXrFeatures(openXrSettings, group, quest);
                AssetDatabase.SaveAssets();
                return $"OpenXR loader {(assigned ? "assigned" : "NOT assigned")} for {group} (InitManagerOnStart on); {features}";
            }
            catch (Exception ex)
            {
                Exception inner = ex.InnerException ?? ex;
                if (Application.isBatchMode)
                    throw new BuildFailedException($"OpenXR setup failed for {group}: {inner.Message}");
                Debug.LogException(inner);
                return $"OpenXR setup failed: {inner.Message}";
            }
        }

        private static MethodInfo RequireMethod(Type type, string name, BindingFlags scope, params Type[] parameterTypes)
        {
            foreach (MethodInfo method in type.GetMethods(BindingFlags.Public | BindingFlags.DeclaredOnly | scope))
            {
                if (method.Name != name || method.IsGenericMethodDefinition) continue;

                ParameterInfo[] parameters = method.GetParameters();
                if (parameters.Length != parameterTypes.Length) continue;

                int index = 0;
                while (index < parameters.Length && parameters[index].ParameterType == parameterTypes[index])
                    index++;

                if (index == parameters.Length) return method;
            }

            throw new MissingMethodException(type.FullName, name);
        }

        private static UnityEngine.Object FindOrCreateXrSettings(Type perTarget, string settingsKey)
        {
            foreach (string guid in AssetDatabase.FindAssets("t:XRGeneralSettingsPerBuildTarget"))
            {
                var found = AssetDatabase.LoadAssetAtPath(AssetDatabase.GUIDToAssetPath(guid), perTarget);
                if (found != null)
                {
                    EditorBuildSettings.AddConfigObject(settingsKey, found, true);
                    return found;
                }
            }

            Directory.CreateDirectory(Path.GetDirectoryName(XrSettingsAssetPath) ?? "Assets/XR");
            var created = ScriptableObject.CreateInstance(perTarget);
            AssetDatabase.CreateAsset(created, XrSettingsAssetPath);
            EditorBuildSettings.AddConfigObject(settingsKey, created, true);
            return created;
        }

        private static string EnableOpenXrFeatures(Type openXrSettings, BuildTargetGroup group, bool quest)
        {
            Type featureHelpers = Type.GetType("UnityEditor.XR.OpenXR.Features.FeatureHelpers, " + OpenXrEditorAssembly, true);
            RequireMethod(featureHelpers, "RefreshFeatures", BindingFlags.Static, typeof(BuildTargetGroup))
                .Invoke(null, new object[] { group });

            object settings = RequireMethod(openXrSettings, "GetSettingsForBuildTargetGroup", BindingFlags.Static, typeof(BuildTargetGroup))
                .Invoke(null, new object[] { group });
            if (settings == null)
                throw new BuildFailedException($"0 OpenXR features enabled for {group}. OpenXR settings were not created.");

            // Stereo in one pass, as OpenXR's default.
            // Set by name, so a project without the OpenXR package never fails to compile. Quest needs it for performance.
            if (!TempleAtmosphere.TrySet(settings, "renderMode", "SinglePassInstanced"))
                Debug.LogWarning($"[TempleXrEditorSetup] OpenXR renderMode could not be set to SinglePassInstanced for {group}.");

            var wanted = new List<(string name, string id)>
            {
                ("OculusTouchControllerProfile", "com.unity.openxr.feature.input.oculustouch"),
                ("HandInteractionProfile", "com.unity.openxr.feature.input.handinteraction"),
            };
            if (quest)
            {
                wanted.Add(("MetaQuestFeature", "com.unity.openxr.feature.metaquest"));
                wanted.Add(("MetaQuestTouchProControllerProfile", "com.unity.openxr.feature.input.metaquestpro"));
                wanted.Add(("MetaQuestTouchPlusControllerProfile", "com.unity.openxr.feature.input.metaquestplus"));
            }
            else
            {
                wanted.Add(("ValveIndexControllerProfile", "com.unity.openxr.feature.input.valveindex"));
                wanted.Add(("HTCViveControllerProfile", "com.unity.openxr.feature.input.htcvive"));
                wanted.Add(("MicrosoftMotionControllerProfile", "com.unity.openxr.feature.input.microsoftmotioncontroller"));
                wanted.Add(("KHRSimpleControllerProfile", "com.unity.openxr.feature.input.khrsimpleprofile"));
            }

            Type featureBase = Type.GetType("UnityEngine.XR.OpenXR.Features.OpenXRFeature, " + OpenXrAssembly, true);
            var features = (UnityEngine.Object[])RequireMethod(openXrSettings, "GetFeatures", BindingFlags.Instance)
                .Invoke(settings, null);
            PropertyInfo enabledProperty = featureBase.GetProperty("enabled");
            int enabled = 0;
            foreach (UnityEngine.Object feature in features)
            {
                if (feature == null) continue;
                string name = feature.GetType().Name;
                // RefreshFeatures copies the registration ID into this serialized OpenXRFeature field.
                string id = new SerializedObject(feature).FindProperty("featureIdInternal")?.stringValue;
                Debug.Log($"[TemplePackBuildScript] OpenXR feature for {group}: {id} ({name})");

                int index = wanted.FindIndex(entry =>
                    string.Equals(entry.id, id, StringComparison.OrdinalIgnoreCase)
                    || string.Equals(entry.name, name, StringComparison.OrdinalIgnoreCase));
                if (index < 0) continue;

                enabledProperty.SetValue(feature, true);
                if (!(bool)enabledProperty.GetValue(feature)) continue;

                Debug.Log($"[TemplePackBuildScript] Enabled OpenXR feature for {group}: {id} ({name})");
                EditorUtility.SetDirty(feature);
                enabled++;
                wanted.RemoveAt(index);
            }

            if (enabled == 0)
                throw new BuildFailedException($"0 OpenXR features enabled for {group}. Check the discovered feature IDs and installed OpenXR package.");
            EditorUtility.SetDirty((UnityEngine.Object)settings);
            return wanted.Count == 0
                ? $"{enabled} OpenXR features enabled"
                : $"{enabled} OpenXR features enabled, unavailable: {string.Join(", ", wanted.ConvertAll(entry => entry.name))}";
        }
    }
}
