import type {
  CameraPresetId, CivilDate, DailyLearningAction, DailyLearningHighlight, DailyLearningTrack, ShittahKey,
} from '../data/dailyLearning';
import { cameraForEraZone, TEMPLE_ERA_MAP, type EraCamera, type SanctuaryZone } from '../data/eras';
import type { PlaythroughMenuId } from '../data/grandeur';
import { isRtlLang, localizeEraName, localizeShittahControl, type Lang } from '../data/i18n';
import { formatHebrewDate } from '../data/liveSchedule';
import { ensureShittos, type ShittahOptions } from '../data/shittahDefaults';
import type { StudySpotlight } from './hud';
import { scrollIntoContainer } from './scrollGuard';
import { escapeHtml, sourceView } from './sourcesView';
import '../styles/dailyLearning.css';

type Schedule = typeof import('../data/dailyLearning');

export interface LearningState {
  track?: DailyLearningTrack;
  israel?: boolean;
  clock?: 'local' | 'jerusalem';
  date?: CivilDate;
}

interface LearningHost {
  launch(spotlight: StudySpotlight): void;
  source(id: string): void;
  shittah(key: ShittahKey): void;
  failed(): void;
}

const labels = {
  en: {
    prev: 'Previous day', today: 'Today', next: 'Next day', schedule: 'Chumash schedule', diaspora: 'Diaspora', israel: 'Israel',
    clock: 'Clock for today’s date', local: 'Local', jerusalem: 'Jerusalem', tracks: 'Daily readings',
    direct: 'Direct', related: 'Related', contextual: 'Contextual', jump: 'Jump in 3D', source: 'Source',
    story: 'Story', keilim: 'Vessel', sequence: 'Avodah', event: 'Ceremony', playthrough: 'Playthrough', view: 'Location',
    shittos: 'Related Shittos', empty: 'There is no 3D scene for this reading. Try another track or day.',
  },
  he: {
    prev: 'היום הקודם', today: 'היום', next: 'היום הבא', schedule: 'לוח לימוד החומש', diaspora: 'חו״ל', israel: 'ארץ ישראל',
    clock: 'השעון לקביעת התאריך', local: 'זמן מקומי', jerusalem: 'ירושלים', tracks: 'שיעורי היום',
    direct: 'קשר ישיר', related: 'נושא קרוב', contextual: 'רקע', jump: 'מעבר לתלת־ממד', source: 'מקור',
    story: 'סיפור', keilim: 'כלי המקדש', sequence: 'עבודה', event: 'מעמד', playthrough: 'התנסות', view: 'מקום',
    shittos: 'שיטות בנושא', empty: 'לשיעור זה אין המחשה בתלת־ממד. אפשר לבחור שיעור אחר או יום אחר.',
  },
  yi: {
    prev: 'דער פריערדיקער טאָג', today: 'היינט', next: 'דער קומענדיקער טאָג', schedule: 'דער לוח פון חומש', diaspora: 'חוץ לארץ', israel: 'ארץ ישראל',
    clock: 'לויט וועלכן זייגער מען רעכנט דעם טאָג', local: 'אָרטיקע צייט', jerusalem: 'ירושלים', tracks: 'די שיעורים פון היינט',
    direct: 'גלייכער שייכות', related: 'פאַרבונדן', contextual: 'הינטערגרונט', jump: 'זען אין דריי מאָסן', source: 'מקור',
    story: 'מעשה', keilim: 'כלי המקדש', sequence: 'עבודה', event: 'מעמד', playthrough: 'מיטשפּילן', view: 'אָרט',
    shittos: 'שיטות צום ענין', empty: 'פאַר דעם שיעור איז ניטאָ קיין סצענע. קלייבט אויס אַן אַנדער שיעור אָדער טאָג.',
  },
  fr: {
    prev: 'Jour précédent', today: 'Aujourd’hui', next: 'Jour suivant', schedule: 'Calendrier du Houmach', diaspora: 'Diaspora', israel: 'Israël',
    clock: 'Fuseau horaire du jour', local: 'Heure locale', jerusalem: 'Jérusalem', tracks: 'Lectures du jour',
    direct: 'Lien direct', related: 'Sujet lié', contextual: 'Contexte', jump: 'Voir en 3D', source: 'Source',
    story: 'Récit', keilim: 'Objet sacré', sequence: 'Service', event: 'Cérémonie', playthrough: 'Parcours', view: 'Lieu',
    shittos: 'Avis sur le sujet', empty: 'Aucune scène en 3D pour cette lecture. Choisissez une autre étude ou un autre jour.',
  },
  ru: {
    prev: 'Предыдущий день', today: 'Сегодня', next: 'Следующий день', schedule: 'Расписание чтения Хумаша', diaspora: 'Диаспора', israel: 'Израиль',
    clock: 'Часовой пояс для определения даты', local: 'Местное время', jerusalem: 'Иерусалим', tracks: 'Чтение на день',
    direct: 'Прямая связь', related: 'Близкая тема', contextual: 'Контекст', jump: 'Открыть в 3D', source: 'Источник',
    story: 'Рассказ', keilim: 'Утварь', sequence: 'Служение', event: 'Церемония', playthrough: 'Пройти самому', view: 'Место',
    shittos: 'Мнения по теме', empty: 'Для этого отрывка нет сцены в 3D. Выберите другой раздел или день.',
  },
  es: {
    prev: 'Día anterior', today: 'Hoy', next: 'Día siguiente', schedule: 'Calendario del Jumash', diaspora: 'Diáspora', israel: 'Israel',
    clock: 'Zona horaria de la fecha actual', local: 'Hora local', jerusalem: 'Jerusalén', tracks: 'Lecturas del día',
    direct: 'Vínculo directo', related: 'Tema afín', contextual: 'Contexto', jump: 'Ver en 3D', source: 'Fuente',
    story: 'Relato', keilim: 'Utensilio', sequence: 'Servicio', event: 'Ceremonia', playthrough: 'Recorrido', view: 'Lugar',
    shittos: 'Opiniones sobre el tema', empty: 'Esta lectura no tiene una escena en 3D. Elige otro estudio u otro día.',
  },
} satisfies Record<Lang, Record<string, string>>;

