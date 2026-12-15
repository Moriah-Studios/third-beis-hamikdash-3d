import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { parseArgs, promisify } from 'node:util';
import ffmpegPath from 'ffmpeg-static';
import { dist, draw, positiveInteger, root, withPage, withServer } from './render-stills.mjs';

const defaults = {
  width: '1280', height: '720', fps: '24', workers: '4', hud: 'cinema',
  out: 'media/third-beis-hamikdash-flythrough.mp4',
};

function options() {
  const { values } = parseArgs({ options: {
    ...Object.fromEntries(Object.entries(defaults).map(([key, value]) => [key, { type: 'string', default: value }])),
    duration: { type: 'string' }, resume: { type: 'boolean' }, 'keep-frames': { type: 'boolean' },
    'with-audio': { type: 'boolean' }, 'no-audio': { type: 'boolean' }, help: { type: 'boolean' },
  } });
  if (values.help) {
    console.log(`node scripts/render-video.mjs [--width 1280 --height 720 --fps 24 --duration 90]
  [--workers 4] [--hud cinema|hidden|full] [--out ${defaults.out}]
  [--resume] [--keep-frames] [--with-audio | --no-audio]`);
    return;
  }
  const width = positiveInteger(values.width, 'width');
  const height = positiveInteger(values.height, 'height');
  const fps = positiveInteger(values.fps, 'fps');
  const workers = positiveInteger(values.workers, 'workers');
  if (width % 2 || height % 2) throw new Error('yuv420p needs even --width and --height');
  const { hud } = values;
  if (!['cinema', 'hidden', 'full'].includes(hud)) throw new Error('Use --hud cinema, hidden or full');
  const duration = values.duration === undefined ? undefined : Number(values.duration);
  if (duration !== undefined && (!Number.isFinite(duration) || duration <= 0)) throw new Error('Invalid --duration');
  if (values['with-audio'] && values['no-audio']) throw new Error('Choose one audio option');
  if (!values.out.toLowerCase().endsWith('.mp4')) throw new Error('--out must end in .mp4');
  return {
    width, height, fps, workers, hud, duration, out: resolve(values.out),
    audio: !values['no-audio'], resume: values.resume, keep: values.resume || values['keep-frames'],
  };
}

