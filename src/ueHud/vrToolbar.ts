/**
 * VR 3D Study Tablet quick-controls dock, VR status strip, and Ruler Measurement pill
 * for the UE5 HUD bundle (`src/ueHud/`).
 *
 * - Full 6-language localization (`en`, `he`, `yi`, `fr`, `ru`, `es`).
 * - 100% pure Hebrew & Yiddish (zero Latin `[A-Za-z]` characters).
 * - ZERO `innerHTML` anywhere (H3): every element is created via DOM APIs (`createElement` /
 *   `createElementNS`) and updated in-place so keyboard/VR focus is never lost across `vrState`
 *   updates (M2).
 * - Concise ES/RU wrist-tablet labels prevent truncation at `1024×768` (L2).
 */
import type { Lang } from '../data/i18n';
import { isRtlLang } from '../data/i18n';
import { AMAH_STANDARDS, type AmahStandardId } from '../data/units';
import type {
  UeKedushahZoneSync,
  UeRulerMeasurementEvent,
  UeVrCommandAction,
  UeVrSnapAngle,
  UeVrState,
} from './bridge';

interface VrCopy {
  readonly dockLabel: string;
  readonly locomotion: string;
  readonly teleport: string;
  readonly smoothMove: string;
  readonly snapTurn: string;
  readonly snapSmooth: string;
  readonly heightMode: string;
  readonly standing: string;
  readonly seated: string;
  readonly comfortVignette: string;
  readonly on: string;
  readonly off: string;
  readonly recenter: string;
  readonly hideTablet: string;
  readonly showTablet: string;
  readonly tabletTitle: string;
  readonly rulerLabel: string;
  readonly rulerPrompt: string;
  readonly rulerClose: string;
  readonly amosUnit: string;
  readonly metersUnit: string;
  readonly fpsLabel: string;
}

