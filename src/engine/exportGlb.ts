import * as THREE from 'three';
import type { JerusalemCityController } from '../builders/jerusalemCity';
import type { ShittahController } from '../builders/shittahVisuals';
import type { ShittahOptions } from '../data/shittahDefaults';
import { DEFAULT_SHITTAH } from '../data/shittahDefaults';
import { preparePhotoExport } from '../materials/photoTextures';
import type { TempleEngine } from './scene';
import { onlyFullDetail } from './visibility';

/** The readings that the native apps load as parts of their own. */
const VARIANT_OPTIONS = {
  menorah_curved: { menorahBranches: 'curved' },
  kevesh_east: { keveshDirection: 'east' },
  incense_altar_yechezkel: { incenseAltar: 'yechezkel_2x2x3' },
  ezras_nashim_third: { ezrasNashim: 'included' },
  yesod_all_round: { altarYesod: 'all_round' },
  ritzpah_on_columns: { ritzpah: 'on_columns' },
  paroches_offset: { paroches: 'offset' },
  devir_40: { devirCeiling: 'amos_40' },
  open_yard: { westernBuilding: 'open_yard' },
  har_habayis_kanim_500: { harHaBayisScale: 'kanim_500' },
  soreg_chel: { outerCourt: 'soreg_chel', ezrasNashim: 'omitted' },
  soreg_chel_nashim: { outerCourt: 'soreg_chel', ezrasNashim: 'included' },
  soreg_chel_rear: { outerCourt: 'soreg_chel', westernBuilding: 'open_yard' },
  gate_eilim_60: { gateEilim: 'sixty_amos' },
  lishkos_ramchal: { lishkosHakodesh: 'ramchal_pillars' },
} satisfies Record<string, Partial<ShittahOptions>>;
export type VariantId = keyof typeof VARIANT_OPTIONS;

export interface ExportOptions {
  maxTextureSize?: number;
}

/** GLTFExporter cannot express shaders, particles or sprites. */
function isUnexportable(object: THREE.Object3D): boolean {
  if ((object as THREE.Points).isPoints || (object as THREE.Sprite).isSprite) return true;
  const material = (object as THREE.Mesh).material;
  if (!material) return false;
  return [material].flat().some((m) => (m as THREE.ShaderMaterial).isShaderMaterial || m.userData?.tslFromShader === true);
}

/**
 * The material library paints `DataTexture`s, which GLTFExporter cannot draw
 * when it rewrites normal maps. This copies one to a canvas.
 * Returns null for pixel formats that cannot be copied.
 */
function toCanvas(texture: THREE.DataTexture, flipGreen: boolean): HTMLCanvasElement | null {
  const { data, width, height } = texture.image;
  const rgb = texture.format === THREE.RGBFormat;
  if (!(data instanceof Uint8Array || data instanceof Uint8ClampedArray) || data.length !== width * height * (rgb ? 3 : 4)) return null;
  const pixels = new Uint8ClampedArray(width * height * 4);
  if (rgb) {
    // Only the export canvas needs an alpha channel on the normal and packed material maps.
    for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
      pixels[j] = data[i]!;
      pixels[j + 1] = data[i + 1]!;
      pixels[j + 2] = data[i + 2]!;
      pixels[j + 3] = 255;
    }
  } else pixels.set(data);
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

