/**
 * Application bootstrap.
 *
 * URL parameters:
 *   ?hud=full|cinema|hidden   ?autoplay=0|1 (default 1)   ?t=<seconds>
 *   ?lighting=tamid_morning|midday|tamid_afternoon|twilight
 *   ?deterministic=1 (no animation loop; drive with seek() and renderFrame())
 *   ?letterbox=scope (2.35:1 bars in cinema mode)
 *
 * Automation: window.__TEMPLE_APP__ (see TempleAppApi).
 */
import './styles/main.css';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { buildKohanim } from './builders/kohanim';
import { buildSacredVessels } from './builders/sacredVessels';
import { buildTempleArchitecture } from './builders/templeArchitecture';
import { CinematicFlythrough } from './cinematic/flythrough';
import { AMAH, FLYTHROUGH_SECONDS, HEICHAL, WATER_PATH, amah } from './data/dimensions';
import { SOURCE_MAP } from './data/sources';
import { TIMES_OF_DAY, TempleEngine } from './engine/scene';
import { SourcePicker } from './engine/sourcePicker';
import { onlyFullDetail } from './engine/visibility';
import type { TimeOfDay } from './engine/scene';
import { loadPhotorealisticTextures } from './materials/photoTextures';
import { HUD_MODES, TempleHUD } from './ui/hud';
import type { HudMode } from './ui/hud';
import { SceneInspector } from './ui/sceneInspector';

export interface TempleAppApi {
  /** Resolves when textures, geometry, lighting and fonts are ready and one frame is drawn. */
  ready: Promise<void>;
  /** Film length in seconds. */
  duration: number;
  /** Move the film to a time and update the scene and HUD. Call renderFrame() to draw it. */
  seek(seconds: number): void;
  /** Hold an exact camera. World metres (1 amah = 0.48 m), +X east, -Z north, +Y up. */
  setCamera(pos: [number, number, number], target: [number, number, number], fov?: number): void;
  setLighting(preset: TimeOfDay): void;
  setHudMode(mode: HudMode): void;
  /** Draw the current state synchronously. */
  renderFrame(): void;
  /** Counts for the last drawn frame, over all passes. `chapter` is the chapter id. */
  getStats(): { triangles: number; calls: number; chapter: string };
  /** Binary glTF of the architecture, vessels and kohanim (no terrain or sky). Metres, Y up. */
  exportGLB(): Promise<ArrayBuffer>;
  /** Open the source card of an entry in src/data/sources.ts. False for an unknown id, or when the HUD is not 'full'. */
  openSource?(id: string): boolean;
}

declare global {
  interface Window {
    __TEMPLE_APP__: TempleAppApi;
  }
}

const params = new URLSearchParams(window.location.search);
const deterministic = params.get('deterministic') === '1';
const autoplay = params.get('autoplay') !== '0';
const startTime = Number(params.get('t') ?? 0) || 0;
const startLighting = TIMES_OF_DAY.find((name) => name === params.get('lighting')) ?? null;
const startHud: HudMode = HUD_MODES.find((mode) => mode === params.get('hud')) ?? 'full';

interface Temple {
  seek(seconds: number): void;
  setCamera: TempleAppApi['setCamera'];
  setLighting(preset: TimeOfDay): void;
  setHudMode(mode: HudMode): void;
  renderFrame(): void;
  getStats: TempleAppApi['getStats'];
  exportGLB(): Promise<ArrayBuffer>;
  openSource(id: string): boolean;
}

function status(message: string): Promise<void> {
  const node = document.getElementById('loader-status');
  if (node) node.textContent = message;
  // A timer, not requestAnimationFrame: background and headless tabs throttle frames.
  return new Promise((resolve) => window.setTimeout(resolve, 32));
}

