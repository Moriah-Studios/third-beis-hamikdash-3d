/**
 * Hands-on mini-games of the playthroughs.
 *
 * Every game is a small state machine without any DOM, so that the tests can play it. One shell draws them all: a picture, the
 * goal, one live message with its source, and real buttons. The rules that hold for every game:
 *  - whatever can be done on the picture can also be done with a button, and so with the keyboard, a switch or in VR;
 *  - a mistake gets a short reason with its source and costs nothing but a pomegranate;
 *  - a game with a clock waits for "Start", and "No timer" turns it into turns. It is on from the start for a player who asked
 *    the system for reduced motion;
 *  - there is one animation frame loop, and it runs only while something moves.
 *
 * The file is part of the lazy playthrough bundle. The words are in `src/data/playthroughMinigameText.ts` and the locale packs.
 */
import '../styles/playthroughMinigames.css';
import type { SfxKind } from '../engine/playthroughSfx';
import { baseLang, isExtraLang, type Lang } from '../data/i18n';
import { MINIGAME_CITES, MINIGAME_TEXT_BILINGUAL, type MinigameCite, type MinigameText } from '../data/playthroughMinigameText';
import { BIKKURIM_ORCHARD_ITEMS, SHEEP_CANDIDATES, type SheepCheckArea, type TactileEffectKind } from '../data/playthroughWorldData';
import {
  altar, at, basin, basketShell, drop, flame, fruit, goat, heichalFront, hot, instrument, kohen, kohenGadolGold, label, LAYER_COLOR, lens, ox,
  POMEGRANATE, ring, scene, sheep, trumpet, type LambSpot,
} from './playthroughMinigameArt';

export type MinigameId = keyof Omit<MinigameText, 'ui'>;

/** The game of a step, and the choice of the step that finishing the game stands for. */
export const STEP_MINIGAMES: Readonly<Record<string, MinigameId>> = {
  pesach_acquire: 'lamb',
  pesach_chosamos: 'seals',
  pesach_azarah: 'relay',
  kohen_payis: 'payis',
  kohen_ketores: 'ketores',
  kohen_tamid: 'menorah',
  bikkurim_species: 'orchard',
  bikkurim_tenufah: 'tenufah',
  yk_goralos: 'kalpi',
  yk_bigdei_lavan: 'garments',
  yk_devir: 'hazaos',
  sukkos_nisuch: 'nisuch',
  sukkos_water_gate: 'trumpets',
  levi_instrument_vaults: 'orchestra',
  levi_segan_sudar: 'signal',
  shab_swap: 'lechem',
  parah_sightline: 'parah',
};

export interface MinigameAction {
  readonly id: string;
  readonly label: string;
  /** What a screen reader says when the label alone is not enough. */
  readonly aria?: string;
  /** `press` answers as soon as the finger is down. `hold` sends `<id>:down` and `<id>:up`. */
  readonly kind?: 'press' | 'hold';
  readonly look?: 'primary' | 'ok' | 'bad' | 'on';
  readonly disabled?: boolean;
  /** Actions with the same row share one line, after this text. */
  readonly row?: string;
}

export interface MinigameMessage {
  /** `null` is a remark that is neither right nor wrong. */
  readonly ok: boolean | null;
  readonly text: () => string;
  readonly cite?: MinigameCite;
  /** A citation that comes with the data of the step. */
  readonly citeText?: () => string;
}

export interface MinigameContext {
  text(): MinigameText;
  /** The language of the notes that come from the world data. */
  candidate(id: string): { name: string; checks: Readonly<Record<string, { label: string; finding: string }>>; reject: string; cite: string };
  fruit(id: string): { label: string; note: string };
  /** Turns instead of a clock. */
  calm: boolean;
  /** The first play tells the story of the step. Later ones may end differently. */
  readonly replay: boolean;
  rng(): number;
  sfx(kind: SfxKind): void;
  effect(kind: TactileEffectKind): void;
}

const fill = (text: string, ...values: readonly (string | number)[]): string =>
  text.replace(/\{(\d)\}/g, (_, i: string) => String(values[Number(i)] ?? ''));
const esc = (s: string): string => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export abstract class Minigame {
  /** The game has a clock, so the player is offered "No timer". */
  readonly timed: boolean = false;
  /** The answer is in the picture alone, so the VR panel, which shows only words, offers the question of the step in its place. */
  readonly byEye: boolean = false;
  mistakes = 0;
  streak = 0;
  done = false;
  message: MinigameMessage | null = null;
  protected started = false;
  protected readonly c: MinigameContext;

  constructor(c: MinigameContext) { this.c = c; }

  protected get t(): MinigameText { return this.c.text(); }
  abstract goal(): string;
  abstract actions(): MinigameAction[];
  abstract act(id: string): void;
  abstract stage(): string;
  abstract progress(): readonly [number, number];
  /** A line with a count, under the picture. */
  note(): string { return ''; }
  /** Something moves now, so the shell must keep calling `tick`. */
  get running(): boolean { return false; }
  /** Moves the clock. Returns whether the whole picture must be drawn again. */
  tick(_dt: number, _real?: number): boolean { return false; }
  /** Moves the parts that change in every frame, without drawing the picture again. */
  live(_stage: ParentNode): void { /* most games stand still */ }
  /** The action of an arrow key. */
  key(_code: string): string | null { return null; }
  /** The action of a drag over `data-mg-drag`, by its way in picture units. */
  drag(_dx: number, _dy: number): string | null { return null; }
  calmChanged(): void { this.started = false; }

  protected say(ok: boolean | null, text: () => string, cite?: MinigameCite): void { this.message = { ok, text, cite }; }
  protected right(text?: () => string, cite?: MinigameCite, sfx: SfxKind = 'interact'): void {
    this.streak++;
    this.c.sfx(sfx);
    if (text) this.say(true, text, cite); else this.message = null;
  }
  protected wrong(text: () => string, cite?: MinigameCite): void {
    this.mistakes++;
    this.streak = 0;
    this.c.sfx('try_again');
    this.say(false, text, cite);
  }
  protected finish(text: () => string, cite: MinigameCite): void {
    this.done = true;
    this.streak++;
    this.say(true, text, cite);
  }
  protected shuffle<T>(items: readonly T[]): T[] {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.c.rng() * (i + 1));
      [out[i], out[j]] = [out[j]!, out[i]!];
    }
    return out;
  }
  protected between(lo: number, hi: number): number { return lo + this.c.rng() * (hi - lo); }
  /** The first button of a game with a clock. */
  protected startAction(): MinigameAction { return { id: 'start', label: this.t.ui.start, look: 'primary' }; }
}

// ------------------------------------------------------------------------------------------------- 1. the lambs (Bechoros 6)

const LAMB_SPOTS: readonly { id: LambSpot; x: number; y: number }[] = [
  { id: 'age', x: 122, y: 28 }, { id: 'ears', x: 90, y: 47 }, { id: 'eyes', x: 144, y: 53 }, { id: 'legs', x: 75, y: 112 },
];
const WOOL: Readonly<Record<string, string>> = { ram: '#eee3cd', eye_blemish: '#f3ead6', ear_blemish: '#efe7d8', kosher_lamb: '#fbfaf5' };

class LambGame extends Minigame {
  readonly byEye = true;
  private readonly order = this.shuffle(SHEEP_CANDIDATES);
  private idx = 0;
  private spot: LambSpot | null = null;
  private readonly judged = this.order.map(() => new Set<LambSpot>());

  private get cand() { return this.order[this.idx]!; }
  private check(id: LambSpot): SheepCheckArea { return this.cand.checks.find((ch) => ch.id === id)!; }
  goal(): string { return this.spot ? this.t.lamb.judge : this.t.lamb.goal; }
  progress(): readonly [number, number] { return [this.judged[this.idx]!.size, 4]; }
  note(): string { return this.name(this.idx); }
  private name(i: number): string { return `${i + 1}. ${this.c.candidate(this.order[i]!.id).name.replace(/^\d+\.\s*/, '')}`; }
  actions(): MinigameAction[] {
    const seen = this.judged[this.idx]!;
    const own = this.c.candidate(this.cand.id);
    const tabs = this.order.map((cand, i): MinigameAction => {
      const bad = cand.checks.some((ch) => !ch.ok && this.judged[i]!.has(ch.id));
      return { id: `cand:${i}`, label: String(i + 1), aria: this.name(i), row: '', look: i === this.idx ? 'on' : bad ? 'bad' : this.judged[i]!.size === 4 ? 'ok' : undefined };
    });
    if (this.spot) {
      return [...tabs, { id: 'sound', label: this.t.lamb.sound }, { id: 'blemish', label: this.t.lamb.blemish }];
    }
    return [
      ...tabs,
      ...LAMB_SPOTS.map(({ id }): MinigameAction => ({
        id: `spot:${id}`, label: own.checks[id]!.label, look: seen.has(id) ? (this.check(id).ok ? 'ok' : 'bad') : undefined,
      })),
      { id: 'certify', label: this.t.lamb.certify, look: 'primary' },
    ];
  }
  act(id: string): void {
    const seen = this.judged[this.idx]!;
    const { cand } = this;
    if (id.startsWith('cand:')) {
      this.idx = clamp(Number(id.slice(5)), 0, this.order.length - 1);
      this.spot = null;
      this.message = null;
      this.c.sfx('lamb');
    } else if (id.startsWith('spot:')) {
      const spot = id.slice(5) as LambSpot;
      if (!LAMB_SPOTS.some((s) => s.id === spot)) return;
      this.spot = spot;
      this.message = null;
      this.c.sfx('interact');
    } else if ((id === 'sound' || id === 'blemish') && this.spot) {
      const { spot } = this;
      const { ok } = this.check(spot);
      const saw = (id === 'sound') === ok;
      const text = (): string => {
        const finding = this.c.candidate(cand.id).checks[spot]!.finding;
        return [saw ? '' : this.t.lamb.again, finding, spot === 'ears' && !ok ? this.t.lamb.fact : ''].filter(Boolean).join(' ');
      };
      if (saw) this.right(text); else this.wrong(text);
      if (!ok || !saw) this.message = { ...this.message!, citeText: () => this.c.candidate(cand.id).cite };
      seen.add(spot);
      this.spot = null;
    } else if (id === 'certify') {
      if (cand.checks.some((ch) => !ch.ok && seen.has(ch.id))) {
        this.wrong(() => `${this.t.lamb.other} ${this.c.candidate(cand.id).reject}`);
        this.message = { ...this.message!, citeText: () => this.c.candidate(cand.id).cite };
      } else if (seen.size < 4) this.say(null, () => this.t.lamb.four);
      else if (cand.valid) this.finish(() => this.t.lamb.done, 'lambDone');
    }
  }
  stage(): string {
    const seen = this.judged[this.idx]!;
    const { visualTag } = this.cand;
    const bad = this.spot !== null && !this.check(this.spot).ok;
    return scene(
      `<path d="M0 104Q80 92 190 106T320 100V150H0Z" fill="#6f7d49"/><path d="M10 104v-20M46 100v-20M10 90H46M170 104v-20M206 105v-20M170 90H206" stroke="#8a6a42" stroke-width="3"/>`
      + sheep(84, 94, 1.12, { horns: visualTag === 'ram', wool: WOOL[visualTag], spots: visualTag === 'ear_blemish' })
      + LAMB_SPOTS.map(({ id, x, y }) => ring(x, y, 11, this.spot === id ? 'pick' : seen.has(id) ? (this.check(id).ok ? 'ok' : 'bad') : 'idle') + hot(x, y, `spot:${id}`)).join('')
      + lens(this.spot, bad, WOOL[visualTag]!), 'mgSky', false);
  }
}

// ------------------------------------------------------------------------------------------------- 2. the seals (Shekalim 5)

type SealId = 'egel' | 'zachar' | 'gedi' | 'chotei' | 'none';
const SEAL_ROUNDS = [['ox', 'egel'], ['ewe', 'gedi'], ['ram', 'zachar'], ['metzora', 'chotei'], ['pesach', 'none']] as const;
/** What goes with a seal: tenths of an ephah of flour, log of oil and log of wine (Bamidbar 15:4-10). */
export const SEAL_MEASURES = { egel: [3, 6, 6], zachar: [2, 4, 4], gedi: [1, 3, 3] } as const;
const MEASURES = ['flour', 'oil', 'wine'] as const;

class SealsGame extends Minigame {
  private readonly rounds = this.shuffle(SEAL_ROUNDS);
  private round = 0;
  private readonly redeemed = this.shuffle(Object.keys(SEAL_MEASURES) as (keyof typeof SEAL_MEASURES)[])[0]!;
  private readonly given = [0, 0, 0];

