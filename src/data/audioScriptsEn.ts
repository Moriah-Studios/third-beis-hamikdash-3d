/**
 * Spoken English scenes for "Listen In": the three Batei Din and the talk of Har HaBayis and the Azarah.
 *
 * Lazy: only `ui/listenInPanel.ts` and `engine/spatialSoundscape.ts` load this file, so it adds nothing to startup.
 * It has type-only imports, so that `scripts/generate-voice-tracks.mjs` can import it directly in Node.
 *
 * The laws, cases, formulas and quotations come from the sources named in each scene. The words between them are
 * dramatized, and the panel says so. No line is put in the mouth of a named Sage.
 */
import type { EraCamera, TempleEraId } from './eras';
import type { HarHabayisStationId } from './harHabayisLife';

export type AudioScriptKind = 'beis_din' | 'conversation';
export type AudioTimeOfDay = 'day' | 'night' | 'any';
export type AudioSpace = 'courtyard' | 'heichal' | 'tunnel';
export type CourtId = 'har_habayis_23' | 'azarah_23' | 'gazis_71';
export type VoiceProvider = 'elevenlabs' | 'openai' | 'google';

export type VoiceProfileId =
  | 'elder_nasi' | 'av_beis_din' | 'dayan_elder' | 'scholar_young' | 'court_scribe'
  | 'kohen_treasurer' | 'kohen_senior' | 'levi_singer'
  | 'pilgrim_father' | 'pilgrim_mother' | 'pilgrim_child' | 'mourner'
  | 'watch_captain' | 'watch_levi';

export interface VoiceProfile {
  readonly id: VoiceProfileId;
  readonly descriptionEn: string;
  /** Words per second at the profile's own pace. */
  readonly wordsPerSec: number;
  readonly openai: { readonly voice: string; readonly instructions: string };
  /** ElevenLabs "Infinity" voices. The older default voices, such as George and Bill, expire on 31 December 2026. */
  readonly elevenlabs: {
    readonly voiceId: string;
    readonly voiceName: string;
    readonly settings: { readonly stability: number; readonly similarity_boost: number; readonly style: number; readonly speed: number };
  };
  readonly google: { readonly voiceName: string; readonly speakingRate: number };
  /** Used by the optional device voice while a studio clip is missing. */
  readonly browser: { readonly pitch: number; readonly rate: number; readonly gender: 'male' | 'female' };
}

export interface AudioScriptLine {
  readonly id: string;
  readonly speakerEn: string;
  readonly speakerHe: string;
  readonly voiceProfile: VoiceProfileId;
  /** A Kohen or a Levi speaks. Settings hides them apart from everyone else. */
  readonly kohenOrLevi: boolean;
  readonly textEn: string;
  readonly pauseAfterSec: number;
  readonly estDurationSec: number;
}

type Amos3 = readonly [number, number, number];

export interface AudioPlace {
  /** Mouth height of the speakers, in Temple amos. */
  readonly anchorAmos: Amos3;
  readonly view: EraCamera;
  readonly space: AudioSpace;
}

export interface AudioScript {
  readonly id: string;
  readonly kind: AudioScriptKind;
  readonly court?: CourtId;
  readonly titleEn: string;
  readonly titleHe: string;
  readonly summaryEn: string;
  readonly summaryHe: string;
  /** The station whose people are speaking. `duchan` is not a Har HaBayis station. */
  readonly stationId: HarHabayisStationId | 'duchan';
  readonly sourceId: string;
  readonly citationEn: string;
  readonly citationHe: string;
  readonly eras: readonly TempleEraId[];
  readonly timeOfDay: AudioTimeOfDay;
  /** The courts, the treasury and the offerings do not sit for the public on Shabbos and Yom Tov. */
  readonly weekdayOnly: boolean;
  /** Where the scene stands in the first of its `eras`. Use `resolveAudioPlace` for the era on screen. */
  readonly anchorAmos: Amos3;
  readonly places: Readonly<Partial<Record<TempleEraId, AudioPlace>>>;
  readonly listenRadiusAmos: number;
  readonly lines: readonly AudioScriptLine[];
}

export interface AudioPlaceReading {
  readonly sheniChambersOrder?: 'middos' | 'rambam';
  /** Ezras Nashim is drawn in Bayis Shlishi. The inner court and the treasury then stand inside it. */
  readonly ezrasNashimThird?: boolean;
}

const profile = (
  id: VoiceProfileId, descriptionEn: string, wordsPerSec: number,
  openai: string, instructions: string,
  eleven: readonly [id: string, name: string, stability: number, style: number, speed: number],
  google: readonly [name: string, rate: number],
  browser: readonly [pitch: number, rate: number, gender?: 'male' | 'female'],
): VoiceProfile => ({
  id, descriptionEn, wordsPerSec,
  openai: { voice: openai, instructions: `${instructions} Speak clear, unhurried English, as one person talking to another and not as a narrator.` },
  elevenlabs: {
    voiceId: eleven[0], voiceName: eleven[1],
    settings: { stability: eleven[2], similarity_boost: 0.8, style: eleven[3], speed: eleven[4] },
  },
  google: { voiceName: `en-US-Chirp3-HD-${google[0]}`, speakingRate: google[1] },
  browser: { pitch: browser[0], rate: browser[1], gender: browser[2] ?? 'male' },
});

export const VOICE_PROFILES: Readonly<Record<VoiceProfileId, VoiceProfile>> = {
  elder_nasi: profile('elder_nasi', 'The Nasi. Very old, calm, and never in a hurry.', 2.05,
    'onyx', 'A very old sage who heads the highest court. Deep, calm, warm and slow. Every word is weighed.',
    ['FrS6cKLB1wg4WYgPa9GW', 'Wyatt', 0.62, 0.12, 0.88], ['Algenib', 0.88], [0.68, 0.86]),
  av_beis_din: profile('av_beis_din', 'The head of a court. Firm, orderly and fair.', 2.3,
    'cedar', 'The presiding judge of a court, about sixty. Firm, orderly and kind. He keeps the discussion moving.',
    ['6WwXjDDEMyNmFG95zycZ', 'Eldrin', 0.58, 0.15, 0.94], ['Orus', 0.94], [0.8, 0.92]),
  dayan_elder: profile('dayan_elder', 'An older judge or teacher. Thoughtful and patient.', 2.2,
    'ash', 'An elderly judge and teacher. Thoughtful, patient and a little hoarse. He enjoys a good question.',
    ['8dEUmyPMdDdK91vboYih', 'Sawyer', 0.55, 0.18, 0.92], ['Charon', 0.92], [0.74, 0.9]),
  scholar_young: profile('scholar_young', 'A young man in his twenties. Quick and eager.', 2.65,
    'verse', 'A man in his twenties. Quick, eager and respectful. He is a little nervous before his elders.',
    ['ktkP7Nsj67dw2zcplQYt', 'Lawrence', 0.42, 0.3, 1.02], ['Puck', 1.02], [1.14, 1.03]),
  court_scribe: profile('court_scribe', 'A court scribe. Exact and even.', 2.45,
    'echo', 'A court scribe in middle age. Exact, even and quiet. He repeats things in the order in which he writes them.',
    ['fnYMz3F5gMEDGMWcH1ex', 'Finley', 0.68, 0.05, 0.97], ['Iapetus', 0.98], [1, 0.96]),
  kohen_treasurer: profile('kohen_treasurer', 'A Kohen who serves the public. Friendly and brisk.', 2.55,
    'fable', 'A cheerful, brisk Kohen in his forties who serves a long line of people and is kind to each of them.',
    ['l7kNoIfnJKPg7779LI2t', 'Eddie', 0.44, 0.32, 1], ['Achird', 1], [0.98, 1]),
  kohen_senior: profile('kohen_senior', 'An older Kohen. Gentle and steady.', 2.25,
    'ballad', 'A Kohen of about sixty-five. Gentle, steady and warm. He speaks quietly to people who are nervous.',
    ['gOupLcAkjEnguROwi4oS', 'Darian', 0.52, 0.2, 0.93], ['Algieba', 0.93], [0.86, 0.92]),
  levi_singer: profile('levi_singer', 'A Levi who leads the singing. Musical and precise.', 2.45,
    'fable', 'A singer and music teacher in his forties. A musical, open voice. Precise, with dry humor.',
    ['7QN34D2r3hCNwbOYIeK0', 'Warren', 0.4, 0.35, 0.98], ['Umbriel', 0.98], [1.06, 0.98]),
  pilgrim_father: profile('pilgrim_father', 'A father who has come up for the Festival.', 2.5,
    'echo', 'A farmer in his thirties, visiting a place he loves. Sincere, warm and a little tired from the road.',
    ['AaOhDHYJ1XLZk74lXhdE', 'Caleb', 0.46, 0.25, 0.98], ['Schedar', 0.98], [0.92, 0.98]),
  pilgrim_mother: profile('pilgrim_mother', 'A mother who has come up with her family.', 2.45,
    'marin', 'A mother in her early thirties. Warm, soft and observant, with a smile in her voice.',
    ['OZ0L6eISlOejga3XjDFt', 'Talia', 0.46, 0.25, 0.97], ['Sulafat', 0.97], [1.12, 0.96, 'female']),
  pilgrim_child: profile('pilgrim_child', 'A child of about seven.', 2.6,
    'nova', 'A curious child of about seven. Bright, honest and a little breathless.',
    ['g7LVvkPWALzPxOQbF6OE', 'Jade', 0.36, 0.42, 1.03], ['Leda', 1.04], [1.6, 1.04, 'female']),
  mourner: profile('mourner', 'A man who has been through something hard.', 2.1,
    'cedar', 'A man in his forties who has come through a hard time. Quiet and restrained, with pauses. He is never theatrical.',
    ['fs2OqxduwXgp9foh2xjK', 'Callum', 0.56, 0.14, 0.9], ['Enceladus', 0.9], [0.88, 0.86]),
  watch_captain: profile('watch_captain', 'Ish Har HaBayis, who is over the night watch.', 2.25,
    'onyx', 'The officer over the night watch, about fifty-five. Low, dry and alert. Strict, with humor underneath.',
    ['10NkTYmU7tSz3Kkl3Lex', 'Kaelen', 0.54, 0.2, 0.94], ['Alnilam', 0.94], [0.72, 0.93]),
  watch_levi: profile('watch_levi', 'A Levi on guard. Steady and used to the work.', 2.45,
    'ash', 'A Levi of about forty who has stood guard for years. Calm, practical and welcoming.',
    ['jSuBIjxMKhqIfb0wCK1F', 'Baxter', 0.5, 0.18, 0.97], ['Zubenelgenubi', 0.97], [0.94, 0.97]),
};

