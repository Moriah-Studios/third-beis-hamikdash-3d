// SPDX-License-Identifier: GPL-3.0-or-later
// The guided part of the app controller: one player for the Avodah sequences, the stories, the festivals and the
// playthroughs, with a smooth camera that it shares with the Sanctuary cutaway, and the keyboard shortcuts.
//
// The camera never jumps between steps. It starts from wherever it is and blends into the pose of the step, which
// may itself move (a story scene has a glide of several poses). Any drag or zoom hands it back to the viewer until
// the next step. In a headset the viewer is placed at the pose instead, because the head moves the camera there.

using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using UnityEngine;
using UnityEngine.EventSystems;

namespace ThirdBeisHaMikdash.EnginePack
{
    public sealed partial class TemplePackAppController
    {
        /// <summary>A camera pose in Unity meters.</summary>
        private struct ViewPose
        {
            public Vector3 Position;
            public Vector3 Target;
            public float FieldOfView;

            public static ViewPose Blend(ViewPose a, ViewPose b, float t) => new ViewPose
            {
                Position = Vector3.LerpUnclamped(a.Position, b.Position, t),
                Target = Vector3.LerpUnclamped(a.Target, b.Target, t),
                FieldOfView = Mathf.LerpUnclamped(a.FieldOfView, b.FieldOfView, t)
            };
        }

        private const float DefaultStepSeconds = 12f;
        private const float LongFlightMeters = 35f;

        /// <summary>The program, its step, its play state or an answer changed.</summary>
        public event Action OnGuideChanged;
        /// <summary>The menu was asked for with Tab or M.</summary>
        public event Action OnMenuRequested;
        /// <summary>F9: show or hide the pointer diagnostics.</summary>
        public event Action OnDiagnosticsRequested;
        /// <summary>In a headset: stand at the first point and look at the second, both in world space.</summary>
        public event Action<Vector3, Vector3> OnViewerPlaceRequested;

        public GuidedProgram ActiveProgram { get; private set; }
        public int GuideStepIndex { get; private set; }
        public bool IsGuidePlaying { get; private set; }
        /// <summary>True after the last step of a program has ended.</summary>
        public bool IsGuideComplete { get; private set; }
        /// <summary>The answer chosen in the current playthrough step, or null.</summary>
        public GuidedChoice GuideChoice { get; private set; }
        /// <summary>Shows the realistic notes of the Korbanos instead of the classroom notes.</summary>
        public bool RealisticAvodah { get; private set; }
        public bool IsCutaway => _loader != null && _loader.CutawayEnabled;

        public GuidedStep GuideStep => ActiveProgram != null && GuideStepIndex < ActiveProgram.Steps.Length
            ? ActiveProgram.Steps[GuideStepIndex] : null;

        /// <summary>How much of the current step has played, from 0 to 1.</summary>
        public float GuideStepProgress => IsGuideComplete ? 1f : Mathf.Clamp01(_stepTime / StepSeconds(GuideStep));

        private int _guideGeneration;
        private float _stepTime;
        private bool _stepReady; // false until the era of the step is there
        private ViewPose[] _glide = Array.Empty<ViewPose>();
        private float[] _glideTimes = Array.Empty<float>();
        private bool _flying;
        private ViewPose _flightStart;
        private float _flightTime;
        private float _flightSeconds = 1f;
        private ViewPose? _viewBeforeCutaway;
        private string _cutawayEra;

        private static float StepSeconds(GuidedStep step) => step != null && step.DurationSec > 0f ? step.DurationSec : DefaultStepSeconds;

        // ------------------------------------------------------------------
        // Program
        // ------------------------------------------------------------------

        /// <summary>Opens a program at a step. Stories, sequences and festivals start to play at once.</summary>
        public Task StartProgramAsync(GuidedProgram program, int step = 0)
        {
            if (!_packReady || program == null || program.Steps.Length == 0) return Task.CompletedTask;
            ActiveProgram = program;
            IsGuidePlaying = program.Kind != GuidedKind.Playthrough;
            if (_cameraMode != CameraControlMode.Orbit) SetCameraMode(CameraControlMode.Orbit);
            return GoToGuideStepAsync(step);
        }

