/** Live early-era story cast. Coordinates on the site are in amos, articulated props in metres. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AMAH, ARON } from '../data/dimensions';
import { ERA_LAYOUT, SHILOH_ELI_SEAT } from '../data/eras';
import type { BilingualText } from '../data/playthroughs';
import { createVolumePlume } from '../materials/volumePlume';
import { createFresnelGlowMaterial, createStoryFireColumnMaterial } from './storyStage';
import { applyProstrationPose, applySafeClothTint, getSharedHumanAssetBank, type DetailedDress, type DetailedHumanRig, type HumanAssetBank } from './humanFigures';

type Role = 'woman_shiloh' | 'child_shmuel' | 'elder_kohen_gadol' | 'pilgrim_biblical' | 'pilgrim_herodian' | 'kohen_white' | 'kohen_gadol_zahav'
  | 'levi_choir' | 'king_shlomo' | 'king_agrippas';
type Pose = 'seated_watch' | 'idle' | 'walk' | 'speak_joy' | 'bless' | 'weep' | 'cheer' | 'daven'
  | 'prostrate' | 'pray_arms_up' | 'play_harp' | 'blow_trumpet' | 'tenufah' | 'carry_shoulder' | 'hold_spear';
type Frame = (elapsed: number, sceneElapsed: number) => void;
type Disposable = { dispose(): void };
type Surface = THREE.Material;
type XYZ = readonly [number, number, number];

/** Bind spawnActor to place and addProp to putObj. Invoke addFx's single callback
 * after posing the cast, and dispose the one tracked scene in clear(), including on skips. */
export interface StoryStageHost {
  stageGroup: THREE.Group;
  mats: Record<'wood' | 'bronze' | 'silver' | 'gold' | 'saltCrystal', Surface>
    & Record<'cloudGlow' | 'fireCore' | 'fireOuter' | 'waterSpark', THREE.MeshBasicMaterial>;
  spawnActor(role: Role, x: number, z: number, lookX: number, lookZ: number, pose: Pose,
    opts: { fixedY: number; elder?: boolean; label?: BilingualText; labelYOffsetM?: number; walkTo?: readonly [number, number]; walkDur?: number; dress?: DetailedDress }): DetailedHumanRig;
  addProp(prop: THREE.Object3D, x: number, z: number, yaw: number, fixedY: number): void;
  buildStoryOx(options?: { gildedHorns?: boolean; garland?: boolean }): THREE.Group;
  buildStoryAron(): THREE.Group;
  addFx(update: Frame): void;
  trackDisposable(resource: Disposable): void;
}

const { mishkan, bayis_rishon: first, bayis_sheni_ezra: ezra } = ERA_LAYOUT;
const sand = 0.04;
const shilohCourt = 0.05;
const court = 0.06;
const devir = 0.08;
const kohanim = ezra.levels.kohanim + 0.04;
const yisrael = ezra.levels.yisrael + 0.04;
const stoneFloor = ezra.levels.ulam + 0.08;
const [mx] = mishkan.altar;
// The Kiyor stands south of the axis (Rashi to Shemos 30:18), so the men who wash at it stand there too.
const [kx, , kz] = mishkan.kiyor;
/** Half the space between the poles of the Aron, in metres. */
const aronPoleX = Math.abs(ARON.poles[0].position[2]) * AMAH;
const [ax] = first.altar;
const [sx] = ERA_LAYOUT.sacredPoint;
const east = Math.PI / 2;
const sides = [-1, 1] as const;
const { sin, cos, PI } = Math;
const { lerp, smoothstep } = THREE.MathUtils;
const label = (en: string, he: string): BilingualText => ({ en, he });
const moshe = label('Moshe', 'משה');
const aharon = label('Aharon', 'אהרן');
const david = label('King David', 'דוד המלך');
const aravnah = label('Aravnah', 'ארוונה');

class Stage {
  host: StoryStageHost;
  m: StoryStageHost['mats'];
  frames: Frame[] = [];
  /** Run after every pose, so that what a hand holds stays level whatever the arm did in this frame. */
  grips: Frame[] = [];
  private humans?: HumanAssetBank;
  private resources: Disposable[] = [];
  constructor(host: StoryStageHost) {
    this.host = host;
    this.m = host.mats;
    host.trackDisposable(this);
  }

  own<T extends Disposable>(obj: T): T {
    this.resources.push(obj);
    return obj;
  }

  dispose() {
    this.frames.length = 0;
    this.grips.length = 0;
    while (this.resources.length) this.resources.pop()!.dispose();
  }

  surface(color: number) {
    const mat = this.own(new THREE.MeshStandardMaterial({ color, roughness: 0.89 }));
    mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
    return mat;
  }

  glow(color: number, opacity: number) {
    const mat = this.own(this.m.cloudGlow.clone());
    mat.color.setHex(color);
    mat.opacity = opacity;
    mat.blending = THREE.AdditiveBlending;
    return mat;
  }

  put<T extends THREE.Object3D>(prop: T, x: number, y: number, z: number, yaw = 0): T {
    this.host.addProp(prop, x, z, yaw, y);
    return prop;
  }

  actor(role: Role, x: number, y: number, z: number, lookX: number, lookZ: number,
    pose: Pose = 'idle', name?: BilingualText, walkTo?: readonly [number, number], walkDur?: number, labelYOffsetM?: number,
    dressOverride?: 'civilian_sheni' | 'civilian_mishkan' | 'civilian_shiloh' | 'civilian_rishon' | 'civilian_ezra') {
    const rig = this.host.spawnActor(role, x, z, lookX, lookZ, pose, { fixedY: y, label: name, labelYOffsetM, walkTo, walkDur, dress: dressOverride });
    if (name === moshe) this.elder(rig, role, 'civilian_mishkan');
    else if (name === yehoshua) this.elder(rig, role, 'civilian_shiloh');
    else if (name === david || (pose === 'weep' && !role.startsWith('woman_') && !role.startsWith('child_'))) this.elder(rig, role, dressOverride);
    return rig;
  }

  safeClothTint(rig: DetailedHumanRig, tintHex: number, cache: Map<string, THREE.BufferGeometry>, mode: 'multiply' | 'recolor' = 'multiply') {
    const bank = this.humans ??= this.own(getSharedHumanAssetBank());
    applySafeClothTint(rig.root, bank.clothMat, tintHex, cache, (g) => this.own(g), mode);
  }

  // Retain the host's skeleton, labels and choreography while using the shared
  // grey-bearded dress sets for elders and the white garments in the Devir.
  elder(rig: DetailedHumanRig, role: Role, dressOverride?: 'civilian_sheni' | 'civilian_mishkan' | 'civilian_shiloh' | 'civilian_rishon' | 'civilian_ezra') {
    const dress = dressOverride ?? (role === 'kohen_white' ? 'kohen_gadol_lavan' : role === 'king_shlomo' ? 'king_shlomo'
      : role === 'pilgrim_herodian' ? 'civilian_ezra' : 'civilian_rishon');
    const bank = this.humans ??= this.own(getSharedHumanAssetBank());
    // A man who sits needs the garment that is cut for sitting, with his knees bent under it.
    const seated = String(rig.root.userData.storyActor?.action).startsWith('seated');
    const set = bank.getDressSet(dress, true, 'grey', seated);
    for (const part of rig.root.children) {
      if (!(part instanceof THREE.SkinnedMesh)) continue;
      if (part.name === 'proc-head-cloth') {
        part.geometry = set.headClothGeo;
        continue;
      }
      if (part.material === bank.clothMat) part.geometry = set.clothGeo;
      if (part.material === bank.goldMat && set.goldGeo) part.geometry = set.goldGeo;
    }
  }

  replaceFixed(era: string, ...names: string[]) {
    const site = this.host.stageGroup.parent?.getObjectByName(era);
    if (!site) return;
    const targets: THREE.Object3D[] = [];
    site.traverse((child) => {
      if (child !== site && names.includes(child.name) && !child.userData.storyHidden) targets.push(child);
    });
    for (const fixed of targets) {
      const wasVisible = fixed.visible;
      fixed.userData.storyHidden = true;
      fixed.visible = false;
      this.own({
        dispose() {
          delete fixed.userData.storyHidden;
          fixed.visible = wasVisible && fixed.userData.avodahActive !== false && !fixed.userData.festivalHidden;
        },
      });
    }
  }

  hideExceptLand(era: string) {
    const site = this.host.stageGroup.parent?.getObjectByName(era);
    if (!site) return;
    const keepName = `land of ${era}`;
    const targets: THREE.Object3D[] = [];
    for (const child of site.children) {
      if (child.name !== keepName && !child.userData.storyHidden) targets.push(child);
    }
    for (const fixed of targets) {
      const wasVisible = fixed.visible;
      fixed.userData.storyHidden = true;
      fixed.visible = false;
      this.own({
        dispose() {
          delete fixed.userData.storyHidden;
          fixed.visible = wasVisible && fixed.userData.avodahActive !== false && !fixed.userData.festivalHidden;
        },
      });
    }
  }

  findMaterial(era: string, name: string): THREE.Material | null {
    const site = this.host.stageGroup.parent?.getObjectByName(era);
    if (!site) return null;
    let found: THREE.Material | null = null;
    site.traverse((obj) => {
      if (found || !(obj instanceof THREE.Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) if (mat.name === name) { found = mat; return; }
    });
    return found;
  }

  // The palm is offset from the elbow by the same amount as in storyStage.
  // Cancel the forearm's swing in actor space to keep the contents level.
  hold(rig: DetailedHumanRig, item: THREE.Object3D, side: 'left' | 'right' = 'right') {
    const forearm = side === 'right' ? rig.rightForearm : rig.leftForearm;
    const grip = new THREE.Group();
    grip.userData.storyGrip = side;
    grip.position.set(0, -0.317, 0.015);
    grip.add(item);
    forearm.add(grip);
    const q = new THREE.Quaternion();
    this.grips.push(() => {
      rig.root.updateMatrixWorld(true);
      forearm.getWorldQuaternion(grip.quaternion).invert().multiply(rig.root.getWorldQuaternion(q));
    });
    return grip;
  }

  instances(geo: THREE.BufferGeometry, mat: Surface, count: number) {
    const mesh = this.own(new THREE.InstancedMesh(geo, mat, count));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; // The instances move well outside their initial bounds.
    return mesh;
  }
}

/** Bake the rigid parts of each prop together, retaining only one draw per material. */
class Parts {
  private pieces = new Map<Surface, THREE.BufferGeometry[]>();

  add(mat: Surface, shape: THREE.BufferGeometry, x = 0, y = 0, z = 0) {
    const group = this.pieces.get(mat) ?? [];
    const geo = shape.index ? shape.toNonIndexed() : shape;
    if (geo !== shape) shape.dispose();
    group.push(geo.translate(x, y, z));
    this.pieces.set(mat, group);
  }

  box(mat: Surface, size: XYZ, at: XYZ, yaw = 0) {
    this.add(mat, new THREE.BoxGeometry(...size).rotateY(yaw), ...at);
  }

  turn(mat: Surface, profile: readonly [number, number][], x = 0, y = 0, z = 0) {
    this.add(mat, new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 24), x, y, z);
  }

  finish(s: Stage, name: string) {
    const group = new THREE.Group();
    group.name = name;
    for (const [mat, shapes] of this.pieces) {
      const geo = mergeGeometries(shapes);
      for (const shape of shapes) shape.dispose();
      group.add(new THREE.Mesh(s.own(geo), mat));
    }
    this.pieces.clear();
    return group;
  }
}

function createSoftGlowMaterial(color: number, opacity: number, power = 2.8): THREE.ShaderMaterial {
  const mat = createFresnelGlowMaterial(color, opacity, power);
  mat.name = 'story-fresnel-glow';
  mat.userData.tsl = { kind: 'story-fresnel-glow' };
  return mat;
}

function buildCloudGlow(s: Stage, point: XYZ, size: XYZ, color = 0xffcf73, opacity = 0.105) {
  const glow = s.instances(s.own(new THREE.SphereGeometry(1, 20, 14)), s.own(createSoftGlowMaterial(color, opacity * 1.65, 3.0)), 3);
  s.put(glow, ...point);
  const m = new THREE.Matrix4();
  s.frames.push((t) => {
    for (let i = 0; i < glow.count; i++) {
      const r = (0.62 + i * 0.24) * (1 + 0.05 * sin(t * 1.3 + i));
      glow.setMatrixAt(i, m.makeScale(size[0] * r, size[1] * r, size[2] * r)
        .setPosition(0, 0.06 * size[1] * sin(t + i), 0));
    }
    glow.instanceMatrix.needsUpdate = true;
  });
  return glow;
}

/** Fire that comes down from `from` to the altar at `to`: one ray-marched volume about a thin white-gold core. */
function buildFireColumn(s: Stage, from: XYZ, to: XYZ, restrained = false) {
  const ray = s.put(new THREE.Group(), ...from);
  const delta = new THREE.Vector3(...to).sub(new THREE.Vector3(...from)).multiplyScalar(AMAH);
  const length = delta.length();
  ray.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  const beamMat = s.own(createStoryFireColumnMaterial(0.72));
  beamMat.name = 'story-fire-column';
  beamMat.userData.tsl = { kind: 'story-fire-column' };
  const extended = length + 0.65;
  // The core is thinner than one step of the ray through the fire, so it stays a surface of its own.
  const coreGeo = s.own(new THREE.CylinderGeometry(0.46, 0.22, extended, 20, 12, true).translate(0, extended / 2, 0));
  const pos = coreGeo.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  const [bot, mid, top, black] = [0xffdc8c, 0xfff1c0, 0x803806, 0x000000].map(hex => new THREE.Color(hex)) as
    [THREE.Color, THREE.Color, THREE.Color, THREE.Color];
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const f = THREE.MathUtils.clamp(pos.getY(i) / extended, 0, 1);
    // Soft fade at the heavenly origin (f=0) AND softly dissolve into the altar tongues (f=1) — zero hard horizontal cut.
    if (f < 0.24) tmp.copy(black).lerp(top, smoothstep(f, 0, 0.24));
    else if (f < 0.68) tmp.copy(top).lerp(mid, smoothstep(f, 0.24, 0.68));
    else if (f < 0.91) tmp.copy(mid).lerp(bot, smoothstep(f, 0.68, 0.91));
    else tmp.copy(bot).lerp(black, smoothstep(f, 0.91, 1.0));
    tmp.toArray(colors, i * 3);
  }
  coreGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const core = new THREE.Mesh(coreGeo, beamMat);
  // Local +Y runs from Heaven to the altar, and the fire flows that way.
  const fire = s.own(createVolumePlume({
    mode: 'fire_column', name: 'story-fire-column', size: [4.4, extended, 4.4], radius: [0.2, 0.4],
  }));
  ray.add(fire.mesh, core);
  const flare = buildCloudGlow(s, to, [2.2, 2.3, 2.2], 0xff8d2c, 0.28);
  const teardrop = [[0.0, 0.0], [0.62, 0.14], [0.76, 0.34], [0.56, 0.58], [0.24, 0.84], [0.02, 1.0]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const tongues = s.instances(s.own(new THREE.LatheGeometry(teardrop, 10)), s.m.fireOuter, 22);
  s.put(tongues, ...to);
  const m = new THREE.Matrix4();
  s.frames.push((t, time) => {
    // Immediately visible at t=0 (deterministic load) and plunges cleanly onto the altar.
    const u = lerp(0.92, 1.0, smoothstep(time, 0, 1.1));
    const w = (1 + sin(t * 15) * 0.1) * lerp(1.0, 0.68, smoothstep(time, 3.2, 5.8));
    ray.scale.set(restrained ? 0.45 : 1, u, restrained ? 0.45 : 1);
    core.scale.set(w, 1, w);
    fire.setIntensity(restrained ? 0.5 * w : w);
    fire.update(t);
    ray.visible = true;
    const impact = lerp(0.9, 1.0, smoothstep(time, 0, 0.85));
    flare.scale.setScalar(impact * (0.95 + 0.38 * w));
    if (restrained) {
      flare.scale.multiplyScalar(0.26);
      tongues.visible = false;
      return;
    }
    tongues.visible = true;
    for (let i = 0; i < tongues.count; i++) {
      const a = i * 2.4 + t * 0.65;
      const r = 0.17 * (i % 6);
      const h = (2.8 - r + 0.65 * sin(9 * t + i)) * impact;
      tongues.setMatrixAt(i, m.makeScale(0.28, Math.max(0.4, h), 0.28).setPosition(r * cos(a), 0, r * sin(a)));
    }
    tongues.instanceMatrix.needsUpdate = true;
  });
}

function fallBeforeFire(s: Stage, rig: DetailedHumanRig, delay: number) {
  s.frames.push((t, time) => {
    const amount = smoothstep(time, 2.45 + delay, 4.6 + delay);
    applyProstrationPose(rig, amount);
    if (amount <= 0.001) {
      const reach = smoothstep(time, 1.2, 2.2);
      rig.leftArm.rotation.x = rig.rightArm.rotation.x = -0.25 - reach * (2 + 0.2 * sin(5 * t));
    }
  });
}

function buildBloodMizrakProp(s: Stage) {
  const p = new Parts();
  const r = 0.16;
  p.turn(s.m.silver, [[0, 0], [0.06, 0], [0.06, 0.025], [r, 0.11], [r, 0.14],
    [r - 0.012, 0.14], [r - 0.015, 0.125], [0.055, 0.045], [0, 0.045]]);
  const blood = s.surface(0x6b0f0f);
  blood.roughness = 0.25;
  p.add(blood, new THREE.CylinderGeometry(r - 0.022, 0.055, 0.05, 20), 0, 0.084);
  return p.finish(s, 'Silver blood mizrak');
}

function buildSilverBasinKafProp(s: Stage, basin: boolean) {
  const p = new Parts();
  // Bamidbar 7:13: ke'arah (130 shekels, !basin) is larger than mizrak (70 shekels, basin).
  const r = basin ? 0.16 : 0.22;
  p.turn(s.m.silver, [[0, 0], [0.07, 0], [0.07, 0.03], [r, 0.12], [r, 0.145],
    [r - 0.012, 0.145], [r - 0.015, 0.13], [0.06, 0.05], [0, 0.05]]);
  const oiledFlour = s.surface(0xe5cf9d);
  oiledFlour.roughness = 0.78;
  p.add(oiledFlour, new THREE.CylinderGeometry(r - 0.028, 0.06, 0.06, 20), 0, 0.086);
  if (!basin) {
    // Open concave golden kaf holding an amber-brown ketores incense mound (Bamidbar 7:14).
    p.turn(s.m.gold, [[0, 0], [0.035, 0], [0.074, 0.028], [0.078, 0.048], [0.068, 0.048],
      [0.062, 0.03], [0.03, 0.01], [0, 0.01]], 0, 0.118, 0.045);
    const incense = s.surface(0x7a4c28);
    incense.roughness = 0.85;
    p.turn(incense, [[0, 0], [0.056, 0.008], [0.032, 0.032], [0, 0.042]], 0, 0.132, 0.045);
    p.box(s.m.gold, [0.032, 0.016, 0.18], [0, 0.16, -0.105]);
  }
  return p.finish(s, basin ? 'Silver mizrak (70 shekels)' : 'Silver ke’arah (130 shekels) and gold kaf');
}

function gatherAtTent(s: Stage, count: number, radius: number, focus: number, walking = false, clearKiyor = false, forceElders = true) {
  const crowdPoses: readonly Pose[] = ['idle', 'daven', 'speak_joy'];
  // Varied natural desert wool & unbleached linen dyes (warm ochre, cream, taupe, olive, sand, muted slate)
  // so gathered elders read as distinct tribal leaders rather than identical clones.
  const elderWoolDyes = [0xe8dcc2, 0xcab087, 0xbfa992, 0x9aa384, 0xd9c6a3, 0x8d979f, 0xd6bfa0, 0xaba28b] as const;
  const dyedCache = new Map<string, THREE.BufferGeometry>();
  for (let i = 0; i < count; i++) {
    const a = (i / (count - 1) - 0.5) * 2.72;
    const x = focus + radius * cos(a);
    // Shift the eighth-day elder at i=7 slightly north of his original spot to keep comfortable clearance from i=8 and the Kiyor rim.
    const z = clearKiyor && i === 7 ? 4.55 : radius * sin(a);
    const pose: Pose = walking ? 'walk' : crowdPoses[i % crowdPoses.length]!;
    const elder = s.actor('pilgrim_biblical', x + (walking ? 1.8 : 0), sand, z, focus, 0,
      pose, undefined, walking ? [x, z] : undefined, 3 + i * 0.19, undefined, 'civilian_mishkan');
    if (forceElders || i % 2 === 0) s.elder(elder, 'pilgrim_biblical', 'civilian_mishkan');
    s.safeClothTint(elder, elderWoolDyes[i % elderWoolDyes.length]!, dyedCache, 'multiply');
  }
}

function eighthDay(s: Stage, id: string) {
  const door = mishkan.tent.x1;
  s.replaceFixed('Mishkan', 'usher-1', 'usher--1', 'watch-fire', 'ramp-0', 'ramp-1',
    'service-1', 'embers', 'blessing-1', 'blessing--1', 'wash-east', 'wash-south');
  if (id === 'eighth_avodah') {
    const a = s.actor('kohen_gadol_zahav', kx + 3.22, sand, kz, kx, kz, 'idle', aharon, undefined, undefined, 2.25);
    s.actor('pilgrim_biblical', kx + 5.7, sand, kz - 2.3, kx + 3, kz, 'speak_joy', moshe, undefined, undefined, 2.35, 'civilian_mishkan');
    const elazarSon = s.actor('kohen_white', mx + 2.0, sand, 12.2, mx + 0.8, 11.9, 'idle', label('Elazar', 'אלעזר'));
    const itamarSon = s.actor('kohen_white', mx - 2.2, sand, 12.6, mx + 0.8, 11.9, 'idle', label('Isamar', 'איתמר'));
    const bloodBowl = buildBloodMizrakProp(s);
    const emptyBasin = buildBloodMizrakProp(s);
    emptyBasin.children.pop();
    const drops = s.instances(s.own(new THREE.SphereGeometry(0.022, 7, 5)), s.m.waterSpark, 14);
    s.put(drops, kx + 1.67 * 1.2, sand + 1.42 * 1.2, kz);
    const matrix = new THREE.Matrix4();
    const elazarGrip = s.hold(elazarSon, bloodBowl);
    const aharonGrip = s.hold(a, bloodBowl);
    s.hold(itamarSon, emptyBasin);
    s.frames.push((t, time) => {
      const walk = smoothstep(time, 2.2, 8.4);
      const climb = smoothstep(time, 8.4, 12.2);
      // Leave the Kiyor, approach the ramp toe from the south, receive blood mizrak from Elazar, and climb.
      const z = lerp(kz, 11.9, Math.min(1, walk * 1.34)) - 8.9 * climb;
      const x = lerp(kx + 3.22, mx + 0.8, walk);
      // Match bronzeAltar's central strip, including its small sand ripples and 1:3 slope toe lift.
      const h = (11.5 - z) / 3;
      const rough = 0.035 * sin(x * 5.1 + z * 2.3) + 0.03 * sin(z * 4.7 - x * 3.1);
      const rampLift = 0.28 * smoothstep(climb, 0, 0.15);
      const y = climb > 0 ? Math.max(sand, h + rampLift + 0.25 * rough * Math.min(1, h)) : sand;
      a.root.position.set(x * AMAH, y * AMAH, z * AMAH);
      a.root.rotation.y = lerp(-east, 0.86, smoothstep(time, 1.85, 2.7))
        + (east - 0.86) * smoothstep(time, 6.1, 6.65) + east * smoothstep(time, 7.9, 8.7);
      const sway = time > 2.2 && time < 12.2 ? sin(time * 6) * 0.38 : 0;
      a.leftLeg.rotation.x = sway;
      a.rightLeg.rotation.x = -sway;
      const wash = 1 - smoothstep(time, 1.85, 2.35);
      const carry = smoothstep(time, 7.4, 8.0);
      a.torso.rotation.x = 0.44 * wash;
      a.leftArm.rotation.x = a.rightArm.rotation.x = -0.8 + wash * (0.09 * sin(t * 6) - 0.21) - 0.1 * carry;
      a.leftForearm.rotation.x = a.rightForearm.rotation.x = -0.78 + 0.58 * wash - 0.15 * carry;
      a.leftForearm.rotation.z = -0.37 * wash;
      a.rightForearm.rotation.z = 0.37 * wash;
      elazarSon.rightArm.rotation.x = -0.58;
      elazarSon.rightForearm.rotation.x = -0.92;
      itamarSon.rightArm.rotation.x = -0.45;
      itamarSon.rightForearm.rotation.x = -0.82;
      const targetGrip = time < 7.8 ? elazarGrip : aharonGrip;
      if (bloodBowl.parent !== targetGrip) targetGrip.add(bloodBowl);
      bloodBowl.visible = true;
      drops.visible = time < 2.22;
      for (let i = 0; i < drops.count; i++) {
        const f = (time * 2.2 + i / drops.count) % 1;
        drops.setMatrixAt(i, matrix.makeTranslation(0.045 * f, -0.79 * f, 0.014 * sin(i)));
      }
      drops.instanceMatrix.needsUpdate = true;
    });
    return;
  }
  if (id === 'eighth_fire') {
    buildFireColumn(s, [door - 0.5, 6.8, 0], [mx, 3.05, 0]);
    const canopy = buildCloudGlow(s, [-114, 7.5, 0], [17, 6.5, 8.5], 0xfff3d1, 0.14);
    s.frames.push((_, time) => { canopy.scale.setScalar(lerp(0.35, 1.0, smoothstep(time, 1.5, 5.0))); });
    for (let i = 0; i < 16; i++) {
      const x = -49 + 5 * (i % 2);
      const z = -14 + 4 * Math.floor(i / 2) + (i % 2);
      fallBeforeFire(s, s.actor('pilgrim_biblical', x, sand, z, mx, 0, 'idle', undefined, undefined, undefined, undefined, 'civilian_mishkan'), (i % 5) * 0.1);
    }
    for (const sign of sides) {
      const isMoshe = sign < 0;
      fallBeforeFire(s, s.actor(isMoshe ? 'pilgrim_biblical' : 'kohen_gadol_zahav',
        -71.5, sand, isMoshe ? -2.6 : 2.6, mx, 0, 'idle', isMoshe ? moshe : aharon,
        undefined, undefined, 2.15, isMoshe ? 'civilian_mishkan' : undefined), 0.35);
    }
    return;
  }
  const blessing = id === 'eighth_blessing';
  if (blessing) buildCloudGlow(s, [door + 1.4, 4.5, 0], [1.4, 2.4, 2.9]);
  for (const sign of sides) {
    const priest = sign === 1;
    const actor = s.actor(priest ? 'kohen_gadol_zahav' : 'pilgrim_biblical', door + (blessing ? 3.2 : 5), sand,
      sign * 1.55, kx, 0, blessing ? 'bless' : 'speak_joy', priest ? aharon : moshe,
      undefined, undefined, priest ? 2.45 : 2.35, priest ? undefined : 'civilian_mishkan');
    if (blessing && priest) {
      // Hold Aharon in unmistakable overhead Nesias Kapayim posture from t = 0 (Sotah 38a; Rambam Nesias Kapayim 14:9).
      s.frames.push((t) => {
        const lift = -2.48 + 0.05 * sin(t * 1.6);
        actor.leftArm.rotation.x = lift;
        actor.rightArm.rotation.x = lift;
        actor.leftForearm.rotation.x = -0.18;
        actor.rightForearm.rotation.x = -0.18;
        actor.leftArm.rotation.z = 0.22;
        actor.rightArm.rotation.z = -0.22;
      });
    }
    for (const z of [4.2, 6.2]) s.actor('kohen_white', door + 3.2, sand, sign * z, kx, 0, z === 4.2 ? 'daven' : 'idle');
  }
  gatherAtTent(s, 12, 10, door + 5, !blessing, true, true);
}

/** Wagon faces local +Z, proportioned closer to Shabbos 99a (bed 5 x 2.5 amos), with bow roof, neck-bows and tongue brace. */
function buildCoveredWagonProp(s: Stage) {
  const p = new Parts();
  const { wood, bronze } = s.m;
  const canvas = s.surface(0xe5d2a5);
  p.box(wood, [1.20, 0.14, 2.40], [0, 0.67, 0]);
  p.box(wood, [0.13, 0.39, 0.14], [0, 0.87, 1.12]);
  p.box(wood, [0.105, 0.115, 3.15], [0, 1.02, 1.85]);
  p.box(wood, [0.09, 0.42, 0.10], [0, 0.83, 0.65]); // rear tongue brace anchored to bed floor
  p.box(wood, [0.11, 0.68, 0.11], [0, 1.13, 3.38]);
  p.box(wood, [2.12, 0.105, 0.15], [0, 1.46, 3.38]);
  for (const sign of sides) {
    // Curved ox-bows under the yoke crossbar
    p.add(wood, new THREE.TorusGeometry(0.24, 0.032, 6, 16, PI).rotateZ(PI), sign * 0.55, 1.44, 3.38);
    p.box(wood, [2.24, 0.11, 0.11], [0, 0.48, sign * 0.80]);
    for (let j = 0; j < 4; j++) p.box(wood, [0.09, 0.135, 2.40], [sign * 0.56, 0.81 + j * 0.15, 0]);
    p.box(bronze, [0.1, 0.06, 2.44], [sign * 0.56, 1.365, 0]);
    for (const z of [-1.14, 0, 1.14]) p.box(wood, [0.075, 0.85, 0.09], [sign * 0.63, 1.065, z]);
  }
  // Two concentric half shells give the fabric an inside and an outside.
  for (const r of [0.665, 0.65]) {
    const shell = new THREE.CylinderGeometry(r, r, 2.40, 20, 1, true, -PI / 2, PI).rotateX(-PI / 2);
    if (r === 0.65) {
      const index = shell.getIndex()!;
      for (let i = 0; i < index.count; i += 3) index.setXYZ(i, index.getX(i + 2), index.getX(i + 1), index.getX(i));
      shell.computeVertexNormals();
    }
    p.add(canvas, shell, 0, 1.395, 0);
  }
  for (const z of [-1.18, -0.59, 0, 0.59, 1.18]) p.add(wood, new THREE.TorusGeometry(0.661, 0.033, 6, 20, PI), 0, 1.395, z);
  const wheel = new Parts();
  wheel.add(wood, new THREE.TorusGeometry(0.43, 0.05, 7, 24).rotateY(east));
  wheel.add(wood, new THREE.CylinderGeometry(0.105, 0.105, 0.21, 10).rotateZ(east));
  for (let i = 0; i < 5; i++) wheel.add(wood, new THREE.BoxGeometry(0.055, 0.86, 0.045).rotateX(i * PI / 5));
  return { frame: p.finish(s, 'Covered wagon'), wheel: wheel.finish(s, 'Spoked wheel') };
}

function wagonTeams(s: Stage, distributing: boolean) {
  const { frame, wheel } = buildCoveredWagonProp(s);
  const ox = s.host.buildStoryOx();
  const convoy = s.put(new THREE.Group(), mishkan.courtyard.x1, sand, 0, -east);
  // Site coordinates are amos. Facing west, local +X points south and +Z west.
  // Keep the leaders and team on the same 11-second linear path.
  const lanes = distributing ? [-18, -12, 4, 10, 16, 22] : [-20, -12, -4, 4, 12, 20];
  const travel = distributing ? 0 : 15;
  const duration = 11;
  const curtainCargo = distributing ? (() => {
    const cp = new Parts();
    const linen = s.surface(0xe5dac2), blue = s.surface(0x28568e);
    for (let j = 0; j < 3; j++) cp.add(j === 1 ? blue : linen, new THREE.CylinderGeometry(0.16, 0.16, 2.0, 12).rotateX(east), (j - 1) * 0.31, 0.91, 0);
    return cp.finish(s, 'Gershon rolled curtains');
  })() : null;
  const boardCargo = distributing ? (() => {
    const bp = new Parts();
    for (let j = 0; j < 3; j++) bp.box(s.m.gold, [0.22, 0.14, 2.2], [(j - 1) * 0.28, 0.88 + (j % 2) * 0.14, 0]);
    return bp.finish(s, 'Merari kerashim boards');
  })() : null;
  const teams = lanes.map((z, i) => {
    // The whole convoy stays east of the Masach (x = -29) and its pegs (x = -26).
    const x = distributing ? -7 : 4 + (i % 2) * 1.5;
    if (distributing) {
      s.actor('levi_choir', -20, sand, z, -8, z, 'speak_joy',
        i === 0 ? label('Bnei Gershon', 'בני גרשון') : i === 2 ? label('Bnei Merari', 'בני מררי') : undefined);
      const cargo = (i < 2 ? curtainCargo : boardCargo)!.clone();
      s.put(cargo, x, sand, z, -east);
    } else {
      for (const side of sides) {
        // Offset leaders clear outside wagon wheels/yoke (half-width 2.21 amos) and forward of canopy hoops (front x - 2.76).
        // Stagger north/south X positions so adjacent 8-amah lanes keep >= 2.4 amos pairwise clearance throughout the march.
        const leaderX = x - (side > 0 ? 7.4 : 4.1);
        const leaderZ = z + side * (side > 0 ? 3.05 : 3.35);
        s.actor('pilgrim_biblical', leaderX, sand, leaderZ, -35, leaderZ, 'walk',
          i === 2 && side < 0 ? label('Twelve Nesi’im', 'שנים עשר הנשיאים') : undefined,
          [leaderX - travel, leaderZ], duration, undefined, 'civilian_mishkan');
      }
    }
    return new THREE.Vector3(z * AMAH, 0, (mishkan.courtyard.x1 - x) * AMAH);
  });
  const wheels = sides.flatMap(x => sides.map(z => new THREE.Vector3(x * 1.08, 0.48, z * 0.80)));
  const oxen = sides.map(x => new THREE.Vector3(x * 0.55, 0, 2.86));
  const parts: { mesh: THREE.InstancedMesh; local: THREE.Matrix4; offsets: THREE.Vector3[]; rolling: boolean; isOx: boolean }[] = [];
  for (const source of [frame, wheel, ox]) {
    source.updateMatrixWorld(true);
    const offsets = source === wheel ? wheels : source === ox ? oxen : [new THREE.Vector3()];
    source.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      const mesh = s.instances(o.geometry, o.material, teams.length * offsets.length);
      mesh.name = source === ox ? 'Yoked oxen' : source.name;
      convoy.add(mesh);
      parts.push({ mesh, local: o.matrixWorld, offsets, rolling: source === wheel, isOx: source === ox });
    });
  }
  const m = new THREE.Matrix4();
  const rotation = new THREE.Matrix4();
  const translation = new THREE.Matrix4();
  s.frames.push((_, time) => {
    const distance = travel * AMAH * Math.min(1, time / duration);
    const gait = travel > 0 && time < duration ? 0.025 * Math.abs(sin(time * 4.5)) : 0;
    rotation.makeRotationX(distance / 0.48);
    for (let i = 0; i < teams.length; i++) {
      const team = teams[i]!;
      translation.makeTranslation(team.x, 0, team.z + distance);
      for (const part of parts) {
        for (let j = 0; j < part.offsets.length; j++) {
          const off = part.offsets[j]!;
          m.makeTranslation(off.x, off.y + (part.isOx ? gait : 0), off.z);
          if (part.rolling) m.multiply(rotation);
          m.multiply(part.local).premultiply(translation);
          part.mesh.setMatrixAt(i * part.offsets.length + j, m);
        }
      }
    }
    for (const part of parts) part.mesh.instanceMatrix.needsUpdate = true;
  });
}

function nesiim(s: Stage, id: string) {
  if (id === 'nesiim_wagons' || id === 'nesiim_leviyim') {
    const receiving = id === 'nesiim_leviyim';
    wagonTeams(s, receiving);
    s.actor('pilgrim_biblical', -24.4, sand, 0, -10, 0, 'speak_joy', moshe, undefined, undefined, undefined, 'civilian_mishkan');
    if (receiving) {
      // Four Bnei Kehas carrying the techeiles-covered Aron on poles properly positioned on their inner shoulders (Bamidbar 4:6, 7:9).
      const kp = new Parts();
      const blue = s.surface(0x234b99), hem = s.surface(0x17366d);
      kp.box(blue, [0.74, 0.79, 1.22], [0, 0.32, 0]);
      for (const sign of sides) {
        const z = sign * aronPoleX;
        kp.add(s.m.gold, new THREE.CylinderGeometry(0.036, 0.036, 3.02, 16).rotateZ(east), 0, 0, z);
        kp.box(hem, [0.77, 0.045, 0.024], [0, -0.08, z]);
      }
      const covered = s.put(kp.finish(s, 'Techeiles-covered Aron carried by Bnei Kehas'), -12, sand + 1.48 / AMAH, -3.0);
      const kehasBearers: DetailedHumanRig[] = [];
      for (const sign of sides) {
        const z = -3.0 + sign * 1.62;
        for (const x of [-14.0, -10.0]) {
          const levi = s.actor('levi_choir', x, sand, z, -22, z, 'idle',
            sign < 0 && x === -14.0 ? label('Bnei Kehas', 'בני קהת') : undefined);
          const arm = sign > 0 ? levi.rightArm : levi.leftArm;
          const elbow = sign > 0 ? levi.rightForearm : levi.leftForearm;
          kehasBearers.push(levi);
          s.frames.push(() => { arm.rotation.set(-0.66, 0, 0); elbow.rotation.set(-2.24, 0, 0); });
        }
      }
      s.frames.push(() => { covered.position.y = (sand + 0.62 / AMAH) * AMAH + kehasBearers[0].torso.position.y; });
    }
    return;
  }
  const door = mishkan.tent.x1;
  const voice = id === 'nesiim_voice';
  if (voice) {
    s.replaceFixed('Mishkan', 'lights', 'bread', 'kohen_gadol_bigdei_zahav_incense_offering');
    // Voice radiates east from between the Cheruvim across the closed Paroches edge (Bamidbar 7:89; Rashi 7:89).
    buildCloudGlow(s, [-118.1, 4.2, 0], [0.75, 1.6, 1.4], 0xffdfab, 0.24);
    const mosheRig = s.actor('pilgrim_biblical', door - 5, 0.052, -0.9, mishkan.aron[0], 0, 'daven', moshe, undefined, undefined, undefined, 'civilian_mishkan');
    const cache = new Map<string, THREE.BufferGeometry>();
    s.safeClothTint(mosheRig, 0xe8d5b2, cache, 'recolor');
    return;
  }
  // nesiim_nachshon: staged east of the Bronze Altar ("before the Altar", Bamidbar 7:10-11), never west of the Kiyor.
  s.replaceFixed('Mishkan', 'blessing-1', 'blessing--1', 'wash-east', 'wash-south');
  const elderWoolDyes = [0xe8dcc2, 0xcab087, 0xbfa992, 0x9aa384, 0xd9c6a3, 0x8d979f, 0xd6bfa0, 0xaba28b] as const;
  const cache = new Map<string, THREE.BufferGeometry>();
  for (let i = 0; i < 11; i++) {
    const a = -1.05 + (2.1 * i) / 10;
    const x = -55 + 11.35 * cos(a);
    const z = 11.35 * sin(a);
    const prince = s.actor('pilgrim_biblical', x, sand, z, mx, 0, i % 3 === 0 ? 'daven' : 'idle', undefined, undefined, undefined, undefined, 'civilian_mishkan');
    if (i % 2 === 0) s.elder(prince, 'pilgrim_biblical', 'civilian_mishkan');
    s.safeClothTint(prince, elderWoolDyes[i % elderWoolDyes.length]!, cache, 'multiply');
  }
  const leader = s.actor('pilgrim_biblical', -45, sand, 0, mx, 0, 'tenufah',
    label('Nachshon ben Aminadav', 'נחשון בן עמינדב'), [-52.5, 0], 6.2, undefined, 'civilian_mishkan');
  s.frames.push(() => {
    leader.leftArm.rotation.z = 0.29;
    leader.rightArm.rotation.z = -0.29;
  });
  s.hold(leader, buildSilverBasinKafProp(s, true), 'left');
  s.hold(leader, buildSilverBasinKafProp(s, false));
  s.actor('kohen_white', -52.0, sand, -2.2, -52.5, 0, 'speak_joy'); // clear of the Bronze Altar (x <= -52.6 with its rim)
  s.put(s.host.buildStoryOx(), -47.5, sand, 4.2, -east);
}