/** `KOHEN_LEVI` marks a Kohen or a Levi. His name and his voice do not always say it. */
type Role = readonly [speakerEn: string, speakerHe: string, voice: VoiceProfileId, kohenOrLevi?: true];
const KOHEN_LEVI = true;
type Spoken<K extends string> = readonly [role: K, text: string, pauseAfterSec?: number];

/** A rough length for captions, used until a studio clip gives the exact one. */
export const estimateLineSec = (text: string, voice: VoiceProfileId): number => {
  const words = text.trim().split(/\s+/).length;
  const stops = (text.match(/[.?!:;]/g) ?? []).length;
  return Math.max(1.2, Math.round((0.35 + words / VOICE_PROFILES[voice].wordsPerSec + stops * 0.16) * 10) / 10);
};

function lines<K extends string>(scene: string, cast: Readonly<Record<K, Role>>, spoken: readonly Spoken<K>[]): AudioScriptLine[] {
  return spoken.map(([role, textEn, pauseAfterSec = 0.5], index) => {
    const [speakerEn, speakerHe, voiceProfile, kohenOrLevi = false] = cast[role];
    return {
      id: `${scene}-${String(index + 1).padStart(2, '0')}`,
      speakerEn, speakerHe, voiceProfile, kohenOrLevi, textEn, pauseAfterSec,
      estDurationSec: estimateLineSec(textEn, voiceProfile),
    };
  });
}

const place = (anchorAmos: Amos3, pos: Amos3, target: Amos3, fov: number, space: AudioSpace = 'courtyard'): AudioPlace =>
  ({ anchorAmos, view: { pos, target, fov }, space });

const script = (data: Omit<AudioScript, 'anchorAmos'>): AudioScript =>
  ({ ...data, anchorAmos: data.places[data.eras[0]!]!.anchorAmos });

