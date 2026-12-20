// SPDX-License-Identifier: GPL-3.0-or-later
// Drop-in interactive Unity URP runtime controller for the Third Beis HaMikdash Engine Pack.
//
// Features:
//   - Auto-detects bundled StreamingAssets/engine-pack or persistentDataPath/engine-pack
//   - One-click first-launch download from GitHub Releases with SHA-256 verification
//   - Orbit / Pan / Zoom camera & First-Person Walk mode (BoxColliders) for mouse, keyboard and touch
//   - Stories, Avodah sequences, playthroughs, festivals, cutaway and shortcuts: see TemplePackGuide.cs
//   - Tap a structure or a vessel part to open its Torah source, and Android Back handling
//   - 6-Era Switcher + Highlight Camera Presets
//   - Keilim 3D Studio Mode (all 6 vessels, smooth Explode slider 0..1, part selection & focus)
//   - Bilingual English / Hebrew metadata toggle + toggleable built-in HUD

using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using UnityEngine;
using UnityEngine.EventSystems;

namespace ThirdBeisHaMikdash.EnginePack
{
    [AddComponentMenu("Third Beis HaMikdash/Temple Pack App Controller")]
    [RequireComponent(typeof(TemplePackLoader))]
    public sealed partial class TemplePackAppController : MonoBehaviour
    {
        public enum ViewMode { Era, KeilimStudio }
        public enum CameraControlMode { Orbit, Walk }
        public enum LoadStage { Idle, Checking, Downloading, Preparing, LoadingData, LoadingEra, LoadingKli, ApplyingShittah }

        private static readonly string[] OrderedEras =
        {
            "bayis_shlishi",
            "bayis_sheni",
            "bayis_sheni_ezra",
            "bayis_rishon",
            "shiloh",
            "mishkan"
        };

        private static readonly string[] OrderedKeilim =
        {
            "aron_habris",
            "menorah",
            "shulchan",
            "mizbeach_hazahav",
            "kiyor",
            "mizbeach_haolah"
        };

        [Header("Pack & Release Settings")]
        [SerializeField] private string releaseTag = TemplePackDownloader.DefaultReleaseTag;
        [SerializeField] private string packVariant = "meshopt";
        [SerializeField] private bool autoDownloadIfMissing = false;
        [SerializeField] private bool showBuiltInHud = true;

        [Header("Camera & Walk Settings")]
        [SerializeField] private Camera controlledCamera;
        [SerializeField] private float orbitSensitivity = 0.35f;
        [SerializeField] private float zoomSensitivity = 0.14f;
        [SerializeField] private float walkSpeedMetersPerSec = 6.5f;
        [SerializeField] private float sprintMultiplier = 2.2f;
        [SerializeField] private float eyeHeightMeters = 1.65f;
        [SerializeField] private float explodeSmoothSpeed = 9.5f;

        private TemplePackLoader _loader;
        private CancellationTokenSource _cts;

        private ViewMode _viewMode = ViewMode.Era;
        private CameraControlMode _cameraMode = CameraControlMode.Orbit;

        private CancellationTokenSource _downloadCts;
        private LoadStage _stage = LoadStage.Idle;
        private string _loadingId = "";
        private string _lastEraId = "bayis_shlishi";
        private Func<Task> _retry;

        private bool _packReady;
        private bool _isBusy;
        private float _progress;
        private string _statusMessage = "";
        private string _errorMessage = "";

        private GameObject _currentKliRoot;
        private string _currentKliId = "";
        private float _targetExplode;
        private float _currentExplode;
        private bool _xrayEnabled;
        private string _selectedPartId = "";

        public event Action OnStateChanged;
        /// <summary>Raised after an era finishes loading and its colliders are active.</summary>
        public event Action<string> EraLoaded;
        public event Action<float> OnExplodeChanged;
        public event Action<string, GameObject> OnKliChanged;
        public event Action OnToggleHudRequested;
        /// <summary>The time of day was changed. The value is the requested local solar hour in [0, 24).</summary>
        public event Action<float> OnSolarHourChanged;

        /// <summary>Source IDs under a tap, best match first (at most three).</summary>
        public event Action<IReadOnlyList<string>> OnSourcesTapped;
        /// <summary>The vessel part under a tap in the Keilim Studio.</summary>
        public event Action<string> OnKliPartTapped;
        /// <summary>Android Back was pressed with nothing left to close. A second press leaves the app.</summary>
        public event Action OnExitHint;

        public TemplePackLoader Loader => _loader;
        public Camera ControlledCamera => controlledCamera;
        public string ReleaseTag => releaseTag;
        public ViewMode ActiveViewMode => _viewMode;
        public CameraControlMode ActiveCameraMode => _cameraMode;
        public bool IsPackReady => _packReady;
        public bool IsBusy => _isBusy;
        public float DownloadProgress => _progress;
        public string StatusMessage => _statusMessage;
        public string ErrorMessage => _errorMessage;
        public LoadStage Stage => _stage;
        /// <summary>Era or vessel being loaded while <see cref="Stage"/> is LoadingEra or LoadingKli.</summary>
        public string LoadingId => _loadingId;
        /// <summary>Megabytes received and expected, or 0 while unknown.</summary>
        public float DownloadedMegabytes { get; private set; }
        public float DownloadTotalMegabytes { get; private set; }
        public bool CanRetry => _retry != null && !_isBusy;
        public string CurrentKliId => _currentKliId;
        public string SelectedPartId => _selectedPartId;
        public float ExplodeFactor => _currentExplode;
        public float TargetExplode => _targetExplode;
        public bool IsXRayEnabled => _xrayEnabled;
        public bool ShowBuiltInHud { get => showBuiltInHud; set => showBuiltInHud = value; }
        /// <summary>For a UI of your own that the event system does not know. True keeps the camera still.</summary>
        public bool PointerOverUi { get; set; }

        /// <summary>Requested local solar hour in [0, 24). Morning Tamid (06:30) at start.</summary>
        public float SolarHour { get; private set; } = TempleAtmosphere.DefaultSolarHour;
        public bool SuspendDesktopCamera { get; set; }

        /// <summary>Called first on Android Back / Escape. Return true when the HUD closed something.</summary>
        public Func<bool> BackHandler { get; set; }

        /// <summary>
        /// How far to move the picture, in normalized device coordinates (2 = the whole screen), so
        /// that the scene stays centred in the part of the screen an open panel leaves free.
        /// </summary>
        public Vector2 ViewShift { get; set; }

        /// <summary>On-screen stick input for Walk mode: x = right, y = forward, length 0..1.</summary>
        public Vector2 MobileMoveInput
        {
            get => _touchMove;
            set => _touchMove = Vector2.ClampMagnitude(value, 1f);
        }

        public void SetTouchMoveInput(Vector2 move) => MobileMoveInput = move;

        public static IReadOnlyList<string> OrderedEraIds => OrderedEras;
        public static IReadOnlyList<string> OrderedKliIds => OrderedKeilim;

        // Orbit camera state
        private Vector3 _orbitTarget = Vector3.zero;
        private float _orbitDistance = 65f;
        private float _orbitYaw = 35f;
        private float _orbitPitch = 28f;
        private Vector2 _lastPointerPos;
        private bool _isDraggingOrbit;
        private bool _isDraggingPan;
        private bool _customProjection;

        // Look: warm lighting, ground skirt and aspect-aware framing of the opening view
        private GameObject _groundSkirt;
        private float _nextSkirtCheck;
        private bool _skyRevealed;
        private bool _framedPortrait;

        // The Sanctuary complex the opening view must fit: Heichal, Ulam and the Azarah on the east-west axis.
        private const float FitHalfWidthAmos = 72f;     // half of the north-south span of the courts
        private const float FitNearDepthAmos = 45f;     // how far the nearest court wall stands in front of the target
        private const float FitTargetHeightAmos = 30f;  // aim at the middle of the 100 amos tall Heichal on a tall screen
        private const float MaxPortraitFieldOfView = 74f;

        // Touch and tap state
        private const float TapSeconds = 0.35f;
        private const float TapSlopPixels = 18f;
        private const float OrbitDegreesPerDp = 0.45f;
        private const float LookDegreesPerDp = 0.32f;
        private const float WalkDegreesPerPixel = 0.16f;
        private const float QuitPressSeconds = 2.5f;

        private struct Finger
        {
            public bool OverUi;
            public bool Moved;
            public Vector2 Start;
            public float StartTime;
        }

        private readonly Dictionary<int, Finger> _fingers = new Dictionary<int, Finger>();
        private readonly List<string> _tapResults = new List<string>();
        private TempleTapIndex _tapIndex;
        private Vector2 _touchMove;
        private bool _multiTouch;
        private int _gestureFingerA = -1;
        private int _gestureFingerB = -1;
        private Vector2 _gestureCenter;
        private float _gestureSpread;
        private Vector2 _clickStart;
        private float _clickStartTime = -1f;
        private float _lastBackPress = -100f;

        // First-person walk state
        private CharacterController _walker;
        private float _walkYaw;
        private float _walkPitch;
        private Vector2 _hudScroll;

        private void Awake()
        {
            _loader = GetComponent<TemplePackLoader>();
            _loader.LoadOnStart = false;
            _cts = new CancellationTokenSource();

            if (controlledCamera == null)
            {
                controlledCamera = _loader.TargetCamera != null ? _loader.TargetCamera : Camera.main;
            }
            if (controlledCamera != null)
            {
                _loader.TargetCamera = controlledCamera;
                controlledCamera.nearClipPlane = 0.15f;
                controlledCamera.farClipPlane = 4000f;
                // Obsidian until the first Era is on screen, so no frame shows an empty grey sky.
                controlledCamera.clearFlags = CameraClearFlags.SolidColor;
                controlledCamera.backgroundColor = TempleAtmosphere.Obsidian;
            }

            _groundSkirt = TempleAtmosphere.Apply(controlledCamera, transform);
            if (_groundSkirt != null) _groundSkirt.SetActive(false);

            _displayedSolarHour = SolarHour;
            TempleAtmosphere.ApplySolarHour(_displayedSolarHour);
        }

        // Smoothly eased hour that is on screen. It trails SolarHour along the shorter way round the clock.
        private float _displayedSolarHour = TempleAtmosphere.DefaultSolarHour;
        private const float SolarEaseSpeed = 7f;

        /// <summary>
        /// Sets the time of day, in hours on the local solar clock (0 = midnight). Values wrap into [0, 24).
        /// The sun or moon, sky, ambient light and haze glide to the new hour.
        /// </summary>
        public void SetSolarHour(float hour)
        {
            if (float.IsNaN(hour) || float.IsInfinity(hour)) return;
            SolarHour = TempleAtmosphere.WrapHour(hour);
            OnSolarHourChanged?.Invoke(SolarHour);
        }

        /// <summary>Jumps to the canonical hour of one of the five halachic windows.</summary>
        public void SetLightingPreset(TempleAtmosphere.SolarWindow window)
        {
            SetSolarHour(TempleAtmosphere.PresetHour(window));
        }

        /// <summary>Synchronizes the solar clock to the device's local wall-clock time (<see cref="DateTime.Now"/>).</summary>
        public void SetSolarHourToLocalTime()
        {
            SetSolarHour(TempleAtmosphere.CurrentLocalSolarHour());
        }

        private void UpdateSolarHour()
        {
            float diff = TempleAtmosphere.HourDelta(_displayedSolarHour, SolarHour);
            if (Mathf.Abs(diff) < 0.0005f)
            {
                if (!Mathf.Approximately(_displayedSolarHour, SolarHour))
                {
                    _displayedSolarHour = SolarHour;
                    TempleAtmosphere.ApplySolarHour(_displayedSolarHour);
                }
                return;
            }
            float alpha = 1f - Mathf.Exp(-Mathf.Min(Time.unscaledDeltaTime, 0.1f) * SolarEaseSpeed);
            _displayedSolarHour = TempleAtmosphere.WrapHour(_displayedSolarHour + diff * alpha);
            TempleAtmosphere.ApplySolarHour(_displayedSolarHour);
        }

        /// <summary>The sky and ground show only once there is something to stand on.</summary>
        private void RevealScene()
        {
            if (controlledCamera != null && controlledCamera.clearFlags != CameraClearFlags.Skybox)
            {
                controlledCamera.clearFlags = RenderSettings.skybox != null ? CameraClearFlags.Skybox : CameraClearFlags.SolidColor;
                if (RenderSettings.skybox == null) controlledCamera.backgroundColor = TempleAtmosphere.AmbientEquator;
            }
            _skyRevealed = true;
            UpdateGroundSkirt();
        }

        /// <summary>The skirt hides itself as soon as the real terrain GLB is loaded.</summary>
        private void UpdateGroundSkirt()
        {
            if (_groundSkirt == null) return;
            bool terrain = false;
            if (_loader != null)
            {
                Transform root = _loader.TerrainRoot;
                terrain = root != null && root.GetComponentInChildren<Renderer>(false) != null;
            }
            bool show = _skyRevealed && !terrain && _viewMode == ViewMode.Era;
            if (_groundSkirt.activeSelf != show) _groundSkirt.SetActive(show);
        }