        public void StopProgram()
        {
            if (ActiveProgram == null) return;
            _guideGeneration++;
            ActiveProgram = null;
            GuideChoice = null;
            IsGuidePlaying = false;
            IsGuideComplete = false;
            _flying = false;
            _glide = Array.Empty<ViewPose>();
            _loader.SetTempleVisible(true);
            OnGuideChanged?.Invoke();
        }

        public void ToggleGuidePlay()
        {
            if (ActiveProgram == null || ActiveProgram.Kind == GuidedKind.Playthrough) return;
            if (IsGuideComplete)
            {
                IsGuidePlaying = true;
                _ = GoToGuideStepAsync(0);
                return;
            }
            IsGuidePlaying = !IsGuidePlaying;
            // The viewer may have looked around meanwhile.
            if (IsGuidePlaying && !_flying) BeginFlight(1.2f);
            OnGuideChanged?.Invoke();
        }

        /// <summary>The next step of a playthrough opens only after a correct answer.</summary>
        public bool CanGuideNext => ActiveProgram != null && !IsGuideComplete
            && (ActiveProgram.Kind != GuidedKind.Playthrough || GuideStep == null || GuideStep.Choices.Length == 0
                || (GuideChoice != null && GuideChoice.Correct));

        public bool CanGuidePrevious => ActiveProgram != null && (GuideStepIndex > 0 || IsGuideComplete);

        public void GuideNext()
        {
            if (!CanGuideNext) return;
            if (GuideStepIndex + 1 < ActiveProgram.Steps.Length) _ = GoToGuideStepAsync(GuideStepIndex + 1);
            else CompleteProgram();
        }

        public void GuidePrevious()
        {
            if (!CanGuidePrevious) return;
            _ = GoToGuideStepAsync(IsGuideComplete ? GuideStepIndex : GuideStepIndex - 1);
        }

        public void GuideGoTo(int index)
        {
            if (ActiveProgram == null || index < 0 || index >= ActiveProgram.Steps.Length) return;
            // A playthrough opens step by step, so only the steps already passed can be revisited.
            if (ActiveProgram.Kind == GuidedKind.Playthrough && index > GuideStepIndex) return;
            _ = GoToGuideStepAsync(index);
        }

        private void CompleteProgram()
        {
            IsGuideComplete = true;
            IsGuidePlaying = false;
            OnGuideChanged?.Invoke();
        }

        public void ChooseGuideAnswer(GuidedChoice choice)
        {
            if (choice == null || GuideStep == null || Array.IndexOf(GuideStep.Choices, choice) < 0) return;
            if (GuideChoice != null && GuideChoice.Correct) return;
            GuideChoice = choice;
            OnGuideChanged?.Invoke();
        }

        public void SetRealisticAvodah(bool realistic)
        {
            if (RealisticAvodah == realistic) return;
            RealisticAvodah = realistic;
            OnGuideChanged?.Invoke();
        }

        private async Task GoToGuideStepAsync(int index)
        {
            int generation = ++_guideGeneration;
            GuidedProgram program = ActiveProgram;
            if (program == null) return;
            index = Mathf.Clamp(index, 0, program.Steps.Length - 1);
            GuidedStep step = program.Steps[index];
            GuideStepIndex = index;
            GuideChoice = null;
            IsGuideComplete = false;
            _stepTime = 0f;
            _flying = false;
            _stepReady = false;
            _glide = Array.Empty<ViewPose>();
            OnGuideChanged?.Invoke();

            string era = string.IsNullOrEmpty(step.Era) ? program.Era : step.Era;
            bool newEra = false;
            try
            {
                // Another load may be running. The latest step wins.
                while (_isBusy && !(CanReplaceLoad && _loadingId != era))
                {
                    await Task.Yield();
                    if (this == null || generation != _guideGeneration) return;
                }
                if (_viewMode != ViewMode.Era || _loader.CurrentEraId != era)
                {
                    newEra = true;
                    await ShowEraAsync(era);
                    if (this == null || generation != _guideGeneration) return;
                    if (_viewMode != ViewMode.Era || _loader.CurrentEraId != era)
                    {
                        StopProgram(); // the error banner says why
                        return;
                    }
                }
            }
            catch (Exception ex)
            {
                Debug.LogException(ex, this);
                if (generation == _guideGeneration) StopProgram();
                return;
            }

            _loader.SetTempleVisible(!step.HideTemple);
            if (TryGetWindow(step.Lighting, out TempleAtmosphere.SolarWindow window)) SetLightingPreset(window);
            SetGlide(step);
            _stepReady = true;
            if (_glide.Length > 0)
            {
                if (SuspendDesktopCamera)
                {
                    OnViewerPlaceRequested?.Invoke(_glide[0].Position, _glide[0].Target);
                }
                else if (newEra)
                {
                    ApplyPose(_glide[0]); // the old place is gone, so there is nothing to fly from
                    _flying = true;
                    _flightStart = _glide[0];
                    _flightTime = _flightSeconds = 0.01f;
                }
                else
                {
                    BeginFlight(0f);
                }
            }
            OnGuideChanged?.Invoke();
        }