  private get redeeming(): boolean { return this.round >= this.rounds.length; }
  goal(): string { return this.redeeming ? fill(this.t.seals.redeem, this.t.seals[this.redeemed]) : this.t.seals.goal; }
  note(): string { return this.redeeming ? '' : this.t.seals[this.rounds[this.round]![0]]; }
  progress(): readonly [number, number] { return [Math.min(this.round, 5) + Number(this.done), 6]; }
  actions(): MinigameAction[] {
    const { seals } = this.t;
    if (!this.redeeming) return (['egel', 'zachar', 'gedi', 'chotei', 'none'] as const).map((id) => ({ id: `seal:${id}`, label: seals[id] }));
    return [
      ...MEASURES.flatMap((m, i): MinigameAction[] => [
        { id: `less:${m}`, label: '−', aria: fill(seals.less, seals[m]), row: `${seals[m]}: ${this.given[i]}`, disabled: this.given[i] === 0 },
        { id: `more:${m}`, label: '+', aria: fill(seals.more, seals[m]), row: `${seals[m]}: ${this.given[i]}`, disabled: this.given[i] === 9 },
      ]),
      { id: 'give', label: seals.give, look: 'primary' },
    ];
  }
  act(id: string): void {
    if (id.startsWith('seal:') && !this.redeeming) {
      const picked = id.slice(5) as SealId;
      const right = this.rounds[this.round]![1];
      const why = (seal: SealId) => () => this.t.seals[`${seal}For`];
      if (picked === right) {
        this.right(why(right), right === 'none' ? 'sealsPesach' : 'seals', 'seal');
        this.round++;
      } else this.wrong(why(picked === 'none' || right === 'none' ? right : picked), right === 'none' ? 'sealsPesach' : 'seals');
      return;
    }
    if (!this.redeeming) return;
    const [verb, measure] = id.split(':');
    const i = MEASURES.indexOf(measure as (typeof MEASURES)[number]);
    if (i >= 0) {
      this.given[i] = clamp(this.given[i]! + (verb === 'more' ? 1 : -1), 0, 9);
      this.message = null;
      this.c.sfx(i === 0 ? 'interact' : 'water');
    } else if (id === 'give') {
      const want = SEAL_MEASURES[this.redeemed];
      const off = MEASURES.findIndex((_, k) => this.given[k] !== want[k]);
      if (off < 0) { this.finish(() => this.t.seals.done, 'nesachim'); return; }
      const over = this.given[off]! > want[off]!;
      this.wrong(() => fill(over ? this.t.seals.tooMuch : this.t.seals.tooLittle, this.t.seals[MEASURES[off]!]), 'nesachim');
    }
  }
  private animal(kind: (typeof SEAL_ROUNDS)[number][0]): string {
    switch (kind) {
      case 'ox': return ox(88, 96, 1.15);
      case 'ewe': return sheep(84, 102, 1.2);
      case 'ram': return sheep(84, 102, 1.25, { horns: true, wool: WOOL.ram });
      case 'metzora': return sheep(44, 98, 0.72) + sheep(108, 98, 0.72) + sheep(76, 118, 0.78);
      case 'pesach': return `${sheep(84, 104, 1.08)}<ellipse cx="42" cy="126" rx="18" ry="5" fill="#e8cf98" stroke="#a8854a"/><path d="M32 125h3M39 127h3M47 125h3" stroke="#8c6a36" stroke-width="1.6"/>`;
    }
  }
  stage(): string {
    if (this.redeeming) {
      const want = this.done ? SEAL_MEASURES[this.redeemed] : this.given;
      const jar = (x: number, level: number, color: string): string =>
        `<path d="M${x - 24} 50H${x + 24}L${x + 28} 122Q${x} 130 ${x - 28} 122Z" fill="#c98f5a" stroke="#5d3b1f"/><clipPath id="mgJar${x}"><path d="M${x - 18} 56H${x + 18}L${x + 22} 117Q${x} 123 ${x - 22} 117Z"/></clipPath><g clip-path="url(#mgJar${x})"><rect x="${x - 26}" y="54" width="52" height="70" fill="#3a2413"/><rect class="mg-level" x="${x - 26}" y="${120 - level * 7}" width="52" height="80" fill="${color}"/></g>`
        + label(x, 40, String(level), 'middle', 20);
      return scene(jar(66, want[0]!, '#f1e3c0') + jar(160, want[1]!, '#d9b53a') + jar(254, want[2]!, '#7c1f3a'));
    }
    const words = { egel: 'עגל', zachar: 'זכר', gedi: 'גדי', chotei: 'חוטא' } as const;
    return scene(this.animal(this.rounds[this.round]![0]) + (Object.keys(words) as (keyof typeof words)[]).map((id, i) => {
      const [x, y] = [204 + (i % 2) * 72, 38 + Math.floor(i / 2) * 58];
      return `<path d="M${x - 25} ${y - 3}Q${x - 24} ${y - 25} ${x} ${y - 24}Q${x + 27} ${y - 23} ${x + 25} ${y + 2}Q${x + 23} ${y + 25} ${x - 1} ${y + 23}Q${x - 27} ${y + 21} ${x - 25} ${y - 3}Z" fill="#b5764a" stroke="#6a3d20" stroke-width="1.6"/><circle cx="${x}" cy="${y}" r="18" fill="none" stroke="#6a3d20" stroke-width="1"/>${label(x, y + 5, words[id], 'middle', 14)}${hot(x, y, `seal:${id}`, 27)}`;
    }).join(''));
  }
}

// --------------------------------------------------------------------------------------------- 3. the relay (Pesachim 5:5-7)

type RelayItem = 'full' | 'empty' | 'gold';
const RELAY_ANSWER: Readonly<Record<RelayItem, string>> = { full: 'altar', empty: 'back', gold: 'goldRow' };

class RelayGame extends Minigame {
  readonly timed = true;
  private readonly items: readonly RelayItem[] = ['full', ...this.shuffle<RelayItem>(['full', 'full', 'full', 'full', 'empty', 'empty', 'empty', 'gold', 'gold'])];
  private i = 0;
  private wait = 0;
  /** Basins missed one after another. After three of them the relay stops until the player starts it again. */
  private missed = 0;

  /** Seconds for one basin. The rows speed up a little. */
  private get beat(): number { return 3.6 - this.i * 0.13; }
  private get item(): RelayItem { return this.items[Math.min(this.i, this.items.length - 1)]!; }
  goal(): string { return this.t.relay.goal; }
  note(): string { return this.ready ? this.t.relay[this.item] : ''; }
  progress(): readonly [number, number] { return [this.i, this.items.length]; }
  private get ready(): boolean { return this.started || this.c.calm; }
  get running(): boolean { return this.started && !this.c.calm && !this.done; }
  calmChanged(): void { super.calmChanged(); this.wait = 0; }
  actions(): MinigameAction[] {
    const { relay } = this.t;
    if (!this.ready) return [this.startAction()];
    return [
      { id: 'back', label: relay.back, kind: 'press' },
      { id: 'altar', label: relay.altar, kind: 'press' },
      { id: 'goldRow', label: relay.goldRow, kind: 'press' },
    ];
  }
  key(code: string): string | null {
    return code === 'ArrowRight' ? 'altar' : code === 'ArrowLeft' ? 'back' : code === 'ArrowUp' ? 'goldRow' : null;
  }
  act(id: string): void {
    if (id === 'start') { this.started = true; this.wait = 0; this.message = null; this.c.sfx('interact'); return; }
    if (!this.ready || !Object.values(RELAY_ANSWER).includes(id)) return;
    this.wait = this.missed = 0;
    if (id !== RELAY_ANSWER[this.item]) {
      const why = ({ full: 'fullMsg', empty: 'emptyMsg', gold: 'goldMsg' } as const)[this.item];
      this.wrong(() => this.t.relay[why], 'relay');
      return;
    }
    this.right(undefined, undefined, this.item === 'full' ? 'water' : 'coin');
    if (++this.i === this.items.length) this.finish(() => this.t.relay.done, 'relay');
  }
  tick(dt: number): boolean {
    this.wait += dt;
    if (this.wait < this.beat) return false;
    this.wait = 0;
    this.wrong(() => this.t.relay.slow, 'relay');
    if (++this.missed === 3) { this.missed = 0; this.started = false; }
    return true;
  }
  private get x(): number { return this.c.calm || !this.started ? 152 : 62 + Math.min(1, this.wait / (this.beat * 0.45)) * 90; }
  live(stage: ParentNode): void {
    stage.querySelector('.mg-basin')?.setAttribute('transform', `translate(${this.x.toFixed(1)} 78)`);
    stage.querySelector('.mg-clock')?.setAttribute('width', (120 * (1 - this.wait / this.beat)).toFixed(1));
  }
  stage(): string {
    const { item } = this;
    return scene(`${altar(284, 130, 1.05)}${[34, 92].map((x) => kohen(x, 134, 1.25, { arm: 'forward' })).join('')}`
      + `<circle cx="152" cy="96" r="38" fill="url(#mgGlow)" opacity=".5"/>${kohen(152, 136, 1.42, { arm: 'forward' })}${kohen(212, 134, 1.25, { arm: 'forward' })}`
      + `<g class="mg-basin" transform="translate(${this.x.toFixed(1)} 78)">${this.ready && !this.done ? basin(item === 'gold' ? 'gold' : 'silver', item === 'full') : ''}</g>`
      + (this.running ? '<rect x="92" y="10" width="120" height="5" rx="2.5" fill="#000" opacity=".4"/><rect class="mg-clock" x="92" y="10" width="120" height="5" rx="2.5" fill="#f3cf6a"/>' : ''));
  }
}

// ---------------------------------------------------------------------------------------------------- 4. the Payis (Yoma 2:1)

const RING = 8;
/** The light goes out before the count ends, and the player counts these himself. */
const DARK = 5;

class PayisGame extends Minigame {
  readonly timed = true;
  private phase: 'finger' | 'watch' | 'where' = 'finger';
  private real = false;
  private first = 0;
  private number = 20;
  private clock = 0;
  private pick = 0;

  private deal(): void {
    this.number = 16 + Math.floor(this.c.rng() * 10);
    const last = this.real ? 0 : 1 + Math.floor(this.c.rng() * (RING - 1));
    this.first = ((last - this.number + 1) % RING + RING * 4) % RING;
    this.clock = 0;
    this.phase = this.c.calm ? 'where' : 'watch';
    this.pick = this.lastLit;
  }
  private man(count: number): number { return (this.first + count - 1) % RING; }
  private get lastLit(): number { return this.man(this.number - DARK); }
  private get pace(): number { return this.real ? 0.36 : 0.44; }
  private get count(): number { return clamp(1 + Math.floor(this.clock / this.pace), 1, this.number - DARK); }
  get running(): boolean { return this.phase === 'watch'; }
  goal(): string {
    const { payis } = this.t;
    return this.phase === 'finger' ? payis.goal : this.phase === 'watch' ? fill(payis.follow, this.number) : fill(payis.where, DARK);
  }
  progress(): readonly [number, number] { return [this.done ? 3 : this.phase === 'finger' ? 0 : this.real ? 2 : 1, 3]; }
  actions(): MinigameAction[] {
    const { payis } = this.t;
    if (this.phase === 'finger') return (['one', 'two', 'thumb'] as const).map((id) => ({ id, label: payis[id] }));
    if (this.phase === 'watch') return [];
    const ahead = (this.pick - this.lastLit + RING) % RING;
    return [
      { id: 'prev', label: payis.prev },
      { id: 'next', label: payis.next },
      { id: 'here', label: payis.here, aria: `${payis.here}: +${ahead}`, look: 'primary' },
    ];
  }
  key(code: string): string | null { return this.phase !== 'where' ? null : code === 'ArrowLeft' ? 'prev' : code === 'ArrowRight' ? 'next' : null; }
  act(id: string): void {
    if (this.phase === 'finger') {
      if (id === 'two') this.wrong(() => this.t.payis.twoMsg, 'payisFingers');
      else if (id === 'thumb') this.wrong(() => this.t.payis.thumbMsg, 'payisFingers');
      else if (id === 'one') { this.right(); this.deal(); }
      return;
    }
    if (this.phase !== 'where') return;
    if (id === 'prev' || id === 'next') {
      this.pick = (this.pick + (id === 'next' ? 1 : RING - 1)) % RING;
      this.c.sfx('interact');
    } else if (id.startsWith('man:')) {
      this.pick = clamp(Number(id.slice(4)), 0, RING - 1);
      this.c.sfx('interact');
    } else if (id === 'here') {
      if (this.pick !== this.man(this.number)) {
        this.wrong(() => fill(this.t.payis.miss, DARK), 'payis');
        this.pick = this.lastLit;
      } else if (this.real) this.finish(() => this.t.payis.done, 'payis');
      else { this.real = true; this.deal(); this.right(() => this.t.payis.trial, 'payis', 'success'); }
    }
  }
  tick(dt: number): boolean {
    const before = this.count;
    this.clock += dt;
    if (this.clock >= (this.number - DARK) * this.pace) { this.phase = 'where'; this.pick = this.lastLit; return true; }
    if (this.count !== before) this.c.sfx('interact');
    return this.count !== before;
  }
  calmChanged(): void {
    if (this.phase === 'watch') { this.phase = 'where'; this.pick = this.lastLit; }
  }
  stage(): string {
    const lit = this.phase === 'watch' ? this.man(this.count) : -1;
    const place = (i: number): readonly [number, number] => {
      const a = Math.PI / 2 + (i / RING) * Math.PI * 2;
      return [160 + Math.cos(a) * 128, 92 + Math.sin(a) * 46];
    };
    const men = Array.from({ length: RING }, (_, i) => i).sort((a, b) => place(a)[1] - place(b)[1]);
    const chosen = this.phase === 'where' ? this.pick : -1;
    return scene(men.map((i) => {
      const [x, y] = place(i);
      const glow = i === lit || (this.done && i === 0) ? `<circle cx="${x.toFixed(1)}" cy="${(y - 18).toFixed(1)}" r="27" fill="url(#mgGlow)"/>` : '';
      const mark = i === chosen ? ring(x, y - 16, 20, 'pick') : this.phase === 'where' && i === this.lastLit ? ring(x, y - 16, 20, 'idle') : '';
      const own = i === 0 ? `<path d="M${(x - 9).toFixed(1)} ${(y + 5).toFixed(1)}H${(x + 9).toFixed(1)}" stroke="#5ce1e6" stroke-width="3" stroke-linecap="round"/>` : '';
      return glow + kohen(x, y, 0.66, { arm: 'finger', hat: !(this.phase !== 'finger' && i === this.first) }) + mark + own + (this.phase === 'where' ? hot(x, y - 16, `man:${i}`) : '');
    }).join('') + kohen(160, 100, 0.86, { robe: '#e9e0cc' })
      + (this.phase === 'finger' ? '' : `<rect x="184" y="62" width="48" height="24" rx="5" fill="#17120b" stroke="#d4af37"/>${label(208, 80, this.phase === 'watch' ? String(this.count) : this.done ? String(this.number) : `+${DARK}`, 'middle', 17)}`));
  }
}

// ------------------------------------------------------------------------------------------------- 5. the Ketores (Kerisos 6a)

