#!/usr/bin/env node
/**
 * Make the studio voice clips of "Listen In" from src/data/audioScriptsEn.ts.
 *
 *   npm run audio:voices:dry                                       what is missing, and what it would cost
 *   ELEVENLABS_API_KEY=… node scripts/generate-voice-tracks.mjs    make the new and the changed lines
 *
 * --provider=elevenlabs|google|openai   default: elevenlabs
 * --scene=<id>[,<id>]                   only these scenes
 * --concurrency=3                       requests at the same time, 1 to 10
 * --force                               make every line again
 * --model=<id>                          another model of the provider
 * --out=public/audio/voices/en          where the clips and manifest.json go
 * --dry-run                             no key, no request, no file
 *
 * The key comes only from ELEVENLABS_API_KEY, GOOGLE_TTS_API_KEY or OPENAI_API_KEY. It is never printed or stored.
 *
 * manifest.json lists one clip for each line, with a hash of everything that shapes the recording. A line whose hash
 * is still the same is skipped, so a second run costs only the lines that changed. The manifest is written after each
 * clip, so a run that stops halfway goes on from there.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_OUT = path.join(ROOT, 'public/audio/voices/en');
const RETRY_WAITS_MS = [1000, 3000, 9000];
const REQUEST_TIMEOUT_MS = 120_000;
/** https://developers.openai.com/api/docs/deprecations: OpenAI removes its text-to-speech models on this day. */
const OPENAI_LAST_DAY = Date.UTC(2027, 0, 6);

const usd = (value) => `$${value.toFixed(2)}`;
const count = (value) => value.toLocaleString('en-US');

/** Prices as listed on 22 December 2026. Check them again before a large run. */
export const PROVIDERS = {
  elevenlabs: {
    envKey: 'ELEVENLABS_API_KEY',
    model: 'eleven_multilingual_v2',
    price: '$0.08 for 1,000 characters',
    cost: ({ characters }) => (characters / 1000) * 0.08,
    voice: ({ elevenlabs }) => ({ voiceId: elevenlabs.voiceId, settings: elevenlabs.settings }),
    request: (clip, key) => ({
      url: `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(clip.voiceId)}?output_format=mp3_44100_64`,
      headers: { 'xi-api-key': key, Accept: 'audio/mpeg' },
      body: { text: clip.spoken, model_id: clip.model, voice_settings: clip.settings },
    }),
    audio: async (response) => Buffer.from(await response.arrayBuffer()),
  },
  google: {
    envKey: 'GOOGLE_TTS_API_KEY',
    model: 'chirp3-hd',
    price: '$30 for 1 million characters, after 1 million free each month',
    cost: ({ characters }) => (characters / 1e6) * 30,
    voice: ({ google }) => ({ voiceId: google.voiceName, settings: { speakingRate: google.speakingRate } }),
    request: (clip, key) => ({
      url: 'https://texttospeech.googleapis.com/v1/text:synthesize',
      headers: { 'X-Goog-Api-Key': key },
      body: {
        input: { text: clip.spoken },
        voice: { languageCode: 'en-US', name: clip.voiceId },
        audioConfig: { audioEncoding: 'MP3', ...clip.settings },
      },
    }),
    audio: async (response) => Buffer.from((await response.json()).audioContent ?? '', 'base64'),
  },
  openai: {
    envKey: 'OPENAI_API_KEY',
    model: 'gpt-4o-mini-tts',
    price: 'about $0.015 for each minute of speech',
    cost: ({ seconds }) => (seconds / 60) * 0.015,
    voice: ({ openai }) => ({ voiceId: openai.voice, instructions: openai.instructions }),
    request: (clip, key) => ({
      url: 'https://api.openai.com/v1/audio/speech',
      headers: { Authorization: `Bearer ${key}` },
      body: { model: clip.model, voice: clip.voiceId, input: clip.spoken, instructions: clip.instructions, response_format: 'mp3' },
    }),
    audio: async (response) => Buffer.from(await response.arrayBuffer()),
  },
};

export class UsageError extends Error {}