        private static bool TryGetWindow(string lighting, out TempleAtmosphere.SolarWindow window)
        {
            switch (lighting)
            {
                case "tamid_morning": window = TempleAtmosphere.SolarWindow.MorningTamid; return true;
                case "midday": window = TempleAtmosphere.SolarWindow.MiddayOfferings; return true;
                case "tamid_afternoon": window = TempleAtmosphere.SolarWindow.AfternoonTamid; return true;
                case "twilight": window = TempleAtmosphere.SolarWindow.EveningLamps; return true;
                default: window = default; return false;
            }
        }

        // ------------------------------------------------------------------
        // Camera flight
        // ------------------------------------------------------------------

        private ViewPose ToPose(float[] pos, float[] target, float fov) => new ViewPose
        {
            Position = _loader.AmosToUnityPosition(pos),
            Target = _loader.AmosToUnityPosition(target),
            FieldOfView = fov > 0f ? fov : TemplePackLoader.DefaultCameraFov
        };

        private void SetGlide(GuidedStep step)
        {
            _glide = Array.ConvertAll(step.Cameras, camera => ToPose(camera.Pos, camera.Target, camera.Fov));
            _glideTimes = Array.ConvertAll(step.Cameras, camera => camera.Time);
        }

        /// <summary>The pose of the current step at a time, eased at both ends of each stretch.</summary>
        private ViewPose GlideAt(float time)
        {
            int last = _glide.Length - 1;
            if (last == 0 || time <= _glideTimes[0]) return _glide[0];
            for (int i = 1; i <= last; i++)
            {
                if (time > _glideTimes[i]) continue;
                float t = Mathf.InverseLerp(_glideTimes[i - 1], _glideTimes[i], time);
                return ViewPose.Blend(_glide[i - 1], _glide[i], Mathf.SmoothStep(0f, 1f, t));
            }
            return _glide[last];
        }

        private ViewPose CurrentPose() => new ViewPose
        {
            Position = controlledCamera.transform.position,
            Target = _orbitTarget,
            FieldOfView = controlledCamera.fieldOfView
        };

        private void BeginFlight(float seconds)
        {
            if (_glide.Length == 0 || controlledCamera == null || SuspendDesktopCamera) return;
            _flightStart = CurrentPose();
            float distance = Vector3.Distance(_flightStart.Position, GlideAt(_stepTime).Position);
            _flightSeconds = seconds > 0f ? seconds : Mathf.Clamp(1.1f + distance / 45f, 1.3f, 3.2f);
            _flightTime = 0f;
            _flying = true;
        }

        /// <summary>Flies to one pose that belongs to no step, such as the cutaway.</summary>
        private void FlyTo(ViewPose pose)
        {
            if (SuspendDesktopCamera)
            {
                OnViewerPlaceRequested?.Invoke(pose.Position, pose.Target);
                return;
            }
            if (_cameraMode != CameraControlMode.Orbit) SetCameraMode(CameraControlMode.Orbit);
            _glide = new[] { pose };
            _glideTimes = new[] { 0f };
            BeginFlight(0f);
        }