/** Stamp glTF 2.0 `asset.copyright` into a binary `.glb` buffer (4-byte space-padded JSON chunk). */
function stampGlbCopyright(buffer: ArrayBuffer, copyright: string): ArrayBuffer {
  if (buffer.byteLength < 20) return buffer;
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(16, true) !== 0x4e4f534a) return buffer;
  const jsonLen = view.getUint32(12, true);
  if (20 + jsonLen > buffer.byteLength) return buffer;
  try {
    const jsonBytes = new Uint8Array(buffer, 20, jsonLen);
    const parsed = JSON.parse(new TextDecoder().decode(jsonBytes)) as { asset?: Record<string, unknown> };
    parsed.asset = { version: '2.0', ...(parsed.asset ?? {}), copyright };
    const encoded = new TextEncoder().encode(JSON.stringify(parsed));
    const paddedLen = (encoded.byteLength + 3) & ~3;
    const restOffset = 20 + jsonLen;
    const restLen = buffer.byteLength - restOffset;
    const out = new ArrayBuffer(20 + paddedLen + restLen);
    const outView = new DataView(out);
    const outBytes = new Uint8Array(out);
    outView.setUint32(0, 0x46546c67, true);
    outView.setUint32(4, view.getUint32(4, true), true);
    outView.setUint32(8, out.byteLength, true);
    outView.setUint32(12, paddedLen, true);
    outView.setUint32(16, 0x4e4f534a, true);
    outBytes.set(encoded, 20);
    outBytes.fill(0x20, 20 + encoded.byteLength, 20 + paddedLen);
    if (restLen > 0) outBytes.set(new Uint8Array(buffer, restOffset, restLen), 20 + paddedLen);
    return out;
  } catch {
    return buffer;
  }
}

// The live ceiling switch filters triangles and zeroes instances in mixed batches.
// Reuse its exact selection, exporting the removed portion as one switchable subtree.
export function splitDevirCeiling(architecture: THREE.Group, variants: ShittahController,
  undo: (() => void)[]): void {
  const original = new Map<THREE.Mesh, THREE.BufferGeometry>();
  const instances = new Map<THREE.InstancedMesh, Float32Array>();
  for (const name of ['Kodesh HaKodashim', 'the House']) {
    architecture.getObjectByName(name)?.traverse((part) => {
      if (part instanceof THREE.InstancedMesh) instances.set(part, Float32Array.from(part.instanceMatrix.array));
      else if (part instanceof THREE.Mesh) original.set(part, part.geometry);
    });
  }
  variants.apply({ ...DEFAULT_SHITTAH, devirCeiling: 'amos_40' });
  const ceiling = new THREE.Group();
  ceiling.name = 'devir_20';
  architecture.add(ceiling);
  undo.push(() => ceiling.removeFromParent());
  architecture.updateWorldMatrix(true, true);
  const inverse = architecture.matrixWorld.clone().invert();
  const include = (source: THREE.Mesh, part: THREE.Mesh) => {
    part.applyMatrix4(inverse.clone().multiply(source.matrixWorld));
    ceiling.add(part);
  };
  for (const [mesh, full] of original) {
    if (mesh.geometry === full) continue;
    const kept = mesh.geometry.index!;
    const indices: number[] = [];
    const index = (i: number) => full.index?.getX(i) ?? i;
    for (let i = 0, j = 0, n = full.index?.count ?? full.getAttribute('position').count; i < n; i += 3) {
      if (j < kept.count && [0, 1, 2].every((k) => kept.getX(j + k) === index(i + k))) j += 3;
      else indices.push(index(i), index(i + 1), index(i + 2));
    }
    const geometry = new THREE.BufferGeometry();
    for (const [key, attr] of Object.entries(full.attributes)) geometry.setAttribute(key, attr);
    geometry.setIndex(indices);
    undo.push(() => geometry.dispose());
    include(mesh, new THREE.Mesh(geometry, mesh.material));
    if (!kept.count && mesh.visible) {
      mesh.visible = false;
      undo.push(() => { mesh.visible = true; });
    }
  }
  for (const [mesh, full] of instances) {
    const open = mesh.instanceMatrix.array;
    const removed: number[] = [];
    for (let i = 0; i < mesh.count; i++) {
      if (full.subarray(i * 16, i * 16 + 16).some((v, k) => v !== open[i * 16 + k])) removed.push(i);
    }
    if (!removed.length) continue;
    const part = new THREE.InstancedMesh(mesh.geometry, mesh.material, removed.length);
    removed.forEach((i, j) => {
      part.setMatrixAt(j, new THREE.Matrix4().fromArray(full, i * 16));
      if (mesh.instanceColor) part.setColorAt(j, new THREE.Color().fromBufferAttribute(mesh.instanceColor, i));
    });
    undo.push(() => part.dispose());
    include(mesh, part);
  }
  if (!ceiling.children.length) throw new Error('Missing low Devir ceiling geometry');
}

