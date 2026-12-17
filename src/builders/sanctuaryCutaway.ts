/**
 * Lazy-loaded Sanctuary Cutaway & Architectural Schematic controller.
 *
 * When toggled on:
 *  1. Lifts/hides meshes tagged `userData.sanctuaryRoof === true` in the active sanctuary.
 *  2. Displays a lightweight (3 draw-call, zero PointLight) animated golden Z-path tracing
 *     the Kohen Gadol's Mishnah Yoma 5:1 route through the 1-amah Amah Traksin corridor
 *     (south outer opening -> north along the corridor -> north inner opening -> Even HaShtiyah).
 *  3. Mounts a compact bilingual (EN / pure Hebrew RTL) architectural schematic card with:
 *     - Plan view comparing Single Veil (Josephus) vs. Two Offset Curtains (Yoma 5:1)
 *     - Interactive 4 Yom Kippur Entries tracker (click any entry to jump directly to its stage)
 *     - 14 m Huldah Gates subterranean tunnel cross-section beneath the Royal Stoa.
 */
import * as THREE from 'three';
import { AMAH } from '../data/dimensions';
import type { Vec3 } from '../data/dimensions';
import type { TempleEraId } from '../data/eras';
import type { Lang } from '../data/i18n';

export type CutawayTab = 'traksin' | 'entries' | 'huldah';

export interface SanctuaryCutawayCallbacks {
  onJumpYomKippurStage(stageId: string): void;
  onClose(): void;
}

export interface SanctuaryCutawayController {
  readonly group: THREE.Group;
  setActive(on: boolean, era: TempleEraId, roots: readonly THREE.Object3D[]): void;
  setEra(era: TempleEraId, roots: readonly THREE.Object3D[]): void;
  setLanguage(lang: Lang): void;
  getCutawayCamera(era: TempleEraId): { pos: Vec3; target: Vec3; fov: number };
  update(elapsed: number): void;
  dispose(): void;
}

interface EraCutawayGeom {
  floorAmos: number;
  outerX: number;
  innerX: number;
  southZ: number;
  northZ: number;
  stoneX: number;
  entryX: number;
}

function eraGeom(era: TempleEraId): EraCutawayGeom {
  if (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') {
    return {
      floorAmos: 22.08,
      outerX: -113.05,
      innerX: -113.95,
      southZ: 7.7,
      northZ: -7.7,
      stoneX: -124,
      entryX: -102,
    };
  }
  if (era === 'bayis_rishon') {
    return {
      floorAmos: 9.0,
      outerX: -113.0,
      innerX: -113.5,
      southZ: 6.5,
      northZ: -6.5,
      stoneX: -124,
      entryX: -102,
    };
  }
  if (era === 'mishkan' || era === 'shiloh') {
    return {
      floorAmos: 0.1,
      outerX: -20.0,
      innerX: -20.4,
      southZ: 3.4,
      northZ: -3.4,
      stoneX: -25.0,
      entryX: -13.0,
    };
  }
  // Bayis Shlishi
  return {
    floorAmos: 9.0,
    outerX: -113.05,
    innerX: -113.95,
    southZ: 7.7,
    northZ: -7.7,
    stoneX: -124,
    entryX: -102,
  };
}

