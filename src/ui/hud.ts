/**
 * Documentary HUD. Three modes: 'full' (controls), 'cinema' (title card and
 * letterbox only, for video) and 'hidden'.
 *
 * The title card's opacity is computed from film time, not from CSS
 * transitions, so captured frames are repeatable.
 */
import {
  AZARAH, BEIS_HAMITBACHAYIM, BINYAN_ACHORAI, FLYTHROUGH_CHAPTERS, FLYTHROUGH_SECONDS, GATE, HAR_HABAYIS,
  HEICHAL, INNER_GATES, KEVESH, KIYOR, KODESH_HAKODASHIM, LEVELS, LISHKOS_HAKODESH, MENORAH, MIZBEACH_HAOLAH,
  MIZBEACH_HAZAHAV, ARON, OUTER_CHAMBERS, OUTER_GATES, BUDGET_EW, PARTITION, POI_LIST, SHULCHAN, SPRING, ULAM,
  AMAH, amah, meters,
} from '../data/dimensions';
import type { Span } from '../data/dimensions';
import { CHAPTER_SOURCES, SOURCE_ENTRIES, SOURCE_MAP } from '../data/sources';
import type { SourceEntry } from '../data/sources';
import type { CinematicFlythrough, LightingChoice } from '../cinematic/flythrough';
import { categoryPills, findSources, sourceDetail, sourceRows } from './sourcesView';
import type { CategoryFilter } from './sourcesView';

export type HudMode = 'full' | 'cinema' | 'hidden';
export const HUD_MODES: readonly HudMode[] = ['full', 'cinema', 'hidden'];

export interface HudActions {
  /** Redraw after the user changed something. */
  refresh(): void;
  exportGLB(): Promise<ArrayBuffer>;
}

export interface HudOptions {
  mode: HudMode;
  /** 2.35:1 letterbox in cinema mode, instead of thin bars. */
  scope?: boolean;
}

// ---------------------------------------------------------------------------
// Dimensions, all derived from the blueprint constants
// ---------------------------------------------------------------------------

const num = (v: number): string => String(Math.round(v * 100) / 100);
const length = (span: Span): number => span[1] - span[0];
const metres = (...amos: number[]): string => amos.map((a) => num(amah(a))).join(' × ') + ' m';
const size = (...amos: number[]): string => `${amos.map(num).join(' × ')} amos · ${metres(...amos)}`;
const eastWest = (name: (typeof BUDGET_EW)[number][0]): number => {
  const row = BUDGET_EW.find(([n]) => n === name)!;
  return row[1] - row[2];
};
const altarHeight = MIZBEACH_HAOLAH.topY - LEVELS.inner;

