// SPDX-License-Identifier: GPL-3.0-or-later
// OpenXR stereo VR rig (Meta Quest 2 / Pro / 3 / 3S over Android OpenXR, PCVR over Windows OpenXR) and
// Apple Vision Pro (PolySpatial) runtime rig for the Third Beis HaMikdash Engine Pack.
//
// Zero hard dependencies on XR plugin packages: it uses only Unity's built-in UnityEngine.XR APIs
// (InputDevices, XRDisplaySubsystem, XRInputSubsystem), so the package compiles on desktop, phone, Quest and
// visionOS alike. The OpenXR plug-in itself is added to the host project only for the Quest and PCVR builds.
//
// What it does once a headset is running:
//   - an XR origin (origin > tracking space > camera) with Standing / Seated (+0.45 m) / Child (+0.35 m) height presets
//   - head and hand poses read from the XR input devices (nothing else drives the camera)
//   - smooth left-stick walking with a comfort vignette, 30 degree snap turn on the right stick
//   - parabolic golden teleport arc with a landing ring and a short fade blink (right stick forward)
//   - a laser pointer that clicks the world-space HUD (right trigger), scrolls it (right stick) and gives haptics
//   - the HUD switches to a floating World-Space panel; the left menu button shows / hides it, X recentres it

using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.XR;

namespace ThirdBeisHaMikdash.EnginePack
{
    [AddComponentMenu("Third Beis HaMikdash/Temple Pack XR Rig")]
    public sealed class TemplePackXrRig : MonoBehaviour
    {
        public enum HeightPreset { Standing, Seated, Child }

        [Header("References")]
        [SerializeField] private TemplePackAppController appController;
        [SerializeField] private TemplePackHud hud;
        [SerializeField] private Camera xrCamera;

        [Header("XR Locomotion (1:1 Real-World Scale: 1 amah = 0.48 m)")]
        [SerializeField] private float moveSpeedMetersPerSec = 3.4f;
        [SerializeField] private float snapTurnDegrees = 30f;
        [SerializeField] private float smoothTurnDegreesPerSec = 80f;
        [SerializeField] private float snapTurnDeadzone = 0.65f;
        [Tooltip("Thumbstick radius below which the left stick is ignored. The rest of the travel is rescaled to 0..1.")]
        [SerializeField, Range(0.05f, 0.4f)] private float moveDeadzone = 0.18f;
        [Tooltip("Smooth turn ignores the right stick below this horizontal tilt.")]
        [SerializeField, Range(0.05f, 0.4f)] private float smoothTurnDeadzone01 = 0.2f;
        [Tooltip("Longest frame time, in seconds, that walking and turning use. A hitch then never throws the viewer across the floor.")]
        [SerializeField, Range(0.02f, 0.1f)] private float maxComfortDelta = 0.05f;

        [Header("Quest rendering")]
        [Tooltip("Fixed foveated rendering level on Android headsets, 0 (off) to 1 (strongest). Ignored where unsupported.")]
        [SerializeField, Range(0f, 1f)] private float foveatedRenderingLevel = 0.5f;
        [SerializeField] private float hudDistanceMeters = 1.65f;

        [Header("Teleport")]
        [SerializeField] private float arcSpeedMetersPerSec = 7.5f;
        [SerializeField] private float teleportMaxDistanceMeters = 16f;
        [SerializeField] private float aimStickThreshold = 0.7f;

        [Header("Laser pointer")]
        [Tooltip("Tilts the ray down from the controller's forward axis. Tune on the device if the ray feels high or low.")]
        [SerializeField] private float pointerPitchDegrees = 0f;

        [Header("Keilim Tabletop Presentation (Quest / VisionOS)")]
        [SerializeField] private float tabletopDistanceMeters = 1.15f;
        [SerializeField] private float tabletopHeightMeters = 0.95f;
        [SerializeField] private float explodeStickSpeed = 0.85f;

        private const string PrefHeight = "ThirdBeisHaMikdash.Xr.Height";
        private const string PrefVignette = "ThirdBeisHaMikdash.Xr.Vignette";
        private const string PrefSnap = "ThirdBeisHaMikdash.Xr.SnapTurn";
        private const float SeatedLiftMeters = 0.45f;
        private const float ChildLiftMeters = 0.35f;
        private const float DeviceOriginEyeHeight = 1.65f;
        private const int ArcSteps = 44;

        private static readonly Color Gold = new Color(0.95f, 0.78f, 0.34f, 0.95f);
        private static readonly Color GoldDim = new Color(0.95f, 0.78f, 0.34f, 0.28f);
        private static readonly Color Blocked = new Color(0.9f, 0.35f, 0.25f, 0.7f);

        // Rig
        private Transform _xrOrigin;
        private Transform _trackingSpace;
        private CharacterController _xrWalker;
        private Transform _savedCameraParent;
        private Vector3 _savedCameraLocalPos;
        private Quaternion _savedCameraLocalRot;
        private bool _hasSavedCameraTransform;
        private bool _xrActive;
        private bool _floorTracking;
        private float _floorY;
        private TemplePackAppController _subscribedController;
        private string _lastGroundedEraId;
        private float _nextUnstickTime;
        private readonly Collider[] _overlapBuffer = new Collider[16];

        // Visual aids
        private LineRenderer _rayLine;
        private LineRenderer _arcLine;
        private LineRenderer _ringLine;
        private Material _lineMaterial;
        private Material _fadeMaterial;
        private Material _vignetteMaterial;
        private Transform _fadeQuad;
        private Transform _vignetteQuad;
        private Texture2D _vignetteTexture;
        private Mesh _quadMesh;

        // Input state
        private bool _snapTurnReady = true;
        private bool _prevRightGrip;
        private bool _prevRightTrigger;
        private bool _prevLeftPrimary;
        private bool _prevLeftMenu;
        private bool _aiming;
        private bool _arcValid;
        private Vector3 _arcTarget;
        private bool _blinking;
        private GameObject _lastHover;
        private float _vignetteAmount;
        private bool _hudShown = true;

        private HeightPreset _height = HeightPreset.Standing;
        private bool _vignetteEnabled = true;
        private bool _snapTurn = true;

        private readonly List<InputDevice> _devices = new List<InputDevice>();
        private readonly List<XRDisplaySubsystem> _displaySubsystems = new List<XRDisplaySubsystem>();
        private readonly List<XRInputSubsystem> _inputSubsystems = new List<XRInputSubsystem>();
        private readonly List<Vector3> _arcPoints = new List<Vector3>(ArcSteps + 2);