const ENTRIES: readonly {
  stageId: string;
  num: string;
  enTitle: string;
  enSub: string;
  heTitle: string;
  heSub: string;
}[] = [
  {
    stageId: 'inner_ketores',
    num: '1 / 4',
    enTitle: 'Entry 1 · Ketores & Glowing Coals',
    enSub: 'Carries pan of coals & ladle of incense; places pan on Even HaShtiyah (Yoma 5:1)',
    heTitle: 'כניסה ראשונה · קטורת וגחלים',
    heSub: 'נכנס עם מחתה וכף ומניח את המחתה על אבן השתייה (יומא ה, א)',
  },
  {
    stageId: 'short_prayer',
    num: '★',
    enTitle: 'Outside · Tefillah Ketzarah',
    enSub: 'Brief prayer in outer Heichal so the nation will not fear he died inside (Yoma 5:1, 53b)',
    heTitle: 'בהיכל · תפילה קצרה',
    heSub: 'מתפלל תפילה קצרה בבית החיצון שלא להבעית את ישראל (יומא ה, א)',
  },
  {
    stageId: 'hazaos_par',
    num: '2 / 4',
    enTitle: 'Entry 2 · Bull’s Blood Sprinkling',
    enSub: 'One sprinkling upward and seven downward toward Even HaShtiyah (Yoma 5:3)',
    heTitle: 'כניסה שנייה · הזאות מדם הפר',
    heSub: 'אחת למעלה ושבע למטה כנגד אבן השתייה (יומא ה, ג)',
  },
  {
    stageId: 'hazaos_sair',
    num: '3 / 4',
    enTitle: 'Entry 3 · Goat’s Blood Sprinkling',
    enSub: 'Same 1 + 7 pattern inside the Devir, then on the Paroches and Golden Altar (Yoma 5:4)',
    heTitle: 'כניסה שלישית · הזאות מדם השעיר',
    heSub: 'אחת למעלה ושבע למטה בדביר, ואחר כך על הפרוכת ומזבח הזהב (יומא ה, ד)',
  },
  {
    stageId: 'retrieve_vessels',
    num: '4 / 4',
    enTitle: 'Entry 4 · Retrieving Kaf & Machtah',
    enSub: 'Final entry in white linen after evening offerings to remove ladle and pan (Yoma 7:4)',
    heTitle: 'כניסה רביעית · הוצאת כף ומחתה',
    heSub: 'כניסה אחרונה בבגדי לבן להוצאת הכף והמחתה (יומא ז, ד)',
  },
];

function svgAmahTraksin(lang: Lang): string {
  const isHe = lang === 'he';
  return `<svg class="cutaway-svg" viewBox="0 0 420 184" role="img" aria-label="${isHe ? 'תרשים אמה טרקסין מול פרוכת אחת' : 'Amah Traksin plan comparison'}">
    <defs>
      <marker id="tbGoldArr" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto">
        <path d="M0,1 L7,4 L0,7 Z" fill="#f3c96b"/>
      </marker>
    </defs>
    <!-- Left panel: Josephus Single Veil -->
    <rect x="6" y="8" width="178" height="168" rx="8" fill="rgba(22,19,16,0.75)" stroke="rgba(214,179,106,0.28)"/>
    <text x="95" y="25" text-anchor="middle" fill="#e8d7b2" font-size="10.5" font-weight="600">${isHe ? 'פרוכת אחת (יוספוס)' : 'Single Veil (Josephus)'}</text>
    <rect x="20" y="38" width="150" height="114" fill="rgba(214,179,106,0.08)" stroke="#9a835a" stroke-width="1.5"/>
    <line x1="95" y1="38" x2="95" y2="152" stroke="#5378b5" stroke-width="3.5" stroke-dasharray="6 3"/>
    <circle cx="52" cy="95" r="7" fill="rgba(228,195,120,0.35)" stroke="#f3c96b" stroke-width="1.2"/>
    <text x="52" y="114" text-anchor="middle" fill="#e6dac2" font-size="10">${isHe ? 'קודש הקודשים' : 'Holy of Holies'}</text>
    <text x="135" y="98" text-anchor="middle" fill="#e6dac2" font-size="10">${isHe ? 'היכל' : 'Heichal'}</text>
    <text x="95" y="168" text-anchor="middle" fill="#c9bca4" font-size="9.5">${isHe ? 'מחיצה אחת (מלחמות ה, ה)' : 'Single curtain (War 5.5.5)'}</text>

    <!-- Right panel: Mishnah Yoma 5:1 Two Offset Curtains -->
    <rect x="194" y="8" width="220" height="168" rx="8" fill="rgba(28,22,15,0.88)" stroke="rgba(243,201,107,0.55)"/>
    <text x="304" y="25" text-anchor="middle" fill="#f3c96b" font-size="9.6" font-weight="600">${isHe ? 'אמה טרקסין · שתי פרוכות (יומא ה, א)' : 'Amah Traksin · 2 Curtains (Yoma 5:1)'}</text>
    <rect x="208" y="38" width="192" height="114" fill="rgba(243,201,107,0.09)" stroke="#c7a562" stroke-width="1.5"/>
    <!-- 1-amah corridor shading -->
    <rect x="292" y="39" width="24" height="112" fill="rgba(243,201,107,0.14)"/>
    <!-- Inner (West) Paroches: open at North (top) -->
    <line x1="292" y1="68" x2="292" y2="152" stroke="#4f74b3" stroke-width="4"/>
    <circle cx="292" cy="68" r="3.2" fill="#f3c96b"/>
    <!-- Outer (East) Paroches: open at South (bottom) -->
    <line x1="316" y1="38" x2="316" y2="122" stroke="#8e3b46" stroke-width="4"/>
    <circle cx="316" cy="122" r="3.2" fill="#f3c96b"/>
    <!-- Even HaShtiyah (3 etzbaos / 6 cm) -->
    <rect x="236" y="84" width="20" height="22" rx="4" fill="rgba(220,204,175,0.42)" stroke="#f3c96b" stroke-width="1.3"/>
    <!-- Glowing Z-Path -->
    <path d="M 384 95 L 334 136 L 304 136 L 304 54 L 274 54 L 258 88" fill="none" stroke="#f3c96b" stroke-width="2.2" stroke-dasharray="5 3" marker-end="url(#tbGoldArr)"/>
    <text x="246" y="121" text-anchor="middle" fill="#f0e4cc" font-size="9.5">${isHe ? 'אבן השתייה (6 ס״מ)' : 'Even HaShtiyah (6 cm)'}</text>
    <text x="364" y="68" text-anchor="middle" fill="#e6dac2" font-size="10">${isHe ? 'היכל' : 'Heichal'}</text>
    <text x="304" y="168" text-anchor="middle" fill="#f3c96b" font-size="9.5">${isHe ? 'דרום ← אמה (48 ס״מ) ← צפון' : 'South → 1 amah (48 cm) → North'}</text>
  </svg>`;
}

