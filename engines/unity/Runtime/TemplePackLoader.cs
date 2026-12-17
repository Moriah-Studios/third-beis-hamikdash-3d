// SPDX-License-Identifier: GPL-3.0-or-later
// Unity URP runtime loader for the Third Beis HaMikdash `engine-pack` (GLB + JSON metadata).
//
// Coordinate conversion:
//   glTF 2.0 / Three.js uses right-handed Y-up (+X East, +Y Up, +Z South).
//   Unity uses left-handed Y-up, and `com.unity.cloud.gltfast` converts glTF -> Unity by
//   flipping the X axis: (x, y, z)_glTF -> (-x, y, z)_Unity.
//   Wall colliders, era cameras, and Keilim explode offsets apply the exact same X-axis flip
//   so physics, camera presets, and exploded vessels align 1:1 with imported GLB scenes.
//
// Compression:
//   Default engine-pack GLBs (`-meshopt.zip` release) use EXT_meshopt_compression +
//   KHR_mesh_quantization + core glTF 2.0 JPEG/PNG PBR textures while preserving every
//   `kli-part-*` node name and hierarchy. Install `com.unity.meshopt.decompress` alongside
//   `com.unity.cloud.gltfast` via Unity Package Manager (or use `-godot.zip` / `--no-meshopt`
//   when targeting an importer without meshopt decompression).

using System;
using System.Collections.Generic;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using UnityEngine;
using UnityEngine.Networking;
#if GLTFAST
using GLTFast;
#endif

namespace ThirdBeisHaMikdash.EnginePack
{
    [AddComponentMenu("Third Beis HaMikdash/Temple Pack Loader")]
    public sealed class TemplePackLoader : MonoBehaviour
    {
        public const float DefaultAmahMeters = 0.48f;
        public const float DefaultCameraFov = 50f;
        public const string KliPartPrefix = "kli-part-";

        [Header("Engine Pack Configuration")]
        [Tooltip("Subdirectory inside StreamingAssets or persistentDataPath containing manifest.json, data/, and models/.")]
        [SerializeField] private string packSubdirectory = "engine-pack";

        [Tooltip("Optional absolute path override for the engine-pack directory (leave empty to auto-detect StreamingAssets then persistentDataPath).")]
        [SerializeField] private string customPackRootPath = "";

        [Tooltip("Era ID loaded automatically on Start when loadOnStart is enabled.")]
        [SerializeField] private string initialEra = "bayis_shlishi";

        [Tooltip("Active display language for bilingual Torah metadata (\"en\" or \"he\").")]
        [SerializeField] private string language = "en";

        [Header("Startup Behavior")]
        [SerializeField] private bool loadOnStart = true;
        [SerializeField] private bool buildCollidersOnLoad = true;
        [SerializeField] private bool frameMainCameraOnLoad = true;
        [SerializeField] private Camera targetCamera;

        public TemplePackManifest Manifest { get; private set; }
        public DimensionsData Dimensions { get; private set; }
        public string CurrentEraId { get; private set; }
        public GameObject CurrentEraRoot { get; private set; }
        public GameObject ColliderRoot { get; private set; }
        public string Language { get => language; set => language = value == "he" ? "he" : "en"; }
        public bool LoadOnStart { get => loadOnStart; set => loadOnStart = value; }
        public Camera TargetCamera { get => targetCamera; set => targetCamera = value; }
        public IReadOnlyCollection<string> AvailableEraIds => _erasById.Keys;
        public IReadOnlyCollection<string> AvailableKliIds => _keilimById.Keys;

        private readonly Dictionary<string, EraSpecData> _erasById = new Dictionary<string, EraSpecData>(StringComparer.Ordinal);
        private readonly Dictionary<string, SourceEntryData> _sourcesById = new Dictionary<string, SourceEntryData>(StringComparer.Ordinal);
        private readonly Dictionary<string, KeilimSpecData> _keilimById = new Dictionary<string, KeilimSpecData>(StringComparer.Ordinal);

