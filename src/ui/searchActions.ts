import type { SearchAction } from '../data/searchIndex';
import type { HudActions, TempleHUD } from './hud';
import type { VisualContextLensState } from './sourcesView';

/** What a search result does beside the actions of the HUD. */
export interface SearchScene {
  hud: TempleHUD;
  actions: HudActions;
  ensureShittos(): Promise<Pick<typeof import('../data/shittos'), 'SHITTAH_PRESETS'>>;
  openSource(id: string): void;
  isMeasuring(): boolean;
  onError(error: unknown): void;
}

const LENSES: Partial<Record<string, keyof VisualContextLensState>> = {
  lens_subterranean: 'subterranean',
  lens_certainty: 'certainty',
  lens_sightlines: 'sightlines',
  lens_era_ghost: 'eraGhost',
  lens_find_pins: 'findPins',
  lens_horizon_compass: 'horizonCompass',
  lens_stratigraphy: 'stratigraphy',
  lens_stations_journey: 'stationsJourney',
};

/** Open what the viewer chose in the search. */
export function runSearchAction(action: SearchAction, { hud, actions, ensureShittos, openSource, isMeasuring, onError }: SearchScene): void {
  const { state } = actions;
  hud.closeOverlays();
  switch (action.kind) {
    case 'story': actions.watchStory(action.id); break;
    case 'ceremony': case 'korban_seq': actions.startSequence(action.id, 0, true); break;
    case 'kli': actions.openKeilimStudio(action.id); break;
    case 'shittah': {
      void ensureShittos().then(({ SHITTAH_PRESETS }) => {
        const preset = SHITTAH_PRESETS.find((p) => p.id === action.id);
        if (!preset) return;
        actions.setShittah(preset.options);
        actions.refresh();
      }).catch(onError);
      break;
    }
    case 'korban': actions.startSequence('korbanos', action.stage, true); break;
    case 'playthrough': actions.startPlaythrough(action.id); break;
    case 'era': actions.setEra(action.id, true); break;
    case 'source':
      if (action.id === 'chizkiyahu_tunnel') actions.walkChannel();
      else openSource(action.id);
      break;
    case 'tool': {
      const lens = LENSES[action.id];
      if (lens) {
        actions.setVisualContextLens?.(lens, !state.visualContext?.[lens]);
        hud.sync();
        break;
      }
      switch (action.id) {
        case 'guided_tour': actions.openGuidedTour(); break;
        case 'classroom_mode': actions.setClassroom(!state.classroom); break;
        case 'shiur_studio': actions.openShiur(); break;
        case 'daily_learning':
          if (hud.mode !== 'full') hud.setMode('full');
          hud.openTab('daily');
          break;
        case 'learning_passport': actions.openPassport(); break;
        case 'offline_classroom': actions.openPassport({ focusOffline: true }); break;
        case 'sanctuary_cutaway': actions.setSanctuaryCutaway(!state.sanctuaryCutaway); break;
        case 'keilim_studio': actions.openKeilimStudio('aron_habris'); break;
        case 'compare_shittos': actions.openShittahCompare?.(); break;
        case 'kedushah_zones': actions.setKedushah(!state.kedushah); break;
        case 'present_day_overlay': actions.setPresentDay(state.today === 'off' ? 'overlay' : 'off'); break;
        case 'measure_ruler': actions.setMeasure(!isMeasuring()); hud.sync(); break;
        case 'print_sources': actions.printSheet(); break;
      }
    }
  }
}