        private async void Start()
        {
            try
            {
                // Show the opening screen before the pack check, which may read large files.
                _isBusy = true;
                SetStage(LoadStage.Checking);
                await Task.Yield();
                if (this == null) return;

                bool hasLocalPack = _loader.HasLocalPack();
                _isBusy = false;
                if (hasLocalPack)
                {
                    await InitializeFromPackAsync();
                    return;
                }

                // On Android (jar:file:// StreamingAssets), probe StreamingAssets asynchronously
                // before concluding no offline pack is bundled.
                if (Application.streamingAssetsPath.Contains("://"))
                {
                    bool loadedBundled = await InitializeFromPackAsync(silentOnMissing: true);
                    if (loadedBundled || this == null) return;
                }

                if (autoDownloadIfMissing)
                {
                    await DownloadAndInitializeAsync();
                }
                else
                {
                    _statusMessage = $"Engine Pack not found locally. Click Download ({releaseTag}) to fetch it.";
                    SetStage(LoadStage.Idle);
                }
            }
            catch (OperationCanceledException)
            {
                // Component destroyed during load
            }
            catch (Exception ex)
            {
                _isBusy = false;
                _stage = LoadStage.Idle;
                Fail(ex, InitializeFromPackRetryAsync);
                NotifyStateChanged();
            }
        }

        private Task InitializeFromPackRetryAsync() => InitializeFromPackAsync();

        private void SetStage(LoadStage stage, string id = "")
        {
            _stage = stage;
            _loadingId = id;
            NotifyStateChanged();
        }

        private void Fail(Exception ex, Func<Task> retry)
        {
            _statusMessage = "";
            _errorMessage = string.IsNullOrEmpty(ex.Message) ? ex.GetType().Name : ex.Message;
            _retry = retry;
            Debug.LogException(ex, this);
        }

        private void ClearError()
        {
            _errorMessage = "";
            _retry = null;
        }

        public void DismissError()
        {
            ClearError();
            NotifyStateChanged();
        }

        /// <summary>Repeats the load or download that failed last.</summary>
        public Task RetryAsync()
        {
            Func<Task> retry = _retry;
            if (retry == null || _isBusy) return Task.CompletedTask;
            ClearError();
            return retry();
        }

        public void CancelDownload() => _downloadCts?.Cancel();

        private void OnDestroy()
        {
            _cts?.Cancel();
            _cts?.Dispose();
            if (_customProjection && controlledCamera != null) controlledCamera.ResetProjectionMatrix();
            if (_walker != null) Destroy(_walker.gameObject);
            ClearCurrentKli();
        }

        // Fallback key state used when the project only enables the new Input System
#if !ENABLE_LEGACY_INPUT_MANAGER
        private bool _keyW, _keyA, _keyS, _keyD, _keyShift;
        private readonly HashSet<KeyCode> _heldShortcuts = new HashSet<KeyCode>();
        private int _shortcutFrame = -1;
        private bool _pressOnScene;
#endif

        private void Update()
        {
            UpdateSolarHour();
            UpdateGuide();
            if (_viewMode == ViewMode.KeilimStudio && _currentKliRoot != null)
            {
                float diff = _targetExplode - _currentExplode;
                if (Mathf.Abs(diff) > 0.0005f)
                {
                    float alpha = 1f - Mathf.Exp(-Mathf.Min(Time.deltaTime, 0.1f) * explodeSmoothSpeed);
                    _currentExplode += diff * alpha;
                    if (Mathf.Abs(_targetExplode - _currentExplode) <= 0.0005f)
                    {
                        _currentExplode = _targetExplode;
                    }
                    _loader.SetKeilimExplode(_currentKliRoot.transform, _currentKliId, _currentExplode);
                }
            }

#if ENABLE_LEGACY_INPUT_MANAGER
            foreach (KeyCode key in ShortcutKeys)
            {
                if (Input.GetKeyDown(key)) HandleShortcut(key);
            }
            bool sceneReady = _packReady && controlledCamera != null && !SuspendDesktopCamera;
            TrackTouches(sceneReady);
            if (sceneReady) TrackMouseClick();
#endif

            if (!_packReady || controlledCamera == null || SuspendDesktopCamera) return;

            if (Time.unscaledTime >= _nextSkirtCheck)
            {
                _nextSkirtCheck = Time.unscaledTime + 0.5f;
                UpdateGroundSkirt();
            }
            ReframeOnRotation();

            if (_cameraMode == CameraControlMode.Walk && _viewMode == ViewMode.Era)
            {
                UpdateWalkCamera();
            }
            else
            {
                UpdateOrbitCamera();
            }
        }

        private void LateUpdate()
        {
            UpdateProjection();
        }

        /// <summary>
        /// Widens the view on a portrait screen, where the usual vertical field of view leaves only a
        /// narrow strip, and moves the picture clear of an open panel.
        /// </summary>
        private void UpdateProjection()
        {
            if (controlledCamera == null) return;
            float aspect = controlledCamera.aspect;
            bool custom = _packReady && !SuspendDesktopCamera
                && (aspect < 1f || ViewShift.sqrMagnitude > 0.0001f);
            if (!custom)
            {
                if (_customProjection) controlledCamera.ResetProjectionMatrix();
                _customProjection = false;
                return;
            }

            Matrix4x4 projection = Matrix4x4.Perspective(
                PortraitFieldOfView(controlledCamera.fieldOfView, aspect),
                aspect,
                controlledCamera.nearClipPlane,
                controlledCamera.farClipPlane);
            projection.m02 = -ViewShift.x;
            projection.m12 = -ViewShift.y;
            controlledCamera.projectionMatrix = projection;
            _customProjection = true;
        }

        /// <summary>
        /// Vertical field of view for a portrait screen. The camera keeps the authored (landscape) value in
        /// Camera.fieldOfView, and only the projection matrix is widened, so nothing compounds when the loader
        /// or a source focus writes the value again. The widening follows the square root of the aspect, which
        /// keeps part of the horizontal view without a fish-eye on a tall phone, and stops at 74 degrees.
        /// </summary>
        internal static float PortraitFieldOfView(float verticalFov, float aspect)
        {
            if (aspect >= 1f || aspect <= 0f) return verticalFov;
            float widened = verticalFov / Mathf.Sqrt(aspect);
            return Mathf.Max(verticalFov, Mathf.Min(widened, MaxPortraitFieldOfView));
        }

        /// <summary>
        /// Distance at which a window of <paramref name="halfWidth"/> meters (plus <paramref name="nearDepth"/> meters
        /// of content in front of the target) and <paramref name="halfHeight"/> meters fits the screen.
        /// </summary>
        internal static float FitDistance(float verticalFov, float aspect, float halfWidth, float nearDepth, float halfHeight)
        {
            float effective = PortraitFieldOfView(verticalFov, aspect);
            float tanV = Mathf.Tan(effective * 0.5f * Mathf.Deg2Rad);
            float tanH = tanV * Mathf.Max(aspect, 0.2f);
            return Mathf.Max(halfWidth / tanH + nearDepth, halfHeight / tanV + nearDepth);
        }

        /// <summary>Re-fits the opening view when the phone turns between portrait and landscape.</summary>
        private void ReframeOnRotation()
        {
            if (_viewMode != ViewMode.Era || _cameraMode != CameraControlMode.Orbit || _isBusy) return;
            if (ActiveProgram != null || _flying) return;
            if (IsPortrait == _framedPortrait || string.IsNullOrEmpty(_loader.CurrentEraId)) return;
            _framedPortrait = IsPortrait;
            SyncOrbitFromCamera(_lastEraId);
        }

        private bool IsPortrait => controlledCamera != null && controlledCamera.aspect < 1f;

        /// <summary>
        /// Android Back / Escape, one step per press: close the open panel, leave the Keilim Studio,
        /// leave Walk mode, then (on Android only) leave the app on a second press.
        /// </summary>
        public void HandleBackButton()
        {
            if (IsMeasuring)
            {
                SetMeasuring(false);
                return;
            }
            if (BackHandler != null && BackHandler()) return;
            if (ActiveProgram != null)
            {
                StopProgram();
                return;
            }
            if (_packReady && _viewMode == ViewMode.Era && IsCutaway)
            {
                SetCutaway(false);
                return;
            }

            if (_packReady && _viewMode == ViewMode.KeilimStudio)
            {
                ReturnToLastEra();
                return;
            }
            if (_cameraMode == CameraControlMode.Walk)
            {
                SetCameraMode(CameraControlMode.Orbit);
                return;
            }
            if (Application.platform != RuntimePlatform.Android) return;

            if (Time.unscaledTime - _lastBackPress <= QuitPressSeconds)
            {
                Application.Quit();
                return;
            }
            _lastBackPress = Time.unscaledTime;
            OnExitHint?.Invoke();
        }

        /// <summary>Leaves the Keilim Studio for the era that was shown before it.</summary>
        public void ReturnToLastEra()
        {
            if (!_isBusy) _ = SwitchToEraAsync(_lastEraId);
        }

        private void ToggleHudVisibility()
        {
            if (OnToggleHudRequested != null)
            {
                OnToggleHudRequested.Invoke();
            }
            else
            {
                showBuiltInHud = !showBuiltInHud;
            }
        }

        public async Task DownloadAndInitializeAsync()
        {
            if (_isBusy) return;
            _isBusy = true;
            ClearError();
            _progress = 0f;
            DownloadedMegabytes = 0f;
            DownloadTotalMegabytes = 0f;
            _downloadCts = CancellationTokenSource.CreateLinkedTokenSource(_cts.Token);
            Screen.sleepTimeout = SleepTimeout.NeverSleep; // a locked phone pauses the download
            SetStage(LoadStage.Downloading);

            try
            {
                string installedPath = await TemplePackDownloader.DownloadAndExtractAsync(
                    releaseTag,
                    TemplePackDownloader.DefaultCacheDirectory,
                    packVariant,
                    ReportDownloadProgress,
                    _downloadCts.Token);

                _loader.SetPackRootOverride(installedPath);
                await InitializeFromPackInternalAsync(silentOnMissing: false);
            }
            catch (OperationCanceledException)
            {
                _statusMessage = "";
            }
            catch (Exception ex)
            {
                Fail(ex, DownloadAndInitializeAsync);
            }
            finally
            {
                Screen.sleepTimeout = SleepTimeout.SystemSetting;
                _downloadCts.Dispose();
                _downloadCts = null;
                _isBusy = false;
                SetStage(LoadStage.Idle);
            }
        }

        private static readonly Regex DownloadSizePattern = new Regex(@"([\d.,]+) / ([\d.,]+) MiB");

        private void ReportDownloadProgress(float progress, string message)
        {
            _progress = progress;
            _statusMessage = message;

            // The downloader reports sizes only in its message. The HUD counts decimal megabytes.
            Match size = DownloadSizePattern.Match(message ?? "");
            if (size.Success
                && TryParseSize(size.Groups[1].Value, out float done)
                && TryParseSize(size.Groups[2].Value, out float total))
            {
                DownloadedMegabytes = done * 1.048576f;
                DownloadTotalMegabytes = total * 1.048576f;
            }
            bool transferring = message != null && message.StartsWith("Downloading", StringComparison.Ordinal);
            if (!transferring && progress > 0.5f) _stage = LoadStage.Preparing;
            NotifyStateChanged();
        }

        private static bool TryParseSize(string text, out float value)
        {
            return float.TryParse(text.Replace(',', '.'), NumberStyles.Float, CultureInfo.InvariantCulture, out value);
        }

        public async Task<bool> InitializeFromPackAsync(bool silentOnMissing = false)
        {
            if (_isBusy) return false;
            _isBusy = true;
            try
            {
                return await InitializeFromPackInternalAsync(silentOnMissing);
            }
            finally
            {
                _isBusy = false;
                SetStage(LoadStage.Idle);
            }
        }

        private async Task<bool> InitializeFromPackInternalAsync(bool silentOnMissing)
        {
            ClearError();
            _statusMessage = "Loading Torah metadata...";
            SetStage(LoadStage.LoadingData);

            bool ok = await _loader.LoadPackDataAsync(_cts.Token);
            if (!ok)
            {
                if (!silentOnMissing)
                {
                    Fail(new FileNotFoundException($"No Engine Pack data found at '{_loader.PackRootPath}'."), DownloadAndInitializeAsync);
                }
                else
                {
                    _statusMessage = "";
                }
                NotifyStateChanged();
                return false;
            }

            _loader.BuildWallColliders();
            _packReady = true;
            await LoadEraInternalAsync("bayis_shlishi", ++_eraRequest);
            return true;
        }

        /// <summary>
        /// Shows another era. The era on screen stays until the new one is complete, and stays for good if the new one
        /// cannot be loaded. A second choice during the load replaces the first.
        /// </summary>
        public Task SwitchToEraAsync(string eraId)
        {
            StopProgram();
            return ShowEraAsync(eraId);
        }

        private int _eraRequest;

        private async Task ShowEraAsync(string eraId)
        {
            if (!_packReady || string.IsNullOrEmpty(eraId)) return;
            if (_isBusy && (!CanReplaceLoad || _loadingId == eraId)) return;
            int request = ++_eraRequest;
            _isBusy = true;
            try
            {
                await LoadEraInternalAsync(eraId, request);
            }
            finally
            {
                if (request == _eraRequest)
                {
                    _isBusy = false;
                    SetStage(LoadStage.Idle);
                }
            }
        }

        /// <summary>True while an era loads behind another one. The very first load cannot be replaced.</summary>
        private bool CanReplaceLoad => _stage == LoadStage.LoadingEra
            && (_loader.CurrentEraRoot != null || _viewMode == ViewMode.KeilimStudio);

