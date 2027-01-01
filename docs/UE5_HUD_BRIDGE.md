# UE5 Website-Quality HUD Bridge (`dist-ue-hud/`)

Phase 1 of the Unreal Engine 5 Desktop + VR HUD ships our exact production web interface (`TempleHUD`, all 6 drawers, 142 Shittah controls & 15 presets, 206+ Torah & archaeological sources, 6 languages with pure Hebrew & Yiddish RTL, Search Command Palette, Live Now schedule, Listen In audio, Story Theater, Learning Passport, Classroom mode, and offline/bridged Account modal) as a **zero-Three.js, zero-WebGL, 100% offline** static bundle in `dist-ue-hud/`.

## 1. Build & Loopback HTTP Mounting in Unreal Engine 5

```bash
npm run build:ue-hud
```

Output directory: `dist-ue-hud/`

- Entry point: `dist-ue-hud/index.html` (all assets referenced via relative `./assets/...`, `./icons/...`, `./audio/...`, `./terms.html`, `./privacy.html` paths — zero external CDN requests).
- Verified at build time by `ueHudZeroThreeGuard()` in `vite.ue-hud.config.ts` to contain **0** Three.js, WebGL, WebGPU, or 3D builder chunks.
- Stage the directory into Unreal Engine as loose non-asset content:
  `Content/UI/MikdashHud/`
- **Required Mounting Method — Local Loopback HTTP Server (`127.0.0.1`):**
  - Chromium / CEF blocks ES module scripts (`<script type="module">`) and dynamic JS chunks when loaded directly over `file://` due to origin/CORS restrictions. **Do NOT load `index.html` via `file://`.**
  - Instead, bind Unreal Engine's built-in `FHttpServerModule` / `IHttpRouter` to `127.0.0.1` on an ephemeral local port serving `Content/UI/MikdashHud/` strictly on loopback (100% local & offline, zero network exposure):
    - **Desktop (`WebBrowserWidget`):** `http://127.0.0.1:<ephemeral-port>/index.html`
    - **VR 3D Study Tablet (`UWidgetComponent`):** `http://127.0.0.1:<ephemeral-port>/index.html?ueMode=vr` (optionally append `&lang=he` or `&era=bayis_shlishi`).
  - Serve `.html`, `.js`, `.css`, `.svg`, `.woff2`, `.mp3`, `.wav`, and `.json` with standard MIME types (`application/javascript` for `.js`, `text/css` for `.css`, `text/html; charset=utf-8` for `.html`).

## 2. Transport Binding (`TempleWebHudBridge`)

### Outbound (JS → UE5 C++)

Every outbound event is a single JSON object containing protocol version `v: 1` and a flat `type` discriminant:

```json
{ "v": 1, "type": "setEra", "eraId": "bayis_sheni", "fly": true }
```

Transport resolution order in `src/ueHud/bridge.ts`:

1. **UE5 `WebBrowserWidget` UObject binding** (`IWebBrowserWindow::BindUObject(TEXT("mikdash"), BridgeObject, /*bIsPermanent=*/true)`):
   - Calls `window.ue.mikdash.send(jsonString)` (also falls back to lowercased UE UFUNCTION aliases `sendmessage`, `postmessage`, `emit`).
   - Recommended C++ UFUNCTION signature on `UTempleWebHudBridge`:
     ```cpp
     UCLASS()
     class UTempleWebHudBridge : public UObject
     {
         GENERATED_BODY()
     public:
         UFUNCTION()
         void Send(const FString& JsonPayload);
     };
     ```
2. **WebView2 fallback:** `window.chrome.webview.postMessage(jsonString)`.
3. **Offline / Playwright testing fallback:** appends every emitted object to `window.__mikdashUeOutbox` and dispatches `CustomEvent('mikdash:ue-emit', { detail })`. Global helper `window.mikdashUeEmit(payload)` is also exposed.

### Inbound (UE5 C++ → JS)