function buildThreshingSledgeProp(s: Stage) {
  const p = new Parts();
  const stone = s.surface(0x544436);
  const straw = s.surface(0xd9a14e);
  const wheat = s.surface(0xffce72);
  for (const sign of sides) {
    for (let i = 0; i < 5; i++) {
      const z = sign * (1.46 + i * 0.18);
      p.box(s.m.wood, [1.92, 0.095, 0.17], [-1.72, 0.125, z]);
      for (let j = 0; j < 8; j++) p.add(stone, new THREE.ConeGeometry(0.049, 0.088, 5).rotateX(PI), -2.5 + j * 0.22, 0.044, z);
    }
    for (const x of [-2.36, -1.08]) p.box(s.m.wood, [0.115, 0.1, 0.92], [x, 0.22, sign * 1.82]);
    for (let j = 0; j < 4; j++) {
      const x = -0.36 + 0.51 * j;
      const z = sign * (1.97 + 0.17 * (j % 2));
      p.add(straw, new THREE.CylinderGeometry(0.092, 0.19, 0.47, 9), x, 0.235, z);
      p.add(straw, new THREE.CylinderGeometry(0.18, 0.092, 0.38, 9), x, 0.66, z);
      p.add(s.m.wood, new THREE.TorusGeometry(0.102, 0.022, 5, 10).rotateX(east), x, 0.47, z);
      for (let i = 0; i < 10; i++) {
        const a = i * 2.4;
        p.add(wheat, new THREE.SphereGeometry(0.037, 5, 4).scale(1, 3.5, 1).rotateZ(-0.23 * cos(a)),
          x + 0.15 * cos(a), 0.88 + 0.06 * sin(i), z + 0.15 * sin(a));
      }
    }
  }
  return p.finish(s, 'Threshing sledges and bound sheaves');
}

function buildUnhewnStoneAltarProp(s: Stage) {
  const p = new Parts();
  const rock = s.surface(0xbfa380);
  const coals = s.surface(0x352319);
  for (let layer = 0; layer < 4; layer++) {
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
      if (layer < 3 && i > 0 && i < 5 && j > 0 && j < 5) continue;
      const seed = i * 17 + 13 * j + layer;
      p.add(rock, new THREE.DodecahedronGeometry(1).rotateY(seed).scale(0.325 + 0.03 * sin(seed), 0.216, 0.33),
        (i - 2.5) * 0.495, layer * 0.32 + 0.19, (j - 2.5) * 0.495);
    }
  }
  p.box(coals, [2.45, 0.13, 2.45], [0, 1.33, 0]);
  for (let i = -3; i <= 3; i++) {
    p.box(s.m.wood, [1.98, 0.13, 0.14], [0, 1.46, i * 0.29]);
    p.box(s.m.wood, [0.14, 0.13, 1.9], [i * 0.29, 1.59, 0]);
  }
  return p.finish(s, 'Unhewn stones and pyre');
}

/** Radius (m) and height (m) of the Moriah summit lathe, so props can follow the slope. */
const summitProfile: [number, number][] = [
  [58, -28], [51, -21.6], [44, -15.8], [38, -10.8], [32, -6.8],
  [27, -3.9], [22, -1.75], [18, -0.68], [15, -0.18], [12.5, 0], [0, 0],
];

/** How far (m) the bare summit lies below the court datum at a point, given the summit centre in amos. */
function summitDrop(xAmos: number, zAmos: number, centreAmos: number) {
  const r = Math.hypot((xAmos - centreAmos) * AMAH, zAmos * AMAH);
  for (let i = 0; i < summitProfile.length - 1; i++) {
    const [rOuter, hOuter] = summitProfile[i]!;
    const [rInner, hInner] = summitProfile[i + 1]!;
    if (r >= rInner) return -lerp(hInner, hOuter, Math.min(1, (r - rInner) / (rOuter - rInner)));
  }
  return 0;
}

function buildSummit(s: Stage, centre: number = ax, threshing = true, hillName = 'Mount Moriah', clearRocksRadius = 0) {
  // With the temple hidden the Jerusalem terrain is several metres below the court datum.
  const hill = new Parts();
  const earth = s.surface(0xffffff);
  earth.vertexColors = true;
  const outcrop = s.surface(0xcbb494);
  const earthGeo = new THREE.LatheGeometry(
    summitProfile.map(([r, h]) => new THREE.Vector2(r, h)),
    32,
  );
  earthGeo.computeVertexNormals();
  const pos = earthGeo.getAttribute('position');
  const nrm = earthGeo.getAttribute('normal');
  const colors = new Float32Array(pos.count * 3);
  const ridgeColor = new THREE.Color(0xc5a77e);
  const midSlopeColor = new THREE.Color(0xb29166);
  const lowerSlopeColor = new THREE.Color(0x8d7a58);
  const shade = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    const tHeight = THREE.MathUtils.clamp(-vy / 28, 0, 1);
    const slopeTilt = THREE.MathUtils.clamp(1 - nrm.getY(i), 0, 1);
    if (tHeight < 0.35) shade.lerpColors(ridgeColor, midSlopeColor, tHeight / 0.35);
    else shade.lerpColors(midSlopeColor, lowerSlopeColor, (tHeight - 0.35) / 0.65);
    const organic = 1 + 0.032 * sin(vx * 0.17 + vz * 0.13) + 0.022 * cos(vx * 0.29 - vz * 0.23);
    const factor = organic * (1 - slopeTilt * 0.11);
    colors[i * 3] = Math.min(1, shade.r * factor);
    colors[i * 3 + 1] = Math.min(1, shade.g * factor);
    colors[i * 3 + 2] = Math.min(1, shade.b * factor);
  }
  earthGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  hill.add(earth, earthGeo);
  // Irregular organic Mount Moriah limestone ledges & scattered fieldstones (no uniform ring).
  for (let i = 0; i < 38; i++) {
    const a = i * 2.39996 + 0.55 * sin(i * 3.1);
    const radialBand = (i % 5 === 0) ? 14.2 : (i % 3 === 0) ? 11.8 : 9.9;
    const r = radialBand + 2.6 * sin(i * 1.9 + 0.7) + 1.1 * cos(i * 4.3);
    if (r < clearRocksRadius) continue;
    const sx = 0.55 + 0.75 * Math.abs(sin(i * 2.7));
    const sy = 0.16 + 0.28 * Math.abs(cos(i * 1.4 + 0.4));
    const sz = 0.65 + 0.68 * Math.abs(sin(i * 3.9 + 1.1));
    const slopeY = -Math.max(0, (r - 12.5) * 0.16) - 0.08;
    hill.add(outcrop, new THREE.DodecahedronGeometry(1).rotateY(i * 1.73).rotateX(0.18 * sin(i * 2.1)).scale(sx, sy, sz),
      r * cos(a), slopeY, r * sin(a));
  }
  // Low flat outer bedrock shelves blending the summit slope smoothly.
  for (let i = 0; i < 20; i++) {
    const r = 17 + (i % 4) * 3.6 + 2.2 * sin(i * 2.8);
    const a = i * 2.41 + 0.8 + 0.35 * cos(i * 1.6);
    const slopeY = -Math.max(0, (r - 13) * 0.18) - 0.12;
    hill.add(outcrop, new THREE.DodecahedronGeometry(1).rotateY(i * 1.15).scale(1.35 + 0.45 * sin(i * 2.2), 0.22 + 0.10 * Math.abs(cos(i * 1.7)), 0.85 + 0.4 * cos(i * 3.3)),
      r * cos(a), slopeY, r * sin(a));
  }
  s.put(hill.finish(s, hillName), centre, court, 0);
  if (!threshing) return;
  const chaff = s.instances(s.own(new THREE.BoxGeometry(0.064, 0.012, 0.011)), outcrop, 68);
  s.put(chaff, centre, court, 0);
  const m = new THREE.Matrix4();
  s.frames.push(t => {
    for (let i = 0; i < chaff.count; i++) {
      const u = (i / chaff.count + t * 0.16) % 1;
      chaff.setMatrixAt(i, m.makeRotationZ(4 * t + i).setPosition(16 * u - 8,
        0.08 + Math.abs(sin(8 * u + i)) * (0.25 + (i % 5) * 0.18), 6 * sin(i * 29) + u));
    }
    chaff.instanceMatrix.needsUpdate = true;
  });
}

function aravnahScenes(s: Stage, id: string) {
  if (id === 'aravnah_temple') {
    // Low bronze royal dais east of the Mizbeach Yesod (x <= 1), clear of Kohanim and Ezras Yisrael.
    const dais = new Parts();
    dais.box(s.m.bronze, [5 * AMAH, 1.0 * AMAH, 5 * AMAH], [0, 0.5 * AMAH, 0]);
    s.put(dais.finish(s, 'Bronze standing dais of King Shlomo'), 6, court, 0);
    s.actor('king_shlomo', 6, court + 1.0, 0, -60, 0, 'pray_arms_up', label('King Shlomo', 'שלמה המלך'));
    for (const side of sides) {
      s.actor('kohen_white', 3, court, -10 + 3 * side, -60, 0);
      // Ordinary Yisraelim stay inside Ezras Yisrael (x >= 14), clear of the Duchan (|z| >= 7.5).
      const elder = s.actor('pilgrim_biblical', 16.5, court, 3.5 * side, -60, 0);
      s.elder(elder, 'pilgrim_biblical');
    }
    const reveal = buildCloudGlow(s, [-42, 14, 0], [3.5, 7, 6], 0xffce7f, 0.115);
    s.frames.push((_, time) => reveal.scale.setScalar(1.42 - smoothstep(time, 0.6, 6)));
    return;
  }
  buildSummit(s, ax, id !== 'aravnah_fire');
  if (id === 'aravnah_fire') {
    const altar = s.put(buildUnhewnStoneAltarProp(s), ax, court, 0);
    // Low earthen bank on the south face (no steps, Shemos 20:23) and offering silhouette atop the pyre.
    const bank = new Parts();
    bank.add(s.surface(0xb4966e), new THREE.BoxGeometry(1.7, 1.15, 2.2).rotateX(-0.52), 0, 0.34, 2.02);
    bank.add(s.surface(0x4b2a1d), new THREE.SphereGeometry(0.45, 10, 6).scale(1.3, 0.55, 0.9), 0, 1.72, 0);
    altar.add(bank.finish(s, 'Earthen ramp and burnt offering'));
    buildFireColumn(s, [ax, 57, 0], [ax, court + 1.655 / AMAH, 0]);
    fallBeforeFire(s, s.actor('king_shlomo', ax + 7.5, court, 0, ax, 0, 'idle', david), 0);
    fallBeforeFire(s, s.actor('pilgrim_biblical', ax - 1, court, -8.5, ax, 0, 'idle', aravnah), 0.12);
    for (let i = 0; i < 10; i++) {
      const a = (i - 4.5) * 0.28;
      fallBeforeFire(s, s.actor('pilgrim_biblical', ax + 13 * cos(a), court, 13 * sin(a), ax, 0), 0.15 + 0.055 * i);
    }
    return;
  }
  const planks = new Parts();
  const cedar = s.surface(0x95653d);
  for (let i = -10; i <= 10; i++) {
    const length = Math.sqrt(4.1 ** 2 - (0.31 * i) ** 2) * 2;
    planks.box(i % 3 ? cedar : s.m.wood, [length, 0.09, 0.305], [0, 0.045, i * 0.31]);
  }
  s.put(planks.finish(s, 'Timber threshing floor'), ax, court, 0);
  const platform = court + 0.09 / AMAH;
  s.put(buildThreshingSledgeProp(s), ax, platform, 0);
  // Wooden ox-yoke (ol) and hemp harness traces linking the yoked oxen to the threshing sledges (Shmuel II 24:22).
  const harness = new Parts();
  const hemp = s.surface(0xb38d52);
  harness.box(s.m.wood, [0.11, 0.12, 1.9], [-4.72, 1.18, 0]);
  for (const sign of sides) {
    harness.add(s.m.wood, new THREE.TorusGeometry(0.18, 0.03, 6, 12).rotateY(east), -4.72, 1.0, sign * 0.744);
    harness.add(hemp, new THREE.BoxGeometry(2.6, 0.035, 0.035).rotateY(sign * 0.38), -3.55, 0.72, sign * 1.24);
  }
  s.put(harness.finish(s, 'Ox-yoke and harness traces'), ax, court, 0);
  // Safe cloth-only Biblical wool/linen tunic dye tints (never tinting skin, beard, hair, or eyes).
  const attendantDyes = [0xd8cbb2, 0xc4ceb4, 0xdfcda4, 0xbec7d4, 0xdec2ad, 0xcfc4ae] as const;
  const tintCache = new Map<string, THREE.BufferGeometry>();
  for (const sign of sides) {
    s.put(s.host.buildStoryOx({ gildedHorns: false, garland: false }), ax - 10.6, court, sign * 1.55, -east);
    const poses: readonly Pose[] = ['daven', 'idle', 'daven'];
    for (let i = 0; i < 3; i++) {
      const idx = i + (sign > 0 ? 3 : 0);
      const axOff = ax + 9.4 + i * 1.35 + (sign > 0 ? 0.95 : -0.25) + 0.4 * sin(idx * 2.1);
      const azOff = sign * (2.85 + i * 2.55 + 0.45 * cos(idx * 1.7));
      const elder = s.actor('pilgrim_biblical', axOff, court, azOff, ax, 0, poses[i]!);
      s.elder(elder, 'pilgrim_biblical');
      s.safeClothTint(elder, attendantDyes[idx % attendantDyes.length]!, tintCache);
      // Stagger each attendant's upright posture & gentle sway/prayer rhythm without steep backward/rigid tilting.
      const isDaven = poses[i] === 'daven';
      const baseBow = isDaven ? 0.05 + (idx % 3) * 0.025 : 0.02;
      const freq = 1.5 + (idx % 4) * 0.30;
      const phase = idx * 1.37;
      s.frames.push((elapsed) => {
        const wave = sin(elapsed * freq + phase);
        elder.torso.rotation.x = baseBow + (isDaven ? 0.032 : 0.012) * wave;
        elder.head.rotation.x = (isDaven ? 0.06 : 0.02) + 0.025 * sin(elapsed * freq + phase + 0.5);
        elder.rightArm.rotation.x = -0.18 - 0.08 * (idx % 2) + 0.03 * wave;
        elder.rightForearm.rotation.x = -0.28 + 0.04 * wave;
        elder.leftArm.rotation.x = -0.16 - 0.08 * ((idx + 1) % 2) - 0.025 * wave;
        elder.leftForearm.rotation.x = -0.24 - 0.03 * wave;
      });
    }
  }
  const purchase = id === 'aravnah_purchase';
  const separation = purchase ? 1.075 : 3;
  const king = s.actor('king_shlomo', ax + separation, platform, 0, ax - 4, 0, 'speak_joy', david);
  const owner = s.actor('pilgrim_biblical', ax - separation, platform, 0, ax + 4, 0, 'idle', aravnah);
  if (!purchase) {
    s.frames.push((_, time) => {
      const bow = smoothstep(time, 0, 2.2) * (1 - 0.65 * smoothstep(time, 6.5, 9.5));
      applyProstrationPose(owner, bow);
    });
    return;
  }
  const p = new Parts();
  const leather = s.surface(0x6e4a2e);
  p.turn(leather, [[0, -0.2], [0.105, -0.18], [0.13, -0.094], [0.05, 0], [0.084, 0.048]]);
  p.add(s.m.gold, new THREE.TorusGeometry(0.055, 0.012, 6, 14).rotateX(east));
  // Weighed silver/gold bullion bars & rings (period-appropriate prior to minted coinage).
  for (let i = 0; i < 4; i++) p.add(i % 2 ? s.m.gold : s.m.silver,
    new THREE.TorusGeometry(0.026, 0.008, 6, 10).rotateX(east + i * 0.3), 0.038 * cos(i * 1.57), 0.044, 0.038 * sin(i * 1.57));
  p.box(s.m.silver, [0.055, 0.016, 0.024], [0, 0.05, 0], 0.4);
  const pouch = p.finish(s, 'Leather shekel pouch with bullion');
  s.frames.push((_, time) => {
    const reach = smoothstep(time, 1, 4) - smoothstep(time, 5, 8);
    king.rightArm.rotation.x = owner.leftArm.rotation.x = -0.46 - 0.58 * reach;
    king.rightForearm.rotation.x = owner.leftForearm.rotation.x = -1.07;
    const palm = time < 4.5 ? give : take;
    if (pouch.parent !== palm) palm.add(pouch);
  });
  const give = s.hold(king, pouch);
  const take = s.hold(owner, new THREE.Group(), 'left');
}

function torch(s: Stage, x: number, y: number, z: number) {
  const p = new Parts();
  p.turn(s.m.bronze, [[0, 0], [0.24, 0], [0.07, 0.19], [0.05, 1.49], [0.24, 1.68], [0.25, 1.74], [0, 1.74]]);
  const stand = s.put(p.finish(s, 'Torch stand'), x, y, z);
  const flame = new THREE.Mesh(s.own(new THREE.ConeGeometry(0.16, 0.52, 9).translate(0, 1.98, 0)), s.m.fireCore);
  stand.add(flame);
  buildCloudGlow(s, [x, y + 1.94 / AMAH, z], [0.65, 0.82, 0.65], 0xff9230, 0.15);
  s.frames.push(t => {
    flame.rotation.z = sin(9 * t + x) * 0.025;
    flame.scale.x = 1 + 0.25 * sin(14 * t + z);
  });
}

function buildScroll(s: Stage, turned = false, blank = false) {
  const p = new Parts();
  const parchment = s.surface(0xf4deb1);
  for (const x of [0, 0.32]) {
    p.add(s.m.wood, new THREE.CylinderGeometry(0.022, 0.022, 0.62, 10), x, 0.2);
    if (turned) for (const y of [-0.11, 0.51]) {
      p.turn(s.m.gold, [[0, -0.03], [0.031, -0.022], [0.038, 0], [0.031, 0.022], [0, 0.03]], x, y);
    }
    p.add(parchment, new THREE.CylinderGeometry(0.055, 0.055, 0.39, 14), x, 0.2);
    for (const y of [-0.015, 0.415]) p.add(s.m.gold, new THREE.CylinderGeometry(0.074, 0.074, 0.025, 14), x, y);
  }
  p.box(parchment, [0.32, 0.39, 0.009], [0.16, 0.20, 0.035]);
  if (!blank) {
    for (let i = 0; i < 17; i++) for (const x of [0.111, 0.209]) {
      p.box(s.m.wood, [0.073 + sin(i) * 0.014, 0.005, 0.002], [x, 0.06 + i * 0.017, 0.04]);
    }
  }
  return p.finish(s, 'Sefer Torah');
}

function buildRelics(s: Stage) {
  const p = new Parts();
  p.turn(s.m.gold, [[0, 0], [0.11, 0], [0.15, 0.24], [0.115, 0.36], [0.13, 0.39], [0.045, 0.45], [0, 0.47]], 0, 0, 1.4);
  // Tzlachis Shemen HaMishchah rendered in gold matching keilimInspector.ts.
  p.turn(s.m.gold, [[0, 0], [0.07, 0], [0.105, 0.13], [0.04, 0.24], [0.035, 0.34], [0, 0.34]], 0.44, 0, 1.42);
  p.add(s.m.gold, new THREE.SphereGeometry(0.043, 10, 6), 0.44, 0.35, 1.42);
  // Mateh Aharon aligned north–south matching dimensions.ts.
  p.add(s.m.wood, new THREE.CylinderGeometry(0.024, 0.033, 1.64, 9).rotateX(east), 0, 0.033, -1.4);
  for (let i = 0; i < 5; i++) {
    const z = -2.08 + i * 0.3;
    p.add(s.m.wood, new THREE.CylinderGeometry(0.009, 0.015, 0.15, 6).rotateX(0.68), 0, 0.08, z);
    for (let j = 0; j < 5; j++) {
      const a = j * 2 * PI / 5;
      p.add(s.m.saltCrystal, new THREE.SphereGeometry(0.025, 6, 4), cos(a) * 0.031, 0.139, z + 0.046 + sin(a) * 0.031);
    }
    p.add(s.m.gold, new THREE.SphereGeometry(0.016, 6, 4), 0, 0.15, z + 0.046);
  }
  return p.finish(s, 'Manna, oil and blossoming staff');
}

// Stone-framed subterranean crypt cutaway east of Shlomo's ten-amah Olivewood Cheruvim (at x = -126).
const stairStart = sx + 8;
const steps = 12;
const tread = 0.80;
const rise = 0.24;
function stepAt(x: number) {
  return Math.max(0, Math.min(steps - 1, Math.floor((stairStart - x) / tread)));
}
function stepTop(i: number) {
  return devir + (steps - i) * rise;
}

function makeBlendedMasonryTexture(s: Stage, baseHex: string, lightHex: string, mortarHex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, size, size);
  const rows = 6;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 32;
    const cols = 4;
    const colW = size / cols;
    for (let c = -1; c <= cols; c++) {
      const jitter = Math.sin(r * 17.3 + c * 31.1) * 0.5 + 0.5;
      ctx.fillStyle = jitter > 0.52 ? lightHex : baseHex;
      ctx.fillRect(c * colW + off + 2, r * rowH + 2, colW - 4, rowH - 4);
      ctx.fillStyle = `rgba(255,244,218,${(0.08 + jitter * 0.10).toFixed(3)})`;
      ctx.fillRect(c * colW + off + 3, r * rowH + 3, colW - 6, 3);
      ctx.fillStyle = 'rgba(62,46,28,0.16)';
      ctx.fillRect(c * colW + off + 3, r * rowH + rowH - 5, colW - 6, 3);
    }
  }
  const tex = s.own(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function applyHatchBoxUvs(geo: THREE.BufferGeometry, tileMeters = 1.6): void {
  const pos = geo.getAttribute('position');
  const nrm = geo.getAttribute('normal');
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i)), nz = Math.abs(nrm.getZ(i));
    if (ny >= nx && ny >= nz) { uvs[i * 2] = x / tileMeters; uvs[i * 2 + 1] = z / tileMeters; }
    else if (nx >= nz) { uvs[i * 2] = z / tileMeters; uvs[i * 2 + 1] = y / tileMeters; }
    else { uvs[i * 2] = x / tileMeters; uvs[i * 2 + 1] = y / tileMeters; }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function buildSubterraneanHatchProp(s: Stage) {
  const p = new Parts();
  const masonryTex = makeBlendedMasonryTexture(s, '#b99f78', '#d2bc96', '#7d6649');
  const stone = s.surface(0x9b8361);
  const trim = s.surface(0xcbb28b);
  if (masonryTex) {
    stone.map = masonryTex;
    trim.map = masonryTex;
    stone.roughness = 0.86;
    trim.roughness = 0.78;
  }
  const pit = s.surface(0x1b140f);
  const fullLen = steps * tread * AMAH;
  // Dark subterranean shaft apron & stepped warm limestone masonry curb blending flush into the Devir floor.
  p.box(pit, [fullLen + 0.18, 0.035, 2.52], [-fullLen / 2, 0.018, 0]);
  p.box(trim, [0.50, 0.16, 3.62], [0.25, 0.08, 0]);
  p.box(trim, [0.36, 0.24, 3.38], [0.18, 0.12, 0]);
  for (const sign of sides) {
    p.box(stone, [fullLen + 0.78, 0.10, 0.48], [-fullLen / 2 + 0.08, 0.05, sign * 1.56]);
    p.box(trim, [fullLen + 0.56, 0.22, 0.34], [-fullLen / 2 + 0.06, 0.11, sign * 1.48]);
  }
  // Open hinged carved stone floor-hatch lid pivoted straight on the northern curb hinges.
  for (const rx of [-1.72, -0.38]) {
    p.box(s.m.bronze, [0.09, 0.06, 0.22], [rx, 0.22, -1.36]);
  }
  const hatch = p.finish(s, 'Matmoniyos stair cutaway');
  const lidParts = new Parts();
  lidParts.box(stone, [1.95, 0.14, 1.55], [0, 0, -0.775]);
  lidParts.box(trim, [2.04, 0.05, 1.64], [0, 0.07, -0.775]);
  for (const rx of [-0.67, 0.67]) {
    lidParts.add(s.m.bronze, new THREE.TorusGeometry(0.065, 0.016, 6, 12).rotateX(east), rx, 0.11, -0.775);
  }
  const lid = lidParts.finish(s, 'Hinged stone hatch lid');
  lid.position.set(-1.05, 0.22, -1.36);
  lid.rotation.x = -PI * 0.44;
  hatch.add(lid);
  if (masonryTex) {
    hatch.traverse((child) => {
      if (child instanceof THREE.Mesh && (child.material === stone || child.material === trim)) {
        applyHatchBoxUvs(child.geometry, 1.5);
      }
    });
  }
  return hatch;
}

function carryAron(s: Stage, descending: boolean) {
  // Hide only the fixed exhibits represented by the moving cast. The era owns
  // their resources. Restore their previous visibility on every stage clear.
  s.replaceFixed(
    'Bayis Rishon',
    'copy: Aron HaBris',
    'copy: Aron poles',
    'copy: Tzintzenes HaMan',
    ...(descending ? ['copy: Kodesh HaKodashim: even_hashtiyah'] : []),
  );
  if (descending) {
    s.put(buildSubterraneanHatchProp(s), stairStart, devir, 0);
    const tx = stairStart - 8.4 * tread;
    for (const sign of sides) torch(s, tx, stepTop(stepAt(tx)) + 0.19 / AMAH, sign * 1.35 / AMAH);
  } else {
    s.put(buildRelics(s), sx, devir, 0);
    buildCloudGlow(s, [sx, devir + 2.5, 0], [1.62, 1.35, 1.62], 0xffc153, 0.045);
  }

  // buildStoryAron's poles run along local Z at x=±aronPoleX (1.32 amos from the middle, as ARON.poles), y=1.12 metres.
  const load = s.put(new THREE.Group(), sx, devir, 0);
  const aron = s.host.buildStoryAron();
  aron.position.y = -1.12;
  aron.rotation.y = -east;
  load.add(aron);
  const bearers = sides.flatMap(direction => sides.map(side => {
    const rig = s.actor('kohen_white', sx, devir, 0, sx - 1, 0, 'idle');
    const arm = side > 0 ? rig.rightArm : rig.leftArm;
    const forearm = side > 0 ? rig.rightForearm : rig.leftForearm;
    const palm = new THREE.Object3D();
    palm.position.set(0, -0.317, 0.015);
    forearm.add(palm);
    return { direction, side, rig, arm, forearm, palm, pos: new THREE.Vector3() };
  }));
  s.frames.push((_, time) => {
    const u = descending ? smoothstep(time, 0.35, 10.8) : smoothstep(time, 1, 5.4);
    const lift = descending ? 1 : u;
    const center = descending ? stairStart - (3.6 + 4.2 * u) * tread : sx + 0.9;
    for (const { direction, side, rig, arm, forearm, palm, pos } of bearers) {
      const x = center + direction * 2.15 * tread;
      const stairS = THREE.MathUtils.clamp((stairStart - x) / tread, 0, steps);
      const floor = descending ? devir + (steps - stairS) * rise : devir;
      // Keep clean pole clearance beside the inner shoulder so the forearm grips beneath the pole without clipping.
      rig.root.position.set(x * AMAH, floor * AMAH, side * (aronPoleX + Math.abs(arm.position.x) + 0.055));
      // Crouch until the bottom rests flush on Even HaShtiyah (devir + 3/24 amah), lifting toward shoulder height.
      const crouch = 0.244;
      rig.torso.position.y = lerp(crouch, 0.82, lift);
      arm.rotation.x = lerp(-0.38, -0.82, lift);
      arm.rotation.z = -side * 0.14;
      forearm.rotation.x = lerp(-0.84, -1.65, lift);
      const offArm = side > 0 ? rig.leftArm : rig.rightArm;
      const offForearm = side > 0 ? rig.leftForearm : rig.rightForearm;
      offArm.rotation.x = -0.18 * lift;
      offForearm.rotation.x = -0.25 * lift;
      const stride = descending ? 0.26 * sin(u * 6 * PI) : -0.9 * (1 - lift);
      rig.leftLeg.rotation.x = stride;
      rig.rightLeg.rotation.x = descending ? -stride : stride;
      palm.getWorldPosition(pos);
      s.host.stageGroup.worldToLocal(pos);
    }
    const front = bearers[0]!.pos.lerp(bearers[1]!.pos, 0.5);
    const rear = bearers[2]!.pos.lerp(bearers[3]!.pos, 0.5);
    load.position.lerpVectors(front, rear, 0.5);
    load.rotation.z = Math.atan2(rear.y - front.y, rear.x - front.x);
  });
}

function yoshiyahu(s: Stage, id: string) {
  if (id === 'yoshiyahu_decree') {
    // King and Levi'im stand on the open floor of Ezras Yisrael, between the two wings of the Duchan.
    const king = s.actor('king_shlomo', 15.4, court, 0, 24, 0, 'speak_joy', label('King Yoshiyahu', 'יאשיהו המלך'));
    const scroll = buildScroll(s);
    scroll.position.x = 0.30;
    scroll.rotation.x = 0.52;
    scroll.rotation.y = PI;
    s.hold(king, scroll);
    for (const sign of sides) {
      torch(s, 14.6, court, sign * 4);
      for (let i = 0; i < 6; i++) s.actor('levi_choir', 20.2 + (i % 2) * 2, court, sign * (0.9 + i * 1.18), 15.4, 0, 'idle');
    }
  } else if (id === 'yoshiyahu_stone') {
    const priest = s.actor('kohen_white', sx + 3.45, stoneFloor, 1.2, sx, 0, 'daven', label('Kohen Gadol', 'כהן גדול'));
    s.elder(priest, 'kohen_white');
    const pan = firepan(s, true, true);
    s.hold(priest, pan, 'right');
    const ketores = s.own(createVolumePlume({
      mode: 'ketores_cloud', name: 'Yom Kippur Ketores plume', base: [0, 0.25, 0],
      size: [1.6, 2.8, 1.6], colorA: 0xfff3dc, colorB: 0xd4be92, glow: 0xffd27a, density: 2.0, rise: 0.16,
    }));
    const plume = s.put(ketores.mesh, ezra.stone[0], ezra.stone[1], ezra.stone[2]);
    // The standing robe is rigidly bound to the torso down to its hem.
    // Blend the skirt into both stationary hip bones, whose opposite X offsets
    // cancel. Only this actor's copy bends at the waist.
    for (const mesh of priest.root.children) {
      if (!(mesh instanceof THREE.SkinnedMesh)) continue;
      const geo = mesh.geometry = s.own(mesh.geometry.clone());
      const { position, skinIndex, skinWeight } = geo.attributes;
      const bones: readonly THREE.Object3D[] = mesh.skeleton.bones;
      const torso = bones.indexOf(priest.torso);
      const left = bones.indexOf(priest.leftLeg);
      const right = bones.indexOf(priest.rightLeg);
      for (let i = 0; i < position.count; i++) {
        if (skinIndex.getX(i) !== torso) continue;
        const bend = smoothstep(position.getY(i), -0.12, 0.16);
        skinIndex.setXYZ(i, torso, left, right);
        skinWeight.setXYZ(i, bend, (1 - bend) / 2, (1 - bend) / 2);
      }
    }
    // Soften and feather the contact shadow disc so it blends gently onto the bright golden Kodesh HaKodashim floor.
    for (const child of priest.root.children) {
      if (!(child instanceof THREE.Mesh) || child instanceof THREE.SkinnedMesh) continue;
      if (!(child.geometry instanceof THREE.CircleGeometry)) continue;
      let softTex: THREE.CanvasTexture | undefined;
      if (typeof document !== 'undefined') {
        const size = 64;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
          grad.addColorStop(0, 'rgba(59, 42, 18, 0.85)');
          grad.addColorStop(0.55, 'rgba(59, 42, 18, 0.35)');
          grad.addColorStop(1, 'rgba(59, 42, 18, 0.0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, size, size);
          softTex = s.own(new THREE.CanvasTexture(canvas));
        }
      }
      child.material = s.own(new THREE.MeshBasicMaterial({
        map: softTex ?? null,
        color: softTex ? 0xffffff : 0x3b2a12,
        transparent: true,
        opacity: softTex ? 0.22 : 0.11,
        depthWrite: false,
      }));
    }
    buildCloudGlow(s, ezra.stone, [0.86, 0.34, 1.12], 0xffdf99, 0.08);
    s.frames.push((t, time) => {
      priest.torso.rotation.x = 0.12 + 0.92 * smoothstep(time, 1.5, 6);
      priest.head.rotation.x = 0.21;
      plume.visible = time >= 3.2;
      ketores.update(t);
    });
  } else carryAron(s, id === 'yoshiyahu_descent');
}

/** Silver chatzotzrah (Kohanim), bronze cymbal, and (First Temple) kinnor & nevel (Levi'im). */
function musicProps(s: Stage, firstTemple = false, festival = false) {
  const horn = new Parts();
  horn.turn(s.m.silver, [[0, -0.33], [0.029, -0.33], [0.019, -0.28], [0.024, 0.32],
    [0.042, 0.47], [0.078, 0.58], [0.072, 0.585], [0.028, 0.47], [0, 0.33]]);
  const trumpet = horn.finish(s, 'Silver chatzotzrah');
  const disc = new Parts();
  disc.turn(s.m.bronze, [[0, -0.02], [0.051, -0.016], [0.09, 0.02], [0.19, 0.031],
    [0.19, 0.037], [0.09, 0.028], [0.051, -0.008], [0, -0.012]]);
  const cymbal = disc.finish(s, 'Bronze cymbal');
  const harp = new Parts();
  const nevelParts = new Parts();
  if (firstTemple) {
    const body = festival ? s.m.gold : s.m.wood;
    harp.box(body, [0.31, 0.15, 0.075], [0, 0.04, 0.14]);
    harp.box(body, [0.39, 0.034, 0.035], [0, 0.4, 0.14]);
    for (const sign of sides)
      harp.add(body, new THREE.BoxGeometry(0.033, 0.32, 0.036).rotateZ(-sign * 0.13), sign * 0.15, 0.245, 0.14);
    for (let i = -3; i <= 3; i++) harp.box(s.m.gold, [0.004, 0.37, 0.004], [i * 0.032, 0.215, 0.18]);
    harp.add(s.m.gold, new THREE.TorusGeometry(0.036, 0.005, 6, 14), 0, 0.042, 0.18);
    // Rounded-belly nevel (distinct from rectangular kinnor soundbox).
    nevelParts.add(body, new THREE.SphereGeometry(0.16, 12, 10).scale(1.15, 0.85, 0.45), 0, 0.12, 0.14);
    nevelParts.box(body, [0.44, 0.035, 0.035], [0, 0.56, 0.14]);
    for (const sign of sides)
      nevelParts.add(body, new THREE.BoxGeometry(0.032, 0.42, 0.034).rotateZ(-sign * 0.22), sign * 0.18, 0.36, 0.14);
    for (let i = -5; i <= 5; i++) nevelParts.box(s.m.gold, [0.003, 0.44, 0.003], [i * 0.025, 0.34, 0.18]);
  }
  const kinnor = harp.finish(s, 'Seven-string kinnor');
  const nevel = nevelParts.finish(s, 'Twelve-string nevel');
  return { trumpet, cymbal, kinnor, nevel };
}

/** Stand a harp upright on the left palm: `play_harp` points that forearm straight ahead (1.5 rad from hanging). */
function standHarp(player: DetailedHumanRig, harp: THREE.Object3D) {
  harp.rotation.x = 1.5;
  harp.position.set(-0.1, 0.14, 0.03);
  player.leftHandHold.add(harp);
}