type Jar = 'tzori' | 'tziporen' | 'chelbenah' | 'levonah' | 'mor' | 'ketziah' | 'nerd' | 'karkom' | 'kosht' | 'kilufah' | 'kinamon' | 'salt' | 'smoke' | 'honey' | 'leaven';
/** The weights of the eleven spices in maneh. Together they are 368. */
export const KETORES_MANEH: Readonly<Partial<Record<Jar, number>>> = {
  tzori: 70, tziporen: 70, chelbenah: 70, levonah: 70, mor: 16, ketziah: 16, nerd: 16, karkom: 16, kosht: 12, kilufah: 3, kinamon: 9,
};
const JAR_COLOR: Readonly<Record<Jar, string>> = {
  tzori: '#c98a2e', tziporen: '#6d5a72', chelbenah: '#8f8a3c', levonah: '#efe6cc', mor: '#7b2f22', ketziah: '#a4622f', nerd: '#6f8a4c', karkom: '#e2791c',
  kosht: '#c9b28a', kilufah: '#7d5636', kinamon: '#9a4a21', salt: '#dfe6ea', smoke: '#5a7d55', honey: '#e3a11c', leaven: '#d9cfae',
};
const GRIND = ['hadek', 'heitev', 'heitev', 'hadek', 'hadek', 'heitev', 'heitev', 'hadek'] as const;

class KetoresGame extends Minigame {
  /** Three shelves of five jars, with something that may not go in on two of them. */
  private readonly shelves: readonly (readonly Jar[])[] = (() => {
    const good = this.shuffle<Jar>([...(Object.keys(KETORES_MANEH) as Jar[]), 'salt', 'smoke']);
    return [
      this.shuffle<Jar>([...good.slice(0, 4), 'honey']),
      this.shuffle<Jar>([...good.slice(4, 8), 'leaven']),
      good.slice(8, 13),
    ];
  })();
  private shelf = 0;
  private readonly inside: Jar[] = [];
  private ground = 0;

  private get grinding(): boolean { return this.shelf >= this.shelves.length; }
  private get maneh(): number { return this.inside.reduce((sum, jar) => sum + (KETORES_MANEH[jar] ?? 0), 0); }
  goal(): string { return this.grinding ? this.t.ketores.grind : this.t.ketores.goal; }
  note(): string { return this.grinding ? '' : fill(this.t.ketores.maneh, this.maneh); }
  progress(): readonly [number, number] { return this.grinding ? [this.ground, GRIND.length] : [this.inside.length, 13]; }
  actions(): MinigameAction[] {
    const { ketores } = this.t;
    if (this.grinding) return (['hadek', 'heitev'] as const).map((id) => ({ id, label: ketores[id], kind: 'press' }));
    return this.shelves[this.shelf]!.map((jar) => ({
      id: `jar:${jar}`, label: ketores[jar], disabled: this.inside.includes(jar), look: this.inside.includes(jar) ? 'ok' : undefined,
    }));
  }
  act(id: string): void {
    if (this.grinding) {
      if (id !== 'hadek' && id !== 'heitev') return;
      if (id !== GRIND[this.ground]) {
        this.wrong(() => this.t.ketores.grindMsg, 'ketores');
        this.ground -= this.ground % 4;
        return;
      }
      this.right(undefined, undefined, 'incense');
      if (++this.ground === GRIND.length) this.finish(() => this.t.ketores.done, 'ketores');
      return;
    }
    const jar = id.slice(4) as Jar;
    if (!id.startsWith('jar:') || !this.shelves[this.shelf]!.includes(jar) || this.inside.includes(jar)) return;
    if (jar === 'honey') { this.wrong(() => this.t.ketores.honeyMsg, 'ketoresHoney'); return; }
    if (jar === 'leaven') { this.wrong(() => this.t.ketores.leavenMsg, 'ketoresLeaven'); return; }
    this.inside.push(jar);
    if (jar === 'chelbenah') this.right(() => this.t.ketores.chelbenahMsg, 'ketores');
    else if (jar === 'salt') this.right(() => this.t.ketores.saltMsg, 'ketores');
    else if (jar === 'smoke') this.right(() => this.t.ketores.smokeMsg, 'ketoresSmoke');
    else this.right();
    if (this.shelves[this.shelf]!.every((j) => j === 'honey' || j === 'leaven' || this.inside.includes(j))) this.shelf++;
  }
  stage(): string {
    const mortar = (x: number, y: number, s: number): string => at(x, y,
      `<clipPath id="mgMortar"><path d="M-36-44H36Q34-6 18 0H-18Q-34-6-36-44Z"/></clipPath><path d="M-42-48H42Q39-2 21 4H-21Q-39-2-42-48Z" fill="#9c6a35" stroke="#4d3015" stroke-width="1.4"/><g clip-path="url(#mgMortar)"><rect x="-40" y="-46" width="80" height="50" fill="#2c1a0c"/>${this.inside.map((jar, i) => `<rect x="-40" y="${(-3.2 * (i + 1)).toFixed(1)}" width="80" height="3.4" fill="${this.grinding && this.ground > 3 ? '#8a5a34' : JAR_COLOR[jar]}"/>`).join('')}</g><path d="M-14 4H14L20 12H-20Z" fill="#7c5227"/>`, s);
    if (this.grinding) {
      const down = this.ground % 2 === 1;
      return scene(mortar(160, 124, 1.35)
        + `<g class="mg-pestle" transform="translate(160 ${down ? 84 : 66})"><path d="M-5-60H5L9 14Q0 24-9 14Z" fill="#c79a5b" stroke="#5d3b1f"/></g>`
        + kohen(60, 134, 1.35, { arm: 'forward' })
        + Array.from({ length: Math.floor(this.ground / 2) }, (_, i) => `<circle class="mg-dust" cx="${128 + i * 20}" cy="${34 - (i % 2) * 10}" r="${5 + i}" fill="#d9c8a6" opacity=".35"/>`).join(''));
    }
    return scene(`${mortar(258, 122, 1.02)}<path d="M8 118H206" stroke="#6b4a26" stroke-width="7"/>${this.shelves[this.shelf]!.map((jar, i) => {
      const x = 28 + i * 39;
      const used = this.inside.includes(jar);
      return `<g opacity="${used ? 0.35 : 1}"><path d="M${x - 14} 74H${x + 14}L${x + 16} 110Q${x} 118 ${x - 16} 110Z" fill="#b5764a" stroke="#5d3b1f"/><ellipse cx="${x}" cy="74" rx="14" ry="5" fill="${JAR_COLOR[jar]}" stroke="#5d3b1f"/></g>${used ? '' : hot(x, 92, `jar:${jar}`)}`;
    }).join('')}`);
  }
}

// ------------------------------------------------------------------------------------------- 6. the Menorah (Tamid 3:9, 6:1)

class MenorahGame extends Minigame {
  private phase: 'five' | 'pause' | 'east' | 'oil' | 'evening' = 'five';
  /** Lamps by their number from the east. Lamp 2 is the Ner HaMa'aravi. */
  private readonly clean = new Set<number>();

  goal(): string {
    const { menorah } = this.t;
    return { five: menorah.goalFive, pause: menorah.goalPause, east: menorah.goalEast, oil: menorah.goalOil, evening: menorah.goalEvening }[this.phase];
  }
  progress(): readonly [number, number] {
    return [this.done ? 9 : this.clean.size + { five: 0, pause: 0, east: 1, oil: 1, evening: 2 }[this.phase], 9];
  }
  actions(): MinigameAction[] {
    const { menorah } = this.t;
    if (this.phase === 'pause') return [{ id: 'wait', label: menorah.wait }, { id: 'goOn', label: menorah.goOn }];
    if (this.phase === 'oil') return (['quarter', 'half', 'whole'] as const).map((id) => ({ id, label: menorah[id] }));
    const lamps = this.phase === 'east' ? [1, 2] : [1, 2, 3, 4, 5, 6, 7];
    return lamps.map((i) => ({
      id: `lamp:${i}`, label: String(i), aria: fill(menorah.lamp, i), row: '',
      disabled: this.phase === 'five' && this.clean.has(i), look: this.phase === 'five' && this.clean.has(i) ? 'ok' : undefined,
    }));
  }
  act(id: string): void {
    const lamp = id.startsWith('lamp:') ? Number(id.slice(5)) : 0;
    if (this.phase === 'five' && lamp && !this.clean.has(lamp)) {
      if (lamp <= 2) { this.wrong(() => this.t.menorah.leave, 'menorahFive'); return; }
      this.clean.add(lamp);
      this.right();
      if (this.clean.size === 5) this.phase = 'pause';
    } else if (this.phase === 'pause' && id === 'goOn') this.wrong(() => this.t.menorah.pauseMsg, 'menorahPause');
    else if (this.phase === 'pause' && id === 'wait') { this.right(() => this.t.menorah.pauseMsg, 'menorahPause'); this.phase = 'east'; } else if (this.phase === 'east' && lamp) {
      if (lamp !== 1) { this.wrong(() => this.t.menorah.westMsg, 'menorahWest'); return; }
      this.clean.add(1);
      this.right(() => this.t.menorah.westMsg, 'menorahWest');
      this.phase = 'oil';
    } else if (this.phase === 'oil' && (id === 'quarter' || id === 'whole')) this.wrong(() => this.t.menorah.oilMsg, 'menorahOil');
    else if (this.phase === 'oil' && id === 'half') { this.right(() => this.t.menorah.oilMsg, 'menorahOil'); this.phase = 'evening'; } else if (this.phase === 'evening' && lamp) {
      if (lamp !== 2) { this.wrong(() => this.t.menorah.eveningMsg, 'menorahWest'); return; }
      this.finish(() => this.t.menorah.done, 'menorahDone');
    }
  }
  stage(): string {
    const { menorah } = this.t;
    const x = (i: number): number => 160 + (i - 4) * 44;
    const evening = this.phase === 'evening';
    const lit = (i: number): boolean => this.done || i === 2 || (i === 1 && !this.clean.has(1));
    const arms = [1, 2, 3].map((i) => {
      const y = 62 + (4 - i) * 15;
      return `<path d="M${x(i)} 52L160 ${y}L${x(8 - i)} 52" fill="none" stroke="url(#mgGold)" stroke-width="6" stroke-linejoin="round"/>`;
    }).join('');
    const tappable = this.phase === 'five' || this.phase === 'east' || evening;
    return scene(`<path d="M160 52V126" stroke="url(#mgGold)" stroke-width="8"/>${arms}<path d="M160 118L138 136M160 118L182 136M160 118V138" stroke="url(#mgGold)" stroke-width="6" stroke-linecap="round"/>`
      + [1, 2, 3, 4, 5, 6, 7].map((i) => {
        const dirty = !this.clean.has(i) && !lit(i);
        return `<path d="M${x(i) - 12} 42H${x(i) + 12}Q${x(i) + 9} 54 ${x(i)} 54Q${x(i) - 9} 54 ${x(i) - 12} 42Z" fill="url(#mgGold)" stroke="#6b4f12"/><ellipse cx="${x(i)}" cy="42" rx="12" ry="3.4" fill="${dirty ? '#2a241d' : '#e9d27a'}"/>${dirty ? `<path d="M${x(i) - 6} 41q3-5 6 0t6 0" stroke="#77706a" stroke-width="2.4" fill="none"/>` : ''}${lit(i) ? flame(x(i), 41, 1.05) : ''}${tappable && !(this.phase === 'east' && i > 2) && !(this.phase === 'five' && this.clean.has(i)) ? hot(x(i), 40, `lamp:${i}`) : ''}`;
      }).join('')
      + label(12, 146, esc(menorah.east), 'start') + label(308, 146, esc(menorah.west), 'end'), 'mgNight');
  }
}

// ------------------------------------------------------------------------------------------------ 7. the Tene (Bikkurim 1:3, 3)

/** From the bottom of the basket up. The grapes go around the outside. */
export const TENE_ORDER = ['barley', 'wheat', 'olives', 'dates', 'pomegranates', 'figs', 'grapes'] as const;

class OrchardGame extends Minigame {
  private readonly items = this.shuffle(BIKKURIM_ORCHARD_ITEMS);
  private readonly tied = new Set<string>();
  private packed = 0;
  private basket: 'gold' | 'silver' | 'willow' | null = null;

