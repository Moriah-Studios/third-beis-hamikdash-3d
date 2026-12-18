// SPDX-License-Identifier: GPL-3.0-or-later
// The study half of the HUD: the Learn page, the playback card for stories, sequences, playthroughs and festivals,
// the Sanctuary cutaway with its 100 amos, the ruler, the Shittos and the pointer diagnostics (F9).

using System;
using System.Collections.Generic;
using System.Globalization;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace ThirdBeisHaMikdash.EnginePack
{
    public sealed partial class TemplePackHud
    {
        private const float CardMaxWidth = 760f;
        private const float CardHeightOnSheet = 0.32f; // of the screen, so two thirds of a phone stay free for the scene
        private const float CardHeightOnDesktop = 0.40f;
        private const float CardPadding = 8f;

        private GuidedKind _learnPage = GuidedKind.Story;
        private bool _showStack;
        private string _openShittah = "";

        private RectTransform _card, _cardContent, _cardDots;
        private ScrollRect _cardScroll;
        private HudText _cardBadge, _cardTitle;
        private GameObject _cardFold, _cardPrevious, _cardPlay, _cardNext;
        private readonly List<(GameObject Button, RectTransform Fill)> _dots = new List<(GameObject, RectTransform)>();
        private string _cardKey;
        private string _cardStepKey;
        private bool _cardCollapsed;
        private float _cardShift;
        private Vector2 _panelShift;
        private bool _showCommentaries;
        private bool _panelWasOpen, _hadProgram;

        private GameObject _rulerCard, _rulerAgain;
        private HudText _rulerMain, _rulerDetail, _rulerAgainLabel;

        private bool _showDiagnostics;
        private GameObject _diagnostics;
        private HudText _diagnosticsText;

        /// <summary>What the pages in this file depend on. The panel is rebuilt when it changes.</summary>
        private string StudyKey => string.Join(";", _learnPage, appController.ActiveProgram?.Id, appController.IsCutaway,
            appController.IsMeasuring, _showStack, _openShittah);

        // ------------------------------------------------------------------ Learn page

        private void BuildLearn()
        {
            RectTransform pages = CreateRect("LearnPages", _content);
            AddRow(pages.gameObject, 4f, 0).reverseArrangement = IsHebrew;
            AddLearnPage(pages, GuidedKind.Story, T("Stories", "סיפורים"));
            AddLearnPage(pages, GuidedKind.Sequence, T("Avodah", "עבודה"));
            AddLearnPage(pages, GuidedKind.Playthrough, T("Walks", "מסלולים"));
            AddLearnPage(pages, GuidedKind.Festival, T("Moadim", "מועדים"));

            TemplePackLoader loader = appController.Loader;
            switch (_learnPage)
            {
                case GuidedKind.Sequence:
                    string era = string.IsNullOrEmpty(loader.CurrentEraId) ? "bayis_shlishi" : loader.CurrentEraId;
                    AddHeading(T("Daily Avodah", "עבודת היום"));
                    AddParagraph(EraName(era), _m.Small, Dim);
                    AddPrograms(loader.SequencesForEra(era));
                    AddRealisticToggle(_content);
                    break;
                case GuidedKind.Playthrough:
                    AddHeading(T("Interactive Mini Playthroughs", "מסלולי חוויה אינטראקטיביים"));
                    AddPrograms(loader.Playthroughs);
                    break;
                case GuidedKind.Festival:
                    AddHeading(T("Festivals & Gatherings", "מועדים ומעמדות"));
                    AddPrograms(loader.Events);
                    break;
                default:
                    foreach (StoryGroupData group in TempleStudyData.StoryGroups)
                    {
                        var stories = new List<GuidedProgram>();
                        foreach (GuidedProgram story in loader.Stories)
                        {
                            if (story.GroupId == group.Id) stories.Add(story);
                        }
                        if (stories.Count == 0) continue;
                        AddHeading(group.Title.Get(Lang));
                        AddPrograms(stories);
                    }
                    if (loader.Stories.Count == 0) AddPrograms(loader.Stories);
                    break;
            }
        }

        private void AddLearnPage(Transform row, GuidedKind kind, string label)
        {
            GameObject button = CreateButton($"Learn{kind}", row, label, () =>
            {
                _learnPage = kind;
                _scrollTopPending = true;
                RefreshUi();
            }, _learnPage == kind ? ButtonStyle.Primary : ButtonStyle.Plain, out HudText text, out _);
            text.Wrap = false;
            text.fontSize = _m.Small + 1;
            button.GetComponent<VerticalLayoutGroup>().padding = new RectOffset(3, 3, 6, 6);
            SetWidth(button, 0f, 1f);
        }

        private void AddPrograms(IReadOnlyList<GuidedProgram> programs)
        {
            if (programs.Count == 0)
            {
                AddParagraph(T("This pack does not have them yet. Download the models again to get them.",
                    "אינם בחבילה המותקנת. הורידו שוב את הדגמים כדי לקבל אותם."), _m.Body, Dim);
                return;
            }
            foreach (GuidedProgram program in programs)
            {
                GuidedProgram chosen = program;
                string detail = Join(" · ", program.Badge?.Get(Lang), program.Subtitle?.Get(Lang));
                AddListButton($"Program_{program.Id}", program.Title?.Get(Lang) ?? program.Id, detail,
                    appController.ActiveProgram?.Id == program.Id, () => OpenProgram(chosen));
            }
        }

        private static string Join(string separator, params string[] parts) =>
            string.Join(separator, Array.FindAll(parts, part => !string.IsNullOrEmpty(part)));

        private void OpenProgram(GuidedProgram program)
        {
            if (program.Kind == GuidedKind.Playthrough)
            {
                // Walk it in the era on screen, where that era has it.
                program = appController.Loader.PlaythroughForEra(program.Id, appController.Loader.CurrentEraId) ?? program;
            }
            if (appController.ActiveProgram == null) _panelWasOpen = _panelOpen;
            _cardCollapsed = false;
            _showCommentaries = false;
            ClearDetail();
            _panelOpen = false; // the scene gets the room
            _panelTouched = true;
            _ = appController.StartProgramAsync(program);
        }

        private void AddRealisticToggle(Transform parent)
        {
            RectTransform row = CreateRect("AvodahDetail", parent);
            AddRow(row.gameObject, 4f, 0).reverseArrangement = IsHebrew;
            foreach (bool realistic in new[] { false, true })
            {
                bool value = realistic;
                GameObject button = CreateButton(value ? "Realistic" : "Classroom", row,
                    value ? T("Realistic", "מציאותי") : T("Classroom", "כיתה"), () =>
                    {
                        appController.SetRealisticAvodah(value);
                        _panelKey = null;
                        RefreshUi();
                    }, appController.RealisticAvodah == value ? ButtonStyle.Primary : ButtonStyle.Plain, out _, out _);
                SetWidth(button, 0f, 1f);
            }
        }

        // ------------------------------------------------------------------ playback card

        private void BuildPlayer()
        {
            Image box = CreateBox("PlaybackCard", _controls, Glass, Hairline);
            _card = box.rectTransform;
            _card.anchorMin = _card.anchorMax = _card.pivot = new Vector2(0.5f, 0f);
            _card.anchoredPosition = new Vector2(0f, Margin);
            _card.sizeDelta = new Vector2(CardMaxWidth, 200f);
            _cardKey = _cardStepKey = null;
            _dots.Clear();

            RectTransform head = CreateRect("Head", _card);
            AddRow(head.gameObject, 4f, 0).childForceExpandHeight = true;
            Place(head, new Vector2(0f, 1f), Vector2.one, new Vector2(CardPadding + 4f, -CardPadding - _m.Control), new Vector2(-CardPadding, -CardPadding));
            RectTransform names = CreateRect("Names", head);
            AddColumn(names.gameObject, 0f, 0).childAlignment = TextAnchor.MiddleCenter;
            SetWidth(names.gameObject, 0f, 1f);
            _cardBadge = CreateText("Badge", names, _m.Small - 1, Dim, false);
            _cardTitle = CreateText("Title", names, _m.Body + 1, Gold, false);
            _cardFold = CreateIconButton("FoldBtn", head, HudIcon.Text, () =>
            {
                _cardCollapsed = !_cardCollapsed;
                RefreshUi();
            }, ButtonStyle.Quiet, out _);
            SetWidth(_cardFold, _m.Control);
            SetWidth(CreateIconButton("CloseBtn", head, HudIcon.Close, () => appController.StopProgram(), ButtonStyle.Quiet, out _), _m.Control);

            _cardContent = CreateScroll("Text", _card, out _cardScroll);
            Place((RectTransform)_cardScroll.transform, Vector2.zero, Vector2.one,
                new Vector2(2f, CardPadding + _m.Control + 4f), new Vector2(-2f, -CardPadding - _m.Control - 4f));
            _cardContent.GetComponent<VerticalLayoutGroup>().padding = new RectOffset(12, 12, 4, 8);
            _cardContent.GetComponent<VerticalLayoutGroup>().spacing = 6f;

            RectTransform transport = CreateRect("Transport", _card);
            AddRow(transport.gameObject, 4f, 0).childForceExpandHeight = true;
            Place(transport, Vector2.zero, new Vector2(1f, 0f), new Vector2(CardPadding, CardPadding), new Vector2(-CardPadding, CardPadding + _m.Control));
            _cardPrevious = CreateIconButton("PreviousBtn", transport, HudIcon.Previous, () => appController.GuidePrevious(), ButtonStyle.Quiet, out _);
            _cardPlay = CreateIconButton("PlayBtn", transport, HudIcon.Play, () => appController.ToggleGuidePlay(), ButtonStyle.Primary, out _);
            _cardDots = CreateRect("Steps", transport);
            AddRow(_cardDots.gameObject, 4f, 0).childForceExpandHeight = true;
            SetWidth(_cardDots.gameObject, 0f, 1f);
            _cardNext = CreateIconButton("NextBtn", transport, HudIcon.Next, () => appController.GuideNext(), ButtonStyle.Quiet, out _);
            foreach (GameObject button in new[] { _cardPrevious, _cardPlay, _cardNext }) SetWidth(button, _m.Control + 6f);
            _card.gameObject.SetActive(false);
        }

        private void RefreshPlayer(bool allowed)
        {
            GuidedProgram program = appController.ActiveProgram;
            // However a program ends, the panel that made room for it comes back.
            if (program == null && _hadProgram && _panelWasOpen && !_sheet) _panelOpen = true;
            _hadProgram = program != null;
            // An open bottom sheet covers the place of the card.
            bool show = allowed && program != null && !(_sheet && _panelOpen);
            if (_card.gameObject.activeSelf != show) _card.gameObject.SetActive(show);
            if (!show) return;

            bool he = IsHebrew;
            GuidedStep step = appController.GuideStep;
            int index = appController.GuideStepIndex;
            bool done = appController.IsGuideComplete;

            _cardBadge.alignment = _cardTitle.alignment = Start;
            _cardBadge.Set(Join(" · ", $"{index + 1} / {program.Steps.Length}", program.Title?.Get(Lang),
                program.Kind == GuidedKind.Playthrough ? EraName(program.Era) : program.Badge?.Get(Lang)), he);
            string title = done ? program.CompletionTitle?.Get(Lang) : step?.Title?.Get(Lang);
            _cardTitle.Set(string.IsNullOrEmpty(title) ? program.Title?.Get(Lang) : title, he);

            foreach (string row in new[] { "Head", "Transport" })
            {
                _card.Find(row).GetComponent<HorizontalLayoutGroup>().reverseArrangement = he;
            }
            _cardDots.GetComponent<HorizontalLayoutGroup>().reverseArrangement = he;
            Paint(_cardFold, _cardCollapsed ? ButtonStyle.Active : ButtonStyle.Quiet);
            SetIcon(_cardPlay, done ? HudIcon.Again : appController.IsGuidePlaying ? HudIcon.Pause : HudIcon.Play);
            _cardPlay.SetActive(program.Kind != GuidedKind.Playthrough);
            // Hebrew runs to the left, and so do its steps.
            Flip(_cardPrevious, he);
            Flip(_cardNext, he);
            _cardPrevious.GetComponent<Button>().interactable = appController.CanGuidePrevious;
            _cardNext.GetComponent<Button>().interactable = appController.CanGuideNext;

            if (_dots.Count != program.Steps.Length) BuildDots(program.Steps.Length);
            for (int i = 0; i < _dots.Count; i++)
            {
                bool reachable = program.Kind != GuidedKind.Playthrough || i <= index;
                _dots[i].Button.GetComponent<Button>().interactable = reachable;
            }
            UpdatePlayer();

            _cardScroll.gameObject.SetActive(!_cardCollapsed);
            string stepKey = string.Join("|", program.Id, program.Era, index, done);
            string key = string.Join("|", stepKey, Lang, appController.GuideChoice?.Id, appController.RealisticAvodah, _showCommentaries);
            if (_cardCollapsed || key == _cardKey) return;
            bool sameStep = stepKey == _cardStepKey;
            _cardKey = key;
            _cardStepKey = stepKey;
            float scroll = sameStep ? _cardContent.anchoredPosition.y : 0f;

            ClearChildren(_cardContent);
            RectTransform panel = _content;
            _content = _cardContent; // the helpers of the panel add their rows to _content
            try
            {
                if (done) BuildCompletion(program);
                else if (step != null) BuildStep(program, step, index);
            }
            finally
            {
                _content = panel;
            }
            LayoutRebuilder.ForceRebuildLayoutImmediate(_cardContent);
            _cardScroll.StopMovement();
            _cardContent.anchoredPosition = new Vector2(0f, scroll);
        }

        private void BuildStep(GuidedProgram program, GuidedStep step, int index)
        {
            AddParagraph(Join(" · ", step.Subtitle?.Get(Lang), step.Badge?.Get(Lang)), _m.Small, Gold);
            if (index == 0)
            {
                if (program.Kind == GuidedKind.Playthrough) AddEraChoice(program);
                AddParagraph(program.Overview?.Get(Lang), _m.Body, Ivory);
            }
            AddParagraph(step.Narration?.Get(Lang), _m.Body, Ivory);

            if (step.ClassroomNote != null || step.RealisticNote != null)
            {
                AddRealisticToggle(_content);
                AddParagraph((appController.RealisticAvodah ? step.RealisticNote : step.ClassroomNote)?.Get(Lang), _m.Small, Dim);
            }

            if (step.Choices.Length > 0)
            {
                AddParagraph(step.Prompt?.Get(Lang), _m.Body, Gold);
                GuidedChoice chosen = appController.GuideChoice;
                foreach (GuidedChoice choice in step.Choices)
                {
                    GuidedChoice answer = choice;
                    AddListButton($"Choice_{choice.Id}", choice.Label?.Get(Lang) ?? choice.Id, null, choice == chosen,
                        () => appController.ChooseGuideAnswer(answer));
                }
                if (chosen != null)
                {
                    AddParagraph(chosen.Correct ? T("Correct", "נכון") : T("Not yet. Try another answer.", "עדיין לא. נסו תשובה אחרת."),
                        _m.Body, chosen.Correct ? Gold : ErrorText);
                    AddParagraph(chosen.Feedback?.Get(Lang), _m.Body, Ivory);
                    AddParagraph(chosen.Citation?.Get(Lang), _m.Small, Dim);
                    if (chosen.Correct)
                        CreateButton("ContinueBtn", _content, T("Continue", "המשך"), appController.GuideNext, ButtonStyle.Primary, out _, out _);
                }
            }

            foreach (BilingualTextData citation in step.Citations) AddParagraph(citation?.Get(Lang), _m.Small, Dim);
            if (index == 0)
            {
                AddParagraph(Join(" · ", program.Practice?.Get(Lang), program.EraNote?.Get(Lang)), _m.Small, Gold);
                foreach (BilingualTextData citation in program.Citations) AddParagraph(citation?.Get(Lang), _m.Small, Dim);
            }
            AddCommentaries(program);
        }

        private void AddCommentaries(GuidedProgram program)
        {
            if (program.Commentaries.Length == 0) return;
            CreateButton("CommentariesBtn", _content, T($"Commentaries ({program.Commentaries.Length})", $"מפרשים ({program.Commentaries.Length})"), () =>
            {
                _showCommentaries = !_showCommentaries;
                RefreshUi();
            }, _showCommentaries ? ButtonStyle.Active : ButtonStyle.Plain, out _, out _);
            if (!_showCommentaries) return;
            foreach (StoryCommentaryData comment in program.Commentaries)
            {
                AddParagraph(Join(" · ", comment.Commentator?.Get(Lang), comment.Work?.Get(Lang)), _m.Body, Gold);
                AddParagraph(comment.Explanation?.Get(Lang), _m.Body, Ivory);
            }
        }

        private void BuildCompletion(GuidedProgram program)
        {
            AddParagraph(program.CompletionSummary?.Get(Lang), _m.Body, Ivory);
            if (program.CompletionSummary == null)
                AddParagraph(T("This was the last step.", "זה היה השלב האחרון."), _m.Body, Ivory);
            AddCommentaries(program);
            RectTransform row = CreateRect("After", _content);
            AddRow(row.gameObject, 8f, 0).reverseArrangement = IsHebrew;
            SetWidth(CreateButton("AgainBtn", row, T("Start again", "מההתחלה"),
                () => _ = appController.StartProgramAsync(program), ButtonStyle.Plain, out _, out _), 0f, 1f);
            SetWidth(CreateButton("MoreBtn", row, T("Choose another", "בחירה נוספת"), () =>
            {
                _learnPage = program.Kind;
                _tab = Tab.Learn;
                appController.StopProgram();
                SetPanelOpen(true);
            }, ButtonStyle.Primary, out _, out _), 0f, 1f);
        }

        private void AddEraChoice(GuidedProgram program)
        {
            if (program.AvailableEras.Length < 2) return;
            RectTransform row = null;
            int count = 0;
            foreach (string eraId in TemplePackAppController.OrderedEraIds)
            {
                if (Array.IndexOf(program.AvailableEras, eraId) < 0) continue;
                if (count++ % 2 == 0)
                {
                    row = CreateRect($"EraRow{count}", _content);
                    AddRow(row.gameObject, 6f, 0).reverseArrangement = IsHebrew;
                }
                string era = eraId;
                GameObject button = CreateButton($"WalkEra_{era}", row, EraName(era), () =>
                {
                    GuidedProgram walk = appController.Loader.PlaythroughForEra(program.Id, era);
                    if (walk != null && era != program.Era) _ = appController.StartProgramAsync(walk);
                }, era == program.Era ? ButtonStyle.Active : ButtonStyle.Plain, out _, out _);
                SetWidth(button, 0f, 1f);
            }
        }

        private void BuildDots(int count)
        {
            ClearChildren(_cardDots);
            _dots.Clear();
            for (int i = 0; i < count; i++)
            {
                int step = i;
                RectTransform cell = CreateRect($"Step{i + 1}", _cardDots);
                cell.gameObject.AddComponent<Image>().color = Color.clear; // the whole height takes the click
                SetWidth(cell.gameObject, 0f, 1f);
                Image track = CreateImage("Track", cell, _roundFill, Color.white);
                track.pixelsPerUnitMultiplier = 4f;
                track.raycastTarget = false;
                Place(track.rectTransform, new Vector2(0f, 0.5f), new Vector2(1f, 0.5f), new Vector2(0f, -2.5f), new Vector2(0f, 2.5f));
                Image fill = CreateImage("Fill", track.transform, _roundFill, Gold);
                fill.pixelsPerUnitMultiplier = 4f;
                fill.raycastTarget = false;
                Button button = cell.gameObject.AddComponent<Button>();
                button.targetGraphic = track;
                button.navigation = new Navigation { mode = Navigation.Mode.None };
                ColorBlock colors = ColorBlock.defaultColorBlock;
                colors.normalColor = colors.selectedColor = TrackFill;
                colors.highlightedColor = colors.pressedColor = Dim;
                colors.disabledColor = new Color(TrackFill.r, TrackFill.g, TrackFill.b, 0.5f);
                track.canvasRenderer.SetColor(TrackFill);
                button.colors = colors;
                button.onClick.AddListener(() => appController.GuideGoTo(step));
                _dots.Add((cell.gameObject, fill.rectTransform));
            }
        }

        /// <summary>Fills the bar of the step that plays.</summary>
        private void UpdatePlayer()
        {
            if (_card == null || !_card.gameObject.activeSelf || appController == null) return;
            bool he = IsHebrew;
            bool walk = appController.ActiveProgram?.Kind == GuidedKind.Playthrough;
            for (int i = 0; i < _dots.Count; i++)
            {
                int current = appController.GuideStepIndex;
                float amount = i < current || appController.IsGuideComplete ? 1f : i > current ? 0f
                    : walk ? 1f : Mathf.Max(0.06f, appController.GuideStepProgress);
                RectTransform fill = _dots[i].Fill;
                if (fill.gameObject.activeSelf != amount > 0f) fill.gameObject.SetActive(amount > 0f);
                fill.anchorMin = new Vector2(he ? 1f - amount : 0f, 0f);
                fill.anchorMax = new Vector2(he ? 1f : amount, 1f);
            }
        }

        /// <summary>The card is as high as its text needs, up to a share of the screen. Longer text scrolls.</summary>
        private void LayoutPlayer()
        {
            if (_card == null) return;
            bool visible = _card.gameObject.activeInHierarchy;
            // Moves the picture up, so that the middle of the view stays in the free part of the screen.
            float shift = visible && !_isWorldSpace ? 0.7f * (_card.sizeDelta.y + Margin) / _units.y : 0f;
            _cardShift = Mathf.Lerp(_cardShift, shift, 1f - Mathf.Exp(-PanelAnimationSpeed * Mathf.Min(Time.unscaledDeltaTime, 0.05f)));
            if (Mathf.Abs(_cardShift - shift) < 0.001f) _cardShift = shift;
            if (appController != null) appController.ViewShift = _isWorldSpace ? Vector2.zero : _panelShift + new Vector2(0f, _cardShift);
            if (!visible) return;

            Rect room = _controls.rect;
            float width = Mathf.Min(CardMaxWidth, room.width - 2f * Margin);
            float fixedHeight = 2f * _m.Control + 2f * CardPadding + 8f;
            float share = _sheet ? CardHeightOnSheet : CardHeightOnDesktop;
            float limit = Mathf.Min(Mathf.Max(_units.y * share, fixedHeight + 64f), room.height - 2f * Margin);
            float text = _cardCollapsed ? 0f : Mathf.Min(LayoutUtility.GetPreferredHeight(_cardContent), limit - fixedHeight);
            var size = new Vector2(width, fixedHeight + Mathf.Max(0f, text));
            if ((size - _card.sizeDelta).sqrMagnitude > 0.25f) _card.sizeDelta = size;
        }

        /// <summary>In a headset the viewer stands where the camera of the step would be, and faces the same way.</summary>
        private void PlaceViewer(Vector3 position, Vector3 target)
        {
            TemplePackXrRig rig = Rig;
            if (rig == null || !rig.IsXrActive || appController.ControlledCamera == null) return;
            Transform head = appController.ControlledCamera.transform;
            Vector3 way = target - position;
            float yaw = Mathf.Atan2(way.x, way.z) * Mathf.Rad2Deg;
            rig.TeleportXrOrigin(position + Vector3.down * 1.6f, yaw);
            if (_isWorldSpace) RecenterWorldSpaceHud(head);
        }

        // ------------------------------------------------------------------ cutaway, 100 amos and ruler

        private void ToggleCutaway()
        {
            if (appController == null) return;
            appController.SetCutaway(!appController.IsCutaway);
            if (_sheet && appController.IsCutaway) SetPanelOpen(false);
        }

        private void ToggleRuler()
        {
            if (appController == null) return;
            appController.SetMeasuring(!appController.IsMeasuring);
            if (_sheet && appController.IsMeasuring) SetPanelOpen(false);
        }

        private void BuildTools()
        {
            string era = appController.Loader.CurrentEraId;
            if (string.IsNullOrEmpty(era)) return;
            AddListButton("CutawayTool", T("Sanctuary Cutaway", "חתך ההיכל"),
                appController.IsCutaway ? T("The roof is off. Press to put it back.", "הגג מוסר. לחצו כדי להחזירו.")
                    : T("Lift the roof and look in from above", "הסרת הגג ומבט פנימה מלמעלה"),
                appController.IsCutaway, ToggleCutaway);
            AddListButton("RulerTool", T("Measure in amos", "מדידה באמות"),
                T("Choose two points in the model", "בחרו שתי נקודות בדגם"), appController.IsMeasuring, ToggleRuler);
            AddListButton("StackTool", T("The 100 amos of the Heichal", "מאה אמות גובהו של ההיכל"),
                T("Mishnah Middos 4:6 · Rambam, Beis HaBechirah 4:3", "משנה מדות ד׳, ו׳ · רמב״ם הלכות בית הבחירה ד׳, ג׳"), _showStack, () =>
                {
                    _showStack = !_showStack;
                    RefreshUi();
                });
            if (_showStack) BuildStack(era);
        }

        /// <summary>The layers of the Heichal from the roof down, each as high as it is in the building, within limits.</summary>
        private void BuildStack(string era)
        {
            if (era == "mishkan" || era == "shiloh" || era == "bayis_rishon")
            {
                AddParagraph(T("These measures belong to the Second Temple, and to the Third.",
                    "מידות אלו נאמרו בבית שני, וכן בבית השלישי."), _m.Small, Dim);
            }
            int below = 100;
            foreach (SanctuaryLayerData layer in TempleStudyData.SanctuaryLayers)
            {
                RectTransform row = CreateRect($"Layer{below}", _content);
                HorizontalLayoutGroup line = AddRow(row.gameObject, 8f, 0);
                line.reverseArrangement = IsHebrew;
                line.childForceExpandHeight = true;
                SetHeight(row.gameObject, Mathf.Max(_m.Small + 10f, layer.Amos * 1.6f));
                if (layer.IsHollowDrain)
                {
                    Image glow = CreateImage("Hollow", row, _roundFill, new Color(0.45f, 0.85f, 0.98f, 0.12f));
                    glow.raycastTarget = false;
                    Ignore(glow.gameObject);
                }

                ColorUtility.TryParseHtmlString(layer.Color, out Color color);
                Image bar = layer.IsHollowDrain
                    ? CreateImage("Bar", row, _roundEdge, color)
                    : CreateImage("Bar", row, null, color);
                bar.raycastTarget = false;
                SetWidth(bar.gameObject, 34f);
                HudText amos = CreateText("Amos", row, _m.Small, Gold, false, TextAnchor.MiddleCenter);
                amos.Set(layer.Amos.ToString(CultureInfo.InvariantCulture), false);
                SetWidth(amos.gameObject, 26f);
                HudText label = CreateText("Label", row, _m.Small, layer.IsHollowDrain ? color : Ivory, true, Start);
                label.Set(layer.Label.Get(Lang), IsHebrew);
                SetWidth(label.gameObject, 0f, 1f);
                below -= layer.Amos;
            }
            AddParagraph(T("Together 100 amos, from the ground to the Koleh Orev. Two layers are hollow, one under each roof.",
                "יחד מאה אמה, מן הקרקע ועד כלה עורב. שתי שכבות חלולות, אחת תחת כל תקרה."), _m.Small, Dim);
        }

        private void BuildRulerCard(Transform stack)
        {
            Image box = CreateBox("RulerCard", stack, Glass, Hairline);
            _rulerCard = box.gameObject;
            AddColumn(_rulerCard, 4f, 10);
            SetWidth(_rulerCard, 340f);
            _rulerMain = CreateText("Distance", box.transform, _m.Head + 3, Gold, true, TextAnchor.MiddleCenter);
            _rulerDetail = CreateText("Detail", box.transform, _m.Small, Ivory, true, TextAnchor.MiddleCenter);
            RectTransform buttons = CreateRect("Buttons", box.transform);
            AddRow(buttons.gameObject, 8f, 0);
            _rulerAgain = CreateButton("AgainBtn", buttons, "", () => appController.Ruler.Clear(), ButtonStyle.Plain, out _rulerAgainLabel, out _);
            SetWidth(_rulerAgain, 0f, 1f);
            SetWidth(CreateIconButton("CloseBtn", buttons, HudIcon.Close, ToggleRuler, ButtonStyle.Plain, out _), _m.Control);
            _rulerCard.SetActive(false);
        }

        private static string Number(float value) => value.ToString(value < 10f ? "0.00" : "0.0", CultureInfo.InvariantCulture);

        private void RefreshRulerCard(bool allowed)
        {
            bool show = allowed && appController.IsMeasuring;
            _rulerCard.SetActive(show);
            if (!show) return;

            TemplePackRuler ruler = appController.Ruler;
            bool he = IsHebrew;
            _rulerAgain.SetActive(ruler.PointCount > 0);
            _rulerAgainLabel.Set(T("New measurement", "מדידה חדשה"), he);
            if (ruler.PointCount < 2)
            {
                _rulerMain.Set(ruler.PointCount == 0 ? T("Click the first point", "לחצו על הנקודה הראשונה")
                    : T("Click the second point", "לחצו על הנקודה השנייה"), he);
                _rulerDetail.Set(T("Drag to turn the view between the points.", "גררו כדי לסובב את המבט בין הנקודות."), he);
                return;
            }

            Vector3 amos = ruler.Amos;
            float active = ruler.ActiveAmahMeters;
            _rulerMain.Set(T($"{Number(amos.x)} amos", $"{Number(amos.x)} אמות"), he);
            var lines = new List<string>
            {
                T($"Horizontal {Number(amos.y)} · Vertical {Number(amos.z)} amos", $"אופקי {Number(amos.y)} · אנכי {Number(amos.z)} אמות")
            };
            bool shown = false;
            foreach (float amah in new[] { 0.48f, 0.576f })
            {
                bool current = Mathf.Abs(amah - active) < 0.001f;
                shown |= current;
                lines.Add(RulerLine(amos.x, amah, current));
            }
            if (!shown) lines.Add(RulerLine(amos.x, active, true));
            _rulerDetail.Set(string.Join("\n", lines), he);
        }

        private string RulerLine(float amos, float amah, bool current)
        {
            string meters = Number(amos * amah), size = (amah * 100f).ToString("0.#", CultureInfo.InvariantCulture);
            string now = current ? T(" · in the model now", " · בדגם כעת") : "";
            return T($"{meters} m · Amah = {size} cm{now}", $"{meters} מ׳ · האמה = {size} ס״מ{now}");
        }

        // ------------------------------------------------------------------ Shittos

        /// <summary>
        /// Every question of the pack. One whose models are in the pack can be switched. The others show both opinions
        /// and their sources, and the place in the building they speak of.
        /// </summary>
        private void BuildShittos()
        {
            TemplePackLoader loader = appController.Loader;
            var rows = new List<(string Key, ShittahControlData Study)>();
            foreach (ShittahControlData control in loader.ShittahControls)
            {
                if (control.Key != "amahStandard" || !loader.IsModular) rows.Add((control.Key, control)); // shown above
            }
            foreach (ShittahChoiceData choice in loader.Assemblies?.defaults ?? Array.Empty<ShittahChoiceData>())
            {
                if (!rows.Exists(row => row.Key == choice.key) && SwitchableOptions(choice.key).Count > 1) rows.Add((choice.key, null));
            }
            if (rows.Count == 0) return;

            AddHeading(T("Shittos", "שיטות"));
            foreach ((string key, ShittahControlData study) in rows)
            {
                List<string> options = SwitchableOptions(key);
                bool switchable = options.Count > 1;
                string current = null;
                loader.CurrentShittah?.TryGetValue(key, out current);
                bool open = _openShittah == key;
                string title = study?.Title?.Get(Lang);
                AddListButton($"Shittah_{key}", string.IsNullOrEmpty(title) ? AssemblyLabel(key) : title,
                    switchable && current != null ? OptionLabel(study, current) : T("Both opinions", "שתי הדעות"), open, () =>
                    {
                        _openShittah = open ? "" : key;
                        RefreshUi();
                    });
                if (!open) continue;

                if (study != null)
                {
                    foreach (ShittahOptionData option in study.Options)
                    {
                        if (!options.Contains(option.Value)) options.Add(option.Value);
                    }
                }
                foreach (string value in options)
                {
                    string chosen = value;
                    string label = OptionLabel(study, value);
                    if (switchable)
                        AddAssemblyButton(value, label, value == current, () => _ = appController.SetShittahOption(key, chosen));
                    else
                        AddParagraph(label, _m.Body, Gold);
                    ShittahOptionData text = study?.FindOption(value);
                    AddParagraph(text?.Description?.Get(Lang), _m.Small, Ivory);
                    AddParagraph(text?.Citation?.Get(Lang), _m.Small, Dim);
                }
                if (!switchable)
                    AddParagraph(T("This era has one model for it. The texts give both opinions.", "בתקופה זו יש דגם אחד. הטקסט מביא את שתי הדעות."), _m.Small, Dim);
                if (study?.Focus != null && !string.IsNullOrEmpty(loader.CurrentEraId))
                {
                    CreateButton("FocusShittah", _content, T("Show the place", "הצגת המקום"), () =>
                    {
                        appController.FocusShittah(study);
                        if (_sheet) SetPanelOpen(false);
                    }, ButtonStyle.Plain, out _, out _);
                }
                AddDivider();
            }
        }

        private string OptionLabel(ShittahControlData study, string value)
        {
            string label = study?.FindOption(value)?.Label?.Get(Lang);
            return string.IsNullOrEmpty(label) ? AssemblyLabel(value) : label;
        }

        /// <summary>The answers that change the model in the era on screen.</summary>
        private List<string> SwitchableOptions(string key)
        {
            var options = new List<string>();
            TemplePackLoader loader = appController.Loader;
            if (!loader.IsModular) return options;
            ShittahChoiceData standard = Array.Find(loader.Assemblies.defaults, choice => choice.key == key);
            if (standard == null) return options;
            foreach (AssemblyRuleData rule in loader.Assemblies.rules)
            {
                if (rule.eraId != loader.CurrentEraId) continue;
                foreach (ShittahChoiceData choice in rule.when)
                {
                    if (choice.key == key && !options.Contains(choice.value)) options.Add(choice.value);
                }
            }
            if (options.Count > 0 && !options.Contains(standard.value)) options.Insert(0, standard.value);
            return options;
        }

        // ------------------------------------------------------------------ headings and icons

        private void AddHeading(string text)
        {
            if (_content.childCount > 0) AddDivider();
            AddParagraph(text, _m.Head, Gold);
        }

        private void AddDivider()
        {
            Image line = CreateImage("Divider", _content, null, Divider);
            line.raycastTarget = false;
            SetSize(line.gameObject, 0f, 1f);
        }

        private enum HudIcon { Eras, Learn, Views, Keilim, Sources, Settings, Close, Play, Pause, Next, Previous, Again, Text }

        private static readonly HudIcon[] TabIcons =
            { HudIcon.Eras, HudIcon.Learn, HudIcon.Views, HudIcon.Keilim, HudIcon.Sources, HudIcon.Settings };

        private readonly Dictionary<HudIcon, Sprite> _icons = new Dictionary<HudIcon, Sprite>();

        private GameObject CreateIconButton(string name, Transform parent, HudIcon icon, Action onClick, ButtonStyle style,
            out HudText label, float size = 20f)
        {
            GameObject button = CreateButton(name, parent, null, onClick, style, out label, out _);
            Image image = CreateImage("Icon", button.transform, IconSprite(icon), Ivory);
            image.type = Image.Type.Simple;
            image.preserveAspect = true;
            image.raycastTarget = false;
            if (_isWorldSpace) size *= 1.35f;
            SetSize(image.gameObject, size, size);
            ButtonSkin skin = button.GetComponent<ButtonSkin>();
            skin.Icon = image;
            skin.Style = (ButtonStyle)(-1);
            Paint(button, style);
            return button;
        }

        private void SetIcon(GameObject button, HudIcon icon) => button.GetComponent<ButtonSkin>().Icon.sprite = IconSprite(icon);

        private static void Flip(GameObject button, bool flip) =>
            button.GetComponent<ButtonSkin>().Icon.rectTransform.localScale = new Vector3(flip ? -1f : 1f, 1f, 1f);

        /// <summary>The icons are drawn here, because no font of the system is sure to have them.</summary>
        private Sprite IconSprite(HudIcon icon)
        {
            if (_icons.TryGetValue(icon, out Sprite sprite) && sprite != null) return sprite;
            var pen = new IconPen();
            switch (icon)
            {
                case HudIcon.Eras: // the front of the Heichal: a flat roof, the opening of the Ulam and the steps
                    pen.Line(5, 6, 5, 20).Line(5, 20, 19, 20).Line(19, 20, 19, 6).Line(9.5f, 6, 9.5f, 14).Line(9.5f, 14, 14.5f, 14)
                        .Line(14.5f, 14, 14.5f, 6).Line(2.5f, 4, 21.5f, 4);
                    break;
                case HudIcon.Learn:
                    pen.Line(12, 5, 12, 18).Line(12, 18, 3.5f, 20).Line(3.5f, 20, 3.5f, 7).Line(3.5f, 7, 12, 5)
                        .Line(12, 18, 20.5f, 20).Line(20.5f, 20, 20.5f, 7).Line(20.5f, 7, 12, 5);
                    break;
                case HudIcon.Views:
                    pen.Line(4, 15, 4, 20).Line(4, 20, 9, 20).Line(15, 20, 20, 20).Line(20, 20, 20, 15)
                        .Line(20, 9, 20, 4).Line(20, 4, 15, 4).Line(9, 4, 4, 4).Line(4, 4, 4, 9).Disc(12, 12, 3);
                    break;
                case HudIcon.Keilim: // a Menorah
                    pen.Line(12, 3.5f, 12, 20).Line(7.5f, 3.5f, 16.5f, 3.5f);
                    for (int i = 1; i <= 3; i++)
                    {
                        pen.Line(12, 11.5f - i * 2f, 12 - i * 3f, 20, 1.5f).Line(12, 11.5f - i * 2f, 12 + i * 3f, 20, 1.5f);
                    }
                    break;
                case HudIcon.Sources: // a scroll
                    pen.Line(4.5f, 3, 4.5f, 21, 2.6f).Line(19.5f, 3, 19.5f, 21, 2.6f).Line(4.5f, 18.5f, 19.5f, 18.5f, 1.5f)
                        .Line(4.5f, 5.5f, 19.5f, 5.5f, 1.5f).Line(8, 14, 16, 14, 1.5f).Line(8, 10, 14, 10, 1.5f);
                    break;
                case HudIcon.Settings:
                    pen.Line(4, 18, 20, 18).Line(4, 12, 20, 12).Line(4, 6, 20, 6).Disc(15, 18, 2.8f).Disc(8, 12, 2.8f).Disc(13, 6, 2.8f);
                    break;
                case HudIcon.Close:
                    pen.Line(6, 6, 18, 18, 2.2f).Line(6, 18, 18, 6, 2.2f);
                    break;
                case HudIcon.Play:
                    pen.Triangle(7, 4, 7, 20, 20, 12);
                    break;
                case HudIcon.Pause:
                    pen.Line(8, 6, 8, 18, 3.6f).Line(16, 6, 16, 18, 3.6f);
                    break;
                case HudIcon.Next:
                    pen.Triangle(5, 5, 5, 19, 16, 12).Line(18.5f, 6, 18.5f, 18, 2.4f);
                    break;
                case HudIcon.Previous:
                    pen.Triangle(19, 5, 19, 19, 8, 12).Line(5.5f, 6, 5.5f, 18, 2.4f);
                    break;
                case HudIcon.Again:
                    for (int i = 0; i < 20; i++)
                    {
                        float a = (60f + i * 14.5f) * Mathf.Deg2Rad, b = (60f + (i + 1) * 14.5f) * Mathf.Deg2Rad;
                        pen.Line(12 + 7 * Mathf.Cos(a), 11.5f + 7 * Mathf.Sin(a), 12 + 7 * Mathf.Cos(b), 11.5f + 7 * Mathf.Sin(b));
                    }
                    pen.Triangle(13.5f, 14.5f, 13.5f, 22.5f, 20, 17.5f);
                    break;
                default: // lines of text
                    pen.Line(4, 17, 20, 17).Line(4, 12, 20, 12).Line(4, 7, 14, 7);
                    break;
            }
            return _icons[icon] = pen.ToSprite();
        }

        /// <summary>Draws strokes, discs and triangles on a field of 24 by 24 units, with y up.</summary>
        private sealed class IconPen
        {
            private const int Size = 96;
            private const float Unit = Size / 24f;
            private readonly float[] _alpha = new float[Size * Size];

            public IconPen Line(float x0, float y0, float x1, float y1, float width = 1.9f)
            {
                Vector2 a = new Vector2(x0, y0), way = new Vector2(x1, y1) - a;
                float length = Mathf.Max(way.sqrMagnitude, 1e-5f);
                return Draw(p => (p - a - way * Mathf.Clamp01(Vector2.Dot(p - a, way) / length)).magnitude - width * 0.5f);
            }

            public IconPen Disc(float x, float y, float radius) => Draw(p => (p - new Vector2(x, y)).magnitude - radius);

            public IconPen Triangle(float x0, float y0, float x1, float y1, float x2, float y2)
            {
                Vector2[] corners = { new Vector2(x0, y0), new Vector2(x1, y1), new Vector2(x2, y2) };
                Vector2 middle = (corners[0] + corners[1] + corners[2]) / 3f;
                return Draw(p =>
                {
                    float distance = float.MinValue;
                    for (int i = 0; i < 3; i++)
                    {
                        Vector2 side = corners[(i + 1) % 3] - corners[i];
                        Vector2 normal = new Vector2(side.y, -side.x).normalized;
                        if (Vector2.Dot(normal, middle - corners[i]) > 0f) normal = -normal;
                        distance = Mathf.Max(distance, Vector2.Dot(normal, p - corners[i]));
                    }
                    return distance;
                });
            }

            private IconPen Draw(Func<Vector2, float> distance)
            {
                for (int i = 0; i < _alpha.Length; i++)
                {
                    var point = new Vector2((i % Size + 0.5f) / Unit, (i / Size + 0.5f) / Unit);
                    _alpha[i] = Mathf.Max(_alpha[i], Mathf.Clamp01(0.5f - distance(point) * Unit));
                }
                return this;
            }

            public Sprite ToSprite()
            {
                var pixels = new Color32[_alpha.Length];
                for (int i = 0; i < pixels.Length; i++) pixels[i] = new Color32(255, 255, 255, (byte)Mathf.RoundToInt(_alpha[i] * 255f));
                var texture = new Texture2D(Size, Size, TextureFormat.RGBA32, true)
                {
                    wrapMode = TextureWrapMode.Clamp,
                    filterMode = FilterMode.Trilinear,
                    hideFlags = HideFlags.HideAndDontSave
                };
                texture.SetPixels32(pixels);
                texture.Apply(true, true);
                Sprite sprite = Sprite.Create(texture, new Rect(0f, 0f, Size, Size), new Vector2(0.5f, 0.5f), 100f, 0, SpriteMeshType.FullRect);
                sprite.hideFlags = HideFlags.HideAndDontSave;
                return sprite;
            }
        }

        // ------------------------------------------------------------------ menu key and diagnostics

        private void HandleMenuRequested()
        {
            if (_welcome.gameObject.activeSelf) return;
            _hudHidden = false;
            ToggleMenu();
        }

        private void BuildDiagnostics()
        {
            Image box = CreateImage("Diagnostics", _canvasRect, null, new Color(0f, 0f, 0f, 0.78f));
            box.raycastTarget = false;
            box.rectTransform.anchorMin = box.rectTransform.anchorMax = box.rectTransform.pivot = Vector2.zero;
            box.rectTransform.sizeDelta = new Vector2(440f, 150f);
            box.rectTransform.anchoredPosition = new Vector2(Margin, Margin);
            _diagnosticsText = CreateText("Text", box.transform, 13, Ivory, true, TextAnchor.UpperLeft);
            Place(_diagnosticsText.rectTransform, Vector2.zero, Vector2.one, new Vector2(10f, 8f), new Vector2(-10f, -8f));
            _diagnostics = box.gameObject;
            _diagnostics.SetActive(_showDiagnostics);
        }

        private void ToggleDiagnostics()
        {
            _showDiagnostics = !_showDiagnostics;
            if (_diagnostics != null) _diagnostics.SetActive(_showDiagnostics);
        }

        /// <summary>Says where the app sees the pointer and what is under it. For a report of clicks that do nothing.</summary>
        private void UpdateDiagnostics()
        {
            if (_diagnostics == null || !_diagnostics.activeSelf) return;
            EventSystem events = EventSystem.current;
            string pointer = "", under = "";
#if ENABLE_LEGACY_INPUT_MANAGER
            Vector2 position = Input.mousePosition;
            GameObject top = TemplePackAppController.TopUiAt(position);
            pointer = $"Pointer {position.x:0}, {position.y:0} · left button {(Input.GetMouseButton(0) ? "down" : "up")} · touches {Input.touchCount}";
            under = $"Under it: {(top != null ? top.name : "the scene")}";
#endif
            string module = events == null ? "no event system"
                : events.currentInputModule != null ? events.currentInputModule.GetType().Name : "no active input module";
            _diagnosticsText.Set(string.Join("\n", $"{Application.platform} · Unity {Application.unityVersion} · {SystemInfo.graphicsDeviceType}",
                $"Screen {Screen.width} x {Screen.height} · {Screen.dpi:0} dpi · HUD scale {_scaler.scaleFactor:0.00}",
                $"UI input: {module} · focus {(events != null && events.isFocused ? "yes" : "no")}", pointer, under), false);
        }
    }
}