/** Put a silver trumpet in a Kohen's hands and aim its mouthpiece at his lips every frame. */
function raiseTrumpet(s: Stage, priest: DetailedHumanRig, trumpet: THREE.Object3D) {
  const instrument = trumpet.clone();
  const grip = s.hold(priest, instrument);
  const mouth = new THREE.Vector3();
  const forward = new THREE.Vector3(0, 1, 0);
  s.frames.push(() => {
    // Aim the mouthpiece from the grasp back to the lips.
    mouth.set(0, 0.034, 0.109);
    grip.worldToLocal(priest.head.localToWorld(mouth));
    instrument.scale.y = mouth.length() / 0.33;
    instrument.quaternion.setFromUnitVectors(forward, mouth.normalize().negate());
  });
}

/** Bronze cymbals clashed together in both of a Levi's hands (no rim interpenetration). */
function clashCymbals(s: Stage, levi: DetailedHumanRig, cymbal: THREE.Object3D, phase: number) {
  s.frames.push(t => {
    const close = 0.5 + 0.5 * cos(5.4 * t + phase);
    levi.leftArm.rotation.x = levi.rightArm.rotation.x = -0.73;
    levi.leftForearm.rotation.x = levi.rightForearm.rotation.x = -0.84;
    levi.leftForearm.rotation.z = -0.29 * close;
    levi.rightForearm.rotation.z = 0.29 * close;
  });
  for (const hand of sides) {
    const plate = cymbal.clone();
    plate.rotation.z = hand * east;
    s.hold(levi, plate, hand > 0 ? 'left' : 'right');
  }
}

function musicians(s: Stage, firstTemple = false, festival = false) {
  const { trumpet, cymbal, kinnor, nevel } = musicProps(s, firstTemple, festival);
  if (firstTemple) {
    // Halachically compliant First Temple placement:
    // Kohanim blow silver chatzotzros at the Ezras Kohanim edge (x = 13); Levi'im stand on the Duchan (x = 19.9, y = 1.53).
    for (const sign of sides) {
      for (let i = 0; i < 3; i++) {
        const tz = sign * (1.8 + i * 2.6);
        const priest = s.actor('kohen_white', 13, court, tz, 24, 0, 'blow_trumpet');
        raiseTrumpet(s, priest, trumpet);
      }
      const duchanZ = [9.2, 12.3, 15.4, 18.5] as const;
      for (let i = 0; i < duchanZ.length; i++) {
        const lz = sign * duchanZ[i]!;
        if (i === 0 || i === 2) {
          const player = s.actor('levi_choir', 19.9, 1.53, lz, -13, 0, 'play_harp');
          standHarp(player, (festival && i === 2 ? nevel : kinnor).clone());
        } else {
          const levi = s.actor('levi_choir', 19.9, 1.53, lz, -13, 0, 'idle');
          clashCymbals(s, levi, cymbal, i * 0.22);
        }
      }
    }
    return;
  }
  // Ezra / Bayis Sheni: Kohanim at Ezras Kohanim edge (x = 6.4); Levi'im on the flat top Duchan slab (x = 10.75).
  for (const sign of sides) {
    for (let i = 0; i < 3; i++) {
      const z = sign * (1.8 + i * 2.8);
      const priest = s.actor('kohen_white', 6.4, kohanim, z, 24, 0, 'blow_trumpet');
      raiseTrumpet(s, priest, trumpet);
      const levi = s.actor('levi_choir', 10.75, kohanim, z, 24, 0, 'idle');
      clashCymbals(s, levi, cymbal, i * 0.18);
    }
  }
}

/** A dressed stone carried against the chest in both arms. The arms are set after the base pose, so walkers do not swing them. */
function carryStone(s: Stage, rig: DetailedHumanRig, mat: Surface, size: XYZ = [0.4, 0.22, 0.26]) {
  const stone = new THREE.Mesh(s.own(new THREE.BoxGeometry(...size)), mat);
  stone.name = 'Dressed stone in both arms';
  stone.position.set(0, 0.12, 0.35);
  rig.torso.add(stone);
  s.frames.push(() => {
    rig.torso.rotation.x = 0.06;
    rig.leftArm.rotation.set(-0.5, 0, 0.06);
    rig.rightArm.rotation.set(-0.5, 0, -0.06);
    rig.leftForearm.rotation.set(-1.02, 0, 0);
    rig.rightForearm.rotation.set(-1.02, 0, 0);
  });
}

function ezraFoundation(s: Stage, id: string) {
  const [x] = ezra.altar;
  const tintCache = new Map<string, THREE.BufferGeometry>();
  const dyes = [0xd8cbb2, 0xc4ceb4, 0xdfcda4, 0xbec7d4, 0xdec2ad, 0xcfc4ae] as const;
  // Suppress all overlapping static Ezra musicians/officers; hide Sanctuary figures before the House exists.
  s.replaceFixed(
    'Bayis Sheni before Herod',
    'silver-1', 'silver--1', 'entry-1', 'entry--1',
    'music-1-0', 'music-1-1', 'music-1-2', 'music-1-3',
    'music--1-0', 'music--1-1', 'music--1-2', 'music--1-3',
    ...(id !== 'ezra_chaggai' ? ['blessing-1', 'blessing--1', 'kohen_gadol_bigdei_zahav_incense_offering'] : []),
  );
  if (id === 'ezra_altar') {
    // Zerubavel (Davidic/non-Kohen) stands in Ezras Yisrael (x >= 14); Yehoshua HaKohen Gadol in Ezras Kohanim.
    s.actor('pilgrim_herodian', 14.6, yisrael, -2.5, x, 0, 'speak_joy', label('Zerubavel', 'זרובבל'), undefined, undefined, undefined, 'civilian_ezra');
    s.actor('kohen_gadol_zahav', 7.2, kohanim, 1.6, x, 0, 'pray_arms_up', label('Yehoshua ben Yehotzadak', 'יהושע בן יהוצדק'));
    // Ezra 3:2: Yeshua "and his brothers the Kohanim" and Zerubavel "and his brothers" build together.
    // The Kohanim bring whole, uncut stones to the Mizbeach; Zerubavel's brothers stay behind him in Ezras Yisrael.
    const wholeStone = s.surface(0xcdbb98);
    for (const sign of sides) {
      const first = s.actor('kohen_white', 11.2, kohanim, sign * 9.2, x, sign * 5, 'walk',
        sign > 0 ? label('His Brothers the Kohanim', 'אחיו הכהנים') : undefined, [5.4, sign * 6.6], 8);
      carryStone(s, first, wholeStone);
      const second = s.actor('kohen_white', 11.0, kohanim, sign * 13.4, x, sign * 8, 'walk', undefined, [6.6, sign * 10.2], 9.5);
      carryStone(s, second, wholeStone, [0.36, 0.26, 0.24]);
    }
    for (const [i, [bx, bz]] of ([[16.4, -5.4], [17.2, -1.0], [15.4, 3.4], [17.6, 5.6]] as const).entries()) {
      const brother = s.actor('pilgrim_herodian', bx, yisrael, bz, x, 0, i % 2 ? 'pray_arms_up' : 'idle',
        undefined, undefined, undefined, undefined, 'civilian_ezra');
      s.safeClothTint(brother, dyes[(i + 1) % dyes.length]!, tintCache);
    }
    return;
  }
  if (id === 'ezra_trumpets') {
    // Flush limestone foundation blocks (zero protruding bare timber inside the Azarah).
    const blocks = new Parts();
    const limestone = s.surface(0xd1b88f);
    const ashlar = s.surface(0xb69f80);
    for (let i = -3; i <= 3; i++) {
      blocks.box(i % 2 ? limestone : ashlar, [1.2, 0.42, 1.3], [0, 0.21, i * 1.36]);
    }
    s.put(blocks.finish(s, 'Dressed limestone foundation stones'), -46, kohanim, 0);
    musicians(s);
    return;
  }
  if (id === 'ezra_chaggai') {
    // Chaggai HaNavi stands in Ezras Yisrael facing SE toward the crowd & camera while gesturing back at the House.
    const prophet = s.actor('pilgrim_herodian', 14.6, yisrael, -2.5, 19, 4, 'speak_joy', label('Chaggai HaNavi', 'חגי הנביא'), undefined, undefined, undefined, 'civilian_ezra');
    s.elder(prophet, 'pilgrim_herodian', 'civilian_ezra');
    const shafts = s.instances(s.own(new THREE.CylinderGeometry(0.58, 1.95, 1, 12, 1, true)), s.glow(0xffbe57, 0.105), 5);
    s.put(shafts, ezra.heichalEast + 0.8, ezra.levels.ulam + 0.05, 0);
    const scale = new THREE.Vector3();
    const h = (ezra.house.height - 6) * AMAH;
    const m = new THREE.Matrix4();
    s.frames.push((t, time) => {
      prophet.rightArm.rotation.x = -0.62 - 1.55 * smoothstep(time, 0.7, 3.2);
      prophet.rightForearm.rotation.x = -0.16;
      prophet.head.rotation.y = 0.22 * sin(t * 0.7);
      for (let i = 0; i < shafts.count; i++) {
        const r = 0.67 + 0.26 * sin(t + i);
        shafts.setMatrixAt(i, m.makeRotationZ(-0.34).scale(scale.set(r, h, r)).setPosition(5.7, h / 2, (i - 2) * 5.2));
      }
      shafts.instanceMatrix.needsUpdate = true;
    });
  }
  const split = id === 'ezra_tears_joy';
  for (const sign of sides) {
    for (let i = 0; i < 8; i++) {
      const elder = split && sign < 0;
      const rowX = (split ? 18 : 16.5) + (i % 2) * 3.3;
      const rowZ = sign * (1.4 + i * 2.45);
      // Clear line of sight to Chaggai at t=0 in ezra_chaggai.
      if (id === 'ezra_chaggai' && Math.abs(rowZ) < 2.2 && rowX > 17) continue;
      const person = s.actor('pilgrim_herodian', rowX, yisrael, rowZ,
        -47, -4, elder ? 'weep' : split ? 'cheer' : 'daven',
        split && i === 2
          ? (elder ? label('Weeping Elders', 'הזקנים הבוכים') : label('Joyful People', 'העם המריע'))
          : undefined,
        undefined, undefined, undefined, 'civilian_ezra');
      s.safeClothTint(person, dyes[(i + (sign > 0 ? 3 : 0)) % dyes.length]!, tintCache);
      if (elder) {
        s.frames.push(t => {
          const sob = sin(3.7 * t + i);
          person.torso.rotation.x = 0.24 + 0.055 * sob;
          person.head.rotation.x = 0.32 + 0.075 * sob;
          person.rightArm.rotation.x = -1.28 + 0.04 * sob;
          person.rightForearm.rotation.x = -1.64;
          person.rightForearm.rotation.z = 0.34;
        });
      }
    }
  }
}

type EarlyDress = 'civilian_mishkan' | 'civilian_shiloh' | 'civilian_rishon';

function civilian(s: Stage, dress: EarlyDress, [x, y, z]: XYZ, lookX: number, lookZ: number,
  pose: Pose = 'idle', name?: BilingualText) {
  return s.actor('pilgrim_biblical', x, y, z, lookX, lookZ, pose, name, undefined, undefined, undefined, dress);
}

function youthBetzalel(s: Stage, [x, y, z]: XYZ, lookX: number, lookZ: number, pose: Pose = 'speak_joy') {
  // Per Sanhedrin 69b, Betzalel was 13 years old when building the Mishkan: beardless youth (~0.88 scale) in warm ochre cloth.
  const boy = s.actor('child_shmuel', x, y, z, lookX, lookZ, pose, label('Betzalel', 'בצלאל'), undefined, undefined, 1.72);
  boy.root.scale.setScalar(0.88);
  const cache = new Map<string, THREE.BufferGeometry>();
  s.safeClothTint(boy, 0xc8a464, cache, 'recolor');
  return boy;
}

function betzalel(s: Stage, id: string) {
  const p = new Parts();
  const { wood, gold, silver, bronze } = s.m;
  if (id === 'betzalel_gifts' || id === 'betzalel_wisdom') {
    // Pre-erection scenes: hide the finished Mishkan so open wilderness sand & outer camp surround the builders.
    s.hideExceptLand('Mishkan');
    const yarn = [0x408ec5, 0x862958, 0xc63224, 0xf3e7cb].map(c => s.surface(c));
    if (id === 'betzalel_gifts') {
      const redSkin = s.surface(0x8e2c26);
      const clay = s.surface(0xb96a42);
      for (let layer = 0; layer < 4; layer++) {
        for (let i = 0; i < 5 - layer; i++) {
          p.box(gold, [0.39, 0.105, 0.19], [0, 0.053 + layer * 0.105, -2.4 + (i + layer / 2) * 0.2]);
        }
        for (let i = 0; i < 3 - Math.min(2, layer); i++) {
          p.box(silver, [0.34, 0.10, 0.18], [-0.95, 0.05 + layer * 0.10, -2.1 + i * 0.22]);
          p.box(bronze, [0.34, 0.10, 0.18], [-0.95, 0.05 + layer * 0.10, -1.0 + i * 0.22]);
        }
        for (const sign of sides) {
          // 10-amah (4.8 m) acacia beams laid parallel to the east gate, clear of donors.
          p.box(wood, [0.22, 0.17, 4.8], [sign * 0.13, 0.085 + layer * 0.17, 4.1]);
          p.add(yarn[layer]!, new THREE.CylinderGeometry(0.12, 0.12, 1, 18).rotateZ(east),
            0, sign < 0 ? 0.12 : 0.36, (layer - 1.5) * 0.245);
        }
        p.add(redSkin, new THREE.CylinderGeometry(0.11, 0.11, 0.86, 14).rotateZ(east), -0.95, 0.11 + (layer % 2) * 0.22, 0.35 + Math.floor(layer / 2) * 0.26);
      }
      for (let i = 0; i < 3; i++) {
        p.turn(clay, [[0, 0], [0.09, 0], [0.16, 0.22], [0.12, 0.38], [0.05, 0.48], [0.07, 0.54], [0, 0.54]],
          -1.0, 0, -2.9 - i * 0.36);
      }
      s.put(p.finish(s, 'Gifts at the east gate'), -33, sand, 0);
      civilian(s, 'civilian_mishkan', [-38.7, sand, -0.3], -25, 0, 'speak_joy', moshe);
      youthBetzalel(s, [-37.2, sand, -1.6], -33, 0, 'speak_joy');
      civilian(s, 'civilian_mishkan', [-37.2, sand, 1.4], -33, 0, 'speak_joy', label('Oholiav', 'אהליאב'));
      for (let i = 0; i < 12; i++) {
        const z = (i - 5.5) * 1.3;
        const startX = -27.5 + (i % 3) * 2.5;
        const donor = civilian(s, 'civilian_mishkan', [startX, sand, z], -38, 0, i % 4 === 0 ? 'walk' : 'idle');
        donor.rightForearm.rotation.x = -1.5;
        p.box(i % 3 === 0 ? gold : i % 3 === 1 ? silver : yarn[i % 4]!, [0.26, 0.1, 0.16], [0, 0.055, 0]);
        s.hold(donor, p.finish(s, 'Offering'));
        s.frames.push(t => {
          donor.rightForearm.rotation.x = -1.5 + 0.04 * sin(t * 2 + i);
          if (i % 4 === 0) donor.root.position.x = (startX - 0.8 * smoothstep(t, 0, 5)) * AMAH;
        });
      }
      return;
    }
    p.box(wood, [0.78, 0.08, 1.8], [0, 0.82, 0]);
    for (const sign of sides) {
      for (const leg of sides) p.box(wood, [0.09, 0.78, 0.09], [leg * 0.31, 0.39, sign * 0.81]);
      p.box(wood, [0.1, 2.1, 0.1], [-0.64, 1.05, sign * 0.85]);
      p.box(wood, [0.6, 0.1, 0.15], [-0.64, 0.05, sign * 0.85]);
      p.box(wood, [0.1, 0.1, 1.94], [-0.64, 1.25 + sign * 0.7, 0]);
      // Coiled 4-yarn spools on cedar workbench (top y = 0.86 m)
      p.add(yarn[sign < 0 ? 0 : 1]!, new THREE.CylinderGeometry(0.065, 0.065, 0.14, 12), 0.12, 0.93, sign * 0.52);
      p.add(yarn[sign < 0 ? 2 : 3]!, new THREE.CylinderGeometry(0.065, 0.065, 0.14, 12), -0.04, 0.93, sign * 0.52);
    }
    // Heddle crossbar, shuttle, bronze vessel and wooden architectural sketch tablet on workbench.
    p.box(wood, [0.06, 0.05, 1.86], [-0.51, 1.15, 0]);
    p.box(wood, [0.04, 0.025, 0.34], [-0.46, 1.19, 0.25]);
    p.turn(bronze, [[0, 0], [0.09, 0], [0.15, 0.13], [0.14, 0.16], [0.12, 0.16], [0.07, 0.04], [0, 0.04]], 0.05, 0.86, 0.05);
    p.box(s.surface(0xe8d9b8), [0.32, 0.02, 0.42], [0.14, 0.87, -0.22]);
    // Borrow the repo's authentic four-yarn ma'aseh choshev tapestry material (zero gold thread) for the woven panel.
    const yeriosMat = s.findMaterial('Mishkan', 'era-yerios');
    if (yeriosMat) {
      p.add(yeriosMat, new THREE.PlaneGeometry(1.62, 1.48).rotateY(east), -0.575, 1.24, 0);
    } else {
      for (let i = 0; i < 16; i++) {
        p.box(yarn[i % 4]!, [0.032, 1.54, 0.1], [-0.575, 1.23, (i - 7.5) * 0.1]);
      }
    }
    for (let i = 0; i < 16; i++) p.box(yarn[3]!, [0.01, 0.13, 0.012], [-0.575, 0.4, (i - 7.5) * 0.1]);
    s.put(p.finish(s, 'Cedar workbench and four-yarn loom'), -72, sand, -10);
    youthBetzalel(s, [-71, sand, -12.8], -67, -8, 'speak_joy');
    civilian(s, 'civilian_mishkan', [-71, sand, -7.2], -67, -8, 'speak_joy', label('Oholiav', 'אהליאב'));
    civilian(s, 'civilian_mishkan', [-67, sand, -8], -72, -10, 'idle', moshe);
    // Shemos 36:2: Moshe calls "every wise-hearted man"; Shemos 35:25-26: the wise-hearted women bring the yarn they spun.
    const clothCache = new Map<string, THREE.BufferGeometry>();
    for (const [i, [cx, cz]] of ([[-63.8, -12.6], [-62.6, -9.4], [-63.4, -5.4], [-66.2, -3.2]] as const).entries()) {
      const craftsman = civilian(s, 'civilian_mishkan', [cx, sand, cz], -71, -10, i % 2 ? 'idle' : 'speak_joy',
        i === 1 ? label('The Wise-Hearted Craftsmen', 'כל איש חכם לב') : undefined);
      s.safeClothTint(craftsman, [0xd9c7a2, 0xb9a487, 0xc9b28c, 0xa9b0a4][i]!, clothCache);
    }
    for (const [i, [wx, wz]] of ([[-73.4, -16.6], [-70.6, -17.4], [-67.8, -16.4]] as const).entries()) {
      const spinner = s.actor('woman_shiloh', wx, sand, wz, -71, -11, 'idle',
        i === 1 ? label('Women Who Spun the Yarn', 'הנשים הטוות') : undefined);
      p.add(yarn[i]!, new THREE.CylinderGeometry(0.06, 0.06, 0.15, 12), 0, 0.075, 0);
      p.add(wood, new THREE.CylinderGeometry(0.011, 0.011, 0.30, 6), 0, 0.075, 0);
      s.hold(spinner, p.finish(s, 'Spool of spun yarn'));
      s.frames.push(t => {
        spinner.rightArm.rotation.x = -0.42;
        spinner.rightForearm.rotation.x = -1.12 + 0.05 * sin(t * 1.6 + i);
      });
    }
  } else if (id === 'betzalel_kerashim') {
    // Pre-erection scene: hide the finished Mishkan and show 10 gilded boards rising into 20 silver adanim (total height 10 amos incl. sockets, Rashi Shemos 26:17).
    s.hideExceptLand('Mishkan');
    const socketGeo = new Parts();
    for (let k = 0; k < 10; k++) {
      const bx = (k - 4.5) * 1.5 * AMAH;
      for (const sign of sides) {
        socketGeo.turn(silver, [[0, 0], [0.18, 0], [0.18, 0.36], [0.16, 0.48], [0, 0.48]], bx + sign * 0.18, 0, 0);
      }
    }
    s.put(socketGeo.finish(s, 'Twenty silver adanim'), -110, sand, 7.5);
    for (let k = 0; k < 10; k++) {
      const bx = (k - 4.5) * 1.5 * AMAH;
      p.box(gold, [1.48 * AMAH, 10 * AMAH, AMAH], [bx, 5 * AMAH, 0]);
      // Gold taba'os rings threaded by the 15-amah (7.2 m) half-bar (zero floating gap).
      for (const ry of [2.1, 3.6]) {
        p.add(gold, new THREE.TorusGeometry(0.068, 0.018, 6, 14).rotateY(east), bx, ry, 0.5 * AMAH + 0.05);
      }
    }
    p.box(gold, [7.2, 0.10, 0.10], [0, 2.1, 0.5 * AMAH + 0.05]);
    const boards = s.put(p.finish(s, 'Ten gilded kerashim, gold rings and 15-amah bar'), -110, sand, 7.5);
    s.frames.push((_, time) => {
      const lift = 1 - smoothstep(time, 0, 5);
      boards.rotation.z = 0.06 * lift;
      boards.position.y = (sand + 0.45 * lift) * AMAH;
    });
    youthBetzalel(s, [-112.2, sand, 9.4], -110, 7.5, 'tenufah');
    civilian(s, 'civilian_mishkan', [-107.8, sand, 9.4], -110, 7.5, 'tenufah', label('Oholiav', 'אהליאב'));
    const mosheGuide = civilian(s, 'civilian_mishkan', [-110, sand, 9.3], -110, 7.5, 'idle', moshe);
    // Craftsmen steady the outer boards while the wall settles into its sockets.
    for (const [i, bx] of [-115.6, -113.9, -106.1, -104.4].entries()) {
      const hand = civilian(s, 'civilian_mishkan', [bx, sand, 9.0 + (i % 3 ? 0.5 : 0)], bx, 7.5, 'tenufah');
      s.frames.push((t, time) => {
        const push = 1 - smoothstep(time, 4.4, 6.2);
        hand.torso.rotation.x = 0.1 * push;
        hand.leftArm.rotation.x = hand.rightArm.rotation.x = -0.4 - 1.05 * push + 0.03 * sin(t * 2.1 + i) * push;
        hand.leftForearm.rotation.x = hand.rightForearm.rotation.x = -0.3;
      });
    }
    s.frames.push((_, time) => {
      const raise = 1 - smoothstep(time, 3.5, 5.5);
      mosheGuide.leftArm.rotation.x = mosheGuide.rightArm.rotation.x = -0.35 - 1.15 * raise;
      mosheGuide.leftForearm.rotation.x = mosheGuide.rightForearm.rotation.x = -0.45;
    });
  } else {
    // Cloud fills Ohel Moed: suppress permanent duplicate cloud & interior Kohanim ("even Moshe could not enter", Shemos 40:35).
    s.replaceFixed('Mishkan', 'Amud HeAnan and Amud HaEish', 'kohen_gadol_bigdei_zahav_incense_offering',
      'lights', 'bread', 'blessing--1', 'blessing-1', 'wash-east', 'wash-south',
      'watch-fire', 'ramp-0', 'ramp-1', 'service-1', 'embers', 'usher--1', 'usher-1');
    const sky = s.put(new THREE.Group(), -119, 0.05, 0);
    const cloud = s.own(createVolumePlume({ mode: 'ketores_cloud', size: [18, 11.2, 11],
      colorA: 0xfff8e6, colorB: 0xf0c980, glow: 0xffd280, source: [0, 2.2, 0] }));
    const fire = s.own(createVolumePlume({ mode: 'fire_column', size: [3, 13, 3], density: 5, rise: 0.52 }));
    sky.add(cloud.mesh, fire.mesh);
    s.frames.push(t => { cloud.update(t); fire.update(t); });
    // Moshe stands outside Ohel Moed unable to enter (Shemos 40:35).
    civilian(s, 'civilian_mishkan', [-92, sand, 0], -114, 0, 'daven', moshe);
    for (let i = 0; i < 8; i++) {
      const rig = civilian(s, 'civilian_mishkan', [-52 + (i % 2) * 4, sand, (i - 3.5) * 3.4], -114, 0, i % 3 ? 'daven' : 'pray_arms_up');
      if (i % 4 === 0) s.frames.push(() => { applyProstrationPose(rig, 1); });
    }
    // Broad semicircle of men, women and children outside the east gate ("le'einei kol Beis Yisrael").
    for (let i = 0; i < 12; i++) {
      const x = -35 + (i % 3) * 3.6;
      const z = (i - 5.5) * 2.4;
      if (i % 4 === 2) s.actor('woman_shiloh', x, sand, z, -114, 0, 'daven');
      else if (i % 4 === 3) s.actor('child_shmuel', x, sand, z, -114, 0, 'pray_arms_up');
      else civilian(s, 'civilian_mishkan', [x, sand, z], -114, 0, i % 2 ? 'daven' : 'pray_arms_up');
    }
  }
}

function nadav(s: Stage, id: string) {
  s.replaceFixed('Mishkan', 'kohen_gadol_bigdei_zahav_incense_offering', 'lights', 'bread',
    'blessing-1', 'blessing--1', 'wash-east', 'wash-south', 'watch-fire', 'ramp-0', 'ramp-1', 'service-1', 'embers');
  if (id === 'nadav_pans') {
    for (const sign of sides) {
      const priest = s.actor('kohen_white', -96.5, sand, sign * 1.4, -99, sign * 1.4, 'idle',
        sign < 0 ? label('Nadav', 'נדב') : label('Avihu', 'אביהוא'));
      const pan = firepan(s);
      const smoke = s.own(createVolumePlume({ mode: 'siege_smoke', size: [0.46, 0.86, 0.46],
        base: [0, 0.01, 0.38], colorA: 0xffedd9, colorB: 0xdad5cd, density: 1.8, rise: 0.2 }));
      pan.add(smoke.mesh);
      s.frames.push(() => { priest.rightArm.rotation.x = -0.25; priest.rightForearm.rotation.x = -1.45; });
      s.hold(priest, pan);
      s.frames.push(t => { smoke.update(t); });
      s.actor('kohen_white', -89, sand, sign < 0 ? 3.2 : 4.8, -96.5, 0, 'idle',
        sign < 0 ? label('Elazar', 'אלעזר') : label('Isamar', 'איתמר'));
    }
  } else if (id === 'nadav_fire') {
    // Sanhedrin 52a: two slender streams of fire from the Kodesh/Paroches toward Nadav & Avihu (intact white linen tunics, zero charring).
    for (const sign of sides) {
      buildFireColumn(s, [-119, 5.2, sign * 0.4], [-95.5, 0.9, sign * 1.4], true);
      const brother = s.actor('kohen_white', -95.5, sand, sign * 1.4, -99, sign * 1.4, 'idle',
        sign < 0 ? label('Nadav', 'נדב') : label('Avihu', 'אביהוא'));
      s.put(firepan(s, false), -94.2, sand + 0.06 / AMAH, sign * 1.9, sign * 0.4);
      s.frames.push((_, time) => {
        const fallen = smoothstep(time, 0.6, 1.8);
        applyProstrationPose(brother, fallen);
      });
      s.actor('kohen_white', -89, sand, sign < 0 ? 5.5 : 7.0, -95.5, 0, 'idle',
        sign < 0 ? label('Elazar', 'אלעזר') : label('Isamar', 'איתמר'));
    }
    const guide = civilian(s, 'civilian_mishkan', [-86, sand, -5], -87, 3.5, 'idle', moshe);
    const father = s.actor('kohen_gadol_zahav', -87, sand, 3.5, -86, -5, 'idle', aharon);
    s.frames.push((_, time) => {
      const turn = smoothstep(time, 0.6, 3.8);
      guide.torso.rotation.y = -0.65 * (1 - turn);
      guide.rightForearm.rotation.x = -0.4 - turn;
      father.head.rotation.x = 0.14;
    });
  } else if (id === 'nadav_aharon_still') {
    const father = s.actor('kohen_gadol_zahav', -86, sand, 0, -94, 0, 'idle', aharon);
    const guide = civilian(s, 'civilian_mishkan', [-83, sand, -2.2], -86, 0, 'idle', moshe);
    s.frames.push(t => {
      father.head.rotation.set(0.26, 0, 0);
      father.torso.rotation.set(0, 0, 0);
      guide.head.rotation.x = 0.1 + 0.045 * sin(t * 2);
      guide.rightForearm.rotation.x = -1.1 + 0.09 * sin(t);
    });
    // Elazar & Isamar stand BEHIND (east of) west-facing Aharon.
    s.actor('kohen_white', -83.0, sand, 2.2, -94, 0, 'idle', label('Elazar', 'אלעזר'));
    s.actor('kohen_white', -83.0, sand, 3.8, -94, 0, 'idle', label('Isamar', 'איתמר'));
  } else {
    // Clear of the Bronze Altar from t=0: Mishael (north) & Elzafan (south) carry one broad cedar litter squarely between their inner shoulders.
    const p = new Parts();
    const linen = s.surface(0xfff9ec);
    const widthM = 1.8 * AMAH - 0.28; // exact inner-shoulder span between z = -6.9 and -5.1
    for (const edge of sides) p.box(s.m.wood, [0.055, 0.075, 2.6], [edge * (widthM / 2), 0, 0]);
    for (const zOff of [-0.95, 0, 0.95]) p.box(s.m.wood, [widthM + 0.06, 0.045, 0.06], [0, -0.02, zOff]);
    // Respectfully draped white linen priestly tunics (unburned kesonos, zero straps/gore, Vayikra 10:5).
    for (const slot of [-0.46, 0.46]) {
      p.box(linen, [widthM * 0.88, 0.11, 0.88], [0, 0.08, slot]);
      p.add(linen, new THREE.SphereGeometry(0.11, 14, 10).scale(1.0, 0.72, 1.0), 0, 0.14, slot + 0.32);
    }
    const litter = s.put(p.finish(s, 'Cedar litter with unburned linen tunics'), -67.5, sand + 1.48 / AMAH, -6.0, east);
    const mishael = civilian(s, 'civilian_mishkan', [-67.5, sand, -6.9], -39, -6.9, 'walk', label('Mishael', 'מישאל'));
    const elzafan = civilian(s, 'civilian_mishkan', [-67.5, sand, -5.1], -39, -5.1, 'walk', label('Elzafan', 'אלצפן'));
    const pair = [mishael, elzafan];
    s.frames.push((t, time) => {
      const pass = smoothstep(time, 0, 11.2);
      const bx = lerp(-67.5, -41.5, pass);
      litter.position.x = bx * AMAH;
      litter.position.y = (sand + 0.62 / AMAH) * AMAH + mishael.torso.position.y;
      const stride = 0.22 * sin(4 * t) * (1 - smoothstep(time, 10.6, 11.2));
      pair.forEach((b, idx) => {
        b.root.position.x = bx * AMAH;
        b.root.rotation.y = east;
        b.leftLeg.rotation.x = idx === 0 ? stride : -stride;
        b.rightLeg.rotation.x = -b.leftLeg.rotation.x;
        const arm = idx === 0 ? b.rightArm : b.leftArm;
        const elbow = idx === 0 ? b.rightForearm : b.leftForearm;
        arm.rotation.set(-0.62, 0, 0);
        elbow.rotation.set(-2.15, 0, 0);
      });
    });
    for (const sign of sides) for (let i = 0; i < 7; i++) {
      if (sign > 0 && i === 2) continue; // Southern ramp
      const watcher = civilian(s, 'civilian_mishkan', [-65 + 3 * i, sand, sign * 10], -50, -6);
      s.frames.push(() => { watcher.head.rotation.x = 0.26; });
    }
  }
}

function oilLamp(s: Stage, x: number, z: number, floorY = sand) {
  const p = new Parts();
  const stone = s.surface(0xb8a68c);
  const clay = s.surface(0xbb6137);
  p.turn(stone, [[0, 0], [0.22, 0], [0.22, 0.08], [0.14, 0.12], [0.14, 0.47],
    [0.23, 0.51], [0.23, 0.56], [0, 0.56]]);
  p.turn(clay, [[0, 0.56], [0.08, 0.56], [0.13, 0.63], [0.11, 0.67], [0.045, 0.69],
    [0.04, 0.675], [0, 0.65]]);
  p.add(clay, new THREE.SphereGeometry(1, 14, 8).scale(0.06, 0.035, 0.09), 0, 0.64, 0.11);
  p.turn(s.m.fireCore, [[0, 0], [0.023, 0.03], [0, 0.113]], 0, 0.67, 0.15);
  s.put(p.finish(s, 'Terracotta oil lamp'), x, floorY, z);
  const light = buildCloudGlow(s, [x, floorY + 0.72 / AMAH, z + 0.15 / AMAH], [0.32, 0.4, 0.32], 0xffac45, 0.23);
  s.frames.push(t => light.scale.setScalar(1 + 0.05 * sin(13 * t)));
}

function sunbeams(s: Stage, point: XYZ, height: number, concentric = false,
  style: 'slant' | 'widen' | 'warning' = 'slant') {
  const shafts = s.instances(s.own(new THREE.CylinderGeometry(style === 'widen' ? 1 : 0.15, style === 'widen' ? 0.23 : 1, 1, 16, 1, true)),
    s.own(style === 'warning' ? createSoftGlowMaterial(0xfff8d6, 0.28) : createSoftGlowMaterial(0xffda89, 0.065)), 3);
  s.put(shafts, ...point);
  const matrix = new THREE.Matrix4();
  const size = new THREE.Vector3();
  s.frames.push(t => {
    for (let i = 0; i < shafts.count; i++) {
      const width = height * (concentric ? 0.055 + i * 0.045 + 0.016 * sin(2 * t + i) : 0.07 + 0.01 * sin(t * 0.6 + i));
      shafts.setMatrixAt(i, matrix.makeRotationZ(style === 'slant' ? -0.23 : 0).scale(size.set(width, height, width))
        .setPosition(style === 'slant' ? height * 0.115 : 0, height * 0.48, concentric ? 0 : (i - 1) * height * 0.15));
    }
    shafts.instanceMatrix.needsUpdate = true;
  });
  return shafts;
}

/**
 * Eli on his seat outside the gate, in a plain tunic and mantle. The garments of the service are not worn outside the Mikdash (Yoma 69a),
 * and the sash is worn only for the service (Rambam, Klei HaMikdash 8:11-12).
 */
function eliOnHisSeat(s: Stage) {
  const seat = SHILOH_ELI_SEAT;
  const eli = civilian(s, 'civilian_shiloh', [seat.x - seat.back, seat.foot, seat.z], seat.x + 6, seat.z, 'seated_watch', label('Eli HaKohen', 'עלי הכהן'));
  s.elder(eli, 'pilgrim_biblical', 'civilian_shiloh');
  return eli;
}

function shmuel(s: Stage, id: string) {
  const name = label('Shmuel', 'שמואל');
  s.replaceFixed('Mishkan Shiloh', 'blessing--1', 'blessing-1', 'wash-east', 'wash-south');
  if (id === 'shmuel_prophet') {
    // Levi robe distinguishes adult Shmuel from the assembly; crowd gathers east of Bronze Altar (x >= -50).
    s.actor('levi_choir', -53.5, shilohCourt, 0, -40, 0, 'speak_joy', name);
    for (let i = -7; i <= 7; i++) {
      const a = i * 0.16;
      civilian(s, 'civilian_shiloh', [-53.5 + 11 * cos(a), shilohCourt, 11 * sin(a)], -53.5, 0);
    }
    return;
  }
  // Night scenes: suppress all daytime sanctuary/courtyard workers.
  s.replaceFixed('Mishkan Shiloh', 'usher--1', 'usher-1', 'lights', 'bread',
    'kohen_gadol_bigdei_zahav_incense_offering', 'watch-fire', 'ramp-0', 'ramp-1', 'service-1', 'embers');
  // Shmuel sleeps outside the wall of the court, in the camp of the Levi'im, for no one lies down in the Azarah (Kiddushin 78b; Radak 3:3). He and
  // his mat lie from south to north, and not between east and west (Beis HaBechirah 7:9). A low wall stands between him and the court.
  // The place is south of the gate, clear of the camp fire and of the two torch guards who stand at z = ±9.4.
  const bed = { x: -33, z: 14.5, yaw: east };
  const calls = id === 'shmuel_three_calls';
  const lies = id === 'shmuel_lamp';
  const boy = calls ? s.actor('child_shmuel', -28.5, sand, 12.5, -35, 6.5, 'walk', name, [-31.6, 6.8], 3.6, 1.55)
    : s.actor('child_shmuel', lies ? bed.x : bed.x + 1.7, lies ? sand + 0.075 / AMAH : sand, bed.z, -124, 0, 'idle', name, undefined, undefined, 1.55);
  boy.root.scale.setScalar(0.78);
  const p = new Parts();
  const reeds = s.surface(0xd5af69);
  for (let i = 0; i < 48; i++) {
    p.add(reeds, new THREE.CylinderGeometry(0.016, 0.016, 0.68, 8).rotateX(east), (i - 23.5) * 0.032, 0.016, 0);
  }
  for (const sign of sides) p.box(s.m.wood, [1.54, 0.012, 0.027], [0, 0.029, sign * 0.26]);
  s.put(p.finish(s, 'Bound reed mat'), bed.x, sand, bed.z, bed.yaw);
  // Two low walls of fieldstones, laid dry in three courses.
  const alcove = new Parts();
  const stones = [s.surface(0xd9cdb6), s.surface(0xcfc2a9)];
  const course = (length: number, place: (at: number, size: number, out: number) => [XYZ, XYZ]) => {
    for (let row = 0; row < 3; row++) for (let at = -length / 2, i = row; at < length / 2 - 0.05; i++) {
      const size = Math.min([0.62, 0.86, 0.5, 0.74][i % 4]!, length / 2 - at);
      const [box, middle] = place(at + size / 2, size - 0.03, 0.02 * (i % 3));
      const high = 1 / 3 - 0.02;
      alcove.box(stones[(i + row) % 2]!, [box[0] * AMAH, high * AMAH, box[2] * AMAH], [middle[0] * AMAH, (row / 3 + high / 2) * AMAH, middle[2] * AMAH]);
      at += size;
    }
  };
  course(4.2, (at, size, out) => [[size, 0, 0.32 + out], [at, 0, -1.65]]);
  course(2.4, (at, size, out) => [[0.32 + out, 0, size], [-2.1, 0, at - 0.29]]);
  s.put(alcove.finish(s, 'Ezras Leviim low threshold alcove'), bed.x, sand, bed.z, bed.yaw);
  oilLamp(s, bed.x + 2.1, bed.z + 1.6);
  buildCloudGlow(s, [-99, 2.8, 0], [1.2, 1.7, 1.3], 0xffb64e);
  if (calls) {
    // Squared east cleanly inside the armrests. His head turns to Shmuel.
    const seat = SHILOH_ELI_SEAT;
    const eli = eliOnHisSeat(s);
    oilLamp(s, seat.x + 1.9, seat.z - 1.7);
    s.frames.push((t, time) => {
      // He looks to the boy as he sets out, and follows him until he stands almost straight before the seat.
      eli.head.rotation.y = -0.55 * smoothstep(time, 0, 1.2) + 0.48 * smoothstep(time, 1.2, 3.6);
      const arrived = smoothstep(time, 3.6, 4.2);
      boy.torso.rotation.x = 0.14 * arrived;
      boy.rightArm.rotation.x = arrived * (-0.55 + 0.06 * sin(t * 2.4));
      boy.rightForearm.rotation.x = arrived * -0.65;
    });
  } else if (lies) {
    // Respectfully resting on the mat, his head to the south.
    boy.root.rotation.set(0, east + bed.yaw, 0);
    s.frames.push(t => {
      boy.torso.position.y = 0.14;
      boy.torso.rotation.x = -east;
      boy.leftLeg.position.y = boy.rightLeg.position.y = 0.14;
      boy.leftLeg.rotation.x = boy.rightLeg.rotation.x = -east;
      boy.head.rotation.x = 0.1 + 0.02 * sin(t);
    });
  } else {
    // Midnight call: muted vertical night radiance (no daytime slanted sunbeams).
    sunbeams(s, [bed.x + 1.7, sand, bed.z], 7, true, 'widen');
    buildCloudGlow(s, [bed.x + 1.7, 2.6, bed.z], [1.2, 2.4, 1.2], 0xffe8ba, 0.14);
    s.frames.push(() => { boy.head.rotation.x = -0.10; });
  }
}