        public bool IsXrActive => _xrActive;
        public HeightPreset Height => _height;
        public bool ComfortVignetteEnabled => _vignetteEnabled;
        public bool SnapTurnEnabled => _snapTurn;

        /// <summary>Changes whenever a setting changes, so the HUD knows to redraw its Settings tab.</summary>
        public string SettingsKey => $"{_height}|{_vignetteEnabled}|{_snapTurn}";

        // ------------------------------------------------------------------ settings

        public void SetHeightPreset(HeightPreset preset)
        {
            _height = preset;
            PlayerPrefs.SetInt(PrefHeight, (int)preset);
            ApplyHeightOffset();
        }

        public void SetComfortVignette(bool enabled)
        {
            _vignetteEnabled = enabled;
            PlayerPrefs.SetInt(PrefVignette, enabled ? 1 : 0);
            if (!enabled) _vignetteAmount = 0f;
        }

        public void SetSnapTurn(bool enabled)
        {
            _snapTurn = enabled;
            PlayerPrefs.SetInt(PrefSnap, enabled ? 1 : 0);
        }

        private static float HeightLift(HeightPreset preset)
        {
            switch (preset)
            {
                case HeightPreset.Seated: return SeatedLiftMeters;
                case HeightPreset.Child: return ChildLiftMeters;
                default: return 0f;
            }
        }

        // ------------------------------------------------------------------ lifecycle

        private void Awake()
        {
            if (appController == null) appController = FindFirstObjectByType<TemplePackAppController>();
            if (hud == null) hud = FindFirstObjectByType<TemplePackHud>();
            if (xrCamera == null) xrCamera = Camera.main;

            _height = (HeightPreset)Mathf.Clamp(PlayerPrefs.GetInt(PrefHeight, 0), 0, 2);
            _vignetteEnabled = PlayerPrefs.GetInt(PrefVignette, 1) != 0;
            _snapTurn = PlayerPrefs.GetInt(PrefSnap, 1) != 0;
        }

        private void OnEnable()
        {
            SubscribeController(appController);
        }

        private void OnDisable()
        {
            UnsubscribeController();
            Application.onBeforeRender -= OnBeforeRender;
        }

        private void OnDestroy()
        {
            UnsubscribeController();
            Application.onBeforeRender -= OnBeforeRender;
            foreach (UnityEngine.Object owned in new UnityEngine.Object[] { _lineMaterial, _fadeMaterial, _vignetteMaterial, _vignetteTexture, _quadMesh })
            {
                if (owned != null) Destroy(owned);
            }
        }

        private void SubscribeController(TemplePackAppController controller)
        {
            if (_subscribedController == controller) return;
            UnsubscribeController();
            _subscribedController = controller;
            if (_subscribedController != null)
            {
                _subscribedController.OnKliChanged += HandleKliChanged;
                _subscribedController.EraLoaded += HandleEraLoaded;
            }
        }

        private void UnsubscribeController()
        {
            if (_subscribedController == null) return;
            _subscribedController.OnKliChanged -= HandleKliChanged;
            _subscribedController.EraLoaded -= HandleEraLoaded;
            _subscribedController = null;
        }

        private void Update()
        {
            if (appController != _subscribedController)
            {
                SubscribeController(appController);
            }

            bool deviceActive = IsXrDisplayRunning();
            if (deviceActive != _xrActive)
            {
                _xrActive = deviceActive;
                OnXrStateChanged(_xrActive);
            }

            if (!_xrActive) return;

            if (appController != null
                && appController.ActiveViewMode == TemplePackAppController.ViewMode.Era
                && appController.Loader != null)
            {
                string currentEraId = appController.Loader.CurrentEraId;
                if (!string.IsNullOrEmpty(currentEraId)
                    && !string.Equals(currentEraId, _lastGroundedEraId, System.StringComparison.Ordinal))
                {
                    RegroundForEra(currentEraId);
                }
            }

            UpdateHeadPose();
            PollXrControllers();
            UpdateVignette();
        }

        // Replaces legacy XRSettings.isDeviceActive (needs com.unity.modules.vr, absent in Unity 6 CI manifest).
        // Reuses a cached list, so no per-frame GC allocation.
        private bool IsXrDisplayRunning()
        {
            SubsystemManager.GetSubsystems(_displaySubsystems);
            for (int i = 0; i < _displaySubsystems.Count; i++)
            {
                if (_displaySubsystems[i].running) return true;
            }
            return false;
        }

        /// <summary>
        /// Turns on fixed foveated rendering on a standalone Android headset such as Meta Quest. The property is read
        /// by name, because older Unity versions or runtimes may not have it. Where it is missing, read-only or the
        /// runtime refuses it, this does nothing and the app renders at full resolution everywhere.
        /// </summary>
        private void EnableFoveatedRendering()
        {
            if (Application.platform != RuntimePlatform.Android || foveatedRenderingLevel <= 0f) return;
            try
            {
                SubsystemManager.GetSubsystems(_displaySubsystems);
                for (int i = 0; i < _displaySubsystems.Count; i++)
                {
                    XRDisplaySubsystem display = _displaySubsystems[i];
                    if (display == null || !display.running) continue;
                    System.Reflection.PropertyInfo level = display.GetType().GetProperty(
                        "foveatedRenderingLevel", System.Reflection.BindingFlags.Public | System.Reflection.BindingFlags.Instance);
                    if (level == null || !level.CanWrite || level.PropertyType != typeof(float)) continue;
                    level.SetValue(display, Mathf.Clamp01(foveatedRenderingLevel));
                }
            }
            catch (System.Exception ex)
            {
                Debug.Log($"[TemplePackXrRig] Foveated rendering is not available on this device: {ex.Message}");
            }
        }

        /// <summary>Round dead zone with the remaining travel rescaled to 0..1, so a stick at rest never drifts the viewer.</summary>
        private static Vector2 RadialDeadzone(Vector2 axis, float deadzone)
        {
            float magnitude = axis.magnitude;
            if (magnitude <= deadzone) return Vector2.zero;
            float scaled = Mathf.Clamp01((magnitude - deadzone) / (1f - deadzone));
            return axis / magnitude * scaled;
        }

