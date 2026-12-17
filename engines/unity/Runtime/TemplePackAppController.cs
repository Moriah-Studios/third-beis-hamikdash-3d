// SPDX-License-Identifier: GPL-3.0-or-later
// Drop-in interactive Unity URP runtime controller for the Third Beis HaMikdash Engine Pack.
//
// Features:
//   - Auto-detects bundled StreamingAssets/engine-pack or persistentDataPath/engine-pack
//   - One-click first-launch download from GitHub Releases with SHA-256 verification
//   - Orbit / Pan / Zoom camera (mouse + mobile touch) & First-Person Walk mode (WASD + BoxColliders)
//   - 6-Era Switcher + Highlight Camera Presets
//   - Keilim 3D Studio Mode (all 6 vessels, smooth Explode slider 0..1, part selection & focus)
//   - Bilingual English / Hebrew metadata toggle + toggleable built-in HUD

using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using UnityEngine;

namespace ThirdBeisHaMikdash.EnginePack
{
    [AddComponentMenu("Third Beis HaMikdash/Temple Pack App Controller")]
    [RequireComponent(typeof(TemplePackLoader))]
    public sealed class TemplePackAppController : MonoBehaviour
    {
        public enum ViewMode { Era, KeilimStudio }
        public enum CameraControlMode { Orbit, Walk }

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
        public event Action<float> OnExplodeChanged;
        public event Action<string, GameObject> OnKliChanged;
        public event Action OnToggleHudRequested;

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
        public string CurrentKliId => _currentKliId;
        public string SelectedPartId => _selectedPartId;
        public float ExplodeFactor => _currentExplode;
        public float TargetExplode => _targetExplode;
        public bool IsXRayEnabled => _xrayEnabled;
        public bool ShowBuiltInHud { get => showBuiltInHud; set => showBuiltInHud = value; }
        public bool PointerOverUi { get; set; }
        public bool SuspendDesktopCamera { get; set; }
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
        private float _lastPinchDist;
        private bool _uiOwnsPinch;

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
            }
        }

        private async void Start()
        {
            try
            {
                if (_loader.HasLocalPack())
                {
                    await InitializeFromPackAsync();
                    return;
                }

                // On Android (jar:file:// StreamingAssets), probe StreamingAssets asynchronously
                // before concluding no offline pack is bundled.
                if (Application.streamingAssetsPath.Contains("://"))
                {
                    bool loadedBundled = await InitializeFromPackAsync(silentOnMissing: true);
                    if (loadedBundled) return;
                }

                if (autoDownloadIfMissing)
                {
                    await DownloadAndInitializeAsync();
                }
                else
                {
                    _statusMessage = $"Engine Pack not found locally. Click Download ({releaseTag}) to fetch it.";
                    NotifyStateChanged();
                }
            }
            catch (OperationCanceledException)
            {
                // Component destroyed during load
            }
            catch (Exception ex)
            {
                _errorMessage = ex.Message;
                NotifyStateChanged();
                Debug.LogException(ex, this);
            }
        }

        private void OnDestroy()
        {
            _cts?.Cancel();
            _cts?.Dispose();
            if (_walker != null) Destroy(_walker.gameObject);
            ClearCurrentKli();
        }

        // Fallback key state used when the project only enables the new Input System
        private bool _keyW, _keyA, _keyS, _keyD, _keyShift;

        private void Update()
        {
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
            if (Input.GetKeyDown(KeyCode.H))
            {
                ToggleHudVisibility();
            }
#endif

            if (!_packReady || controlledCamera == null || SuspendDesktopCamera) return;

            if (_cameraMode == CameraControlMode.Walk && _viewMode == ViewMode.Era)
            {
                UpdateWalkCamera();
            }
            else
            {
                UpdateOrbitCamera();
            }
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
            _errorMessage = "";
            _progress = 0f;

            try
            {
                string installedPath = await TemplePackDownloader.DownloadAndExtractAsync(
                    releaseTag,
                    TemplePackDownloader.DefaultCacheDirectory,
                    packVariant,
                    (p, msg) =>
                    {
                        _progress = p;
                        _statusMessage = msg;
                        NotifyStateChanged();
                    },
                    _cts.Token);

                _loader.SetPackRootOverride(installedPath);
                await InitializeFromPackInternalAsync(silentOnMissing: false);
            }
            catch (OperationCanceledException)
            {
                _statusMessage = "Download cancelled.";
            }
            catch (Exception ex)
            {
                _errorMessage = ex.Message;
                Debug.LogException(ex, this);
            }
            finally
            {
                _isBusy = false;
                NotifyStateChanged();
            }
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
                NotifyStateChanged();
            }
        }

        private async Task<bool> InitializeFromPackInternalAsync(bool silentOnMissing)
        {
            _errorMessage = "";
            _statusMessage = "Loading Torah metadata...";
            NotifyStateChanged();

            bool ok = await _loader.LoadPackDataAsync(_cts.Token);
            if (!ok)
            {
                if (!silentOnMissing)
                {
                    _errorMessage = $"No Engine Pack data found at '{_loader.PackRootPath}'.";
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
            await LoadEraInternalAsync("bayis_shlishi");
            return true;
        }

        public async Task SwitchToEraAsync(string eraId)
        {
            if (!_packReady || _isBusy) return;
            _isBusy = true;
            NotifyStateChanged();
            try
            {
                await LoadEraInternalAsync(eraId);
            }
            finally
            {
                _isBusy = false;
                NotifyStateChanged();
            }
        }

        private async Task LoadEraInternalAsync(string eraId)
        {
            _errorMessage = "";
            _statusMessage = $"Loading era: {eraId}...";
            NotifyStateChanged();

            try
            {
                ClearCurrentKli();
                _viewMode = ViewMode.Era;
                GameObject root = await _loader.LoadEraAsync(eraId, _cts.Token);
                if (root != null)
                {
                    if (_loader.ColliderRoot != null) _loader.ColliderRoot.SetActive(true);
                    if (!SuspendDesktopCamera)
                    {
                        SyncOrbitFromCamera(eraId);
                    }
                    _statusMessage = "";
                }
            }
            catch (Exception ex)
            {
                _errorMessage = ex.Message;
                Debug.LogException(ex, this);
            }
            NotifyStateChanged();
        }

        public async Task SwitchToKeilimAsync(string kliId)
        {
            if (!_packReady || _isBusy) return;
            _isBusy = true;
            _errorMessage = "";
            _statusMessage = $"Loading vessel: {kliId}...";
            NotifyStateChanged();

            try
            {
                SetCameraMode(CameraControlMode.Orbit);
                _loader.ClearCurrentEra();
                if (_loader.ColliderRoot != null) _loader.ColliderRoot.SetActive(false);
                ClearCurrentKli();

                _viewMode = ViewMode.KeilimStudio;
                _currentKliRoot = await _loader.LoadKliAsync(kliId, transform, _cts.Token);
                _currentKliId = kliId;
                _targetExplode = 0f;
                _currentExplode = 0f;
                _xrayEnabled = false;
                _selectedPartId = "";

                if (_currentKliRoot != null)
                {
                    if (!SuspendDesktopCamera)
                    {
                        FrameBounds(_currentKliRoot, 2.6f);
                    }
                    _statusMessage = "";
                    OnKliChanged?.Invoke(kliId, _currentKliRoot);
                }
            }
            catch (Exception ex)
            {
                _errorMessage = ex.Message;
                Debug.LogException(ex, this);
            }
            finally
            {
                _isBusy = false;
                NotifyStateChanged();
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
            SetCameraMode(CameraControlMode.Orbit);
            _loader.FrameEraCamera(controlledCamera, _loader.CurrentEraId, highlightId);
            SyncOrbitFromCamera(_loader.CurrentEraId, highlightId);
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

            SetCameraMode(CameraControlMode.Orbit);
            Vector3 pos = _loader.AmosToUnityPosition(raw.focusAmos.pos);
            Vector3 tgt = _loader.AmosToUnityPosition(raw.focusAmos.target);
            controlledCamera.fieldOfView = raw.focusAmos.fov > 0f ? raw.focusAmos.fov : TemplePackLoader.DefaultCameraFov;
            SetOrbitFromEndpoints(pos, tgt);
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

            SetCameraMode(CameraControlMode.Orbit);
            Vector3 pos = _loader.AmosToUnityPosition(raw.focusAmos.pos);
            Vector3 tgt = _loader.AmosToUnityPosition(raw.focusAmos.target);
            controlledCamera.fieldOfView = raw.focusAmos.fov > 0f ? raw.focusAmos.fov : TemplePackLoader.DefaultCameraFov;
            SetOrbitFromEndpoints(pos, tgt);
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
            _cameraMode = mode;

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
                    SetOrbitFromEndpoints(pos, tgt);
                    return;
                }
            }

            SetOrbitFromEndpoints(controlledCamera.transform.position, Vector3.zero);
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
            // Ignore pointer drag starting over HUD / UI
            bool overHud = PointerOverUi || (showBuiltInHud && Input.mousePosition.x < 330f);

            if (Input.touchCount == 2)
            {
                Touch t0 = Input.GetTouch(0);
                Touch t1 = Input.GetTouch(1);
                float dist = Vector2.Distance(t0.position, t1.position);
                if (t0.phase == TouchPhase.Began || t1.phase == TouchPhase.Began)
                {
                    _uiOwnsPinch = overHud;
                    _lastPinchDist = dist;
                    _isDraggingOrbit = false;
                    _isDraggingPan = false;
                }
                else if (!_uiOwnsPinch && _lastPinchDist > 1f)
                {
                    float scale = _lastPinchDist / Mathf.Max(dist, 1f);
                    _orbitDistance = Mathf.Clamp(_orbitDistance * scale, 0.6f, 900f);
                    _lastPinchDist = dist;
                }
                ApplyOrbitTransform();
                return;
            }
            _uiOwnsPinch = false;

            if (Input.GetMouseButtonDown(0))
            {
                _isDraggingOrbit = !overHud;
                _lastPointerPos = Input.mousePosition;
            }
            if (Input.GetMouseButtonUp(0)) _isDraggingOrbit = false;

            if (Input.GetMouseButtonDown(1))
            {
                _isDraggingPan = !overHud;
                _lastPointerPos = Input.mousePosition;
            }
            if (Input.GetMouseButtonUp(1)) _isDraggingPan = false;

            if (_isDraggingOrbit)
            {
                Vector2 delta = (Vector2)Input.mousePosition - _lastPointerPos;
                _lastPointerPos = Input.mousePosition;
                _orbitYaw += delta.x * orbitSensitivity;
                _orbitPitch = Mathf.Clamp(_orbitPitch - delta.y * orbitSensitivity, -85f, 85f);
            }
            else if (_isDraggingPan)
            {
                Vector2 delta = (Vector2)Input.mousePosition - _lastPointerPos;
                _lastPointerPos = Input.mousePosition;
                float panScale = _orbitDistance * 0.0018f;
                _orbitTarget -= controlledCamera.transform.right * (delta.x * panScale);
                _orbitTarget -= controlledCamera.transform.up * (delta.y * panScale);
            }

            float scroll = Input.mouseScrollDelta.y;
            if (Mathf.Abs(scroll) > 0.01f && !overHud)
            {
                _orbitDistance = Mathf.Clamp(_orbitDistance * Mathf.Pow(1f - zoomSensitivity, scroll), 0.6f, 900f);
            }
#endif
            ApplyOrbitTransform();
        }

        private void UpdateWalkCamera()
        {
            if (_walker == null) EnsureWalker();
            float h = 0f;
            float v = 0f;
            bool sprint = false;

#if ENABLE_LEGACY_INPUT_MANAGER
            bool overHud = PointerOverUi || (showBuiltInHud && Input.mousePosition.x < 330f);
            if (Input.GetMouseButton(0) && !overHud)
            {
                _walkYaw += Input.GetAxis("Mouse X") * 3.0f;
                _walkPitch = Mathf.Clamp(_walkPitch - Input.GetAxis("Mouse Y") * 3.0f, -80f, 80f);
            }
            h = Input.GetAxisRaw("Horizontal");
            v = Input.GetAxisRaw("Vertical");
            sprint = Input.GetKey(KeyCode.LeftShift) || Input.GetKey(KeyCode.RightShift);
#else
            h = (_keyD ? 1f : 0f) - (_keyA ? 1f : 0f);
            v = (_keyW ? 1f : 0f) - (_keyS ? 1f : 0f);
            sprint = _keyShift;
#endif

            Quaternion lookRot = Quaternion.Euler(_walkPitch, _walkYaw, 0f);
            Vector3 forward = Vector3.ProjectOnPlane(lookRot * Vector3.forward, Vector3.up).normalized;
            Vector3 right = Vector3.ProjectOnPlane(lookRot * Vector3.right, Vector3.up).normalized;

            float speed = walkSpeedMetersPerSec * (sprint ? sprintMultiplier : 1f);
            Vector3 horizontalMove = (forward * v + right * h).normalized * speed;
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
            bool overHud = PointerOverUi || (showBuiltInHud && e.mousePosition.x < 330f);

            if (e.type == EventType.KeyDown)
            {
                if (e.keyCode == KeyCode.H) ToggleHudVisibility();
                else if (e.keyCode == KeyCode.W || e.keyCode == KeyCode.UpArrow) _keyW = true;
                else if (e.keyCode == KeyCode.S || e.keyCode == KeyCode.DownArrow) _keyS = true;
                else if (e.keyCode == KeyCode.A || e.keyCode == KeyCode.LeftArrow) _keyA = true;
                else if (e.keyCode == KeyCode.D || e.keyCode == KeyCode.RightArrow) _keyD = true;
                else if (e.keyCode == KeyCode.LeftShift || e.keyCode == KeyCode.RightShift) _keyShift = true;
            }
            else if (e.type == EventType.KeyUp)
            {
                if (e.keyCode == KeyCode.W || e.keyCode == KeyCode.UpArrow) _keyW = false;
                else if (e.keyCode == KeyCode.S || e.keyCode == KeyCode.DownArrow) _keyS = false;
                else if (e.keyCode == KeyCode.A || e.keyCode == KeyCode.LeftArrow) _keyA = false;
                else if (e.keyCode == KeyCode.D || e.keyCode == KeyCode.RightArrow) _keyD = false;
                else if (e.keyCode == KeyCode.LeftShift || e.keyCode == KeyCode.RightShift) _keyShift = false;
            }

            if (!_packReady || controlledCamera == null || SuspendDesktopCamera || overHud) return;

            if (e.type == EventType.MouseDrag)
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
}