// Changing worker count or soundtrack does not change the captured pixels.
// Include unhashed public assets as well as Vite's JS, CSS and fonts.
async function cachePath({ width, height, fps, hud, out }, count) {
  const hash = createHash('sha256').update(JSON.stringify([width, height, fps, hud, out, count]));
  const entries = await readdir(dist, { recursive: true, withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile() && !entry.name.startsWith('third-beis-hamikdash.glb'))
    .map((entry) => join(entry.parentPath, entry.name)).sort();
  for (const file of files) hash.update(file).update(await readFile(file));
  return join(root, 'frames', hash.digest('hex').slice(0, 20));
}

const frameName = (folder, index) => join(folder, `frame_${String(index).padStart(5, '0')}.jpg`);

async function complete(file) {
  try {
    const image = await readFile(file);
    return image.length > 4 && image.readUInt16BE(0) === 0xffd8 && image.readUInt16BE(image.length - 2) === 0xffd9;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

function clock(seconds) {
  const s = Math.round(seconds);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':');
}

async function capture(server, firstPage, opts, folder, count) {
  const pending = [];
  for (let index = 0; index < count; index++) {
    if (!opts.resume || !await complete(frameName(folder, index))) pending.push(index);
  }
  const reused = count - pending.length;
  const workers = Math.min(opts.workers, pending.length);
  console.log(`${reused}/${count} frames cached · ${workers} workers · ${folder}`);
  const start = performance.now();
  let rendered = 0;
  let last = 0;
  let failure;
  async function slice(page, id) {
    const from = Math.floor(id * pending.length / workers);
    const to = Math.floor((id + 1) * pending.length / workers);
    for (let i = from; i < to && !failure; i++) {
      const index = pending[i];
      const path = frameName(folder, index);
      await draw(page, index / opts.fps);
      const image = await page.screenshot({ type: 'jpeg', quality: 95 });
      // Publish only whole frames. An interrupted write is never a cache hit.
      await writeFile(path + '.part', image);
      await rename(path + '.part', path);
      rendered++;
      const elapsed = (performance.now() - start) / 1000;
      if (rendered === 1 || elapsed - last >= 5 || rendered === pending.length) {
        const rate = rendered / elapsed;
        console.log(`${reused + rendered}/${count} · ${rate.toFixed(2)} fps · elapsed ${clock(elapsed)} · ETA ${clock((pending.length - rendered) / rate)}`);
        last = elapsed;
      }
    }
  }
  await Promise.all(Array.from({ length: workers }, async (_, id) => {
    try {
      if (id === 0) await slice(firstPage, id);
      else await withPage(server, opts, (page) => slice(page, id));
    } catch (error) {
      failure ??= new Error(`Worker ${id + 1} failed. Rerun with --resume.`, { cause: error });
    }
  }));
  if (failure) throw failure;
}

// Stereo PCM, 48 kHz. Seeded noise and fixed note timings make the score repeatable.
const rate = 48_000;
function soundscape(seconds) {
  const frames = Math.round(seconds * rate);
  const wav = Buffer.alloc(44 + frames * 4);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 4, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(frames * 4, 40);

  const tau = 2 * Math.PI;
  const { sin, exp } = Math;
  const fade = (x) => Math.min(1, Math.max(0, x));
  const hz = (n) => 146.8324 * 2 ** (n / 12); // D3
  let seed = 47;
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1;
  // D, Eb, F#, G, A, Bb, C. Leave space between the lyre phrases.
  const melody = [0, 7, 12, 13, 16, 12, 7, null, 5, 8, 12, 10, 7, 5, 4, 1, 0, null];
  const left = new Float32Array(frames);
  const right = new Float32Array(frames);
  for (let k = 0; k * 1.25 < seconds; k++) {
    const note = melody[k % melody.length];
    if (note === null) continue;
    const first = Math.floor((k * 1.25 + 0.045 * sin(k * 3)) * rate);
    const pan = 0.24 * sin(k * 2.7);
    const omega = tau * hz(note + 12);
    for (let i = first; i < Math.min(frames, first + 5 * rate); i++) {
      const t = (i - first) / rate;
      const p = omega * t;
      const noteSample = (1 - exp(-140 * t)) * (0.10 * exp(-1.35 * t) * sin(p)
        + 0.035 * exp(-2.7 * t) * sin(2.001 * p) + 0.016 * exp(-4 * t) * sin(3.004 * p));
      left[i] += noteSample * (1 - pan);
      right[i] += noteSample * (1 + pan);
    }
  }
  // Two damped cross-fed delays lengthen the decay as the camera enters the House.
  const roomL = new Float32Array(4127);
  const roomR = new Float32Array(5743);
  let windL = 0, windR = 0, embers = 0, tailL = 0, tailR = 0;
  for (let i = 0; i < frames; i++) {
    const t = i / rate;
    const inside = fade((t - 39) / 7) * fade((76 - t) / 5);
    const fire = fade((t - 20) / 5) * fade((36 - t) / 6) + 0.6 * fade(t - 75) * fade((81 - t) / 3);
    const breeze = (1 - inside) * (0.08 + 0.027 * sin(0.8 * t) + 0.019 * sin(1.48 * t));
    windL += 0.05 * (noise() - windL);
    windR += 0.05 * (noise() - windR);
    embers += 0.012 * (noise() - embers);
    const p = tau * hz(0) * t;
    const pad = (0.8 + 0.17 * sin(0.37 * t)) * (0.066 * sin(p / 2) + 0.045 * sin(p)
      + 0.027 * sin(1.5 * p) + 0.013 * sin(2 * p + 0.3 * sin(0.5 * t))) + fire * 0.17 * embers;
    const l = left[i] + pad + breeze * windL + 0.012 * sin(1.501 * p);
    const r = right[i] + pad + breeze * windR + 0.012 * sin(1.499 * p);
    const a = i % roomL.length, b = i % roomR.length;
    tailL += 0.32 * (roomL[a] - tailL);
    tailR += 0.32 * (roomR[b] - tailR);
    roomL[a] = l + (0.23 + 0.47 * inside) * tailR;
    roomR[b] = r + (0.23 + 0.47 * inside) * tailL;
    const wet = 0.10 + 0.34 * inside;
    const gain = 32767 * fade(t / Math.min(2, seconds / 4)) * fade((seconds - t) / Math.min(4, seconds / 3)) * (1 - 0.34 * inside);
    const pcm = (s) => Math.round(gain * Math.min(1, Math.max(-1, s)));
    wav.writeInt16LE(pcm(l + wet * tailL), 44 + 4 * i);
    wav.writeInt16LE(pcm(r + wet * tailR), 46 + 4 * i);
  }
  return wav;
}

const execute = promisify(execFile);
const ffmpeg = (args) => execute(ffmpegPath, ['-nostdin', '-hide_banner', ...args]);

async function normalize(wav) {
  // Two-pass EBU R128 normalization. Very short previews may be below the
  // meter's minimum integration time, so omit invalid measurements.
  const target = 'loudnorm=I=-18:TP=-2:LRA=11';
  const { stderr } = await ffmpeg(['-i', wav, '-af', target + ':print_format=json', '-f', 'null', '-']);
  const stats = JSON.parse(stderr.slice(stderr.lastIndexOf('{'), stderr.lastIndexOf('}') + 1));
  const measured = {
    measured_I: stats.input_i, measured_TP: stats.input_tp, measured_LRA: stats.input_lra,
    measured_thresh: stats.input_thresh, offset: stats.target_offset,
  };
  if (!Object.values(measured).every((value) => Number.isFinite(Number(value)))) return 'anull';
  return [target, 'linear=true', ...Object.entries(measured).map(([key, value]) => key + '=' + value)].join(':');
}

async function encode(opts, folder, seconds) {
  const args = ['-y', '-loglevel', 'error', '-xerror', '-framerate', String(opts.fps), '-start_number', '0',
    '-i', join(folder, 'frame_%05d.jpg')];
  const wav = join(folder, 'score.wav');
  if (opts.audio) {
    console.log('Synthesizing stereo score and measuring loudness…');
    await writeFile(wav, soundscape(seconds));
    args.push('-i', wav, '-af', await normalize(wav), '-ar', String(rate), '-c:a', 'aac', '-b:a', '192k');
  }
  // Keep any previous finished movie intact until the new encode succeeds.
  const temp = opts.out + '.part.mp4';
  console.log('Encoding H.264…');
  await ffmpeg([...args, '-t', String(seconds), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', temp]);
  if (!(await stat(temp)).size) throw new Error('FFmpeg produced an empty file');
  await rename(temp, opts.out);
  console.log(`${opts.out} · ${(await stat(opts.out)).size.toLocaleString()} bytes`);
  if (!opts.keep) await rm(folder, { recursive: true, force: true });
}

async function main() {
  const opts = options();
  if (!opts) return;
  if (!ffmpegPath) throw new Error('No ffmpeg-static binary for this platform');
  await access(ffmpegPath);
  await mkdir(dirname(opts.out), { recursive: true });
  const { folder, seconds } = await withServer((server) => withPage(server, opts, async (page, duration) => {
    const length = opts.duration ?? duration;
    if (length > duration) throw new Error(`--duration cannot exceed the film's ${duration} seconds`);
    const count = Math.round(length * opts.fps);
    if (!Number.isSafeInteger(count) || !count) throw new Error('Invalid frame count');
    const folder = await cachePath(opts, count);
    await mkdir(folder, { recursive: true });
    console.log(`${opts.width}×${opts.height} · ${opts.fps} fps · ${count} frames · HUD ${opts.hud}`);
    await capture(server, page, opts, folder, count);
    return { folder, seconds: count / opts.fps };
  }));
  await encode(opts, folder, seconds);
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
