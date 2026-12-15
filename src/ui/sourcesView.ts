/** Markup and search for the Torah sources. No state and no events; hud.ts owns those. */
import { SOURCE_CATEGORIES, SOURCE_ENTRIES } from '../data/sources';
import type { SourceCategory, SourceEntry, SourceSubDetail, TorahCitation } from '../data/sources';

export type CategoryFilter = SourceCategory | 'all';

/** Shorter names for the filter pills and badges. */
const CATEGORY_LABELS: Readonly<Record<SourceCategory, string>> = {
  architecture: 'Architecture',
  materials: 'Materials & Colors',
  vessels: 'Sacred Vessels',
  garments: 'Garments & Kohanim',
  avodah: 'Avodah',
};
const CATEGORY_HEBREW = new Map(SOURCE_CATEGORIES.map((c) => [c.id, c.hebrew]));

const ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (c) => ESCAPES[c]!);

/** Escaped text in which each Hebrew phrase has its own font and direction. */
const mixed = (text: string): string =>
  escapeHtml(text).replace(/[֐-׿]+(?:[ ־׳״]+[֐-׿]+)*/g, (run) => `<bdi lang="he" dir="rtl">${run}</bdi>`);

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

/** Lower case, without vowel points, accents or apostrophes, so "Meil" finds "Me’il". */
const fold = (text: string): string =>
  text.normalize('NFD').replace(/[̀-֑ͯ-ׇ'’‘ʼ׳״"]/g, '').toLowerCase();

const citationText = ({ work, ref, note }: TorahCitation): string => `${work} ${ref} ${note}`;

const INDEX: readonly { entry: SourceEntry; text: string }[] = SOURCE_ENTRIES.map((entry) => ({
  entry,
  text: fold([
    entry.titleEn, entry.titleHe, entry.dimension, entry.summary, entry.reconciliation, CATEGORY_LABELS[entry.category],
    ...entry.citations.map(citationText),
    ...(entry.subDetails ?? []).flatMap((d) => [d.label, d.hebrew, d.dimension, ...d.citations.map(citationText)]),
  ].filter(Boolean).join(' ')),
}));

/** Entries that hold every word of the query, in the order of the catalog. Matches in a title come first. */
export function findSources(query: string, category: CategoryFilter): SourceEntry[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const found = INDEX.filter(({ entry, text }) =>
    (category === 'all' || entry.category === category) && words.every((w) => text.includes(w))).map(({ entry }) => entry);
  if (!words.length) return found;
  const inTitle = (e: SourceEntry): boolean => words.every((w) => fold(`${e.titleEn} ${e.titleHe}`).includes(w));
  return [...found.filter(inTitle), ...found.filter((e) => !inTitle(e))];
}

// ---------------------------------------------------------------------------
// Markup
// ---------------------------------------------------------------------------

export const categoryPills = (): string => {
  const pill = (id: CategoryFilter, label: string, count: number): string =>
    `<button type="button" data-category="${id}" aria-pressed="${id === 'all'}">${escapeHtml(label)} <span>${count}</span></button>`;
  return pill('all', 'All', SOURCE_ENTRIES.length)
    + SOURCE_CATEGORIES.map(({ id }) => pill(id, CATEGORY_LABELS[id], SOURCE_ENTRIES.filter((e) => e.category === id).length)).join('');
};

export function sourceRows(entries: readonly SourceEntry[]): string {
  return entries.map((e) => `
    <li>
      <button type="button" class="src-row" data-source="${e.id}">
        <span class="src-row-en">${mixed(e.titleEn)}</span>
        <span class="src-row-he" lang="he" dir="rtl">${escapeHtml(e.titleHe)}</span>
        <span class="src-row-meta">${escapeHtml(CATEGORY_LABELS[e.category])} · ${plural(e.citations.length, 'source')}${
          e.subDetails ? ` · ${plural(e.subDetails.length, 'detail')}` : ''}</span>
      </button>
    </li>`).join('');
}

const citations = (list: readonly TorahCitation[]): string => `
  <ul class="src-citations">${list.map((c) => `
    <li>
      <p class="src-work">${mixed(c.work)} <span class="src-ref">${mixed(c.ref)}</span></p>
      <p class="src-note">${mixed(c.note)}</p>
    </li>`).join('')}
  </ul>`;

const subDetail = (d: SourceSubDetail, open: boolean): string => `
  <details class="src-sub"${open ? ' open' : ''}>
    <summary>
      <span class="src-sub-label">${mixed(d.label)}</span>
      ${d.hebrew ? `<span class="src-sub-he" lang="he" dir="rtl">${escapeHtml(d.hebrew)}</span>` : ''}
      ${d.dimension ? `<span class="src-sub-dim">${mixed(d.dimension)}</span>` : ''}
    </summary>
    ${citations(d.citations)}
  </details>`;

/** More cards than this start closed, so that the list can be read at a glance. */
const OPEN_CARDS = 4;

export function sourceDetail(e: SourceEntry): string {
  const details = e.subDetails ?? [];
  return `
    <p class="src-badge">${escapeHtml(CATEGORY_LABELS[e.category])} <span lang="he" dir="rtl">${CATEGORY_HEBREW.get(e.category)}</span></p>
    <h3 class="src-title" tabindex="-1">
      <span class="src-title-he" lang="he" dir="rtl">${escapeHtml(e.titleHe)}</span>
      <span class="src-title-en">${mixed(e.titleEn)}</span>
    </h3>
    ${e.dimension ? `<p class="src-dim"><span>Dimensions</span> ${mixed(e.dimension)}</p>` : ''}
    <p class="src-summary">${mixed(e.summary)}</p>
    ${e.focusAmos || e.poiId ? `<button type="button" class="hud-button hud-button-gold src-fly" data-fly="${e.id}">Fly Camera to Detail</button>` : ''}
    <section>
      <h4>Primary Torah Sources</h4>
      ${citations(e.citations)}
    </section>
    ${details.length ? `
    <section>
      <div class="src-section-head">
        <h4>Details &amp; Their Sources <span>${details.length}</span></h4>
        ${details.length > OPEN_CARDS ? '<button type="button" class="src-expand" data-expand>Expand all</button>' : ''}
      </div>
      ${details.map((d) => subDetail(d, details.length <= OPEN_CARDS)).join('')}
    </section>` : ''}
    ${e.reconciliation ? `
    <aside class="src-callout">
      <h4>Halachic Reconciliation &amp; Reconstruction Note</h4>
      <p>${mixed(e.reconciliation)}</p>
    </aside>` : ''}`;
}