function shamir(s: Stage, id: string) {
  s.replaceFixed('Bayis Rishon', 'kohen_gadol_bigdei_zahav_incense_offering', 'lights', 'bread', 'wood', 'embers', 'watch-fire',
    'ramp-0', 'ramp-1', 'ramp-2', 'service--1', 'service-1', 'silver--1', 'silver-1', 'wash-east', 'wash-south',
    'blessing--1', 'blessing-1', 'usher--1', 'usher-1',
    'music-1-0', 'music-1-1', 'music-1-2', 'music-1-3', 'music--1-0', 'music--1-1', 'music--1-2', 'music--1-3');
  const p = new Parts();
  const { gold, wood } = s.m;
  const king = label('King Shlomo', 'שלמה המלך');
  if (id === 'shamir_silence') {
    buildSummit(s, -46, false, 'Mount Moriah', 12);
    const hemp = s.surface(0xb38d52);
    const limestone = s.surface(0xf6efdb);
    for (let i = -4; i <= 4; i++) {
      p.add(wood, new THREE.CylinderGeometry(0.12, 0.12, 1.65, 16).rotateX(east), i * 0.48, 0.12, 0);
    }
    const pushers: DetailedHumanRig[] = [];
    for (const sign of sides) {
      p.box(limestone, [1.96, 0.96, 1.16], [sign, 0.72, 0]);
      // Fulcrum blocks seated flush on ground (y = 0) beneath each pry lever.
      p.box(wood, [0.34, 0.52, 0.34], [sign * 2.32, 0.26, 0]);
      p.add(wood, new THREE.CylinderGeometry(0.047, 0.047, 1.9, 12).rotateZ(-sign * 0.61),
        sign * 2.53, 0.86, 0);
      p.box(hemp, [4.02, 0.035, 0.035], [0, 0.75, sign * 0.59]);
      p.box(hemp, [0.035, 0.035, 1.2], [sign * 1.99, 0.75, 0]);
      pushers.push(civilian(s, 'civilian_rishon', [-46 + sign * 7.2, court, -22], -46, -22, 'idle'));
      pushers.push(civilian(s, 'civilian_rishon', [-46 + sign * 2, court, -24.5], -46, -22, 'idle'));
    }
    s.frames.push((t) => {
      pushers.forEach((worker, idx) => {
        const heave = 0.08 * sin(t * 1.6 + idx * 0.9);
        worker.rightArm.rotation.x = worker.leftArm.rotation.x = -0.82 - heave;
        worker.rightForearm.rotation.x = worker.leftForearm.rotation.x = -0.62 - heave * 0.5;
        worker.torso.rotation.x = 0.14 + heave * 0.45;
      });
    });
    s.put(p.finish(s, 'Ashlar on cedar rollers'), -46, court, -22);
    s.actor('king_shlomo', -40, court, -18, -46, -22, 'idle', king);
  } else if (id === 'shamir_cleave') {
    buildSummit(s, 46, false, 'Mount Moriah', 12);
    const limestone = s.surface(0xf7f1e3);
    const ink = s.surface(0x292325);
    const lead = s.surface(0x474650);
    const wool = s.surface(0xf6e8cf);
    const bran = s.surface(0xc9a86d);
    for (const sign of sides) {
      p.box(limestone, [1.2, 1.04, 1.5], [sign * 0.6, 0.52, 0]);
      p.box(ink, [0.012, 0.003, 1.5], [sign * 0.006, 1.041, 0]);
      const half = s.put(p.finish(s, 'Scored limestone'), 46, court, -16);
      s.frames.push((_, time) => { half.position.x = 46 * AMAH + sign * 0.085 * smoothstep(time, 4, 6); });
    }
    // Cylindrical lead tube (gubta d'avara, Sotah 48b) filled with barley bran and wool tufts.
    p.add(lead, new THREE.CylinderGeometry(0.18, 0.18, 0.62, 24, 1, true).rotateZ(east), 0, 0.18, 0);
    p.add(lead, new THREE.CylinderGeometry(0.16, 0.16, 0.03, 20).rotateZ(east), -0.3, 0.18, 0);
    p.add(lead, new THREE.CylinderGeometry(0.18, 0.18, 0.03, 20).rotateZ(east), 0.42, 0.03, 0.22);
    p.box(lead, [0.56, 0.06, 0.24], [0, 0.03, 0]);
    for (let i = -2; i <= 2; i++) {
      p.add(bran, new THREE.SphereGeometry(0.085, 8, 6).scale(1.2, 0.55, 0.9), i * 0.09, 0.11, (i % 2) * 0.04);
      p.add(wool, new THREE.SphereGeometry(0.078, 10, 8), i * 0.095 + 0.03, 0.21, -0.02 + (i % 2) * 0.04);
    }
    s.put(p.finish(s, 'Lead tube with barley bran and wool'), 48, court, -13.6);
    for (const sign of sides) {
      civilian(s, 'civilian_rishon', [46 + sign * 4, court, -16], 46, -16, 'idle');
      const sage = civilian(s, 'civilian_rishon', [46 + sign * 2.2, court, -19], 46, -16, 'speak_joy');
      s.elder(sage, 'pilgrim_biblical', 'civilian_rishon');
    }
    s.actor('king_shlomo', 43.2, court, -19.5, 46, -16, 'idle', king);
    const mote = buildCloudGlow(s, [46, court + 1.058 / AMAH, -16], [0.065, 0.075, 0.1], 0xffdf80, 0.46);
    const grain = s.put(new THREE.Mesh(s.own(new THREE.SphereGeometry(0.012, 12, 8)), s.m.fireCore),
      46, court + 1.058 / AMAH, -16);
    grain.scale.z = 1.8;
    s.frames.push((_, time) => {
      const splitShift = 0.085 * smoothstep(time, 4, 6);
      grain.position.z = mote.position.z = -16 * AMAH + lerp(-0.73, 0.52, smoothstep(time, 0.3, 4));
      grain.position.x = mote.position.x = 46 * AMAH + (time > 6 ? 0.12 : splitShift * 0.5);
    });
  } else if (id === 'shamir_gold_cedar') {
    const stoneBench = s.surface(0xe5dbc4);
    for (const sign of sides) {
      const x = -90 + sign * 5;
      // Only Kohanim may enter the Heichal to affix hammered gold cladding (zero bare wood trestles inside).
      const artisan = s.actor('kohen_white', x, devir, sign * 7.8, x, sign * 9.82, 'idle');
      p.box(gold, [0.72, 0.91, 0.035], [0.18, 0.03, 0.04]);
      for (const edge of sides) {
        p.box(gold, [0.025, 0.9, 0.05], [0.18 + edge * 0.34, 0.03, 0.04]);
        p.box(gold, [0.7, 0.025, 0.05], [0.18, 0.03 + edge * 0.43, 0.04]);
      }
      s.hold(artisan, p.finish(s, 'Beaten gold cladding'));
      s.frames.push((t) => {
        const sway = 0.05 * sin(t * 1.4 + sign);
        artisan.rightArm.rotation.x = artisan.leftArm.rotation.x = -0.78 + sway;
        artisan.rightForearm.rotation.x = artisan.leftForearm.rotation.x = -0.58 - sway * 0.6;
      });
      for (const end of sides) p.box(stoneBench, [0.28, 0.72, 0.42], [end * 0.62, 0.36, 0]);
      p.box(gold, [1.68, 0.06, 0.48], [0, 0.75, 0]);
      p.box(stoneBench, [1.64, 0.04, 0.44], [0, 0.71, 0]);
      s.put(p.finish(s, 'Gold-clad stone workbench'), x, devir, sign * 5.2);
    }
  } else {
    // The king gives thanks from Ezras Yisrael, facing Yachin and Boaz across the court (Keilim 1:8-9).
    s.actor('king_shlomo', 15.2, court, 0, -55.5, 0, 'pray_arms_up', king);
    const duchanZ = [9.2, 11.4, 13.6, 15.8, 18.0] as const;
    for (const sign of sides) {
      for (let i = 0; i < 5; i++) {
        // Kohanim in Level 8; Levi'im on the Duchan; Elder Yisraelim strictly inside Ezras Yisrael.
        s.actor('kohen_white', -44, court, sign * (4 + 2.4 * i), -55.5, 0, 'daven');
        s.actor('levi_choir', 19.9, 1.53, sign * duchanZ[i]!, -55.5, 0, 'daven');
        // East of the raised Duchan (x 18 to 22 beyond |z| = 8), so no elder stands inside its stone.
        const elder = civilian(s, 'civilian_rishon', [i === 0 ? 18.5 : 23.6 + (i % 2) * 0.7, court, sign * (4.0 + i * 2.2)], -55.5, 0, 'daven');
        s.elder(elder, 'pilgrim_biblical', 'civilian_rishon');
      }
    }
    sunbeams(s, [-42, court, 0], 24);
    sunbeams(s, [15.2, court, 0], 12);
  }
}

function firepan(s: Stage, coals = true, golden = false) {
  const p = new Parts(), metal = golden ? s.m.gold : s.m.bronze;
  p.turn(metal, [[0, 0], [0.07, 0], [0.12, 0.065], [0.125, 0.085], [0.112, 0.085],
    [0.105, 0.065], [0.062, 0.016], [0, 0.016]], 0, -0.06, 0.38);
  p.box(metal, [0.034, 0.03, 0.36], [0, 0, 0.085]);
  if (coals) p.turn(s.m.fireOuter, [[0, 0], [0.09, 0.02], [0, 0.042]], 0, -0.042, 0.38);
  if (golden && coals) for (let i = 0; i < 7; i++)
    p.add(s.m.fireCore, new THREE.IcosahedronGeometry(0.019), 0.055 * cos(i * 2.4), 0.004, 0.38 + 0.055 * sin(i * 2.4));
  return p.finish(s, golden ? 'Golden machtah' : 'Bronze machtah');
}

function bronzePlating(s: Stage) {
  const elazarActor = s.actor('kohen_white', -52.5, sand, 3.8, mx, 0, 'idle', label('Elazar HaKohen', 'אלעזר הכהן'));
  s.hold(elazarActor, firepan(s, false));
  const [helper1, helper2] = [[-52.5, -3.5], [-55.5, 5.2]].map(([x, z]) =>
    s.actor('levi_choir', x, sand, z, mx, 0, 'idle', undefined, undefined, undefined, undefined, 'civilian_mishkan'));
  const mallet = new Parts();
  mallet.box(s.m.wood, [0.035, 0.36, 0.035], [0, 0.14, 0]);
  mallet.add(s.m.bronze, new THREE.CylinderGeometry(0.055, 0.055, 0.15, 10).rotateZ(east), 0, 0.31, 0);
  s.hold(helper1!, mallet.finish(s, 'Bronze mallet'));
  s.hold(helper2!, firepan(s, false));
  s.frames.push(t => {
    helper1!.rightArm.rotation.x = -0.75 + 0.16 * sin(t * 5);
    helper1!.rightForearm.rotation.x = -0.8 + 0.25 * sin(t * 5);
    elazarActor.rightForearm.rotation.x = -1.2;
    helper2!.rightForearm.rotation.x = -1.1;
  });
  const p = new Parts();
  p.box(s.m.wood, [0.82, 0.09, 2], [0, 0.75, 0]);
  for (const a of sides) for (const b of sides)
    p.box(s.m.wood, [0.09, 0.71, 0.09], [a * 0.33, 0.355, b * 0.88]);
  s.put(p.finish(s, 'Cedar workbench'), -49.4, sand, 0);
  const copper = s.surface(0xca8047);
  copper.metalness = 0.78;
  copper.roughness = 0.34;
  s.frames.push(t => { copper.roughness = 0.34 + 0.04 * sin(t); });
  p.box(copper, [0.58, 0.017, 0.6], [0, 0.0085, 0]);
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    const edge = Math.max(Math.abs(i), Math.abs(j)) === 3;
    p.add(edge ? s.m.bronze : copper, new THREE.SphereGeometry(1, 7, 4)
      .scale(edge ? 0.013 : 0.047, edge ? 0.012 : 0.003, edge ? 0.013 : 0.046),
      i * 0.086, 0.017, j * 0.09);
  }
  const sheet = p.finish(s, 'Hammered bronze with riveted border');
  for (let i = -1; i <= 1; i++) s.put(sheet.clone(), -49.4, sand + 0.795 / AMAH, i * 1.34);
  // Upper vertical register ABOVE the Karkov (1.68 amos) and BELOW the top rim (3.0 amos); skip south center buried by the ramp.
  for (let i = 0; i < 4; i++) {
    const face = s.put(new THREE.Group(), mx, sand, 0, i * east);
    for (let j = 0; j < 4; j++) {
      if (i === 0 && (j === 1 || j === 2)) continue;
      const panel = sheet.clone();
      panel.rotation.x = east;
      panel.scale.set(1, 0.78, 1);
      panel.position.set((j - 1.5) * 1.25 * AMAH, 2.21 * AMAH - sand * AMAH, 2.52 * AMAH);
      face.add(panel);
    }
  }
  const empty = firepan(s, false);
  for (let i = 0; i < 6; i++) s.put(empty.clone(), -54.5, sand + (0.06 + i * 0.05) / AMAH, -4.8, i * 0.08);
}

function korach(s: Stage, id: string) {
  s.replaceFixed('Mishkan', 'blessing-1', 'blessing--1', 'wash-east', 'wash-south',
    'service-1', 'embers', 'watch-fire', 'ramp-0', 'ramp-1', 'usher-1', 'usher--1');
  if (id === 'korach_bronze_plating') return bronzePlating(s);
  const runs = id === 'korach_aharon_runs';
  const peace = id === 'korach_peace_returns';
  const priest = s.actor('kohen_gadol_zahav', runs ? -25 : peace ? -89 : -90, sand, peace ? -1.6 : 0,
    runs ? -4 : peace ? -87 : -44, peace ? 1.6 : 0, runs ? 'walk' : 'idle', aharon,
    runs ? [-12.5, 0] : undefined, runs ? 4.5 : undefined);
  const guide = civilian(s, 'civilian_mishkan', runs ? [-23.5, sand, -2.6] : peace ? [-89, sand, 1.6] : [-89, sand, -3.6],
    runs ? -12.5 : peace ? -87 : -44, peace ? -1.6 : 0, 'idle', moshe);
  if (runs) s.frames.push(() => { guide.rightArm.rotation.x = -1.45; guide.rightForearm.rotation.x = -0.2; });
  const pan = firepan(s);
  s.hold(priest, pan);
  const plume = s.own(createVolumePlume({ mode: 'siege_smoke', base: [0, 0.01, 0.38],
    size: runs ? [1.1, 3.8, 1.1] : peace ? [0.28, 1.7, 0.28] : [0.8, 2, 0.8],
    colorA: 0xffefd9, colorB: 0xe5ddda, density: runs ? 1.8 : 1.3, rise: peace ? 0.1 : 0.35 }));
  pan.add(plume.mesh);
  s.frames.push(t => {
    priest.rightArm.rotation.x = runs ? -0.45 + 0.05 * sin(t * 3) : -0.32;
    priest.rightForearm.rotation.x = runs ? -1.15 : -1.45;
    plume.update(t);
  });
  if (runs) {
    buildCloudGlow(s, [-10.5, 1, 7], [3.4, 0.9, 1.8], 0xb2b4d7, 0.055);
    for (const side of sides) for (let i = 0; i < 10; i++) {
      const lx = -17 + (i % 5) * 2.8 + (side > 0 ? 0.3 * sin(i * 1.9) : 0);
      const lz = side * (i < 5 ? 5 : 9) + (side > 0 ? 0.4 * cos(i * 2.3) : 0);
      const person = civilian(s, 'civilian_mishkan', [lx, sand, lz], side > 0 ? lx + cos(i * 1.7) : -12.5, side > 0 ? lz + sin(i * 1.7) : 0,
        side > 0 ? 'idle' : 'daven');
      if (side > 0) s.frames.push(() => { applyProstrationPose(person, 1); });
    }
  } else if (peace) {
    // Intimate peaceful return at Ohel Moed entrance: Aharon, Moshe, Elazar & Isamar (no unauthorized civilians west of Kiyor).
    s.actor('kohen_white', -92, sand, -4.0, -89, 0, 'idle', label('Elazar', 'אלעזר'));
    s.actor('kohen_white', -92, sand, 4.0, -89, 0, 'idle', label('Isamar', 'איתמר'));
  } else {
    // Batch ONLY bronze pan + coal meshes (never plume.mesh!). Challengers stand west of the Altar at Ohel Moed approach.
    const cache = new Map<string, THREE.BufferGeometry>();
    const grips = Array.from({ length: 25 }, (_, i) => {
      const side = i === 0 ? 0 : i % 2 === 1 ? -1 : 1;
      const idx = i === 0 ? 0 : Math.floor((i - 1) / 2);
      const x = i === 0 ? -76.0 : -73.5 + (idx % 3) * 3.0;
      const z = i === 0 ? 0 : side * (3.2 + Math.floor(idx / 3) * 3.0);
      const man = civilian(s, 'civilian_mishkan', [x, sand, z], -90, 0, 'idle', i ? undefined : label('Korach', 'קורח'));
      if (i === 0) s.safeClothTint(man, 0x265c9a, cache, 'recolor');
      man.rightForearm.rotation.x = -1.52;
      const handle = new THREE.Group();
      s.hold(man, handle);
      s.frames.push(t => { man.rightForearm.rotation.x = -1.52 + 0.05 * sin(t + i); });
      return handle;
    });
    const batches = pan.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && o !== plume.mesh).map(o =>
      s.put(s.instances(o.geometry, o.material as Surface, grips.length), 0, 0, 0));
    const local = new THREE.Matrix4(), matrix = new THREE.Matrix4();
    s.frames.push(() => {
      batches[0].updateWorldMatrix(true, false);
      local.copy(batches[0].matrixWorld).invert();
      grips.forEach((grip, i) => {
        grip.updateWorldMatrix(true, false);
        matrix.multiplyMatrices(local, grip.matrixWorld);
        for (const batch of batches) batch.setMatrixAt(i, matrix);
      });
      for (const batch of batches) batch.instanceMatrix.needsUpdate = true;
    });
  }
}

function almondStaff(s: Stage, flowering = false, grounded = false) {
  const p = new Parts();
  const bot = grounded ? -1.147 : -0.86;
  p.turn(s.m.wood, [[0, bot], [0.024, bot], [0.029, bot + 0.05], [0.021, bot + 0.1],
    [0.026, 0.58], [0.032, 0.62], [0.024, 0.67], [0.035, 0.81], [0, 0.86]]);
  const bark = s.surface(0x67361c);
  for (const y of [-0.72, -0.69, 0.51, 0.54])
    p.add(bark, new THREE.TorusGeometry(y < 0 ? 0.022 : 0.026, 0.003, 5, 12).rotateX(east), 0, y);
  if (flowering) {
    const leaf = s.surface(0x527836), fruit = s.surface(0xd69d50), petal = s.surface(0xffe3e8), bud = s.surface(0xa6ba6f);
    for (let i = 0; i < 7; i++) {
      const y = -0.12 + i * 0.14, z = i % 2 ? -0.07 : 0.07;
      p.add(bark, new THREE.CylinderGeometry(0.005, 0.012, 0.22, 6).rotateZ(0.95).rotateY(z * 2.8), -0.088, y, z / 4);
      p.add(leaf, new THREE.SphereGeometry(1, 8, 5).scale(0.025, 0.073, 0.012).rotateZ(0.35), -0.1, y + 0.072, z / 3);
      p.add(fruit, new THREE.SphereGeometry(1, 9, 6).scale(0.027, 0.048, 0.022).rotateZ(-0.28), -0.13, y - 0.01, z / 3);
      p.add(bud, new THREE.SphereGeometry(1, 7, 5).scale(0.016, 0.028, 0.016), -0.145, y + 0.088, z / 2.2);
      for (let j = 0; j < 5; j++) {
        const a = j * PI * 0.4;
        p.add(petal, new THREE.SphereGeometry(1, 8, 5).scale(0.014, 0.037, 0.023).rotateX(a),
          -0.18, y + 0.064 + cos(a) * 0.036, z / 2 + sin(a) * 0.036);
      }
      p.add(s.m.gold, new THREE.SphereGeometry(0.018, 8, 5), -0.192, y + 0.064, z / 2);
    }
  }
  return p.finish(s, flowering ? 'Blossoming Mateh Aharon' : 'Turned almond wood');
}

function mateh(s: Stage, id: string) {
  if (id === 'mateh_princes_behold') {
    // Bamidbar 17:24: presented outside the East Gate (Machaneh Leviyah) to all Israel; 11 dry staves + 1 blossoming = 12 total!
    s.replaceFixed('Mishkan', 'wash-east', 'wash-south', 'blessing--1', 'blessing-1', 'usher--1', 'usher-1');
    const dry = almondStaff(s, false, true);
    const px = -24.4; // east of the Masach (x = -29) and its pegs, so all twelve staves and the crowd share one open space
    const guide = civilian(s, 'civilian_mishkan', [px, sand, 0], px + 10, 0, 'hold_spear', moshe);
    const bloomStaff = almondStaff(s, true, true);
    bloomStaff.rotation.y = PI; // face blossoms north toward camera
    s.hold(guide, bloomStaff);
    s.actor('kohen_gadol_zahav', px, sand, -2.0, px + 10, 0, 'idle', aharon);
    const sash = new Parts();
    sash.add(s.surface(0x842d50), new THREE.CylinderGeometry(0.18, 0.19, 0.08, 20).scale(1.14, 1, 0.86), 0, 0.08);
    const belt = sash.finish(s, 'Argaman sash');
    for (let i = 0; i < 11; i++) {
      const a = -1.0 + 0.2 * i;
      const prince = civilian(s, 'civilian_mishkan', [px + 8.5 * cos(a), sand, 8.5 * sin(a)], px, 0, 'hold_spear');
      prince.torso.add(belt.clone());
      s.hold(prince, dry.clone());
    }
    for (let i = 0; i < 10; i++) {
      const a = -1.1 + (2.2 * i) / 9;
      civilian(s, 'civilian_mishkan', [px + 12.8 * cos(a), sand, 12.8 * sin(a)], px, 0, 'idle');
    }
    return;
  }
  const p = new Parts(), linen = s.surface(0xfff1cf);
  if (id === 'mateh_eternal_keepsake') {
    // Positioned OUTSIDE |z| = 1.32 so bein shnei habadim stays completely free for the Kohen Gadol (Yoma 5:1; Rambam Beis HaBechirah 4:1).
    p.box(s.m.gold, [1.76, 0.19, 0.88], [0, 0.095, 0]);
    p.box(linen, [1.72, 0.02, 0.84], [0, 0.2, 0]);
    // Golden Tzintzenes HaMan (Shemos 16:33) vs contrasting alabaster Shemen HaMishchah flask (Yoma 52b).
    p.turn(s.m.gold, [[0, 0], [0.12, 0], [0.16, 0.23], [0.12, 0.34], [0.15, 0.36],
      [0.15, 0.39], [0.035, 0.44], [0.045, 0.48], [0, 0.49]], -0.27, 0.21, 0.18);
    const alabaster = s.surface(0xe6dcc7);
    alabaster.roughness = 0.42;
    p.turn(alabaster, [[0, 0], [0.08, 0], [0.11, 0.12], [0.09, 0.19], [0.03, 0.25],
      [0.03, 0.34], [0.05, 0.35], [0.04, 0.39], [0, 0.4]], 0.22, 0.21, 0.18);
    const rest = s.put(p.finish(s, 'Manna jar and anointing oil'), -121.3, sand, 2.65);
    const staff = almondStaff(s, true);
    staff.rotation.z = -east;
    staff.position.set(0, 0.245, -0.17);
    rest.add(staff);
    buildCloudGlow(s, [-121.3, 1, 2.65], [1.1, 0.7, 0.7]);
    civilian(s, 'civilian_mishkan', [-120.8, sand, -2.8], -121.3, 2.65, 'idle', moshe);
    return;
  }
  const dry = almondStaff(s);
  const bloom = id === 'mateh_blossoms';
  // Widen linen cloth to 1.88 m so 1.72 m staves lie completely atop it, shifted east to -121.15 clearing the Aron (-123.25).
  p.box(linen, [1.88, 0.02, 2.6], [0, 0.01, 0]);
  for (const side of sides) for (let i = -24; i <= 24; i++)
    p.box(linen, [0.008, 0.008, 0.048], [i * 0.036, 0.005, side * 1.32]);
  const cloth = s.put(p.finish(s, 'Fringed linen'), -121.15, sand, 0);
  for (let i = 0; i < 12; i++) {
    const staff = bloom && i === 6 ? almondStaff(s, true) : dry.clone();
    staff.rotation.z = -east;
    staff.position.set(0, 0.044, AMAH * (i - 5.5) * 4.2 / 11);
    cloth.add(staff);
  }
  const guide = civilian(s, 'civilian_mishkan', [-121.4, sand, bloom ? -3.6 : 3.6], -121.15, 0, 'idle', moshe);
  s.frames.push(t => { guide.head.rotation.x = 0.42 + 0.05 * sin(t); });
  if (bloom) {
    buildCloudGlow(s, [-121.15, 0.65, 0.19], [0.75, 0.65, 0.45], 0xffdf99, 0.22);
  }
}

function chariot(s: Stage, x: number, z: number, floorY = sand, propped = false) {
  const p = new Parts(), { wood, bronze } = s.m;
  p.box(wood, [1.24, 0.1, 1.24], [0, 0.59, 0]);
  p.box(wood, [0.11, 0.11, 1.72], [0, 0.5, 0]);
  p.box(wood, [2.4, 0.09, 0.09], [-1.63, 0.54, 0]);
  p.box(bronze, [0.11, 0.08, 1.48], [-2.78, 0.56, 0]);
  if (propped) p.box(wood, [0.08, 0.54, 0.08], [-2.68, 0.27, 0]);
  for (const side of sides) {
    const offset = side * 0.78;
    p.add(bronze, new THREE.TorusGeometry(0.46, 0.04, 8, 36), 0, 0.5, offset);
    p.add(bronze, new THREE.CylinderGeometry(0.09, 0.09, 0.2, 14).rotateX(east), 0, 0.5, offset);
    for (let j = 0; j < 6; j++)
      p.add(wood, new THREE.BoxGeometry(0.035, 0.9, 0.04).rotateZ(j * PI / 6), 0, 0.5, offset);
    p.box(bronze, [0.54, 0.05, 0.05], [0.27, 1.29, side * 0.58]);
    p.box(wood, [0.06, 0.68, 0.06], [0.54, 0.96, side * 0.58]);
  }
  for (const y of [0.7, 1.29])
    p.add(bronze, new THREE.TorusGeometry(0.58, 0.035, 8, 32, PI).rotateZ(east).rotateX(east), 0, y);
  for (let i = -5; i <= 5; i++)
    p.box(wood, [0.055, 0.65, 0.13], [-0.58 * cos(i * PI / 10), 0.96, 0.58 * sin(i * PI / 10)], i * PI / 10);
  s.put(p.finish(s, 'Cedar chariot with bronze rims'), x, floorY, z);
}

function shimonAlexander(s: Stage, id: string) {
  const march = id === 'shimon_alex_march', peace = id === 'shimon_alex_peace', bows = id === 'shimon_alex_bows';
  // Per Mishnah Keilim 1:8, non-Jews remain on Har HaBayis strictly outside the Soreg & Chel.
  // The paved processional walkway (|z| <= 8 or x <= 192) sits at 0.05 amos; outer gravel sits at sand (0.04).
  const pave = 0.05;
  const floorAt = (px: number, pz: number) => (Math.abs(pz) <= 8 || px <= 192 ? pave : sand);
  const tintCache = new Map<string, THREE.BufferGeometry>();
  const shimon = label('Shimon HaTzaddik', 'שמעון הצדיק');
  const shimonX = peace ? 194 : march ? 206 : 204;
  const shimonZ = peace ? -1.5 : 0;
  const shimonRig = s.actor('kohen_gadol_zahav', shimonX, floorAt(shimonX, shimonZ), shimonZ,
    peace ? 198 : 230, 0, march ? 'walk' : peace ? 'speak_joy' : 'idle', shimon, march ? [209, 0] : undefined, 7);
  const p = new Parts();
  if (march) {
    p.turn(s.m.wood, [[0, -0.4], [0.024, -0.4], [0.038, 0.43], [0, 0.43]]);
    p.turn(s.m.bronze, [[0, 0.36], [0.05, 0.36], [0.09, 0.53], [0, 0.53]]);
    const handle = p.finish(s, 'Processional torch');
    p.turn(s.m.fireCore, [[0, 0], [0.074, 0.065], [0.04, 0.21], [0, 0.35]]);
    p.add(s.own(createSoftGlowMaterial(0xffac44, 0.18)), new THREE.SphereGeometry(0.3, 12, 8), 0, 0.13);
    const flame = p.finish(s, 'Torch flame');
    for (const side of sides) for (let i = 0; i < 8; i++) {
      const x = 200 + i % 2 * 4, z = side * (2 + i * 1.28);
      // Outside the sanctuary, only Shimon wears priestly vestments (eis la'asos); attendants wear civilian_ezra.
      const man = s.actor('pilgrim_herodian', x, floorAt(x, z), z, 230, z, 'walk', undefined, [x + 3, z], 7, undefined, 'civilian_ezra');
      if (i % 2 === 0) s.elder(man, 'pilgrim_herodian', 'civilian_ezra');
      const torch = handle.clone(), tip = flame.clone();
      tip.position.y = 0.52;
      torch.add(tip);
      s.hold(man, torch);
      s.frames.push(t => {
        man.rightArm.rotation.x = -0.8;
        man.rightForearm.rotation.x = -1.22;
        tip.scale.y = 1 + 0.17 * sin(11 * t + i * side);
        tip.rotation.z = 0.12 * cos(t * 7 + i);
      });
    }
    return;
  }
  const kingX = peace ? 198 : bows ? 213 : 216;
  const kingZ = peace ? 1.5 : 0;
  const king = s.actor('king_agrippas', kingX, floorAt(kingX, kingZ), kingZ,
    peace ? 194 : 204, peace ? -1.5 : 0, bows ? 'prostrate' : peace ? 'idle' : 'speak_joy',
    label('Alexander of Macedon', 'אלכסנדר מוקדון'));
  s.safeClothTint(king, 0x4d1e3e, tintCache, 'recolor');
  // Compact purple chlamys cloak (trimmed Z radius prevents floor clipping during prostration).
  p.add(s.surface(0x652045), new THREE.SphereGeometry(1, 20, 12).scale(0.26, 0.11, 0.135).rotateZ(-0.19), 0, 0.57);
  p.add(s.m.bronze, new THREE.SphereGeometry(0.034, 12, 8), -0.16, 0.60, 0.115);
  king.torso.add(p.finish(s, 'Purple chlamys with bronze clasp'));
  if (peace || bows) {
    const elders: DetailedHumanRig[] = [];
    for (const side of sides) for (let i = 0; i < 3; i++) {
      const ex = (peace ? 192 : 201) - i * 2, ez = side * (2 + i * 2.4);
      const escort = s.actor('pilgrim_herodian', ex, floorAt(ex, ez), ez, peace ? 198 : 213, 0,
        peace ? (i === 0 ? 'speak_joy' : 'idle') : 'idle', undefined, undefined, undefined, undefined, 'civilian_ezra');
      if (i < 2) s.elder(escort, 'pilgrim_herodian', 'civilian_ezra');
      if (peace) {
        elders.push(escort);
        const mx = 202 + i * 3, mz = side * (2 + i * 3);
        const man = s.actor('pilgrim_herodian', mx, floorAt(mx, mz), mz, 194, 0, 'idle', undefined, undefined, undefined, undefined, 'civilian_ezra');
        if (!i) s.elder(man, 'pilgrim_herodian', 'civilian_ezra');
        s.safeClothTint(man, 0x4e5562, tintCache, 'recolor');
      }
    }
    if (peace) {
      s.frames.push((t) => {
        shimonRig.head.rotation.x = 0.05 * sin(t * 1.4);
        king.head.rotation.x = 0.045 * sin(t * 1.2 + 1.0);
        elders.forEach((e, idx) => { e.head.rotation.x = 0.04 * sin(t * 1.1 + idx); });
      });
    }
  }
  if (peace) return;
  if (bows) {
    chariot(s, 224, 4.5, floorAt(224, 4.5), true);
    p.turn(s.m.wood, [[0, -1.13], [0.021, -1.13], [0.019, 1.11], [0, 1.11]]);
    p.turn(s.m.bronze, [[0, 1.05], [0.03, 1.05], [0.067, 1.16], [0, 1.43]]);
    const spear = p.finish(s, 'Bronze spear');
    // Plain round bronze-rimmed wooden Macedonian shield (zero pagan emblem).
    const sp = new Parts();
    sp.add(s.m.wood, new THREE.CylinderGeometry(0.32, 0.32, 0.03, 24).rotateX(east), 0, 0, 0);
    sp.add(s.m.bronze, new THREE.TorusGeometry(0.32, 0.026, 8, 28), 0, 0, 0);
    sp.add(s.m.bronze, new THREE.SphereGeometry(0.065, 12, 8).scale(1, 1, 0.45), 0, 0, 0.02);
    const shield = sp.finish(s, 'Plain bronze-rimmed wooden shield');
    for (const side of sides) for (let i = 0; i < 3; i++) {
      const gx = 221 + 3 * i, gz = side * (7 + i);
      const guard = s.actor('pilgrim_herodian', gx, floorAt(gx, gz), gz, 213, 0, 'hold_spear', undefined, undefined, undefined, undefined, 'civilian_ezra');
      s.safeClothTint(guard, 0x4e5562, tintCache, 'recolor');
      s.hold(guard, spear.clone());
      s.hold(guard, shield.clone(), 'left');
    }
  } else {
    chariot(s, 226, 5, floorAt(226, 5), true);
    sunbeams(s, [204, pave, 0], 14);
    for (const [x, z] of [[219.5, -3.2], [218.5, 2.1], [220.5, -0.8]]) {
      const general = s.actor('pilgrim_herodian', x, floorAt(x, z), z, 216, 0, 'idle', undefined, undefined, undefined, undefined, 'civilian_ezra');
      s.safeClothTint(general, 0x4e5562, tintCache, 'recolor');
      s.frames.push(t => {
        general.head.rotation.y = 0.24 * sin(t + z);
        general.leftForearm.rotation.x = -1.26 + 0.13 * cos(t + x);
      });
    }
    s.frames.push(t => { king.head.rotation.y = 0.42 * sin(t * 0.9); });
  }
}

function royalLetter(s: Stage, spread: boolean) {
  const p = new Parts(), vellum = s.surface(0xffedc7), ink = s.surface(0x48272a), wax = s.surface(0x8a3023);
  p.box(vellum, [0.64, 0.012, 0.40], [0, 0, 0]);
  for (const side of sides) {
    p.box(ink, [0.02, 0.003, 0.36], [side * 0.255, 0.007, 0]);
    if (!spread) {
      p.box(ink, [0.012, 0.005, 0.09], [side * 0.18, 0.009, 0.17]);
      p.add(wax, new THREE.CylinderGeometry(0.028, 0.03, 0.016, 16), side * 0.18, 0.017, 0.17);
      p.add(vellum, new THREE.CylinderGeometry(0.032, 0.032, 0.41, 16).rotateX(east), side * 0.32, 0.028);
    }
  }
  for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++)
    p.box(ink, [0.072 + 0.02 * sin(i + j), 0.002, 0.006], [j * 0.105 - 0.16, 0.007, i * 0.042 - 0.125]);
  return p.finish(s, 'Royal letter');
}