  private get phase(): 'tie' | 'pack' | 'basket' { return this.tied.size < 7 ? 'tie' : this.packed < 7 ? 'pack' : 'basket'; }
  goal(): string { return { tie: this.t.orchard.goalTie, pack: this.t.orchard.goalPack, basket: this.t.orchard.goalBasket }[this.phase]; }
  progress(): readonly [number, number] { return [this.tied.size + this.packed + Number(this.done), 15]; }
  actions(): MinigameAction[] {
    if (this.phase === 'basket') return (['gold', 'silver', 'willow'] as const).map((id) => ({ id, label: this.t.orchard[id] }));
    const inBasket = TENE_ORDER.slice(0, this.packed) as readonly string[];
    return this.items.filter((it) => this.phase === 'tie' || it.valid).map((it) => {
      const used = this.phase === 'tie' ? this.tied.has(it.id) : inBasket.includes(it.id);
      return { id: `fruit:${it.id}`, label: this.c.fruit(it.id).label, disabled: used, look: used ? 'ok' : undefined };
    });
  }
  act(id: string): void {
    if (this.phase === 'basket') {
      if (id !== 'gold' && id !== 'silver' && id !== 'willow') return;
      this.basket = id;
      this.finish(() => `${id === 'willow' ? this.t.orchard.willowMsg : this.t.orchard.metalMsg} ${this.t.orchard.done}`, 'basket');
      return;
    }
    const kind = id.startsWith('fruit:') ? id.slice(6) : '';
    const item = this.items.find((it) => it.id === kind);
    if (!item) return;
    if (this.phase === 'tie') {
      if (this.tied.has(kind)) return;
      if (!item.valid) { this.wrong(() => this.c.fruit(kind).note, 'species'); return; }
      this.tied.add(kind);
      this.right(() => this.c.fruit(kind).note);
      if (this.tied.size === 7) this.message = null;
    } else if (kind === TENE_ORDER[this.packed]) { this.packed++; this.right(); } else if (item.valid) this.wrong(() => this.t.orchard.packMsg, 'packing');
  }
  stage(): string {
    if (this.phase === 'tie') {
      return scene(`<path d="M0 118Q160 104 320 118V150H0Z" fill="#6f7d49"/><path d="M28 150Q34 90 60 40M290 150Q284 84 262 36" stroke="#6a4a2a" stroke-width="9" fill="none"/><path d="M20 26Q160-26 300 26Q318 74 282 96Q160 120 38 96Q2 74 20 26Z" fill="#41642f"/><path d="M40 34Q160-8 280 34" stroke="#5a823f" stroke-width="10" fill="none" opacity=".6"/>`
        + this.items.map((it, i) => {
          const top = i < 5;
          const [px, py] = top ? [48 + i * 56, 38] : [76 + (i - 5) * 56, 90];
          return `${at(px, py, fruit(it.id), 1.12)}${this.tied.has(it.id) ? `<path d="M${px - 17} ${py + 15}Q${px} ${py + 23} ${px + 17} ${py + 15}M${px} ${py + 19}l-8 9M${px} ${py + 19}l8 9" stroke="#e8d27a" stroke-width="3.4" fill="none" stroke-linecap="round"/>` : hot(px, py, `fruit:${it.id}`)}`;
        }).join(''), 'mgSky', false);
    }
    if (this.phase === 'basket') {
      return scene((['gold', 'silver', 'willow'] as const).map((kind, i) => {
        const x = 62 + i * 98;
        return `${this.basket === kind ? `<circle cx="${x}" cy="86" r="62" fill="url(#mgGlow)"/>` : ''}${at(x, 100, `${basketShell(kind)}${at(-17, -29, fruit('figs'), 0.8)}${at(0, -33, fruit('pomegranates'), 0.8)}${at(17, -29, fruit('figs'), 0.8)}${at(-32, -4, fruit('grapes'), 0.62)}${at(32, -4, fruit('grapes'), 0.62)}`, 1.25)}${this.done ? '' : hot(x, 88, kind, 40)}`;
      }).join(''));
    }
    return scene(`<clipPath id="mgTene"><path d="M98 22H222L206 130H114Z"/></clipPath><path d="M94 20H226L209 134H111Z" fill="#9c7640" stroke="#4d3a1c" stroke-width="2"/><g clip-path="url(#mgTene)"><rect x="90" y="16" width="140" height="120" fill="#34260f"/>${TENE_ORDER.slice(0, Math.min(this.packed, 6)).map((kind, i) => {
      const y = 114 - i * 17;
      return `<rect x="90" y="${y}" width="140" height="16" fill="${LAYER_COLOR[kind]}"/><path d="M92 ${y}q8-5 16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0" fill="none" stroke="#6f9a4c" stroke-width="3"/>${[124, 160, 196].map((fx) => at(fx, y + 8, fruit(kind), 0.42)).join('')}`;
    }).join('')}</g>${this.packed > 6 ? [94, 108, 212, 226].map((gx, i) => at(gx, 56 + (i % 2) * 34, fruit('grapes'), 0.95)).join('') : ''}`);
  }
}

// ----------------------------------------------------------------------------------------- 8. the Tenufah (Bikkurim 3:6, Sukkah 37b)

const SIDES = ['east', 'south', 'west', 'north'] as const;

class TenufahGame extends Minigame {
  private phase: 'lower' | 'wave' | 'lift' | 'set' | 'bow' = 'lower';
  private readonly waved: string[] = [];
  private raised = false;
  private lastMove = '';

  goal(): string {
    const { tenufah } = this.t;
    return { lower: tenufah.goalLower, wave: tenufah.goalWave, lift: tenufah.goalUp, set: tenufah.goalSet, bow: tenufah.bow }[this.phase];
  }
  progress(): readonly [number, number] {
    return [this.done ? 9 : this.waved.length + Number(this.raised) + { lower: 0, wave: 1, lift: 1, set: 2, bow: 3 }[this.phase], 9];
  }
  actions(): MinigameAction[] {
    const { tenufah } = this.t;
    if (this.phase === 'lower') return [{ id: 'early', label: tenufah.early }, { id: 'lower', label: tenufah.lower }];
    if (this.phase === 'set') return [{ id: 'set', label: tenufah.set }, { id: 'home', label: tenufah.home }];
    if (this.phase === 'bow') return [{ id: 'bow', label: tenufah.bow, look: 'primary' }];
    return [...SIDES, 'up' as const, 'down' as const].map((id) => ({ id, label: tenufah[id], look: this.waved.includes(id) || (id === 'up' && this.raised) ? 'ok' : undefined }));
  }
  key(code: string): string | null {
    if (this.phase === 'wave') return ({ ArrowUp: 'north', ArrowDown: 'south', ArrowLeft: 'west', ArrowRight: 'east' } as Record<string, string>)[code] ?? null;
    if (this.phase === 'lift') return ({ ArrowUp: 'up', ArrowDown: 'down' } as Record<string, string>)[code] ?? null;
    return null;
  }
  drag(dx: number, dy: number): string | null {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return null;
    return this.key(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp'));
  }
  act(id: string): void {
    const { t } = this;
    this.lastMove = '';
    if (this.phase === 'lower') {
      if (id === 'early') this.wrong(() => this.t.tenufah.earlyMsg, 'tenufah');
      else if (id === 'lower') { this.phase = 'wave'; this.right(() => this.t.tenufah.earlyMsg, 'tenufah'); }
    } else if (this.phase === 'wave' || this.phase === 'lift') {
      if (!(id in t.tenufah)) return;
      if (id === 'up' || id === 'down') {
        if (this.phase === 'wave' || (id === 'down' && !this.raised)) { this.wrong(() => (this.phase === 'wave' ? this.t.tenufah.upMsg : this.t.tenufah.goalUp), 'tenufahWay'); return; }
        if (id === 'up' && this.raised) return;
        this.lastMove = id;
        if (id === 'up') { this.raised = true; this.right(() => this.t.tenufah.v5, 'mikra'); } else { this.phase = 'set'; this.right(() => this.t.tenufah.v6, 'mikra'); }
      } else if ((SIDES as readonly string[]).includes(id)) {
        if (this.waved.includes(id)) { this.say(null, () => this.t.tenufah.againMsg); return; }
        this.waved.push(id);
        this.lastMove = id;
        const verse = `v${this.waved.length}` as 'v1' | 'v2' | 'v3' | 'v4';
        this.right(() => this.t.tenufah[verse], 'mikra');
        if (this.waved.length === 4) this.phase = 'lift';
      }
    } else if (this.phase === 'set') {
      if (id === 'home') this.wrong(() => this.t.tenufah.setMsg, 'tenufah');
      else if (id === 'set') { this.phase = 'bow'; this.right(() => this.t.tenufah.setMsg, 'tenufah'); }
    } else if (id === 'bow') { this.c.sfx('bow'); this.finish(() => this.t.tenufah.done, 'tenufahWay'); }
  }
  stage(): string {
    const { tenufah } = this.t;
    const full = at(0, 0, `${basketShell('willow')}${at(-15, -28, fruit('figs'), 0.8)}${at(0, -31, fruit('pomegranates'), 0.8)}${at(15, -28, fruit('dates'), 0.8)}${at(-30, -4, fruit('grapes'), 0.6)}${at(30, -4, fruit('grapes'), 0.6)}`);
    if (this.phase === 'lower') return scene(`${kohen(232, 136, 1.7, { arm: 'forward' })}${at(120, 136, '<ellipse cx="-4.6" rx="4" ry="1.8" fill="#d9a77f"/><ellipse cx="4.6" rx="4" ry="1.8" fill="#d9a77f"/><path d="M-11.5-1L-8.4-34Q0-39.5 8.4-34L11.5-1Q0 2-11.5-1Z" fill="#b9966a"/><path d="M-4-36L-7-3M4-36L7-3" stroke="#f3eee2" stroke-width="3"/><circle cy="-42" r="6.6" fill="#d9a77f"/><path d="M-6.4-42Q-6-31 0-29Q6-31 6.4-42Q0-37-6.4-42Z" fill="#6a4a2f"/><path d="M-7.6-43Q-8-52 0-52Q8-52 7.6-43Q0-46-7.6-43Z" fill="#f3eee2"/>', 1.7)}${at(142, 58, full, 0.72)}`);
    if (this.phase === 'set' || this.phase === 'bow') {
      const set = this.phase === 'bow';
      return scene(`${altar(214, 132, 1.35)}${at(set ? 142 : 74, set ? 112 : 92, full, 0.95)}${set ? '' : kohen(74, 136, 1.4, { arm: 'forward' })}`);
    }
    const spot: Readonly<Record<string, readonly [number, number, 'start' | 'middle' | 'end']>> = { north: [160, 15, 'middle'], south: [160, 146, 'middle'], east: [306, 80, 'end'], west: [14, 80, 'start'] };
    const arrow = (side: string, d: string): string => `<path d="${d}" class="mg-way${this.waved.includes(side) ? ' is-ok' : ''}"/>`;
    return scene(`<circle cx="160" cy="78" r="58" fill="#000" opacity=".22"/>`
      + arrow('north', 'M160 48V24m-7 8l7-8l7 8') + arrow('south', 'M160 108v22m-7-8l7 8l7-8') + arrow('east', 'M206 78h44m-9-8l9 8l-9 8') + arrow('west', 'M114 78H70m9-8l-9 8l9 8')
      + (this.phase === 'lift' ? '' : SIDES.map((side) => label(spot[side]![0], spot[side]![1], esc(tenufah[side]), spot[side]![2])).join(''))
      + `<g transform="translate(160 84)"><g class="mg-basket${this.lastMove ? ` is-${this.lastMove}` : ''}" data-mg-drag>${full}<circle r="40" cy="-6" fill="transparent"/></g></g>`, 'mgStone', false);
  }
}

// ----------------------------------------------------------------------------------------------- 9. the garments (Yoma 3, 7)

type Dress = 'gold' | 'white' | 'own';
/** The five services of the day with their garments, and then his own clothes. */
const SERVICES: readonly Dress[] = ['gold', 'white', 'gold', 'white', 'gold', 'own'];
/** All that he does at the changes: five immersions, ten washings of the hands and feet (Yoma 3:3). */
export const GARMENT_ORDER: readonly { do: 'wash' | 'immerse' | Dress; service: number }[] = SERVICES.flatMap((dress, service) => [
  ...(service === 0 ? [] : [{ do: 'wash' as const, service }]),
  ...(dress === 'own' ? [] : [{ do: 'immerse' as const, service }]),
  { do: dress, service },
  ...(dress === 'own' ? [] : [{ do: 'wash' as const, service }]),
]);

class GarmentsGame extends Minigame {
  private i = 0;
  private count(what: string): number { return GARMENT_ORDER.slice(0, this.i).filter((s) => s.do === what).length; }
  private get step() { return GARMENT_ORDER[Math.min(this.i, GARMENT_ORDER.length - 1)]!; }
  goal(): string { return fill(this.t.garments.goal, this.t.garments[`s${this.step.service + 1}` as 's1']); }
  note(): string { return `${fill(this.t.garments.immersions, this.count('immerse'))} · ${fill(this.t.garments.washings, this.count('wash'))}`; }
  progress(): readonly [number, number] { return [this.i, GARMENT_ORDER.length]; }
  actions(): MinigameAction[] { return (['wash', 'immerse', 'gold', 'white', 'own'] as const).map((id) => ({ id, label: this.t.garments[id] })); }
  act(id: string): void {
    const want = this.step.do;
    if (!['wash', 'immerse', 'gold', 'white', 'own'].includes(id)) return;
    if (id !== want) {
      const dressing = id === 'gold' || id === 'white' || id === 'own';
      const why = this.step.service === SERVICES.length - 1
        ? 'lastMsg'
        : dressing && want !== 'wash' && want !== 'immerse'
          ? 'garmentMsg'
          : this.i === 0
            ? 'firstMsg'
            : 'orderMsg';
      this.wrong(() => this.t.garments[why], 'garments');
      return;
    }
    this.right(undefined, undefined, id === 'immerse' ? 'mikveh' : id === 'wash' ? 'water' : 'interact');
    if (++this.i === GARMENT_ORDER.length) this.finish(() => this.t.garments.done, 'garments');
  }
  stage(): string {
    const last = GARMENT_ORDER.slice(0, this.i).reverse().find((s) => s.do === 'gold' || s.do === 'white' || s.do === 'own')?.do ?? 'own';
    const bathing = this.i > 0 && GARMENT_ORDER[this.i - 1]!.do === 'immerse';
    const pips = (y: number, total: number, now: number, color: string): string => Array.from({ length: total }, (_, k) =>
      `<circle cx="${160 + (k - (total - 1) / 2) * 15}" cy="${y}" r="5" fill="${k < now ? color : 'none'}" stroke="${color}" stroke-width="1.4"/>`).join('');
    const man = bathing
      ? '<path d="M118 62H202V136H118Z" fill="#f6f1e6"/><path d="M118 62q10 7 21 0t21 0t21 0t21 0M130 66V136M146 66V136M162 66V136M178 66V136M192 66V136" stroke="#d2c8b2" fill="none" stroke-width="1.4"/><path d="M112 58V138M208 58V138" stroke="#8a6a42" stroke-width="4"/>'
      : last === 'gold' ? kohenGadolGold(160, 136, 1.42) : kohen(160, 136, 1.42, last === 'own' ? { robe: '#a98f6c', sash: false, hat: false } : {});
    return scene(`<path d="M14 104H92V140H14Z" fill="#cdbf9f"/><path d="M22 110H84V138H22Z" fill="#2f7f9c"/><path class="mg-shimmer" d="M24 118q8-5 16 0t16 0t16 0t10 0M24 128q8-5 16 0t16 0t16 0t10 0" stroke="#9fdcec" stroke-width="1.8" fill="none"/>${at(264, 138, '<path d="M-13 0H13L7-14H-7Z" fill="url(#mgGold)"/><path d="M-22-42H22Q18-14 0-14Q-18-14-22-42Z" fill="url(#mgGold)" stroke="#6b4f12"/><ellipse cy="-42" rx="22" ry="5" fill="#7fc4d8" stroke="#f7dd8a" stroke-width="1.6"/><path d="M-22-28h-7v5M22-28h7v5" stroke="#d4af37" stroke-width="3" fill="none"/>')}${man}`
      + pips(16, 5, this.count('immerse'), '#6ed2ea') + pips(34, 10, this.count('wash'), '#f3cf6a'));
  }
}

// ---------------------------------------------------------------------------------------------------- 10. the lots (Yoma 4:1)

class KalpiGame extends Minigame {
  readonly timed = true;
  private phase: 'shake' | 'draw' | 'raise' | 'place' = 'shake';
  private shakes = 0;
  private hand: 'left' | 'right' | null = null;
  private alone = 0;
  private side: 'right' | 'left' = 'right';