const VR_COPY: Readonly<Record<Lang, VrCopy>> = {
  en: {
    dockLabel: 'VR comfort and locomotion controls',
    locomotion: 'Movement',
    teleport: 'Teleport',
    smoothMove: 'Smooth',
    snapTurn: 'Turn',
    snapSmooth: 'Smooth',
    heightMode: 'Height',
    standing: 'Standing',
    seated: 'Seated',
    comfortVignette: 'Vignette',
    on: 'On',
    off: 'Off',
    recenter: 'Recenter',
    hideTablet: 'Wrist Tablet',
    showTablet: 'Show Tablet',
    tabletTitle: 'Study Tablet',
    rulerLabel: 'Distance measurement',
    rulerPrompt: 'Pick two points in the 3D scene to measure',
    rulerClose: 'Close ruler',
    amosUnit: 'amos',
    metersUnit: 'm',
    fpsLabel: 'FPS',
  },
  he: {
    dockLabel: 'פקדי תנועה ונוחות במציאות מדומה',
    locomotion: 'תנועה',
    teleport: 'העתקה',
    smoothMove: 'רציפה',
    snapTurn: 'סיבוב',
    snapSmooth: 'רציף',
    heightMode: 'גובה',
    standing: 'עמידה',
    seated: 'ישיבה',
    comfortVignette: 'נוחות ראייה',
    on: 'פעיל',
    off: 'כבוי',
    recenter: 'מרכוז מבט',
    hideTablet: 'לוח פרק יד',
    showTablet: 'הצג לוח',
    tabletTitle: 'לוח לימוד',
    rulerLabel: 'מדידת מרחק',
    rulerPrompt: 'בחרו שתי נקודות במרחב למדידה',
    rulerClose: 'סגירת סרגל המדידה',
    amosUnit: 'אמות',
    metersUnit: 'מ׳',
    fpsLabel: 'פריימים לשנייה',
  },
  yi: {
    dockLabel: 'באַוועגונג און באַקוועמלעכקייט פֿאַרן לערן־טאַבלעט',
    locomotion: 'באַוועגונג',
    teleport: 'אַריבערשפּרונג',
    smoothMove: 'גלאַטע גאַנג',
    snapTurn: 'דרייען',
    snapSmooth: 'גלאַט',
    heightMode: 'הייך',
    standing: 'שטייענדיק',
    seated: 'זיצנדיק',
    comfortVignette: 'באַקוועמלעכקייט',
    on: 'אָן',
    off: 'אויס',
    recenter: 'צענטרירן בליק',
    hideTablet: 'האַנט־טאַבלעט',
    showTablet: 'ווײַזן טאַבלעט',
    tabletTitle: 'לערן־טאַבלעט',
    rulerLabel: 'מדידה פֿון מהלך',
    rulerPrompt: 'קלייַבט אויס צוויי פּונקטן צו מעסטן',
    rulerClose: 'פֿאַרמאַכן דעם מעסט־סרגל',
    amosUnit: 'אַמות',
    metersUnit: 'מ׳',
    fpsLabel: 'בילדער פּער סעקונדע',
  },
  fr: {
    dockLabel: 'Commandes de confort et de déplacement VR',
    locomotion: 'Déplacement',
    teleport: 'Téléport',
    smoothMove: 'Continu',
    snapTurn: 'Rotation',
    snapSmooth: 'Libre',
    heightMode: 'Hauteur',
    standing: 'Debout',
    seated: 'Assis',
    comfortVignette: 'Vignette',
    on: 'Actif',
    off: 'Inactif',
    recenter: 'Recentrer',
    hideTablet: 'Tablette',
    showTablet: 'Tablette',
    tabletTitle: 'Tablette d’étude',
    rulerLabel: 'Mesure de distance',
    rulerPrompt: 'Sélectionnez deux points dans la scène 3D',
    rulerClose: 'Fermer la règle',
    amosUnit: 'coudées',
    metersUnit: 'm',
    fpsLabel: 'IPS',
  },
  ru: {
    dockLabel: 'Управление движением и комфортом VR',
    locomotion: 'Движение',
    teleport: 'Телепорт',
    smoothMove: 'Плавно',
    snapTurn: 'Поворот',
    snapSmooth: 'Плавно',
    heightMode: 'Высота',
    standing: 'Стоя',
    seated: 'Сидя',
    comfortVignette: 'Виньетка',
    on: 'Вкл',
    off: 'Выкл',
    recenter: 'Центр',
    hideTablet: 'Планшет',
    showTablet: 'Планшет',
    tabletTitle: 'Учебный планшет',
    rulerLabel: 'Измерение расстояния',
    rulerPrompt: 'Выберите две точки в 3D-сцене',
    rulerClose: 'Закрыть линейку',
    amosUnit: 'амот',
    metersUnit: 'м',
    fpsLabel: 'кадр/с',
  },
  es: {
    dockLabel: 'Controles de movimiento y confort VR',
    locomotion: 'Movimiento',
    teleport: 'Teletrans.',
    smoothMove: 'Fluido',
    snapTurn: 'Giro',
    snapSmooth: 'Fluido',
    heightMode: 'Altura',
    standing: 'De pie',
    seated: 'Sentado',
    comfortVignette: 'Viñeta',
    on: 'Sí',
    off: 'No',
    recenter: 'Centrar',
    hideTablet: 'Tableta',
    showTablet: 'Tableta',
    tabletTitle: 'Tableta de estudio',
    rulerLabel: 'Medición de distancia',
    rulerPrompt: 'Elige dos puntos en la escena 3D',
    rulerClose: 'Cerrar regla',
    amosUnit: 'codos',
    metersUnit: 'm',
    fpsLabel: 'FPS',
  },
};

const NEXT_SNAP: Readonly<Record<UeVrSnapAngle, UeVrSnapAngle>> = {
  30: 45,
  45: 0,
  0: 30,
};

const SVG_NS = 'http://www.w3.org/2000/svg';

type SvgShape =
  | readonly ['path', string]
  | readonly ['circle', number, number, number, boolean?]
  | readonly ['rect', number, number, number, number, number];