        private async Task LoadEraInternalAsync(string eraId, int request)
        {
            ClearError();
            _statusMessage = $"Loading era: {eraId}...";
            SetStage(LoadStage.LoadingEra, eraId);

            try
            {
                GameObject root = await _loader.LoadEraAsync(eraId, _cts.Token);
                if (this == null || request != _eraRequest) return;
                RequireModel(root, eraId);

                // Everything from here to the camera happens in the frame in which the new era appears.
                ClearCurrentKli();
                _viewMode = ViewMode.Era;
                _tapIndex = null;
                _lastEraId = eraId;
                _flying = false;
                if (_ruler != null) _ruler.Clear(); // its points were on the walls of the old era
                RevealScene();
                if (_loader.ColliderRoot != null) _loader.ColliderRoot.SetActive(true);
                if (!SuspendDesktopCamera) SyncOrbitFromCamera(eraId);
                Physics.SyncTransforms();
                EraLoaded?.Invoke(eraId);
                _statusMessage = "";
                _ = BuildTapIndexAsync(eraId);
            }
            catch (OperationCanceledException)
            {
                // Another era was chosen meanwhile, or the component was destroyed.
            }
            catch (Exception ex)
            {
                if (request == _eraRequest) Fail(ex, () => SwitchToEraAsync(eraId));
                else Debug.LogException(ex, this);
            }
        }

        // The loader either throws or returns null / an empty root, depending on its version.
        private static void RequireModel(GameObject root, string id)
        {
            if (root == null || root.GetComponentInChildren<Renderer>(true) == null)
                throw new InvalidDataException($"The 3D model '{id}' could not be displayed.");
        }

        public void SetAmahStandard(string standardId)
        {
            if (!_packReady || _isBusy || !_loader.IsModular) return;
            if (_loader.ApplyAmahStandard(standardId)) NotifyStateChanged();
        }

        public async Task SetShittahOption(string controlId, string optionId)
        {
            if (!_packReady || _isBusy || !_loader.IsModular ||
                !_loader.CurrentShittah.TryGetValue(controlId, out string current) || current == optionId) return;

            var choices = new Dictionary<string, string>(_loader.CurrentShittah, StringComparer.Ordinal)
            {
                [controlId] = optionId
            };
            _isBusy = true;
            try
            {
                ClearError();
                SetStage(LoadStage.ApplyingShittah);
                await _loader.ApplyShittahAsync(choices, _cts.Token);
            }
            catch (OperationCanceledException)
            {
                // Component destroyed during the swap.
            }
            catch (Exception ex)
            {
                Fail(ex, () => SetShittahOption(controlId, optionId));
            }
            finally
            {
                _isBusy = false;
                if (this != null) SetStage(LoadStage.Idle);
            }
        }

        public async Task SwitchToKeilimAsync(string kliId)
        {
            if (!_packReady || _isBusy) return;
            StopProgram();
            SetMeasuring(false);
            _isBusy = true;
            ClearError();
            _statusMessage = $"Loading vessel: {kliId}...";
            SetStage(LoadStage.LoadingKli, kliId);

            try
            {
                // The era or the last vessel stays on screen until the new vessel is there.
                GameObject kli = await _loader.LoadKliAsync(kliId, transform, _cts.Token);
                if (this == null) return;
                try
                {
                    RequireModel(kli, kliId);
                }
                catch
                {
                    _loader.UnloadKli(kli);
                    throw;
                }

                SetCameraMode(CameraControlMode.Orbit);
                _tapIndex = null;
                _flying = false;
                _loader.SetCutaway(false);
                _loader.ClearCurrentEra();
                if (_loader.ColliderRoot != null) _loader.ColliderRoot.SetActive(false);
                ClearCurrentKli();

                _viewMode = ViewMode.KeilimStudio;
                _targetExplode = 0f;
                _currentExplode = 0f;
                _xrayEnabled = false;
                _currentKliRoot = kli;
                _currentKliId = kliId;

                if (!SuspendDesktopCamera) FrameBounds(_currentKliRoot, 2.6f);
                _statusMessage = "";
                OnKliChanged?.Invoke(kliId, _currentKliRoot);
            }
            catch (OperationCanceledException)
            {
                // Component destroyed during load
            }
            catch (Exception ex)
            {
                Fail(ex, () => SwitchToKeilimAsync(kliId));
            }
            finally
            {
                _isBusy = false;
                SetStage(LoadStage.Idle);
            }
        }

        public void SetExplode(float factor)
        {
            _targetExplode = Mathf.Clamp01(factor);
            OnExplodeChanged?.Invoke(_targetExplode);
        }

        public void SetXRay(bool enabled)
        {
            _xrayEnabled = enabled;
            if (_currentKliRoot != null && !string.IsNullOrEmpty(_currentKliId))
            {
                _loader.SetKeilimXRay(_currentKliRoot.transform, _currentKliId, _xrayEnabled);
            }
            NotifyStateChanged();
        }

        public void SelectKliPart(string partId)
        {
            _selectedPartId = partId ?? string.Empty;
            if (_currentKliRoot != null)
            {
                _loader.HighlightKliPart(_currentKliRoot.transform, _selectedPartId, _currentKliId);
                if (!string.IsNullOrEmpty(_selectedPartId) && !SuspendDesktopCamera)
                {
                    FocusKliPart(_selectedPartId);
                }
            }
            NotifyStateChanged();
        }

        public void SetLanguage(string lang)
        {
            _loader.Language = lang == "he" ? "he" : "en";
            NotifyStateChanged();
        }

        public void FocusEraHighlight(string highlightId)
        {
            if (!_packReady || _viewMode != ViewMode.Era || string.IsNullOrEmpty(_loader.CurrentEraId) || SuspendDesktopCamera) return;
            StopProgram();
            SetCameraMode(CameraControlMode.Orbit);
            // The stored pose is the goal of a flight, so the viewer sees where in the Temple it lies.
            ViewPose start = CurrentPose();
            _loader.FrameEraCamera(controlledCamera, _loader.CurrentEraId, highlightId);
            SyncOrbitFromCamera(_loader.CurrentEraId, highlightId);
            ViewPose goal = CurrentPose();
            ApplyPose(start);
            FlyTo(goal);
            NotifyStateChanged();
        }

        public async Task<bool> FocusSourceAsync(string sourceId)
        {
            if (!_packReady || controlledCamera == null || !_loader.TryGetRawSource(sourceId, out SourceEntryData raw))
            {
                return false;
            }
            if (raw?.focusAmos?.pos == null || raw.focusAmos.target == null
                || raw.focusAmos.pos.Length < 3 || raw.focusAmos.target.Length < 3)
            {
                return false;
            }

            // Ensure an Era scene is active (never apply era coordinates to a Keilim Studio vessel).
            string targetEra = !string.IsNullOrEmpty(raw.era) && !string.Equals(raw.era, "all", StringComparison.OrdinalIgnoreCase)
                ? raw.era
                : (!string.IsNullOrEmpty(_loader.CurrentEraId) ? _loader.CurrentEraId : "bayis_shlishi");

            if (_viewMode != ViewMode.Era || !string.Equals(_loader.CurrentEraId, targetEra, StringComparison.OrdinalIgnoreCase))
            {
                await SwitchToEraAsync(targetEra);
                if (_viewMode != ViewMode.Era) return false;
            }

            if (SuspendDesktopCamera) return true;

            StopProgram();
            SetCameraMode(CameraControlMode.Orbit);
            FlyTo(ToPose(raw.focusAmos.pos, raw.focusAmos.target, raw.focusAmos.fov));
            NotifyStateChanged();
            return true;
        }

        public bool FocusSource(string sourceId)
        {
            if (_viewMode != ViewMode.Era)
            {
                _ = FocusSourceAsync(sourceId);
                return true;
            }
            if (!_packReady || controlledCamera == null || SuspendDesktopCamera || !_loader.TryGetRawSource(sourceId, out SourceEntryData raw))
            {
                return false;
            }
            if (raw?.focusAmos?.pos == null || raw.focusAmos.target == null
                || raw.focusAmos.pos.Length < 3 || raw.focusAmos.target.Length < 3)
            {
                return false;
            }

            StopProgram();
            SetCameraMode(CameraControlMode.Orbit);
            FlyTo(ToPose(raw.focusAmos.pos, raw.focusAmos.target, raw.focusAmos.fov));
            NotifyStateChanged();
            return true;
        }

        private void NotifyStateChanged()
        {
            OnStateChanged?.Invoke();
        }

        public void SetCameraMode(CameraControlMode mode)
        {
            if (_viewMode == ViewMode.KeilimStudio) mode = CameraControlMode.Orbit;
            bool changed = _cameraMode != mode;
            _cameraMode = mode;
            _touchMove = Vector2.zero;
            if (changed && mode == CameraControlMode.Walk)
            {
                StopProgram();
                _flying = false;
            }

            if (changed && mode == CameraControlMode.Orbit && controlledCamera != null && !SuspendDesktopCamera)
            {
                // Orbit what the walker was looking at instead of jumping back to the last orbit.
                Transform view = controlledCamera.transform;
                SetOrbitFromEndpoints(view.position, view.position + view.forward * 10f);
            }

            if (mode == CameraControlMode.Walk && controlledCamera != null)
            {
                EnsureWalker();
                float amah = _loader.AmahMeters;
                float mountHalfExtent = 230f * amah;
                Vector3 pos = controlledCamera.transform.position;

                // If the orbit camera is far outside Har HaBayis (e.g., overview at 330 amos),
                // place the walker on the eastern courtyard esplanade facing west toward the Azarah.
                if (Mathf.Abs(pos.x) > mountHalfExtent || Mathf.Abs(pos.z) > mountHalfExtent || pos.y > 40f)
                {
                    pos = new Vector3(-90f * amah, eyeHeightMeters, 0f);
                    _walkYaw = 90f; // Unity +X is West (mirrored from glTF -X West)
                    _walkPitch = 0f;
                }
                else
                {
                    pos.y = Mathf.Max(pos.y, eyeHeightMeters);
                    Vector3 euler = controlledCamera.transform.rotation.eulerAngles;
                    _walkYaw = euler.y;
                    _walkPitch = euler.x > 180f ? euler.x - 360f : euler.x;
                }

                _walker.enabled = false;
                _walker.transform.position = pos;
                _walker.enabled = true;
                controlledCamera.transform.position = pos;
                controlledCamera.transform.rotation = Quaternion.Euler(_walkPitch, _walkYaw, 0f);
            }
            if (changed) NotifyStateChanged();
        }

        private void ClearCurrentKli()
        {
            if (_currentKliRoot != null)
            {
                if (_loader != null)
                {
                    _loader.UnloadKli(_currentKliRoot);
                }
                else
                {
                    Destroy(_currentKliRoot);
                }
                _currentKliRoot = null;
            }
            _currentKliId = "";
            _selectedPartId = "";
        }

        private void EnsureWalker()
        {
            if (_walker != null) return;
            var go = new GameObject("TempleFirstPersonWalker");
            go.transform.SetParent(transform, false);
            _walker = go.AddComponent<CharacterController>();
            _walker.radius = 0.35f;
            _walker.height = eyeHeightMeters;
            _walker.center = new Vector3(0f, -eyeHeightMeters * 0.25f, 0f);
            _walker.stepOffset = 0.45f;
        }

        private void SyncOrbitFromCamera(string eraId, string highlightId = null)
        {
            if (controlledCamera == null) return;
            if (_loader.TryGetEra(eraId, out EraSpecData era))
            {
                EraCameraData camData = null;
                if (!string.IsNullOrEmpty(highlightId) && era.highlights != null)
                {
                    foreach (EraHighlightData h in era.highlights)
                    {
                        if (h != null && h.id == highlightId)
                        {
                            camData = h.cameraAmos;
                            break;
                        }
                    }
                }
                camData ??= era.overviewCameraAmos;
                if (camData?.pos != null && camData.target != null && camData.pos.Length >= 3 && camData.target.Length >= 3)
                {
                    Vector3 pos = _loader.AmosToUnityPosition(camData.pos);
                    Vector3 tgt = _loader.AmosToUnityPosition(camData.target);
                    if (string.IsNullOrEmpty(highlightId)) FitOverview(ref pos, ref tgt);
                    SetOrbitFromEndpoints(pos, tgt);
                    return;
                }
            }

            SetOrbitFromEndpoints(controlledCamera.transform.position, Vector3.zero);
        }

        /// <summary>
        /// Keeps the whole Heichal and both courts in view on any screen shape. The target moves onto the
        /// Sanctuary axis (z = 0) and, on a tall screen, up to the middle of the Heichal. The camera then stands
        /// far enough back that the courts fit the horizontal view, along the direction the pack authored.
        /// </summary>
        private void FitOverview(ref Vector3 pos, ref Vector3 target)
        {
            _framedPortrait = IsPortrait;
            if (controlledCamera == null) return;
            float amah = _loader.AmahMeters;
            float aspect = Mathf.Max(controlledCamera.aspect, 0.2f);
            float baseFov = controlledCamera.fieldOfView;

            Vector3 away = pos - target;
            float authored = away.magnitude;
            if (authored < 1f) return;
            Vector3 direction = away / authored;

            if (aspect < 1f)
            {
                if (Mathf.Abs(target.z) < 12f * amah) target.z = 0f;
                target.y = Mathf.Max(target.y, FitTargetHeightAmos * amah);
            }

            float fit = FitDistance(baseFov, aspect, FitHalfWidthAmos * amah, FitNearDepthAmos * amah, 62f * amah);
            // Never closer than the authored view, and no further than 2.8 times it.
            float distance = Mathf.Clamp(fit, authored, authored * 2.8f);
            pos = target + direction * distance;
        }

