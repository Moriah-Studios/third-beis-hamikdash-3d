import type { D1Database, Env } from './index';
import { visitorKey, type VisitMetric } from '../src/engine/visitorAnalytics';
import { SOURCE_IDS } from '../src/data/sourceIds';
import { PLAYTHROUGH_MENU, STORY_MENU } from '../src/data/grandeur';
import { SHITTAH_KEYS } from '../src/data/shittahDefaults';
import { TEMPLE_ERA_IDS } from '../src/data/eraLayout';

const dayMs = 86_400_000;
const utc = (time: number) => new Date(time).toISOString().slice(0, 10);
type Summary = 'landing' | 'visit' | 'enter' | 'session' | 'boot_ms' | 'boot_err' | 'webgl_lost';
const breakdown = {
  country: 'countries', hour: 'hourly', referrer: 'referrers', utm: 'utms', lang: 'languages', device: 'devices',
  renderer: 'renderers', tier: 'tiers', boot_bucket: 'bootBuckets', stay: 'stayBuckets', era: 'eras',
  story_start: 'storiesStarted', story_done: 'storiesCompleted',
  playthrough_start: 'playthroughStarts', playthrough_step: 'playthroughSteps', playthrough_done: 'playthroughCompleted',
  avodah: 'avodah', vessel: 'vessels', shittah_preset: 'shittahPresets', shittah_toggle: 'shittahToggles',
  source: 'sources', mode: 'modes', search_zero: 'zeroSearches',
} as const satisfies Record<Exclude<VisitMetric, Summary>, string>;
const capped = new Set(['referrer', 'utm', 'search_zero']);
const stories = new Set<string>(STORY_MENU.map(item => item.id));
const journeys = new Set<string>(PLAYTHROUGH_MENU.map(item => item.id));
const opinionIds = new Map(SHITTAH_KEYS.map(key => [key.toLowerCase(), key]));
const ids = (str: string) => new Set(str.trim().split(/\s+/));

// Only an assigned two-letter country code from Cloudflare may contribute. In
// particular, exclude the unknown and anonymous-network markers.
const countries = ids(`ad ae af ag ai al am ao aq ar as at au aw ax az ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bv bw by bz
  ca cc cd cf cg ch ci ck cl cm cn co cr cu cv cw cx cy cz de dj dk dm do dz ec ee eg eh er es et fi fj fk fm fo fr
  ga gb gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy hk hm hn hr ht hu id ie il im in io iq ir is it je jm jo jp
  ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz
  na nc ne nf ng ni nl no np nr nu nz om pa pe pf pg ph pk pl pm pn pr ps pt pw py qa re ro rs ru rw
  sa sb sc sd se sg sh si sj sk sl sm sn so sr ss st sv sx sy sz tc td tf tg th tj tk tl tm tn to tr tt tv tw tz
  ua ug um us uy uz va vc ve vg vi vn vu wf ws xk ye yt za zm zw`);