  get running(): boolean { return this.phase === 'draw' && this.hand !== null && !this.c.calm; }
  calmChanged(): void { this.hand = null; }
  goal(): string {
    const { kalpi } = this.t;
    return { shake: kalpi.goalShake, draw: kalpi.goalDraw, raise: this.side === 'right' ? kalpi.callRight : kalpi.callLeft, place: kalpi.goalPlace }[this.phase];
  }
  progress(): readonly [number, number] { return [this.done ? 6 : this.shakes + { shake: 0, draw: 0, raise: 1, place: 2 }[this.phase], 6]; }
  actions(): MinigameAction[] {
    const { kalpi } = this.t;
    if (this.phase === 'shake') return [{ id: 'shake', label: kalpi.shake, kind: 'press', look: 'primary' }];
    if (this.phase === 'draw') {
      return [
        { id: 'left', label: kalpi.left, kind: 'press', look: this.hand === 'left' ? 'on' : undefined },
        { id: 'right', label: kalpi.right, kind: 'press', look: this.hand === 'right' ? 'on' : undefined },
        { id: 'both', label: kalpi.both },
      ];
    }
    if (this.phase === 'raise') return [{ id: 'raiseLeft', label: kalpi.raiseLeft }, { id: 'raiseRight', label: kalpi.raiseRight }];
    return [{ id: 'same', label: kalpi.same }, { id: 'cross', label: kalpi.cross }];
  }
  key(code: string): string | null {
    if (this.phase === 'draw') return code === 'ArrowLeft' ? 'left' : code === 'ArrowRight' ? 'right' : code === 'ArrowUp' ? 'both' : null;
    if (this.phase === 'raise') return code === 'ArrowLeft' ? 'raiseLeft' : code === 'ArrowRight' ? 'raiseRight' : null;
    return null;
  }
  act(id: string): void {
    if (this.phase === 'shake' && id === 'shake') {
      this.right(undefined, undefined, 'coin');
      if (++this.shakes === 3) this.phase = 'draw';
    } else if (this.phase === 'draw' && (id === 'left' || id === 'right' || id === 'both')) {
      if (id !== 'both' && (this.hand === null || this.hand === id)) {
        if (this.hand === null) { this.hand = id; this.alone = 0; this.message = null; }
        return;
      }
      this.side = this.c.replay && this.c.rng() < 0.5 ? 'left' : 'right';
      this.phase = 'raise';
      this.right(undefined, undefined, 'success');
    } else if (this.phase === 'raise' && (id === 'raiseRight' || id === 'raiseLeft')) {
      if ((id === 'raiseRight') !== (this.side === 'right')) { this.wrong(() => this.t.kalpi.raiseMsg, 'kalpi'); return; }
      this.phase = 'place';
      this.right(() => (this.side === 'right' ? this.t.kalpi.saidRight : this.t.kalpi.saidLeft), 'kalpi');
    } else if (this.phase === 'place') {
      if (id === 'cross') this.wrong(() => this.t.kalpi.placeMsg, 'kalpiPlace');
      else if (id === 'same') this.finish(() => (this.side === 'right' ? this.t.kalpi.doneRight : this.t.kalpi.doneLeft), 'kalpiSign');
    }
  }
  tick(dt: number): boolean {
    this.alone += dt;
    if (this.alone < 0.7) return false;
    this.hand = null;
    this.wrong(() => this.t.kalpi.oneMsg, 'kalpi');
    return true;
  }
  stage(): string {
    const drawn = this.phase === 'raise' || this.phase === 'place';
    const lot = (x: number, y: number, holy: boolean): string => `<rect x="${x - 26}" y="${y - 13}" width="52" height="26" rx="4" fill="url(#mgGold)" stroke="#6b4f12" stroke-width="1.4"/><text class="mg-lot" x="${x}" y="${y + 5}" text-anchor="middle">${holy ? 'לה׳' : 'לעזאזל'}</text>`;
    const hand = (x: number, y: number, flip: number): string => at(x, y, `<g transform="scale(${flip} 1)"><path d="M-13 54L-12 16Q-14 2-7 0Q2-4 10 2Q15 8 13 18L14 54Z" fill="#f3eee2"/><path d="M-10 16Q-15 4-9-4Q0-12 9-4Q14 4 11 16Q0 22-10 16Z" fill="#d9a77f"/><path d="M-9 2Q-17-4-14-10" stroke="#d9a77f" stroke-width="5" stroke-linecap="round" fill="none"/></g>`);
    const up = this.done || this.phase === 'place';
    const leftY = drawn ? (up && this.side === 'left' && !this.done ? 34 : 56) : this.hand === 'left' ? 60 : 88;
    const rightY = drawn ? (up && this.side === 'right' && !this.done ? 34 : 56) : this.hand === 'right' ? 60 : 88;
    const goats = goat(46, 118, 1.15) + `<g transform="translate(274 118) scale(-1.15 1.15)">${goat(0, 0, 1)}</g>`;
    const shaking = this.phase === 'shake' && this.shakes > 0 ? ` class="mg-shake-${this.shakes % 2}"` : '';
    return scene(`${goats}<g${shaking}><path d="M128 58H192L198 128H122Z" fill="#8a5a2e" stroke="#4a2d12" stroke-width="2"/><path d="M130 76H190M127 98H193M124 118H196" stroke="#6b431f" stroke-width="1.6"/><ellipse cx="160" cy="58" rx="32" ry="8" fill="#1c1008" stroke="#a9743f" stroke-width="3"/></g>`
      + (this.phase === 'shake' ? '' : this.done
        ? lot(46, 80, this.side === 'left') + lot(274, 80, this.side === 'right')
        : `${hand(drawn ? 116 : 142, leftY, 1)}${hand(drawn ? 204 : 178, rightY, -1)}${drawn ? lot(116, leftY - 14, this.side === 'left') + lot(204, rightY - 14, this.side === 'right') : ''}`));
  }
}

// ------------------------------------------------------------------------------------------- 11. the sprinklings (Yoma 5:3-4)

class HazaosGame extends Minigame {
  readonly timed = true;
  private phase: 'first' | 'count' = 'first';
  private downs = 0;
  private clock = 0;
  /** The count is written out for the first ones only. After that the player keeps it. */
  private static readonly HELPED = 3;

  get running(): boolean { return this.phase === 'count' && !this.c.calm && !this.done; }
  calmChanged(): void { this.clock = 0; }
  private get light(): number { return Math.sin((this.clock / 1.9) * Math.PI * 2); }
  goal(): string { return this.phase === 'first' ? this.t.hazaos.goalFirst : this.t.hazaos.goalCount; }
  progress(): readonly [number, number] { return this.done ? [8, 8] : [Number(this.phase === 'count') + Math.min(this.downs, HazaosGame.HELPED), 8]; }
  actions(): MinigameAction[] {
    const { hazaos } = this.t;
    return this.phase === 'first'
      ? [{ id: 'up', label: hazaos.up }, { id: 'down', label: hazaos.down }]
      : [{ id: 'down', label: hazaos.down, kind: 'press' }, { id: 'finish', label: hazaos.finish }];
  }
  key(code: string): string | null { return code === 'ArrowUp' ? 'up' : code === 'ArrowDown' ? 'down' : null; }
  private say8(count: number): () => string {
    return () => this.t.hazaos.count.split('|')[count] ?? '';
  }
  act(id: string): void {
    if (this.phase === 'first') {
      if (id === 'down') this.wrong(() => this.t.hazaos.firstMsg, 'hazaos');
      else if (id === 'up') { this.phase = 'count'; this.right(this.say8(0), 'hazaos'); }
      return;
    }
    if (id === 'down') {
      if (this.running && Math.abs(this.light) > 0.5) { this.streak = 0; this.say(null, () => this.t.hazaos.beat); return; }
      this.downs++;
      if (this.downs > 7) { this.downs = 0; this.wrong(() => this.t.hazaos.many, 'hazaos'); return; }
      this.right(this.downs <= HazaosGame.HELPED ? this.say8(this.downs) : () => this.t.hazaos.heart, 'hazaos');
    } else if (id === 'finish') {
      if (this.downs === 7) this.finish(() => this.t.hazaos.done, 'hazaosWhy');
      else { const { downs } = this; this.wrong(() => fill(this.t.hazaos.few, downs), 'hazaos'); }
    }
  }
  tick(dt: number): boolean { this.clock += dt; return false; }
  live(stage: ParentNode): void { stage.querySelector('.mg-beat')?.setAttribute('cx', (160 + this.light * 92).toFixed(1)); }
  stage(): string {
    const shown = this.done ? 7 : Math.min(this.downs, HazaosGame.HELPED);
    return scene('<path d="M128 24Q160 12 192 24" fill="none" stroke="url(#mgGold)" stroke-width="1.5" stroke-dasharray="3 3" opacity=".65"/><path d="M160 32V122" stroke="#d4af37" stroke-width="1.2" stroke-dasharray="2 5" opacity=".45"/><ellipse cx="160" cy="126" rx="44" ry="5" fill="#463729" opacity=".65"/>'
      + (this.phase === 'count' ? drop(160, 22, '#e2b53e', 1.5) : '')
      + Array.from({ length: shown }, (_, i) => drop(160, 46 + i * 10, '#c8463f', 1.1)).join('')
      + `${at(72, 134, basin('gold', true), 1.7)}${at(222, 100, '<g transform="rotate(-18)"><path d="M10 44L6 14L30 6L46 40Z" fill="#f3eee2"/><path d="M8 18Q0 2 10-4Q24-8 30 8Q24 18 8 18Z" fill="#d9a77f"/><path d="M8 2L-16-14" stroke="#d9a77f" stroke-width="6" stroke-linecap="round"/></g>')}`
      + (this.running ? `<rect x="64" y="136" width="192" height="8" rx="4" fill="#000" opacity=".55"/><rect x="114" y="136" width="92" height="8" rx="4" fill="#49d17c" opacity=".55"/><circle class="mg-beat" cx="${(160 + this.light * 92).toFixed(1)}" cy="140" r="7" fill="#fff3c4" stroke="#d4af37" stroke-width="2"/>` : ''), 'mgNight');
  }
}

// ---------------------------------------------------------------------------------------------------- 12. the Nisuch (Sukkah 4:9)

class NisuchGame extends Minigame {
  readonly timed = true;
  private phase: 'bowl' | 'raise' | 'pour' = 'bowl';
  private readonly left = { water: 1, wine: 1 };
  private readonly pouring = { water: false, wine: false };
  private warned = false;
  private clock = 0;
  /** How far one jug may run ahead of the other. */
  private static readonly SLACK = 0.21;