function svgHuldahSection(lang: Lang): string {
  const isHe = lang === 'he';
  return `<svg class="cutaway-svg" viewBox="0 0 420 184" role="img" aria-label="${isHe ? 'חתך מנהרות שערי חולדה בעומק 14 מטר' : '14 m Huldah Gates tunnel cross-section'}">
    <defs>
      <marker id="tbClimbArr" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto">
        <path d="M0,1 L7,4 L0,7 Z" fill="#f3c96b"/>
      </marker>
    </defs>
    <rect x="6" y="8" width="408" height="168" rx="8" fill="rgba(22,19,16,0.82)" stroke="rgba(214,179,106,0.35)"/>
    <text x="210" y="25" text-anchor="middle" fill="#f3c96b" font-size="10.5" font-weight="600">${isHe ? 'חתך שערי חולדה · עלייה של 14 מ׳ תחת הסטיו המלכותי' : 'Huldah Gates Tunnel Section · 14 m Climb Beneath the Royal Stoa'}</text>
    <!-- Royal Stoa columns on top of Southern Wall -->
    <rect x="132" y="38" width="128" height="22" fill="rgba(214,179,106,0.18)" stroke="#c7a562" stroke-width="1.2"/>
    <line x1="150" y1="38" x2="150" y2="60" stroke="#c7a562" stroke-width="2"/>
    <line x1="176" y1="38" x2="176" y2="60" stroke="#c7a562" stroke-width="2"/>
    <line x1="202" y1="38" x2="202" y2="60" stroke="#c7a562" stroke-width="2"/>
    <line x1="228" y1="38" x2="228" y2="60" stroke="#c7a562" stroke-width="2"/>
    <text x="196" y="53" text-anchor="middle" fill="#f5e9ce" font-size="10">${isHe ? 'הסטיו המלכותי' : 'Royal Stoa'}</text>
    <!-- Herodian retaining platform fill -->
    <path d="M 132 60 L 398 60 L 398 152 L 132 152 Z" fill="rgba(166,143,108,0.22)" stroke="#9a835a" stroke-width="1.3"/>
    <!-- Vaulted ascending subterranean tunnel carved through platform -->
    <path d="M 132 132 L 265 110 L 330 60 L 352 60 L 278 128 L 132 148 Z" fill="rgba(18,14,10,0.92)" stroke="#f3c96b" stroke-width="1.3"/>
    <!-- Pilgrim climb arrow -->
    <path d="M 105 142 L 148 139 L 268 119 L 336 67" fill="none" stroke="#f3c96b" stroke-width="2.1" stroke-dasharray="5 3" marker-end="url(#tbClimbArr)"/>
    <!-- Southern Steps + Stepped Mikvaos at left -->
    <path d="M 22 152 L 56 152 L 56 144 L 84 144 L 84 136 L 132 136 L 132 152 Z" fill="rgba(185,165,130,0.34)" stroke="#b39a70"/>
    <rect x="28" y="143" width="22" height="9" fill="rgba(78,150,185,0.55)" stroke="#7cc2e0" stroke-width="1"/>
    <!-- Dimension callout: 14 m rise -->
    <line x1="366" y1="60" x2="366" y2="146" stroke="#d8c8a8" stroke-width="1" stroke-dasharray="2 2"/>
    <text x="384" y="106" text-anchor="middle" fill="#f3c96b" font-size="10.5" font-weight="600">${isHe ? '14 מ׳' : '14 m'}</text>
    <text x="58" y="128" text-anchor="middle" fill="#e6dac2" font-size="9.5">${isHe ? 'מקוואות ומעלות' : 'Mikva’os & Steps'}</text>
    <text x="218" y="142" text-anchor="middle" fill="#f0e4cc" font-size="9.5">${isHe ? 'מנהרה מקומרת' : 'Vaulted Tunnel'}</text>
    <text x="338" y="53" text-anchor="middle" fill="#f0e4cc" font-size="10">${isHe ? 'רחבת הר הבית' : 'Temple Plaza'}</text>
    <text x="210" y="169" text-anchor="middle" fill="#c9bca4" font-size="9.5">${isHe ? 'מקוואות ← שער חולדה ← עלייה 14 מ׳ ← רחבת הר הבית' : 'Mikva’os → Huldah Gate → 14 m Tunnel → Temple Plaza'}</text>
  </svg>`;
}