export function parseArgs(argv) {
  const options = { provider: 'elevenlabs', dryRun: false, scenes: [], concurrency: 3, force: false, model: undefined, out: DEFAULT_OUT, help: false };
  for (const arg of argv) {
    const [, name, value] = /^--([a-z-]+)(?:=(.*))?$/s.exec(arg) ?? [];
    const need = () => {
      if (!value) throw new UsageError(`--${name} needs a value: --${name}=…`);
      return value;
    };
    if (name === 'dry-run') options.dryRun = true;
    else if (name === 'force') options.force = true;
    else if (name === 'help') options.help = true;
    else if (name === 'model') options.model = need();
    else if (name === 'out') options.out = path.resolve(need());
    else if (name === 'scene') options.scenes.push(...need().split(',').filter(Boolean));
    else if (name === 'provider') {
      options.provider = need();
      if (!Object.hasOwn(PROVIDERS, options.provider)) throw new UsageError(`Unknown provider "${value}". Use ${Object.keys(PROVIDERS).join(', ')}.`);
    } else if (name === 'concurrency') {
      options.concurrency = Number(need());
      if (!Number.isInteger(options.concurrency) || options.concurrency < 1 || options.concurrency > 10) {
        throw new UsageError('--concurrency must be a whole number from 1 to 10.');
      }
    } else throw new UsageError(`Unknown option "${arg}". See --help.`);
  }
  return options;
}

/** The manifest on disk. A missing file is an empty manifest, but a broken one stops the run, so that nothing is lost. */
export function readManifest(dir) {
  const file = path.join(dir, 'manifest.json');
  if (!fs.existsSync(file)) return { version: 1, language: 'en', clips: {} };
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (typeof manifest?.clips !== 'object' || manifest.clips === null) throw new Error(`${file} has no "clips".`);
  return manifest;
}

function writeManifest(dir, manifest) {
  const file = path.join(dir, 'manifest.json');
  const clips = Object.fromEntries(Object.entries(manifest.clips).sort(([a], [b]) => (a < b ? -1 : 1)));
  fs.writeFileSync(`${file}.tmp`, `${JSON.stringify({ ...manifest, clips }, null, 2)}\n`);
  fs.renameSync(`${file}.tmp`, file);
}

/**
 * One entry for each line of the chosen scenes: what would be sent, its hash, and its state against the manifest.
 * `data` is the module src/data/audioScriptsEn.ts.
 */
export function planClips(data, manifest, options, exists = () => true) {
  const { AUDIO_SCRIPTS_EN, VOICE_PROFILES, lineTextKey, toSpokenEnglish } = data;
  const provider = PROVIDERS[options.provider];
  const model = options.model ?? provider.model;
  const known = new Set(AUDIO_SCRIPTS_EN.map(({ id }) => id));
  for (const id of options.scenes) {
    if (!known.has(id)) throw new UsageError(`Unknown scene "${id}". The scenes are ${[...known].join(', ')}.`);
  }
  const scripts = AUDIO_SCRIPTS_EN.filter(({ id }) => !options.scenes.length || options.scenes.includes(id));
  return scripts.flatMap((script) => script.lines.map((line) => {
    const spoken = toSpokenEnglish(line.textEn);
    const shape = { provider: options.provider, model, ...provider.voice(VOICE_PROFILES[line.voiceProfile]), textEn: line.textEn, spoken };
    const hash = createHash('sha256').update(JSON.stringify(shape)).digest('hex');
    const file = `${line.id}.${hash.slice(0, 8)}.mp3`;
    const listed = manifest.clips[line.id];
    const ready = !options.force && listed?.hash === hash && listed.file === file && exists(file);
    return {
      ...shape, hash, file, lineId: line.id, sceneId: script.id, speaker: line.speakerEn, voiceProfile: line.voiceProfile,
      textKey: lineTextKey(line.textEn), characters: spoken.length, seconds: line.estDurationSec,
      state: ready ? 'ready' : listed ? 'changed' : 'new',
    };
  }));
}

const total = (clips) => ({
  characters: clips.reduce((sum, c) => sum + c.characters, 0),
  seconds: clips.reduce((sum, c) => sum + c.seconds, 0),
});