  get running(): boolean { return this.phase === 'pour' && !this.done && (this.pouring.water || this.pouring.wine); }
  calmChanged(): void { this.pouring.water = this.pouring.wine = false; }
  goal(): string { return { bowl: this.t.nisuch.goalBowl, raise: this.t.nisuch.goalRaise, pour: this.t.nisuch.goalPour }[this.phase]; }
  progress(): readonly [number, number] { return [this.done ? 5 : { bowl: 0, raise: 1, pour: 2 }[this.phase] + Math.floor((2 - this.left.water - this.left.wine) * 1.5), 5]; }
  actions(): MinigameAction[] {
    const { nisuch } = this.t;
    if (this.phase === 'bowl') return [{ id: 'west', label: nisuch.west }, { id: 'east', label: nisuch.east }];
    if (this.phase === 'raise') return [{ id: 'low', label: nisuch.low }, { id: 'raise', label: nisuch.raise }];
    const kind = this.c.calm ? undefined : 'hold';
    return [{ id: 'water', label: nisuch.water, kind }, { id: 'wine', label: nisuch.wine, kind }];
  }
  key(code: string): string | null { return this.phase !== 'pour' ? null : code === 'ArrowLeft' ? 'water' : code === 'ArrowRight' ? 'wine' : null; }
  act(id: string): void {
    if (this.phase === 'bowl') {
      if (id === 'east') this.wrong(() => this.t.nisuch.bowlMsg, 'nisuch');
      else if (id === 'west') { this.phase = 'raise'; this.right(() => this.t.nisuch.bowlMsg, 'nisuch'); }
    } else if (this.phase === 'raise') {
      if (id === 'low') this.wrong(() => this.t.nisuch.raiseMsg, 'nisuch');
      else if (id === 'raise') { this.phase = 'pour'; this.right(() => this.t.nisuch.raiseMsg, 'nisuch'); }
    } else {
      const [what, how] = id.split(':') as ['water' | 'wine', string | undefined];
      if (what !== 'water' && what !== 'wine') return;
      if (how === 'up') this.pouring[what] = false;
      else if (how === 'down' && !this.c.calm) { this.pouring[what] = true; this.c.sfx('water'); } else if (!how) { this.pour(what, 0.2); if (!this.done) this.c.sfx('water'); }
    }
  }
  private pour(what: 'water' | 'wine', amount: number): boolean {
    const other = what === 'water' ? 'wine' : 'water';
    if (this.left[what] <= 0) return false;
    const next = Math.max(0, this.left[what] - amount);
    if (this.left[other] - next > NisuchGame.SLACK) {
      if (this.warned) return false;
      this.warned = true;
      this.wrong(() => (what === 'water' ? this.t.nisuch.waterMsg : this.t.nisuch.wineMsg), 'nisuch');
      return true;
    }
    this.left[what] = next < 0.001 ? 0 : next;
    if (this.left.water === 0 && this.left.wine === 0) {
      this.pouring.water = this.pouring.wine = false;
      this.finish(() => this.t.nisuch.done, 'nisuch');
      return true;
    }
    if (this.left[what] - this.left[other] > -NisuchGame.SLACK / 2 && this.warned) { this.warned = false; this.message = null; return true; }
    return false;
  }
  tick(dt: number): boolean {
    this.clock += dt;
    // Neither jug runs quite evenly, so the player has to keep watching both.
    const flow = { water: 0.17 * (1 + 0.3 * Math.sin(this.clock * 2.1)), wine: 0.14 * (1 + 0.3 * Math.cos(this.clock * 1.7)) };
    let again = false;
    for (const what of ['water', 'wine'] as const) if (this.pouring[what] && !this.done) again = this.pour(what, flow[what] * dt) || again;
    return again;
  }
  live(stage: ParentNode): void {
    for (const what of ['water', 'wine'] as const) {
      stage.querySelector(`.mg-jug-${what}`)?.setAttribute('height', (44 * this.left[what]).toFixed(1));
      stage.querySelector(`.mg-jug-${what}`)?.setAttribute('y', (62 - 44 * this.left[what]).toFixed(1));
      stage.querySelector(`.mg-flow-${what}`)?.setAttribute('opacity', this.pouring[what] ? '1' : '0');
    }
  }
  stage(): string {
    const { nisuch } = this.t;
    const side = (what: 'water' | 'wine', x: number): string => {
      const color = what === 'water' ? '#7fd0e8' : '#8b1f3f';
      const level = 44 * this.left[what];
      return `<rect x="${x - 20}" y="16" width="40" height="48" rx="8" fill="#1a130c" stroke="url(#mgGold)" stroke-width="3"/><clipPath id="mgJug${what}"><rect x="${x - 18}" y="18" width="36" height="44" rx="6"/></clipPath><rect clip-path="url(#mgJug${what})" class="mg-jug-${what}" x="${x - 18}" y="${(62 - level).toFixed(1)}" width="36" height="${level.toFixed(1)}" fill="${color}"/><path d="M${x - 3} 64h6v5h-6z" fill="#d4af37"/>`
        + `<path class="mg-flow-${what}" d="M${x} 69V102" stroke="${color}" stroke-width="${what === 'water' ? 4 : 6}" stroke-linecap="round" opacity="${this.pouring[what] ? 1 : 0}"/>`
        + `<path d="M${x - 32} 98H${x + 32}Q${x + 26} 122 ${x} 122Q${x - 26} 122 ${x - 32} 98Z" fill="url(#mgSilver)" stroke="#5f6a75"/><ellipse cx="${x}" cy="98" rx="32" ry="6" fill="${this.left[what] < 0.98 ? color : '#69747f'}" stroke="#eef2f5" stroke-width="1.4"/><circle cx="${x}" cy="116" r="${what === 'water' ? 2 : 3.4}" fill="#14100a"/>`
        + (this.phase === 'bowl' ? '' : label(x, 144, esc(nisuch[what])));
    };
    return scene(`<path d="M0 122H320V150H0Z" fill="#d9d0bb"/><path d="M286 122V96H312V122Z" fill="#e9e3d4" stroke="#a89f8a"/>${side('water', 104)}${side('wine', 208)}`
      + (this.phase === 'bowl' ? hot(104, 108, 'west', 32) + hot(208, 108, 'east', 32) + label(104, 144, esc(this.t.menorah.west)) + label(208, 144, esc(this.t.menorah.east)) : ''), 'mgSky', false);
  }
}

// ----------------------------------------------------------------------------------------- 13. the trumpets (Sukkah 4:9, 5:4-5)

/** Seconds of a long sound, and the most that a short one of the Teruah may last. */
const LONG = 0.9;
const SHORT = 0.5;

class TrumpetsGame extends Minigame {
  readonly timed = true;
  private phase = 0;
  private taps = 0;
  private held = 0;
  private down = false;

  get running(): boolean { return this.down; }
  calmChanged(): void { this.down = false; this.held = 0; this.taps = 0; }
  goal(): string {
    const i = Math.min(this.phase, 2) + 1;
    return this.t.trumpets[`${this.c.calm ? 'turn' : 'goal'}${i}` as 'goal1'];
  }
  progress(): readonly [number, number] { return [this.phase, 3]; }
  actions(): MinigameAction[] {
    const { trumpets } = this.t;
    return this.c.calm
      ? [{ id: 'long', label: trumpets.long }, { id: 'broken', label: trumpets.broken }]
      : [{ id: 'sound', label: trumpets.sound, kind: 'hold', look: 'primary' }];
  }
  private next(): void {
    this.taps = 0;
    this.phase++;
    this.c.effect('trumpet');
    this.right(undefined, undefined, 'trumpet');
    if (this.phase === 3) this.finish(() => this.t.trumpets.done, 'trumpets');
  }
  act(id: string): void {
    if (this.done) return;
    if (this.c.calm) {
      if (id !== 'long' && id !== 'broken') return;
      if ((id === 'broken') === (this.phase === 1)) this.next();
      else this.wrong(() => this.t.trumpets.orderMsg, 'trumpets');
      return;
    }
    if (id === 'sound:down') { this.down = true; this.held = 0; this.message = null; return; }
    if (id !== 'sound:up' && id !== 'sound') return;
    const held = id === 'sound' ? 0.1 : this.down ? this.held : -1;
    this.down = false;
    this.held = 0;
    if (held < 0) return;
    if (this.phase === 1) {
      if (held > SHORT) { this.taps = 0; this.wrong(() => this.t.trumpets.longMsg, 'trumpets'); } else if (++this.taps === 3) this.next(); else this.c.sfx('interact');
    } else if (held >= LONG) this.next();
    else this.wrong(() => this.t.trumpets.shortMsg, 'trumpets');
  }
  /** A long sound is as long as the finger held it, also on a slow device. */
  tick(dt: number, real = dt): boolean { this.held += real; return false; }
  live(stage: ParentNode): void {
    const long = this.phase !== 1;
    stage.querySelector('.mg-breath')?.setAttribute('width', (160 * Math.min(1, this.held / (LONG * 1.25))).toFixed(1));
    stage.querySelector('.mg-breath')?.setAttribute('fill', (long ? this.held >= LONG : this.held <= SHORT) ? '#49d17c' : '#f3cf6a');
    stage.querySelector('.mg-waves')?.setAttribute('opacity', this.down ? '1' : '0');
  }
  stage(): string {
    const waves = '<path d="M206 40Q216 52 206 64M218 32Q234 52 218 72M230 24Q252 52 230 80" stroke="#fff3c4" stroke-width="3" fill="none" stroke-linecap="round"/>';
    const sounds = [0, 1, 2].map((i) => {
      const x = 48 + i * 100;
      const color = i < this.phase ? '#49d17c' : i === this.phase ? '#f3cf6a' : '#7d7361';
      return i === 1
        ? [0, 1, 2].map((k) => `<rect x="${x + k * 9}" y="116" width="6" height="7" rx="3" fill="${this.phase === 1 && k < this.taps ? '#49d17c' : color}"/>`).join('')
        : `<rect x="${x - 14}" y="116" width="52" height="7" rx="3.5" fill="${color}"/>`;
    }).join('');
    return scene(`<path d="M250 128V54Q280 22 310 54V128Z" fill="#241a10" stroke="#d8ccb0" stroke-width="7"/>${kohen(26, 110, 1.3)}${trumpet(42, 50, 1.6, -9)}${kohen(78, 114, 1.42)}${trumpet(96, 55, 1.6, 3)}<g class="mg-waves" opacity="0">${waves}</g>`
      + sounds + (this.c.calm || this.done ? '' : `<rect x="80" y="134" width="160" height="8" rx="4" fill="#000" opacity=".5"/><rect class="mg-breath" x="80" y="134" width="0" height="8" rx="4" fill="#f3cf6a"/>${this.phase === 1 ? '' : `<path d="M${80 + 160 / 1.25} 131v14" stroke="#fff" stroke-width="2"/>`}`), 'mgSky');
  }
}

// -------------------------------------------------------------------------------------------------- 14. the choir (Arachin 2:3-6)

type Instrument = 'kinnor' | 'nevel' | 'cymbal';
const INSTRUMENTS: readonly Instrument[] = ['kinnor', 'nevel', 'cymbal'];
const MOST: Readonly<Record<Instrument, number>> = { kinnor: 12, nevel: 8, cymbal: 3 };

class OrchestraGame extends Minigame {
  private readonly have: Record<Instrument, number> = { kinnor: 0, nevel: 0, cymbal: 0 };
  private get total(): number { return this.have.kinnor + this.have.nevel + this.have.cymbal; }
  goal(): string { return this.t.orchestra.goal; }
  note(): string { return fill(this.t.orchestra.levi, this.total); }
  progress(): readonly [number, number] { return [Math.min(12, this.total), 12]; }
  actions(): MinigameAction[] {
    const { orchestra } = this.t;
    return [
      ...INSTRUMENTS.flatMap((k): MinigameAction[] => [
        { id: `less:${k}`, label: '−', aria: `${orchestra[k]}: ${orchestra.remove}`, row: `${orchestra[k]}: ${this.have[k]}`, disabled: this.have[k] === 0 },
        { id: `add:${k}`, label: '+', aria: fill(orchestra.add, orchestra[k]), row: `${orchestra[k]}: ${this.have[k]}`, disabled: this.have[k] === MOST[k] },
      ]),
      { id: 'begin', label: orchestra.begin, look: 'primary' },
    ];
  }
  act(id: string): void {
    const [verb, what] = id.split(':') as [string, Instrument | undefined];
    if (what && INSTRUMENTS.includes(what)) {
      this.have[what] = clamp(this.have[what] + (verb === 'add' ? 1 : -1), 0, MOST[what]);
      this.message = null;
      this.c.sfx('interact');
      return;
    }
    if (id !== 'begin') return;
    const { kinnor, nevel, cymbal } = this.have;
    const why = cymbal !== 1 ? 'cymbalMsg' : nevel < 2 ? 'nevelFew' : nevel > 6 ? 'nevelMany' : kinnor < 9 ? 'kinnorFew' : null;
    if (!why) { this.finish(() => this.t.orchestra.done, 'choir'); return; }
    const few = this.total < 12;
    this.wrong(() => `${few ? `${this.t.orchestra.fewMsg} ` : ''}${this.t.orchestra[why]}`, 'choir');
  }
  stage(): string {
    const players: Instrument[] = INSTRUMENTS.flatMap((k) => Array<Instrument>(this.have[k]).fill(k));
    const perRow = 12;
    return scene(`<path d="M0 66H320V84H0ZM0 100H320V118H0Z" fill="#b5a686"/><path d="M0 84H320M0 118H320" stroke="#6f6247" stroke-width="2"/>`
      + players.map((k, i) => {
        const row = Math.floor(i / perRow);
        const x = 18 + (i % perRow) * 25.8;
        const y = row === 0 ? 84 : 120;
        return `${kohen(x, y, 0.92, { sash: false, robe: '#f4f0e8' })}${at(x, y - 18, instrument(k), 0.95)}`;
      }).join(''), 'mgNight');
  }
}

// ------------------------------------------------------------------------------------------------- 15. the signal (Tamid 7:3)

class SignalGame extends Minigame {
  readonly timed = true;
  private event = 0;
  private round = 0;
  private clock = 0;
  private next = 1.4;

  private get ready(): boolean { return this.started || this.c.calm; }
  get running(): boolean { return this.started && !this.c.calm && !this.done; }
  calmChanged(): void { super.calmChanged(); this.event = 0; this.clock = 0; }
  goal(): string { return this.t.signal.goal; }
  note(): string { return this.ready ? this.t.signal[`e${this.event}` as 'e0'] : ''; }
  progress(): readonly [number, number] { return [this.done ? 2 : this.round, 2]; }
  actions(): MinigameAction[] {
    const { signal } = this.t;
    if (!this.ready) return [this.startAction()];
    const sing: MinigameAction = { id: 'sing', label: signal.sing, kind: 'press', look: 'primary' };
    return this.c.calm ? [{ id: 'wait', label: signal.wait }, sing] : [sing];
  }
  private schedule(): void { this.clock = 0; this.next = this.round === 0 ? this.between(1, 2) : this.between(0.55, 1.7); }
  private advance(): void {
    if (this.event < 4) {
      this.event++;
      this.c.sfx(({ 1: 'trumpet', 2: 'water', 3: 'interact', 4: 'ox_bell' } as Record<number, SfxKind>)[this.event]!);
      this.message = null;
    } else this.say(null, () => this.t.signal.late);
  }
  act(id: string): void {
    if (id === 'start') { this.started = true; this.event = 0; this.message = null; this.schedule(); this.c.sfx('interact'); return; }
    if (!this.ready || this.done) return;
    if (id === 'wait' && this.c.calm) { this.advance(); return; }
    if (id !== 'sing') return;
    if (this.event < 4) {
      this.wrong(() => this.t.signal.early, 'signal');
      this.event = 0;
      this.schedule();
    } else if (++this.round === 2) this.finish(() => this.t.signal.done, 'signal');
    else { this.right(() => this.t.signal.round, 'signal', 'success'); this.event = 0; this.schedule(); }
  }
  tick(dt: number): boolean {
    this.clock += dt;
    if (this.clock < this.next) return false;
    this.schedule();
    if (this.event === 4) this.next = 3;
    this.advance();
    return true;
  }
  stage(): string {
    const lit = (i: number): number => (this.done || this.event >= i ? 1 : 0.2);
    const frame = (i: number, inner: string): string => {
      const x = 42 + (i - 1) * 79;
      const now = this.event === i && !this.done;
      return `${now ? `<circle cx="${x}" cy="66" r="48" fill="url(#mgGlow)"/>` : ''}<g opacity="${lit(i)}">${at(x, 66, inner)}</g><circle cx="${x}" cy="118" r="4.6" fill="${this.done || this.event >= i ? '#49d17c' : '#5f5648'}"/>${i < 4 ? `<path d="M${x + 12} 118H${x + 66}" stroke="#5f5648" stroke-width="2"/>` : ''}`;
    };
    return scene(frame(1, `${trumpet(-30, -8, 0.86, -12)}${trumpet(-30, 8, 0.86, 8)}`)
      + frame(2, '<path d="M-26-30Q-4-34 2-20L-6 4Q-18 10-24 0Z" fill="url(#mgGold)" stroke="#6b4f12"/><path d="M2-20Q14-10 12 24" stroke="#8b1f3f" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M-10 24H32Q28 40 11 40Q-6 40-10 24Z" fill="url(#mgSilver)"/>')
      + frame(3, `<g class="${this.event === 3 ? 'mg-cloth' : ''}"><path d="M-34 38L-30 12H-18L-14 38Z" fill="#f3eee2" stroke="#b9ae97"/><path d="M-24 14V-2" stroke="#d9a77f" stroke-width="9" stroke-linecap="round"/><path d="M-26-6Q-8-34 6-22T36-20Q28-4 34 10Q16 0 4 8T-22 0Z" fill="#fbf7ec" stroke="#b9ae97"/><path d="M-12-14Q0-20 10-10M4-2Q16-8 26-2" stroke="#d2c8b2" stroke-width="1.6" fill="none"/><circle cx="-24" cy="-4" r="6" fill="#d9a77f"/></g>`)
      + frame(4, at(0, 0, instrument('cymbal'), 3)), 'mgNight', false);
  }
}

// --------------------------------------------------------------------------------------------- 16. the showbread (Menachos 11:7)

const HANDBREADTHS = 5;

class LechemGame extends Minigame {
  readonly timed = true;
  private stack = 0;
  private drawn = 0;
  private placed = 0;
  private clock = 0;
  /** Gaps left open one after another. After three of them the change stops until the player starts it again. */
  private missed = 0;

