// SPDX-License-Identifier: GPL-3.0-or-later
// Bilingual (English / Hebrew RTL) uGUI HUD for the Third Beis HaMikdash Unity Engine Pack, in the
// obsidian-and-gold style of the web app.
//
// Built entirely in code, so it needs no prefabs. On a phone one canvas unit is one dp:
//   - portrait: one-row top bar and a bottom sheet that leaves the scene visible above it
//   - landscape, tablet landscape and desktop: the same content in a side panel
//   - Meta Quest / visionOS: the desktop layout on a floating World-Space panel

using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace ThirdBeisHaMikdash.EnginePack
{
    [AddComponentMenu("Third Beis HaMikdash/Temple Pack HUD")]
    public sealed class TemplePackHud : MonoBehaviour
    {
        [Header("References")]
        [SerializeField] private TemplePackAppController appController;
        [Tooltip("Optional font covering Hebrew (U+0590-U+05FF) and Latin. Leave empty for the bundled Frank Ruhl Libre.")]
        [SerializeField] private Font customFont;

        private const string BundledFontPath = "ThirdBeisHaMikdash/FrankRuhlLibre-Medium";
        private const int PackDownloadMegabytes = 126;
        private const float Margin = 8f;
        private const float SheetMaxWidth = 640f;
        private const float SidePanelWidth = 380f;
        private const float SheetHeightFraction = 0.52f;
        private const float PanelAnimationSpeed = 11f;

        // Colours of the web app
        private static readonly Color Obsidian = new Color32(11, 10, 13, 255);
        private static readonly Color Glass = new Color32(13, 11, 8, 240);
        private static readonly Color Hairline = new Color32(224, 190, 90, 107);
        private static readonly Color Gold = new Color32(224, 190, 90, 255);
        private static readonly Color Ivory = new Color32(246, 239, 224, 255);
        private static readonly Color Dim = new Color32(205, 194, 172, 255);
        private static readonly Color InkOnGold = new Color32(26, 20, 9, 255);
        private static readonly Color ButtonFill = new Color32(38, 33, 25, 255);
        private static readonly Color ActiveFill = new Color32(70, 56, 24, 255);
        private static readonly Color TrackFill = new Color32(78, 70, 55, 255);
        private static readonly Color ErrorFill = new Color32(58, 20, 14, 250);
        private static readonly Color ErrorEdge = new Color32(240, 134, 92, 255);
        private static readonly Color ErrorText = new Color32(255, 214, 196, 255);

        private enum Tab { Eras, Views, Keilim, Sources }
        private enum ButtonStyle { Plain, Active, Primary, Quiet }

        private struct Metrics
        {
            public float Control;
            public int Title, Head, Body, Small;
        }

        private static readonly Metrics TouchMetrics = new Metrics { Control = 50f, Title = 30, Head = 18, Body = 16, Small = 14 };
        private static readonly Metrics DesktopMetrics = new Metrics { Control = 38f, Title = 30, Head = 17, Body = 15, Small = 13 };

        private Canvas _canvas;
        private CanvasScaler _scaler;
        private RectTransform _canvasRect;
        private Font _font;
        private Sprite _roundFill, _roundEdge, _circleFill, _circleEdge;
        private Metrics _m;

        // Screen state the layout was last built for
        private Vector2Int _screenSize;
        private Rect _screenSafeArea;
        private Vector2 _units;
        private bool _touchUi;
        private bool _sheet;
        private bool _isWorldSpace;
        private float _bottomInset, _rightInset;

        private RectTransform _safe, _controls, _topBar, _panel, _panelSkirt;
        private RectTransform _welcome, _welcomeCard, _welcomeContent;
        private RectTransform _stick, _toast;
        private GameObject _restoreButton, _handle, _tabRow, _detailRow, _statusPill, _errorBanner, _modePill, _titleItem;
        private ScrollRect _scroll;
        private RectTransform _content;
        private HudText _eraBadge, _title, _langLabel, _keilimLabel, _restoreLabel, _statusLabel, _toastLabel;
        private HudText _errorHeadline, _errorDetail, _errorRetryLabel;
        private GameObject _errorRetry;
        private HudText _welcomeEnglish, _welcomeBody, _welcomeNote, _welcomeProgress, _welcomeError, _welcomeErrorDetail;
        private HudText _welcomePrimaryLabel, _welcomeSecondaryLabel, _welcomeLangLabel;
        private GameObject _welcomeBar, _welcomeErrorBox, _welcomePrimary, _welcomeSecondary;
        private RectTransform _welcomeFill;
        private HudText _orbitLabel, _walkLabel, _explodeLabel, _backLabel;
        private Image _orbitBg, _walkBg, _keilimBg;
        private readonly HudText[] _tabLabels = new HudText[4];
        private readonly GameObject[] _tabMarks = new GameObject[4];
        private Slider _explodeSlider;
        private TouchStick _stickInput;

        private Tab _tab = Tab.Eras;
        private bool _panelOpen;
        private bool _panelTouched;
        private float _panelAmount;
        private float _sheetDrag;
        private string _panelKey;
        private string _detailSourceId = "";
        private string _detailPartId = "";
        private bool _detailFromTap;
        private readonly List<string> _alsoHere = new List<string>();
        private float _listScroll;
        private bool _filterSourcesByEra = true;
        private bool _hudHidden;
        private bool _sceneShown;
        private bool _walkHintShown;
        private float _toastUntil;

        private readonly List<RaycastResult> _xrRaycastResults = new List<RaycastResult>();
        private Slider _xrDraggingSlider;

        public Canvas HudCanvas => _canvas;
        public bool IsWorldSpace => _isWorldSpace;

        private bool IsHebrew => appController != null && appController.Loader != null && appController.Loader.Language == "he";
        private string T(string en, string he) => IsHebrew ? he : en;
        private string Lang => IsHebrew ? "he" : "en";

        // ------------------------------------------------------------------ scale

        /// <summary>Physical pixels per dp on this screen.</summary>
        public static float PixelsPerDp() => ComputePixelsPerDp(Screen.width, Screen.height, Screen.dpi);

        internal static float ComputePixelsPerDp(int width, int height, float dpi)
        {
            float shortEdge = Mathf.Max(1, Mathf.Min(width, height));
            // Some devices report no density or a wrong one. Keep the short edge between 320 and 900 dp.
            float scale = dpi > 0f ? dpi / 160f : shortEdge / 411f;
            return Mathf.Clamp(scale, shortEdge / 900f, shortEdge / 320f);
        }

        /// <summary>Physical pixels per canvas unit: dp for touch, a compact 1080p reference for desktop.</summary>
        internal static float ComputeScale(int width, int height, float dpi, bool touch)
        {
            return touch
                ? ComputePixelsPerDp(width, height, dpi)
                : Mathf.Max(1f, Mathf.Min(width / 1920f, height / 1080f));
        }

        /// <summary>A bottom sheet suits any canvas that is taller than wide or too narrow for a side panel.</summary>
        internal static bool UsesBottomSheet(Vector2 units) => units.x < units.y || units.x < 560f;

        private static bool DetectTouch()
        {
            if (Application.isMobilePlatform) return true;
#if ENABLE_LEGACY_INPUT_MANAGER
            // A touch laptop gets the touch layout from its first touch on.
            return Input.touchSupported && Input.touchCount > 0;
#else
            return false;
#endif
        }

        // ------------------------------------------------------------------ lifecycle

        private void Awake()
        {
            if (appController == null) appController = FindFirstObjectByType<TemplePackAppController>();
            if (appController != null) appController.ShowBuiltInHud = false;

            _font = ResolveFont();
            _roundFill = MakeSprite(64, 22f, 0f, 220f, 23f);
            _roundEdge = MakeSprite(64, 22f, 2.4f, 220f, 23f);
            _circleFill = MakeSprite(256, 127f, 0f, 100f, 0f);
            _circleEdge = MakeSprite(256, 127f, 4f, 100f, 0f);
            _touchUi = DetectTouch();

            EnsureEventSystem();
            BuildCanvas();
            BuildHud();
        }

        private void OnEnable()
        {
            if (appController != null)
            {
                appController.OnStateChanged += RefreshUi;
                appController.OnExplodeChanged += HandleExplodeChanged;
                appController.OnToggleHudRequested += HandleToggleHudRequested;
                appController.OnSourcesTapped += HandleSourcesTapped;
                appController.OnKliPartTapped += HandleKliPartTapped;
                appController.OnExitHint += HandleExitHint;
                appController.BackHandler = HandleBack;
            }
            RefreshUi();
        }

        private void OnDisable()
        {
            if (appController == null) return;
            appController.OnStateChanged -= RefreshUi;
            appController.OnExplodeChanged -= HandleExplodeChanged;
            appController.OnToggleHudRequested -= HandleToggleHudRequested;
            appController.OnSourcesTapped -= HandleSourcesTapped;
            appController.OnKliPartTapped -= HandleKliPartTapped;
            appController.OnExitHint -= HandleExitHint;
            appController.BackHandler = null;
            appController.ViewShift = Vector2.zero;
            appController.SetTouchMoveInput(Vector2.zero);
        }

        private void OnDestroy()
        {
            foreach (Sprite sprite in new[] { _roundFill, _roundEdge, _circleFill, _circleEdge })
            {
                if (sprite == null) continue;
                Destroy(sprite.texture);
                Destroy(sprite);
            }
        }

        private void Update()
        {
            if (!_isWorldSpace && !_touchUi && DetectTouch())
            {
                _touchUi = true;
                BuildHud();
                RefreshUi();
            }
            else if (_screenSize.x != Screen.width || _screenSize.y != Screen.height || _screenSafeArea != Screen.safeArea)
            {
                ApplyLayout();
                RefreshUi();
            }

            AnimatePanel();

            if (_toast.gameObject.activeSelf && Time.unscaledTime > _toastUntil) _toast.gameObject.SetActive(false);

            if (appController == null) return;
            EventSystem es = EventSystem.current;
            bool overUi = es != null && es.IsPointerOverGameObject();
#if ENABLE_LEGACY_INPUT_MANAGER
            for (int i = 0; es != null && !overUi && i < Input.touchCount; i++)
            {
                overUi = es.IsPointerOverGameObject(Input.GetTouch(i).fingerId);
            }
#endif
            appController.PointerOverUi = overUi;
        }

        private void LateUpdate()
        {
            if (!_welcome.gameObject.activeSelf) return;
            // Grow the card with its text, but never past the screen. Then its content scrolls.
            float available = ((RectTransform)_welcomeCard.parent).rect.height - 2f * Margin;
            float height = Mathf.Min(LayoutUtility.GetPreferredHeight(_welcomeContent), available);
            if (height > 1f && Mathf.Abs(_welcomeCard.sizeDelta.y - height) > 0.5f)
            {
                _welcomeCard.sizeDelta = new Vector2(_welcomeCard.sizeDelta.x, height);
            }
        }

        // ------------------------------------------------------------------ controller events

        private void HandleToggleHudRequested()
        {
            _hudHidden = !_hudHidden;
            RefreshUi();
        }

        private void HandleExplodeChanged(float value)
        {
            if (_explodeLabel != null) _explodeLabel.Set(ExplodeText(value), IsHebrew);
            if (_explodeSlider != null) _explodeSlider.SetValueWithoutNotify(value);
        }

        private string ExplodeText(float value)
        {
            int percent = Mathf.RoundToInt(value * 100f);
            return T($"Exploded view: {percent}%", $"תצוגה מפורקת: {percent}%");
        }

        private void HandleSourcesTapped(IReadOnlyList<string> sourceIds)
        {
            if (sourceIds == null || sourceIds.Count == 0 || _hudHidden) return;
            _alsoHere.Clear();
            _alsoHere.AddRange(sourceIds);
            _tab = Tab.Sources;
            _detailPartId = "";
            _detailFromTap = true;
            OpenSource(sourceIds[0]);
            SetPanelOpen(true);
        }

        private void HandleKliPartTapped(string partId)
        {
            if (_hudHidden) return;
            _tab = Tab.Keilim;
            _detailSourceId = "";
            _detailPartId = partId;
            _detailFromTap = true;
            SetPanelOpen(true);
        }

        private void HandleExitHint()
        {
            ShowToast(T("Press Back again to leave", "לחצו שוב על חזרה כדי לצאת"), 2.5f);
        }

        /// <summary>Android Back: show a hidden HUD again, or close the open card or panel.</summary>
        private bool HandleBack()
        {
            if (_hudHidden)
            {
                _hudHidden = false;
                RefreshUi();
                return true;
            }
            if (_welcome.gameObject.activeSelf || !_panelOpen) return false;
            // On a desktop the side panel is part of the layout, so Escape only leaves an open card.
            if (!_touchUi && !HasDetail) return false;
            if (HasDetail && !_detailFromTap) CloseDetail();
            else
            {
                ClearDetail();
                SetPanelOpen(!_touchUi);
            }
            return true;
        }

        // ------------------------------------------------------------------ world space (XR)

        /// <summary>
        /// Switches the HUD between Screen Space Overlay (desktop/mobile) and a floating
        /// World Space panel (Meta Quest OpenXR / Apple Vision Pro).
        /// </summary>
        public void SetWorldSpaceMode(bool enabled, Transform anchorCamera, float distanceMeters = 1.65f)
        {
            if (_canvas == null) return;
            bool changed = _isWorldSpace != enabled;
            _isWorldSpace = enabled;

            if (enabled)
            {
                _canvas.renderMode = RenderMode.WorldSpace;
                _canvas.worldCamera = anchorCamera != null ? anchorCamera.GetComponent<Camera>() : Camera.main;
                _canvasRect.sizeDelta = new Vector2(1440f, 840f);
                _canvasRect.localScale = Vector3.one * 0.0011f;
                TryAttachTrackedDeviceRaycaster();
                RecenterWorldSpaceHud(anchorCamera, distanceMeters);
            }
            else
            {
                _canvas.renderMode = RenderMode.ScreenSpaceOverlay;
                _canvasRect.localScale = Vector3.one;
                _canvasRect.localPosition = Vector3.zero;
                _canvasRect.localRotation = Quaternion.identity;
            }

            if (!changed) return;
            BuildHud();
            RefreshUi();
        }

        /// <summary>
        /// Built-in zero-dependency XR ray interaction against this World-Space UGUI Canvas:
        /// intersects <paramref name="worldRay"/> with the canvas plane and dispatches button clicks
        /// and slider drags even when Unity XR Interaction Toolkit (XRI) is not installed.
        /// </summary>
        public bool TryDispatchWorldPointer(Ray worldRay, bool triggerDown, bool triggerHeld, bool triggerUp, out Vector3 worldHitPoint)
        {
            worldHitPoint = Vector3.zero;
            if (!_isWorldSpace || _canvasRect == null || _canvas == null) return false;

            Plane canvasPlane = new Plane(-_canvasRect.forward, _canvasRect.position);
            if (!canvasPlane.Raycast(worldRay, out float enter) || enter <= 0f || enter > 10f)
            {
                if (triggerUp) _xrDraggingSlider = null;
                return false;
            }

            worldHitPoint = worldRay.GetPoint(enter);
            Vector3 localPoint = _canvasRect.InverseTransformPoint(worldHitPoint);
            if (!_canvasRect.rect.Contains(new Vector2(localPoint.x, localPoint.y)))
            {
                if (triggerUp) _xrDraggingSlider = null;
                return false;
            }

            if (_xrDraggingSlider != null)
            {
                if (triggerHeld)
                {
                    UpdateSliderFromWorldPoint(_xrDraggingSlider, worldHitPoint);
                }
                if (triggerUp)
                {
                    _xrDraggingSlider = null;
                }
                return true;
            }

            if (!triggerDown) return true;

            Camera cam = _canvas.worldCamera != null ? _canvas.worldCamera : Camera.main;
            if (cam == null || EventSystem.current == null) return true;

            var pointerData = new PointerEventData(EventSystem.current)
            {
                position = cam.WorldToScreenPoint(worldHitPoint)
            };

            _xrRaycastResults.Clear();
            GraphicRaycaster gr = _canvas.GetComponent<GraphicRaycaster>();
            if (gr != null) gr.Raycast(pointerData, _xrRaycastResults);

            foreach (RaycastResult hit in _xrRaycastResults)
            {
                if (hit.gameObject == null) continue;
                Slider slider = hit.gameObject.GetComponentInParent<Slider>();
                if (slider != null && slider.interactable)
                {
                    _xrDraggingSlider = slider;
                    UpdateSliderFromWorldPoint(slider, worldHitPoint);
                    return true;
                }
                Button btn = hit.gameObject.GetComponentInParent<Button>();
                if (btn != null && btn.interactable)
                {
                    btn.onClick?.Invoke();
                    return true;
                }
            }

            return true;
        }

        private static void UpdateSliderFromWorldPoint(Slider slider, Vector3 worldHitPoint)
        {
            if (slider == null) return;
            RectTransform rt = slider.GetComponent<RectTransform>();
            if (rt == null) return;
            Vector3 local = rt.InverseTransformPoint(worldHitPoint);
            float t = Mathf.InverseLerp(rt.rect.xMin, rt.rect.xMax, local.x);
            if (slider.direction == Slider.Direction.RightToLeft) t = 1f - t;
            slider.value = Mathf.Lerp(slider.minValue, slider.maxValue, Mathf.Clamp01(t));
        }

        private void TryAttachTrackedDeviceRaycaster()
        {
            if (_canvas == null) return;
            Type xriRaycaster = Type.GetType(
                "UnityEngine.XR.Interaction.Toolkit.UI.TrackedDeviceGraphicRaycaster, Unity.XR.Interaction.Toolkit");
            if (xriRaycaster != null && _canvas.GetComponent(xriRaycaster) == null)
            {
                _canvas.gameObject.AddComponent(xriRaycaster);
            }
        }

        public void RecenterWorldSpaceHud(Transform anchorCamera, float distanceMeters = 1.65f)
        {
            if (!_isWorldSpace || _canvas == null || anchorCamera == null) return;
            Vector3 flatForward = Vector3.ProjectOnPlane(anchorCamera.forward, Vector3.up);
            if (flatForward.sqrMagnitude < 0.001f) flatForward = Vector3.forward;
            flatForward.Normalize();

            Vector3 pos = anchorCamera.position + flatForward * distanceMeters;
            pos.y = anchorCamera.position.y - 0.05f;
            _canvas.transform.position = pos;
            _canvas.transform.rotation = Quaternion.LookRotation(flatForward, Vector3.up);
        }

        // ------------------------------------------------------------------ fonts, canvas

        private Font ResolveFont()
        {
            if (customFont != null) return customFont;

            // Frank Ruhl Libre (SIL OFL 1.1), also the Hebrew face of the web app.
            Font bundled = Resources.Load<Font>(BundledFontPath);
            if (bundled != null) return bundled;

            // CreateDynamicFontFromOSFont returns a font even for names that are not installed, so
            // keep only names this device has. On Android the Hebrew face is one of the first two.
            var installed = new HashSet<string>(Font.GetOSInstalledFontNames(), StringComparer.OrdinalIgnoreCase);
            var names = new List<string>();
            foreach (string name in new[]
            {
                "Noto Sans Hebrew", "Droid Sans Hebrew", "Frank Ruhl Libre", "David", "Arial Hebrew", "Arial",
                "Roboto", "Helvetica", "DejaVu Sans", "Liberation Sans"
            })
            {
                if (installed.Contains(name)) names.Add(name);
            }
            Font system = names.Count > 0 ? Font.CreateDynamicFontFromOSFont(names.ToArray(), 16) : null;
            return system != null ? system : Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
        }

        private static void EnsureEventSystem()
        {
            if (EventSystem.current != null) return;
            var esGo = new GameObject("TempleEventSystem");
            esGo.AddComponent<EventSystem>();

#if ENABLE_LEGACY_INPUT_MANAGER
            esGo.AddComponent<StandaloneInputModule>();
#else
            // Use reflection so the package works in Input System-only projects without a hard assembly reference.
            Type newInputModule = Type.GetType("UnityEngine.InputSystem.UI.InputSystemUIInputModule, Unity.InputSystem");
            if (newInputModule != null)
            {
                esGo.AddComponent(newInputModule);
            }
            else
            {
                esGo.AddComponent<StandaloneInputModule>();
            }
#endif
        }

        private void BuildCanvas()
        {
            var canvasGo = new GameObject("TemplePackHUDCanvas");
            canvasGo.transform.SetParent(transform, false);
            _canvas = canvasGo.AddComponent<Canvas>();
            _canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            _canvas.sortingOrder = 20;

            _scaler = canvasGo.AddComponent<CanvasScaler>();
            _scaler.uiScaleMode = CanvasScaler.ScaleMode.ConstantPixelSize;
            _scaler.dynamicPixelsPerUnit = 2f; // sharper text on the World-Space panel

            canvasGo.AddComponent<GraphicRaycaster>();
            _canvasRect = canvasGo.GetComponent<RectTransform>();
        }

        /// <summary>Builds every widget for the current input type. Rotation and resizing only call ApplyLayout.</summary>
        private void BuildHud()
        {
            ClearChildren(_canvasRect);
            _m = _touchUi && !_isWorldSpace ? TouchMetrics : DesktopMetrics;
            _panelKey = null;
            _explodeLabel = null;
            _explodeSlider = null;

            _safe = CreateRect("SafeArea", _canvasRect);
            _controls = CreateRect("Controls", _safe);
            BuildStick();
            BuildModePill();
            BuildNotices();
            BuildPanel();
            BuildTopBar();
            BuildRestoreButton();
            BuildWelcome();
            BuildToast();
            ApplyLayout();
        }

        private void ApplyLayout()
        {
            _screenSize = new Vector2Int(Screen.width, Screen.height);
            _screenSafeArea = Screen.safeArea;

            Vector2 anchorMin = Vector2.zero;
            Vector2 anchorMax = Vector2.one;
            if (_isWorldSpace)
            {
                _units = _canvasRect.sizeDelta;
            }
            else
            {
                float scale = ComputeScale(Screen.width, Screen.height, Screen.dpi, _touchUi);
                _scaler.scaleFactor = scale;
                _units = new Vector2(Screen.width, Screen.height) / scale;
                if (_screenSafeArea.width > 1f && _screenSafeArea.height > 1f)
                {
                    anchorMin = new Vector2(
                        Mathf.Clamp01(_screenSafeArea.xMin / Screen.width),
                        Mathf.Clamp01(_screenSafeArea.yMin / Screen.height));
                    anchorMax = new Vector2(
                        Mathf.Clamp01(_screenSafeArea.xMax / Screen.width),
                        Mathf.Clamp01(_screenSafeArea.yMax / Screen.height));
                }
                if (EventSystem.current != null && _touchUi)
                {
                    // The default of 10 pixels turns most taps on a dense screen into scrolls.
                    EventSystem.current.pixelDragThreshold = Mathf.Max(10, Mathf.RoundToInt(8f * scale));
                }
            }

            foreach (RectTransform safe in new[] { _safe, (RectTransform)_welcomeCard.parent, (RectTransform)_toast.parent })
            {
                safe.anchorMin = anchorMin;
                safe.anchorMax = anchorMax;
                safe.offsetMin = Vector2.zero;
                safe.offsetMax = Vector2.zero;
            }
            _bottomInset = anchorMin.y * _units.y;
            _rightInset = (1f - anchorMax.x) * _units.x;
            Vector2 safeSize = Vector2.Scale(_units, anchorMax - anchorMin);
            _sheet = UsesBottomSheet(_units);

            float barHeight = _m.Control + 12f;
            Place(_topBar, new Vector2(0f, 1f), new Vector2(1f, 1f), new Vector2(Margin, -Margin - barHeight), new Vector2(-Margin, -Margin));
            _titleItem.SetActive(safeSize.x >= 620f);

            float panelTop = barHeight + 2f * Margin;
            if (_sheet)
            {
                _panel.anchorMin = _panel.anchorMax = _panel.pivot = new Vector2(0.5f, 0f);
                _panel.sizeDelta = new Vector2(
                    Mathf.Min(safeSize.x, SheetMaxWidth),
                    Mathf.Min(Mathf.Max(safeSize.y * SheetHeightFraction, 260f), safeSize.y - panelTop));
            }
            else
            {
                _panel.anchorMin = new Vector2(1f, 0f);
                _panel.anchorMax = _panel.pivot = new Vector2(1f, 1f);
                _panel.sizeDelta = new Vector2(Mathf.Min(SidePanelWidth, safeSize.x * 0.44f), -panelTop - Margin);
            }
            // The sheet runs on behind the gesture bar, with its lower corners off the screen.
            _panelSkirt.offsetMin = new Vector2(0f, _sheet ? -_bottomInset - 16f : 0f);

            float handleHeight = _sheet ? 22f : 0f;
            _handle.SetActive(_sheet);
            foreach (GameObject row in new[] { _tabRow, _detailRow })
            {
                Place((RectTransform)row.transform, new Vector2(0f, 1f), Vector2.one,
                    new Vector2(6f, -handleHeight - _m.Control - 4f), new Vector2(-6f, -handleHeight - 2f));
            }
            RectTransform header = (RectTransform)_handle.transform.parent;
            Place(header, new Vector2(0f, 1f), Vector2.one, new Vector2(0f, -handleHeight - _m.Control - 6f), Vector2.zero);
            Place((RectTransform)_scroll.transform, Vector2.zero, Vector2.one,
                new Vector2(2f, 2f), new Vector2(-2f, -handleHeight - _m.Control - 7f));

            _welcomeCard.sizeDelta = new Vector2(Mathf.Min(safeSize.x - 2f * Margin, 460f), Mathf.Max(_welcomeCard.sizeDelta.y, 200f));

            if (!_panelTouched) _panelOpen = !_touchUi && !_sheet;
            _panelAmount = _panelOpen ? 1f : 0f;
            _sheetDrag = 0f;
            PlacePanel();
        }

        // ------------------------------------------------------------------ panel motion

        private void SetPanelOpen(bool open)
        {
            _panelOpen = open;
            _panelTouched = true;
            RefreshUi();
        }

        private bool PanelAvailable => !_hudHidden && appController != null && appController.IsPackReady
            && !_welcome.gameObject.activeSelf;

        private void AnimatePanel()
        {
            float target = _panelOpen && PanelAvailable ? 1f : 0f;
            if (Mathf.Approximately(_panelAmount, target) && _sheetDrag <= 0f) return;
            _panelAmount = Mathf.Lerp(_panelAmount, target, 1f - Mathf.Exp(-PanelAnimationSpeed * Mathf.Min(Time.unscaledDeltaTime, 0.05f)));
            if (Mathf.Abs(_panelAmount - target) < 0.004f) _panelAmount = target;
            PlacePanel();
        }

        private void PlacePanel()
        {
            float hidden = 1f - _panelAmount;
            bool visible = _panelAmount > 0f;
            if (_panel.gameObject.activeSelf != visible) _panel.gameObject.SetActive(visible);

            float top = _m.Control + 12f + 2f * Margin;
            Vector2 shift;
            if (_sheet)
            {
                float height = _panel.sizeDelta.y;
                float offset = Mathf.Max(0f, _sheetDrag) + hidden * (height + _bottomInset + 20f);
                _panel.anchoredPosition = new Vector2(0f, -offset);
                float covered = Mathf.Max(0f, height - offset);
                Place(_controls, Vector2.zero, Vector2.one, new Vector2(0f, covered), new Vector2(0f, -top));
                shift = new Vector2(0f, covered > 0f ? (covered + _bottomInset) / _units.y : 0f);
            }
            else
            {
                float width = _panel.sizeDelta.x + Margin;
                float offset = hidden * (width + _rightInset + 20f);
                _panel.anchoredPosition = new Vector2(offset - Margin, -top);
                float covered = Mathf.Max(0f, width - offset);
                Place(_controls, Vector2.zero, Vector2.one, Vector2.zero, new Vector2(-covered, -top));
                shift = new Vector2(covered > 0f ? -(covered + _rightInset) / _units.x : 0f, 0f);
            }
            if (appController != null) appController.ViewShift = _isWorldSpace ? Vector2.zero : shift;
        }

        private void DragSheet(float units)
        {
            if (!_sheet) return;
            _sheetDrag = Mathf.Max(0f, _sheetDrag - units);
            PlacePanel();
        }

        private void EndSheetDrag(float unitsPerSecond)
        {
            if (!_sheet) return;
            bool close = _sheetDrag > _panel.sizeDelta.y * 0.28f || (unitsPerSecond < -700f && _sheetDrag > 12f);
            // Hand the dragged distance over to the open/close animation.
            _panelAmount = Mathf.Clamp01(1f - _sheetDrag / (_panel.sizeDelta.y + _bottomInset + 20f));
            _sheetDrag = 0f;
            if (close) SetPanelOpen(false);
        }

        // ------------------------------------------------------------------ building blocks of the HUD

        private void BuildTopBar()
        {
            _topBar = CreateBox("TopBar", _safe, Glass, Hairline).rectTransform;
            HorizontalLayoutGroup row = AddRow(_topBar.gameObject, 6f, 6);
            row.childForceExpandHeight = true;

            GameObject menu = CreateButton("MenuBtn", _topBar, null, ToggleMenu, ButtonStyle.Plain, out _, out _);
            SetWidth(menu, _m.Control);
            for (int i = -1; i <= 1; i++)
            {
                // Drawn, so that it needs no icon glyph in the font.
                Image bar = CreateImage("Bar", menu.transform, _roundFill, Gold);
                bar.pixelsPerUnitMultiplier = 8f;
                Ignore(bar.gameObject);
                CenterRect(bar.rectTransform, new Vector2(20f, 2.5f), new Vector2(0f, i * 6.5f));
            }

            _title = CreateText("Title", _topBar, _m.Head, Gold, false);
            _titleItem = _title.gameObject;
            SetWidth(_titleItem, 190f);

            GameObject era = CreateButton("EraBtn", _topBar, "", () => ToggleTab(Tab.Eras), ButtonStyle.Plain, out _eraBadge, out _);
            _eraBadge.color = Gold;
            SetWidth(era, 0f, 1f);

            GameObject lang = CreateButton("LangBtn", _topBar, "", ToggleLanguage, ButtonStyle.Plain, out _langLabel, out _);
            SetWidth(lang, _touchUi ? 54f : 62f);

            GameObject keilim = CreateButton("KeilimBtn", _topBar, "", ToggleKeilim, ButtonStyle.Plain, out _keilimLabel, out _keilimBg);
            SetWidth(keilim, 88f);
        }

        private void BuildPanel()
        {
            _panel = CreateRect("Panel", _safe);
            Image skirt = CreateBox("Background", _panel, Glass, Hairline);
            _panelSkirt = skirt.rectTransform;
            skirt.raycastTarget = true;

            RectTransform header = CreateRect("Header", _panel);
            // An invisible graphic lets the whole header take the drag.
            Image grip = header.gameObject.AddComponent<Image>();
            grip.color = Color.clear;
            SheetDrag drag = header.gameObject.AddComponent<SheetDrag>();
            drag.Canvas = _canvas;
            drag.Dragged = DragSheet;
            drag.Released = EndSheetDrag;

            Image handle = CreateImage("Handle", header, _roundFill, Dim);
            handle.pixelsPerUnitMultiplier = 4f;
            handle.raycastTarget = false;
            handle.rectTransform.anchorMin = handle.rectTransform.anchorMax = new Vector2(0.5f, 1f);
            handle.rectTransform.sizeDelta = new Vector2(48f, 5f);
            handle.rectTransform.anchoredPosition = new Vector2(0f, -12f);
            _handle = handle.gameObject;

            RectTransform tabs = CreateRect("Tabs", header);
            _tabRow = tabs.gameObject;
            AddRow(_tabRow, 2f, 0).childForceExpandHeight = true;
            for (int i = 0; i < 4; i++)
            {
                Tab tab = (Tab)i;
                GameObject button = CreateButton($"Tab{tab}", tabs, "", () => SelectTab(tab), ButtonStyle.Quiet, out _tabLabels[i], out _);
                SetWidth(button, 0f, 1f);
                Image mark = CreateImage("Mark", button.transform, null, Gold);
                mark.raycastTarget = false;
                Ignore(mark.gameObject);
                Place(mark.rectTransform, Vector2.zero, new Vector2(1f, 0f), new Vector2(10f, 2f), new Vector2(-10f, 4f));
                _tabMarks[i] = mark.gameObject;
            }
            AddCloseButton(tabs);

            RectTransform detail = CreateRect("DetailBar", header);
            _detailRow = detail.gameObject;
            AddRow(_detailRow, 2f, 0).childForceExpandHeight = true;
            GameObject back = CreateButton("BackBtn", detail, "", CloseDetail, ButtonStyle.Quiet, out _backLabel, out _);
            _backLabel.color = Gold;
            SetWidth(back, 130f);
            SetWidth(CreateRect("Spacer", detail).gameObject, 0f, 1f);
            AddCloseButton(detail);

            _content = CreateScroll("Scroll", _panel, out _scroll);
        }

        private void AddCloseButton(Transform parent)
        {
            GameObject close = CreateButton("CloseBtn", parent, "\u00D7", () =>
            {
                ClearDetail();
                SetPanelOpen(false);
            }, ButtonStyle.Quiet, out HudText label, out _);
            label.fontSize = _m.Head + 8;
            SetWidth(close, _m.Control);
        }

        private void BuildStick()
        {
            const float size = 132f;
            Image ring = CreateImage("WalkStick", _controls, _circleFill, new Color(Obsidian.r, Obsidian.g, Obsidian.b, 0.42f));
            ring.type = Image.Type.Simple;
            _stick = ring.rectTransform;
            _stick.anchorMin = _stick.anchorMax = Vector2.zero;
            _stick.pivot = new Vector2(0.5f, 0.5f);
            _stick.sizeDelta = new Vector2(size, size);
            _stick.anchoredPosition = new Vector2(20f + size * 0.5f, 20f + size * 0.5f);

            Image edge = CreateImage("Edge", _stick, _circleEdge, Hairline);
            edge.type = Image.Type.Simple;
            edge.raycastTarget = false;
            Image knob = CreateImage("Knob", _stick, _circleFill, new Color(Gold.r, Gold.g, Gold.b, 0.72f));
            knob.type = Image.Type.Simple;
            knob.raycastTarget = false;
            CenterRect(knob.rectTransform, new Vector2(56f, 56f), Vector2.zero);

            _stickInput = ring.gameObject.AddComponent<TouchStick>();
            _stickInput.Knob = knob.rectTransform;
            _stickInput.Radius = size * 0.5f - 24f;
            _stickInput.Moved = move =>
            {
                if (appController != null) appController.SetTouchMoveInput(move);
            };
        }

        private void BuildModePill()
        {
            Image pill = CreateBox("ModePill", _controls, Glass, Hairline);
            _modePill = pill.gameObject;
            pill.rectTransform.anchorMin = pill.rectTransform.anchorMax = pill.rectTransform.pivot = new Vector2(1f, 0f);
            pill.rectTransform.sizeDelta = new Vector2(2f * 74f + 10f, _m.Control + 8f);
            pill.rectTransform.anchoredPosition = new Vector2(-12f, 20f);
            HorizontalLayoutGroup row = AddRow(_modePill, 2f, 4);
            row.childForceExpandHeight = true;
            SetWidth(CreateButton("OrbitBtn", pill.transform, "", () => SetMode(TemplePackAppController.CameraControlMode.Orbit),
                ButtonStyle.Quiet, out _orbitLabel, out _orbitBg), 0f, 1f);
            SetWidth(CreateButton("WalkBtn", pill.transform, "", () => SetMode(TemplePackAppController.CameraControlMode.Walk),
                ButtonStyle.Quiet, out _walkLabel, out _walkBg), 0f, 1f);
        }

        /// <summary>Loading and error messages. They stay outside the panel, so nothing can cover them.</summary>
        private void BuildNotices()
        {
            RectTransform stack = CreateRect("Notices", _controls);
            Place(stack, new Vector2(0f, 1f), Vector2.one, Vector2.zero, Vector2.zero);
            stack.pivot = new Vector2(0.5f, 1f);
            VerticalLayoutGroup column = AddColumn(stack.gameObject, 8f, 0);
            column.padding = new RectOffset((int)Margin, (int)Margin, 0, 0);
            column.childAlignment = TextAnchor.UpperCenter;
            column.childForceExpandWidth = false;
            stack.gameObject.AddComponent<ContentSizeFitter>().verticalFit = ContentSizeFitter.FitMode.PreferredSize;

            Image status = CreateBox("StatusPill", stack, Glass, Hairline);
            status.raycastTarget = false;
            _statusPill = status.gameObject;
            AddColumn(_statusPill, 0f, 12);
            _statusLabel = CreateText("Label", status.transform, _m.Body, Gold, false, TextAnchor.MiddleCenter);

            Image error = CreateBox("ErrorBanner", stack, ErrorFill, ErrorEdge);
            _errorBanner = error.gameObject;
            AddColumn(_errorBanner, 6f, 12);
            SetWidth(_errorBanner, 440f);
            _errorHeadline = CreateText("Headline", error.transform, _m.Body, ErrorText, true);
            _errorDetail = CreateText("Detail", error.transform, _m.Small, ErrorText, true);
            RectTransform buttons = CreateRect("Buttons", error.transform);
            AddRow(buttons.gameObject, 8f, 0);
            _errorRetry = CreateButton("RetryBtn", buttons, "", Retry, ButtonStyle.Primary, out _errorRetryLabel, out _);
            SetWidth(_errorRetry, 0f, 1f);
            SetWidth(CreateButton("DismissBtn", buttons, "\u00D7", () => appController.DismissError(), ButtonStyle.Plain, out _, out _), _m.Control);
        }

        private void BuildRestoreButton()
        {
            _restoreButton = CreateButton("RestoreHudBtn", _safe, "", () =>
            {
                _hudHidden = false;
                RefreshUi();
            }, ButtonStyle.Plain, out _restoreLabel, out _);
            RectTransform rt = (RectTransform)_restoreButton.transform;
            rt.anchorMin = rt.anchorMax = rt.pivot = new Vector2(1f, 1f);
            rt.sizeDelta = new Vector2(96f, _m.Control);
            rt.anchoredPosition = new Vector2(-Margin, -Margin);
        }

        private void BuildToast()
        {
            RectTransform layer = CreateRect("ToastLayer", _canvasRect);
            Image box = CreateBox("Toast", layer, Glass, Hairline);
            box.raycastTarget = false;
            _toast = box.rectTransform;
            _toast.anchorMin = _toast.anchorMax = _toast.pivot = new Vector2(0.5f, 0f);
            _toast.anchoredPosition = new Vector2(0f, 176f);
            AddColumn(_toast.gameObject, 0f, 12);
            ContentSizeFitter fitter = _toast.gameObject.AddComponent<ContentSizeFitter>();
            fitter.horizontalFit = ContentSizeFitter.FitMode.PreferredSize;
            fitter.verticalFit = ContentSizeFitter.FitMode.PreferredSize;
            _toastLabel = CreateText("Label", _toast, _m.Body, Ivory, false, TextAnchor.MiddleCenter);
            _toast.gameObject.SetActive(false);
        }

        private void ShowToast(string text, float seconds)
        {
            _toastLabel.Set(text, IsHebrew);
            _toastUntil = Time.unscaledTime + seconds;
            _toast.gameObject.SetActive(true);
        }

        private void BuildWelcome()
        {
            Image scrim = CreateImage("Welcome", _canvasRect, null, new Color(Obsidian.r, Obsidian.g, Obsidian.b, 0.97f));
            _welcome = scrim.rectTransform;
            RectTransform safe = CreateRect("SafeArea", _welcome);
            Image card = CreateBox("Card", safe, Glass, Hairline);
            _welcomeCard = card.rectTransform;
            _welcomeCard.anchorMin = _welcomeCard.anchorMax = _welcomeCard.pivot = new Vector2(0.5f, 0.5f);
            _welcomeCard.sizeDelta = new Vector2(360f, 380f);

            _welcomeContent = CreateScroll("Scroll", _welcomeCard, out _);
            VerticalLayoutGroup column = _welcomeContent.GetComponent<VerticalLayoutGroup>();
            column.padding = new RectOffset(20, 20, 22, 18);
            column.spacing = 12f;

            HudText hebrew = CreateText("TitleHe", _welcomeContent, _m.Title, Gold, true, TextAnchor.MiddleCenter);
            hebrew.Set("בית המקדש השלישי", true);
            _welcomeEnglish = CreateText("TitleEn", _welcomeContent, _m.Head + 1, Ivory, true, TextAnchor.MiddleCenter);
            _welcomeEnglish.Set("Third Beis HaMikdash", false);
            _welcomeBody = CreateText("Body", _welcomeContent, _m.Body, Ivory, true, TextAnchor.MiddleCenter);
            _welcomeNote = CreateText("Note", _welcomeContent, _m.Small, Dim, true, TextAnchor.MiddleCenter);

            Image errorBox = CreateBox("Error", _welcomeContent, ErrorFill, ErrorEdge);
            _welcomeErrorBox = errorBox.gameObject;
            AddColumn(_welcomeErrorBox, 4f, 12);
            _welcomeError = CreateText("Headline", errorBox.transform, _m.Body, ErrorText, true, TextAnchor.MiddleCenter);
            _welcomeErrorDetail = CreateText("Detail", errorBox.transform, _m.Small, ErrorText, true, TextAnchor.MiddleCenter);

            _welcomeProgress = CreateText("Progress", _welcomeContent, _m.Body, Gold, true, TextAnchor.MiddleCenter);
            Image track = CreateImage("ProgressTrack", _welcomeContent, _roundFill, TrackFill);
            track.pixelsPerUnitMultiplier = 2f;
            _welcomeBar = track.gameObject;
            SetHeight(_welcomeBar, 10f);
            Element(_welcomeBar).preferredHeight = 10f; // below the natural size of the sprite
            Image fill = CreateImage("Fill", track.transform, _roundFill, Gold);
            fill.pixelsPerUnitMultiplier = 2f;
            _welcomeFill = fill.rectTransform;

            _welcomePrimary = CreateButton("DownloadBtn", _welcomeContent, "", PressWelcomePrimary, ButtonStyle.Primary, out _welcomePrimaryLabel, out _);
            _welcomeSecondary = CreateButton("SecondaryBtn", _welcomeContent, "", PressWelcomeSecondary, ButtonStyle.Plain, out _welcomeSecondaryLabel, out _);
            CreateButton("LangBtn", _welcomeContent, "", ToggleLanguage, ButtonStyle.Quiet, out _welcomeLangLabel, out _);
            _welcomeLangLabel.color = Gold;
        }

        // ------------------------------------------------------------------ actions

        private void ToggleMenu()
        {
            ClearDetail();
            SetPanelOpen(!_panelOpen);
        }

        private void ToggleTab(Tab tab)
        {
            bool close = _panelOpen && _tab == tab && !HasDetail;
            ClearDetail();
            _tab = tab;
            SetPanelOpen(!close);
        }

        private void SelectTab(Tab tab)
        {
            ClearDetail();
            _tab = tab;
            RefreshUi();
        }

        private void ToggleLanguage()
        {
            if (appController != null) appController.SetLanguage(IsHebrew ? "en" : "he");
        }

        private void ToggleKeilim()
        {
            if (appController == null || !appController.IsPackReady || appController.IsBusy) return;
            ClearDetail();
            if (appController.ActiveViewMode == TemplePackAppController.ViewMode.KeilimStudio)
            {
                _tab = Tab.Eras;
                appController.ReturnToLastEra();
                return;
            }
            _tab = Tab.Keilim;
            _panelOpen = true;
            _panelTouched = true;
            _ = appController.SwitchToKeilimAsync("aron_habris");
        }

        private void SetMode(TemplePackAppController.CameraControlMode mode)
        {
            if (appController == null || !appController.IsPackReady) return;
            appController.SetCameraMode(mode);
            RefreshUi();
            if (mode != TemplePackAppController.CameraControlMode.Walk || _walkHintShown) return;
            _walkHintShown = true;
            ShowToast(_touchUi
                ? T("Use the stick to walk. Drag to look around.", "הג׳ויסטיק להליכה, גרירה להסתכלות")
                : T("Walk with W A S D. Drag to look around.", "מקשי החצים להליכה, גרירה להסתכלות"), 4f);
        }

        private void Retry()
        {
            if (appController != null) _ = appController.RetryAsync();
        }

        private void PressWelcomePrimary()
        {
            if (appController == null || appController.IsBusy) return;
            if (appController.CanRetry) _ = appController.RetryAsync();
            else _ = appController.DownloadAndInitializeAsync();
        }

        private void PressWelcomeSecondary()
        {
            if (appController == null) return;
            if (appController.IsBusy) appController.CancelDownload();
            else _ = appController.DownloadAndInitializeAsync();
        }

        private bool HasDetail => _detailSourceId.Length > 0 || _detailPartId.Length > 0;

        private void OpenSource(string sourceId)
        {
            if (!HasDetail && _content != null) _listScroll = _content.anchoredPosition.y;
            _detailSourceId = sourceId ?? "";
            _detailPartId = "";
            RefreshUi();
        }

        private void ClearDetail()
        {
            _detailSourceId = "";
            _detailPartId = "";
            _detailFromTap = false;
            _alsoHere.Clear();
            _listScroll = 0f;
        }

        private void CloseDetail()
        {
            float scroll = _detailFromTap ? 0f : _listScroll;
            ClearDetail();
            _listScroll = scroll;
            RefreshUi();
        }

        // ------------------------------------------------------------------ refresh

        public void RefreshUi()
        {
            // The controller creates its loader in Awake, which may run after this component is enabled.
            if (appController == null || appController.Loader == null || _welcome == null) return;
            bool he = IsHebrew;
            TemplePackLoader loader = appController.Loader;
            bool studio = appController.ActiveViewMode == TemplePackAppController.ViewMode.KeilimStudio;
            bool hasError = !string.IsNullOrEmpty(appController.ErrorMessage);

            // The opening screen stays until there is something to look at.
            if (appController.IsPackReady && loader != null && !hasError
                && (loader.CurrentEraRoot != null || appController.CurrentKliId.Length > 0)
                && !appController.IsBusy)
            {
                _sceneShown = true;
            }
            bool welcome = !appController.IsPackReady || !_sceneShown;
            _welcome.gameObject.SetActive(welcome);
            if (welcome) RefreshWelcome(hasError);

            _topBar.gameObject.SetActive(!welcome && !_hudHidden);
            _restoreButton.SetActive(!welcome && _hudHidden);
            _restoreLabel.Set(T("Show", "הצגה"), he);

            _topBar.GetComponent<HorizontalLayoutGroup>().reverseArrangement = he;
            _tabRow.GetComponent<HorizontalLayoutGroup>().reverseArrangement = he;
            _detailRow.GetComponent<HorizontalLayoutGroup>().reverseArrangement = he;
            _title.Set(T("Third Beis HaMikdash", "בית המקדש השלישי"), he);
            _langLabel.Set(he ? "EN" : "עב", !he);
            _keilimLabel.Set(studio ? T("Mikdash", "המקדש") : T("Keilim", "כלים"), he);
            _keilimBg.color = studio ? ActiveFill : ButtonFill;
            _eraBadge.Set(BadgeText(studio), he);

            // Walk stick and camera mode
            bool walking = appController.ActiveCameraMode == TemplePackAppController.CameraControlMode.Walk;
            bool scene = !welcome && !_isWorldSpace;
            _stick.gameObject.SetActive(scene && walking && _touchUi);
            _modePill.SetActive(scene && !studio && !_hudHidden);
            _orbitLabel.Set(T("Orbit", "סיבוב"), he);
            _walkLabel.Set(T("Walk", "הליכה"), he);
            StyleSegment(_orbitBg, _orbitLabel, !walking);
            StyleSegment(_walkBg, _walkLabel, walking);

            // Notices
            bool loading = !welcome && appController.IsBusy;
            _statusPill.SetActive(loading);
            if (loading) _statusLabel.Set(StatusText(), he);
            _errorBanner.SetActive(!welcome && hasError);
            if (!welcome && hasError)
            {
                _errorHeadline.alignment = _errorDetail.alignment = Start;
                _errorHeadline.Set(ErrorHeadline(), he);
                _errorDetail.Set(appController.ErrorMessage, false);
                _errorRetry.SetActive(appController.CanRetry);
                _errorRetryLabel.Set(T("Try again", "ניסיון נוסף"), he);
            }

            if (!welcome) RefreshPanel();
        }

        private string BadgeText(bool studio)
        {
            TemplePackLoader loader = appController.Loader;
            if (studio) return loader.TryGetKli(appController.CurrentKliId, out KeilimSpecData kli) ? KliName(kli) : T("Keilim", "כלי המקדש");
            return string.IsNullOrEmpty(loader.CurrentEraId) ? T("Eras", "תקופות") : EraName(loader.CurrentEraId);
        }

        private string EraName(string eraId)
        {
            if (appController.Loader.TryGetEra(eraId, out EraSpecData era))
            {
                string name = era.GetText(Lang)?.name;
                if (!string.IsNullOrEmpty(name)) return name;
            }
            return eraId;
        }

        private string KliName(KeilimSpecData kli)
        {
            string name = kli.shortTitle?.Get(Lang);
            if (string.IsNullOrEmpty(name)) name = kli.title?.Get(Lang);
            return string.IsNullOrEmpty(name) ? kli.id : name;
        }

        private string StatusText()
        {
            string id = appController.LoadingId;
            switch (appController.Stage)
            {
                case TemplePackAppController.LoadStage.LoadingEra:
                    return T($"Opening {EraName(id)}…", $"פותח: {EraName(id)}…");
                case TemplePackAppController.LoadStage.LoadingKli:
                    string name = appController.Loader.TryGetKli(id, out KeilimSpecData kli) ? KliName(kli) : id;
                    return T($"Opening {name}…", $"פותח: {name}…");
                case TemplePackAppController.LoadStage.Downloading:
                case TemplePackAppController.LoadStage.Preparing:
                    return ProgressText();
                default:
                    return T("Opening…", "פותח…");
            }
        }

        private string ErrorHeadline()
        {
            return appController.IsPackReady
                ? T("The 3D model could not be opened.", "לא ניתן היה לפתוח את הדגם.")
                : T("The models are not installed yet. Check your connection and try again.", "הדגמים עדיין לא הותקנו. בדקו את החיבור ונסו שוב.");
        }

        private string ProgressText()
        {
            int percent = Mathf.RoundToInt(Mathf.Clamp01(appController.DownloadProgress) * 100f);
            if (appController.Stage == TemplePackAppController.LoadStage.Preparing)
            {
                return T($"{percent}% · Checking and unpacking…", $"{percent}% · בדיקה ופתיחת הקבצים…");
            }
            if (appController.DownloadTotalMegabytes <= 0f) return T($"{percent}% · Downloading…", $"{percent}% · מוריד…");
            string done = appController.DownloadedMegabytes.ToString("F1", System.Globalization.CultureInfo.InvariantCulture);
            int total = Mathf.RoundToInt(appController.DownloadTotalMegabytes);
            return T($"{percent}% · {done} of {total} MB", $"{percent}% · {done} מתוך {total} מ״ב");
        }

        private void RefreshWelcome(bool hasError)
        {
            bool he = IsHebrew;
            bool busy = appController.IsBusy;
            bool downloading = busy && (appController.Stage == TemplePackAppController.LoadStage.Downloading
                || appController.Stage == TemplePackAppController.LoadStage.Preparing);
            bool opening = (busy && !downloading) || (!busy && appController.IsPackReady && !hasError);

            string body;
            if (downloading) body = T("Getting the 3D models. Keep the app open until this finishes.", "הדגמים בהורדה. השאירו את היישום פתוח עד הסיום.");
            else if (opening) body = T("Opening the Beis HaMikdash…", "פותח את בית המקדש…");
            else body = T(
                $"Walk through the Mishkan, every Beis HaMikdash and the sacred Keilim in 3D. The models are a one-time download of about {PackDownloadMegabytes} MB. After that the app works offline.",
                $"סיור בתלת־ממד במשכן, בבתי המקדש ובכלי הקודש. הדגמים יורדים פעם אחת, כ־{PackDownloadMegabytes} מ״ב, ולאחר מכן היישום פועל ללא חיבור.");
            _welcomeBody.Set(body, he);

            bool offer = !busy && !appController.IsPackReady;
            string note = "";
            if (offer && Application.internetReachability == NetworkReachability.NotReachable)
                note = T("You are offline. Connect to the internet to download.", "אין חיבור לאינטרנט. התחברו כדי להוריד.");
            else if (offer && Application.internetReachability == NetworkReachability.ReachableViaCarrierDataNetwork)
                note = T("You are on mobile data. Wi-Fi is recommended.", "אתם בחיבור סלולרי. מומלץ להוריד ברשת אלחוטית.");
            _welcomeNote.gameObject.SetActive(note.Length > 0);
            _welcomeNote.Set(note, he);

            _welcomeErrorBox.SetActive(hasError && !busy);
            if (hasError)
            {
                _welcomeError.Set(ErrorHeadline(), he);
                _welcomeErrorDetail.Set(appController.ErrorMessage, false);
            }

            _welcomeProgress.gameObject.SetActive(downloading);
            _welcomeBar.SetActive(downloading);
            if (downloading)
            {
                _welcomeProgress.Set(ProgressText(), he);
                float progress = Mathf.Clamp01(appController.DownloadProgress);
                _welcomeFill.anchorMin = new Vector2(he ? 1f - progress : 0f, 0f);
                _welcomeFill.anchorMax = new Vector2(he ? 1f : progress, 1f);
            }

            _welcomePrimary.SetActive(!busy && !opening);
            _welcomePrimaryLabel.Set(
                hasError && appController.CanRetry
                    ? T("Try again", "ניסיון נוסף")
                    : T($"Download 3D Temple Pack ({PackDownloadMegabytes} MB)", $"הורדת דגמי המקדש ({PackDownloadMegabytes} מ״ב)"),
                he);
            // Models that will not open may be damaged, so offer a fresh copy too.
            bool redownload = !busy && hasError && appController.IsPackReady;
            _welcomeSecondary.SetActive(downloading || redownload);
            _welcomeSecondaryLabel.Set(
                downloading ? T("Cancel", "ביטול") : T($"Download again ({PackDownloadMegabytes} MB)", $"הורדה מחדש ({PackDownloadMegabytes} מ״ב)"), he);
            _welcomeLangLabel.Set(he ? "English" : "עברית", !he);
        }

        // ------------------------------------------------------------------ panel content

        private TextAnchor Start => IsHebrew ? TextAnchor.MiddleRight : TextAnchor.MiddleLeft;

        private void RefreshPanel()
        {
            bool he = IsHebrew;
            bool detail = HasDetail;
            _tabRow.SetActive(!detail);
            _detailRow.SetActive(detail);
            _backLabel.Set(T("\u2039 Back", "\u2039 חזרה"), he);
            string[] names = { T("Eras", "תקופות"), T("Views", "מבטים"), T("Keilim", "כלים"), T("Sources", "מקורות") };
            for (int i = 0; i < names.Length; i++)
            {
                bool active = (int)_tab == i;
                _tabLabels[i].Set(names[i], he);
                _tabLabels[i].color = active ? Gold : Dim;
                _tabMarks[i].SetActive(active);
            }
            if (!_panelOpen) return;

            // State changes arrive often while loading. Rebuild only when the content differs.
            string key = string.Join("|", _tab, _detailSourceId, _detailPartId, Lang, appController.ActiveViewMode,
                appController.Loader.CurrentEraId, appController.CurrentKliId, appController.SelectedPartId,
                appController.IsXRayEnabled, _filterSourcesByEra, string.Join(",", _alsoHere));
            if (key == _panelKey) return;
            string page = string.Join("|", _tab, _detailSourceId, _detailPartId);
            bool samePage = _panelKey != null && _panelKey.StartsWith(page + "|", StringComparison.Ordinal);
            float scroll = samePage ? _content.anchoredPosition.y : detail ? 0f : _listScroll;
            _panelKey = key;

            _explodeLabel = null;
            _explodeSlider = null;
            ClearChildren(_content);
            if (_detailSourceId.Length > 0) BuildSourceDetail();
            else if (_detailPartId.Length > 0) BuildPartDetail();
            else if (_tab == Tab.Eras) BuildEras();
            else if (_tab == Tab.Views) BuildViews();
            else if (_tab == Tab.Keilim) BuildKeilim();
            else BuildSources();

            LayoutRebuilder.ForceRebuildLayoutImmediate(_content);
            float room = Mathf.Max(0f, _content.rect.height - _scroll.viewport.rect.height);
            _scroll.StopMovement();
            _content.anchoredPosition = new Vector2(0f, Mathf.Clamp(scroll, 0f, room));
        }

        private void BuildEras()
        {
            string current = appController.Loader.CurrentEraId;
            foreach (string eraId in TemplePackAppController.OrderedEraIds)
            {
                string id = eraId;
                appController.Loader.TryGetEra(id, out EraSpecData spec);
                AddListButton($"Era_{id}", EraName(id), spec?.GetText(Lang)?.subtitle, id == current, () => _ = appController.SwitchToEraAsync(id));
            }

            if (string.IsNullOrEmpty(current) || !appController.Loader.TryGetEra(current, out EraSpecData era)) return;
            EraTextData text = era.GetText(Lang);
            if (text == null) return;
            AddParagraph(text.period, _m.Body, Gold);
            AddParagraph(text.summary, _m.Body, Ivory);
            AddParagraph(text.footprint, _m.Small, Dim);
        }

        private void BuildViews()
        {
            string current = appController.Loader.CurrentEraId;
            if (!string.IsNullOrEmpty(current) && appController.Loader.TryGetEra(current, out EraSpecData era) && era.highlights != null)
            {
                AddParagraph(EraName(current), _m.Head, Gold);
                foreach (EraHighlightData highlight in era.highlights)
                {
                    if (highlight == null) continue;
                    string id = highlight.id;
                    EraHighlightTextData text = IsHebrew && !string.IsNullOrEmpty(highlight.he?.label) ? highlight.he : highlight.en;
                    AddListButton($"View_{id}", string.IsNullOrEmpty(text?.label) ? id : text.label, text?.detail, false,
                        () => appController.FocusEraHighlight(id));
                }
            }
            else
            {
                AddParagraph(T("Choose an era to see its views.", "בחרו תקופה כדי לראות את המבטים שלה."), _m.Body, Dim);
            }
            CreateButton("HideHudBtn", _content, T("Hide the controls", "הסתרת התפריטים"), () =>
            {
                _hudHidden = true;
                RefreshUi();
            }, ButtonStyle.Plain, out _, out _);
        }

        private void BuildKeilim()
        {
            RectTransform row = null;
            IReadOnlyList<string> ids = TemplePackAppController.OrderedKliIds;
            for (int i = 0; i < ids.Count; i++)
            {
                if (i % 2 == 0)
                {
                    row = CreateRect($"KliRow{i / 2}", _content);
                    AddRow(row.gameObject, 8f, 0).reverseArrangement = IsHebrew;
                }
                string id = ids[i];
                string name = appController.Loader.TryGetKli(id, out KeilimSpecData spec) ? KliName(spec) : id;
                GameObject button = CreateButton($"Kli_{id}", row, name, () => _ = appController.SwitchToKeilimAsync(id),
                    appController.CurrentKliId == id ? ButtonStyle.Active : ButtonStyle.Plain, out _, out _);
                SetWidth(button, 0f, 1f);
            }

            if (!appController.Loader.TryGetKli(appController.CurrentKliId, out KeilimSpecData kli))
            {
                AddParagraph(T("Choose a vessel to inspect it part by part.", "בחרו כלי כדי לעיין בו חלק אחר חלק."), _m.Body, Dim);
                return;
            }

            _explodeLabel = AddParagraph(ExplodeText(appController.TargetExplode), _m.Body, Gold);
            _explodeSlider = CreateSlider("ExplodeSlider", _content, appController.TargetExplode);
            _explodeSlider.onValueChanged.AddListener(v => appController.SetExplode(v));
            CreateButton("XRayToggle", _content,
                appController.IsXRayEnabled ? T("See-through shell: on", "מעטפת שקופה: פועל") : T("See-through shell: off", "מעטפת שקופה: כבוי"),
                () => appController.SetXRay(!appController.IsXRayEnabled),
                appController.IsXRayEnabled ? ButtonStyle.Active : ButtonStyle.Plain, out _, out _);

            if (kli.parts != null)
            {
                AddParagraph(T($"Parts ({kli.parts.Length})", $"חלקים ({kli.parts.Length})"), _m.Head, Gold);
                foreach (KliPartData part in kli.parts)
                {
                    if (part == null) continue;
                    string id = part.id;
                    AddListButton($"Part_{id}", PartName(part), part.measure?.Get(Lang), appController.SelectedPartId == id, () =>
                    {
                        _listScroll = _content.anchoredPosition.y;
                        _detailPartId = id;
                        _detailFromTap = false;
                        appController.SelectKliPart(id);
                        RefreshUi();
                    });
                }
            }
            if (!string.IsNullOrEmpty(kli.sourceId) && appController.Loader.TryGetRawSource(kli.sourceId, out _))
            {
                CreateButton("KliSource", _content, T("Torah sources for this vessel", "מקורות הכלי"),
                    () => OpenSource(kli.sourceId), ButtonStyle.Plain, out _, out _);
            }
        }

        private string PartName(KliPartData part)
        {
            string name = part.name?.Get(Lang);
            return string.IsNullOrEmpty(name) ? part.id : name;
        }

        private void BuildPartDetail()
        {
            KliPartData part = null;
            if (appController.Loader.TryGetKli(appController.CurrentKliId, out KeilimSpecData kli) && kli.parts != null)
            {
                part = Array.Find(kli.parts, p => p != null && p.id == _detailPartId);
            }
            if (part == null)
            {
                AddParagraph(T("This part is not shown now.", "החלק אינו מוצג כעת."), _m.Body, Dim);
                return;
            }
            AddParagraph(PartName(part), _m.Head, Gold);
            AddParagraph(part.measure?.Get(Lang), _m.Body, Gold);
            AddParagraph(part.detail?.Get(Lang), _m.Body, Ivory);
            AddParagraph(part.citation?.Get(Lang), _m.Small, Dim);
        }

        private void BuildSources()
        {
            string currentEra = appController.Loader.CurrentEraId ?? "";
            RectTransform filter = CreateRect("Filter", _content);
            AddRow(filter.gameObject, 8f, 0).reverseArrangement = IsHebrew;
            AddFilterButton(filter, T("This era", "תקופה זו"), true);
            AddFilterButton(filter, T("All sources", "כל המקורות"), false);

            int shown = 0;
            foreach (string sourceId in appController.Loader.AvailableSourceIds)
            {
                string id = sourceId;
                LocalizedSourceView view = appController.Loader.GetSource(id);
                if (view == null) continue;
                // Match the web viewer: entries without an explicit era belong to Bayis Shlishi.
                string era = string.IsNullOrEmpty(view.era) ? "bayis_shlishi" : view.era;
                if (_filterSourcesByEra && currentEra.Length > 0
                    && !string.Equals(era, currentEra, StringComparison.OrdinalIgnoreCase)
                    && !string.Equals(era, "all", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }
                AddListButton($"Src_{id}", view.title, view.dimension, false, () =>
                {
                    _detailFromTap = false;
                    _alsoHere.Clear();
                    OpenSource(id);
                });
                shown++;
            }
            if (shown == 0) AddParagraph(T("No sources for this era.", "אין מקורות לתקופה זו."), _m.Body, Dim);
        }

        private void AddFilterButton(Transform parent, string label, bool byEra)
        {
            GameObject button = CreateButton(byEra ? "ThisEra" : "All", parent, label, () =>
            {
                _filterSourcesByEra = byEra;
                _listScroll = 0f;
                RefreshUi();
            }, _filterSourcesByEra == byEra ? ButtonStyle.Active : ButtonStyle.Plain, out _, out _);
            SetWidth(button, 0f, 1f);
        }

        private void BuildSourceDetail()
        {
            LocalizedSourceView view = appController.Loader.GetSource(_detailSourceId);
            if (view == null)
            {
                AddParagraph(T("This source is not in the installed pack.", "המקור אינו בחבילה המותקנת."), _m.Body, Dim);
                return;
            }

            AddParagraph(view.title, _m.Head + 2, Gold);
            if (!IsHebrew) AddParagraph(view.titleHe, _m.Head, Gold, true);
            AddParagraph(view.dimension, _m.Body, Dim);

            // Boxes around structures overlap, so a tap can mean one of several.
            if (_alsoHere.Count > 1)
            {
                AddParagraph(T("Also at this spot:", "עוד במקום זה:"), _m.Small, Dim);
                foreach (string otherId in _alsoHere)
                {
                    string id = otherId;
                    if (id == _detailSourceId) continue;
                    AddListButton($"Also_{id}", appController.Loader.GetSource(id)?.title ?? id, null, false, () => OpenSource(id));
                }
            }

            AddParagraph(view.summary, _m.Body, Ivory);

            if (appController.Loader.TryGetRawSource(_detailSourceId, out SourceEntryData raw)
                && raw?.focusAmos?.pos != null && raw.focusAmos.pos.Length >= 3)
            {
                string id = _detailSourceId;
                CreateButton("FocusSourceBtn", _content, T("Show it in the scene", "הצגה בדגם"),
                    () => _ = appController.FocusSourceAsync(id), ButtonStyle.Primary, out _, out _);
            }

            foreach (TorahCitationData citation in view.citations ?? Array.Empty<TorahCitationData>())
            {
                if (citation == null) continue;
                AddParagraph($"{citation.work} {citation.@ref}".Trim(), _m.Body, Gold);
                AddParagraph(citation.note, _m.Body, Ivory);
            }
            AddParagraph(view.reconciliation, _m.Small, Dim);
        }

        private HudText AddParagraph(string text, int size, Color color, bool hebrew = false)
        {
            if (string.IsNullOrEmpty(text)) return null;
            HudText label = CreateText("Text", _content, size, color, true, hebrew ? TextAnchor.MiddleLeft : Start);
            label.Set(text, hebrew || IsHebrew);
            return label;
        }

        private void AddListButton(string name, string label, string detail, bool active, Action onClick)
        {
            GameObject button = CreateButton(name, _content, label, onClick, active ? ButtonStyle.Active : ButtonStyle.Plain, out HudText title, out _);
            title.alignment = Start;
            title.Wrap = true;
            if (string.IsNullOrEmpty(detail)) return;
            HudText small = CreateText("Detail", button.transform, _m.Small, Dim, true, Start);
            small.Set(detail, IsHebrew);
        }

        // ------------------------------------------------------------------ widgets

        private static void ClearChildren(Transform root)
        {
            for (int i = root.childCount - 1; i >= 0; i--)
            {
                // Destroy waits for the end of the frame. Detach now, so the new layout ignores it.
                Transform child = root.GetChild(i);
                child.gameObject.SetActive(false);
                child.SetParent(null, false);
                Destroy(child.gameObject);
            }
        }

        private static RectTransform CreateRect(string name, Transform parent)
        {
            var go = new GameObject(name, typeof(RectTransform));
            go.transform.SetParent(parent, false);
            var rt = (RectTransform)go.transform;
            Place(rt, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);
            return rt;
        }

        private static void Place(RectTransform rt, Vector2 anchorMin, Vector2 anchorMax, Vector2 offsetMin, Vector2 offsetMax)
        {
            rt.anchorMin = anchorMin;
            rt.anchorMax = anchorMax;
            rt.offsetMin = offsetMin;
            rt.offsetMax = offsetMax;
        }

        private static void CenterRect(RectTransform rt, Vector2 size, Vector2 position)
        {
            rt.anchorMin = rt.anchorMax = rt.pivot = new Vector2(0.5f, 0.5f);
            rt.sizeDelta = size;
            rt.anchoredPosition = position;
        }

        private static Image CreateImage(string name, Transform parent, Sprite sprite, Color color)
        {
            Image image = CreateRect(name, parent).gameObject.AddComponent<Image>();
            image.sprite = sprite;
            image.type = sprite != null ? Image.Type.Sliced : Image.Type.Simple;
            image.color = color;
            return image;
        }

        private Image CreateBox(string name, Transform parent, Color fill, Color edge)
        {
            Image box = CreateImage(name, parent, _roundFill, fill);
            Image line = CreateImage("Edge", box.transform, _roundEdge, edge);
            line.raycastTarget = false;
            Ignore(line.gameObject);
            return box;
        }

        private HudText CreateText(string name, Transform parent, int size, Color color, bool wrap, TextAnchor alignment = TextAnchor.MiddleLeft)
        {
            HudText text = CreateRect(name, parent).gameObject.AddComponent<HudText>();
            text.font = _font;
            text.fontSize = size;
            text.color = color;
            text.alignment = alignment;
            text.lineSpacing = 1.08f;
            text.supportRichText = false;
            text.raycastTarget = false;
            text.verticalOverflow = VerticalWrapMode.Overflow;
            text.Wrap = wrap;
            return text;
        }

        private GameObject CreateButton(string name, Transform parent, string label, Action onClick, ButtonStyle style, out HudText text, out Image background)
        {
            Color fill = style == ButtonStyle.Primary ? Gold
                : style == ButtonStyle.Active ? ActiveFill
                : style == ButtonStyle.Quiet ? Color.clear : ButtonFill;
            background = style == ButtonStyle.Quiet
                ? CreateImage(name, parent, _roundFill, fill)
                : CreateBox(name, parent, fill, style == ButtonStyle.Plain ? new Color(Hairline.r, Hairline.g, Hairline.b, 0.24f) : Gold);

            GameObject go = background.gameObject;
            Button button = go.AddComponent<Button>();
            button.targetGraphic = background;
            button.navigation = new Navigation { mode = Navigation.Mode.None }; // W A S D and arrows belong to Walk mode
            button.onClick.AddListener(() => onClick?.Invoke());

            VerticalLayoutGroup column = AddColumn(go, 1f, 6);
            int side = style == ButtonStyle.Quiet ? 4 : 10; // four tabs must fit on a 320 dp screen
            column.padding = new RectOffset(side, side, 6, 6);
            column.childAlignment = TextAnchor.MiddleCenter;
            SetHeight(go, _m.Control);

            text = null;
            if (label == null) return go;
            text = CreateText("Label", go.transform, _m.Body,
                style == ButtonStyle.Primary ? InkOnGold : style == ButtonStyle.Active ? Gold : Ivory,
                style == ButtonStyle.Primary, TextAnchor.MiddleCenter);
            text.Set(label, IsHebrew);
            return go;
        }

        private static void StyleSegment(Image background, HudText label, bool active)
        {
            background.color = active ? Gold : Color.clear;
            label.color = active ? InkOnGold : Ivory;
        }

        private static VerticalLayoutGroup AddColumn(GameObject go, float spacing, int padding)
        {
            var group = go.AddComponent<VerticalLayoutGroup>();
            group.padding = new RectOffset(padding, padding, padding, padding);
            group.spacing = spacing;
            group.childControlWidth = true;
            group.childControlHeight = true;
            group.childForceExpandWidth = true;
            group.childForceExpandHeight = false;
            return group;
        }

        private static HorizontalLayoutGroup AddRow(GameObject go, float spacing, int padding)
        {
            var group = go.AddComponent<HorizontalLayoutGroup>();
            group.padding = new RectOffset(padding, padding, padding, padding);
            group.spacing = spacing;
            group.childControlWidth = true;
            group.childControlHeight = true;
            group.childForceExpandWidth = false;
            group.childForceExpandHeight = false;
            group.childAlignment = TextAnchor.MiddleCenter;
            return group;
        }

        private static LayoutElement Element(GameObject go)
        {
            LayoutElement element = go.GetComponent<LayoutElement>();
            return element != null ? element : go.AddComponent<LayoutElement>();
        }

        private static void Ignore(GameObject go) => Element(go).ignoreLayout = true;

        private static void SetHeight(GameObject go, float height) => Element(go).minHeight = height;

        private static void SetWidth(GameObject go, float width, float flexible = 0f)
        {
            LayoutElement element = Element(go);
            element.minWidth = flexible > 0f ? 0f : -1f;
            element.preferredWidth = width;
            element.flexibleWidth = flexible;
        }

        private static RectTransform CreateScroll(string name, Transform parent, out ScrollRect scroll)
        {
            RectTransform root = CreateRect(name, parent);
            scroll = root.gameObject.AddComponent<ScrollRect>();
            scroll.horizontal = false;
            scroll.vertical = true;
            scroll.movementType = ScrollRect.MovementType.Elastic;
            scroll.elasticity = 0.09f;
            scroll.inertia = true;
            scroll.decelerationRate = 0.135f;
            scroll.scrollSensitivity = 30f;

            RectTransform viewport = CreateRect("Viewport", root);
            viewport.gameObject.AddComponent<Image>().color = Color.clear; // takes drags between the rows
            viewport.gameObject.AddComponent<RectMask2D>();

            RectTransform content = CreateRect("Content", viewport);
            content.anchorMin = new Vector2(0f, 1f);
            content.anchorMax = Vector2.one;
            content.pivot = new Vector2(0.5f, 1f);
            content.sizeDelta = Vector2.zero;
            VerticalLayoutGroup column = AddColumn(content.gameObject, 8f, 12);
            column.padding = new RectOffset(14, 14, 10, 20);
            content.gameObject.AddComponent<ContentSizeFitter>().verticalFit = ContentSizeFitter.FitMode.PreferredSize;

            scroll.viewport = viewport;
            scroll.content = content;
            return content;
        }

        private Slider CreateSlider(string name, Transform parent, float value)
        {
            RectTransform root = CreateRect(name, parent);
            SetHeight(root.gameObject, _m.Control);
            // Takes the touch over its full height. The visible track is thin.
            root.gameObject.AddComponent<Image>().color = Color.clear;

            Image track = CreateImage("Track", root, _roundFill, TrackFill);
            track.pixelsPerUnitMultiplier = 3f;
            track.raycastTarget = false;
            Place(track.rectTransform, new Vector2(0f, 0.5f), new Vector2(1f, 0.5f), new Vector2(0f, -3f), new Vector2(0f, 3f));
            RectTransform fillArea = CreateRect("FillArea", root);
            Place(fillArea, new Vector2(0f, 0.5f), new Vector2(1f, 0.5f), new Vector2(0f, -3f), new Vector2(0f, 3f));
            Image fill = CreateImage("Fill", fillArea, _roundFill, Gold);
            fill.pixelsPerUnitMultiplier = 3f;
            fill.raycastTarget = false;
            RectTransform handleArea = CreateRect("HandleArea", root);
            Place(handleArea, Vector2.zero, Vector2.one, new Vector2(13f, 0f), new Vector2(-13f, 0f));
            RectTransform handle = CreateRect("Handle", handleArea);
            handle.sizeDelta = new Vector2(26f, 0f);
            Image knob = CreateImage("Knob", handle, _circleFill, Ivory);
            knob.type = Image.Type.Simple;
            CenterRect(knob.rectTransform, new Vector2(26f, 26f), Vector2.zero);

            Slider slider = root.gameObject.AddComponent<Slider>();
            slider.navigation = new Navigation { mode = Navigation.Mode.None };
            slider.direction = IsHebrew ? Slider.Direction.RightToLeft : Slider.Direction.LeftToRight;
            slider.minValue = 0f;
            slider.maxValue = 1f;
            slider.fillRect = fill.rectTransform;
            slider.handleRect = handle;
            slider.targetGraphic = knob;
            slider.SetValueWithoutNotify(value);
            return slider;
        }

        /// <summary>Draws a white rounded square, or only its outline when <paramref name="stroke"/> is above 0.</summary>
        private static Sprite MakeSprite(int size, float radius, float stroke, float pixelsPerUnit, float border)
        {
            var pixels = new Color32[size * size];
            float half = size * 0.5f;
            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float dx = Mathf.Max(0f, Mathf.Abs(x + 0.5f - half) - (half - 0.5f - radius));
                    float dy = Mathf.Max(0f, Mathf.Abs(y + 0.5f - half) - (half - 0.5f - radius));
                    float inside = radius - Mathf.Sqrt(dx * dx + dy * dy);
                    float alpha = Mathf.Clamp01(inside + 0.5f);
                    if (stroke > 0f) alpha *= Mathf.Clamp01(stroke - inside + 0.5f);
                    pixels[y * size + x] = new Color32(255, 255, 255, (byte)Mathf.RoundToInt(alpha * 255f));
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
            Sprite sprite = Sprite.Create(texture, new Rect(0f, 0f, size, size), new Vector2(0.5f, 0.5f), pixelsPerUnit, 0,
                SpriteMeshType.FullRect, new Vector4(border, border, border, border));
            sprite.hideFlags = HideFlags.HideAndDontSave;
            return sprite;
        }

        // ------------------------------------------------------------------ components added in code only

        /// <summary>
        /// Text that keeps its logical string. Hebrew is wrapped to the real width first and reordered
        /// line by line afterwards. Text on one line is shortened with an ellipsis when it does not fit.
        /// </summary>
        private sealed class HudText : Text
        {
            private string _logical = "";
            private bool _rtl;
            private bool _hasHebrew;
            private bool _wrap;
            private bool _stale = true;
            private float _shapedWidth = -1f;

            public bool Wrap
            {
                set
                {
                    _wrap = value;
                    _stale = true;
                    SetOverflow();
                }
            }

            /// <param name="rtl">True for Hebrew text, false for English text, which may quote Hebrew.</param>
            public void Set(string logical, bool rtl)
            {
                logical ??= "";
                if (logical == _logical && rtl == _rtl) return;
                _logical = logical;
                _rtl = rtl;
                _hasHebrew = HebrewRtlHelper.ContainsHebrew(logical);
                _stale = true;
                SetOverflow();
                // Until the width is known, report the size of the full text.
                text = Visual(logical);
                SetAllDirty();
            }

            // The layout pass sets widths before it asks for heights, so this is the first moment the
            // real width is known and the last one before the height is read.
            public override void CalculateLayoutInputVertical()
            {
                if (Shape()) SetVerticesDirty();
                base.CalculateLayoutInputVertical();
            }

            public override void CalculateLayoutInputHorizontal()
            {
                // A fitted label reports the width of its full text, not of a shortened version.
                if (!_wrap && !_stale)
                {
                    m_Text = Visual(_logical);
                    _stale = true;
                }
                base.CalculateLayoutInputHorizontal();
            }

            protected override void OnPopulateMesh(VertexHelper toFill)
            {
                Shape();
                base.OnPopulateMesh(toFill);
            }

            // Unity may wrap English. Hebrew is wrapped here, before it is reordered.
            private void SetOverflow()
            {
                horizontalOverflow = _wrap && !_hasHebrew ? HorizontalWrapMode.Wrap : HorizontalWrapMode.Overflow;
            }

            private string Visual(string value) => _hasHebrew ? HebrewRtlHelper.Format(value, _rtl) : value;

            /// <summary>Fits the text to the current width. Writes m_Text directly, because a rebuild is already running.</summary>
            private bool Shape()
            {
                float width = rectTransform.rect.width;
                if (width < 1f || font == null || (!_stale && Mathf.Abs(width - _shapedWidth) < 0.25f)) return false;
                _stale = false;
                _shapedWidth = width;

                string shaped;
                if (_wrap && _hasHebrew)
                {
                    shaped = HebrewRtlHelper.FormatWrapped(_logical, width - 0.5f, Measure, _rtl);
                }
                else if (_wrap)
                {
                    shaped = _logical;
                }
                else
                {
                    shaped = Visual(FitOneLine(width + 0.5f));
                }
                if (shaped == m_Text) return false;
                m_Text = shaped;
                return true;
            }

            private string FitOneLine(float width)
            {
                if (_logical.Length == 0 || Measure(_logical) <= width) return _logical;
                int low = 0;
                int high = _logical.Length - 1;
                while (low < high)
                {
                    int middle = (low + high + 1) / 2;
                    if (Measure(_logical.Substring(0, middle).TrimEnd() + "\u2026") <= width) low = middle;
                    else high = middle - 1;
                }
                return _logical.Substring(0, low).TrimEnd(' ', '\u00B7', '(') + "\u2026";
            }

            private float Measure(string value)
            {
                TextGenerationSettings settings = GetGenerationSettings(Vector2.zero);
                settings.horizontalOverflow = HorizontalWrapMode.Overflow;
                return cachedTextGeneratorForLayout.GetPreferredWidth(value, settings) / pixelsPerUnit;
            }
        }

        /// <summary>On-screen walking stick. Follows the finger that pressed it and centres itself on release.</summary>
        private sealed class TouchStick : MonoBehaviour, IPointerDownHandler, IPointerUpHandler, IInitializePotentialDragHandler, IDragHandler
        {
            public RectTransform Knob;
            public float Radius = 40f;
            public Action<Vector2> Moved;

            private const int NoPointer = int.MinValue;
            private const float DeadZone = 0.12f;
            private int _pointer = NoPointer;

            public void OnPointerDown(PointerEventData e)
            {
                if (_pointer != NoPointer) return;
                _pointer = e.pointerId;
                Track(e);
            }

            public void OnInitializePotentialDrag(PointerEventData e) => e.useDragThreshold = false;

            public void OnDrag(PointerEventData e)
            {
                if (e.pointerId == _pointer) Track(e);
            }

            public void OnPointerUp(PointerEventData e)
            {
                if (e.pointerId == _pointer) Release();
            }

            private void OnDisable() => Release();

            private void OnApplicationFocus(bool focused)
            {
                if (!focused) Release();
            }

            private void Track(PointerEventData e)
            {
                if (!RectTransformUtility.ScreenPointToLocalPointInRectangle(
                    (RectTransform)transform, e.position, e.pressEventCamera, out Vector2 local)) return;
                Vector2 offset = Vector2.ClampMagnitude(local / Radius, 1f);
                if (Knob != null) Knob.anchoredPosition = offset * Radius;
                float length = offset.magnitude;
                Moved?.Invoke(length <= DeadZone ? Vector2.zero : offset / length * ((length - DeadZone) / (1f - DeadZone)));
            }

            private void Release()
            {
                _pointer = NoPointer;
                if (Knob != null) Knob.anchoredPosition = Vector2.zero;
                Moved?.Invoke(Vector2.zero);
            }
        }

        /// <summary>Lets the header of the bottom sheet be dragged down to close it.</summary>
        private sealed class SheetDrag : MonoBehaviour, IBeginDragHandler, IDragHandler, IEndDragHandler
        {
            public Canvas Canvas;
            public Action<float> Dragged;
            public Action<float> Released;
            private float _speed;

            public void OnBeginDrag(PointerEventData e) => _speed = 0f;

            public void OnDrag(PointerEventData e)
            {
                float units = e.delta.y / Mathf.Max(0.01f, Canvas.scaleFactor);
                _speed = Mathf.Lerp(_speed, units / Mathf.Max(0.001f, Time.unscaledDeltaTime), 0.5f);
                Dragged?.Invoke(units);
            }

            public void OnEndDrag(PointerEventData e) => Released?.Invoke(_speed);
        }
    }
}