        private void OnXrStateChanged(bool active)
        {
            if (appController != null)
            {
                appController.SuspendDesktopCamera = active;
            }

            if (!active)
            {
                _lastGroundedEraId = null;
                Application.onBeforeRender -= OnBeforeRender;
                SetVisualAids(false);
                RestoreCameraParent();
                if (hud != null && xrCamera != null)
                {
                    hud.SetWorldSpaceMode(false, xrCamera.transform, hudDistanceMeters);
                }
                return;
            }

            EnsureXrOrigin();
            EnsureVisualAids();
            ConfigureTrackingOrigin();
            ApplyHeightOffset();
            EnableFoveatedRendering();
            Application.onBeforeRender -= OnBeforeRender;
            Application.onBeforeRender += OnBeforeRender;

            // Teleport XR origin BEFORE positioning the World-Space HUD so the HUD spawns in front of the user.
            if (appController != null && appController.ActiveViewMode == TemplePackAppController.ViewMode.Era)
            {
                string currentEraId = appController.Loader != null ? appController.Loader.CurrentEraId : null;
                float amah = appController.Loader != null ? appController.Loader.AmahMeters : TemplePackLoader.DefaultAmahMeters;
                Vector3 initialSpawn = IsSmallSanctuaryEra(currentEraId)
                    ? new Vector3(26f * amah, _floorY, 0f)
                    : new Vector3(-90f * amah, _floorY, 0f);
                TeleportXrOrigin(initialSpawn, 90f);
                if (!string.IsNullOrEmpty(currentEraId))
                {
                    RegroundForEra(currentEraId);
                }
            }

            UpdateHeadPose();
            _hudShown = true;
            if (hud != null && xrCamera != null)
            {
                hud.SetWorldSpaceMode(true, xrCamera.transform, hudDistanceMeters);
            }
        }

        // ------------------------------------------------------------------ origin, tracking, head pose

        private void EnsureXrOrigin()
        {
            if (_xrOrigin == null)
            {
                var originGo = new GameObject("TempleXROrigin");
                originGo.transform.SetParent(transform, false);
                _xrOrigin = originGo.transform;

                var spaceGo = new GameObject("TempleXRTrackingSpace");
                spaceGo.transform.SetParent(_xrOrigin, false);
                _trackingSpace = spaceGo.transform;

                _xrWalker = originGo.AddComponent<CharacterController>();
                _xrWalker.radius = 0.32f;
                _xrWalker.height = 1.75f;
                _xrWalker.center = new Vector3(0f, 0.875f, 0f);
                _xrWalker.stepOffset = 0.45f;
            }

            if (xrCamera != null && xrCamera.transform.parent != _trackingSpace)
            {
                _savedCameraParent = xrCamera.transform.parent;
                _savedCameraLocalPos = xrCamera.transform.localPosition;
                _savedCameraLocalRot = xrCamera.transform.localRotation;
                _hasSavedCameraTransform = true;

                xrCamera.transform.SetParent(_trackingSpace, false);
                xrCamera.transform.localPosition = Vector3.zero;
                xrCamera.transform.localRotation = Quaternion.identity;
            }
        }

        private void RestoreCameraParent()
        {
            if (!_hasSavedCameraTransform || xrCamera == null) return;
            xrCamera.transform.SetParent(_savedCameraParent, false);
            xrCamera.transform.localPosition = _savedCameraLocalPos;
            xrCamera.transform.localRotation = _savedCameraLocalRot;
            _hasSavedCameraTransform = false;
        }

        /// <summary>Asks for a floor-relative tracking origin, so the height presets are measured from the floor.</summary>
        private void ConfigureTrackingOrigin()
        {
            _floorTracking = false;
            SubsystemManager.GetSubsystems(_inputSubsystems);
            for (int i = 0; i < _inputSubsystems.Count; i++)
            {
                if (_inputSubsystems[i].TrySetTrackingOriginMode(TrackingOriginModeFlags.Floor)
                    && (_inputSubsystems[i].GetTrackingOriginMode() & TrackingOriginModeFlags.Floor) != 0)
                {
                    _floorTracking = true;
                }
            }
        }

        /// <summary>Raises the tracking space for a seated or child viewer. Without a floor origin it also adds an eye height.</summary>
        private void ApplyHeightOffset()
        {
            if (_trackingSpace == null) return;
            float lift = HeightLift(_height) + (_floorTracking ? 0f : DeviceOriginEyeHeight);
            _trackingSpace.localPosition = new Vector3(0f, lift, 0f);
        }

        private void OnBeforeRender()
        {
            if (!_xrActive) return;
            UpdateHeadPose();
            if (_rayLine != null && _rayLine.enabled) UpdateLaserTransform();
        }

        /// <summary>Nothing else drives the camera, so copy the head pose onto it (what a tracked pose driver does).</summary>
        private void UpdateHeadPose()
        {
            if (xrCamera == null || _trackingSpace == null) return;
            InputDevice head = InputDevices.GetDeviceAtXRNode(XRNode.CenterEye);
            if (!head.isValid) head = InputDevices.GetDeviceAtXRNode(XRNode.Head);
            if (!head.isValid) return;

            if (head.TryGetFeatureValue(CommonUsages.centerEyePosition, out Vector3 position)
                || head.TryGetFeatureValue(CommonUsages.devicePosition, out position))
            {
                xrCamera.transform.localPosition = position;
            }
            if (head.TryGetFeatureValue(CommonUsages.centerEyeRotation, out Quaternion rotation)
                || head.TryGetFeatureValue(CommonUsages.deviceRotation, out rotation))
            {
                xrCamera.transform.localRotation = rotation;
            }

            // The collision capsule follows the head inside the play area.
            if (_xrWalker != null && _xrWalker.enabled)
            {
                _xrWalker.center = new Vector3(position.x, _xrWalker.height * 0.5f + 0.02f, position.z);
            }
        }

        public void TeleportXrOrigin(Vector3 worldPos, float yawDegrees)
        {
            EnsureXrOrigin();
            _xrWalker.enabled = false;
            _xrOrigin.position = worldPos;
            _xrOrigin.rotation = Quaternion.Euler(0f, yawDegrees, 0f);
            _xrWalker.enabled = true;
        }

        private static readonly float[] ProbeRadii = { 1.0f, 2.0f, 3.5f, 5.5f };

        private static bool IsSmallSanctuaryEra(string eraId)
        {
            return string.Equals(eraId, "mishkan", System.StringComparison.OrdinalIgnoreCase)
                || string.Equals(eraId, "shiloh", System.StringComparison.OrdinalIgnoreCase);
        }

        private void HandleEraLoaded(string eraId)
        {
            if (!_xrActive || _xrOrigin == null) return;
            RegroundForEra(eraId);
        }

