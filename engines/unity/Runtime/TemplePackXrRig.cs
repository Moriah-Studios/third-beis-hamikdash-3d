// SPDX-License-Identifier: GPL-3.0-or-later
// OpenXR (Meta Quest 2/3, PCVR) and Apple Vision Pro (PolySpatial) runtime XR rig
// for the Third Beis HaMikdash Engine Pack.
//
// Zero hard dependencies on XR plugin packages: uses Unity's built-in UnityEngine.XR APIs
// so the package compiles cleanly on desktop, mobile, Quest, and visionOS out of the box.

using System.Collections.Generic;
using UnityEngine;
using UnityEngine.XR;

namespace ThirdBeisHaMikdash.EnginePack
{
    [AddComponentMenu("Third Beis HaMikdash/Temple Pack XR Rig")]
    public sealed class TemplePackXrRig : MonoBehaviour
    {
        [Header("References")]
        [SerializeField] private TemplePackAppController appController;
        [SerializeField] private TemplePackHud hud;
        [SerializeField] private Camera xrCamera;

        [Header("XR Locomotion (1:1 Real-World Scale: 1 amah = 0.48 m)")]
        [SerializeField] private float moveSpeedMetersPerSec = 4.2f;
        [SerializeField] private float snapTurnDegrees = 30f;
        [SerializeField] private float snapTurnDeadzone = 0.65f;
        [SerializeField] private float hudDistanceMeters = 1.65f;

        [Header("Keilim Tabletop Presentation (Quest / VisionOS)")]
        [SerializeField] private float tabletopDistanceMeters = 1.15f;
        [SerializeField] private float tabletopHeightMeters = 0.95f;
        [SerializeField] private float explodeStickSpeed = 0.85f;

        private Transform _xrOrigin;
        private CharacterController _xrWalker;
        private Transform _savedCameraParent;
        private Vector3 _savedCameraLocalPos;
        private Quaternion _savedCameraLocalRot;
        private bool _hasSavedCameraTransform;
        private LineRenderer _rayLine;
        private bool _xrActive;
        private bool _snapTurnReady = true;
        private bool _prevRightGrip;
        private bool _prevRightTrigger;
        private bool _prevLeftPrimary;
        private readonly List<InputDevice> _devices = new List<InputDevice>();
        private readonly List<XRDisplaySubsystem> _displaySubsystems = new List<XRDisplaySubsystem>();

        public bool IsXrActive => _xrActive;

        private void Awake()
        {
            if (appController == null) appController = FindFirstObjectByType<TemplePackAppController>();
            if (hud == null) hud = FindFirstObjectByType<TemplePackHud>();
            if (xrCamera == null) xrCamera = Camera.main;
        }

        private void OnEnable()
        {
            if (appController != null)
            {
                appController.OnKliChanged += HandleKliChanged;
            }
        }

        private void OnDisable()
        {
            if (appController != null)
            {
                appController.OnKliChanged -= HandleKliChanged;
            }
        }

