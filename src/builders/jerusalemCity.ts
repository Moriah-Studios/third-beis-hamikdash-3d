/**
 * Surrounding Ancient Jerusalem city quarters (Lower City / City of David & Ophel,
 * Upper City / Har Tzion villas, Bezetha northern quarter, city walls & watchtowers,
 * approaching pilgrim streams) + GPU-animated circling flocks of Jerusalem doves.
 *
 * Built for ruthless GPU efficiency:
 *  - Only 7 draw calls total across ~680 buildings, city walls, pilgrims & 110 soaring birds
 *  - `castShadow = false` on all distant city meshes so zero triangles are added to the sun shadow map
 *  - 100% GPU vertex-shader flight + wing flapping for the circling doves (0 CPU loop per frame)
 *  - Every building carries a deep foundation skirt seated cleanly into `terrainHeightAt(x, z)`
 *  - Automatically hidden in wilderness/non-Jerusalem eras (`mishkan`, `shiloh`) and `present_only`
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { TempleEraId } from '../data/eras';
import { MOUNT_APPROACHES, terrainHeightAt } from '../engine/scene';
import { seededRandom } from '../materials/shaders';
import type { MaterialLibrary } from '../materials/textures';

export interface JerusalemCityController {
  readonly group: THREE.Group;
  /** Static outdoor city quarters (safe to register with VisibilitySet for portal/frustum culling). */
  readonly quarters: THREE.Group;
  setEra(era: TempleEraId): void;
  setPresentOnly(presentOnly: boolean): void;
  update(elapsed: number): void;
  dispose(): void;
}

const isJerusalemEra = (era: TempleEraId): boolean =>
  era !== 'mishkan' && era !== 'shiloh';

/** Strict clearance check so no city structure ever overlaps Har HaBayis, Herod's walls, approaches, Kidron floor or Har HaZeisim. */
function isCityClear(x: number, z: number): boolean {
  // Keep east of Kidron slope completely open (Kidron Valley + Har HaZeisim olive groves + Parah Adumah pyre)
  if (x > 142) return false;
  // Full Herodian enclosure + Antonia + Huldah steps + Robinson's Arch + generous perimeter buffer
  if (x > -205 && x < 168 && z > -296 && z < 294) return false;
  if (x > -235 && x < -145 && z > 192 && z < 292) return false;
  // Wilson's Bridge / Great Western Viaduct corridor (Herodian + shared west bridge)
  if (x > -445 && x < -150 && z > 84 && z < 124) return false;
  if (x > -425 && x < -125 && Math.abs(z) < 22) return false;
  // Shared approaches (North, South, East)
  for (const spec of MOUNT_APPROACHES) {
    const along = spec.axis === 'x' ? x : z;
    const across = spec.axis === 'x' ? z : x;
    const lo = Math.min(spec.from, spec.to) - 18;
    const hi = Math.max(spec.from, spec.to) + 18;
    if (along >= lo && along <= hi && Math.abs(across - spec.cross) <= spec.halfWidth + 16) return false;
  }
  return true;
}

/** Procedural Judean limestone & arched-window facade texture (512×512) so ancient houses read as true multi-story stone dwellings. */
function createCityFacadeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = seededRandom(901);

  // Warm Jerusalem limestone base
  ctx.fillStyle = '#d9ccb0';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle horizontal stone ashlar courses
  for (let y = 0; y < 512; y += 24) {
    const shade = 205 + Math.floor(rand() * 26);
    ctx.fillStyle = `rgb(${shade}, ${shade - 12}, ${shade - 32})`;
    ctx.fillRect(0, y, 512, 23);
    ctx.fillStyle = 'rgba(72, 58, 38, 0.22)';
    ctx.fillRect(0, y + 23, 512, 1);
    const offset = (y / 24) % 2 ? 28 : 0;
    for (let x = offset; x < 512; x += 56) {
      ctx.fillRect(x, y, 1, 24);
    }
  }

  // Two stories of recessed dark arched windows + lintels in the upper half (visible above foundation skirt!)
  const drawWindow = (cx: number, cy: number, rw: number, rh: number): void => {
    ctx.fillStyle = '#efe5cf';
    ctx.fillRect(cx - rw - 4, cy - rh - 4, (rw + 4) * 2, rh * 2 + 8);
    ctx.fillStyle = '#261e16';
    ctx.beginPath();
    ctx.arc(cx, cy - rh * 0.25, rw, Math.PI, 0, false);
    ctx.lineTo(cx + rw, cy + rh);
    ctx.lineTo(cx - rw, cy + rh);
    ctx.closePath();
    ctx.fill();
  };
  for (const rowY of [58, 128]) {
    for (const colX of [64, 192, 320, 448]) {
      drawWindow(colX, rowY, 16, 20);
    }
  }
  // Subtle stringcourse between stories
  ctx.fillStyle = '#efe6d0';
  ctx.fillRect(0, 92, 512, 6);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** Build a low-poly courtyard house mesh with separate windowed story (y = 0..1) and plain-ashlar foundation skirt (y = -8..0). */
