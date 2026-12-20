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
//
// Modular packs:
//   When the manifest lists data/assemblies.json, the terrain is a GLB of its own that stays loaded under
//   TerrainRoot, and ApplyShittahAsync joins the structures of each Shittah to the era under TempleRoot.
//   ApplyAmahStandard scales TempleRoot only. Terrain, surveyed structures, cameras and XR rigs keep
//   their size in meters. Packs up to v1.1.0 have one GLB per era with all of that in it, and load as before.
//
// Changing the era:
//   LoadEraAsync builds the next era hidden, with its colliders, Shittah answers, fire and water, while the
//   current one stays on screen. The two change places in a single frame. If the next era fails to load, or
//   another one is asked for meanwhile, it is discarded and the current era stays.

#if !GLTFAST && !UNITY_EDITOR
#error "glTFast (GLTFAST scripting define) is required for player builds; check ThirdBeisHaMikdash.EnginePack.asmdef versionDefines."
#endif

using System;
using System.Collections.Generic;
using System.IO;
using System.Text.RegularExpressions;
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
        public KedushahData Kedushah { get; private set; }
        public SequencesData Sequences { get; private set; }

        /// <summary>The stories of data/stories.json. Empty for a pack that has none, like the lists below.</summary>
        public IReadOnlyList<GuidedProgram> Stories => _stories;
        /// <summary>The playthroughs as they were written. <see cref="PlaythroughForEra"/> fits one to an era.</summary>
        public IReadOnlyList<GuidedProgram> Playthroughs => _playthroughs.Programs;
        /// <summary>The festivals and calendar events of data/events.json.</summary>
        public IReadOnlyList<GuidedProgram> Events => _events;
        /// <summary>Every Shittah question with both opinions and their sources, from data/shittos.json.</summary>
        public IReadOnlyList<ShittahControlData> ShittahControls => _shittahControls;

        public GuidedProgram PlaythroughForEra(string playthroughId, string eraId) => _playthroughs.ForEra(playthroughId, eraId);

        /// <summary>The daily Avodah, Yom Kippur and the order of the Korbanos in an era.</summary>
        public IReadOnlyList<GuidedProgram> SequencesForEra(string eraId)
        {
            if (_sequencePrograms == null || _sequenceEra != eraId)
            {
                _sequencePrograms = TempleStudyData.SequencePrograms(Sequences, eraId, _studyNotes);
                _sequenceEra = eraId;
            }
            return _sequencePrograms;
        }

        public KedushahZoneData ZoneAt(Vector3 worldPosition, out KorbanosLawData law)
        {
            law = null;
            if (Kedushah == null || CurrentEraRoot == null) return null;
            Vector3 local = TempleRoot.InverseTransformPoint(worldPosition) / AmahMeters;
            return Kedushah.Resolve(CurrentEraId, CurrentShittah, -local.x, local.z, out law);
        }

        public string CurrentEraId => _era?.Id;
        public GameObject CurrentEraRoot => _era?.Model.Root;
        public GameObject ColliderRoot => _colliders?.Root;
        /// <summary>The era that is being prepared behind the current one, or null.</summary>
        public string PendingEraId { get; private set; }

        /// <summary>Everything that is measured in amos: the era, the Shittah variants and the colliders.</summary>
        public Transform TempleRoot => GetRoot(ref _templeRoot, "TempleRoot");
        /// <summary>Terrain and city in true meters. Stays loaded from era to era. Empty for a pack that is not modular.</summary>
        public Transform TerrainRoot => GetRoot(ref _terrainRoot, "TerrainRoot");
        /// <summary>True when the pack can change Shittos and the length of the amah while it runs.</summary>
        public bool IsModular => Assemblies != null;
        public TempleAssembliesManifest Assemblies { get; private set; }
        public TempleCollidersManifest Colliders { get; private set; }
        /// <summary>The answer to every Shittah question, with the defaults filled in.</summary>
        public IReadOnlyDictionary<string, string> CurrentShittah => _shittah;
        public string CurrentAmahStandard { get; private set; }
        /// <summary>Scale of the Temple against its terrain: the chosen amah over the amah of the models.</summary>
        public float TempleScale { get; private set; } = 1f;
        public string Language { get => language; set => language = value == "he" ? "he" : "en"; }
        public bool LoadOnStart { get => loadOnStart; set => loadOnStart = value; }
        public Camera TargetCamera { get => targetCamera; set => targetCamera = value; }
        public IReadOnlyCollection<string> AvailableEraIds => _erasById.Keys;
        public IReadOnlyCollection<string> AvailableKliIds => _keilimById.Keys;
        public IReadOnlyCollection<string> AvailableSourceIds => _sourcesById.Keys;

        private readonly Dictionary<string, EraSpecData> _erasById = new Dictionary<string, EraSpecData>(StringComparer.Ordinal);
        private readonly Dictionary<string, SourceEntryData> _sourcesById = new Dictionary<string, SourceEntryData>(StringComparer.Ordinal);
        private readonly Dictionary<string, KeilimSpecData> _keilimById = new Dictionary<string, KeilimSpecData>(StringComparer.Ordinal);

        // Caches assembled local positions for every `kli-part-*` transform under a loaded vessel root.
        private readonly Dictionary<int, Dictionary<string, KliPartBinding>> _keilimPartCache =
            new Dictionary<int, Dictionary<string, KliPartBinding>>();

        // Unified composed appearance state per loaded vessel (immutable original materials +
        // recomposed X-Ray shell & golden highlight clones so both effects compose without corruption).
        private readonly Dictionary<int, KliAppearanceState> _kliAppearance =
            new Dictionary<int, KliAppearanceState>();

        private sealed class KliAppearanceState
        {
            public string KliId;
            public bool XRayEnabled;
            public float XRayAlpha = 0.22f;
            public string HighlightedPartId = "";
            public readonly Dictionary<Renderer, Material[]> OriginalMaterials = new Dictionary<Renderer, Material[]>();
            public readonly List<Material> OwnedClones = new List<Material>();
        }

        /// <summary>An instantiated GLB together with the import that owns its meshes and textures.</summary>
        private sealed class ImportedModel
        {
            public GameObject Root;
            public IDisposable Import;
            public TemplePackFx Fx;

            public void Release()
            {
                // Destroy waits for the end of the frame, and the import takes the meshes away at once.
                if (Root != null) Root.SetActive(false);
                // Unity does not call OnDestroy on a model that was never shown, so this cannot wait for it.
                if (Fx != null) Fx.Release();
                Import?.Dispose();
                if (Root != null) Destroy(Root);
            }
        }

        /// <summary>
        /// One loaded era with everything that belongs to it alone. LoadEraAsync fills a second one while the
        /// first is on screen, so nothing of an era may live outside this class.
        /// </summary>
        private sealed class EraInstance
        {
            public string Id;
            public ImportedModel Model;
            public readonly Dictionary<string, List<Transform>> Nodes = new Dictionary<string, List<Transform>>(StringComparer.Ordinal);
            // What the current assembly changed in the era, to undo before the next one.
            public readonly List<GameObject> HiddenNodes = new List<GameObject>();
            public readonly Dictionary<Transform, (Vector3 Position, Quaternion Rotation)> MovedNodes =
                new Dictionary<Transform, (Vector3 Position, Quaternion Rotation)>();
            public Transform SurveyRoot; // surveyed structures that came inside the era GLB
            public ColliderSet Colliders; // null until built, and in packs with one set for every era

            public void Release()
            {
                Colliders?.Release();
                Colliders = null;
                if (SurveyRoot != null)
                {
                    SurveyRoot.gameObject.SetActive(false);
                    Destroy(SurveyRoot.gameObject);
                }
                SurveyRoot = null;
                Model.Release();
            }
        }

        /// <summary>The wall colliders of one era, or the single set of an older pack.</summary>
        private sealed class ColliderSet
        {
            public GameObject Root;
            public EraCollidersData Era;
            public readonly Dictionary<int, Collider> Removable = new Dictionary<int, Collider>();
            public readonly List<Mesh> Meshes = new List<Mesh>();
            private GameObject _shittahRoot;
            private Mesh _shittahMesh;

            /// <summary>Switches the solids that the Shittah answers add and remove.</summary>
            public void ApplyDeltas(List<AssemblyRuleData> rules, float amah)
            {
                if (Era == null || Root == null) return;
                foreach (Collider collider in Removable.Values) collider.enabled = true;
                ReleaseShittah();

                _shittahRoot = new GameObject("ShittahColliders");
                _shittahRoot.transform.SetParent(Root.transform, false);
                var shapes = new ColliderMesh(amah);
                foreach (AssemblyRuleData rule in rules)
                {
                    ColliderDeltaData delta = Era.FindDelta(rule.colliderDelta);
                    if (delta == null) continue;
                    foreach (int index in delta.remove)
                    {
                        if (Removable.TryGetValue(index, out Collider collider)) collider.enabled = false;
                    }
                    foreach (TempleSolidData solid in delta.add)
                    {
                        if (solid.shape == null) AddBox(_shittahRoot, solid, amah);
                        else shapes.Add(solid);
                    }
                }
                AddMesh(_shittahRoot, shapes, out _shittahMesh);
            }

            private void ReleaseShittah()
            {
                if (_shittahRoot != null)
                {
                    _shittahRoot.SetActive(false); // Destroy waits for the end of the frame
                    Destroy(_shittahRoot);
                }
                if (_shittahMesh != null) Destroy(_shittahMesh);
                _shittahRoot = null;
                _shittahMesh = null;
            }

            public void Release()
            {
                ReleaseShittah();
                if (Root != null)
                {
                    Root.SetActive(false);
                    Destroy(Root);
                }
                foreach (Mesh mesh in Meshes) Destroy(mesh);
                Root = null;
                Meshes.Clear();
                Removable.Clear();
            }
        }

        private bool _packLoaded;
        private EraInstance _era;
        private ColliderSet _colliders; // _era.Colliders in a modular pack

        private IReadOnlyList<GuidedProgram> _stories = Array.Empty<GuidedProgram>();
        private IReadOnlyList<GuidedProgram> _events = Array.Empty<GuidedProgram>();
        private IReadOnlyList<ShittahControlData> _shittahControls = Array.Empty<ShittahControlData>();
        private TempleStudyData.PlaythroughCatalog _playthroughs = new TempleStudyData.PlaythroughCatalog();
        private TempleStudyNotes _studyNotes;
        private List<GuidedProgram> _sequencePrograms;
        private string _sequenceEra;

        // Roofs that the Sanctuary cutaway switched off. Their GameObjects stay as the Shittah answers left them.
        private readonly List<Renderer> _cutawayRoofs = new List<Renderer>();
        private readonly Dictionary<int, ImportedModel> _ownedKeilim = new Dictionary<int, ImportedModel>();

        // Modular packs. Both caches hold GLBs by pack path until another pack is loaded.
        private readonly Dictionary<string, ImportedModel> _sharedLayers = new Dictionary<string, ImportedModel>(StringComparer.Ordinal);
        private readonly Dictionary<string, ImportedModel> _variants = new Dictionary<string, ImportedModel>(StringComparer.Ordinal);
        private Transform _templeRoot;
        private Transform _terrainRoot;
        private IReadOnlyDictionary<string, string> _shittah = new Dictionary<string, string>();
        private int _packGeneration; // changes when the caches are emptied
        private int _eraGeneration;  // changes when an era is loaded or cleared

        private bool _collidersWanted;

        private struct KliPartBinding
        {
            public Transform Transform;
            public Vector3 BaseLocalPosition;
        }

        // Cache the structural check for all path lookups within a single probe.
        private string _checkedPersistentRoot;
        private bool _persistentPackValid;

        private string PackSubdirectory
        {
            get
            {
                if (!Regex.IsMatch(packSubdirectory ?? "", @"\A[A-Za-z0-9_-]+\z"))
                    throw new InvalidDataException("Invalid Engine Pack subdirectory.");
                return packSubdirectory;
            }
        }

        // Only Unity's own Android StreamingAssets root may bypass filesystem resolution.
        private static bool IsAndroidAsset(string path)
        {
            string root = Application.streamingAssetsPath;
            return root.StartsWith("jar:file://", StringComparison.Ordinal)
                && path.StartsWith(root.TrimEnd('/') + "/", StringComparison.Ordinal);
        }

        private string PersistentRoot()
        {
            string path = Path.Combine(Application.persistentDataPath, PackSubdirectory);
            if (_checkedPersistentRoot != path)
            {
                _persistentPackValid = TemplePackDownloader.HasValidPack(path);
                _checkedPersistentRoot = path;
            }
            return _persistentPackValid ? path : null;
        }

        public string PackRootPath
        {
            get
            {
                if (!string.IsNullOrEmpty(customPackRootPath))
                {
                    if (!Path.IsPathRooted(customPackRootPath) || customPackRootPath.Contains("://"))
                        throw new InvalidDataException("Expected an absolute local Engine Pack path.");
                    return Path.GetFullPath(customPackRootPath);
                }
                return PersistentRoot() ?? Path.Combine(Application.streamingAssetsPath, PackSubdirectory);
            }
        }

        public bool HasLocalPack()
        {
            if (!string.IsNullOrEmpty(customPackRootPath))
                return TemplePackDownloader.HasValidPack(PackRootPath);

            _checkedPersistentRoot = null;
            if (PersistentRoot() != null) return true;
            string streamingPath = Path.Combine(Application.streamingAssetsPath, PackSubdirectory);
            return !IsAndroidAsset(streamingPath) && TemplePackDownloader.HasValidPack(streamingPath);
        }

        public void SetPackRootOverride(string absolutePackRoot)
        {
            customPackRootPath = absolutePackRoot ?? string.Empty;
            _checkedPersistentRoot = null;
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
            ReleaseEra();
            foreach (ImportedModel kli in _ownedKeilim.Values) kli.Release();
            _ownedKeilim.Clear();
            ReleaseModularAssets();
            DestroyColliders();
            DisposeAllKliMaterialCaches();
            _keilimPartCache.Clear();
        }

        /// <summary>
        /// Loads manifest.json, data/eras.json, data/sources.json, data/dimensions.json,
        /// and (when present) data/keilim.json, data/assemblies.json and data/colliders.json from StreamingAssets/engine-pack.
        /// </summary>
        public async Task<bool> LoadPackDataAsync(CancellationToken cancellationToken = default)
        {
            _erasById.Clear();
            _sourcesById.Clear();
            Kedushah = null;
            Sequences = null;
            _keilimById.Clear();
            ReleaseModularAssets();

            string manifestJson = await ReadTextFileAsync(ResolvePackPath("manifest.json"), cancellationToken);
            if (!string.IsNullOrEmpty(manifestJson))
            {
                Manifest = JsonUtility.FromJson<TemplePackManifest>(manifestJson);
                // Local exports can be read-only and have no installer receipt. Keep
                // their full integrity check off the main thread. APK assets use jar: URLs.
                string root = PackRootPath;
                if (Manifest?.mode == "full" && !IsAndroidAsset(root) &&
                    !File.Exists(Path.Combine(root, TemplePackDownloader.VerifiedFile)) &&
                    !await TemplePackDownloader.VerifyPackAsync(root, cancellationToken))
                    throw new InvalidDataException($"Engine Pack integrity check failed at '{root}'.");
            }
            else
            {
                Debug.LogWarning($"[TemplePackLoader] manifest.json not found at '{ResolvePackPath("manifest.json")}'. Using default paths.", this);
            }

            ManifestDataSection dataSection = Manifest?.data;
            ManifestDataPaths legacyPaths = Manifest?.files;

            if (!string.IsNullOrEmpty(dataSection?.kedushah?.path))
                Kedushah = JsonUtility.FromJson<KedushahData>(await ReadTextFileAsync(
                    ResolveDataPath(dataSection.kedushah.path, "data/kedushah.json"), cancellationToken));
            await LoadStudyDataAsync(dataSection, cancellationToken);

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
                if (Dimensions != null)
                {
                    Dimensions.WaterPath = await ReadStudyFileAsync("dimensions.json WATER_PATH",
                        () => DimensionsData.ReadWaterPath(dimensionsJson), Array.Empty<float[]>(), cancellationToken);
                }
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

            await LoadModularDataAsync(dataSection, cancellationToken);

            _packLoaded = _erasById.Count > 0 || _sourcesById.Count > 0 || Dimensions != null;
            return _packLoaded;
        }

        /// <summary>
        /// Reads the stories, playthroughs, festivals, Avodah sequences and Shittah texts. A pack may lack any of
        /// them, and a file that cannot be read leaves its own list empty without stopping the rest of the pack.
        /// </summary>
        private async Task LoadStudyDataAsync(ManifestDataSection data, CancellationToken cancellationToken)
        {
            _stories = Array.Empty<GuidedProgram>();
            _events = Array.Empty<GuidedProgram>();
            _shittahControls = Array.Empty<ShittahControlData>();
            _playthroughs = new TempleStudyData.PlaythroughCatalog();
            _sequencePrograms = null;
            _sequenceEra = null;

            if (_studyNotes == null)
            {
                var asset = Resources.Load<TextAsset>(TempleStudyNotes.ResourcePath);
                string notesJson = asset != null ? asset.text : null;
                _studyNotes = await ReadStudyFileAsync("StudyNotes.json",
                    () => TempleStudyNotes.FromJson(notesJson), new TempleStudyNotes(), cancellationToken);
            }

            async Task<T> Read<T>(ManifestDataEntry entry, string name, Func<string, T> parse, T fallback)
            {
                // Only what the manifest lists has a checked digest. A pack without a manifest uses the default path.
                if (Manifest != null && string.IsNullOrEmpty(entry?.path)) return fallback;
                string json = await ReadTextFileAsync(ResolveDataPath(entry?.path, "data/" + name), cancellationToken);
                return string.IsNullOrEmpty(json) ? fallback
                    : await ReadStudyFileAsync(name, () => parse(json), fallback, cancellationToken);
            }

            TempleStudyNotes notes = _studyNotes;
            Sequences = await Read(data?.sequences, "sequences.json", TempleStudyData.ReadSequences, null);
            _stories = await Read(data?.stories, "stories.json", json => TempleStudyData.ReadStories(json, notes), new List<GuidedProgram>());
            _events = await Read(data?.events, "events.json", TempleStudyData.ReadFestivals, new List<GuidedProgram>());
            _playthroughs = await Read(data?.playthroughs, "playthroughs.json", TempleStudyData.ReadPlaythroughs, _playthroughs);
            _shittahControls = await Read(data?.shittos, "shittos.json", TempleStudyData.ReadShittos, new List<ShittahControlData>());
        }

        private async Task<T> ReadStudyFileAsync<T>(string name, Func<T> parse, T fallback, CancellationToken cancellationToken)
        {
            try
            {
                return await Task.Run(parse, cancellationToken);
            }
            catch (Exception ex) when (!(ex is OperationCanceledException))
            {
                Debug.LogWarning($"[TemplePackLoader] {name} could not be read, so its part of the app stays empty: {ex.Message}", this);
                return fallback;
            }
        }

        /// <summary>
        /// Loads models/eras/&lt;eraId&gt;.glb via glTFast, builds the colliders, and frames Camera.main
        /// (or targetCamera) from eras.json. In a modular pack this also shows the shared terrain, which is
        /// read only the first time, and applies the current Shittah and amah. The era that is on screen stays
        /// there until the new one is complete, and stays for good if the new one cannot be loaded.
        /// </summary>
        public async Task<GameObject> LoadEraAsync(string eraId, CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrEmpty(eraId)) throw new ArgumentException("Missing era ID.", nameof(eraId));
            if (!_packLoaded) await LoadPackDataAsync(cancellationToken);

            string glbPath = ResolveEraGlbPath(eraId);
            int generation = ++_eraGeneration; // an era that is still loading is now out of date
            PendingEraId = eraId;
            EraInstance next = null;
            try
            {
                await LoadSharedLayersAsync(eraId, cancellationToken);
                RequireLatestEra(generation);
                ImportedModel model = await ImportModelAsync(glbPath, $"Era_{eraId}", TempleRoot, false, cancellationToken);
                next = new EraInstance { Id = eraId, Model = model };
                RequireLatestEra(generation);

                if (buildCollidersOnLoad) _collidersWanted = true;
                if (IsModular)
                {
                    IndexEraNodes(next);
                    if (_collidersWanted && Colliders?.FindEra(eraId) is EraCollidersData eraColliders)
                    {
                        ColliderPlan plan = await Task.Run(() => new ColliderPlan(eraColliders, Assemblies.baseAmahMeters), cancellationToken);
                        RequireLatestEra(generation);
                        next.Colliders = BuildEraColliders(plan, null);
                        next.Colliders.Root.SetActive(false);
                    }
                }
                AttachFx(model, eraId);
                await AssembleAsync(next, generation, cancellationToken);
            }
            catch
            {
                if (next != null && next != _era) next.Release();
                throw;
            }
            finally
            {
                if (generation == _eraGeneration) PendingEraId = null;
            }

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

            return CurrentEraRoot;
        }

        /// <summary>
        /// Puts a finished era in place of the one on screen. Nothing in here waits, so no frame shows both or neither.
        /// The caller applies the Shittah answers next.
        /// </summary>
        private void SwapEra(EraInstance next)
        {
            EraInstance previous = _era;
            _era = next;
            // WALL_COLLIDERS serve every era of the older packs, so that one set stays.
            if (next.Colliders != null || _colliders?.Era != null)
            {
                if (_colliders != null && _colliders != previous?.Colliders) _colliders.Release();
                _colliders = next.Colliders;
            }
            previous?.Release();

            ShowSharedLayers(next.Id);
            next.Model.Root.SetActive(true);
            if (next.SurveyRoot != null) next.SurveyRoot.gameObject.SetActive(true);
            if (next.Colliders?.Root != null) next.Colliders.Root.SetActive(true);
        }

        private void AttachFx(ImportedModel model, string eraId)
        {
            try
            {
                model.Fx = TemplePackFx.Attach(model.Root, TempleRoot, eraId, AmahMeters, Dimensions?.WaterPath);
            }
            catch (Exception ex)
            {
                // Fire and water are decoration. An era must load without them.
                Debug.LogException(ex, this);
            }
        }

        // ------------------------------------------------------------------
        // Sanctuary cutaway
        // ------------------------------------------------------------------

        /// <summary>True while the roof of the Sanctuary is taken off.</summary>
        public bool CutawayEnabled { get; private set; }

        /// <summary>
        /// Takes the roof off the Sanctuary, or puts it back. This switches renderers only, so it does not disturb
        /// the Shittah answers, which switch whole nodes. The choice stays in force when the era changes.
        /// Returns the number of roof parts that are off.
        /// </summary>
        public int SetCutaway(bool enabled)
        {
            CutawayEnabled = enabled;
            ApplyCutaway();
            return _cutawayRoofs.Count;
        }

        private bool _templeVisible = true;
        private HashSet<string> _mountedVariants = new HashSet<string>();

        /// <summary>
        /// Hides the Temple and leaves the mountain and the city, for a story from before it stood or after it was
        /// destroyed. An older pack has the mountain inside the model of the era, so nothing happens there.
        /// </summary>
        public void SetTempleVisible(bool visible)
        {
            if (_templeVisible == visible) return;
            _templeVisible = visible;
            ApplyTempleVisibility();
        }

        private void ApplyTempleVisibility()
        {
            if (!IsModular || _era == null) return;
            _era.Model.Root.SetActive(_templeVisible);
            foreach (KeyValuePair<string, ImportedModel> variant in _variants)
                variant.Value.Root.SetActive(_templeVisible && _mountedVariants.Contains(variant.Key));
        }

        private void ApplyCutaway()
        {
            foreach (Renderer roof in _cutawayRoofs)
            {
                if (roof != null) roof.enabled = true;
            }
            _cutawayRoofs.Clear();
            if (!CutawayEnabled || _era == null) return;
            HideRoofs(_era.Model.Root.transform);
            foreach (ImportedModel variant in _variants.Values) HideRoofs(variant.Root.transform);
        }

        private void HideRoofs(Transform node)
        {
            if (IsSanctuaryRoof(node.name))
            {
                foreach (Renderer roof in node.GetComponentsInChildren<Renderer>(true))
                {
                    if (!roof.enabled) continue;
                    roof.enabled = false;
                    _cutawayRoofs.Add(roof);
                }
                return;
            }
            for (int i = 0; i < node.childCount; i++) HideRoofs(node.GetChild(i));
        }

        /// <summary>
        /// The roofs, ceilings and upper storey of the House, and the coverings of the Mishkan. The export names them
        /// "… sanctuary-roof …" and "era-era-…". Plain "roof" would also take the roofs of Jerusalem off.
        /// </summary>
        internal static bool IsSanctuaryRoof(string nodeName)
        {
            if (nodeName.IndexOf("sanctuary-roof", StringComparison.OrdinalIgnoreCase) >= 0
                || nodeName.IndexOf("sanctuaryRoof", StringComparison.OrdinalIgnoreCase) >= 0
                || nodeName.IndexOf("heichal-ceiling", StringComparison.OrdinalIgnoreCase) >= 0
                || nodeName.IndexOf("heichal-aliyah", StringComparison.OrdinalIgnoreCase) >= 0) return true;
            foreach (string covering in MishkanCoverings)
            {
                if (nodeName.StartsWith(covering, StringComparison.OrdinalIgnoreCase)) return true;
            }
            return false;
        }

        private static readonly string[] MishkanCoverings =
        {
            "era-era-yerios", "era-era-goat-hair", "era-era-ram-skins", "era-era-tachash-skins"
        };

        /// <summary>
        /// Builds the colliders, applying Unity's left-handed X-axis flip to match glTFast's coordinate
        /// conversion. They go under TempleRoot unless <paramref name="parent"/> is given.
        /// A modular pack has solids for each era in colliders.json. Before an era is loaded this returns null,
        /// and LoadEraAsync builds them. Any other pack has one set, WALL_COLLIDERS in dimensions.json.
        /// </summary>
        public GameObject BuildWallColliders(Transform parent = null)
        {
            DestroyColliders();
            _collidersWanted = true;
            if (Colliders != null)
            {
                EraCollidersData era = Colliders.FindEra(CurrentEraId);
                if (era == null || _era == null) return null;
                _colliders = _era.Colliders = BuildEraColliders(new ColliderPlan(era, Assemblies.baseAmahMeters), parent);
                _colliders.ApplyDeltas(MatchingRules(CurrentEraId), Assemblies.baseAmahMeters);
                return ColliderRoot;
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
            host.transform.SetParent(parent != null ? parent : TempleRoot, false);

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

            _colliders = new ColliderSet { Root = host };
            ApplyTempleScale();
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
            if (string.IsNullOrEmpty(kliId)) throw new ArgumentException("Missing vessel ID.", nameof(kliId));
            ImportedModel kli = await ImportModelAsync(ResolveKliGlbPath(kliId), $"Kli_{kliId}",
                parent != null ? parent : transform, false, cancellationToken);
            kli.Root.SetActive(true); // shown whole, not while its parts arrive
            _ownedKeilim[kli.Root.transform.GetInstanceID()] = kli;
            GetOrIndexKeilimParts(kli.Root.transform);
            return kli.Root;
        }

#if GLTFAST
        private static async Task<ImportedModel> ImportModelAsync(string path, string modelName, Transform parent,
            bool active, CancellationToken cancellationToken)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var gltf = new GltfImport();
            GameObject root = null;
            try
            {
                if (!await gltf.Load(ToFileUri(path), cancellationToken: cancellationToken))
                    throw new InvalidDataException($"glTFast failed to load '{path}'.");
                cancellationToken.ThrowIfCancellationRequested();

                root = new GameObject(modelName);
                root.SetActive(active);
                root.transform.SetParent(parent, false);
                if (!await gltf.InstantiateMainSceneAsync(root.transform, cancellationToken))
                    throw new InvalidDataException($"glTFast failed to instantiate '{modelName}'.");
                cancellationToken.ThrowIfCancellationRequested();
                if (root.GetComponentInChildren<Renderer>(true) == null)
                    throw new InvalidDataException($"glTFast imported '{modelName}' without any renderers.");

                EnhanceImportedMaterials(root);
                return new ImportedModel { Root = root, Import = gltf };
            }
            catch
            {
                if (root != null) Destroy(root);
                gltf.Dispose();
                throw;
            }
        }
