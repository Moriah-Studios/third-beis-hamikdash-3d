/** Live early-era story cast. Coordinates on the site are in amos, articulated props in metres. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AMAH, ARON } from '../data/dimensions';
import { ERA_LAYOUT } from '../data/eras';
import type { BilingualText } from '../data/playthroughs';
import { createVolumePlume } from '../materials/volumePlume';
import { createFresnelGlowMaterial, createStoryFireColumnMaterial } from './storyStage';
import { getSharedHumanAssetBank, type DetailedDress, type DetailedHumanRig, type HumanAssetBank } from './humanFigures';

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
const aravnah = label('Aravnah', 'ארונה');

class Stage {
  host: StoryStageHost;
  m: StoryStageHost['mats'];
  frames: Frame[] = [];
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
    else if (name === david || pose === 'weep') this.elder(rig, role, dressOverride);
    return rig;
  }

  // Retain the host's skeleton, labels and choreography while using the shared
  // grey-bearded dress sets for elders and the white garments in the Devir.
  elder(rig: DetailedHumanRig, role: Role, dressOverride?: 'civilian_sheni' | 'civilian_mishkan' | 'civilian_shiloh' | 'civilian_rishon' | 'civilian_ezra') {
    const dress = dressOverride ?? (role === 'kohen_white' ? 'kohen_gadol_lavan' : role === 'king_shlomo' ? 'king_shlomo'
      : role === 'pilgrim_herodian' ? 'civilian_ezra' : 'civilian_rishon');
    const bank = this.humans ??= this.own(getSharedHumanAssetBank());
    const set = bank.getDressSet(dress, true, 'grey');
    for (const part of rig.root.children) {
      if (!(part instanceof THREE.SkinnedMesh)) continue;
      if (part.material === bank.clothMat) part.geometry = set.clothGeo;
      if (part.material === bank.goldMat && set.goldGeo) part.geometry = set.goldGeo;
    }
  }

  replaceFixed(era: string, ...names: string[]) {
    const site = this.host.stageGroup.parent?.getObjectByName(era);
    for (const name of names) {
      const fixed = site?.children.find(child => child.name === name);
      if (!fixed) continue;
      if (fixed.userData.storyHidden) continue;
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

  // The palm is offset from the elbow by the same amount as in storyStage.
  // Cancel the forearm's swing in actor space to keep the contents level.
  hold(rig: DetailedHumanRig, item: THREE.Object3D, side: 'left' | 'right' = 'right') {
    const forearm = side === 'right' ? rig.rightForearm : rig.leftForearm;
    const grip = new THREE.Group();
    grip.position.set(0, -0.317, 0.015);
    grip.add(item);
    forearm.add(grip);
    const q = new THREE.Quaternion();
    this.frames.push(() => {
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
    const reach = smoothstep(time, 1.2, 2.2) * (1 - amount);
    rig.torso.position.y = lerp(0.82, 0.28, amount);
    rig.torso.rotation.x = 1.46 * amount;
    rig.head.rotation.x = 0.24 * amount;
    rig.leftLeg.rotation.x = rig.rightLeg.rotation.x = -1.24 * amount;
    rig.leftArm.rotation.x = rig.rightArm.rotation.x = -0.25 - reach * (2 + 0.2 * sin(5 * t)) - 2.52 * amount;
  });
}

function buildSilverBasinKafProp(s: Stage, basin: boolean) {
  const p = new Parts();
  const r = basin ? 0.24 : 0.15;
  p.turn(s.m.silver, [[0, 0], [0.07, 0], [0.07, 0.03], [r, 0.12], [r, 0.145],
    [r - 0.012, 0.145], [r - 0.015, 0.13], [0.06, 0.05], [0, 0.05]]);
  p.add(s.m.saltCrystal, new THREE.CylinderGeometry(r - 0.03, 0.06, 0.06, 20), 0, 0.086);
  if (!basin) {
    p.add(s.m.gold, new THREE.SphereGeometry(0.073, 14, 8).scale(1, 0.5, 1.18), 0, 0.15, 0.047);
    p.box(s.m.gold, [0.036, 0.02, 0.22], [0, 0.164, -0.119]);
  }
  return p.finish(s, basin ? 'Silver basin' : 'Silver bowl and gold kaf');
}

function gatherAtTent(s: Stage, count: number, radius: number, focus: number, walking = false, clearKiyor = false) {
  const crowdPoses: readonly Pose[] = ['idle', 'daven', 'speak_joy'];
  // Varied natural desert wool & unbleached linen dyes (warm ochre, cream, taupe, olive, sand, muted slate)
  // so gathered elders read as distinct tribal leaders rather than identical blue-cloaked clones.
  const elderWoolDyes = [0xe8dcc2, 0xcab087, 0xbfa992, 0x9aa384, 0xd9c6a3, 0x8d979f, 0xd6bfa0, 0xaba28b] as const;
  const clothBank = walking ? getSharedHumanAssetBank() : null;
  if (clothBank) s.own(clothBank);
  const dyeMats = clothBank
    ? elderWoolDyes.map((hex) => {
        const mat = s.own(clothBank.clothMat.clone());
        mat.color.setHex(hex);
        mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
        return mat;
      })
    : null;
  for (let i = 0; i < count; i++) {
    const a = (i / (count - 1) - 0.5) * 2.72;
    const x = focus + radius * cos(a);
    // The eighth-day elder at (-82.88, 3.62) would stand against the Kiyor's south wash-stand; he stands further south.
    const z = clearKiyor && i === 7 ? 5.6 : radius * sin(a);
    const pose: Pose = walking ? 'walk' : crowdPoses[i % crowdPoses.length]!;
    const elder = s.actor('pilgrim_biblical', x + (walking ? 1.8 : 0), sand, z, focus, 0,
      pose, undefined, walking ? [x, z] : undefined, 3 + i * 0.19, undefined, 'civilian_mishkan');
    if (walking) s.elder(elder, 'pilgrim_biblical', 'civilian_mishkan');
    if (dyeMats && clothBank) {
      const mat = dyeMats[i % dyeMats.length]!;
      for (const child of elder.root.children) {
        if (child instanceof THREE.SkinnedMesh && child.material === clothBank.clothMat) {
          child.material = mat;
        }
      }
    }
  }
}

function eighthDay(s: Stage, id: string) {
  const door = mishkan.tent.x1;
  if (id === 'eighth_avodah') {
    s.replaceFixed('Mishkan', 'wash-east', 'ramp-0', 'ramp-1');
    const a = s.actor('kohen_gadol_zahav', kx + 3.22, sand, kz, kx, kz, 'idle', aharon, undefined, undefined, 2.25);
    s.actor('pilgrim_biblical', kx + 5.7, sand, kz - 2.3, kx + 3, kz, 'speak_joy', moshe, undefined, undefined, 2.35, 'civilian_mishkan');
    const bowl = buildSilverBasinKafProp(s, true);
    const drops = s.instances(s.own(new THREE.SphereGeometry(0.022, 7, 5)), s.m.waterSpark, 14);
    s.put(drops, kx + 1.67 * 1.2, sand + 1.42 * 1.2, kz);
    const matrix = new THREE.Matrix4();
    s.frames.push((t, time) => {
      const walk = smoothstep(time, 2.2, 8.4);
      const climb = smoothstep(time, 8.4, 12.2);
      // Leave the Kiyor, and approach the toe from the south, clear of the bank's western cheek.
      const z = lerp(kz, 11.9, Math.min(1, walk * 1.34)) - 8.9 * climb;
      const x = lerp(kx + 3.22, mx + 0.8, walk);
      // Match bronzeAltar's central strip, including its small sand ripples.
      const h = (11.5 - z) / 3;
      const rough = 0.035 * sin(x * 5.1 + z * 2.3) + 0.03 * sin(z * 4.7 - x * 3.1);
      const y = climb > 0 ? Math.max(sand, h + 0.25 * rough * Math.min(1, h)) : sand;
      a.root.position.set(x * AMAH, y * AMAH, z * AMAH);
      a.root.rotation.y = lerp(-east, 0.86, smoothstep(time, 1.85, 2.7))
        + (east - 0.86) * smoothstep(time, 6.1, 6.65) + east * smoothstep(time, 7.9, 8.7);
      const sway = time > 2.2 && time < 12.2 ? sin(time * 6) * 0.38 : 0;
      a.leftLeg.rotation.x = sway;
      a.rightLeg.rotation.x = -sway;
      const wash = 1 - smoothstep(time, 1.85, 2.35);
      a.torso.rotation.x = 0.44 * wash;
      a.leftArm.rotation.x = a.rightArm.rotation.x = -0.8 + wash * (0.09 * sin(t * 6) - 0.21);
      a.leftForearm.rotation.x = a.rightForearm.rotation.x = -0.78 + 0.58 * wash;
      a.leftForearm.rotation.z = -0.37 * wash;
      a.rightForearm.rotation.z = 0.37 * wash;
      bowl.visible = time >= 2.22;
      drops.visible = time < 2.22;
      for (let i = 0; i < drops.count; i++) {
        const f = (time * 2.2 + i / drops.count) % 1;
        drops.setMatrixAt(i, matrix.makeTranslation(0.045 * f, -0.79 * f, 0.014 * sin(i)));
      }
      drops.instanceMatrix.needsUpdate = true;
    });
    s.hold(a, bowl);
    for (const sign of sides) s.actor('kohen_white', mx + sign * 3.5, sand, 14, mx, 3, 'tenufah');
    return;
  }
  if (id === 'eighth_fire') {
    buildFireColumn(s, [door + 1.4, 7.3, 0], [mx, 3.05, 0]);
    for (let i = 0; i < 16; i++) {
      const x = -49 + 5 * (i % 2);
      const z = -14 + 4 * Math.floor(i / 2) + (i % 2);
      fallBeforeFire(s, s.actor('pilgrim_biblical', x, sand, z, mx, 0, 'idle', undefined, undefined, undefined, undefined, 'civilian_mishkan'), (i % 5) * 0.1);
    }
    for (const sign of sides) {
      const isMoshe = sign < 0;
      fallBeforeFire(s, s.actor(isMoshe ? 'pilgrim_biblical' : 'kohen_gadol_zahav',
        isMoshe ? -69.2 : -66, sand, isMoshe ? -9.6 : 6, mx, 0, 'idle', isMoshe ? moshe : aharon,
        undefined, undefined, isMoshe ? 3.25 : 2.15, isMoshe ? 'civilian_mishkan' : undefined), 0.35);
    }
    return;
  }
  const blessing = id === 'eighth_blessing';
  if (blessing) buildCloudGlow(s, [door + 2.5, 4.5, 0], [1.8, 2.55, 3.3]);
  for (const sign of sides) {
    const priest = sign === 1;
    const actor = s.actor(priest ? 'kohen_gadol_zahav' : 'pilgrim_biblical', door + (blessing ? 3.2 : 5), sand,
      sign * 1.55, kx, 0, blessing ? 'bless' : 'speak_joy', priest ? aharon : moshe,
      undefined, undefined, priest ? 2.45 : 2.35, priest ? undefined : 'civilian_mishkan');
    if (blessing && priest) {
      // Hold Aharon in unmistakable raised-arm Nesias Kapayim posture from t = 0.
      s.frames.push((t) => {
        const lift = -2.18 + 0.06 * sin(t * 1.6);
        actor.leftArm.rotation.x = lift;
        actor.rightArm.rotation.x = lift;
        actor.leftForearm.rotation.x = -0.35;
        actor.rightForearm.rotation.x = -0.35;
        actor.leftArm.rotation.z = 0.24;
        actor.rightArm.rotation.z = -0.24;
      });
    }
    for (const z of [4, 6.4]) s.actor('kohen_white', door + 8, sand, sign * z, door + 5, 0, z === 4 ? 'daven' : 'idle');
  }
  gatherAtTent(s, 12, 10, door + 5, !blessing, true);
}

/** Wagon faces local +Z, with a bow roof over open ends and a yoke across the two oxen. */
function buildCoveredWagonProp(s: Stage) {
  const p = new Parts();
  const { wood, bronze } = s.m;
  const canvas = s.surface(0xe5d2a5);
  p.box(wood, [1.52, 0.14, 2.65], [0, 0.67, 0]);
  p.box(wood, [0.13, 0.39, 0.14], [0, 0.87, 1.22]);
  p.box(wood, [0.105, 0.115, 3.35], [0, 1.02, 1.95]);
  p.box(wood, [0.11, 0.68, 0.11], [0, 1.13, 3.48]);
  p.box(wood, [2.12, 0.105, 0.15], [0, 1.46, 3.48]);
  for (const sign of sides) {
    p.box(wood, [1.96, 0.11, 0.11], [0, 0.48, sign * 0.87]);
    for (let j = 0; j < 4; j++) p.box(wood, [0.09, 0.135, 2.65], [sign * 0.72, 0.81 + j * 0.15, 0]);
    p.box(bronze, [0.1, 0.06, 2.68], [sign * 0.72, 1.365, 0]);
    for (const z of [-1.25, 0, 1.25]) p.box(wood, [0.075, 0.85, 0.09], [sign * 0.79, 1.065, z]);
  }
  // Two concentric half shells give the fabric an inside and an outside.
  for (const r of [0.815, 0.8]) {
    const shell = new THREE.CylinderGeometry(r, r, 2.65, 20, 1, true, -PI / 2, PI).rotateX(-PI / 2);
    if (r === 0.8) {
      const index = shell.getIndex()!;
      for (let i = 0; i < index.count; i += 3) index.setXYZ(i, index.getX(i + 2), index.getX(i + 1), index.getX(i));
      shell.computeVertexNormals();
    }
    p.add(canvas, shell, 0, 1.395, 0);
  }
  for (const z of [-1.31, -0.65, 0, 0.65, 1.31]) p.add(wood, new THREE.TorusGeometry(0.811, 0.033, 6, 20, PI), 0, 1.395, z);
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
  const teams = lanes.map((z, i) => {
    const x = distributing ? -20 : -9 + (i % 2) * 1.5;
    if (distributing) {
      s.actor('levi_choir', -33, sand, z, -21, z, 'speak_joy',
        i === 0 ? label('Gershon', 'בני גרשון') : i === 2 ? label('Merari', 'בני מררי') : undefined);
    } else {
      for (const side of sides) {
        // Offset leaders clear outside wagon wheels/yoke (half-width 2.21 amos) and forward of canopy hoops (front x - 2.76).
        // Stagger north/south X positions so adjacent 8-amah lanes keep >= 2.4 amos pairwise clearance throughout the march.
        const leaderX = x - (side > 0 ? 7.4 : 4.1);
        const leaderZ = z + side * (side > 0 ? 3.05 : 3.35);
        s.actor('pilgrim_biblical', leaderX, sand, leaderZ, -35, leaderZ, 'walk', undefined,
          [leaderX - travel, leaderZ], duration, undefined, 'civilian_mishkan');
      }
    }
    return new THREE.Vector3(z * AMAH, 0, (mishkan.courtyard.x1 - x) * AMAH);
  });
  const wheels = sides.flatMap(x => sides.map(z => new THREE.Vector3(x * 0.91, 0.48, z * 0.87)));
  const oxen = sides.map(x => new THREE.Vector3(x * 0.55, 0, 2.96));
  const parts: { mesh: THREE.InstancedMesh; local: THREE.Matrix4; offsets: THREE.Vector3[]; rolling: boolean }[] = [];
  for (const source of [frame, wheel, ox]) {
    source.updateMatrixWorld(true);
    const offsets = source === wheel ? wheels : source === ox ? oxen : [new THREE.Vector3()];
    source.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      const mesh = s.instances(o.geometry, o.material, teams.length * offsets.length);
      mesh.name = source === ox ? 'Yoked oxen' : source.name;
      convoy.add(mesh);
      parts.push({ mesh, local: o.matrixWorld, offsets, rolling: source === wheel });
    });
  }
  const m = new THREE.Matrix4();
  const rotation = new THREE.Matrix4();
  const translation = new THREE.Matrix4();
  s.frames.push((_, time) => {
    const distance = travel * AMAH * Math.min(1, time / duration);
    rotation.makeRotationX(distance / 0.48);
    for (let i = 0; i < teams.length; i++) {
      const team = teams[i]!;
      translation.makeTranslation(team.x, 0, team.z + distance);
      for (const part of parts) {
        for (let j = 0; j < part.offsets.length; j++) {
          m.makeTranslation(part.offsets[j]!);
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
    s.actor('pilgrim_biblical', -34.5, sand, 0, -20, 0, 'speak_joy', moshe, undefined, undefined, undefined, 'civilian_mishkan');
    if (receiving) {
      const pole = s.own(new THREE.CylinderGeometry(0.034, 0.034, 2.7, 10).rotateX(east));
      for (const z of [-6, -2, 0]) {
        const levi = s.actor('levi_choir', -25, sand, z, -35, z, 'carry_shoulder', z === -6 ? label('Kehas', 'בני קהת') : undefined);
        s.hold(levi, new THREE.Mesh(pole, s.m.gold));
      }
    }
    return;
  }
  const door = mishkan.tent.x1;
  const voice = id === 'nesiim_voice';
  gatherAtTent(s, voice ? 12 : 11, 11.35, door + 3);
  if (voice) {
    s.replaceFixed('Mishkan', 'lights', 'bread');
    buildCloudGlow(s, [mishkan.aron[0], 3.4, 0], [0.64, 0.48, 0.55], 0xffdfab);
    const mosheRig = s.actor('pilgrim_biblical', door - 5, sand, -0.9, mishkan.aron[0], 0, 'daven', moshe, undefined, undefined, undefined, 'civilian_mishkan');
    // Gently brighten Moshe's garment to a warmer medium slate-ochre inside the shadowed Ohel Moed (zero flat emissive).
    mosheRig.root.traverse((obj) => {
      if (!(obj instanceof THREE.SkinnedMesh)) return;
      const srcGeo = obj.geometry;
      const cAttr = srcGeo.getAttribute('color');
      if (!cAttr) return;
      const cloned = s.own(srcGeo.clone());
      const c = cloned.getAttribute('color') as THREE.BufferAttribute;
      for (let k = 0; k < c.count; k++) {
        const r = c.getX(k), g = c.getY(k), b = c.getZ(k);
        if (Math.max(r, g, b) < 0.72) {
          c.setXYZ(k, Math.min(0.82, r * 1.42 + 0.08), Math.min(0.80, g * 1.38 + 0.08), Math.min(0.84, b * 1.46 + 0.10));
        }
      }
      c.needsUpdate = true;
      obj.geometry = cloned;
    });
  } else {
    const leader = s.actor('pilgrim_biblical', door + 12, sand, 0, door, 0, 'tenufah',
      label('Nachshon ben Aminadav', 'נחשון בן עמינדב'), [door + 4.7, 0], 6.2, undefined, 'civilian_mishkan');
    s.frames.push(() => {
      leader.leftArm.rotation.z = 0.29;
      leader.rightArm.rotation.z = -0.29;
    });
    s.hold(leader, buildSilverBasinKafProp(s, true), 'left');
    s.hold(leader, buildSilverBasinKafProp(s, false));
    s.actor('kohen_white', door + 3, sand, -2.8, door + 6, 0, 'speak_joy');
  }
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

function buildSummit(s: Stage, centre: number = ax, threshing = true) {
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
  s.put(hill.finish(s, 'Mount Moriah'), centre, court, 0);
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
    s.actor('king_shlomo', 5, court, -10, -60, -4, 'pray_arms_up', label('King Shlomo', 'שלמה המלך'));
    for (const side of sides) {
      s.actor('kohen_white', 3, court, -10 + 3 * side, -60, 0);
      const elder = s.actor('pilgrim_biblical', 8, court, -10 + 4 * side, -60, 0);
      s.elder(elder, 'pilgrim_biblical');
    }
    const reveal = buildCloudGlow(s, [-56, 13, 0], [3.5, 7, 6], 0xffce7f, 0.115);
    s.frames.push((_, time) => reveal.scale.setScalar(1.42 - smoothstep(time, 0.6, 6)));
    return;
  }
  buildSummit(s);
  if (id === 'aravnah_fire') {
    s.put(buildUnhewnStoneAltarProp(s), ax, court, 0);
    buildFireColumn(s, [ax, 57, 0], [ax, court + 1.655 / AMAH, 0]);
    fallBeforeFire(s, s.actor('king_shlomo', ax + 7.5, court, 0, ax, 0, 'idle', david), 0);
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
  // Distinct Biblical wool/linen tunic dye tints so attendants read cleanly apart from Aravnah.
  const attendantDyes = [0xd8cbb2, 0xc4ceb4, 0xdfcda4, 0xbec7d4, 0xdec2ad, 0xcfc4ae] as const;
  const clothBank = getSharedHumanAssetBank();
  s.own(clothBank);
  const dyeMats = attendantDyes.map((hex) => {
    const mat = s.own(clothBank.clothMat.clone());
    mat.color.setHex(hex);
    mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
    return mat;
  });
  for (const sign of sides) {
    s.put(s.host.buildStoryOx({ gildedHorns: false, garland: false }), ax - 11.5, court, sign * 1.55, east);
    const poses: readonly Pose[] = ['daven', 'idle', 'daven'];
    for (let i = 0; i < 3; i++) {
      const idx = i + (sign > 0 ? 3 : 0);
      const axOff = ax + 9.4 + i * 1.35 + (sign > 0 ? 0.95 : -0.25) + 0.4 * sin(idx * 2.1);
      const azOff = sign * (2.85 + i * 2.55 + 0.45 * cos(idx * 1.7));
      const elder = s.actor('pilgrim_biblical', axOff, court, azOff, ax, 0, poses[i]!);
      s.elder(elder, 'pilgrim_biblical');
      for (const child of elder.root.children) {
        if (child instanceof THREE.SkinnedMesh && child.material === clothBank.clothMat) {
          child.material = dyeMats[idx % dyeMats.length]!;
        }
      }
      // Stagger each attendant's upright posture & gentle sway/prayer rhythm without steep backward/rigid tilting.
      const isDaven = poses[i] === 'daven';
      const baseBow = isDaven ? 0.05 + (idx % 3) * 0.025 : 0.02;
      const freq = 1.5 + (idx % 4) * 0.30;
      const phase = idx * 1.37;
      s.frames.push((elapsed) => {
        const wave = sin(elapsed * freq + phase);
        elder.torso.rotation.x = baseBow + (isDaven ? 0.032 : 0.012) * wave;
        elder.head.rotation.x = (isDaven ? 0.06 : 0.02) + 0.025 * sin(elapsed * freq + phase + 0.5);
        // Relax forearms slightly with gentle inward elbow bend instead of stiff straight palms.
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
      owner.torso.rotation.x = 1.14 * (smoothstep(time, 0, 2.5) - 0.7 * smoothstep(time, 5, 8));
      owner.head.rotation.x = 0.29;
    });
    return;
  }
  const p = new Parts();
  p.turn(s.m.wood, [[0, -0.2], [0.105, -0.18], [0.13, -0.094], [0.05, 0], [0.084, 0.048]]);
  p.add(s.m.gold, new THREE.TorusGeometry(0.055, 0.012, 6, 14).rotateX(east));
  for (let i = 0; i < 6; i++) p.add(i % 2 ? s.m.gold : s.m.silver,
    new THREE.CylinderGeometry(0.032, 0.032, 0.012, 12).rotateZ(i * 0.48), 0.046 * cos(i), 0.049, 0.046 * sin(i));
  const pouch = p.finish(s, 'Shekel pouch');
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

function buildScroll(s: Stage, turned = false) {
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
  for (let i = 0; i < 17; i++) for (const x of [0.111, 0.209]) {
    p.box(s.m.wood, [0.073 + sin(i) * 0.014, 0.005, 0.002], [x, 0.06 + i * 0.017, 0.04]);
  }
  return p.finish(s, 'Sefer Torah');
}

function buildRelics(s: Stage) {
  const p = new Parts();
  p.turn(s.m.gold, [[0, 0], [0.11, 0], [0.15, 0.24], [0.115, 0.36], [0.13, 0.39], [0.045, 0.45], [0, 0.47]], 0, 0, 1.4);
  p.turn(s.m.bronze, [[0, 0], [0.07, 0], [0.105, 0.13], [0.04, 0.24], [0.035, 0.34], [0, 0.34]], 0.44, 0, 1.42);
  p.add(s.m.gold, new THREE.SphereGeometry(0.043, 10, 6), 0.44, 0.35, 1.42);
  p.add(s.m.wood, new THREE.CylinderGeometry(0.024, 0.033, 1.64, 9).rotateZ(east), 0, 0.033, -1.4);
  for (let i = 0; i < 5; i++) {
    const x = -0.68 + i * 0.3;
    p.add(s.m.wood, new THREE.CylinderGeometry(0.009, 0.015, 0.15, 6).rotateZ(-0.68), x, 0.08, -1.4);
    for (let j = 0; j < 5; j++) {
      const a = j * 2 * PI / 5;
      p.add(s.m.saltCrystal, new THREE.SphereGeometry(0.025, 6, 4), x + 0.046 + cos(a) * 0.031, 0.139, -1.4 + sin(a) * 0.031);
    }
    p.add(s.m.gold, new THREE.SphereGeometry(0.016, 6, 4), x + 0.046, 0.15, -1.4);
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
  // Open hinged carved stone floor-hatch lid resting beside the northern curb.
  p.box(stone, [1.95, 0.14, 1.55], [-1.05, 0.72, -2.02]);
  p.box(trim, [2.04, 0.05, 1.64], [-1.05, 0.79, -2.02]);
  for (const rx of [-1.72, -0.38]) {
    p.add(s.m.bronze, new THREE.TorusGeometry(0.065, 0.016, 6, 12).rotateX(east), rx, 0.83, -2.02);
    p.box(s.m.bronze, [0.09, 0.06, 0.22], [rx, 0.22, -1.36]);
  }
  // Descending stone stair flight with carved cheek walls & bronze nosing strips.
  for (let i = 0; i < steps; i++) {
    const x = -(i + 0.5) * tread * AMAH;
    const h = (steps - i) * rise * AMAH;
    p.box(stone, [tread * AMAH, h, 2.42], [x, h / 2, 0]);
    for (const sign of sides) {
      p.box(trim, [tread * AMAH - 0.006, h + 0.19, 0.29], [x, (h + 0.19) / 2, sign * 1.35]);
      p.box(s.m.bronze, [0.026, 0.044, 1.11], [x - tread * AMAH / 2, h - 0.022, sign * 0.595]);
    }
  }
  // Framed crypt doorway arch standing just east of Shlomo's Cheruvim bases (x = -126) with blended stepped lintel.
  // Seat both piers on a solid footing plinth overlapping the stepped shaft curb (y = 0..0.24) with zero gaps between courses.
  const exit = -(steps - 1.2) * tread * AMAH;
  for (const sign of sides) {
    p.box(trim, [0.68, 0.24, 0.54], [exit, 0.12, sign * 1.42]);
    for (let j = 0; j < 6; j++) p.box(stone, [0.58, 0.43, 0.43], [exit, 0.21 + 0.43 * j, sign * 1.42]);
    p.box(trim, [0.68, 0.16, 0.52], [exit, 2.58, sign * 1.42]);
  }
  p.box(trim, [0.74, 0.28, 3.60], [exit, 2.74, 0]);
  p.box(stone, [0.80, 0.10, 3.74], [exit, 2.91, 0]);
  const hatch = p.finish(s, 'Matmoniyos stair cutaway');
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
  s.replaceFixed('Bayis Rishon', 'copy: Aron HaBris', 'copy: Aron poles', 'copy: Luchos and Sefer Torah');
  if (descending) {
    s.put(buildSubterraneanHatchProp(s), stairStart, devir, 0);
    for (const sign of sides) torch(s, sx - 3, stepTop(stepAt(sx - 3)) + 0.19 / AMAH, sign * 1.35 / AMAH);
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
    const center = descending ? stairStart - (3.6 + 4.2 * u) * tread : sx;
    for (const { direction, side, rig, arm, forearm, palm, pos } of bearers) {
      const x = center + direction * 2.15 * tread;
      const floor = descending ? stepTop(stepAt(x)) : devir;
      // Keep clean pole clearance beside the inner shoulder so the forearm grips beneath the pole without clipping.
      rig.root.position.set(x * AMAH, floor * AMAH, side * (aronPoleX + Math.abs(arm.position.x) + 0.055));
      // Crouch until the bottom (0.33 m below the poles) touches the stone.
      const crouch = 0.33 + AMAH * 3 / 24 - arm.position.y - forearm.position.y + 0.317;
      rig.torso.position.y = lerp(crouch, 0.82, lift);
      // Bend elbows naturally toward shoulder height (b'kasef yisa'u) and keep hands gripping poles even while crouching.
      arm.rotation.x = lerp(-0.34, -0.42, lift);
      arm.rotation.z = -side * 0.14;
      forearm.rotation.x = lerp(-0.78, -1.15, lift);
      const offArm = side > 0 ? rig.leftArm : rig.rightArm;
      const offForearm = side > 0 ? rig.leftForearm : rig.rightForearm;
      offArm.rotation.x = -0.18 * lift;
      offForearm.rotation.x = -0.25 * lift;
      const stride = descending ? 0.26 * sin(u * 6 * PI) : -1.04 * (1 - lift);
      rig.leftLeg.rotation.x = stride;
      rig.rightLeg.rotation.x = descending ? -stride : stride;
      palm.getWorldPosition(pos);
      s.host.stageGroup.worldToLocal(pos);
    }
    // Both pairs have the same pose on each tread. Use their actual palm centres
    // for the pitch and midpoint, so even a change of pace cannot detach the poles.
    const front = bearers[0]!.pos.lerp(bearers[1]!.pos, 0.5);
    const rear = bearers[2]!.pos.lerp(bearers[3]!.pos, 0.5);
    load.position.lerpVectors(front, rear, 0.5);
    load.rotation.z = Math.atan2(rear.y - front.y, rear.x - front.x);
  });
}

function yoshiyahu(s: Stage, id: string) {
  if (id === 'yoshiyahu_decree') {
    const king = s.actor('king_shlomo', 3, court, 0, 13, 0, 'tenufah', label('King Yoshiyahu', 'יאשיהו המלך'));
    s.hold(king, buildScroll(s));
    for (const sign of sides) {
      torch(s, 3, court, sign * 4);
      for (let i = 0; i < 6; i++) s.actor(i % 2 ? 'levi_choir' : 'kohen_white',
        9 + (i % 2) * 2, court, sign * (1.35 + i * 1.94), 3, 0, 'idle');
    }
  } else if (id === 'yoshiyahu_stone') {
    const priest = s.actor('kohen_white', sx + 3.45, stoneFloor, 1.2, sx, 0, 'daven', label('Kohen Gadol', 'כהן גדול'));
    s.elder(priest, 'kohen_white');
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
    s.frames.push((_, time) => {
      priest.torso.rotation.x = 0.12 + 0.92 * smoothstep(time, 1.5, 6);
      priest.head.rotation.x = 0.21;
    });
  } else carryAron(s, id === 'yoshiyahu_descent');
}

function buildStoneTimberCourseProp(s: Stage) {
  const p = new Parts();
  const limestone = s.surface(0xd1b88f);
  const ashlar = s.surface(0xb69f80);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 7; i++) p.box((row + i) % 3 ? limestone : ashlar,
      [0.92, 0.282, 1.27], [0, 0.143 + 0.286 * row, (i - 3) * 1.28 + (row % 2) * 0.43]);
  }
  for (const sign of sides) p.box(s.m.wood, [0.41, 0.19, 9.56], [sign * 0.23, 0.952, 0.21]);
  return p.finish(s, 'Three courses of stone and one of cedar');
}

/** The silver chatzotzrah, bronze cymbal and (for the First Temple) seven-string kinnor that the Levi'im carry. */
function musicProps(s: Stage, firstTemple = false, festival = false) {
  const horn = new Parts();
  horn.turn(s.m.silver, [[0, -0.33], [0.029, -0.33], [0.019, -0.28], [0.024, 0.32],
    [0.046, 0.47], [0.126, 0.58], [0.118, 0.585], [0.032, 0.47], [0, 0.33]]);
  const trumpet = horn.finish(s, 'Silver chatzotzrah');
  trumpet.rotation.x = east;
  const disc = new Parts();
  disc.turn(s.m.bronze, [[0, -0.02], [0.051, -0.016], [0.09, 0.02], [0.19, 0.031],
    [0.19, 0.037], [0.09, 0.028], [0.051, -0.008], [0, -0.012]]);
  const cymbal = disc.finish(s, 'Bronze cymbal');
  const harp = new Parts();
  if (firstTemple) {
    harp.box(festival ? s.m.gold : s.m.wood, [0.31, 0.15, 0.075], [0, 0.04, 0.14]);
    harp.box(festival ? s.m.gold : s.m.wood, [0.39, 0.034, 0.035], [0, 0.4, 0.14]);
    for (const sign of sides)
      harp.add(festival ? s.m.gold : s.m.wood, new THREE.BoxGeometry(0.033, 0.32, 0.036).rotateZ(-sign * 0.13), sign * 0.15, 0.245, 0.14);
    for (let i = -3; i <= 3; i++) harp.box(s.m.gold, [0.004, 0.37, 0.004], [i * 0.032, 0.215, 0.18]);
    harp.add(s.m.gold, new THREE.TorusGeometry(0.036, 0.005, 6, 14), 0, 0.042, 0.18);
  }
  const kinnor = harp.finish(s, 'Seven-string kinnor');
  return { trumpet, cymbal, kinnor };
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

/** Bronze cymbals clashed together in both of a Levi's hands. */
function clashCymbals(s: Stage, levi: DetailedHumanRig, cymbal: THREE.Object3D, phase: number) {
  s.frames.push(t => {
    const close = 0.5 + 0.5 * cos(5.4 * t + phase);
    levi.leftArm.rotation.x = levi.rightArm.rotation.x = -0.73;
    levi.leftForearm.rotation.x = levi.rightForearm.rotation.x = -0.84;
    levi.leftForearm.rotation.z = -0.393 * close;
    levi.rightForearm.rotation.z = 0.393 * close;
  });
  for (const hand of sides) {
    const plate = cymbal.clone();
    plate.rotation.z = hand * east;
    s.hold(levi, plate, hand > 0 ? 'left' : 'right');
  }
}

function musicians(s: Stage, firstTemple = false, festival = false) {
  const { trumpet, cymbal, kinnor } = musicProps(s, firstTemple, festival);
  for (const sign of sides) {
    for (let i = 0; i < 3; i++) {
      const z = sign * (1.35 + i * 2.65);
      const y = firstTemple ? court : kohanim, target = firstTemple ? -38 : 17;
      const priest = s.actor('kohen_white', firstTemple ? -33 : 6.4, y, z, target, firstTemple ? 0 : z + 6, 'blow_trumpet');
      raiseTrumpet(s, priest, trumpet);
      if (festival && i === 1) {
        // West of the Rishon altar (x -27..+1), between the first and second players.
        const harpist = s.actor('levi_choir', -28.6, court, sign * 2.7, -38, 0, 'play_harp');
        harpist.handHold.add(kinnor.clone());
      }
      if (firstTemple && i !== 1) {
        const player = s.actor('levi_choir', -30, court, z, -38, 0, 'play_harp');
        player.handHold.add(kinnor.clone());
        continue;
      }
      const levi = s.actor('levi_choir', firstTemple ? -30 : 8.9, y, z + 0.55, target, firstTemple ? 0 : z + 6);
      clashCymbals(s, levi, cymbal, i * 0.18);
    }
  }
}

function ezraFoundation(s: Stage, id: string) {
  const [x, base] = ezra.altar;
  if (id === 'ezra_altar') {
    s.actor('pilgrim_herodian', 7.2, kohanim, -2.5, x, 0, 'speak_joy', label('Zerubavel', 'זרובבל'), undefined, undefined, undefined, 'civilian_ezra');
    s.actor('kohen_gadol_zahav', 7.2, kohanim, 1.6, x, 0, 'pray_arms_up', label('Yehoshua ben Yehotzadak', 'יהושע בן יהוצדק'));
    // Pale wood smoke that rises from the rebuilt altar and leans south as it cools.
    const smoke = s.own(createVolumePlume({
      mode: 'siege_smoke', name: 'Ezra altar smoke wisps', size: [7, 13, 7], radius: [0.075, 0.27], curveBend: [0.05, 0.25],
      colorA: 0xf0e8dc, colorB: 0xa79a8b, glow: 0x4a2410, density: 5.2, rise: 0.13,
    }));
    const rising = new THREE.Group();
    rising.name = 'Ezra altar smoke';
    rising.add(smoke.mesh);
    s.put(rising, x + 2, base + 8.6, 4.9);
    s.frames.push(t => smoke.update(t));
    return;
  }
  if (id === 'ezra_trumpets') {
    const foundation = buildStoneTimberCourseProp(s);
    s.put(foundation, 4.45, kohanim, 0);
    s.replaceFixed('Bayis Sheni before Herod', 'silver-1', 'silver--1');
    musicians(s);
    return;
  }
  if (id === 'ezra_chaggai') {
    s.replaceFixed('Bayis Sheni before Herod', 'silver-1', 'silver--1', 'entry-1', 'entry--1');
    const prophet = s.actor('pilgrim_herodian', 8.7, kohanim, -3, -51, -3, 'speak_joy', label('Chaggai', 'חגי הנביא'), undefined, undefined, undefined, 'civilian_ezra');
    const shafts = s.instances(s.own(new THREE.CylinderGeometry(0.58, 1.95, 1, 12, 1, true)), s.glow(0xffbe57, 0.105), 5);
    s.put(shafts, ezra.heichalEast + 0.8, kohanim, 0);
    const scale = new THREE.Vector3();
    const h = ezra.house.height * AMAH;
    const m = new THREE.Matrix4();
    s.frames.push((t, time) => {
      prophet.rightArm.rotation.x = -0.62 - 1.55 * smoothstep(time, 0.7, 3.2);
      prophet.rightForearm.rotation.x = -0.16;
      for (let i = 0; i < shafts.count; i++) {
        const r = 0.67 + 0.26 * sin(t + i);
        shafts.setMatrixAt(i, m.makeRotationZ(-0.34).scale(scale.set(r, h, r)).setPosition(5.7, h / 2, (i - 2) * 5.2));
      }
      shafts.instanceMatrix.needsUpdate = true;
    });
  }
  const split = id === 'ezra_tears_joy';
  if (split) s.replaceFixed('Bayis Sheni before Herod', 'entry-1', 'entry--1', 'silver-1', 'silver--1');
  for (const sign of sides) {
    for (let i = 0; i < 8; i++) {
      const elder = split && sign < 0;
      const rowX = (split ? 18 : 15.5) + (i % 2) * 3.3;
      const rowZ = sign * (1.4 + i * 2.45);
      const person = s.actor('pilgrim_herodian', rowX, yisrael, rowZ,
        -47, -4, elder ? 'weep' : split ? 'cheer' : 'daven',
        split && i === 2
          ? (elder ? label('Weeping Elders', 'הזקנים הבוכים') : label('Joyful Youth', 'העם המריע'))
          : undefined,
        undefined, undefined, undefined, 'civilian_ezra');
      if (elder) {
        s.frames.push(t => {
          const sob = sin(3.7 * t + i);
          person.torso.rotation.x = 0.24 + 0.055 * sob;
          person.head.rotation.x = 0.32 + 0.075 * sob;
          person.rightArm.rotation.x = -1.28;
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

function betzalel(s: Stage, id: string) {
  const p = new Parts();
  const { wood, gold, silver } = s.m;
  if (id === 'betzalel_gifts' || id === 'betzalel_wisdom') {
    const yarn = [0x408ec5, 0x862958, 0xc63224, 0xf3e7cb].map(c => s.surface(c));
    if (id === 'betzalel_gifts') {
      for (let layer = 0; layer < 4; layer++) {
        for (let i = 0; i < 5 - layer; i++) {
          p.box(gold, [0.39, 0.105, 0.19], [0, 0.053 + layer * 0.105, -2.4 + (i + layer / 2) * 0.2]);
        }
        for (const sign of sides) {
          p.box(wood, [0.23, 0.18, 1.75], [sign * 0.12, 0.09 + layer * 0.18, 1.92]);
          p.add(yarn[layer]!, new THREE.CylinderGeometry(0.12, 0.12, 1, 18).rotateZ(east),
            0, sign < 0 ? 0.12 : 0.36, (layer - 1.5) * 0.245);
        }
      }
      s.put(p.finish(s, 'Gifts at the east gate'), -33, sand, 0);
      civilian(s, 'civilian_mishkan', [-38.7, sand, -0.3], -25, 0, 'speak_joy', moshe);
      for (let i = 0; i < 12; i++) {
        const donor = civilian(s, 'civilian_mishkan', [-28 + (i % 3) * 2.7, sand, i === 0 ? -5.6 : (i - 5.5) * 1.3], -38, 0);
        p.box(i % 3 ? yarn[i % 4]! : gold, [0.26, 0.1, 0.16], [0, 0.055, 0]);
        s.hold(donor, p.finish(s, 'Offering'));
        s.frames.push(() => { donor.rightForearm.rotation.x = -1.5; });
      }
      return;
    }
    p.box(wood, [0.78, 0.08, 1.8], [0, 0.82, 0]);
    for (const sign of sides) {
      for (const leg of sides) p.box(wood, [0.09, 0.78, 0.09], [leg * 0.31, 0.39, sign * 0.81]);
      p.box(wood, [0.1, 2.1, 0.1], [-0.64, 1.05, sign * 0.85]);
      p.box(wood, [0.6, 0.1, 0.15], [-0.64, 0.05, sign * 0.85]);
      p.box(wood, [0.1, 0.1, 1.94], [-0.64, 1.25 + sign * 0.7, 0]);
    }
    for (let i = 0; i < 16; i++) {
      const z = (i - 7.5) * 0.1;
      p.box(yarn[i % 4]!, [0.032, 1.54, 0.1], [-0.575, 1.23, z]);
      p.box(yarn[3]!, [0.01, 0.13, 0.012], [-0.575, 0.4, z]);
    }
    s.put(p.finish(s, 'Cedar workbench and four-yarn loom'), -72, sand, -10);
    civilian(s, 'civilian_mishkan', [-71, sand, -12.8], -67, -8, 'speak_joy', label('Betzalel', 'בצלאל'));
    civilian(s, 'civilian_mishkan', [-71, sand, -7.2], -67, -8, 'speak_joy', label('Oholiav', 'אהליאב'));
    civilian(s, 'civilian_mishkan', [-67, sand, -8], -72, -10, 'idle', moshe);
  } else if (id === 'betzalel_kerashim') {
    for (const sign of sides) p.box(silver, [0.35, AMAH, 0.48], [sign * 0.18, AMAH / 2, 0]);
    s.put(p.finish(s, 'Silver adanim'), -110, sand, 7.5);
    p.box(gold, [1.5 * AMAH, 10 * AMAH, AMAH], [0, 5 * AMAH, 0]);
    p.box(gold, [6.9, 0.14, 0.12], [0, 2.4, 0.3]);
    const board = s.put(p.finish(s, 'Gilded keresh and bar'), -110, sand + 1, 7.5);
    s.frames.push((_, time) => {
      const lift = 1 - smoothstep(time, 0, 5);
      board.rotation.z = 0.16 * lift;
      board.position.y = (sand + 1 + lift) * AMAH;
    });
    for (const sign of sides) {
      s.actor('levi_choir', -110 + sign * 1.6, sand, 7.5, -110, 7.5, 'tenufah');
      civilian(s, 'civilian_mishkan', [-110 + sign * 6, sand, 8.8], -110, 7.5, 'pray_arms_up');
    }
    civilian(s, 'civilian_mishkan', [-96, sand, 10], -110, 7.5, 'idle', moshe);
  } else {
    const sky = s.put(new THREE.Group(), -114, 4.6, 0);
    const cloud = s.own(createVolumePlume({ mode: 'ketores_cloud', size: [18, 9, 11],
      colorA: 0xfff7e5, colorB: 0xeac584, glow: 0xffbb65 }));
    const fire = s.own(createVolumePlume({ mode: 'fire_column', size: [3, 13, 3], density: 5, rise: 0.52 }));
    sky.add(cloud.mesh, fire.mesh);
    s.frames.push(t => { cloud.update(t); fire.update(t); });
    for (let i = 0; i < 15; i++) civilian(s, 'civilian_mishkan',
      [-52 + (i % 3) * 4, sand, i === 6 ? -3.6 : (i - 7) * 2], -114, 0, i % 3 ? 'daven' : 'pray_arms_up');
  }
}

function nadav(s: Stage, id: string) {
  const p = new Parts();
  if (id === 'nadav_pans') {
    for (const sign of sides) {
      const priest = s.actor('kohen_white', -94, sand, sign * 1.4, -99, sign * 1.4, 'idle',
        sign < 0 ? label('Nadav', 'נדב') : label('Avihu', 'אביהוא'));
      const pan = firepan(s);
      const smoke = s.own(createVolumePlume({ mode: 'siege_smoke', size: [0.46, 0.86, 0.46],
        base: [0, 0.01, 0.38], colorA: 0xffedd9, colorB: 0xdad5cd, density: 1.8, rise: 0.2 }));
      pan.add(smoke.mesh);
      s.frames.push(t => { priest.rightForearm.rotation.x = -1.5; smoke.update(t); });
      s.hold(priest, pan);
      s.actor('kohen_white', -89, sand, sign * 4, -94, 0);
    }
  } else if (id === 'nadav_fire') {
    buildFireColumn(s, [-114, 5.2, 0], [-94, 1.4, 0], true);
    const guide = civilian(s, 'civilian_mishkan', [-86, sand, -5], -87, 3.5, 'idle', moshe);
    s.actor('kohen_gadol_zahav', -87, sand, 3.5, -86, -5, 'idle', aharon);
    s.frames.push((_, time) => {
      const turn = smoothstep(time, 0.6, 3.8);
      guide.torso.rotation.y = -0.65 * (1 - turn);
      guide.rightForearm.rotation.x = -0.4 - turn;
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
    s.actor('kohen_white', -89, sand, 3, -86, 0, 'idle', label('Elazar', 'אלעזר'));
    s.actor('kohen_white', -89, sand, 4.6, -86, 0, 'idle', label('Isamar', 'איתמר'));
  } else {
    const linen = s.surface(0xfff9ec);
    for (const sign of sides) {
      const bearer = civilian(s, 'civilian_mishkan', [-63.2, sand, sign * 1.6], -39, sign * 1.6,
        'carry_shoulder', sign < 0 ? label('Mishael', 'מישאל') : label('Elzafan', 'אלצפן'));
      for (const edge of sides) p.box(s.m.wood, [0.055, 0.075, 2.22], [-0.26 + edge * 0.24, 0, 0]);
      p.box(linen, [0.6, 0.19, 1.84], [-0.26, 0.1, 0]);
      p.add(linen, new THREE.SphereGeometry(1, 20, 12).scale(0.29, 0.18, 0.9), -0.26, 0.18, 0);
      for (let i = -5; i <= 5; i++) p.box(linen, [0.61, 0.21, 0.04], [-0.26, 0.09, i * 0.16]);
      bearer.shoulderHold.add(p.finish(s, 'Draped linen bier'));
      s.frames.push((t, time) => {
        // Clear the altar with the forward poles and pass north of its southern ramp.
        const clear = smoothstep(time, 0, 1.4);
        const pass = smoothstep(time, 4, 13);
        bearer.root.position.x = (-63.2 - 2.5 * clear + 17.5 * pass) * AMAH;
        bearer.root.position.z = lerp(sign * 1.6, -6 + sign * 1.6, smoothstep(time, 1.4, 4)) * AMAH;
        bearer.leftLeg.rotation.x = -(bearer.rightLeg.rotation.x = 0.22 * sin(4 * t) * (1 - smoothstep(time, 12, 13)));
      });
      for (let i = 0; i < 7; i++) {
        if (sign > 0 && i === 2) continue; // Southern ramp
        const watcher = civilian(s, 'civilian_mishkan', [-65 + 3 * i, sand, sign * 10], -59, 0);
        s.frames.push(() => { watcher.head.rotation.x = 0.3; });
      }
    }
  }
}

function oilLamp(s: Stage, x: number, z: number) {
  const p = new Parts();
  const stone = s.surface(0xb8a68c);
  const clay = s.surface(0xbb6137);
  p.turn(stone, [[0, 0], [0.22, 0], [0.22, 0.08], [0.14, 0.12], [0.14, 0.47],
    [0.23, 0.51], [0.23, 0.56], [0, 0.56]]);
  p.turn(clay, [[0, 0.56], [0.08, 0.56], [0.13, 0.63], [0.11, 0.67], [0.045, 0.69],
    [0.04, 0.675], [0, 0.65]]);
  p.add(clay, new THREE.SphereGeometry(1, 14, 8).scale(0.06, 0.035, 0.09), 0, 0.64, 0.11);
  p.turn(s.m.fireCore, [[0, 0], [0.023, 0.03], [0, 0.113]], 0, 0.67, 0.15);
  s.put(p.finish(s, 'Terracotta oil lamp'), x, sand, z);
  const light = buildCloudGlow(s, [x, sand + 0.72 / AMAH, z + 0.15 / AMAH], [0.32, 0.4, 0.32], 0xffac45, 0.23);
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

function shmuel(s: Stage, id: string) {
  const name = label('Shmuel', 'שמואל');
  if (id === 'shmuel_prophet') {
    civilian(s, 'civilian_shiloh', [-86, sand, 0], -66, 0, 'speak_joy', name);
    for (let i = -7; i <= 7; i++) {
      const a = i * 0.18;
      civilian(s, 'civilian_shiloh', [-86 + 15 * cos(a), sand, 15 * sin(a)], -86, 0);
    }
    return;
  }
  const calls = id === 'shmuel_three_calls';
  const boy = civilian(s, 'civilian_shiloh', calls ? [-92.5, sand, 3.2] : [-94, sand, -9.5],
    calls ? -95.0 : -124, calls ? 5.0 : 0, 'idle', name);
  boy.root.scale.setScalar(0.78);
  const p = new Parts();
  if (calls) {
    // Seated directly on Shiloh's permanent carved doorpost chair (-95.42, 5.15) outside the Kodesh wall (x -99..-97); no duplicate story chair.
    const eli = s.actor('elder_kohen_gadol', -95.42, 0.34, 5.15, -92.5, 3.2, 'seated_watch', label('Eli HaKohen', 'עלי הכהן'));
    oilLamp(s, -94.0, 6.4);
    s.frames.push(() => { boy.torso.rotation.x = 0.19; eli.head.rotation.y = 0; });
  } else if (id === 'shmuel_lamp') {
    const reeds = s.surface(0xd5af69);
    for (let i = 0; i < 48; i++) {
      p.add(reeds, new THREE.CylinderGeometry(0.016, 0.016, 0.68, 8).rotateX(east), i * 0.032, 0.016, 0);
    }
    for (const sign of sides) p.box(s.m.wood, [1.54, 0.012, 0.027], [0.75, 0.029, sign * 0.26]);
    s.put(p.finish(s, 'Bound reed mat'), -96, sand, -11);
    oilLamp(s, -95.5, -8.5);
    buildCloudGlow(s, [-99, 2.8, 0], [1.2, 1.7, 1.3], 0xffb64e);
    s.frames.push(t => { boy.head.rotation.x = 0.36 + 0.025 * sin(t); });
  } else {
    sunbeams(s, [-94, sand, -9.5], 6);
    s.frames.push(() => { boy.head.rotation.x = 0.17; });
  }
}

function shamir(s: Stage, id: string) {
  const p = new Parts();
  const { gold, wood } = s.m;
  const king = label('King Shlomo', 'שלמה המלך');
  if (id === 'shamir_silence') {
    const hemp = s.surface(0xb38d52);
    const limestone = s.surface(0xf6efdb);
    for (let i = -4; i <= 4; i++) {
      p.add(wood, new THREE.CylinderGeometry(0.12, 0.12, 1.65, 16).rotateX(east), i * 0.48, 0.12, 0);
    }
    for (const sign of sides) {
      p.box(limestone, [1.96, 0.96, 1.16], [sign, 0.72, 0]);
      p.add(wood, new THREE.CylinderGeometry(0.047, 0.047, 1.9, 12).rotateZ(-sign * 0.61),
        sign * 2.53, 0.86, 0);
      p.box(hemp, [4.02, 0.035, 0.035], [0, 0.75, sign * 0.59]);
      p.box(hemp, [0.035, 0.035, 1.2], [sign * 1.99, 0.75, 0]);
      civilian(s, 'civilian_rishon', [-46 + sign * 6.5, court, -20.9], -46 + sign * 6, -22, 'tenufah');
      civilian(s, 'civilian_rishon', [-46 + sign * 2, court, -24], -46, -22, 'tenufah');
    }
    s.put(p.finish(s, 'Ashlar on cedar rollers'), -46, court, -22);
    s.actor('king_shlomo', -40, court, -18, -46, -22, 'idle', king);
  } else if (id === 'shamir_cleave') {
    const yard = 0.03;
    const limestone = s.surface(0xf7f1e3);
    const ink = s.surface(0x292325);
    const lead = s.surface(0x474650);
    const wool = s.surface(0xf6e8cf);
    for (const sign of sides) {
      p.box(limestone, [1.2, 1.04, 1.5], [sign * 0.6, 0.52, 0]);
      p.box(ink, [0.012, 0.003, 1.5], [sign * 0.006, 1.041, 0]);
      const half = s.put(p.finish(s, 'Scored limestone'), 46, yard, -16);
      s.frames.push((_, time) => { half.position.x = 46 * AMAH + sign * 0.085 * smoothstep(time, 4, 6); });
    }
    for (const sign of sides) {
      p.box(lead, [0.04, 0.32, 0.48], [sign * 0.33, 0.16, 0]);
      p.box(lead, [0.62, 0.32, 0.04], [0, 0.16, sign * 0.22]);
      for (let i = -2; i <= 2; i++) {
        p.add(wool, new THREE.SphereGeometry(0.11, 10, 8), i * 0.12, 0.24, sign * 0.09);
      }
      civilian(s, 'civilian_rishon', [46 + sign * 4, yard, -16], 46, -16, 'idle');
      civilian(s, 'civilian_rishon', [46 + sign * 2, yard, -19], 46, -16, 'speak_joy');
    }
    p.box(lead, [0.7, 0.05, 0.48], [0, 0.025, 0]);
    p.add(lead, new THREE.BoxGeometry(0.7, 0.48, 0.05).rotateX(0.24), 0, 0.55, 0.28);
    s.put(p.finish(s, 'Open lead chest with wool'), 48, yard, -13.6);
    const mote = buildCloudGlow(s, [46, yard + 1.058 / AMAH, -16], [0.065, 0.075, 0.1], 0xffdf80, 0.46);
    const grain = s.put(new THREE.Mesh(s.own(new THREE.SphereGeometry(0.012, 12, 8)), s.m.fireCore),
      46, yard + 1.058 / AMAH, -16);
    grain.scale.z = 1.8;
    s.frames.push((_, time) => {
      grain.position.z = mote.position.z = -16 * AMAH + lerp(-0.73, 0.73, smoothstep(time, 0.3, 4));
    });
  } else if (id === 'shamir_gold_cedar') {
    for (const sign of sides) {
      const x = -90 + sign * 5;
      const artisan = sign < 0 ? s.actor('kohen_white', x, devir, -2, x, 0, 'tenufah')
        : civilian(s, 'civilian_rishon', [x, devir, 2], x, 0, 'tenufah');
      p.box(gold, [0.72, 0.91, 0.035], [0.18, 0.03, 0.04]);
      for (const edge of sides) {
        p.box(gold, [0.025, 0.9, 0.05], [0.18 + edge * 0.34, 0.03, 0.04]);
        p.box(gold, [0.7, 0.025, 0.05], [0.18, 0.03 + edge * 0.43, 0.04]);
      }
      s.hold(artisan, p.finish(s, 'Beaten gold cladding'));
      for (const end of sides) for (const leg of sides) {
        p.add(wood, new THREE.BoxGeometry(0.075, 0.98, 0.075).rotateX(-leg * 0.4), end * 0.72, 0.46, leg * 0.2);
      }
      p.box(wood, [1.8, 0.08, 0.3], [0, 0.94, 0]);
      s.put(p.finish(s, 'Temporary trestles'), x, devir, -sign * 3);
    }
  } else {
    s.actor('king_shlomo', -42, court, 0, -55.5, 0, 'pray_arms_up', king);
    for (const sign of sides) {
      for (let i = 0; i < 5; i++) {
        const z = sign * (4 + 2.4 * i);
        s.actor('kohen_white', -44, court, z, -55.5, 0, 'daven');
        s.actor('levi_choir', -40, court, z, -55.5, 0, 'daven');
        const elder = civilian(s, 'civilian_rishon', [-36, court, z], -55.5, 0);
        s.elder(elder, 'pilgrim_biblical', 'civilian_rishon');
      }
    }
    sunbeams(s, [-42, court, 0], 24);
  }
}

function firepan(s: Stage, coals = true, golden = false) {
  const p = new Parts(), metal = golden ? s.m.gold : s.m.bronze;
  p.turn(metal, [[0, 0], [0.09, 0], [0.16, 0.07], [0.165, 0.09], [0.148, 0.09],
    [0.14, 0.07], [0.08, 0.018], [0, 0.018]], 0, -0.06, 0.38);
  p.box(metal, [0.038, 0.034, 0.36], [0, 0, 0.085]);
  if (coals) p.turn(s.m.fireOuter, [[0, 0], [0.115, 0.023], [0, 0.05]], 0, -0.04, 0.38);
  if (golden && coals) for (let i = 0; i < 7; i++)
    p.add(s.m.fireCore, new THREE.IcosahedronGeometry(0.029), 0.075 * cos(i * 2.4), 0.007, 0.38 + 0.075 * sin(i * 2.4));
  return p.finish(s, golden ? 'Golden machtah' : 'Bronze machtah');
}

function bronzePlating(s: Stage) {
  s.actor('kohen_white', -52.5, sand, 3.8, mx, 0, 'bless', label('Elazar HaKohen', 'אלעזר הכהן'));
  for (const [x, z] of [[-52.5, -3.5], [-55.5, 5.2]])
    s.actor('levi_choir', x, sand, z, mx, 0, 'idle', undefined, undefined, undefined, undefined, 'civilian_mishkan');
  const p = new Parts();
  p.box(s.m.wood, [0.82, 0.09, 2], [0, 0.75, 0]);
  for (const a of sides) for (const b of sides)
    p.box(s.m.wood, [0.09, 0.71, 0.09], [a * 0.33, 0.355, b * 0.88]);
  s.put(p.finish(s, 'Cedar workbench'), -49.4, sand, 0); // clear of the fixed embers at x -52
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
  for (let i = 0; i < 4; i++) {
    const face = s.put(new THREE.Group(), mx, sand, 0, i * east);
    for (let j = 0; j < 4; j++) {
      const panel = sheet.clone();
      panel.rotation.x = east;
      panel.position.set((j - 1.5) * 1.25 * AMAH, 0.88, 2.51 * AMAH);
      face.add(panel);
    }
  }
  const empty = firepan(s, false);
  for (let i = 0; i < 6; i++) s.put(empty.clone(), -54.5, sand + (0.06 + i * 0.05) / AMAH, -4.8, i * 0.08);
}

function korach(s: Stage, id: string) {
  if (id === 'korach_bronze_plating') return bronzePlating(s);
  const runs = id === 'korach_aharon_runs';
  const peace = id === 'korach_peace_returns';
  const priest = s.actor('kohen_gadol_zahav', runs ? -22 : peace ? -89 : -90, sand, peace ? -1.6 : 0,
    runs ? -14 : -44, runs ? 4 : 0, 'idle', aharon);
  civilian(s, 'civilian_mishkan', runs ? [-31, sand, -3] : peace ? [-89, sand, 1.6] : [-89, sand, -3.6],
    runs ? -22 : -44, 0, runs ? 'speak_joy' : 'idle', moshe);
  const pan = firepan(s);
  s.hold(priest, pan);
  const plume = s.own(createVolumePlume({ mode: 'siege_smoke', base: [0, 0.01, 0.38],
    size: runs ? [3.6, 4.8, 1.6] : peace ? [0.28, 1.7, 0.28] : [0.8, 2, 0.8],
    colorA: 0xffefd9, colorB: 0xe5ddda, density: runs ? 3 : 1.3, rise: peace ? 0.1 : 0.35 }));
  pan.add(plume.mesh);
  s.frames.push(t => {
    priest.rightArm.rotation.x = runs ? -0.94 + 0.06 * sin(t * 3) : -0.32;
    priest.rightForearm.rotation.x = -1.45;
    plume.update(t);
  });
  if (runs) {
    buildCloudGlow(s, [-20, 1, 7], [3.4, 0.9, 1.8], 0xb2b4d7, 0.055);
    for (const side of sides) for (let i = 0; i < 10; i++)
      civilian(s, 'civilian_mishkan', [-26 + i % 5 * 2.8, sand, side * (i < 5 ? 5 : 9)], -22, 0,
        side > 0 ? 'prostrate' : 'daven');
  } else if (peace) {
    for (let i = -6; i <= 6; i++) {
      const man = civilian(s, 'civilian_mishkan', [-68 - 8 * (i / 6) ** 2, sand, i * 2], -89, 0);
      s.frames.push(t => { man.torso.rotation.x = 0.31 + 0.12 * sin(t + i * 0.2); });
    }
  } else {
    // Batch both pan surfaces across the cast, following each animated palm.
    // The eastern curtain is at x = -39, so all three files stay west of it.
    const grips = Array.from({ length: 25 }, (_, i) => {
      const x = i ? -46 + (i - 1) % 3 * 2.8 : -45;
      const z = i ? (Math.floor((i - 1) / 3) - 3.5) * 4.4 : 0;
      const man = civilian(s, 'civilian_mishkan', [x, sand, z], -90, 0, 'idle', i ? undefined : label('Korach', 'קורח'));
      s.frames.push(t => { man.rightForearm.rotation.x = -1.52 + 0.05 * sin(t + i); });
      const handle = new THREE.Group();
      s.hold(man, handle);
      return handle;
    });
    const batches = pan.children.filter(o => o instanceof THREE.Mesh).map(o =>
      s.put(s.instances(o.geometry, o.material, grips.length), 0, 0, 0));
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

function almondStaff(s: Stage, flowering = false) {
  const p = new Parts();
  p.turn(s.m.wood, [[0, -0.86], [0.024, -0.86], [0.029, -0.81], [0.021, -0.76],
    [0.026, 0.58], [0.032, 0.62], [0.024, 0.67], [0.035, 0.81], [0, 0.86]]);
  const bark = s.surface(0x67361c);
  for (const y of [-0.72, -0.69, 0.51, 0.54])
    p.add(bark, new THREE.TorusGeometry(y < 0 ? 0.022 : 0.026, 0.003, 5, 12).rotateX(east), 0, y);
  if (flowering) {
    const leaf = s.surface(0x527836), fruit = s.surface(0xd69d50), petal = s.surface(0xffe3e8);
    for (let i = 0; i < 7; i++) {
      const y = -0.12 + i * 0.14, z = i % 2 ? -0.07 : 0.07;
      p.add(bark, new THREE.CylinderGeometry(0.005, 0.012, 0.22, 6).rotateZ(0.95).rotateY(z * 2.8), -0.088, y, z / 4);
      p.add(leaf, new THREE.SphereGeometry(1, 8, 5).scale(0.025, 0.073, 0.012).rotateZ(0.35), -0.1, y + 0.072, z / 3);
      p.add(fruit, new THREE.SphereGeometry(1, 9, 6).scale(0.027, 0.048, 0.022).rotateZ(-0.28), -0.13, y - 0.01, z / 3);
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
    const dry = almondStaff(s);
    const guide = civilian(s, 'civilian_mishkan', [-85.5, sand, 0], -75, 0, 'hold_spear', moshe);
    s.hold(guide, almondStaff(s, true));
    s.actor('kohen_gadol_zahav', -87.5, sand, -2.5, -75, 0, 'idle', aharon);
    const sash = new Parts();
    sash.add(s.surface(0x842d50), new THREE.CylinderGeometry(0.18, 0.19, 0.105, 20).scale(1.24, 1, 0.92), 0, 0.13);
    const belt = sash.finish(s, 'Argaman sash');
    for (let i = 0; i < 12; i++) {
      const a = -1.1 + 0.2 * i;
      const prince = civilian(s, 'civilian_mishkan', [-84 + 9.5 * cos(a), sand, 9.5 * sin(a)], -85.5, 0, 'hold_spear');
      prince.torso.add(belt.clone());
      s.hold(prince, dry.clone());
    }
    return;
  }
  const p = new Parts(), linen = s.surface(0xfff1cf);
  if (id === 'mateh_eternal_keepsake') {
    p.box(s.m.wood, [1.84, 0.17, 0.94], [0, 0.085, 0]);
    p.box(s.m.gold, [1.86, 0.04, 0.96], [0, 0.17, 0]);
    p.box(linen, [1.82, 0.02, 0.92], [0, 0.2, 0]);
    p.turn(s.m.gold, [[0, 0], [0.12, 0], [0.16, 0.23], [0.12, 0.34], [0.15, 0.36],
      [0.15, 0.39], [0.035, 0.44], [0.045, 0.48], [0, 0.49]], -0.27, 0.21, 0.2);
    p.turn(s.m.gold, [[0, 0], [0.08, 0], [0.11, 0.12], [0.09, 0.19], [0.03, 0.25],
      [0.03, 0.34], [0.05, 0.35], [0.04, 0.39], [0, 0.4]], 0.22, 0.21, 0.2);
    // The 1.84 m linen rest reached west to x -123.8, across the Sefer Torah beside the Aron (x -123.6..-123.3);
    // shifted 0.6 amos east so its west edge clears the Torah.
    const rest = s.put(p.finish(s, 'Manna jar and anointing oil'), -121.3, sand, 0);
    const staff = almondStaff(s, true);
    staff.rotation.z = -east;
    staff.position.set(0, 0.245, -0.19);
    rest.add(staff);
    buildCloudGlow(s, [-121.3, 1, 0], [1.1, 0.7, 0.7]);
    return;
  }
  const dry = almondStaff(s);
  const bloom = id === 'mateh_blossoms';
  p.box(linen, [0.9, 0.02, 2.6], [0, 0.01, 0]);
  for (const side of sides) for (let i = -24; i <= 24; i++)
    p.box(linen, [0.008, 0.008, 0.048], [i * 0.018, 0.005, side * 1.32]);
  const cloth = s.put(p.finish(s, 'Fringed linen'), -121.6, sand, 0);
  for (let i = 0; i < 12; i++) {
    const staff = bloom && i === 6 ? almondStaff(s, true) : dry.clone();
    staff.rotation.z = -east;
    staff.position.set(0, 0.055, AMAH * (i - 5.5) * 4.2 / 11);
    cloth.add(staff);
  }
  const guide = civilian(s, 'civilian_mishkan', [-120.2, sand, bloom ? -2.6 : 2.6], -121.6, 0, 'idle', moshe);
  s.frames.push(t => { guide.head.rotation.x = 0.46 + 0.05 * sin(t); });
  if (bloom) {
    buildCloudGlow(s, [-121, 0.48, 0.19], [0.58, 0.44, 0.3]);
    sunbeams(s, [-121, sand, 0], 3);
  }
}

function chariot(s: Stage, x: number, z: number) {
  const p = new Parts(), { wood, bronze } = s.m;
  p.box(wood, [1.24, 0.1, 1.24], [0, 0.59, 0]);
  p.box(wood, [0.11, 0.11, 1.72], [0, 0.5, 0]);
  p.box(wood, [2.4, 0.09, 0.09], [-1.63, 0.54, 0]);
  p.box(bronze, [0.11, 0.08, 1.48], [-2.78, 0.56, 0]);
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
  s.put(p.finish(s, 'Cedar chariot with bronze rims'), x, sand, z);
}

function shimonAlexander(s: Stage, id: string) {
  const march = id === 'shimon_alex_march', peace = id === 'shimon_alex_peace', bows = id === 'shimon_alex_bows';
  // Per Mishnah Keilim 1:8, non-Jews remain on Har HaBayis strictly outside the Soreg & Chel (floor = sand).
  const floor = sand;
  const shimon = label('Shimon HaTzaddik', 'שמעון הצדיק');
  s.actor('kohen_gadol_zahav', peace ? 194 : march ? 206 : 204, floor, peace ? -1.5 : 0,
    peace ? 198 : 230, 0, march ? 'walk' : 'idle', shimon, march ? [209, 0] : undefined, 7);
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
      const man = s.actor(i < 5 ? 'kohen_white' : 'pilgrim_herodian', x, floor, z, 230, z, 'walk', undefined, [x + 3, z], 7);
      if (i >= 5) s.elder(man, 'pilgrim_herodian', 'civilian_sheni');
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
  const king = s.actor('king_agrippas', peace ? 198 : bows ? 213 : 216, floor, peace ? 1.5 : 0,
    peace ? 0 : 204, 0, bows ? 'prostrate' : peace ? 'idle' : 'speak_joy',
    label('Alexander of Macedon', 'אלכסנדר מוקדון'));
  p.add(s.m.bronze, new THREE.TorusGeometry(0.118, 0.014, 8, 32).rotateX(east).scale(1, 1, 1.09), 0, 0.17);
  king.head.add(p.finish(s, 'Bronze diadem'));
  p.add(s.surface(0x652045), new THREE.SphereGeometry(1, 20, 12).scale(0.279, 0.12, 0.19).rotateZ(-0.19), 0, 0.57);
  p.add(s.m.bronze, new THREE.SphereGeometry(0.037, 12, 8), -0.17, 0.61, 0.151);
  king.torso.add(p.finish(s, 'Purple chlamys with bronze clasp'));
  if (peace || bows) for (const side of sides) for (let i = 0; i < 3; i++) {
    s.actor('kohen_white', (peace ? 192 : 201) - i * 2, floor, side * (2 + i * 2.4), peace ? 198 : 213, 0);
    if (peace) {
      const man = s.actor('pilgrim_herodian', 202 + i * 3, floor, side * (2 + i * 3), 194, 0);
      if (!i) s.elder(man, 'pilgrim_herodian', 'civilian_sheni');
    }
  }
  if (peace) return;
  if (bows) {
    chariot(s, 224, 4.5);
    p.turn(s.m.wood, [[0, -1], [0.021, -1], [0.019, 1.11], [0, 1.11]]);
    p.turn(s.m.bronze, [[0, 1.05], [0.03, 1.05], [0.067, 1.16], [0, 1.43]]);
    const spear = p.finish(s, 'Bronze spear');
    for (const side of sides) for (let i = 0; i < 3; i++)
      s.hold(s.actor('pilgrim_herodian', 221 + 3 * i, floor, side * (7 + i), 213, 0, 'hold_spear'), spear.clone());
  } else {
    chariot(s, 226, 5);
    sunbeams(s, [0, kohanim, 0], 65);
    for (const [x, z] of [[220, -4.5], [221, 3.8], [223, -1.2]]) {
      const general = s.actor('pilgrim_herodian', x, floor, z, 216, 0);
      s.frames.push(t => {
        general.head.rotation.y = 0.28 * sin(t + z);
        general.leftForearm.rotation.x = -1.26 + 0.13 * cos(t + x);
      });
    }
  }
}

function royalLetter(s: Stage, spread: boolean) {
  const p = new Parts(), vellum = s.surface(0xffedc7), ink = s.surface(0x48272a), wax = s.surface(0x8a3023);
  p.box(vellum, [1.32, 0.012, 0.78], [0, 0, 0]);
  for (const side of sides) {
    p.box(ink, [0.038, 0.003, 0.78], [side * 0.54, 0.007, 0]);
    p.box(ink, [0.017, 0.005, 0.17], [side * 0.39, 0.009, 0.35]);
    p.add(wax, new THREE.CylinderGeometry(0.048, 0.05, 0.023, 16), side * 0.39, 0.021, 0.35);
    if (!spread) p.add(vellum, new THREE.CylinderGeometry(0.06, 0.06, 0.8, 16).rotateX(east), side * 0.66, 0.05);
  }
  for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++)
    p.box(ink, [0.12 + 0.04 * sin(i + j), 0.002, 0.009], [j * 0.18 - 0.36, 0.007, i * 0.06 - 0.26]);
  return p.finish(s, 'Sealed letter');
}

function chizkiyahu(s: Stage, id: string) {
  const name = label('King Chizkiyahu', 'חזקיהו המלך');
  if (id === 'chizkiyahu_scroll') {
    const king = s.actor('king_shlomo', -29, court, 0, -55.5, 0, 'walk', name, [-36, 0], 9);
    const letter = royalLetter(s, false);
    letter.scale.setScalar(0.55);
    letter.position.x = 0.28;
    letter.rotation.x = -0.52;
    s.hold(king, letter);
    s.frames.push(t => {
      king.leftArm.rotation.x = king.rightArm.rotation.x = -0.55;
      king.leftForearm.rotation.x = king.rightForearm.rotation.x = -1.1;
      king.head.rotation.x = 0.29 + 0.04 * sin(t);
    });
    for (const side of sides) s.actor('kohen_white', -44, court, side * 7, -29, 0);
    const glow = s.glow(0xff9638, 0.46);
    const embers = s.put(s.instances(s.own(new THREE.SphereGeometry(1, 7, 4)), glow, 42), 0, 0, 0);
    const m = new THREE.Matrix4();
    s.frames.push(t => {
      for (let i = 0; i < embers.count; i++) {
        const r = 0.13 + 0.03 * sin(t * 5 + i), slope = sin(i * 17);
        embers.setMatrixAt(i, m.makeScale(r, r * 0.66, r)
          .setPosition((160 + 15 * slope) * AMAH, (-22 - 4 * slope) * AMAH, 45 * cos(i * 2) * AMAH));
      }
      embers.instanceMatrix.needsUpdate = true;
    });
    return;
  }
  const prayer = id === 'chizkiyahu_spread_letter', morning = id === 'chizkiyahu_deliverance';
  const z = prayer || morning ? 0 : 0.8;
  s.actor('king_shlomo', -38, court, z, prayer || morning ? -55.5 : -34, prayer || morning ? 0 : -3.8,
    prayer ? 'pray_arms_up' : morning ? 'cheer' : 'idle', name);
  if (!morning) s.put(royalLetter(s, true), -40.5, court + 0.03, z, east);
  if (prayer || morning) sunbeams(s, [morning ? -40 : -55.5, court, 0], morning ? 16 : 10);
  if (prayer) return;
  const prophet = civilian(s, 'civilian_rishon', [morning ? -36 : -34, court, morning ? -3.5 : -3.8],
    -38, z, morning ? 'daven' : 'speak_joy', label('Yeshayahu HaNavi', 'ישעיהו הנביא'));
  s.elder(prophet, 'pilgrim_biblical');
  s.hold(prophet, almondStaff(s), 'left');
  s.frames.push(() => { prophet.leftForearm.rotation.x = -1.34; });
  if (morning) musicians(s, true);
  for (const side of sides) for (let i = 0; i < (morning ? 6 : 2); i++) {
    const line = side * (morning ? 2 + i * 2.25 : 4 + i * 4);
    if (!morning) s.actor('kohen_white', -30, court, line, -34, -3.8);
    const citizen = civilian(s, 'civilian_rishon', [-28.6, court, line], -38, 0, morning ? 'cheer' : 'idle');
    if (!morning) s.elder(citizen, 'pilgrim_biblical');
  }
}

function yeshayahuVision(s: Stage, id: string) {
  const coal = id === 'yeshayahu_glowing_coal';
  const ready = id === 'yeshayahu_hineni';
  const prophet = civilian(s, 'civilian_rishon', [coal ? -84 : ready ? -82 : -78, devir, 0],
    -95, 0, ready ? 'pray_arms_up' : 'daven', label('Yeshayahu HaNavi', 'ישעיהו הנביא'));
  s.elder(prophet, 'pilgrim_biblical', 'civilian_rishon');
  if (coal) {
    const ember = s.put(new THREE.Mesh(s.own(new THREE.SphereGeometry(0.072, 16, 10)), s.m.fireCore), -95, 2.2, 0);
    ember.name = 'Radiant coal';
    const glow = buildCloudGlow(s, [-95, 2.2, 0], [0.34, 0.31, 0.32], 0xffad35, 0.32);
    s.frames.push((t, time) => {
      const u = smoothstep(time, 0.6, 8);
      ember.position.set(lerp(-95, -85.2, u) * AMAH, (2.2 + 0.8 * u + 1.5 * sin(PI * u)) * AMAH, 0);
      glow.position.copy(ember.position);
      glow.scale.setScalar(1 + 0.075 * sin(9 * t));
      prophet.head.rotation.x = 0.08 - 0.19 * sin(PI * u);
    });
    return;
  }
  // Shaft dimensions are metres, their origins are in amos.
  if (id === 'yeshayahu_kadosh_smoke') {
    for (const x of [-95, -106]) {
      sunbeams(s, [x, devir, 0], 22 * AMAH, true);
      const mist = buildCloudGlow(s, [x, devir, 0], [3.4, 5, 3.6], 0xffdc91, 0.14);
      s.frames.push((t, time) => {
        const swell = smoothstep(time, 0, 6);
        mist.position.y = devir * AMAH + 1 + 1.7 * swell + 0.08 * sin(t + x);
        mist.scale.setScalar(0.48 + 0.52 * swell + 0.018 * sin(8 * t + x));
      });
    }
    s.frames.push(() => { prophet.torso.rotation.x = 0.34; prophet.head.rotation.x = 0.42; });
    return;
  }
  for (const x of ready ? [-108, -99, -90, -82] : [-86, -96]) sunbeams(s, [x, devir, 0], 22 * AMAH);
}

function coveredAron(s: Stage) {
  const p = new Parts();
  const blue = s.surface(0x234b99);
  const hem = s.surface(0x17366d);
  p.box(blue, [1.22, 0.79, 0.74], [0, 0.32, 0]);
  for (const sign of sides) {
    const z = sign * 0.395;
    p.add(s.m.gold, new THREE.CylinderGeometry(0.036, 0.036, 3.02, 16).rotateZ(east), 0, 0, z);
    p.box(hem, [1.25, 0.045, 0.024], [0, -0.08, z]);
    for (let i = -4; i <= 4; i++) {
      p.add(blue, new THREE.CylinderGeometry(0.026, 0.058, 0.79, 10), i * 0.14, 0.32, sign * 0.365);
    }
  }
  const ark = s.put(p.finish(s, 'Techeiles travel covering and gilded Badim'), -80, sand, 0);
  const bearers: DetailedHumanRig[] = [];
  for (const sign of sides) {
    const z = sign * 1.2;
    for (const x of [-82.5, -77.5]) {
      const man = s.actor('kohen_white', x, sand, z, -60, z, 'walk', undefined, [x + 6, z], 10);
      bearers.push(man);
      const arm = sign > 0 ? man.leftArm : man.rightArm;
      const elbow = sign > 0 ? man.leftForearm : man.rightForearm;
      s.frames.push(() => { arm.rotation.set(-0.66, 0, 0); elbow.rotation.set(-2.24, 0, 0); });
    }
    s.actor('kohen_white', -74, sand, sign * 3.2, -60, sign * 3.2, 'walk',
      sign < 0 ? label('Chofni', 'חפני') : label('Pinchas', 'פינחס'), [-68, sign * 3.2], 10);
    for (const x of [-84, -80, -76]) {
      const elder = civilian(s, 'civilian_shiloh', [x, sand, sign * 7], -79, 0, 'daven');
      s.elder(elder, 'pilgrim_biblical', 'civilian_shiloh');
    }
  }
  s.frames.push(() => {
    ark.position.x = (bearers[0].root.position.x + bearers[1].root.position.x) / 2;
    ark.position.y = sand * AMAH + 0.62 + (bearers[0].torso.position.y + bearers[1].torso.position.y) / 2;
  });
}

function shilohCapture(s: Stage, id: string) {
  if (id === 'shiloh_aron_taken') return coveredAron(s);
  const quiet = id === 'shiloh_quiet_stone';
  const news = id === 'shiloh_runner_news';
  if (quiet) {
    // The permanent Shiloh doorpost chair stays empty here; no duplicate story chair.
    oilLamp(s, -94.0, 6.4);
  } else {
    const eli = s.actor('elder_kohen_gadol', -95.42, 0.34, 5.15, -85, 8, 'seated_watch', label('Eli HaKohen', 'עלי הכהן'));
    s.frames.push(t => {
      eli.torso.rotation.z = news ? 0 : 0.018 * sin(5 * t);
      if (news) eli.torso.rotation.x = 0;
    });
  }
  if (news) {
    const runner = s.actor('pilgrim_biblical', -88, sand, 5.4, -95, 5, 'walk',
      label('Benjamite Runner', 'איש בנימין'), [-92.5, 5.15], 2.4, undefined, 'civilian_shiloh');
    travelMantle(s, runner, false);
    s.frames.push(() => { runner.torso.rotation.x = 0.28; });
  }
  for (let i = 0; i < (quiet ? 6 : 4); i++) {
    // In the quiet-stone scene the fifth watcher would stand inside the Kiyor at (-80, 2); he stands at (-81.6, 1).
    const x = quiet && i === 4 ? -81.6 : -84 + (i % 3) * 3 + Math.floor(i / 3);
    const z = quiet && i === 4 ? 1 : news || quiet ? 2 + (i % 2) * 7 : 6 + i * 2;
    const watcher = civilian(s, 'civilian_shiloh', [x, sand, z], quiet ? -95 : news ? -89 : -70,
      quiet || news ? 5 : 21, news ? 'daven' : 'idle');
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
    p.add(wool, new THREE.CylinderGeometry(0.16, 0.23, 0.76, 18).scale(1, 1, 0.82), 0, 0.09, 0);
  }
  man.torso.add(p.finish(s, pouch ? 'Judean cloak and sling pouch' : 'Dusty ochre tunic'));
}

function loaves(p: Parts, crust: Surface, count: number, x: number, base: number) {
  for (let i = 0; i < count; i++) {
    const y = base + 0.124 * i;
    p.box(crust, [0.34, 0.044, 0.38], [x, y + 0.022, 0]);
    for (const sign of sides) {
      p.box(crust, [0.045, 0.063, 0.38], [x + sign * 0.148, y + 0.075, 0]);
      p.add(crust, new THREE.CylinderGeometry(0.023, 0.023, 0.38, 10).rotateX(east),
        x + sign * 0.148, y + 0.101, 0);
    }
  }
}

function removalTable(s: Stage) {
  // Per Mishnah Menachos 11:7, outgoing Lechem HaPanim is placed on gold (ma'alin b'kodesh); clear of open door leaf at x = -103.0.
  const p = new Parts();
  const crust = s.surface(0xd89339);
  p.box(s.m.gold, [0.94, 0.085, 0.62], [0, 0.73, 0]);
  for (const sign of sides) {
    for (const side of sides) {
      p.turn(s.m.gold, [[0, 0], [0.078, 0], [0.078, 0.07], [0.048, 0.12], [0.04, 0.58],
        [0.084, 0.65], [0.084, 0.69], [0, 0.69]], sign * 0.36, 0, side * 0.21);
    }
    loaves(p, crust, 6, sign * 0.21, 0.7725);
    buildCloudGlow(s, [-103.0 + sign * 0.21 / AMAH, sand + 1.62 / AMAH, -3.0],
      [0.18, 0.28, 0.18], 0xffdc94, 0.07);
  }
  s.put(p.finish(s, 'Golden removal table and twelve warm loaves'), -103.0, sand, -3.0);
}

function novGift(s: Stage, sword: boolean) {
  const p = new Parts();
  const linen = s.surface(0xfff9eb);
  if (sword) {
    const blue = s.surface(0x204588);
    for (const sign of sides) {
      p.turn(s.m.wood, [[0, 0], [0.13, 0], [0.13, 0.055], [0.045, 0.12], [0.034, 1.26],
        [0.063, 1.31], [0, 1.38]], sign * 0.38);
      p.box(s.m.gold, [0.032, 0.88, 0.088], [sign * 0.27, 0.83, 0]);
    }
    p.box(s.m.wood, [0.8, 0.06, 0.06], [0, 1.22, 0]);
    p.box(blue, [0.65, 0.91, 0.081], [0, 0.81, 0]);
    p.box(s.m.gold, [0.66, 0.055, 0.09], [0, 0.43, 0]);
    s.put(p.finish(s, 'Cedar stand with blue and gold Ephod'), -90.5, sand, 3.8, east);
    p.box(linen, [1.16, 0.119, 0.075], [0.12, 0, 0]);
    p.box(linen, [0.075, 0.14, 0.36], [-0.46, 0, 0]);
    p.add(linen, new THREE.CylinderGeometry(0.046, 0.046, 0.28, 14).rotateZ(east), -0.62, 0, 0);
    const band = s.surface(0xe1d5ba);
    for (let i = 0; i < 9; i++) p.box(band, [0.024, 0.126, 0.082], [-0.34 + i * 0.12, 0, 0], 0.24);
  } else {
    p.box(linen, [0.53, 0.05, 0.48], [0, 0, 0]);
    for (const sign of sides) {
      p.box(linen, [0.53, 0.23, 0.044], [0, 0.12, sign * 0.218]);
      p.box(linen, [0.045, 0.16, 0.46], [sign * 0.24, 0.08, 0]);
    }
    loaves(p, s.surface(0xd89339), 5, 0, 0.025);
  }
  return p.finish(s, sword ? 'Linen-wrapped broadsword' : 'Five loaves in white linen');
}

function nov(s: Stage, id: string) {
  const arrival = id === 'nov_david_arrives';
  const table = id === 'nov_warm_loaves';
  const sword = id === 'nov_sword_ephod';
  const priest = label('Achimelech HaKohen', 'אחימלך הכהן');
  if (table) {
    removalTable(s);
    const inspecting = s.actor('kohen_gadol_zahav', -101.4, sand, -1.6, -103.0, -3.0, 'idle', priest);
    s.frames.push(t => { inspecting.head.rotation.x = 0.22 + 0.035 * sin(t); });
    return;
  }
  const x = arrival ? -76 : sword ? -85 : -82.5;
  const z = sword ? 2 : 0;
  const px = arrival ? -85 : sword ? -88.2 : -85.5;
  const pz = sword ? 2.5 : 0;
  const young = civilian(s, 'civilian_shiloh', [x, sand, z], px, pz, 'idle', label('David', 'דוד'));
  travelMantle(s, young, true);
  const kohen = s.actor('kohen_gadol_zahav', px, sand, pz, x, z, arrival ? 'walk' : 'idle', priest,
    arrival ? [-80, 0] : undefined, 4);
  if (arrival) {
    for (const side of sides) for (const at of [-88, -91]) s.actor('kohen_white', at, sand, side * 5, x, z);
    s.frames.push(() => {
      young.torso.rotation.x = 0.19;
      young.head.rotation.x = 0.22;
      kohen.leftArm.rotation.x = kohen.rightArm.rotation.x = -1.08;
      kohen.leftForearm.rotation.x = kohen.rightForearm.rotation.x = -1.35;
    });
    return;
  }
  if (!sword) for (const at of [-3, 0, 3]) s.actor('kohen_white', -89, sand, at, x, z);
  const gift = s.put(novGift(s, sword), (px + x) / 2, sand, (pz + z) / 2, Math.atan2(pz - z, x - px));
  if (sword) gift.scale.x = 0.79; // Leave room between the wrapped ends and both tunics.
  const palm = new THREE.Vector3();
  const pair = [kohen, young];
  s.frames.push((_, time) => {
    const lift = smoothstep(time, 0.4, 3.6);
    let height = 0;
    for (const man of pair) {
      man.leftArm.rotation.x = man.rightArm.rotation.x = -0.73 - 0.28 * lift;
      man.leftForearm.rotation.x = man.rightForearm.rotation.x = -0.56;
      man.leftArm.rotation.z = sword ? -0.31 : 0;
      man.rightArm.rotation.z = sword ? 0.31 : 0;
      man.head.rotation.x = 0.23;
      man.rightForearm.localToWorld(palm.set(0, -0.317, 0.015));
      height += s.host.stageGroup.worldToLocal(palm).y;
    }
    gift.position.y = height / 2 + (sword ? 0.052 : 0.037);
  });
}

function givon(s: Stage, id: string) {
  const shlomo = label('King Shlomo', 'שלמה המלך');
  if (id === 'givon_thousand_olos') {
    s.actor('king_shlomo', -68, sand, 2.5, mx, 0, 'idle', shlomo);
    for (const side of sides) {
      // The stone ramp occupies the south centreline through z = 11.5.
      const priest = s.actor('kohen_white', side > 0 ? mx + 2.85 : mx, sand, side * 4.5, mx, 0);
      s.frames.push(t => { priest.rightArm.rotation.x = -1.32 + 0.2 * sin(1.4 * t + side); });
      s.actor('kohen_white', -54, sand, side * 2.5, mx, 0, 'daven');
    }
    const hearth = s.put(new THREE.Group(), mx, 3.05, 0);
    const fire = s.own(createVolumePlume({ mode: 'fire_column', size: [2.2, 3.6, 2.2], density: 5, rise: 0.58 }));
    const smoke = s.own(createVolumePlume({ mode: 'siege_smoke', base: [0, 1.2, 0], size: [5, 11, 5],
      radius: [0.07, 0.24], colorA: 0xffebc9, colorB: 0xa39c99, density: 4, rise: 0.18 }));
    hearth.add(fire.mesh, smoke.mesh);
    buildCloudGlow(s, [mx, 4.6, 0], [1.2, 1.7, 1.2], 0xff882d, 0.21);
    s.frames.push(t => { fire.update(t); smoke.update(t); });
    return;
  }
  if (id === 'givon_dawn_builder') {
    s.actor('king_shlomo', -72, sand, 0, -64, 0, 'speak_joy', shlomo);
    for (const side of sides) for (let i = 0; i < 5; i++) {
      const angle = (i + 0.5) * PI / 10;
      const x = -67.5 + 4 * cos(angle), z = side * 9 * sin(angle);
      if (i < 2) s.actor('kohen_white', x, sand, z, -72, 0);
      else s.elder(civilian(s, 'civilian_shiloh', [x, sand, z], -72, 0), 'pilgrim_biblical', 'civilian_shiloh');
    }
    return;
  }
  const wisdom = id === 'givon_wisdom_granted';
  s.actor('king_shlomo', -72, sand, 0, -90, 0, wisdom ? 'daven' : 'pray_arms_up', shlomo);
  sunbeams(s, [-72, sand, 0], 10, true, wisdom ? 'widen' : 'slant');
  buildCloudGlow(s, [-72, 3, 0], [1.6, 2.9, 1.6]);
  if (!wisdom) return;
  const p = new Parts();
  p.turn(s.m.wood, [[0, 0], [0.31, 0], [0.31, 0.05], [0.16, 0.1], [0.09, 0.18],
    [0.12, 0.24], [0.07, 0.3], [0.07, 0.62], [0.14, 0.69], [0.11, 0.74], [0.25, 0.81], [0, 0.81]]);
  p.box(s.m.wood, [0.76, 0.065, 0.7], [0, 0.84, 0]);
  for (const sign of sides) p.box(s.m.gold, [0.72, 0.013, 0.009], [0, 0.84, sign * 0.35]);
  const desk = s.put(p.finish(s, 'Carved reading stand'), -74.5, sand, 0, east);
  const scroll = buildScroll(s);
  scroll.rotation.x = -east;
  scroll.position.set(-0.16, 0.947, 0.2);
  desk.add(scroll);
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
  if (id === 'zechariah_teshuvah_lesson') {
    sunbeams(s, [-36, court, 0], 12);
    sunbeams(s, [ax, 10, 0], 12);
    for (let i = 0; i < 6; i++) {
      const z = (i - 2.5) * 3;
      s.actor('kohen_white', -39, court, z, -68, 0, 'daven');
      civilian(s, 'civilian_rishon', [-33, court, z + 0.8], -68, 0, 'daven');
    }
    return;
  }
  const p = new Parts(), stone = s.surface(0xd2c1a5), edge = s.surface(0xe4d6be);
  for (let i = 0; i < 2; i++) {
    const width = 1.8 - i * 0.38, y = i * 0.275;
    p.box(stone, [width - 0.045, 0.235, width - 0.045], [0, y + 0.1175, 0]);
    p.box(edge, [width, 0.04, width], [0, y + 0.255, 0]);
  }
  s.put(p.finish(s, 'Dressed limestone steps'), -36, court, 0);
  if (id === 'zechariah_solemn_dusk') {
    s.put(foldedLinen(s, true), -33.3, court, 0, 0.22);
    buildCloudGlow(s, [-33.3, 0.5, 0], [0.91, 0.75, 0.91], 0xffad55, 0.16);
    for (const z of [-7, -3, 3, 7]) {
      const mourner = s.actor('kohen_white', -44, court, z, -36, 0);
      s.frames.push(() => { mourner.head.rotation.x = 0.37; });
    }
    return;
  }
  const tense = id === 'zechariah_tense_court';
  const prophet = s.actor('kohen_white', -36, court + 0.55 / AMAH, 0, -24, 0,
    tense ? 'idle' : 'speak_joy', label('Zechariah ben Yehoyada', 'זכריה בן יהוידע'));
  const mantle = new Parts(), wool = s.surface(0x485975);
  mantle.add(wool, new THREE.SphereGeometry(0.25, 18, 12).scale(1, 0.32, 0.68), 0, 0.49);
  mantle.add(wool, new THREE.SphereGeometry(0.23, 18, 12).scale(1, 2.25, 0.35), 0, 0.06, -0.14);
  prophet.torso.add(mantle.finish(s, 'Prophetic mantle'));
  // The Rishon altar now fills x -27..+1, so King Yoash and his nobles stand west of x -28.4.
  const king = s.actor('king_shlomo', -30.2, court, 0, -36, 0, 'idle', label('King Yoash', 'יואש המלך'));
  if (tense) s.frames.push((_, time) => { king.root.rotation.y = -east + PI * smoothstep(time, 1, 4); });
  for (const side of sides) for (let i = 0; i < (tense ? 5 : 4); i++) {
    const z = side * (2.1 + i * (tense ? 1.72 : 1.95));
    const x = (tense ? -29 : -28.6) - 0.3 * i * i;
    const noble = civilian(s, 'civilian_rishon', [x, court, z], -36, 0);
    if (tense) s.frames.push((_, time) => {
      noble.root.position.x = (x - 1.35 * smoothstep(time, 0.2 * i, 3 + 0.2 * i)) * AMAH;
    });
  }
}

function uziyahu(s: Stage, id: string) {
  const name = label('King Uziyahu', 'עוזיהו המלך');
  const azaryahu = label('Azaryahu HaKohen', 'עזריהו הכהן');
  if (id === 'uziyahu_hasty_exit') {
    // He hurries east but stops west of the Rishon altar (x -27..+1).
    const king = s.actor('king_shlomo', -38, court, 0, -29.2, 0, 'walk', name, [-29.2, 0], 5);
    s.frames.push(() => { king.head.rotation.x = 0.34; });
    s.actor('kohen_gadol_zahav', -43, court, -2.5, -30.8, -2.5, 'walk', azaryahu, [-30.8, -2.5], 5);
    for (const side of sides) for (let i = 0; i < 3; i++) {
      const z = side * (6 - i * 2);
      s.actor('kohen_white', -41 - i * 2, court, z, -29.2 - i * 2.4, z, 'walk', undefined, [-29.2 - i * 2.4, z], 5);
    }
    return;
  }
  if (id === 'uziyahu_forehead_sign') {
    const king = s.actor('king_shlomo', -84, devir, 0, -95, 0, 'idle', name);
    const p = new Parts();
    p.add(s.own(new THREE.MeshBasicMaterial({ color: 0xfffbed })),
      new THREE.SphereGeometry(0.017, 16, 10).scale(1, 0.72, 0.32));
    const mark = p.finish(s, 'Pale brow mark');
    mark.position.set(0, 0.029, 0.101);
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
    for (const z of [-2.5, 2.5, -5, 5]) {
      const leader = z === -2.5;
      const man = s.actor(leader ? 'kohen_gadol_zahav' : 'kohen_white', -81, devir, z, -72, 0, 'idle', leader ? azaryahu : undefined);
      s.frames.push((t, time) => { man.rightArm.rotation.x = -(1.6 + 0.11 * sin(5 * t + z)) * smoothstep(time, 1.4, 2); });
    }
    return;
  }
  const approach = id === 'uziyahu_proud_approach';
  const king = approach ? s.actor('king_shlomo', -46, court, 0, -56, 0, 'walk', name, [-56, 0], 6)
    : s.actor('king_shlomo', -78, devir, 0, -95, 0, 'idle', name);
  s.frames.push(t => {
    king.rightArm.rotation.x = -0.41 + 0.04 * sin(4 * t);
    king.rightForearm.rotation.x = -1.15;
  });
  s.hold(king, firepan(s, true, true));
  if (approach) {
    for (const side of sides) for (const x of [-38, -42])
      s.actor('kohen_white', x, court, side * 5, x - 11, side * 2.5, 'walk', undefined, [x - 11, side * 2.5], 6);
    return;
  }
  const leader = s.actor('kohen_gadol_zahav', -83, devir, 0, -78, 0, 'idle', azaryahu);
  s.frames.push((_, time) => { leader.rightArm.rotation.x = -1.15 - 0.42 * smoothstep(time, 0, 1); });
  for (const x of [-85, -88, -91]) for (const side of sides) for (const z of [2, 4.25, 6.5])
    s.actor('kohen_white', x, devir, side * z, -78, 0);
}

function openGoldenDoors(s: Stage) {
  // Swing from the jambs into the recessed doorway, in front of the fixed open leaves.
  const p = new Parts(), width = 4.85 * AMAH, height = 19.85 * AMAH;
  p.box(s.m.gold, [0.105, height, width], [0, height / 2, width / 2]);
  for (const z of [0.12, width - 0.12]) p.box(s.m.gold, [0.17, height, 0.14], [0, height / 2, z]);
  for (let i = 0; i <= 4; i++) {
    const y = 0.15 + i * (height - 0.3) / 4;
    p.box(s.m.gold, [0.18, 0.14, width], [0, y, width / 2]);
    if (i < 4) p.add(s.m.gold, new THREE.TorusGeometry(0.69, 0.046, 8, 32).rotateY(east), 0.055, y + 1.15, width / 2);
  }
  const leaf = p.finish(s, 'Raised gold door panels');
  for (const side of sides) {
    const door = s.put(leaf.clone(), first.house.x1, devir, -side * 4.85);
    door.scale.z = side;
    s.frames.push((_, time) => { door.rotation.y = -side * east * smoothstep(time, 0.5, 6); });
  }
  const light = sunbeams(s, [first.house.x1, devir, 0], 9);
  s.frames.push((_, time) => { light.scale.z = 0.04 + 0.96 * smoothstep(time, 0.5, 6); });
}

function greatPesach(s: Stage, id: string) {
  const name = label('King Chizkiyahu', 'חזקיהו המלך');
  if (id === 'chizkiyahu_open_doors') {
    s.actor('king_shlomo', -44, court, 0, -68, 0, 'speak_joy', name);
    openGoldenDoors(s);
    const cloth = foldedLinen(s);
    cloth.scale.setScalar(0.36);
    for (const side of sides) {
      s.actor('kohen_white', -49, court, side, -64, side, 'walk', undefined, [-64, side], 9);
      for (const z of [3.5, 6]) s.actor('kohen_white', -49, court, side * z, -68, 0, 'daven');
      for (const z of [2.5, 5.5]) {
        const worker = civilian(s, 'civilian_rishon', [-53, court, side * z], -68, side * z);
        const panel = new Parts();
        panel.box(s.m.gold, [0.06, 1.52, 0.88], [0, 0.76, 0]);
        panel.add(s.m.gold, new THREE.TorusGeometry(0.28, 0.025, 8, 24).rotateY(east), 0.035, 1.03);
        s.put(panel.finish(s, 'Gold facing under repair'), -54.25, court, side * z);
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
    for (let i = 0; i < 4; i++) {
      const x = -37 + 3.6 * i;
      const priest = s.actor('kohen_white', x, court, 35, x, 32);
      const levi = s.actor('levi_choir', x, court, 32.8, x, 35);
      const tool = (i % 2 ? cloth : pitcher).clone();
      s.frames.push(t => {
        const stroke = sin(2.4 * t + i);
        priest.rightArm.rotation.x = -0.56;
        priest.rightForearm.rotation.x = -0.96;
        levi.leftArm.rotation.x = -0.97 - 0.17 * stroke;
        levi.leftForearm.rotation.x = -0.95;
        tool.rotation.x = i % 2 ? 0 : 0.75 + 0.54 * stroke;
      });
      s.hold(priest, basin.clone());
      s.hold(levi, tool, 'left');
    }
    sunbeams(s, [-38, 5, 46], 10);
    return;
  }
  if (id === 'chizkiyahu_runners_iyar') {
    s.actor('king_shlomo', 12, court, 0, 21, 0, 'speak_joy', name);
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
        const runner = s.actor('pilgrim_biblical', 17 + i * 4, court, z, 24, z, 'walk',
          side === -1 && !i ? label('Royal Runners', 'הרצים') : undefined, [20 + i * 4, z], 2, undefined, 'civilian_rishon');
        s.frames.push(() => { runner.rightForearm.rotation.x = -1.15; });
        const scroll = letter.clone();
        const receiver = s.hold(runner, scroll);
        if (i === 0) {
          // Follow the two moving palms through the exchange, then stay in the runner's grip.
          s.frames.push((_, time) => {
            const turn = smoothstep(time, 0.3, 1.05);
            runner.root.rotation.y = lerp(-east, east, turn);
            runner.rightArm.rotation.x = -0.85 * (1 - turn);
            sender.getWorldPosition(scroll.position);
            receiver.worldToLocal(scroll.position).multiplyScalar(1 - smoothstep(time, 0, 0.32));
          });
        }
      }
    }
    return;
  }
  s.actor('king_shlomo', -38, court, 0, -30, 0, 'cheer', name);
  musicians(s, true, true);
  for (const side of sides) for (let i = 0; i < 5; i++)
    civilian(s, 'civilian_rishon', [-42 + i * 3.4, court, side * (10 + sin(i))], -34, 0, 'cheer');
  sunbeams(s, [-38, court, 0], 14);
}

// II Melachim 22–23. Workmen receive the silver beside the dressed stones.
function yoshiyahuRepairs(s: Stage) {
  const { wood, bronze, silver } = s.m;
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
  s.put(chest.finish(s, 'Bronze-bound cedar donation chest'), -32.5, court, -12);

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
  s.put(yard.finish(s, 'Trestle scaffold and dressed limestone'), -32.5, court, -16);
  for (const side of sides) {
    const priest = s.actor('kohen_white', -32.5 + side * 1.65, court, -12, -32.5 + side * 4, -12);
    const receiver = civilian(s, 'civilian_rishon', [-32.5 + side * 4, court, -12], -32.5, -12);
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

    const mason = civilian(s, 'civilian_rishon', [-32.5 + side * 5.3, court, -16.25], -32.5 + side * 5.3, -14);
    const tool = new Parts();
    if (side < 0) {
      tool.box(wood, [0.86, 0.035, 0.05], [0.14, 0, 0]);
      for (let i = 0; i < 12; i++) tool.box(bronze, [0.009, 0.004, 0.04], [i * 0.07 - 0.25, 0.018, 0]);
    } else {
      tool.box(wood, [0.035, 0.035, 0.34], [0, 0, 0.09]);
      tool.box(bronze, [0.075, 0.15, 0.075], [0, 0, 0.24]);
    }
    s.hold(mason, tool.finish(s, side < 0 ? 'Graduated rule' : 'Dressing hammer'));
    s.frames.push(t => {
      mason.head.rotation.x = 0.38;
      mason.rightArm.rotation.x = -0.28;
      mason.rightForearm.rotation.x = side < 0 ? -0.58 + 0.06 * sin(t) : -0.98 - 0.56 * sin(4 * t);
    });
  }
}

function yoshiyahuTorah(s: Stage, id: string) {
  const king = label('King Yoshiyahu', 'יאשיהו המלך'), scribe = label('Shaphan the Scribe', 'שפן הסופר');
  const scroll = buildScroll(s, true);
  if (id === 'yoshiyahu_covenant_pillar') {
    s.actor('king_shlomo', -48, court, 6, -32, 6, 'speak_joy', king);
    const p = new Parts();
    p.turn(s.m.wood, [[0, 0], [0.31, 0], [0.29, 0.08], [0.12, 0.17], [0.075, 0.82], [0.23, 0.97], [0, 0.97]]);
    p.box(s.m.wood, [0.73, 0.07, 0.78], [0, 1, 0]);
    const stand = s.put(p.finish(s, 'Covenant reading stand'), -46.5, court, 6, -east);
    scroll.rotation.x = -east;
    scroll.position.set(-0.16, 1.11, 0.2);
    stand.add(scroll);
    for (let i = 0; i < 22; i++) {
      const x = -42 + 4 * Math.floor(i / 6), z = -6 + 4 * (i % 6);
      if (i < 6) s.actor('kohen_white', x, court, z, -48, 6, 'pray_arms_up');
      else {
        const listener = civilian(s, 'civilian_rishon', [x, court, z], -48, 6, 'pray_arms_up');
        if (i < 10) s.elder(listener, 'pilgrim_biblical');
      }
    }
    sunbeams(s, [-46.5, court, 6], 12);
    return;
  }
  const found = id === 'yoshiyahu_scroll_found';
  const shaphan = civilian(s, 'civilian_rishon', found ? [-44, court, -6] : [-39, court, 0],
    found ? -48 : -35, found ? -6 : 0, found ? 'idle' : 'speak_joy', scribe);
  const bearer = found ? s.actor('kohen_gadol_zahav', -48, court, -6, -44, -6, 'idle',
    label('Chilkiah HaKohen Gadol', 'חלקיהו הכהן הגדול')) : shaphan;
  scroll.position.x = -0.02; // Centre the 32 cm roller span across the 28 cm grip.
  scroll.rotation.x = found ? 0 : 0.62;
  scroll.rotation.y = found ? 0 : PI;
  s.hold(bearer, scroll);
  s.frames.push((t, time) => {
    bearer.leftArm.rotation.x = bearer.rightArm.rotation.x = found ? -0.38 - 0.54 * smoothstep(time, 0, 4) : -0.45;
    bearer.leftForearm.rotation.x = bearer.rightForearm.rotation.x = found ? -1.02 : -1.32;
    shaphan.head.rotation.x = 0.25 + 0.045 * sin(t * 2);
  });
  if (found) {
    for (const side of sides) {
      const witness = s.actor('kohen_white', -46, court, -6 + side * 3, -46, -6);
      s.frames.push((_, time) => { witness.head.rotation.x = -0.21 * sin(PI * smoothstep(time, 1, 3)); });
    }
    return;
  }
  const yoshiyahu = s.actor('king_shlomo', -35, court, 0, -39, 0, 'idle', king);
  s.frames.push(t => {
    yoshiyahu.head.rotation.x = 0.36;
    yoshiyahu.leftArm.rotation.x = yoshiyahu.rightArm.rotation.x = -0.53;
    yoshiyahu.leftForearm.rotation.x = yoshiyahu.rightForearm.rotation.x = -2.51;
    yoshiyahu.leftForearm.rotation.z = -(yoshiyahu.rightForearm.rotation.z = 0.26 + 0.04 * sin(t));
  });
  for (let i = -2; i <= 2; i++) {
    const adviser = civilian(s, 'civilian_rishon', [-32 + Math.abs(i), court, 3 * i], -35, 0);
    s.frames.push(() => { adviser.head.rotation.x = 0.23; });
  }
}

function yirmiyahuSermon(s: Stage, id: string) {
  const tribunal = id === 'yirmiyahu_princes_shield', confronted = id === 'yirmiyahu_confronted';
  // The fixed gate ushers stand at the Sha'ar (x = 30, |z| = 4), where the crowd of the gate-sermon scenes gathers.
  if (!tribunal && !confronted) s.replaceFixed('Bayis Rishon', 'usher--1', 'usher-1');
  const x = tribunal ? 19 : confronted ? 18 : 22;
  const prophet = civilian(s, 'civilian_rishon', [x, court, 0], tribunal ? 14 : 36, 0,
    tribunal || confronted ? 'idle' : 'speak_joy', label('Yirmiyahu HaNavi', 'ירמיהו הנביא'));
  s.elder(prophet, 'pilgrim_biblical');
  travelMantle(s, prophet, false);
  if (!tribunal && !confronted) {
    const warning = id === 'yirmiyahu_shiloh_warning';
    s.frames.push(t => {
      if (warning) {
        // Facing east, the left shoulder's local +X points north.
        prophet.leftArm.rotation.set(0, 0, 1.83 + 0.06 * sin(t));
        prophet.leftForearm.rotation.x = -0.12;
        prophet.head.rotation.y = 0.64;
      } else prophet.rightArm.rotation.x = -1.02 + 0.17 * sin(t * 2);
    });
    for (let i = 0; i < (warning ? 12 : 14); i++) {
      const z = warning ? -8 + (i % 6) * 3.2 : -10 + (i % 7) * 10 / 3;
      const pilgrim = warning
        ? civilian(s, 'civilian_rishon', [i < 6 ? 30.5 : 34.5, court, z], x, 0)
        : s.actor('pilgrim_biblical', i < 7 ? 32.5 : 36.5, court, z, x, 0, 'walk', undefined,
          [i < 7 ? 30.5 : 33.5, Math.abs(z) > 3 && Math.abs(z) < 4 ? Math.sign(z) * 2.4 : z], 8, undefined, 'civilian_rishon');
      if (warning && i === 3) pilgrim.root.scale.multiplyScalar(0.78);
      if (warning && i % 4 === 0) s.elder(pilgrim, 'pilgrim_biblical');
      if (!warning) s.frames.push(t => {
        pilgrim.head.rotation.y = Math.atan2(-1, -z / (i < 7 ? 5 : 9)) + east;
        if (i % 3 === 0) {
          pilgrim.rightArm.rotation.x = -1.44 + 0.12 * sin(t + i);
          pilgrim.rightForearm.rotation.x = -0.39;
        }
      });
    }
    return;
  }
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const px = tribunal ? 14 + (i % 4 < 2 ? 0 : 2) : 15 + Math.floor(i / 2) * 2.3;
    // The outermost accusers keep inside the bronze gate leaf (|z| 3.6 at x 21.9).
    const z = side * (tribunal ? 1.5 + 3 * Number(i >= 4) : i < 2 ? 1.7 : i >= 6 ? 3.6 : 4.5);
    const accuser = i % 4 < 2 ? s.actor('kohen_white', px, court, z, x, 0)
      : civilian(s, 'civilian_rishon', [px, court, z], x, 0);
    if (i % 4 >= 2) s.elder(accuser, 'pilgrim_biblical');
    s.frames.push(t => {
      accuser.rightArm.rotation.x = -1.26 + 0.21 * sin(t * 3 + i);
      accuser.rightForearm.rotation.x = -0.35;
    });
  }
  if (!tribunal) return;
  // Advance from the eastern bench around the prophet to face the western accusers.
  const achikam = s.actor('pilgrim_biblical', 20.6, court, -2.6, 15, 0, 'walk',
    label('Achikam ben Shaphan', 'אחיקם בן שפן'), [17.6, -2.5], 3, undefined, 'civilian_rishon');
  s.frames.push((_, time) => {
    achikam.rightArm.rotation.x = -1.42 * smoothstep(time, 1, 3);
    achikam.rightForearm.rotation.x = -0.48;
  });
  const cloak = new Parts(), blue = s.surface(0x193e83);
  cloak.add(blue, new THREE.SphereGeometry(1, 20, 12).scale(0.26, 0.09, 0.18), 0, 0.49);
  cloak.add(blue, new THREE.SphereGeometry(1, 20, 14).scale(0.26, 0.57, 0.1), 0, 0.02, -0.14);
  cloak.add(s.surface(0xe3cca1), new THREE.SphereGeometry(1, 20, 14).scale(0.225, 0.51, 0.1), 0, 0.04, -0.157);
  achikam.torso.add(cloak.finish(s, 'Royal blue-bordered cloak'));
  for (let i = -2; i <= 2; i++) {
    const advances = i === 1 || i === -2;
    const prince = s.actor('pilgrim_biblical', 22.4, court, [-3.6, -1.8, 0.25, 1.8, 3.6][i + 2]!, 15, 0, advances ? 'walk' : 'idle',
      undefined, advances ? [17.6, i === 1 ? 1.8 : -5] : undefined, 5, undefined, 'civilian_rishon');
    if (i % 2) s.elder(prince, 'pilgrim_biblical');
    s.frames.push(t => {
      prince.leftArm.rotation.x = prince.rightArm.rotation.x = -1.1 + 0.07 * sin(t + i);
      prince.leftArm.rotation.z = 0.72;
      prince.rightArm.rotation.z = -0.72;
      prince.leftForearm.rotation.x = prince.rightForearm.rotation.x = -0.68;
    });
  }
}

// The journey is represented exclusively by light. Site positions are in amos,
// while the radii and shaft heights passed to the effects are in metres.
function shechinahJourney(s: Stage, id: string) {
  const inside = id === 'shechinah_keruv_threshold', altar = id === 'shechinah_altar_court';
  const gate = id === 'shechinah_east_gate_wall';
  const start: XYZ = inside ? [-108, 5.5, 0] : altar ? [-52, 8, 0] : gate ? [34, 16, 0] : [140, 26, 0];
  const end: XYZ = inside ? [-76, 6.5, 0] : altar ? [-13, 14, 0] : start;
  const height = inside ? 11 : altar ? 30 : gate ? 42 : 65;
  const radius = height * 0.15;
  const core = buildCloudGlow(s, start, [radius, radius, radius], 0xffe491, 0.26);
  const veil = buildCloudGlow(s, start, [radius * 1.9, radius * 0.86, radius * 1.6], 0xffb54b, 0.13);
  const shaft = sunbeams(s, [start[0], inside ? devir : court, 0], height, true, 'widen');
  s.frames.push((t, time) => {
    const u = smoothstep(time, 0, 9);
    core.position.set(lerp(start[0], end[0], u) * AMAH, lerp(start[1], end[1], u) * AMAH, 0);
    veil.position.copy(core.position);
    veil.scale.setScalar(1 + 0.07 * sin(t * 0.78));
    shaft.position.x = core.position.x;
  });
  for (const side of sides) {
    if (inside) {
      const witness = s.actor('kohen_white', -82, devir, side * 5.5, -86, 0);
      s.frames.push(t => {
        witness.torso.rotation.x = 0.64 + 0.04 * sin(t);
        witness.head.rotation.x = 0.34;
      });
    }
    if (altar) for (let i = 0; i < 4; i++) {
      const x = -38 + i * 3.3, z = side * (5 + (i % 2) * 5);
      const witness = i % 2 ? civilian(s, 'civilian_rishon', [x, court, z], -13, 0, 'pray_arms_up')
        : s.actor('kohen_white', x, court, z, -13, 0, 'pray_arms_up');
      if (i % 2) s.elder(witness, 'pilgrim_biblical');
      s.frames.push(() => {
        witness.root.rotation.y = Math.atan2(core.position.x - x * AMAH, -z * AMAH);
        witness.head.rotation.x = -0.42;
      });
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
  return s.host.spawnActor('pilgrim_biblical', x, z, toX, 0, pose,
    { fixedY: sand, dress: 'civilian_mishkan', elder: true, label: name });
}

function eldadScenes(s: Stage, id: string) {
  const prophecy = id === 'eldad_cloud_prophecy';
  if (prophecy || id === 'eldad_seventy_gather') {
    civilian(s, 'civilian_mishkan', [-88, sand, 0], -74, 0, prophecy ? 'idle' : 'speak_joy', moshe);
    const shafts = prophecy ? s.instances(s.own(new THREE.CylinderGeometry(0.08, 0.36, 3, 12, 1, true)),
      s.glow(0xffda83, 0.1), 18) : null;
    if (shafts) {
      s.put(shafts, -88, sand, 0);
      const cloud = buildCloudGlow(s, [-90, sand, 0], [3, 2.6, 4.5], 0xffedbd, 0.16);
      sunbeams(s, [-90, sand, 0], 18, true, 'widen');
      s.frames.push((_, time) => {
        cloud.position.y = sand * AMAH + lerp(15, 5, smoothstep(time, 0, 4));
        shafts.material.opacity = 0.1 * smoothstep(time, 2, 5);
      });
    }
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < 18; i++) {
      const angle = lerp(-1.1, 1.1, i / 17);
      const radius = 12.5 - 0.6 * (i % 2);
      // The elder at (-76.72, 3.78) stood against the east wash-stand; he stands further south at z 5.6.
      const dx = radius * cos(angle), z = i === 11 ? 5.6 : radius * sin(angle);
      mishkanElder(s, -88 + dx, z, -88, prophecy ? (i % 3 ? 'pray_arms_up' : 'speak_joy') : 'idle');
      shafts?.setMatrixAt(i, matrix.makeTranslation(dx * AMAH, 3.5, z * AMAH));
    }
    return;
  }
  const report = id === 'eldad_camp_report';
  civilian(s, 'civilian_mishkan', [-34, sand, 0], -31, -2, report ? 'idle' : 'speak_joy', moshe);
  const leader = civilian(s, 'civilian_mishkan', [report ? -32.5 : -31, sand, report ? -2.5 : -2],
    -34, 0, report ? 'speak_joy' : 'idle', yehoshua);
  if (report) {
    const runner = s.actor('child_shmuel', -28, sand, 1.5, -34, 0, 'speak_joy');
    s.frames.push(t => { runner.torso.rotation.x = 0.28 + 0.045 * sin(6 * t); });
    mishkanElder(s, -16, -9, -34, 'pray_arms_up', label('Eldad', 'אלדד'));
    mishkanElder(s, -16, -6.5, -34, 'pray_arms_up', label('Meidad', 'מידד'));
  } else {
    s.frames.push((_, time) => { leader.torso.rotation.x = 0.24 * smoothstep(time, 0, 2); });
    for (const side of sides) for (let i = 0; i < 4; i++) {
      // The northern elder at (-28, -8) is moved to (-27.75, -5.8), clear of the usher.
      const [ex, z] = side < 0 && i === 3 ? [-27.75, -5.8] : [-28, side * (2 + i * 2)];
      if (i % 2) mishkanElder(s, ex, z, -34);
      else civilian(s, 'civilian_mishkan', [-24, sand, z], -34, 0);
    }
  }
}

function waitingCamp(s: Stage) {
  const p = new Parts();
  const pack = s.surface(0x9d673c), cord = s.surface(0xe2c593);
  for (const side of sides) for (let i = 0; i < 8; i++) {
    const x = -33 + 2.2 * i, z = side * (5 + i % 3 * 2.5);
    if (i % 4 === 0) mishkanElder(s, x, z, -36);
    else if (i % 4 === 1) civilian(s, 'civilian_mishkan', [x, sand, z], -36, 0);
    else s.actor(i % 4 === 2 ? 'woman_shiloh' : 'child_shmuel', x, sand, z, -36, 0);
    if (i % 4 !== 1) continue;
    const cx = (x + 33) * AMAH, cz = side * 3 * AMAH;
    for (const d of sides) {
      p.add(s.m.wood, new THREE.CylinderGeometry(0.034, 0.034, 1.9, 10).rotateZ(east), cx, 0.035, cz + d * 0.055);
      p.box(cord, [0.045, 0.08, 0.19], [cx + d * 0.56, 0.04, cz]);
      p.box(cord, [0.038, 0.38, 0.35], [cx + d * 0.17, 0.19, cz + side * 0.38]);
    }
    p.box(pack, [0.57, 0.36, 0.33], [cx, 0.18, cz + side * 0.38]);
    p.add(pack, new THREE.CylinderGeometry(0.095, 0.095, 0.61, 14).rotateZ(east), cx, 0.45, cz + side * 0.38);
  }
  s.put(p.finish(s, 'Bound travel poles and lowered packs'), -33, sand, 0);
}

function miriamScenes(s: Stage, id: string) {
  if (id === 'miriam_seven_days') return waitingCamp(s);
  if (id === 'miriam_keil_na') {
    civilian(s, 'civilian_mishkan', [-88, sand, -0.5], -94, 0, 'pray_arms_up', moshe);
    const brother = s.actor('kohen_gadol_zahav', -86, sand, 1.6, -88, -0.5, 'speak_joy', aharon);
    s.frames.push((_, time) => { brother.root.rotation.y = lerp(0.55, Math.atan2(-2, -2.1), smoothstep(time, 0, 1.5)); });
    const sister = s.actor('woman_shiloh', -84, sand, 5, -88, 0, 'idle', miriam);
    dyeCloth(s, sister, [[0xe4dac5, 0xfffaf1], [0x284369, 0xd8d0be]]);
    sunbeams(s, [-88, sand, 0], 12);
    return;
  }
  const pillar = id === 'miriam_pillar_cloud';
  civilian(s, 'civilian_mishkan', [pillar ? -86 : -88, sand, 0], -94, 0, 'idle', moshe);
  for (const side of sides) {
    const sibling = s.actor(side < 0 ? 'kohen_gadol_zahav' : 'woman_shiloh', -88, sand, side * 2.8,
      -93.5, 0, pillar ? 'walk' : 'idle', side < 0 ? aharon : miriam, pillar ? [-89.5, side * 2] : undefined, 2);
    if (pillar) s.frames.push((_, time) => { sibling.torso.rotation.x = 0.28 * smoothstep(time, 2, 3.4); });
  }
  if (pillar) {
    sunbeams(s, [-93.5, sand, 0], 16, true, 'warning');
    for (const y of [5, 14, 23]) buildCloudGlow(s, [-93.5, y, 0], [1.35, 3.8, 1.35], 0xfff6dc, 0.19);
  }
}

function daughters(s: Stage, id: string) {
  if (id === 'tzelofchad_before_hashem') {
    civilian(s, 'civilian_mishkan', [-89, sand, 0], -94, 0, 'daven', moshe);
    sunbeams(s, [-90, sand, 0], 14);
    buildCloudGlow(s, [-92, 6, 0], [2, 3, 2.7]);
    return;
  }
  const plea = id === 'tzelofchad_plea', law = id === 'tzelofchad_eternal_law';
  const teacher = civilian(s, 'civilian_mishkan', [-36, sand, 0], -29, 0, law ? 'speak_joy' : 'idle', moshe);
  if (law) s.hold(teacher, buildScroll(s, true));
  const listeners = [teacher, s.actor('kohen_gadol_zahav', -36, sand, -3.2, -29, 0, 'idle', elazar)];
  for (const side of sides) for (let i = 0; i < 4; i++) {
    // Keep the listeners off the east-gate ushers at (-37.1, +-5.1).
    listeners.push(mishkanElder(s, -38 + i, side * [3.6, 7.2, 8.1, 9][i]!, -29));
  }
  if (plea) s.frames.push(t => {
    listeners.forEach((rig, i) => { rig.head.rotation.z = 0.09 * sin(i + t * 0.7); });
  });
  const dyes = [0x394e72, 0xa35a41, 0xbe914c, 0x778462, 0xeadcbd];
  dyes.forEach((dye, i) => {
    const sister = s.actor('woman_shiloh', plea ? -29.5 : -29, sand, (i - 2) * (plea || law ? 1.6 : 2),
      -36, 0, law ? 'cheer' : plea && i === 2 ? 'speak_joy' : 'idle',
      i === 2 ? label('Daughters of Tzelofchad', 'בנות צלפחד') : undefined);
    dyeCloth(s, sister, [[0x284369, dye], [0xe4dac5, new THREE.Color(dye).lerp(new THREE.Color(0xfff4db), 0.4).getHex()]]);
  });
}

function shilohStand(s: Stage, lots: boolean) {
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
    // Six winding divisions separate the seven portions on the survey sheet.
    for (let i = 0; i < 6; i++) {
      const points = Array.from({ length: 7 }, (_, j) =>
        new THREE.Vector3((j - 3) * 0.1, 0.892, (i - 2.5) * 0.16 + 0.043 * sin(4 * i + 2 * j)));
      p.add(ink, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, 0.004, 5));
    }
  }
  s.put(p.finish(s, lots ? 'Twin bronze-banded kalpiyos and lots' : 'Survey map and reed styluses'),
    lots ? -84.2 : -72, sand, 0);
}

function shilohLots(s: Stage, id: string) {
  const erect = id === 'yehoshua_erects_shiloh', survey = id === 'yehoshua_survey_scrolls';
  const lots = id === 'yehoshua_urim_lots';
  const x = erect ? -74 : survey ? -74.5 : lots ? -86 : -78;
  const offset = erect || survey ? 0 : lots ? 1.6 : 1.5;
  const leader = civilian(s, 'civilian_shiloh', [x, sand, -offset], x + 6, -offset, lots ? 'idle' : 'speak_joy', yehoshua);
  dyeCloth(s, leader, [[0x6b2248, 0x234aa1], [0x1f568c, 0x315ab0]]);
  if (erect) {
    for (const side of sides) for (let i = 0; i < 7; i++) {
      civilian(s, 'civilian_shiloh', [-66 + i % 2 * 2, sand, side * (1 + i * 1.5)], x, 0);
    }
    return;
  }
  if (survey || lots) shilohStand(s, lots);
  if (survey) {
    for (let i = -3; i <= 3; i++) {
      civilian(s, 'civilian_shiloh', [-68 - Math.abs(i) * 0.65, sand, i * 2], -72, 0, i === 0 ? 'speak_joy' : 'idle');
    }
    return;
  }
  const priest = s.actor('kohen_gadol_zahav', x, sand, offset, x + 6, offset, lots ? 'idle' : 'speak_joy', elazar);
  if (lots) {
    const glow = buildCloudGlow(s, [0, 0, 0], [0.17, 0.17, 0.09], 0xffc451, 0.17);
    priest.torso.add(glow);
    glow.position.set(0, 1.255 - 0.82, 0.19);
    // The prince nearest the Kiyor (z = +2.67) steps aside so he does not touch the basin.
    for (let i = -3; i <= 3; i++) shilohPrince(s, i === 1 ? -76.55 : -78, i === 1 ? 2.65 : i * 8 / 3, 'idle');
    return;
  }

  sunbeams(s, [-76, sand, 0], 16);
  const p = new Parts();
  p.add(s.surface(0xf3d7a3), new THREE.CylinderGeometry(0.045, 0.045, 0.38, 16).rotateZ(east));
  const ribbon = s.surface(0x8c4129);
  for (const side of sides) p.add(ribbon,
    new THREE.CylinderGeometry(0.049, 0.049, 0.026, 16).rotateZ(east), side * 0.065);
  const deed = p.finish(s, 'Tied inheritance scroll');
  // Five princes already hold their portions. The last two step up together.
  for (let i = -3; i <= 3; i++) {
    const prince = shilohPrince(s, i === 0 ? -67 : -72, i * 8 / 3, 'cheer');
    if (Math.abs(i) !== 1) {
      s.hold(prince, deed.clone());
      continue;
    }
    const giver = i < 0 ? leader : priest;
    s.frames.push((_, time) => {
      const approach = smoothstep(time, 0, 3);
      prince.root.position.set(lerp(-72, -76.1, approach) * AMAH, sand * AMAH, i * lerp(8 / 3, offset, approach) * AMAH);
      prince.root.rotation.y = -east;
      prince.leftLeg.rotation.x = 0.34 * sin(time * 2 * PI) * (1 - smoothstep(time, 2.6, 3));
      prince.rightLeg.rotation.x = -prince.leftLeg.rotation.x;
      const lift = smoothstep(time, 3.2, 4.6);
      prince.torso.position.y = lerp(0.82, prince.torso.position.y, lift);
      prince.leftArm.rotation.z *= lift;
      prince.leftArm.rotation.x = lerp(-0.52, prince.leftArm.rotation.x, lift);
      prince.leftForearm.rotation.x = lerp(-1.05, prince.leftForearm.rotation.x, lift);
      giver.rightArm.rotation.x = -0.52;
      giver.rightForearm.rotation.x = -1.05;
    });
    // Resolve both grips after posing, then change parents at palm contact.
    const scroll = deed.clone();
    const offered = s.hold(giver, scroll);
    const received = s.hold(prince, scroll, 'left');
    s.frames.push((_, time) => {
      const grip = time < 3.1 ? offered : received;
      if (scroll.parent !== grip) grip.add(scroll);
    });
  }
}

function shilohPrince(s: Stage, x: number, z: number, pose: Pose) {
  return s.host.spawnActor('pilgrim_biblical', x, z, -83, 0, pose, { fixedY: sand, dress: 'civilian_shiloh', elder: true });
}

// ── David brings the Aron to Jerusalem (Shmuel II 6:12–19 · Divrei HaYamim I 15:25–29 · Sotah 35a) ──

/** The Aron on its two gilded Badim under a Techeiles travelling cover (Bamidbar 4:6), with golden corner gleams. */
function buildDavidAronProp(s: Stage) {
  const p = new Parts();
  const blue = s.surface(0x234b99);
  const hem = s.surface(0x17366d);
  p.box(blue, [1.22, 0.79, 0.74], [0, 0.32, 0]);
  p.box(s.m.gold, [1.25, 0.03, 0.77], [0, 0.72, 0]);
  for (const sign of sides) {
    const z = sign * 0.395;
    p.add(s.m.gold, new THREE.CylinderGeometry(0.036, 0.036, 3.02, 16).rotateZ(east), 0, 0, z);
    p.box(hem, [1.25, 0.045, 0.024], [0, -0.08, z]);
    for (let i = -4; i <= 4; i++) p.add(blue, new THREE.CylinderGeometry(0.026, 0.058, 0.79, 10), i * 0.14, 0.32, sign * 0.365);
    for (const end of sides) p.add(s.m.gold, new THREE.SphereGeometry(0.058, 12, 8), end * 0.61, 0.72, sign * 0.37);
  }
  const ark = p.finish(s, 'Techeiles-covered Aron on gilded Badim');
  const gleamMat = s.glow(0xffd36a, 0.5);
  const gleamGeo = s.own(new THREE.SphereGeometry(0.17, 10, 8));
  const gleams: THREE.Mesh[] = [];
  for (const sign of sides) for (const end of sides) {
    const gleam = new THREE.Mesh(gleamGeo, gleamMat);
    gleam.position.set(end * 0.61, 0.74, sign * 0.37);
    ark.add(gleam);
    gleams.push(gleam);
  }
  s.frames.push(t => gleams.forEach((gleam, i) => gleam.scale.setScalar(0.85 + 0.25 * sin(3.2 * t + i * 1.7))));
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
  const bearers = sides.flatMap(sign => [-2.2, 2.2].map(dx => {
    const x = from + dx;
    const rig = s.actor('levi_choir', x, floor, sign * 1.2, lookX, sign * 1.2, travel ? 'walk' : 'idle',
      sign < 0 && dx < 0 ? label('Levi’im Bearers', 'נושאי הארון') : undefined, travel ? [x + travel, sign * 1.2] : undefined, duration);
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
        rig.torso.position.y = 0.82 - 0.3 * lowered;
        for (const leg of [rig.leftLeg, rig.rightLeg]) {
          leg.position.y = 0.82 - 0.3 * lowered;
          leg.rotation.x = -Math.acos((0.82 - 0.3 * lowered) / 0.82);
        }
      }
      x += rig.root.position.x / 4;
      torso += rig.torso.position.y / 4;
    }
    ark.position.x = x;
    ark.position.y = ground + 0.62 + (dip > 0 ? 0.82 - 0.3 * dip : torso);
  });
  return bearers.map(b => b.rig);
}

/** A white linen ephod over the simple tunic: front and back panels, shoulder straps and a linen girdle (Shmuel II 6:14). */
function linenEphod(s: Stage, man: DetailedHumanRig) {
  const p = new Parts();
  const linen = s.surface(0xfbf7ec);
  const band = s.surface(0xe6dcc3);
  for (const side of sides) {
    p.box(linen, [0.34, 0.62, 0.03], [0, 0.2, side * 0.125]);
    p.box(linen, [0.07, 0.03, 0.27], [side * 0.11, 0.55, 0]);
    p.add(s.m.gold, new THREE.SphereGeometry(0.03, 10, 8), side * 0.11, 0.575, 0);
  }
  p.box(band, [0.36, 0.07, 0.29], [0, -0.04, 0]);
  p.box(band, [0.37, 0.05, 0.034], [0, 0.0, 0.125]);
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

/** Six Levi'im with trumpets, harps and cymbals, placed where the scene needs them and facing (lookX, lookZ). */
function davidBand(s: Stage, spots: readonly (readonly [number, number])[], look: readonly [number, number],
  travel = 0, duration = 10) {
  const { trumpet, cymbal, kinnor } = musicProps(s, true, true);
  spots.forEach(([x, z], i) => {
    const walkTo = travel ? [x + travel, z] as const : undefined;
    const kind = i % 3;
    if (kind === 0) {
      raiseTrumpet(s, s.actor('kohen_white', x, court, z, look[0], look[1], 'blow_trumpet', undefined, walkTo, duration), trumpet);
    } else if (kind === 1) {
      s.actor('levi_choir', x, court, z, look[0], look[1], 'play_harp', undefined, walkTo, duration).handHold.add(kinnor.clone());
    } else {
      clashCymbals(s, s.actor('levi_choir', x, court, z, look[0], look[1], 'walk', undefined, walkTo, duration), cymbal, i * 0.4);
    }
  });
}

function judeans(s: Stage, spots: readonly (readonly [number, number])[], look: readonly [number, number], pose: Pose = 'cheer') {
  return spots.map(([x, z]) => civilian(s, 'civilian_rishon', [x, court, z], look[0], look[1], pose));
}

function davidAronJerusalem(s: Stage, id: string) {
  const king = () => label('King David', 'דוד המלך');
  if (id === 'david_levite_shoulders') {
    buildSummit(s, 18, false);
    const ark = s.put(buildDavidAronProp(s), 24, court, 0);
    carryDavidAron(s, ark, court, { from: 24, travel: -8, duration: 13 });
    davidBand(s, [[22.5, -3.4], [24.5, -5.4], [26, -7.4], [22.5, 3.4], [24.5, 5.4], [26, 7.4]], [8, 0], -8, 13);
    return;
  }
  if (id === 'david_six_paces') {
    s.replaceFixed('Bayis Rishon', 'silver-1');
    buildSummit(s, 12, false);
    const ark = s.put(buildDavidAronProp(s), 10, court, 0);
    carryDavidAron(s, ark, court, { from: 10, travel: 0, duration: 0 });
    altarFire(s, 15, 7.5);
    for (const x of [13.1, 16.9]) {
      const offering = s.actor('kohen_white', x, court, 7.5, 15, 7.5, 'idle');
      if (x < 15) s.hold(offering, firepan(s, true, true));
      s.frames.push(t => {
        offering.rightArm.rotation.x = -1.0 + 0.06 * sin(2 * t);
        offering.rightForearm.rotation.x = -0.75;
        if (x > 15) { offering.leftArm.rotation.x = -1.25; offering.leftForearm.rotation.x = -0.6; }
      });
    }
    davidBand(s, [[4, -7.5], [4, -4.5], [4, -1.5], [4, 1.5], [4, 4.5], [4, 7.5]], [10, 0]);
    judeans(s, [[8, -10], [11, -12], [14, -10.5], [17, -9], [9, 11.5], [12, 13], [19, 11], [20, 4]], [10, 0]);
    return;
  }
  if (id === 'david_linen_dance') {
    buildSummit(s, 5, false);
    const ark = s.put(buildDavidAronProp(s), 8, court, 0);
    carryDavidAron(s, ark, court, { from: 8, travel: 0, duration: 0 });
    const dancer = civilian(s, 'civilian_rishon', [2, court, 0], 8, 0, 'cheer', king());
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
  buildSummit(s, -10, false);
  s.put(buildZionTent(s), -18, court, 0);
  const ark = s.put(buildDavidAronProp(s), -14, court, 0);
  carryDavidAron(s, ark, court, { from: -14, travel: -4, duration: 6, setDown: { start: 7, end: 9 } });
  const blessing = civilian(s, 'civilian_rishon', [-9, court, 0], 0, 0, 'bless', king());
  linenEphod(s, blessing);
  for (const side of sides) s.put(buildFestivalBasket(s), -6, court, side * 3.5, side * 0.6);
  judeans(s, [[-4, -9], [-1, -11], [-5.5, -6.5], [1, -7], [-4, -1.5], [-3.5, 1.5], [-5.5, 6.5], [1, 7], [-4, 9], [-1, 11]], [-9, 0], 'cheer');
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
  p.box(crimson, [0.05, 0.5, 4.6], [-2.56, 2.7, 0]);
  p.box(s.m.gold, [0.07, 0.05, 4.6], [-2.6, 2.44, 0]);
  // The eastern entrance is hung open: curtains gathered to the front posts with golden tiebacks.
  for (const side of sides) {
    p.box(crimson, [0.07, 2.5, 0.8], [2.46, 1.5, side * 1.9]);
    p.add(s.m.gold, new THREE.TorusGeometry(0.34, 0.03, 8, 20).rotateY(east), 2.5, 1.3, side * 1.9);
    p.add(s.m.gold, new THREE.SphereGeometry(0.07, 10, 8), 2.5, 1.3, side * 1.55);
  }
  // Two cedar trestles take the poles of the Aron: it rests 1.14 m above the floor.
  for (const x of [-1.4, 1.4]) {
    p.box(cedar, [0.14, 0.1, 1.0], [x, 1.05, 0]);
    for (const side of sides) p.box(cedar, [0.11, 1.0, 0.11], [x, 0.5, side * 0.47]);
  }
  return p.finish(s, 'Tent of David on Zion');
}

function buildFestivalBasket(s: Stage) {
  const p = new Parts();
  const wicker = s.surface(0xa8773b);
  const bread = s.surface(0xd89339);
  const dates = s.surface(0x5a331f);
  const raisin = s.surface(0x4b2a46);
  p.turn(wicker, [[0, 0], [0.24, 0], [0.4, 0.28], [0.43, 0.32], [0.39, 0.32], [0.32, 0.12], [0, 0.05]]);
  for (let i = 0; i < 3; i++) p.add(bread, new THREE.SphereGeometry(1, 14, 8).scale(0.15, 0.065, 0.15), 0.18 * cos(i * 2.1), 0.27, 0.18 * sin(i * 2.1));
  for (let i = 0; i < 3; i++) p.box(dates, [0.16, 0.07, 0.11], [0.2 * cos(i * 2.1 + 1), 0.3, 0.2 * sin(i * 2.1 + 1)], i);
  for (let i = 0; i < 3; i++) p.add(raisin, new THREE.CylinderGeometry(0.09, 0.095, 0.07, 12), 0.06 * cos(i * 2.1 + 2), 0.35, 0.06 * sin(i * 2.1 + 2));
  p.add(bread, new THREE.SphereGeometry(1, 14, 8).scale(0.16, 0.07, 0.16), 0, 0.4, 0);
  return p.finish(s, 'Basket of loaves, date-cakes and raisin-cakes');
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
  p.turn(bronze, [[0, 0], [0.04, 0], [0.045, 0.03], [0.03, 0.06], [0.04, 0.075], [0, 0.075]], 1.22, 1, -0.25);
  const desk = p.finish(s, 'Carved cedar scribe desk');
  const holder = new THREE.Group();
  holder.position.set(-0.9, 1.16, -0.05);
  holder.rotation.x = 0.3;
  const master = buildScroll(s, true);
  master.rotation.x = -east;
  master.position.set(-0.16, 0.017, 0.2);
  holder.add(master);
  desk.add(holder);
  const fresh = buildScroll(s);
  fresh.rotation.x = -east;
  fresh.position.set(0.7 - 0.16, 1.01, 0.2);
  desk.add(fresh);
  // Two lines of fresh ink spread across the new scroll as the scribes copy.
  const ink = s.surface(0x1d1a17), line = s.own(new THREE.BoxGeometry(0.2, 0.002, 0.011).translate(0.1, 0, 0));
  const lines = [0.16, 0.04].map((z, i) => {
    const mark = new THREE.Mesh(line, ink);
    mark.position.set(0.7 - 0.1, 1.054, z);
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
  scroll.position.x = -0.02;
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
  const sage = (x: number, z: number, lx: number, lz: number, phase: number) => {
    const rig = civilian(s, 'civilian_rishon', [x, court, z], lx, lz);
    if (phase % 2 === 0) s.elder(rig, 'pilgrim_biblical');
    glanceDown(s, rig, phase);
    return rig;
  };
  if (id === 'melech_copying_scroll') {
    s.put(melechDesk(s), 8, court, 18);
    // Desk-local +x/+z map to world +x/+z (yaw 0): the south side reads upright.
    const king = s.actor('king_shlomo', 6.1, court, 19.3, 6.1, 17, 'idle', melech);
    s.frames.push(t => {
      king.leftArm.rotation.x = king.rightArm.rotation.x = -0.35;
      king.leftForearm.rotation.x = king.rightForearm.rotation.x = -0.85;
      king.head.rotation.x = 0.34 + 0.03 * sin(t * 0.9);
    });
    [9.0, 9.9].forEach((x, i) => {
      const scribe = civilian(s, 'civilian_rishon', [x, court, 19.3], x, 17, 'idle', soferLabel);
      const quill = new Parts();
      quill.add(s.m.wood, new THREE.CylinderGeometry(0.006, 0.003, 0.22, 6).rotateX(-0.5));
      quill.add(s.surface(0xf1ead7), new THREE.BoxGeometry(0.02, 0.1, 0.004), 0, 0.12, -0.06);
      s.hold(scribe, quill.finish(s, 'Reed quill'));
      s.frames.push(t => {
        scribe.rightArm.rotation.x = -0.5;
        scribe.rightForearm.rotation.x = -0.95 + 0.07 * sin(5 * t + i * 2.1);
        scribe.leftArm.rotation.x = -0.4;
        scribe.leftForearm.rotation.x = -0.9;
        scribe.head.rotation.x = 0.42;
      });
    });
    for (const x of [5.5, 6.8]) {
      const guard = s.actor('kohen_white', x, court, 16.7, 6.1, 18);
      glanceDown(s, guard, x, 0.1);
    }
    sunbeams(s, [8, court, 18], 9);
    return;
  }
  if (id === 'melech_arm_torah') {
    const king = s.actor('king_shlomo', 8, court, 18, 40, 18, 'idle', melech);
    const priest = s.actor('kohen_white', 8, court, 16.8, 8, 18, 'idle', seniorKohen);
    const out = Math.sign(king.leftArm.position.x) || 1;
    const mini = miniTorahCase(s);
    const armCase = mini.clone();
    armCase.position.set(out * 0.075, -0.15, 0);
    const radiance = s.glow(0xffd36b, 0.3);
    armCase.add(new THREE.Mesh(s.own(new THREE.SphereGeometry(0.17, 12, 8)), radiance));
    const cord = s.surface(0xa61f1b), bandGeo = s.own(new THREE.TorusGeometry(0.058, 0.007, 6, 20).rotateX(PI / 2));
    const bands = [-0.09, -0.21].map(y => {
      const band = new THREE.Mesh(bandGeo, cord);
      band.position.y = y;
      return band;
    });
    king.leftArm.add(armCase, ...bands);
    const handCase = mini.clone();
    handCase.rotation.z = 1.2;
    s.hold(priest, handCase);
    s.frames.push((t, time) => {
      const fastened = time >= 3.4;
      handCase.visible = !fastened;
      armCase.visible = bands[0].visible = bands[1].visible = fastened;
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
    [[11, 15.8], [11.8, 17.3], [11.8, 19], [11, 20.5]].forEach(([x, z], i) => {
      if (i % 2) glanceDown(s, s.actor('kohen_white', x, court, z, 8, 18), i, 0.1);
      else sage(x, z, 8, 18, i);
    });
    sunbeams(s, [8, court, 18], 9);
    return;
  }
  if (id === 'melech_humble_reading') {
    const king = s.actor('king_shlomo', -24, court, 18, -60, 18, 'idle', melech);
    kingReads(s, king);
    for (const x of [-26.4, -21.6]) {
      const guard = civilian(s, 'civilian_rishon', [x, court, 24], -60, 24, 'hold_spear');
      s.elder(guard, 'pilgrim_biblical');
    }
    sunbeams(s, [-24, court, 18], 10);
    return;
  }
  // melech_royal_pillar
  s.put(melechPillar(s), 14, court, 14);
  const [kx0, kz0] = [14 - 0.4 / AMAH, 14 + 0.2 / AMAH];
  const king = s.actor('king_shlomo', kx0, court + 0.4 / AMAH, kz0, kx0, 40, 'idle', melech);
  kingReads(s, king, 0.02);
  for (let i = 0; i < 8; i++) {
    const a = PI * (0.3 + 0.5 * i / 7);
    sage(kx0 + 5.5 * cos(a), kz0 + 5.5 * sin(a), kx0, kz0, i);
  }
  sunbeams(s, [14, court, 14], 10);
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
  p.add(s.m.gold, new THREE.SphereGeometry(0.03, 8, 6), -0.78, 0.92, 0);
  p.add(reed, new THREE.CylinderGeometry(0.014, 0.014, 1.9, 8).rotateZ(east), -0.2, 0.92, 0.43);
  for (let i = 0; i <= 4; i++) p.add(ink, new THREE.CylinderGeometry(0.017, 0.017, 0.012, 8).rotateZ(east), -1.15 + i * 0.48, 0.92, 0.43);
  const table = p.finish(s, 'Prophetic survey table');
  [[0.62, false], [0.92, true]].forEach(([x, turned]) => {
    const scroll = buildScroll(s, turned as boolean);
    scroll.rotation.x = -east;
    scroll.position.set(x as number, 0.915, 0.3);
    table.add(scroll);
  });
  return table;
}

/** Narrow cedar table the King and the prince share, its long edge running north to south. */
function handoffTable(s: Stage) {
  const p = new Parts();
  const cedar = s.surface(0x8a5a35);
  p.box(cedar, [0.7, 0.07, 1.7], [0, 0.865, 0]);
  for (const sx of sides) for (const sz of sides) p.box(cedar, [0.09, 0.83, 0.09], [sx * 0.28, 0.415, sz * 0.74]);
  for (const sx of sides) p.box(s.m.gold, [0.012, 0.012, 1.68], [sx * 0.34, 0.903, 0]);
  return p.finish(s, 'Cedar table of the king');
}

/** The scroll of the plan of the Beis HaMikdash: parchment, crimson cord and a gold seal. */
function blueprintScroll(s: Stage) {
  const p = new Parts();
  const parchment = s.surface(0xf6e3b5), cord = s.surface(0x8a1e24);
  p.add(parchment, new THREE.CylinderGeometry(0.05, 0.05, 0.38, 14), 0, 0.08, 0);
  for (const y of [-0.12, 0.28]) p.add(s.m.gold, new THREE.CylinderGeometry(0.062, 0.062, 0.025, 14), 0, y, 0);
  p.add(cord, new THREE.TorusGeometry(0.053, 0.008, 6, 16).rotateX(east), 0, 0.08, 0);
  p.add(s.m.gold, new THREE.CylinderGeometry(0.04, 0.04, 0.014, 14).rotateX(east), 0, 0.08, 0.056);
  return p.finish(s, 'Gold-sealed blueprint scroll');
}

/**
 * The golden vision of the House: edge rods of the Ulam, Heichal, Devir and Mizbeach plus Yachin and Boaz.
 * Additive gold rods (no shaders); the frame scales upward from the court datum while short footings
 * keep every corner post tied to the sloping rock beneath it.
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
  wireBox(-24, -18, -10, 10, 30);
  wireBox(-44, -24, -10, 10, 30, true);
  wireBox(-56, -44, -10, 10, 20);
  wireBox(-10, -2, -4, 4, 10);
  // The Ulam doorway, open to the east.
  const doorH = 12 * AMAH;
  for (const z of [-3.5, 3.5]) frame.box(rod(), [thick, doorH, thick], [-18 * AMAH, doorH / 2, z * AMAH]);
  frame.box(rod(), [thick, thick, 7 * AMAH], [-18 * AMAH, doorH, 0]);
  // Yachin and Boaz: eighteen amos high, twelve amos round (Yirmiyahu 52:21).
  const pillarH = 18 * AMAH, radius = 12 / (2 * PI) * AMAH;
  for (const z of [-5, 5]) {
    const cx = -15.5 * AMAH, cz = z * AMAH;
    for (let i = 0; i < 8; i++) {
      const a = i * PI / 4;
      frame.add(rod(), new THREE.CylinderGeometry(0.035, 0.035, pillarH, 6), cx + radius * cos(a), pillarH / 2, cz + radius * sin(a));
    }
    for (const h of [0.05, pillarH * 0.5, pillarH * 0.9, pillarH]) {
      frame.add(rod(), new THREE.TorusGeometry(h >= pillarH * 0.9 ? radius * 1.25 : radius, 0.04, 5, 20).rotateX(east), cx, h, cz);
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
  const awe = (rig: DetailedHumanRig, phase: number) => {
    s.frames.push(t => { rig.head.rotation.x = -0.06 + 0.02 * sin(t * 0.9 + phase); });
  };
  if (id === 'blueprint_ramah_survey') {
    buildSummit(s, 4, false);
    s.put(surveyTable(s), 4, court, 0);
    const shmuel = civilian(s, 'civilian_rishon', [3.0, court, 2.1], 3.0, 0, 'idle', label('Shmuel HaNavi', 'שמואל הנביא'));
    s.elder(shmuel, 'pilgrim_biblical');
    linenEphod(s, shmuel);
    const young = civilian(s, 'civilian_rishon', [5.2, court, 2.1], 5.2, 0, 'idle', label('David', 'דוד'));
    young.root.scale.setScalar(0.94);
    s.hold(young, musicProps(s, true).kinnor.clone(), 'left');
    s.frames.push(t => {
      // Both lean over the map; the prophet points west along the table toward the summit.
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
      const sage = civilian(s, 'civilian_rishon', [x, court, -2.1], x, 0);
      if (i % 2 === 0) s.elder(sage, 'pilgrim_biblical');
      sage.torso.rotation.x = 0.16;
      glanceDown(s, sage, i, 0.2);
    });
    return;
  }
  if (id === 'blueprint_david_to_shlomo') {
    buildSummit(s, 0, false);
    s.put(handoffTable(s), 0, court, 0);
    const king = s.actor('king_shlomo', 2, court, 0, -2, 0, 'idle', david);
    const prince = civilian(s, 'civilian_rishon', [-2, court, 0], 2, 0, 'idle', shlomoName);
    prince.root.scale.setScalar(0.94);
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
      if (i % 2 === 0) s.elder(elder, 'pilgrim_biblical');
      elder.torso.rotation.x = 0.1;
      glanceDown(s, elder, i, 0.1);
    }
    return;
  }
  if (id === 'blueprint_golden_outline') {
    buildSummit(s, -12, false);
    buildBlueprintOutline(s, -12, true);
    buildCloudGlow(s, [-34, 14, 0], [10, 7, 6], 0xffd98a, 0.06);
    const king = s.actor('king_shlomo', 4, court, 5.2, -40, 5.2, 'idle', david);
    const prince = civilian(s, 'civilian_rishon', [4, court, 7.2], -40, 7.2, 'idle', shlomoName);
    prince.root.scale.setScalar(0.94);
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
  buildSummit(s, -8, false);
  buildBlueprintOutline(s, -8, false);
  buildCloudGlow(s, [-34, 14, 0], [10, 7, 6], 0xffd98a, 0.06);
  const prince = civilian(s, 'civilian_rishon', [2, court, 0], -40, 0, 'idle', shlomoName);
  prince.root.scale.setScalar(0.94);
  const king = s.actor('king_shlomo', 3.4, court, 0.9, 2, 0, 'idle', david);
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
    const z = -9 + i * 2;
    const elder = civilian(s, 'civilian_rishon', [14 - 8 * (1 - (z / 9) ** 2), court, z], 2, 0, 'cheer');
    if (i % 2 === 0) s.elder(elder, 'pilgrim_biblical');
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
  };
  update(0, 0);
  host.addFx(update);
  return true;
}