// Bootstrapping the Worker must not pull in the viewer, its translations or the 3D builders.
// The integration test compares the compact ID sets with the site's actual catalogues.
const allowed: Record<string, ReadonlySet<string>> = {
  lang: ids('en he yi fr ru es'),
  device: ids('phone tablet desktop'),
  renderer: ids('webgpu webgl2 blood'),
  tier: ids('ultra_low low medium high ultra'),
  boot_bucket: ids('lt_2s 2_5s 5_10s 10_20s 20s_plus bg_tab'),
  stay: ids('lt_15s 15_60s 1_5m 5m_plus'),
  mode: ids('walk explore film'),
  era: new Set(TEMPLE_ERA_IDS),
  source: SOURCE_IDS,
  story_start: stories, story_done: stories,
  playthrough_start: journeys, playthrough_done: journeys,
  shittah_toggle: new Set(opinionIds.keys()),
  shittah_preset: ids(`rambam_yechezkel rambam_rebbe raavad_hasagos rashi_middos tosefos_yom_tov
    gra_chazon_ish radak metzudos malbim ramchal_mishkanei_elyon tiferes_yisrael rosh_shemayah
    ramban_mishkan gra_yechezkel abarbanel_shlishi custom`),
  avodah: ids(`tamid yom_kippur korbanos korban_olah korban_chatas korban_chatas_pnimis korban_asham
    korban_shelamim korban_todah korban_menachos korban_olas_haof korban_chatas_haof korban_bechor_maaser
    pesach shalosh_regalim korban_haomer pesach_sheni shavuos tu_bav_eitzim rosh_hashanah sukkos
    shemini_atzeres hakhel yovel chanukah_kislev chanukas_habayis shabbos_lechem rosh_chodesh
    kiddush_hachodesh maamad_taanis parah_adumah taharas_hametzora tiglachas_hanazir seder_hasotah
    mechusrei_kapparah nesachim_chosamos shekalim_lishkah arachin_bedek_habayis sacred_craftsmen
    kohen_gadol_investiture sanhedrin_urim`),
  vessel: ids(`aron_habris solomon_cheruvim menorah shulchan mizbeach_hazahav kiyor mizbeach_haolah
    yam_shel_shlomo bigdei_kehunah chatzotzros_instruments ketores_machtah solomon_mechonah mishkan_bronze_altar
    yachin_boaz nisuch_sefalim double_paroches magrefah thirteen_shofaros kalpi_goralos shohevah_lampstands
    sacred_measures lechem_defusim avtinas_machtesh chavitin_pans soreg_warning_stone shiloach_inscription
    beqa_weight tyropoeon_gold_bell trumpeting_stone_studio magdala_stone_studio upper_city_menorah_graffito
    ketef_hinnom_scrolls mishkan_yarns_specimen_tray lb_copper_mirror qeiyafa_limestone_shrine
    shiloh_ceramic_pomegranate shiloh_collared_rim_pithos shiloh_limestone_altar_horn tmsp_immer_yedayah_bullae
    first_temple_weights_set armon_hanatziv_capital givati_ivory_plaque mattityahu_antigonus_coin
    yehud_yrslm_stamp_handles daka_leyah_seal qorban_chalk_vessel kelei_even_studio great_revolt_shekel_set
    ophel_herodian_sundial nikanor_ossuary
    givon_jar_handle simon_builder_ossuary first_temple_officials_bullae theodotus_inscription shemen_hamishchah`),
};

export function metricKey(kind: string, raw: unknown): string {
  if (!Object.hasOwn(breakdown, kind) || kind === 'country' || kind === 'hour') return '';
  const key = visitorKey(kind, raw);
  if (capped.has(kind)) return key;
  if (kind === 'playthrough_step') {
    const step = /^([a-z_]+):([1-9]|1[0-9]|20)$/.exec(key);
    return step && journeys.has(step[1]) ? key : '';
  }
  return allowed[kind]?.has(key) ? key : '';
}

interface Counter { kind: string; key: string; count: number; sumMs: number }

const singletons = new Set(['landing', 'visit', 'enter', 'session', 'boot_ms', 'boot_bucket', 'stay']);

function rollup(events: unknown[], country: string, now: number) {
  const rows = new Map<string, Counter>();
  const seenSingletons = new Set<string>();
  const utcHour = String(new Date(now).getUTCHours()).padStart(2, '0');
  function add(kind: string, key: string, ms = 0) {
    const id = kind + ':' + key;
    const row = rows.get(id) ?? { kind, key, count: 0, sumMs: 0 };
    row.count++;
    row.sumMs += ms;
    rows.set(id, row);
  }
  for (const event of events) {
    if (typeof event !== 'object' || !event) continue;
    const { kind, key, ms } = event as Record<string, unknown>;
    if (typeof kind !== 'string') continue;
    // One page load can contribute only one landing, visit, enter, session, boot sample/bucket and stay bucket.
    if (singletons.has(kind) && seenSingletons.has(kind)) continue;
    if (kind === 'boot_ms') {
      if (typeof ms === 'number' && Number.isInteger(ms) && ms > 0 && ms <= 600_000) {
        seenSingletons.add(kind);
        add(kind, 'all', ms);
      }
    } else if (kind === 'landing' || kind === 'visit' || kind === 'enter' || kind === 'session' || kind === 'boot_err' || kind === 'webgl_lost') {
      if (singletons.has(kind)) seenSingletons.add(kind);
      add(kind, 'all');
      if (kind === 'visit') {
        if (country) add('country', country);
        add('hour', utcHour);
      }
    } else {
      const safe = metricKey(kind, key);
      if (safe) {
        if (singletons.has(kind)) seenSingletons.add(kind);
        add(kind, safe);
      }
    }
  }
  return [...rows.values()];
}