export function createSanctuaryCutaway(
  uiContainer: HTMLElement,
  callbacks: SanctuaryCutawayCallbacks,
): SanctuaryCutawayController {
  const group = new THREE.Group();
  group.name = 'sanctuary-cutaway-path';
  group.visible = false;

  const pathMat = new THREE.MeshBasicMaterial({
    name: 'amah-traksin-path',
    color: 0xf6cf6b,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  const nodeMat = new THREE.MeshBasicMaterial({
    name: 'amah-traksin-nodes',
    color: 0xffe59a,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  const pulseMat = new THREE.MeshBasicMaterial({
    name: 'amah-traksin-pulse',
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });

  const nodeGeo = new THREE.RingGeometry(0.18, 0.34, 20);
  nodeGeo.rotateX(-Math.PI / 2);
  const pulseGeo = new THREE.SphereGeometry(0.24, 12, 10);
  const pulseMesh = new THREE.Mesh(pulseGeo, pulseMat);
  pulseMesh.renderOrder = 6;
  group.add(pulseMesh);

  let curve: THREE.CatmullRomCurve3 | null = null;
  let tubeMesh: THREE.Mesh | null = null;
  let nodesMesh: THREE.InstancedMesh | null = null;
  let builtEra: TempleEraId | null = null;

  const hiddenRoofs: { object: THREE.Object3D; prev: boolean }[] = [];
  let active = false;
  let currentLang: Lang = 'en';
  let currentTab: CutawayTab = 'traksin';
  let disposed = false;

  const restoreRoofs = (): void => {
    for (const entry of hiddenRoofs) entry.object.visible = entry.prev;
    hiddenRoofs.length = 0;
  };

  const hideRoofs = (roots: readonly THREE.Object3D[]): void => {
    restoreRoofs();
    for (const root of roots) {
      root.traverse((obj) => {
        if (obj.userData?.sanctuaryRoof) {
          hiddenRoofs.push({ object: obj, prev: obj.visible });
          obj.visible = false;
        }
      });
    }
  };

  const rebuildPath = (era: TempleEraId): void => {
    if (builtEra === era && tubeMesh) return;
    builtEra = era;
    if (tubeMesh) {
      tubeMesh.removeFromParent();
      tubeMesh.geometry.dispose();
      tubeMesh = null;
    }
    if (nodesMesh) {
      nodesMesh.removeFromParent();
      nodesMesh.dispose();
      nodesMesh = null;
    }
    const g = eraGeom(era);
    const y = (g.floorAmos + 0.55) * AMAH;
    const midX = ((g.outerX + g.innerX) * 0.5) * AMAH;
    const pts = [
      new THREE.Vector3(g.entryX * AMAH, y, 0.8 * AMAH),
      new THREE.Vector3((g.outerX + 2.8) * AMAH, y, g.southZ * AMAH),
      new THREE.Vector3(midX, y, g.southZ * AMAH),
      new THREE.Vector3(midX, y, 0),
      new THREE.Vector3(midX, y, g.northZ * AMAH),
      new THREE.Vector3((g.innerX - 2.8) * AMAH, y, g.northZ * AMAH),
      new THREE.Vector3(g.stoneX * AMAH, y + 0.08, 0),
    ];
    curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.2);
    const tubeGeo = new THREE.TubeGeometry(curve, 72, 0.11, 6, false);
    tubeMesh = new THREE.Mesh(tubeGeo, pathMat);
    tubeMesh.renderOrder = 5;
    group.add(tubeMesh);

    const stops = [pts[0]!, pts[2]!, pts[3]!, pts[4]!, pts[6]!];
    nodesMesh = new THREE.InstancedMesh(nodeGeo, nodeMat, stops.length);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < stops.length; i++) {
      const p = stops[i]!;
      m4.makeTranslation(p.x, (g.floorAmos + 0.12) * AMAH, p.z);
      nodesMesh.setMatrixAt(i, m4);
    }
    nodesMesh.instanceMatrix.needsUpdate = true;
    nodesMesh.renderOrder = 5;
    group.add(nodesMesh);
  };

  // Floating schematic overlay panel
  const card = document.createElement('aside');
  card.className = 'cutaway-card';
  card.hidden = true;
  uiContainer.appendChild(card);
  let minimized = false;

  const renderCard = (): void => {
    const isHe = currentLang === 'he';
    card.dir = isHe ? 'rtl' : 'ltr';
    card.classList.toggle('is-minimized', minimized);
    document.body.classList.toggle('has-cutaway-expanded', active && !minimized);
    const tabBtn = (id: CutawayTab, en: string, he: string) =>
      `<button type="button" class="cutaway-tab" data-cutaway-tab="${id}" aria-selected="${currentTab === id}">${isHe ? he : en}</button>`;
    let body = '';
    if (currentTab === 'traksin') {
      body = `
        ${svgAmahTraksin(currentLang)}
        <p class="cutaway-note">${isHe
          ? 'בבית שני עמדו שתי פרוכות במרחק אמה אחת (48 ס״מ — אמה טרקסין): החיצונה פרופה בדרום והפנימית בצפון. הכהן הגדול צעד ביניהן צפונה עד אבן השתייה (3 אצבעות — 6 ס״מ).'
          : 'In Bayis Sheni, two curtains stood 1 amah (48 cm — Amah Traksin) apart: the outer folded back at the south and the inner at the north. The Kohen Gadol walked north along the narrow stone corridor to the 3-etzba (6 cm) Even HaShtiyah.'}</p>`;
    } else if (currentTab === 'entries') {
      body = `<div class="cutaway-entries">
        ${ENTRIES.map((e) => `
          <button type="button" class="cutaway-entry" data-yk-stage="${e.stageId}">
            <span class="cutaway-entry-num" dir="ltr">${e.num}</span>
            <span class="cutaway-entry-text">
              <strong>${isHe ? e.heTitle : e.enTitle}</strong>
              <small>${isHe ? e.heSub : e.enSub}</small>
            </span>
          </button>`).join('')}
      </div>`;
    } else {
      body = `
        ${svgHuldahSection(currentLang)}
        <p class="cutaway-note">${isHe
          ? 'עולי הרגל טבלו במקוואות החצובים לרגלי המדרגות הדרומיות, נכנסו בשערי חולדה הכפול והמשולש, ועלו כ־14 מ׳ במנהרות מקומרות מתחת לסטיו המלכותי אל רחבת הר הבית.'
          : 'Pilgrims immersed in the rock-cut mikva’os with central stair dividers beneath the Southern Steps, entered the Double and Triple Huldah Gates, and climbed ~14 m through vaulted tunnels beneath the Royal Stoa onto the Temple Mount plaza.'}</p>`;
    }
    card.innerHTML = `
      <div class="cutaway-head">
        <div>
          <span class="cutaway-kicker">${isHe ? 'חתך אדריכלי · בית המקדש' : 'Architectural Cutaway & Schematic'}</span>
          <h4>${isHe ? 'אמה טרקסין · 4 כניסות · שערי חולדה' : 'Amah Traksin · 4 Entries · Huldah Section'}</h4>
        </div>
        <div class="cutaway-head-actions">
          <button type="button" class="cutaway-min" data-cutaway-min aria-expanded="${!minimized}" aria-label="${isHe ? (minimized ? 'הרחב' : 'מזער') : (minimized ? 'Expand' : 'Minimize')}">${minimized ? '+' : '−'}</button>
          <button type="button" class="cutaway-close" data-cutaway-close aria-label="${isHe ? 'סגירה' : 'Close'}">×</button>
        </div>
      </div>
      ${minimized ? '' : `
      <div class="cutaway-tabs" role="tablist">
        ${tabBtn('traksin', 'Amah Traksin', 'אמה טרקסין')}
        ${tabBtn('entries', '4 Entries', '4 כניסות')}
        ${tabBtn('huldah', 'Huldah 14 m', 'שערי חולדה')}
      </div>
      <div class="cutaway-body">${body}</div>`}
    `;
  };

  const onClick = (ev: MouseEvent): void => {
    const target = (ev.target as HTMLElement | null)?.closest<HTMLElement>('button');
    if (!target) return;
    if ('cutawayClose' in target.dataset) {
      callbacks.onClose();
      return;
    }
    if ('cutawayMin' in target.dataset) {
      minimized = !minimized;
      renderCard();
      return;
    }
    const tab = target.dataset.cutawayTab as CutawayTab | undefined;
    if (tab && tab !== currentTab) {
      currentTab = tab;
      renderCard();
      return;
    }
    const stageId = target.dataset.ykStage;
    if (stageId) {
      callbacks.onJumpYomKippurStage(stageId);
    }
  };
  card.addEventListener('click', onClick);

  const pulsePos = new THREE.Vector3();

  return {
    group,
    setActive(on, era, roots) {
      if (disposed) return;
      active = on;
      group.visible = on;
      card.hidden = !on;
      if (on) {
        minimized = window.matchMedia('(max-height: 500px)').matches;
        rebuildPath(era);
        hideRoofs(roots);
        renderCard();
      } else {
        document.body.classList.remove('has-cutaway-expanded');
        restoreRoofs();
      }
    },
    setEra(era, roots) {
      if (disposed) return;
      if (!active) return;
      rebuildPath(era);
      hideRoofs(roots);
      renderCard();
    },
    setLanguage(lang) {
      if (currentLang === lang) return;
      currentLang = lang;
      if (active) renderCard();
    },
    getCutawayCamera(era) {
      const g = eraGeom(era);
      const yBase = g.floorAmos;
      if (era === 'mishkan' || era === 'shiloh') {
        return { pos: [-12, yBase + 16, 16], target: [-21, yBase + 1.2, 0], fov: 46 };
      }
      return {
        pos: [-98, yBase + 34, 24],
        target: [-116, yBase + 2.5, 0],
        fov: 48,
      };
    },
    update(elapsed) {
      if (disposed || !active || !curve) return;
      const u = (elapsed * 0.14) % 1;
      curve.getPointAt(u, pulsePos);
      pulseMesh.position.copy(pulsePos);
      pulseMesh.scale.setScalar(0.88 + 0.22 * Math.sin(elapsed * 5.2));
      pathMat.opacity = 0.78 + 0.16 * Math.sin(elapsed * 2.4);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      document.body.classList.remove('has-cutaway-expanded');
      restoreRoofs();
      card.removeEventListener('click', onClick);
      card.remove();
      if (tubeMesh) tubeMesh.geometry.dispose();
      if (nodesMesh) nodesMesh.dispose();
      nodeGeo.dispose();
      pulseGeo.dispose();
      pathMat.dispose();
      nodeMat.dispose();
      pulseMat.dispose();
      group.removeFromParent();
    },
  };
}