        private void FrameBounds(GameObject root, float distanceMultiplier)
        {
            Renderer[] renderers = root.GetComponentsInChildren<Renderer>();
            if (renderers.Length == 0)
            {
                SetOrbitFromEndpoints(new Vector3(0f, 1.2f, 2.5f), Vector3.zero);
                return;
            }

            Bounds b = renderers[0].bounds;
            for (int i = 1; i < renderers.Length; i++) b.Encapsulate(renderers[i].bounds);

            if (IsPortrait) distanceMultiplier *= 1.3f;
            float radius = Mathf.Max(b.extents.magnitude, 0.35f);
            Vector3 offset = new Vector3(0.65f, 0.42f, 0.85f).normalized * (radius * distanceMultiplier);
            SetOrbitFromEndpoints(b.center + offset, b.center);
        }

        private void SetOrbitFromEndpoints(Vector3 cameraPos, Vector3 target)
        {
            _orbitTarget = target;
            Vector3 delta = cameraPos - target;
            _orbitDistance = Mathf.Clamp(delta.magnitude, 0.6f, 900f);
            Vector3 dir = delta.sqrMagnitude > 1e-6f ? delta.normalized : Vector3.back;
            _orbitPitch = Mathf.Clamp(Mathf.Asin(Mathf.Clamp(dir.y, -0.99f, 0.99f)) * Mathf.Rad2Deg, -85f, 85f);
            _orbitYaw = Mathf.Atan2(dir.x, dir.z) * Mathf.Rad2Deg;
            ApplyOrbitTransform();
        }

        private void ApplyOrbitTransform()
        {
            // Negate pitch because Unity's left-handed +X rotation tilts +Z downward.
            Quaternion rot = Quaternion.Euler(-_orbitPitch, _orbitYaw, 0f);
            Vector3 offset = rot * new Vector3(0f, 0f, _orbitDistance);
            controlledCamera.transform.position = _orbitTarget + offset;
            controlledCamera.transform.LookAt(_orbitTarget, Vector3.up);
        }

        private void UpdateOrbitCamera()
        {
#if ENABLE_LEGACY_INPUT_MANAGER
            // Touches also arrive as emulated mouse buttons, so handle them here only.
            if (Input.touchCount > 0)
            {
                _isDraggingOrbit = false;
                _isDraggingPan = false;
                UpdateOrbitTouch();
                ApplyOrbitTransform();
                return;
            }

            if (Input.GetMouseButtonDown(0))
            {
                // A press on the HUD belongs to the HUD until it ends, so a button never turns the view as well.
                _isDraggingOrbit = !IsOverHud(Input.mousePosition);
                _lastPointerPos = Input.mousePosition;
            }
            if (Input.GetMouseButtonUp(0)) _isDraggingOrbit = false;

            if (Input.GetMouseButtonDown(1))
            {
                _isDraggingPan = !IsOverHud(Input.mousePosition);
                _lastPointerPos = Input.mousePosition;
            }
            if (Input.GetMouseButtonUp(1)) _isDraggingPan = false;

            if (_isDraggingOrbit)
            {
                Vector2 delta = (Vector2)Input.mousePosition - _lastPointerPos;
                _lastPointerPos = Input.mousePosition;
                if (delta.sqrMagnitude > 2f) InterruptFlight();
                _orbitYaw += delta.x * orbitSensitivity;
                _orbitPitch = Mathf.Clamp(_orbitPitch - delta.y * orbitSensitivity, -85f, 85f);
            }
            else if (_isDraggingPan)
            {
                Vector2 delta = (Vector2)Input.mousePosition - _lastPointerPos;
                _lastPointerPos = Input.mousePosition;
                if (delta.sqrMagnitude > 2f) InterruptFlight();
                float panScale = _orbitDistance * 0.0018f;
                _orbitTarget -= controlledCamera.transform.right * (delta.x * panScale);
                _orbitTarget -= controlledCamera.transform.up * (delta.y * panScale);
            }

            float scroll = Input.mouseScrollDelta.y;
            if (Mathf.Abs(scroll) > 0.01f && !IsOverHud(Input.mousePosition))
            {
                InterruptFlight();
                _orbitDistance = Mathf.Clamp(_orbitDistance * Mathf.Pow(1f - zoomSensitivity, scroll), 0.6f, 900f);
            }
#endif
            ApplyOrbitTransform();
        }

#if ENABLE_LEGACY_INPUT_MANAGER
        /// <summary>
        /// Follows each finger from its first contact. A finger that lands on the HUD belongs to the
        /// HUD until it lifts, and a short still contact on the scene is a tap.
        /// </summary>
        private void TrackTouches(bool sceneReady)
        {
            if (Input.touchCount == 0)
            {
                _fingers.Clear();
                _multiTouch = false;
                _gestureFingerA = _gestureFingerB = -1;
                return;
            }

            float slop = Mathf.Max(TapSlopPixels, 8f * TemplePackHud.PixelsPerDp());
            for (int i = 0; i < Input.touchCount; i++)
            {
                Touch touch = Input.GetTouch(i);
                if (touch.phase == TouchPhase.Began)
                {
                    _fingers[touch.fingerId] = new Finger
                    {
                        OverUi = IsOverHud(touch.position),
                        Start = touch.position,
                        StartTime = Time.unscaledTime
                    };
                }
                if (!_fingers.TryGetValue(touch.fingerId, out Finger finger)) continue;

                if (!finger.Moved && (touch.position - finger.Start).magnitude >= slop)
                {
                    finger.Moved = true;
                    _fingers[touch.fingerId] = finger;
                }
                if (touch.phase != TouchPhase.Ended && touch.phase != TouchPhase.Canceled) continue;

                _fingers.Remove(touch.fingerId);
                if (sceneReady && touch.phase == TouchPhase.Ended && !finger.OverUi && !finger.Moved
                    && !_multiTouch && Time.unscaledTime - finger.StartTime < TapSeconds)
                {
                    InspectAt(touch.position);
                }
            }

            int onScene = 0;
            foreach (Finger finger in _fingers.Values)
            {
                if (!finger.OverUi) onScene++;
            }
            if (onScene > 1) _multiTouch = true;
        }

        /// <summary>The first one or two fingers that move the camera.</summary>
        private int GetSceneTouches(out Touch first, out Touch second)
        {
            first = default;
            second = default;
            int count = 0;
            for (int i = 0; i < Input.touchCount && count < 2; i++)
            {
                Touch touch = Input.GetTouch(i);
                if (!_fingers.TryGetValue(touch.fingerId, out Finger finger) || finger.OverUi) continue;
                if (count++ == 0) first = touch;
                else second = touch;
            }
            return count;
        }

        /// <summary>True when the same fingers as in the last frame are still down.</summary>
        private bool ContinuesGesture(int count, Touch first, Touch second)
        {
            int a = count > 0 ? first.fingerId : -1;
            int b = count > 1 ? second.fingerId : -1;
            bool same = a == _gestureFingerA && b == _gestureFingerB;
            _gestureFingerA = a;
            _gestureFingerB = b;
            return same;
        }

        private void UpdateOrbitTouch()
        {
            int count = GetSceneTouches(out Touch first, out Touch second);
            bool continues = ContinuesGesture(count, first, second);
            if (count == 0) return;

            Vector2 center = count == 2 ? (first.position + second.position) * 0.5f : first.position;
            float spread = count == 2 ? Vector2.Distance(first.position, second.position) : 0f;
            Vector2 delta = center - _gestureCenter;
            float lastSpread = _gestureSpread;
            // Hold still until the finger has clearly moved, so a tap does not nudge the view.
            bool holding = count == 1 && !_fingers[first.fingerId].Moved;
            _gestureCenter = center;
            _gestureSpread = spread;
            if (!continues || holding) return;
            InterruptFlight();

            if (count == 1)
            {
                Vector2 degrees = delta * (OrbitDegreesPerDp / TemplePackHud.PixelsPerDp());
                _orbitYaw += degrees.x;
                _orbitPitch = Mathf.Clamp(_orbitPitch - degrees.y, -85f, 85f);
                return;
            }

            if (lastSpread > 1f && spread > 1f)
            {
                _orbitDistance = Mathf.Clamp(_orbitDistance * lastSpread / spread, 0.6f, 900f);
            }
            // Move the target by exactly the distance the fingers covered at its depth.
            float metersPerPixel = 2f * _orbitDistance
                / (Mathf.Max(0.1f, controlledCamera.projectionMatrix.m11) * Mathf.Max(1, Screen.height));
            Transform view = controlledCamera.transform;
            _orbitTarget -= (view.right * delta.x + view.up * delta.y) * metersPerPixel;
        }

        private bool TryGetLookDelta(out Vector2 degreesPerDp)
        {
            int count = GetSceneTouches(out Touch first, out _);
            bool continues = ContinuesGesture(Mathf.Min(count, 1), first, default);
            degreesPerDp = Vector2.zero;
            if (count == 0) return false;

            Vector2 delta = first.position - _gestureCenter;
            _gestureCenter = first.position;
            if (!continues || !_fingers[first.fingerId].Moved) return false;
            degreesPerDp = delta / TemplePackHud.PixelsPerDp();
            return true;
        }

        private void TrackMouseClick()
        {
            if (Input.touchCount > 0)
            {
                _clickStartTime = -1f;
                return;
            }
            Vector2 position = Input.mousePosition;
            if (Input.GetMouseButtonDown(0))
            {
                _clickStart = position;
                _clickStartTime = IsOverHud(position) ? -1f : Time.unscaledTime;
            }
            if (Input.GetMouseButtonUp(0)) FinishClick(position);
        }
#endif

        /// <summary>True over the HUD, or over the built-in panel that stands in for it.</summary>
        private bool IsOverHud(Vector2 screenPosition) =>
            PointerOverUi || (showBuiltInHud && screenPosition.x < 330f) || IsUiAt(screenPosition);

        private void FinishClick(Vector2 screenPosition)
        {
            bool isClick = _clickStartTime >= 0f && Time.unscaledTime - _clickStartTime < TapSeconds
                && (screenPosition - _clickStart).magnitude < TapSlopPixels;
            _clickStartTime = -1f;
            if (isClick) InspectAt(screenPosition);
        }

        /// <summary>Finds the vessel part or the tagged structures under a screen point and reports them.</summary>
        public void InspectAt(Vector2 screenPosition)
        {
            if (!_packReady || _isBusy || controlledCamera == null) return;
            Ray ray = controlledCamera.ScreenPointToRay(screenPosition);
            if (IsMeasuring)
            {
                _ruler.PlacePoint(ray);
                return;
            }

            if (_viewMode == ViewMode.KeilimStudio)
            {
                string partId = FindKliPart(ray);
                if (partId == null) return;
                SelectKliPart(partId);
                OnKliPartTapped?.Invoke(partId);
                return;
            }

            if (_tapIndex == null || _loader.CurrentEraRoot == null) return;
            Transform space = _loader.CurrentEraRoot.transform;
            _tapIndex.Find(
                space.InverseTransformPoint(ray.origin),
                space.InverseTransformDirection(ray.direction),
                id => _loader.TryGetRawSource(id, out _),
                _tapResults);
            if (_tapResults.Count > 0) OnSourcesTapped?.Invoke(_tapResults.ToArray());
        }

        private string FindKliPart(Ray ray)
        {
            if (_currentKliRoot == null || !_loader.TryGetKli(_currentKliId, out KeilimSpecData kli) || kli.parts == null)
            {
                return null;
            }
            string best = null;
            float bestScore = float.MaxValue;
            foreach (KliPartData part in kli.parts)
            {
                // X-Ray is for looking through the shells, so a tap goes through them too.
                if (part == null || (_xrayEnabled && part.xrayShell)) continue;
                Transform node = FindChildRecursive(_currentKliRoot.transform, TemplePackLoader.KliPartPrefix + part.id);
                if (node == null) continue;
                foreach (Renderer renderer in node.GetComponentsInChildren<Renderer>())
                {
                    Bounds bounds = renderer.bounds;
                    if (!TempleTapIndex.Hit(ray.origin, ray.direction, bounds.min, bounds.max, out float distance)) continue;
                    float score = TempleTapIndex.Score(distance, bounds.size.magnitude);
                    if (score >= bestScore) continue;
                    bestScore = score;
                    best = part.id;
                }
            }
            return best;
        }

