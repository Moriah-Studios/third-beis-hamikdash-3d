/** Live early-era story cast. Coordinates on the site are in amos, articulated props in metres. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AMAH, ARON } from '../data/dimensions';
import { ERA_LAYOUT } from '../data/eras';
import type { BilingualText } from '../data/playthroughs';
import { getSharedHumanAssetBank, type DetailedDress, type DetailedHumanRig, type HumanAssetBank } from './humanFigures';

type Role = 'pilgrim_biblical' | 'pilgrim_herodian' | 'kohen_white' | 'kohen_gadol_zahav'
  | 'levi_choir' | 'king_shlomo';
type Pose = 'idle' | 'walk' | 'speak_joy' | 'bless' | 'weep' | 'cheer' | 'daven'
  | 'pray_arms_up' | 'blow_trumpet' | 'tenufah' | 'carry_shoulder' | 'hold_spear';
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
    opts: { fixedY: number; label?: BilingualText; labelYOffsetM?: number; walkTo?: readonly [number, number]; walkDur?: number; dress?: DetailedDress }): DetailedHumanRig;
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
    dressOverride?: 'civilian_mishkan' | 'civilian_shiloh' | 'civilian_rishon' | 'civilian_ezra') {
    const rig = this.host.spawnActor(role, x, z, lookX, lookZ, pose, { fixedY: y, label: name, labelYOffsetM, walkTo, walkDur, dress: dressOverride });
    if (name === moshe) this.elder(rig, role, 'civilian_mishkan');
    else if (name === david || pose === 'weep') this.elder(rig, role, dressOverride);
    return rig;
  }

  // Retain the host's skeleton, labels and choreography while using the shared
  // grey-bearded dress sets for elders and the white garments in the Devir.
  elder(rig: DetailedHumanRig, role: Role, dressOverride?: 'civilian_mishkan' | 'civilian_shiloh' | 'civilian_rishon' | 'civilian_ezra') {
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
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uPower: { value: power },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        vec4 localPos = vec4(position, 1.0);
        vec3 localNormal = normal;
        #ifdef USE_INSTANCING
          localPos = instanceMatrix * localPos;
          localNormal = mat3(instanceMatrix) * localNormal;
        #endif
        vec4 worldPos = modelMatrix * localPos;
        vNormalW = normalize(mat3(modelMatrix) * localNormal);
        vViewDirW = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uPower;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        float facing = max(dot(normalize(vNormalW), normalize(vViewDirW)), 0.0);
        float a = pow(facing, uPower) * uOpacity;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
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

function buildFireColumn(s: Stage, from: XYZ, to: XYZ) {
  const ray = s.put(new THREE.Group(), ...from);
  const delta = new THREE.Vector3(...to).sub(new THREE.Vector3(...from)).multiplyScalar(AMAH);
  const length = delta.length();
  ray.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  const beamMat = s.own(new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0.72 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      varying vec3 vColor;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        vColor = color;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDirW = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        float facing = abs(dot(normalize(vNormalW), normalize(vViewDirW)));
        float edge = pow(facing, 2.35);
        gl_FragColor = vec4(vColor * edge * uOpacity, edge * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  }));
  beamMat.name = 'story-fire-column';
  beamMat.userData.tsl = { kind: 'story-fire-column' };
  const layers = [
    [1.85, 0.92, 0x8a2c04, 0xff6a14, 0x2a0800],
    [1.08, 0.52, 0xff861a, 0xffbc4a, 0x521800],
    [0.52, 0.24, 0xffdc8c, 0xfff1c0, 0x803806],
  ] as const;
  const extended = length + 0.65;
  for (const [rTop, rBot, cBot, cMid, cTop] of layers) {
    const geo = s.own(new THREE.CylinderGeometry(rTop, rBot, extended, 20, 12, true).translate(0, extended / 2, 0));
    const pos = geo.getAttribute('position');
    const colors = new Float32Array(pos.count * 3);
    const bot = new THREE.Color(cBot);
    const mid = new THREE.Color(cMid);
    const top = new THREE.Color(cTop);
    const black = new THREE.Color(0x000000);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const f = THREE.MathUtils.clamp(pos.getY(i) / extended, 0, 1);
      // Soft fade at the heavenly origin (f=0) AND softly dissolve into the altar tongues (f=1) — zero hard horizontal cut.
      if (f < 0.24) tmp.copy(black).lerp(top, smoothstep(f, 0, 0.24));
      else if (f < 0.68) tmp.copy(top).lerp(mid, smoothstep(f, 0.24, 0.68));
      else if (f < 0.91) tmp.copy(mid).lerp(bot, smoothstep(f, 0.68, 0.91));
      else tmp.copy(bot).lerp(black, smoothstep(f, 0.91, 1.0));
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    ray.add(new THREE.Mesh(geo, beamMat));
  }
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
    ray.scale.set(w, u, w);
    ray.visible = true;
    const impact = lerp(0.9, 1.0, smoothstep(time, 0, 0.85));
    flare.scale.setScalar(impact * (0.95 + 0.38 * w));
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

function gatherAtTent(s: Stage, count: number, radius: number, focus: number, walking = false) {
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
    const z = radius * sin(a);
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
  gatherAtTent(s, 12, 10, door + 5, !blessing);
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

function buildSummit(s: Stage) {
  // With the temple hidden the Jerusalem terrain is several metres below the court datum.
  const hill = new Parts();
  const earth = s.surface(0xffffff);
  earth.vertexColors = true;
  const outcrop = s.surface(0xcbb494);
  const summitProfile: [number, number][] = [
    [58, -28], [51, -21.6], [44, -15.8], [38, -10.8], [32, -6.8],
    [27, -3.9], [22, -1.75], [18, -0.68], [15, -0.18], [12.5, 0], [0, 0],
  ];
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
  s.put(hill.finish(s, 'Mount Moriah'), ax, court, 0);
  const chaff = s.instances(s.own(new THREE.BoxGeometry(0.064, 0.012, 0.011)), outcrop, 68);
  s.put(chaff, ax, court, 0);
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

function buildScroll(s: Stage) {
  const p = new Parts();
  const parchment = s.surface(0xf4deb1);
  for (const x of [0, 0.32]) {
    p.add(s.m.wood, new THREE.CylinderGeometry(0.022, 0.022, 0.62, 10), x, 0.2);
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

function musicians(s: Stage) {
  const horn = new Parts();
  horn.turn(s.m.silver, [[0, -0.33], [0.029, -0.33], [0.019, -0.28], [0.024, 0.32],
    [0.046, 0.47], [0.126, 0.58], [0.118, 0.585], [0.032, 0.47], [0, 0.33]]);
  const trumpet = horn.finish(s, 'Silver chatzotzrah');
  trumpet.rotation.x = east;
  const disc = new Parts();
  disc.turn(s.m.bronze, [[0, -0.02], [0.051, -0.016], [0.09, 0.02], [0.19, 0.031],
    [0.19, 0.037], [0.09, 0.028], [0.051, -0.008], [0, -0.012]]);
  const cymbal = disc.finish(s, 'Bronze cymbal');
  for (const sign of sides) {
    for (let i = 0; i < 3; i++) {
      const z = sign * (1.35 + i * 2.65);
      const priest = s.actor('kohen_white', 6.4, kohanim, z, 17, z + 6, 'blow_trumpet');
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
      const levi = s.actor('levi_choir', 8.9, kohanim, z + 0.55, 17, z + 6);
      s.frames.push(t => {
        const close = 0.5 + 0.5 * cos(5.4 * t + i * 0.18);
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
  }
}

function ezraFoundation(s: Stage, id: string) {
  const [x, base] = ezra.altar;
  if (id === 'ezra_altar') {
    s.actor('pilgrim_herodian', 7.2, kohanim, -2.5, x, 0, 'speak_joy', label('Zerubavel', 'זרובבל'), undefined, undefined, undefined, 'civilian_ezra');
    s.actor('kohen_gadol_zahav', 7.2, kohanim, 1.6, x, 0, 'pray_arms_up', label('Yehoshua ben Yehotzadak', 'יהושע בן יהוצדק'));
    // Soft multi-layered crossed-card smoke wisps (zero hard-edged sphere rings).
    const size = 48;
    const pixels = new Uint8Array(size * size * 4);
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const px = ((i + 0.5) / size) * 2 - 1;
        const py = ((j + 0.5) / size) * 2 - 1;
        const r = Math.hypot(px, py);
        const ripple = sin(px * 7 + py * 5) * sin(py * 9) * 0.08 * r;
        const edge = 1 - smoothstep(r + ripple, 0.06, 0.92);
        pixels.fill(Math.round(255 * edge * edge), (j * size + i) * 4, (j * size + i + 1) * 4);
      }
    }
    const alphaMap = s.own(new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat));
    alphaMap.minFilter = THREE.LinearFilter;
    alphaMap.magFilter = THREE.LinearFilter;
    alphaMap.needsUpdate = true;
    const smokeMat = s.own(new THREE.MeshBasicMaterial({
      color: 0xe8dfd2,
      alphaMap,
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    }));
    const cards = [0, PI / 2, PI / 4].map((angle, i) => {
      const card = new THREE.PlaneGeometry(2, 2);
      if (i === 2) card.rotateX(PI / 3);
      return card.rotateY(angle);
    });
    const puffGeo = mergeGeometries(cards)!;
    for (const card of cards) card.dispose();
    const count = 14;
    const smoke = s.own(new THREE.BatchedMesh(count, puffGeo.getAttribute('position').count, puffGeo.index!.count, smokeMat));
    const shape = smoke.addGeometry(puffGeo);
    puffGeo.dispose();
    for (let i = 0; i < count; i++) smoke.addInstance(shape);
    smoke.name = 'Ezra altar smoke wisps';
    smoke.frustumCulled = false;
    smoke.perObjectFrustumCulled = false;
    smoke.sortObjects = true;
    s.put(smoke, x + 2, base + 8.6, 4.9);
    const xf = new THREE.Object3D();
    const tint = new THREE.Vector4();
    s.frames.push(t => {
      for (let i = 0; i < count; i++) {
        const u = (t * 0.08 + i / count) % 1;
        const r = (0.65 + u * 2.15) * (0.65 + 0.55 * sin(PI * u));
        xf.position.set(
          0.75 * u * sin(5.2 * u + t * 0.5 + i * 0.7),
          11.5 * u,
          1.8 * u * u + 0.25 * cos(4 * u + t * 0.4 + i),
        );
        xf.rotation.y = i * 0.85 + t * 0.08 * (i % 2 ? 1 : -1);
        xf.scale.set(r, r * 1.25, r);
        xf.updateMatrix();
        smoke.setMatrixAt(i, xf.matrix);
        smoke.setColorAt(i, tint.set(1, 1, 1, 0.24 * sin(PI * u)));
      }
    });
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

const scenes = new Map<string, (s: Stage, id: string) => void>();
for (const id of ['eighth_tribes', 'eighth_avodah', 'eighth_blessing', 'eighth_fire']) scenes.set(id, eighthDay);
for (const id of ['nesiim_wagons', 'nesiim_leviyim', 'nesiim_nachshon', 'nesiim_voice']) scenes.set(id, nesiim);
for (const id of ['aravnah_floor', 'aravnah_purchase', 'aravnah_fire', 'aravnah_temple']) scenes.set(id, aravnahScenes);
for (const id of ['yoshiyahu_decree', 'yoshiyahu_lift', 'yoshiyahu_descent', 'yoshiyahu_stone']) scenes.set(id, yoshiyahu);
for (const id of ['ezra_altar', 'ezra_trumpets', 'ezra_tears_joy', 'ezra_chaggai']) scenes.set(id, ezraFoundation);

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