/** No trees or rocks in the stream east of the mount. */
function inStream(x: number, z: number): boolean {
  for (let i = 1; i < WATER_PATH.length; i++) {
    const a = WATER_PATH[i - 1]!;
    const b = WATER_PATH[i]!;
    const dx = (b[0] - a[0]) * AMAH;
    const dz = (b[2] - a[2]) * AMAH;
    const px = x - a[0] * AMAH;
    const pz = z - a[2] * AMAH;
    const u = THREE.MathUtils.clamp((px * dx + pz * dz) / (dx * dx + dz * dz || 1), 0, 1);
    if (Math.hypot(px - u * dx, pz - u * dz) < 3.5) return true;
  }
  return false;
}

/** GLTFExporter cannot express shaders, particles or sprites. */
function isUnexportable(object: THREE.Object3D): boolean {
  if ((object as THREE.Points).isPoints || (object as THREE.Sprite).isSprite) return true;
  const material = (object as THREE.Mesh).material;
  if (!material) return false;
  return [material].flat().some((m) => (m as THREE.ShaderMaterial).isShaderMaterial);
}

/**
 * The material library paints `DataTexture`s, which GLTFExporter cannot draw
 * when it rewrites normal maps. This copies one to a canvas.
 * Returns null for pixel formats that cannot be copied.
 */
function toCanvas(texture: THREE.DataTexture, flipGreen: boolean): HTMLCanvasElement | null {
  const { data, width, height } = texture.image;
  if (!(data instanceof Uint8Array || data instanceof Uint8ClampedArray) || data.length !== width * height * 4) return null;
  const pixels = new Uint8ClampedArray(data);
  if (flipGreen) for (let i = 1; i < pixels.length; i += 4) pixels[i] = 255 - pixels[i]!;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.putImageData(new ImageData(pixels, width, height), 0, 0);
  return canvas;
}

/** A canvas texture that samples like `source`. */
function sampledLike(canvas: HTMLCanvasElement, source: THREE.Texture): THREE.CanvasTexture {
  const copy = new THREE.CanvasTexture(canvas);
  copy.name = source.name;
  copy.colorSpace = source.colorSpace;
  copy.flipY = source.flipY;
  copy.wrapS = source.wrapS;
  copy.wrapT = source.wrapT;
  copy.magFilter = source.magFilter;
  copy.minFilter = source.minFilter;
  copy.channel = source.channel;
  copy.repeat.copy(source.repeat);
  copy.offset.copy(source.offset);
  copy.center.copy(source.center);
  copy.rotation = source.rotation;
  return copy;
}

/** Export the groups as binary glTF. Changes to the scene are undone afterwards. */
async function exportModel(roots: THREE.Object3D[]): Promise<ArrayBuffer> {
  const hidden: THREE.Object3D[] = [];
  const materials = new Set<THREE.Material>();
  const withTangents = new Set<THREE.Material>();
  // Tiled variants share one image, so the canvas is keyed by image, not by texture.
  const canvases = new Map<string, HTMLCanvasElement | null>();
  const copies = new Map<string, THREE.CanvasTexture | null>();
  const undo: (() => void)[] = [];
  try {
    for (const root of roots) {
      undo.push(onlyFullDetail(root));
      root.traverse((object) => {
        if (object.visible && isUnexportable(object)) {
          object.visible = false;
          hidden.push(object);
          return;
        }
        const mesh = object as THREE.Mesh;
        if (!mesh.material) return;
        for (const material of [mesh.material].flat()) {
          materials.add(material);
          if (mesh.geometry.getAttribute('tangent')) withTangents.add(material);
        }
      });
    }
    for (const material of materials) {
      const slots = material as unknown as Record<string, unknown>;
      for (const [key, value] of Object.entries(slots)) {
        const texture = value as THREE.DataTexture | null;
        if (!texture?.isDataTexture) continue;
        // glTF flips the green channel of normal maps on meshes without tangents.
        // Doing it here, once per image, stops the exporter repeating it per variant.
        const scale = (material as THREE.MeshStandardMaterial).normalScale;
        const flipGreen = key === 'normalMap' && !withTangents.has(material) && scale.y > 0;
        const imageKey = `${texture.source.uuid}:${flipGreen}`;
        if (!canvases.has(imageKey)) canvases.set(imageKey, toCanvas(texture, flipGreen));
        const copyKey = `${texture.uuid}:${flipGreen}`;
        const canvas = canvases.get(imageKey);
        if (!copies.has(copyKey)) copies.set(copyKey, canvas ? sampledLike(canvas, texture) : null);
        slots[key] = copies.get(copyKey);
        undo.push(() => (slots[key] = texture));
        if (flipGreen) {
          scale.y = -scale.y;
          undo.push(() => (scale.y = -scale.y));
        }
      }
    }
    const result = await new GLTFExporter().parseAsync(roots, {
      binary: true,
      onlyVisible: true,
      maxTextureSize: 1024,
    });
    return result as ArrayBuffer;
  } finally {
    for (const restore of undo) restore();
    for (const copy of copies.values()) copy?.dispose();
    for (const object of hidden) object.visible = true;
  }
}