/** Export what one reading builds. The controller is left at that reading. */
export async function exportVariant(id: VariantId, variants: ShittahController | undefined, renderer: THREE.WebGLRenderer, opts?: ExportOptions): Promise<ArrayBuffer> {
  if (!Object.hasOwn(VARIANT_OPTIONS, id)) throw new Error('Unknown variant: ' + id);
  if (!variants) throw new Error('Shittah module unavailable');
  variants.apply({ ...DEFAULT_SHITTAH, ...VARIANT_OPTIONS[id] });
  const group = variants.group.children.find((child) => child.name === id || child.name === 'Variant: ' + id);
  if (!group?.visible) throw new Error('Missing variant: ' + id);
  return exportModel([group], opts, renderer);
}

/** Export the land and Yerushalayim, every patch at its full detail. `restore` brings back what the quality hides. */
export async function exportLandscape(engine: TempleEngine, city: JerusalemCityController | undefined, restore: () => void, opts?: ExportOptions): Promise<ArrayBuffer> {
  const { visibility, terrain } = engine;
  if (!terrain || !city) throw new Error('Missing Jerusalem layers');
  await city.ready;
  // The visibility pass compacts terrain indices and groves for the current frustum.
  // Request every patch at level zero with a temporary overhead camera. No draw is needed.
  const overview = new THREE.PerspectiveCamera(90, 1, 1, 30000);
  overview.position.set(0, 12000, 0);
  overview.lookAt(0, 0, 0);
  overview.updateMatrixWorld();
  const enabled = visibility.enabled;
  const update = (camera: THREE.PerspectiveCamera) => visibility.update(
    camera, engine.atmosphere.sunDirection, 0, engine.renderer.domElement.height);
  try {
    terrain.setCoarse(false);
    // Export every landscape layer whatever the live preset hides (native packs map them by name).
    terrain.setNearGroundCoverVisible(true);
    visibility.enabled = false;
    update(overview);
    return await exportModel([terrain.group, city.group], opts, engine.renderer);
  } finally {
    visibility.enabled = enabled;
    restore();
    update(engine.camera);
    visibility.invalidateShadows();
  }
}

/** glTF has no core visibility property. Keep both choices and let assembly rules hide one. */
export function nameChoices(roots: readonly THREE.Object3D[], meilName: string, undo: (() => void)[]): void {
  for (const root of roots) root.traverse((node) => {
    const { lechemShape, cheruvTurn } = node.userData;
    if (lechemShape || cheruvTurn !== undefined) {
      const old = node.name;
      node.name = lechemShape ? 'loaves_' + lechemShape : 'cheruv_pivot_' + (cheruvTurn > 0 ? 'north' : 'south');
      undo.push(() => { node.name = old; });
    }
    if (!node.visible && (lechemShape || node.name === 'era_menorah_curved' || node.name === meilName)) {
      node.visible = true;
      undo.push(() => { node.visible = false; });
    }
  });
}