/** Totals of a plan. `cost` holds what the lines that are not ready would cost at each provider. */
export function summarize(data, plan) {
  const scenes = data.AUDIO_SCRIPTS_EN.filter(({ id }) => plan.some((c) => c.sceneId === id));
  const open = plan.filter((c) => c.state !== 'ready');
  const size = total(open);
  return {
    scenes: scenes.length,
    courtScenes: scenes.filter(({ kind }) => kind === 'beis_din').length,
    // A speaker is a person of one scene. The same voice may speak for another person elsewhere.
    speakers: new Set(plan.map((c) => `${c.sceneId}|${c.speaker}`)).size,
    voiceProfiles: new Set(plan.map((c) => c.voiceProfile)).size,
    lines: plan.length,
    transcriptCharacters: plan.reduce((sum, c) => sum + c.textEn.length, 0),
    ...total(plan),
    new: plan.filter((c) => c.state === 'new').length,
    changed: plan.filter((c) => c.state === 'changed').length,
    ready: plan.length - open.length,
    open: { lines: open.length, ...size },
    cost: Object.fromEntries(Object.entries(PROVIDERS).map(([id, p]) => [id, p.cost(size)])),
  };
}

function report(data, plan, summary, options, log) {
  const provider = PROVIDERS[options.provider];
  log(`Provider    ${options.provider}, model ${options.model ?? provider.model}`);
  log(`Scenes      ${summary.scenes} (${summary.courtScenes} of the Batei Din, ${summary.scenes - summary.courtScenes} conversations)`);
  log(`Speakers    ${summary.speakers}, in ${summary.voiceProfiles} voices`);
  log(`Lines       ${summary.lines}`);
  log(`Characters  ${count(summary.transcriptCharacters)} in the transcripts, ${count(summary.characters)} sent with respellings`);
  log(`Speech      about ${Math.round(summary.seconds / 60)} minutes`);
  log('');
  log(`${'Scene'.padEnd(26)}${'Lines'.padStart(6)}${'Speakers'.padStart(10)}${'Characters'.padStart(12)}${'Seconds'.padStart(9)}${'To make'.padStart(9)}`);
  for (const id of new Set(plan.map((c) => c.sceneId))) {
    const clips = plan.filter((c) => c.sceneId === id);
    const { characters, seconds } = total(clips);
    log(`${id.padEnd(26)}${String(clips.length).padStart(6)}${String(new Set(clips.map((c) => c.speaker)).size).padStart(10)}${count(characters).padStart(12)}${String(Math.round(seconds)).padStart(9)}${String(clips.filter((c) => c.state !== 'ready').length).padStart(9)}`);
  }
  log('');
  log(`To make     ${summary.open.lines} lines: ${summary.new} new, ${summary.changed} changed. ${summary.ready} are ready.`);
  for (const [id, cost] of Object.entries(summary.cost)) {
    log(`${id === options.provider ? 'Cost       ' : '           '} ${id.padEnd(11)}about ${usd(cost)} (${PROVIDERS[id].price})`);
  }
}

const isMp3 = (bytes) => bytes.length > 400
  && (bytes.subarray(0, 3).toString('latin1') === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0));

class RefusedError extends Error {}

