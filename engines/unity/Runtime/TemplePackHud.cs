// SPDX-License-Identifier: GPL-3.0-or-later
// Styled bilingual (English / Hebrew RTL) UGUI HUD and Torah Sources Drawer for the
// Third Beis HaMikdash Unity URP Engine Pack.
//
// Built programmatically on a responsive CanvasScaler so zero fragile prefab dependencies
// are required, and switches seamlessly to World-Space mode in Meta Quest / VisionOS XR.

using System;
using System.Collections.Generic;
using System.Text;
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
        [Tooltip("Optional custom font supporting Hebrew Unicode U+0590-U+05FF (e.g., Frank Ruhl Libre). Falls back to system font when unset.")]
        [SerializeField] private Font customFont;

        // Museum dark-gold palette matching the web viewer
        private static readonly Color PanelBg = new Color(0.06f, 0.07f, 0.10f, 0.90f);
        private static readonly Color CardBg = new Color(0.10f, 0.12f, 0.16f, 0.94f);
        private static readonly Color ButtonBg = new Color(0.14f, 0.17f, 0.23f, 0.95f);
        private static readonly Color ButtonActiveBg = new Color(0.68f, 0.51f, 0.18f, 0.96f);
        private static readonly Color GoldAccent = new Color(0.92f, 0.76f, 0.39f, 1f);
        private static readonly Color TextPrimary = new Color(0.95f, 0.94f, 0.90f, 1f);
        private static readonly Color TextMuted = new Color(0.73f, 0.75f, 0.80f, 1f);
        private static readonly Color DangerColor = new Color(0.96f, 0.45f, 0.45f, 1f);

        private Canvas _canvas;
        private RectTransform _canvasRect;
        private Font _font;

        private GameObject _hudRoot;
        private GameObject _restoreButtonObj;
        private GameObject _downloadModal;
        private GameObject _leftPanel;
        private GameObject _sourcesDrawer;

        private Text _titleText;
        private Text _eraTabText;
        private Text _kliTabText;
        private Image _eraTabBg;
        private Image _kliTabBg;
        private Text _camModeText;
        private Text _sourcesBtnText;
        private Image _sourcesBtnBg;
        private Text _langBtnText;
        private Text _hideBtnText;
        private Text _restoreBtnText;

        private Text _downloadTitleText;
        private Text _downloadStatusText;
        private Text _downloadErrorText;
        private Image _downloadProgressFill;
        private Button _downloadActionBtn;
        private Text _downloadActionText;

        private RectTransform _leftContent;
        private Text _explodeLabelText;
        private Slider _explodeSlider;
        private RectTransform _sourcesListContent;
        private Text _sourcesHeaderText;
        private Text _sourceFilterBtnText;
        private Text _sourceDetailTitle;
        private Text _sourceDetailMeta;
        private Text _sourceDetailBody;
        private Button _sourceFocusBtn;
        private Text _sourceFocusBtnText;

        private bool _hudHidden;
        private bool _sourcesOpen;
        private bool _filterSourcesByEra = true;
        private string _selectedSourceId = "";
        private bool _isWorldSpace;
        private readonly List<RaycastResult> _xrRaycastResults = new List<RaycastResult>();
        private Slider _xrDraggingSlider;

        public Canvas HudCanvas => _canvas;
        public bool IsWorldSpace => _isWorldSpace;

        private void Awake()
        {
            if (appController == null) appController = FindFirstObjectByType<TemplePackAppController>();
            if (appController != null)
            {
                appController.ShowBuiltInHud = false;
            }

            _font = ResolveFont();
            EnsureEventSystem();
            BuildCanvasHierarchy();
        }

        private void OnEnable()
        {
            if (appController != null)
            {
                appController.OnStateChanged += RefreshUi;
                appController.OnExplodeChanged += HandleExplodeChanged;
                appController.OnToggleHudRequested += HandleToggleHudRequested;
            }
            RefreshUi();
        }

        private void OnDisable()
        {
            if (appController != null)
            {
                appController.OnStateChanged -= RefreshUi;
                appController.OnExplodeChanged -= HandleExplodeChanged;
                appController.OnToggleHudRequested -= HandleToggleHudRequested;
            }
        }

        private void HandleToggleHudRequested()
        {
            _hudHidden = !_hudHidden;
            RefreshUi();
        }

        private void HandleExplodeChanged(float value)
        {
            bool isHe = appController?.Loader?.Language == "he";
            if (_explodeLabelText != null)
            {
                _explodeLabelText.text = FormatText(
                    isHe ? $"תצוגה מפורקת: {Mathf.RoundToInt(value * 100f)}%" : $"Explode View: {Mathf.RoundToInt(value * 100f)}%",
                    isHe);
            }
            if (_explodeSlider != null)
            {
                _explodeSlider.SetValueWithoutNotify(value);
            }
        }

        private void Update()
        {
            if (appController == null) return;
            EventSystem es = EventSystem.current;
            bool overUi = es != null && es.IsPointerOverGameObject();
#if ENABLE_LEGACY_INPUT_MANAGER
            if (!overUi && es != null && Input.touchCount > 0)
            {
                for (int i = 0; i < Input.touchCount; i++)
                {
                    if (es.IsPointerOverGameObject(Input.GetTouch(i).fingerId))
                    {
                        overUi = true;
                        break;
                    }
                }
            }
#endif
            appController.PointerOverUi = overUi;
        }

        /// <summary>
        /// Switches the HUD between Screen Space Overlay (desktop/mobile) and a floating
        /// World Space panel (Meta Quest OpenXR / Apple Vision Pro).
        /// </summary>
        public void SetWorldSpaceMode(bool enabled, Transform anchorCamera, float distanceMeters = 1.65f)
        {
            if (_canvas == null) return;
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

        private Font ResolveFont()
        {
            if (customFont != null) return customFont;
            Font dynamicFont = Font.CreateDynamicFontFromOSFont(
                new[] { "Frank Ruhl Libre", "David", "Arial", "Helvetica", "DejaVu Sans", "Liberation Sans" },
                18);
            if (dynamicFont != null) return dynamicFont;
            return Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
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

        private void BuildCanvasHierarchy()
        {
            var canvasGo = new GameObject("TemplePackHUDCanvas");
            canvasGo.transform.SetParent(transform, false);
            _canvas = canvasGo.AddComponent<Canvas>();
            _canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            _canvas.sortingOrder = 20;

            var scaler = canvasGo.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1920f, 1080f);
            scaler.matchWidthOrHeight = 0.5f;

            canvasGo.AddComponent<GraphicRaycaster>();
            _canvasRect = canvasGo.GetComponent<RectTransform>();

            _hudRoot = CreateRect("HudRoot", _canvasRect, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero).gameObject;

            BuildTopBar(_hudRoot.transform);
            BuildLeftPanel(_hudRoot.transform);
            BuildSourcesDrawer(_hudRoot.transform);
            BuildDownloadModal(_hudRoot.transform);
            BuildRestoreButton(_canvasRect);
        }

        private void BuildTopBar(Transform parent)
        {
            RectTransform bar = CreatePanel("TopBar", parent, new Vector2(0f, 1f), new Vector2(1f, 1f), new Vector2(14f, -68f), new Vector2(-14f, -12f), PanelBg);
            var hlg = bar.gameObject.AddComponent<HorizontalLayoutGroup>();
            hlg.padding = new RectOffset(14, 14, 8, 8);
            hlg.spacing = 8f;
            hlg.childControlWidth = true;
            hlg.childControlHeight = true;
            hlg.childForceExpandWidth = false;
            hlg.childForceExpandHeight = true;
            hlg.childAlignment = TextAnchor.MiddleLeft;

            _titleText = CreateLabel("Title", bar, "Third Beis HaMikdash", 20, GoldAccent, TextAnchor.MiddleLeft, 260f);

            (_eraTabBg, _eraTabText) = CreateButton("EraTabBtn", bar, "Temple Eras", 145f, () =>
            {
                if (appController != null && appController.IsPackReady)
                {
                    string era = string.IsNullOrEmpty(appController.Loader?.CurrentEraId) ? "bayis_shlishi" : appController.Loader.CurrentEraId;
                    _ = appController.SwitchToEraAsync(era);
                }
            });

            (_kliTabBg, _kliTabText) = CreateButton("KliTabBtn", bar, "Keilim Studio", 150f, () =>
            {
                if (appController != null && appController.IsPackReady)
                {
                    string kli = string.IsNullOrEmpty(appController.CurrentKliId) ? "aron_habris" : appController.CurrentKliId;
                    _ = appController.SwitchToKeilimAsync(kli);
                }
            });

            (_, _camModeText) = CreateButton("CamModeBtn", bar, "Orbit", 125f, () =>
            {
                if (appController == null || !appController.IsPackReady) return;
                var next = appController.ActiveCameraMode == TemplePackAppController.CameraControlMode.Orbit
                    ? TemplePackAppController.CameraControlMode.Walk
                    : TemplePackAppController.CameraControlMode.Orbit;
                appController.SetCameraMode(next);
                RefreshUi();
            });

            (_sourcesBtnBg, _sourcesBtnText) = CreateButton("SourcesBtn", bar, "Sources", 135f, () =>
            {
                _sourcesOpen = !_sourcesOpen;
                RefreshUi();
            });

            (_, _langBtnText) = CreateButton("LangBtn", bar, "עברית", 110f, () =>
            {
                if (appController == null) return;
                bool isHe = appController.Loader?.Language == "he";
                appController.SetLanguage(isHe ? "en" : "he");
            });

            (_, _hideBtnText) = CreateButton("HideBtn", bar, "Hide HUD", 115f, () =>
            {
                _hudHidden = true;
                RefreshUi();
            });
        }

        private void BuildLeftPanel(Transform parent)
        {
            RectTransform panel = CreatePanel("LeftPanel", parent, new Vector2(0f, 0f), new Vector2(0f, 1f), new Vector2(14f, 14f), new Vector2(364f, -80f), PanelBg);
            _leftPanel = panel.gameObject;
            _leftContent = CreateScrollList("LeftScroll", panel, 10f);
        }

        private void BuildSourcesDrawer(Transform parent)
        {
            RectTransform drawer = CreatePanel("SourcesDrawer", parent, new Vector2(1f, 0f), new Vector2(1f, 1f), new Vector2(-460f, 14f), new Vector2(-14f, -80f), PanelBg);
            _sourcesDrawer = drawer.gameObject;

            RectTransform header = CreateRect("DrawerHeader", drawer, new Vector2(0f, 1f), new Vector2(1f, 1f), new Vector2(12f, -54f), new Vector2(-12f, -10f));
            var hlg = header.gameObject.AddComponent<HorizontalLayoutGroup>();
            hlg.spacing = 8f;
            hlg.childControlWidth = true;
            hlg.childControlHeight = true;
            hlg.childForceExpandWidth = false;

            _sourcesHeaderText = CreateLabel("HeaderTitle", header, "Torah Sources", 18, GoldAccent, TextAnchor.MiddleLeft, 220f);
            (_, _sourceFilterBtnText) = CreateButton("FilterBtn", header, "Era Filter", 120f, () =>
            {
                _filterSourcesByEra = !_filterSourcesByEra;
                RefreshSourcesDrawer();
            });
            CreateButton("CloseDrawerBtn", header, "X", 44f, () =>
            {
                _sourcesOpen = false;
                RefreshUi();
            });

            // Upper half: scrollable source list
            RectTransform listHost = CreateRect("ListHost", drawer, new Vector2(0f, 0.44f), new Vector2(1f, 1f), new Vector2(10f, 6f), new Vector2(-10f, -60f));
            _sourcesListContent = CreateScrollList("SourcesList", listHost, 6f);

            // Lower half: selected source detail reader
            RectTransform detailCard = CreatePanel("SourceDetailCard", drawer, new Vector2(0f, 0f), new Vector2(1f, 0.43f), new Vector2(10f, 10f), new Vector2(-10f, -4f), CardBg);
            RectTransform detailScroll = CreateScrollList("DetailScroll", detailCard, 6f);
            _sourceDetailTitle = CreateWrappingLabel("DetailTitle", detailScroll, "", 16, GoldAccent);
            _sourceDetailMeta = CreateWrappingLabel("DetailMeta", detailScroll, "", 13, TextMuted);
            _sourceDetailBody = CreateWrappingLabel("DetailBody", detailScroll, "", 14, TextPrimary);
            (_, _sourceFocusBtnText) = CreateButton("FocusSourceBtn", detailScroll, "Focus Camera", 170f, () =>
            {
                if (!string.IsNullOrEmpty(_selectedSourceId) && appController != null)
                {
                    _ = appController.FocusSourceAsync(_selectedSourceId);
                }
            });
            _sourceFocusBtn = detailScroll.Find("FocusSourceBtn").GetComponent<Button>();
        }

        private void BuildDownloadModal(Transform parent)
        {
            RectTransform modal = CreatePanel("DownloadModal", parent, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(-260f, -135f), new Vector2(260f, 135f), CardBg);
            _downloadModal = modal.gameObject;

            var vlg = modal.gameObject.AddComponent<VerticalLayoutGroup>();
            vlg.padding = new RectOffset(22, 22, 20, 20);
            vlg.spacing = 12f;
            vlg.childControlWidth = true;
            vlg.childControlHeight = true;
            vlg.childForceExpandWidth = true;
            vlg.childForceExpandHeight = false;

            _downloadTitleText = CreateWrappingLabel("ModalTitle", modal, "Third Beis HaMikdash Engine Pack", 20, GoldAccent);
            _downloadStatusText = CreateWrappingLabel("ModalStatus", modal, "Download the verified GLB + Torah data pack to begin.", 14, TextPrimary);
            _downloadErrorText = CreateWrappingLabel("ModalError", modal, "", 13, DangerColor);

            RectTransform barBg = CreatePanel("ProgressBg", modal, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero, ButtonBg);
            AddLayoutElement(barBg.gameObject, 14f);
            RectTransform fill = CreatePanel("ProgressFill", barBg, Vector2.zero, new Vector2(0f, 1f), Vector2.zero, Vector2.zero, GoldAccent);
            _downloadProgressFill = fill.GetComponent<Image>();

            (_, _downloadActionText) = CreateButton("DownloadBtn", modal, "Download Engine Pack", 240f, () =>
            {
                if (appController != null) _ = appController.DownloadAndInitializeAsync();
            });
            _downloadActionBtn = modal.Find("DownloadBtn").GetComponent<Button>();
        }

        private void BuildRestoreButton(Transform parent)
        {
            RectTransform holder = CreateRect("RestoreHolder", parent, new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(14f, -56f), new Vector2(174f, -14f));
            _restoreButtonObj = holder.gameObject;
            (_, _restoreBtnText) = CreateButton("RestoreHudBtn", holder, "Show HUD", 156f, () =>
            {
                _hudHidden = false;
                RefreshUi();
            });
            _restoreButtonObj.SetActive(false);
        }

        public void RefreshUi()
        {
            if (appController == null || _hudRoot == null) return;

            bool isHe = appController.Loader != null && appController.Loader.Language == "he";
            _hudRoot.SetActive(!_hudHidden);
            _restoreButtonObj.SetActive(_hudHidden);
            _restoreBtnText.text = FormatText(isHe ? "הצג תפריט" : "Show HUD", isHe);

            _titleText.text = FormatText(isHe ? "בית המקדש השלישי" : "Third Beis HaMikdash", isHe);
            _eraTabText.text = FormatText(isHe ? "תקופות המקדש" : "Temple Eras", isHe);
            _kliTabText.text = FormatText(isHe ? "כלי המקדש" : "Keilim Studio", isHe);
            _camModeText.text = FormatText(
                appController.ActiveCameraMode == TemplePackAppController.CameraControlMode.Walk
                    ? (isHe ? "הליכה" : "Walk")
                    : (isHe ? "סיבוב" : "Orbit"),
                isHe);

            int sourceCount = appController.Loader?.AvailableSourceIds?.Count ?? 0;
            _sourcesBtnText.text = FormatText(
                isHe ? (sourceCount > 0 ? $"מקורות ({sourceCount})" : "מקורות") : (sourceCount > 0 ? $"Sources ({sourceCount})" : "Sources"),
                isHe);
            _langBtnText.text = isHe ? "English" : FormatText("עברית", true);
            _hideBtnText.text = FormatText(isHe ? "הסתר" : "Hide HUD", isHe);

            _eraTabBg.color = appController.ActiveViewMode == TemplePackAppController.ViewMode.Era ? ButtonActiveBg : ButtonBg;
            _kliTabBg.color = appController.ActiveViewMode == TemplePackAppController.ViewMode.KeilimStudio ? ButtonActiveBg : ButtonBg;
            _sourcesBtnBg.color = _sourcesOpen ? ButtonActiveBg : ButtonBg;

            bool packReady = appController.IsPackReady;
            _downloadModal.SetActive(!packReady);
            _leftPanel.SetActive(packReady);
            _sourcesDrawer.SetActive(packReady && _sourcesOpen);

            if (!packReady)
            {
                _downloadTitleText.text = FormatText(isHe ? "חבילת דגמים ומקורות" : $"Engine Pack ({appController.ReleaseTag})", isHe);
                _downloadStatusText.text = string.IsNullOrEmpty(appController.StatusMessage)
                    ? FormatText(isHe ? "הורד את חבילת המקדש כדי להתחיל" : "Download the verified Engine Pack to begin.", isHe)
                    : appController.StatusMessage;
                _downloadErrorText.text = appController.ErrorMessage ?? "";
                _downloadErrorText.gameObject.SetActive(!string.IsNullOrEmpty(appController.ErrorMessage));
                _downloadProgressFill.rectTransform.anchorMax = new Vector2(Mathf.Clamp01(appController.DownloadProgress), 1f);
                _downloadActionBtn.interactable = !appController.IsBusy;
                _downloadActionText.text = FormatText(
                    appController.IsBusy ? (isHe ? "מוריד..." : "Downloading...") : (isHe ? "הורד חבילה" : $"Download ({appController.ReleaseTag})"),
                    isHe);
                return;
            }

            RebuildLeftPanel(isHe);
            if (_sourcesOpen)
            {
                RefreshSourcesDrawer();
            }
        }

        private void RebuildLeftPanel(bool isHe)
        {
            _explodeLabelText = null;
            _explodeSlider = null;
            ClearChildren(_leftContent);
            TextAnchor align = isHe ? TextAnchor.MiddleRight : TextAnchor.MiddleLeft;

            if (!string.IsNullOrEmpty(appController.StatusMessage))
            {
                CreateWrappingLabel("StatusBanner", _leftContent, appController.StatusMessage, 13, GoldAccent, align);
            }
            if (!string.IsNullOrEmpty(appController.ErrorMessage))
            {
                CreateWrappingLabel("ErrorBanner", _leftContent, appController.ErrorMessage, 13, DangerColor, align);
            }

            if (appController.ActiveViewMode == TemplePackAppController.ViewMode.Era)
            {
                CreateWrappingLabel("EraSection", _leftContent, FormatText(isHe ? "שש תקופות המקדש" : "Historical & Prophetic Eras", isHe), 15, GoldAccent, align);

                foreach (string eraId in TemplePackAppController.OrderedEraIds)
                {
                    string label = eraId;
                    if (appController.Loader.TryGetEra(eraId, out EraSpecData spec))
                    {
                        EraTextData txt = spec.GetText(appController.Loader.Language);
                        if (txt != null && !string.IsNullOrEmpty(txt.name)) label = txt.name;
                    }
                    bool active = appController.Loader.CurrentEraId == eraId;
                    (Image bg, _) = CreateFullWidthButton($"Era_{eraId}", _leftContent, FormatText(label, isHe), () =>
                    {
                        _ = appController.SwitchToEraAsync(eraId);
                    }, align);
                    bg.color = active ? ButtonActiveBg : ButtonBg;
                }

                string currentEraId = appController.Loader.CurrentEraId;
                if (!string.IsNullOrEmpty(currentEraId) && appController.Loader.TryGetEra(currentEraId, out EraSpecData activeEra))
                {
                    EraTextData txt = activeEra.GetText(appController.Loader.Language);
                    if (txt != null)
                    {
                        RectTransform card = CreateCard("EraSummaryCard", _leftContent);
                        if (!string.IsNullOrEmpty(txt.period))
                            CreateWrappingLabel("Period", card, FormatText(txt.period, isHe), 13, GoldAccent, align);
                        if (!string.IsNullOrEmpty(txt.summary))
                            CreateWrappingLabel("Summary", card, FormatText(txt.summary, isHe), 13, TextPrimary, align);
                        if (!string.IsNullOrEmpty(txt.footprint))
                            CreateWrappingLabel("Footprint", card, FormatText(txt.footprint, isHe), 12, TextMuted, align);
                    }

                    if (activeEra.highlights != null && activeEra.highlights.Length > 0)
                    {
                        CreateWrappingLabel("HighlightsHeader", _leftContent, FormatText(isHe ? "נקודות מבט" : "Camera Highlights", isHe), 15, GoldAccent, align);
                        foreach (EraHighlightData h in activeEra.highlights)
                        {
                            if (h == null) continue;
                            string hLabel = isHe && h.he != null && !string.IsNullOrEmpty(h.he.label)
                                ? h.he.label
                                : (h.en?.label ?? h.id);
                            string capturedId = h.id;
                            CreateFullWidthButton($"HL_{capturedId}", _leftContent, FormatText(hLabel, isHe), () =>
                            {
                                appController.FocusEraHighlight(capturedId);
                            }, align);
                        }
                    }
                }
            }
            else
            {
                CreateWrappingLabel("KeilimHeader", _leftContent, FormatText(isHe ? "כלי המקדש" : "Sacred Vessels (Keilim)", isHe), 15, GoldAccent, align);
                foreach (string kliId in TemplePackAppController.OrderedKliIds)
                {
                    string label = kliId;
                    if (appController.Loader.TryGetKli(kliId, out KeilimSpecData kSpec) && kSpec.title != null)
                    {
                        label = kSpec.title.Get(appController.Loader.Language);
                    }
                    bool active = appController.CurrentKliId == kliId;
                    string capturedKli = kliId;
                    (Image bg, _) = CreateFullWidthButton($"Kli_{capturedKli}", _leftContent, FormatText(label, isHe), () =>
                    {
                        _ = appController.SwitchToKeilimAsync(capturedKli);
                    }, align);
                    bg.color = active ? ButtonActiveBg : ButtonBg;
                }

                // Explode View Slider + X-Ray Shell toggle (updated in-place via OnExplodeChanged)
                _explodeLabelText = CreateWrappingLabel(
                    "ExplodeLabel",
                    _leftContent,
                    FormatText(
                        isHe ? $"תצוגה מפורקת: {Mathf.RoundToInt(appController.TargetExplode * 100f)}%" : $"Explode View: {Mathf.RoundToInt(appController.TargetExplode * 100f)}%",
                        isHe),
                    14,
                    GoldAccent,
                    align);

                _explodeSlider = CreateSlider("ExplodeSlider", _leftContent, appController.TargetExplode);
                _explodeSlider.onValueChanged.AddListener(v => appController.SetExplode(v));

                (Image xrayBg, _) = CreateFullWidthButton(
                    "XRayToggle",
                    _leftContent,
                    FormatText(
                        appController.IsXRayEnabled
                            ? (isHe ? "שיקוף מעטפת: פעיל" : "X-Ray Shell: ON")
                            : (isHe ? "שיקוף מעטפת: כבוי" : "X-Ray Shell: OFF"),
                        isHe),
                    () => appController.SetXRay(!appController.IsXRayEnabled),
                    align);
                xrayBg.color = appController.IsXRayEnabled ? ButtonActiveBg : ButtonBg;

                if (!string.IsNullOrEmpty(appController.CurrentKliId)
                    && appController.Loader.TryGetKli(appController.CurrentKliId, out KeilimSpecData activeKli)
                    && activeKli.parts != null)
                {
                    CreateWrappingLabel("PartsHeader", _leftContent, FormatText(isHe ? $"חלקים ({activeKli.parts.Length})" : $"Halachic Parts ({activeKli.parts.Length})", isHe), 15, GoldAccent, align);
                    KliPartData selectedPart = null;

                    foreach (KliPartData part in activeKli.parts)
                    {
                        if (part == null) continue;
                        string pName = part.name != null ? part.name.Get(appController.Loader.Language) : part.id;
                        bool isSel = appController.SelectedPartId == part.id;
                        if (isSel) selectedPart = part;
                        string capturedPart = part.id;
                        (Image bg, _) = CreateFullWidthButton($"Part_{capturedPart}", _leftContent, FormatText(pName, isHe), () =>
                        {
                            appController.SelectKliPart(isSel ? "" : capturedPart);
                        }, align);
                        bg.color = isSel ? ButtonActiveBg : ButtonBg;
                    }

                    if (selectedPart != null)
                    {
                        RectTransform card = CreateCard("PartDetailCard", _leftContent);
                        string lang = appController.Loader.Language;
                        if (selectedPart.measure != null)
                            CreateWrappingLabel("PartMeasure", card, FormatText(selectedPart.measure.Get(lang), isHe), 13, GoldAccent, align);
                        if (selectedPart.detail != null)
                            CreateWrappingLabel("PartDetail", card, FormatText(selectedPart.detail.Get(lang), isHe), 13, TextPrimary, align);
                        if (selectedPart.citation != null)
                            CreateWrappingLabel("PartCite", card, FormatText(selectedPart.citation.Get(lang), isHe), 12, TextMuted, align);
                    }
                }
            }
        }

        private void RefreshSourcesDrawer()
        {
            if (appController?.Loader == null) return;
            bool isHe = appController.Loader.Language == "he";
            TextAnchor align = isHe ? TextAnchor.MiddleRight : TextAnchor.MiddleLeft;

            _sourcesHeaderText.text = FormatText(isHe ? "מקורות תורניים" : "Torah Sources", isHe);
            _sourceFilterBtnText.text = FormatText(
                _filterSourcesByEra ? (isHe ? "תקופה נוכחית" : "Current Era") : (isHe ? "כל המקורות" : "All Sources"),
                isHe);

            ClearChildren(_sourcesListContent);
            string currentEra = appController.Loader.CurrentEraId ?? "";
            int shown = 0;

            foreach (string id in appController.Loader.AvailableSourceIds)
            {
                LocalizedSourceView view = appController.Loader.GetSource(id);
                if (view == null) continue;
                // Match web viewer default: entries without an explicit `era` belong to Bayis Shlishi.
                string sourceEra = string.IsNullOrEmpty(view.era) ? "bayis_shlishi" : view.era;
                if (_filterSourcesByEra && !string.IsNullOrEmpty(currentEra)
                    && !string.Equals(sourceEra, currentEra, StringComparison.OrdinalIgnoreCase)
                    && !string.Equals(sourceEra, "all", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                string capturedId = id;
                bool active = _selectedSourceId == id;
                (Image bg, _) = CreateFullWidthButton($"Src_{capturedId}", _sourcesListContent, FormatText(view.title, isHe), () =>
                {
                    _selectedSourceId = capturedId;
                    RefreshSourcesDrawer();
                }, align);
                bg.color = active ? ButtonActiveBg : ButtonBg;
                shown++;
            }

            if (shown == 0)
            {
                CreateWrappingLabel("NoSources", _sourcesListContent, FormatText(isHe ? "אין מקורות לתקופה זו" : "No sources for this filter.", isHe), 13, TextMuted, align);
            }

            RefreshSelectedSourceDetail(isHe, align);
        }

        private void RefreshSelectedSourceDetail(bool isHe, TextAnchor align)
        {
            if (string.IsNullOrEmpty(_selectedSourceId))
            {
                _sourceDetailTitle.text = FormatText(isHe ? "בחר מקור לעיון" : "Select a source above", isHe);
                _sourceDetailMeta.text = "";
                _sourceDetailBody.text = "";
                _sourceFocusBtn.gameObject.SetActive(false);
                return;
            }

            LocalizedSourceView view = appController.Loader.GetSource(_selectedSourceId);
            if (view == null)
            {
                _sourceFocusBtn.gameObject.SetActive(false);
                return;
            }

            _sourceDetailTitle.alignment = align;
            _sourceDetailMeta.alignment = align;
            _sourceDetailBody.alignment = align;

            _sourceDetailTitle.text = FormatText(view.title, isHe);
            _sourceDetailMeta.text = FormatText(view.dimension ?? "", isHe);

            var body = new StringBuilder();
            if (!string.IsNullOrEmpty(view.summary))
            {
                body.AppendLine(FormatText(view.summary, isHe));
            }
            if (view.citations != null && view.citations.Length > 0)
            {
                body.AppendLine();
                foreach (TorahCitationData c in view.citations)
                {
                    if (c == null) continue;
                    string line = string.IsNullOrEmpty(c.note)
                        ? $"• {c.work} {c.@ref}"
                        : $"• {c.work} {c.@ref} — {c.note}";
                    body.AppendLine(FormatText(line, isHe));
                }
            }
            _sourceDetailBody.text = body.ToString().TrimEnd();

            bool canFocus = appController.Loader.TryGetRawSource(_selectedSourceId, out SourceEntryData raw)
                && raw?.focusAmos?.pos != null && raw.focusAmos.pos.Length >= 3;
            _sourceFocusBtn.gameObject.SetActive(canFocus);
            _sourceFocusBtnText.text = FormatText(isHe ? "מקד מצלמה" : "Focus Camera", isHe);
        }

        private static string FormatText(string text, bool isHe)
        {
            return isHe ? HebrewRtlHelper.Format(text, forceRtl: true) : (text ?? string.Empty);
        }

        private static void ClearChildren(Transform root)
        {
            for (int i = root.childCount - 1; i >= 0; i--)
            {
                Destroy(root.GetChild(i).gameObject);
            }
        }

        private static RectTransform CreateRect(string name, Transform parent, Vector2 anchorMin, Vector2 anchorMax, Vector2 offsetMin, Vector2 offsetMax)
        {
            var go = new GameObject(name, typeof(RectTransform));
            go.transform.SetParent(parent, false);
            var rt = go.GetComponent<RectTransform>();
            rt.anchorMin = anchorMin;
            rt.anchorMax = anchorMax;
            rt.offsetMin = offsetMin;
            rt.offsetMax = offsetMax;
            return rt;
        }

        private static RectTransform CreatePanel(string name, Transform parent, Vector2 anchorMin, Vector2 anchorMax, Vector2 offsetMin, Vector2 offsetMax, Color color)
        {
            RectTransform rt = CreateRect(name, parent, anchorMin, anchorMax, offsetMin, offsetMax);
            Image img = rt.gameObject.AddComponent<Image>();
            img.color = color;
            return rt;
        }

        private static RectTransform CreateScrollList(string name, Transform parent, float spacing)
        {
            RectTransform scrollRt = CreateRect(name, parent, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);
            ScrollRect sr = scrollRt.gameObject.AddComponent<ScrollRect>();
            sr.horizontal = false;
            sr.vertical = true;
            sr.scrollSensitivity = 28f;

            RectTransform viewport = CreateRect("Viewport", scrollRt, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);
            viewport.gameObject.AddComponent<Image>().color = new Color(0f, 0f, 0f, 0.01f);
            viewport.gameObject.AddComponent<Mask>().showMaskGraphic = false;

            RectTransform content = CreateRect("Content", viewport, new Vector2(0f, 1f), new Vector2(1f, 1f), Vector2.zero, Vector2.zero);
            content.pivot = new Vector2(0.5f, 1f);

            var vlg = content.gameObject.AddComponent<VerticalLayoutGroup>();
            vlg.padding = new RectOffset(10, 10, 10, 10);
            vlg.spacing = spacing;
            vlg.childControlWidth = true;
            vlg.childControlHeight = true;
            vlg.childForceExpandWidth = true;
            vlg.childForceExpandHeight = false;

            var fitter = content.gameObject.AddComponent<ContentSizeFitter>();
            fitter.verticalFit = ContentSizeFitter.FitMode.PreferredSize;

            sr.viewport = viewport;
            sr.content = content;
            return content;
        }

        private RectTransform CreateCard(string name, Transform parent)
        {
            RectTransform card = CreatePanel(name, parent, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero, CardBg);
            var vlg = card.gameObject.AddComponent<VerticalLayoutGroup>();
            vlg.padding = new RectOffset(10, 10, 10, 10);
            vlg.spacing = 6f;
            vlg.childControlWidth = true;
            vlg.childControlHeight = true;
            vlg.childForceExpandWidth = true;
            vlg.childForceExpandHeight = false;
            return card;
        }

        private Text CreateLabel(string name, Transform parent, string text, int fontSize, Color color, TextAnchor alignment, float preferredWidth)
        {
            var go = new GameObject(name, typeof(RectTransform), typeof(Text));
            go.transform.SetParent(parent, false);
            var t = go.GetComponent<Text>();
            t.font = _font;
            t.fontSize = fontSize;
            t.color = color;
            t.alignment = alignment;
            t.text = text;
            t.horizontalOverflow = HorizontalWrapMode.Overflow;
            var le = go.AddComponent<LayoutElement>();
            le.preferredWidth = preferredWidth;
            return t;
        }

        private Text CreateWrappingLabel(string name, Transform parent, string text, int fontSize, Color color, TextAnchor alignment = TextAnchor.MiddleLeft)
        {
            var go = new GameObject(name, typeof(RectTransform), typeof(Text));
            go.transform.SetParent(parent, false);
            var t = go.GetComponent<Text>();
            t.font = _font;
            t.fontSize = fontSize;
            t.color = color;
            t.alignment = alignment;
            t.text = text;
            t.horizontalOverflow = HorizontalWrapMode.Wrap;
            t.verticalOverflow = VerticalWrapMode.Overflow;
            return t;
        }

        private (Image, Text) CreateButton(string name, Transform parent, string label, float preferredWidth, Action onClick)
        {
            var go = new GameObject(name, typeof(RectTransform), typeof(Image), typeof(Button));
            go.transform.SetParent(parent, false);
            Image img = go.GetComponent<Image>();
            img.color = ButtonBg;
            Button btn = go.GetComponent<Button>();
            btn.targetGraphic = img;
            btn.onClick.AddListener(() => onClick?.Invoke());

            var le = go.AddComponent<LayoutElement>();
            le.preferredWidth = preferredWidth;
            le.preferredHeight = 38f;

            RectTransform txtRt = CreateRect("Label", go.transform, Vector2.zero, Vector2.one, new Vector2(8f, 2f), new Vector2(-8f, -2f));
            Text t = txtRt.gameObject.AddComponent<Text>();
            t.font = _font;
            t.fontSize = 14;
            t.color = TextPrimary;
            t.alignment = TextAnchor.MiddleCenter;
            t.text = label;
            return (img, t);
        }

        private (Image, Text) CreateFullWidthButton(string name, Transform parent, string label, Action onClick, TextAnchor alignment)
        {
            var go = new GameObject(name, typeof(RectTransform), typeof(Image), typeof(Button));
            go.transform.SetParent(parent, false);
            Image img = go.GetComponent<Image>();
            img.color = ButtonBg;
            Button btn = go.GetComponent<Button>();
            btn.targetGraphic = img;
            btn.onClick.AddListener(() => onClick?.Invoke());

            AddLayoutElement(go, 36f);

            RectTransform txtRt = CreateRect("Label", go.transform, Vector2.zero, Vector2.one, new Vector2(10f, 4f), new Vector2(-10f, -4f));
            Text t = txtRt.gameObject.AddComponent<Text>();
            t.font = _font;
            t.fontSize = 14;
            t.color = TextPrimary;
            t.alignment = alignment;
            t.text = label;
            return (img, t);
        }

        private Slider CreateSlider(string name, Transform parent, float initialValue)
        {
            var go = new GameObject(name, typeof(RectTransform), typeof(Slider));
            go.transform.SetParent(parent, false);
            AddLayoutElement(go, 26f);

            RectTransform bg = CreatePanel("Background", go.transform, new Vector2(0f, 0.35f), new Vector2(1f, 0.65f), Vector2.zero, Vector2.zero, ButtonBg);
            RectTransform fillArea = CreateRect("FillArea", go.transform, new Vector2(0f, 0.35f), new Vector2(1f, 0.65f), new Vector2(4f, 0f), new Vector2(-4f, 0f));
            RectTransform fill = CreatePanel("Fill", fillArea, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero, GoldAccent);
            RectTransform handleArea = CreateRect("HandleArea", go.transform, Vector2.zero, Vector2.one, new Vector2(10f, 0f), new Vector2(-10f, 0f));
            RectTransform handle = CreatePanel("Handle", handleArea, Vector2.zero, Vector2.one, new Vector2(-8f, 0f), new Vector2(8f, 0f), TextPrimary);

            Slider s = go.GetComponent<Slider>();
            s.minValue = 0f;
            s.maxValue = 1f;
            s.fillRect = fill;
            s.handleRect = handle;
            s.targetGraphic = handle.GetComponent<Image>();
            s.SetValueWithoutNotify(initialValue);
            return s;
        }

        private static void AddLayoutElement(GameObject go, float preferredHeight)
        {
            var le = go.AddComponent<LayoutElement>();
            le.preferredHeight = preferredHeight;
            le.minHeight = preferredHeight;
        }
    }
}