        // Caches assembled local positions for every `kli-part-*` transform under a loaded vessel root.
        private readonly Dictionary<int, Dictionary<string, KliPartBinding>> _keilimPartCache =
            new Dictionary<int, Dictionary<string, KliPartBinding>>();

        private bool _packLoaded;
#if GLTFAST
        private GltfImport _activeEraGltf;
        private readonly Dictionary<int, GltfImport> _ownedKliGltfs = new Dictionary<int, GltfImport>();
#endif

        private struct KliPartBinding
        {
            public Transform Transform;
            public Vector3 BaseLocalPosition;
        }

        public string PackRootPath
        {
            get
            {
                if (!string.IsNullOrEmpty(customPackRootPath))
                {
                    return customPackRootPath;
                }

                // Prefer a downloaded/updated pack in persistentDataPath (works on Android even
                // when StreamingAssets uses jar:file:// without a bundled offline pack).
                string persistentPath = Path.Combine(Application.persistentDataPath, packSubdirectory);
                if (TemplePackDownloader.HasValidPack(persistentPath))
                {
                    return persistentPath;
                }

                return Path.Combine(Application.streamingAssetsPath, packSubdirectory);
            }
        }

        public bool HasLocalPack()
        {
            if (!string.IsNullOrEmpty(customPackRootPath))
            {
                return TemplePackDownloader.HasValidPack(customPackRootPath);
            }

            string persistentPath = Path.Combine(Application.persistentDataPath, packSubdirectory);
            if (TemplePackDownloader.HasValidPack(persistentPath))
            {
                return true;
            }

            string streamingPath = Path.Combine(Application.streamingAssetsPath, packSubdirectory);
            if (!streamingPath.Contains("://") && TemplePackDownloader.HasValidPack(streamingPath))
            {
                return true;
            }

            return false;
        }

        public void SetPackRootOverride(string absolutePackRoot)
        {
            customPackRootPath = absolutePackRoot ?? string.Empty;
            _packLoaded = false;
        }

        public float AmahMeters
        {
            get
            {
                if (Dimensions != null) return Dimensions.GetAmahMeters();
                if (Manifest?.coordinateSystem != null && Manifest.coordinateSystem.amahMeters > 0f) return Manifest.coordinateSystem.amahMeters;
                if (Manifest != null && Manifest.amahMeters > 0f) return Manifest.amahMeters;
                return DefaultAmahMeters;
            }
        }

        private async void Start()
        {
            if (!loadOnStart) return;

            try
            {
                await LoadPackDataAsync();
                if (!string.IsNullOrEmpty(initialEra))
                {
                    await LoadEraAsync(initialEra);
                }
            }
            catch (Exception ex)
            {
                Debug.LogException(ex, this);
            }
        }

        private void OnDestroy()
        {
#if GLTFAST
            _activeEraGltf?.Dispose();
            _activeEraGltf = null;
            foreach (GltfImport gltf in _ownedKliGltfs.Values)
            {
                gltf?.Dispose();
            }
            _ownedKliGltfs.Clear();
#endif
            _keilimPartCache.Clear();
        }