/** Export the groups as binary glTF. Changes to the scene are undone afterwards. */
export async function exportModel(
  roots: THREE.Object3D[],
  { maxTextureSize = 1024 }: ExportOptions = {},
  renderer?: THREE.WebGLRenderer,
): Promise<ArrayBuffer> {
  if (!Number.isSafeInteger(maxTextureSize) || maxTextureSize < 1) throw new Error('Invalid maxTextureSize');
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
  const materials = new Set<THREE.Material>();
  const withTangents = new Set<THREE.Material>();
  // Tiled variants share one image, so the canvas is keyed by image, not by texture.
  const canvases = new Map<string, HTMLCanvasElement | null>();
  const copies = new Map<string, THREE.CanvasTexture | null>();
  const undo: (() => void)[] = [];
  try {
    let lampIndex = 0;
    for (const root of roots) {
      undo.push(onlyFullDetail(root));
      // Keep anchors in the effect's own hierarchy so a vessel swap also hides its VFX.
      const anchors: [THREE.Object3D, THREE.Object3D][] = [];
      const anchor = (parent: THREE.Object3D, name: string, matrix?: THREE.Matrix4) => {
        const node = new THREE.Object3D();
        node.name = name;
        if (matrix) node.applyMatrix4(matrix);
        anchors.push([parent, node]);
      };
      root.traverseVisible((object) => {
        if (object.name === 'altar-fire' || object.name.startsWith('altar-maarachah-')) anchor(object, 'vfx-altar-fire');
        else if (object.name === 'ketores') anchor(object, 'vfx-ketores');
        if (object instanceof THREE.Mesh && object.name === 'water: still') {
          // The middle vertex of the first cross-section is the head of the rendered stream.
          if (object.matrixAutoUpdate) object.updateMatrix();
          const source = new THREE.Vector3().fromBufferAttribute(object.geometry.getAttribute('position'), 1);
          anchor(object.parent!, 'vfx-water-source', new THREE.Matrix4().makeTranslation(source).premultiply(object.matrix));
        }
        if (isUnexportable(object)) {
          if (object.matrixAutoUpdate) object.updateMatrix();
          if (object instanceof THREE.InstancedMesh && ['menorah-flames', 'lamp flames'].includes(object.name)) {
            for (let i = 0; i < object.count; i++) {
              const instance = new THREE.Matrix4();
              object.getMatrixAt(i, instance);
              anchor(object.parent!, 'vfx-menorah-lamp-' + lampIndex++, instance.premultiply(object.matrix));
            }
          }
          object.visible = false;
          undo.push(() => { object.visible = true; });
          return;
        }
        const mesh = object as THREE.Mesh;
        if (!mesh.material) return;
        for (const material of [mesh.material].flat()) {
          materials.add(material);
          if (mesh.geometry.getAttribute('tangent')) withTangents.add(material);
        }
      });
      for (const [parent, node] of anchors) {
        undo.push(() => node.removeFromParent());
        parent.add(node);
      }
    }
    await preparePhotoExport(materials, maxTextureSize, undo);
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
    const exporter = new GLTFExporter();
    if (renderer) {
      const isWebGPU = (renderer as unknown as { isWebGPURenderer?: boolean }).isWebGPURenderer === true;
      exporter.setTextureUtils({
        async decompress(texture: THREE.CompressedTexture, max?: number) {
          const prevSize = renderer.getSize(new THREE.Vector2());
          const prevDpr = renderer.getPixelRatio();
          const prevStyleW = renderer.domElement.style.width;
          const prevStyleH = renderer.domElement.style.height;
          const prevTarget = renderer.getRenderTarget();
          const prevToneMapping = renderer.toneMapping;
          try {
            renderer.setRenderTarget(null);
            renderer.setPixelRatio(1);
            if (isWebGPU) {
              const WebGPUTextureUtils = await import('three/examples/jsm/utils/WebGPUTextureUtils.js');
              return await WebGPUTextureUtils.decompress(texture, max, renderer as never);
            }
            renderer.toneMapping = THREE.NoToneMapping;
            const WebGLTextureUtils = await import('three/examples/jsm/utils/WebGLTextureUtils.js');
            return WebGLTextureUtils.decompress(texture, max, renderer);
          } finally {
            renderer.toneMapping = prevToneMapping;
            renderer.setPixelRatio(prevDpr);
            renderer.setSize(prevSize.x, prevSize.y, false);
            renderer.domElement.style.width = prevStyleW;
            renderer.domElement.style.height = prevStyleH;
            renderer.setRenderTarget(prevTarget);
          }
        },
      } as never);
    }
    const result = await exporter.parseAsync(roots, {
      binary: true,
      onlyVisible: true,
      maxTextureSize,
    });
    return stampGlbCopyright(
      result as ArrayBuffer,
      'Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE',
    );
  } finally {
    for (const restore of undo.reverse()) restore();
    for (const copy of copies.values()) copy?.dispose();
  }
}