const DIMENSIONS: Record<string, string> = {
  mount: `Platform ${size(HAR_HABAYIS.size, HAR_HABAYIS.size)}`,
  outer: `Gatehouse ${size(GATE.depth, GATE.width)} · ${OUTER_GATES[0]!.steps.length} steps`,
  court: `Court ${size(eastWest('courtEast'))} deep · ${OUTER_CHAMBERS.length} chambers`,
  inner: `Azarah ${size(AZARAH.size, AZARAH.size)} · ${INNER_GATES[0]!.steps.length} steps`,
  altar: `Base ${size(MIZBEACH_HAOLAH.widths[0], MIZBEACH_HAOLAH.widths[0])} · ${num(altarHeight)} amos high (${metres(altarHeight)})`,
  ramp: `Ramp ${size(KEVESH.length, KEVESH.width)}`,
  basin: `Basin ${size(KIYOR.size[0])} across · ${KIYOR.spigots.length} spouts`,
  rings: `${BEIS_HAMITBACHAYIM.rings.length} rings · ${BEIS_HAMITBACHAYIM.tables.length} tables · ${BEIS_HAMITBACHAYIM.nanasim.length} posts`,
  ulam: `Façade ${size(length(ULAM.facade.z), length(ULAM.facade.y))}`,
  heichal: `Hall ${size(length(HEICHAL.interior.x), length(HEICHAL.interior.z), length(HEICHAL.interior.y))}`,
  menorah: `Height ${MENORAH.heightTefachim} tefachim = ${size(MENORAH.height)}`,
  table: `Table ${size(SHULCHAN.size[0], SHULCHAN.size[2])} · ${num(SHULCHAN.size[1])} amos high`,
  incense: `Altar ${size(MIZBEACH_HAZAHAV.size[0], MIZBEACH_HAZAHAV.size[2])} · ${num(MIZBEACH_HAZAHAV.size[1])} amos high`,
  curtain: `Opening ${size(length(PARTITION.opening.y))} high · hall ${num(length(PARTITION.bounds.z))} amos wide`,
  ark: `Room ${size(length(KODESH_HAKODASHIM.interior.x), length(KODESH_HAKODASHIM.interior.z), length(KODESH_HAKODASHIM.interior.y))} · Ark ${size(ARON.size[2], ARON.size[0], ARON.size[1])}`,
  water: `Channel ${size(SPRING.width)} wide at its source`,
  west: `Building ${size(length(BINYAN_ACHORAI.bounds.x), length(BINYAN_ACHORAI.bounds.z))}`,
  chambers: `Each block ${size(length(LISHKOS_HAKODESH[0]!.plot.x), length(LISHKOS_HAKODESH[0]!.plot.z))} · ${LISHKOS_HAKODESH[0]!.stories.length} levels`,
  skyline: `Precinct ${size(HAR_HABAYIS.size, HAR_HABAYIS.size)}`,
};

const CHAPTER_NAV: Record<string, string> = {
  mount: 'Dawn', outer: 'East Gate', court: 'Outer Court', inner: 'Azarah', altar: 'Altar', basin: 'Basin', rings: 'North Azarah',
  ulam: 'Ulam', heichal: 'Heichal', menorah: 'Menorah', incense: 'Kohen Gadol', table: 'Shulchan', ark: 'Ark',
  doors: 'Doors', water: 'Water', skyline: 'Twilight',
};

const LIGHTING_LABELS: readonly (readonly [LightingChoice, string])[] = [
  ['auto', 'Film light (auto)'],
  ['tamid_morning', 'Morning Tamid'],
  ['midday', 'Midday'],
  ['tamid_afternoon', 'Afternoon Tamid'],
  ['twilight', 'Twilight'],
];

const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

const ramp = (from: number, to: number, x: number): number => {
  const u = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return u * u * (3 - 2 * u);
};

type DrawerTab = 'tour' | 'sources';

/** The full source entry behind each point of interest of the tour. */
const POI_SOURCE = new Map(SOURCE_ENTRIES.flatMap((e) => (e.poiId ? [[e.poiId, e.id] as const] : [])));

interface CardContent {
  key: string;
  title: string;
  hebrew: string;
  caption: string;
  source: string;
}

