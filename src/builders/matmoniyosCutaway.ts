/**
 * Subterranean Matmoniyos Cutaway Vault directly beneath Even HaShtiyah
 * (`x = -124, z = 0, y ∈ [-13.25, +9.0]` amos, scaled by `AMAH`), positioned
 * cleanly above the subterranean retaining-wall Stage 1 floor (`y = -6.50 m`).
 *
 * Shows the winding subterranean passageways (`Matmoniyos Amukos VaAkalakalos`,
 * Rambam Beis HaBechirah 4:1, Yoma 52b–53b) prepared by King Shlomo and sealed
 * by King Yoshiyahu, housing the Aron HaBris, Tzintzenes HaMan, Shemen HaMishchah,
 * Mateh Aharon, and the Argaz of the Plishtim directly below the Foundation Stone.
 *
 * Built with `TB_NO_POINT_LIGHTS` / `MeshBasicMaterial` (zero dynamic PointLights)
 * and zero runtime allocations in `update(elapsed)`.
 */
import * as THREE from 'three';
import { AMAH, ARON, type Vec3 } from '../data/dimensions';
import { at, kaporesCheruv } from './sacredVessels';
import { mergeRigidParts } from '../engine/visibility';
import { tagSource } from '../engine/sourceTags';
import { TILE_METERS, applyBoxUV, type MaterialLibrary } from '../materials/textures';

const VAULT_ELEVATION = 2.75; // lifts chamber floor to -13.25 amos (-6.36 m, cleanly above Stage 1 at -6.50 m)

export const MATMONIYOS_CAMERA = {
  pos: [-111.5, -6.4, 11.4] as Vec3,
  target: [-124, -10.3, 0] as Vec3,
  fov: 50,
};

/**
 * Where the camera may go while the vault is open, in amos. The box lies between the chamber floor (-13.25) and the
 * springing of the ceiling, and reaches past the open south-east section to take in `MATMONIYOS_CAMERA`.
 * It stays below the courts, so a camera above ground is never inside it.
 */
export const MATMONIYOS_BOUNDS = {
  x: [-130.6, -109.5],
  y: [-12.4, -5.6],
  z: [-6.8, 13.5],
} as const;

export type AronFateOption = 'hidden_under_devir' | 'exiled_bavel';

export interface MatmoniyosController {
  readonly group: THREE.Group;
  setAronFate(mode: AronFateOption): void;
  update(elapsed: number): void;
  dispose(): void;
}

export type MatmoniyosCutaway = MatmoniyosController;

const TAU = Math.PI * 2;
const LIMESTONE_TILE: readonly [number, number] = [
  TILE_METERS.jerusalemLimestone[0] / AMAH,
  TILE_METERS.jerusalemLimestone[1] / AMAH,
];
const MARBLE_TILE: readonly [number, number] = [
  TILE_METERS.avneiShish[0] / AMAH,
  TILE_METERS.avneiShish[1] / AMAH,
];
const CEDAR_TILE: readonly [number, number] = [
  TILE_METERS.lebanonCedar[0] / AMAH,
  TILE_METERS.lebanonCedar[1] / AMAH,
];

interface MoteState {
  readonly baseX: number;
  readonly baseZ: number;
  readonly yMin: number;
  readonly ySpan: number;
  readonly speed: number;
  readonly phase: number;
  readonly orbitR: number;
}