/** One clip, with new tries after a busy server or a lost connection. */
async function synthesize(clip, key, { fetchImpl, wait }) {
  const { request, audio } = PROVIDERS[clip.provider];
  const { url, headers, body } = request(clip, key);
  const clean = (text) => text.replaceAll(key, '***').replace(/\s+/g, ' ').slice(0, 300);
  for (let attempt = 0; ; attempt++) {
    let problem;
    let pause = RETRY_WAITS_MS[attempt];
    try {
      const response = await fetchImpl(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (response.ok) {
        const bytes = await audio(response);
        if (isMp3(bytes)) return bytes;
        problem = `the answer is not an MP3 file (${bytes.length} bytes)`;
      } else {
        const why = `HTTP ${response.status} ${clean(await response.text().catch(() => ''))}`;
        // A bad key, no credit or a wrong voice does not get better, and would fail for every line.
        if ([400, 401, 402, 403, 404, 422].includes(response.status)) throw new RefusedError(why);
        problem = why;
        const after = Number(response.headers.get('retry-after'));
        if (after > 0) pause = Math.min(60_000, after * 1000);
      }
    } catch (error) {
      if (error instanceof RefusedError) throw error;
      problem = clean(String(error?.message ?? error));
    }
    if (attempt >= RETRY_WAITS_MS.length) throw new Error(problem);
    await wait(pause);
  }
}

/** Returns the exit code and the summary. Tests pass their own `env`, `fetchImpl`, `log` and `now`. */
export async function run(argv, {
  env = process.env, fetchImpl = fetch, log = console.log, warn = console.warn, now = Date.now(),
  wait = (ms) => new Promise((done) => { setTimeout(done, ms); }),
  data,
} = {}) {
  let options;
  try {
    options = parseArgs(argv);
    if (options.help) {
      const source = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
      log(/\/\*\*\n([\s\S]*?)\n \*\//.exec(source)[1].replace(/^ \* ?/gm, ''));
      return { code: 0 };
    }
    data ??= await import(pathToFileURL(path.join(ROOT, 'src/data/audioScriptsEn.ts')).href);
    const manifest = readManifest(options.out);
    const plan = planClips(data, manifest, options, (file) => fs.existsSync(path.join(options.out, file)));
    const summary = summarize(data, plan);
    log(options.dryRun ? 'Voice tracks, dry run: nothing is sent and nothing is written.\n' : 'Voice tracks\n');
    report(data, plan, summary, options, log);
    if (options.provider === 'openai' && !options.model) {
      const gone = now >= OPENAI_LAST_DAY;
      warn(`\nOpenAI ${gone ? 'removed' : 'removes'} ${PROVIDERS.openai.model} on 6 January 2027. Its replacement does not promise to say a text word for word.`);
      if (gone && !options.dryRun) throw new UsageError('Use --provider=elevenlabs or --provider=google, or name another model with --model.');
    }
    if (options.dryRun) return { code: 0, summary, plan };

    const open = plan.filter((c) => c.state !== 'ready');
    const { envKey } = PROVIDERS[options.provider];
    const key = env[envKey]?.trim();
    if (open.length && !key) throw new UsageError(`Set ${envKey} in the environment first. Use --dry-run to see the plan without a key.`);
    fs.mkdirSync(options.out, { recursive: true });
    log('');

    const failed = [];
    let made = 0;
    let bytesMade = 0;
    let refused = false;
    const queue = [...open];
    const remove = (file) => {
      if (/^[\w-]+\.[0-9a-f]{8}\.mp3$/.test(file)) fs.rmSync(path.join(options.out, file), { force: true });
    };
    await Promise.all(Array.from({ length: Math.min(options.concurrency, queue.length) }, async () => {
      while (queue.length && !refused) {
        const clip = queue.shift();
        try {
          const bytes = await synthesize(clip, key, { fetchImpl, wait });
          fs.writeFileSync(path.join(options.out, clip.file), bytes);
          const before = manifest.clips[clip.lineId]?.file;
          manifest.clips[clip.lineId] = { file: clip.file, textKey: clip.textKey, hash: clip.hash, provider: clip.provider, voice: clip.voiceId };
          writeManifest(options.out, manifest);
          if (before && before !== clip.file) remove(before);
          made += 1;
          bytesMade += bytes.length;
          log(`${String(made).padStart(4)}/${open.length}  ${clip.lineId}  ${Math.round(bytes.length / 1024)} KB`);
        } catch (error) {
          failed.push(clip.lineId);
          warn(`FAILED     ${clip.lineId}  ${error.message}`);
          // The other lines would be refused too, and some providers bill for each try.
          if (error instanceof RefusedError) refused = true;
        }
      }
    }));

    // Lines that are no longer in any script.
    const lines = new Set(data.AUDIO_SCRIPTS_EN.flatMap((s) => s.lines.map(({ id }) => id)));
    for (const [id, clip] of Object.entries(manifest.clips)) {
      if (lines.has(id)) continue;
      delete manifest.clips[id];
      remove(clip.file);
      log(`Removed    ${id}, which is in no script now`);
    }
    writeManifest(options.out, manifest);
    log(`\nMade ${made} clips (${(bytesMade / 1e6).toFixed(1)} MB). ${summary.ready} were ready.`);
    if (failed.length) warn(`${open.length - made} lines are still missing. Run the same command again to go on.`);
    return { code: failed.length ? 1 : 0, summary, plan, made, failed };
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    warn(error.message);
    return { code: 2 };
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = (await run(process.argv.slice(2))).code;
}