const TEMPLATE = `
<div class="hud-vignette" aria-hidden="true"></div>
<div class="hud-bar hud-bar-top" aria-hidden="true"></div>
<div class="hud-bar hud-bar-bottom" aria-hidden="true"></div>

<header class="hud-top hud-panel">
  <div class="hud-brand">
    <span class="hud-brand-he" lang="he" dir="rtl">בֵּית הַמִּקְדָּשׁ הַשְּׁלִישִׁי</span>
    <span class="hud-brand-en">The Third Beis HaMikdash</span>
  </div>
  <span class="hud-scale">1 Amah = ${AMAH} m · ${HAR_HABAYIS.size} × ${HAR_HABAYIS.size} Amos</span>
  <div class="hud-tools">
    <select class="hud-select" data-ref="lighting" aria-label="Lighting preset">
      ${LIGHTING_LABELS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}
    </select>
    <div class="hud-segment" role="group" aria-label="Camera mode">
      <button type="button" data-ref="modeFilm">Film</button>
      <button type="button" data-ref="modeExplore">Explore</button>
    </div>
    <button type="button" class="hud-button" data-ref="inspectorToggle" aria-expanded="false" title="Tour and points of interest (I)">Inspector</button>
    <button type="button" class="hud-button" data-ref="sourcesToggle" aria-expanded="false" title="Torah sources for every detail (S in the film, / at any time)">Sources</button>
    <button type="button" class="hud-button hud-button-gold" data-ref="export">Export .glb</button>
    <button type="button" class="hud-button" data-ref="hudCycle" title="Change display (H)">HUD</button>
  </div>
</header>

<section class="hud-card" data-ref="card" aria-live="polite">
  <p class="hud-card-he" data-ref="cardHebrew" lang="he" dir="rtl"></p>
  <h2 class="hud-card-title" data-ref="cardTitle"></h2>
  <p class="hud-card-dim" data-ref="cardDim"></p>
  <p class="hud-card-caption" data-ref="cardCaption"></p>
  <p class="hud-card-source" data-ref="cardSource"></p>
</section>

<p class="hud-help" data-ref="help">Click any detail for its Torah sources · drag to look · scroll to zoom · W A S D move · Q E down and up · Shift faster</p>

<footer class="hud-timeline hud-panel">
  <div class="hud-transport">
    <button type="button" class="hud-play" data-ref="play" aria-label="Play"></button>
    <span class="hud-time" data-ref="time"></span>
    <div class="hud-scrub">
      <input type="range" data-ref="scrub" min="0" max="${FLYTHROUGH_SECONDS}" step="0.01" value="0" aria-label="Film time" />
      ${FLYTHROUGH_CHAPTERS.slice(1).map((c) => `<i style="left:${(c.start / FLYTHROUGH_SECONDS) * 100}%"></i>`).join('')}
    </div>
    <span class="hud-time">${clock(FLYTHROUGH_SECONDS)}</span>
  </div>
  <nav class="hud-chapters" aria-label="Chapters">
    ${FLYTHROUGH_CHAPTERS.map((c) => `<button type="button" data-chapter="${c.id}" title="${c.title}">${CHAPTER_NAV[c.id] ?? c.title}</button>`).join('')}
  </nav>
</footer>

<aside class="hud-drawer hud-panel" data-ref="drawer" data-view="tour" aria-label="Torah sources and vessel inspector" inert>
  <header>
    <h2>Torah Sources &amp; Vessel Inspector</h2>
    <button type="button" class="hud-button" data-ref="inspectorClose" aria-label="Close inspector">×</button>
  </header>
  <div class="src-tabs" role="group" aria-label="Inspector lists">
    <button type="button" data-tab="tour" aria-pressed="true">Tour &amp; POIs</button>
    <button type="button" data-tab="sources" aria-pressed="false">All Sources <span>${SOURCE_ENTRIES.length}</span></button>
  </div>
  <ol class="src-tour">
    ${POI_LIST.map((p) => `
      <li>
        <button type="button" data-poi="${p.id}">
          <span class="hud-poi-he" lang="he" dir="rtl">${p.hebrew}</span>
          <span class="hud-poi-title">${p.title}</span>
          <span class="hud-poi-dim">${DIMENSIONS[p.id] ?? ''}</span>
          <span class="hud-poi-caption">${p.caption}</span>
          <span class="hud-poi-source">${p.source}</span>
        </button>
        ${POI_SOURCE.has(p.id) ? `<button type="button" class="src-more" data-source="${POI_SOURCE.get(p.id)}">View Full Torah Sources →</button>` : ''}
      </li>`).join('')}
  </ol>
  <div class="src-catalog">
    <div class="src-filter">
      <input type="search" data-ref="sourceSearch" placeholder="Search details, sefarim or Hebrew…" aria-label="Search the sources" autocomplete="off" spellcheck="false" />
      <div class="src-pills" role="group" aria-label="Category">${categoryPills()}</div>
      <p class="src-count" data-ref="sourceCount" role="status"></p>
    </div>
    <ul data-ref="sourceList"></ul>
  </div>
  <div class="src-detail">
    <button type="button" class="src-back" data-ref="sourceBack"></button>
    <article data-ref="sourceDetail"></article>
  </div>
</aside>

<p class="hud-tip" data-ref="tip" aria-hidden="true" hidden>
  <span class="hud-tip-he" data-ref="tipHebrew" lang="he" dir="rtl"></span>
  <span class="hud-tip-en" data-ref="tipTitle"></span>
  <span class="hud-tip-hint">Click for Torah sources</span>
</p>

<p class="hud-toast" data-ref="toast" role="status"></p>
`;