        /// <summary>
        /// Re-grounds (or relocates if obstructed/out-of-bounds) the XR origin after an era switch so the viewer
        /// stands cleanly on a valid walkable floor surface instead of remaining buried under new geometry.
        /// </summary>
        public void RegroundForEra(string eraId)
        {
            if (!_xrActive || _xrOrigin == null) return;

            if (!string.IsNullOrEmpty(eraId))
            {
                _lastGroundedEraId = eraId;
            }
            Physics.SyncTransforms();

            float amah = (appController != null && appController.Loader != null)
                ? appController.Loader.AmahMeters
                : TemplePackLoader.DefaultAmahMeters;

            Vector3 currentPos = xrCamera != null ? xrCamera.transform.position : _xrOrigin.position;
            float originYaw = _xrOrigin.eulerAngles.y;
            float x = currentPos.x;
            float z = currentPos.z;

            bool smallEra = IsSmallSanctuaryEra(eraId);
            float distFromOrigin = Mathf.Sqrt(x * x + z * z);

            if (!(smallEra && distFromOrigin > 32f))
            {
                if (TryFindWalkableFloor(x, z, out float floorY))
                {
                    _floorY = floorY;
                    Vector3 target = _xrOrigin.position;
                    target.y = floorY;
                    TeleportXrOrigin(target, originYaw);
                    return;
                }

                Vector3 headOffset = currentPos - _xrOrigin.position;
                const int angleCount = 8;
                for (int r = 0; r < ProbeRadii.Length; r++)
                {
                    float radius = ProbeRadii[r];
                    for (int a = 0; a < angleCount; a++)
                    {
                        float angle = a * (Mathf.PI * 2f / angleCount);
                        float px = x + Mathf.Cos(angle) * radius;
                        float pz = z + Mathf.Sin(angle) * radius;
                        if (TryFindWalkableFloor(px, pz, out float spiralFloorY))
                        {
                            _floorY = spiralFloorY;
                            Vector3 targetOrigin = new Vector3(px - headOffset.x, spiralFloorY, pz - headOffset.z);
                            TeleportXrOrigin(targetOrigin, originYaw);
                            return;
                        }
                    }
                }
            }

            // Unity X is flipped relative to Torah/Three.js amos (+X = West, -X = East).
            // Facing the Sanctuary (West, +X in Unity) is yaw = 90f, matching OnXrStateChanged.
            if (smallEra)
            {
                Vector3 spawn = new Vector3(26f * amah, 0f, 0f);
                if (TryFindWalkableFloor(spawn.x, spawn.z, out float spawnY))
                {
                    spawn.y = spawnY;
                }
                else if (TryFindWalkableFloor(0f, 0f, out float originY))
                {
                    spawn = new Vector3(0f, originY, 0f);
                }
                _floorY = spawn.y;
                TeleportXrOrigin(spawn, 90f);
                return;
            }

            Vector3[] fallbacks =
            {
                new Vector3(-90f * amah, 0f, 0f),
                new Vector3(-45f * amah, 0f, 0f),
                Vector3.zero
            };
            for (int i = 0; i < fallbacks.Length; i++)
            {
                Vector3 candidate = fallbacks[i];
                if (TryFindWalkableFloor(candidate.x, candidate.z, out float candidateY))
                {
                    _floorY = candidateY;
                    TeleportXrOrigin(new Vector3(candidate.x, candidateY, candidate.z), 90f);
                    return;
                }
            }

            _floorY = 0f;
            TeleportXrOrigin(new Vector3(-90f * amah, 0f, 0f), 90f);
        }

        private bool IsOwnTransform(Transform t)
        {
            if (t == null) return true;
            if (t.IsChildOf(transform)) return true;
            if (_xrOrigin != null && t.IsChildOf(_xrOrigin)) return true;
            if (hud != null && t.IsChildOf(hud.transform)) return true;
            return false;
        }

        private bool IsStandingClear(float x, float floorY, float z)
        {
            Vector3 bottom = new Vector3(x, floorY + 0.45f, z);
            Vector3 top = new Vector3(x, floorY + 1.65f, z);
            int count = Physics.OverlapCapsuleNonAlloc(
                bottom, top, 0.26f, _overlapBuffer,
                Physics.DefaultRaycastLayers, QueryTriggerInteraction.Ignore);
            bool blocked = count >= _overlapBuffer.Length;
            for (int i = 0; i < count; i++)
            {
                Collider col = _overlapBuffer[i];
                _overlapBuffer[i] = null;
                if (col != null && !IsOwnTransform(col.transform))
                {
                    blocked = true;
                }
            }
            return !blocked;
        }

        private bool IsSphereEmbedded(Vector3 center, float radius)
        {
            int count = Physics.OverlapSphereNonAlloc(
                center, radius, _overlapBuffer,
                Physics.DefaultRaycastLayers, QueryTriggerInteraction.Ignore);
            bool embedded = count >= _overlapBuffer.Length;
            for (int i = 0; i < count; i++)
            {
                Collider col = _overlapBuffer[i];
                _overlapBuffer[i] = null;
                if (col != null && !IsOwnTransform(col.transform))
                {
                    embedded = true;
                }
            }
            return embedded;
        }

        private bool TryFindWalkableFloor(float x, float z, out float floorY)
        {
            floorY = 0f;
            const float rayStartY = 85f;
            const float rayMaxDistance = 160f;
            const float minUpNormal = 0.55f;
            const float preferredMaxY = 18f;

            RaycastHit[] hits = Physics.RaycastAll(
                new Vector3(x, rayStartY, z),
                Vector3.down,
                rayMaxDistance,
                Physics.DefaultRaycastLayers,
                QueryTriggerInteraction.Ignore);
            if (hits == null || hits.Length == 0) return false;

            bool hasPreferred = false;
            float bestPreferredY = float.NegativeInfinity;
            bool hasFallback = false;
            float bestFallbackY = float.NegativeInfinity;

            for (int i = 0; i < hits.Length; i++)
            {
                RaycastHit hit = hits[i];
                if (hit.collider == null || IsOwnTransform(hit.transform)) continue;
                if (hit.normal.y < minUpNormal) continue;

                float candidateY = hit.point.y;
                if (!IsStandingClear(x, candidateY, z)) continue;

                if (candidateY <= preferredMaxY)
                {
                    if (!hasPreferred || candidateY > bestPreferredY)
                    {
                        hasPreferred = true;
                        bestPreferredY = candidateY;
                    }
                }
                else
                {
                    if (!hasFallback || candidateY > bestFallbackY)
                    {
                        hasFallback = true;
                        bestFallbackY = candidateY;
                    }
                }
            }

            if (hasPreferred)
            {
                floorY = bestPreferredY;
                return true;
            }
            if (hasFallback)
            {
                floorY = bestFallbackY;
                return true;
            }
            return false;
        }