        /// <summary>
        /// Loads manifest.json, data/eras.json, data/sources.json, data/dimensions.json,
        /// and (when present) data/keilim.json from StreamingAssets/engine-pack.
        /// </summary>
        public async Task<bool> LoadPackDataAsync(CancellationToken cancellationToken = default)
        {
            _erasById.Clear();
            _sourcesById.Clear();
            _keilimById.Clear();

            string manifestJson = await ReadTextFileAsync(ResolvePackPath("manifest.json"), cancellationToken);
            if (!string.IsNullOrEmpty(manifestJson))
            {
                Manifest = JsonUtility.FromJson<TemplePackManifest>(manifestJson);
            }
            else
            {
                Debug.LogWarning($"[TemplePackLoader] manifest.json not found at '{ResolvePackPath("manifest.json")}'. Using default paths.", this);
            }

            ManifestDataSection dataSection = Manifest?.data;
            ManifestDataPaths legacyPaths = Manifest?.files;

            string erasJson = await ReadTextFileAsync(ResolveDataPath(dataSection?.eras?.path ?? legacyPaths?.eras, "data/eras.json"), cancellationToken);
            if (!string.IsNullOrEmpty(erasJson))
            {
                EraSpecData[] eras = ParseArrayOrWrapper<ErasFileWrapper, EraSpecData>(
                    erasJson,
                    w => w.TEMPLE_ERAS ?? w.eras ?? w.items);
                foreach (EraSpecData era in eras)
                {
                    if (era != null && !string.IsNullOrEmpty(era.id))
                    {
                        _erasById[era.id] = era;
                    }
                }
            }

            string sourcesJson = await ReadTextFileAsync(ResolveDataPath(dataSection?.sources?.path ?? legacyPaths?.sources, "data/sources.json"), cancellationToken);
            if (!string.IsNullOrEmpty(sourcesJson))
            {
                SourceEntryData[] sources = ParseArrayOrWrapper<SourcesFileWrapper, SourceEntryData>(
                    sourcesJson,
                    w => w.sources ?? w.entries ?? w.items);
                foreach (SourceEntryData src in sources)
                {
                    if (src != null && !string.IsNullOrEmpty(src.id))
                    {
                        _sourcesById[src.id] = src;
                    }
                }
            }

            string dimensionsJson = await ReadTextFileAsync(ResolveDataPath(dataSection?.dimensions?.path ?? legacyPaths?.dimensions, "data/dimensions.json"), cancellationToken);
            if (!string.IsNullOrEmpty(dimensionsJson))
            {
                Dimensions = JsonUtility.FromJson<DimensionsData>(dimensionsJson);
            }

            string keilimJson = await ReadTextFileAsync(ResolveDataPath(dataSection?.keilim?.path ?? legacyPaths?.keilim, "data/keilim.json"), cancellationToken);
            if (!string.IsNullOrEmpty(keilimJson))
            {
                KeilimSpecData[] keilim = ParseArrayOrWrapper<KeilimFileWrapper, KeilimSpecData>(
                    keilimJson,
                    w => w.keilim ?? w.vessels ?? w.items);
                foreach (KeilimSpecData kli in keilim)
                {
                    if (kli != null && !string.IsNullOrEmpty(kli.id))
                    {
                        _keilimById[kli.id] = kli;
                    }
                }
            }

            _packLoaded = _erasById.Count > 0 || _sourcesById.Count > 0 || Dimensions != null;
            return _packLoaded;
        }

        /// <summary>
        /// Loads models/eras/&lt;eraId&gt;.glb via glTFast, builds BoxColliders from WALL_COLLIDERS,
        /// and frames Camera.main (or targetCamera) from eras.json.
        /// </summary>
        public async Task<GameObject> LoadEraAsync(string eraId, CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrEmpty(eraId))
            {
                Debug.LogError("[TemplePackLoader] eraId must not be null or empty.", this);
                return null;
            }

            if (!_packLoaded)
            {
                await LoadPackDataAsync(cancellationToken);
            }

            string glbPath = ResolveEraGlbPath(eraId);
            ClearCurrentEra();

            GameObject eraRoot = new GameObject($"Era_{eraId}");
            eraRoot.transform.SetParent(transform, false);

#if GLTFAST
            var gltf = new GltfImport();
            string uri = ToFileUri(glbPath);
            bool loaded = await gltf.Load(uri, cancellationToken: cancellationToken);
            if (!loaded)
            {
                gltf.Dispose();
                Destroy(eraRoot);
                Debug.LogError($"[TemplePackLoader] glTFast failed to load '{uri}'.", this);
                return null;
            }