UE5 C++ invokes `ExecuteJavascript` against `window.__mikdashUeReceive(...)`, passing either a JSON object literal or a JSON-encoded string:

```cpp
const FString Script = FString::Printf(
    TEXT("window.__mikdashUeReceive && window.__mikdashUeReceive(%s);"),
    *JsonObjectString
);
WebBrowserWidget->ExecuteJavascript(Script);
```

- **Strict Runtime Schema Validation:** `parseUeInboundEvent()` validates every inbound field, enum, finite numeric range, Shittah key, and string length cap before mutating HUD state or dispatching listeners. Any malformed payload returns `false` without mutating state or breaking subsequent valid telemetry updates.
- **Echo Suppression:** Inbound updates execute inside `bridge.withRemoteSync(...)`, preventing feedback loops back to C++.

## 3. Coordinate Convention

Matches UE5 Interchange GLTFCore (`engines/unreal/README.md`):

| Space | East | Up | South | Units |
| --- | --- | --- | --- | --- |
| Web / glTF (`cameraMeters`, `x/y/z`) | `+X` | `+Y` | `+Z` | Meters (`1 amah = 0.48 m` base) |
| Unreal Engine (`ueCm`) | `+X` | `+Z` | `+Y` | Centimeters (`100 × (x, z, y)`) |

Helpers exported from `src/ueHud/bridge.ts`:
- `ueCmToWorldMeters([ux, uy, uz]) -> [ux / 100, uz / 100, uy / 100]`
- `worldMetersToUeCm([x, y, z]) -> [x * 100, z * 100, y * 100]`

## 4. Outbound Messages (JS → UE5)

All outbound messages include `"v": 1`.

