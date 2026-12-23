/**
 * Zero-Three.js vessel metadata shim replacing `src/builders/keilimInspector.ts`
 * in the UE5 HUD bundle (`vite.ue-hud.config.ts`).
 *
 * Keeps `src/data/searchIndex.ts` (`commandPalette.ts`) able to search all 51 sacred
 * vessels and archaeological finds across all 6 languages without importing Three.js
 * or any 3D vessel geometry builders.
 */
import type { InspectableKliId } from '../../builders/keilimInspector';
import { PASSPORT_CATALOG } from '../../data/progressStore';
import { SOURCE_INDEX_MAP } from '../../data/sourcesIndex';

export type { InspectableKliId };

export interface InspectableKliMeta {
  readonly id: InspectableKliId;
  readonly sourceId: string;
  readonly title: { readonly en: string; readonly he: string };
  readonly shortTitle: { readonly en: string; readonly he: string };
  readonly subtitle: { readonly en: string; readonly he: string };
  readonly measure: { readonly en: string; readonly he: string };
  readonly summary: { readonly en: string; readonly he: string };
  readonly citation: { readonly en: string; readonly he: string };
}

const KLI_SOURCE_OVERRIDES: Readonly<Partial<Record<InspectableKliId, string>>> = {
  yam_shel_shlomo: 'rishon_yam_shel_shlomo',
  bigdei_kehunah: 'kohen_gadol',
  chatzotzros_instruments: 'musical_instruments',
  ketores_machtah: 'avodah_ketores',
  trumpeting_stone_studio: 'trumpeting_stone',
  magdala_stone_studio: 'magdala_stone',
  kelei_even_studio: 'kelei_even',
};

export const INSPECTABLE_KEILIM: readonly InspectableKliMeta[] = PASSPORT_CATALOG.keilim.map((item) => {
  const mappedSource = KLI_SOURCE_OVERRIDES[item.id] ?? item.id;
  const sourceId = Object.hasOwn(SOURCE_INDEX_MAP, mappedSource) ? mappedSource : item.id;
  return {
    id: item.id,
    sourceId,
    title: { en: item.en, he: item.he },
    shortTitle: { en: item.en, he: item.he },
    subtitle: { en: item.en, he: item.he },
    measure: { en: '', he: '' },
    summary: { en: item.en, he: item.he },
    citation: { en: '', he: '' },
  };
});

export const INSPECTABLE_KLI_IDS: ReadonlySet<string> = new Set(INSPECTABLE_KEILIM.map((k) => k.id));
