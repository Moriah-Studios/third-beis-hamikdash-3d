/**
 * The camera of each station of Har HaBayis in the earlier eras. The list of sources needs these to say which entries it can
 * show in the era in view. The stations themselves, with their texts, are in `harHabayisLife.ts` and load with the people.
 */
import type { EraCamera, TempleEraId } from './eras';
import type { HarHabayisStationId } from './harHabayisLife';

const view = (pos: EraCamera['pos'], target: EraCamera['target'], fov: number): EraCamera => ({ pos, target, fov });

const CAMP_VIEWS = {
  har_metzora_nikanor: view([-44.2, 4.2, 2.2], [-39.4, 2, -2.2], 44),
  har_sotah_kinnim: view([-20, 7, 6], [-33, 1.6, -2], 52),
  har_watch_24_posts: view([-16, 7, 16], [-31, 2, 5], 52),
};

/**
 * Where to look at each station in the earlier eras. The `focusAmos` of a source belongs to Bayis Shlishi, so without
 * these the app would leave the era in view.
 */
export const HAR_HABAYIS_VIEWS: Readonly<Partial<Record<TempleEraId, Partial<Record<HarHabayisStationId, EraCamera>>>>> = {
  mishkan: { ...CAMP_VIEWS, har_torah_porticoes: view([4, 9, 8], [-8, 1, 18.5], 50) },
  givon: { ...CAMP_VIEWS, har_torah_porticoes: view([4, 9, 8], [-8, 1, 18.5], 50) },
  shiloh: { ...CAMP_VIEWS, har_torah_porticoes: view([-4, 9, 12], [-17, 1, 21.5], 50) },
  bayis_rishon: {
    har_hakafah_pilgrims: view([78, 11, 40], [66, 1, 8], 52),
    har_sanhedrin_71: view([-20, 12, -70], [-20, 1, -90], 64),
    har_courts_23: view([48, 9, -37], [58.4, 1.5, -22], 52),
    har_thirteen_shofaros: view([-18, 12, 74], [-28, 1, 94], 60),
    har_wood_chamber: view([62, 10, -64], [56, 1, -80], 50),
    har_nazir_chamber: view([64, 9, 92], [56, 2, 78], 46),
    har_metzora_nikanor: view([20.4, 4.2, 1], [25, 2, -2.4], 44),
    har_sotah_kinnim: view([46, 7, 15], [33, 1.8, 4], 52),
    har_torah_porticoes: view([-108, 10, 72], [-108, 1, 87.5], 66),
    har_watch_24_posts: view([43, 6.5, -3], [31, 2.2, -12], 46),
  },
  bayis_sheni_ezra: {
    har_hakafah_pilgrims: view([212, 11, 46], [192, 1, 14], 50),
    har_sanhedrin_71: view([64, 20, 26], [64, 8, 45], 62),
    har_courts_23: view([210, 9, -37], [220, 1.5, -22], 52),
    har_thirteen_shofaros: view([104, 16, -32], [92, 7, -52], 60),
    har_wood_chamber: view([150, 14, -31], [143.4, 7, -48.5], 50),
    har_nazir_chamber: view([151, 13, 59], [144, 8, 47.4], 48),
    har_metzora_nikanor: view([20.4, 17.6, 0.6], [25, 15.5, -2.9], 44),
    har_sotah_kinnim: view([53, 14, 3], [38, 9, -6], 54),
    har_torah_porticoes: view([125, 13, 12], [140, 7, 18], 46),
    har_watch_24_posts: view([186, 7, 85], [174, 2.4, 75.5], 46),
  },
  bayis_sheni: {
    har_hakafah_pilgrims: view([212, 11, 46], [192, 1, 14], 50),
    har_sanhedrin_71: view([13, 22.6, 58], [13, 17.8, 70], 70),
    har_courts_23: view([202, 9, -37], [211.6, 1.5, -22], 52),
    har_thirteen_shofaros: view([121, 14, -37], [108, 7, -54], 56),
    har_wood_chamber: view([150, 12.5, -36], [141, 7, -48], 52),
    har_nazir_chamber: view([146, 13.5, 53], [138, 7.4, 41], 52),
    har_metzora_nikanor: view([20.4, 17.6, 0.6], [25, 15.5, -2.9], 44),
    har_sotah_kinnim: view([43, 18.5, 5], [29.5, 15, -1.6], 50),
    har_torah_porticoes: view([231.4, 7, -28], [229.8, 1.4, -41], 56),
    har_watch_24_posts: view([188, 8, 71], [174, 2.4, 78.5], 46),
  },
};