            bool instantiated = await gltf.InstantiateMainSceneAsync(eraRoot.transform, cancellationToken);
            if (!instantiated)
            {
                gltf.Dispose();
                Destroy(eraRoot);
                Debug.LogError($"[TemplePackLoader] glTFast failed to instantiate main scene for '{eraId}'.", this);
                return null;
            }

            _activeEraGltf = gltf;
#else
            Debug.LogWarning(
                $"[TemplePackLoader] glTFast is not enabled (define symbol 'GLTFAST' missing). " +
                $"Install 'com.unity.cloud.gltfast' via Unity Package Manager and add 'GLTFAST' to " +
                $"Player Settings > Scripting Define Symbols to import '{glbPath}'. " +
                "Proceeding with wall colliders and era camera framing.",
                this);
#endif

            CurrentEraId = eraId;
            CurrentEraRoot = eraRoot;

            if (buildCollidersOnLoad && ColliderRoot == null)
            {
                BuildWallColliders();
            }

            if (frameMainCameraOnLoad)
            {
                Camera cam = targetCamera != null ? targetCamera : Camera.main;
                if (cam != null)
                {
                    FrameEraCamera(cam, eraId);
                }
            }

            return eraRoot;
        }

        /// <summary>
        /// Builds Unity BoxColliders from dimensions.json WALL_COLLIDERS, applying Unity's
        /// left-handed X-axis flip to match glTFast's coordinate conversion.
        /// </summary>
        public GameObject BuildWallColliders(Transform parent = null)
        {
            if (ColliderRoot != null)
            {
                Destroy(ColliderRoot);
                ColliderRoot = null;
            }

            WallColliderData[] colliders = Dimensions?.GetWallColliders();
            if (colliders == null || colliders.Length == 0)
            {
                Debug.LogWarning("[TemplePackLoader] No WALL_COLLIDERS found in dimensions.json.", this);
                return null;
            }

            float amah = AmahMeters;
            var host = new GameObject("TempleWallColliders")
            {
                isStatic = true
            };
            host.transform.SetParent(parent != null ? parent : transform, false);

            foreach (WallColliderData bounds in colliders)
            {
                if (bounds?.x == null || bounds.y == null || bounds.z == null) continue;
                if (bounds.x.Length < 2 || bounds.y.Length < 2 || bounds.z.Length < 2) continue;

                float sizeX = Mathf.Abs(bounds.x[1] - bounds.x[0]) * amah;
                float sizeY = Mathf.Abs(bounds.y[1] - bounds.y[0]) * amah;
                float sizeZ = Mathf.Abs(bounds.z[1] - bounds.z[0]) * amah;
                if (sizeX <= 0.0001f || sizeY <= 0.0001f || sizeZ <= 0.0001f) continue;

                // Mirror X to match glTFast right-handed (+X East) -> Unity left-handed (-X East).
                float centerX = -((bounds.x[0] + bounds.x[1]) * 0.5f) * amah;
                float centerY = ((bounds.y[0] + bounds.y[1]) * 0.5f) * amah;
                float centerZ = ((bounds.z[0] + bounds.z[1]) * 0.5f) * amah;

                BoxCollider box = host.AddComponent<BoxCollider>();
                box.center = new Vector3(centerX, centerY, centerZ);
                box.size = new Vector3(sizeX, sizeY, sizeZ);
            }

            ColliderRoot = host;
            return host;
        }