        private void Update()
        {
            bool deviceActive = IsXrDisplayRunning();
            if (deviceActive != _xrActive)
            {
                _xrActive = deviceActive;
                OnXrStateChanged(_xrActive);
            }

            if (!_xrActive) return;

            PollXrControllers();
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

        private void OnXrStateChanged(bool active)
        {
            if (appController != null)
            {
                appController.SuspendDesktopCamera = active;
            }

            if (!active)
            {
                if (_rayLine != null) _rayLine.enabled = false;
                RestoreCameraParent();
                if (hud != null && xrCamera != null)
                {
                    hud.SetWorldSpaceMode(false, xrCamera.transform, hudDistanceMeters);
                }
                return;
            }

            EnsureXrOrigin();
            EnsureRayLine();

            // Teleport XR origin BEFORE positioning the World-Space HUD so the HUD spawns in front of the user.
            if (appController != null && appController.ActiveViewMode == TemplePackAppController.ViewMode.Era)
            {
                float amah = appController.Loader != null ? appController.Loader.AmahMeters : TemplePackLoader.DefaultAmahMeters;
                TeleportXrOrigin(new Vector3(-90f * amah, 0f, 0f), 90f);
            }

            if (hud != null && xrCamera != null)
            {
                hud.SetWorldSpaceMode(true, xrCamera.transform, hudDistanceMeters);
            }
        }

        private void EnsureXrOrigin()
        {
            if (_xrOrigin == null)
            {
                var originGo = new GameObject("TempleXROrigin");
                originGo.transform.SetParent(transform, false);
                _xrOrigin = originGo.transform;

                _xrWalker = originGo.AddComponent<CharacterController>();
                _xrWalker.radius = 0.32f;
                _xrWalker.height = 1.75f;
                _xrWalker.center = new Vector3(0f, 0.875f, 0f);
                _xrWalker.stepOffset = 0.45f;
            }

            if (xrCamera != null && xrCamera.transform.parent != _xrOrigin)
            {
                _savedCameraParent = xrCamera.transform.parent;
                _savedCameraLocalPos = xrCamera.transform.localPosition;
                _savedCameraLocalRot = xrCamera.transform.localRotation;
                _hasSavedCameraTransform = true;

                xrCamera.transform.SetParent(_xrOrigin, false);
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

        private void EnsureRayLine()
        {
            if (_rayLine != null) return;
            var rayGo = new GameObject("TempleXRUIRay");
            rayGo.transform.SetParent(transform, false);
            _rayLine = rayGo.AddComponent<LineRenderer>();
            _rayLine.positionCount = 2;
            _rayLine.startWidth = 0.005f;
            _rayLine.endWidth = 0.002f;
            _rayLine.useWorldSpace = true;
            _rayLine.startColor = new Color(0.95f, 0.80f, 0.40f, 0.85f);
            _rayLine.endColor = new Color(0.95f, 0.80f, 0.40f, 0.25f);
            Shader unlit = Shader.Find("Universal Render Pipeline/Unlit") ?? Shader.Find("Sprites/Default");
            if (unlit != null) _rayLine.sharedMaterial = new Material(unlit);
            _rayLine.enabled = false;
        }

        private void OnDestroy()
        {
            if (_rayLine != null && _rayLine.sharedMaterial != null)
            {
                Destroy(_rayLine.sharedMaterial);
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

        private void PollXrControllers()
        {
            // Left controller: smooth locomotion (Era mode) + X/Menu button recenters World-Space HUD
            _devices.Clear();
            InputDevices.GetDevicesAtXRNode(XRNode.LeftHand, _devices);
            if (_devices.Count > 0)
            {
                InputDevice left = _devices[0];
                if (left.TryGetFeatureValue(CommonUsages.primary2DAxis, out Vector2 moveAxis)
                    && appController != null
                    && appController.ActiveViewMode == TemplePackAppController.ViewMode.Era
                    && moveAxis.sqrMagnitude > 0.04f)
                {
                    ApplyXrLocomotion(moveAxis);
                }

                if (left.TryGetFeatureValue(CommonUsages.primaryButton, out bool leftPrimary))
                {
                    if (leftPrimary && !_prevLeftPrimary && hud != null && xrCamera != null)
                    {
                        hud.RecenterWorldSpaceHud(xrCamera.transform, hudDistanceMeters);
                    }
                    _prevLeftPrimary = leftPrimary;
                }
            }

            // Right controller: snap-turn in Era mode; Explode slider (thumbstick Y) + X-Ray (grip) in Keilim mode
            _devices.Clear();
            InputDevices.GetDevicesAtXRNode(XRNode.RightHand, _devices);
            if (_devices.Count > 0)
            {
                InputDevice right = _devices[0];
                if (right.TryGetFeatureValue(CommonUsages.primary2DAxis, out Vector2 rightAxis))
                {
                    if (appController != null && appController.ActiveViewMode == TemplePackAppController.ViewMode.KeilimStudio)
                    {
                        if (Mathf.Abs(rightAxis.y) > 0.15f)
                        {
                            appController.SetExplode(appController.TargetExplode + rightAxis.y * explodeStickSpeed * Time.deltaTime);
                        }
                    }
                    else
                    {
                        HandleSnapTurn(rightAxis.x);
                    }
                }

                if (right.TryGetFeatureValue(CommonUsages.gripButton, out bool rightGrip))
                {
                    if (rightGrip && !_prevRightGrip && appController != null
                        && appController.ActiveViewMode == TemplePackAppController.ViewMode.KeilimStudio)
                    {
                        appController.SetXRay(!appController.IsXRayEnabled);
                    }
                    _prevRightGrip = rightGrip;
                }

                // Right-hand raycast + trigger click/drag against World-Space UGUI HUD
                UpdateRightControllerHudRay(right);
            }
            else if (_rayLine != null)
            {
                _rayLine.enabled = false;
            }
        }

        private void UpdateRightControllerHudRay(InputDevice right)
        {
            if (hud == null || !hud.IsWorldSpace || _xrOrigin == null)
            {
                if (_rayLine != null) _rayLine.enabled = false;
                return;
            }

            if (!right.TryGetFeatureValue(CommonUsages.devicePosition, out Vector3 localPos)
                || !right.TryGetFeatureValue(CommonUsages.deviceRotation, out Quaternion localRot))
            {
                if (_rayLine != null) _rayLine.enabled = false;
                return;
            }

            Vector3 worldOrigin = _xrOrigin.TransformPoint(localPos);
            Vector3 worldDir = _xrOrigin.TransformDirection(localRot * Vector3.forward);
            var ray = new Ray(worldOrigin, worldDir);

            right.TryGetFeatureValue(CommonUsages.triggerButton, out bool triggerHeld);
            bool triggerDown = triggerHeld && !_prevRightTrigger;
            bool triggerUp = !triggerHeld && _prevRightTrigger;
            _prevRightTrigger = triggerHeld;

            bool hitHud = hud.TryDispatchWorldPointer(ray, triggerDown, triggerHeld, triggerUp, out Vector3 hitPoint);
            if (_rayLine != null)
            {
                _rayLine.enabled = hitHud;
                if (hitHud)
                {
                    _rayLine.SetPosition(0, worldOrigin);
                    _rayLine.SetPosition(1, hitPoint);
                }
            }
        }

        private void ApplyXrLocomotion(Vector2 axis)
        {
            if (_xrWalker == null || xrCamera == null) return;
            Vector3 forward = Vector3.ProjectOnPlane(xrCamera.transform.forward, Vector3.up).normalized;
            Vector3 right = Vector3.ProjectOnPlane(xrCamera.transform.right, Vector3.up).normalized;
            Vector3 move = (forward * axis.y + right * axis.x) * moveSpeedMetersPerSec;
            _xrWalker.Move(move * Time.deltaTime);

            Vector3 p = _xrOrigin.position;
            if (p.y < 0f)
            {
                _xrWalker.enabled = false;
                p.y = 0f;
                _xrOrigin.position = p;
                _xrWalker.enabled = true;
            }
        }

        private void HandleSnapTurn(float xAxis)
        {
            if (_xrOrigin == null) return;
            if (Mathf.Abs(xAxis) >= snapTurnDeadzone)
            {
                if (_snapTurnReady)
                {
                    float dir = xAxis > 0f ? 1f : -1f;
                    _xrOrigin.Rotate(Vector3.up, dir * snapTurnDegrees, Space.World);
                    _snapTurnReady = false;
                }
            }
            else if (Mathf.Abs(xAxis) < 0.25f)
            {
                _snapTurnReady = true;
            }
        }
    }
}