        private async Task BuildTapIndexAsync(string eraId)
        {
            try
            {
                string root = _loader.PackRootPath;
                // A pack bundled in an Android APK is not a file, so tapping structures is unavailable there.
                if (root.Contains("://")) return;

                string relative = $"models/eras/{eraId}.glb";
                ManifestModelEntry[] entries = _loader.Manifest?.models?.eras ?? _loader.Manifest?.eras;
                foreach (ManifestModelEntry entry in entries ?? Array.Empty<ManifestModelEntry>())
                {
                    if (entry == null || entry.id != eraId) continue;
                    if (!string.IsNullOrEmpty(entry.path)) relative = entry.path;
                    else if (!string.IsNullOrEmpty(entry.glb)) relative = entry.glb;
                }
                string file = Path.Combine(root, relative);
                TempleTapIndex index = await Task.Run(() => TempleTapIndex.FromGlb(file), _cts.Token);
                if (this != null && _viewMode == ViewMode.Era && _loader.CurrentEraId == eraId) _tapIndex = index;
            }
            catch (OperationCanceledException)
            {
                // Component destroyed
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[TemplePackAppController] Tap-to-inspect is unavailable for '{eraId}': {ex.Message}", this);
            }
        }

        private void UpdateWalkCamera()
        {
            if (_walker == null) EnsureWalker();
            float h = 0f;
            float v = 0f;
            bool sprint = false;

#if ENABLE_LEGACY_INPUT_MANAGER
            if (Input.touchCount > 0)
            {
                if (TryGetLookDelta(out Vector2 look))
                {
                    _walkYaw += look.x * LookDegreesPerDp;
                    _walkPitch = Mathf.Clamp(_walkPitch - look.y * LookDegreesPerDp, -80f, 80f);
                }
            }
            else
            {
                // Positions and keys instead of named axes, which a project may have removed from its Input Manager.
                Vector2 pointer = Input.mousePosition;
                if (Input.GetMouseButtonDown(0)) _isDraggingOrbit = !IsOverHud(pointer);
                else if (!Input.GetMouseButton(0)) _isDraggingOrbit = false;
                else if (_isDraggingOrbit)
                {
                    Vector2 delta = (pointer - _lastPointerPos) * WalkDegreesPerPixel;
                    _walkYaw += delta.x;
                    _walkPitch = Mathf.Clamp(_walkPitch - delta.y, -80f, 80f);
                }
                _lastPointerPos = pointer;
            }
            h = (Input.GetKey(KeyCode.D) || Input.GetKey(KeyCode.RightArrow) ? 1f : 0f)
                - (Input.GetKey(KeyCode.A) || Input.GetKey(KeyCode.LeftArrow) ? 1f : 0f);
            v = (Input.GetKey(KeyCode.W) || Input.GetKey(KeyCode.UpArrow) ? 1f : 0f)
                - (Input.GetKey(KeyCode.S) || Input.GetKey(KeyCode.DownArrow) ? 1f : 0f);
            sprint = Input.GetKey(KeyCode.LeftShift) || Input.GetKey(KeyCode.RightShift);
#else
            h = (_keyD ? 1f : 0f) - (_keyA ? 1f : 0f);
            v = (_keyW ? 1f : 0f) - (_keyS ? 1f : 0f);
            sprint = _keyShift;
#endif

            h += _touchMove.x;
            v += _touchMove.y;

            Quaternion lookRot = Quaternion.Euler(_walkPitch, _walkYaw, 0f);
            Vector3 forward = Vector3.ProjectOnPlane(lookRot * Vector3.forward, Vector3.up).normalized;
            Vector3 right = Vector3.ProjectOnPlane(lookRot * Vector3.right, Vector3.up).normalized;

            float speed = walkSpeedMetersPerSec * (sprint ? sprintMultiplier : 1f);
            Vector3 horizontalMove = Vector3.ClampMagnitude(forward * v + right * h, 1f) * speed;
            _walker.Move(horizontalMove * Time.deltaTime);

            // Clamp walker cleanly onto the Har HaBayis ground plane (y = 0) so walking
            // never falls indefinitely when no floor mesh collider is present.
            Vector3 p = _walker.transform.position;
            if (p.y < eyeHeightMeters)
            {
                _walker.enabled = false;
                p.y = eyeHeightMeters;
                _walker.transform.position = p;
                _walker.enabled = true;
            }

            controlledCamera.transform.position = _walker.transform.position;
            controlledCamera.transform.rotation = lookRot;
        }

        private void OnGUI()
        {
#if !ENABLE_LEGACY_INPUT_MANAGER
            HandleImguiInputFallback(Event.current);
#endif
            if (!showBuiltInHud) return;

            GUILayout.BeginArea(new Rect(14f, 14f, 310f, Screen.height - 28f), GUI.skin.box);
            _hudScroll = GUILayout.BeginScrollView(_hudScroll);

            bool isHe = _loader.Language == "he";
            GUILayout.Label(isHe ? "בית המקדש השלישי" : "Third Beis HaMikdash", GUI.skin.label);

            GUILayout.BeginHorizontal();
            if (GUILayout.Button(isHe ? "English" : "עברית"))
            {
                _loader.Language = isHe ? "en" : "he";
            }
            if (GUILayout.Button("Hide HUD (H)"))
            {
                showBuiltInHud = false;
            }
            GUILayout.EndHorizontal();

            if (!string.IsNullOrEmpty(_statusMessage))
            {
                GUILayout.Space(4f);
                GUILayout.Label(_statusMessage);
                if (_isBusy && _progress > 0f && _progress < 1f)
                {
                    Rect bar = GUILayoutUtility.GetRect(270f, 14f);
                    GUI.Box(bar, "");
                    GUI.Box(new Rect(bar.x, bar.y, bar.width * _progress, bar.height), "");
                }
            }

            if (!string.IsNullOrEmpty(_errorMessage))
            {
                GUILayout.Space(4f);
                GUI.color = new Color(1f, 0.55f, 0.55f);
                GUILayout.Label(_errorMessage);
                GUI.color = Color.white;
            }

            if (!_packReady)
            {
                GUILayout.Space(8f);
                GUI.enabled = !_isBusy;
                if (GUILayout.Button($"Download Engine Pack ({releaseTag})"))
                {
                    _ = DownloadAndInitializeAsync();
                }
                GUI.enabled = true;
                GUILayout.EndScrollView();
                GUILayout.EndArea();
                return;
            }

            GUILayout.Space(8f);
            GUILayout.BeginHorizontal();
            GUI.enabled = !_isBusy;
            if (GUILayout.Button(_viewMode == ViewMode.Era ? "[Temple Eras]" : "Temple Eras"))
            {
                _ = SwitchToEraAsync(string.IsNullOrEmpty(_loader.CurrentEraId) ? "bayis_shlishi" : _loader.CurrentEraId);
            }
            if (GUILayout.Button(_viewMode == ViewMode.KeilimStudio ? "[Keilim Studio]" : "Keilim Studio"))
            {
                _ = SwitchToKeilimAsync(string.IsNullOrEmpty(_currentKliId) ? "aron_habris" : _currentKliId);
            }
            GUILayout.EndHorizontal();

            if (_viewMode == ViewMode.Era)
            {
                GUILayout.Space(6f);
                GUILayout.BeginHorizontal();
                if (GUILayout.Button(_cameraMode == CameraControlMode.Orbit ? "[Orbit]" : "Orbit"))
                {
                    SetCameraMode(CameraControlMode.Orbit);
                }
                if (GUILayout.Button(_cameraMode == CameraControlMode.Walk ? "[Walk WASD]" : "Walk WASD"))
                {
                    SetCameraMode(CameraControlMode.Walk);
                }
                GUILayout.EndHorizontal();

                GUILayout.Space(6f);
                GUILayout.Label("Historical & Prophetic Eras:");
                foreach (string eraId in OrderedEras)
                {
                    string label = eraId;
                    if (_loader.TryGetEra(eraId, out EraSpecData spec))
                    {
                        EraTextData txt = spec.GetText(_loader.Language);
                        if (txt != null && !string.IsNullOrEmpty(txt.name)) label = txt.name;
                    }
                    bool active = _loader.CurrentEraId == eraId;
                    if (GUILayout.Button(active ? $"> {label}" : label))
                    {
                        _ = SwitchToEraAsync(eraId);
                    }
                }

                if (!string.IsNullOrEmpty(_loader.CurrentEraId) && _loader.TryGetEra(_loader.CurrentEraId, out EraSpecData currentEra))
                {
                    if (currentEra.highlights != null && currentEra.highlights.Length > 0)
                    {
                        GUILayout.Space(6f);
                        GUILayout.Label("Camera Highlights:");
                        foreach (EraHighlightData h in currentEra.highlights)
                        {
                            if (h == null) continue;
                            string hLabel = isHe && h.he != null && !string.IsNullOrEmpty(h.he.label)
                                ? h.he.label
                                : (h.en?.label ?? h.id);
                            if (GUILayout.Button(hLabel))
                            {
                                SetCameraMode(CameraControlMode.Orbit);
                                _loader.FrameEraCamera(controlledCamera, _loader.CurrentEraId, h.id);
                                SyncOrbitFromCamera(_loader.CurrentEraId, h.id);
                            }
                        }
                    }
                }
            }
            else
            {
                GUILayout.Space(6f);
                GUILayout.Label("Sacred Vessels (Keilim):");
                foreach (string kliId in OrderedKeilim)
                {
                    string label = kliId;
                    if (_loader.TryGetKli(kliId, out KeilimSpecData kSpec) && kSpec.title != null)
                    {
                        label = kSpec.title.Get(_loader.Language);
                    }
                    bool active = _currentKliId == kliId;
                    if (GUILayout.Button(active ? $"> {label}" : label))
                    {
                        _ = SwitchToKeilimAsync(kliId);
                    }
                }

                GUILayout.Space(6f);
                GUILayout.Label($"Explode View: {Mathf.RoundToInt(_targetExplode * 100f)}%");
                _targetExplode = GUILayout.HorizontalSlider(_targetExplode, 0f, 1f);

                if (!string.IsNullOrEmpty(_currentKliId) && _loader.TryGetKli(_currentKliId, out KeilimSpecData activeKli) && activeKli.parts != null)
                {
                    GUILayout.Space(6f);
                    GUILayout.Label($"Parts ({activeKli.parts.Length}):");
                    foreach (KliPartData part in activeKli.parts)
                    {
                        if (part == null) continue;
                        string pName = part.name != null ? part.name.Get(_loader.Language) : part.id;
                        if (GUILayout.Button(_selectedPartId == part.id ? $"> {pName}" : pName))
                        {
                            _selectedPartId = part.id;
                            FocusKliPart(part.id);
                        }
                    }
                }
            }

            GUI.enabled = true;
            GUILayout.EndScrollView();
            GUILayout.EndArea();
        }

        private void FocusKliPart(string partId)
        {
            if (_currentKliRoot == null) return;
            Transform target = FindChildRecursive(_currentKliRoot.transform, TemplePackLoader.KliPartPrefix + partId);
            if (target != null)
            {
                FrameBounds(target.gameObject, 2.8f);
            }
        }

        private static Transform FindChildRecursive(Transform root, string exactName)
        {
            if (root.name == exactName) return root;
            for (int i = 0; i < root.childCount; i++)
            {
                Transform found = FindChildRecursive(root.GetChild(i), exactName);
                if (found != null) return found;
            }
            return null;
        }

#if !ENABLE_LEGACY_INPUT_MANAGER
        /// <summary>
        /// Input fallback using IMGUI Event.current so camera orbit, zoom, HUD toggle, and WASD
        /// walk still function cleanly in Input System-only Unity 6 projects without requiring
        /// legacy Input Manager or an assembly dependency on com.unity.inputsystem.
        /// </summary>
        private void HandleImguiInputFallback(Event e)
        {
            if (e == null) return;
            // IMGUI measures from the top of the screen.
            Vector2 screenPosition = new Vector2(e.mousePosition.x, Screen.height - e.mousePosition.y);
            bool overHud = IsOverHud(screenPosition);

            if (e.type == EventType.KeyDown)
            {
                // Holding a key down repeats the event.
                if (Array.IndexOf(ShortcutKeys, e.keyCode) >= 0 && _shortcutFrame != Time.frameCount && !_heldShortcuts.Contains(e.keyCode))
                {
                    _shortcutFrame = Time.frameCount;
                    _heldShortcuts.Add(e.keyCode);
                    HandleShortcut(e.keyCode);
                }
                if (e.keyCode == KeyCode.W || e.keyCode == KeyCode.UpArrow) _keyW = true;
                else if (e.keyCode == KeyCode.S || e.keyCode == KeyCode.DownArrow) _keyS = true;
                else if (e.keyCode == KeyCode.A || e.keyCode == KeyCode.LeftArrow) _keyA = true;
                else if (e.keyCode == KeyCode.D || e.keyCode == KeyCode.RightArrow) _keyD = true;
                else if (e.keyCode == KeyCode.LeftShift || e.keyCode == KeyCode.RightShift) _keyShift = true;
            }
            else if (e.type == EventType.KeyUp)
            {
                _heldShortcuts.Remove(e.keyCode);
                if (e.keyCode == KeyCode.W || e.keyCode == KeyCode.UpArrow) _keyW = false;
                else if (e.keyCode == KeyCode.S || e.keyCode == KeyCode.DownArrow) _keyS = false;
                else if (e.keyCode == KeyCode.A || e.keyCode == KeyCode.LeftArrow) _keyA = false;
                else if (e.keyCode == KeyCode.D || e.keyCode == KeyCode.RightArrow) _keyD = false;
                else if (e.keyCode == KeyCode.LeftShift || e.keyCode == KeyCode.RightShift) _keyShift = false;
            }

            if (e.type == EventType.MouseDown) _pressOnScene = !overHud;
            if (!_packReady || controlledCamera == null || SuspendDesktopCamera
                || (e.type == EventType.ScrollWheel ? overHud : !_pressOnScene))
            {
                if (e.type == EventType.MouseDown || e.type == EventType.MouseUp) _clickStartTime = -1f;
                return;
            }

            if (e.type == EventType.MouseDrag || e.type == EventType.ScrollWheel) InterruptFlight();
            if (e.type == EventType.MouseDown && e.button == 0)
            {
                _clickStart = screenPosition;
                _clickStartTime = Time.unscaledTime;
            }
            else if (e.type == EventType.MouseUp && e.button == 0)
            {
                FinishClick(screenPosition);
            }
            else if (e.type == EventType.MouseDrag)
            {
                if (_cameraMode == CameraControlMode.Walk && _viewMode == ViewMode.Era && e.button == 0)
                {
                    _walkYaw += e.delta.x * orbitSensitivity;
                    _walkPitch = Mathf.Clamp(_walkPitch + e.delta.y * orbitSensitivity, -80f, 80f);
                }
                else if (e.button == 0)
                {
                    _orbitYaw += e.delta.x * orbitSensitivity;
                    _orbitPitch = Mathf.Clamp(_orbitPitch + e.delta.y * orbitSensitivity, -85f, 85f);
                }
                else if (e.button == 1)
                {
                    float panScale = _orbitDistance * 0.0018f;
                    _orbitTarget -= controlledCamera.transform.right * (e.delta.x * panScale);
                    _orbitTarget += controlledCamera.transform.up * (e.delta.y * panScale);
                }
            }
            else if (e.type == EventType.ScrollWheel && _cameraMode == CameraControlMode.Orbit)
            {
                _orbitDistance = Mathf.Clamp(_orbitDistance * Mathf.Pow(1f - zoomSensitivity, -e.delta.y * 0.35f), 0.6f, 900f);
            }
        }
#endif
    }