export class TempleHUD {
  private readonly element: HTMLDivElement;
  private readonly refs = new Map<string, HTMLElement>();
  private readonly film: CinematicFlythrough;
  private readonly actions: HudActions;
  private readonly listeners = new AbortController();
  private readonly written = new Map<string, string>();
  private currentMode: HudMode = 'full';
  private drawerOpen = false;
  /** The list that is open, or that a source card returns to. */
  private tab: DrawerTab = 'tour';
  private category: CategoryFilter = 'all';
  private shownSource: string | null = null;
  private exporting = false;
  private toastTimer = 0;

  constructor(root: HTMLElement, film: CinematicFlythrough, actions: HudActions, options: HudOptions) {
    this.film = film;
    this.actions = actions;
    this.element = document.createElement('div');
    this.element.className = options.scope ? 'hud hud-scope' : 'hud';
    this.element.innerHTML = TEMPLATE;
    root.appendChild(this.element);
    for (const node of this.element.querySelectorAll<HTMLElement>('[data-ref]')) this.refs.set(node.dataset.ref!, node);
    this.bind();
    this.listSources();
    this.setMode(options.mode);
  }

  get mode(): HudMode { return this.currentMode; }

  setMode(mode: HudMode): void {
    this.currentMode = mode;
    this.element.dataset.mode = mode;
    if (mode !== 'full') {
      this.setDrawer(false);
      this.showTip(null, 0, 0);
    }
    this.sync();
  }

  /** Open the source card of an entry. False for an unknown id, or outside the full interface. */
  openSource(id: string): boolean {
    const entry = Object.hasOwn(SOURCE_MAP, id) ? SOURCE_MAP[id]! : null;
    if (!entry || this.currentMode !== 'full') return false;
    const article = this.ref('sourceDetail');
    if (this.shownSource !== id) article.innerHTML = sourceDetail(entry);
    this.shownSource = id;
    this.ref('drawer').dataset.view = 'detail';
    this.syncTabs();
    this.showTip(null, 0, 0);
    this.setDrawer(true);
    article.parentElement!.scrollTop = 0;
    article.querySelector<HTMLElement>('h3')!.focus({ preventScroll: true });
    return true;
  }

  /** Name the thing under the pointer, at a point of the window. Null hides the label. */
  showTip(entry: SourceEntry | null, x: number, y: number): void {
    const tip = this.ref('tip');
    tip.hidden = !entry || this.currentMode !== 'full';
    if (tip.hidden) return;
    this.write('tipHebrew', entry!.titleHe);
    this.write('tipTitle', entry!.titleEn);
    const { offsetWidth: w, offsetHeight: h } = tip;
    const left = x + 18 + w > window.innerWidth - 8 ? x - 14 - w : x + 18;
    const top = y + 20 + h > window.innerHeight - 8 ? y - 12 - h : y + 20;
    tip.style.transform = `translate(${Math.max(8, Math.round(left))}px, ${Math.max(8, Math.round(top))}px)`;
  }