  private get after(): boolean { return this.stack >= 2; }
  private get ready(): boolean { return this.started || this.c.calm; }
  get running(): boolean { return this.started && !this.c.calm && !this.after; }
  calmChanged(): void { super.calmChanged(); this.clock = 0; }
  goal(): string { return this.after ? this.t.lechem.goalAfter : this.t.lechem.goal; }
  progress(): readonly [number, number] { return [this.done ? 11 : this.stack * HANDBREADTHS + this.placed, 11]; }
  actions(): MinigameAction[] {
    const { lechem } = this.t;
    if (this.after) return [{ id: 'share', label: lechem.share }, { id: 'burn', label: lechem.burn }];
    if (!this.ready) return [this.startAction()];
    const set: MinigameAction = { id: 'set', label: lechem.set, kind: 'press', look: 'primary' };
    return this.c.calm ? [{ id: 'draw', label: lechem.draw }, set] : [set];
  }
  key(code: string): string | null { return code === 'ArrowRight' ? 'set' : code === 'ArrowLeft' && this.c.calm ? 'draw' : null; }
  act(id: string): void {
    if (this.after) {
      if (id === 'share') this.wrong(() => this.t.lechem.shareMsg, 'lechem');
      else if (id === 'burn') { this.c.sfx('incense'); this.finish(() => this.t.lechem.done, 'lechem'); }
      return;
    }
    if (id === 'start') { this.started = true; this.clock = 0; this.message = null; this.c.sfx('interact'); return; }
    if (!this.ready) return;
    const gap = this.drawn > this.placed;
    if (id === 'draw' && this.c.calm) {
      if (gap) this.wrong(() => this.t.lechem.gapMsg, 'lechem');
      else { this.drawn++; this.right(); }
    } else if (id === 'set') {
      this.clock = this.missed = 0;
      if (!gap) { this.wrong(() => this.t.lechem.fullMsg, 'lechem'); return; }
      this.right();
      if (++this.placed < HANDBREADTHS) return;
      this.stack++;
      this.drawn = this.placed = 0;
      if (this.stack === 1) this.say(true, () => this.t.lechem.second);
    }
  }
  tick(dt: number): boolean {
    this.clock += dt;
    if (this.drawn === this.placed) {
      if (this.clock < 0.85 - this.stack * 0.2) return false;
      this.clock = 0;
      this.drawn++;
      this.message = null;
      return true;
    }
    if (this.clock < 1.7) return false;
    this.clock = 0;
    this.wrong(() => this.t.lechem.gapMsg, 'lechem');
    if (++this.missed === 3) { this.missed = 0; this.started = false; }
    return true;
  }
  stage(): string {
    const loaves = (x: number, y: number, color: string, edge: string): string => Array.from({ length: 6 }, (_, i) => `<path d="M${x} ${(y + i * 7.4).toFixed(1)}v5.4h98v-5.4h-6v2.6h-86v-2.6z" fill="${color}" stroke="${edge}" stroke-width=".8"/>`).join('');
    const row = (i: number): string => {
      const y = 25 + i * 51;
      const now = i === this.stack;
      const whole = i < this.stack;
      const out = whole ? HANDBREADTHS : now ? this.drawn : 0;
      const come = whole ? HANDBREADTHS : now ? this.placed : 0;
      return `<g clip-path="url(#mgRow)"><g class="mg-slide" style="transform:translateX(${out * 21}px)">${out < HANDBREADTHS ? loaves(111, y, '#b98948', '#6f4a1f') : ''}</g><g class="mg-slide" style="transform:translateX(${(come - HANDBREADTHS) * 21}px)">${come > 0 ? loaves(111, y, '#f0cf86', '#9c7434') : ''}</g></g>${now && this.drawn > this.placed ? `<path d="M${111 + this.placed * 21} ${y - 4}v50" stroke="#ff9d5c" stroke-width="3" stroke-dasharray="4 3"/>` : ''}`;
    };
    return scene(`<clipPath id="mgRow"><path d="M36 14H284V130H36Z"/></clipPath><path d="M100 14H220V130H100Z" fill="url(#mgGold)" stroke="#6b4f12" stroke-width="2"/><path d="M105 19H215V125H105Z" fill="none" stroke="#f7dd8a" stroke-width="2"/>${row(0)}${row(1)}`
      + `${kohen(26, 82, 1.12, { arm: 'forward' })}${kohen(26, 142, 1.12, { arm: 'forward' })}${kohen(294, 82, 1.12, { arm: 'forward' })}${kohen(294, 142, 1.12, { arm: 'forward' })}`
      + (this.after ? `${at(140, 76, basin('gold', false), 0.8)}${at(180, 76, basin('gold', false), 0.8)}<path d="M132 70h16M172 70h16" stroke="#fff" stroke-width="4" stroke-linecap="round"/>${this.done ? flame(140, 66) + flame(180, 66) : ''}` : ''), 'mgNight');
  }
}

// ----------------------------------------------------------------------------------------------- 17. the Parah Adumah (Parah 3:9)

const TURN = 15;

class ParahGame extends Minigame {
  readonly byEye = true;
  /** Degrees between the Kohen's face and the entrance of the Sanctuary. */
  private aim = (this.c.rng() < 0.5 ? -1 : 1) * TURN * 2;
  private wet = false;
  private count = 0;