    /// <summary>
    /// Warm Jerusalem daylight for the Temple: soft ACES tonemapping, a tuned sun, trilight ambient,
    /// a warm procedural sky and a limestone ground skirt, so the pale pavement is not blown out and the
    /// Temple Mount does not float in a flat grey void. Everything that touches URP goes through reflection,
    /// so the package still compiles and runs in a project without URP (the look is then simply plainer).
    /// The Editor setup calls <see cref="ApplyRenderSettings"/> while it builds the scene, so the values are
    /// saved with it. The app controller calls <see cref="Apply"/> again at runtime and fills in what is missing.
    /// </summary>
    public static class TempleAtmosphere
    {
        public static readonly Color SunColor = new Color(1.0f, 0.94f, 0.84f);
        public const float SunIntensity = 1.35f;
        public const float ShadowDistanceMeters = 350f;
        public const float PostExposure = -0.35f;
        public const float GroundSkirtY = -18f;
        public const float GroundSkirtRadius = 3400f;
        public static readonly Color Obsidian = new Color32(11, 10, 13, 255);
        public const float SunSize = 0.032f;
        public const float SunSizeConvergence = 6.5f;
        public const float MiddayFogDensity = 0.00024f;
        public const float BloomThreshold = 1.15f;
        public const float BloomIntensity = 0.25f;
        public const float BloomScatter = 0.65f;
        public const float SunShaftIntensity = 0.22f;
        public const float ColorContrast = 8f;
        public const float VignetteIntensity = 0.14f;
        public const float VignetteSmoothness = 0.45f;
        public static readonly Color AmbientSky = HexColor(0x94, 0xB6, 0xDC);
        public static readonly Color AmbientEquator = HexColor(0xE2, 0xCF, 0xB0);
        public static readonly Color AmbientGround = HexColor(0xA6, 0x90, 0x70);
        public static readonly Color SkyTint = HexColor(0x62, 0x92, 0xCC);
        public static readonly Color SkyGroundTint = HexColor(0xC4, 0xAD, 0x87);
        public static readonly Color LimestoneGround = HexColor(0xB8, 0xA5, 0x85);

        public const string SkyShaderName = "Skybox/Procedural";
        public const string SkirtName = "TempleGroundSkirt";
        public const string VolumeName = "TempleGlobalVolume";

        private const string CoreAssembly = "Unity.RenderPipelines.Core.Runtime";
        private const string UniversalAssembly = "Unity.RenderPipelines.Universal.Runtime";
        public const string VolumeTypeName = "UnityEngine.Rendering.Volume, " + CoreAssembly;
        public const string VolumeProfileTypeName = "UnityEngine.Rendering.VolumeProfile, " + CoreAssembly;
        public const string CameraDataTypeName = "UnityEngine.Rendering.Universal.UniversalAdditionalCameraData, " + UniversalAssembly;
        private const string TonemappingTypeName = "UnityEngine.Rendering.Universal.Tonemapping, " + UniversalAssembly;
        private const string BloomTypeName = "UnityEngine.Rendering.Universal.Bloom, " + UniversalAssembly;
        private const string ColorAdjustmentsTypeName = "UnityEngine.Rendering.Universal.ColorAdjustments, " + UniversalAssembly;
        private const string VignetteTypeName = "UnityEngine.Rendering.Universal.Vignette, " + UniversalAssembly;

        private static bool _warned;
        private static Material _runtimeSky;

        private static Color HexColor(byte r, byte g, byte b) => new Color32(r, g, b, 255);

        /// <summary>Settings that live in the scene's RenderSettings and in assets. Safe to call twice.</summary>
        public static void ApplyRenderSettings(Material skyMaterial = null)
        {
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = AmbientSky;
            RenderSettings.ambientEquatorColor = AmbientEquator;
            RenderSettings.ambientGroundColor = AmbientGround;

            // Crisp high-altitude aerial-perspective haze that melts the ground skirt into the horizon.
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogColor = AmbientEquator;
            RenderSettings.fogDensity = MiddayFogDensity;

            if (skyMaterial != null) RenderSettings.skybox = skyMaterial;
        }

        /// <summary>High-altitude (~750 m ASL) Jerusalem procedural sky. Returns null when the shader is not in this build.</summary>
        public static Material CreateSkyMaterial()
        {
            Shader sky = Shader.Find(SkyShaderName);
            if (sky == null) return null;
            var material = new Material(sky) { name = "TempleSky" };
            ConfigureSkyMaterial(material);
            return material;
        }

        public static void ConfigureSkyMaterial(Material material)
        {
            if (material == null) return;
            if (material.HasProperty("_SkyTint")) material.SetColor("_SkyTint", SkyTint);
            if (material.HasProperty("_GroundColor")) material.SetColor("_GroundColor", SkyGroundTint);
            if (material.HasProperty("_AtmosphereThickness")) material.SetFloat("_AtmosphereThickness", 0.78f);
            if (material.HasProperty("_Exposure")) material.SetFloat("_Exposure", 0.96f);
            if (material.HasProperty("_SunSize")) material.SetFloat("_SunSize", SunSize);
            if (material.HasProperty("_SunSizeConvergence")) material.SetFloat("_SunSizeConvergence", SunSizeConvergence);
        }

        // ---------------------------------------------------------------- 24-hour local solar clock

        /// <summary>The five halachic windows of the Temple day, in the order of the day.</summary>
        public enum SolarWindow { MorningTamid, MiddayOfferings, AfternoonTamid, EveningLamps, NightWatch }

        public const float DefaultSolarHour = 6.5f;
        public const float MinSolarHour = 0f;
        public const float MaxSolarHour = 23.75f;

        private const float DawnHour = 5.5f;            // start of the Morning Tamid window, sun on the horizon
        private const float DuskHour = 19f;             // end of the Evening Lamps window, sun on the horizon
        private const float PeakSunElevation = 72f;     // degrees at midday in Jerusalem in summer
        private const float PeakMoonElevation = 52f;
        private const float MoonIntensity = 0.16f;
        private static readonly Color MoonColor = new Color(0.62f, 0.72f, 1.0f);
        private static readonly Color HorizonSunColor = new Color(1.0f, 0.58f, 0.34f);

        private static Light _solarLight;
        private static float _lastEnvHour = float.NaN;

        private struct SkyKey
        {
            public float Hour;
            public Color SkyTint, Ground, AmbSky, AmbEquator, AmbGround, Fog;
            public float Thickness, Exposure, FogDensity;
        }

        private static SkyKey Key(float hour, uint sky, uint ground, uint ambSky, uint ambEq, uint ambGround, uint fog,
            float thickness, float exposure, float fogDensity) => new SkyKey
        {
            Hour = hour, SkyTint = Hex(sky), Ground = Hex(ground), AmbSky = Hex(ambSky), AmbEquator = Hex(ambEq),
            AmbGround = Hex(ambGround), Fog = Hex(fog), Thickness = thickness, Exposure = exposure, FogDensity = fogDensity
        };

        private static Color Hex(uint rgb) => new Color32((byte)(rgb >> 16), (byte)(rgb >> 8), (byte)rgb, 255);

        // Sorted by hour (~750 m ASL Jerusalem clarity, warm limestone bounce, Chappuis warm-rose sunrise/twilight haze, deep moonlit indigo night).
        // The last key (24) repeats the first, so the clock wraps without a seam.
        private static readonly SkyKey[] SkyKeys =
        {
            Key(0.00f, 0x0A1233, 0x121826, 0x1A2648, 0x222D4A, 0x141824, 0x131B36, 0.58f, 0.36f, 0.00052f),
            Key(4.75f, 0x0F193E, 0x181E2C, 0x202D54, 0x2A3454, 0x171B26, 0x192344, 0.62f, 0.42f, 0.00050f),
            Key(5.75f, 0xCE8964, 0x947359, 0x8F88A2, 0xD2AA8B, 0x765F4C, 0xD4A88B, 1.05f, 0.76f, 0.00044f),
            Key(6.00f, 0xCE8C72, 0xA67D62, 0x9A8EAE, 0xDDA692, 0x806654, 0xDCA894, 1.02f, 0.82f, 0.00040f),
            Key(6.50f, 0x7CA2D0, 0xBE9F7A, 0xA0B5D4, 0xE2CA9E, 0x927D63, 0xE0CBA8, 0.88f, 0.88f, 0.00032f),
            Key(12.0f, 0x6292CC, 0xC4AD87, 0x94B6DC, 0xDCCAAD, 0x9C886C, 0xDCCAAD, 0.78f, 0.96f, 0.00024f),
            Key(15.5f, 0x6F96C8, 0xC2A882, 0x96B0D2, 0xDEC8A2, 0x968266, 0xDEC9A4, 0.86f, 0.92f, 0.00030f),
            Key(18.25f, 0xDC8460, 0xA87D5E, 0xA696AE, 0xE8A88E, 0x846854, 0xE6A890, 1.18f, 0.80f, 0.00048f),
            Key(19.25f, 0x52487E, 0x3A3142, 0x4A467A, 0x765C7A, 0x2F293A, 0x645478, 0.94f, 0.50f, 0.00050f),
            Key(21.50f, 0x0E173B, 0x161B2A, 0x1E2A4E, 0x273252, 0x161A26, 0x162042, 0.60f, 0.39f, 0.00052f),
            Key(24.0f, 0x0A1233, 0x121826, 0x1A2648, 0x222D4A, 0x141824, 0x131B36, 0.58f, 0.36f, 0.00052f),
        };

        /// <summary>Returns the device's current local wall-clock time as fractional hours in [0, 24).</summary>
        public static float CurrentLocalSolarHour()
        {
            DateTime now = DateTime.Now;
            return WrapHour(now.Hour + now.Minute / 60f + now.Second / 3600f);
        }

        /// <summary>Wraps any hour into [0, 24).</summary>
        public static float WrapHour(float hour)
        {
            float h = hour % 24f;
            return h < 0f ? h + 24f : h;
        }

        /// <summary>Signed hours to travel from one hour to another, by the shorter way round the clock.</summary>
        public static float HourDelta(float from, float to)
        {
            float d = WrapHour(to) - WrapHour(from);
            if (d > 12f) d -= 24f;
            else if (d < -12f) d += 24f;
            return d;
        }

        /// <summary>Which halachic window an hour falls in: 05:30 to 09:00, 09:00 to 14:30, 14:30 to 17:15, 17:15 to 19:00, else night.</summary>
        public static SolarWindow WindowOf(float hour)
        {
            float h = WrapHour(hour);
            if (h >= 5.5f && h < 9f) return SolarWindow.MorningTamid;
            if (h >= 9f && h < 14.5f) return SolarWindow.MiddayOfferings;
            if (h >= 14.5f && h < 17.25f) return SolarWindow.AfternoonTamid;
            if (h >= 17.25f && h < 19f) return SolarWindow.EveningLamps;
            return SolarWindow.NightWatch;
        }

        /// <summary>Canonical hour of a window: 06:30, 12:00, 15:30, 18:15 and 21:30.</summary>
        public static float PresetHour(SolarWindow window)
        {
            switch (window)
            {
                case SolarWindow.MiddayOfferings: return 12.0f;
                case SolarWindow.AfternoonTamid: return 15.5f;
                case SolarWindow.EveningLamps: return 18.25f;
                case SolarWindow.NightWatch: return 21.5f;
                default: return 6.5f;
            }
        }