  /** Bring the interface in step with the film. Cheap enough for every frame. */
  sync(): void {
    const film = this.film;
    const time = film.time;
    const chapter = film.getCurrentChapter();

    this.write('time', clock(time));
    const scrub = this.ref<HTMLInputElement>('scrub');
    const value = time.toFixed(2);
    if (scrub.value !== value) {
      scrub.value = value;
      scrub.style.setProperty('--progress', `${(time / FLYTHROUGH_SECONDS) * 100}%`);
    }
    if (this.changed('state', `${film.playing}|${film.mode}|${film.lighting}|${chapter.id}|${film.activePoi}`)) {
      const play = this.ref<HTMLButtonElement>('play');
      play.classList.toggle('is-playing', film.playing);
      play.setAttribute('aria-label', film.playing ? 'Pause' : 'Play');
      this.ref('modeFilm').setAttribute('aria-pressed', String(film.mode === 'cinematic'));
      this.ref('modeExplore').setAttribute('aria-pressed', String(film.mode === 'explore'));
      this.ref<HTMLSelectElement>('lighting').value = film.lighting;
      this.element.dataset.camera = film.mode;
      for (const pill of this.element.querySelectorAll<HTMLElement>('[data-chapter]')) {
        const current = film.mode === 'cinematic' && pill.dataset.chapter === chapter.id;
        pill.classList.toggle('is-current', current);
        if (current) {
          const nav = pill.parentElement!;
          nav.scrollLeft = pill.offsetLeft - (nav.clientWidth - pill.offsetWidth) / 2;
        }
      }
      for (const item of this.element.querySelectorAll<HTMLElement>('[data-poi]')) {
        item.classList.toggle('is-current', item.dataset.poi === film.activePoi);
      }
    }
    this.syncCard();
  }

  dispose(): void {
    this.listeners.abort();
    window.clearTimeout(this.toastTimer);
    this.element.remove();
  }

  private syncCard(): void {
    const film = this.film;
    let content: CardContent | null = null;
    let opacity = 1;
    if (film.mode === 'cinematic') {
      const chapter = film.getCurrentChapter();
      content = { key: chapter.id, ...chapter, source: CHAPTER_SOURCES[chapter.id] ?? chapter.source };
      // While paused in the full interface the card stays readable.
      if (this.currentMode === 'cinema' || film.playing) {
        const fade = Math.min(0.9, chapter.duration * 0.22);
        const t = film.time;
        opacity = ramp(chapter.start + 0.15, chapter.start + 0.15 + fade, t)
          * (1 - ramp(chapter.end - 0.1 - fade, chapter.end - 0.1, t));
      }
    } else {
      const poi = POI_LIST.find((p) => p.id === film.activePoi);
      if (poi) content = { ...poi, key: poi.id };
    }
    const card = this.ref('card');
    const shown = content ? opacity.toFixed(3) : '0.000';
    if (this.changed('opacity', shown)) {
      card.style.opacity = shown;
      card.style.transform = `translateY(${((1 - Number(shown)) * 0.8).toFixed(3)}vh)`;
      card.style.visibility = Number(shown) === 0 ? 'hidden' : 'visible';
    }
    if (content && this.changed('card', `${film.mode}:${content.key}`)) {
      this.write('cardHebrew', content.hebrew);
      this.write('cardTitle', content.title);
      this.write('cardDim', DIMENSIONS[content.key] ?? '');
      this.write('cardCaption', content.caption);
      this.write('cardSource', content.source);
    }
  }

  private bind(): void {
    const { signal } = this.listeners;
    const click = (node: Element, run: () => void) => node.addEventListener('click', (event) => {
      run();
      // After a pointer click, give Space and the arrows back to the film.
      if ((event as MouseEvent).detail > 0) (node as HTMLElement).blur();
      this.actions.refresh();
    }, { signal });

    click(this.ref('play'), () => this.film.toggle());
    click(this.ref('modeFilm'), () => this.film.setMode('cinematic'));
    click(this.ref('modeExplore'), () => this.film.setMode('explore'));
    click(this.ref('inspectorToggle'), () => this.toggleTab('tour'));
    click(this.ref('sourcesToggle'), () => this.toggleTab('sources'));
    click(this.ref('inspectorClose'), () => this.setDrawer(false));
    click(this.ref('hudCycle'), () => this.cycle());
    click(this.ref('export'), () => void this.download());
    for (const pill of this.element.querySelectorAll<HTMLElement>('[data-chapter]')) {
      const chapter = FLYTHROUGH_CHAPTERS.find((c) => c.id === pill.dataset.chapter)!;
      click(pill, () => this.film.seek(chapter.start === 0 ? 0 : chapter.start + 0.2));
    }
    for (const item of this.element.querySelectorAll<HTMLElement>('[data-poi]')) {
      click(item, () => {
        this.film.flyToPoi(item.dataset.poi!);
        if (window.innerWidth < 720) this.setDrawer(false);
      });
    }
    this.bindSources(signal);
    this.ref('scrub').addEventListener('input', () => {
      this.film.seek(Number(this.ref<HTMLInputElement>('scrub').value));
      this.actions.refresh();
    }, { signal });
    this.ref('lighting').addEventListener('change', () => {
      this.film.setLighting(this.ref<HTMLSelectElement>('lighting').value as LightingChoice);
      this.ref('lighting').blur();
      this.actions.refresh();
    }, { signal });
    window.addEventListener('keydown', (e) => this.onKey(e), { signal });
  }