function chizkiyahu(s: Stage, id: string) {
  const name = label('King Chizkiyahu', 'חזקיהו המלך');
  const tintCache = new Map<string, THREE.BufferGeometry>();
  if (id === 'chizkiyahu_scroll') {
    s.replaceFixed('Bayis Rishon', 'blessing-1', 'blessing--1');
    // A king of the House of David is still a Yisrael: he comes in by the east gate and stops in Ezras Yisrael (Keilim 1:8-9).
    const king = s.actor('king_shlomo', 26, court, 0, -55.5, 0, 'walk', name, [16, 0], 9);
    s.safeClothTint(king, 0x5c4c3d, tintCache, 'recolor');
    const letter = royalLetter(s, false);
    letter.scale.setScalar(0.68);
    letter.position.x = 0.14;
    letter.rotation.x = -0.52;
    s.hold(king, letter);
    s.frames.push(t => {
      king.leftArm.rotation.x = king.rightArm.rotation.x = -0.55;
      king.leftForearm.rotation.x = king.rightForearm.rotation.x = -1.1;
      king.head.rotation.x = 0.29 + 0.04 * sin(t);
    });
    for (const side of sides) s.actor('kohen_white', 11.8, court, side * 5.2, 22, 0);
    return;
  }
  const prayer = id === 'chizkiyahu_spread_letter', morning = id === 'chizkiyahu_deliverance';
  if (morning) {
    s.replaceFixed('Bayis Rishon', 'silver-1', 'silver--1', 'blessing-1', 'blessing--1', 'usher-1', 'usher--1',
      'music-1-0', 'music-1-1', 'music-1-2', 'music-1-3', 'music--1-0', 'music--1-1', 'music--1-2', 'music--1-3');
  } else if (!prayer) {
    s.replaceFixed('Bayis Rishon', 'blessing-1', 'blessing--1', 'service-1', 'service--1');
  }
  const kx = morning ? 14.5 : 16;
  const lookX = prayer || morning ? -55.5 : 18.5;
  const lookZ = prayer || morning ? 0 : -2.5;
  const king = s.actor('king_shlomo', kx, court, 0, lookX, lookZ,
    prayer ? 'pray_arms_up' : morning ? 'cheer' : 'idle', name);
  if (prayer || !morning) s.safeClothTint(king, 0x5c4c3d, tintCache, 'recolor');
  if (!morning) s.put(royalLetter(s, true), 14.2, court + 0.0125, 0, east);
  if (prayer || morning) {
    const shafts = sunbeams(s, [morning ? 14.5 : 13.6, court, 0], morning ? 16 : 10);
    if (prayer) (shafts.material as THREE.ShaderMaterial).uniforms.uOpacity.value = 0.036;
  }
  if (prayer) return;
  const prophet = civilian(s, 'civilian_rishon', [morning ? 16.5 : 18.5, court, morning ? -3.0 : -2.5],
    kx, 0, morning ? 'daven' : 'speak_joy', label('Yeshayahu HaNavi', 'ישעיהו הנביא'));
  s.elder(prophet, 'pilgrim_biblical', 'civilian_rishon');
  if (morning) musicians(s, true);
  const citizenDyes = [0xd8cbb2, 0xc4ceb4, 0xdfcda4, 0xbec7d4, 0xdec2ad, 0xcfc4ae] as const;
  for (const side of sides) for (let i = 0; i < (morning ? 6 : 2); i++) {
    if (!morning) {
      const k = s.actor('kohen_white', 13, court, side * (2.5 + i * 3.0), kx, 0);
      s.elder(k, 'kohen_white');
      continue;
    }
    // Beyond |z| = 8 the raised Duchan fills x 18 to 22, so those citizens stand on the court floor behind it.
    const cx = i % 2 === 0 ? 16.5 : i > 2 ? 23.8 : 19.7;
    const cz = side * (2.2 + i * 2.1);
    const citizen = civilian(s, 'civilian_rishon', [cx, court, cz], kx, 0, 'cheer');
    s.safeClothTint(citizen, citizenDyes[i % citizenDyes.length]!, tintCache);
  }
}

function yeshayahuVision(s: Stage, id: string) {
  s.replaceFixed('Bayis Rishon', 'kohen_gadol_bigdei_zahav_incense_offering', 'lights', 'bread');
  const coal = id === 'yeshayahu_glowing_coal';
  const ready = id === 'yeshayahu_hineni';
  const px = coal ? -84 : ready ? -82 : -78;
  // Inaugural prophecy of young Yeshayahu (no elder grey beard); warm rim-glow marks prophetic vision.
  const prophet = civilian(s, 'civilian_rishon', [px, devir, 0],
    -95, 0, ready ? 'pray_arms_up' : 'daven', label('Yeshayahu HaNavi (Vision)', 'ישעיהו הנביא (במראה הנבואה)'));
  const rim = s.put(new THREE.Mesh(s.own(new THREE.RingGeometry(0.42, 0.54, 32).rotateX(-east)),
    s.glow(0xffd27a, 0.22)), px, devir + 0.015, 0);
  rim.name = 'Vision stance glow';
  if (coal) {
    // Ember drawn via gilded tongs (melkachayim) from the outer Azarah altar through the east doorway (Rashi Yeshayahu 6:6).
    const tp = new Parts();
    tp.add(s.m.gold, new THREE.CylinderGeometry(0.012, 0.012, 0.42, 10).rotateZ(east), 0.21, 0.025, 0);
    tp.add(s.m.gold, new THREE.CylinderGeometry(0.012, 0.012, 0.42, 10).rotateZ(east), 0.21, -0.025, 0);
    tp.add(s.m.gold, new THREE.TorusGeometry(0.026, 0.009, 8, 16, PI).rotateZ(-east), 0.42, 0, 0);
    tp.add(s.m.fireCore, new THREE.SphereGeometry(0.032, 14, 10), 0, 0, 0);
    const tongs = s.put(tp.finish(s, 'Glowing coal in gilded tongs'), -74, 2.8, 0);
    const glow = buildCloudGlow(s, [-74, 2.8, 0], [0.24, 0.22, 0.22], 0xffad35, 0.28);
    s.frames.push((t, time) => {
      const u = smoothstep(time, 0.6, 8);
      tongs.position.set(lerp(-74, -84.42, u) * AMAH, (2.8 + 0.4 * u + 0.7 * sin(PI * u)) * AMAH, 0);
      glow.position.copy(tongs.position);
      glow.scale.setScalar(1 + 0.075 * sin(9 * t));
      prophet.torso.rotation.x = u > 0.7 ? 0.06 : 0.14 * sin(PI * u);
      prophet.head.rotation.x = u > 0.7 ? -0.14 : 0.06;
    });
    return;
  }
  // Shaft dimensions are metres, their origins are in amos.
  if (id === 'yeshayahu_kadosh_smoke') {
    sunbeams(s, [-95, devir, 0], 29 * AMAH, true);
    const smoke = s.own(createVolumePlume({
      mode: 'ketores_cloud', name: 'Visionary glory smoke', base: [0, 0.2, 0],
      size: [12, 10, 8], colorA: 0xfff3dc, colorB: 0xd4be92, glow: 0xffd27a, density: 1.8, rise: 0.14,
    }));
    const mist = s.put(smoke.mesh, -95, devir, 0);
    s.frames.push((t, time) => {
      const swell = smoothstep(time, 0, 6);
      mist.scale.setScalar(0.55 + 0.45 * swell);
      smoke.update(t);
      const tremor = smoothstep(time, 0.5, 4.5);
      prophet.root.position.x = px * AMAH + 0.008 * sin(29 * t) * tremor;
      prophet.torso.rotation.x = 0.28 + 0.06 * tremor;
      prophet.head.rotation.x = 0.36 + 0.06 * tremor;
    });
    return;
  }
  for (const x of ready ? [-108, -99, -90, -82] : [-86, -96]) sunbeams(s, [x, devir, 0], 29 * AMAH);
}

function coveredAron(s: Stage) {
  const p = new Parts();
  const blue = s.surface(0x234b99);
  const hem = s.surface(0x17366d);
  // Menachos 98b: 2.5-amah length runs N-S between poles 2.64 amos apart (aronPoleX).
  p.box(blue, [0.74, 0.79, 1.22], [0, 0.32, 0]);
  for (const sign of sides) {
    const z = sign * aronPoleX;
    p.add(s.m.gold, new THREE.CylinderGeometry(0.036, 0.036, 3.02, 16).rotateZ(east), 0, 0, z);
    p.box(hem, [0.77, 0.045, 0.024], [0, -0.08, z]);
    for (let i = -3; i <= 3; i++) p.add(blue, new THREE.CylinderGeometry(0.026, 0.052, 0.79, 10), i * 0.11, 0.32, sign * 0.60);
    for (let i = -4; i <= 4; i++) p.add(blue, new THREE.CylinderGeometry(0.026, 0.052, 0.79, 10), sign * 0.37, 0.32, i * 0.14);
  }
  const ark = s.put(p.finish(s, 'Techeiles travel covering and gilded Badim'), -80, shilohCourt, 0);
  const bearers: DetailedHumanRig[] = [];
  for (const sign of sides) {
    const z = sign * 1.65;
    for (const x of [-82.5, -77.5]) {
      const man = s.actor('kohen_white', x, shilohCourt, z, -60, z, 'walk', undefined, [x + 6, z], 10);
      bearers.push(man);
      const arm = sign > 0 ? man.leftArm : man.rightArm;
      const elbow = sign > 0 ? man.leftForearm : man.rightForearm;
      s.frames.push(t => {
        arm.rotation.set(-0.66, 0, 0);
        elbow.rotation.set(-2.24, 0, 0);
        man.leftLeg.rotation.x = 0.18 * sin(t * 2.8);
        man.rightLeg.rotation.x = -man.leftLeg.rotation.x;
      });
    }
    s.actor('kohen_white', -77, shilohCourt, sign * 3.0, -60, sign * 3.0, 'walk',
      sign < 0 ? label('Chofni', 'חפני') : label('Pinchas', 'פינחס'), [-71, sign * 3.0], 10);
    for (const x of [-84, -80, -76]) {
      const elder = civilian(s, 'civilian_shiloh', [x, shilohCourt, sign * 7], -79, 0, 'daven');
      s.elder(elder, 'pilgrim_biblical', 'civilian_shiloh');
    }
  }
  s.frames.push(() => {
    ark.position.x = (bearers[0].root.position.x + bearers[1].root.position.x) / 2;
    ark.position.y = (shilohCourt + 0.62 / AMAH) * AMAH + bearers[0].torso.position.y;
  });
}

function shilohCapture(s: Stage, id: string) {
  // Always hide the duplicate Aron inside Devir and the ambient Kohen Gadol / Birkas Kohanim / gate ushers.
  s.replaceFixed('Mishkan Shiloh', 'copy: Aron HaBris', 'copy: Aron poles',
    'kohen_gadol_bigdei_zahav_incense_offering', 'blessing--1', 'blessing-1', 'usher--1', 'usher-1');
  if (id === 'shiloh_aron_taken') return coveredAron(s);
  const quiet = id === 'shiloh_quiet_stone';
  const news = id === 'shiloh_runner_news';
  if (news || quiet) {
    s.replaceFixed('Mishkan Shiloh', 'wash-east', 'wash-south', 'lights', 'bread',
      'watch-fire', 'ramp-0', 'ramp-1', 'service-1', 'embers');
  }
  if (quiet) s.replaceFixed('Mishkan Shiloh', 'altar-fire');
  // Shmuel I 4:13, 4:18: Eli waits on his seat beside the road, outside the east gate. The model draws the seat.
  const seat = SHILOH_ELI_SEAT;
  if (quiet) {
    oilLamp(s, seat.x + 1.9, seat.z - 1.7);
  } else {
    const eli = eliOnHisSeat(s);
    s.frames.push((t, time) => {
      if (news) {
        const fall = smoothstep(time, 5.5, 7.6);
        eli.head.rotation.y = 0;
        eli.torso.rotation.x = lerp(0, -1.25, fall);
        eli.torso.position.y = lerp(0.54, 0.28, fall);
        eli.root.position.z = (seat.z + 0.85 * fall) * AMAH; // clear backrest sideways
      } else {
        eli.torso.rotation.z = 0.018 * sin(5 * t);
      }
    });
  }
  if (news) {
    const runner = s.actor('pilgrim_biblical', -24, shilohCourt, seat.z, seat.x, seat.z, 'walk',
      label('Benjamite Runner', 'איש בנימין'), [seat.x + 3.5, seat.z], 2.8, undefined, 'civilian_shiloh');
    travelMantle(s, runner, false);
    // Earth on his head (Shmuel I 4:12).
    const earth = s.surface(0x70553d);
    runner.head.add(new THREE.Mesh(s.own(new THREE.SphereGeometry(0.08, 8, 5).scale(1.2, 0.45, 1.1)), earth).translateY(0.18));
    s.frames.push((t, time) => {
      const arrived = smoothstep(time, 2.8, 3.2);
      runner.torso.rotation.x = 0.22 * (1 - 0.35 * arrived);
      runner.rightArm.rotation.x = arrived * (-0.95 + 0.14 * sin(t * 5));
      runner.leftArm.rotation.x = arrived * (-0.65 - 0.14 * sin(t * 5));
    });
  }
  for (let i = 0; i < (quiet ? 6 : 4); i++) {
    const x = -30.5 + (i % 3) * 2.8;
    const z = i < 3 ? 2.0 : 9.4 + (i % 2) * 1.6;
    const watcher = civilian(s, 'civilian_shiloh', [x, shilohCourt, z], quiet ? seat.x : news ? -34 : -20,
      quiet || news ? seat.z : 4.0, news ? 'daven' : 'idle');
    if (quiet) s.frames.push(() => { watcher.head.rotation.x = 0.36; });
  }
}

function travelMantle(s: Stage, man: DetailedHumanRig, pouch: boolean) {
  const p = new Parts();
  const wool = s.surface(pouch ? 0x994a28 : 0xbe8d4c);
  p.add(wool, new THREE.SphereGeometry(1, 18, 12).scale(0.236, 0.5, 0.095), 0, 0.09, -0.134);
  p.add(wool, new THREE.SphereGeometry(1, 16, 10).scale(0.247, 0.085, 0.163), 0, 0.49, 0);
  if (pouch) {
    const leather = s.surface(0x63351f);
    p.add(leather, new THREE.BoxGeometry(0.034, 0.69, 0.024).rotateZ(-0.53), 0, 0.25, 0.142);
    p.add(leather, new THREE.SphereGeometry(1, 14, 10).scale(0.108, 0.131, 0.063), -0.17, -0.075, 0.139);
    p.box(s.m.bronze, [0.046, 0.036, 0.014], [-0.17, -0.04, 0.202]);
  } else {
    // Hip-length torn ochre wrap (avoids clipping legs during run; dark slit marks torn garment, Shmuel I 4:12).
    p.add(wool, new THREE.CylinderGeometry(0.17, 0.21, 0.38, 18).scale(1, 1, 0.82), 0, 0.26, 0);
    const tear = s.surface(0x3a2a1c);
    p.box(tear, [0.028, 0.22, 0.02], [0.03, 0.32, 0.165]);
  }
  man.torso.add(p.finish(s, pouch ? 'Judean cloak and sling pouch' : 'Torn dusty ochre wrap'));
}

function loaves(p: Parts, crust: Surface, count: number, x: number, base: number) {
  // Menachos 11:4-5: 5 x 5 tefachim (0.40 x 0.40 m), upright horns 7 etzbaos (0.14 m).
  for (let i = 0; i < count; i++) {
    const y = base + 0.14 * i;
    p.box(crust, [0.40, 0.044, 0.40], [x, y + 0.022, 0]);
    for (const sign of sides) {
      p.box(crust, [0.045, 0.074, 0.40], [x + sign * 0.178, y + 0.081, 0]);
      p.add(crust, new THREE.CylinderGeometry(0.023, 0.023, 0.40, 10).rotateX(east),
        x + sign * 0.178, y + 0.118, 0);
    }
  }
}

function removalTable(s: Stage) {
  // Per Mishnah Menachos 11:7, outgoing Lechem HaPanim is placed on gold (ma'alin b'kodesh), Torah 2 x 1 amah (0.96 x 0.48 m), floor 0.052 inside Mishkan tent.
  const floorIn = 0.052;
  const p = new Parts();
  const crust = s.surface(0xd89339);
  const frankincense = s.surface(0xf6edd6);
  p.box(s.m.gold, [0.96, 0.085, 0.48], [0, 0.73, 0]);
  for (const sign of sides) {
    for (const side of sides) {
      p.turn(s.m.gold, [[0, 0], [0.078, 0], [0.078, 0.07], [0.048, 0.12], [0.04, 0.58],
        [0.084, 0.65], [0.084, 0.69], [0, 0.69]], sign * 0.36, 0, side * 0.16);
      // Four golden forked senifim standing beside the stacks (Menachos 94b, 97a; no 28 kanim on Shabbos).
      p.box(s.m.gold, [0.032, 1.48, 0.032], [sign * 0.46, 0.74, side * 0.24]);
    }
    loaves(p, crust, 6, sign * 0.22, 0.7725);
    // Two golden bazichim filled with frankincense (Vayikra 24:7; Menachos 11:5, 11:7).
    p.turn(s.m.gold, [[0, 0], [0.03, 0], [0.052, 0.042], [0.056, 0.055], [0.046, 0.055], [0.025, 0.015], [0, 0.015]], sign * 0.22, 1.615, 0);
    p.turn(frankincense, [[0, 0], [0.044, 0.008], [0.025, 0.032], [0, 0.042]], sign * 0.22, 1.635, 0);
    buildCloudGlow(s, [-103.0 + sign * 0.22 / AMAH, floorIn + 1.72 / AMAH, -3.0],
      [0.18, 0.28, 0.18], 0xffdc94, 0.07);
  }
  s.put(p.finish(s, 'Golden removal table and twelve warm loaves'), -103.0, floorIn, -3.0);
}

function novGift(s: Stage, sword: boolean) {
  const p = new Parts();
  const linen = s.surface(0xfff9eb);
  if (sword) {
    // Tapered linen-wrapped Goliath broadsword (standalone inaccurate blue Ephod slab removed; Achimelech wears the authentic Bigdei Zahav Ephod).
    p.box(linen, [0.92, 0.119, 0.075], [0.0, 0, 0]);
    p.add(linen, new THREE.ConeGeometry(0.068, 0.34, 4).rotateY(PI / 4).rotateZ(-east), 0.62, 0, 0);
    p.box(linen, [0.075, 0.14, 0.36], [-0.46, 0, 0]);
    p.add(linen, new THREE.CylinderGeometry(0.046, 0.046, 0.28, 14).rotateZ(east), -0.62, 0, 0);
    const band = s.surface(0xe1d5ba);
    for (let i = 0; i < 9; i++) p.box(band, [0.024, 0.126, 0.082], [-0.34 + i * 0.12, 0, 0], 0.24);
  } else {
    p.box(linen, [0.53, 0.05, 0.48], [0, 0, 0]);
    for (const sign of sides) {
      p.box(linen, [0.53, 0.19, 0.044], [0, 0.10, sign * 0.218]);
      p.box(linen, [0.045, 0.14, 0.46], [sign * 0.24, 0.07, 0]);
    }
    loaves(p, s.surface(0xd89339), 5, 0, 0.025);
    // Draped top linen wrap over the loaves.
    p.box(linen, [0.48, 0.025, 0.44], [0, 0.725, 0]);
  }
  return p.finish(s, sword ? 'Linen-wrapped broadsword' : 'Five loaves in white linen');
}

function nov(s: Stage, id: string) {
  // Nov was a portable tent sanctuary in the Binyamin hills (Zevachim 118b); staged in the Givon Ohel Moed model with Givon ambient staff hidden.
  s.replaceFixed('Bamah Gedolah · Givon',
    'kohen_gadol_bigdei_zahav_incense_offering', 'bread', 'lights', 'blessing--1', 'blessing-1',
    'wash-east', 'wash-south', 'usher--1', 'usher-1', 'watch-fire', 'ramp-0', 'ramp-1', 'service-1', 'embers',
    'silver--1', 'silver-1', 'music-1-1', 'givon-kinnor', 'givon-song', 'givon-pilgrim');
  const arrival = id === 'nov_david_arrives';
  const table = id === 'nov_warm_loaves';
  const sword = id === 'nov_sword_ephod';
  const priest = label('Achimelech HaKohen', 'אחימלך הכהן');
  if (table) {
    removalTable(s);
    const inspecting = s.actor('kohen_gadol_zahav', -101.4, 0.052, -1.6, -103.0, -3.0, 'idle', priest);
    s.frames.push(t => { inspecting.head.rotation.x = 0.22 + 0.035 * sin(t); });
    return;
  }
  // David meets Achimelech in the open east of the courtyard Masach (x = -29), clear of its cords and pegs (x <= -26).
  const x = arrival ? -18.2 : sword ? -19.0 : -18.6;
  const z = sword ? 1.8 : 0;
  const px = arrival ? -23.4 : -22.2;
  const pz = sword ? 1.8 : 0;
  const young = civilian(s, 'civilian_shiloh', [x, sand, z], px, pz, 'idle', label('David', 'דוד'));
  travelMantle(s, young, true);
  const kohen = s.actor('kohen_gadol_zahav', px, sand, pz, x, z, arrival ? 'walk' : 'idle', priest,
    arrival ? [-21.2, 0] : undefined, 4);
  if (arrival) {
    for (const side of sides) s.actor('kohen_white', -24.8, sand, side * 2.3, x, z);
    s.frames.push(() => {
      young.torso.rotation.x = 0.19;
      young.head.rotation.x = 0.22;
      kohen.leftArm.rotation.x = kohen.rightArm.rotation.x = -1.08;
      kohen.leftForearm.rotation.x = kohen.rightForearm.rotation.x = -1.35;
    });
    return;
  }
  if (!sword) for (const at of [-2.3, 0, 2.3]) s.actor('kohen_white', -25.0, sand, at, x, z);
  const gift = s.put(novGift(s, sword), (px + x) / 2, sand, (pz + z) / 2, Math.atan2(pz - z, x - px));
  if (sword) gift.scale.x = 0.79;
  const palm = new THREE.Vector3();
  const pair = [kohen, young];
  s.frames.push((_, time) => {
    const lift = smoothstep(time, 0.4, 3.6);
    let height = 0;
    for (const man of pair) {
      man.leftArm.rotation.x = man.rightArm.rotation.x = -0.73 - 0.28 * lift;
      man.leftForearm.rotation.x = man.rightForearm.rotation.x = -0.56;
      // Positive leftArm.z and negative rightArm.z spread arms outward (never cross midline).
      man.leftArm.rotation.z = sword ? 0.14 : 0.08;
      man.rightArm.rotation.z = sword ? -0.14 : -0.08;
      man.head.rotation.x = 0.23;
      man.root.updateMatrixWorld(true);
      man.rightForearm.localToWorld(palm.set(0, -0.317, 0.015));
      height += s.host.stageGroup.worldToLocal(palm).y;
    }
    gift.position.y = height / 2 + (sword ? 0.048 : 0.025);
  });
}

function givon(s: Stage, id: string) {
  const shlomo = label('King Shlomo', 'שלמה המלך');
  if (id === 'givon_dawn_builder') {
    // Melachim I 3:15 / Divrei HaYamim II 1:4: Jerusalem before the Aron in David's tent, offerings & royal feast (era bayis_rishon, hideTemple: true).
    buildSummit(s, -10, false);
    s.put(buildZionTent(s), -18, court, 0);
    const ark = s.put(buildDavidAronProp(s), -18, court, 0);
    carryDavidAron(s, ark, court, { from: -18, travel: 0, duration: 0, setDown: { start: 0, end: 0.01 } });
    const king = s.actor('king_shlomo', -12.5, court, 0, -18, 0, 'daven', shlomo);
    king.root.scale.setScalar(0.86);
    altarFire(s, -9.5, 4.2);
    // Low feast table with bread & bronze pitchers ("makes a feast for all his servants").
    const fp = new Parts();
    fp.box(s.m.wood, [1.8, 0.08, 0.85], [0, 0.68, 0]);
    for (const a of sides) for (const b of sides) fp.box(s.m.wood, [0.09, 0.64, 0.09], [a * 0.78, 0.32, b * 0.32]);
    const bread = s.surface(0xd99e4b);
    for (let i = -1; i <= 1; i++) fp.add(bread, new THREE.SphereGeometry(0.14, 10, 8).scale(1, 0.45, 1), i * 0.42, 0.76, 0.14);
    for (const sxOff of [-0.3, 0.3]) fp.turn(s.m.bronze, [[0, 0], [0.06, 0], [0.08, 0.12], [0.03, 0.22], [0.045, 0.26], [0, 0.26]], sxOff, 0.72, -0.2);
    s.put(fp.finish(s, 'Royal feast table'), -9.5, court, -4.2);
    // Mixed priests, elders & younger servants (not all cloned elders).
    for (const side of sides) for (let i = 0; i < 4; i++) {
      const x = -5.5 + (i % 2) * 2.2;
      const z = side * (2.6 + i * 1.9);
      if (i === 0) s.actor('kohen_white', x, court, z, -18, 0, 'daven');
      else if (i === 3) s.elder(civilian(s, 'civilian_rishon', [x, court, z], -12.5, 0), 'pilgrim_biblical', 'civilian_rishon');
      else civilian(s, 'civilian_rishon', [x, court, z], -12.5, 0, i === 1 ? 'speak_joy' : 'idle');
    }
    return;
  }
  // Retain Betzalel’s living hearth, including its alternate height. Clear nested daytime stations.
  const floor = 0.04;
  s.replaceFixed('Bamah Gedolah · Givon', 'watch-fire', 'ramp-0', 'ramp-1', 'service-1', 'embers',
    'wash-east', 'wash-south', 'blessing--1', 'blessing-1', 'usher--1', 'usher-1',
    'lights', 'bread', 'kohen_gadol_bigdei_zahav_incense_offering', 'silver--1', 'silver-1', 'music-1-1',
    'givon-kinnor', 'givon-song', 'givon-pilgrim');
  if (id === 'givon_thousand_olos') {
    const youngKing = s.actor('king_shlomo', -50, floor, 1.5, mx, 0, 'daven', shlomo);
    youngKing.root.scale.setScalar(0.86);
    const logProp = s.own(new THREE.CylinderGeometry(0.055, 0.055, 0.56, 8).rotateZ(east));
    for (const side of sides) {
      const priest = s.actor('kohen_white', side > 0 ? mx + 3.6 : mx - 3.6, floor, side * 4.5, mx, 0);
      s.hold(priest, new THREE.Mesh(logProp, s.m.wood));
      s.frames.push(t => {
        priest.rightArm.rotation.x = -1.1 + 0.14 * sin(1.4 * t + side);
        priest.rightForearm.rotation.x = -0.85;
      });
      // Clear of Tapuach ash mound at (-54.1, -1.6, r=1.05).
      s.actor('kohen_white', -52.5, floor, side * 4.0, mx, 0, 'daven');
    }
    return;
  }
  const wisdom = id === 'givon_wisdom_granted';
  // Royal sleeping pallet beneath soft dream glow (no unmotivated outdoor Sefer Torah stand).
  const mp = new Parts();
  const matCloth = s.surface(0x7c3340), goldBorder = s.m.gold;
  mp.box(matCloth, [1.05, 0.08, 2.0], [0, 0.04, 0]);
  mp.box(goldBorder, [1.10, 0.04, 0.06], [0, 0.04, 1.0]);
  mp.box(goldBorder, [1.10, 0.04, 0.06], [0, 0.04, -1.0]);
  mp.add(s.surface(0xe6dcc7), new THREE.CylinderGeometry(0.11, 0.11, 0.72, 12).rotateZ(east), 0, 0.16, -0.78);
  s.put(mp.finish(s, 'Royal sleeping pallet'), -15, floor, -5);
  const youngKing = s.actor('king_shlomo', -15, floor + 0.08 / AMAH, -5, -90, -5, wisdom ? 'daven' : 'pray_arms_up', shlomo);
  youngKing.root.scale.setScalar(0.86);
  sunbeams(s, [-15, floor, -5], 10, true, wisdom ? 'widen' : 'slant');
  buildCloudGlow(s, [-15, 3, -5], [1.6, 2.9, 1.6]);
}

function foldedLinen(s: Stage, sash = false) {
  const p = new Parts(), cloth = s.surface(0xfff9ed);
  for (let i = 0; i < 3; i++) {
    p.box(cloth, [0.54 - i * 0.018, 0.038, 0.36], [0, 0.02 + i * 0.04, 0]);
    p.add(cloth, new THREE.CylinderGeometry(0.02, 0.02, 0.54 - i * 0.018, 10).rotateZ(east),
      0, 0.02 + i * 0.04, i === 1 ? -0.18 : 0.18);
  }
  if (sash) {
    p.box(cloth, [0.12, 0.132, 0.412], [0.09, 0.066, 0]);
    [0x334f88, 0x753863, 0xaa3936].forEach((color, i) => {
      p.box(s.surface(color), [0.018, 0.136, 0.416], [0.05 + i * 0.04, 0.068, 0]);
    });
  }
  return p.finish(s, sash ? 'Folded linen tunic and striped avnet' : 'Folded polishing linen');
}

function zechariah(s: Stage, id: string) {
  s.replaceFixed('Bayis Rishon', 'blessing-1', 'blessing--1', 'service-1', 'service--1', 'silver-1', 'silver--1');
  if (id === 'zechariah_teshuvah_lesson') {
    sunbeams(s, [11.5, court, 0], 12);
    for (let i = 0; i < 6; i++) {
      s.actor('kohen_white', 8, court, (i - 2.5) * 3, -68, 0, 'daven');
      civilian(s, 'civilian_rishon', [16.5, court, (i - 2.5) * 2.2], -68, 0, 'daven');
    }
    return;
  }
  const p = new Parts(), stone = s.surface(0xd2c1a5), edge = s.surface(0xe4d6be);
  for (let i = 0; i < 2; i++) {
    const width = 1.8 - i * 0.38, y = i * 0.24;
    p.box(stone, [width - 0.045, 0.20, width - 0.045], [0, y + 0.10, 0]);
    p.box(edge, [width, 0.04, width], [0, y + 0.22, 0]);
  }
  s.put(p.finish(s, 'Dressed limestone steps'), 11.5, court, 0);
  if (id === 'zechariah_solemn_dusk') {
    s.put(foldedLinen(s, true), 13.2, court, 0, 0.22);
    buildCloudGlow(s, [13.2, 0.5, 0], [0.91, 0.75, 0.91], 0xffad55, 0.16);
    for (const z of [-4.5, -1.8, 1.8, 4.5]) {
      const mourner = s.actor('kohen_white', 6.5, court, z, 13.2, 0);
      s.frames.push(() => { mourner.head.rotation.x = 0.37; });
    }
    return;
  }
  const tense = id === 'zechariah_tense_court';
  // Pure Bigdei Kehunah only (no wool mantle over priestly garments: yitur begadim / shatnez).
  s.actor('kohen_white', 11.5, court + 0.48 / AMAH, 0, 24, 0,
    tense ? 'idle' : 'speak_joy', label('Zechariah ben Yehoyada', 'זכריה בן יהוידע'));
  const king = s.actor('king_shlomo', 16.5, court, 0, 11.5, 0, 'idle', label('King Yoash', 'יואש המלך'));
  if (tense) s.frames.push((_, time) => { king.root.rotation.y = lerp(-east, 0.55, smoothstep(time, 1, 4)); });
  const nobleSpots: readonly [number, number][] = tense
    ? [[18.2, 1.8], [19.4, 3.6], [20.8, 5.2], [22.2, 6.6], [23.2, 2.8]]
    : [[18.2, 1.8], [19.4, 3.6], [20.8, 5.2], [22.2, 6.6]];
  for (const side of sides) nobleSpots.forEach(([x, absZ], i) => {
    const noble = civilian(s, 'civilian_rishon', [x, court, side * absZ], 11.5, 0);
    if (tense) s.frames.push((t, time) => {
      const u = smoothstep(time, 0.2 * i, 3 + 0.2 * i);
      noble.root.position.x = (x - 1.35 * u) * AMAH;
      const stride = u > 0.02 && u < 0.98 ? 0.36 * sin(t * 7 + i) : 0;
      noble.leftLeg.rotation.x = stride;
      noble.rightLeg.rotation.x = -stride;
    });
  });
}

function makePaleBrowMark(s: Stage) {
  const p = new Parts();
  p.add(s.own(new THREE.MeshBasicMaterial({ color: 0xfffbed })),
    new THREE.SphereGeometry(0.012, 16, 10).scale(1.15, 0.68, 0.30));
  const mark = p.finish(s, 'Pale brow mark');
  mark.position.set(0, 0.105, 0.0935);
  return mark;
}

function uziyahu(s: Stage, id: string) {
  s.replaceFixed('Bayis Rishon', 'kohen_gadol_bigdei_zahav_incense_offering', 'blessing--1', 'blessing-1', 'lights', 'bread');
  const name = label('King Uziyahu', 'עוזיהו המלך');
  const azaryahu = label('Azaryahu HaKohen Gadol', 'עזריהו הכהן הגדול');
  if (id === 'uziyahu_hasty_exit') {
    // He hurries east from the Ulam threshold, stopping west of the Rishon altar (x -27..+1).
    const king = s.actor('king_shlomo', -50, court, 0, -29.2, 0, 'walk', name, [-29.2, 0], 9.5);
    king.head.add(makePaleBrowMark(s));
    s.frames.push(() => { king.head.rotation.x = 0.34; });
    s.actor('kohen_gadol_zahav', -55, court, -2.5, -30.8, -2.5, 'walk', azaryahu, [-30.8, -2.5], 9.5);
    for (const side of sides) for (let i = 0; i < 3; i++) {
      const z = side * (6 - i * 2);
      s.actor('kohen_white', -52 - i * 2, court, z, -29.2 - i * 2.4, z, 'walk', undefined, [-29.2 - i * 2.4, z], 9.5);
    }
    return;
  }
  if (id === 'uziyahu_forehead_sign') {
    const king = s.actor('king_shlomo', -84, devir, 0, -95, 0, 'idle', name);
    const mark = makePaleBrowMark(s);
    king.head.add(mark);
    const flash = sunbeams(s, [-84, devir, 0], 9, true, 'warning');
    s.frames.push((_, time) => {
      const appear = smoothstep(time, 1.1, 1.42);
      mark.scale.setScalar(appear);
      const width = appear * (0.43 - 0.28 * smoothstep(time, 1.6, 3));
      flash.scale.set(width, 1, width);
      king.torso.rotation.x = -0.18 * appear + 0.13 * smoothstep(time, 1.6, 3);
      king.head.rotation.x = -0.15 * appear;
    });
    for (const z of [-1.8, 1.8, -3.8, 3.8]) {
      const leader = z === -1.8;
      const man = s.actor(leader ? 'kohen_gadol_zahav' : 'kohen_white', -81, devir, z, -84, 0, 'idle', leader ? azaryahu : undefined);
      s.frames.push((t, time) => { man.rightArm.rotation.x = -(1.6 + 0.11 * sin(5 * t + z)) * smoothstep(time, 1.4, 2); });
    }
    return;
  }
  const approach = id === 'uziyahu_proud_approach';
  const king = approach ? s.actor('king_shlomo', -41, court, 0, -56.5, 0, 'walk', name, [-56.5, 0], 9.5)
    : s.actor('king_shlomo', -93, devir, 0, -95, 0, 'idle', name);
  s.frames.push(t => {
    king.rightArm.rotation.x = -0.41 + 0.04 * sin(4 * t);
    king.rightForearm.rotation.x = -1.15;
  });
  s.hold(king, firepan(s, true, true));
  if (approach) {
    for (const side of sides) for (const x of [-38, -42])
      s.actor('kohen_white', x, court, side * 5, x - 11, side * 2.5, 'walk', undefined, [x - 11, side * 2.5], 9.5);
    return;
  }
  const leader = s.actor('kohen_gadol_zahav', -85, devir, 0, -93, 0, 'idle', azaryahu);
  s.frames.push((_, time) => { leader.rightArm.rotation.x = -1.15 - 0.42 * smoothstep(time, 0, 1); });
  for (const side of sides) for (const [x, z] of [[-89, 1.8], [-89, 3.8], [-90, 5.4], [-91, 2.2], [-91, 4.2]] as const)
    s.actor('kohen_white', x, devir, side * z, -93, 0);
}

function openGoldenDoors(s: Stage) {
  // Swing from the jambs at +/-4.98 amos into the recessed doorway, flush with the Ulam floor (0.12 amos).
  const p = new Parts(), width = 4.98 * AMAH, height = 19.80 * AMAH, thresh = 0.12;
  p.box(s.m.gold, [0.105, height, width], [0, height / 2, width / 2]);
  for (const z of [0.12, width - 0.12]) p.box(s.m.gold, [0.17, height, 0.14], [0, height / 2, z]);
  for (let i = 0; i <= 4; i++) {
    const y = 0.15 + i * (height - 0.3) / 4;
    p.box(s.m.gold, [0.18, 0.14, width], [0, y, width / 2]);
    if (i < 4) p.add(s.m.gold, new THREE.TorusGeometry(0.69, 0.046, 8, 32).rotateY(east), 0.055, y + 1.15, width / 2);
  }
  const leaf = p.finish(s, 'Raised gold door panels');
  for (const side of sides) {
    const door = s.put(leaf.clone(), first.house.x1, thresh, -side * 4.98);
    door.scale.z = side;
    s.frames.push((_, time) => { door.rotation.y = -side * east * smoothstep(time, 0.5, 6); });
  }
  const light = sunbeams(s, [first.house.x1, thresh, 0], 9);
  s.frames.push((_, time) => { light.scale.z = 0.04 + 0.96 * smoothstep(time, 0.5, 6); });
}