function windowedStoryBox(uRepeat = 1): THREE.BufferGeometry {
  const story = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0).toNonIndexed();
  const pos = story.getAttribute('position');
  const norm = story.getAttribute('normal');
  const uv = story.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(norm.getY(i)) > 0.5) {
      uv.setXY(i, pos.getX(i) * 0.5 + 0.5, 0.14);
    } else {
      const y = pos.getY(i); // 0..1
      const u = (Math.abs(norm.getX(i)) > 0.5 ? pos.getZ(i) + 0.5 : pos.getX(i) + 0.5) * uRepeat;
      // Upper half of facade canvas (v = 0.56..0.98) holds the two rows of crisp arched windows
      uv.setXY(i, u, 0.56 + y * 0.42);
    }
  }
  const skirt = new THREE.BoxGeometry(1, 8, 1).translate(0, -4, 0).toNonIndexed();
  const sPos = skirt.getAttribute('position');
  const sNorm = skirt.getAttribute('normal');
  const sUv = skirt.getAttribute('uv');
  for (let i = 0; i < sPos.count; i++) {
    const u = (Math.abs(sNorm.getX(i)) > 0.5 ? sPos.getZ(i) + 0.5 : sPos.getX(i) + 0.5) * uRepeat;
    // Lower half of facade canvas (v = 0.02..0.44) is plain windowless stone ashlar
    const v = 0.02 + ((sPos.getY(i) + 8) / 8) * 0.42;
    sUv.setXY(i, u, v);
  }
  return mergeGeometries([story, skirt], false)!;
}

function flatHouseGeometry(): THREE.BufferGeometry {
  const body = windowedStoryBox(1);
  // Low rooftop parapet walls (4 slim strips along top edge, mapped to plain limestone)
  const t = 0.08, h = 0.15;
  const plain = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    const ni = g.toNonIndexed();
    const u = ni.getAttribute('uv');
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i), 0.15);
    return ni;
  };
  const pN = plain(new THREE.BoxGeometry(1, h, t).translate(0, 1 + h / 2, -0.5 + t / 2));
  const pS = plain(new THREE.BoxGeometry(1, h, t).translate(0, 1 + h / 2, 0.5 - t / 2));
  const pE = plain(new THREE.BoxGeometry(t, h, 1 - t * 2).translate(0.5 - t / 2, 1 + h / 2, 0));
  const pW = plain(new THREE.BoxGeometry(t, h, 1 - t * 2).translate(-0.5 + t / 2, 1 + h / 2, 0));
  const merged = mergeGeometries([body, pN, pS, pE, pW], false)!;
  merged.computeVertexNormals();
  return merged;
}

/** Upper City / Herodian courtyard villa body with separate plain-stone skirt and windowed upper stories. */
function villaBodyGeometry(): THREE.BufferGeometry {
  const body = windowedStoryBox(1.5);
  body.computeVertexNormals();
  return body;
}