        /// <summary>
        /// Moves the sun or moon, the procedural sky, the trilight ambient and the haze to a solar hour.
        /// Cheap enough to call every frame while the clock eases. Missing parts (no sun, no sky) are skipped.
        /// </summary>
        public static void ApplySolarHour(float hour)
        {
            float h = WrapHour(hour);
            if (_solarLight == null) _solarLight = FindSun();
            if (_solarLight != null) ApplySolarLight(_solarLight, h);

            // Blend between the two keys that bracket the hour.
            int next = 1;
            while (next < SkyKeys.Length - 1 && SkyKeys[next].Hour <= h) next++;
            SkyKey a = SkyKeys[next - 1], b = SkyKeys[next];
            float t = Mathf.Clamp01((h - a.Hour) / Mathf.Max(0.0001f, b.Hour - a.Hour));
            t = t * t * (3f - 2f * t);

            Material sky = RenderSettings.skybox;
            if (sky != null)
            {
                if (sky.HasProperty("_SkyTint")) sky.SetColor("_SkyTint", Color.Lerp(a.SkyTint, b.SkyTint, t));
                if (sky.HasProperty("_GroundColor")) sky.SetColor("_GroundColor", Color.Lerp(a.Ground, b.Ground, t));
                if (sky.HasProperty("_AtmosphereThickness")) sky.SetFloat("_AtmosphereThickness", Mathf.Lerp(a.Thickness, b.Thickness, t));
                if (sky.HasProperty("_Exposure")) sky.SetFloat("_Exposure", Mathf.Lerp(a.Exposure, b.Exposure, t));
                if (sky.HasProperty("_SunSize")) sky.SetFloat("_SunSize", SunSize);
                if (sky.HasProperty("_SunSizeConvergence")) sky.SetFloat("_SunSizeConvergence", SunSizeConvergence);
            }

            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = Color.Lerp(a.AmbSky, b.AmbSky, t);
            RenderSettings.ambientEquatorColor = Color.Lerp(a.AmbEquator, b.AmbEquator, t);
            RenderSettings.ambientGroundColor = Color.Lerp(a.AmbGround, b.AmbGround, t);
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogColor = Color.Lerp(a.Fog, b.Fog, t);
            RenderSettings.fogDensity = Mathf.Lerp(a.FogDensity, b.FogDensity, t);
            // Refresh environment probes/SH on preset switches or meaningful solar steps so gold/bronze reflections track the sky.
            if (sky != null && (float.IsNaN(_lastEnvHour) || WindowOf(_lastEnvHour) != WindowOf(h) || Mathf.Abs(HourDelta(_lastEnvHour, h)) >= 0.08f))
            {
                _lastEnvHour = h;
                DynamicGI.UpdateEnvironment();
            }
        }

        private static void ApplySolarLight(Light light, float h)
        {
            bool day = h >= DawnHour && h < DuskHour;
            float elevation, azimuthT, intensity;
            Color color;
            if (day)
            {
                azimuthT = (h - DawnHour) / (DuskHour - DawnHour);
                elevation = Mathf.Sin(azimuthT * Mathf.PI) * PeakSunElevation;
                float low = Mathf.Clamp01(elevation / 35f);
                low = low * low * (3f - 2f * low);
                color = Color.Lerp(HorizonSunColor, SunColor, low);
                float fade = Mathf.Clamp01(elevation / 10f);
                intensity = SunIntensity * Mathf.Lerp(0.05f, 1f, fade * fade * (3f - 2f * fade)) * Mathf.Clamp01(elevation / 1.5f);
            }
            else
            {
                float night = WrapHour(h - DuskHour) / (24f - (DuskHour - DawnHour));
                azimuthT = night;
                elevation = Mathf.Sin(night * Mathf.PI) * PeakMoonElevation;
                color = MoonColor;
                float fade = Mathf.Clamp01(elevation / 10f);
                intensity = MoonIntensity * fade * fade * (3f - 2f * fade);
            }

            // Unity space: East is -X (glTFast flips X) and South is +Z. The sun rises in the east, crosses the south, sets in the west.
            float phi = azimuthT * Mathf.PI;
            float el = elevation * Mathf.Deg2Rad;
            var toLight = new Vector3(-Mathf.Cos(phi) * Mathf.Cos(el), Mathf.Sin(el), Mathf.Sin(phi) * Mathf.Cos(el));
            if (toLight.sqrMagnitude < 1e-6f) toLight = Vector3.up;
            light.transform.rotation = Quaternion.LookRotation(-toLight.normalized, Vector3.up);
            light.color = color;
            light.intensity = intensity;
            light.shadows = intensity > 0.02f ? LightShadows.Soft : LightShadows.None;
        }

        /// <summary>Warm, softly shadowed sun with tight near-plane contact bias for courtyard figures and columns.</summary>
        public static void TuneSun(Light sun)
        {
            if (sun == null) return;
            sun.type = LightType.Directional;
            sun.color = SunColor;
            sun.intensity = SunIntensity;
            sun.shadows = LightShadows.Soft;
            sun.shadowStrength = 0.94f;
            sun.shadowBias = 0.025f;
            sun.shadowNormalBias = 0.22f;
            sun.shadowNearPlane = 0.15f;
        }

        public static Light FindSun()
        {
            if (RenderSettings.sun != null) return RenderSettings.sun;
            foreach (Light light in UnityEngine.Object.FindObjectsByType<Light>(FindObjectsSortMode.None))
            {
                if (light.type == LightType.Directional) return light;
            }
            return null;
        }

        /// <summary>Runtime pass over the scene. Idempotent. Returns the ground skirt, or null.</summary>
        public static GameObject Apply(Camera camera, Transform parent)
        {
            try
            {
                ApplyRenderSettings();

                Material sky = RenderSettings.skybox;
                if (sky == null || !sky.HasProperty("_SkyTint"))
                {
                    _runtimeSky = CreateSkyMaterial();
                    if (_runtimeSky != null) RenderSettings.skybox = _runtimeSky;
                }
                else if (Application.isPlaying)
                {
                    // Tune a copy, so that play mode in the Editor never rewrites the sky asset.
                    _runtimeSky = new Material(sky);
                    ConfigureSkyMaterial(_runtimeSky);
                    RenderSettings.skybox = _runtimeSky;
                }

                TuneSun(FindSun());
                if (camera != null)
                {
                    camera.allowHDR = true;
                    EnablePostProcessing(camera);
                }
                EnsurePostProcessVolume(parent);
                if (!Application.isEditor) TuneRenderPipelineAsset(UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline);
                return EnsureGroundSkirt(parent);
            }
            catch (Exception ex)
            {
                Warn(ex);
                return null;
            }
        }

        /// <summary>A flat limestone plain far below the Mount. The caller hides it once the real terrain is loaded.</summary>
        public static GameObject EnsureGroundSkirt(Transform parent)
        {
            Transform existing = parent != null ? parent.Find(SkirtName) : null;
            if (existing != null) return existing.gameObject;

            var go = new GameObject(SkirtName);
            if (parent != null) go.transform.SetParent(parent, false);
            go.transform.position = new Vector3(0f, GroundSkirtY, 0f);

            const int segments = 48;
            var vertices = new Vector3[segments + 1];
            var normals = new Vector3[segments + 1];
            var triangles = new int[segments * 3];
            for (int i = 0; i < segments; i++)
            {
                float angle = i * Mathf.PI * 2f / segments;
                vertices[i + 1] = new Vector3(Mathf.Cos(angle) * GroundSkirtRadius, 0f, Mathf.Sin(angle) * GroundSkirtRadius);
            }
            for (int i = 0; i <= segments; i++) normals[i] = Vector3.up;
            for (int i = 0; i < segments; i++)
            {
                // Clockwise seen from above, so the top face is the front face.
                triangles[i * 3] = 0;
                triangles[i * 3 + 1] = (i + 1) % segments + 1;
                triangles[i * 3 + 2] = i + 1;
            }
            var mesh = new Mesh { name = "TempleGroundSkirt" };
            mesh.vertices = vertices;
            mesh.normals = normals;
            mesh.triangles = triangles;
            mesh.RecalculateBounds();
            go.AddComponent<MeshFilter>().sharedMesh = mesh;

            Shader shader = Shader.Find("Universal Render Pipeline/Lit")
                ?? Shader.Find("Universal Render Pipeline/Unlit")
                ?? Shader.Find("Sprites/Default");
            var material = new Material(shader != null ? shader : Shader.Find("Hidden/InternalErrorShader")) { name = "TempleGroundSkirt" };
            if (material.HasProperty("_BaseColor")) material.SetColor("_BaseColor", LimestoneGround);
            if (material.HasProperty("_Color")) material.SetColor("_Color", LimestoneGround);
            if (material.HasProperty("_Smoothness")) material.SetFloat("_Smoothness", 0f);
            if (material.HasProperty("_Metallic")) material.SetFloat("_Metallic", 0f);
            var renderer = go.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = material;
            renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            renderer.receiveShadows = true;
            return go;
        }

        // ------------------------------------------------------------------ URP, through reflection

        /// <summary>Turns on post-processing for the camera (UniversalAdditionalCameraData.renderPostProcessing).</summary>
        public static bool EnablePostProcessing(Camera camera)
        {
            Type dataType = Type.GetType(CameraDataTypeName);
            if (dataType == null || camera == null) return false;
            Component data = camera.GetComponent(dataType);
            if (data == null) data = camera.gameObject.AddComponent(dataType);
            return TrySet(data, "renderPostProcessing", true);
        }

        /// <summary>Adds the global volume with ACES tonemapping, subtle Bloom, and ColorAdjustments unless the scene already has one.</summary>
        public static Component EnsureGlobalVolume(Transform parent) => EnsurePostProcessVolume(parent);

        /// <summary>Reflection-safe URP Global Post-Processing Volume (ACES tonemapping, subtle Bloom, ColorAdjustments contrast +6).</summary>
        public static Component EnsurePostProcessVolume(Transform parent)
        {
            Type volumeType = Type.GetType(VolumeTypeName);
            if (volumeType == null) return null;

            foreach (UnityEngine.Object found in UnityEngine.Object.FindObjectsByType(volumeType, FindObjectsSortMode.None))
            {
                if (found != null && found.name == VolumeName) return (Component)found;
            }

            ScriptableObject profile = BuildVolumeProfile();
            if (profile == null) return null;
            return CreateVolume(parent, profile);
        }

        public static Component CreateVolume(Transform parent, ScriptableObject profile)
        {
            Type volumeType = Type.GetType(VolumeTypeName);
            if (volumeType == null || profile == null) return null;
            var go = new GameObject(VolumeName);
            if (parent != null) go.transform.SetParent(parent, false);
            Component volume = go.AddComponent(volumeType);
            TrySet(volume, "isGlobal", true);
            TrySet(volume, "priority", 10f);
            TrySet(volume, "weight", 1f);
            TrySet(volume, "sharedProfile", profile);
            return volume;
        }

        /// <summary>A VolumeProfile with ACES tonemapping, subtle Bloom, and a gentle warm grade, or null without URP.</summary>
        public static ScriptableObject BuildVolumeProfile()
        {
            Type profileType = Type.GetType(VolumeProfileTypeName);
            if (profileType == null) return null;

            Type tonemapping = Type.GetType(TonemappingTypeName);
            Type bloomType = Type.GetType(BloomTypeName);
            Type colorAdjustments = Type.GetType(ColorAdjustmentsTypeName);
            Type vignetteType = Type.GetType(VignetteTypeName);
            if (tonemapping == null && bloomType == null && colorAdjustments == null && vignetteType == null) return null;

            ScriptableObject profile = ScriptableObject.CreateInstance(profileType);
            profile.name = "TempleVolumeProfile";
            MethodInfo add = profileType.GetMethod("Add", new[] { typeof(Type), typeof(bool) });
            if (add == null) return profile;

            if (tonemapping != null)
            {
                object tone = add.Invoke(profile, new object[] { tonemapping, true });
                SetParameter(tone, "mode", "ACES");
            }

            if (bloomType != null)
            {
                object bloom = add.Invoke(profile, new object[] { bloomType, true });
                SetParameter(bloom, "threshold", BloomThreshold);
                SetParameter(bloom, "intensity", BloomIntensity);
                SetParameter(bloom, "scatter", BloomScatter);
            }

            if (colorAdjustments != null)
            {
                object grade = add.Invoke(profile, new object[] { colorAdjustments, true });
                SetParameter(grade, "postExposure", PostExposure);
                SetParameter(grade, "contrast", ColorContrast);
                SetParameter(grade, "saturation", 6f);
                SetParameter(grade, "colorFilter", new Color(1f, 0.975f, 0.94f));
            }

            if (vignetteType != null)
            {
                object vignette = add.Invoke(profile, new object[] { vignetteType, true });
                SetParameter(vignette, "intensity", VignetteIntensity);
                SetParameter(vignette, "smoothness", VignetteSmoothness);
            }
            return profile;
        }

        /// <summary>
        /// Soft shadows out to 350 m with tight near-cascade splits so close-up characters stay grounded
        /// on courtyard flagstones without peter-panning (reflection-safe across URP 2022.3 LTS &amp; Unity 6).
        /// </summary>
        public static void TuneRenderPipelineAsset(UnityEngine.Rendering.RenderPipelineAsset asset)
        {
            if (asset == null) return;
            TrySet(asset, "shadowDistance", ShadowDistanceMeters);
            TrySet(asset, "shadowCascadeCount", 3);
            TrySet(asset, "cascade3Split", new Vector2(0.06f, 0.22f));
            TrySet(asset, "supportsSoftShadows", true);
            TrySet(asset, "supportsHDR", true);
            TrySet(asset, "shadowDepthBias", 0.65f);
            TrySet(asset, "shadowNormalBias", 0.85f);
            ApplyCharacterAmbientGrounding(asset);
        }