        /// <summary>
        /// Positions and orients a Unity Camera from eras.json (overview or optional highlightId),
        /// converting amos to meters and applying Unity's X-axis flip.
        /// </summary>
        public bool FrameEraCamera(Camera cam, string eraId, string highlightId = null)
        {
            if (cam == null)
            {
                Debug.LogWarning("[TemplePackLoader] FrameEraCamera called with a null Camera.", this);
                return false;
            }

            if (!_erasById.TryGetValue(eraId, out EraSpecData eraSpec) || eraSpec == null)
            {
                Debug.LogWarning($"[TemplePackLoader] Unknown eraId '{eraId}'.", this);
                return false;
            }

            EraCameraData camData = null;
            if (!string.IsNullOrEmpty(highlightId) && eraSpec.highlights != null)
            {
                foreach (EraHighlightData highlight in eraSpec.highlights)
                {
                    if (highlight != null && highlight.id == highlightId)
                    {
                        camData = highlight.cameraAmos;
                        break;
                    }
                }
            }

            camData ??= eraSpec.overviewCameraAmos;
            if (camData?.pos == null || camData.target == null || camData.pos.Length < 3 || camData.target.Length < 3)
            {
                return false;
            }

            Vector3 unityPos = AmosToUnityPosition(camData.pos);
            Vector3 unityTarget = AmosToUnityPosition(camData.target);

            cam.transform.position = unityPos;
            if ((unityTarget - unityPos).sqrMagnitude > 1e-6f)
            {
                cam.transform.LookAt(unityTarget, Vector3.up);
            }
            cam.fieldOfView = camData.fov > 0f ? camData.fov : DefaultCameraFov;
            return true;
        }

        /// <summary>
        /// Drives every `kli-part-*` child Transform under kliRoot using explodeOffset vectors
        /// from keilim.json (local glTF meters converted to Unity left-handed coordinates).
        /// </summary>
        public void SetKeilimExplode(Transform kliRoot, KliPartData[] parts, float factor)
        {
            if (kliRoot == null || parts == null || parts.Length == 0) return;

            float clamped = Mathf.Clamp01(factor);
            Dictionary<string, KliPartBinding> bindings = GetOrIndexKeilimParts(kliRoot);

            foreach (KliPartData part in parts)
            {
                if (part == null || string.IsNullOrEmpty(part.id)) continue;
                if (!bindings.TryGetValue(part.id, out KliPartBinding binding) || binding.Transform == null) continue;

                Vector3 unityOffset = GltfMetersToUnityVector(part.explodeOffset);
                binding.Transform.localPosition = binding.BaseLocalPosition + unityOffset * clamped;
            }
        }

        /// <summary>
        /// Convenience overload looking up part definitions for kliId from data/keilim.json.
        /// </summary>
        public void SetKeilimExplode(Transform kliRoot, string kliId, float factor)
        {
            if (TryGetKli(kliId, out KeilimSpecData spec) && spec?.parts != null)
            {
                SetKeilimExplode(kliRoot, spec.parts, factor);
            }
        }

        /// <summary>
        /// Loads models/keilim/&lt;kliId&gt;.glb via glTFast so it can be inspected with SetKeilimExplode.
        /// </summary>
        public async Task<GameObject> LoadKliAsync(
            string kliId,
            Transform parent = null,
            CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrEmpty(kliId)) return null;

            string glbPath = ResolveKliGlbPath(kliId);
            var kliHost = new GameObject($"Kli_{kliId}");
            kliHost.transform.SetParent(parent != null ? parent : transform, false);

#if GLTFAST
            var gltf = new GltfImport();
            string uri = ToFileUri(glbPath);
            bool loaded = await gltf.Load(uri, cancellationToken: cancellationToken);
            if (!loaded || !await gltf.InstantiateMainSceneAsync(kliHost.transform, cancellationToken))
            {
                gltf.Dispose();
                Destroy(kliHost);
                Debug.LogError($"[TemplePackLoader] glTFast failed to load Kli '{kliId}' from '{uri}'.", this);
                return null;
            }
            _ownedKliGltfs[kliHost.transform.GetInstanceID()] = gltf;
#else
            Debug.LogWarning(
                $"[TemplePackLoader] glTFast is not enabled. Install 'com.unity.cloud.gltfast' and define 'GLTFAST' to load '{glbPath}'.",
                this);
#endif