        private void HandleKliChanged(string kliId, GameObject kliRoot)
        {
            if (!_xrActive || kliRoot == null || xrCamera == null) return;

            // Present the sacred vessel at comfortable tabletop distance & height in front of the viewer
            // (matches bounded-volume tabletop inspection on Meta Quest & Apple Vision Pro).
            Vector3 flatForward = Vector3.ProjectOnPlane(xrCamera.transform.forward, Vector3.up);
            if (flatForward.sqrMagnitude < 0.001f) flatForward = Vector3.forward;
            flatForward.Normalize();

            Vector3 basePos = xrCamera.transform.position + flatForward * tabletopDistanceMeters;
            basePos.y = Mathf.Max(0.4f, xrCamera.transform.position.y - 0.55f + (tabletopHeightMeters - 0.95f));
            kliRoot.transform.position = basePos;
        }

        // ------------------------------------------------------------------ input

        private void PollXrControllers()
        {
            bool eraMode = appController != null && appController.ActiveViewMode == TemplePackAppController.ViewMode.Era;
            bool studio = appController != null && appController.ActiveViewMode == TemplePackAppController.ViewMode.KeilimStudio;

            // Left controller: smooth walking (Era mode); menu button shows / hides the panel; X recentres it.
            InputDevice left = InputDevices.GetDeviceAtXRNode(XRNode.LeftHand);
            float moveStrength = 0f;
            if (left.isValid)
            {
                if (left.TryGetFeatureValue(CommonUsages.primary2DAxis, out Vector2 rawMoveAxis) && eraMode && !_blinking)
                {
                    Vector2 moveAxis = RadialDeadzone(rawMoveAxis, moveDeadzone);
                    if (moveAxis.sqrMagnitude > 0f)
                    {
                        moveStrength = Mathf.Clamp01(moveAxis.magnitude);
                        ApplyXrLocomotion(moveAxis);
                    }
                }

                if (left.TryGetFeatureValue(CommonUsages.menuButton, out bool menu))
                {
                    if (menu && !_prevLeftMenu) ToggleHud();
                    _prevLeftMenu = menu;
                }

                if (left.TryGetFeatureValue(CommonUsages.primaryButton, out bool leftPrimary))
                {
                    if (leftPrimary && !_prevLeftPrimary && hud != null && xrCamera != null)
                    {
                        _hudShown = true;
                        hud.SetWorldHudVisible(true);
                        hud.RecenterWorldSpaceHud(xrCamera.transform, hudDistanceMeters);
                        Haptic(left, 0.25f, 0.04f);
                    }
                    _prevLeftPrimary = leftPrimary;
                }
            }

            // Right controller: laser, trigger click, thumbstick (turn, scroll, explode or teleport aim), grip X-Ray
            InputDevice right = InputDevices.GetDeviceAtXRNode(XRNode.RightHand);
            if (!right.isValid)
            {
                SetLaser(false, Vector3.zero, Vector3.zero, false);
                CancelAim();
                UpdateMoveVignette(moveStrength, 0f);
                return;
            }

            bool overHudPanel = DriveLaser(right);

            float turnStrength = 0f;
            if (right.TryGetFeatureValue(CommonUsages.primary2DAxis, out Vector2 rightAxis))
            {
                if (hud != null && hud.IsWorldHudVisible && overHudPanel && Mathf.Abs(rightAxis.y) > 0.15f)
                {
                    // Over the panel the stick scrolls it (up on the stick scrolls the list up).
                    hud.ScrollWorldPanel(-rightAxis.y * 900f * Time.deltaTime);
                    CancelAim();
                }
                else if (studio)
                {
                    CancelAim();
                    if (Mathf.Abs(rightAxis.y) > 0.15f)
                    {
                        appController.SetExplode(appController.TargetExplode + rightAxis.y * explodeStickSpeed * Time.deltaTime);
                    }
                }
                else
                {
                    turnStrength = HandleTurn(rightAxis);
                    HandleTeleportAim(right, rightAxis);
                }
            }

            if (right.TryGetFeatureValue(CommonUsages.gripButton, out bool rightGrip))
            {
                if (rightGrip && !_prevRightGrip && studio)
                {
                    appController.SetXRay(!appController.IsXRayEnabled);
                    Haptic(right, 0.3f, 0.05f);
                }
                _prevRightGrip = rightGrip;
            }

            UpdateMoveVignette(moveStrength, turnStrength);
        }

        private void ToggleHud()
        {
            if (hud == null || xrCamera == null) return;
            _hudShown = !_hudShown;
            hud.SetWorldHudVisible(_hudShown);
            if (_hudShown) hud.RecenterWorldSpaceHud(xrCamera.transform, hudDistanceMeters);
        }

        /// <summary>The ray of a controller in world space, in the pose the HUD and teleport arc use.</summary>
        private bool TryGetRay(InputDevice device, out Ray ray)
        {
            ray = default;
            if (_trackingSpace == null
                || !device.TryGetFeatureValue(CommonUsages.devicePosition, out Vector3 localPos)
                || !device.TryGetFeatureValue(CommonUsages.deviceRotation, out Quaternion localRot))
            {
                return false;
            }
            Quaternion aim = localRot * Quaternion.Euler(pointerPitchDegrees, 0f, 0f);
            ray = new Ray(_trackingSpace.TransformPoint(localPos), _trackingSpace.TransformDirection(aim * Vector3.forward));
            return true;
        }

        private Ray _laserRay;

        /// <summary>
        /// Points the golden laser at the world-space HUD, clicks with the trigger and plays haptics.
        /// Returns true while the laser is over the side panel.
        /// </summary>
        private bool DriveLaser(InputDevice right)
        {
            if (hud == null || !hud.IsWorldSpace || !hud.IsWorldHudVisible || !TryGetRay(right, out Ray ray))
            {
                SetLaser(false, Vector3.zero, Vector3.zero, false);
                _lastHover = null;
                _prevRightTrigger = false;
                return false;
            }

            right.TryGetFeatureValue(CommonUsages.triggerButton, out bool triggerHeld);
            bool triggerDown = triggerHeld && !_prevRightTrigger;
            bool triggerUp = !triggerHeld && _prevRightTrigger;
            _prevRightTrigger = triggerHeld;

            bool hit = hud.TryDispatchWorldPointer(ray, triggerDown, triggerHeld, triggerUp, out Vector3 hitPoint);
            GameObject hover = hit ? hud.HoveredSelectable : null;
            if (hover != _lastHover)
            {
                if (hover != null) Haptic(right, 0.12f, 0.03f);
                _lastHover = hover;
            }
            if (hit && triggerDown && hover != null) Haptic(right, 0.55f, 0.06f);

            // Show the laser while it is on the panel, and a short stub while the panel is the only thing to point at.
            Vector3 end = hit ? hitPoint : ray.origin + ray.direction * 0.9f;
            SetLaser(!_aiming, ray.origin, end, hit);
            _laserRay = ray;
            return hit && hud.IsPointerOverWorldPanel;
        }