        /// <summary>
        /// AAA Phase 5 reflection-safe hook keeping warm limestone ground bounce and crisp near-range
        /// contact shadows active across Unity 2022.3 LTS / Unity 6 URP without extra package dependencies.
        /// </summary>
        public static void ApplyCharacterAmbientGrounding(UnityEngine.Rendering.RenderPipelineAsset asset)
        {
            if (asset == null) return;
            TrySet(asset, "mainLightShadowmapResolution", 2048);
            TrySet(asset, "m_MainLightShadowmapResolution", 2048);
            TrySet(asset, "softShadowQuality", 2);
        }

        /// <summary>Sets a field or property, converting numbers and enum names. Returns false when it is not there.</summary>
        public static bool TrySet(object target, string name, object value)
        {
            if (target == null) return false;
            const BindingFlags flags = BindingFlags.Public | BindingFlags.Instance;
            try
            {
                Type type = target.GetType();
                PropertyInfo property = type.GetProperty(name, flags);
                if (property != null && property.CanWrite)
                {
                    property.SetValue(target, Convert(value, property.PropertyType));
                    return true;
                }
                FieldInfo field = type.GetField(name, flags);
                if (field != null)
                {
                    field.SetValue(target, Convert(value, field.FieldType));
                    return true;
                }
            }
            catch (Exception ex)
            {
                Warn(ex);
            }
            return false;
        }

        /// <summary>Sets <c>component.name.value</c> and turns its override on (a URP VolumeParameter).</summary>
        private static void SetParameter(object component, string name, object value)
        {
            if (component == null) return;
            try
            {
                FieldInfo field = component.GetType().GetField(name, BindingFlags.Public | BindingFlags.Instance);
                object parameter = field?.GetValue(component);
                if (parameter == null) return;
                PropertyInfo valueProperty = parameter.GetType().GetProperty("value", BindingFlags.Public | BindingFlags.Instance);
                valueProperty?.SetValue(parameter, Convert(value, valueProperty.PropertyType));
                parameter.GetType().GetProperty("overrideState", BindingFlags.Public | BindingFlags.Instance)?.SetValue(parameter, true);
            }
            catch (Exception ex)
            {
                Warn(ex);
            }
        }

        private static object Convert(object value, Type type)
        {
            if (value == null || type.IsInstanceOfType(value)) return value;
            if (type.IsEnum) return value is string text ? Enum.Parse(type, text) : Enum.ToObject(type, value);
            return System.Convert.ChangeType(value, type, System.Globalization.CultureInfo.InvariantCulture);
        }

        private static void Warn(Exception ex)
        {
            if (_warned) return;
            _warned = true;
            Debug.LogWarning($"[TempleAtmosphere] Part of the warm lighting setup was skipped: {ex.Message}");
        }
    }

    /// <summary>
    /// Finds which Torah sources lie under a tap. The GLB tags its nodes with a source ID, but glTFast
    /// drops those tags and uploads meshes the CPU cannot read back. This reads the tags and the size of
    /// each tagged mesh from the JSON part of the GLB, and tests a ray against the boxes.
    /// Boxes overlap, so a tap returns the three best matches rather than one certain answer.
    /// </summary>
    internal sealed class TempleTapIndex
    {
        private const int MaxResults = 3;
        private const uint GlbMagic = 0x46546C67;
        private const uint JsonChunk = 0x4E4F534A;
        private const int MaxJsonBytes = 32 * 1024 * 1024;

        private struct Box
        {
            public string SourceId;
            public Vector3 Min;
            public Vector3 Max;
        }

        private readonly List<Box> _boxes = new List<Box>();
        private readonly Dictionary<string, float> _scores = new Dictionary<string, float>(StringComparer.Ordinal);

        public int Count => _boxes.Count;

        /// <summary>Safe to call from a background thread.</summary>
        public static TempleTapIndex FromGlb(string path)
        {
            using var reader = new BinaryReader(File.OpenRead(path));
            if (reader.ReadUInt32() != GlbMagic) throw new InvalidDataException("Not a GLB file.");
            reader.ReadUInt32(); // version
            reader.ReadUInt32(); // total length
            int length = checked((int)reader.ReadUInt32());
            if (reader.ReadUInt32() != JsonChunk || length > MaxJsonBytes) throw new InvalidDataException("Unexpected GLB layout.");
            return FromDocument(JsonUtility.FromJson<Document>(MarkIndices(Encoding.UTF8.GetString(reader.ReadBytes(length)))));
        }

        /// <summary>
        /// JsonUtility may read a missing number as 0, which is a valid glTF index. Turning each index into
        /// a list of one keeps "mesh 0" apart from "no mesh".
        /// </summary>
        internal static string MarkIndices(string json)
        {
            return System.Text.RegularExpressions.Regex.Replace(json, "\"(mesh|POSITION|TRANSLATION)\"\\s*:\\s*(\\d+)", "\"$1\":[$2]");
        }

        private static int IndexOrNone(int[] marked) => marked != null && marked.Length > 0 ? marked[0] : -1;

        internal static TempleTapIndex FromDocument(Document gltf)
        {
            var index = new TempleTapIndex();
            if (gltf?.nodes == null || gltf.scenes == null || gltf.scenes.Length == 0) return index;
            foreach (int root in gltf.scenes[0].nodes ?? Array.Empty<int>())
            {
                index.AddNode(gltf, root, Matrix4x4.identity, null, 0);
            }
            return index;
        }

        private void AddNode(Document gltf, int nodeIndex, Matrix4x4 parent, string sourceId, int depth)
        {
            if (nodeIndex < 0 || nodeIndex >= gltf.nodes.Length || depth > 64) return;
            Node node = gltf.nodes[nodeIndex];
            Matrix4x4 world = parent * LocalMatrix(node);
            if (!string.IsNullOrEmpty(node.extras?.sourceId)) sourceId = node.extras.sourceId;

            // An instanced mesh is repeated in places its own box says nothing about.
            bool instanced = IndexOrNone(node.extensions?.EXT_mesh_gpu_instancing?.attributes?.TRANSLATION) >= 0;
            int mesh = IndexOrNone(node.mesh);
            if (sourceId != null && !instanced && mesh >= 0 && gltf.meshes != null && mesh < gltf.meshes.Length)
            {
                AddMesh(gltf, gltf.meshes[mesh], world, sourceId);
            }

            foreach (int child in node.children ?? Array.Empty<int>())
            {
                AddNode(gltf, child, world, sourceId, depth + 1);
            }
        }

        private void AddMesh(Document gltf, Mesh mesh, Matrix4x4 world, string sourceId)
        {
            Vector3 min = Vector3.one * float.MaxValue;
            Vector3 max = Vector3.one * float.MinValue;
            bool any = false;
            foreach (Primitive primitive in mesh.primitives ?? Array.Empty<Primitive>())
            {
                int accessorIndex = IndexOrNone(primitive.attributes?.POSITION);
                if (accessorIndex < 0 || gltf.accessors == null || accessorIndex >= gltf.accessors.Length) continue;
                Accessor accessor = gltf.accessors[accessorIndex];
                if (accessor.min == null || accessor.max == null || accessor.min.Length < 3 || accessor.max.Length < 3) continue;

                float scale = accessor.normalized ? NormalizedScale(accessor.componentType) : 1f;
                for (int corner = 0; corner < 8; corner++)
                {
                    Vector3 point = world.MultiplyPoint3x4(new Vector3(
                        ((corner & 1) == 0 ? accessor.min[0] : accessor.max[0]) * scale,
                        ((corner & 2) == 0 ? accessor.min[1] : accessor.max[1]) * scale,
                        ((corner & 4) == 0 ? accessor.min[2] : accessor.max[2]) * scale));
                    point.x = -point.x; // glTFast mirrors X
                    min = Vector3.Min(min, point);
                    max = Vector3.Max(max, point);
                    any = true;
                }
            }
            if (any) _boxes.Add(new Box { SourceId = sourceId, Min = min, Max = max });
        }

        private static float NormalizedScale(int componentType)
        {
            return componentType switch
            {
                5120 => 1f / 127f,
                5121 => 1f / 255f,
                5122 => 1f / 32767f,
                5123 => 1f / 65535f,
                _ => 1f
            };
        }

        private static Matrix4x4 LocalMatrix(Node node)
        {
            Matrix4x4 m = Matrix4x4.identity;
            if (node.matrix != null && node.matrix.Length == 16)
            {
                for (int i = 0; i < 16; i++) m[i] = node.matrix[i]; // both are column-major
                return m;
            }

            bool hasRotation = node.rotation != null && node.rotation.Length == 4;
            float x = hasRotation ? node.rotation[0] : 0f;
            float y = hasRotation ? node.rotation[1] : 0f;
            float z = hasRotation ? node.rotation[2] : 0f;
            float w = hasRotation ? node.rotation[3] : 1f;
            Vector3 s = ToVector(node.scale, 1f);
            Vector3 t = ToVector(node.translation, 0f);
            m.m00 = (1f - 2f * (y * y + z * z)) * s.x;
            m.m10 = 2f * (x * y + z * w) * s.x;
            m.m20 = 2f * (x * z - y * w) * s.x;
            m.m01 = 2f * (x * y - z * w) * s.y;
            m.m11 = (1f - 2f * (x * x + z * z)) * s.y;
            m.m21 = 2f * (y * z + x * w) * s.y;
            m.m02 = 2f * (x * z + y * w) * s.z;
            m.m12 = 2f * (y * z - x * w) * s.z;
            m.m22 = (1f - 2f * (x * x + y * y)) * s.z;
            m.m03 = t.x;
            m.m13 = t.y;
            m.m23 = t.z;
            return m;
        }

        private static Vector3 ToVector(float[] v, float fallback)
        {
            return v != null && v.Length == 3 ? new Vector3(v[0], v[1], v[2]) : new Vector3(fallback, fallback, fallback);
        }

        /// <summary>Fills <paramref name="results"/> with up to three source IDs, best match first.</summary>
        public void Find(Vector3 origin, Vector3 direction, Func<string, bool> isKnown, List<string> results)
        {
            results.Clear();
            _scores.Clear();
            foreach (Box box in _boxes)
            {
                if (!Hit(origin, direction, box.Min, box.Max, out float distance)) continue;
                float score = Score(distance, (box.Max - box.Min).magnitude);
                if (_scores.TryGetValue(box.SourceId, out float previous) && previous <= score) continue;
                if (isKnown != null && !isKnown(box.SourceId)) continue;
                _scores[box.SourceId] = score;
            }
            results.AddRange(_scores.Keys);
            results.Sort((a, b) => _scores[a].CompareTo(_scores[b]));
            if (results.Count > MaxResults) results.RemoveRange(MaxResults, results.Count - MaxResults);
        }

        /// <summary>Prefers near boxes, and small ones over the large shells around them. Lower is better.</summary>
        internal static float Score(float distance, float diagonal) => distance + 0.25f * diagonal;

        /// <summary>Distance along a ray to a box, or 0 from inside it.</summary>
        internal static bool Hit(Vector3 origin, Vector3 direction, Vector3 min, Vector3 max, out float distance)
        {
            float near = 0f;
            float far = float.MaxValue;
            distance = 0f;
            for (int axis = 0; axis < 3; axis++)
            {
                if (Mathf.Abs(direction[axis]) < 1e-8f)
                {
                    if (origin[axis] < min[axis] || origin[axis] > max[axis]) return false;
                    continue;
                }
                float a = (min[axis] - origin[axis]) / direction[axis];
                float b = (max[axis] - origin[axis]) / direction[axis];
                near = Mathf.Max(near, Mathf.Min(a, b));
                far = Mathf.Min(far, Mathf.Max(a, b));
                if (near > far) return false;
            }
            distance = near;
            return true;
        }

        // The few glTF fields needed here, for JsonUtility. Indices are lists: see MarkIndices.
        [Serializable] internal sealed class Document { public Scene[] scenes; public Node[] nodes; public Mesh[] meshes; public Accessor[] accessors; }
        [Serializable] internal sealed class Scene { public int[] nodes; }
        [Serializable] internal sealed class Node
        {
            public int[] mesh;
            public int[] children;
            public float[] matrix;
            public float[] translation;
            public float[] rotation;
            public float[] scale;
            public Extras extras;
            public Extensions extensions;
        }
        [Serializable] internal sealed class Extras { public string sourceId; }
        [Serializable] internal sealed class Extensions { public Instancing EXT_mesh_gpu_instancing; }
        [Serializable] internal sealed class Instancing { public InstanceAttributes attributes; }
        [Serializable] internal sealed class InstanceAttributes { public int[] TRANSLATION; }
        [Serializable] internal sealed class Mesh { public Primitive[] primitives; }
        [Serializable] internal sealed class Primitive { public PrimitiveAttributes attributes; }
        [Serializable] internal sealed class PrimitiveAttributes { public int[] POSITION; }
        [Serializable] internal sealed class Accessor { public int componentType; public bool normalized; public float[] min; public float[] max; }
    }
}
