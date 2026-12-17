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
            EditorGUILayout.LabelField("Optional XR Packages (Meta Quest / Apple Vision Pro)", EditorStyles.boldLabel);
            EditorGUILayout.BeginHorizontal();
            if (GUILayout.Button("Install OpenXR (Quest/PCVR)", GUILayout.Height(24f)))
            {
                Client.Add("com.unity.xr.openxr");
                _status = "Requested com.unity.xr.openxr via Unity Package Manager.";
            }
            if (GUILayout.Button("Install PolySpatial (VisionOS)", GUILayout.Height(24f)))
            {
                Client.Add("com.unity.polyspatial.visionos");
                _status = "Requested com.unity.polyspatial.visionos via Unity Package Manager.";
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
        public const string DefaultApplicationId = "org.farbreng.mikdash";
        private const string UrpAssetPath = "Assets/Settings/TempleURPAsset.asset";
        private const string UrpRendererPath = "Assets/Settings/TempleURPRenderer.asset";

        private static readonly string[] RequiredRuntimeShaders =
        {
            "Shader Graphs/glTF-pbrMetallicRoughness",
            "Shader Graphs/glTF-unlit",
            "glTF/PbrMetallicRoughness",
            "glTF/Unlit",
            "Universal Render Pipeline/Lit",
            "Universal Render Pipeline/Unlit"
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
            camGo.AddComponent<AudioListener>();

            var sunGo = new GameObject("Directional Light");
            Light sun = sunGo.AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.intensity = 1.6f;
            sun.color = new Color(1.0f, 0.96f, 0.88f);
            sun.shadows = LightShadows.Soft;
            sunGo.transform.rotation = Quaternion.Euler(42f, -35f, 0f);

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

        /// <summary>
        /// Custom build method invoked by `game-ci/unity-builder` (`buildMethod`).
        /// Configures URP + glTFast runtime shaders, ensures Assets/Scenes/Main.unity exists,
        /// and builds the active target.
        /// </summary>
        public static void BuildFromCommandLine()
        {
            BuildTarget target = EditorUserBuildSettings.activeBuildTarget;
            EnsurePlayerIdentity(target);
            EnsureRenderPipelineAndShaders();

            string[] args = Environment.GetCommandLineArgs();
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

        public static void EnsurePlayerIdentity(BuildTarget target)
        {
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

            BuildTargetGroup group = BuildPipeline.GetBuildTargetGroup(target);
            if (group == BuildTargetGroup.Unknown) return;

            NamedBuildTarget namedTarget = NamedBuildTarget.FromBuildTargetGroup(group);
            string currentId = PlayerSettings.GetApplicationIdentifier(namedTarget);
            if (string.IsNullOrWhiteSpace(currentId)
                || currentId.StartsWith("com.DefaultCompany.", StringComparison.OrdinalIgnoreCase)
                || currentId.StartsWith("com.Company.", StringComparison.OrdinalIgnoreCase))
            {
                PlayerSettings.SetApplicationIdentifier(namedTarget, DefaultApplicationId);
                Debug.Log($"[TemplePackBuildScript] Set {namedTarget.TargetName} application identifier -> {DefaultApplicationId}");
            }
        }

        private static void EnsureUrpAssetAssigned()
        {
            if (GraphicsSettings.defaultRenderPipeline != null) return;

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
                GraphicsSettings.defaultRenderPipeline = existingAsset;
                QualitySettings.renderPipeline = existingAsset;
                AssetDatabase.SaveAssets();
                Debug.Log($"[TemplePackBuildScript] Assigned URP RenderPipelineAsset: {UrpAssetPath}");
            }
        }

        private static void EnsureAlwaysIncludedShaders()
        {
            var graphicsAsset = AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/GraphicsSettings.asset");
            if (graphicsAsset == null || graphicsAsset.Length == 0) return;

            var serialized = new SerializedObject(graphicsAsset[0]);
            SerializedProperty prop = serialized.FindProperty("m_AlwaysIncludedShaders");
            if (prop == null || !prop.isArray) return;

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
}