const PREFS = 'mikdash-daily-learning';
function readPreferences(tracks: readonly DailyLearningTrack[]): LearningState {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS) ?? '{}');
    return {
      track: tracks.includes(saved.track) ? saved.track : undefined,
      israel: typeof saved.israel === 'boolean' ? saved.israel : undefined,
      clock: saved.clock === 'jerusalem' ? 'jerusalem' : 'local',
    };
  } catch { return {}; }
}

// A source can have a closer camera for this era. Otherwise use the checked
// sanctuary pose in that era, never the Third House's coordinates in another building.
const zones: Record<CameraPresetId, SanctuaryZone> = {
  mount: 'overview', outer: 'outer_court', court: 'outer_court', inner: 'altar_azarah',
  altar: 'altar_azarah', ramp: 'altar_azarah', basin: 'kiyor', rings: 'altar_azarah',
  ulam: 'ulam', heichal: 'heichal', menorah: 'heichal', table: 'heichal', incense: 'heichal',
  curtain: 'heichal', ark: 'devir', water: 'outer_court', west: 'overview', chambers: 'altar_azarah',
};

// The calendar names vessels and rites with keliId and sequenceId. Also accept
// explicit study links with a camera, playthrough or opinion override.
type LearningLink = DailyLearningAction & {
  playthroughId?: PlaythroughMenuId;
  keilimId?: DailyLearningAction['keliId'];
  avodahId?: DailyLearningAction['sequenceId'];
  focus?: EraCamera;
  shittah?: Partial<ShittahOptions>;
};

type LearningAction = Exclude<StudySpotlight['action'], undefined | { kind: 'camera' }>;