const HOUSES = ['bayis_shlishi', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_rishon'] as const satisfies readonly TempleEraId[];
const LATER = ['bayis_shlishi', 'bayis_sheni', 'bayis_sheni_ezra'] as const satisfies readonly TempleEraId[];

export const AUDIO_SCRIPTS_EN: readonly AudioScript[] = [
  // ── The three Batei Din ───────────────────────────────────────────────────
  script({
    id: 'beis_din_har_habayis', kind: 'beis_din', court: 'har_habayis_23',
    titleEn: 'Coins in the gateway', titleHe: 'מעות שנמצאו בפתח השער',
    summaryEn: 'A pilgrim from the Galil has found coins in the gateway of Har HaBayis. Are they Ma’aser Sheni? The court of 23 weighs what it has received and sends the question up.',
    summaryHe: 'עולה רגל מן הגליל מצא מעות בעובי שער הר הבית. האם הן מעשר שני? בית דין של עשרים ושלושה דן במה שקיבל ומעלה את השאלה לבית הדין שלמעלה ממנו.',
    stationId: 'har_courts_23', sourceId: 'har_courts_23',
    citationEn: 'Sanhedrin 11:2, 8a, 88b · Shekalim 7:2 · Pesachim 7a · Middos 2:2 · Mamrim 1:4',
    citationHe: 'סנהדרין י״א, ב׳, ח׳ ע״א, פ״ח ע״ב · שקלים ז׳, ב׳ · פסחים ז׳ ע״א · מדות ב׳, ב׳ · ממרים א׳, ד׳',
    eras: HOUSES, timeOfDay: 'day', weekdayOnly: true, listenRadiusAmos: 34,
    places: {
      bayis_shlishi: place([205.5, 2.6, -28], [187, 9, -37], [205, 1.4, -28], 48),
      bayis_sheni: place([211.6, 2.6, -22], [202, 9, -37], [211.6, 1.5, -22], 52),
      bayis_sheni_ezra: place([220, 2.6, -22], [210, 9, -37], [220, 1.5, -22], 52),
      bayis_rishon: place([58.4, 2.6, -22], [48, 9, -37], [58.4, 1.5, -22], 52),
    },
    lines: lines('bd1', {
      av: ['Av Beis Din', 'אב בית הדין', 'av_beis_din'],
      elder: ['Elder Dayan', 'דיין זקן', 'dayan_elder'],
      young: ['Young Dayan', 'דיין צעיר', 'scholar_young'],
      galil: ['Pilgrim from the Galil', 'עולה רגל מן הגליל', 'pilgrim_father'],
    }, [
      ['galil', 'Peace to this court. I walked three days from the Galil, and I have a question about some coins found during the Festival.'],
      ['av', 'Shalom. Set down your pack, and speak slowly. Where did you find them, and when?'],
      ['galil', 'Earlier on a weekday of the Festival, when a man may handle coins. I had put off my shoes and my money belt to go up to Har HaBayis, and there on the stone lay a few silver coins. No purse, no knot, no mark.'],
      ['young', 'Scattered coins with no mark belong to the one who finds them. That much we have received. But you did not come to us for that.'],
      ['galil', 'No, my master. I came because I am afraid that they are Ma’aser Sheni. If they are, I may spend them only on food that is eaten here in Yerushalayim, in purity.', 0.7],
      ['elder', 'That is a good fear. We have received a rule. Coins found in the streets of Yerushalayim during the Festival are Ma’aser Sheni, because that is what most people are spending here. Coins found on Har HaBayis are chullin, ordinary money, all year round.'],
      ['av', 'Then everything hangs on the place. Show us with your hand. Did they lie outside the gate, or within it?'],
      ['galil', 'Neither, my master. They lay in the gateway itself, in the thickness of the wall, just where the door comes to rest.', 0.9],
      ['young', 'In the gateway! The streets of Yerushalayim are swept every day, so a coin found there fell during the Festival. Har HaBayis is not swept; it slopes, and the wind clears it, so a coin there may have lain since before the Festival.'],
      ['elder', 'And the gateway? Is it swept with the street, or left to the wind with the Mount? I can argue it both ways, and that is the trouble.'],
      ['young', 'Then let us be strict, and call the coins Ma’aser Sheni.'],
      ['elder', 'To be careful is good advice. It is not yet a ruling. Has anyone on this bench heard an answer from his teachers?', 1.2],
      ['av', 'No one. Then we will not say that we have heard what we have not heard, and we will not send this man away with a guess.'],
      ['av', 'Listen, my friend. Until you have an answer, treat the coins as Ma’aser Sheni. Buy food with them and eat it inside the walls, in purity. That way you cannot go wrong.'],
      ['galil', 'I will. And the question itself?'],
      ['av', 'The question goes up, and we go up with it, to the court at the entrance of the Azarah. We will say before them: Thus have I expounded, and thus have my colleagues expounded. Thus have I learned, and thus have my colleagues learned.'],
      ['elder', 'If they have heard, they will tell us. If they have not, we will all go up together to the Great Court in Lishkas HaGazis. From there Torah goes out to all Israel.'],
      ['galil', 'So many sages will climb up there, for a few coins on a doorstep?'],
      ['av', 'We were taught that a case of one perutah should be as dear to us as a case of a hundred maneh. Go in now, to the right, like everyone. And may you have joy in your Festival.', 1.2],
    ]),
  }),
  script({
    id: 'beis_din_azarah', kind: 'beis_din', court: 'azarah_23',
    titleEn: 'The walnut leaf', titleHe: 'מים שקלחו על עלה אגוז',
    summaryEn: 'Two questions come up from the gate of Har HaBayis. The second is about spring water that ran along a leaf into the jar. The court writes both sides and takes them to the Great Sanhedrin.',
    summaryHe: 'שתי שאלות עולות משער הר הבית. השנייה עוסקת במי מעיין שקלחו על עלה אל הכד. בית הדין כותב את דברי שני הצדדים ומעלה אותם אל הסנהדרין הגדולה.',
    stationId: 'har_courts_23', sourceId: 'har_courts_23',
    citationEn: 'Sanhedrin 11:2, 88b · Parah 6:4 · Zevachim 25b · Eduyos 7:4 · Mamrim 1:4',
    citationHe: 'סנהדרין י״א, ב׳, פ״ח ע״ב · פרה ו׳, ד׳ · זבחים כ״ה ע״ב · עדויות ז׳, ד׳ · ממרים א׳, ד׳',
    eras: HOUSES, timeOfDay: 'day', weekdayOnly: true, listenRadiusAmos: 34,
    places: {
      bayis_shlishi: place([108, 2.6, -31], [126, 9, -41], [108, 1.4, -31], 48),
      bayis_sheni: place([58, 8.6, 16], [73, 14.5, 26], [58, 7.4, 16], 50),
      bayis_sheni_ezra: place([76, 8.6, -28], [91, 14.5, -38], [76, 7.4, -28], 50),
      bayis_rishon: place([38.8, 2.6, 25], [54, 8.5, 35], [38.8, 1.4, 25], 50),
    },
    lines: lines('bd2', {
      head: ['Av Beis Din at the Azarah', 'אב בית הדין שבפתח העזרה', 'dayan_elder'],
      gate: ['Av Beis Din of the lower court', 'אב בית הדין שבפתח הר הבית', 'av_beis_din'],
      young: ['Young Dayan', 'דיין צעיר', 'scholar_young'],
      scribe: ['Scribe', 'סופר הדיינים', 'court_scribe'],
      kohen: ['Kohen who draws the water', 'הכהן השואב', 'kohen_senior', KOHEN_LEVI],
    }, [
      ['gate', 'Peace to you, our masters at the entrance of the Azarah. We have come up from the gate of Har HaBayis with two questions that we could not settle.'],
      ['head', 'Shalom. Sit with us. Scribe, write who comes and what he asks. What is the first?'],
      ['gate', 'Coins that were found in the gateway of Har HaBayis in the days of the Festival. Are they Ma’aser Sheni, like the coins of the streets, or chullin, like the coins of the Mount?'],
      ['head', 'About the street I have heard. About the Mount I have heard. About the gateway I have not heard. Write it down. It goes up. And the second?'],
      ['gate', 'Let this Kohen tell it himself. It touches the waters of purification.', 0.7],
      ['kohen', 'We bring living water from a spring for the ashes of the Parah Adumah. This week the spring ran so low against the rock that it would not fall into the jar. My brother folded a walnut leaf and set it under the trickle, and the water ran along the leaf, into the jar.'],
      ['scribe', 'A walnut leaf. Set under running water. It led the water into the jar. I have written it.'],
      ['young', 'If he had held out his hand and led the water with it, the water would be unfit. That we have received. The water has to come by means of something that cannot become tamei, and a hand can.'],
      ['head', 'Good. Then ask yourself what a leaf is. Is it like a hand?'],
      ['young', 'There are leaves and there are leaves. The leaf of a vegetable is food, and food can become tamei. With a cabbage leaf, the water would be unfit.'],
      ['kohen', 'No one eats walnut leaves, Rebbi. It had just come off the tree.'],
      ['head', 'So it is not food, and it is not a vessel. One can say that it cannot become tamei at all, and it is as if the water ran over the rock itself.'],
      ['young', 'And one can say the opposite. He folded it. He made a spout of it with his own hands. Has he not turned a leaf into a vessel?', 0.9],
      ['head', 'That is a fair argument, and it deserves an answer. Scribe, write both sides, and write who said each one.'],
      ['scribe', 'Both are written, each in the name of the one who said it.'],
      ['kohen', 'My masters, people are waiting for this water. There is a man who buried his father, and he is counting his third day and his seventh. What shall I tell him?'],
      ['head', 'Tell him that we will not call it pure out of pity, and we will not call it unfit out of fear. Mark this jar and set it aside. Sprinkle today with water that has no question on it. This jar will wait for its ruling.'],
      ['gate', 'Then we go up together.'],
      ['head', 'We go up together. The Great Sanhedrin is sitting now in Lishkas HaGazis, from the morning Tamid until the afternoon Tamid. What we have expounded, we will say. What they have received, we will hear.', 1.2],
    ]),
  }),
  script({
    id: 'sanhedrin_ruling', kind: 'beis_din', court: 'gazis_71',
    titleEn: 'The Great Sanhedrin rules', titleHe: 'הסנהדרין הגדולה פוסקת',
    summaryEn: 'The question of the walnut leaf comes before the seventy-one in Lishkas HaGazis. The younger sages report what was argued below. The elders say what they have received, and the ruling goes out.',
    summaryHe: 'שאלת עלה האגוז באה לפני שבעים ואחד בלשכת הגזית. החכמים הצעירים מספרים מה נטען למטה, הזקנים אומרים מה קיבלו, וההוראה יוצאת לכל ישראל.',
    stationId: 'har_sanhedrin_71', sourceId: 'har_sanhedrin_71',
    citationEn: 'Sanhedrin 4:2–4, 32a, 36b, 88b · Tosefta Sanhedrin 7:1 · Rambam, Sanhedrin 1:9 · Eduyos 7:4 · Parah 6:4',
    citationHe: 'סנהדרין ד׳, ב׳–ד׳, ל״ב ע״א, ל״ו ע״ב, פ״ח ע״ב · תוספתא סנהדרין ז׳, א׳ · רמב״ם סנהדרין א׳, ט׳ · עדויות ז׳, ד׳ · פרה ו׳, ד׳',
    eras: LATER, timeOfDay: 'day', weekdayOnly: true, listenRadiusAmos: 38,
    places: {
      bayis_shlishi: place([38, 2.6, 66], [58, 14, 55], [37, 1, 68], 52),
      bayis_sheni: place([13, 18.6, 70], [13, 22.6, 58], [13, 17.8, 70], 70, 'heichal'),
      bayis_sheni_ezra: place([74, 8.6, 38], [64, 20, 26], [64, 8, 45], 62),
    },
    lines: lines('bd3', {
      nasi: ['The Nasi', 'הנשיא', 'elder_nasi'],
      av: ['Av Beis Din', 'אב בית הדין', 'av_beis_din'],
      elder: ['Elder of the Sanhedrin', 'זקן הסנהדרין', 'dayan_elder'],
      young: ['Younger sage', 'חכם צעיר', 'scholar_young'],
      scribe: ['Scribe of the court', 'סופר בית הדין', 'court_scribe'],
      kohen: ['Kohen who draws the water', 'הכהן השואב', 'kohen_senior', KOHEN_LEVI],
    }, [
      ['av', 'Seventy-one are seated. Let the courts of the two gates come in and stand before us.'],
      ['scribe', 'Stand here, in the open side of the half circle. The sages sit like half of a round threshing floor, so that each one can see the others. We two scribes stand to the right and to the left.'],
      ['kohen', 'Do you write down everything that is said?'],
      ['scribe', 'In judgments of life, one of us writes the words of those who acquit, and one the words of those who convict, so that nothing in a man’s favor is lost.', 0.8],
      ['av', 'Speak, my son. You sat with them at the gate of the Azarah.'],
      ['young', 'A Kohen drew living water for the ashes of the Parah Adumah. The water ran into the jar along a folded walnut leaf. Some of us said that a leaf cannot become tamei, so the water is fit. Some of us said that once he folded it to carry water, he made it a vessel.'],
      ['young', 'Do I give my own opinion now, before my elders?'],
      ['av', 'In judgments of life, you would. There the youngest begin, so that no one hears the greatest first and is afraid to differ. This is a question of tahor and tamei, and here the greatest begins.', 0.8],
      ['nasi', 'Then I will begin by asking. Has anyone here received a tradition about this? If we have heard, we do not need to count.', 1.1],
      ['elder', 'I have received this rule. Whatever can become tamei spoils the water when it leads it. Whatever cannot become tamei does not spoil it.'],
      ['young', 'And the fold, Rebbi? He shaped it with his own hands.'],
      ['elder', 'He bent a fresh leaf for one moment, and then he let it go. That does not make it a vessel. The leaves of vegetables spoil the water, because they are food. The leaves of reeds and the leaves of walnut trees do not.'],
      ['av', 'Does anyone hold otherwise? Say it now, and it will be written in your name.', 1.3],
      ['young', 'I argued for the strict side. Now I have heard the rule, and I take back my argument.'],
      ['nasi', 'If we had not heard, we would stand and be counted, and we would follow the majority. But this we have heard. Tell the Kohen that the water is fit.', 0.8],
      ['scribe', 'It is written. The case came before Lishkas HaGazis, and they declared it fit.'],
      ['kohen', 'Blessed is He who gave the Torah to His people Israel. I will bring them the jar myself.'],
      ['nasi', 'Go in peace. And you, the courts of the gates: what you have heard here, teach there. From this place Torah goes out to all Israel.'],
      ['av', 'The coins in the gateway are still before us. We will sit over them until the afternoon Tamid. Who has something to say?', 1.2],
    ]),
  }),
  script({
    id: 'sanhedrin_lineage', kind: 'beis_din', court: 'gazis_71',
    titleEn: 'White garments', titleHe: 'לובש לבנים ומתעטף לבנים',
    summaryEn: 'A Kohen of twenty stands before the Great Sanhedrin. They examine his family and his body before he may serve. No flaw is found, and the day becomes a festival.',
    summaryHe: 'כהן בן עשרים עומד לפני הסנהדרין הגדולה. בודקים את ייחוסו ואת גופו קודם שישרת. לא נמצא בו פסול, ויום טוב היו עושים.',
    stationId: 'har_sanhedrin_71', sourceId: 'sanhedrin_lineage_urim_rite',
    citationEn: 'Middos 5:4 · Kiddushin 4:5 · Chullin 24b · Bi’as HaMikdash 6:11–12 · Klei HaMikdash 5:15–16',
    citationHe: 'מדות ה׳, ד׳ · קידושין ד׳, ה׳ · חולין כ״ד ע״ב · ביאת המקדש ו׳, י״א–י״ב · כלי המקדש ה׳, ט״ו–ט״ז',
    eras: LATER, timeOfDay: 'day', weekdayOnly: true, listenRadiusAmos: 38,
    places: {
      bayis_shlishi: place([38, 2.6, 66], [58, 14, 55], [37, 1, 68], 52),
      bayis_sheni: place([13, 18.6, 70], [13, 22.6, 58], [13, 17.8, 70], 70, 'heichal'),
      bayis_sheni_ezra: place([74, 8.6, 38], [64, 20, 26], [64, 8, 45], 62),
    },
    lines: lines('bd4', {
      av: ['Av Beis Din', 'אב בית הדין', 'av_beis_din'],
      elder: ['Elder of the Sanhedrin', 'זקן הסנהדרין', 'dayan_elder'],
      scribe: ['Scribe of the court', 'סופר בית הדין', 'court_scribe'],
      witness: ['Kohen of his father’s house', 'כהן מבית אביו', 'kohen_senior', KOHEN_LEVI],
      kohen: ['Kohen, twenty years old', 'כהן בן עשרים שנה', 'scholar_young', KOHEN_LEVI],
    }, [
      ['av', 'Come closer, my son. This court examines every Kohen before he serves, first his family and then his body. Which watch are you from?'],
      ['kohen', 'From the watch of Yedayah, Rebbi. I am twenty years old, and my brothers the Kohanim say that my time has come.'],
      ['elder', 'Who knows your family?'],
      ['witness', 'I do. I served beside his father’s father. I saw him go up the ramp of the Mizbeach, and no one ever questioned him.'],
      ['elder', 'Then we are finished with that side. We do not examine back beyond the Mizbeach. A man who served there was examined before he served. And his mother’s family?'],
      ['scribe', 'She is the daughter of a Levi who sang on the Duchan. It is written here in the record of families.'],
      ['elder', 'And we do not examine back beyond the Duchan. The family is clear.', 0.8],
      ['av', 'Now the body. We do this with respect, my son. A blemish is no disgrace. A Kohen who has one still eats of the holy portions with his brothers, and he sits in the Wood Chamber and chooses the wood for the Mizbeach.'],
      ['elder', 'Hold out your hands. Turn them over. Look toward the light. Now look at me. Walk to the wall and come back.', 1.6],
      ['kohen', 'Rebbi, I think the whole court can hear my heart.'],
      ['elder', 'Every Kohen who has stood in that spot could say the same. A pounding heart is not a blemish.'],
      ['kohen', 'And if you had found something wrong in my family?'],
      ['av', 'Then you would dress in black, and wrap yourself in black, and go out, and no more would be said. But that is not what I see before me. Scribe?', 0.8],
      ['scribe', 'Family: no flaw was found. Body: no flaw was found. It is written.', 1],
      ['av', 'Then dress in white, and wrap yourself in white, and go in to serve with your brothers, the Kohanim.'],
      ['witness', 'Come. First you will immerse. And the first offering you bring will be your own, the flour offering that a Kohen brings on the day he begins.'],
      ['elder', 'Today is a festival for us. Blessed is the Omnipresent, blessed is He, that no flaw was found in the seed of Aharon.'],
      ['witness', 'And blessed is He who chose Aharon and his sons to stand and serve before Hashem in the House of the Holy of Holies.', 0.9],
      ['kohen', 'I am going to stand where my father’s father stood.', 1.2],
    ]),
  }),

  // ── Conversations on Har HaBayis and in the Azarah ───────────────────────
  script({
    id: 'mourner_comforted', kind: 'conversation',
    titleEn: 'The man who went to the left', titleHe: 'מה לך מקיף לשמאל',
    summaryEn: 'Everyone enters Har HaBayis to the right. One man comes the other way, and a family stops to ask him why.',
    summaryHe: 'כל הנכנסים להר הבית מקיפים דרך ימין. אדם אחד בא מן הצד השני, ומשפחה נעצרת לשאול אותו למה.',
    stationId: 'har_hakafah_pilgrims', sourceId: 'har_hakafah_pilgrims',
    citationEn: 'Middos 2:2', citationHe: 'מדות ב׳, ב׳',
    eras: HOUSES, timeOfDay: 'day', weekdayOnly: false, listenRadiusAmos: 28,
    places: {
      bayis_shlishi: place([176, 2.6, -14], [168, 9, 14], [178, 1.4, -14], 50),
      bayis_sheni: place([192, 2.6, -12], [212, 10, 14], [192, 1.4, -12], 50),
      bayis_sheni_ezra: place([192, 2.6, -12], [212, 10, 14], [192, 1.4, -12], 50),
      bayis_rishon: place([63, 2.6, -14], [78, 9, 8], [63, 1.4, -14], 52),
    },
    lines: lines('mourner', {
      child: ['Child', 'ילד', 'pilgrim_child'],
      father: ['Father', 'אב', 'pilgrim_father'],
      mother: ['Mother', 'אם', 'pilgrim_mother'],
      mourner: ['Mourner', 'אבל', 'mourner'],
    }, [
      ['child', 'Father, everyone is walking to the right. Why is that man coming toward us?'],
      ['father', 'Softly, my son. Whoever enters Har HaBayis goes in to the right, goes around, and leaves on the left. A man goes around to the left only when something has happened to him, so that we will see him and ask.', 0.8],
      ['father', 'My brother, what is it with you, that you go around to the left?', 1],
      ['mourner', 'I am a mourner. We buried my father twelve days ago. This is the first time that I have come up without him.', 1],
      ['father', 'May He who dwells in this House comfort you.', 0.8],
      ['mother', 'May He who dwells in this House comfort you.', 1.2],
      ['mourner', 'Thank you. All the way from the gate, people I have never met have stopped and said those words to me. I thought that I would be walking here alone.'],
      ['mother', 'What was he like, your father?'],
      ['mourner', 'He held my hand on this pavement when I was smaller than your boy. He used to tell me: Walk slowly here. You are not going to a place. You are going before the King.', 1],
      ['father', 'Then today he has taught my son as well.'],
      ['child', 'And what if somebody goes to the left, and he is not a mourner?'],
      ['father', 'He may be a man whom the court has sent away from his friends, because he would not listen to them. To him we say: May He who dwells in this House put it in your heart to listen to the words of your colleagues, and they will bring you close again.'],
      ['child', 'So nobody goes around without a blessing.'],
      ['mourner', 'No. Nobody does. Go on, little one, to the right. And walk slowly.', 0.8],
      ['child', 'May He who dwells in this House comfort you.', 1.2],
    ]),
  }),
  script({
    id: 'porticoes_water_pouring', kind: 'conversation',
    titleEn: 'Two silver bowls', titleHe: 'שני ספלים של כסף',
    summaryEn: 'Under the shade of Har HaBayis a sage teaches about the pouring of the water with the morning Tamid of Sukkos. A pilgrim stops to ask how two streams finish together.',
    summaryHe: 'בצל הר הבית מלמד חכם על ניסוך המים עם תמיד של שחר בחג הסוכות. עולה רגל עוצר ושואל כיצד שני הקילוחים כלים בבת אחת.',
    stationId: 'har_torah_porticoes', sourceId: 'har_torah_porticoes',
    citationEn: 'Sukkah 4:9 · Rosh Hashanah 16a · Sanhedrin 88b', citationHe: 'סוכה ד׳, ט׳ · ראש השנה ט״ז ע״א · סנהדרין פ״ח ע״ב',
    eras: HOUSES, timeOfDay: 'day', weekdayOnly: false, listenRadiusAmos: 28,
    places: {
      bayis_shlishi: place([214.3, 2.6, -107.1], [195, 8, -101], [211, 1.4, -107], 44),
      bayis_sheni: place([229.4, 2.6, -40], [231.4, 7, -28], [229.8, 1.4, -41], 56),
      bayis_sheni_ezra: place([140, 8.6, 18], [125, 13, 12], [140, 7, 18], 46),
      bayis_rishon: place([-100, 2.6, 86], [-100, 10, 70], [-103, 1, 87], 62),
    },
    lines: lines('water', {
      sage: ['Sage', 'חכם', 'dayan_elder'],
      student: ['Disciple', 'תלמיד', 'scholar_young'],
      pilgrim: ['Pilgrim who stopped to listen', 'עולה רגל שנעצר להקשיב', 'pilgrim_father'],
    }, [
      ['sage', 'Sit, sit, there is room in the shade. Today we are reviewing the laws of Sukkos. What is added to the morning Tamid on every day of the Festival?'],
      ['student', 'The pouring of the water, my master. All year round, wine is poured with the Tamid. On Sukkos, water is poured as well.'],
      ['sage', 'And where does the water come from?'],
      ['student', 'From the Shiloach. They fill a golden flask that holds three lugin. When they reach the Water Gate they sound a tekiah, a teruah, and a tekiah.'],
      ['pilgrim', 'Forgive me. May a man from the road ask a question?'],
      ['sage', 'Ask, ask. Questions from the road are welcome here.'],
      ['pilgrim', 'When I stood far back on Sukkos, I saw the Kohen go up the ramp and turn to his left. How does he pour two things at one time?'],
      ['sage', 'Two silver bowls stand there, at the southwestern corner of the Mizbeach. The western one is for water and the eastern one is for wine. Each has a hole at the bottom, like a thin nostril.'],
      ['student', 'And the holes are not the same. The hole for the wine is wide, and the hole for the water is narrow.'],
      ['pilgrim', 'Why should that be?'],
      ['sage', 'You tell him.', 0.4],
      ['student', 'Because wine is thicker, and it runs slowly. With a wide hole for the wine and a narrow hole for the water, both bowls are empty at the same moment.', 0.8],
      ['pilgrim', 'So much care, so that two streams should finish together.'],
      ['sage', 'In this House, being careful is how we show our love. Now, why do we pour water, and why at this season?'],
      ['student', 'Because on the Festival the world is judged for its water. The Holy One, blessed is He, said: Pour water before Me on the Festival, so that the rains of your year will be blessed.'],
      ['pilgrim', 'And why did the people call out to the Kohen, Raise your hand?'],
      ['sage', 'Because once a man poured the water over his own feet, and all the people pelted him with their esrogim. Ever since, they call out, Raise your hand, so that everyone can see it go into the bowl.'],
      ['pilgrim', 'I have a field in the valley. When the first rain falls, I will think of those two bowls.'],
      ['sage', 'Think of them, and tell your children. Now, from the beginning. Who can say it all by heart?', 1.2],
    ]),
  }),
  script({
    id: 'thirteen_shofaros', kind: 'conversation',
    titleEn: 'The boy’s half-shekel', titleHe: 'מחצית השקל של הילד',
    summaryEn: 'A family stands before the thirteen chests that are shaped like shofaros. The treasurer explains what is written on each one, and a mother pays for her pair of birds.',
    summaryHe: 'משפחה עומדת לפני שלושה עשר השופרות. הגזבר מסביר מה כתוב על כל אחד, ואם נותנת את מעות קינה.',
    stationId: 'har_thirteen_shofaros', sourceId: 'har_thirteen_shofaros',
    citationEn: 'Shekalim 1:3, 5:6, 6:5 · Shemos 30:15 · Eruvin 32a', citationHe: 'שקלים א׳, ג׳; ה׳, ו׳; ו׳, ה׳ · שמות ל׳, ט״ו · עירובין ל״ב ע״א',
    eras: LATER, timeOfDay: 'day', weekdayOnly: true, listenRadiusAmos: 28,
    places: {
      bayis_shlishi: place([156, 2.6, -44], [169, 10, -19], [156, 1, -40], 56),
      bayis_sheni: place([95.5, 8.6, -56], [104, 13, -39], [96, 7, -57], 60),
      bayis_sheni_ezra: place([92, 8.6, -55], [104, 16, -32], [92, 7, -52], 60),
    },
    lines: lines('shofaros', {
      treasurer: ['Kohen, treasurer', 'כהן גזבר', 'kohen_treasurer', KOHEN_LEVI],
      father: ['Father', 'אב', 'pilgrim_father'],
      mother: ['Mother', 'אם', 'pilgrim_mother'],
      child: ['Child', 'ילד', 'pilgrim_child'],
    }, [
      ['treasurer', 'Come, come, one at a time. The chest is narrow at the top and wide at the bottom, like a shofar, so that no hand can reach in. What have you brought?'],
      ['father', 'My half-shekel for this year.'],
      ['treasurer', 'Then this is your chest, the first one. You see what is written on it? New Shekels. Let it fall.', 1.3],
      ['child', 'It rang! Now me!'],
      ['treasurer', 'You are not obligated yet, young man. Who is giving for you?'],
      ['father', 'I am. I began last year.'],
      ['treasurer', 'Then you may not stop now. Once a father begins to give the half-shekel for his son, he gives it every year. Reach up. There.', 1.2],
      ['child', 'Is mine the same as Father’s?'],
      ['treasurer', 'Exactly the same. The rich shall not give more, and the poor shall not give less. The daily Tamid is bought from everyone’s coins together. Yours too.'],
      ['father', 'And the other chests? What is written on them?'],
      ['treasurer', 'There are thirteen. New Shekels. Old Shekels, for a man who missed last year and pays it now. Bird offerings. Young birds for an Olah. Wood. Frankincense. Gold for the Kapores. And six for free-will gifts.'],
      ['mother', 'I gave birth to a daughter in the spring, and my days are complete. I have brought the money for my two birds. Must I wait here until I see them offered?'],
      ['treasurer', 'No. Put it in the chest for the bird offerings, and immerse, and this evening you may eat of the holy portions. The court of the Kohanim does not leave its place until all the money in that chest has been spent on birds.'],
      ['mother', 'You do not even ask my name?'],
      ['treasurer', 'I do not need it. He before whom you gave it knows.', 0.9],
      ['child', 'And what about somebody who has no money at all?'],
      ['treasurer', 'Come here, I will tell you quietly. There is a chamber in the Mikdash called Lishkas Chasha’im, the Silent Chamber. People put money in it, and no one sees who gave. Poor people take from it, and no one sees who took.', 0.9],
      ['father', 'Did you hear that? Remember it longer than you remember the ringing. Come, hold my hand.', 1.2],
    ]),
  }),
  script({
    id: 'wood_chamber', kind: 'conversation',
    titleEn: 'Toward the light', titleHe: 'מתליעין בעצים',
    summaryEn: 'In the Wood Chamber, Kohanim with blemishes check each log for worms. An old Kohen teaches a young one, who broke his hand and cannot serve this week.',
    summaryHe: 'בלשכת העצים כהנים בעלי מומים מתליעים בעצים. כהן זקן מלמד כהן צעיר, שנשברה ידו ואינו יכול לעבוד בשבת משמרתו.',
    stationId: 'har_wood_chamber', sourceId: 'har_wood_chamber',
    citationEn: 'Middos 2:5 · Tamid 2:3, 29b · Menachos 85b · Taanis 31a · Vayikra 21:19, 22', citationHe: 'מדות ב׳, ה׳ · תמיד ב׳, ג׳, כ״ט ע״ב · מנחות פ״ה ע״ב · תענית ל״א ע״א · ויקרא כ״א, י״ט, כ״ב',
    eras: LATER, timeOfDay: 'day', weekdayOnly: true, listenRadiusAmos: 26,
    places: {
      bayis_shlishi: place([78, 2.6, -74], [85, 9, -58], [76.6, 1.4, -74.5], 46),
      bayis_sheni: place([141, 8.6, -46.6], [150, 12.5, -36], [141, 7, -48], 52),
      bayis_sheni_ezra: place([144, 8.6, -48], [150, 14, -31], [143.4, 7, -48.5], 50),
    },
    lines: lines('wood', {
      old: ['Old Kohen', 'כהן זקן', 'kohen_senior', KOHEN_LEVI],
      young: ['Young Kohen with a broken hand', 'כהן צעיר שנשברה ידו', 'scholar_young', KOHEN_LEVI],
      altar: ['Kohen from the Mizbeach', 'כהן מן המערכה', 'kohen_treasurer', KOHEN_LEVI],
    }, [
      ['old', 'Turn it toward the light. No, all the way around. A worm does not announce himself.'],
      ['young', 'This one looks clean to me.'],
      ['old', 'Look there, by the knot. Do you see that fine dust? Somebody lives in there. Put it on the other pile.', 0.8],
      ['young', 'The whole log, for one small hole?'],
      ['old', 'Any wood in which a worm is found is unfit for the Mizbeach. If the wood is moist, it is finished. If it is dry, you may scrape that place out, and then it is fit.'],
      ['young', 'I was supposed to be on the ramp this week. Then I broke my hand, and they sent me here.'],
      ['old', 'I know. I have sat in this chamber for thirty years. I have never carried anything up that ramp. And the wood of every fire on that Mizbeach has passed through my hands.', 0.8],
      ['young', 'Does that not trouble you?'],
      ['old', 'At your age it did. Then I read the verse again. The Torah says of a Kohen with a blemish that he eats of the holy portions. He is not sent away from the table, and he is not sent away from the work.', 0.8],
      ['altar', 'Peace to the chamber! I need two logs for the afternoon Tamid. What do you have for me?'],
      ['old', 'Fig, walnut and pine, dry all the way through. No olive wood, and no wood of the vine.'],
      ['young', 'Why not olive and vine?'],
      ['altar', 'Some say it is because they are full of knots, and they smoke. Others say it is to spare the trees that give the Land its oil and its wine.'],
      ['old', 'And all of this was cut before the fifteenth of Av, while the sun was still strong enough to dry it. After that day we put away the axes.'],
      ['young', 'Here. I have turned this one three times. It is clean.', 1],
      ['altar', 'It is. Then it goes up this afternoon. Stand at the door and watch for the smoke.'],
      ['young', 'That is the first log I ever sent to the Mizbeach.'],
      ['old', 'Take the next one. Toward the light.', 1.2],
    ]),
  }),
  script({
    id: 'family_ascending', kind: 'conversation',
    titleEn: 'Barefoot at the gate', titleHe: 'לא במקלו ולא במנעלו',
    summaryEn: 'A family comes up for the Regel. The boy asks about the stones, and a Levi at the gate explains why the shoes, the staff and the money belt stay outside.',
    summaryHe: 'משפחה עולה לרגל. הילד שואל על האבנים, ולוי שבשער מסביר מדוע המנעל, המקל והפונדה נשארים בחוץ.',
    stationId: 'har_hakafah_pilgrims', sourceId: 'shalosh_regalim_reiyah',
    citationEn: 'Berachos 9:5 · Chagigah 1:1 · Tehillim 122:1–2 · Shemos 3:5', citationHe: 'ברכות ט׳, ה׳ · חגיגה א׳, א׳ · תהלים קכ״ב, א׳–ב׳ · שמות ג׳, ה׳',
    eras: ['bayis_shlishi', 'bayis_sheni', 'bayis_rishon'], timeOfDay: 'day', weekdayOnly: true, listenRadiusAmos: 28,
    places: {
      bayis_shlishi: place([188, 2.6, 14], [172, 11, 42], [184, 1, 4], 46),
      bayis_sheni: place([192, 2.6, 34], [212, 11, 56], [192, 1.4, 34], 50),
      bayis_rishon: place([66, 2.6, 22], [80, 9, 42], [66, 1.4, 22], 52),
    },
    lines: lines('family', {
      child: ['Child', 'ילד', 'pilgrim_child'],
      father: ['Father', 'אב', 'pilgrim_father'],
      mother: ['Mother', 'אם', 'pilgrim_mother'],
      levi: ['Levi at the gate', 'לוי שוער', 'watch_levi', KOHEN_LEVI],
    }, [
      ['child', 'Father, are those stones, or are they houses?'],
      ['father', 'Stones, my son. People cut every one of them and set it in its place. Go ahead, put your hand on it.'],
      ['mother', 'Three days on the road, and his feet hurt the whole way. Then he saw the gate, and now he cannot stand still.'],
      ['child', 'How high does it go?'],
      ['mother', 'High. When I was a girl we used to sing on the last hill: I rejoiced when they said to me, let us go to the House of Hashem.'],
      ['father', 'Our feet were standing within your gates, Yerushalayim. Say it with us.', 0.9],
      ['levi', 'Welcome, come in peace. Good — you left your walking staff, shoes, and money belt outside the gate, and wiped the dust from your feet.'],
      ['child', 'No shoes at all?'],
      ['levi', 'None at all. And no one runs through here to save a few steps. This is not a shortcut. When Moshe stood on holy ground, he was told: Take your shoes off your feet.'],
      ['mother', 'Give me your foot. Look at this dust! Half the road has come up with us.', 0.8],
      ['child', 'The stone is warm.'],
      ['father', 'And smooth. Think how many people have walked here before you.'],
      ['levi', 'Is he old enough to come up with you?'],
      ['father', 'He can hold my hand and walk up from Yerushalayim to Har HaBayis. That is how the Sages measured it. From then on, a father teaches his son to come.'],
      ['levi', 'Then take his hand. Go in, and turn to the right, like everyone. I will keep your staff until you come down.'],
      ['child', 'Will we see the Kohanim?'],
      ['mother', 'You will see them. And if you are very quiet, you will hear the Levi’im.'],
      ['child', 'I am quiet. I am already quiet.', 1.2],
    ]),
  }),
  script({
    id: 'leviim_tuning', kind: 'conversation',
    titleEn: 'Tuning before the Shir', titleHe: 'מכוונים את הכינורות',
    summaryEn: 'The Levi’im tune kinoros and nevalim before the wine is poured. A young singer who has finished his five years of learning goes over the psalm of each day.',
    summaryHe: 'הלויים מכוונים כינורות ונבלים קודם ניסוך היין. משורר צעיר שהשלים חמש שנות לימוד חוזר על שיר של כל יום.',
    stationId: 'duchan', sourceId: 'leviim_choir',
    citationEn: 'Tamid 7:3–4 · Arachin 2:3–6, 11a · Middos 2:6 · Chullin 24a', citationHe: 'תמיד ז׳, ג׳–ד׳ · ערכין ב׳, ג׳–ו׳, י״א ע״א · מדות ב׳, ו׳ · חולין כ״ד ע״א',
    eras: LATER, timeOfDay: 'day', weekdayOnly: true, listenRadiusAmos: 26,
    places: {
      bayis_shlishi: place([35, 7.8, -13], [24, 8, -14], [35, 7.5, -13], 52),
      bayis_sheni: place([40, 8.6, 20.5], [51, 11, 22], [38, 8.6, 20.5], 50),
      bayis_sheni_ezra: place([12.4, 17.6, 13], [0, 20.5, 6], [12.4, 16, 14], 56),
    },
    lines: lines('tuning', {
      singer: ['Leader of the singers', 'ראש המשוררים', 'levi_singer', KOHEN_LEVI],
      young: ['Young singer', 'משורר צעיר', 'scholar_young', KOHEN_LEVI],
      elder: ['Elder of the Levi’im', 'זקן הלויים', 'dayan_elder', KOHEN_LEVI],
      boy: ['Levite boy', 'ילד בן לוי', 'pilgrim_child', KOHEN_LEVI],
    }, [
      ['singer', 'Listen. No, lower. Bring the string up to your voice, and not your voice to the string.', 0.9],
      ['young', 'Now?'],
      ['singer', 'Now. There are never fewer than nine kinoros here, and we may add as many as we like. If one of them is sour, the whole Azarah hears it.'],
      ['elder', 'Nevalim, never fewer than two, and never more than six. And of cymbals, one alone.'],
      ['young', 'I have been learning for five years. I know these strings better than I know my own hands.'],
      ['elder', 'Good. Now remember what the strings are for. The song of the Levi’im is in the mouth. The instruments make it sweeter.'],
      ['boy', 'And what about us?'],
      ['singer', 'You do not stand up on the Duchan with us. You stand on the floor, at our feet, and you sing high. You are the spice in the song.', 0.8],
      ['elder', 'Boy, what do we sing on the first day of the week?'],
      ['boy', 'The earth is Hashem’s, and all that fills it. And on the second day, Great is Hashem, and greatly praised. On the third, the psalm about judges. On the fourth, the psalm about justice.'],
      ['young', 'On the fifth, Sing for joy. On the sixth, Hashem reigns, He is robed in majesty. And on Shabbos, A psalm, a song for the day of Shabbos.'],
      ['elder', 'A song for the time to come, for the day that will be all Shabbos and rest, for everlasting life.', 0.9],
      ['singer', 'And when do you begin?'],
      ['young', 'When the Kohen bends down to pour the wine, the deputy waves the cloths, the cymbal sounds, and we begin.'],
      ['elder', 'And when we come to a pause, the Kohanim sound the trumpets, and all the people bow down.'],
      ['singer', 'So nobody here sings for himself. When you stop for breath, a whole people bows.', 0.8],
      ['young', 'Once more? The low string?'],
      ['singer', 'Once more.', 1.4],
      ['singer', 'There. Did you hear that? Now leave it alone.', 1.2],
    ]),
  }),
  script({
    id: 'metzora_nikanor', kind: 'conversation',
    titleEn: 'On the threshold', titleHe: 'המצורע בשער ניקנור',
    summaryEn: 'On the eighth day a healed metzora waits at Sha’ar Nikanor. A Kohen explains quietly what will happen, and the man says what he has learned about speech.',
    summaryHe: 'ביום השמיני ממתין המצורע שנרפא בשער ניקנור. כהן מסביר לו בשקט את סדר הדברים, והוא מספר מה למד על שמירת הלשון.',
    stationId: 'har_metzora_nikanor', sourceId: 'har_metzora_nikanor',
    citationEn: 'Negaim 14:8–10 · Vayikra 14:9–20 · Arachin 16b', citationHe: 'נגעים י״ד, ח׳–י׳ · ויקרא י״ד, ט׳–כ׳ · ערכין ט״ז ע״ב',
    eras: LATER, timeOfDay: 'day', weekdayOnly: true, listenRadiusAmos: 20,
    places: {
      bayis_shlishi: place([50.4, 6.6, -3], [46, 8, 1.6], [49.7, 6, -3], 44),
      bayis_sheni: place([26.4, 16.1, -2.9], [20.4, 17.6, 0.6], [25, 15.5, -2.9], 44),
      bayis_sheni_ezra: place([26.4, 16.1, -2.9], [20.4, 17.6, 0.6], [25, 15.5, -2.9], 44),
    },
    lines: lines('metzora', {
      kohen: ['Kohen', 'כהן', 'kohen_senior', KOHEN_LEVI],
      man: ['Healed metzora', 'מצורע שנרפא', 'mourner'],
      second: ['Kohen with the oil', 'הכהן שבידו השמן', 'scholar_young', KOHEN_LEVI],
    }, [
      ['kohen', 'Stand here, on the threshold. Not one step further, please. Are you all right?'],
      ['man', 'I have waited a long time to stand here. I can wait a little more.'],
      ['kohen', 'You shaved yesterday, and washed your clothes, and immersed. And this morning you immersed again, in the Chamber of the Metzora’im?'],
      ['man', 'I did, everything as you told me.'],
      ['kohen', 'Then listen to what will happen, so that nothing startles you. Two Kohanim receive the blood of your Asham, one in a vessel and one in his hand. The first goes to the Mizbeach. The second comes to you.'],
      ['man', 'And I put my head inside.'],
      ['kohen', 'Your head, and I touch your right ear. Then your right hand, and I touch the thumb. Then your right foot, and I touch the big toe. The rest of you stays here. You may not come into the Azarah until your offerings have brought you atonement.', 0.8],
      ['man', 'The ear, the hand, the foot.', 0.9],
      ['kohen', 'You say it as if you know why.'],
      ['man', 'I know where it began. I listened to talk about people, and then I carried it further. I used to think that words weigh nothing.', 0.9],
      ['kohen', 'The Sages said it. He came between a man and his wife, and between a man and his friend. Therefore the Torah says: He shall sit alone.'],
      ['man', 'I sat alone. It was very quiet there. I could hear every word that I had ever said.', 1.1],
      ['second', 'The log of oil is ready. He will sprinkle it seven times toward the Holy of Holies, and then put the oil where the blood was put.'],
      ['kohen', 'The ear, the hand, the foot, and what is left goes on your head. Then your Chatas and your Olah are offered, and you are pure.'],
      ['man', 'And then I may go in, with everyone?'],
      ['kohen', 'With everyone. You will greet people, and they will greet you.', 0.8],
      ['man', 'There is one man that I have to find first. I owe him different words.', 1],
      ['kohen', 'Good. Hold on to that. They are bringing the lamb. Stay close to me now.', 1.2],
    ]),
  }),
  script({
    id: 'night_watch', kind: 'conversation',
    titleEn: 'Ish Har HaBayis makes his rounds', titleHe: 'איש הר הבית מחזר על המשמרות',
    summaryEn: 'At night torches come along the wall. A Levi and his young partner stand up to greet the officer of the watch, who tells them why a House with no enemies needs guards.',
    summaryHe: 'בלילה מתקרבות אבוקות לאורך החומה. לוי וחברו הצעיר עומדים ואומרים שלום לאיש הר הבית, והוא מסביר להם לשם מה שומרים.',
    stationId: 'har_watch_24_posts', sourceId: 'har_watch_24_posts',
    citationEn: 'Middos 1:1–2 · Beis HaBechirah 8:1, 8:10, 8:12 · Tehillim 134:1', citationHe: 'מדות א׳, א׳–ב׳ · בית הבחירה ח׳, א׳, י׳, י״ב · תהלים קל״ד, א׳',
    eras: HOUSES, timeOfDay: 'night', weekdayOnly: true, listenRadiusAmos: 32,
    places: {
      bayis_shlishi: place([198.2, 2.6, -8.8], [183, 8, -17], [199, 2.4, -3], 46),
      bayis_sheni: place([174, 2.6, 78.5], [188, 8, 71], [174, 2.4, 78.5], 46),
      bayis_sheni_ezra: place([177, 2.6, 76.5], [186, 7, 85], [174, 2.4, 75.5], 46),
      bayis_rishon: place([31, 2.6, -12.4], [43, 6.5, -3], [31, 2.2, -12], 46),
    },
    lines: lines('watch', {
      levi: ['Levi on guard', 'לוי שומר', 'watch_levi', KOHEN_LEVI],
      young: ['Young Levi, first night', 'לוי צעיר בלילו הראשון', 'scholar_young', KOHEN_LEVI],
      captain: ['Ish Har HaBayis', 'איש הר הבית', 'watch_captain', KOHEN_LEVI],
    }, [
      ['levi', 'On your feet. Do you see the torches, there at the corner? He is coming around.'],
      ['young', 'How do you know that it is he?'],
      ['levi', 'Because he goes from post to post with torches burning in front of him, and a staff in his hand. Stand straight. Now.', 1.3],
      ['levi', 'Ish Har HaBayis, shalom alecha!', 0.3],
      ['young', 'Ish Har HaBayis, shalom alecha!', 0.8],
      ['captain', 'Shalom. Good, you are standing. How is the night?'],
      ['levi', 'Quiet. The gates are shut, and there is a wind from the west.'],
      ['captain', 'And this one? I do not know this voice.'],
      ['young', 'It is my first night.'],
      ['captain', 'Then learn why I listen for you. A guard who does not stand up and greet me is a guard who is asleep.'],
      ['young', 'And then?'],
      ['captain', 'Then I strike him with this staff, and I am permitted to burn his cloak. People ask, What is that noise in the Azarah? And they are told: A Levi is being beaten and his clothes are burning, because he slept at his post.', 0.9],
      ['young', 'May I ask you something? What are we guarding against? Who would come up here at night?'],
      ['captain', 'No one. We are not here because of thieves, and we are not here because of enemies. A palace that has guards is not like a palace that has none. We stand here for the honor of the House.', 0.8],
      ['levi', 'Twenty-four posts, all night long. Three of Kohanim, and twenty-one of Levi’im.'],
      ['captain', 'You have sung the verse in the daytime. Now you will understand it. Bless Hashem, all you servants of Hashem, who stand in the House of Hashem in the nights.', 1],
      ['young', 'In the nights. That is us.'],
      ['captain', 'That is you. Keep your eyes open until the morning.', 1.8],
      ['levi', 'He has gone on. You may breathe now.'],
      ['young', 'I was breathing. Quietly.', 1.2],
    ]),
  }),
  script({
    id: 'new_mother_birds', kind: 'conversation',
    titleEn: 'The forty-first day', titleHe: 'קרבן יולדת במלאת ימי טהרה',
    summaryEn: 'A mother brings two birds after the birth of her son. The Kohen at the entrance puts her at ease and explains how each one is offered.',
    summaryHe: 'אם מביאה שני עופות אחרי לידת בנה. הכהן שבפתח מרגיע אותה ומסביר לה כיצד קרב כל אחד מהם.',
    stationId: 'har_sotah_kinnim', sourceId: 'har_sotah_kinnim',
    citationEn: 'Vayikra 12:1–8 · Zevachim 10:4', citationHe: 'ויקרא י״ב, א׳–ח׳ · זבחים י׳, ד׳',
    eras: ['bayis_shlishi', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_rishon', 'givon', 'shiloh', 'mishkan'],
    timeOfDay: 'day', weekdayOnly: true, listenRadiusAmos: 20,
    places: {
      bayis_shlishi: place([58, 6.6, -2.9], [67, 9, 1.8], [54.5, 5.4, -2], 46),
      bayis_sheni: place([30.6, 16.1, -2.6], [43, 18.5, 5], [29.5, 15, -1.6], 50),
      bayis_sheni_ezra: place([41, 8.6, -11], [53, 14, 3], [38, 9, -6], 54),
      bayis_rishon: place([35.4, 2.6, 8.4], [46, 7, 15], [33, 1.8, 4], 52),
      shiloh: place([-29, 2.6, -6.4], [-19, 7, 2], [-31, 1.6, -4], 52),
      mishkan: place([-29, 2.6, -6.4], [-19, 7, 2], [-31, 1.6, -4], 52),
      givon: place([-29, 2.6, -6.4], [-19, 7, 2], [-31, 1.6, -4], 52),
    },
    lines: lines('birds', {
      kohen: ['Kohen', 'כהן', 'kohen_senior', KOHEN_LEVI],
      mother: ['Mother', 'אם', 'pilgrim_mother'],
      father: ['Father', 'אב', 'pilgrim_father'],
    }, [
      ['kohen', 'Peace to you both. You are holding that basket as if it were made of glass.'],
      ['mother', 'There are two young doves in it. I have counted the days so carefully, and I am afraid to make a mistake now.'],
      ['kohen', 'Tell me your count.'],
      ['mother', 'Seven days, and then thirty-three. Yesterday the forty days were complete. It is a boy.'],
      ['kohen', 'Mazal tov! May you raise him to Torah, to the chuppah, and to good deeds. Then today is the day.', 0.7],
      ['father', 'We wanted to bring a lamb. It was a hard year for the flock.'],
      ['kohen', 'Do not apologize. The Torah says: If she cannot afford a lamb, she shall take two turtledoves, or two young doves. It made room for you in the verse itself.', 0.8],
      ['mother', 'And both of these are mine?'],
      ['kohen', 'Both. One is a Chatas, and one is an Olah. From now on we keep them apart, so that one is not mistaken for the other.'],
      ['father', 'Which one is offered first?'],
      ['kohen', 'The Chatas, and after it the Olah.'],
      ['mother', 'Do I go in with them?'],
      ['kohen', 'You wait here, at the entrance. The Kohen does the service, and you stand close by and know that it is yours.', 0.7],
      ['mother', 'All these days I have not come to the holy place. I did not know how much I would miss it.', 0.8],
      ['kohen', 'After today that is behind you. The Kohen shall make atonement for her, and she shall be pure.'],
      ['father', 'He is fast asleep. He is missing everything.'],
      ['mother', 'Let him sleep. One day I will tell him that he came here when he was forty-one days old.', 0.8],
      ['kohen', 'Now give me the basket. Gently. There, they are calm. Go home in joy, the three of you.', 1.2],
    ]),
  }),
];

export const AUDIO_SCRIPTS_BY_ID: ReadonlyMap<string, AudioScript> = new Map(AUDIO_SCRIPTS_EN.map((s) => [s.id, s]));

/** Lishkas HaGazis of Bayis Sheni by the Rambam: in the north, and the Sanhedrin looks to the east. See SHENI_RAMBAM in harHabayisLife.ts. */
const GAZIS_IN_NORTH = place([13, 18.6, -70], [22, 23, -70], [9, 17.6, -70], 72, 'heichal');

/** The two scenes that stand elsewhere when Ezras Nashim is drawn in Bayis Shlishi. */
const THIRD_EZRAS_NASHIM_PLACES: Readonly<Record<string, AudioPlace>> = {
  beis_din_azarah: place([143, 2.6, -49.6], [143, 8.5, -34], [143, 1.4, -49.6], 52),
  thirteen_shofaros: place([175, 2.6, -24.8], [160, 9, -10], [175.5, 1.2, -25], 56),
};

/**
 * Where a scene stands in an era and under the reading on screen, or null if it does not take place there.
 * In Bayis Sheni, Lishkas HaGazis is on the south side by the order of Middos 5:4 and on the north side by the Rambam.
 */
export function resolveAudioPlace(s: AudioScript, era: TempleEraId, reading: AudioPlaceReading = {}): AudioPlace | null {
  const base = s.places[era];
  if (!base) return null;
  if (era === 'bayis_sheni' && s.court === 'gazis_71' && reading.sheniChambersOrder === 'rambam') return GAZIS_IN_NORTH;
  if (era === 'bayis_shlishi' && reading.ezrasNashimThird) return THIRD_EZRAS_NASHIM_PLACES[s.id] ?? base;
  return base;
}

/** Whether the people of the scene are really there now. Anyone may still open it by hand at any hour. */
export function isScriptStaged(s: AudioScript, era: TempleEraId, night: boolean, holyDay: boolean): boolean {
  if (!s.places[era]) return false;
  if (s.timeOfDay !== 'any' && (s.timeOfDay === 'night') !== night) return false;
  return !(s.weekdayOnly && holyDay);
}

/**
 * The scene of this era in which a person speaks. The first id that has a scene decides. The two courts of 23 share
 * their station, so of several scenes the one nearest to `atAmos` is meant.
 */
export function sceneForPerson(
  ids: readonly (string | undefined)[], era: TempleEraId, reading: AudioPlaceReading, atAmos: readonly [number, number, number],
): AudioScript | undefined {
  for (const id of ids) {
    let best: { script: AudioScript; distance: number } | undefined;
    for (const script of id ? AUDIO_SCRIPTS_EN : []) {
      if (script.stationId !== id && script.sourceId !== id) continue;
      const at = resolveAudioPlace(script, era, reading)?.anchorAmos;
      if (!at) continue;
      const distance = Math.hypot(at[0] - atAmos[0], at[1] - atAmos[1], at[2] - atAmos[2]);
      if (!best || distance < best.distance - 1) best = { script, distance };
    }
    if (best) return best.script;
  }
  return undefined;
}

export const scriptDurationSec = (s: AudioScript): number =>
  s.lines.reduce((sum, line) => sum + line.estDurationSec + line.pauseAfterSec, 0);

/** Respellings for speech engines only. Captions always show the text as written. */
const SPOKEN: Readonly<Record<string, string>> = {
  'ish har habayis': 'Eesh Har Hah-bah-yis', 'har habayis': 'Har Hah-bah-yis', 'lishkas hagazis': 'Lish-kahs Hah-gah-zees',
  "sha'ar nikanor": 'Shah-ahr Nee-kah-nohr', 'parah adumah': 'Pah-rah Ah-doo-mah', 'shalom alecha': 'shah-lohm ah-leh-khah',
  "ma'aser sheni": 'Mah-ah-sair Shay-nee', "metzora'im": 'meh-tzoh-rah-eem', metzora: 'meh-tzoh-rah', chullin: 'khoo-leen',
  yerushalayim: 'Yeh-roo-shah-lah-yim', azarah: 'Ah-zah-rah', mizbeach: 'Miz-bay-akh', sanhedrin: 'San-heh-drin',
  mikdash: 'Mik-dahsh', kohanim: 'Koh-hah-neem', kohen: 'Koh-hayn', "levi'im": 'Leh-vee-eem', levi: 'Lay-vee', tamid: 'Tah-meed',
  duchan: 'Doo-khahn', shiloach: 'Shee-loh-akh', nevalim: 'neh-vah-leem', kinoros: 'kee-noh-rohs', chatas: 'Khah-tahs',
  olah: 'Oh-lah', asham: 'Ah-shahm', kapores: 'Kah-poh-res', aharon: 'Ah-hah-rohn', yedayah: 'Yeh-dah-yah', galil: 'Gah-leel',
  tamei: 'tah-may', tahor: 'tah-hohr', sukkos: 'Soo-kohs', esrogim: 'es-roh-geem', lugin: 'loo-geen', tekiah: 'teh-kee-ah',
  teruah: 'teh-roo-ah', perutah: 'peh-roo-tah', maneh: 'mah-neh', chuppah: 'khoo-pah', rebbi: 'Reh-bee', nikanor: 'Nee-kah-nohr',
  hashem: 'Hah-shem', shabbos: 'Shah-bohs', moshe: 'Moh-sheh', mazal: 'mah-zahl',
  "lishkas chasha'im": 'Lish-kahs Khah-shah-eem', 'log of oil': 'lohg of oil',
};
const SPOKEN_RE = new RegExp(`(?<![\\w'])(?:${Object.keys(SPOKEN).sort((a, b) => b.length - a.length).join('|')})(?!\\w)`, 'gi');

/** The words that are sent to a speech engine. */
export function toSpokenEnglish(text: string): string {
  return text.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(SPOKEN_RE, (word) => SPOKEN[word.toLowerCase()]!);
}

/** A short key of the written words (FNV-1a). The manifest stores it, so that an old clip never plays under new captions. */
export function lineTextKey(textEn: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < textEn.length; i++) hash = Math.imul(hash ^ textEn.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(16).padStart(8, '0');
}