        private void ApplyPose(ViewPose pose)
        {
            controlledCamera.fieldOfView = pose.FieldOfView;
            SetOrbitFromEndpoints(pose.Position, pose.Target);
        }

        /// <summary>A drag, pinch or zoom takes the camera over until the next step.</summary>
        private void InterruptFlight() => _flying = false;

        private void UpdateGuide()
        {
            if (ActiveProgram != null && IsGuidePlaying && _stepReady && !_isBusy)
            {
                _stepTime += Mathf.Min(Time.unscaledDeltaTime, 0.1f);
                if (_stepTime >= StepSeconds(GuideStep))
                {
                    if (GuideStepIndex + 1 < ActiveProgram.Steps.Length)
                    {
                        _ = GoToGuideStepAsync(GuideStepIndex + 1);
                        return;
                    }
                    CompleteProgram();
                }
            }
            if (!_flying || _glide.Length == 0 || SuspendDesktopCamera || controlledCamera == null || _viewMode != ViewMode.Era) return;

            _flightTime += Mathf.Min(Time.unscaledDeltaTime, 0.05f);
            float t = Mathf.Clamp01(_flightTime / _flightSeconds);
            float eased = t * t * t * (t * (t * 6f - 15f) + 10f);
            ViewPose goal = GlideAt(ActiveProgram != null ? _stepTime : 0f);
            ViewPose pose = ViewPose.Blend(_flightStart, goal, eased);
            // A long flight rises a little, so it passes over the walls between two courts.
            float distance = Vector3.Distance(_flightStart.Position, goal.Position);
            if (t < 1f && distance > LongFlightMeters)
            {
                pose.Position += Vector3.up * (Mathf.Sin(t * Mathf.PI) * Mathf.Min((distance - LongFlightMeters) * 0.16f, 22f));
            }
            ApplyPose(pose);
            // A single pose needs no more driving once the camera is there.
            if (t >= 1f && (ActiveProgram == null || _glide.Length == 1)) _flying = false;
        }

        // ------------------------------------------------------------------
        // Sanctuary cutaway
        // ------------------------------------------------------------------

        // The finished floor of the House in each era, in amos, and the pose above it (sanctuaryCutaway.ts).
        private static float CutawayFloor(string eraId)
        {
            switch (eraId)
            {
                case "mishkan": return 0.04f;
                case "shiloh": return 0.06f;
                case "bayis_rishon": return 0.08f;
                case "bayis_shlishi": return 10.08f;
                default: return 22.08f;
            }
        }

        /// <summary>Takes the roof off the Sanctuary and looks in from above, or puts both back.</summary>
        public void SetCutaway(bool enabled)
        {
            if (!_packReady || _viewMode != ViewMode.Era || string.IsNullOrEmpty(_loader.CurrentEraId)) return;
            if (enabled == IsCutaway) return;
            _loader.SetCutaway(enabled);
            if (enabled)
            {
                _viewBeforeCutaway = controlledCamera != null && !SuspendDesktopCamera ? CurrentPose() : (ViewPose?)null;
                _cutawayEra = _loader.CurrentEraId;
                if (ActiveProgram != null) StopProgram();
                float floor = CutawayFloor(_cutawayEra);
                bool tent = _cutawayEra == "mishkan" || _cutawayEra == "shiloh";
                FlyTo(tent
                    ? ToPose(new[] { -100f, floor + 40f, 22f }, new[] { -112f, floor + 3f, 0f }, 50f)
                    : ToPose(new[] { -85f, floor + 95f, 12f }, new[] { -112f, floor + 2f, 0f }, 55f));
            }
            else if (_viewBeforeCutaway.HasValue && _cutawayEra == _loader.CurrentEraId && ActiveProgram == null)
            {
                FlyTo(_viewBeforeCutaway.Value);
            }
            NotifyStateChanged();
        }

        /// <summary>Looks at the place that a Shittah question is about.</summary>
        public void FocusShittah(ShittahControlData control)
        {
            if (control?.Focus == null || !_packReady || _viewMode != ViewMode.Era) return;
            if (ActiveProgram != null) StopProgram();
            FlyTo(ToPose(control.Focus.Pos, control.Focus.Target, control.Focus.Fov));
        }