export function learningDestinations(link: LearningLink): (StudySpotlight & { action: LearningAction })[] {
  const { era, sourceId, storyId, eventId, stepId, stageId, playthroughId, cameraPreset, shittah } = link;
  const vesselId = link.keliId ?? link.keilimId;
  const sequenceId = link.sequenceId ?? link.avodahId;
  const actions: LearningAction[] = [];
  if (storyId) actions.push({ kind: 'story', storyId });
  if (playthroughId) actions.push({ kind: 'playthrough', playthroughId });
  if (sequenceId) actions.push({ kind: 'sequence', sequenceId, stageId });
  if (eventId) actions.push({ kind: 'event', eventId, stepId });
  if (vesselId) actions.push({ kind: 'keilim', vesselId });
  const focus = link.focus ?? sourceView(sourceId, era) ?? cameraForEraZone(era, zones[cameraPreset ?? 'mount']);
  const preset = era === 'bayis_shlishi' && !link.focus ? cameraPreset : undefined;
  actions.push({ kind: 'view', focus, preset });
  return actions.map((action) => ({ era, sourceId, shittah, action }));
}

export function mountLearning(
  panel: HTMLElement, schedule: Schedule, lang: Lang, state: LearningState, host: LearningHost,
): void {
  const { DAILY_LEARNING_TRACKS: tracks, TRACK_LABELS, parseCivilDate, addCivilDays, getDailyLearningReport } = schedule;
  const copy = labels[lang];
  const rtl = isRtlLang(lang);
  if (!state.track) {
    Object.assign(state, readPreferences(tracks));
    state.clock ??= 'local';
    state.israel ??= Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Jerusalem';
  }
  const text = (s: string) => rtl
    ? s.split(/(\d+(?:[.:/–-]\d+)*)/g).map((part, i) => i % 2 ? `<bdi dir="ltr">${part}</bdi>` : escapeHtml(part)).join('')
    : escapeHtml(s);
  const root = document.createElement('div');
  root.className = 'daily-study';
  root.innerHTML = `
    <div class="daily-date">
      <button type="button" data-day="prev" aria-label="${copy.prev}" title="${copy.prev}"><span dir="ltr">${rtl ? '›' : '‹'}</span></button>
      <div role="status" aria-atomic="true"><time dir="ltr"></time><span></span></div>
      <button type="button" data-day="today">${copy.today}</button>
      <button type="button" data-day="next" aria-label="${copy.next}" title="${copy.next}"><span dir="ltr">${rtl ? '‹' : '›'}</span></button>
    </div>
    <div class="daily-settings">
      <div role="group" aria-label="${copy.schedule}">
        <button type="button" data-locale="diaspora">${copy.diaspora}</button>
        <button type="button" data-locale="israel">${copy.israel}</button>
      </div>
      <div role="group" aria-label="${copy.clock}">
        <button type="button" data-daily-clock="local">${copy.local}</button>
        <button type="button" data-daily-clock="jerusalem">${copy.jerusalem}</button>
      </div>
    </div>
    <div class="daily-tracks" role="tablist" aria-label="${copy.tracks}">
      ${tracks.map((id) => `<button type="button" role="tab" id="daily-${id}" data-track="${id}" aria-controls="daily-reading">
        <span>${text(TRACK_LABELS[id][lang])}</span><strong></strong>
      </button>`).join('')}
    </div>
    <div role="tabpanel" id="daily-reading"></div>`;
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const reading = root.querySelector<HTMLElement>('[role="tabpanel"]')!;
  const time = root.querySelector('time')!;

  function showHighlight(highlight: DailyLearningHighlight | null): void {
    if (!highlight) {
      reading.innerHTML = `<p class="daily-empty">${copy.empty}</p>`;
      reading.tabIndex = 0;
      return;
    }
    reading.removeAttribute('tabindex');
    const { action, title, summary, citation, relevance } = highlight;
    const targets = learningDestinations(action);
    reading.innerHTML = `
      <article class="daily-highlight">
        <div class="daily-meta"><span data-relevance="${relevance}">${copy[relevance]}</span>
          <span>${text(localizeEraName(lang, TEMPLE_ERA_MAP[action.era]))}</span></div>
        <h3>${text(title[lang])}</h3>
        <p>${text(summary[lang])}</p>
        <cite>${text(citation[lang])}</cite>
        <div class="daily-actions">
          ${targets.map(({ action: target }, i) => {
            const { kind } = target;
            const label = copy[kind];
            return `<button type="button" data-jump="${kind}">${i ? label : copy.jump + ' · ' + label}</button>`;
          }).join('')}
          <button type="button" data-daily-source>${copy.source}</button>
        </div>
        ${action.shittahKeys.length ? `<details><summary>${copy.shittos}</summary></details>` : ''}
      </article>`;
    reading.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach((button, i) => {
      button.onclick = () => host.launch(targets[i]!);
    });
    reading.querySelector<HTMLButtonElement>('[data-daily-source]')!.onclick = () => host.source(action.sourceId);
    const details = reading.querySelector('details');
    if (details) details.ontoggle = async () => {
      if (!details.open || details.querySelector('button')) return;
      try {
        const { SHITTAH_CONTROLS } = await ensureShittos();
        if (!details.isConnected || details.querySelector('button')) return;
        for (const key of action.shittahKeys) {
          const control = SHITTAH_CONTROLS.find((item) => item.key === key);
          if (!control) continue;
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = localizeShittahControl(lang, control).title;
          button.onclick = () => host.shittah(key);
          details.append(button);
        }
      } catch { if (details.isConnected) { details.open = false; host.failed(); } }
    };
  }

  function render(): void {
    const date = state.date ?? parseCivilDate(new Date(), state.clock);
    const { today } = getDailyLearningReport(date, 0, { israel: state.israel });
    const readings = { daf_yomi: today.dafYomi, rambam_3: today.rambam3, rambam_1: today.rambam1, chumash: today.chumash };
    state.track ??= today.highlights[0]?.track ?? tracks[0]!;
    time.dateTime = time.textContent = today.iso;
    time.nextElementSibling!.textContent = formatHebrewDate(today.hebrewDate, lang);
    for (const button of root.querySelectorAll<HTMLElement>('[data-locale], [data-daily-clock]')) {
      const { locale, dailyClock: clock } = button.dataset;
      const selected = locale ? (locale === 'israel') === state.israel : clock === state.clock;
      button.setAttribute('aria-pressed', String(selected));
    }
    tracks.forEach((id, i) => {
      const tab = tabs[i]!;
      tab.tabIndex = state.track === id ? 0 : -1;
      tab.setAttribute('aria-selected', String(state.track === id));
      tab.querySelector('strong')!.innerHTML = text(readings[id].citation[lang]);
    });
    reading.setAttribute('aria-labelledby', 'daily-' + state.track);
    showHighlight(readings[state.track].highlight);
  }

  function choose(track: DailyLearningTrack): void {
    state.track = track;
    try {
      localStorage.setItem(PREFS, JSON.stringify({ track, israel: state.israel, clock: state.clock }));
    } catch { /* Private browsing still keeps the choices in memory. */ }
    render();
  }

  tabs.forEach((tab, i) => {
    tab.onclick = (event) => {
      choose(tracks[i]!);
      if (event.detail && matchMedia('(max-height: 500px)').matches) {
        scrollIntoContainer(reading, panel);
      }
    };
    tab.onkeydown = (event) => {
      const step = rtl ? -1 : 1;
      const next = { ArrowLeft: i - step, ArrowRight: i + step, ArrowUp: i - 2, ArrowDown: i + 2, Home: 0, End: tracks.length - 1 }[event.key];
      if (typeof next !== 'number') return;
      event.preventDefault();
      event.stopPropagation();
      const target = (next + tracks.length) % tracks.length;
      choose(tracks[target]!);
      tabs[target]!.focus({ preventScroll: true });
      scrollIntoContainer(tabs[target], panel);
    };
  });
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-day], [data-locale], [data-daily-clock]')) {
    button.onclick = () => {
      const { day, locale, dailyClock: clock } = button.dataset;
      if (day) {
        const current = state.date ?? parseCivilDate(new Date(), state.clock);
        state.date = day === 'today' ? undefined : addCivilDays(current, day === 'prev' ? -1 : 1);
        render();
        return;
      } else if (locale) state.israel = locale === 'israel';
      else if (clock === 'local' || clock === 'jerusalem') {
        state.clock = clock;
        state.date = undefined;
      }
      choose(state.track!);
    };
  }
  render();
  panel.replaceChildren(root);
}