            GetOrIndexKeilimParts(kliHost.transform);
            return kliHost;
        }

        /// <summary>
        /// Disposes the underlying glTFast import, clears cached part transforms, and destroys
        /// a previously loaded vessel GameObject returned by <see cref="LoadKliAsync"/>.
        /// </summary>
        public void UnloadKli(GameObject kliRoot)
        {
            if (kliRoot == null) return;
            int rootId = kliRoot.transform.GetInstanceID();
            _keilimPartCache.Remove(rootId);
#if GLTFAST
            if (_ownedKliGltfs.TryGetValue(rootId, out GltfImport gltf))
            {
                gltf?.Dispose();
                _ownedKliGltfs.Remove(rootId);
            }
#endif
            Destroy(kliRoot);
        }

        /// <summary>
        /// Returns bilingual English or Hebrew title, summary, dimension, and citations from sources.json.
        /// </summary>
        public LocalizedSourceView GetSource(string sourceId, string lang = null)
        {
            if (string.IsNullOrEmpty(sourceId) || !_sourcesById.TryGetValue(sourceId, out SourceEntryData entry))
            {
                return null;
            }

            string effectiveLang = string.IsNullOrEmpty(lang) ? language : lang;
            bool useHebrew = effectiveLang == "he";
            SourceHebrewData he = entry.he ?? entry.hebrew;

            return new LocalizedSourceView
            {
                id = entry.id,
                era = entry.era,
                category = entry.category,
                language = useHebrew ? "he" : "en",
                title = useHebrew && !string.IsNullOrEmpty(entry.titleHe) ? entry.titleHe : entry.titleEn,
                titleEn = entry.titleEn,
                titleHe = entry.titleHe,
                dimension = useHebrew && !string.IsNullOrEmpty(he?.dimension) ? he.dimension : entry.dimension,
                summary = useHebrew && !string.IsNullOrEmpty(he?.summary) ? he.summary : entry.summary,
                citations = useHebrew && he?.citations != null && he.citations.Length > 0 ? he.citations : entry.citations,
                subDetails = useHebrew && he?.subDetails != null && he.subDetails.Length > 0 ? he.subDetails : entry.subDetails,
                reconciliation = useHebrew && !string.IsNullOrEmpty(he?.reconciliation) ? he.reconciliation : entry.reconciliation
            };
        }

        public bool TryGetEra(string eraId, out EraSpecData era) => _erasById.TryGetValue(eraId, out era);

        public bool TryGetKli(string kliId, out KeilimSpecData kli) => _keilimById.TryGetValue(kliId, out kli);

        /// <summary>Converts a position in right-handed amos [x, y, z] into Unity left-handed meters.</summary>
        public Vector3 AmosToUnityPosition(float[] amos)
        {
            if (amos == null || amos.Length < 3) return Vector3.zero;
            float amah = AmahMeters;
            return new Vector3(-amos[0] * amah, amos[1] * amah, amos[2] * amah);
        }

        /// <summary>Converts a local glTF meter vector [x, y, z] into Unity left-handed space.</summary>
        public static Vector3 GltfMetersToUnityVector(float[] meters)
        {
            if (meters == null || meters.Length < 3) return Vector3.zero;
            return new Vector3(-meters[0], meters[1], meters[2]);
        }

        public void ClearCurrentEra()
        {
#if GLTFAST
            _activeEraGltf?.Dispose();
            _activeEraGltf = null;
#endif
            if (CurrentEraRoot != null)
            {
                Destroy(CurrentEraRoot);
                CurrentEraRoot = null;
            }
            CurrentEraId = null;
        }

        private string ResolveKliGlbPath(string kliId)
        {
            ManifestModelEntry[] kliEntries = Manifest?.models?.keilim ?? Manifest?.keilim;
            if (kliEntries != null)
            {
                foreach (ManifestModelEntry entry in kliEntries)
                {
                    if (entry != null && entry.id == kliId)
                    {
                        string rel = !string.IsNullOrEmpty(entry.glb) ? entry.glb : entry.path;
                        if (!string.IsNullOrEmpty(rel))
                        {
                            return ResolvePackPath(rel);
                        }
                    }
                }
            }

            return ResolvePackPath($"models/keilim/{kliId}.glb");
        }

        private Dictionary<string, KliPartBinding> GetOrIndexKeilimParts(Transform kliRoot)
        {
            int rootId = kliRoot.GetInstanceID();
            if (_keilimPartCache.TryGetValue(rootId, out Dictionary<string, KliPartBinding> cached))
            {
                return cached;
            }

            var discovered = new Dictionary<string, KliPartBinding>(StringComparer.Ordinal);
            DiscoverKliPartsRecursive(kliRoot, discovered);
            _keilimPartCache[rootId] = discovered;
            return discovered;
        }

        private static void DiscoverKliPartsRecursive(Transform node, Dictionary<string, KliPartBinding> results)
        {
            if (node.name.StartsWith(KliPartPrefix, StringComparison.Ordinal))
            {
                string partId = node.name.Substring(KliPartPrefix.Length);
                if (!results.ContainsKey(partId))
                {
                    results[partId] = new KliPartBinding
                    {
                        Transform = node,
                        BaseLocalPosition = node.localPosition
                    };
                }
            }

            for (int i = 0; i < node.childCount; i++)
            {
                DiscoverKliPartsRecursive(node.GetChild(i), results);
            }
        }

        private string ResolvePackPath(string relativePath)
        {
            return Path.Combine(PackRootPath, relativePath);
        }

        private string ResolveDataPath(string manifestOverride, string defaultRelativePath)
        {
            return ResolvePackPath(!string.IsNullOrEmpty(manifestOverride) ? manifestOverride : defaultRelativePath);
        }

        private string ResolveEraGlbPath(string eraId)
        {
            ManifestModelEntry[] eraEntries = Manifest?.models?.eras ?? Manifest?.eras;
            if (eraEntries != null)
            {
                foreach (ManifestModelEntry entry in eraEntries)
                {
                    if (entry != null && entry.id == eraId)
                    {
                        string rel = !string.IsNullOrEmpty(entry.glb) ? entry.glb : entry.path;
                        if (!string.IsNullOrEmpty(rel))
                        {
                            return ResolvePackPath(rel);
                        }
                    }
                }
            }

            return ResolvePackPath($"models/eras/{eraId}.glb");
        }

        private static string ToFileUri(string path)
        {
            if (path.Contains("://")) return path;
            return new Uri(Path.GetFullPath(path)).AbsoluteUri;
        }

        private static async Task<string> ReadTextFileAsync(string path, CancellationToken cancellationToken)
        {
            if (path.Contains("://"))
            {
                using var request = UnityWebRequest.Get(path);
                UnityWebRequestAsyncOperation op = request.SendWebRequest();
                while (!op.isDone)
                {
                    cancellationToken.ThrowIfCancellationRequested();
                    await Task.Yield();
                }

                if (request.result != UnityWebRequest.Result.Success)
                {
                    return null;
                }

                return request.downloadHandler.text;
            }

            if (!File.Exists(path))
            {
                return null;
            }

            return await File.ReadAllTextAsync(path, cancellationToken);
        }

        private static TItem[] ParseArrayOrWrapper<TWrapper, TItem>(
            string json,
            Func<TWrapper, TItem[]> extractFromWrapper)
        {
            string trimmed = json.TrimStart();
            if (trimmed.StartsWith("[", StringComparison.Ordinal))
            {
                string wrapped = "{\"items\":" + trimmed + "}";
                JsonArrayWrapper<TItem> arrayWrapper = JsonUtility.FromJson<JsonArrayWrapper<TItem>>(wrapped);
                return arrayWrapper?.items ?? Array.Empty<TItem>();
            }

            TWrapper wrapper = JsonUtility.FromJson<TWrapper>(trimmed);
            return (wrapper != null ? extractFromWrapper(wrapper) : null) ?? Array.Empty<TItem>();
        }
    }
}