// Schema and maintenance run at most once per binding per UTC day in a warm isolate.
// Other isolates can safely race the idempotent migration and maintenance.
const maintained = new WeakMap<D1Database, string>();
async function ensureAnalytics(db: D1Database, now: number) {
  const day = utc(now);
  if (maintained.get(db) === day) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS analytics_daily (
      day TEXT NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 0, sum_ms INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (day, kind, key))`),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_analytics_daily_day_kind ON analytics_daily (day, kind)'),
  ]);
  // Keep structured catalogue breakdowns intact for the full retention period.
  // Fold only the oldest variable labels into daily totals when their budget fills.
  if (!await db.prepare('SELECT 1 FROM analytics_daily WHERE day = ? LIMIT 1').bind(day).first()) {
    await db.prepare('DELETE FROM analytics_daily WHERE day < ?').bind(utc(now - 364 * dayMs)).run();
    const detail = "kind IN ('referrer','utm','search_zero') AND key <> 'other'";
    const boundary = await db.prepare(`SELECT day FROM analytics_daily WHERE ${detail}
      ORDER BY day DESC LIMIT 1 OFFSET 9000`).first<{ day: string }>();
    if (boundary) {
      const old = `day <= ? AND ${detail}`;
      await db.batch([
        db.prepare(`INSERT INTO analytics_daily (day,kind,key,count,sum_ms)
          SELECT day,kind,'other',SUM(count),SUM(sum_ms) FROM analytics_daily WHERE ${old} GROUP BY day,kind
          ON CONFLICT(day,kind,key) DO UPDATE SET count=count+excluded.count,sum_ms=sum_ms+excluded.sum_ms`).bind(boundary.day),
        db.prepare(`DELETE FROM analytics_daily WHERE ${old}`).bind(boundary.day),
      ]);
    }
  }
  maintained.set(db, day);
}

// Isolate-wide token bucket. No IP address, user agent, cookie, or per-person rate-limit key.
let credit = 120;
let last = 0;
function withinBudget(now: number) {
  credit = Math.min(120, credit + Math.max(0, now - last) / 100);
  last = now;
  if (credit < 1) return false;
  credit--;
  return true;
}

// Reserve one of the 200 slots for overflow. The decision lives inside the write so
// concurrent requests (and different entries in one batch) cannot overshoot the limit.
const boundedKey = `CASE WHEN ?3 = 'other'
    OR EXISTS (SELECT 1 FROM analytics_daily WHERE day=?1 AND kind=?2 AND key=?3)
    OR (SELECT COUNT(*) FROM analytics_daily WHERE day=?1 AND kind=?2 AND key<>'other') < 199
    THEN ?3 ELSE 'other' END`;
type ReadBody = (req: Request, limit: number) => Promise<string>;
type Context = { waitUntil(task: Promise<void>): void };

async function collect(request: Request, env: Env, readBody: ReadBody, ctx?: Context) {
  const db = env.DB;
  const origin = request.headers.get('Origin');
  const site = request.headers.get('Sec-Fetch-Site');
  if (!db || request.method !== 'POST' || (site !== null && site !== 'same-origin')
      || (origin === null ? site !== 'same-origin' : origin !== new URL(request.url).origin)
      || request.headers.get('DNT') === '1') return;
  const mime = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
  if (mime !== 'application/json' && mime !== 'text/plain') return;
  const data = JSON.parse(await readBody(request, 4096));
  const events = Array.isArray(data) ? data : data?.events;
  if (!Array.isArray(events) || events.length < 1 || events.length > 25) return;
  const code = (request as Request & { cf?: { country?: string } }).cf?.country;
  const country = code && countries.has(code.toLowerCase()) ? code.toLowerCase() : '';
  const now = Date.now();
  const rows = rollup(events, country, now);
  if (!rows.length || !withinBudget(now)) return;
  // Read the bounded body before returning. Only the database work outlives the request.
  const task = store(db, env, now, rows).catch(() => {});
  if (ctx) ctx.waitUntil(task);
  else await task;
}

async function store(db: D1Database, env: Env, now: number, rows: Counter[]) {
  await ensureAnalytics(db, now);
  const day = utc(now);
  const result = await db.batch<{ key: string }>(rows.map(({ kind, key, count, sumMs }) =>
    db.prepare(`INSERT INTO analytics_daily(day,kind,key,count,sum_ms)
      VALUES (?1,?2,${capped.has(kind) ? boundedKey : '?3'},?4,?5)
      ON CONFLICT(day,kind,key) DO UPDATE SET count=count+excluded.count,sum_ms=sum_ms+excluded.sum_ms
      RETURNING key`).bind(day, kind, key, count, sumMs)));
  if (env.ANALYTICS) {
    // Mirror each bounded counter individually. Never attach other dimensions from its request.
    rows.forEach(({ kind, count, sumMs }, i) => {
      const key = result[i].results[0].key;
      try {
        env.ANALYTICS?.writeDataPoint({ indexes: [kind], blobs: [kind, key], doubles: [count, sumMs] });
      } catch {
        // D1 rollup already committed; never fail analytics mirroring on a single datapoint error.
      }
    });
  }
}

export async function handleVisitorAnalytics(request: Request, env: Env, readBody: ReadBody, ctx?: Context) {
  await collect(request, env, readBody, ctx).catch(() => {});
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}

export async function analyticsRows(db: D1Database, days: number) {
  const now = Date.now();
  await ensureAnalytics(db, now);
  const start = now - (days - 1) * dayMs;
  const rows = await db.prepare(`SELECT day,kind,key,count,sum_ms AS sumMs FROM analytics_daily
    WHERE day BETWEEN ? AND ? ORDER BY day,kind,key`).bind(utc(start), utc(now)).all<Counter & { day: string }>();
  return { rows: rows.results, dates: Array.from({ length: days }, (_, index) => utc(start + index * dayMs)) };
}

export function analyticsReport({ rows, dates }: Awaited<ReturnType<typeof analyticsRows>>) {
  const daily = dates.map(day => ({ day, landings: 0, visits: 0, enters: 0, sessions: 0, bootMsAvg: 0, bootSamples: 0, bootErrors: 0, webglLost: 0 }));
  const byDay = new Map(daily.map(item => [item.day, item]));
  const totals = new Map<string, Map<string, number>>();
  let bootMs = 0, bootSamples = 0;
  for (const { day, kind, key, count, sumMs } of rows) {
    const item = byDay.get(day)!;
    switch (kind) {
      case 'landing': item.landings += count; break;
      case 'visit': item.visits += count; break;
      case 'enter': item.enters += count; break;
      case 'session': item.sessions += count; break;
      case 'boot_err': item.bootErrors += count; break;
      case 'webgl_lost': item.webglLost += count; break;
      case 'boot_ms':
        item.bootSamples = count;
        item.bootMsAvg = count ? Math.round(sumMs / count) : 0;
        bootMs += sumMs;
        bootSamples += count;
        break;
      default: {
        const keys = totals.get(kind) ?? new Map<string, number>();
        keys.set(key, (keys.get(key) ?? 0) + count);
        totals.set(kind, keys);
      }
    }
  }
  const ranked = Object.fromEntries(Object.entries(breakdown).map(([kind, name]) => {
    if (kind === 'hour') {
      const byHour = totals.get('hour');
      return [name, Array.from({ length: 24 }, (_, h) => {
        const key = String(h).padStart(2, '0');
        return { key, count: byHour?.get(key) ?? 0 };
      })];
    }
    // Restore the catalogue's word boundaries for display while storage stays lowercase.
    const entries = Array.from(totals.get(kind) ?? [], ([key, count]) => ({
      key: kind === 'shittah_toggle' ? opinionIds.get(key) ?? key : key, count,
    }));
    entries.sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
    // Keep complete pairs and funnels in the same response, even for less common journeys.
    return [name, kind.startsWith('playthrough_') || kind.startsWith('story_') || kind === 'boot_bucket' || kind === 'stay' ? entries : entries.slice(0, 20)];
  }));
  return { days: dates.length, daily, bootMsAvg: bootSamples ? Math.round(bootMs / bootSamples) : null, ...ranked };
}
