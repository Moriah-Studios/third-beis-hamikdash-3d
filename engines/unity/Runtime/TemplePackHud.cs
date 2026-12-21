// SPDX-License-Identifier: GPL-3.0-or-later
// Bilingual (English / Hebrew RTL) uGUI HUD for the Third Beis HaMikdash Unity Engine Pack, in the
// obsidian-and-gold style of the web app.
//
// Built entirely in code, so it needs no prefabs. On a phone one canvas unit is one dp:
//   - portrait: one-row top bar and a bottom sheet that leaves the scene visible above it
//   - landscape, tablet landscape and desktop: a slim rail of pages at the side, and a panel that folds away
//   - stories, sequences, walks and festivals: a playback card at the bottom (TemplePackHudStudy.cs)
//   - Meta Quest / PCVR / visionOS: the desktop layout on a floating World-Space panel driven by a laser pointer

using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace ThirdBeisHaMikdash.EnginePack
{
    [AddComponentMenu("Third Beis HaMikdash/Temple Pack HUD")]
    public sealed partial class TemplePackHud : MonoBehaviour
    {
        [Header("References")]
        [SerializeField] private TemplePackAppController appController;
        [Tooltip("Optional font covering Hebrew (U+0590-U+05FF) and Latin. Leave empty for the bundled Frank Ruhl Libre.")]
        [SerializeField] private Font customFont;

        private const string BundledFontPath = "ThirdBeisHaMikdash/FrankRuhlLibre-Medium";
        private const int PackDownloadMegabytes = 126;
        private const float Margin = 8f;
        private const float TopBarHeight = 44f;       // dp: slim pill, 8 dp below the status bar
        private const float MaxTopInset = 40f;        // dp: some phones report a taller safe-area top than the status bar
        private const float SheetMaxWidth = 640f;
        private const float SidePanelWidth = 380f;
        private const float SheetHeightFraction = 0.52f;
        private const float PanelAnimationSpeed = 11f;

        // Colours of the web app
        private static readonly Color Obsidian = new Color32(8, 7, 11, 255);
        private static readonly Color Glass = new Color32(12, 11, 16, 226);
        private static readonly Color Hairline = new Color32(214, 178, 92, 82);
        private static readonly Color Divider = new Color32(214, 178, 92, 40);
        private static readonly Color Gold = new Color32(232, 196, 104, 255);
        private static readonly Color Ivory = new Color32(246, 240, 228, 255);
        private static readonly Color Dim = new Color32(190, 182, 168, 255);
        private static readonly Color InkOnGold = new Color32(24, 18, 8, 255);
        private static readonly Color ActiveFill = new Color32(74, 57, 24, 235);
        private static readonly Color TrackFill = new Color32(70, 64, 58, 255);
        private static readonly Color ErrorFill = new Color32(58, 20, 14, 250);
        private static readonly Color ErrorEdge = new Color32(240, 134, 92, 255);
        private static readonly Color ErrorText = new Color32(255, 214, 196, 255);

        private enum Tab { Eras, Learn, Views, Keilim, Sources, Settings }
        private const int TabCount = 6;
        private enum ButtonStyle { Plain, Active, Primary, Quiet }

        private struct Metrics
        {
            public float Control;
            public int Title, Head, Body, Small;
        }

        private static readonly Metrics TouchMetrics = new Metrics { Control = 50f, Title = 30, Head = 18, Body = 16, Small = 14 };
        private static readonly Metrics DesktopMetrics = new Metrics { Control = 38f, Title = 30, Head = 17, Body = 15, Small = 13 };
        // A laser pointer is less precise than a finger, so the headset panel gets larger targets and text.
        private static readonly Metrics VrMetrics = new Metrics { Control = 54f, Title = 36, Head = 24, Body = 21, Small = 18 };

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
        private GameObject _restoreButton, _handle, _tabRow, _headRow, _detailRow, _statusPill, _errorBanner, _modePill, _titleItem;
        private GameObject _eraButton, _cutawayButton, _rulerButton;
        private RectTransform _rail;
        private CanvasGroup _panelGroup;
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
        private HudText _headLabel, _cutawayLabel, _rulerLabel;
        // One set in the bottom sheet and one in the side rail. Only one of them is on screen.
        private readonly List<(Tab Tab, GameObject Button, HudText Label)> _tabButtons = new List<(Tab, GameObject, HudText)>();
        private Slider _explodeSlider;
        private HudText _solarLabel;
        private Slider _solarSlider;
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
        private bool _archaeology;
        private int _roleIndex;
        private HudText _zoneLabel;
        private KedushahZoneData _zone;
        private KorbanosLawData _law;
        private bool _filterSourcesByEra = true;
        private bool _showOtherEraShittos;
        private bool _hudHidden;
        private bool _sceneShown;
        private bool _walkHintShown;
        private float _toastUntil;

        // First-frame loading screen, drawn before the pack check and before the rest of the HUD exists
        private Canvas _bootCanvas;
        private CanvasGroup _bootGroup;
        private RectTransform _bootSweep;
        private bool _bootDone;
        private float _bootStart;
        private float _bootFadeStart = -1f;
        private const float BootMinSeconds = 0.4f;
        private const float BootFadeSeconds = 0.3f;

        private RectTransform _spinner;
        private CanvasGroup _modeGroup;
        private int _scrollTopFrames;
        private bool _scrollTopPending;
        private TemplePackXrRig _xrRig;

        // World-space (headset) laser pointer
        private readonly List<Selectable> _selectables = new List<Selectable>();
        private float _selectablesStamp = -10f;
        private Slider _xrDraggingSlider;
        private GameObject _worldHover;
        private bool _worldOverPanel;
        private ScrollRect _worldScroll;
        private Vector3 _worldHitPoint;

        public Canvas HudCanvas => _canvas;
        public bool IsWorldSpace => _isWorldSpace;
        /// <summary>The button or slider under the laser pointer, or null. Updated by <see cref="TryDispatchWorldPointer"/>.</summary>
        public GameObject HoveredSelectable => _worldHover;
        /// <summary>True while the laser is over the side panel or the playback card, so the thumbstick can scroll it.</summary>
        public bool IsPointerOverWorldPanel => _worldOverPanel;
        public bool IsWorldHudVisible => _canvas != null && _canvas.enabled;
        private TemplePackXrRig Rig => _xrRig != null ? _xrRig : (_xrRig = FindFirstObjectByType<TemplePackXrRig>());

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

            _touchUi = DetectTouch();
            _font = ResolveFont();
            _roundFill = MakeSprite(64, 22f, 0f, 220f, 23f);
            _roundEdge = MakeSprite(64, 22f, 2.4f, 220f, 23f);
            _circleFill = MakeSprite(256, 127f, 0f, 100f, 0f);
            _circleEdge = MakeSprite(256, 127f, 4f, 100f, 0f);

            // Frame 1 shows the obsidian-and-gold loading screen, before the pack check or any model work.
            BuildBoot();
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
                appController.OnSolarHourChanged += HandleSolarHourChanged;
                appController.OnToggleHudRequested += HandleToggleHudRequested;
                appController.OnSourcesTapped += HandleSourcesTapped;
                appController.OnKliPartTapped += HandleKliPartTapped;
                appController.OnExitHint += HandleExitHint;
                appController.OnGuideChanged += RefreshUi;
                appController.OnMenuRequested += HandleMenuRequested;
                appController.OnDiagnosticsRequested += ToggleDiagnostics;
                appController.OnViewerPlaceRequested += PlaceViewer;
                appController.BackHandler = HandleBack;
            }
            RefreshUi();
        }

        private void OnDisable()
        {
            if (appController == null) return;
            appController.OnStateChanged -= RefreshUi;
            appController.OnExplodeChanged -= HandleExplodeChanged;
            appController.OnSolarHourChanged -= HandleSolarHourChanged;
            appController.OnToggleHudRequested -= HandleToggleHudRequested;
            appController.OnSourcesTapped -= HandleSourcesTapped;
            appController.OnKliPartTapped -= HandleKliPartTapped;
            appController.OnExitHint -= HandleExitHint;
            appController.OnGuideChanged -= RefreshUi;
            appController.OnMenuRequested -= HandleMenuRequested;
            appController.OnDiagnosticsRequested -= ToggleDiagnostics;
            appController.OnViewerPlaceRequested -= PlaceViewer;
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
            foreach (Sprite sprite in _icons.Values)
            {
                Destroy(sprite.texture);
                Destroy(sprite);
            }
            _icons.Clear();
        }

        private void Update()
        {
            UpdateBoot();
            if (_spinner != null && _spinner.gameObject.activeInHierarchy)
            {
                _spinner.localRotation = Quaternion.Euler(0f, 0f, -(Time.unscaledTime * 320f) % 360f);
            }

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
            UpdatePlayer();
            UpdateDiagnostics();

            if (_toast.gameObject.activeSelf && Time.unscaledTime > _toastUntil) _toast.gameObject.SetActive(false);

            if (appController == null) return;
            UpdateZone();
        }

        private void LateUpdate()
        {
            SettleScrollAtTop();
            LayoutPlayer();
            if (!_welcome.gameObject.activeSelf) return;
            // Grow the card with its text, but never past the screen. Then its content scrolls.
            float available = ((RectTransform)_welcomeCard.parent).rect.height - 2f * Margin;
            float height = Mathf.Min(LayoutUtility.GetPreferredHeight(_welcomeContent), available);
            if (height > 1f && Mathf.Abs(_welcomeCard.sizeDelta.y - height) > 0.5f)
            {
                _welcomeCard.sizeDelta = new Vector2(_welcomeCard.sizeDelta.x, height);
            }
        }

        // ------------------------------------------------------------------ first-frame loading screen

        private void BuildBoot()
        {
            var go = new GameObject("TemplePackBootCanvas");
            go.transform.SetParent(transform, false);
            _bootCanvas = go.AddComponent<Canvas>();
            _bootCanvas.renderMode = RenderMode.ScreenSpaceOverlay;
            _bootCanvas.sortingOrder = 100;
            var scaler = go.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ConstantPixelSize;
            scaler.scaleFactor = ComputeScale(Screen.width, Screen.height, Screen.dpi, _touchUi);
            _bootGroup = go.AddComponent<CanvasGroup>();
            RectTransform root = (RectTransform)go.transform;

            CreateImage("Backdrop", root, null, Obsidian).raycastTarget = true;

            HudText hebrew = CreateText("TitleHe", root, 34, Gold, false, TextAnchor.MiddleCenter);
            hebrew.Set("בית המקדש השלישי", true);
            CenterRect(hebrew.rectTransform, new Vector2(340f, 48f), new Vector2(0f, 34f));
            HudText english = CreateText("TitleEn", root, 18, Ivory, false, TextAnchor.MiddleCenter);
            english.Set("Third Beis HaMikdash", false);
            CenterRect(english.rectTransform, new Vector2(340f, 28f), new Vector2(0f, -8f));

            Image track = CreateImage("Track", root, _roundFill, TrackFill);
            track.pixelsPerUnitMultiplier = 2f;
            track.raycastTarget = false;
            CenterRect(track.rectTransform, new Vector2(180f, 5f), new Vector2(0f, -50f));
            Image sweep = CreateImage("Sweep", track.transform, _roundFill, Gold);
            sweep.pixelsPerUnitMultiplier = 2f;
            sweep.raycastTarget = false;
            _bootSweep = sweep.rectTransform;
            _bootSweep.anchorMin = _bootSweep.anchorMax = new Vector2(0.5f, 0.5f);
            _bootSweep.sizeDelta = new Vector2(60f, 5f);
            _bootStart = Time.unscaledTime;
        }

        private void UpdateBoot()
        {
            if (_bootDone || _bootCanvas == null) return;
            float now = Time.unscaledTime;

            if (_bootFadeStart < 0f)
            {
                _bootSweep.anchoredPosition = new Vector2(Mathf.PingPong((now - _bootStart) * 150f, 120f) - 60f, 0f);
                _bootCanvas.GetComponent<CanvasScaler>().scaleFactor = ComputeScale(Screen.width, Screen.height, Screen.dpi, _touchUi);

                // Hand over to the opening card (same look) once the pack check has moved on.
                bool checkedPack = appController != null && appController.Loader != null
                    && appController.Stage != TemplePackAppController.LoadStage.Checking;
                bool timedOut = now - _bootStart > 4f;
                if ((checkedPack && now - _bootStart >= BootMinSeconds) || timedOut || _isWorldSpace) _bootFadeStart = now;
                return;
            }

            // The HUD takes clicks from the first frame of the fade, not from its end.
            _bootGroup.blocksRaycasts = false;
            _bootGroup.interactable = false;
            float t = (now - _bootFadeStart) / BootFadeSeconds;
            _bootGroup.alpha = 1f - Mathf.Clamp01(t);
            if (t >= 1f)
            {
                _bootDone = true;
                _bootCanvas.gameObject.SetActive(false);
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

        private void HandleSolarHourChanged(float hour)
        {
            if (_solarLabel != null) _solarLabel.Set(SolarText(hour), IsHebrew);
            if (_solarSlider != null) _solarSlider.SetValueWithoutNotify(hour);
        }

        private string SolarWindowName(TempleAtmosphere.SolarWindow window)
        {
            switch (window)
            {
                case TempleAtmosphere.SolarWindow.MorningTamid: return T("Morning Tamid", "תמיד של שחר");
                case TempleAtmosphere.SolarWindow.MiddayOfferings: return T("Midday Offerings", "קרבנות היום");
                case TempleAtmosphere.SolarWindow.AfternoonTamid: return T("Afternoon Tamid", "תמיד של בין הערביים");
                case TempleAtmosphere.SolarWindow.EveningLamps: return T("Evening Lamps", "הדלקת המנורה");
                default: return T("Night Watch", "משמרות הלילה");
            }
        }

        /// <summary>"HH:mm" and the halachic window of the hour. The time is digits only, so it needs no Hebrew form.</summary>
        private string SolarText(float hour)
        {
            int quarters = Mathf.RoundToInt(TempleAtmosphere.WrapHour(hour) * 4f) % 96;
            string clock = $"{quarters / 4:00}:{quarters % 4 * 15:00}";
            return $"{clock} · {SolarWindowName(TempleAtmosphere.WindowOf(hour))}";
        }

        private void BuildSolarSettings()
        {
            AddHeading(T("Time of day", "שעת היום"));
            _solarLabel = AddParagraph(SolarText(appController.SolarHour), _m.Body, Ivory);
            _solarSlider = CreateSlider("SolarHourSlider", _content, appController.SolarHour);
            _solarSlider.minValue = TempleAtmosphere.MinSolarHour;
            _solarSlider.maxValue = TempleAtmosphere.MaxSolarHour;
            _solarSlider.SetValueWithoutNotify(Mathf.Clamp(appController.SolarHour, TempleAtmosphere.MinSolarHour, TempleAtmosphere.MaxSolarHour));
            _solarSlider.onValueChanged.AddListener(v => appController.SetSolarHour(Mathf.Round(v * 4f) / 4f));

            TempleAtmosphere.SolarWindow[] windows =
            {
                TempleAtmosphere.SolarWindow.MorningTamid, TempleAtmosphere.SolarWindow.MiddayOfferings,
                TempleAtmosphere.SolarWindow.AfternoonTamid, TempleAtmosphere.SolarWindow.EveningLamps,
                TempleAtmosphere.SolarWindow.NightWatch
            };
            RectTransform row = null;
            for (int i = 0; i < windows.Length; i++)
            {
                if (i % 2 == 0)
                {
                    row = CreateRect($"SolarRow{i / 2}", _content);
                    AddRow(row.gameObject, 8f, 0).reverseArrangement = IsHebrew;
                }
                TempleAtmosphere.SolarWindow window = windows[i];
                GameObject button = CreateButton($"Solar_{window}", row, SolarWindowName(window),
                    () => appController.SetLightingPreset(window), ButtonStyle.Plain, out _, out _);
                SetWidth(button, 0f, 1f);
            }
        }

        private string ExplodeText(float value)
        {
            int percent = Mathf.RoundToInt(value * 100f);
            return T("Exploded view: ", "תצוגה מפורקת: ") + percent + "%";
        }

        private void HandleSourcesTapped(IReadOnlyList<string> sourceIds)
        {
            if (sourceIds == null || sourceIds.Count == 0 || _hudHidden) return;
            if (appController.IsGuidePlaying) appController.ToggleGuidePlay(); // read the source first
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

        private const float WorldCanvasWidth = 1160f;
        private const float WorldCanvasHeight = 700f;
        private const float WorldCanvasScale = 0.00115f; // meters per canvas unit: a panel of about 1.33 x 0.80 m

        /// <summary>
        /// Switches the HUD between Screen Space Overlay (desktop/mobile) and a floating
        /// World Space panel (Meta Quest / PCVR OpenXR, Apple Vision Pro).
        /// </summary>
        public void SetWorldSpaceMode(bool enabled, Transform anchorCamera, float distanceMeters = 1.65f)
        {
            if (_canvas == null) return;
            bool changed = _isWorldSpace != enabled;
            _isWorldSpace = enabled;

            if (enabled)
            {
                _canvas.enabled = true;
                _canvas.renderMode = RenderMode.WorldSpace;
                _canvas.worldCamera = anchorCamera != null ? anchorCamera.GetComponent<Camera>() : Camera.main;
                _canvasRect.sizeDelta = new Vector2(WorldCanvasWidth, WorldCanvasHeight);
                _canvasRect.localScale = Vector3.one * WorldCanvasScale;
                _scaler.enabled = false; // a world canvas keeps its own size
                if (_bootCanvas != null) _bootCanvas.gameObject.SetActive(false);
                _bootDone = true;
                TryAttachTrackedDeviceRaycaster();
                RecenterWorldSpaceHud(anchorCamera, distanceMeters);
            }
            else
            {
                _scaler.enabled = true;
                _canvas.enabled = true;
                _canvas.renderMode = RenderMode.ScreenSpaceOverlay;
                _canvasRect.localScale = Vector3.one;
                _canvasRect.localPosition = Vector3.zero;
                _canvasRect.localRotation = Quaternion.identity;
                _xrDraggingSlider = null;
                _worldHover = null;
                _worldOverPanel = false;
            }

            if (!changed) return;
            BuildHud();
            RefreshUi();
        }

        /// <summary>Shows or hides the floating panel (left menu button in a headset).</summary>
        public void SetWorldHudVisible(bool visible)
        {
            if (!_isWorldSpace || _canvas == null) return;
            _canvas.enabled = visible;
            if (!visible)
            {
                _xrDraggingSlider = null;
                _worldHover = null;
                _worldOverPanel = false;
            }
        }

        /// <summary>
        /// Laser pointer against the World-Space canvas, with no dependency on XR Interaction Toolkit. The ray is
        /// intersected with the canvas plane and tested against the buttons and sliders in canvas space, not
        /// through the camera, so it is exact in stereo and off centre. <see cref="HoveredSelectable"/> is updated on
        /// every call, which lets the caller play hover haptics. Returns true while the ray is on the panel.
        /// </summary>
        public bool TryDispatchWorldPointer(Ray worldRay, bool triggerDown, bool triggerHeld, bool triggerUp, out Vector3 worldHitPoint)
        {
            worldHitPoint = Vector3.zero;
            GameObject lastHover = _worldHover;
            bool hit = DispatchWorldPointer(worldRay, triggerDown, triggerHeld, triggerUp, out worldHitPoint);
            if (_worldHover != lastHover) ShowWorldHover(lastHover, _worldHover);
            // Off the panel the trigger sets a point of the ruler.
            if (!hit && triggerDown && appController != null && appController.IsMeasuring) appController.Ruler.PlacePoint(worldRay);
            return hit;
        }

        private static void ShowWorldHover(GameObject from, GameObject to)
        {
            if (EventSystem.current == null) return;
            var data = new PointerEventData(EventSystem.current);
            if (from != null) ExecuteEvents.Execute(from, data, ExecuteEvents.pointerExitHandler);
            if (to != null) ExecuteEvents.Execute(to, data, ExecuteEvents.pointerEnterHandler);
        }

        private bool DispatchWorldPointer(Ray worldRay, bool triggerDown, bool triggerHeld, bool triggerUp, out Vector3 worldHitPoint)
        {
            worldHitPoint = Vector3.zero;
            _worldHover = null;
            _worldOverPanel = false;
            if (!_isWorldSpace || _canvasRect == null || _canvas == null || !_canvas.enabled)
            {
                _xrDraggingSlider = null;
                return false;
            }

            Plane canvasPlane = new Plane(-_canvasRect.forward, _canvasRect.position);
            if (!canvasPlane.Raycast(worldRay, out float enter) || enter <= 0f || enter > 10f)
            {
                if (triggerUp) _xrDraggingSlider = null;
                return false;
            }

            worldHitPoint = worldRay.GetPoint(enter);
            _worldHitPoint = worldHitPoint;
            if (!PointInRect(_canvasRect, worldHitPoint))
            {
                if (triggerUp) _xrDraggingSlider = null;
                return false;
            }

            _worldScroll = _panel != null && _panel.gameObject.activeInHierarchy && PointInRect(_panel, worldHitPoint) ? _scroll
                : _card != null && _card.gameObject.activeInHierarchy && PointInRect(_card, worldHitPoint) ? _cardScroll : null;
            _worldOverPanel = _worldScroll != null;

            if (_xrDraggingSlider != null)
            {
                _worldHover = _xrDraggingSlider.gameObject;
                if (triggerHeld) UpdateSliderFromWorldPoint(_xrDraggingSlider, worldHitPoint);
                if (triggerUp) _xrDraggingSlider = null;
                return true;
            }

            Selectable target = FindSelectableAt(worldHitPoint);
            _worldHover = target != null ? target.gameObject : null;
            if (!triggerDown || target == null) return true;

            if (target is Slider slider)
            {
                _xrDraggingSlider = slider;
                UpdateSliderFromWorldPoint(slider, worldHitPoint);
            }
            else if (target is Button button)
            {
                button.onClick.Invoke();
            }
            return true;
        }

        private static bool PointInRect(RectTransform rect, Vector3 worldPoint)
        {
            Vector3 local = rect.InverseTransformPoint(worldPoint);
            return rect.rect.Contains(new Vector2(local.x, local.y));
        }

        /// <summary>Topmost enabled button or slider under a world point. Later siblings draw on top.</summary>
        private Selectable FindSelectableAt(Vector3 worldPoint)
        {
            if (Time.unscaledTime - _selectablesStamp > 0.2f)
            {
                _selectablesStamp = Time.unscaledTime;
                _canvas.GetComponentsInChildren(false, _selectables);
            }

            for (int i = _selectables.Count - 1; i >= 0; i--)
            {
                Selectable candidate = _selectables[i];
                if (candidate == null || !candidate.isActiveAndEnabled || !candidate.IsInteractable()) continue;
                if (!(candidate.transform is RectTransform rect) || !PointInRect(rect, worldPoint)) continue;
                // Rows scrolled out of the list are masked, so they must not take the ray.
                ScrollRect list = candidate.GetComponentInParent<ScrollRect>();
                if (list != null && list.viewport != null && !PointInRect(list.viewport, worldPoint)) continue;
                return candidate;
            }
            return null;
        }

        /// <summary>Scrolls the open panel with the thumbstick while the laser is on it. Positive scrolls down.</summary>
        public bool ScrollWorldPanel(float amount)
        {
            if (!_isWorldSpace || !_worldOverPanel || _worldScroll == null) return false;
            RectTransform list = _worldScroll.content;
            float room = Mathf.Max(0f, list.rect.height - _worldScroll.viewport.rect.height);
            _worldScroll.StopMovement();
            list.anchoredPosition = new Vector2(0f, Mathf.Clamp(list.anchoredPosition.y + amount, 0f, room));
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

        /// <summary>Places the panel in front of the viewer at chest height, tilted to face the eyes.</summary>
        public void RecenterWorldSpaceHud(Transform anchorCamera, float distanceMeters = 1.65f)
        {
            if (!_isWorldSpace || _canvas == null || anchorCamera == null) return;
            Vector3 flatForward = Vector3.ProjectOnPlane(anchorCamera.forward, Vector3.up);
            if (flatForward.sqrMagnitude < 0.001f) flatForward = Vector3.forward;
            flatForward.Normalize();

            Vector3 pos = anchorCamera.position + flatForward * distanceMeters;
            pos.y = anchorCamera.position.y - 0.32f; // chest height for a standing or seated viewer
            Vector3 toPanel = pos - anchorCamera.position;
            _canvas.transform.position = pos;
            _canvas.transform.rotation = Quaternion.LookRotation(toPanel.normalized, Vector3.up);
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
            // Some Linux window managers never tell the player that its window has the focus. uGUI then drops every
            // click, while the camera, which reads the mouse directly, still turns. An app that runs in the background
            // and ignores the focus takes pointer events without that message.
            if (!Application.isMobilePlatform)
            {
                Application.runInBackground = true;
                IgnoreWindowFocus();
            }

            EventSystem events = EventSystem.current != null ? EventSystem.current : FindFirstObjectByType<EventSystem>();
            if (events == null) events = new GameObject("TempleEventSystem").AddComponent<EventSystem>();
            events.sendNavigationEvents = false; // Space, Enter and the arrows are shortcuts, not button presses
            if (events.GetComponent<BaseInputModule>() != null) return;
            BaseInputModule module = AddInputSystemModule(events);
            if (module == null) module = events.gameObject.AddComponent<StandaloneInputModule>();
            Debug.Log($"[TemplePackHud] UI input: {module.GetType().Name}.");
        }

        /// <summary>
        /// Tells the Input System package to keep the mouse on without the focus. By default it switches the mouse of an
        /// app that runs in the background off when the focus goes.
        /// </summary>
        private static void IgnoreWindowFocus()
        {
            try
            {
                object settings = Type.GetType("UnityEngine.InputSystem.InputSystem, Unity.InputSystem")?.GetProperty("settings")?.GetValue(null);
                System.Reflection.PropertyInfo behavior = settings?.GetType().GetProperty("backgroundBehavior");
                behavior?.SetValue(settings, Enum.Parse(behavior.PropertyType, "IgnoreFocus"));
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[TemplePackHud] The Input System still depends on the window focus: {ex.Message}");
            }
        }

        /// <summary>
        /// The UI module of the Input System package, or null where that package or its backend is missing. Reflection
        /// keeps the package out of the assembly references, so link.xml must keep the type in a stripped build.
        /// </summary>
        private static BaseInputModule AddInputSystemModule(EventSystem events)
        {
#if ENABLE_INPUT_SYSTEM || !ENABLE_LEGACY_INPUT_MANAGER
            BaseInputModule module = null;
            try
            {
                Type type = Type.GetType("UnityEngine.InputSystem.UI.InputSystemUIInputModule, Unity.InputSystem");
                if (type == null) return null;
                module = (BaseInputModule)events.gameObject.AddComponent(type);
                // The module takes the default actions when it starts. Older versions need to be told.
                if (type.GetProperty("actionsAsset")?.GetValue(module) == null)
                    type.GetMethod("AssignDefaultActions", Type.EmptyTypes)?.Invoke(module, null);
                // One notch of the wheel then scrolls as far as it does with StandaloneInputModule.
                type.GetProperty("scrollDeltaPerTick")?.SetValue(module, 1f);
                return module;
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[TemplePackHud] The Input System UI module is not usable: {ex.Message}");
                if (module != null) DestroyImmediate(module);
                return null;
            }
#else
            return null;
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
            _m = _isWorldSpace ? VrMetrics : _touchUi ? TouchMetrics : DesktopMetrics;
            _panelKey = null;
            _explodeLabel = null;
            _explodeSlider = null;
            _solarLabel = null;
            _solarSlider = null;
            _tabButtons.Clear();

            _safe = CreateRect("SafeArea", _canvasRect);
            _controls = CreateRect("Controls", _safe);
            BuildStick();
            BuildModePill();
            BuildPlayer();
            BuildNotices();
            BuildPanel();
            BuildRail();
            BuildTopBar();
            BuildRestoreButton();
            BuildWelcome();
            BuildToast();
            BuildDiagnostics();
            ApplyLayout();
        }

        private float TopBarHeightNow => _isWorldSpace ? _m.Control + 12f : TopBarHeight;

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
                    // Keep a clean 8 dp gap under the status bar. A taller reported inset only wastes the top of the screen.
                    float topInset = (1f - anchorMax.y) * _units.y;
                    if (topInset > MaxTopInset) anchorMax.y = 1f - MaxTopInset / _units.y;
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

            float barHeight = TopBarHeightNow;
            Place(_topBar, new Vector2(0f, 1f), new Vector2(1f, 1f), new Vector2(Margin, -Margin - barHeight), new Vector2(-Margin, -Margin));
            _titleItem.SetActive(safeSize.x >= 620f);
            _cutawayButton.SetActive(safeSize.x >= 900f);
            _rulerButton.SetActive(safeSize.x >= 900f);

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
                _panel.sizeDelta = new Vector2(Mathf.Min(_isWorldSpace ? 500f : SidePanelWidth, safeSize.x * 0.44f), -panelTop - Margin);

                float railHeight = Mathf.Min(TabCount * (_isWorldSpace ? 84f : 64f) + 12f, safeSize.y - panelTop - Margin);
                _rail.anchorMin = _rail.anchorMax = _rail.pivot = Vector2.one;
                _rail.sizeDelta = new Vector2(RailWidth, railHeight);
                _rail.anchoredPosition = new Vector2(-Margin, -panelTop);
            }
            // The sheet runs on behind the gesture bar with its rounded lower corners off the screen. Its content
            // stops at the safe area, so nothing sits under the gesture bar.
            _panelSkirt.offsetMin = new Vector2(0f, _sheet ? -_bottomInset - 28f : 0f);

            float handleHeight = _sheet ? 22f : 0f;
            _handle.SetActive(_sheet);
            float rowHeight = _sheet ? Mathf.Max(_m.Control, 46f) : _m.Control + 4f;
            foreach (GameObject row in new[] { _tabRow, _headRow, _detailRow })
            {
                Place((RectTransform)row.transform, new Vector2(0f, 1f), Vector2.one,
                    new Vector2(6f, -handleHeight - rowHeight - 4f), new Vector2(-6f, -handleHeight - 2f));
            }
            RectTransform header = (RectTransform)_handle.transform.parent;
            Place(header, new Vector2(0f, 1f), Vector2.one, new Vector2(0f, -handleHeight - rowHeight - 8f), Vector2.zero);
            Place((RectTransform)_scroll.transform, Vector2.zero, Vector2.one,
                new Vector2(2f, 2f), new Vector2(-2f, -handleHeight - rowHeight - 9f));

            _welcomeCard.sizeDelta = new Vector2(Mathf.Min(safeSize.x - 2f * Margin, 460f), Mathf.Max(_welcomeCard.sizeDelta.y, 200f));

            if (!_panelTouched) _panelOpen = !_touchUi && !_sheet;
            _panelAmount = _panelOpen ? 1f : 0f;
            _sheetDrag = 0f;
            PlacePanel();
        }

        // ------------------------------------------------------------------ panel motion

        private void SetPanelOpen(bool open)
        {
            // Every time the panel opens its list starts at the top.
            if (open && !_panelOpen) _scrollTopPending = true;
            _panelOpen = open;
            _panelTouched = true;
            RefreshUi();
        }

        private bool PanelAvailable => !_hudHidden && appController != null && appController.IsPackReady
            && !_welcome.gameObject.activeSelf;

        private float RailWidth => _isWorldSpace ? 104f : _touchUi ? 70f : 78f;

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

            float top = TopBarHeightNow + 2f * Margin;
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
                // The panel fades in beside the rail. The rail stays, also when the panel is folded away.
                float rail = RailWidth + Margin;
                _panel.anchoredPosition = new Vector2(hidden * 28f - rail - Margin, -top);
                float covered = _panelAmount * (_panel.sizeDelta.x + Margin);
                Place(_controls, Vector2.zero, Vector2.one, Vector2.zero, new Vector2(-covered - rail, -top));
                shift = new Vector2(covered > 0f ? -(covered + rail + _rightInset) / _units.x : 0f, 0f);
            }
            _panelGroup.alpha = _sheet ? 1f : _panelAmount;
            _panelGroup.blocksRaycasts = _sheet || _panelAmount > 0.5f;

            _panelShift = shift; // LayoutPlayer adds the playback card and gives it to the camera

            // A bottom sheet would sit on top of the Orbit/Walk pill, so the pill fades out while the sheet is open.
            if (_modeGroup != null)
            {
                float alpha = _sheet ? 1f - Mathf.Clamp01(_panelAmount * 2f) : 1f;
                _modeGroup.alpha = alpha;
                _modeGroup.blocksRaycasts = alpha > 0.5f;
                _modeGroup.interactable = alpha > 0.5f;
            }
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
            if (!_isWorldSpace) row.padding = new RectOffset(6, 6, 4, 4); // 44 dp pill, 36 dp buttons

            GameObject menu = CreateButton("MenuBtn", _topBar, null, ToggleMenu, ButtonStyle.Plain, out _, out _);
            SetWidth(menu, _isWorldSpace ? _m.Control : 40f);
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
            _eraButton = era;
            _eraBadge.color = Gold;
            SetWidth(era, 0f, 1f);

            // Takes the place of the era name while a model loads. The scene under it stays usable.
            Image status = CreateBox("StatusPill", _topBar, new Color(ActiveFill.r, ActiveFill.g, ActiveFill.b, 0.55f), Hairline);
            status.raycastTarget = false;
            _statusPill = status.gameObject;
            SetWidth(_statusPill, 0f, 1f);
            HorizontalLayoutGroup statusRow = AddRow(_statusPill, 8f, 4);
            statusRow.padding = new RectOffset(12, 12, 4, 4);
            // A small gold arc that turns while a model loads, so a slow era switch never looks frozen.
            Image spinner = CreateImage("Spinner", status.transform, _circleEdge, Gold);
            spinner.type = Image.Type.Filled;
            spinner.fillMethod = Image.FillMethod.Radial360;
            spinner.fillAmount = 0.3f;
            spinner.raycastTarget = false;
            _spinner = spinner.rectTransform;
            SetSize(spinner.gameObject, 18f, 18f);
            _statusLabel = CreateText("Label", status.transform, _m.Body, Gold, false, TextAnchor.MiddleCenter);

            _cutawayButton = CreateButton("CutawayBtn", _topBar, "", ToggleCutaway, ButtonStyle.Plain, out _cutawayLabel, out _);
            SetWidth(_cutawayButton, 104f);
            _rulerButton = CreateButton("RulerBtn", _topBar, "", ToggleRuler, ButtonStyle.Plain, out _rulerLabel, out _);
            SetWidth(_rulerButton, 96f);

            GameObject lang = CreateButton("LangBtn", _topBar, "", ToggleLanguage, ButtonStyle.Plain, out _langLabel, out _);
            SetWidth(lang, _touchUi ? 54f : 62f);

            GameObject keilim = CreateButton("KeilimBtn", _topBar, "", ToggleKeilim, ButtonStyle.Plain, out _keilimLabel, out _keilimBg);
            SetWidth(keilim, 88f);
            if (!_isWorldSpace)
            {
                foreach (GameObject item in new[] { menu, era, _statusPill, _cutawayButton, _rulerButton, lang, keilim })
                    SetHeight(item, TopBarHeight - 8f);
            }
        }

        private void BuildPanel()
        {
            _panel = CreateRect("Panel", _safe);
            _panelGroup = _panel.gameObject.AddComponent<CanvasGroup>();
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
            AddRow(_tabRow, 3f, 0).childForceExpandHeight = true;
            AddTabButtons(tabs);

            RectTransform head = CreateRect("HeadBar", header);
            _headRow = head.gameObject;
            AddRow(_headRow, 2f, 0).childForceExpandHeight = true;
            _headLabel = CreateText("Title", head, _m.Head + 2, Gold, false);
            SetWidth(_headLabel.gameObject, 0f, 1f);
            AddCloseButton(head);
            Image rule = CreateImage("Divider", header, null, Divider);
            rule.raycastTarget = false;
            Place(rule.rectTransform, Vector2.zero, new Vector2(1f, 0f), new Vector2(14f, 0f), new Vector2(-14f, 1f));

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
            GameObject close = CreateIconButton("CloseBtn", parent, HudIcon.Close, () =>
            {
                ClearDetail();
                SetPanelOpen(false);
            }, ButtonStyle.Quiet, out _);
            SetWidth(close, _m.Control);
        }

        /// <summary>The pages on a slim pill at the side. A click on the open page folds the panel away.</summary>
        private void BuildRail()
        {
            Image box = CreateBox("Rail", _safe, Glass, Hairline);
            _rail = box.rectTransform;
            VerticalLayoutGroup column = AddColumn(_rail.gameObject, 3f, 6);
            column.childForceExpandHeight = true;
            AddTabButtons(_rail);
        }

        private void AddTabButtons(Transform parent)
        {
            bool rail = parent == _rail;
            for (int i = 0; i < TabCount; i++)
            {
                Tab tab = (Tab)i;
                GameObject button = CreateIconButton($"Tab{tab}", parent, TabIcons[i], () =>
                {
                    if (rail) ToggleTab(tab);
                    else SelectTab(tab);
                }, ButtonStyle.Quiet, out _, rail ? 24f : 20f);
                VerticalLayoutGroup column = button.GetComponent<VerticalLayoutGroup>();
                column.padding = new RectOffset(1, 1, 3, 3); // six tabs share one row, also on a 320 dp phone
                column.spacing = rail ? 3f : 0f;
                SetHeight(button, 0f);
                if (!rail) SetWidth(button, 0f, 1f);
                HudText label = CreateText("Label", button.transform, rail ? _m.Small : 11, Dim, false, TextAnchor.MiddleCenter);
                button.GetComponent<ButtonSkin>().Label = label;
                _tabButtons.Add((tab, button, label));
            }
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
            _modeGroup = _modePill.AddComponent<CanvasGroup>();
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

            BuildRulerCard(stack);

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
            SetWidth(CreateIconButton("DismissBtn", buttons, HudIcon.Close, () => appController.DismissError(), ButtonStyle.Plain, out _), _m.Control);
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
            _scrollTopPending = true;
            SetPanelOpen(!close);
        }

        private void SelectTab(Tab tab)
        {
            ClearDetail();
            _tab = tab;
            _scrollTopPending = true;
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
            _scrollTopPending = true;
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
            _archaeology = appController.Loader.GetSource(_detailSourceId)?.category == "archaeology";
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
            // Once there is something to see, the opening screen never comes back over it and takes clicks.
            bool welcome = !_sceneShown;
            _welcome.gameObject.SetActive(welcome);
            if (welcome) RefreshWelcome(hasError);

            _topBar.gameObject.SetActive(!welcome && !_hudHidden);
            _rail.gameObject.SetActive(!welcome && !_hudHidden && !_sheet);
            _restoreButton.SetActive(!welcome && _hudHidden);
            _restoreLabel.Set(T("Show", "הצגה"), he);

            _topBar.GetComponent<HorizontalLayoutGroup>().reverseArrangement = he;
            _tabRow.GetComponent<HorizontalLayoutGroup>().reverseArrangement = he;
            _headRow.GetComponent<HorizontalLayoutGroup>().reverseArrangement = he;
            _detailRow.GetComponent<HorizontalLayoutGroup>().reverseArrangement = he;
            _title.Set(T("Third Beis HaMikdash", "בית המקדש השלישי"), he);
            _langLabel.Set(he ? "EN" : "עב", !he);
            _keilimLabel.Set(studio ? T("Mikdash", "המקדש") : T("Keilim", "כלים"), he);
            Paint(_keilimBg.gameObject, studio ? ButtonStyle.Active : ButtonStyle.Plain);
            _cutawayLabel.Set(T("Cutaway", "חתך ההיכל"), he);
            Paint(_cutawayButton, appController.IsCutaway ? ButtonStyle.Active : ButtonStyle.Plain);
            _rulerLabel.Set(T("Measure", "מדידה"), he);
            Paint(_rulerButton, appController.IsMeasuring ? ButtonStyle.Active : ButtonStyle.Plain);
            _eraBadge.Set(BadgeText(studio), he);

            // Walk stick and camera mode
            bool walking = appController.ActiveCameraMode == TemplePackAppController.CameraControlMode.Walk;
            bool scene = !welcome && !_isWorldSpace;
            _stick.gameObject.SetActive(scene && walking && _touchUi);
            _modePill.SetActive(scene && !studio && !_hudHidden && appController.ActiveProgram == null);
            _orbitLabel.Set(T("Orbit", "סיבוב"), he);
            _walkLabel.Set(T("Walk", "הליכה"), he);
            Paint(_orbitBg.gameObject, walking ? ButtonStyle.Quiet : ButtonStyle.Primary);
            Paint(_walkBg.gameObject, walking ? ButtonStyle.Primary : ButtonStyle.Quiet);

            // Notices
            bool loading = !welcome && appController.IsBusy;
            _statusPill.SetActive(loading);
            _eraButton.SetActive(!loading);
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

            RefreshRulerCard(!welcome && !_hudHidden);
            RefreshPlayer(!welcome && !_hudHidden);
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
                case TemplePackAppController.LoadStage.ApplyingShittah:
                    return T("Applying Shittah…", "מעדכן שיטה…");
                case TemplePackAppController.LoadStage.LoadingEra:
                    return T("Opening ", "פותח: ") + EraName(id) + "…";
                case TemplePackAppController.LoadStage.LoadingKli:
                    string name = appController.Loader.TryGetKli(id, out KeilimSpecData kli) ? KliName(kli) : id;
                    return T("Opening ", "פותח: ") + name + "…";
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
                return percent + T("% · Checking and unpacking…", "% · בדיקה ופתיחת הקבצים…");
            }
            if (appController.DownloadTotalMegabytes <= 0f) return percent + T("% · Downloading…", "% · מוריד…");
            string done = appController.DownloadedMegabytes.ToString("F1", System.Globalization.CultureInfo.InvariantCulture);
            int total = Mathf.RoundToInt(appController.DownloadTotalMegabytes);
            return string.Format(T("{0}% · {1} of {2} MB", "{0}% · {1} מתוך {2} מ״ב"), percent, done, total);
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
            else body = string.Format(T(
                "Walk through the Mishkan, every Beis HaMikdash and the sacred Keilim in 3D. The models are a one-time download of about {0} MB. After that the app works offline.",
                "סיור בתלת־ממד במשכן, בבתי המקדש ובכלי הקודש. הדגמים יורדים פעם אחת, כ־{0} מ״ב, ולאחר מכן היישום פועל ללא חיבור."), PackDownloadMegabytes);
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
                    : string.Format(T("Download 3D Temple Pack ({0} MB)", "הורדת דגמי המקדש ({0} מ״ב)"), PackDownloadMegabytes),
                he);
            // Models that will not open may be damaged, so offer a fresh copy too.
            bool redownload = !busy && hasError && appController.IsPackReady;
            _welcomeSecondary.SetActive(downloading || redownload);
            _welcomeSecondaryLabel.Set(
                downloading ? T("Cancel", "ביטול") : string.Format(T("Download again ({0} MB)", "הורדה מחדש ({0} מ״ב)"), PackDownloadMegabytes), he);
            _welcomeLangLabel.Set(he ? "English" : "עברית", !he);
        }

        // ------------------------------------------------------------------ panel content

        private TextAnchor Start => IsHebrew ? TextAnchor.MiddleRight : TextAnchor.MiddleLeft;

        private void RefreshPanel()
        {
            bool he = IsHebrew;
            bool detail = HasDetail;
            _tabRow.SetActive(!detail && _sheet);
            _headRow.SetActive(!detail && !_sheet);
            _detailRow.SetActive(detail);
            _backLabel.Set("‹ " + T("Back", "חזרה"), he);
            string[] names =
            {
                T("Eras", "תקופות"), T("Learn", "לימוד"), T("Views", "מבטים"), T("Keilim", "כלים"), T("Sources", "מקורות"),
                T("Settings", "הגדרות")
            };
            _headLabel.alignment = Start;
            _headLabel.Set(names[(int)_tab], he);
            foreach ((Tab tab, GameObject button, HudText label) in _tabButtons)
            {
                label.Set(names[(int)tab], he);
                Paint(button, tab == _tab && (_panelOpen || _sheet) ? ButtonStyle.Active : ButtonStyle.Quiet);
            }
            if (!_panelOpen) return;

            // A tab that opens or switches always starts flush at the top, even when its content did not change.
            bool toTop = _scrollTopPending;
            if (toTop)
            {
                _scrollTopPending = false;
                _scrollTopFrames = 3;
                _panelKey = null;
            }

            // State changes arrive often while loading. Rebuild only when the content differs.
            TemplePackXrRig rig = Rig;
            string key = string.Join("|", _tab, _detailSourceId, _detailPartId, Lang, appController.ActiveViewMode,
                appController.Loader.CurrentEraId, appController.CurrentKliId, appController.SelectedPartId,
                appController.IsXRayEnabled, _filterSourcesByEra, _archaeology, _roleIndex, StudyKey, _showOtherEraShittos, string.Join(",", _alsoHere),
                rig != null ? rig.SettingsKey : "", appController.IsBusy, appController.Loader.CurrentAmahStandard,
                _tab == Tab.Settings && appController.Loader.IsModular
                    ? string.Join(",", appController.Loader.CurrentShittah) : "");
            if (key == _panelKey) return;
            string page = string.Join("|", _tab, _detailSourceId, _detailPartId);
            bool samePage = _panelKey != null && _panelKey.StartsWith(page + "|", StringComparison.Ordinal);
            float scroll = toTop ? 0f : samePage ? _content.anchoredPosition.y : detail ? 0f : _listScroll;
            _panelKey = key;

            _explodeLabel = null;
            _explodeSlider = null;
            _solarLabel = null;
            _solarSlider = null;
            _zoneLabel = null;
            ClearChildren(_content);
            if (_detailSourceId.Length > 0) BuildSourceDetail();
            else if (_detailPartId.Length > 0) BuildPartDetail();
            else if (_tab == Tab.Eras) BuildEras();
            else if (_tab == Tab.Learn) BuildLearn();
            else if (_tab == Tab.Views) BuildViews();
            else if (_tab == Tab.Keilim) BuildKeilim();
            else if (_tab == Tab.Settings) BuildSettings();
            else BuildSources();

            LayoutRebuilder.ForceRebuildLayoutImmediate(_content);
            float room = Mathf.Max(0f, _content.rect.height - _scroll.viewport.rect.height);
            _scroll.StopMovement();
            _content.anchoredPosition = new Vector2(0f, Mathf.Clamp(scroll, 0f, room));
            if (toTop) PinScrollToTop();
        }

        /// <summary>
        /// Lays the list out and puts its first row flush under the tabs. The content hangs from the top edge
        /// (anchors 0..1 at y = 1, pivot y = 1), so a normalized position of 1 is always the first row.
        /// </summary>
        private void PinScrollToTop()
        {
            if (_scroll == null || _content == null) return;
            _content.anchorMin = new Vector2(0f, 1f);
            _content.anchorMax = Vector2.one;
            _content.pivot = new Vector2(0.5f, 1f);
            Canvas.ForceUpdateCanvases();
            LayoutRebuilder.ForceRebuildLayoutImmediate(_content);
            _scroll.StopMovement();
            _content.anchoredPosition = new Vector2(0f, 0f);
            _scroll.verticalNormalizedPosition = 1f;
        }

        /// <summary>
        /// The panel is inactive while it is first filled, so its rows have no size yet. Once it is on screen,
        /// pin the list to the top for a few frames, until the layout has settled.
        /// </summary>
        private void SettleScrollAtTop()
        {
            if (_scrollTopFrames <= 0 || _scroll == null || _panel == null || !_panel.gameObject.activeInHierarchy) return;
            _scrollTopFrames--;
            PinScrollToTop();
        }

        // Match READING_ERAS in src/ui/sourcesView.ts. The remaining readings concern Bayis Shlishi.
        private static bool ShittahAppliesToEra(string key, string era) => key switch
        {
            "amahStandard" or "menorahBranches" or "meilBells" => true,
            "vesselOrientation" => era != "bayis_rishon",
            "seferTorahPosition" => era is "mishkan" or "shiloh" or "bayis_rishon" or "bayis_shlishi",
            "heichalDoors" => era is "bayis_sheni_ezra" or "bayis_sheni" or "bayis_shlishi",
            "lionFootprint" or "sheniChambersOrder" or "taimPlan" => era == "bayis_sheni",
            "evenHashtiyah" => era is "bayis_rishon" or "bayis_sheni_ezra" or "bayis_sheni" or "bayis_shlishi",
            "ulamRovadin" => era is "bayis_sheni_ezra" or "bayis_sheni",
            "gateEilim" or "lishkosHakodesh" or "masterLayout" => era == "bayis_shlishi",
            _ => era == "bayis_shlishi"
        };

        private string ShittahEraTag(string key)
        {
            var names = new List<string>();
            foreach (string id in TemplePackAppController.OrderedEraIds)
            {
                if (!ShittahAppliesToEra(key, id) || !appController.Loader.TryGetEra(id, out EraSpecData era)) continue;
                string name = IsHebrew ? era.he?.name : era.en?.name;
                if (!string.IsNullOrEmpty(name)) names.Add(name);
            }
            return string.Join(" · ", names);
        }

        private bool _applyingPreset;

        private void BuildShittahPresets()
        {
            IReadOnlyList<ShittahPresetData> presets = TempleStudyData.LastReadPresets;
            if (presets == null || presets.Count == 0 || !appController.Loader.IsModular) return;

            AddHeading(T("Shittah presets", "מערכות שיטות"));
            ShittahPresetData activePreset = null;
            for (int i = 0; i < presets.Count; i++)
            {
                ShittahPresetData preset = presets[i];
                bool matched = preset.Matches(appController.Loader.CurrentShittah, appController.Loader.CurrentAmahStandard);
                if (matched) activePreset = preset;
                string label = preset.Name?.Get(Lang);
                if (string.IsNullOrEmpty(label)) label = preset.Id;
                GameObject btn = CreateButton($"ShittahPreset_{preset.Id}", _content, label,
                    () => ApplyShittahPreset(preset), matched ? ButtonStyle.Active : ButtonStyle.Plain, out _, out _);
                btn.GetComponent<Button>().interactable = !appController.IsBusy && !_applyingPreset && !matched;
            }
            if (activePreset != null)
            {
                string summary = activePreset.Summary?.Get(Lang);
                if (!string.IsNullOrEmpty(summary)) AddParagraph(summary, _m.Small, Ivory);
                foreach (BilingualTextData cite in activePreset.Citations)
                {
                    string line = cite?.Get(Lang);
                    if (!string.IsNullOrEmpty(line)) AddParagraph(line, _m.Small, Dim);
                }
            }
        }

        private async void ApplyShittahPreset(ShittahPresetData preset)
        {
            TemplePackLoader loader = appController != null ? appController.Loader : null;
            if (preset == null || loader == null || !loader.IsModular || appController.IsBusy || _applyingPreset) return;

            var next = new Dictionary<string, string>(loader.CurrentShittah, StringComparer.Ordinal);
            foreach (KeyValuePair<string, string> pair in preset.Options)
            {
                if (pair.Key != "amahStandard" && loader.CurrentShittah.ContainsKey(pair.Key))
                    next[pair.Key] = pair.Value;
            }
            _applyingPreset = true;
            RefreshUi();
            try
            {
                if (preset.Options.TryGetValue("amahStandard", out string amah) && !string.IsNullOrEmpty(amah))
                    loader.ApplyAmahStandard(amah);
                await loader.ApplyShittahAsync(next);
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[TemplePackHud] Failed to apply preset '{preset.Id}': {ex.Message}", this);
            }
            finally
            {
                _applyingPreset = false;
                if (this != null) RefreshUi();
            }
        }

        private void BuildModularSettings()
        {
            TemplePackLoader loader = appController.Loader;
            string era = loader.CurrentEraId;
            int start = _content.childCount;
            BuildShittos();
            if (_content.childCount == start && (!loader.IsModular || loader.Assemblies.amahStandards.Length == 0)) return;

            // BuildShittos emits each Shittah_<key> button followed by its expanded options and sources.
            // Keep those siblings together and leave the section heading in place.
            const string prefix = "Shittah_";
            var relevant = new List<Transform>();
            var others = new List<Transform>();
            List<Transform> group = null;
            int otherCount = 0;
            for (int i = start; i < _content.childCount; i++)
            {
                Transform row = _content.GetChild(i);
                if (row.name.StartsWith(prefix, StringComparison.Ordinal))
                {
                    string key = row.name.Substring(prefix.Length);
                    group = string.IsNullOrEmpty(era) || ShittahAppliesToEra(key, era) ? relevant : others;
                    if (group == others)
                    {
                        otherCount++;
                        if (_showOtherEraShittos)
                            CreateText("EraTag", row, _m.Small, Gold, true, Start).Set(ShittahEraTag(key), IsHebrew);
                    }
                }
                group?.Add(row);
            }

            if (_content.childCount == start) AddHeading(T("Shittos", "שיטות"));
            BuildShittahPresets();
            if (!string.IsNullOrEmpty(era))
                AddParagraph(T("Relevant to " + EraName(era), "רלוונטי לתקופה זו"), _m.Head, Gold);
            BuildAmahStandards();
            foreach (Transform row in relevant) row.SetAsLastSibling();
            if (otherCount == 0) return;

            string label = T("Other Eras", "תקופות אחרות") + " (" + otherCount + ")";
            CreateButton("OtherEraShittos", _content, (_showOtherEraShittos ? "− " : "+ ") + label, () =>
            {
                _showOtherEraShittos = !_showOtherEraShittos;
                RefreshUi();
            }, _showOtherEraShittos ? ButtonStyle.Active : ButtonStyle.Plain, out _, out _);
            foreach (Transform row in others)
            {
                if (_showOtherEraShittos) row.SetAsLastSibling();
                else row.gameObject.SetActive(false);
            }
        }

        private void BuildAmahStandards()
        {
            TemplePackLoader loader = appController.Loader;
            if (loader.IsModular && loader.Assemblies.amahStandards.Length > 0)
            {
                AddHeading(T("Shiur HaAmah", "שיעור האמה"));
                foreach (AmahStandardData standard in loader.Assemblies.amahStandards)
                {
                    string id = standard.id;
                    string label = id switch
                    {
                        "rav_chaim_naeh" => T("Rav Chaim Naeh (48 cm)", "רבי חיים נאה (48 ס״מ)"),
                        "chazon_ish" => T("Chazon Ish (57.6 cm)", "חזון איש (57.6 ס״מ)"),
                        _ => T(standard.label?.en ?? id, "שיעור נוסף")
                    };
                    bool selected = loader.CurrentAmahStandard == id ||
                        (loader.CurrentAmahStandard == null && Mathf.Approximately(standard.meters, loader.Assemblies.baseAmahMeters));
                    AddAssemblyButton(id, label, selected, () => appController.SetAmahStandard(id));
                }
            }
        }

        private void AddAssemblyButton(string id, string label, bool selected, Action apply)
        {
            GameObject button = CreateButton(id, _content, label, apply,
                selected ? ButtonStyle.Active : ButtonStyle.Plain, out _, out _);
            button.GetComponent<Button>().interactable = !appController.IsBusy && !selected;
        }

        private string AssemblyLabel(string id) => id switch
        {
            "lechemShape" => T("Shape of the showbread", "צורת לחם הפנים"),
            "rambam_box" => T("Open box", "תיבה פרוצה"),
            "rashi_boat" => T("Horned boat", "ספינה רוקדת"),
            "menorahBranches" => T("Menorah branches", "קני המנורה"),
            "straight" => T("Straight", "ישרים"),
            "curved" => T("Curved", "מעוגלים"),
            "keveshDirection" => T("Altar ramp", "כיוון כבש המזבח"),
            "south" => T("South", "דרום"),
            "east" => T("East", "מזרח"),
            "incenseAltar" => T("Incense altar", "מזבח הקטורת"),
            "shmos_1x1x2" => T("1 × 1 × 2 amos", "1 × 1 × 2 אמות"),
            "yechezkel_2x2x3" => T("2 × 2 × 3 amos", "2 × 2 × 3 אמות"),
            "outerCourt" => T("Outer court", "החצר החיצונה"),
            "yechezkel_open" => T("Open court", "חצר פתוחה"),
            "soreg_chel" => T("Soreg and Chel", "סורג וחיל"),
            "meilBells" => T("Bells on the Me’il", "פעמוני המעיל"),
            "rambam_72" => T("72 bells", "שבעים ושנים"),
            "rashi_36" => T("36 bells", "שלושים ושישה"),
            "harHaBayisScale" => T("Boundary of Har HaBayis", "גבולות הר הבית"),
            "amos_500" => T("500 amos", "חמש מאות אמות"),
            "kanim_500" => T("500 reeds", "חמש מאות קנים"),
            "altarYesod" => T("Base of the altar", "יסוד המזבח"),
            "partial" => T("North and west", "בצפון ובמערב"),
            "all_round" => T("All around", "סביב סביב"),
            "ritzpah" => T("Ritzpah before the chambers", "הרצפה שלפני הלשכות"),
            "on_ground" => T("On the ground", "על הקרקע"),
            "on_columns" => T("On columns", "על עמודים"),
            "cheruvimFacing" => T("Faces of the Keruvim on the Kapores", "פני הכרובים שעל הכפורת"),
            "facing_each_other" => T("Facing each other", "איש אל אחיו"),
            "facing_house" => T("Facing the House", "ופניהם לבית"),
            "paroches" => T("Entrance to the Kodesh HaKodashim", "הכניסה לקודש הקודשים"),
            "drawn" => T("Curtains drawn apart", "פרוכות פתוחות לצדדים"),
            "offset" => T("Two offset curtains", "שתי פרוכות זו כנגד זו"),
            "devirCeiling" => T("Height of the Kodesh HaKodashim", "גובה קודש הקודשים"),
            "amos_20" => T("20 amos", "עשרים אמה"),
            "amos_40" => T("40 amos", "ארבעים אמה"),
            "westernBuilding" => T("The Binyan in the west", "הבניין שבמערב"),
            "binyan" => T("A separate building", "בניין נפרד"),
            "open_yard" => T("The House and its cells", "הבית ותאיו"),
            "ezrasNashim" => T("Ezras Nashim", "עזרת נשים"),
            "omitted" => T("Omitted", "ללא"),
            "included" => T("Included", "כלול"),
            "amahStandard" => T("Length of the amah", "שיעור האמה"),
            "vesselOrientation" => T("Direction of the Menorah and the Shulchan", "כיוון המנורה והשולחן"),
            "rambam_mixed" => T("Rambam · Menorah N–S, Shulchan E–W", "רמב״ם · מנורה צפון ודרום, שולחן מזרח ומערב"),
            "east_west" => T("Rabbi · East–West", "רבי · מזרח ומערב"),
            "north_south" => T("R’ Elazar b’R’ Shimon · North–South", "רבי אלעזר ברבי שמעון · צפון ודרום"),
            "seferTorahPosition" => T("Place of the Sefer Torah by the Aron", "מקום ספר התורה אצל הארון"),
            "inside_rmeir" => T("Rabbi Meir · inside the Aron", "רבי מאיר · בתוך הארון"),
            "outside_ryehudah" => T("Rabbi Yehudah · on a shelf outside", "רבי יהודה · על מדף מבחוץ"),
            "heichalDoors" => T("Doors of the Heichal", "דלתות ההיכל"),
            "tanna_kamma" => T("Tanna Kamma · four leaves", "תנא קמא · ארבע דלתות"),
            "rabbi_yehudah" => T("R’ Yehudah · folding Artzmita", "רבי יהודה · כמין איצטרמיטה"),
            "lionFootprint" => T("Lion-shaped plan of the Second House", "צורת הארי של בית שני"),
            "stepped" => T("Stepped · 100 and 70 amos", "מדורג · מאה ושבעים אמה"),
            "rambam_taper" => T("Rambam · gradual taper", "רמב״ם · היצרות הדרגתית"),
            "sheniChambersOrder" => T("Six chambers of the Azarah in the Second House", "שש לשכות העזרה בבית שני"),
            "middos" => T("Middos · HaGazis in the south", "משנת מדות · לשכת הגזית בדרום"),
            "rambam" => T("Rambam · HaGazis in the north", "רמב״ם · לשכת הגזית בצפון"),
            "ulamRovadin" => T("The Rovadin of the Ulam in the Second House", "הרובדים של האולם בבית שני"),
            "stair_landings" => T("Landings in the stair", "רובדים במעלות"),
            "rambam_wall_bands" => T("Rambam · bands on the walls", "רמב״ם · רובדים בכותלי האולם"),
            "gateEilim" => T("Pillars of the gates", "עמודי השערים"),
            "gatehouse" => T("Within the gatehouse", "בתוך בית השער"),
            "sixty_amos" => T("Sixty amos high", "שישים אמה"),
            "lishkosHakodesh" => T("Chambers beside the House", "הלשכות שבצדי הבית"),
            "two_rows" => T("Two rows and a walk", "שתי שורות ומהלך"),
            "ramchal_pillars" => T("Ramchal · one block on pillars", "רמח״ל · בניין אחד על עמודים"),
            "evenHashtiyah" => T("Place of the Even HaShtiyah and Aron", "מקום אבן השתייה והארון"),
            "center" => T("Center of the Kodesh HaKodashim", "במרכז קודש הקודשים"),
            "rambam_west" => T("Rambam · West of the Kodesh HaKodashim", "רמב״ם · במערב קודש הקודשים"),
            "taimPlan" => T("Plan of the thirty-eight Ta’im in Bayis Sheni", "מבנה שלושים ושמונה התאים בבית שני"),
            "row_cells" => T("Row of chambers along the House", "טור חדרים לאורך הבית"),
            "rambam_nested" => T("Rambam · nested parallel spaces & Yetzi’im", "רמב״ם · תאים מקבילים ויציעים"),
            "thirdTempleCheruvim" => T("Standing Keruvim in the Kodesh HaKodashim", "הכרובים העומדים בקודש הקודשים"),
            "masterLayout" => T("Third Temple master layout", "מתאר־העל של הבית השלישי"),
            "yechezkel_500" => T("Yechezkel · 500 × 500 square", "יחזקאל · ריבוע 500 × 500"),
            "ramchal_334x329" => T("Ramchal · 334 × 329 Mishkanei Elyon", "רמח״ל · משכני עליון 334 × 329"),
            _ => T(id, "אפשרות נוספת")
        };

        private void BuildSettings()
        {
            TemplePackXrRig rig = Rig;

            AddHeading(T("Language", "שפה"));
            CreateButton("LanguageSetting", _content, IsHebrew ? "English" : "עברית", ToggleLanguage, ButtonStyle.Plain, out HudText langLabel, out _);
            langLabel.Set(IsHebrew ? "English" : "עברית", !IsHebrew);

            BuildModularSettings();
            BuildSolarSettings();

            AddHeading(T("Virtual reality", "מציאות מדומה"));
            AddParagraph(T("These settings work in a Meta Quest or PC headset.", "ההגדרות פועלות באוזניות מציאות מדומה."), _m.Small, Dim);
            if (rig != null)
            {
                AddParagraph(T("Height", "גובה"), _m.Body, Ivory);
                RectTransform heights = CreateRect("HeightRow", _content);
                AddRow(heights.gameObject, 8f, 0).reverseArrangement = IsHebrew;
                (TemplePackXrRig.HeightPreset preset, string label)[] presets =
                {
                    (TemplePackXrRig.HeightPreset.Standing, T("Standing", "עומד")),
                    (TemplePackXrRig.HeightPreset.Seated, T("Seated", "יושב")),
                    (TemplePackXrRig.HeightPreset.Child, T("Child", "ילד")),
                };
                foreach ((TemplePackXrRig.HeightPreset preset, string label) item in presets)
                {
                    TemplePackXrRig.HeightPreset chosen = item.preset;
                    GameObject button = CreateButton($"Height_{chosen}", heights, item.label, () =>
                    {
                        rig.SetHeightPreset(chosen);
                        RefreshUi();
                    }, rig.Height == chosen ? ButtonStyle.Active : ButtonStyle.Plain, out _, out _);
                    SetWidth(button, 0f, 1f);
                }

                AddToggle("VignetteToggle", T("Comfort vignette", "הצללת קצוות לנוחות"), rig.ComfortVignetteEnabled,
                    () => rig.SetComfortVignette(!rig.ComfortVignetteEnabled));
                AddToggle("SnapTurnToggle", T("Snap turn (30°)", "סיבוב בקפיצות (30°)"), rig.SnapTurnEnabled,
                    () => rig.SetSnapTurn(!rig.SnapTurnEnabled));
            }

            AddHeading(T("3D models", "דגמי תלת־ממד"));
            AddParagraph(T("Fetch a fresh copy if a model looks damaged.", "הורדת עותק חדש אם דגם נראה פגום."), _m.Small, Dim);
            CreateButton("RedownloadPack", _content,
                string.Format(T("Download the models again ({0} MB)", "הורדה מחדש של הדגמים ({0} מ״ב)"), PackDownloadMegabytes),
                () =>
                {
                    if (appController != null && !appController.IsBusy) _ = appController.DownloadAndInitializeAsync();
                }, ButtonStyle.Plain, out _, out _);
        }

        private void AddToggle(string name, string label, bool on, Action onClick)
        {
            string state = on ? T("on", "פועל") : T("off", "כבוי");
            CreateButton(name, _content, $"{label}: {state}", () =>
            {
                onClick();
                RefreshUi();
            }, on ? ButtonStyle.Active : ButtonStyle.Plain, out _, out _);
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
            BuildTools();
            if (!string.IsNullOrEmpty(current) && appController.Loader.TryGetEra(current, out EraSpecData era) && era.highlights != null)
            {
                AddHeading(EraName(current));
                foreach (EraHighlightData highlight in era.highlights)
                {
                    if (highlight == null) continue;
                    string id = highlight.id;
                    EraHighlightTextData text = IsHebrew && !string.IsNullOrEmpty(highlight.he?.label) ? highlight.he : highlight.en;
                    AddListButton($"View_{id}", string.IsNullOrEmpty(text?.label) ? id : text.label, text?.detail, false,
                        () =>
                        {
                            appController.FocusEraHighlight(id);
                            if (_sheet) SetPanelOpen(false); // the sheet would hide half of the view
                        });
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
                AddParagraph(T("Parts", "חלקים") + " (" + kli.parts.Length + ")", _m.Head, Gold);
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

        private string SourceSection(bool archaeology) => archaeology
            ? T("Archaeological Context", "הקשר ארכאולוגי") : T("Torah Sources", "מקורות התורה");

        private void AddSectionButton(Transform parent, bool archaeology)
        {
            GameObject button = CreateButton(archaeology ? "Archaeology" : "Torah", parent, SourceSection(archaeology), () =>
            {
                _archaeology = archaeology;
                _scrollTopPending = true;
                RefreshUi();
            }, _archaeology == archaeology ? ButtonStyle.Active : ButtonStyle.Plain, out _, out _);
            SetWidth(button, 0f, 1f);
        }

        private void UpdateZone()
        {
            if (_zoneLabel == null || !_panelOpen || appController.ControlledCamera == null) return;
            var loader = appController.Loader;
            var zone = loader.ZoneAt(appController.ControlledCamera.transform.position, out var law);
            if (zone == _zone && law == _law) return;
            _zone = zone;
            _law = law;
            if (zone == null) { _zoneLabel.Set("", IsHebrew); return; }
            var role = loader.Kedushah.roles[_roleIndex];
            var access = Array.Find(zone.access, a => a.role == role.id);
            string status = access.access == "conditional" ? T("Conditional", "בתנאי")
                : access.access == "restricted" ? T("Restricted", "אסור") : T("Permitted", "מותר");
            _zoneLabel.Set($"{zone.level} · {zone.Get(Lang)} · {law.badge.Get(Lang)}\n" +
                (_roleIndex == 0 ? "" : status + " · ") + access.rule.Get(Lang) + "\n" +
                law.slaughter.Get(Lang) + "\n" + law.eating.Get(Lang) + "\n" + law.source.Get(Lang), IsHebrew);
        }

        private void BuildStudy()
        {
            var loader = appController.Loader;
            if (loader.Kedushah != null && loader.CurrentEraRoot != null)
            {
                var roles = loader.Kedushah.roles;
                AddListButton("ZoneRole", T("Kedushah", "קדושה") + " · " + roles[_roleIndex].Get(Lang),
                    T("Change role", "החלפת תפקיד"), false, () =>
                    {
                        _roleIndex = (_roleIndex + 1) % roles.Length;
                        RefreshUi();
                    });
                _zoneLabel = AddParagraph("…", _m.Small, Ivory);
                _zone = null;
                UpdateZone();
            }
        }

        private void BuildSources()
        {
            string currentEra = appController.Loader.CurrentEraId ?? "";
            RectTransform sections = CreateRect("SourceSections", _content);
            AddRow(sections.gameObject, 8f, 0).reverseArrangement = IsHebrew;
            AddSectionButton(sections, false);
            AddSectionButton(sections, true);
            if (!_archaeology) BuildStudy();
            RectTransform filter = CreateRect("Filter", _content);
            AddRow(filter.gameObject, 8f, 0).reverseArrangement = IsHebrew;
            AddFilterButton(filter, T("This era", "תקופה זו"), true);
            AddFilterButton(filter, T("All sources", "כל המקורות"), false);

            int shown = 0;
            foreach (string sourceId in appController.Loader.AvailableSourceIds)
            {
                string id = sourceId;
                LocalizedSourceView view = appController.Loader.GetSource(id);
                if (view == null || (view.category == "archaeology") != _archaeology) continue;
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

            AddParagraph(SourceSection(view.category == "archaeology"), _m.Small, Gold);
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
                    var other = appController.Loader.GetSource(id);
                    if (other != null) AddListButton($"Also_{id}", other.title,
                        SourceSection(other.category == "archaeology"), false, () => OpenSource(id));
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
            // The graphic is white, and the colours of the button state tint it. A state can then be lighter than the rest.
            background = CreateBox(name, parent, Color.white, Color.clear);
            GameObject go = background.gameObject;
            Button button = go.AddComponent<Button>();
            button.targetGraphic = background;
            button.navigation = new Navigation { mode = Navigation.Mode.None }; // W A S D and arrows belong to Walk mode
            button.onClick.AddListener(() => onClick?.Invoke());

            VerticalLayoutGroup column = AddColumn(go, 1f, 6);
            int side = style == ButtonStyle.Quiet ? 4 : 10; // the tabs must fit on a 320 dp screen
            column.padding = new RectOffset(side, side, 6, 6);
            column.childAlignment = TextAnchor.MiddleCenter;
            SetHeight(go, _m.Control);

            ButtonSkin skin = go.AddComponent<ButtonSkin>();
            skin.Button = button;
            skin.Edge = go.transform.Find("Edge").GetComponent<Image>();

            text = null;
            if (label != null)
            {
                text = CreateText("Label", go.transform, _m.Body, Ivory, style == ButtonStyle.Primary, TextAnchor.MiddleCenter);
                text.Set(label, IsHebrew);
                skin.Label = text;
            }
            Paint(go, style);
            return go;
        }

        /// <summary>The parts of a button that change with its style.</summary>
        private sealed class ButtonSkin : MonoBehaviour
        {
            public Button Button;
            public Image Edge;
            public Image Icon;
            public HudText Label;
            public ButtonStyle Style = (ButtonStyle)(-1);
        }

        private static void Paint(GameObject go, ButtonStyle style)
        {
            ButtonSkin skin = go.GetComponent<ButtonSkin>();
            if (skin == null || skin.Style == style) return;
            bool isNew = skin.Style < 0;
            skin.Style = style;

            Color fill, hover, press, ink, edge;
            switch (style)
            {
                case ButtonStyle.Primary:
                    fill = new Color32(222, 184, 92, 255);
                    hover = new Color32(242, 210, 128, 255);
                    press = new Color32(190, 152, 66, 255);
                    ink = InkOnGold;
                    edge = new Color32(255, 232, 170, 120);
                    break;
                case ButtonStyle.Active:
                    fill = ActiveFill;
                    hover = new Color32(92, 72, 32, 245);
                    press = new Color32(58, 44, 18, 245);
                    ink = Gold;
                    edge = new Color32(232, 196, 104, 170);
                    break;
                case ButtonStyle.Quiet:
                    fill = new Color(1f, 0.93f, 0.78f, 0f);
                    hover = new Color(1f, 0.93f, 0.78f, 0.10f);
                    press = new Color(1f, 0.93f, 0.78f, 0.18f);
                    ink = Dim;
                    edge = Color.clear;
                    break;
                default:
                    fill = new Color(1f, 0.95f, 0.85f, 0.07f);
                    hover = new Color(1f, 0.93f, 0.78f, 0.16f);
                    press = new Color(1f, 0.93f, 0.78f, 0.24f);
                    ink = Ivory;
                    edge = new Color32(232, 196, 104, 46);
                    break;
            }
            ColorBlock colors = ColorBlock.defaultColorBlock;
            colors.normalColor = colors.selectedColor = fill;
            colors.highlightedColor = hover;
            colors.pressedColor = press;
            // The chosen option is switched off as a button, but it must still look chosen.
            colors.disabledColor = style == ButtonStyle.Active ? fill : new Color(fill.r, fill.g, fill.b, fill.a * 0.5f);
            colors.fadeDuration = 0.09f;
            if (isNew) skin.Button.targetGraphic.canvasRenderer.SetColor(fill); // a new button must not fade in from white
            skin.Button.colors = colors;
            skin.Edge.color = edge;
            if (skin.Label != null) skin.Label.color = ink;
            if (skin.Icon != null) skin.Icon.color = style == ButtonStyle.Plain ? Gold : ink;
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

        private static void SetSize(GameObject go, float width, float height)
        {
            LayoutElement element = Element(go);
            element.minWidth = element.preferredWidth = width;
            element.minHeight = element.preferredHeight = height;
        }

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