        // ------------------------------------------------------------------ locomotion

        private void ApplyXrLocomotion(Vector2 axis)
        {
            if (_xrWalker == null || xrCamera == null || _xrOrigin == null) return;
            Vector3 forward = Vector3.ProjectOnPlane(xrCamera.transform.forward, Vector3.up).normalized;
            Vector3 right = Vector3.ProjectOnPlane(xrCamera.transform.right, Vector3.up).normalized;
            float dt = Mathf.Min(Time.deltaTime, maxComfortDelta);
            Vector3 delta = (forward * axis.y + right * axis.x) * (moveSpeedMetersPerSec * dt);
            float expectedDist = new Vector2(delta.x, delta.z).magnitude;

            Vector3 before = _xrOrigin.position;
            _xrWalker.Move(delta);
            Vector3 after = _xrOrigin.position;
            float movedDist = Vector2.Distance(new Vector2(before.x, before.z), new Vector2(after.x, after.z));

            if (expectedDist > 0.002f && movedDist < expectedDist * 0.05f)
            {
                TryUnstickOrigin();
            }

            Vector3 p = _xrOrigin.position;
            if (!Mathf.Approximately(p.y, _floorY))
            {
                _xrWalker.enabled = false;
                p.y = _floorY;
                _xrOrigin.position = p;
                _xrWalker.enabled = true;
            }
        }

        private void TryUnstickOrigin()
        {
            if (Time.unscaledTime < _nextUnstickTime || _xrOrigin == null) return;

            Vector3 head = xrCamera != null ? xrCamera.transform.position : _xrOrigin.position;
            float originY = _xrOrigin.position.y;

            // Case 1: Buried under a floor above the current origin height.
            RaycastHit[] hits = Physics.RaycastAll(
                new Vector3(head.x, head.y + 4f, head.z),
                Vector3.down,
                8f,
                Physics.DefaultRaycastLayers,
                QueryTriggerInteraction.Ignore);

            bool foundFloorAbove = false;
            float nearestFloorY = float.PositiveInfinity;
            if (hits != null)
            {
                for (int i = 0; i < hits.Length; i++)
                {
                    RaycastHit hit = hits[i];
                    if (hit.collider == null || IsOwnTransform(hit.transform)) continue;
                    if (hit.normal.y < 0.55f) continue;
                    if (hit.point.y <= originY + 0.6f) continue;
                    if (!IsStandingClear(head.x, hit.point.y, head.z)) continue;
                    if (hit.point.y < nearestFloorY)
                    {
                        foundFloorAbove = true;
                        nearestFloorY = hit.point.y;
                    }
                }
            }

            if (foundFloorAbove)
            {
                _nextUnstickTime = Time.unscaledTime + 0.4f;
                _floorY = nearestFloorY;
                Vector3 lifted = _xrOrigin.position;
                lifted.y = nearestFloorY;
                TeleportXrOrigin(lifted, _xrOrigin.eulerAngles.y);
                return;
            }

            // Case 2: Embedded inside a collider (inner sphere smaller than CharacterController radius
            // so brushing a normal wall does not trigger a re-ground).
            Vector3 torso = new Vector3(head.x, originY + 0.9f, head.z);
            if (IsSphereEmbedded(torso, 0.2f))
            {
                _nextUnstickTime = Time.unscaledTime + 0.4f;
                string eraId = !string.IsNullOrEmpty(_lastGroundedEraId)
                    ? _lastGroundedEraId
                    : (appController != null && appController.Loader != null ? appController.Loader.CurrentEraId : null);
                RegroundForEra(eraId);
            }
        }

        /// <summary>Snap turn by 30 degrees, or smooth turn when snap turn is off. Returns how hard the viewer is turning (0..1).</summary>
        private float HandleTurn(Vector2 axis)
        {
            if (_xrOrigin == null) return 0f;
            float xAxis = axis.x;
            // Pushing the stick forward aims a teleport. A slightly crooked push must not also turn the viewer.
            bool mostlySideways = Mathf.Abs(xAxis) > Mathf.Abs(axis.y) * 1.25f;
            if (_aiming || !mostlySideways)
            {
                if (Mathf.Abs(xAxis) < 0.25f) _snapTurnReady = true;
                return 0f;
            }

            if (!_snapTurn)
            {
                if (Mathf.Abs(xAxis) < smoothTurnDeadzone01) return 0f;
                float scaled = Mathf.Sign(xAxis) * Mathf.Clamp01((Mathf.Abs(xAxis) - smoothTurnDeadzone01) / (1f - smoothTurnDeadzone01));
                RotateAroundHead(scaled * smoothTurnDegreesPerSec * Mathf.Min(Time.deltaTime, maxComfortDelta));
                return Mathf.Clamp01(Mathf.Abs(scaled));
            }

            if (Mathf.Abs(xAxis) >= snapTurnDeadzone)
            {
                if (_snapTurnReady)
                {
                    RotateAroundHead((xAxis > 0f ? 1f : -1f) * snapTurnDegrees);
                    _snapTurnReady = false;
                }
            }
            else if (Mathf.Abs(xAxis) < 0.25f)
            {
                _snapTurnReady = true;
            }
            return 0f;
        }

        /// <summary>Turns the origin around the viewer's head, so the viewer does not swing sideways.</summary>
        private void RotateAroundHead(float degrees)
        {
            Vector3 pivot = xrCamera != null ? xrCamera.transform.position : _xrOrigin.position;
            _xrWalker.enabled = false;
            _xrOrigin.RotateAround(pivot, Vector3.up, degrees);
            _xrWalker.enabled = true;
        }

        // ------------------------------------------------------------------ teleport