#else
        private static Task<ImportedModel> ImportModelAsync(string path, string modelName, Transform parent,
            bool active, CancellationToken cancellationToken) =>
            Task.FromException<ImportedModel>(new InvalidOperationException(
                $"Cannot import '{modelName}'. Install com.unity.cloud.gltfast 6.0.0 or newer and check the GLTFAST define."));
#endif

        private const int DefaultAnisoLevel = 8;
        private const float MaxDielectricSmoothness = 0.72f;
        private const float MaxMetalSmoothness = 0.92f;
        private const float MinOcclusionStrength = 0.85f;

        // AAA Phase 5 character PBR parity targets (matching WebGL2, WebGPU TSL & Unreal Engine 5).
        private const float CharacterSkinSmoothness = 0.44f;       // roughness ~0.56
        private const float CharacterSkinOcclusion = 1.08f;
        private const float CharacterEyeSmoothness = 0.91f;        // roughness ~0.09
        private const float CharacterHairSmoothness = 0.15f;       // roughness ~0.85
        private const float CharacterHairOcclusion = 1.15f;
        private const float CharacterSilkSmoothness = 0.32f;       // roughness ~0.68
        private const float CharacterWovenClothSmoothness = 0.16f; // roughness ~0.84
        private const float CharacterVelvetSmoothness = 0.12f;     // roughness ~0.88
        private const float CharacterClothMinLinearAlbedo = 0.045f;
        private static readonly Color CharacterSkinWarmTint = new Color(1.03f, 0.985f, 0.96f, 1f);
        private static readonly Color CharacterSkinSubsurfaceColor = new Color(0.95f, 0.46f, 0.34f, 1f);

        private enum CharacterMaterialKind
        {
            None,
            Skin,
            Eye,
            Hair,
            ClothSilk,
            ClothWoven,
            ClothVelvet,
            ContactShadow
        }

        private static readonly string[] EnhancedTextureProperties =
        {
            "_BaseMap", "baseColorTexture", "_MainTex",
            "_BumpMap", "normalTexture",
            "_MetallicGlossMap", "metallicRoughnessTexture",
            "_OcclusionMap", "occlusionTexture"
        };

        private static readonly string[] OcclusionStrengthProperties =
        {
            "_OcclusionStrength", "occlusionStrength", "occlusionTextureStrength"
        };

        private static readonly string[] MetalMaterialKeywords =
        {
            "gold", "silver", "bronze", "brass", "copper", "iron", "metal", "gild", "zahav", "kesef", "nehoshes"
        };

        private static readonly string[] DielectricMaterialKeywords =
        {
            "stone", "limestone", "masonry", "ashlar", "marble", "alabaster", "pave", "flagstone",
            "wall", "plaster", "whitewash", "stucco", "brick", "wood", "cedar", "acacia", "shittim",
            "fabric", "cloth", "linen", "wool", "curtain", "paroches", "terrain", "rock", "dirt",
            "sand", "earth", "ground", "roof", "tile", "terracotta", "clay", "avnei", "shish",
            "kachal", "marmora", "evenhashtiyah", "sikra"
        };

        /// <summary>
        /// One-time post-import material pass run on each loaded GLB before <c>OriginalMaterials</c>
        /// is cached for Keilim Studio X-Ray/highlight composition:
        ///   - Trilinear filtering + anisoLevel = 8 on albedo, normal, metallic/roughness, and AO textures
        ///   - AAA Phase 5 character material refinement (skin, eye catch-lights, hair/beard, silk/linen/velvet)
        ///   - Specular-AA smoothness clamping on opaque materials (stone &lt;= 0.72, metal &lt;= 0.92)
        ///   - Minimum occlusion strength (&gt;= 0.85) wherever an AO / ORM occlusion map is bound
        ///   - GPU instancing enabled on opaque materials + grounded shadow casting on character renderers
        /// </summary>
        public static void EnhanceImportedMaterials(GameObject root)
        {
            if (root == null) return;
            Renderer[] renderers = root.GetComponentsInChildren<Renderer>(true);
            var visitedMaterials = new HashSet<Material>();
            var visitedTextures = new HashSet<Texture>();

            foreach (Renderer rend in renderers)
            {
                if (rend == null) continue;
                Material[] mats = rend.sharedMaterials;
                if (mats == null) continue;

                bool hasCharacterMaterial = false;
                bool hasContactShadowMaterial = false;

                foreach (Material mat in mats)
                {
                    if (mat == null) continue;

                    CharacterMaterialKind charKind = ClassifyCharacterMaterial(mat.name);
                    if (charKind == CharacterMaterialKind.ContactShadow)
                    {
                        hasContactShadowMaterial = true;
                        continue;
                    }
                    if (charKind != CharacterMaterialKind.None)
                    {
                        hasCharacterMaterial = true;
                    }

                    if (!visitedMaterials.Add(mat)) continue;

                    // 1. Sharp oblique filtering on albedo, normal, and ORM / AO maps.
                    foreach (string texProp in EnhancedTextureProperties)
                    {
                        if (!mat.HasProperty(texProp)) continue;
                        Texture tex = mat.GetTexture(texProp);
                        if (tex != null && visitedTextures.Add(tex))
                        {
                            tex.filterMode = FilterMode.Trilinear;
                            tex.anisoLevel = DefaultAnisoLevel;
                        }
                    }

                    bool isOpaque = IsOpaqueMaterial(mat);
                    if (charKind != CharacterMaterialKind.None)
                    {
                        ApplyCharacterMaterialTuning(mat, charKind, isOpaque);
                    }
                    else if (isOpaque)
                    {
                        string lowerMat = (mat.name ?? string.Empty).ToLowerInvariant();
                        bool isGoldFloor = lowerMat.Contains("infloor") || lowerMat.Contains("goldfloor")
                            || lowerMat.Contains("sanctuary-floor");
                        bool isWetStone = lowerMat.Contains("wet-stone") || lowerMat.Contains("wet_stone")
                            || lowerMat.Contains("kiyor-basin") || lowerMat.Contains("stream-edge");

                        if (isGoldFloor)
                        {
                            // Phase 6 brushed reflective gilded Sanctuary floor (roughness 0.34 / smoothness 0.66).
                            SetSmoothnessAndRoughness(mat, 0.66f);
                            if (mat.HasProperty("_Metallic")) mat.SetFloat("_Metallic", 0.96f);
                            if (mat.HasProperty("metallicFactor")) mat.SetFloat("metallicFactor", 0.96f);
                            if (mat.HasProperty("_BumpScale")) mat.SetFloat("_BumpScale", Mathf.Min(mat.GetFloat("_BumpScale"), 0.04f));
                        }
                        else if (isWetStone)
                        {
                            // Wet stone margins beside the Kiyor and prophetic water channel.
                            SetSmoothnessAndRoughness(mat, 0.78f);
                            SetMetallicZero(mat);
                        }
                        else
                        {
                            // 2. Specular-AA smoothness clamping (suppresses distant masonry fireflies while keeping gold gleaming).
                            bool isMetal = IsMetallicMaterial(mat);
                            float maxSmoothness = isMetal ? MaxMetalSmoothness : MaxDielectricSmoothness;
                            float minRoughness = 1f - maxSmoothness;

                            if (mat.HasProperty("_Smoothness"))
                            {
                                float s = mat.GetFloat("_Smoothness");
                                if (s > maxSmoothness) mat.SetFloat("_Smoothness", maxSmoothness);
                            }
                            if (mat.HasProperty("_Glossiness"))
                            {
                                float g = mat.GetFloat("_Glossiness");
                                if (g > maxSmoothness) mat.SetFloat("_Glossiness", maxSmoothness);
                            }
                            if (mat.HasProperty("roughnessFactor"))
                            {
                                float r = mat.GetFloat("roughnessFactor");
                                if (r < minRoughness) mat.SetFloat("roughnessFactor", minRoughness);
                            }
                        }

                        // 4. Enable GPU instancing on opaque materials.
                        mat.enableInstancing = true;
                    }

                    // 3. Boost crevice AO strength where an occlusion map is bound.
                    bool hasOcclusionMap =
                        (mat.HasProperty("_OcclusionMap") && mat.GetTexture("_OcclusionMap") != null)
                        || (mat.HasProperty("occlusionTexture") && mat.GetTexture("occlusionTexture") != null);
                    if (hasOcclusionMap)
                    {
                        float minOcc = charKind == CharacterMaterialKind.Hair ? CharacterHairOcclusion
                            : charKind == CharacterMaterialKind.Skin ? CharacterSkinOcclusion
                            : MinOcclusionStrength;
                        foreach (string occProp in OcclusionStrengthProperties)
                        {
                            if (!mat.HasProperty(occProp)) continue;
                            float strength = mat.GetFloat(occProp);
                            if (strength < minOcc) mat.SetFloat(occProp, minOcc);
                        }
                    }
                }

                if (hasContactShadowMaterial && !hasCharacterMaterial)
                {
                    rend.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                }
                else if (hasCharacterMaterial)
                {
                    rend.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.On;
                }
            }
        }

        private static bool HasMaterialToken(string lowerName, string token)
        {
            int start = 0;
            while (start <= lowerName.Length - token.Length)
            {
                int at = lowerName.IndexOf(token, start, StringComparison.Ordinal);
                if (at < 0) return false;
                bool leftOk = at == 0 || !char.IsLetterOrDigit(lowerName[at - 1]);
                int end = at + token.Length;
                bool rightOk = end >= lowerName.Length || !char.IsLetterOrDigit(lowerName[end]);
                if (leftOk && rightOk) return true;
                start = at + 1;
            }
            return false;
        }

        private static CharacterMaterialKind ClassifyCharacterMaterial(string rawName)
        {
            if (string.IsNullOrEmpty(rawName)) return CharacterMaterialKind.None;
            string name = rawName.ToLowerInvariant();

            if (name.Contains("contact-shadow") || name.Contains("contact_shadow")
                || name.Contains("contactshadow") || name.Contains("figure-shadow")
                || name.Contains("ao-disc") || name.Contains("foot-ao"))
                return CharacterMaterialKind.ContactShadow;

            // Keep Mishkan coverings and non-character props out of human classification.
            if (name.Contains("goat-hair") || name.Contains("ram-skin")
                || name.Contains("tachash") || name.Contains("yerios")
                || name.Contains("tzeltzal") || name.Contains("cymbal")
                || name.Contains("wick"))
                return CharacterMaterialKind.None;

            // Check hair/beard/brow before eye so "eyebrow" maps to hair; token-match "brow" to skip "brown".
            if (name.Contains("hair") || name.Contains("beard") || name.Contains("eyebrow")
                || HasMaterialToken(name, "brow") || HasMaterialToken(name, "brows")
                || name.Contains("peyah") || name.Contains("peyos")
                || name.Contains("mustache") || name.Contains("shtreimel"))
                return CharacterMaterialKind.Hair;

            if (HasMaterialToken(name, "eye") || HasMaterialToken(name, "eyes")
                || name.Contains("cornea") || name.Contains("iris")
                || name.Contains("sclera") || name.Contains("pupil"))
                return CharacterMaterialKind.Eye;

            if (!name.Contains("surface") && !name.Contains("interface")
                && !name.Contains("facade") && !name.Contains("handle")
                && (name.Contains("skin") || name.Contains("face") || name.Contains("cheek")
                    || name.Contains("neck") || HasMaterialToken(name, "hand")
                    || HasMaterialToken(name, "hands") || HasMaterialToken(name, "ear")
                    || HasMaterialToken(name, "ears")))
                return CharacterMaterialKind.Skin;

            if (name.Contains("bekishe") || name.Contains("silk") || name.Contains("kapota")
                || name.Contains("satin-coat") || name.Contains("gartel"))
                return CharacterMaterialKind.ClothSilk;

            if (name.Contains("velvet") || name.Contains("kippah") || name.Contains("kippot")
                || name.Contains("yarmulke") || name.Contains("spodik"))
                return CharacterMaterialKind.ClothVelvet;

            if (name.Contains("linen") || name.Contains("tashbetz") || name.Contains("techeiles")
                || name.Contains("argaman") || name.Contains("meil") || name.Contains("kesones")
                || name.Contains("avnet") || name.Contains("ephod") || name.Contains("bigdei-lavan")
                || name.Contains("levi-robe") || name.Contains("levi-sash") || name.Contains("dyed-wool")
                || name.Contains("wool") || name.Contains("robe") || name.Contains("tunic")
                || name.Contains("har-habayis-cloth") || name.Contains("har-habayis-far-cloth")
                || name.Contains("cloth"))
                return CharacterMaterialKind.ClothWoven;

            return CharacterMaterialKind.None;
        }

        private static void ApplyCharacterMaterialTuning(Material mat, CharacterMaterialKind kind, bool isOpaque)
        {
            if (isOpaque) mat.enableInstancing = true;

            switch (kind)
            {
                case CharacterMaterialKind.Skin:
                    SetSmoothnessAndRoughness(mat, CharacterSkinSmoothness);
                    SetMetallicZero(mat);
                    MultiplyTintColor(mat, "_BaseColor", CharacterSkinWarmTint);
                    MultiplyTintColor(mat, "_Color", CharacterSkinWarmTint);
                    if (mat.HasProperty("_SubsurfaceColor")) mat.SetColor("_SubsurfaceColor", CharacterSkinSubsurfaceColor);
                    if (mat.HasProperty("_WrapTint")) mat.SetColor("_WrapTint", CharacterSkinSubsurfaceColor);
                    if (mat.HasProperty("_OcclusionStrength"))
                        mat.SetFloat("_OcclusionStrength", Mathf.Max(mat.GetFloat("_OcclusionStrength"), CharacterSkinOcclusion));
                    break;

                case CharacterMaterialKind.Eye:
                    SetSmoothnessAndRoughness(mat, CharacterEyeSmoothness);
                    SetMetallicZero(mat);
                    if (mat.HasProperty("_SpecularHighlights")) mat.SetFloat("_SpecularHighlights", 1f);
                    if (mat.HasProperty("_EnvironmentReflections")) mat.SetFloat("_EnvironmentReflections", 1f);
                    mat.DisableKeyword("_SPECULARHIGHLIGHTS_OFF");
                    mat.DisableKeyword("_ENVIRONMENTREFLECTIONS_OFF");
                    break;

                case CharacterMaterialKind.Hair:
                    SetSmoothnessAndRoughness(mat, CharacterHairSmoothness);
                    SetMetallicZero(mat);
                    if (mat.HasProperty("_OcclusionStrength"))
                        mat.SetFloat("_OcclusionStrength", Mathf.Max(mat.GetFloat("_OcclusionStrength"), CharacterHairOcclusion));
                    break;

                case CharacterMaterialKind.ClothSilk:
                    SetSmoothnessAndRoughness(mat, CharacterSilkSmoothness);
                    SetMetallicZero(mat);
                    ApplyLinearAlbedoFloor(mat, CharacterClothMinLinearAlbedo);
                    break;

                case CharacterMaterialKind.ClothWoven:
                    SetSmoothnessAndRoughness(mat, CharacterWovenClothSmoothness);
                    SetMetallicZero(mat);
                    ApplyLinearAlbedoFloor(mat, CharacterClothMinLinearAlbedo);
                    break;

                case CharacterMaterialKind.ClothVelvet:
                    SetSmoothnessAndRoughness(mat, CharacterVelvetSmoothness);
                    SetMetallicZero(mat);
                    ApplyLinearAlbedoFloor(mat, CharacterClothMinLinearAlbedo);
                    break;
            }
        }

        private static void SetSmoothnessAndRoughness(Material mat, float smoothness)
        {
            float clamped = Mathf.Clamp01(smoothness);
            float roughness = 1f - clamped;
            if (mat.HasProperty("_Smoothness")) mat.SetFloat("_Smoothness", clamped);
            if (mat.HasProperty("_Glossiness")) mat.SetFloat("_Glossiness", clamped);
            if (mat.HasProperty("roughnessFactor")) mat.SetFloat("roughnessFactor", roughness);
        }

        private static void SetMetallicZero(Material mat)
        {
            if (mat.HasProperty("_Metallic")) mat.SetFloat("_Metallic", 0f);
            if (mat.HasProperty("metallicFactor")) mat.SetFloat("metallicFactor", 0f);
        }

        private static void MultiplyTintColor(Material mat, string propertyName, Color tint)
        {
            if (!mat.HasProperty(propertyName)) return;
            Color c = mat.GetColor(propertyName);
            mat.SetColor(propertyName, new Color(
                Mathf.Clamp01(c.r * tint.r),
                Mathf.Clamp01(c.g * tint.g),
                Mathf.Clamp01(c.b * tint.b),
                c.a));
        }

        private static void ApplyLinearAlbedoFloor(Material mat, float minLinear)
        {
            string[] colorProps = { "_BaseColor", "_Color", "baseColorFactor" };
            foreach (string prop in colorProps)
            {
                if (!mat.HasProperty(prop)) continue;
                Color srgb = mat.GetColor(prop);
                Color lin = srgb.linear;
                if (lin.r >= minLinear && lin.g >= minLinear && lin.b >= minLinear) continue;
                Color lifted = new Color(
                    Mathf.Max(lin.r, minLinear),
                    Mathf.Max(lin.g, minLinear),
                    Mathf.Max(lin.b, minLinear),
                    lin.a).gamma;
                lifted.a = srgb.a;
                mat.SetColor(prop, lifted);
            }
        }

        private static bool IsOpaqueMaterial(Material mat)
        {
            if (mat.renderQueue >= (int)UnityEngine.Rendering.RenderQueue.Transparent)
                return false;
            if (mat.HasProperty("_Surface") && mat.GetFloat("_Surface") >= 0.5f)
                return false;
            if (mat.HasProperty("_Mode") && mat.GetFloat("_Mode") >= 2f)
                return false;
            if (mat.IsKeywordEnabled("_SURFACE_TYPE_TRANSPARENT") || mat.IsKeywordEnabled("_ALPHABLEND_ON"))
                return false;
            return true;
        }

        private static bool IsMetallicMaterial(Material mat)
        {
            string name = mat.name ?? string.Empty;
            if (ClassifyCharacterMaterial(name) != CharacterMaterialKind.None) return false;
            if (ContainsMaterialKeyword(name, MetalMaterialKeywords)) return true;
            if (ContainsMaterialKeyword(name, DielectricMaterialKeywords)) return false;

            // In glTF 2.0 ORM exports, metallicFactor defaults to 1.0 even for dielectric masonry,
            // so only trust the scalar threshold when no metallic/roughness texture is bound.
            bool hasOrmMap =
                (mat.HasProperty("_MetallicGlossMap") && mat.GetTexture("_MetallicGlossMap") != null)
                || (mat.HasProperty("metallicRoughnessTexture") && mat.GetTexture("metallicRoughnessTexture") != null);
            if (hasOrmMap) return false;

            if (mat.HasProperty("_Metallic")) return mat.GetFloat("_Metallic") >= 0.5f;
            if (mat.HasProperty("metallicFactor")) return mat.GetFloat("metallicFactor") >= 0.5f;
            return false;
        }

        private static bool ContainsMaterialKeyword(string name, string[] keywords)
        {
            if (string.IsNullOrEmpty(name)) return false;
            foreach (string keyword in keywords)
            {
                if (name.IndexOf(keyword, StringComparison.OrdinalIgnoreCase) >= 0)
                    return true;
            }
            return false;
        }

        /// <summary>
        /// Toggles translucent X-Ray rendering on outer housing shells (`xrayShell == true`)
        /// so interior Halachic components (e.g., Luchos, Sefer Torah, Tzintzenes HaMan) are visible.
        /// Composes cleanly with active part highlighting from immutable original materials.
        /// </summary>
        public void SetKeilimXRay(Transform kliRoot, string kliId, bool enabled, float shellAlpha = 0.22f)
        {
            if (kliRoot == null) return;
            KliAppearanceState state = GetOrCreateAppearanceState(kliRoot, kliId);
            state.XRayEnabled = enabled;
            state.XRayAlpha = Mathf.Clamp(shellAlpha, 0.05f, 0.85f);
            ApplyComposedKliAppearance(kliRoot, state);
        }

        /// <summary>
        /// Applies a subtle golden highlight glow to the specified `kli-part-*` subtree (or clears when empty).
        /// Composes cleanly with X-Ray mode and updates both glTFast (`emissiveFactor`) and URP (`_EmissionColor`).
        /// </summary>
        public void HighlightKliPart(Transform kliRoot, string partId, string kliId = null)
        {
            if (kliRoot == null) return;
            KliAppearanceState state = GetOrCreateAppearanceState(kliRoot, kliId);
            state.HighlightedPartId = partId ?? string.Empty;
            ApplyComposedKliAppearance(kliRoot, state);
        }

        /// <summary>
        /// Disposes the underlying glTFast import, clears cached part transforms and cloned
        /// X-Ray/highlight materials, and destroys a previously loaded vessel GameObject.
        /// </summary>
        public void UnloadKli(GameObject kliRoot)
        {
            if (kliRoot == null) return;
            int rootId = kliRoot.transform.GetInstanceID();
            DisposeKliAppearance(rootId, restoreOriginals: false);
            _keilimPartCache.Remove(rootId);
            if (_ownedKeilim.TryGetValue(rootId, out ImportedModel kli))
            {
                _ownedKeilim.Remove(rootId);
                kli.Release();
            }
            else
            {
                Destroy(kliRoot);
            }
        }

        private KliAppearanceState GetOrCreateAppearanceState(Transform kliRoot, string kliId)
        {
            int rootId = kliRoot.GetInstanceID();
            if (!_kliAppearance.TryGetValue(rootId, out KliAppearanceState state))
            {
                state = new KliAppearanceState { KliId = kliId ?? string.Empty };
                Renderer[] allRenderers = kliRoot.GetComponentsInChildren<Renderer>(true);
                foreach (Renderer rend in allRenderers)
                {
                    if (rend == null) continue;
                    Material[] mats = rend.sharedMaterials;
                    if (mats != null && mats.Length > 0)
                    {
                        var copy = new Material[mats.Length];
                        Array.Copy(mats, copy, mats.Length);
                        state.OriginalMaterials[rend] = copy;
                    }
                }
                _kliAppearance[rootId] = state;
            }
            else if (!string.IsNullOrEmpty(kliId))
            {
                state.KliId = kliId;
            }
            return state;
        }

        private void ApplyComposedKliAppearance(Transform kliRoot, KliAppearanceState state)
        {
            // Dispose previous composed clones before regenerating cleanly from immutable originals
            foreach (Material clone in state.OwnedClones)
            {
                if (clone != null) Destroy(clone);
            }
            state.OwnedClones.Clear();

            Dictionary<string, KliPartBinding> bindings = GetOrIndexKeilimParts(kliRoot);

            var xrayRenderers = new HashSet<Renderer>();
            if (state.XRayEnabled && !string.IsNullOrEmpty(state.KliId)
                && TryGetKli(state.KliId, out KeilimSpecData spec) && spec?.parts != null)
            {
                foreach (KliPartData part in spec.parts)
                {
                    if (part == null || !part.xrayShell || string.IsNullOrEmpty(part.id)) continue;
                    if (!bindings.TryGetValue(part.id, out KliPartBinding binding) || binding.Transform == null) continue;
                    foreach (Renderer r in binding.Transform.GetComponentsInChildren<Renderer>(true))
                    {
                        if (r != null) xrayRenderers.Add(r);
                    }
                }
            }

            var highlightRenderers = new HashSet<Renderer>();
            if (!string.IsNullOrEmpty(state.HighlightedPartId)
                && bindings.TryGetValue(state.HighlightedPartId, out KliPartBinding hiBinding)
                && hiBinding.Transform != null)
            {
                foreach (Renderer r in hiBinding.Transform.GetComponentsInChildren<Renderer>(true))
                {
                    if (r != null) highlightRenderers.Add(r);
                }
            }

            foreach (KeyValuePair<Renderer, Material[]> kvp in state.OriginalMaterials)
            {
                Renderer rend = kvp.Key;
                Material[] originals = kvp.Value;
                if (rend == null || originals == null) continue;

                bool applyXRay = xrayRenderers.Contains(rend);
                bool applyHighlight = highlightRenderers.Contains(rend);
                if (!applyXRay && !applyHighlight)
                {
                    rend.sharedMaterials = originals;
                    continue;
                }

                var composed = new Material[originals.Length];
                for (int i = 0; i < originals.Length; i++)
                {
                    if (originals[i] == null) continue;
                    var mat = new Material(originals[i]);
                    if (applyXRay) ConfigureTransparentXRayMaterial(mat, state.XRayAlpha);
                    if (applyHighlight) ApplyGoldenHighlight(mat);
                    state.OwnedClones.Add(mat);
                    composed[i] = mat;
                }
                rend.sharedMaterials = composed;
            }
        }

        private static void ApplyGoldenHighlight(Material mat)
        {
            Color glow = new Color(0.55f, 0.42f, 0.14f, 1f);
            mat.EnableKeyword("_EMISSION");
            // glTFast 6.x Shader Graph / glTF PBR shaders use `emissiveFactor`
            if (mat.HasProperty("emissiveFactor"))
            {
                mat.EnableKeyword("_EMISSIVE");
                mat.SetColor("emissiveFactor", glow);
            }
            // URP Lit / Built-in Standard shaders use `_EmissionColor`
            if (mat.HasProperty("_EmissionColor"))
            {
                mat.SetColor("_EmissionColor", glow);
            }
        }

        private static void ConfigureTransparentXRayMaterial(Material mat, float alpha)
        {
            // Configure both URP Lit/glTFast (_Surface, _BaseColor, baseColorFactor) and Standard (_Mode, _Color)
            if (mat.HasProperty("_Surface")) mat.SetFloat("_Surface", 1f);
            if (mat.HasProperty("_Blend")) mat.SetFloat("_Blend", 0f);
            if (mat.HasProperty("_Mode")) mat.SetFloat("_Mode", 3f);
            if (mat.HasProperty("_SrcBlend")) mat.SetInt("_SrcBlend", (int)UnityEngine.Rendering.BlendMode.SrcAlpha);
            if (mat.HasProperty("_DstBlend")) mat.SetInt("_DstBlend", (int)UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha);
            if (mat.HasProperty("_ZWrite")) mat.SetInt("_ZWrite", 0);
            mat.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            mat.EnableKeyword("_ALPHABLEND_ON");
            mat.renderQueue = (int)UnityEngine.Rendering.RenderQueue.Transparent;

            if (mat.HasProperty("_BaseColor"))
            {
                Color c = mat.GetColor("_BaseColor");
                c.a = alpha;
                mat.SetColor("_BaseColor", c);
            }
            if (mat.HasProperty("_Color"))
            {
                Color c = mat.GetColor("_Color");
                c.a = alpha;
                mat.SetColor("_Color", c);
            }
            if (mat.HasProperty("baseColorFactor"))
            {
                Color c = mat.GetColor("baseColorFactor");
                c.a = alpha;
                mat.SetColor("baseColorFactor", c);
            }
        }

        private void DisposeKliAppearance(int rootId, bool restoreOriginals)
        {
            if (!_kliAppearance.TryGetValue(rootId, out KliAppearanceState state)) return;
            if (restoreOriginals)
            {
                foreach (KeyValuePair<Renderer, Material[]> kvp in state.OriginalMaterials)
                {
                    if (kvp.Key != null && kvp.Value != null)
                    {
                        kvp.Key.sharedMaterials = kvp.Value;
                    }
                }
            }
            foreach (Material clone in state.OwnedClones)
            {
                if (clone != null) Destroy(clone);
            }
            state.OwnedClones.Clear();
            _kliAppearance.Remove(rootId);
        }

        private void DisposeAllKliMaterialCaches()
        {
            foreach (int id in new List<int>(_kliAppearance.Keys))
            {
                DisposeKliAppearance(id, restoreOriginals: false);
            }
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

        public bool TryGetRawSource(string sourceId, out SourceEntryData source) => _sourcesById.TryGetValue(sourceId, out source);

        /// <summary>
        /// Converts a position in right-handed amos [x, y, z] into Unity left-handed meters. It follows the
        /// amah that ApplyAmahStandard set, so a camera still points at the same part of the scaled Temple.
        /// </summary>
        public Vector3 AmosToUnityPosition(float[] amos)
        {
            if (amos == null || amos.Length < 3) return Vector3.zero;
            float amah = AmahMeters;
            var position = new Vector3(-amos[0] * amah, amos[1] * amah, amos[2] * amah);
            return TempleScale == 1f ? position : ScaleAboutPivot(position);
        }

        /// <summary>Converts a local glTF meter vector [x, y, z] into Unity left-handed space.</summary>
        public static Vector3 GltfMetersToUnityVector(float[] meters)
        {
            if (meters == null || meters.Length < 3) return Vector3.zero;
            return new Vector3(-meters[0], meters[1], meters[2]);
        }

        /// <summary>Unloads the era. Terrain and variants stay in memory, but nothing of them shows.</summary>
        public void ClearCurrentEra()
        {
            ReleaseEra();
            ShowSharedLayers(null);
        }

        private void ReleaseEra()
        {
            _eraGeneration++;
            PendingEraId = null;
            foreach (ImportedModel variant in _variants.Values) variant.Root.SetActive(false);
            if (_era == null) return;
            // WALL_COLLIDERS serve every era of the older packs. These belong to this era only.
            if (_colliders?.Era != null) DestroyColliders();
            _era.Release();
            _era = null;
            _cutawayRoofs.Clear();
        }

        // ------------------------------------------------------------------
        // Modular packs: shared terrain, Shittah assembly, amah scale
        // ------------------------------------------------------------------

        private Transform GetRoot(ref Transform root, string rootName)
        {
            if (root == null)
            {
                root = new GameObject(rootName).transform;
                root.SetParent(transform, false);
            }
            return root;
        }

        private void RequireLatestEra(int generation)
        {
            if (generation != _eraGeneration) throw new OperationCanceledException("Another era was loaded or cleared meanwhile.");
        }

        private async Task LoadModularDataAsync(ManifestDataSection data, CancellationToken cancellationToken)
        {
            // Only what the manifest lists has a checked digest. A pack without a manifest uses the default path.
            string path = Manifest == null ? "data/assemblies.json" : data?.assemblies?.path;
            string json = string.IsNullOrEmpty(path) ? null
                : await ReadTextFileAsync(ResolvePackPath(path, "data/"), cancellationToken);
            if (string.IsNullOrEmpty(json)) return;
            TempleAssembliesManifest assemblies = TempleAssembliesManifest.FromJson(json);

            path = Manifest == null ? "data/colliders.json" : data?.colliders?.path;
            json = string.IsNullOrEmpty(path) ? null
                : await ReadTextFileAsync(ResolvePackPath(path, "data/"), cancellationToken);
            TempleCollidersManifest colliders = string.IsNullOrEmpty(json) ? null
                : await Task.Run(() => TempleCollidersManifest.FromJson(json), cancellationToken);

            ReleaseEra();
            DestroyColliders();
            Assemblies = assemblies;
            Colliders = colliders;
            _shittah = MergeWithDefaults(null);
        }

        private void ReleaseModularAssets()
        {
            _packGeneration++;
            if (IsModular) ReleaseEra();
            foreach (ImportedModel model in _sharedLayers.Values) model.Release();
            foreach (ImportedModel model in _variants.Values) model.Release();
            _sharedLayers.Clear();
            _variants.Clear();
            Assemblies = null;
            Colliders = null;
            CurrentAmahStandard = null;
            TempleScale = 1f;
            if (_templeRoot != null) ApplyTempleScale();
        }

        private static bool IsListed(ManifestModelEntry[] entries, string path)
        {
            return entries != null && Array.Exists(entries, entry => entry != null && entry.path == path);
        }

        private async Task LoadSharedLayersAsync(string eraId, CancellationToken cancellationToken)
        {
            foreach (SharedLayerData layer in Assemblies?.sharedLayers ?? Array.Empty<SharedLayerData>())
            {
                if (Array.IndexOf(layer.eras, eraId) < 0 || _sharedLayers.ContainsKey(layer.path)) continue;
                if (Manifest != null && !IsListed(Manifest.models?.shared, layer.path))
                {
                    Debug.LogWarning($"[TemplePackLoader] This pack has no '{layer.path}'. The era is shown without it.", this);
                    continue;
                }
                await CacheModelAsync(_sharedLayers, layer.path, "models/shared/", TerrainRoot, cancellationToken);
            }
        }

        private void ShowSharedLayers(string eraId)
        {
            foreach (SharedLayerData layer in Assemblies?.sharedLayers ?? Array.Empty<SharedLayerData>())
            {
                if (_sharedLayers.TryGetValue(layer.path, out ImportedModel model))
                    model.Root.SetActive(Array.IndexOf(layer.eras, eraId) >= 0);
            }
        }

        /// <summary>Loads a GLB into a cache, hidden. Does nothing if it is there already.</summary>
        private async Task CacheModelAsync(Dictionary<string, ImportedModel> cache, string path, string prefix,
            Transform parent, CancellationToken cancellationToken)
        {
            if (cache.ContainsKey(path)) return;
            int generation = _packGeneration;
            ImportedModel model = await ImportModelAsync(ResolvePackPath(path, prefix), Path.GetFileNameWithoutExtension(path),
                parent, false, cancellationToken);
            if (generation != _packGeneration || this == null)
            {
                model.Release();
                throw new OperationCanceledException("Another Engine Pack was loaded meanwhile.");
            }
            // Two requests may have loaded the same file.
            if (cache.ContainsKey(path))
            {
                model.Release();
                return;
            }
            cache.Add(path, model);
            AttachFx(model, null);
        }

        private Dictionary<string, string> MergeWithDefaults(IDictionary<string, string> options)
        {
            var merged = new Dictionary<string, string>(StringComparer.Ordinal);
            foreach (ShittahChoiceData choice in Assemblies.defaults) merged[choice.key] = choice.value;
            if (options == null) return merged;
            foreach (KeyValuePair<string, string> option in options)
            {
                if (merged.ContainsKey(option.Key)) merged[option.Key] = option.Value;
                else Debug.LogWarning($"[TemplePackLoader] This pack has no Shittah question '{option.Key}'.", this);
            }
            return merged;
        }

        /// <summary>
        /// Shows the Temple according to a set of Shittah answers, such as { "menorahBranches": "curved" }.
        /// A question that is left out gets its default answer. Variant GLBs load the first time they are
        /// needed, and the scene changes only once all of them are ready. The answers stay in force when the
        /// era changes. Returns false, and changes nothing, for a pack that is not modular.
        /// </summary>
        public async Task<bool> ApplyShittahAsync(IDictionary<string, string> options, CancellationToken cancellationToken = default)
        {
            if (!_packLoaded) await LoadPackDataAsync(cancellationToken);
            if (!IsModular) return false;

            IReadOnlyDictionary<string, string> previous = _shittah;
            Dictionary<string, string> wanted = MergeWithDefaults(options);
            _shittah = wanted;
            // Without an era there is nothing to change yet. LoadEraAsync applies the answers.
            if (CurrentEraRoot == null) return true;
            try
            {
                await AssembleAsync(_era, null, cancellationToken);
            }
            catch
            {
                if (ReferenceEquals(_shittah, wanted)) _shittah = previous;
                throw;
            }
            return true;
        }

        private List<AssemblyRuleData> MatchingRules(string eraId)
        {
            var rules = new List<AssemblyRuleData>();
            foreach (AssemblyRuleData rule in Assemblies?.rules ?? Array.Empty<AssemblyRuleData>())
            {
                if (rule.Matches(eraId, _shittah)) rules.Add(rule);
            }
            return rules;
        }

        /// <summary>
        /// Loads the variants that the Shittah answers need and applies them to an era. An era that is not on screen
        /// yet needs the <paramref name="generation"/> of its load, and takes the place of the current one here.
        /// </summary>
        private async Task AssembleAsync(EraInstance era, int? generation, CancellationToken cancellationToken)
        {
            List<AssemblyRuleData> rules;
            IReadOnlyDictionary<string, string> options;
            do
            {
                options = _shittah;
                rules = MatchingRules(era.Id);
                foreach (AssemblyRuleData rule in rules)
                {
                    foreach (string path in rule.mountGlbs)
                    {
                        if (Manifest != null && !IsListed(Manifest.models?.shittos, path))
                            throw new InvalidDataException($"The Engine Pack manifest does not list '{path}'.");
                        await CacheModelAsync(_variants, path, "models/shittos/", TempleRoot, cancellationToken);
                        if (generation.HasValue) RequireLatestEra(generation.Value);
                        else if (era != _era) return; // the next era applies the answers itself
                    }
                }
            } while (!ReferenceEquals(options, _shittah)); // the answers changed while a file loaded

            // Nothing below waits, so the change appears in one frame.
            if (era != _era) SwapEra(era);
            RestoreEraNodes(era);
            var mounted = new HashSet<string>(StringComparer.Ordinal);
            foreach (AssemblyRuleData rule in rules)
            {
                foreach (string node in rule.hideNodes)
                {
                    // Several nodes may share a name: a vessel has one for its solids and one for its flames.
                    foreach (Transform found in EraNodes(era, node))
                    {
                        if (!found.gameObject.activeSelf) continue;
                        found.gameObject.SetActive(false);
                        era.HiddenNodes.Add(found.gameObject);
                    }
                }
                foreach (NodeTransformData move in rule.nodeTransformsAmos)
                {
                    foreach (Transform found in EraNodes(era, move.node)) MoveNode(era, found, move);
                }
                mounted.UnionWith(rule.mountGlbs);
            }
            foreach (KeyValuePair<string, ImportedModel> variant in _variants) variant.Value.Root.SetActive(mounted.Contains(variant.Key));
            if (IsModular) era.Colliders?.ApplyDeltas(rules, Assemblies.baseAmahMeters);
            _mountedVariants = mounted;
            ApplyCutaway();
            if (!_templeVisible) ApplyTempleVisibility();
        }

        private static void RestoreEraNodes(EraInstance era)
        {
            foreach (GameObject node in era.HiddenNodes)
            {
                if (node != null) node.SetActive(true);
            }
            foreach (KeyValuePair<Transform, (Vector3 Position, Quaternion Rotation)> home in era.MovedNodes)
            {
                if (home.Key == null) continue;
                home.Key.localPosition = home.Value.Position;
                home.Key.localRotation = home.Value.Rotation;
            }
            era.HiddenNodes.Clear();
            era.MovedNodes.Clear();
        }

        private void MoveNode(EraInstance era, Transform node, NodeTransformData move)
        {
            if (!era.MovedNodes.ContainsKey(node)) era.MovedNodes.Add(node, (node.localPosition, node.localRotation));
            if (move.position != null)
            {
                // Same X flip as glTFast. The scale of the chosen amah comes from TempleRoot.
                node.localPosition = GltfMetersToUnityVector(move.position) * Assemblies.baseAmahMeters;
            }
            // The X flip also reverses the direction of a turn about Y.
            node.localRotation *= Quaternion.AngleAxis(-move.rotationYDeltaRadians * Mathf.Rad2Deg, Vector3.up);
        }

        private List<Transform> EraNodes(EraInstance era, string nodeName)
        {
            if (era.Nodes.TryGetValue(nodeName, out List<Transform> nodes)) return nodes;
            Debug.LogWarning($"[TemplePackLoader] Era '{era.Id}' has no node '{nodeName}', which assemblies.json names.", this);
            return era.Nodes[nodeName] = new List<Transform>();
        }

        private void IndexEraNodes(EraInstance era)
        {
            Transform eraRoot = era.Model.Root.transform;
            foreach (Transform node in eraRoot.GetComponentsInChildren<Transform>(true))
            {
                if (node == eraRoot) continue;
                if (!era.Nodes.TryGetValue(node.name, out List<Transform> nodes)) era.Nodes[node.name] = nodes = new List<Transform>();
                nodes.Add(node);
            }

            // Move surveyed structures out of the Temple at their own size, so that the amah does not scale them.
            // The Temple on screen returns to its scale before the frame is drawn.
            SetPivotScale(TempleRoot, 1f);
            foreach (string surveyed in Assemblies.unscaledNodes)
            {
                // Most eras have none of these, so a missing node is not worth a warning.
                if (!era.Nodes.TryGetValue(surveyed, out List<Transform> nodes)) continue;
                if (era.SurveyRoot == null) GetRoot(ref era.SurveyRoot, "SurveyRoot").gameObject.SetActive(false);
                foreach (Transform node in nodes) node.SetParent(era.SurveyRoot, true);
            }
            ApplyTempleScale();
        }

        /// <summary>
        /// Sets the length of the amah, for example "rav_chaim_naeh" or "chazon_ish". This scales the Temple and
        /// its colliders about the Even HaShtiyah at once, without loading anything. Terrain, surveyed structures,
        /// cameras and XR rigs keep their size. The choice stays in force when the era changes. Returns false, and
        /// changes nothing, if the pack does not have that standard. In a pack that is not modular the terrain is
        /// part of each era and would grow with it, so those packs have none.
        /// </summary>
        public bool ApplyAmahStandard(string standardId)
        {
            AmahStandardData standard = IsModular
                ? Array.Find(Assemblies.amahStandards, item => item.id == standardId) : null;
            if (standard == null)
            {
                Debug.LogWarning($"[TemplePackLoader] This Engine Pack has no amah standard '{standardId}'.", this);
                return false;
            }
            CurrentAmahStandard = standard.id;
            TempleScale = standard.meters / Assemblies.baseAmahMeters;
            ApplyTempleScale();
            return true;
        }

        private void ApplyTempleScale()
        {
            SetPivotScale(TempleRoot, TempleScale);
            // A caller may have put the colliders elsewhere.
            if (ColliderRoot != null && !ColliderRoot.transform.IsChildOf(TempleRoot)) SetPivotScale(ColliderRoot.transform, TempleScale);
            Physics.SyncTransforms();
        }

        private void SetPivotScale(Transform root, float scale)
        {
            root.localScale = Vector3.one * scale;
            root.localPosition = scale == 1f ? Vector3.zero : GltfMetersToUnityVector(Assemblies.scalePivotMeters) * (1f - scale);
        }

        private Vector3 ScaleAboutPivot(Vector3 position)
        {
            return GltfMetersToUnityVector(Assemblies.scalePivotMeters) * (1f - TempleScale) + position * TempleScale;
        }

        // ------------------------------------------------------------------
        // Colliders of modular packs
        // ------------------------------------------------------------------

        /// <summary>
        /// The base solids of an era, ready for physics. Boxes become BoxColliders. The other shapes are joined
        /// in one mesh, except those that a Shittah may remove. Safe to create on a background thread.
        /// </summary>
        private sealed class ColliderPlan
        {
            public readonly EraCollidersData Era;
            public readonly float Amah;
            public readonly HashSet<int> Removable = new HashSet<int>();
            public readonly ColliderMesh Fixed;

            public ColliderPlan(EraCollidersData era, float amah)
            {
                Era = era;
                Amah = amah;
                Fixed = new ColliderMesh(amah);
                foreach (ColliderDeltaData delta in era.deltas) Removable.UnionWith(delta.remove);
                for (int i = 0; i < era.solids.Length; i++)
                {
                    if (era.solids[i].shape != null && !Removable.Contains(i)) Fixed.Add(era.solids[i]);
                }
            }
        }

        /// <summary>Triangles of slopes, columns, curved steps and heightfields in Unity meters, facing outward.</summary>
        private sealed class ColliderMesh
        {
            private const int CircleSides = 16;
            // The corners of a prism: 0-3 around the bottom, 4-7 above them.
            private static readonly int[] Faces =
            {
                0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7
            };

            private readonly float _amah;
            private readonly List<Vector3> _vertices = new List<Vector3>();
            private readonly List<int> _triangles = new List<int>();

            public ColliderMesh(float amah) => _amah = amah;

            public bool IsEmpty => _triangles.Count == 0;

            public void Add(TempleSolidData solid)
            {
                switch (solid.shape)
                {
                    case "slope":
                        float Top(float at) => Mathf.LerpUnclamped(solid.fromY, solid.toY, (at - solid.from) / (solid.to - solid.from));
                        if (solid.axis == "x") AddBlock(solid.x0, solid.x1, solid.z0, solid.z1, solid.y0, Top(solid.x0), Top(solid.x1));
                        else AddPrism(new Vector2(solid.x0, solid.z0), new Vector2(solid.x1, solid.z0), new Vector2(solid.x1, solid.z1),
                            new Vector2(solid.x0, solid.z1), solid.y0, Top(solid.z0), Top(solid.z0), Top(solid.z1), Top(solid.z1));
                        break;
                    case "circle":
                        AddRing(solid, 0f, -Mathf.PI, CircleSides);
                        break;
                    case "semicircle":
                        AddRing(solid, solid.innerRadius, -Mathf.PI / 2f, CircleSides / 2);
                        break;
                    case "heightfield":
                        float cellX = (solid.x1 - solid.x0) / solid.nx, cellZ = (solid.z1 - solid.z0) / solid.nz;
                        foreach (HeightRunData run in solid.runs)
                        {
                            float first = run.y - run.step / 2f;
                            AddBlock(solid.x0 + run.x0 * cellX, solid.x0 + run.x1 * cellX, solid.z0 + run.z0 * cellZ, solid.z0 + run.z1 * cellZ,
                                solid.y0, first, first + (run.x1 - run.x0) * run.step);
                        }
                        break;
                    default:
                        AddBlock(solid.x0, solid.x1, solid.z0, solid.z1, solid.y0, solid.y1, solid.y1);
                        break;
                }
            }

            private void AddBlock(float x0, float x1, float z0, float z1, float y0, float topX0, float topX1)
            {
                AddPrism(new Vector2(x0, z0), new Vector2(x1, z0), new Vector2(x1, z1), new Vector2(x0, z1), y0, topX0, topX1, topX1, topX0);
            }

            /// <summary>Sides from the angle <paramref name="start"/> to its opposite, measured from +X to +Z.</summary>
            private void AddRing(TempleSolidData solid, float inner, float start, int sides)
            {
                Vector2 At(float r, int side)
                {
                    float angle = Mathf.Lerp(start, -start, (float)side / sides);
                    return new Vector2(solid.cx + r * Mathf.Cos(angle), solid.cz + r * Mathf.Sin(angle));
                }
                for (int i = 0; i < sides; i++)
                {
                    AddPrism(At(inner, i), At(solid.radius, i), At(solid.radius, i + 1), At(inner, i + 1),
                        solid.y0, solid.y1, solid.y1, solid.y1, solid.y1);
                }
            }

            /// <summary>A block over four (x, z) corners in amos, with the height of the top at each.</summary>
            private void AddPrism(Vector2 a, Vector2 b, Vector2 c, Vector2 d, float y0, float topA, float topB, float topC, float topD)
            {
                if (Mathf.Max(Mathf.Max(topA, topB), Mathf.Max(topC, topD)) <= y0) return;
                int first = _vertices.Count;
                Vector3 Unity(Vector2 p, float y) => new Vector3(-p.x, Mathf.Max(y, y0), p.y) * _amah;
                _vertices.Add(Unity(a, y0)); _vertices.Add(Unity(b, y0)); _vertices.Add(Unity(c, y0)); _vertices.Add(Unity(d, y0));
                _vertices.Add(Unity(a, topA)); _vertices.Add(Unity(b, topB)); _vertices.Add(Unity(c, topC)); _vertices.Add(Unity(d, topD));

                Vector3 center = Vector3.zero;
                for (int i = first; i < _vertices.Count; i++) center += _vertices[i] / 8f;
                for (int i = 0; i < Faces.Length; i += 3)
                {
                    int p = first + Faces[i], q = first + Faces[i + 1], r = first + Faces[i + 2];
                    Vector3 normal = Vector3.Cross(_vertices[q] - _vertices[p], _vertices[r] - _vertices[p]);
                    if (normal.sqrMagnitude < 1e-12f) continue; // the tip of a slope, or the middle of a column
                    // A mesh collider stops only what meets the front of a triangle.
                    if (Vector3.Dot(normal, _vertices[p] - center) < 0f) (q, r) = (r, q);
                    _triangles.Add(p); _triangles.Add(q); _triangles.Add(r);
                }
            }

            public Mesh ToMesh(string meshName)
            {
                var mesh = new Mesh { name = meshName, indexFormat = UnityEngine.Rendering.IndexFormat.UInt32 };
                mesh.SetVertices(_vertices);
                mesh.SetTriangles(_triangles, 0);
                return mesh;
            }
        }

        private static Collider AddBox(GameObject host, TempleSolidData solid, float amah)
        {
            var size = new Vector3(solid.x1 - solid.x0, solid.y1 - solid.y0, solid.z1 - solid.z0);
            if (size.x <= 0f || size.y <= 0f || size.z <= 0f) return null;
            BoxCollider box = host.AddComponent<BoxCollider>();
            box.center = new Vector3(-(solid.x0 + solid.x1), solid.y0 + solid.y1, solid.z0 + solid.z1) * (0.5f * amah);
            box.size = size * amah;
            return box;
        }

        private static Collider AddMesh(GameObject host, ColliderMesh source, out Mesh mesh)
        {
            mesh = null;
            if (source.IsEmpty) return null;
            mesh = source.ToMesh(host.name);
            MeshCollider collider = host.AddComponent<MeshCollider>();
            collider.sharedMesh = mesh;
            return collider;
        }

        private ColliderSet BuildEraColliders(ColliderPlan plan, Transform parent)
        {
            var host = new GameObject("TempleWallColliders");
            host.transform.SetParent(parent != null ? parent : TempleRoot, false);
            var built = new ColliderSet { Root = host, Era = plan.Era };
            AddMesh(host, plan.Fixed, out Mesh mesh);
            if (mesh != null) built.Meshes.Add(mesh);

            for (int i = 0; i < plan.Era.solids.Length; i++)
            {
                TempleSolidData solid = plan.Era.solids[i];
                bool removable = plan.Removable.Contains(i);
                if (solid.shape != null && !removable) continue;
                Collider collider;
                if (solid.shape == null)
                {
                    collider = AddBox(host, solid, plan.Amah);
                }
                else
                {
                    var single = new ColliderMesh(plan.Amah);
                    single.Add(solid);
                    collider = AddMesh(host, single, out mesh);
                    if (mesh != null) built.Meshes.Add(mesh);
                }
                if (removable && collider != null) built.Removable[i] = collider;
            }
            // A caller may want the colliders outside the Temple, where its scale does not reach them.
            if (!host.transform.IsChildOf(TempleRoot)) SetPivotScale(host.transform, TempleScale);
            return built;
        }

        private void DestroyColliders()
        {
            if (_era != null && _era.Colliders == _colliders) _era.Colliders = null;
            _colliders?.Release();
            _colliders = null;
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
                            return ResolvePackPath(rel, "models/keilim/");
                        }
                    }
                }
            }

            return ResolvePackPath($"models/keilim/{kliId}.glb", "models/keilim/");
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

        internal static void RequirePackPath(string relativePath, string prefix)
        {
            if (string.IsNullOrEmpty(relativePath) || Path.IsPathRooted(relativePath)
                || !relativePath.StartsWith(prefix, StringComparison.Ordinal)
                || !Regex.IsMatch(relativePath, @"\A(?:manifest\.json|LICENSE|data/[A-Za-z0-9_-]+\.json|models/(?:eras|keilim|shared|shittos|assets/lite|assets/hd)/[A-Za-z0-9_-]+\.glb)\z"))
                throw new InvalidDataException("Invalid Engine Pack path.");
        }

        internal static string LocalPackFile(string root, string relativePath, string prefix)
        {
            RequirePackPath(relativePath, prefix);
            string basePath = Path.GetFullPath(root).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar)
                + Path.DirectorySeparatorChar;
            string file = Path.GetFullPath(Path.Combine(basePath, relativePath));
            if (!file.StartsWith(basePath, StringComparison.Ordinal))
                throw new InvalidDataException("Engine Pack path escapes its root.");

            string current = basePath;
            foreach (string component in relativePath.Split('/'))
            {
                current = Path.Combine(current, component);
                if ((File.Exists(current) || Directory.Exists(current))
                    && (File.GetAttributes(current) & FileAttributes.ReparsePoint) != 0)
                    throw new InvalidDataException("Links are not allowed in Engine Packs.");
            }
            return file;
        }

        private string ResolvePackPath(string relativePath, string prefix = "manifest.json")
        {
            string root = PackRootPath;
            if (!IsAndroidAsset(root)) return LocalPackFile(root, relativePath, prefix);
            RequirePackPath(relativePath, prefix);
            return root + "/" + relativePath;
        }

        private string ResolveDataPath(string manifestOverride, string defaultRelativePath)
        {
            return ResolvePackPath(!string.IsNullOrEmpty(manifestOverride) ? manifestOverride : defaultRelativePath, "data/");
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
                            return ResolvePackPath(rel, "models/eras/");
                        }
                    }
                }
            }

            return ResolvePackPath($"models/eras/{eraId}.glb", "models/eras/");
        }

        private static string ToFileUri(string path)
        {
            if (IsAndroidAsset(path)) return path;
            return new Uri(Path.GetFullPath(path)).AbsoluteUri;
        }

        private static async Task<string> ReadTextFileAsync(string path, CancellationToken cancellationToken)
        {
            if (IsAndroidAsset(path))
            {
                using var request = UnityWebRequest.Get(path);
                request.redirectLimit = 0;
                request.timeout = 30;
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