  goal(): string { return this.t.parah.goal; }
  progress(): readonly [number, number] { return [this.count, 7]; }
  actions(): MinigameAction[] {
    const { parah } = this.t;
    return [
      { id: 'left', label: parah.left }, { id: 'right', label: parah.right },
      { id: 'dip', label: parah.dip, look: this.wet ? 'on' : undefined }, { id: 'sprinkle', label: parah.sprinkle },
    ];
  }
  key(code: string): string | null { return ({ ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'dip', ArrowUp: 'sprinkle' } as Record<string, string>)[code] ?? null; }
  act(id: string): void {
    if (id === 'left' || id === 'right') {
      this.aim = clamp(this.aim + (id === 'left' ? -TURN : TURN), -TURN * 4, TURN * 4);
      this.message = null;
      this.c.sfx('interact');
    } else if (id === 'dip') {
      this.wet = true;
      this.right(undefined, undefined, 'water');
    } else if (id === 'sprinkle') {
      if (!this.wet) { this.wrong(() => this.t.parah.dipMsg, 'parah'); return; }
      if (this.aim !== 0) { this.wrong(() => this.t.parah.aimMsg, 'parah'); return; }
      this.wet = false;
      this.count++;
      this.right();
      if (this.count === 7) { this.finish(() => this.t.parah.done, 'parah'); return; }
      // Every second time he has moved a little, and has to look for the entrance again.
      if (this.count % 2 === 0) this.aim = (this.c.rng() < 0.5 ? -1 : 1) * TURN;
    }
  }
  stage(): string {
    const x = 160 - this.aim * 2.6;
    return scene(`<path d="M0 96Q80 74 160 88T320 82V150H0Z" fill="#6d6a48"/><g class="mg-slide" style="transform:translateX(${x}px)">${heichalFront(0, 90, 0.72)}<path d="M-190 92V74H-46V92ZM46 92V74H190V92Z" fill="#d8ccb0" stroke="#a89f8a"/></g>`
      + `<path d="M160 6V20M160 74V88" stroke="${this.aim === 0 ? '#49d17c' : '#f3cf6a'}" stroke-width="3" stroke-linecap="round"/><circle cx="160" cy="48" r="30" fill="none" stroke="${this.aim === 0 ? '#49d17c' : '#f3cf6a'}" stroke-width="2" stroke-dasharray="5 6"/>`
      + Array.from({ length: 7 }, (_, i) => drop(100 + i * 20, 140, i < this.count ? '#e05a4c' : '#4a4232')).join('')
      + `${at(98, 118, '<path d="M-26 0Q-28-12 0-12Q28-12 26 0Q20 14 0 14Q-20 14-26 0Z" fill="#d9a77f"/><ellipse cy="-7" rx="19" ry="6" fill="#8e1f22"/>')}${at(204, 126, `<g transform="rotate(-24)"><path d="M-8 34L-7 8L15 6L20 34Z" fill="#f3eee2"/><path d="M-8 10Q-10-6 2-9Q16-8 15 8Z" fill="#d9a77f"/><path d="M0-6V-26" stroke="#d9a77f" stroke-width="6.4" stroke-linecap="round"/>${this.wet ? '<circle cy="-28" r="4.4" fill="#a32a2c"/>' : ''}</g>`)}`, 'mgSky', false);
  }
}

const GAMES: Readonly<Record<MinigameId, new (c: MinigameContext) => Minigame>> = {
  lamb: LambGame, seals: SealsGame, relay: RelayGame, payis: PayisGame, ketores: KetoresGame, menorah: MenorahGame, orchard: OrchardGame, tenufah: TenufahGame,
  garments: GarmentsGame, kalpi: KalpiGame, hazaos: HazaosGame, nisuch: NisuchGame, trumpets: TrumpetsGame, orchestra: OrchestraGame, signal: SignalGame,
  lechem: LechemGame, parah: ParahGame,
};

export const createMinigame = (id: MinigameId, context: MinigameContext): Minigame => new GAMES[id](context);

/** Three pomegranates without a mistake, two with one or two of them, and always at least one. */
export const minigameRating = (mistakes: number): 1 | 2 | 3 => (mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1);

// ----------------------------------------------------------------------------------------------------------------- the words

const PACKS: Partial<Record<Lang, MinigameText>> = {};
const LOADERS: Partial<Record<Lang, () => Promise<{ MINIGAME_TEXT: MinigameText }>>> = {
  yi: () => import('../data/locales/yiPlaythroughs'),
  fr: () => import('../data/locales/frPlaythroughs'),
  ru: () => import('../data/locales/ruPlaythroughs'),
  es: () => import('../data/locales/esPlaythroughs'),
};
/** The words in a language, or in the language that stands in for it until its pack has come. */
export const minigameText = (lang: Lang): MinigameText => PACKS[lang] ?? MINIGAME_TEXT_BILINGUAL[baseLang(lang)];
export async function ensureMinigameText(lang: Lang): Promise<void> {
  if (!isExtraLang(lang) || PACKS[lang]) return;
  const pack = await LOADERS[lang]?.();
  if (pack) PACKS[lang] = pack.MINIGAME_TEXT;
}

// ----------------------------------------------------------------------------------------------------------------- the shell

export interface MinigameUiOptions extends Pick<MinigameContext, 'candidate' | 'fruit' | 'sfx' | 'effect'> {
  readonly id: MinigameId;
  readonly lang: () => Lang;
  readonly calm: boolean;
  readonly rng?: () => number;
  onCalm(on: boolean): void;
  /** After every new picture, when the size of the game may have changed. */
  onDraw(): void;
  /** The first time the game is finished. */
  onDone(): void;
}

export interface MinigameUi {
  readonly id: MinigameId;
  readonly root: HTMLElement;
  readonly game: Minigame;
  /** Changes with everything that a view of the game shows, for VR. */
  readonly revision: number;
  act(action: string): void;
  setCalm(on: boolean): void;
  /** Off while the card is closed or folded: nothing runs, and the state stays. */
  setActive(on: boolean): void;
  refresh(): void;
  dispose(): void;
}

export const citeText = (message: MinigameMessage, lang: Lang): string =>
  message.citeText?.() ?? (message.cite ? MINIGAME_CITES[message.cite][baseLang(lang)] : '');

export function createMinigameUi(opts: MinigameUiOptions): MinigameUi {
  const root = document.createElement('div');
  root.className = 'mg';
  root.dataset.mgRoot = opts.id;
  // A click on the picture puts the focus here, so that the keys go on working.
  root.tabIndex = -1;
  root.innerHTML = '<div class="mg-bar"><b class="mg-name" role="heading" aria-level="3"></b><span class="mg-streak"></span><bdi class="mg-progress" dir="ltr"></bdi></div>'
    + '<div class="mg-stage" dir="ltr" aria-hidden="true"></div>'
    + '<div class="mg-status" role="status" aria-live="polite"><p class="mg-goal"></p><p class="mg-note"></p><div class="mg-msg"></div></div>'
    + '<div class="mg-panel"><div class="mg-actions" role="group"></div>'
    + '<div class="mg-foot"><button type="button" class="mg-calm" data-mg-calm></button><button type="button" class="mg-question" data-pt-gameview="question"></button><span class="mg-keys"></span></div></div>';
  const part = <T extends HTMLElement = HTMLElement>(name: string): T => root.querySelector<T>(`.mg-${name}`)!;
  const [stageEl, actionsEl, goalEl, noteEl, msgEl, calmBtn] = [part('stage'), part('actions'), part('goal'), part('note'), part('msg'), part<HTMLButtonElement>('calm')];

  let replays = 0;
  let calm = opts.calm;
  const context: MinigameContext = {
    text: () => minigameText(opts.lang()),
    candidate: opts.candidate,
    fruit: opts.fruit,
    get calm() { return calm; },
    set calm(on: boolean) { calm = on; },
    get replay() { return replays > 0; },
    rng: opts.rng ?? Math.random,
    sfx: opts.sfx,
    effect: opts.effect,
  };
  let game = createMinigame(opts.id, context);
  let revision = 0;
  let raf = 0;
  let last = 0;
  let active = false;
  let disposed = false;
  let told = false;
  let doneAt = 0;
  let listed = '';
  let shown: MinigameAction[] = [];
  /** The actions held down now, by the finger (its pointer id) or the key (its code) that holds them. */
  const held = new Map<number | string, string>();
  /** The action that already answered to the finger, so its click must not count again. */
  let answered: string | null = null;
  /** The finger or the mouse went down on an action, and its mouse event has not come yet. */
  let pressed = false;
  let dragFrom: { x: number; y: number; scale: number; el: SVGElement } | null = null;

  const setText = (el: HTMLElement, text: string): void => { if (el.textContent !== text) el.textContent = text; };

  const listActions = (): MinigameAction[] => (game.done
    ? [{ id: 'again', label: context.text().ui.again }]
    : game.actions());

  const drawActions = (): void => {
    shown = listActions();
    const buttonOf = (id: string): HTMLButtonElement | undefined =>
      [...actionsEl.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.dataset.mgAct === id);
    const list = shown.map((a) => `${a.id}|${a.row === undefined ? '' : 'row'}`).join();
    if (list !== listed) {
      const wasEmpty = listed === '';
      listed = list;
      const focused = document.activeElement instanceof HTMLElement && actionsEl.contains(document.activeElement) ? document.activeElement.dataset.mgAct ?? '' : null;
      const rootFocused = document.activeElement === root;
      const rows: { row: string | undefined; ids: string[] }[] = [];
      for (const a of shown) {
        const prev = rows.at(-1);
        if (a.row !== undefined && prev && prev.row === a.row) prev.ids.push(a.id);
        else rows.push({ row: a.row, ids: [a.id] });
      }
      const button = (id: string): string => `<button type="button" class="mg-btn" data-mg-act="${esc(id)}"></button>`;
      actionsEl.innerHTML = rows.map(({ row, ids }) => (row === undefined
        ? ids.map(button).join('')
        : `<div class="mg-row${row ? ' has-label' : ''}">${row ? '<span></span>' : ''}${ids.map(button).join('')}</div>`)).join('');
      if (focused !== null) (buttonOf(focused) ?? actionsEl.querySelector<HTMLButtonElement>('button') ?? root).focus({ preventScroll: true });
      else if (wasEmpty && rootFocused && !game.done) actionsEl.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    }
    let lostFocus = false;
    for (const a of shown) {
      const b = buttonOf(a.id)!;
      setText(b, a.label);
      if (a.aria) b.setAttribute('aria-label', a.aria); else b.removeAttribute('aria-label');
      if (a.row) { const span = b.parentElement?.querySelector('span'); if (span) setText(span, a.row); }
      if (a.disabled && b === document.activeElement) lostFocus = true;
      b.disabled = a.disabled ?? false;
      b.className = `mg-btn${a.look ? ` is-${a.look}` : ''}${a.kind === 'hold' ? ' is-hold' : ''}${[...held.values()].includes(a.id) ? ' is-held' : ''}`;
      if (a.look === 'on') b.setAttribute('aria-pressed', 'true'); else b.removeAttribute('aria-pressed');
    }
    // With no button to press at the moment the focus waits on the game itself.
    if (lostFocus) (actionsEl.querySelector<HTMLButtonElement>('button:enabled') ?? root).focus({ preventScroll: true });
    actionsEl.dataset.count = String(shown.filter((a) => a.row === undefined).length);
  };

  const draw = (): void => {
    if (disposed) return;
    revision++;
    const t = context.text();
    const own = t[opts.id];
    const { ui } = t;
    root.classList.toggle('is-done', game.done);
    root.classList.toggle('is-calm', calm);
    setText(part('name'), own.name);
    actionsEl.setAttribute('aria-label', own.name);
    setText(part('streak'), !game.done && game.streak > 1 ? fill(ui.streak, game.streak) : '');
    const [now, all] = game.progress();
    setText(part('progress'), `${now}/${all}`);
    // What slides goes on from where it was, although the picture is new.
    const slides = [...stageEl.querySelectorAll<SVGElement>('.mg-slide')].map((el) => el.style.transform);
    stageEl.innerHTML = game.stage();
    stageEl.querySelectorAll<SVGElement>('.mg-slide').forEach((el, i) => {
      const to = el.style.transform;
      if (slides[i] === undefined || slides[i] === to) return;
      el.style.transform = slides[i]!;
      el.getBoundingClientRect();
      el.style.transform = to;
    });
    const { message } = game;
    if (game.done) {
      const stars = minigameRating(game.mistakes);
      setText(goalEl, stars === 3 ? ui.perfect : stars === 2 ? ui.good : ui.finished);
      setText(noteEl, '');
      const cite = message ? citeText(message, opts.lang()) : '';
      msgEl.className = 'mg-msg is-ok';
      msgEl.innerHTML = `<span class="mg-stars" role="img" aria-label="${esc(fill(ui.rating, stars))}">${[1, 2, 3].map((i) => `<i class="${i <= stars ? 'is-on' : ''}">${POMEGRANATE}</i>`).join('')}</span><p>${esc(message?.text() ?? '')}</p>${cite ? `<cite>${esc(cite)}</cite>` : ''}`;
    } else {
      setText(goalEl, game.goal());
      setText(noteEl, game.note());
      const key = message ? `${message.ok}|${message.text()}|${citeText(message, opts.lang())}` : '';
      if (msgEl.dataset.key !== key || game.done) {
        msgEl.dataset.key = key;
        msgEl.className = `mg-msg${message ? (message.ok === null ? ' is-note' : message.ok ? ' is-ok' : ' is-try') : ''}`;
        const cite = message ? citeText(message, opts.lang()) : '';
        msgEl.innerHTML = message ? `<p>${esc(message.text())}</p>${cite ? `<cite>${esc(cite)}</cite>` : ''}` : '';
      }
    }
    // The buttons below disappear at the end. A focus on one of them would be lost with it.
    if (game.done && part('foot').contains(document.activeElement)) root.focus({ preventScroll: true });
    calmBtn.hidden = !game.timed || game.done;
    setText(calmBtn, ui.calm);
    calmBtn.title = ui.calmHint;
    calmBtn.setAttribute('aria-pressed', String(calm));
    part('question').hidden = game.done;
    setText(part('question'), ui.question);
    setText(part('keys'), game.done ? '' : ui.keys);
    drawActions();
    opts.onDraw();
  };

  const loop = (now: number): void => {
    raf = 0;
    if (!active || disposed || !game.running) return;
    // What moves goes slower on a device with few frames, so that it cannot jump past the player.
    const real = Math.max(0, (now - last) / 1000);
    const dt = Math.min(real, 0.05);
    last = now;
    if (game.tick(dt, real)) after(); else game.live(stageEl);
    run();
  };
  const run = (): void => {
    if (raf || !active || disposed || !game.running) return;
    last = performance.now();
    raf = window.requestAnimationFrame(loop);
  };
  const after = (): void => {
    draw();
    if (game.done && !told) {
      told = true;
      doneAt = performance.now();
      held.clear();
      opts.onDone();
    } else if (game.done && !doneAt) doneAt = performance.now();
    run();
  };

  const act = (id: string): void => {
    if (disposed) return;
    if (id === 'again') {
      // A quick player's last tap must not start the game over.
      if (!game.done || performance.now() - doneAt < 450) return;
      replays++;
      doneAt = 0;
      held.clear();
      msgEl.dataset.key = '';
      game = createMinigame(opts.id, context);
    } else if (!game.done) game.act(id);
    after();
  };
  const kindOf = (id: string): MinigameAction['kind'] => shown.find((a) => a.id === id)?.kind;
  const isOff = (id: string): boolean => shown.find((a) => a.id === id)?.disabled ?? false;
  const press = (id: string, by: number | string): void => {
    if (isOff(id)) return;
    if (kindOf(id) !== 'hold') { act(id); return; }
    if ([...held.values()].includes(id)) return;
    held.set(by, id);
    act(`${id}:down`);
  };
  const release = (by: number | string): void => {
    const id = held.get(by);
    if (id === undefined) return;
    held.delete(by);
    act(`${id}:up`);
  };

  const actOf = (target: EventTarget | null): string | null =>
    (target instanceof Element ? target.closest<HTMLElement | SVGElement>('[data-mg-act]')?.dataset.mgAct : undefined) ?? null;

  root.addEventListener('pointerdown', (ev) => {
    const target = ev.target instanceof Element ? ev.target.closest<SVGElement>('[data-mg-drag]') : null;
    if (target) {
      const box = stageEl.getBoundingClientRect();
      dragFrom = { x: ev.clientX, y: ev.clientY, scale: 320 / Math.max(1, box.width), el: target };
      ev.preventDefault();
      return;
    }
    const id = actOf(ev.target);
    answered = null;
    if (!id || ev.button > 0 || !kindOf(id)) return;
    answered = id;
    pressed = true;
    if (!root.contains(document.activeElement)) root.focus({ preventScroll: true });
    press(id, ev.pointerId);
  });
  // A press is answered at once and may replace the buttons or end the game, so the browser must not move the focus after it.
  const onPointer = (): void => { pressed = false; };
  const onMouse = (ev: MouseEvent): void => {
    if (pressed) ev.preventDefault();
    pressed = false;
  };
  const onMove = (ev: PointerEvent): void => {
    if (!dragFrom) return;
    const [dx, dy] = [(ev.clientX - dragFrom.x) * dragFrom.scale, (ev.clientY - dragFrom.y) * dragFrom.scale];
    dragFrom.el.setAttribute('transform', `translate(${clamp(dx, -70, 70).toFixed(1)} ${clamp(dy, -40, 40).toFixed(1)})`);
  };
  const onUp = (ev: PointerEvent): void => {
    if (dragFrom) {
      const { x, y, scale, el } = dragFrom;
      dragFrom = null;
      el.removeAttribute('transform');
      const id = ev.type === 'pointerup' ? game.drag((ev.clientX - x) * scale, (ev.clientY - y) * scale) : null;
      if (id) act(id);
    }
    release(ev.pointerId);
  };
  const onBlur = (): void => {
    dragFrom = null;
    for (const by of [...held.keys()]) release(by);
  };
  root.addEventListener('click', (ev) => {
    if (ev.target instanceof Element && ev.target.closest('[data-mg-calm]')) { setCalm(!calm); opts.onCalm(calm); return; }
    const id = actOf(ev.target);
    if (!id) return;
    if (answered === id) { answered = null; return; }
    if (!isOff(id)) act(id);
  });
  root.addEventListener('contextmenu', (ev) => ev.preventDefault());
  root.addEventListener('keydown', (ev) => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.code === 'Escape' || ev.code === 'Tab') return;
    const own = ev.target instanceof HTMLButtonElement ? ev.target.dataset.mgAct ?? null : null;
    let id: string | null = null;
    if (/^(Digit|Numpad)[1-9]$/.test(ev.code)) id = shown.filter((a) => !a.disabled)[Number(ev.code.at(-1)) - 1]?.id ?? null;
    else if (ev.code.startsWith('Arrow')) {
      ev.preventDefault();
      id = game.done ? null : game.key(ev.code);
    } else if ((ev.code === 'Space' || ev.code === 'Enter' || ev.code === 'NumpadEnter') && own && kindOf(own) === 'hold') id = own;
    else {
      // A held key must not press a button again and again.
      if (ev.repeat && (ev.code === 'Space' || ev.code === 'Enter' || ev.code === 'NumpadEnter')) ev.preventDefault();
      if (ev.code === 'Space' || ev.code === 'Enter') ev.stopPropagation();
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    if (id && !ev.repeat) press(id, ev.code);
  });
  root.addEventListener('keyup', (ev) => {
    if (held.has(ev.code)) { release(ev.code); ev.preventDefault(); }
  });
  window.addEventListener('pointerdown', onPointer, true);
  window.addEventListener('mousedown', onMouse, true);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('blur', onBlur);

  const stopLoop = (): void => {
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
  };
  const setCalm = (on: boolean): void => {
    if (on === calm) return;
    held.clear();
    calm = on;
    if (!game.done) { game.calmChanged(); game.message = null; }
    after();
  };

  void ensureMinigameText(opts.lang()).then(() => { if (!disposed) draw(); }, () => { /* the stand-in words stay */ });
  draw();

  return {
    id: opts.id,
    root,
    get game() { return game; },
    get revision() { return revision; },
    act,
    setCalm,
    setActive(on) {
      if (active === on) return;
      active = on;
      if (on) run();
      else { onBlur(); stopLoop(); }
    },
    refresh() {
      void ensureMinigameText(opts.lang()).then(() => { if (!disposed) draw(); }, () => { /* the stand-in words stay */ });
      draw();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      active = false;
      stopLoop();
      window.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('mousedown', onMouse, true);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', onBlur);
      root.remove();
    },
  };
}