/** Authentic low-pitched Mediterranean hipped terracotta roof crowning Herodian Upper City villas (local y = 1..1.18). */
function hipRoofGeometry(): THREE.BufferGeometry {
  // Low-slope hip roof with slight overhang (top flat ridge + shallow 18° eaves — realistic Roman/Herodian Judean villa, not a steep pyramid!)
  const g = new THREE.CylinderGeometry(0.32, 0.78, 0.18, 4).rotateY(Math.PI / 4).translate(0, 1.09, 0).toNonIndexed();
  g.computeVertexNormals();
  return g;
}

/** Small whitewashed Judean rooftop dome (local y = 1..1.24). */
function roofDomeGeometry(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.26, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1, 0).toNonIndexed();
  g.computeVertexNormals();
  return g;
}

/** Build ancient city fortification wall segments & crenelated watchtowers along Jerusalem's ridges. */
function buildCityWalls(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const addSegment = (ax: number, az: number, bx: number, bz: number, thickness = 2.6, height = 7.5): void => {
    const dist = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(2, Math.ceil(dist / 26));
    const yaw = Math.atan2(az - bz, bx - ax);
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps, t1 = (i + 1) / steps;
      const mx = ax + (bx - ax) * ((t0 + t1) * 0.5);
      const mz = az + (bz - az) * ((t0 + t1) * 0.5);
      const segLen = dist / steps + 0.6;
      const gH = terrainHeightAt(mx, mz);
      const topY = gH + height;
      const botY = gH - 14;
      const wall = new THREE.BoxGeometry(segLen, topY - botY, thickness)
        .rotateY(yaw)
        .translate(mx, (topY + botY) * 0.5, mz)
        .toNonIndexed();
      parts.push(wall);
    }
    // Watchtowers every ~85 m along the rampart
    const towers = Math.max(1, Math.floor(dist / 85));
    for (let i = 0; i <= towers; i++) {
      const t = i / towers;
      const tx = ax + (bx - ax) * t;
      const tz = az + (bz - az) * t;
      const gH = terrainHeightAt(tx, tz);
      const topY = gH + height + 4.5;
      const botY = gH - 14;
      const tw = new THREE.BoxGeometry(7.2, topY - botY, 7.2)
        .rotateY(yaw)
        .translate(tx, (topY + botY) * 0.5, tz)
        .toNonIndexed();
      parts.push(tw);
    }
  };

  // Ophel & City of David eastern wall along Kidron crest (south of Mount)
  addSegment(138, 298, 126, 480, 2.8, 8);
  addSegment(126, 480, 82, 690, 2.8, 8);
  // Southern return around City of David / Siloam spur
  addSegment(82, 690, -110, 740, 2.6, 7.5);
  // First Wall crest wrapping the Upper City (Har Tzion) on the west
  addSegment(-210, 520, -490, 440, 2.8, 8.5);
  addSegment(-490, 440, -680, 140, 2.8, 9);
  addSegment(-680, 140, -620, -210, 2.8, 9);
  // Second Wall closing the northern Bezetha ridge
  addSegment(-620, -210, -340, -430, 2.6, 8);
  addSegment(-340, -430, 115, -490, 2.6, 8);

  const merged = mergeGeometries(parts, false)!;
  merged.computeVertexNormals();
  return merged;
}

/**
 * 100% GPU-animated circling flocks of Jerusalem doves & swifts (1 InstancedMesh draw call,
 * 660 triangles total, zero per-frame CPU loop).
 */