function greatPesach(s: Stage, id: string) {
  const name = label('King Chizkiyahu', 'חזקיהו המלך');
  if (id === 'chizkiyahu_open_doors') {
    // Keep King Chizkiyahu strictly outside Level 8 (Bein HaUlam VeLaMizbeach, Keilim 1:9; Rambam BHB 7:19).
    s.actor('king_shlomo', 14.5, court, 0, -68, 0, 'speak_joy', name);
    openGoldenDoors(s);
    const cloth = foldedLinen(s);
    cloth.scale.setScalar(0.36);
    for (const side of sides) {
      const walker = s.actor('kohen_white', -49, court, side, -64, side, 'walk', undefined, [-64, side], 9);
      s.frames.push(() => {
        walker.root.position.y = (walker.root.position.x <= -57 * AMAH ? 0.12 : 0.06) * AMAH;
      });
      for (const z of [3.5, 6]) s.actor('kohen_white', -49, court, side * z, -68, 0, 'daven');
      // Only Kohanim work on golden panels inside Level 8 (Bein HaUlam VeLaMizbeach), clear of Yachin & Boaz.
      for (const z of [2.6, 5.2]) {
        const worker = s.actor('kohen_white', -50.6, court, side * z, -52, side * z);
        const panel = new Parts();
        panel.box(s.m.gold, [0.06, 1.52, 0.88], [0, 0.82, 0]);
        panel.add(s.m.gold, new THREE.TorusGeometry(0.28, 0.025, 8, 24).rotateY(east), 0.035, 1.09);
        panel.box(s.m.wood, [0.16, 0.06, 0.96], [0, 0.03, 0]);
        for (const end of sides) panel.box(s.m.wood, [0.34, 0.05, 0.08], [0, 0.025, end * 0.42]);
        s.put(panel.finish(s, 'Gold facing under repair'), -52, court, side * z);
        s.frames.push(t => {
          worker.rightArm.rotation.x = -1.07 + 0.18 * sin(4 * t + z);
          worker.rightForearm.rotation.x = -0.52;
        });
        s.hold(worker, cloth.clone());
      }
    }
    return;
  }
  if (id === 'chizkiyahu_cleanse_house') {
    const p = new Parts();
    p.turn(s.m.gold, [[0, 0], [0.1, 0], [0.19, 0.085], [0.21, 0.12], [0.19, 0.12], [0.09, 0.015], [0, 0.015]]);
    p.turn(s.m.waterSpark, [[0.17, 0.095], [0, 0.095]]);
    const basin = p.finish(s, 'Gold washing basin');
    p.turn(s.m.gold, [[0, 0], [0.08, 0], [0.12, 0.14], [0.11, 0.21], [0.052, 0.28], [0.068, 0.34], [0.048, 0.34], [0.038, 0.28]], 0, -0.18, 0.17);
    p.add(s.m.gold, new THREE.TorusGeometry(0.079, 0.013, 8, 18).rotateY(east), 0, 0, 0.06);
    const pitcher = p.finish(s, 'Handled water pitcher');
    const cloth = foldedLinen(s);
    cloth.scale.setScalar(0.43);
    const dropMat = s.m.waterSpark;
    for (let i = 0; i < 4; i++) {
      const x = -37 + 3.6 * i;
      const priest = s.actor('kohen_white', x, court, 35, x, 32);
      const levi = s.actor('levi_choir', x, court, 32.8, x, 35);
      const isPour = i % 2 === 0;
      const tool = (isPour ? pitcher : cloth).clone();
      const drops = isPour ? s.put(s.instances(s.own(new THREE.SphereGeometry(0.016, 8, 6)), dropMat, 5), x, court + 1.65, 34) : null;
      const dm = new THREE.Matrix4();
      s.frames.push(t => {
        const stroke = sin(2.4 * t + i);
        priest.rightArm.rotation.x = -0.56;
        priest.rightForearm.rotation.x = -0.96;
        levi.leftArm.rotation.x = (isPour ? -0.97 : -0.78) - 0.17 * stroke;
        levi.leftForearm.rotation.x = isPour ? -0.95 : -0.78;
        tool.rotation.x = isPour ? 0.75 + 0.54 * stroke : 0;
        if (drops) {
          for (let d = 0; d < drops.count; d++) {
            const f = (t * 2.2 + d / drops.count + i * 0.2) % 1;
            drops.setMatrixAt(d, dm.makeScale(0.7, 1.35, 0.7)
              .setPosition(0.03 * sin(d * 3 + t), -0.32 * f, -0.05 * f));
          }
          drops.instanceMatrix.needsUpdate = true;
        }
      });
      s.hold(priest, basin.clone());
      s.hold(levi, tool, 'left');
    }
    sunbeams(s, [-38, 8.6, 46], 10);
    return;
  }
  if (id === 'chizkiyahu_runners_iyar') {
    s.actor('king_shlomo', 14.5, court, 0, 21, 0, 'speak_joy', name);
    const p = new Parts();
    p.add(s.surface(0xffeac2), new THREE.CylinderGeometry(0.041, 0.041, 0.39, 16));
    p.add(s.m.gold, new THREE.CylinderGeometry(0.044, 0.044, 0.037, 16));
    p.add(s.surface(0x982c27), new THREE.CylinderGeometry(0.03, 0.03, 0.017, 12).rotateX(east), 0, 0, 0.045);
    const letter = p.finish(s, 'Sealed royal proclamation');
    for (const side of sides) {
      const scribe = civilian(s, 'civilian_rishon', [15, court, side * 3], 19, side * 3);
      s.frames.push(t => { scribe.rightArm.rotation.x = -1.15 + 0.24 * sin(2 * t); });
      const sender = s.hold(scribe, new THREE.Group());
      for (const i of [0, 1]) {
        const z = side * (3 + 1.1 * i);
        const startX = 17 + i * 4;
        const runner = s.actor('pilgrim_biblical', startX, court, z, 24, z, i === 0 ? 'idle' : 'walk',
          side === -1 && !i ? label('Royal Runners', 'הרצים') : undefined, i === 0 ? undefined : [28, z], 6, undefined, 'civilian_rishon');
        s.frames.push(() => { runner.rightForearm.rotation.x = -1.15; });
        const scroll = letter.clone();
        const receiver = s.hold(runner, scroll);
        if (i === 0) {
          // Receive scroll before striding east through the gate (x = 17 -> 34), clamping outside floor to 0.03.
          s.frames.push((t, time) => {
            const turn = smoothstep(time, 0.3, 0.9);
            const runU = smoothstep(time, 0.9, 9.4);
            const px = lerp(startX, 34, runU);
            runner.root.position.x = px * AMAH;
            runner.root.position.y = (px > 28 ? 0.03 : court) * AMAH;
            runner.root.rotation.y = lerp(-east, east, turn);
            runner.rightArm.rotation.x = -0.85 * (1 - turn);
            const stride = runU > 0.01 && runU < 0.99 ? 0.55 * sin(t * 9) : 0;
            runner.leftLeg.rotation.x = stride;
            runner.rightLeg.rotation.x = -stride;
            sender.getWorldPosition(scroll.position);
            receiver.worldToLocal(scroll.position).multiplyScalar(1 - smoothstep(time, 0, 0.32));
          });
        }
      }
    }
    return;
  }
  // Halachically compliant Great Pesach assembly:
  // King at Ezras Yisrael border, Kohanim at x = 13, Levi'im on the Duchan, ALL Yisraelim strictly in Ezras Yisrael.
  s.replaceFixed('Bayis Rishon', 'silver-1', 'silver--1', 'blessing-1', 'blessing--1', 'usher-1', 'usher--1',
    'music-1-0', 'music-1-1', 'music-1-2', 'music-1-3', 'music--1-0', 'music--1-1', 'music--1-2', 'music--1-3');
  s.actor('king_shlomo', 14.5, court, 0, -68, 0, 'cheer', name);
  musicians(s, true, true);
  const tintCache = new Map<string, THREE.BufferGeometry>();
  const pilgrimDyes = [0xd8cbb2, 0xc4ceb4, 0xdfcda4, 0xbec7d4, 0xdec2ad] as const;
  for (const side of sides) for (let i = 0; i < 5; i++) {
    const px = i === 4 ? 23.8 : 16.5 + (i % 3) * 3.1; // the fifth stands behind the raised Duchan, never inside it
    const pz = side * (2.2 + i * 2.8);
    const pilgrim = civilian(s, 'civilian_rishon', [px, court, pz], 14.5, 0, 'cheer');
    s.safeClothTint(pilgrim, pilgrimDyes[i % pilgrimDyes.length]!, tintCache);
  }
  sunbeams(s, [14.5, court, 0], 14);
}

// II Melachim 22–23. Workmen receive the silver in Ezras Yisrael beside dressed stones.
function yoshiyahuRepairs(s: Stage) {
  s.replaceFixed('Bayis Rishon', 'blessing-1', 'blessing--1', 'service-1', 'service--1');
  const { wood, bronze, silver } = s.m;
  const cx = 19.6, cz = -26;
  const chest = new Parts();
  chest.box(wood, [0.92, 0.62, 0.56], [0, 0.34, 0]);
  for (const side of sides) {
    chest.box(wood, [0.98, 0.07, 0.28], [0, 0.685, side * 0.16]);
    chest.box(wood, [0.36, 0.07, 0.04], [side * 0.31, 0.685, 0]);
    chest.box(bronze, [0.072, 0.73, 0.61], [side * 0.34, 0.365, 0]);
    chest.box(bronze, [0.95, 0.054, 0.58], [0, 0.34 + side * 0.27, 0]);
    for (let i = 0; i < 5; i++) chest.add(bronze, new THREE.SphereGeometry(0.017, 8, 6), side * 0.34, 0.09 + i * 0.14, 0.305);
  }
  chest.box(bronze, [0.09, 0.19, 0.03], [0, 0.61, 0.31]);
  // Woven silver pouch resting beside the lock clasp.
  chest.add(s.surface(0xb9a27e), new THREE.SphereGeometry(0.065, 12, 8).scale(1.1, 0.85, 0.9), 0.2, 0.76, 0.06);
  s.put(chest.finish(s, 'Bronze-bound cedar donation chest'), cx, court, cz);

  const yard = new Parts(), stone = s.surface(0xe5d3ae);
  for (const side of sides) {
    for (const leg of sides) yard.add(wood, new THREE.BoxGeometry(0.11, 1.55, 0.1).rotateX(leg * 0.28),
      side * 1.28, 0.75, -0.52 - leg * 0.21);
    yard.box(wood, [0.14, 0.1, 0.92], [side * 1.28, 0.54, -0.52]);
    for (let row = 0; row < 3; row++) for (const offset of sides) {
      yard.box(stone, [0.78, 0.29, 0.58], [side * 2.54 + offset * 0.4, 0.145 + row * 0.29, 0.5]);
    }
  }
  for (let i = 0; i < 3; i++) yard.box(wood, [3.6, 0.085, 0.22], [0, 1.53, -0.75 + i * 0.23]);
  s.put(yard.finish(s, 'Trestle scaffold and dressed limestone'), cx, court, -29.5);
  for (const side of sides) {
    const priest = s.actor('kohen_white', cx + side * 1.65, court, cz, cx + side * 4, cz);
    const receiver = civilian(s, 'civilian_rishon', [cx + side * 4, court, cz], cx, cz);
    const coins = new Parts();
    for (let i = 0; i < 4; i++) coins.add(silver, new THREE.CylinderGeometry(0.036, 0.036, 0.008, 16), 0, 0.04 + i * 0.009);
    const payment = coins.finish(s, 'Silver for the workmen');
    const giver = s.hold(priest, payment), palm = s.hold(receiver, new THREE.Group(), 'left');
    s.frames.push((t, time) => {
      const reach = smoothstep(time, 0, 2);
      priest.rightArm.rotation.x = receiver.leftArm.rotation.x = -0.44 - reach * 0.55;
      priest.rightForearm.rotation.x = receiver.leftForearm.rotation.x = -0.72;
      palm.getWorldPosition(payment.position);
      giver.worldToLocal(payment.position).multiplyScalar(smoothstep(time, 2, 3));
      receiver.head.rotation.x = 0.24 + 0.04 * sin(t);
    });

    const mason = civilian(s, 'civilian_rishon', [cx + side * 4.8, court, -29.5], cx + side * 4.8, -27.5);
    const tool = new Parts();
    if (side < 0) {
      tool.box(wood, [0.86, 0.035, 0.05], [0.14, 0, 0]);
      for (let i = 0; i < 12; i++) tool.box(bronze, [0.009, 0.004, 0.04], [i * 0.07 - 0.25, 0.018, 0]);
    } else {
      tool.box(wood, [0.035, 0.035, 0.34], [0, 0, 0.09]);
      tool.box(bronze, [0.075, 0.15, 0.075], [0, 0, 0.24]);
    }
    const heldTool = tool.finish(s, side < 0 ? 'Graduated rule' : 'Dressing hammer');
    s.hold(mason, heldTool);
    s.frames.push(t => {
      mason.head.rotation.x = 0.38;
      mason.rightArm.rotation.x = -0.28;
      mason.rightForearm.rotation.x = side < 0 ? -0.58 + 0.06 * sin(t) : -0.98 - 0.42 * sin(4 * t);
      if (side > 0) heldTool.rotation.x = -0.25 * sin(4 * t);
    });
  }
}

function yoshiyahuTorah(s: Stage, id: string) {
  s.replaceFixed('Bayis Rishon', 'blessing-1', 'blessing--1', 'service-1', 'service--1');
  const king = label('King Yoshiyahu', 'יאשיהו המלך'), scribe = label('Shaphan the Scribe', 'שפן הסופר');
  const scroll = buildScroll(s, true);
  if (id === 'yoshiyahu_covenant_pillar') {
    s.put(melechPillar(s), 14.5, court, 27);
    s.actor('king_shlomo', 14.5, court + 0.4 / AMAH, 27, 24, 27, 'speak_joy', king);
    for (let i = 0; i < 6; i++) {
      s.actor('kohen_white', 10 + (i % 2) * 2.2, court, 23 + i * 1.6, 14.5, 27, 'pray_arms_up');
    }
    const tintCache = new Map<string, THREE.BufferGeometry>();
    const dyes = [0xd8cbb2, 0xc4ceb4, 0xdfcda4, 0xbec7d4, 0xdec2ad] as const;
    const listeners: DetailedHumanRig[] = [];
    for (let i = 0; i < 16; i++) {
      const col = Math.floor(i / 4);
      const row = i % 4;
      const isWoman = i >= 12;
      const x = isWoman ? 22 + (row % 2) * 1.4 : 16.8 + col * 1.65;
      const z = 21.8 + row * 3.1 + (col % 2) * 0.7;
      const role: Role = isWoman ? 'woman_shiloh' : i === 10 || i === 11 ? 'child_shmuel' : 'pilgrim_biblical';
      const listener = s.actor(role, x, court, z, 14.5, 27, 'daven', undefined, undefined, undefined, undefined,
        isWoman || role === 'child_shmuel' ? undefined : 'civilian_rishon');
      if (i < 4 && role === 'pilgrim_biblical') s.elder(listener, 'pilgrim_biblical', 'civilian_rishon');
      else if (role === 'pilgrim_biblical') s.safeClothTint(listener, dyes[i % dyes.length]!, tintCache);
      listeners.push(listener);
    }
    s.frames.push((_, time) => {
      const raise = smoothstep(time, 8, 9.5);
      for (const l of listeners) {
        l.rightArm.rotation.x = lerp(l.rightArm.rotation.x, -1.65, raise * 0.35);
        l.leftArm.rotation.x = lerp(l.leftArm.rotation.x, -1.65, raise * 0.35);
      }
    });
    sunbeams(s, [14.5, court, 27], 12);
    return;
  }
  const found = id === 'yoshiyahu_scroll_found';
  const shaphan = civilian(s, 'civilian_rishon', found ? [15.8, court, -24] : [16.5, court, -1.8],
    found ? 13.5 : 16.5, found ? -24 : 1.8, found ? 'idle' : 'speak_joy', scribe);
  const bearer = found ? s.actor('kohen_gadol_zahav', 13.5, court, -24, 15.8, -24, 'idle',
    label('Chilkiah HaKohen Gadol', 'חלקיהו הכהן הגדול')) : shaphan;
  // The grip is at the right hand. Chilkiah holds the scroll up between his two hands, its text toward Shaphan.
  const between = 0.26;
  scroll.position.x = found ? between : 0.30;
  scroll.rotation.x = found ? 0 : 0.62;
  scroll.rotation.y = found ? 0 : PI;
  const sender = s.hold(bearer, scroll);
  s.frames.push((t, time) => {
    const handoff = found ? smoothstep(time, 4, 6.5) : 0;
    bearer.leftArm.rotation.x = bearer.rightArm.rotation.x = found ? lerp(-0.38 - 0.30 * smoothstep(time, 0, 4), -0.12, smoothstep(time, 6.5, 8)) : -0.45;
    bearer.leftForearm.rotation.x = bearer.rightForearm.rotation.x = found ? lerp(-1.02, -0.3, smoothstep(time, 6.5, 8)) : -1.32;
    shaphan.head.rotation.x = 0.25 + 0.045 * sin(t * 2);
    if (found) {
      const reach = smoothstep(time, 2.5, 4.5);
      shaphan.leftArm.rotation.x = shaphan.rightArm.rotation.x = -(0.62 - 0.2 * handoff) * reach;
      shaphan.leftForearm.rotation.x = shaphan.rightForearm.rotation.x = -(0.9 + 0.3 * handoff) * reach;
    }
  });
  if (found) {
    // The scroll passes from Chilkiah's hands to Shaphan's and stays level between them.
    const palms = new THREE.Group();
    palms.position.x = between;
    s.hold(shaphan, palms);
    const inHand = scroll.position.clone(), received = new THREE.Vector3();
    s.grips.push((_, time) => {
      const handoff = smoothstep(time, 4, 6.5);
      scroll.position.lerpVectors(inHand, sender.worldToLocal(palms.getWorldPosition(received)), handoff);
    });
  }
  if (found) {
    for (const side of sides) {
      const witness = s.actor('kohen_white', 12.5, court, -24 + side * 3, 14.5, -24);
      s.frames.push((_, time) => { witness.head.rotation.x = -0.21 * sin(PI * smoothstep(time, 1, 3)); });
    }
    return;
  }
  const yoshiyahu = s.actor('king_shlomo', 16.5, court, 1.8, 16.5, -1.8, 'idle', king);
  s.frames.push(t => {
    yoshiyahu.head.rotation.x = 0.36;
    yoshiyahu.leftArm.rotation.x = yoshiyahu.rightArm.rotation.x = -0.53;
    yoshiyahu.leftForearm.rotation.x = yoshiyahu.rightForearm.rotation.x = -2.51;
    yoshiyahu.leftForearm.rotation.z = -(yoshiyahu.rightForearm.rotation.z = 0.26 + 0.04 * sin(t));
  });
  for (let i = -2; i <= 2; i++) {
    const adviser = civilian(s, 'civilian_rishon', [19.5 + Math.abs(i) * 0.9, court, 1.8 * i], 16.5, 1.8);
    s.frames.push(() => { adviser.head.rotation.x = 0.23; });
  }
}

function yirmiyahuSermon(s: Stage, id: string) {
  const tribunal = id === 'yirmiyahu_princes_shield', confronted = id === 'yirmiyahu_confronted';
  // Inside inner gate (x <= 28) is court (0.06); outside in the Great Court (x > 28) is 0.03.
  const groundY = (px: number) => (px > 28 ? 0.03 : court);
  // The fixed gate ushers would stand among the crowd or hide Yirmiyahu from the gate side.
  s.replaceFixed('Bayis Rishon', 'usher--1', 'usher-1');
  const x = tribunal ? 32.5 : confronted ? 18 : 22;
  // Mid-30s prophet Yirmiyahu (no elder grey beard, no adult shrink hack).
  const prophet = civilian(s, 'civilian_rishon', [x, groundY(x), 0], tribunal ? 29.5 : 36, 0,
    tribunal || confronted ? 'idle' : 'speak_joy', label('Yirmiyahu HaNavi', 'ירמיהו הנביא'));
  travelMantle(s, prophet, false);
  if (!tribunal && !confronted) {
    const warning = id === 'yirmiyahu_shiloh_warning';
    s.frames.push(t => {
      if (warning) {
        prophet.leftArm.rotation.set(0, 0, 1.83 + 0.06 * sin(t));
        prophet.leftForearm.rotation.x = -0.12;
        prophet.head.rotation.y = 0.64;
      } else prophet.rightArm.rotation.x = -1.02 + 0.17 * sin(t * 2);
    });
    const warnZ = [-4.2, -2.5, -0.8, 0.8, 2.5, 4.2] as const;
    for (let i = 0; i < (warning ? 12 : 14); i++) {
      const z = warning ? warnZ[i % 6]! : -3.4 + (i % 7) * (6.8 / 6);
      const startX = warning ? (i < 6 ? 30.5 : 34.5) : (i < 7 ? 32.5 : 36.5);
      const destX = i < 7 ? 24 + (i % 3) * 1.4 : 29.5 + (i % 3) * 1.1;
      const pilgrim = warning
        ? civilian(s, 'civilian_rishon', [startX, groundY(startX), z], x, 0)
        : s.actor('pilgrim_biblical', startX, groundY(startX), z, x, 0, 'walk', undefined,
          [destX, z], 8, undefined, 'civilian_rishon');
      if (warning && i % 4 === 0) s.elder(pilgrim, 'pilgrim_biblical', 'civilian_rishon');
      if (!warning) s.frames.push((_, time) => {
        const curX = pilgrim.root.position.x / AMAH;
        pilgrim.root.position.y = groundY(curX) * AMAH;
        const targetYaw = Math.atan2(x - curX, -z);
        let relYaw = targetYaw - pilgrim.root.rotation.y;
        while (relYaw > PI) relYaw -= PI * 2;
        while (relYaw < -PI) relYaw += PI * 2;
        pilgrim.head.rotation.y = THREE.MathUtils.clamp(relYaw, -0.85, 0.85);
        if (i < 3 && time > 7.5) {
          pilgrim.rightArm.rotation.x = -0.9;
          pilgrim.leftArm.rotation.x = -0.9;
        }
      });
    }
    return;
  }
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const px = tribunal ? 29.2 + (i % 4 < 2 ? 0 : 1.4) : (i < 2 ? 15.8 : i < 4 ? 16.2 : 14.5 + Math.floor(i / 2) * 0.9);
    const z = side * (tribunal ? 1.4 + 1.8 * Number(i >= 4) : i < 2 ? 1.6 : i >= 6 ? 3.5 : 4.2);
    const accuser = i % 4 < 2 ? s.actor('kohen_white', px, groundY(px), z, x, 0)
      : civilian(s, 'civilian_rishon', [px, groundY(px), z], x, 0);
    if (i % 4 >= 2 && i < 6) s.elder(accuser, 'pilgrim_biblical', 'civilian_rishon');
    s.frames.push(t => {
      accuser.rightArm.rotation.x = -1.26 + 0.21 * sin(t * 3 + i);
      accuser.rightForearm.rotation.x = -0.35;
    });
  }
  if (!tribunal) return;
  // Tribunal sits strictly outside the inner East Gate in the Great Court (x = 29..36, y = 0.03; Yoma 25a).
  const bench = new Parts();
  bench.box(s.surface(0xd8cbb2), [0.55, 0.44, 3.6], [0, 0.22, 0]);
  s.put(bench.finish(s, 'Outer gate stone tribunal bench'), 35.8, 0.03, 0);
  const achikam = s.actor('pilgrim_biblical', 33.2, 0.03, -2.4, 29.5, 0, 'walk',
    label('Achikam ben Shaphan', 'אחיקם בן שפן'), [30.8, -2.1], 3, undefined, 'civilian_rishon');
  s.frames.push((_, time) => {
    achikam.rightArm.rotation.x = -1.42 * smoothstep(time, 0.8, 3.0);
    achikam.rightForearm.rotation.x = -0.48;
  });
  const cloak = new Parts(), blue = s.surface(0x193e83);
  cloak.add(blue, new THREE.SphereGeometry(1, 20, 12).scale(0.26, 0.09, 0.18), 0, 0.49);
  cloak.add(blue, new THREE.SphereGeometry(1, 20, 14).scale(0.26, 0.57, 0.1), 0, 0.02, -0.14);
  cloak.add(s.surface(0xe3cca1), new THREE.SphereGeometry(1, 20, 14).scale(0.225, 0.51, 0.1), 0, 0.04, -0.157);
  achikam.torso.add(cloak.finish(s, 'Royal blue-bordered cloak'));
  for (let i = 0; i < 3; i++) {
    const elder = civilian(s, 'civilian_rishon', [30.8 + i * 0.6, 0.03, 2.8 + i * 0.7], 29.5, 0, 'speak_joy',
      i === 0 ? label('Ziknei HaAretz', 'זקני הארץ') : undefined);
    s.elder(elder, 'pilgrim_biblical', 'civilian_rishon');
  }
  for (let i = -2; i <= 2; i++) {
    const advances = i === 1 || i === -2;
    const zPos = [-3.2, -1.6, 0.25, 1.6, 3.2][i + 2]!;
    const prince = s.actor('pilgrim_biblical', 34.4, 0.03, zPos, 29.5, 0, advances ? 'walk' : 'idle',
      undefined, advances ? [31.2, i === 1 ? 1.8 : -3.4] : undefined, 5, undefined, 'civilian_rishon');
    if (i % 2) s.elder(prince, 'pilgrim_biblical', 'civilian_rishon');
    s.frames.push((t, time) => {
      const raised = smoothstep(time, 0, 3.5);
      prince.leftArm.rotation.x = prince.rightArm.rotation.x = (-1.1 + 0.07 * sin(t + i)) * raised;
      prince.leftArm.rotation.z = 0.72 * raised;
      prince.rightArm.rotation.z = -0.72 * raised;
      prince.leftForearm.rotation.x = prince.rightForearm.rotation.x = -0.68 * raised;
    });
  }
}

// The journey is represented exclusively by light. Site positions are in amos,
// while the radii and shaft heights passed to the effects are in metres.
function shechinahJourney(s: Stage, id: string) {
  s.replaceFixed('Bayis Rishon', 'kohen_gadol_bigdei_zahav_incense_offering', 'lights', 'bread',
    'usher--1', 'usher-1', 'blessing--1', 'blessing-1', 'service--1', 'service-1',
    'wood', 'embers', 'watch-fire', 'ramp-0', 'ramp-1', 'ramp-2', 'silver--1', 'silver-1');
  const inside = id === 'shechinah_keruv_threshold', altar = id === 'shechinah_altar_court';
  const gate = id === 'shechinah_east_gate_wall';
  const start: XYZ = inside ? [-124, 6.5, 0] : altar ? [-52, 11, 0] : gate ? [-62, 34, 0] : [1250, 105, 0];
  const mid: XYZ | null = gate ? [26.5, 13, 0] : null;
  const end: XYZ = inside ? [-71, 6.5, 0] : altar ? [-13, 17, 0] : gate ? [87, 15, 0] : [1640, 195, 0];
  const height = inside ? 11 : altar ? 30 : gate ? 42 : 180;
  const radius = inside ? 1.8 : altar ? 2.4 : gate ? 5.5 : 22;
  const core = buildCloudGlow(s, start, [radius, radius, radius], 0xffe491, 0.26);
  const veil = buildCloudGlow(s, start, [radius * 1.9, radius * 0.86, radius * 1.6], 0xffb54b, 0.13);
  const shaft = sunbeams(s, [start[0], inside ? devir : court, 0], inside ? 8.5 : height, true, 'widen');
  s.frames.push((t, time) => {
    const u = smoothstep(time, 0, 9);
    let px: number, py: number;
    if (mid) {
      if (u < 0.5) {
        const w = u * 2;
        px = lerp(start[0], mid[0], w);
        py = lerp(start[1], mid[1], w);
      } else {
        const w = (u - 0.5) * 2;
        px = lerp(mid[0], end[0], w);
        py = lerp(mid[1], end[1], w);
      }
    } else {
      px = lerp(start[0], end[0], u);
      py = lerp(start[1], end[1], u);
    }
    core.position.set(px * AMAH, py * AMAH, 0);
    veil.position.copy(core.position);
    veil.scale.setScalar(1 + 0.07 * sin(t * 0.78));
    shaft.position.x = core.position.x;
    if (inside) {
      const hScale = lerp(1, 11 / 8.5, u);
      shaft.scale.y = hScale;
    }
    if (altar) shaft.position.y = (px >= -27 ? 9.05 : court) * AMAH;
  });
  for (const side of sides) {
    if (inside) {
      const witness = s.actor('kohen_white', -62, 0.12, side * 4.5, -71, 0);
      s.frames.push(t => {
        witness.root.rotation.y = Math.atan2(core.position.x - (-62) * AMAH, -side * 4.5 * AMAH);
        witness.torso.rotation.x = 0.42 + 0.04 * sin(t);
        witness.head.rotation.x = 0.24;
      });
    }
    if (altar) {
      // Only Kohanim stand near the Altar; Elder Yisraelim witness strictly from Ezras Yisrael.
      for (const [x, z] of [[-41, 8], [-37, 11], [-33, 8.5]] as const) {
        const priest = s.actor('kohen_white', x, court, side * z, -13, 0, 'pray_arms_up');
        s.frames.push(() => {
          priest.root.rotation.y = Math.atan2(core.position.x - x * AMAH, -side * z * AMAH);
          priest.head.rotation.x = -0.42;
        });
      }
      for (const [x, z] of [[16, 5], [23.8, 10]] as const) {
        const witness = civilian(s, 'civilian_rishon', [x, court, side * z], -13, 0, 'pray_arms_up');
        s.elder(witness, 'pilgrim_biblical', 'civilian_rishon');
        s.frames.push(() => {
          witness.root.rotation.y = Math.atan2(core.position.x - x * AMAH, -side * z * AMAH);
          witness.head.rotation.x = -0.35;
        });
      }
    }
  }
}

const yehoshua = label('Yehoshua bin Nun', 'יהושע בן נון');
const elazar = label('Elazar HaKohen', 'אלעזר הכהן');
const miriam = label('Miriam', 'מרים');

// Preserve the weave and shading of the shared Biblical costumes. Only replace
// the specified yarns on a private copy, never the bank's skinned geometry.
function dyeCloth(s: Stage, rig: DetailedHumanRig, dyes: [number, number][]) {
  const colors = dyes.map(([from, to]) => ({ yarn: new THREE.Color(from), dye: new THREE.Color(to) }));
  for (const mesh of rig.root.children) {
    if (!(mesh instanceof THREE.SkinnedMesh)) continue;
    const geo: THREE.BufferGeometry = mesh.geometry;
    const attr = geo.getAttribute('color');
    if (!attr) continue;
    let copy: THREE.BufferGeometry | undefined;
    for (let i = 0; i < attr.count; i++) {
      for (const { yarn, dye } of colors) {
        const shade = attr.getZ(i) / yarn.b;
        if (shade < 0.55 || shade > 1.35 || Math.abs(attr.getX(i) - yarn.r * shade) > 0.002
          || Math.abs(attr.getY(i) - yarn.g * shade) > 0.002) continue;
        copy ??= s.own(geo.clone());
        copy.getAttribute('color').setXYZ(i, dye.r * shade, dye.g * shade, dye.b * shade);
        break;
      }
    }
    if (copy) mesh.geometry = copy;
  }
}

function mishkanElder(s: Stage, x: number, z: number, toX: number, pose: Pose = 'idle', name?: BilingualText) {
  const rig = s.host.spawnActor('pilgrim_biblical', x, z, toX, 0, pose,
    { fixedY: sand, dress: 'civilian_mishkan', elder: true, label: name });
  s.elder(rig, 'pilgrim_biblical', 'civilian_mishkan');
  return rig;
}

function buildSmallCampTent(s: Stage, x: number, z: number, yaw = 0) {
  const p = new Parts();
  const cloth = s.surface(0x9a7d58);
  const pole = s.m.wood;
  p.add(cloth, new THREE.CylinderGeometry(0.15, 2.5, 2.6, 4).rotateY(PI / 4).scale(1.4, 1, 1.0), 0, 1.3, 0);
  p.box(pole, [0.09, 2.7, 0.09], [0, 1.35, 0]);
  return s.put(p.finish(s, 'Wilderness camp tent'), x, sand, z, yaw);
}

function eldadScenes(s: Stage, id: string) {
  const prophecy = id === 'eldad_cloud_prophecy';
  if (prophecy || id === 'eldad_seventy_gather') {
    s.replaceFixed('Mishkan', 'blessing-1', 'blessing--1', 'wash-east', 'wash-south');
    civilian(s, 'civilian_mishkan', [-94.5, sand, 0], -74, 0, prophecy ? 'idle' : 'speak_joy', moshe);
    const eldersPos: [number, number][] = [];
    // Sifrei Zuta: 70 elders gathered around Ohel Moed (30 north, 30 south, 10 east), clear of Kiyor (-80, 3.8).
    for (let r = 0; r < 2; r++) for (let i = 0; i < 15; i++) {
      const ex = -127 + i * 2.15;
      eldersPos.push([ex, -(10.5 + r * 2.5)]);
      eldersPos.push([ex, +(10.5 + r * 2.5)]);
    }
    for (let i = 0; i < 10; i++) eldersPos.push([-92.5 + (i % 2) * 2.2, -8.5 + i * 1.9]);
    const shafts = prophecy ? s.instances(s.own(new THREE.CylinderGeometry(0.08, 0.36, 3, 12, 1, true)),
      s.glow(0xffda83, 0.1), eldersPos.length) : null;
    if (shafts) {
      s.put(shafts, 0, sand, 0);
      const cloud = buildCloudGlow(s, [-110, sand, 0], [9.5, 2.8, 9.5], 0xffedbd, 0.16);
      sunbeams(s, [-110, sand, 0], 18, true, 'widen');
      s.frames.push((_, time) => {
        cloud.position.y = sand * AMAH + lerp(11, 6.2, smoothstep(time, 0, 4));
        shafts.material.opacity = 0.1 * smoothstep(time, 2, 5);
      });
    }
    const matrix = new THREE.Matrix4();
    const woolDyes = [0xe8dcc2, 0xcab087, 0xbfa992, 0x9aa384, 0xd9c6a3, 0x8d979f] as const;
    const cache = new Map<string, THREE.BufferGeometry>();
    eldersPos.forEach(([ex, ez], i) => {
      const e = mishkanElder(s, ex, ez, -110, prophecy ? (i % 3 ? 'pray_arms_up' : 'speak_joy') : 'idle');
      s.safeClothTint(e, woolDyes[i % woolDyes.length]!, cache, 'multiply');
      shafts?.setMatrixAt(i, matrix.makeTranslation(ex * AMAH, 3.5, ez * AMAH));
    });
    if (shafts) shafts.instanceMatrix.needsUpdate = true;
    return;
  }
  const report = id === 'eldad_camp_report';
  // Everyone stands east of the courtyard Masach (x = -29), so it never cuts the group in two.
  const mRig = civilian(s, 'civilian_mishkan', [-24, sand, 0], -19, 0.5, report ? 'idle' : 'speak_joy', moshe);
  const leader = civilian(s, 'civilian_mishkan', [report ? -22.5 : -21, sand, report ? -2.5 : -2],
    -24, 0, report ? 'speak_joy' : 'idle', yehoshua);
  if (report) {
    // HaNa'ar (older youth, Rashi 11:27: Gershom) runs in from camp toward Moshe.
    const runner = s.actor('child_shmuel', -7, sand, -2, -24, 0, 'walk', label('The Young Man', 'הנער'), [-20, 1.4], 5.0, 1.72);
    runner.root.scale.setScalar(0.88);
    const cache = new Map<string, THREE.BufferGeometry>();
    s.safeClothTint(runner, 0xc8a464, cache, 'recolor');
    s.frames.push((t, time) => {
      runner.torso.rotation.x = 0.14 * smoothstep(time, 4.5, 5.2) + 0.025 * sin(4 * t);
    });
    // Temporary tents screen Eldad & Meidad deeper in the camp (Bamidbar 11:26-27).
    buildSmallCampTent(s, -8, -11, 0.4);
    buildSmallCampTent(s, 3, -14, -0.2);
    buildSmallCampTent(s, 5, -4, 0.7);
    mishkanElder(s, 0.5, -10.5, 6, 'speak_joy', label('Eldad', 'אלדד'));
    mishkanElder(s, 0.5, -8.0, 6, 'speak_joy', label('Meidad', 'מידד'));
    // Families of the camp stop at their tents to listen ("they prophesied in the camp", Bamidbar 11:26).
    const listenerCloth = new Map<string, THREE.BufferGeometry>();
    ([[4.4, -11.8], [5.0, -9.6], [4.6, -7.2]] as const).forEach(([lx, lz], i) => {
      const listener = civilian(s, 'civilian_mishkan', [lx, sand, lz], 0.5, -9.2);
      s.safeClothTint(listener, [0xcab087, 0x9aa384, 0xd9c6a3][i]!, listenerCloth, 'multiply');
    });
    s.actor('woman_shiloh', 3.4, sand, -5.6, 0.5, -9.2);
  } else {
    s.frames.push((t, time) => {
      leader.torso.rotation.x = 0.24 * smoothstep(time, 0, 2);
      const ret = smoothstep(time, 5, 10);
      mRig.root.position.x = lerp(-24, -19, ret) * AMAH;
      const walkWave = ret > 0.01 && ret < 0.99 ? 0.28 * sin(t * 4.5) : 0;
      mRig.leftLeg.rotation.x = walkWave;
      mRig.rightLeg.rotation.x = -walkWave;
    });
    for (const side of sides) for (let i = 0; i < 4; i++) {
      const z = side * (2 + i * 2);
      if (i % 2) mishkanElder(s, -17, z, -24);
      else civilian(s, 'civilian_mishkan', [-13.5, sand, z], -24, 0);
    }
  }
}