  private bindSources(signal: AbortSignal): void {
    this.ref('drawer').addEventListener('click', (event) => {
      const button = (event.target as Element).closest<HTMLElement>('button');
      if (!button) return;
      const { source, tab, category, fly } = button.dataset;
      if (source) {
        this.openSource(source);
        // The catalog also shows the thing itself. The tour has its own button for the camera.
        if (button.classList.contains('src-row')) this.flyToSource(source);
      } else if (tab) {
        this.showTab(tab as DrawerTab);
      } else if (category) {
        this.category = category as CategoryFilter;
        this.listSources();
      } else if (fly) {
        this.flyToSource(fly);
      } else if ('expand' in button.dataset) {
        const cards = [...this.ref('sourceDetail').querySelectorAll('details')];
        const open = cards.some((card) => !card.open);
        for (const card of cards) card.open = open;
        button.textContent = open ? 'Collapse all' : 'Expand all';
      } else if (button === this.ref('sourceBack')) {
        this.showTab(this.tab);
        // Return to the row that was open, for the keyboard and for the eye.
        const row = this.ref('drawer').querySelector<HTMLElement>(`${this.tab === 'tour' ? '.src-more' : '.src-row'}[data-source="${this.shownSource}"]`);
        row?.scrollIntoView({ block: 'nearest' });
        row?.focus({ preventScroll: true });
      } else {
        return;
      }
      // As elsewhere: after a pointer click, Space and the arrows go back to the film.
      if (event.detail > 0) button.blur();
      this.actions.refresh();
    }, { signal });
    const search = this.ref<HTMLInputElement>('sourceSearch');
    search.addEventListener('input', () => this.listSources(), { signal });
    search.addEventListener('keydown', (event) => {
      if (event.code !== 'Escape') return;
      // The first Escape empties the field, the second leaves it.
      if (search.value) search.value = '';
      else search.blur();
      event.preventDefault();
      this.listSources();
    }, { signal });
  }

  private flyToSource(id: string): void {
    const { focusAmos, poiId } = SOURCE_MAP[id]!;
    if (focusAmos) this.film.flyTo(meters(focusAmos.pos), meters(focusAmos.target), focusAmos.fov);
    else if (poiId) this.film.flyToPoi(poiId);
  }

  private listSources(): void {
    const query = this.ref<HTMLInputElement>('sourceSearch').value;
    const found = findSources(query, this.category);
    const list = this.ref('sourceList');
    list.innerHTML = sourceRows(found);
    list.scrollTop = 0;
    this.write('sourceCount', found.length
      ? `${found.length} of ${SOURCE_ENTRIES.length} entries`
      : 'Nothing matches. Try another spelling, or choose All.');
    for (const pill of this.element.querySelectorAll<HTMLElement>('[data-category]')) {
      pill.setAttribute('aria-pressed', String(pill.dataset.category === this.category));
    }
  }

  private showTab(tab: DrawerTab): void {
    this.tab = tab;
    this.ref('drawer').dataset.view = tab;
    this.syncTabs();
    this.setDrawer(true);
  }

  /** Close the drawer when this list is in view, otherwise bring the list up. */
  private toggleTab(tab: DrawerTab): void {
    if (this.drawerOpen && this.ref('drawer').dataset.view === tab) this.setDrawer(false);
    else this.showTab(tab);
  }