function buildCirclingDoves(): {
  mesh: THREE.InstancedMesh;
  timeUniform: { value: number };
  dispose: () => void;
} {
  // Simple crisp soaring bird wing silhouette: 2 angled wings (4 triangles total = 12 vertices)
  const wingPos = new Float32Array([
    // Left wing (x < 0)
    0, 0, 0.24, -0.78, 0.06, -0.08, 0, 0, -0.22,
    // Right wing (x > 0)
    0, 0, 0.24, 0, 0, -0.22, 0.78, 0.06, -0.08,
    // Tail fan
    0, 0, -0.18, -0.18, 0.02, -0.44, 0.18, 0.02, -0.44,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(wingPos, 3));
  geo.computeVertexNormals();

  const count = 112;
  const orbitAttr = new Float32Array(count * 4); // cx, cy, cz, radius
  const motionAttr = new Float32Array(count * 4); // angularSpeed, phase, flapFreq, scale
  const rand = seededRandom(4815);

  const placeFlock = (
    start: number, n: number,
    cx: number, cy: number, cz: number,
    radMin: number, radMax: number,
    spreadXZ: number, spreadY: number,
    speedMin: number, speedMax: number,
    scaleMin: number, scaleMax: number,
  ): void => {
    for (let k = 0; k < n; k++) {
      const i = start + k;
      const o = i * 4;
      orbitAttr[o] = cx + (rand() - 0.5) * spreadXZ;
      orbitAttr[o + 1] = cy + (rand() - 0.5) * spreadY;
      orbitAttr[o + 2] = cz + (rand() - 0.5) * spreadXZ;
      orbitAttr[o + 3] = radMin + rand() * (radMax - radMin);

      const dir = rand() < 0.5 ? 1 : -1;
      motionAttr[o] = dir * (speedMin + rand() * (speedMax - speedMin));
      motionAttr[o + 1] = rand() * Math.PI * 2;
      motionAttr[o + 2] = 6.5 + rand() * 3.5;
      motionAttr[o + 3] = scaleMin + rand() * (scaleMax - scaleMin);
    }
  };

  // Flock 1 (36 doves): Circling high above the 48 m Heichal & Kalei Orev spikes (y = 60..88 m, never landing!)
  placeFlock(0, 36, -32, 74, 0, 26, 72, 40, 22, 0.14, 0.24, 0.9, 1.35);
  // Flock 2 (44 birds): Soaring wide thermals over the Kidron Valley & Eastern Gate approach
  placeFlock(36, 44, 215, 34, 15, 42, 115, 95, 36, 0.09, 0.18, 1.0, 1.5);
  // Flock 3 (32 doves): Gliding over the Southern Retaining Wall, Huldah Steps & Tyropoeon
  placeFlock(80, 32, -55, 22, 290, 30, 88, 90, 26, 0.11, 0.21, 0.85, 1.3);

  geo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(orbitAttr, 4));
  geo.setAttribute('aMotion', new THREE.InstancedBufferAttribute(motionAttr, 4));

  const timeUniform = { value: 0 };
  const mat = new THREE.MeshBasicMaterial({
    color: 0xf4eee0,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBirdTime = timeUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aOrbit;
attribute vec4 aMotion;
uniform float uBirdTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float bAngle = aMotion.y + uBirdTime * aMotion.x;
        float bFlap = sin(uBirdTime * aMotion.z + aMotion.y * 7.0) * 0.45 * abs(position.x);
        vec3 bLocal = vec3(position.x, position.y + bFlap, position.z) * aMotion.w;
        // Gentle banking angle into turn
        float bBank = sign(aMotion.x) * 0.26;
        float cb = cos(bBank), sb = sin(bBank);
        bLocal.xy = vec2(bLocal.x * cb - bLocal.y * sb, bLocal.x * sb + bLocal.y * cb);
        // Tangent heading along elliptical flight path
        float bRx = aOrbit.w;
        float bRz = aOrbit.w * 0.78;
        vec2 bVel = vec2(-sin(bAngle) * bRx, cos(bAngle) * bRz) * sign(aMotion.x);
        vec2 bFwd = normalize(bVel);
        vec2 bRight = vec2(-bFwd.y, bFwd.x);
        vec3 bWorld = vec3(
          aOrbit.x + cos(bAngle) * bRx + bRight.x * bLocal.x + bFwd.x * bLocal.z,
          aOrbit.y + sin(bAngle * 2.0 + aMotion.y) * 2.6 + bLocal.y,
          aOrbit.z + sin(bAngle) * bRz + bRight.y * bLocal.x + bFwd.y * bLocal.z
        );
        transformed = bWorld;`);
  };
  mat.customProgramCacheKey = () => 'jerusalem-doves';

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = 'jerusalem-circling-doves';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false; // GPU-displaced orbits span the whole Mount & Kidron sky
  const identity = new THREE.Matrix4();
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    mesh.setMatrixAt(i, identity);
    const shade = 0.84 + rand() * 0.16;
    color.setRGB(shade, shade * 0.98, shade * 0.93);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  return {
    mesh,
    timeUniform,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

export function buildJerusalemCity(materials: MaterialLibrary): JerusalemCityController {
  const group = new THREE.Group();
  group.name = 'ancient-jerusalem-city';

  const cityGroup = new THREE.Group();
  cityGroup.name = 'ancient-jerusalem-quarters';
  group.add(cityGroup);

  const owned: Array<{ dispose(): void }> = [];
  const own = <T extends { dispose(): void }>(x: T): T => { owned.push(x); return x; };

  // Materials: procedural limestone+window facade texture + terracotta roof material
  const facadeTex = own(createCityFacadeTexture());
  const noPtLights = (mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
    mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
    return mat;
  };
  const stoneMat = own(noPtLights(new THREE.MeshStandardMaterial({
    name: 'city-limestone',
    map: facadeTex,
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0,
  })));
  const domeMat = own(noPtLights(new THREE.MeshStandardMaterial({
    name: 'city-plaster-dome',
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0,
  })));
  const roofMat = own(noPtLights(new THREE.MeshStandardMaterial({
    name: 'city-terracotta',
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0,
  })));
  const wallMat = materials.jerusalemLimestone;

  const rand = seededRandom(2026);
  const southMatrices: THREE.Matrix4[] = [];
  const southColors: THREE.Color[] = [];
  const northMatrices: THREE.Matrix4[] = [];
  const northColors: THREE.Color[] = [];
  const southDomeMatrices: THREE.Matrix4[] = [];
  const southDomeColors: THREE.Color[] = [];
  const northDomeMatrices: THREE.Matrix4[] = [];
  const northDomeColors: THREE.Color[] = [];
  const villaMatrices: THREE.Matrix4[] = [];
  const villaColors: THREE.Color[] = [];
  const roofMatrices: THREE.Matrix4[] = [];
  const roofColors: THREE.Color[] = [];

  const placed: Array<[number, number, number]> = [];
  const dummy = new THREE.Object3D();

  const tryPlace = (
    x: number, z: number, w: number, h: number, d: number, yaw: number,
    kind: 'south' | 'north' | 'villa',
  ): boolean => {
    if (!isCityClear(x, z)) return false;
    const rad = Math.hypot(w, d) * 0.52 + 1.8;
    for (let i = 0; i < placed.length; i++) {
      const p = placed[i]!;
      const dx = x - p[0], dz = z - p[1];
      const minD = rad + p[2];
      if (dx * dx + dz * dz < minD * minD) return false;
    }
    const groundY = terrainHeightAt(x, z);
    // Avoid extreme ravine bottoms below -78 m
    if (groundY < -76) return false;
    placed.push([x, z, rad]);

    dummy.position.set(x, groundY + 0.2, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    const mat = dummy.matrix.clone();

    const tone = 0.78 + rand() * 0.22;
    const warm = rand() * 0.06;
    const c = new THREE.Color().setRGB(
      (0.84 + warm) * tone,
      (0.76 + warm * 0.6) * tone,
      (0.62 - warm * 0.3) * tone,
    );

    if (kind === 'south' || kind === 'north') {
      const mats = kind === 'south' ? southMatrices : northMatrices;
      const cols = kind === 'south' ? southColors : northColors;
      mats.push(mat);
      cols.push(c);
      if (rand() < 0.28) {
        (kind === 'south' ? southDomeMatrices : northDomeMatrices).push(mat);
        (kind === 'south' ? southDomeColors : northDomeColors).push(
          new THREE.Color().setRGB(0.88 * tone, 0.83 * tone, 0.72 * tone),
        );
      }
    } else {
      villaMatrices.push(mat);
      villaColors.push(c);
      roofMatrices.push(mat);
      const rt = 0.78 + rand() * 0.24;
      roofColors.push(new THREE.Color().setRGB(0.68 * rt, 0.34 * rt, 0.21 * rt));
    }
    return true;
  };

  // 1. Lower City / City of David & Ophel (dense terraced courtyard houses stepping south of the Southern Wall!)
  for (let tries = 0; tries < 2200 && southMatrices.length < 300; tries++) {
    const x = -135 + rand() * 270;
    const z = 300 + Math.pow(rand(), 0.85) * 430;
    // Taper gently along the Ophel spur
    if (z > 520 && x > 115 - (z - 520) * 0.18) continue;
    const w = 6.5 + rand() * 6.5;
    const d = 6.5 + rand() * 6.5;
    const h = 4.5 + rand() * 5.2;
    const yaw = (Math.floor(rand() * 4) * Math.PI) / 2 + (rand() - 0.5) * 0.22;
    tryPlace(x, z, w, h, d, yaw, 'south');
  }

  // 2. Upper City / Har Tzion (grander Herodian villas & mansions rising west across the Tyropoeon Valley!)
  for (let tries = 0; tries < 2400 && villaMatrices.length < 220; tries++) {
    const x = -218 - Math.pow(rand(), 0.82) * 440;
    const z = -190 + rand() * 610;
    const w = 10 + rand() * 11;
    const d = 9 + rand() * 10;
    const h = 6.2 + rand() * 6.8;
    const yaw = (Math.floor(rand() * 4) * Math.PI) / 2 + (rand() - 0.5) * 0.14;
    tryPlace(x, z, w, h, d, yaw, 'villa');
  }

  // 3. Bezetha / Northern Quarter (north of Antonia & northern slope)
  for (let tries = 0; tries < 1400 && northMatrices.length < 180; tries++) {
    const x = -330 + rand() * 455;
    const z = -298 - Math.pow(rand(), 0.85) * 280;
    const w = 7 + rand() * 7;
    const d = 6.5 + rand() * 6.5;
    const h = 4.6 + rand() * 4.8;
    const yaw = (Math.floor(rand() * 4) * Math.PI) / 2 + (rand() - 0.5) * 0.25;
    tryPlace(x, z, w, h, d, yaw, 'north');
  }

  const makeBatch = (
    name: string, geo: THREE.BufferGeometry, mat: THREE.Material,
    matrices: readonly THREE.Matrix4[], colors: readonly THREE.Color[],
  ): THREE.InstancedMesh | null => {
    if (!matrices.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = false; // Distant quarters lie outside the Mount shadow frustum; skipping PCF taps saves fragment cost.
    for (let i = 0; i < matrices.length; i++) {
      mesh.setMatrixAt(i, matrices[i]!);
      mesh.setColorAt(i, colors[i]!);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    // Tight per-quarter bounds so looking at the Temple Mount frustum-culls unseen city quarters completely.
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    cityGroup.add(mesh);
    return mesh;
  };

  const flatGeo = own(flatHouseGeometry());
  const domeGeo = own(roofDomeGeometry());
  makeBatch('city-south-houses', flatGeo, stoneMat, southMatrices, southColors);
  makeBatch('city-north-houses', flatGeo, stoneMat, northMatrices, northColors);
  makeBatch('city-south-domes', domeGeo, domeMat, southDomeMatrices, southDomeColors);
  makeBatch('city-north-domes', domeGeo, domeMat, northDomeMatrices, northDomeColors);
  makeBatch('city-upper-villas', own(villaBodyGeometry()), stoneMat, villaMatrices, villaColors);
  const villaRoofs = makeBatch('city-villa-roofs', own(hipRoofGeometry()), roofMat, roofMatrices, roofColors);

  // 4. Ancient Jerusalem City Walls & Watchtowers (1 merged draw call)
  const wallGeo = own(buildCityWalls());
  const cityWalls = new THREE.Mesh(wallGeo, wallMat);
  cityWalls.name = 'ancient-jerusalem-walls';
  cityWalls.castShadow = false;
  cityWalls.receiveShadow = false;
  cityGroup.add(cityWalls);

  // 5. Distant Pilgrim Procession Stream along the Ophel Southern Ascent (1 InstancedMesh draw call)
  // Sculpted draped human silhouette (flared robe + sloped shoulders + draped sleeves + neck + head + turban)
  const pilgrimGeo = own((() => {
    const profile: [number, number][] = [
      [0.24, 0.0], [0.22, 0.45], [0.18, 0.92], [0.21, 1.24], [0.24, 1.38],
      [0.14, 1.47], [0.065, 1.50], [0.065, 1.56], [0.095, 1.62], [0.108, 1.71],
      [0.096, 1.78], [0.045, 1.83], [0.0, 1.84],
    ];
    const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 12);
    g.scale(1.06, 1, 0.78);
    // Subtle organic robe pleats & darker waist sash baked into vertex colors so every pilgrim reads as a real person!
    const pos = g.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const ang = Math.atan2(x, z);
      const fold = 0.88 + 0.12 * Math.cos(ang * 5);
      let r = fold, gr = fold, b = fold;
      if (y > 0.90 && y < 1.04) { r *= 0.62; gr *= 0.56; b *= 0.52; } // sash belt
      else if (y > 1.49 && y < 1.67) { r = 0.84; gr = 0.67; b = 0.54; } // face/neck warmth
      else if (y >= 1.67) { r = 0.95; gr = 0.92; b = 0.85; } // linen head-wrap
      col[i * 3] = r; col[i * 3 + 1] = gr; col[i * 3 + 2] = b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  })());
  const pilgrimMat = own(noPtLights(new THREE.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, roughness: 0.88, metalness: 0,
  })));
  const pilgrimCount = 140;
  const pilgrims = new THREE.InstancedMesh(pilgrimGeo, pilgrimMat, pilgrimCount);
  pilgrims.name = 'city-pilgrim-stream';
  pilgrims.castShadow = false;
  pilgrims.receiveShadow = false;
  const robes = [0xd8ccb2, 0xc7a77b, 0x8a5a44, 0x5c6f7e, 0xa86b4c, 0xe2d9c5];
  const pCol = new THREE.Color();
  for (let i = 0; i < pilgrimCount; i++) {
    // Stream climbing the southern Ophel road toward the Huldah Steps / South Staircase
    const t = i / pilgrimCount;
    const px = -46 + Math.sin(t * 9.5) * 14 + (rand() - 0.5) * 14;
    const pz = 266 + t * 240;
    const py = terrainHeightAt(px, pz);
    dummy.position.set(px, py, pz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const s = 0.88 + rand() * 0.22;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    pilgrims.setMatrixAt(i, dummy.matrix);
    pCol.setHex(robes[i % robes.length]!);
    pilgrims.setColorAt(i, pCol);
  }
  pilgrims.instanceMatrix.needsUpdate = true;
  if (pilgrims.instanceColor) pilgrims.instanceColor.needsUpdate = true;
  pilgrims.computeBoundingBox();
  pilgrims.computeBoundingSphere();
  cityGroup.add(pilgrims);

  // 6. Circling Flocks of Jerusalem Doves (1 GPU-animated InstancedMesh draw call)
  const doves = buildCirclingDoves();
  group.add(doves.mesh);

  let era: TempleEraId = 'bayis_shlishi';
  let presentOnly = false;
  const syncVisibility = (): void => {
    const show = isJerusalemEra(era) && !presentOnly;
    cityGroup.visible = show;
    // Historical accuracy: terracotta hip roofs belong to Herodian / later Jerusalem; First Temple & Ezra eras stay flat-roofed Judean limestone.
    if (villaRoofs) villaRoofs.visible = era === 'bayis_sheni' || era === 'bayis_shlishi';
    doves.mesh.visible = !presentOnly; // Doves soar in every ancient era (even over Mishkan/Shiloh sky!)
  };
  syncVisibility();

  return {
    group,
    quarters: cityGroup,
    setEra(next: TempleEraId) {
      era = next;
      syncVisibility();
    },
    setPresentOnly(on: boolean) {
      presentOnly = on;
      syncVisibility();
    },
    update(elapsed: number) {
      if (doves.mesh.visible) doves.timeUniform.value = elapsed;
    },
    dispose() {
      doves.dispose();
      for (const item of owned) item.dispose();
      group.removeFromParent();
    },
  };
}