export function buildMatmoniyosCutaway(materials: MaterialLibrary): MatmoniyosController {
  const group = new THREE.Group();
  group.name = 'Matmoniyos Cutaway Vault';
  group.scale.setScalar(AMAH);
  tagSource(group, 'even_hashtiyah');

  const geometries: THREE.BufferGeometry[] = [];
  const ownedMaterials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMaterials.push(m);
    return m;
  };

  const cloneLit = (
    src: THREE.MeshStandardMaterial,
    name: string,
    emissiveHex: number,
    emissiveIntensity: number,
    roughness?: number,
  ): THREE.MeshStandardMaterial => {
    const m = src.clone();
    m.name = name;
    m.onBeforeCompile = src.onBeforeCompile;
    m.customProgramCacheKey = src.customProgramCacheKey;
    m.emissive = new THREE.Color(emissiveHex);
    m.emissiveIntensity = emissiveIntensity;
    if (roughness !== undefined) m.roughness = roughness;
    m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
    return trackMat(m);
  };

  const makeStd = (
    name: string,
    color: number,
    roughness: number,
    metalness: number,
    emissive: number,
    emissiveIntensity: number,
  ): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({
      name,
      color,
      roughness,
      metalness,
      emissive,
      emissiveIntensity,
    });
    m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
    return trackMat(m);
  };

  // Materials (zero dynamic PointLights; warm underground architectural glow)
  const vaultStone = cloneLit(materials.jerusalemLimestone, 'matmoniyos-vault-stone', 0x382a18, 0.52, 0.84);
  const daisMarble = cloneLit(materials.avneiShish, 'matmoniyos-dais-marble', 0x423522, 0.48, 0.34);
  const goldMat = cloneLit(materials.pureGold, 'matmoniyos-gold', 0x735212, 0.38, 0.22);
  const acaciaMat = cloneLit(materials.lebanonCedar, 'matmoniyos-acacia', 0x301a0b, 0.38, 0.72);
  const cutSection = makeStd('matmoniyos-cut-section', 0x564736, 0.90, 0.02, 0x3e3225, 0.62);
  const earthSkirt = makeStd('matmoniyos-earth-skirt', 0x2f251b, 0.96, 0.0, 0x1a140e, 0.52);
  const oliveWoodMat = makeStd('matmoniyos-olivewood', 0x8f6638, 0.72, 0.04, 0x26180a, 0.34);
  const blossomMat = makeStd('matmoniyos-blossom', 0xffe4df, 0.58, 0.02, 0x4c342e, 0.38);

  const beamOuterMat = trackMat(
    new THREE.MeshBasicMaterial({
      name: 'matmoniyos-shaft-outer',
      color: 0xffc857,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      fog: false,
    }),
  );
  const beamCoreMat = trackMat(
    new THREE.MeshBasicMaterial({
      name: 'matmoniyos-shaft-core',
      color: 0xfff3c4,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      fog: false,
    }),
  );
  const glowHaloMat = trackMat(
    new THREE.MeshBasicMaterial({
      name: 'matmoniyos-warm-glow',
      color: 0xffd27a,
      transparent: true,
      opacity: 0.10,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      fog: false,
    }),
  );
  const moteMat = trackMat(
    new THREE.MeshBasicMaterial({
      name: 'matmoniyos-motes',
      color: 0xffe8a3,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );

  const addBox = (
    parent: THREE.Object3D,
    mat: THREE.Material,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    tile?: readonly [number, number],
  ): THREE.Mesh => {
    const raw = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate(
      (x0 + x1) / 2,
      (y0 + y1) / 2,
      (z0 + z1) / 2,
    );
    const geo = tile ? applyBoxUV(raw, tile) : raw;
    if (geo !== raw) raw.dispose();
    trackGeo(geo);
    const mesh = new THREE.Mesh(geo, mat);
    parent.add(mesh);
    return mesh;
  };

  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
  ): THREE.Mesh => {
    trackGeo(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // ---------------------------------------------------------------------------
  // 1. SUBTERRANEAN CUTAWAY CHAMBER (x ∈ [-133, -115], y ∈ [-16, -6], z ∈ [-9, 9])
  // Open along South & East edges so `MATMONIYOS_CAMERA` has
  // an unobstructed view of the dais, stairs, vault ribs & descending beam.
  // ---------------------------------------------------------------------------
  const vaultGroup = new THREE.Group();
  vaultGroup.name = 'matmoniyos-vault-elevated';
  vaultGroup.position.y = VAULT_ELEVATION;
  group.add(vaultGroup);

  const chamber = new THREE.Group();
  chamber.name = 'matmoniyos-chamber';
  vaultGroup.add(chamber);

  // Dressed limestone floor & dark geological cutaway plinth beneath (bottom at -13.50 amos = -6.48 m > -6.50 m Stage 1)
  addBox(chamber, vaultStone, -133, -115, -16.25, -16.0, -9, 9, LIMESTONE_TILE);
  addBox(chamber, cutSection, -133.2, -114.8, -16.25, -16.02, -9.2, 9.2);
  // Subtle inlaid marble floor border around the central dais
  addBox(chamber, daisMarble, -128.4, -119.4, -16.01, -15.96, -4.6, 4.6, MARBLE_TILE);

  // West rear wall (x ∈ [-133, -131.8]) & North wall (z ∈ [-9, -7.8])
  addBox(chamber, vaultStone, -133.0, -131.8, -16.0, -8.8, -9.0, 9.0, LIMESTONE_TILE);
  addBox(chamber, vaultStone, -131.8, -115.0, -16.0, -8.8, -9.0, -7.8, LIMESTONE_TILE);

  // Matte dark-earth subterranean backdrop skirt sealing exterior void & distant city windows
  // behind the west, north, north-east, and beneath the south/east cutaway edges (FrontSide solid slabs, zero PointLights).
  // Skirt slabs extend down to y0 = -24.0 while the chamber floor stays strictly at y0 = -16.25 (above Stage 1 -6.50 m).
  addBox(chamber, earthSkirt, -135.5, -133.05, -24.0, -2.6, -16.0, 18.0);
  addBox(chamber, earthSkirt, -133.05, -108.0, -24.0, -2.6, -16.0, -9.05);
  addBox(chamber, earthSkirt, -115.0, -108.0, -24.0, -2.6, -9.05, -6.05);
  // Dark-earth cutaway aprons 0.03 amah below the floor plinth (y = -16.25) to prevent z-fighting and seal desktop BL + mobile BR rays.
  addBox(chamber, earthSkirt, -135.5, -108.0, -24.0, -16.28, 9.0, 18.0);
  addBox(chamber, earthSkirt, -115.0, -108.0, -24.0, -16.28, -6.05, 9.0);

  // North-East corner cutaway pier framing the upper stairs without blocking SE rays
  addBox(chamber, vaultStone, -116.3, -115.0, -16.0, -8.8, -9.0, -6.0, LIMESTONE_TILE);
  addBox(chamber, cutSection, -116.3, -115.0, -16.0, -8.8, -6.0, -5.85);

  // Low South & East cutaway curb rims framing the architectural cross-section
  addBox(chamber, cutSection, -133.0, -115.0, -16.0, -15.55, 8.65, 9.0);
  addBox(chamber, cutSection, -115.35, -115.0, -16.0, -15.55, -6.0, 9.0);
  addBox(chamber, cutSection, -133.0, -132.85, -16.0, -8.8, 8.92, 9.08);

  // Pilasters along West & North walls plus horizontal springline cornice at y = -8.8
  for (const pz of [-6.4, -2.2, 2.2, 6.4]) {
    addBox(chamber, daisMarble, -131.8, -131.35, -16.0, -8.8, pz - 0.35, pz + 0.35, MARBLE_TILE);
  }
  for (const px of [-129.0, -124.0, -119.0]) {
    addBox(chamber, daisMarble, px - 0.35, px + 0.35, -16.0, -8.8, -7.8, -7.45, MARBLE_TILE);
  }
  addBox(chamber, daisMarble, -131.8, -131.2, -9.05, -8.65, -8.0, 8.8, MARBLE_TILE);
  addBox(chamber, daisMarble, -131.8, -115.0, -9.05, -8.65, -7.8, -7.25, MARBLE_TILE);

  // Ribbed barrel-vault ceiling (y ∈ [-9.0, -6.0]) cut open cleanly south of z = +4.2
  // and east of x = -116.5, with a central circular oculus around (-124, -6, 0).
  const vaultZ0 = -8.2;
  const vaultZ1 = 4.2;
  const vaultArchY = (z: number): number => {
    const u = THREE.MathUtils.clamp(z / 8.2, -1, 1);
    return -6.0 - 2.9 * u * u;
  };
  const vaultSegsZ = 20;
  const vaultSegsX = 18;
  const xMinV = -132.8;
  const xMaxV = -116.4;
  const vaultPos: number[] = [];
  const vaultIdx: number[] = [];
  const oculusR = 2.05;

  const dxV = (xMaxV - xMinV) / vaultSegsX;
  const dzV = (vaultZ1 - vaultZ0) / vaultSegsZ;
  const isOculus = (ix: number, iz: number): boolean => {
    const xc = xMinV + (ix + 0.5) * dxV;
    const zc = vaultZ0 + (iz + 0.5) * dzV;
    return Math.hypot(xc + 124, zc) < oculusR;
  };
  const pushQuad = (
    p0: readonly [number, number, number],
    p1: readonly [number, number, number],
    p2: readonly [number, number, number],
    p3: readonly [number, number, number],
  ): void => {
    const b = vaultPos.length / 3;
    vaultPos.push(...p0, ...p1, ...p2, ...p3);
    vaultIdx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  for (let ix = 0; ix < vaultSegsX; ix++) {
    const x0 = xMinV + ix * dxV;
    const x1 = x0 + dxV;
    for (let iz = 0; iz < vaultSegsZ; iz++) {
      if (isOculus(ix, iz)) continue;
      const z0 = vaultZ0 + iz * dzV;
      const z1 = z0 + dzV;
      const y00 = vaultArchY(z0);
      const y10 = vaultArchY(z1);
      const thick = 0.55;
      // Underside arch face + upper extrados face
      pushQuad([x0, y00, z0], [x1, y00, z0], [x1, y10, z1], [x0, y10, z1]);
      pushQuad([x0, y00 + thick, z0], [x0, y10 + thick, z1], [x1, y10 + thick, z1], [x1, y00 + thick, z0]);
      // Solid cutaway section edges (south cutaway z1, east cutaway x1, and oculus rim)
      if (iz === vaultSegsZ - 1 || isOculus(ix, iz + 1)) {
        pushQuad([x0, y10, z1], [x1, y10, z1], [x1, y10 + thick, z1], [x0, y10 + thick, z1]);
      }
      if (iz > 0 && isOculus(ix, iz - 1)) {
        pushQuad([x1, y00, z0], [x0, y00, z0], [x0, y00 + thick, z0], [x1, y00 + thick, z0]);
      }
      if (ix === vaultSegsX - 1 || isOculus(ix + 1, iz)) {
        pushQuad([x1, y00, z0], [x1, y00 + thick, z0], [x1, y10 + thick, z1], [x1, y10, z1]);
      }
      if (ix > 0 && isOculus(ix - 1, iz)) {
        pushQuad([x0, y10, z1], [x0, y10 + thick, z1], [x0, y00 + thick, z0], [x0, y00, z0]);
      }
    }
  }
  const vaultShellRaw = new THREE.BufferGeometry();
  vaultShellRaw.setAttribute('position', new THREE.Float32BufferAttribute(vaultPos, 3));
  vaultShellRaw.setIndex(vaultIdx);
  vaultShellRaw.computeVertexNormals();
  const vaultShellGeo = applyBoxUV(vaultShellRaw, LIMESTONE_TILE);
  vaultShellRaw.dispose();
  addMesh(chamber, vaultShellGeo, vaultStone);

  // 4 sculpted transverse limestone arch ribs spanning under the vault
  for (const rx of [-131.2, -127.0, -121.0, -117.0]) {
    const ribPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 18; i++) {
      const z = THREE.MathUtils.lerp(vaultZ0, vaultZ1, i / 18);
      ribPts.push(new THREE.Vector3(rx, vaultArchY(z) - 0.14, z));
    }
    const ribCurve = new THREE.CatmullRomCurve3(ribPts);
    const ribRaw = new THREE.TubeGeometry(ribCurve, 22, 0.28, 8, false);
    const ribGeo = applyBoxUV(ribRaw, MARBLE_TILE);
    ribRaw.dispose();
    addMesh(chamber, ribGeo, daisMarble);
  }

  // Carved oculus stone collar at vault crown (x = -124, y = -6.0, z = 0)
  const oculusCollar = new THREE.TorusGeometry(oculusR + 0.15, 0.24, 10, 28);
  oculusCollar.rotateX(Math.PI / 2);
  addMesh(chamber, oculusCollar, daisMarble, -124, -6.02, 0);

  // ---------------------------------------------------------------------------
  // 2. WINDING LABYRINTHINE STONE STAIRCASE (Matmoniyos Amukos VaAkalakalos)
  // Curves along North/East vault perimeter from y = -6.0 down to y = -15.4
  // ---------------------------------------------------------------------------
  const stairsGroup = new THREE.Group();
  stairsGroup.name = 'matmoniyos-labyrinth-stairs';
  chamber.add(stairsGroup);

  const buildStairFlight = (
    xFrom: number,
    xTo: number,
    yFrom: number,
    yTo: number,
    zCenter: number,
    widthZ: number,
    steps: number,
  ): void => {
    const dx = (xTo - xFrom) / steps;
    const dy = (yTo - yFrom) / steps;
    for (let i = 0; i < steps; i++) {
      const sx0 = Math.min(xFrom + i * dx, xFrom + (i + 1) * dx);
      const sx1 = Math.max(xFrom + i * dx, xFrom + (i + 1) * dx);
      const topY = yFrom + (i + 1) * dy;
      const baseY = Math.min(yFrom, yTo) - 0.35;
      // 0.02 amah X overlap closes vertical hairline seams; tiny alternating Z inset prevents coplanar side z-fighting.
      const zInset = (i % 2) * 0.001;
      addBox(
        stairsGroup,
        vaultStone,
        sx0 - 0.01,
        sx1 + 0.01,
        Math.max(-16.0, baseY),
        topY,
        zCenter - widthZ / 2 + zInset,
        zCenter + widthZ / 2 - zInset,
        LIMESTONE_TILE,
      );
      // Dressed step nosing
      addBox(
        stairsGroup,
        daisMarble,
        sx0 - 0.02,
        sx1 + 0.02,
        topY - 0.09,
        topY + 0.01,
        zCenter - widthZ / 2 - 0.02,
        zCenter + widthZ / 2 + 0.02,
        MARBLE_TILE,
      );
    }
  };

  // Upper flight: descending East along upper North wall (y = -6.0 -> -9.2)
  buildStairFlight(-129.5, -121.0, -6.0, -9.2, -7.1, 1.35, 9);
  // North-East turning landing at y = -9.2
  addBox(stairsGroup, vaultStone, -121.0, -116.3, -12.8, -9.2, -7.8, -5.0, LIMESTONE_TILE);
  addBox(stairsGroup, daisMarble, -121.0, -116.3, -9.22, -9.12, -7.8, -5.0, MARBLE_TILE);

  // Middle switchback flight: descending West along z = -5.5 (y = -9.2 -> -12.4)
  buildStairFlight(-118.4, -126.8, -9.2, -12.4, -5.55, 1.25, 9);
  // West turning landing at y = -12.4
  addBox(stairsGroup, vaultStone, -130.6, -126.8, -16.0, -12.4, -7.75, -4.3, LIMESTONE_TILE);
  addBox(stairsGroup, daisMarble, -130.6, -126.8, -12.42, -12.32, -7.75, -4.3, MARBLE_TILE);

  // Lower flight: descending East to chamber floor (y = -12.4 -> -15.4 -> floor -16.0)
  buildStairFlight(-126.8, -118.2, -12.4, -15.4, -4.55, 1.15, 10);
  // Bottom landing step to floor (-15.4 -> -16.0)
  addBox(stairsGroup, daisMarble, -118.2, -116.6, -16.0, -15.68, -5.15, -3.95, MARBLE_TILE);
  // Supporting arched undercroft wall & low stone parapet along the inner stair edge
  addBox(stairsGroup, vaultStone, -126.8, -118.2, -16.0, -14.8, -4.08, -3.86, LIMESTONE_TILE);

  // Eastern winding branch toward Lishkas Dir HaEitzim (NE corner of Ezras Nashim), reconciling the
  // two Chazal traditions on where King Yoshiyahu concealed the Aron HaBris: Yoma 53b (beneath the Devir)
  // vs. Shekalim 6:1–2 / Yoma 54a (beneath Lishkas Dir HaEitzim). Positioned north of the cutaway camera ray.
  {
    const branch = new THREE.Group();
    branch.name = 'matmoniyos-dir-haeitzim-branch';
    chamber.add(branch);
    const [bx0, bx1, bz0, bz1] = [-115.2, -109.2, -5.6, -2.6];
    const [byFloor, bySpring, byCrown] = [-16.0, -12.8, -11.4];
    // Stepped ascending floor leading east toward Dir HaEitzim (5 stone treads).
    for (let i = 0; i < 5; i++) {
      const sx0 = bx0 + i * 1.15;
      const sx1 = sx0 + 1.17;
      const sy = byFloor + (i + 1) * 0.36;
      addBox(branch, vaultStone, sx0, sx1, byFloor - 0.12, sy, bz0, bz1, LIMESTONE_TILE);
      addBox(branch, daisMarble, sx0 - 0.02, sx1 + 0.02, sy - 0.08, sy + 0.01, bz0, bz1, MARBLE_TILE);
    }
    // Flanking stone walls, arched threshold jambs & east cutaway frame
    addBox(branch, vaultStone, bx0, bx1, byFloor - 0.12, byCrown + 0.45, bz0 - 0.45, bz0, LIMESTONE_TILE);
    addBox(branch, vaultStone, bx0, bx1, byFloor - 0.12, byCrown + 0.45, bz1, bz1 + 0.45, LIMESTONE_TILE);
    for (const sz of [bz0, bz1 - 0.32]) {
      addBox(branch, daisMarble, bx0 - 0.18, bx0 + 0.35, byFloor, bySpring, sz, sz + 0.32, MARBLE_TILE);
    }
    // Barrel vault ceiling along X axis
    const halfZ = (bz1 - bz0) / 2;
    const rise = byCrown - bySpring;
    const shell = new THREE.Shape();
    shell.moveTo(-(halfZ + 0.45), 0);
    shell.lineTo(-(halfZ + 0.45), rise + 0.45);
    shell.lineTo(halfZ + 0.45, rise + 0.45);
    shell.lineTo(halfZ + 0.45, 0);
    shell.lineTo(halfZ, 0);
    for (let i = 0; i <= 12; i++) {
      const ang = (i / 12) * Math.PI;
      shell.lineTo(Math.cos(ang) * halfZ, Math.sin(ang) * rise);
    }
    shell.closePath();
    const bVaultRaw = new THREE.ExtrudeGeometry(shell, { depth: bx1 - bx0, bevelEnabled: false, curveSegments: 12 });
    bVaultRaw.rotateY(Math.PI / 2);
    bVaultRaw.translate(bx0, bySpring, (bz0 + bz1) / 2);
    const bVaultGeo = applyBoxUV(bVaultRaw, LIMESTONE_TILE);
    bVaultRaw.dispose();
    addMesh(branch, bVaultGeo, vaultStone);
    // Warm amber cutaway arch lintel glow marking the eastern Dir HaEitzim branch (zero PointLights!)
    const branchGlow = new THREE.CircleGeometry(1.15, 20);
    branchGlow.rotateY(-Math.PI / 2);
    addMesh(branch, branchGlow, glowHaloMat, bx1 - 0.25, byFloor + 2.4, (bz0 + bz1) / 2);
  }

  // ---------------------------------------------------------------------------
  // 3. TRANSLUCENT VERTICAL GOLDEN ALIGNMENT SHAFT (y = -3.25 .. +9.0 at [-124, 0])
  // Directly beneath Even HaShtiyah!
  // ---------------------------------------------------------------------------
  const shaftGroup = new THREE.Group();
  shaftGroup.name = 'matmoniyos-alignment-shaft';
  group.add(shaftGroup);

  const shaftBot = -6.0 + VAULT_ELEVATION;
  const shaftTop = 9.0;
  const shaftH = shaftTop - shaftBot;
  const shaftMidY = (shaftBot + shaftTop) / 2;

  const outerShaft = new THREE.CylinderGeometry(1.38, 1.85, shaftH, 24, 1, true);
  addMesh(shaftGroup, outerShaft, beamOuterMat, -124, shaftMidY, 0);

  const coreShaft = new THREE.CylinderGeometry(0.42, 0.70, shaftH, 20, 1, true);
  addMesh(shaftGroup, coreShaft, beamCoreMat, -124, shaftMidY, 0);

  // Warm ambient light cone radiating down onto the sacred dais (zero PointLights!)
  const chamberCone = new THREE.CylinderGeometry(1.65, 3.85, 9.2, 24, 1, true);
  addMesh(vaultGroup, chamberCone, glowHaloMat, -124, -10.6, 0);

  // Subtle horizontal golden alignment rings along the vertical shaft
  for (const ry of [shaftBot + 0.2, 0.5, 4.5, 8.75]) {
    const ringR = THREE.MathUtils.lerp(1.85, 1.38, (ry - shaftBot) / shaftH);
    const ringGeo = new THREE.TorusGeometry(ringR, 0.045, 8, 28);
    ringGeo.rotateX(Math.PI / 2);
    addMesh(shaftGroup, ringGeo, beamCoreMat, -124, ry, 0);
  }

  // Soft floor glow disc beneath the Ark dais
  const floorGlow = new THREE.CircleGeometry(4.4, 28);
  floorGlow.rotateX(-Math.PI / 2);
  addMesh(vaultGroup, floorGlow, glowHaloMat, -124.2, -15.17, 0.2);

  // ---------------------------------------------------------------------------
  // 4. DRESSED CENTRAL STONE DAIS & FIVE HIDDEN TREASURES
  // ---------------------------------------------------------------------------
  const dais = new THREE.Group();
  dais.name = 'matmoniyos-dais';
  vaultGroup.add(dais);

  // Two-tier dressed marble dais ending at y = -15.2
  addBox(dais, daisMarble, -127.0, -120.8, -16.0, -15.6, -3.55, 3.55, MARBLE_TILE);
  addBox(dais, daisMarble, -126.4, -121.35, -15.6, -15.2, -3.05, 3.05, MARBLE_TILE);
  addBox(dais, goldMat, -126.44, -121.31, -15.26, -15.19, -3.09, 3.09);

  const daisTopY = -15.2;

  // All 5 concealed relics live under `relicsRoot` so they batch separately from the carved chamber & stone dais
  // and can be hidden cleanly under R' Eliezer & R' Shimon ben Yochai's opinion (Yoma 53b, `exiled_bavel`).
  const relicsRoot = new THREE.Group();
  relicsRoot.name = 'matmoniyos-relics-build';
  dais.add(relicsRoot);

  // --- (A) Golden Aron HaBris with Zer Zahav, Badim poles & Cheruvim --------
  const aron = new THREE.Group();
  aron.name = 'matmoniyos-aron-habris';
  aron.position.set(-124.55, daisTopY, -0.2);
  relicsRoot.add(aron);

  // Stepped golden foot molding + acacia-and-gold chest (1.5 × 1.5 × 2.5 amos)
  addBox(aron, goldMat, -0.82, 0.82, 0, 0.14, -1.32, 1.32);
  addBox(aron, acaciaMat, -0.71, 0.71, 0.14, 1.46, -1.21, 1.21, CEDAR_TILE);
  addBox(aron, goldMat, -0.75, 0.75, 0.14, 1.48, -1.25, 1.25);
  // Recessed decorative gold frame panels on East & West sides
  for (const sx of [-1, 1]) {
    const px0 = sx > 0 ? 0.74 : -0.78;
    const px1 = sx > 0 ? 0.78 : -0.74;
    addBox(aron, goldMat, px0, px1, 0.24, 1.38, -1.12, -0.98);
    addBox(aron, goldMat, px0, px1, 0.24, 1.38, 0.98, 1.12);
    addBox(aron, goldMat, px0, px1, 0.24, 0.38, -1.12, 1.12);
    addBox(aron, goldMat, px0, px1, 1.24, 1.38, -1.12, 1.12);
  }

  // Zer Zahav (golden crown molding rim around the top edge of the Aron)
  addBox(aron, goldMat, -0.83, 0.83, 1.46, 1.60, -1.33, -1.23);
  addBox(aron, goldMat, -0.83, 0.83, 1.46, 1.60, 1.23, 1.33);
  addBox(aron, goldMat, -0.83, -0.73, 1.46, 1.60, -1.25, 1.25);
  addBox(aron, goldMat, 0.73, 0.83, 1.46, 1.60, -1.25, 1.25);
  const beadGeo = trackGeo(new THREE.SphereGeometry(0.055, 8, 6));
  for (let i = -5; i <= 5; i++) {
    for (const sx of [-0.78, 0.78]) {
      const beadMesh = new THREE.Mesh(beadGeo, goldMat);
      beadMesh.position.set(sx, 1.62, i * 0.23);
      aron.add(beadMesh);
    }
  }

  // Golden Kapores lid (1.5 × 2.5 × 1 tefach ≈ 0.17 amos)
  const lidTop = ARON.size[1] + ARON.kapores.size[1];
  addBox(aron, goldMat, -0.78, 0.78, ARON.size[1], lidTop, -1.28, 1.28);

  // Twin Badim carrying poles running East–West + 4 rings
  for (const sz of [-0.56, 0.56]) {
    for (const sx of [-0.76, 0.76]) {
      const ring = new THREE.TorusGeometry(0.09, 0.025, 8, 14);
      ring.rotateY(Math.PI / 2);
      addMesh(aron, ring, goldMat, sx, 0.92, sz);
    }
    const pole = new THREE.CylinderGeometry(0.052, 0.052, 5.4, 12);
    pole.rotateZ(Math.PI / 2);
    addMesh(aron, pole, goldMat, 0.15, 0.92, sz);
    for (const endX of [-2.55, 2.85]) {
      const finial = new THREE.SphereGeometry(0.075, 10, 8);
      addMesh(aron, finial, goldMat, endX, 0.92, sz);
    }
  }

  // Keep the sculpt's room detail and vertex shading in the chamber light.
  // Only the two heads need separate batches to turn toward the Heichal.
  const cheruvGold = cloneLit(materials.pureGold, 'matmoniyos-cheruvim', 0x735212, 0.38, 0.27);
  cheruvGold.vertexColors = true;
  const heads = ARON.cheruvim.map((c, i) => {
    const close = new THREE.Group();
    const room = at(aron, [0, lidTop, c.position[2]]);
    const [, head] = kaporesCheruv(close, room, cheruvGold, i);
    close.traverse((part) => {
      if (part instanceof THREE.Mesh) part.geometry.dispose();
    });
    room.traverse((part) => {
      if (part instanceof THREE.Mesh) trackGeo(part.geometry);
    });
    const parts: THREE.Mesh[] = [];
    head.traverse((part) => {
      if (part instanceof THREE.Mesh) parts.push(part);
    });
    room.updateWorldMatrix(true, true);
    const pivot = new THREE.Mesh(mergeRigidParts(room, parts), cheruvGold);
    pivot.position.copy(group.worldToLocal(room.getWorldPosition(new THREE.Vector3())));
    pivot.userData.cheruvTurn = -Math.sign(c.position[2]) * Math.PI / 2;
    head.removeFromParent();
    return pivot;
  });

  // --- (B) Tzintzenes HaMan (Golden Jar of Manna) ----------------------------
  const mannaJar = new THREE.Group();
  mannaJar.name = 'matmoniyos-tzintzenes-haman';
  mannaJar.position.set(-122.25, daisTopY, 1.58);
  relicsRoot.add(mannaJar);

  const jarProfile = [
    [0.0, 0.0],
    [0.24, 0.0],
    [0.26, 0.05],
    [0.18, 0.12],
    [0.32, 0.28],
    [0.34, 0.50],
    [0.28, 0.68],
    [0.17, 0.82],
    [0.22, 0.88],
    [0.21, 0.94],
    [0.11, 1.02],
    [0.05, 1.08],
    [0.07, 1.13],
    [0.0, 1.16],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  addMesh(mannaJar, new THREE.LatheGeometry(jarProfile, 22), goldMat);
  for (const s of [-1, 1]) {
    const handle = new THREE.TorusGeometry(0.11, 0.022, 8, 14);
    addMesh(mannaJar, handle, goldMat, s * 0.29, 0.70, 0);
  }

  // --- (C) Shemen HaMishchah (Golden Anointing Oil Flask) -------------------
  const oilFlask = new THREE.Group();
  oilFlask.name = 'matmoniyos-shemen-hamishchah';
  oilFlask.position.set(-121.95, daisTopY, 0.42);
  relicsRoot.add(oilFlask);

  const flaskProfile = [
    [0.0, 0.0],
    [0.20, 0.0],
    [0.22, 0.04],
    [0.16, 0.10],
    [0.28, 0.26],
    [0.27, 0.42],
    [0.16, 0.58],
    [0.09, 0.72],
    [0.13, 0.84],
    [0.09, 0.88],
    [0.04, 0.95],
    [0.0, 1.00],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  addMesh(oilFlask, new THREE.LatheGeometry(flaskProfile, 20), goldMat);
  const flaskHandleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.11, 0.76, 0),
    new THREE.Vector3(-0.27, 0.72, 0),
    new THREE.Vector3(-0.29, 0.50, 0),
    new THREE.Vector3(-0.24, 0.36, 0),
  ]);
  addMesh(oilFlask, new THREE.TubeGeometry(flaskHandleCurve, 12, 0.022, 7, false), goldMat);

  // --- (D) Mateh Aharon (Almond-wood staff with blossoms & almonds) ----------
  const mateh = new THREE.Group();
  mateh.name = 'matmoniyos-mateh-aharon';
  mateh.position.set(-122.35, daisTopY, -1.52);
  relicsRoot.add(mateh);

  // Two low golden cradle rests supporting the blossoming staff
  for (const cz of [-0.72, 0.72]) {
    addBox(mateh, goldMat, -0.14, 0.14, 0.0, 0.11, cz - 0.05, cz + 0.05);
  }
  const staffCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.14, -1.25),
    new THREE.Vector3(-0.04, 0.14, -0.35),
    new THREE.Vector3(0.03, 0.15, 0.45),
    new THREE.Vector3(0.01, 0.18, 1.25),
  ]);
  addMesh(mateh, new THREE.TubeGeometry(staffCurve, 18, 0.052, 9, false), oliveWoodMat);

  // Sprouting twigs, sculpted almond pods, and 5-petal almond blossoms
  const twigSpots: readonly [number, number, number][] = [
    [-0.25, 0.18, 1],
    [0.15, -0.20, -1],
    [0.52, 0.22, 1],
    [0.88, -0.18, -1],
  ];
  for (const [tz, dx, s] of twigSpots) {
    const twigCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.16, tz),
      new THREE.Vector3(dx * 0.5, 0.24, tz + 0.12),
      new THREE.Vector3(dx, 0.34, tz + 0.24),
    ]);
    addMesh(mateh, new THREE.TubeGeometry(twigCurve, 8, 0.015, 6, false), oliveWoodMat);

    // Sculpted almond nut pod
    const pod = new THREE.SphereGeometry(0.05, 8, 6);
    pod.scale(0.65, 1.25, 0.65);
    pod.rotateZ(s * 0.4);
    addMesh(mateh, pod, oliveWoodMat, dx * 0.62, 0.27, tz + 0.14);

    // 5-petal almond blossom with golden stamen center
    const bloom = new THREE.Group();
    bloom.position.set(dx, 0.35, tz + 0.24);
    mateh.add(bloom);
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * TAU;
      const petal = new THREE.SphereGeometry(0.036, 7, 5);
      petal.scale(0.75, 0.35, 1.25);
      petal.translate(Math.sin(a) * 0.044, 0, Math.cos(a) * 0.044);
      addMesh(bloom, petal, blossomMat);
    }
    addMesh(bloom, new THREE.SphereGeometry(0.025, 7, 5), goldMat);
  }

  // --- (E) Argaz of the Plishtim (Golden coffer beside the Ark) -------------
  const argaz = new THREE.Group();
  argaz.name = 'matmoniyos-argaz-plishtim';
  argaz.position.set(-124.25, daisTopY, 2.15);
  relicsRoot.add(argaz);

  addBox(argaz, goldMat, -0.58, 0.58, 0.0, 0.10, -0.44, 0.44);
  addBox(argaz, acaciaMat, -0.50, 0.50, 0.10, 0.64, -0.37, 0.37, CEDAR_TILE);
  addBox(argaz, goldMat, -0.54, 0.54, 0.10, 0.66, -0.41, 0.41);
  // Corner pilasters, bevelled lid & clasp
  for (const sx of [-0.53, 0.53]) {
    for (const sz of [-0.40, 0.40]) {
      addBox(argaz, goldMat, sx - 0.05, sx + 0.05, 0.08, 0.68, sz - 0.05, sz + 0.05);
    }
  }
  addBox(argaz, goldMat, -0.58, 0.58, 0.66, 0.78, -0.45, 0.45);
  addBox(argaz, goldMat, -0.46, 0.46, 0.78, 0.88, -0.34, 0.34);
  addBox(argaz, goldMat, -0.08, 0.08, 0.52, 0.72, 0.41, 0.47);

  // ---------------------------------------------------------------------------
  // 5. RISING GOLDEN MOTES FOR SUBTLE SHIMMER IN update(elapsed)
  // ---------------------------------------------------------------------------
  // The vault is one pick target. All its static surfaces are opaque or additive,
  // and none cast outdoor shadows. Keep their original normals and projected UVs.
  // Batch chamber/dais separately from the 5 relics so `setAronFate('exiled_bavel')`
  // leaves the carved subterranean vault and empty dais cleanly visible.
  group.updateMatrixWorld(true);
  const staticBatches = new Map<THREE.Material, THREE.Mesh[]>();
  const relicBatches = new Map<THREE.Material, THREE.Mesh[]>();
  const isRelicMesh = (obj: THREE.Object3D): boolean => {
    for (let cur: THREE.Object3D | null = obj; cur; cur = cur.parent) {
      if (cur === relicsRoot) return true;
    }
    return false;
  };
  group.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const targetMap = isRelicMesh(object) ? relicBatches : staticBatches;
    let parts = targetMap.get(object.material);
    if (!parts) targetMap.set(object.material, (parts = []));
    parts.push(object);
  });
  const originals = geometries.splice(0);
  for (const [material, parts] of staticBatches) {
    const mesh = new THREE.Mesh(trackGeo(mergeRigidParts(group, parts)), material);
    mesh.name = material.name;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  const relicDisplayGroup = new THREE.Group();
  relicDisplayGroup.name = 'matmoniyos-relics';
  relicDisplayGroup.matrixAutoUpdate = false;
  for (const [material, parts] of relicBatches) {
    const mesh = new THREE.Mesh(trackGeo(mergeRigidParts(group, parts)), material);
    mesh.name = `${material.name}-relic`;
    mesh.matrixAutoUpdate = false;
    relicDisplayGroup.add(mesh);
  }
  for (const head of heads) {
    trackGeo(head.geometry);
    relicDisplayGroup.add(head);
  }
  group.add(relicDisplayGroup);
  group.remove(vaultGroup, shaftGroup);
  for (const geometry of originals) geometry.dispose();
  staticBatches.clear();
  relicBatches.clear();
  group.matrixAutoUpdate = false;

  const moteGeo = trackGeo(new THREE.SphereGeometry(0.065, 6, 5));
  const motes: MoteState[] = [];
  const sparks = new THREE.InstancedMesh(moteGeo, moteMat, 22);
  sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sparks.boundingBox = new THREE.Box3(new THREE.Vector3(-126, -13, -2), new THREE.Vector3(-122, 10, 2));
  sparks.boundingSphere = sparks.boundingBox.getBoundingSphere(new THREE.Sphere());
  group.add(sparks);
  // The scene has a fixed transform. Propagate the amah scale to the new
  // batches once, before the first renderer and picker traversal.
  group.updateMatrixWorld(true);
  const transform = new THREE.Matrix4();
  for (let i = 0; i < sparks.count; i++) {
    const angle = (i / 22) * TAU * 2.3;
    const radius = 0.25 + ((i * 7) % 11) * 0.12;
    const isHighShaft = i % 3 === 0;
    motes.push({
      baseX: -124 + Math.cos(angle) * radius * 0.4,
      baseZ: Math.sin(angle) * radius * 0.4,
      yMin: isHighShaft ? shaftBot : -15.0 + VAULT_ELEVATION,
      ySpan: isHighShaft ? shaftH - 0.5 : 8.5,
      speed: 0.38 + (i % 5) * 0.09,
      phase: i * 1.37,
      orbitR: radius,
    });
  }

  let disposed = false;

  return {
    group,
    setAronFate(mode: AronFateOption): void {
      if (disposed) return;
      relicDisplayGroup.visible = mode === 'hidden_under_devir';
    },
    update(elapsed: number): void {
      if (disposed || !group.visible) return;
      beamOuterMat.opacity = 0.12 + 0.035 * Math.sin(elapsed * 1.9);
      beamCoreMat.opacity = 0.23 + 0.055 * Math.sin(elapsed * 2.5 + 0.7);
      glowHaloMat.opacity = 0.085 + 0.025 * Math.cos(elapsed * 1.6);
      cheruvGold.emissiveIntensity = goldMat.emissiveIntensity = 0.34 + 0.07 * Math.sin(elapsed * 1.5);
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i]!;
        const progress = ((elapsed * m.speed + m.phase) % m.ySpan + m.ySpan) % m.ySpan;
        const y = m.yMin + progress;
        const sway = elapsed * 0.55 + m.phase;
        transform.setPosition(
          m.baseX + Math.cos(sway) * m.orbitR * 0.35,
          y,
          m.baseZ + Math.sin(sway * 1.15) * m.orbitR * 0.35,
        );
        sparks.setMatrixAt(i, transform);
      }
      sparks.instanceMatrix.needsUpdate = true;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      group.clear();
      sparks.dispose();
      for (const g of geometries) g.dispose();
      for (const m of ownedMaterials) m.dispose();
      geometries.length = 0;
      ownedMaterials.length = 0;
      motes.length = 0;
    },
  };
}