  private syncTabs(): void {
    const view = this.ref('drawer').dataset.view;
    for (const button of this.element.querySelectorAll<HTMLElement>('[data-tab]')) {
      button.setAttribute('aria-pressed', String(button.dataset.tab === view));
    }
    this.write('sourceBack', this.tab === 'tour' ? '← Tour & POIs' : '← All Sources');
    this.syncToggles();
  }

  private syncToggles(): void {
    this.ref('inspectorToggle').setAttribute('aria-expanded', String(this.drawerOpen && this.tab === 'tour'));
    this.ref('sourcesToggle').setAttribute('aria-expanded', String(this.drawerOpen && this.tab === 'sources'));
  }

  private onKey(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest?.('input, select, textarea')) return;
    if (event.code === 'Space') {
      // A focused button or card keeps its own Space behaviour.
      if (target?.closest?.('button, summary')) return;
      event.preventDefault();
      this.film.toggle();
    } else if (event.code === 'KeyH' && !event.repeat) {
      this.cycle();
    } else if (event.code === 'KeyC' && !event.repeat) {
      this.film.setMode(this.film.mode === 'cinematic' ? 'explore' : 'cinematic');
    } else if (event.code === 'KeyI' && !event.repeat && this.currentMode === 'full') {
      this.toggleTab('tour');
    } else if (event.code === 'KeyS' && !event.repeat && this.currentMode === 'full' && this.film.mode === 'cinematic') {
      // In explore mode S walks back, so there the slash does the same.
      this.toggleTab('sources');
    } else if (event.key === '/' && this.currentMode === 'full') {
      event.preventDefault();
      this.showTab('sources');
      this.ref('sourceSearch').focus({ preventScroll: true });
    } else if (event.code === 'Escape') {
      this.setDrawer(false);
    } else if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
      event.preventDefault();
      this.film.seek(this.film.time + (event.code === 'ArrowRight' ? 5 : -5));
    } else {
      return;
    }
    this.actions.refresh();
  }

  private cycle(): void {
    this.setMode(HUD_MODES[(HUD_MODES.indexOf(this.currentMode) + 1) % HUD_MODES.length]!);
    if (this.currentMode !== 'full') (document.activeElement as HTMLElement | null)?.blur();
  }

  private setDrawer(open: boolean): void {
    this.drawerOpen = open;
    this.element.classList.toggle('has-drawer', open);
    this.ref('drawer').inert = !open;
    this.syncToggles();
  }

  private async download(): Promise<void> {
    if (this.exporting) return;
    this.exporting = true;
    const button = this.ref<HTMLButtonElement>('export');
    button.disabled = true;
    this.toast('Building the .glb model…', 0);
    try {
      // Let the message paint before the exporter occupies the main thread.
      await new Promise((resolve) => window.setTimeout(resolve, 60));
      const buffer = await this.actions.exportGLB();
      const url = URL.createObjectURL(new Blob([buffer], { type: 'model/gltf-binary' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'third-beis-hamikdash.glb';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      this.toast(`Saved third-beis-hamikdash.glb (${(buffer.byteLength / 1048576).toFixed(1)} MB)`, 5000);
    } catch (error) {
      console.error(error);
      this.toast(`Export failed: ${error instanceof Error ? error.message : String(error)}`, 8000);
    } finally {
      this.exporting = false;
      button.disabled = false;
    }
  }

  private toast(message: string, forMs: number): void {
    const toast = this.ref('toast');
    toast.textContent = message;
    toast.classList.add('is-shown');
    window.clearTimeout(this.toastTimer);
    if (forMs > 0) this.toastTimer = window.setTimeout(() => toast.classList.remove('is-shown'), forMs);
  }

  private ref<T extends HTMLElement = HTMLElement>(name: string): T {
    return this.refs.get(name) as T;
  }

  private changed(key: string, value: string): boolean {
    if (this.written.get(key) === value) return false;
    this.written.set(key, value);
    return true;
  }

  private write(name: string, text: string): void {
    const node = this.ref(name);
    if (node.textContent !== text) node.textContent = text;
  }
}