function waitingCamp(s: Stage) {
  const p = new Parts();
  const pack = s.surface(0x9d673c), cord = s.surface(0xe2c593);
  for (const side of sides) for (let i = 0; i < 8; i++) {
    // The families wait in the open approach east of the Masach (x = -29), looking out to where Miriam waits.
    const x = -23 + 2.2 * i, z = side * (5 + i % 3 * 2.5);
    if (i % 4 === 0) mishkanElder(s, x, z, 5.5);
    else if (i % 4 === 1) civilian(s, 'civilian_mishkan', [x, sand, z], 5.5, -5.5);
    else s.actor(i % 4 === 2 ? 'woman_shiloh' : 'child_shmuel', x, sand, z, 5.5, -5.5);
    if (i % 4 !== 1) continue;
    // Place lowered packs beside their bearers, straps wrapping cleanly around bedroll top (0.545 m).
    const cx = (x + 23) * AMAH, cz = (z - side * 1.2) * AMAH;
    for (const d of sides) {
      p.add(s.m.wood, new THREE.CylinderGeometry(0.034, 0.034, 1.9, 10).rotateZ(east), cx, 0.035, cz + d * 0.055);
      p.box(cord, [0.045, 0.08, 0.19], [cx + d * 0.56, 0.04, cz]);
      p.box(cord, [0.038, 0.56, 0.35], [cx + d * 0.17, 0.28, cz + side * 0.38]);
    }
    p.box(pack, [0.57, 0.36, 0.33], [cx, 0.18, cz + side * 0.38]);
    p.add(pack, new THREE.CylinderGeometry(0.095, 0.095, 0.61, 14).rotateZ(east), cx, 0.45, cz + side * 0.38);
  }
  s.put(p.finish(s, 'Bound travel poles and lowered packs'), -23, sand, 0);
  // Miriam secluded outside the camp in her solitary tent (Bamidbar 12:14-15).
  buildSmallCampTent(s, 8.5, -6.5, -0.5);
  const secluded = s.actor('woman_shiloh', 5.5, sand, -5.5, -24, 0, 'idle', miriam);
  dyeCloth(s, secluded, [[0xe4dac5, 0xfffaf1], [0x284369, 0xd8d0be]]);
}

function miriamScenes(s: Stage, id: string) {
  if (id === 'miriam_seven_days') return waitingCamp(s);
  s.replaceFixed('Mishkan', 'blessing-1', 'blessing--1', 'wash-east', 'wash-south');
  if (id === 'miriam_keil_na') {
    s.replaceFixed('Mishkan', 'Amud HeAnan and Amud HaEish');
    civilian(s, 'civilian_mishkan', [-88, sand, -0.5], -94, 0, 'pray_arms_up', moshe);
    const brother = s.actor('kohen_gadol_zahav', -86, sand, 1.6, -88, -0.5, 'idle', aharon);
    s.frames.push((t, time) => {
      brother.root.rotation.y = lerp(0.55, Math.atan2(-2, -2.1), smoothstep(time, 0, 1.5));
      brother.torso.rotation.x = 0.16;
      brother.leftArm.rotation.x = brother.rightArm.rotation.x = -0.82 + 0.04 * sin(t * 2.5);
      brother.leftForearm.rotation.x = brother.rightForearm.rotation.x = -0.78;
      brother.head.rotation.x = 0.12;
    });
    // Moved clear of the Kiyor and wash-south (over 6 amos away).
    const sister = s.actor('woman_shiloh', -89, sand, 2.6, -88, -0.5, 'idle', miriam);
    dyeCloth(s, sister, [[0xe4dac5, 0xfffaf1], [0x284369, 0xd8d0be]]);
    // Cloud departing upward above Ohel Moed (Bamidbar 12:10).
    const depart = buildCloudGlow(s, [-93.5, 5, 0], [1.35, 3.8, 1.35], 0xfff6dc, 0.16);
    s.frames.push((_, time) => { depart.position.y = lerp(5, 32, smoothstep(time, 0, 2.5)) * AMAH; });
    sunbeams(s, [-88, sand, 0], 12);
    return;
  }
  const pillar = id === 'miriam_pillar_cloud';
  if (pillar) s.replaceFixed('Mishkan', 'Amud HeAnan and Amud HaEish');
  s.actor('pilgrim_biblical', pillar ? -86 : -84, sand, 0, -94, 0, pillar ? 'idle' : 'walk', moshe,
    pillar ? undefined : [-88, 0], pillar ? undefined : 3.5, undefined, 'civilian_mishkan');
  for (const side of sides) {
    const startZ = pillar ? side * 2.8 : side < 0 ? -2.8 : 1.6;
    const sibling = s.actor(side < 0 ? 'kohen_gadol_zahav' : 'woman_shiloh', pillar ? -88 : -84, sand, startZ,
      -93.5, 0, 'walk', side < 0 ? aharon : miriam, pillar ? [-89.5, side * 2] : [-88, side * 2.8], pillar ? 2 : 3.5);
    if (pillar) s.frames.push((_, time) => { sibling.torso.rotation.x = 0.28 * smoothstep(time, 2, 3.4); });
  }
  if (pillar) {
    sunbeams(s, [-93.5, sand, 0], 13, true, 'warning');
    // The pillar of cloud stands at the entrance of the Ohel (Bamidbar 12:5).
    const cloud = s.own(createVolumePlume({ mode: 'ketores_cloud', size: [2.4, 9.5, 2.4],
      colorA: 0xfff8e6, colorB: 0xe9d9b8, glow: 0xffe6b0, density: 5, source: [0, 2.2, 0] }));
    s.put(new THREE.Group(), -93.5, 0.05, 0).add(cloud.mesh);
    s.frames.push(t => { cloud.update(t); });
    for (const y of [16, 24]) buildCloudGlow(s, [-93.5, y, 0], [1.35, 3.8, 1.35], 0xfff6dc, 0.19);
  }
}

function daughters(s: Stage, id: string) {
  if (id === 'tzelofchad_before_hashem') {
    s.replaceFixed('Mishkan', 'blessing-1', 'blessing--1');
    civilian(s, 'civilian_mishkan', [-94, sand, 0], -98.5, 0, 'daven', moshe);
    sunbeams(s, [-94, sand, 0], 14, true, 'widen');
    buildCloudGlow(s, [-96.2, 6.2, 0], [1.3, 2.0, 1.8]);
    return;
  }
  const plea = id === 'tzelofchad_plea', law = id === 'tzelofchad_eternal_law';
  // Both sides stand in the open approach east of the Masach (x = -29) and its pegs (x = -26), so the screen never parts them.
  const teacher = civilian(s, 'civilian_mishkan', [-24.2, sand, 0], -16.7, 0, 'idle', moshe);
  if (law) {
    const scroll = buildScroll(s, false);
    scroll.scale.setScalar(0.72);
    s.hold(teacher, scroll);
    s.frames.push(t => {
      teacher.rightArm.rotation.x = -0.35 + 0.03 * sin(t * 2);
      teacher.rightForearm.rotation.x = -0.78;
      teacher.leftArm.rotation.x = -0.38;
      teacher.leftForearm.rotation.x = -0.72;
    });
  }
  const listeners = [teacher, s.actor('kohen_gadol_zahav', -24.2, sand, -2.4, -16.7, 0, 'idle', elazar)];
  const nesiimDyes = [0xe8dcc2, 0xcab087, 0xbfa992, 0x9aa384, 0xd9c6a3] as const;
  const cache = new Map<string, THREE.BufferGeometry>();
  for (const side of sides) for (let i = 0; i < 5; i++) {
    const nx = -24.6 + (i % 2) * 1.4;
    const nz = side * [4.6, 6.6, 8.6, 10.8, 12.8][i]!;
    const n = i % 2 === 0 ? mishkanElder(s, nx, nz, -16.7) : civilian(s, 'civilian_mishkan', [nx, sand, nz], -16.7, 0);
    s.safeClothTint(n, nesiimDyes[i]!, cache, 'multiply');
    listeners.push(n);
  }
  // Kol HaEdah congregation watching behind the sisters.
  for (let i = 0; i < 10; i++) {
    const cx = -12.4 + (i % 2) * 2.2;
    const cz = (i < 5 ? -1 : 1) * (4.8 + (i % 5) * 1.8);
    civilian(s, 'civilian_mishkan', [cx, sand, cz], -24.2, 0, 'idle');
  }
  if (plea) s.frames.push(t => {
    listeners.forEach((rig, i) => { rig.head.rotation.x = 0.06 + 0.05 * sin(i + t * 0.9); });
  });
  const dyes = [0x394e72, 0xa35a41, 0xbe914c, 0x778462, 0xeadcbd];
  dyes.forEach((dye, i) => {
    const targetX = plea ? -17.4 : -16.8;
    const startX = !plea && !law ? -11.6 : targetX;
    const z = (i - 2) * (plea || law ? 1.6 : 2.0);
    const sister = s.actor('woman_shiloh', startX, sand, z, -24.2, 0,
      !plea && !law ? 'walk' : plea && i === 2 ? 'speak_joy' : 'idle',
      i === 2 ? label('Daughters of Tzelofchad', 'בנות צלפחד') : undefined,
      !plea && !law ? [targetX, z] : undefined, 3.5);
    if (law) s.frames.push(t => { sister.head.rotation.x = 0.08 + 0.04 * sin(t + i); });
    dyeCloth(s, sister, [[0x284369, dye], [0xe4dac5, new THREE.Color(dye).lerp(new THREE.Color(0xfff4db), 0.4).getHex()]]);
  });
}

function shilohStand(s: Stage, lots: boolean, atZ = 0) {
  const p = new Parts();
  const cedar = s.m.wood, band = s.m.bronze;
  const ink = s.surface(0x402b20), sheet = s.surface(lots ? 0xc79356 : 0xefd59c);
  for (const side of sides) {
    for (const end of sides) {
      p.turn(cedar, [[0, 0], [0.075, 0], [0.075, 0.06], [0.05, 0.09], [0.04, 0.63],
        [0.068, 0.68], [0.048, 0.72], [0.068, 0.8]], side * 0.32, 0, end * 0.62);
    }
    p.box(cedar, [0.06, 0.12, 1.26], [side * 0.32, 0.74, 0]);
    for (let j = -5; j <= 5; j++) {
      p.add(band, new THREE.BoxGeometry(0.012, 0.05, 0.05).rotateX(PI / 4), side * 0.35, 0.74, j * 0.1);
    }
  }
  p.box(cedar, [0.9, 0.08, 1.52], [0, 0.84, 0]);
  if (lots) {
    for (const side of sides) {
      const z = side * 0.37;
      p.turn(cedar, [[0, 0], [0.19, 0], [0.22, 0.07], [0.24, 0.31], [0.2, 0.44],
        [0.21, 0.48], [0.17, 0.48], [0.16, 0.44], [0.2, 0.31], [0.17, 0.06], [0, 0.06]], 0, 0.88, z);
      for (const [y, radius] of [[0.08, 0.225], [0.31, 0.244], [0.46, 0.213]] as const) {
        p.add(band, new THREE.CylinderGeometry(radius, radius, 0.034, 24, 1, true), 0, 0.88 + y, z);
      }
      p.add(ink, new THREE.CylinderGeometry(0.19, 0.19, 0.01, 24), 0, 1.16, z);
      for (let j = -3; j <= 3; j++) {
        p.add(sheet, new THREE.BoxGeometry(0.086, 0.19, 0.025).rotateX(j * 0.1),
          0.05 * sin(j * 2), 1.27 + 0.028 * cos(j * 4), z + j * 0.037);
      }
    }
  } else {
    p.box(sheet, [0.68, 0.009, 1.23], [0, 0.886, 0]);
    for (const side of sides) {
      p.add(sheet, new THREE.CylinderGeometry(0.054, 0.054, 0.68, 20).rotateZ(east), 0, 0.934, side * 0.6);
      p.add(cedar, new THREE.CylinderGeometry(0.003, 0.012, 0.35, 8).rotateX(east + side * 0.015),
        0.39, 0.893, side * 0.24);
    }
    for (let i = 0; i < 6; i++) {
      const points = Array.from({ length: 7 }, (_, j) =>
        new THREE.Vector3((j - 3) * 0.1, 0.892, (i - 2.5) * 0.16 + 0.043 * sin(4 * i + 2 * j)));
      p.add(ink, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, 0.004, 5));
    }
  }
  s.put(p.finish(s, lots ? 'Twin bronze-banded kalpiyos and lots' : 'Survey map and reed styluses'),
    lots ? -84.2 : -72, shilohCourt, atZ);
}

function shilohLots(s: Stage, id: string) {
  const erect = id === 'yehoshua_erects_shiloh', survey = id === 'yehoshua_survey_scrolls';
  const lots = id === 'yehoshua_urim_lots';
  s.replaceFixed('Mishkan Shiloh', 'wash-east', 'wash-south', 'blessing--1', 'blessing-1');
  if (lots || id === 'yehoshua_tribes_inherit') s.replaceFixed('Mishkan Shiloh', 'kohen_gadol_bigdei_zahav_incense_offering');
  const x = erect ? -74 : survey ? -74.5 : lots ? -81.2 : -78;
  const offset = erect || survey ? 0 : lots ? 6.2 : 1.5;
  const leader = civilian(s, 'civilian_shiloh', [x, shilohCourt, -offset], lots ? -85.5 : x + 6, lots ? -4.0 : -offset, lots ? 'idle' : 'speak_joy', yehoshua);
  dyeCloth(s, leader, [[0x6b2248, 0x234aa1], [0x1f568c, 0x315ab0]]);
  if (erect) {
    for (const side of sides) for (let i = 0; i < 7; i++) {
      civilian(s, 'civilian_shiloh', [-66 + i % 2 * 2, shilohCourt, side * (1 + i * 1.5)], x, 0);
    }
    return;
  }
  if (survey || lots) shilohStand(s, lots, lots ? -4.0 : 0);
  if (survey) {
    // All 21 surveyors (3 per tribe x 7 remaining tribes, Yehoshua 18:4, 8-9).
    for (let row = 0; row < 3; row++) for (let col = -3; col <= 3; col++) {
      civilian(s, 'civilian_shiloh', [-69.5 + row * 2.1, shilohCourt, col * 1.9], -72, 0,
        row === 0 && col === 0 ? 'speak_joy' : 'idle',
        row === 0 && col === 0 ? label('21 Surveyors', 'עשרים ואחד המשוטטים') : undefined);
    }
    return;
  }
  const priest = s.actor('kohen_gadol_zahav', lots ? -86 : x, shilohCourt, lots ? -4.0 : offset,
    lots ? -78 : x + 6, lots ? -4.0 : offset, lots ? 'idle' : 'speak_joy', elazar);
  if (lots) {
    // Bava Basra 122a: Elazar stands before the two urns wearing Urim VeTumim and draws from both; Yehoshua & princes stand before him.
    const glow = buildCloudGlow(s, [0, 0, 0], [0.17, 0.17, 0.09], 0xffc451, 0.17);
    priest.torso.add(glow);
    glow.position.set(0, 1.255 - 0.82, 0.19);
    s.frames.push(t => {
      const cycle = sin(t * 1.6);
      priest.leftArm.rotation.x = -0.68 - 0.18 * Math.max(0, cycle);
      priest.rightArm.rotation.x = -0.68 - 0.18 * Math.max(0, -cycle);
      priest.leftForearm.rotation.x = priest.rightForearm.rotation.x = -0.55;
    });
    for (let i = 0; i < 7; i++) {
      shilohPrince(s, -77.5 + (i % 2) * 1.4, -9.6 + i * 1.7, 'idle', i === 3 ? label('Seven Tribes’ Princes', 'נשיאי שבעת השבטים') : undefined);
    }
    return;
  }

  sunbeams(s, [-76, shilohCourt, 0], 16);
  const p = new Parts();
  p.add(s.surface(0xf3d7a3), new THREE.CylinderGeometry(0.045, 0.045, 0.38, 16).rotateZ(east));
  const ribbon = s.surface(0x8c4129);
  for (const side of sides) p.add(ribbon,
    new THREE.CylinderGeometry(0.049, 0.049, 0.026, 16).rotateZ(east), side * 0.065);
  const deed = p.finish(s, 'Tied inheritance scroll');
  for (let i = -3; i <= 3; i++) {
    const prince = shilohPrince(s, i === 0 ? -70.5 : -72, i * 8 / 3, 'cheer',
      i === 0 ? label('Seven Tribes’ Princes', 'נשיאי שבעת השבטים') : undefined);
    if (Math.abs(i) !== 1) {
      s.hold(prince, deed.clone());
      continue;
    }
    const giver = i < 0 ? leader : priest;
    s.frames.push((_, time) => {
      const approach = smoothstep(time, 0, 3);
      const walkYaw = Math.atan2(-4.1, -i * (8 / 3 - offset));
      prince.root.position.set(lerp(-72, -76.1, approach) * AMAH, shilohCourt * AMAH, i * lerp(8 / 3, offset, approach) * AMAH);
      prince.root.rotation.y = lerp(walkYaw, -east, smoothstep(time, 2.6, 3.0));
      prince.leftLeg.rotation.x = 0.34 * sin(time * 2 * PI) * (1 - smoothstep(time, 2.6, 3));
      prince.rightLeg.rotation.x = -prince.leftLeg.rotation.x;
      const lift = smoothstep(time, 3.2, 4.6);
      prince.torso.position.y = lerp(0.82, prince.torso.position.y, lift);
      prince.leftArm.rotation.z *= lift;
      prince.leftArm.rotation.x = lerp(-0.52, prince.leftArm.rotation.x, lift);
      prince.leftForearm.rotation.x = lerp(-1.05, prince.leftForearm.rotation.x, lift);
      const relax = smoothstep(time, 3.2, 4.4);
      giver.rightArm.rotation.x = lerp(-0.52, -0.15, relax);
      giver.rightForearm.rotation.x = lerp(-1.05, -0.25, relax);
      giver.root.updateMatrixWorld(true);
      prince.root.updateMatrixWorld(true);
    });
    const scroll = deed.clone();
    const offered = s.hold(giver, scroll);
    const received = s.hold(prince, scroll, 'left');
    s.frames.push((_, time) => {
      const grip = time < 3.1 ? offered : received;
      if (scroll.parent !== grip) grip.add(scroll);
    });
  }
}

function shilohPrince(s: Stage, x: number, z: number, pose: Pose, name?: BilingualText) {
  return s.host.spawnActor('pilgrim_biblical', x, z, -83, 0, pose, { fixedY: shilohCourt, dress: 'civilian_shiloh', elder: true, label: name });
}

// ── David brings the Aron to Jerusalem (Shmuel II 6:12–19 · Divrei HaYamim I 15:25–29 · Sotah 35a) ──

/** The Aron on its gilded Badim under dark tachash and outermost techeiles covers (Bamidbar 4:6, Menachos 98b). */
function buildDavidAronProp(s: Stage) {
  const ark = new THREE.Group();
  ark.name = 'Techeiles-covered Aron on gilded Badim';
  // Reuse the shared Torah-faithful Aron rotated so its 2.5-amah length runs N-S and poles run E-W along X.
  const innerAron = s.host.buildStoryAron();
  innerAron.rotation.y = east;
  innerAron.position.y = -1.12;
  ark.add(innerAron);

  const p = new Parts();
  const tachash = s.surface(0x2c2430);
  const blue = s.surface(0x234b99);
  const hem = s.surface(0x17366d);
  // Inner dark tachash shroud concealing the gilded body and Keruvim completely (Bamidbar 4:6).
  p.box(tachash, [0.78, 0.86, 1.26], [0, 0.08, 0]);
  p.add(tachash, new THREE.CylinderGeometry(0.41, 0.45, 0.86, 16).scale(0.95, 1, 1.48), 0, 0.72, 0);
  // Pure techeiles outermost covering on top (milma'alah), draping down both flanks with pleated folds.
  p.box(blue, [0.82, 0.82, 1.30], [0, 0.12, 0]);
  p.add(blue, new THREE.CylinderGeometry(0.43, 0.47, 0.82, 20).scale(0.96, 1, 1.48), 0, 0.76, 0);
  p.add(blue, new THREE.SphereGeometry(0.43, 18, 10, 0, PI * 2, 0, PI / 2).scale(0.96, 0.32, 1.48), 0, 1.16, 0);
  for (const sign of sides) {
    const z = sign * 0.655;
    p.box(hem, [0.84, 0.045, 0.024], [0, -0.27, z]);
    for (let i = -3; i <= 3; i++) p.add(blue, new THREE.CylinderGeometry(0.026, 0.048, 0.82, 10), i * 0.115, 0.12, sign * 0.645);
    for (let i = -4; i <= 4; i++) p.add(blue, new THREE.CylinderGeometry(0.026, 0.048, 0.82, 10), sign * 0.405, 0.12, i * 0.145);
    // Cast gold corner rings along short ends matching Menachos 98b pole placement.
    for (const end of sides) {
      p.add(s.m.gold, new THREE.TorusGeometry(0.058, 0.015, 8, 16).rotateY(east), end * 0.44, 0, sign * aronPoleX);
    }
  }
  ark.add(p.finish(s, 'Techeiles and tachash travelling drape'));
  return ark;
}

interface AronCarry {
  /** Where the middle of the Aron starts, and how far west (negative) or east it travels, in amos. */
  from: number; travel: number; duration: number;
  /** When the four Levi'im crouch to set the Aron down on its trestles, then let go. */
  setDown?: { start: number; end: number };
}

/** Four Levi'im carry the Aron on their shoulders on its poles, never on a cart (Divrei HaYamim I 15:2, 15). */
function carryDavidAron(s: Stage, ark: THREE.Object3D, floor: number, { from, travel, duration, setDown }: AronCarry) {
  const lookX = from + (travel > 0 ? 10 : -10);
  const bearerZ = aronPoleX / AMAH + 0.35; // ±1.67 amos outside the poles at ±1.32 amos
  const bearers = sides.flatMap(sign => [-2.2, 2.2].map(dx => {
    const x = from + dx;
    const rig = s.actor('levi_choir', x, floor, sign * bearerZ, lookX, sign * bearerZ, travel ? 'walk' : 'idle',
      sign < 0 && dx < 0 ? label('Levi’im Bearers', 'נושאי הארון') : undefined, travel ? [x + travel, sign * bearerZ] : undefined, duration);
    // The inner arm and elbow lift the pole to the shoulder; heading west the inner arm of the south bearers is the right.
    const inner = (sign > 0) === (travel <= 0) ? 'right' : 'left';
    return { rig, sign, arm: inner === 'right' ? rig.rightArm : rig.leftArm, elbow: inner === 'right' ? rig.rightForearm : rig.leftForearm };
  }));
  const ground = floor * AMAH;
  s.frames.push((_, time) => {
    const dip = setDown ? smoothstep(time, setDown.start, setDown.end) : 0;
    const release = setDown ? smoothstep(time, setDown.end + 0.8, setDown.end + 2.8) : 0;
    let x = 0, torso = 0;
    for (const { rig, arm, elbow } of bearers) {
      arm.rotation.set(lerp(-0.66, -0.12, release), 0, 0);
      elbow.rotation.set(lerp(-2.24, -0.18, release), 0, 0);
      if (dip > 0) {
        const lowered = dip * (1 - release);
        const drop = 0.24 * lowered;
        rig.torso.position.y = 0.82 - drop;
        for (const leg of [rig.leftLeg, rig.rightLeg]) {
          leg.position.y = 0.82 - drop;
          leg.rotation.x = -Math.acos((0.82 - drop) / 0.82);
        }
      }
      x += rig.root.position.x / 4;
      torso += rig.torso.position.y / 4;
    }
    ark.position.x = x;
    ark.position.y = ground + 0.55 + (dip > 0 ? 0.82 - 0.24 * dip : torso);
  });
  return bearers.map(b => b.rig);
}

/** A white linen ephod over the simple tunic: front and back panels, shoulder straps and a linen girdle (Shmuel II 6:14). */
function linenEphod(s: Stage, man: DetailedHumanRig) {
  const p = new Parts();
  const linen = s.surface(0xfbf7ec);
  const band = s.surface(0xe6dcc3);
  for (const side of sides) {
    p.box(linen, [0.34, 0.62, 0.03], [0, 0.2, side * 0.168]);
    p.box(linen, [0.07, 0.03, 0.35], [side * 0.11, 0.55, 0]);
  }
  p.box(band, [0.36, 0.07, 0.36], [0, -0.04, 0]);
  p.box(band, [0.37, 0.05, 0.034], [0, 0.0, 0.168]);
  man.torso.add(p.finish(s, 'White linen ephod'));
}

function fieldstoneAltar(s: Stage) {
  const p = new Parts();
  const rock = s.surface(0xb9a07d);
  const ash = s.surface(0x3a2b21);
  for (let layer = 0; layer < 3; layer++) {
    const n = 7 - layer;
    for (let i = 0; i < n; i++) for (const side of sides) {
      const seed = i * 7 + layer * 3 + (side > 0 ? 1 : 0);
      p.add(rock, new THREE.DodecahedronGeometry(1).rotateY(seed).scale(0.2 + 0.03 * sin(seed), 0.15, 0.19),
        (i - (n - 1) / 2) * 0.27, 0.15 + layer * 0.24, side * (0.42 - layer * 0.06));
    }
    p.add(rock, new THREE.DodecahedronGeometry(1).rotateY(layer).scale(0.2, 0.15, 0.2), 0.45 - layer * 0.1, 0.15 + layer * 0.24, 0);
    p.add(rock, new THREE.DodecahedronGeometry(1).rotateY(layer + 4).scale(0.2, 0.15, 0.2), -0.45 + layer * 0.1, 0.15 + layer * 0.24, 0);
  }
  p.box(ash, [1.4, 0.06, 0.74], [0, 0.78, 0]);
  for (let i = -2; i <= 2; i++) p.box(s.m.wood, [1.2, 0.07, 0.07], [0, 0.85, i * 0.14]);
  return p.finish(s, 'Fieldstone thanksgiving altar');
}

function altarFire(s: Stage, x: number, z: number) {
  const altar = s.put(fieldstoneAltar(s), x, court, z);
  const flames = [0, 1, 2, 3].map(i => {
    const flame = new THREE.Mesh(s.own(new THREE.ConeGeometry(0.15 - 0.02 * (i % 2), 0.5, 9)), i % 2 ? s.m.fireOuter : s.m.fireCore);
    flame.position.set((i - 1.5) * 0.22, 1.12, 0.08 * (i % 3 - 1));
    altar.add(flame);
    return flame;
  });
  const smoke = s.own(createVolumePlume({ mode: 'siege_smoke', name: 'Altar of thanksgiving smoke', base: [0, 1.0, 0],
    size: [1.1, 3.4, 1.1], colorA: 0xf0e8dc, colorB: 0xb3a899, glow: 0x4a2410, density: 2.2, rise: 0.24 }));
  altar.add(smoke.mesh);
  buildCloudGlow(s, [x, court + 1.15 / AMAH, z], [0.95, 0.7, 0.8], 0xff9a3c, 0.17);
  s.frames.push(t => {
    flames.forEach((flame, i) => flame.scale.set(1, 0.85 + 0.3 * sin(9 * t + i * 2.1), 1));
    smoke.update(t);
  });
  return altar;
}

/** Kohanim blow silver Chatzotzros; Levi'im in white butz play kinnor, nevel, and cymbals (DH I 15:24–28; Bamidbar 10:8). */
function davidBand(s: Stage, spots: readonly (readonly [number, number])[], look: readonly [number, number],
  travel = 0, duration = 10, labelTrumpets = false) {
  const { trumpet, cymbal, kinnor, nevel } = musicProps(s, true, true);
  const tintCache = new Map<string, THREE.BufferGeometry>();
  spots.forEach(([x, z], i) => {
    const walkTo = travel ? [x + travel, z] as const : undefined;
    const kind = i % 3;
    if (kind === 0) {
      const priest = s.actor('kohen_white', x, court, z, look[0], look[1], 'blow_trumpet',
        labelTrumpets && i === 0 ? label('Kohanim Trumpeters', 'כהנים מחצצרים') : undefined, walkTo, duration);
      raiseTrumpet(s, priest, trumpet);
    } else if (kind === 1) {
      const player = s.actor('levi_choir', x, court, z, look[0], look[1], 'play_harp', undefined, walkTo, duration);
      s.safeClothTint(player, 0xf2ede0, tintCache, 'recolor');
      standHarp(player, (i % 6 === 4 ? nevel : kinnor).clone());
    } else {
      const levi = s.actor('levi_choir', x, court, z, look[0], look[1], travel ? 'walk' : 'idle', undefined, walkTo, duration);
      s.safeClothTint(levi, 0xf2ede0, tintCache, 'recolor');
      clashCymbals(s, levi, cymbal, i * 0.4);
    }
  });
}

function judeans(s: Stage, spots: readonly (readonly [number, number])[], look: readonly [number, number], pose: Pose = 'cheer') {
  return spots.map(([x, z]) => civilian(s, 'civilian_rishon', [x, court, z], look[0], look[1], pose));
}

function davidAronJerusalem(s: Stage, id: string) {
  const king = () => label('King David', 'דוד המלך');
  const tintCache = new Map<string, THREE.BufferGeometry>();
  if (id === 'david_levite_shoulders') {
    buildSummit(s, 12, false, 'City of David (hill proxy)');
    const ark = s.put(buildDavidAronProp(s), 18, court, 0);
    carryDavidAron(s, ark, court, { from: 18, travel: -8, duration: 10 });
    davidBand(s, [[16.5, -3.4], [18.5, -5.4], [20.0, -7.4], [16.5, 3.4], [18.5, 5.4], [20.0, 7.4]], [2, 0], -8, 10);
    return;
  }
  if (id === 'david_six_paces') {
    buildSummit(s, 12, false, 'City of David (hill proxy)');
    const ark = s.put(buildDavidAronProp(s), 10, court, 0);
    carryDavidAron(s, ark, court, { from: 10, travel: 0, duration: 0 });
    altarFire(s, 15, 7.5);
    s.put(s.host.buildStoryOx({ gildedHorns: false, garland: false }), 15, court, 10.6, east);
    const kingRig = civilian(s, 'civilian_rishon', [11.5, court, 5.2], 15, 7.5, 'idle', king());
    s.safeClothTint(kingRig, 0xfaf5e8, tintCache, 'recolor');
    linenEphod(s, kingRig);
    for (const x of [12.1, 17.9]) {
      const offering = s.actor('kohen_white', x, court, 7.5, 15, 7.5, 'idle');
      if (x < 15) s.hold(offering, buildSilverBasinKafProp(s, true));
      s.frames.push(t => {
        offering.rightArm.rotation.x = -1.0 + 0.06 * sin(2 * t);
        offering.rightForearm.rotation.x = -0.75;
        if (x > 15) { offering.leftArm.rotation.x = -1.25; offering.leftForearm.rotation.x = -0.6; }
      });
    }
    davidBand(s, [[6, -6.5], [10, -8.5], [14, -7.5], [6, 6.5], [10, 12.8], [18.5, 11.5]], [10, 0], 0, 10, true);
    judeans(s, [[8, -10], [11, -12], [14, -10.5], [17, -9], [9, 11.5], [12, 13], [19, 11], [20, 4]], [10, 0]);
    return;
  }
  if (id === 'david_linen_dance') {
    buildSummit(s, 5, false, 'City of David (hill proxy)');
    const ark = s.put(buildDavidAronProp(s), 8, court, 0);
    carryDavidAron(s, ark, court, { from: 8, travel: 0, duration: 0 });
    const dancer = civilian(s, 'civilian_rishon', [2, court, 0], 8, 0, 'cheer', king());
    s.safeClothTint(dancer, 0xfaf5e8, tintCache, 'recolor');
    linenEphod(s, dancer);
    const yaw = dancer.root.rotation.y;
    s.frames.push(t => {
      const beat = sin(6 * t);
      dancer.root.position.set((2 + 0.9 * sin(1.5 * t)) * AMAH, court * AMAH + 0.1 * Math.abs(beat), 0.7 * cos(1.5 * t));
      dancer.root.rotation.y = yaw + 0.45 * sin(1.5 * t);
      dancer.torso.rotation.y = 0.28 * beat;
      dancer.leftArm.rotation.set(-2.25 + 0.3 * beat, 0, 0.42);
      dancer.rightArm.rotation.set(-2.25 - 0.3 * beat, 0, -0.42);
      dancer.leftForearm.rotation.x = dancer.rightForearm.rotation.x = -0.35;
      dancer.leftLeg.rotation.x = 0.55 * beat;
      dancer.rightLeg.rotation.x = -0.55 * beat;
    });
    davidBand(s, [[-3, -6], [0, -8], [3, -5.5], [6, -8], [9, -5.5], [12, -7.5]], [5, 0]);
    judeans(s, [[-3, 6.5], [0, 8.5], [3, 5.5], [6, 8], [9, 5.5], [12, 7.5]], [5, 0]);
    return;
  }
  // david_tent_zion
  buildSummit(s, -10, false, 'City of David (hill proxy)');
  s.put(buildZionTent(s), -18, court, 0);
  const ark = s.put(buildDavidAronProp(s), -11, court, 0);
  carryDavidAron(s, ark, court, { from: -11, travel: -7, duration: 5.5, setDown: { start: 6.2, end: 8.0 } });
  altarFire(s, -11.5, -5.5);
  const blessing = civilian(s, 'civilian_rishon', [-9, court, 0], 0, 0, 'bless', king());
  s.safeClothTint(blessing, 0xfaf5e8, tintCache, 'recolor');
  linenEphod(s, blessing);
  for (const side of sides) s.put(buildFestivalBasket(s), -6, court, side * 3.5, side * 0.6);
  const breadMat = s.surface(0xd89339);
  const men = judeans(s, [[-4, -9], [-1, -11], [-5.5, -6.5], [1, -7], [-4, -1.5], [-3.5, 1.5]], [-9, 0], 'cheer');
  [-4, -3.5].forEach((_, i) => {
    const loaf = new THREE.Mesh(s.own(new THREE.SphereGeometry(1, 12, 8).scale(0.11, 0.048, 0.11)), breadMat);
    loaf.name = 'Festival loaf';
    s.hold(men[4 + i]!, loaf);
  });
  for (const [x, z] of [[-5.5, 6.5], [1, 7], [-4, 9], [-1, 11]] as const) {
    s.actor('woman_shiloh', x, court, z, -9, 0, 'cheer');
  }
}

/** David's tent on Zion: six turned cedar posts, a crimson-and-indigo-and-gold canopy over a woven floor, open to the east. */
function buildZionTent(s: Stage) {
  const p = new Parts();
  const cedar = s.surface(0x93603a);
  const crimson = s.surface(0x8a1e24);
  const indigo = s.surface(0x284369);
  const rug = s.surface(0x6b2248);
  const postProfile: [number, number][] = [[0, 0], [0.16, 0], [0.16, 0.08], [0.09, 0.16], [0.085, 2.78], [0.12, 2.9], [0.12, 3.08], [0, 3.08]];
  for (const x of [-2.4, 0, 2.4]) for (const side of sides) {
    p.turn(cedar, postProfile, x, 0, side * 2.3);
    p.add(s.m.gold, new THREE.SphereGeometry(0.08, 10, 8), x, 3.12, side * 2.3);
  }
  p.box(rug, [5.6, 0.04, 4.9], [0, 0.02, 0]);
  p.box(s.m.gold, [5.7, 0.045, 0.1], [0, 0.025, -2.45]);
  p.box(s.m.gold, [5.7, 0.045, 0.1], [0, 0.025, 2.45]);
  // The canopy rises to a cedar ridge beam from eaves that are 3.1 m above the floor, so a man carrying the Aron passes beneath.
  const pitch = Math.atan2(0.62, 2.45);
  const slope = Math.hypot(2.45, 0.62) + 0.2;
  for (const side of sides) {
    const z = side * 1.22;
    p.add(crimson, new THREE.BoxGeometry(6.3, 0.07, slope).rotateX(side * pitch), 0, 3.4, z);
    for (const x of [-1.6, 0, 1.6]) p.add(indigo, new THREE.BoxGeometry(0.72, 0.078, slope * 0.96).rotateX(side * pitch), x, 3.405, z);
    for (const x of [-1.96, -1.24, -0.36, 0.36, 1.24, 1.96]) p.add(s.m.gold, new THREE.BoxGeometry(0.035, 0.082, slope * 0.96).rotateX(side * pitch), x, 3.407, z);
    p.box(cedar, [6.3, 0.14, 0.14], [0, 3.1, side * 2.3]);
    p.box(crimson, [6.3, 0.55, 0.05], [0, 2.75, side * 2.46]);
    p.box(s.m.gold, [6.3, 0.05, 0.06], [0, 2.46, side * 2.46]);
  }
  p.box(cedar, [6.5, 0.16, 0.16], [0, 3.72, 0]);
  p.box(indigo, [0.06, 2.9, 4.6], [-2.6, 1.55, 0]);
  // Triangular west gable cloth sealing the peak above the back wall (y = 3.0..3.72).
  const gable = new THREE.Shape();
  gable.moveTo(-2.3, 0);
  gable.lineTo(2.3, 0);
  gable.lineTo(0, 0.72);
  gable.closePath();
  p.add(indigo, new THREE.ExtrudeGeometry(gable, { depth: 0.06, bevelEnabled: false }).rotateY(east), -2.63, 3.0, 0);
  p.box(crimson, [0.05, 0.5, 4.6], [-2.56, 2.7, 0]);
  p.box(s.m.gold, [0.07, 0.05, 4.6], [-2.6, 2.44, 0]);
  // The eastern entrance is hung open: curtains gathered to the front posts with golden tiebacks.
  for (const side of sides) {
    p.box(crimson, [0.07, 2.5, 0.8], [2.46, 1.5, side * 1.9]);
    p.add(s.m.gold, new THREE.TorusGeometry(0.34, 0.03, 8, 20).rotateY(east), 2.5, 1.3, side * 1.9);
    p.add(s.m.gold, new THREE.SphereGeometry(0.07, 10, 8), 2.5, 1.3, side * 1.55);
  }
  // Two cedar trestles take the poles (z = ±0.6336 m): crossbar spans 1.48 m; legs tucked inward to z = ±0.32 m to clear bearers' legs.
  for (const x of [-1.4, 1.4]) {
    p.box(cedar, [0.14, 0.1, 1.48], [x, 1.05, 0]);
    for (const side of sides) p.box(cedar, [0.11, 1.0, 0.11], [x, 0.5, side * 0.32]);
  }
  return p.finish(s, 'Tent of David on Zion');
}