| `type` | Payload Fields | When Emitted |
| --- | --- | --- |
| `ready` | `mode: 'desktop' \| 'vr'`, `lang`, `version`, `protocol: 1` | Once `TempleHUD` finishes mounting and is ready for `stateSync` |
| `pointerOverUi` | `over: boolean`, `modalOpen?: boolean` | Deduplicated on `(over, modalOpen)` whenever pointer enters/leaves interactive HUD chrome, window blurs/hides, or modals open/close — use this in Desktop `WebBrowserWidget` to pass empty-canvas drags/clicks/wheel straight to the 3D viewport |
| `setEra` | `eraId`, `fly: boolean` | User picks an era (`mishkan`, `shiloh`, `bayis_rishon`, `bayis_sheni_ezra`, `bayis_sheni`, `bayis_shlishi`) |
| `setMode` | `mode: 'explore' \| 'walk' \| 'film'` | User toggles Explore, Walk, or Film mode |
| `setShittah` | `patch: Partial<ShittahOptions>` | Any of the 140 halachic Shittah options changes |
| `applyPreset` | `presetId`, `options: ShittahOptions` | User applies one of the 15 named Shittah presets |
| `compareShittos` | `active: boolean`, `presetA?`, `presetB?`, `opacity?` | Compare Shittos opens, changes preset/opacity, or closes (`active: false` clears ghost overlay in UE5) |
| `setAmahStandard` | `std: 'rav_chaim_naeh' \| 'rav_moshe_54' \| 'chazon_ish'`, `meters: number` | Emitted alongside `setShittah` whenever `amahStandard` changes |
| `setLighting` | `preset: 'tamid_morning' \| 'midday' \| 'tamid_afternoon' \| 'twilight' \| 'auto'` | Solar hour or Live Now updates lighting mood |
| `setSolarHour` | `hour: number` (`0..23.99`), `timelapse?: boolean` | Time-of-day slider, preset stop, or timelapse toggles |
| `setTimeOfDay` | `hour`, `preset`, `isNight: boolean`, `timelapse: boolean` | Combined clock/sky snapshot emitted alongside `setSolarHour` |
| `flyToSource` | `sourceId`, `eraId?`, `cameraAmos?`, `cameraMeters?`, `ueCm?` | User clicks a source row or "Fly to" action (deduplicated — does not also emit redundant `flyToView`) |
| `flyToView` | `viewId`, `kind?`, `cameraAmos?`, `cameraMeters?`, `targetMeters?` | POI, highlight, minimap click, landmark, awe moment, Listen In fly-near, or tunnel walk |
| `toggleCutaway` | `on: boolean` | Sanctuary cutaway toggle |
| `toggleRuler` | `on: boolean` | Two-point measurement ruler toggle (or ruler pill close) |
| `toggleSubterranean` | `on: boolean` | Subterranean X-Ray lens toggle |
| `toggleKedushah` | `on: boolean` | Kedushah zones overlay toggle |
| `toggleLabels` | `on: boolean` | 3D stage callout labels toggle |
| `setVisualLens` | `lens`, `on: boolean` | Any Visual Context lens (`subterranean`, `certainty`, `sightlines`, `eraGhost`, `findPins`, `horizonCompass`, `stratigraphy`, `stationsJourney`) |
| `setOverlay` | `overlay`, `value`, `opacity?` | Present-day overlay (`today`), `scaleRef`, `existingPlatform`, `matmoniyos`, `rishonBroadWall`, `classroom` |
| `setQuality` | `preset: 'ultra_low' \| 'low' \| 'medium' \| 'high' \| 'ultra'` | Graphics quality preset changed |
| `setShowKohanim` | `on: boolean` | Settings switch for the Kohanim & Levi'im |
| `setShowOtherPeople` | `on: boolean` | Settings switch for the other people: visitors on Har HaBayis and pilgrims in the city |
| `setShowPeople` | `on: boolean` | Both groups at once. The HUD's own Settings no longer sends this one; hosts should keep handling it |
| `setLanguage` | `lang: 'en' \| 'he' \| 'yi' \| 'fr' \| 'ru' \| 'es'`, `rtl: boolean` | UI language switched |
| `startStory` | `storyId` | Story Theater launched |
| `storyStep` | `storyId`, `sceneIdx`, `sceneId?`, `action?: 'jump' \| 'play' \| 'pause' \| 'exit'` | Story Theater jumps scene or exits (always reports the active story ID) |
| `startSequence` | `id`, `stage: number`, `playing: boolean` | Daily Avodah, Korbanos, Yom Kippur, or Festival stage started, auto-advanced, jumped, or paused |
| `exitSequence` | _(none)_ | Active Avodah/Festival sequence closed |
| `startPlaythrough` | `playthroughId` | Interactive playthrough selected |
| `inspectKli` | `kliId` | Sacred vessel or archaeological exhibit inspection requested |
| `vrCommand` | `action: 'recenter' \| 'locomotion' \| 'snapTurn' \| 'heightMode' \| 'comfortVignette' \| 'toggleTablet' \| 'enterVr'`, `value?` | VR Study Tablet quick-controls bar or Settings VR launch |
| `filmCommand` | `action: 'play' \| 'pause' \| 'seek' \| 'stick'`, `time?`, `x?`, `y?` | Film timeline transport or on-screen walk stick |
| `hudMode` | `mode: 'full' \| 'cinema' \| 'hidden'` | HUD visibility mode toggled |
| `accountSignOut` | _(none)_ | User disconnects an `accountToken` host session inside the UE5 account status dialog |

## 5. Inbound Messages (UE5 → JS)

Pass any of the following JSON objects to `window.__mikdashUeReceive(event)`. Invalid schemas return `false` without mutating state.

### `stateSync`
Synchronizes engine state (including live Avodah sequence progress and stage callout labels) into the HUD without echoing commands back to C++:

```json
{
  "type": "stateSync",
  "era": "bayis_sheni",
  "mode": "walk",
  "solarHour": 15.5,
  "shittah": { "menorahBranches": "curved" },
  "amahStandard": "chazon_ish",
  "cutaway": false,
  "ruler": false,
  "subterranean": false,
  "kedushah": true,
  "labels": true,
  "showKohanim": true,
  "showOtherPeople": false,
  "sequenceId": "tamid",
  "stageIndex": 2,
  "sequenceTime": 6.4,
  "sequencePlaying": true,
  "camera": { "ueCm": [1200, 3400, 180], "yawDeg": 90 },
  "kedushahZone": { "id": "azarah", "level": 4, "nameEn": "Azarah", "nameHe": "העזרה" },
  "fps": 90,
  "packVersion": "v1.4.0",
  "vr": { "active": true, "locomotion": "teleport", "snapAngle": 30, "comfortVignette": true, "headsetName": "OpenXR" }
}
```

`showPeople` still sets both people switches at once. `showKohanim` and `showOtherPeople` in the same event win over it.

### `pickSource`
Opens the full 6-language Torah source card immediately when the user clicks or VR-laser-picks a vessel, gate, or chamber in UE5 (without echoing `hudMode`):

```json
{ "type": "pickSource", "sourceId": "menorah" }
```

### `rulerMeasurement`
Displays (or clears) a live localized distance readout pill in amos and meters:

```json
{ "type": "rulerMeasurement", "meters": 14.4, "amos": 30, "label": "Heichal length" }
```
Clear with `{ "type": "rulerMeasurement", "clear": true }`.

### `vrState`
Updates the VR Study Tablet quick-controls bar in-place (preserving keyboard/VR focus):

```json
{
  "type": "vrState",
  "active": true,
  "locomotion": "teleport",
  "snapAngle": 45,
  "heightMode": "seated",
  "comfortVignette": true,
  "headsetName": "Meta Quest 3",
  "tabletVisible": true
}
```

### `accountToken`
Passes an optional authenticated token/profile from native desktop/VR login. When `apiBaseUrl` (`http://` or `https://`) is supplied, the HUD verifies the profile against `${apiBaseUrl}/auth/me` with `Authorization: Bearer <token>`; when omitted (offline loopback mount), the HUD reflects the delivered profile directly in both the top bar and Account modal with zero `/auth/me` 404 requests:

```json
{
  "type": "accountToken",
  "token": "<jwt>",
  "apiBaseUrl": "https://api.mikdash.app",
  "user": { "name": "Explorer", "email": "user@example.com" }
}
```

### `openModal` & `toast`
```json
{ "type": "openModal", "name": "search" }
{ "type": "openModal", "name": "account", "tab": "views" }
{ "type": "openModal", "name": "listenIn" }
{ "type": "openModal", "name": "passport" }
{ "type": "toast", "message": "Loaded Bayis Sheni Engine Pack" }
```

## 6. Desktop Pass-Through & VR Study Tablet Setup

- **Desktop `WebBrowserWidget`:**
  - Enable `bSupportsTransparency = true` on `SWebBrowser` / `UWebBrowser`.
  - Load `http://127.0.0.1:<ephemeral-port>/index.html` from the local `FHttpServerModule` router.
  - Listen for `pointerOverUi`: when `over === false`, set widget visibility to `SelfHitTestInvisible` (or route viewport mouse look/scroll directly to the player controller); when `over === true`, route pointer/keyboard input to the browser widget.
- **VR 3D Study Tablet (`UWidgetComponent`):**
  - Load `http://127.0.0.1:<ephemeral-port>/index.html?ueMode=vr` at `1280×800` or `1024×768` draw size on a world-space `UWidgetComponent` attached to the off-hand motion controller or floating study lectern, with `UWidgetInteractionComponent` on the dominant hand.
  - All VR laser-pointer controls enforce `>= 52×52 px` targets, high-contrast dark-gold surfaces, zero `backdrop-filter` blur-over-transparency artifacts, and zero pixel overlap across Film, Avodah, Story Theater (+ Commentary), Listen In, Classroom, Drawers, and the VR quick-controls dock.