        // ------------------------------------------------------------------
        // Measuring
        // ------------------------------------------------------------------

        private TemplePackRuler _ruler;

        public TemplePackRuler Ruler => _ruler;
        public bool IsMeasuring => _ruler != null && _ruler.IsActive;

        public void SetMeasuring(bool measuring)
        {
            if (measuring && (!_packReady || _viewMode != ViewMode.Era)) return;
            if (measuring == IsMeasuring) return;
            if (_ruler == null)
            {
                var host = new GameObject("TempleAmahRuler");
                host.transform.SetParent(transform, false);
                _ruler = host.AddComponent<TemplePackRuler>();
                _ruler.Changed += NotifyStateChanged;
            }
            _ruler.SetActive(measuring, _loader, controlledCamera);
            NotifyStateChanged();
        }

        // ------------------------------------------------------------------
        // Keyboard and pointer
        // ------------------------------------------------------------------

        /// <summary>Number keys open the eras in the order of the Eras list. Returns true when the key did something.</summary>
        private bool HandleShortcut(KeyCode key)
        {
            switch (key)
            {
                case KeyCode.H:
                    ToggleHudVisibility();
                    return true;
                case KeyCode.Escape: // also the Back button and gesture of Android
                    HandleBackButton();
                    return true;
                case KeyCode.F9:
                    OnDiagnosticsRequested?.Invoke();
                    return true;
                case KeyCode.Tab:
                case KeyCode.M:
                    OnMenuRequested?.Invoke();
                    return true;
            }
            if (!_packReady) return false;

            int era = key >= KeyCode.Alpha1 && key <= KeyCode.Alpha6 ? key - KeyCode.Alpha1
                : key >= KeyCode.Keypad1 && key <= KeyCode.Keypad6 ? key - KeyCode.Keypad1 : -1;
            if (era >= 0)
            {
                _ = SwitchToEraAsync(OrderedEras[era]);
                return true;
            }
            switch (key)
            {
                case KeyCode.C:
                    SetCutaway(!IsCutaway);
                    return true;
                case KeyCode.R:
                    SetMeasuring(!IsMeasuring);
                    return true;
                case KeyCode.Space:
                    ToggleGuidePlay();
                    return true;
                case KeyCode.RightArrow when ActiveProgram != null:
                    GuideNext();
                    return true;
                case KeyCode.LeftArrow when ActiveProgram != null:
                    GuidePrevious();
                    return true;
            }
            return false;
        }

        private static readonly KeyCode[] ShortcutKeys =
        {
            KeyCode.H, KeyCode.Escape, KeyCode.F9, KeyCode.Tab, KeyCode.M, KeyCode.C, KeyCode.R, KeyCode.Space,
            KeyCode.RightArrow, KeyCode.LeftArrow,
            KeyCode.Alpha1, KeyCode.Alpha2, KeyCode.Alpha3, KeyCode.Alpha4, KeyCode.Alpha5, KeyCode.Alpha6,
            KeyCode.Keypad1, KeyCode.Keypad2, KeyCode.Keypad3, KeyCode.Keypad4, KeyCode.Keypad5, KeyCode.Keypad6
        };

        private static readonly List<RaycastResult> UiRaycast = new List<RaycastResult>();

        /// <summary>
        /// True when a button, slider or panel is under a screen point. This asks the raycasters at once. The event
        /// system's own answer is a frame old, and its pointer numbers differ between the two input modules.
        /// </summary>
        public static bool IsUiAt(Vector2 screenPosition) => TopUiAt(screenPosition) != null;

        internal static GameObject TopUiAt(Vector2 screenPosition)
        {
            EventSystem events = EventSystem.current;
            if (events == null) return null;
            UiRaycast.Clear();
            events.RaycastAll(new PointerEventData(events) { position = screenPosition }, UiRaycast);
            return UiRaycast.Count > 0 ? UiRaycast[0].gameObject : null;
        }
    }
}