function buildFestivalBasket(s: Stage) {
  const p = new Parts();
  const wicker = s.surface(0xa8773b);
  const bread = s.surface(0xd89339);
  const meat = s.surface(0x6e2e1d);
  const dates = s.surface(0x5a331f);
  const raisin = s.surface(0x4b2a46);
  p.turn(wicker, [[0, 0], [0.24, 0], [0.4, 0.28], [0.43, 0.32], [0.39, 0.32], [0.32, 0.12], [0, 0.05]]);
  for (let i = 0; i < 3; i++) p.add(bread, new THREE.SphereGeometry(1, 14, 8).scale(0.15, 0.065, 0.15), 0.18 * cos(i * 2.1), 0.27, 0.18 * sin(i * 2.1));
  for (let i = 0; i < 3; i++) p.box(dates, [0.16, 0.07, 0.11], [0.2 * cos(i * 2.1 + 1), 0.3, 0.2 * sin(i * 2.1 + 1)], i);
  for (let i = 0; i < 3; i++) p.add(raisin, new THREE.CylinderGeometry(0.09, 0.095, 0.07, 12), 0.06 * cos(i * 2.1 + 2), 0.35, 0.06 * sin(i * 2.1 + 2));
  // Eshpar — roasted meat portion alongside loaves and ashishah raisin-cakes (Shmuel II 6:19, Pesachim 36b).
  p.add(meat, new THREE.CapsuleGeometry(0.055, 0.14, 6, 10).rotateZ(1.18), 0.05, 0.37, -0.08);
  p.add(bread, new THREE.SphereGeometry(1, 14, 8).scale(0.16, 0.07, 0.16), -0.04, 0.41, 0.06);
  return p.finish(s, 'Basket of loaves, eshpar meat portion, and raisin-cakes');
}

// ── Parashas HaMelech: the king's own Sefer Torah (Devarim 17:18–20; Sanhedrin 21b; Melachim II 11:14, 23:3) ──
const melech = label('The King of Israel', 'מלך ישראל');
const soferLabel = label('Sofer', 'סופר');
const seniorKohen = label('Senior Kohen', 'כהן בכיר');

/** Cedar standing desk: an angled stand for the Azarah's master scroll and a fresh scroll being copied beside it. */
function melechDesk(s: Stage) {
  const { wood, gold, bronze } = s.m;
  const p = new Parts();
  p.box(wood, [2.8, 0.07, 0.9], [0, 0.965, 0]);
  for (const x of sides) for (const z of sides) p.box(wood, [0.1, 0.93, 0.1], [x * 1.3, 0.465, z * 0.38]);
  for (const z of sides) p.box(wood, [2.6, 0.12, 0.05], [0, 0.88, z * 0.4]);
  for (const x of sides) p.box(wood, [0.05, 0.12, 0.76], [x * 1.3, 0.88, 0]);
  p.box(gold, [2.7, 0.012, 0.012], [0, 1.003, 0.43]);
  // Angled stand: the board is raised on its north (far) edge, so it reads from the south.
  p.add(wood, new THREE.BoxGeometry(0.76, 0.025, 0.74).rotateX(0.3), -0.9, 1.14, -0.05);
  p.box(wood, [0.7, 0.25, 0.04], [-0.9, 1.125, -0.4]);
  p.box(wood, [0.76, 0.05, 0.03], [-0.9, 1.045, 0.31]);
  p.turn(bronze, [[0, 0], [0.04, 0], [0.045, 0.03], [0.03, 0.06], [0.04, 0.075], [0, 0.075]], 0.95, 1, 0.25);
  const desk = p.finish(s, 'Carved cedar scribe desk');
  const holder = new THREE.Group();
  holder.position.set(-0.9, 1.16, -0.05);
  holder.rotation.x = 0.3;
  const master = buildScroll(s, true);
  master.rotation.x = -east;
  master.position.set(-0.16, 0.068, 0.2);
  holder.add(master);
  desk.add(holder);
  const fresh = buildScroll(s, false, true);
  fresh.rotation.x = -east;
  fresh.position.set(0.7 - 0.16, 1.074, 0.2);
  desk.add(fresh);
  // Two lines of fresh ink spread RTL (-X) across the new parchment sheet as the scribes copy.
  const ink = s.surface(0x1d1a17), line = s.own(new THREE.BoxGeometry(0.2, 0.002, 0.011).translate(-0.1, 0, 0));
  const lines = [0.16, 0.04].map((z, i) => {
    const mark = new THREE.Mesh(line, ink);
    mark.position.set(0.7 + 0.11, 1.1145, z);
    desk.add(mark);
    return { mark, i };
  });
  s.frames.push((_, time) => {
    for (const { mark, i } of lines) mark.scale.x = Math.max(0.001, smoothstep(time, 0.5 + i * 3.5, 4 + i * 3.5));
  });
  return desk;
}

/** Compact gold-encased miniature Sefer Torah: case, two rollers, finials and woven cord. */
function miniTorahCase(s: Stage) {
  const { gold, wood } = s.m;
  const p = new Parts();
  p.add(gold, new THREE.CylinderGeometry(0.052, 0.052, 0.2, 16));
  p.add(wood, new THREE.CylinderGeometry(0.012, 0.012, 0.28, 8));
  for (const y of [-0.105, 0.105]) p.add(gold, new THREE.CylinderGeometry(0.062, 0.062, 0.018, 16), 0, y);
  for (const y of [-0.14, 0.14]) p.add(gold, new THREE.SphereGeometry(0.02, 8, 6), 0, y);
  [0x2f6fb0, 0xf1e6c9, 0xa61f1b].forEach((color, i) => {
    p.add(s.surface(color), new THREE.TorusGeometry(0.055 + 0.003 * i, 0.006, 6, 20).rotateX(PI / 2), 0, -0.06 + i * 0.06);
  });
  return p.finish(s, 'Miniature gold-cased Sefer Torah');
}

/** The king reads from an open scroll: head bowed in humility, arms raised to the page. */
function kingReads(s: Stage, king: DetailedHumanRig, nod = 0.045) {
  const scroll = buildScroll(s, true);
  scroll.position.x = 0.30;
  scroll.rotation.x = 0.62;
  scroll.rotation.y = PI;
  s.hold(king, scroll);
  s.frames.push(t => {
    king.leftArm.rotation.x = king.rightArm.rotation.x = -0.45;
    king.leftForearm.rotation.x = king.rightForearm.rotation.x = -1.32;
    king.head.rotation.x = 0.3 + nod * sin(t * 1.3);
  });
}

function glanceDown(s: Stage, rig: DetailedHumanRig, phase: number, base = 0.12) {
  s.frames.push(t => { rig.head.rotation.x = base + 0.05 * sin(t * 1.1 + phase); });
}

function melechPillar(s: Stage) {
  const { bronze } = s.m;
  const stone = s.surface(0xe4d6b4), groove = s.surface(0xb8a584), p = new Parts();
  p.box(s.m.wood, [4.0, 0.2, 3.0], [0, 0.1, 0]);
  p.box(stone, [3.0, 0.2, 2.2], [0, 0.3, 0]);
  const x = 1.0, y = 0.4, z = -0.3;
  p.turn(stone, [[0, 0], [0.36, 0], [0.36, 0.1], [0.3, 0.15], [0.26, 0.22], [0.25, 2.3], [0.26, 2.36], [0, 2.36]], x, y, z);
  for (let i = 0; i < 12; i++) {
    const a = i * PI / 6;
    p.box(groove, [0.02, 1.95, 0.05], [x + 0.25 * cos(a), y + 1.28, z + 0.25 * sin(a)], -a);
  }
  p.turn(bronze, [[0, 2.36], [0.3, 2.36], [0.31, 2.42], [0.4, 2.62], [0.42, 2.78], [0.3, 2.84], [0, 2.84]], x, y, z);
  p.turn(bronze, [[0.27, 2.3], [0.3, 2.3], [0.3, 2.36], [0.27, 2.36]], x, y, z);
  return p.finish(s, 'Royal standing pillar on a two-step dais');
}

function parashasHamelech(s: Stage, id: string) {
  s.replaceFixed('Bayis Rishon', 'blessing-1', 'blessing--1', 'service-1', 'service--1');
  const sage = (x: number, z: number, lx: number, lz: number, phase: number) => {
    const rig = civilian(s, 'civilian_rishon', [x, court, z], lx, lz);
    if (phase % 2 === 0) s.elder(rig, 'pilgrim_biblical', 'civilian_rishon');
    glanceDown(s, rig, phase);
    return rig;
  };
  if (id === 'melech_copying_scroll') {
    const dx = 18.5, dz = 26;
    s.put(melechDesk(s), dx, court, dz);
    // Staged in Ezras Yisrael (clear of Duchan and altar vessels). South side reads upright.
    const king = s.actor('king_shlomo', dx - 1.9, court, dz + 1.3, dx - 1.9, dz - 1, 'idle', melech);
    s.frames.push(t => {
      king.leftArm.rotation.x = king.rightArm.rotation.x = -0.35;
      king.leftForearm.rotation.x = king.rightForearm.rotation.x = -0.85;
      king.head.rotation.x = 0.34 + 0.03 * sin(t * 0.9);
    });
    [dx + 1.0, dx + 1.9].forEach((x, i) => {
      const scribe = civilian(s, 'civilian_rishon', [x, court, dz + 1.3], x, dz - 1, 'idle', soferLabel);
      // Clean tapered reed kulmus (no feather vane).
      const quill = new Parts();
      quill.add(s.m.wood, new THREE.CylinderGeometry(0.006, 0.002, 0.22, 6).rotateX(-0.5));
      s.hold(scribe, quill.finish(s, 'Reed kulmus'));
      s.frames.push(t => {
        scribe.rightArm.rotation.x = -0.58;
        scribe.rightForearm.rotation.x = -0.78 + 0.07 * sin(5 * t + i * 2.1);
        scribe.leftArm.rotation.x = -0.45;
        scribe.leftForearm.rotation.x = -0.82;
        scribe.head.rotation.x = 0.42;
      });
    });
    for (const [i, x] of [dx - 2.5, dx - 1.2].entries()) {
      const guard = s.actor('kohen_white', x, court, dz - 1.3, dx - 1.9, dz, 'idle',
        i === 0 ? label('Shomer Sefer HaAzarah', 'שומר ספר העזרה') : undefined);
      glanceDown(s, guard, x, 0.1);
    }
    sunbeams(s, [dx, court, dz], 9);
    return;
  }
  if (id === 'melech_arm_torah') {
    const kx = 18, kz = 26;
    // King faces west so the left arm holding the miniature Sefer Torah faces the south camera.
    const king = s.actor('king_shlomo', kx, court, kz, -40, kz, 'idle', melech);
    const priest = s.actor('kohen_white', kx, court, kz + 1.2, kx, kz, 'idle', seniorKohen);
    const out = Math.sign(king.leftArm.position.x) || 1;
    const mini = miniTorahCase(s);
    const armCase = mini.clone();
    armCase.position.set(out * 0.075, -0.15, 0);
    const radiance = s.glow(0xffd36b, 0.3);
    armCase.add(new THREE.Mesh(s.own(new THREE.SphereGeometry(0.17, 12, 8)), radiance));
    const cord = s.surface(0xa61f1b), bandGeo = s.own(new THREE.TorusGeometry(0.058, 0.007, 6, 20).rotateX(PI / 2).scale(1.85, 1, 1));
    const bands = [-0.09, -0.21].map(y => {
      const band = new THREE.Mesh(bandGeo, cord);
      band.position.set(out * 0.055, y, 0);
      return band;
    });
    king.leftArm.add(armCase, ...bands);
    const handCase = mini.clone();
    handCase.rotation.z = 1.2;
    const sender = s.hold(priest, handCase);
    const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
    s.frames.push((t, time) => {
      const fastened = time >= 3.4;
      handCase.visible = !fastened;
      armCase.visible = bands[0].visible = bands[1].visible = fastened;
      if (!fastened) {
        const u = smoothstep(time, 3.0, 3.4);
        armCase.getWorldPosition(tmpB);
        sender.worldToLocal(tmpB);
        handCase.position.lerpVectors(tmpA.set(0, 0, 0), tmpB, u);
      }
      radiance.opacity = 0.32 * smoothstep(time, 3.4, 4.6) * (0.75 + 0.25 * sin(4 * t));
      const raise = smoothstep(time, 0.5, 2) * (1 - smoothstep(time, 5, 7));
      king.leftArm.rotation.x = -0.05 - 0.5 * raise;
      king.leftForearm.rotation.x = -0.9 * raise;
      king.rightArm.rotation.x = -0.05;
      king.head.rotation.x = -0.05;
      const reach = 1 - smoothstep(time, 5, 6.5);
      priest.leftArm.rotation.x = priest.rightArm.rotation.x = -0.2 - 0.55 * reach;
      priest.leftForearm.rotation.x = priest.rightForearm.rotation.x = -0.4 - 0.7 * reach + 0.06 * sin(6 * t) * smoothstep(time, 2.5, 3.5) * reach;
      priest.head.rotation.x = 0.28;
    });
    [[21, 23.8], [21.8, 25.3], [21.8, 27.0], [21, 28.5]].forEach(([x, z], i) => {
      if (i % 2) glanceDown(s, s.actor('kohen_white', x, court, z, kx, kz), i, 0.1);
      else sage(x, z, kx, kz, i);
    });
    sunbeams(s, [kx, court, kz], 9);
    return;
  }
  if (id === 'melech_humble_reading') {
    // Ezras Yisrael, north of the Mizbeach: the pillars Yachin and Boaz are in plain sight past its north side.
    const king = s.actor('king_shlomo', 15.6, court, -30, -58, -6, 'idle', melech);
    kingReads(s, king);
    // Two guards hold bronze-tipped spears a few steps behind him.
    const sp = new Parts();
    sp.turn(s.m.wood, [[0, -1.0], [0.02, -1.0], [0.018, 1.05], [0, 1.05]]);
    sp.turn(s.m.bronze, [[0, 1.0], [0.028, 1.0], [0.058, 1.12], [0, 1.36]]);
    const spear = sp.finish(s, 'Bronze-tipped ceremonial spear');
    for (const z of [-33.2, -27.4]) {
      const guard = s.actor('kohen_white', 20.6, court, z, -58, -6, 'hold_spear');
      s.hold(guard, spear.clone());
    }
    sunbeams(s, [15.6, court, -30], 10);
    return;
  }
  // melech_royal_pillar — south of Duchan at (15.4, court, 27), sages inside Ezras Yisrael (x = 17.8..22.2, z = 21..33).
  s.put(melechPillar(s), 15.4, court, 27);
  const [kx0, kz0] = [15.4 - 0.4 / AMAH, 27 + 0.2 / AMAH];
  const king = s.actor('king_shlomo', kx0, court + 0.4 / AMAH, kz0, 24, 27, 'idle', melech);
  kingReads(s, king, 0.02);
  for (let i = 0; i < 8; i++) {
    const z = 21.6 + i * 1.55;
    const x = 17.8 + 4.4 * (1 - Math.abs(i - 3.5) / 4.2);
    sage(x, z, kx0, kz0, i);
  }
  sunbeams(s, [15.4, court, 27], 10);
}

// ── Shmuel & David: the prophetic blueprint of the Sanctuary ────────────────────────────────
// Prop-local geometry is in metres; every outline coordinate below is in amos and converted once.

/** Carved cedar survey table: unrolled map of the hilltop, a six-handbreadth measuring reed and two laid scrolls. */
function surveyTable(s: Stage) {
  const p = new Parts();
  const cedar = s.surface(0x8a5a35), parchment = s.surface(0xf0d9a6), ink = s.surface(0x3a2616), reed = s.surface(0xd5af69);
  p.box(cedar, [2.6, 0.07, 1.05], [0, 0.865, 0]);
  for (const sx of sides) for (const sz of sides) p.box(cedar, [0.09, 0.83, 0.09], [sx * 1.18, 0.415, sz * 0.45]);
  for (const sz of sides) {
    p.box(cedar, [2.4, 0.1, 0.04], [0, 0.78, sz * 0.45]);
    p.box(s.m.gold, [2.58, 0.012, 0.012], [0, 0.903, sz * 0.51]);
  }
  p.box(parchment, [1.5, 0.01, 0.8], [-0.2, 0.905, 0]);
  const rect = (cx: number, cz: number, w: number, d: number) => {
    for (const sz of sides) p.box(ink, [w, 0.004, 0.012], [cx, 0.912, cz + sz * d / 2]);
    for (const sx of sides) p.box(ink, [0.012, 0.004, d], [cx + sx * w / 2, 0.912, cz]);
  };
  rect(-0.2, 0, 1.3, 0.66);
  rect(-0.55, 0, 0.5, 0.26);
  rect(0.15, 0, 0.16, 0.16);
  for (let i = 0; i < 8; i++) p.box(ink, [0.07, 0.004, 0.012], [0.4 - i * 0.14, 0.912, 0.2]);
  p.add(s.m.gold, new THREE.SphereGeometry(0.03, 8, 6), -0.78, 0.93, 0);
  p.add(reed, new THREE.CylinderGeometry(0.014, 0.014, 1.92, 8).rotateZ(east), -0.2, 0.92, 0.43);
  for (let i = 0; i <= 4; i++) p.add(ink, new THREE.CylinderGeometry(0.017, 0.017, 0.012, 8).rotateZ(east), -1.16 + i * 0.48, 0.92, 0.43);
  const table = p.finish(s, 'Prophetic survey table');
  [[0.56, false], [0.98, true]].forEach(([x, turned]) => {
    const scroll = buildScroll(s, turned as boolean);
    scroll.rotation.x = -east;
    scroll.position.set(x as number, 0.974, 0.3);
    table.add(scroll);
  });
  return table;
}

/** Narrow cedar table the King and the prince share, its long edge running north to south. */
function handoffTable(s: Stage) {
  const p = new Parts();
  const cedar = s.surface(0x8a5a35), parchment = s.surface(0xf0d9a6), ink = s.surface(0x3a2616);
  p.box(cedar, [0.7, 0.07, 1.7], [0, 0.865, 0]);
  for (const sx of sides) for (const sz of sides) p.box(cedar, [0.09, 0.83, 0.09], [sx * 0.28, 0.415, sz * 0.74]);
  for (const sx of sides) p.box(s.m.gold, [0.012, 0.012, 1.68], [sx * 0.34, 0.903, 0]);
  // Two reference architectural sheets resting on the table.
  for (const sz of sides) {
    p.box(parchment, [0.46, 0.008, 0.36], [0, 0.904, sz * 0.48]);
    p.box(ink, [0.34, 0.003, 0.012], [0, 0.91, sz * 0.48]);
    p.box(ink, [0.24, 0.003, 0.012], [-0.04, 0.91, sz * 0.48 + 0.07]);
  }
  return p.finish(s, 'Cedar table of the king');
}

/** The scroll of the plan of the Beis HaMikdash: parchment, crimson cord and a gold seal. */
function blueprintScroll(s: Stage) {
  const p = new Parts();
  const parchment = s.surface(0xf6e3b5), cord = s.surface(0x8a1e24);
  p.add(parchment, new THREE.CylinderGeometry(0.05, 0.05, 0.38, 14), 0, 0, 0);
  for (const y of [-0.20, 0.20]) p.add(s.m.gold, new THREE.CylinderGeometry(0.062, 0.062, 0.025, 14), 0, y, 0);
  p.add(cord, new THREE.TorusGeometry(0.053, 0.008, 6, 16).rotateX(east), 0, 0, 0);
  p.add(s.m.gold, new THREE.CylinderGeometry(0.04, 0.04, 0.014, 14).rotateX(east), 0, 0, 0.056);
  const g = p.finish(s, 'Gold-sealed blueprint scroll');
  g.rotation.z = 0.08;
  return g;
}

/**
 * True 1:1 First Temple wireframe: Devir (-128..-108), Heichal (-108..-68), Ulam (-68..-58),
 * Yachin & Boaz (-55.5, ±7.6), Mizbeach (-27..1, -14..14) and south ramp [-18..-8]×[14..44].
 */
function buildBlueprintOutline(s: Stage, centre: number, rise: boolean) {
  const rodA = s.glow(0xffd36b, 0.7), rodB = s.glow(0xfff0b8, 0.55), footMat = s.glow(0xe0a83c, 0.45);
  const frame = new Parts(), feet = new Parts();
  const thick = 0.09;
  let n = 0;
  const rod = () => (n++ % 2 ? rodA : rodB);
  const wireBox = (x0: number, x1: number, z0: number, z1: number, height: number, mid = false) => {
    const [X0, X1, Z0, Z1, H] = [x0 * AMAH, x1 * AMAH, z0 * AMAH, z1 * AMAH, height * AMAH];
    for (const y of mid ? [0.045, H / 2, H] : [0.045, H]) {
      for (const z of [Z0, Z1]) frame.box(rod(), [X1 - X0 + thick, thick, thick], [(X0 + X1) / 2, y, z]);
      for (const x of [X0, X1]) frame.box(rod(), [thick, thick, Z1 - Z0 + thick], [x, y, (Z0 + Z1) / 2]);
    }
    for (const [xa, X] of [[x0, X0], [x1, X1]] as const) for (const [za, Z] of [[z0, Z0], [z1, Z1]] as const) {
      frame.box(rod(), [thick, H, thick], [X, H / 2, Z]);
      const depth = summitDrop(xa, za, centre);
      if (depth > 0.05) feet.box(footMat, [thick, depth, thick], [X, -depth / 2, Z]);
    }
  };
  wireBox(-128, -108, -10, 10, 20);
  wireBox(-108, -68, -10, 10, 30, true);
  wireBox(-68, -58, -10, 10, 30);
  // Ulam doorway 10×20 amos at x = -68.
  const doorH = 20 * AMAH;
  for (const z of [-5, 5]) frame.box(rod(), [thick, doorH, thick], [-68 * AMAH, doorH / 2, z * AMAH]);
  frame.box(rod(), [thick, thick, 10 * AMAH], [-68 * AMAH, doorH, 0]);
  // Mizbeach base (-27..1, -14..14, h=1), main body (-23..-3, -10..10, h=10), and south ramp [-18..-8]×[14..44].
  wireBox(-27, 1, -14, 14, 1);
  wireBox(-23, -3, -10, 10, 10);
  const rampLen = Math.hypot(30 * AMAH, 10 * AMAH);
  const rampPitch = Math.atan2(10, 30);
  for (const rx of [-18, -8]) {
    frame.add(rod(), new THREE.BoxGeometry(thick, thick, rampLen).rotateX(rampPitch), rx * AMAH, 5 * AMAH, 29 * AMAH);
    const d0 = summitDrop(rx, 44, centre);
    if (d0 > 0.05) feet.box(footMat, [thick, d0, thick], [rx * AMAH, -d0 / 2, 44 * AMAH]);
  }
  frame.box(rod(), [10 * AMAH, thick, thick], [-13 * AMAH, 0.045, 44 * AMAH]);
  frame.box(rod(), [10 * AMAH, thick, thick], [-13 * AMAH, 10 * AMAH, 14 * AMAH]);
  // Yachin and Boaz at (-55.5, ±7.6): eighteen-amah shafts with 5-amah capitals (Yirmiyahu 52:21–22).
  const pillarH = 18 * AMAH, capH = 5 * AMAH, radius = 12 / (2 * PI) * AMAH;
  for (const z of [-7.6, 7.6]) {
    const cx = -55.5 * AMAH, cz = z * AMAH;
    for (let i = 0; i < 8; i++) {
      const a = i * PI / 4;
      frame.add(rod(), new THREE.CylinderGeometry(0.035, 0.035, pillarH, 6), cx + radius * cos(a), pillarH / 2, cz + radius * sin(a));
    }
    for (const h of [0.05, pillarH * 0.5, pillarH, pillarH + capH * 0.5, pillarH + capH]) {
      frame.add(rod(), new THREE.TorusGeometry(h > pillarH ? radius * 1.28 : h === pillarH ? radius * 1.15 : radius, 0.04, 5, 20).rotateX(east), cx, h, cz);
    }
  }
  const vision = s.put(frame.finish(s, 'Golden blueprint outline'), 0, court, 0);
  s.put(feet.finish(s, 'Blueprint footings'), 0, court, 0);
  s.frames.push((t, time) => {
    vision.scale.y = rise ? lerp(0.15, 1, smoothstep(time, 0.5, 7.5)) : 1;
    const fade = rise ? 0.45 + 0.55 * smoothstep(time, 0, 2.5) : 1;
    rodA.opacity = (0.7 + 0.15 * sin(2.1 * t)) * fade;
    rodB.opacity = (0.55 + 0.15 * sin(2.1 * t + PI)) * fade;
    footMat.opacity = 0.45 * fade;
  });
}

function shmuelDavidBlueprint(s: Stage, id: string) {
  const shlomoName = label('Shlomo', 'שלמה');
  const tintCache = new Map<string, THREE.BufferGeometry>();
  const princeYouth = (x: number, z: number, lx: number, lz: number) => {
    // Beardless youth prince Shlomo (Seder Olam 14) in royal indigo cloth.
    const boy = s.actor('child_shmuel', x, court, z, lx, lz, 'idle', shlomoName, undefined, undefined, 1.72);
    boy.root.scale.setScalar(0.86);
    s.safeClothTint(boy, 0x3c5280, tintCache, 'recolor');
    return boy;
  };
  const awe = (rig: DetailedHumanRig, phase: number) => {
    s.frames.push(t => { rig.head.rotation.x = -0.06 + 0.02 * sin(t * 0.9 + phase); });
  };
  if (id === 'blueprint_ramah_survey') {
    buildSummit(s, 4, false, 'Ramah (hilltop proxy)');
    s.put(surveyTable(s), 4, court, 0);
    const shmuel = civilian(s, 'civilian_shiloh', [3.0, court, 2.1], 3.0, 0, 'idle', label('Shmuel HaNavi', 'שמואל הנביא'));
    s.elder(shmuel, 'pilgrim_biblical', 'civilian_shiloh');
    linenEphod(s, shmuel);
    const young = civilian(s, 'civilian_shiloh', [5.2, court, 2.1], 5.2, 0, 'idle', label('David', 'דוד'));
    young.root.scale.setScalar(0.94);
    const harp = musicProps(s, true).kinnor.clone();
    harp.position.set(0, -0.04, -0.115);
    s.hold(young, harp, 'left');
    s.frames.push(t => {
      shmuel.torso.rotation.set(0.28, 0.5, 0);
      shmuel.head.rotation.set(0.12, 0.35, 0);
      shmuel.rightArm.rotation.x = -1.2 + 0.03 * sin(t);
      shmuel.rightForearm.rotation.x = -0.25;
      shmuel.leftArm.rotation.x = -0.7;
      shmuel.leftForearm.rotation.x = -0.9;
      young.torso.rotation.set(0.32, 0.3, 0);
      young.head.rotation.set(0.18, 0.3 + 0.03 * sin(0.8 * t), 0);
      young.rightArm.rotation.x = -0.85;
      young.rightForearm.rotation.x = -0.7;
      young.leftArm.rotation.x = -0.15;
      young.leftForearm.rotation.x = -0.45;
    });
    [2.2, 4.0, 5.8].forEach((x, i) => {
      const sage = civilian(s, 'civilian_shiloh', [x, court, -2.1], x, 0);
      if (i % 2 === 0) s.elder(sage, 'pilgrim_biblical', 'civilian_shiloh');
      sage.torso.rotation.x = 0.16;
      glanceDown(s, sage, i, 0.2);
    });
    return;
  }
  if (id === 'blueprint_david_to_shlomo') {
    buildSummit(s, 0, false, 'Mount Moriah');
    s.put(handoffTable(s), 0, court, 0);
    const king = s.actor('king_shlomo', 2, court, 0, -2, 0, 'idle', david);
    const prince = princeYouth(-2, 0, 2, 0);
    const scroll = s.put(blueprintScroll(s), 0, court, 0);
    const aura = s.glow(0xffd36b, 0.2);
    scroll.add(new THREE.Mesh(s.own(new THREE.SphereGeometry(0.34, 16, 12)), aura));
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    s.frames.push((t, time) => {
      const giver = smoothstep(time, 1, 3.2) - smoothstep(time, 5, 7);
      const taker = smoothstep(time, 2.4, 4.6) - 0.65 * smoothstep(time, 6.5, 9);
      king.rightArm.rotation.x = -0.35 - 0.95 * giver;
      king.rightForearm.rotation.x = -0.9 + 0.65 * giver;
      king.head.rotation.x = 0.08;
      prince.rightArm.rotation.x = -0.35 - 0.95 * taker;
      prince.rightForearm.rotation.x = -0.9 + 0.65 * taker;
      prince.torso.rotation.x = 0.12 * smoothstep(time, 4.5, 6.5);
      king.root.updateMatrixWorld(true);
      prince.root.updateMatrixWorld(true);
      king.handHold.getWorldPosition(a);
      prince.handHold.getWorldPosition(b);
      const u = smoothstep(time, 3.2, 5.4);
      scroll.position.copy(a).lerp(b, u);
      scroll.position.y += 0.07 * sin(PI * u);
      scroll.parent?.updateWorldMatrix(true, false);
      scroll.parent?.worldToLocal(scroll.position);
      aura.opacity = (0.12 + 0.18 * smoothstep(time, 2.5, 4.5)) * (0.85 + 0.15 * sin(5 * t));
    });
    for (let i = 0; i < 6; i++) {
      const angle = PI * (0.14 + 0.72 * i / 5);
      const x = 6.2 * cos(angle), z = 6.2 * sin(angle);
      const elder = civilian(s, 'civilian_rishon', [x, court, z], 0, 0);
      if (i % 2 === 0) s.elder(elder, 'pilgrim_biblical', 'civilian_rishon');
      elder.torso.rotation.x = 0.1;
      glanceDown(s, elder, i, 0.1);
    }
    return;
  }
  if (id === 'blueprint_golden_outline') {
    buildSummit(s, -12, false, 'Mount Moriah');
    buildBlueprintOutline(s, -12, true);
    buildCloudGlow(s, [-68, 18, 0], [16, 10, 8], 0xffd98a, 0.06);
    const king = s.actor('king_shlomo', 4, court, 5.2, -68, 5.2, 'idle', david);
    const prince = princeYouth(4, 7.2, -68, 7.2);
    s.frames.push(() => {
      king.rightArm.rotation.x = -0.85;
      king.rightForearm.rotation.x = -0.35;
      prince.leftArm.rotation.x = prince.rightArm.rotation.x = -0.5;
      prince.leftForearm.rotation.x = prince.rightForearm.rotation.x = -1.1;
    });
    awe(king, 0);
    awe(prince, 1.7);
    return;
  }
  // blueprint_chazak_vematz
  buildSummit(s, -8, false, 'Mount Moriah', 12.5);
  buildBlueprintOutline(s, -8, false);
  buildCloudGlow(s, [-68, 18, 0], [16, 10, 8], 0xffd98a, 0.06);
  const prince = princeYouth(2, 0, -40, 1.5);
  const king = s.actor('king_shlomo', 2.85, court, 0.55, 2, 0, 'idle', david);
  const blessing = s.glow(0xffd36b, 0.2);
  prince.torso.add(new THREE.Mesh(s.own(new THREE.SphereGeometry(0.5, 16, 12)).translate(0, 0.5, 0), blessing));
  s.frames.push((t, time) => {
    const lay = smoothstep(time, 1.5, 3.2);
    king.rightArm.rotation.x = -0.35 - 0.85 * lay;
    king.rightForearm.rotation.x = -0.9 + 0.55 * lay + 0.04 * sin(2 * t) * lay;
    king.head.rotation.x = 0.1;
    prince.head.rotation.x = 0.1 * lay;
    blessing.opacity = (0.06 + 0.16 * lay) * (0.85 + 0.15 * sin(4 * t));
  });
  for (let i = 0; i < 10; i++) {
    const z = -6.75 + i * 1.5;
    const elder = civilian(s, 'civilian_rishon', [11.5 - 5.5 * (1 - (z / 6.75) ** 2), court, z], 2, 0, 'cheer');
    if (i % 2 === 0) s.elder(elder, 'pilgrim_biblical', 'civilian_rishon');
  }
  sunbeams(s, [6, court, 0], 14);
}

const scenes = new Map<string, (s: Stage, id: string) => void>();
for (const id of ['eldad_seventy_gather', 'eldad_cloud_prophecy', 'eldad_camp_report', 'eldad_moshe_humility']) scenes.set(id, eldadScenes);
for (const id of ['miriam_sudden_call', 'miriam_pillar_cloud', 'miriam_keil_na', 'miriam_seven_days']) scenes.set(id, miriamScenes);
for (const id of ['tzelofchad_five_sisters', 'tzelofchad_plea', 'tzelofchad_before_hashem', 'tzelofchad_eternal_law']) scenes.set(id, daughters);
for (const id of ['yehoshua_erects_shiloh', 'yehoshua_survey_scrolls', 'yehoshua_urim_lots', 'yehoshua_tribes_inherit']) scenes.set(id, shilohLots);
scenes.set('yoshiyahu_repairs', yoshiyahuRepairs);
for (const id of ['yoshiyahu_scroll_found', 'yoshiyahu_rends_garment', 'yoshiyahu_covenant_pillar']) scenes.set(id, yoshiyahuTorah);
for (const id of ['yirmiyahu_gate_call', 'yirmiyahu_shiloh_warning', 'yirmiyahu_confronted', 'yirmiyahu_princes_shield']) scenes.set(id, yirmiyahuSermon);
for (const id of ['shechinah_keruv_threshold', 'shechinah_altar_court', 'shechinah_east_gate_wall', 'shechinah_har_hazeisim']) scenes.set(id, shechinahJourney);
for (const id of ['givon_thousand_olos', 'givon_lev_shomea', 'givon_wisdom_granted', 'givon_dawn_builder']) scenes.set(id, givon);
for (const id of ['zechariah_stands_high', 'zechariah_tense_court', 'zechariah_solemn_dusk', 'zechariah_teshuvah_lesson']) scenes.set(id, zechariah);
for (const id of ['uziyahu_proud_approach', 'uziyahu_eighty_kohanim', 'uziyahu_forehead_sign', 'uziyahu_hasty_exit']) scenes.set(id, uziyahu);
for (const id of ['chizkiyahu_open_doors', 'chizkiyahu_cleanse_house', 'chizkiyahu_runners_iyar', 'chizkiyahu_fourteen_days']) scenes.set(id, greatPesach);
for (const id of ['yeshayahu_year_uziyahu', 'yeshayahu_kadosh_smoke', 'yeshayahu_glowing_coal', 'yeshayahu_hineni']) scenes.set(id, yeshayahuVision);
for (const id of ['shiloh_aron_taken', 'shiloh_eli_waits', 'shiloh_runner_news', 'shiloh_quiet_stone']) scenes.set(id, shilohCapture);
for (const id of ['nov_david_arrives', 'nov_warm_loaves', 'nov_pikuach_nefesh', 'nov_sword_ephod']) scenes.set(id, nov);
for (const id of ['korach_250_censers', 'korach_aharon_runs', 'korach_bronze_plating', 'korach_peace_returns']) scenes.set(id, korach);
for (const id of ['mateh_twelve_staves', 'mateh_blossoms', 'mateh_princes_behold', 'mateh_eternal_keepsake']) scenes.set(id, mateh);
for (const id of ['shimon_alex_march', 'shimon_alex_bows', 'shimon_alex_vision', 'shimon_alex_peace']) scenes.set(id, shimonAlexander);
for (const id of ['chizkiyahu_scroll', 'chizkiyahu_spread_letter', 'chizkiyahu_yeshayahu', 'chizkiyahu_deliverance']) scenes.set(id, chizkiyahu);
for (const id of ['betzalel_gifts', 'betzalel_wisdom', 'betzalel_kerashim', 'betzalel_cloud']) scenes.set(id, betzalel);
for (const id of ['nadav_pans', 'nadav_fire', 'nadav_aharon_still', 'nadav_mishael']) scenes.set(id, nadav);
for (const id of ['shmuel_lamp', 'shmuel_three_calls', 'shmuel_hineni', 'shmuel_prophet']) scenes.set(id, shmuel);
for (const id of ['shamir_silence', 'shamir_cleave', 'shamir_gold_cedar', 'shamir_covenant']) scenes.set(id, shamir);
for (const id of ['eighth_tribes', 'eighth_avodah', 'eighth_blessing', 'eighth_fire']) scenes.set(id, eighthDay);
for (const id of ['nesiim_wagons', 'nesiim_leviyim', 'nesiim_nachshon', 'nesiim_voice']) scenes.set(id, nesiim);
for (const id of ['aravnah_floor', 'aravnah_purchase', 'aravnah_fire', 'aravnah_temple']) scenes.set(id, aravnahScenes);
for (const id of ['yoshiyahu_decree', 'yoshiyahu_lift', 'yoshiyahu_descent', 'yoshiyahu_stone']) scenes.set(id, yoshiyahu);
for (const id of ['ezra_altar', 'ezra_trumpets', 'ezra_tears_joy', 'ezra_chaggai']) scenes.set(id, ezraFoundation);
for (const id of ['david_levite_shoulders', 'david_six_paces', 'david_linen_dance', 'david_tent_zion']) scenes.set(id, davidAronJerusalem);
for (const id of ['melech_copying_scroll', 'melech_arm_torah', 'melech_humble_reading', 'melech_royal_pillar']) scenes.set(id, parashasHamelech);
for (const id of ['blueprint_ramah_survey', 'blueprint_david_to_shlomo', 'blueprint_golden_outline', 'blueprint_chazak_vematz']) scenes.set(id, shmuelDavidBlueprint);

export const EARLY_EXTRA_SCENE_IDS: ReadonlySet<string> = new Set(scenes.keys());

export function setupEarlyExtraScene(sceneId: string, host: StoryStageHost): boolean {
  const setup = scenes.get(sceneId);
  if (!setup) return false;
  const s = new Stage(host);
  setup(s, sceneId);
  const update: Frame = (elapsed, time) => {
    for (const pose of s.frames) pose(elapsed, time);
    for (const level of s.grips) level(elapsed, time);
  };
  update(0, 0);
  host.addFx(update);
  return true;
}