        private void HandleTeleportAim(InputDevice right, Vector2 axis)
        {
            // Push the stick past the threshold to aim. Aiming goes on until the stick falls back, then the viewer lands.
            bool startAim = axis.y > aimStickThreshold && Mathf.Abs(axis.x) < 0.6f;
            bool holdAim = _aiming && axis.y > 0.35f;
            if (_blinking || appController == null || appController.ActiveViewMode != TemplePackAppController.ViewMode.Era)
            {
                CancelAim();
                return;
            }

            if (startAim || holdAim)
            {
                if (!_aiming)
                {
                    _aiming = true;
                    SetLaser(false, Vector3.zero, Vector3.zero, false);
                }
                if (TryGetRay(right, out Ray ray))
                {
                    _arcValid = ComputeArc(ray, out _arcTarget);
                    DrawArc(_arcValid);
                }
                return;
            }

            if (_aiming)
            {
                bool land = _arcValid;
                Vector3 target = _arcTarget;
                CancelAim();
                if (land)
                {
                    Haptic(right, 0.6f, 0.1f);
                    StartCoroutine(BlinkTo(target));
                }
            }
        }

        private void CancelAim()
        {
            if (!_aiming && !(_arcLine != null && _arcLine.enabled)) return;
            _aiming = false;
            _arcValid = false;
            if (_arcLine != null) _arcLine.enabled = false;
            if (_ringLine != null) _ringLine.enabled = false;
        }

        /// <summary>Follows a thrown parabola from the hand until it meets a floor or a wall. True when the landing spot is free.</summary>
        private bool ComputeArc(Ray ray, out Vector3 target)
        {
            _arcPoints.Clear();
            target = ray.origin;
            Vector3 position = ray.origin;
            Vector3 velocity = ray.direction * arcSpeedMetersPerSec;
            const float step = 0.045f;
            _arcPoints.Add(position);

            bool landed = false;
            for (int i = 0; i < ArcSteps; i++)
            {
                velocity += Physics.gravity * step;
                Vector3 next = position + velocity * step;

                if (Physics.Linecast(position, next, out RaycastHit hit, Physics.DefaultRaycastLayers, QueryTriggerInteraction.Ignore))
                {
                    _arcPoints.Add(hit.point);
                    target = hit.point;
                    landed = hit.normal.y > 0.6f; // a floor or step, not a wall
                    break;
                }
                if (next.y <= _floorY)
                {
                    float t = Mathf.InverseLerp(position.y, next.y, _floorY);
                    target = Vector3.Lerp(position, next, t);
                    target.y = _floorY;
                    _arcPoints.Add(target);
                    landed = true;
                    break;
                }
                _arcPoints.Add(next);
                position = next;
            }

            if (!landed) return false;
            Vector3 flat = target - xrCamera.transform.position;
            flat.y = 0f;
            if (flat.magnitude > teleportMaxDistanceMeters) return false;
            // The spot must be free of walls for a standing adult.
            return !Physics.CheckCapsule(target + Vector3.up * 0.4f, target + Vector3.up * 1.6f, 0.3f,
                Physics.DefaultRaycastLayers, QueryTriggerInteraction.Ignore);
        }

        private void DrawArc(bool valid)
        {
            EnsureVisualAids();
            _arcLine.startColor = _arcLine.endColor = valid ? Gold : Blocked;
            _arcLine.positionCount = _arcPoints.Count;
            for (int i = 0; i < _arcPoints.Count; i++) _arcLine.SetPosition(i, _arcPoints[i]);
            _arcLine.enabled = true;

            // Landing ring: flat circle on the floor, 0.3 m radius.
            _ringLine.startColor = _ringLine.endColor = valid ? Gold : Blocked;
            const int segments = 28;
            _ringLine.positionCount = segments;
            Vector3 centre = _arcPoints.Count > 0 ? _arcPoints[_arcPoints.Count - 1] + Vector3.up * 0.02f : Vector3.zero;
            for (int i = 0; i < segments; i++)
            {
                float angle = i * Mathf.PI * 2f / segments;
                _ringLine.SetPosition(i, centre + new Vector3(Mathf.Cos(angle), 0f, Mathf.Sin(angle)) * 0.3f);
            }
            _ringLine.enabled = true;
        }

        /// <summary>Fades out, moves the viewer so that the head stands on the target, and fades back in.</summary>
        private IEnumerator BlinkTo(Vector3 target)
        {
            _blinking = true;
            yield return Fade(0f, 1f, 0.09f);

            Vector3 head = xrCamera != null ? xrCamera.transform.position : _xrOrigin.position;
            Vector3 shift = target - new Vector3(head.x, _floorY, head.z);
            shift.y = target.y - _xrOrigin.position.y;
            _xrWalker.enabled = false;
            _xrOrigin.position += shift;
            _xrWalker.enabled = true;

            yield return Fade(1f, 0f, 0.14f);
            _blinking = false;
        }

        private IEnumerator Fade(float from, float to, float seconds)
        {
            for (float t = 0f; t < seconds; t += Time.unscaledDeltaTime)
            {
                SetFade(Mathf.Lerp(from, to, t / seconds));
                yield return null;
            }
            SetFade(to);
        }

        // ------------------------------------------------------------------ comfort vignette and fade (camera-attached meshes)

        /// <summary>Walking and smooth turning darken the edges of the view. It eases in fast and out slowly.</summary>
        private void UpdateMoveVignette(float moveStrength, float turnStrength)
        {
            if (!_vignetteEnabled)
            {
                _vignetteTarget = 0f;
                return;
            }
            _vignetteTarget = Mathf.Clamp01(Mathf.Max(moveStrength * 0.9f, turnStrength * 0.75f));
        }

        private float _vignetteTarget;

        private void UpdateVignette()
        {
            float rate = _vignetteTarget > _vignetteAmount ? 7f : 2.6f;
            _vignetteAmount = Mathf.MoveTowards(_vignetteAmount, _vignetteTarget, rate * Time.unscaledDeltaTime);
            if (_vignetteQuad == null) return;

            bool visible = _vignetteEnabled && _vignetteAmount > 0.01f;
            if (_vignetteQuad.gameObject.activeSelf != visible) _vignetteQuad.gameObject.SetActive(visible);
            if (!visible) return;
            // A big quad leaves the whole view clear, a small one covers the edges.
            float size = Mathf.Lerp(2.4f, 0.8f, _vignetteAmount);
            _vignetteQuad.localScale = new Vector3(size, size, 1f);
        }

        private void SetFade(float alpha)
        {
            if (_fadeQuad == null) return;
            alpha = Mathf.Clamp01(alpha);
            _fadeQuad.gameObject.SetActive(alpha > 0.002f);
            if (_fadeMaterial != null) _fadeMaterial.color = new Color(0f, 0f, 0f, alpha);
        }

        // ------------------------------------------------------------------ visuals