function createSvgIcon(shapes: readonly SvgShape[]): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.65');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const shape of shapes) {
    if (shape[0] === 'path') {
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', shape[1]);
      svg.appendChild(p);
    } else if (shape[0] === 'circle') {
      const c = document.createElementNS(SVG_NS, 'circle');
      c.setAttribute('cx', String(shape[1]));
      c.setAttribute('cy', String(shape[2]));
      c.setAttribute('r', String(shape[3]));
      if (shape[4]) c.setAttribute('fill', 'currentColor');
      svg.appendChild(c);
    } else {
      const r = document.createElementNS(SVG_NS, 'rect');
      r.setAttribute('x', String(shape[1]));
      r.setAttribute('y', String(shape[2]));
      r.setAttribute('width', String(shape[3]));
      r.setAttribute('height', String(shape[4]));
      r.setAttribute('rx', String(shape[5]));
      svg.appendChild(r);
    }
  }
  return svg;
}

const ICON_SHAPES: Readonly<Record<'teleport' | 'turn' | 'height' | 'vignette' | 'recenter' | 'tablet' | 'close', readonly SvgShape[]>> = {
  teleport: [['path', 'M4 15c2-5.5 6-8.5 11.5-8.5'], ['path', 'M12.5 3.5 16 6.5l-3.5 3'], ['circle', 5, 15.5, 2]],
  turn: [['path', 'M4.5 9.5a5.5 5.5 0 1 1 1.6 3.9'], ['path', 'M4.5 5.5v4h4']],
  height: [['path', 'M10 3v14M7 6l3-3 3 3M7 14l3 3 3-3']],
  vignette: [['rect', 3, 4, 14, 12, 3], ['circle', 10, 10, 3.2]],
  recenter: [['circle', 10, 10, 6], ['circle', 10, 10, 1.5, true], ['path', 'M10 2v2.5M10 15.5V18M2 10h2.5M15.5 10H18']],
  tablet: [['rect', 4, 3, 12, 14, 2], ['path', 'M8.5 14h3']],
  close: [['path', 'm5 5 10 10M15 5 5 15']],
};

export interface UeOverlayCallbacks {
  onVrCommand(action: UeVrCommandAction, value?: string | number | boolean): void;
  onCloseRuler(): void;
}

export interface UeOverlayController {
  readonly dockElement: HTMLElement;
  readonly rulerElement: HTMLElement;
  readonly statusElement: HTMLElement;
  setLanguage(lang: Lang): void;
  setVrMode(vrMode: boolean): void;
  syncVrState(state: UeVrState): void;
  syncTelemetry(info: {
    readonly eraTitle: string;
    readonly amahStandard: AmahStandardId;
    readonly zone?: UeKedushahZoneSync | null;
    readonly fps?: number | null;
    readonly packVersion?: string | null;
    readonly headsetName?: string;
  }): void;
  setRuler(active: boolean, measurement?: UeRulerMeasurementEvent | null): void;
  dispose(): void;
}

interface DockButtonRefs {
  readonly button: HTMLButtonElement;
  readonly small?: HTMLElement;
  readonly strong: HTMLElement;
  readonly ltrSpan?: HTMLSpanElement;
}

function makeDockButton(
  action: UeVrCommandAction,
  iconKey: keyof typeof ICON_SHAPES,
  opts: { withSmall?: boolean; accent?: boolean; withLtrValue?: boolean } = {},
): DockButtonRefs {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = opts.accent ? 'ue-vr-btn ue-vr-btn-accent' : 'ue-vr-btn';
  button.dataset.vrAction = action;
  button.appendChild(createSvgIcon(ICON_SHAPES[iconKey]));

  const textWrap = document.createElement('span');
  textWrap.className = 'ue-vr-btn-text';

  let small: HTMLElement | undefined;
  if (opts.withSmall) {
    small = document.createElement('small');
    textWrap.appendChild(small);
  }
  const strong = document.createElement('strong');
  let ltrSpan: HTMLSpanElement | undefined;
  if (opts.withLtrValue) {
    ltrSpan = document.createElement('span');
    ltrSpan.dir = 'ltr';
    strong.appendChild(ltrSpan);
  }
  textWrap.appendChild(strong);
  button.appendChild(textWrap);
  return { button, small, strong, ltrSpan };
}