/**
 * Shafts from the high Heichal windows, unless the architecture already has
 * light shafts of its own in that hall.
 */
function addHeichalBeams(engine: TempleEngine, architecture: THREE.Object3D): void {
  const [west, east] = HEICHAL.interior.x;
  const at = new THREE.Vector3();
  let present = false;
  architecture.updateMatrixWorld(true);
  architecture.traverse((object) => {
    const material = (object as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
    if (!material?.uniforms?.uSoftness) return;
    object.getWorldPosition(at);
    if (at.x >= amah(west) && at.x <= amah(east) && Math.abs(at.z) <= amah(14)) present = true;
  });
  if (present) return;
  for (const { x, y, z } of HEICHAL.windows) {
    const side = Math.sign(z[0] + z[1]);
    engine.addWindowBeam({
      // Centre of the opening on the inner face of the wall.
      position: {
        x: amah((x[0] + x[1]) / 2),
        y: amah((y[0] + y[1]) / 2),
        z: amah(side * Math.min(Math.abs(z[0]), Math.abs(z[1]))),
      },
      inward: { x: 0, y: 0, z: -side },
    });
  }
}

async function boot(): Promise<Temple> {
  document.body.classList.toggle('deterministic', deterministic);
  const container = document.getElementById('app');
  const ui = document.getElementById('ui');
  if (!container || !ui) throw new Error('index.html must contain #app and #ui');

  await status('Raising the mountain and the sky…');
  const engine = new TempleEngine({
    container,
    timeOfDay: startLighting ?? 'tamid_morning',
    pixelRatio: deterministic ? 1 : undefined,
    terrain: { keepClear: inStream },
  });
  engine.renderer.info.autoReset = false;
  // The terrain already uses the engine's library, so everything else shares it.
  const materials = engine.materials;

  await status('Preparing stone, gold and linen…');
  const skinMaps = await loadPhotorealisticTextures(materials, engine.renderer);

  await status('Building the House…');
  const architecture = buildTempleArchitecture(materials);
  await status('Setting the sacred vessels…');
  const vessels = buildSacredVessels(materials);
  await status('The Kohanim take their places…');
  const kohanim = buildKohanim(materials, skinMaps);
  const modules = [architecture, vessels, kohanim];
  for (const module of modules) {
    engine.scene.add(module.group);
    engine.addAnimated(module);
    engine.visibility.add(module.group);
  }
  engine.onAtmosphere((state) => vessels.setAtmosphere?.(state));

  addHeichalBeams(engine, architecture.group);

  const film = new CinematicFlythrough(engine, { deterministic, lighting: startLighting });

  /** Bring animation and interface in step with the film, without drawing. */
  const settle = () => {
    engine.update(0, film.elapsed);
    hud.sync();
  };
  let exporting: Promise<ArrayBuffer> | null = null;
  const draw = () => {
    // The exporter borrows materials and hides effects; keep the last frame up.
    if (exporting) return;
    engine.renderer.info.reset();
    engine.render();
  };
  const refresh = () => {
    settle();
    draw();
  };
  const exportGLB = () => {
    exporting ??= exportModel(modules.map((module) => module.group)).finally(() => {
      exporting = null;
    });
    return exporting;
  };
  const hud = new TempleHUD(ui, film, { refresh, exportGLB }, {
    mode: startHud,
    scope: params.get('letterbox') === 'scope',
  });

  // The hills are in the list so that they hide what stands behind them.
  const picker = new SourcePicker([...modules.map((module) => module.group), ...(engine.terrain ? [engine.terrain.group] : [])], engine.camera);
  const inspector = new SceneInspector({
    canvas: engine.renderer.domElement,
    picker,
    active: () => hud.mode === 'full' && !film.flying && exporting === null,
    hover: (id, x, y) => hud.showTip(id ? SOURCE_MAP[id]! : null, x, y),
    open: (id) => {
      film.pause();
      hud.openSource(id);
      refresh();
    },
  });
  const lastView = new THREE.Matrix4();

  const resize = () => {
    engine.resize();
    film.refresh();
    refresh();
  };
  window.addEventListener('resize', resize);
  engine.resize();

  // Bake every light preset now, so no film cut stalls later.
  await status('Lighting the morning…');
  for (const preset of TIMES_OF_DAY) {
    engine.setTimeOfDay(preset);
    await status('Lighting the morning…');
  }
  film.seek(startTime);
  await engine.renderer.compileAsync(engine.scene, engine.camera);
  await Promise.all([
    document.fonts.load('500 16px "Cinzel Variable"'),
    document.fonts.load('400 16px "Cormorant Garamond Variable"'),
    document.fonts.load('italic 400 16px "Cormorant Garamond Variable"'),
    document.fonts.load('400 16px "Inter Variable"'),
    document.fonts.load('500 16px "Frank Ruhl Libre Variable"', 'בֵּית'),
  ]);
  await document.fonts.ready;
  refresh();
  document.body.classList.add('is-ready');

  if (!deterministic) {
    if (autoplay) film.play();
    let last: number | null = null;
    engine.renderer.setAnimationLoop((now: number) => {
      // Clamp long gaps, so a background tab does not skip part of the film.
      const dt = last === null ? 0 : Math.min(0.25, Math.max(0, (now - last) / 1000));
      last = now;
      film.update(dt);
      settle();
      draw();
      if (!lastView.equals(engine.camera.matrixWorld)) {
        lastView.copy(engine.camera.matrixWorld);
        inspector.viewMoved();
      }
    });
  }

  return {
    seek(seconds) {
      film.seek(seconds);
      settle();
    },
    setCamera(pos, target, fov) {
      film.setCamera(pos, target, fov);
      settle();
    },
    setLighting(preset) {
      film.setLighting(preset);
      settle();
    },
    setHudMode(mode) {
      hud.setMode(mode);
    },
    renderFrame: refresh,
    getStats: () => ({
      triangles: engine.renderer.info.render.triangles,
      calls: engine.renderer.info.render.calls,
      chapter: film.getCurrentChapter().id,
    }),
    exportGLB,
    openSource: (id) => hud.openSource(id),
  };
}

let temple: Temple | null = null;
const built = (): Temple => {
  if (!temple) throw new Error('Await window.__TEMPLE_APP__.ready first.');
  return temple;
};

const ready = boot().then(
  (app) => {
    temple = app;
  },
  (error: unknown) => {
    document.body.classList.add('is-failed');
    void status(`The view could not load: ${error instanceof Error ? error.message : String(error)}`);
    console.error(error);
    throw error;
  },
);

window.__TEMPLE_APP__ = {
  ready,
  duration: FLYTHROUGH_SECONDS,
  seek: (seconds) => built().seek(seconds),
  setCamera: (pos, target, fov) => built().setCamera(pos, target, fov),
  setLighting: (preset) => built().setLighting(preset),
  setHudMode: (mode) => built().setHudMode(mode),
  renderFrame: () => built().renderFrame(),
  getStats: () => built().getStats(),
  exportGLB: () => built().exportGLB(),
  openSource: (id) => built().openSource(id),
};