        private void EnsureVisualAids()
        {
            if (_lineMaterial == null)
            {
                Shader unlit = Shader.Find("Sprites/Default") ?? Shader.Find("Universal Render Pipeline/Unlit");
                if (unlit == null) return;
                _lineMaterial = new Material(unlit) { name = "TempleXRLine", renderQueue = 3500 };
                _fadeMaterial = new Material(unlit) { name = "TempleXRFade", renderQueue = 4000, color = new Color(0f, 0f, 0f, 0f) };
                _vignetteMaterial = new Material(unlit) { name = "TempleXRVignette", renderQueue = 3990 };
                _vignetteTexture = MakeVignetteTexture();
                _vignetteMaterial.mainTexture = _vignetteTexture;
                _vignetteMaterial.color = Color.white;
            }

            if (_rayLine == null) _rayLine = MakeLine("TempleXRUIRay", 0.006f, 0.0025f, Gold, GoldDim, 2);
            if (_arcLine == null) _arcLine = MakeLine("TempleXRTeleportArc", 0.014f, 0.014f, Gold, Gold, 2);
            if (_ringLine == null)
            {
                _ringLine = MakeLine("TempleXRLandingRing", 0.03f, 0.03f, Gold, Gold, 28);
                _ringLine.loop = true;
            }

            if (xrCamera != null)
            {
                if (_quadMesh == null) _quadMesh = MakeQuadMesh();
                if (_fadeQuad == null) _fadeQuad = MakeCameraQuad("TempleXRFade", _fadeMaterial, 0.32f, 2.6f);
                if (_vignetteQuad == null) _vignetteQuad = MakeCameraQuad("TempleXRComfortVignette", _vignetteMaterial, 0.3f, 2.4f);
                _fadeQuad.gameObject.SetActive(false);
                _vignetteQuad.gameObject.SetActive(false);
            }
        }

        private LineRenderer MakeLine(string name, float startWidth, float endWidth, Color start, Color end, int points)
        {
            var go = new GameObject(name);
            go.transform.SetParent(transform, false);
            var line = go.AddComponent<LineRenderer>();
            line.positionCount = points;
            line.startWidth = startWidth;
            line.endWidth = endWidth;
            line.useWorldSpace = true;
            line.startColor = start;
            line.endColor = end;
            line.numCapVertices = 4;
            line.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            line.receiveShadows = false;
            if (_lineMaterial != null) line.sharedMaterial = _lineMaterial;
            line.enabled = false;
            return line;
        }

        /// <summary>A quad parented to the camera. Overlay canvases do not render in a headset, so fades are meshes.</summary>
        private Transform MakeCameraQuad(string name, Material material, float distance, float size)
        {
            var go = new GameObject(name);
            go.transform.SetParent(xrCamera.transform, false);
            go.transform.localPosition = new Vector3(0f, 0f, distance);
            go.transform.localScale = new Vector3(size, size, 1f);
            go.AddComponent<MeshFilter>().sharedMesh = _quadMesh;
            var renderer = go.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = material;
            renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            renderer.receiveShadows = false;
            return go.transform;
        }

        private static Mesh MakeQuadMesh()
        {
            var mesh = new Mesh { name = "TempleXRQuad" };
            mesh.vertices = new[]
            {
                new Vector3(-0.5f, -0.5f, 0f), new Vector3(-0.5f, 0.5f, 0f), new Vector3(0.5f, 0.5f, 0f), new Vector3(0.5f, -0.5f, 0f)
            };
            mesh.uv = new[] { new Vector2(0f, 0f), new Vector2(0f, 1f), new Vector2(1f, 1f), new Vector2(1f, 0f) };
            mesh.triangles = new[] { 0, 1, 2, 0, 2, 3 };
            mesh.RecalculateBounds();
            return mesh;
        }

        /// <summary>Clear in the middle, soft dark ring, solid dark in the corners.</summary>
        private static Texture2D MakeVignetteTexture()
        {
            const int size = 128;
            var pixels = new Color32[size * size];
            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float dx = (x + 0.5f) / size * 2f - 1f;
                    float dy = (y + 0.5f) / size * 2f - 1f;
                    float r = Mathf.Sqrt(dx * dx + dy * dy);
                    float alpha = Mathf.SmoothStep(0f, 1f, Mathf.InverseLerp(0.55f, 0.95f, r));
                    pixels[y * size + x] = new Color32(0, 0, 0, (byte)Mathf.RoundToInt(alpha * 255f));
                }
            }
            var texture = new Texture2D(size, size, TextureFormat.RGBA32, false)
            {
                wrapMode = TextureWrapMode.Clamp,
                filterMode = FilterMode.Bilinear,
                hideFlags = HideFlags.HideAndDontSave
            };
            texture.SetPixels32(pixels);
            texture.Apply(false, true);
            return texture;
        }

        private void SetVisualAids(bool on)
        {
            if (on) return;
            if (_rayLine != null) _rayLine.enabled = false;
            if (_arcLine != null) _arcLine.enabled = false;
            if (_ringLine != null) _ringLine.enabled = false;
            if (_fadeQuad != null) _fadeQuad.gameObject.SetActive(false);
            if (_vignetteQuad != null) _vignetteQuad.gameObject.SetActive(false);
            _aiming = false;
            _blinking = false;
            _vignetteAmount = 0f;
            _vignetteTarget = 0f;
        }

        private void SetLaser(bool visible, Vector3 start, Vector3 end, bool onPanel)
        {
            if (_rayLine == null) return;
            _rayLine.enabled = visible;
            if (!visible) return;
            _rayLine.SetPosition(0, start);
            _rayLine.SetPosition(1, end);
            _rayLine.startColor = onPanel ? Gold : GoldDim;
        }

        /// <summary>Re-reads the controller just before rendering, so the laser does not lag behind the hand.</summary>
        private void UpdateLaserTransform()
        {
            InputDevice right = InputDevices.GetDeviceAtXRNode(XRNode.RightHand);
            if (!right.isValid || !TryGetRay(right, out Ray ray)) return;
            _rayLine.SetPosition(0, ray.origin);
            Vector3 end = _rayLine.GetPosition(1);
            float length = Mathf.Max(0.3f, Vector3.Distance(_laserRay.origin, end));
            _rayLine.SetPosition(1, ray.origin + ray.direction * length);
        }

        // ------------------------------------------------------------------ haptics

        private static void Haptic(InputDevice device, float amplitude, float seconds)
        {
            if (!device.isValid) return;
            if (device.TryGetHapticCapabilities(out HapticCapabilities capabilities) && capabilities.supportsImpulse)
            {
                device.SendHapticImpulse(0u, Mathf.Clamp01(amplitude), seconds);
            }
        }
    }
}