export function createUeOverlays(
  root: HTMLElement,
  initialLang: Lang,
  initialVrMode: boolean,
  initialVrState: UeVrState,
  callbacks: UeOverlayCallbacks,
): UeOverlayController {
  let lang: Lang = initialLang;
  let vrMode = initialVrMode;
  let vrState: UeVrState = { ...initialVrState };
  let rulerActive = false;
  let rulerData: UeRulerMeasurementEvent | null = null;
  let telemetry = {
    eraTitle: '',
    amahStandard: 'rav_chaim_naeh' as AmahStandardId,
    zone: null as UeKedushahZoneSync | null,
    fps: null as number | null,
    packVersion: null as string | null,
    headsetName: initialVrState.headsetName,
  };

  // --- VR Quick-Controls Dock (persistent DOM nodes; updated in-place to keep focus!) ---
  const dock = document.createElement('nav');
  dock.className = 'ue-vr-dock hud-panel';
  dock.dataset.ueInteractive = '1';
  dock.hidden = !vrMode;

  const dockGroup = document.createElement('div');
  dockGroup.className = 'ue-vr-dock-group';
  dockGroup.setAttribute('role', 'group');

  const btnLoco = makeDockButton('locomotion', 'teleport', { withSmall: true });
  const btnSnap = makeDockButton('snapTurn', 'turn', { withSmall: true, withLtrValue: true });
  const btnHeight = makeDockButton('heightMode', 'height', { withSmall: true });
  const btnVignette = makeDockButton('comfortVignette', 'vignette', { withSmall: true });
  const btnRecenter = makeDockButton('recenter', 'recenter');
  const btnTablet = makeDockButton('toggleTablet', 'tablet', { accent: true });

  dockGroup.append(
    btnLoco.button,
    btnSnap.button,
    btnHeight.button,
    btnVignette.button,
    btnRecenter.button,
    btnTablet.button,
  );
  dock.appendChild(dockGroup);

  // --- VR Status Strip ---
  const status = document.createElement('div');
  status.className = 'ue-vr-status-pill';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.hidden = !vrMode;

  // --- Ruler Measurement Pill (persistent DOM nodes; zero innerHTML!) ---
  const ruler = document.createElement('div');
  ruler.className = 'ue-ruler-pill hud-panel';
  ruler.dataset.ueInteractive = '1';
  ruler.setAttribute('role', 'status');
  ruler.setAttribute('aria-live', 'polite');
  ruler.hidden = true;

  const rulerBody = document.createElement('span');
  rulerBody.className = 'ue-ruler-body';
  const rulerPromptEl = document.createElement('span');
  rulerPromptEl.className = 'ue-ruler-prompt';
  const rulerValueEl = document.createElement('strong');
  rulerValueEl.className = 'ue-ruler-value';
  const rulerAmosNum = document.createElement('span');
  rulerAmosNum.dir = 'ltr';
  const rulerAmosUnit = document.createTextNode('');
  const rulerMidDot = document.createTextNode(' · ');
  const rulerMetersNum = document.createElement('span');
  rulerMetersNum.dir = 'ltr';
  const rulerMetersUnit = document.createTextNode('');
  rulerValueEl.append(rulerAmosNum, rulerAmosUnit, rulerMidDot, rulerMetersNum, rulerMetersUnit);
  const rulerNoteEl = document.createElement('span');
  rulerNoteEl.className = 'ue-ruler-note';
  rulerBody.append(rulerPromptEl, rulerValueEl, rulerNoteEl);

  const rulerCloseBtn = document.createElement('button');
  rulerCloseBtn.type = 'button';
  rulerCloseBtn.className = 'ue-ruler-close';
  rulerCloseBtn.dataset.rulerClose = '1';
  rulerCloseBtn.appendChild(createSvgIcon(ICON_SHAPES.close));

  ruler.append(rulerBody, rulerCloseBtn);
  root.append(status, ruler, dock);

  const updateDock = (): void => {
    const copy = VR_COPY[lang];
    const rtl = isRtlLang(lang);
    dock.lang = lang;
    dock.dir = rtl ? 'rtl' : 'ltr';
    dock.hidden = !vrMode;
    dock.setAttribute('aria-label', copy.dockLabel);
    dockGroup.setAttribute('aria-label', copy.dockLabel);

    const locoValue = vrState.locomotion === 'teleport' ? copy.teleport : copy.smoothMove;
    btnLoco.button.setAttribute('aria-pressed', String(vrState.locomotion === 'teleport'));
    btnLoco.button.title = `${copy.locomotion}: ${locoValue}`;
    if (btnLoco.small) btnLoco.small.textContent = copy.locomotion;
    btnLoco.strong.textContent = locoValue;

    btnSnap.button.setAttribute('aria-pressed', String(vrState.snapAngle !== 0));
    btnSnap.button.title = copy.snapTurn;
    if (btnSnap.small) btnSnap.small.textContent = copy.snapTurn;
    if (vrState.snapAngle === 0) {
      btnSnap.strong.textContent = copy.snapSmooth;
    } else if (btnSnap.ltrSpan) {
      btnSnap.ltrSpan.textContent = `${vrState.snapAngle}°`;
      if (btnSnap.ltrSpan.parentElement !== btnSnap.strong) {
        btnSnap.strong.replaceChildren(btnSnap.ltrSpan);
      }
    }

    const heightValue = vrState.heightMode === 'seated' ? copy.seated : copy.standing;
    btnHeight.button.setAttribute('aria-pressed', String(vrState.heightMode === 'seated'));
    btnHeight.button.title = `${copy.heightMode}: ${heightValue}`;
    if (btnHeight.small) btnHeight.small.textContent = copy.heightMode;
    btnHeight.strong.textContent = heightValue;

    const vigValue = vrState.comfortVignette ? copy.on : copy.off;
    btnVignette.button.setAttribute('aria-pressed', String(vrState.comfortVignette));
    btnVignette.button.title = `${copy.comfortVignette}: ${vigValue}`;
    if (btnVignette.small) btnVignette.small.textContent = copy.comfortVignette;
    btnVignette.strong.textContent = vigValue;

    btnRecenter.button.title = copy.recenter;
    btnRecenter.strong.textContent = copy.recenter;

    const tabletLabel = vrState.tabletVisible ? copy.hideTablet : copy.showTablet;
    btnTablet.button.setAttribute('aria-pressed', String(vrState.tabletVisible));
    btnTablet.button.title = tabletLabel;
    btnTablet.strong.textContent = tabletLabel;
  };

  const updateStatus = (): void => {
    const copy = VR_COPY[lang];
    const rtl = isRtlLang(lang);
    status.lang = lang;
    status.dir = rtl ? 'rtl' : 'ltr';
    status.hidden = !vrMode;
    if (!vrMode) return;
    const zoneText = telemetry.zone
      ? (rtl ? (telemetry.zone.nameHe || telemetry.zone.nameEn || telemetry.zone.id) : (telemetry.zone.nameEn || telemetry.zone.id))
      : '';
    const bits: string[] = [copy.tabletTitle];
    if (telemetry.eraTitle) bits.push(telemetry.eraTitle);
    if (zoneText) bits.push(zoneText);
    if (typeof telemetry.fps === 'number' && Number.isFinite(telemetry.fps) && telemetry.fps > 0) {
      bits.push(`${Math.round(telemetry.fps)} ${copy.fpsLabel}`);
    }
    if (!rtl && telemetry.headsetName) bits.push(telemetry.headsetName);
    status.textContent = bits.join(' · ');
  };

  const updateRuler = (): void => {
    const copy = VR_COPY[lang];
    const rtl = isRtlLang(lang);
    ruler.lang = lang;
    ruler.dir = rtl ? 'rtl' : 'ltr';
    ruler.hidden = !rulerActive;
    rulerBody.setAttribute('aria-label', copy.rulerLabel);
    rulerCloseBtn.setAttribute('aria-label', copy.rulerClose);
    rulerCloseBtn.title = copy.rulerClose;
    if (!rulerActive) return;

    const amahMeters = AMAH_STANDARDS[telemetry.amahStandard].meters;
    const hasValue = Boolean(
      rulerData && (typeof rulerData.meters === 'number' || typeof rulerData.amos === 'number' || rulerData.label),
    );
    rulerPromptEl.hidden = hasValue;
    rulerValueEl.hidden = !hasValue;
    rulerNoteEl.hidden = !hasValue || !rulerData?.label;

    if (!hasValue) {
      rulerPromptEl.textContent = copy.rulerPrompt;
      return;
    }

    const meters = typeof rulerData!.meters === 'number'
      ? rulerData!.meters
      : (typeof rulerData!.amos === 'number' ? rulerData!.amos * amahMeters : 0);
    const amos = typeof rulerData!.amos === 'number'
      ? rulerData!.amos
      : meters / amahMeters;
    rulerAmosNum.textContent = amos.toFixed(2);
    rulerAmosUnit.nodeValue = ` ${copy.amosUnit}`;
    rulerMetersNum.textContent = meters.toFixed(2);
    rulerMetersUnit.nodeValue = ` ${copy.metersUnit}`;
    rulerNoteEl.textContent = rulerData?.label ?? '';
  };

  const onDockClick = (event: Event): void => {
    const btn = (event.target as Element | null)?.closest<HTMLButtonElement>('[data-vr-action]');
    if (!btn) return;
    const action = btn.dataset.vrAction as UeVrCommandAction;
    if (action === 'locomotion') {
      const next = vrState.locomotion === 'teleport' ? 'smooth' : 'teleport';
      vrState = { ...vrState, locomotion: next };
      updateDock();
      callbacks.onVrCommand('locomotion', next);
    } else if (action === 'snapTurn') {
      const next = NEXT_SNAP[vrState.snapAngle];
      vrState = { ...vrState, snapAngle: next };
      updateDock();
      callbacks.onVrCommand('snapTurn', next);
    } else if (action === 'heightMode') {
      const next = vrState.heightMode === 'standing' ? 'seated' : 'standing';
      vrState = { ...vrState, heightMode: next };
      updateDock();
      callbacks.onVrCommand('heightMode', next);
    } else if (action === 'comfortVignette') {
      const next = !vrState.comfortVignette;
      vrState = { ...vrState, comfortVignette: next };
      updateDock();
      callbacks.onVrCommand('comfortVignette', next);
    } else if (action === 'recenter') {
      callbacks.onVrCommand('recenter', true);
    } else if (action === 'toggleTablet') {
      const next = !vrState.tabletVisible;
      vrState = { ...vrState, tabletVisible: next };
      updateDock();
      callbacks.onVrCommand('toggleTablet', next);
    }
  };

  const onRulerClick = (event: Event): void => {
    if ((event.target as Element | null)?.closest('[data-ruler-close]')) {
      rulerActive = false;
      rulerData = null;
      updateRuler();
      callbacks.onCloseRuler();
    }
  };

  dock.addEventListener('click', onDockClick);
  ruler.addEventListener('click', onRulerClick);

  updateDock();
  updateStatus();
  updateRuler();

  return {
    dockElement: dock,
    rulerElement: ruler,
    statusElement: status,
    setLanguage(next) {
      lang = next;
      updateDock();
      updateStatus();
      updateRuler();
    },
    setVrMode(next) {
      vrMode = next;
      updateDock();
      updateStatus();
    },
    syncVrState(next) {
      vrState = { ...next };
      updateDock();
      updateStatus();
    },
    syncTelemetry(info) {
      telemetry = {
        eraTitle: info.eraTitle,
        amahStandard: info.amahStandard,
        zone: info.zone ?? null,
        fps: info.fps ?? null,
        packVersion: info.packVersion ?? null,
        headsetName: info.headsetName ?? vrState.headsetName,
      };
      updateStatus();
      if (rulerActive) updateRuler();
    },
    setRuler(active, measurement) {
      rulerActive = active;
      if (measurement !== undefined) rulerData = measurement;
      if (!active) rulerData = null;
      updateRuler();
    },
    dispose() {
      dock.removeEventListener('click', onDockClick);
      ruler.removeEventListener('click', onRulerClick);
      dock.remove();
      ruler.remove();
      status.remove();
    },
  };
}
