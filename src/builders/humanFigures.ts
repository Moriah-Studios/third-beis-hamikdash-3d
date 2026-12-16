/**
 * High-Detail Sculpted & Fabric-Textured Human Figure Builder
 * shared by the lazy-loaded Playthrough World and Tanach/Gemara Story Cast.
 *
 * Zero bytes at initial startup (only imported by lazy chunks).
 * Uses tiny cached procedural CanvasTextures (woven linen, royal brocade, wool suiting,
 * skin with subtle facial shading) + pooled Lathe/Capsule/Tube geometries + TB_NO_POINT_LIGHTS
 * so figures look crafted, expressive, and natural even at close range on `q=low`.
 */
import * as THREE from 'three';

export type DetailedDress =
  | 'kohen'
  | 'kohen_gadol_zahav'
  | 'kohen_gadol_lavan'
  | 'levi'
  | 'king_shlomo'
  | 'king_agrippas'
  | 'tanna_sage'
  | 'woman_shiloh'
  | 'woman_modern'
  | 'child_shmuel'
  | 'child_modern'
  | 'civilian_mishkan'
  | 'civilian_shiloh'
  | 'civilian_rishon'
  | 'civilian_ezra'
  | 'civilian_sheni'
  | 'civilian_shlishi_frum';

export interface DetailedHumanRig {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  handHold: THREE.Group;
  shoulderHold: THREE.Group;
}

const GEM_COLORS: readonly number[] = [
  0xd63638, 0x4ba84a, 0xd8a832,
  0x2c8a72, 0x2a57b8, 0xe8eff5,
  0xd6742a, 0x7b5aa6, 0x9b3a72,
  0x2eb2a4, 0x243447, 0x5c9b6b,
];

/** Procedural woven cloth CanvasTexture (reused across all figures). */
function makeClothTexture(baseHex: string, weaveHex: string, stripeHex?: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle vertical drapery fold gradient
  const grad = ctx.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0.0, 'rgba(0,0,0,0.12)');
  grad.addColorStop(0.18, 'rgba(255,255,255,0.06)');
  grad.addColorStop(0.38, 'rgba(0,0,0,0.09)');
  grad.addColorStop(0.56, 'rgba(255,255,255,0.07)');
  grad.addColorStop(0.78, 'rgba(0,0,0,0.10)');
  grad.addColorStop(1.0, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Fine horizontal & vertical warp/weft grain
  ctx.fillStyle = weaveHex;
  for (let y = 0; y < 128; y += 4) ctx.fillRect(0, y, 128, 1);
  for (let x = 0; x < 128; x += 6) ctx.fillRect(x, 0, 1, 128);

  if (stripeHex) {
    ctx.fillStyle = stripeHex;
    ctx.fillRect(0, 108, 128, 7);
    ctx.fillRect(0, 118, 128, 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Procedural warm skin texture with subtle cheek warmth & depth. */
function makeSkinTexture(baseHex: string, blushHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  // Subtle warmth across mid-face + soft shadow beneath brow/jaw
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(60,30,10,0.10)');
  g.addColorStop(0.35, 'rgba(255,225,200,0.06)');
  g.addColorStop(0.65, blushHex);
  g.addColorStop(1, 'rgba(55,25,10,0.14)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Shared geometry & material cache per scene controller so disposal is 100% clean. */
export class HumanAssetBank {
  private readonly geos = new Map<string, THREE.BufferGeometry>();
  private readonly mats: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  readonly skin: THREE.MeshStandardMaterial;
  readonly skinLight: THREE.MeshStandardMaterial;
  readonly skinNose: THREE.MeshStandardMaterial;
  readonly lipMat: THREE.MeshStandardMaterial;
  readonly eyeWhite: THREE.MeshBasicMaterial;
  readonly eyeIris: THREE.MeshBasicMaterial;
  readonly eyePupil: THREE.MeshBasicMaterial;
  readonly hairDark: THREE.MeshStandardMaterial;
  readonly hairBrown: THREE.MeshStandardMaterial;
  readonly hairGrey: THREE.MeshStandardMaterial;
  readonly linenWhite: THREE.MeshStandardMaterial;
  readonly linenWarm: THREE.MeshStandardMaterial;
  readonly tekheles: THREE.MeshStandardMaterial;
  readonly argaman: THREE.MeshStandardMaterial;
  readonly crimson: THREE.MeshStandardMaterial;
  readonly ochre: THREE.MeshStandardMaterial;
  readonly indigo: THREE.MeshStandardMaterial;
  readonly olive: THREE.MeshStandardMaterial;
  readonly suitBlack: THREE.MeshStandardMaterial;
  readonly suitLapel: THREE.MeshStandardMaterial;
  readonly shirtWhite: THREE.MeshStandardMaterial;
  readonly gold: THREE.MeshStandardMaterial;
  readonly silver: THREE.MeshStandardMaterial;
  readonly bronze: THREE.MeshStandardMaterial;
  readonly leather: THREE.MeshStandardMaterial;
  readonly contactShadow: THREE.MeshBasicMaterial;
  readonly gems: readonly THREE.MeshStandardMaterial[];

  constructor() {
    const trackTex = <T extends THREE.Texture>(t: T): T => { this.textures.push(t); return t; };
    const trackMat = <T extends THREE.Material>(m: T): T => { this.mats.push(m); return m; };
    const std = (color: number, roughness = 0.82, metalness = 0.04, map?: THREE.Texture) => {
      const m = trackMat(new THREE.MeshStandardMaterial({ color, roughness, metalness, map }));
      m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
      return m;
    };

    const skinTex = trackTex(makeSkinTexture('#d4a47e', 'rgba(195,112,86,0.14)'));
    const skinLightTex = trackTex(makeSkinTexture('#dfb797', 'rgba(205,122,102,0.15)'));
    const linenTex = trackTex(makeClothTexture('#f6f1e6', 'rgba(135,120,95,0.08)', 'rgba(195,175,135,0.22)'));
    const warmLinenTex = trackTex(makeClothTexture('#e7dbc7', 'rgba(120,100,72,0.09)', 'rgba(140,105,65,0.24)'));
    const royalPurpleTex = trackTex(makeClothTexture('#5d2050', 'rgba(255,215,130,0.08)', 'rgba(232,190,76,0.55)'));
    const royalCrimsonTex = trackTex(makeClothTexture('#96242a', 'rgba(255,215,130,0.08)', 'rgba(232,190,76,0.55)'));
    const tekhelesTex = trackTex(makeClothTexture('#1f568a', 'rgba(255,255,255,0.07)', 'rgba(232,190,76,0.45)'));
    const suitTex = trackTex(makeClothTexture('#181b22', 'rgba(255,255,255,0.035)'));
    const ochreTex = trackTex(makeClothTexture('#c2944a', 'rgba(85,55,20,0.09)', 'rgba(105,40,40,0.3)'));
    const indigoTex = trackTex(makeClothTexture('#2b466a', 'rgba(255,255,255,0.06)', 'rgba(218,185,122,0.38)'));
    const oliveTex = trackTex(makeClothTexture('#556d42', 'rgba(35,45,20,0.09)', 'rgba(205,180,120,0.25)'));

    this.skin = std(0xffffff, 0.70, 0.02, skinTex);
    this.skinLight = std(0xffffff, 0.68, 0.02, skinLightTex);
    this.skinNose = std(0xc99672, 0.72, 0.02);
    this.lipMat = std(0xa86458, 0.65, 0.02);
    this.eyeWhite = trackMat(new THREE.MeshBasicMaterial({ color: 0xf6f2ec }));
    this.eyeIris = trackMat(new THREE.MeshBasicMaterial({ color: 0x3b2718 }));
    this.eyePupil = trackMat(new THREE.MeshBasicMaterial({ color: 0x100b08 }));
    this.hairDark = std(0x271b12, 0.90);
    this.hairBrown = std(0x4b3523, 0.88);
    this.hairGrey = std(0xdad5cb, 0.86);
    this.linenWhite = std(0xffffff, 0.86, 0.02, linenTex);
    this.linenWarm = std(0xffffff, 0.88, 0.02, warmLinenTex);
    this.tekheles = std(0xffffff, 0.74, 0.04, tekhelesTex);
    this.argaman = std(0xffffff, 0.70, 0.08, royalPurpleTex);
    this.crimson = std(0xffffff, 0.70, 0.08, royalCrimsonTex);
    this.ochre = std(0xffffff, 0.84, 0.03, ochreTex);
    this.indigo = std(0xffffff, 0.80, 0.03, indigoTex);
    this.olive = std(0xffffff, 0.84, 0.03, oliveTex);
    this.suitBlack = std(0xffffff, 0.80, 0.04, suitTex);
    this.suitLapel = std(0x101218, 0.48, 0.12);
    this.shirtWhite = std(0xfafaf8, 0.82);
    this.gold = std(0xe6be4c, 0.22, 0.88);
    this.silver = std(0xd8dde4, 0.22, 0.86);
    this.bronze = std(0x9f713a, 0.34, 0.76);
    this.leather = std(0x5a381e, 0.84);
    this.contactShadow = trackMat(new THREE.MeshBasicMaterial({ color: 0x090705, transparent: true, opacity: 0.30, depthWrite: false }));
    this.gems = GEM_COLORS.map((hex) => std(hex, 0.18, 0.28));
  }

  geo(key: string, create: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let g = this.geos.get(key);
    if (!g) { g = create(); this.geos.set(key, g); }
    return g;
  }

  box(w: number, h: number, d: number) { return this.geo(`b:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d)); }
  cyl(rt: number, rb: number, h: number, s = 12) { return this.geo(`c:${rt}:${rb}:${h}:${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s)); }
  capsule(r: number, l: number, cs = 4, rs = 10) { return this.geo(`cap:${r}:${l}:${cs}:${rs}`, () => new THREE.CapsuleGeometry(r, l, cs, rs)); }
  sphere(r: number, ws = 10, hs = 8) { return this.geo(`s:${r}:${ws}:${hs}`, () => new THREE.SphereGeometry(r, ws, hs)); }
  cone(r: number, h: number, s = 8) { return this.geo(`cn:${r}:${h}:${s}`, () => new THREE.ConeGeometry(r, h, s)); }
  torus(r: number, t: number, rs = 6, ts = 16) { return this.geo(`t:${r}:${t}:${rs}:${ts}`, () => new THREE.TorusGeometry(r, t, rs, ts)); }
  circle(r: number, s = 16) { return this.geo(`ci:${r}:${s}`, () => new THREE.CircleGeometry(r, s)); }
  lathe(key: string, pts: readonly (readonly [number, number])[], s = 16) {
    return this.geo(`la:${key}`, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), s));
  }

  dispose(): void {
    for (const g of this.geos.values()) g.dispose();
    this.geos.clear();
    for (const m of this.mats) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}

/** Build a richly detailed, fabric-textured, anatomically proportioned 3D human figure! */
export function buildDetailedHuman(
  bank: HumanAssetBank,
  dress: DetailedDress,
  opts: { elder?: boolean; beardShade?: 'dark' | 'brown' | 'grey' } = {},
): DetailedHumanRig {
  const root = new THREE.Group();
  const isChild = dress === 'child_shmuel' || dress === 'child_modern';
  const isWoman = dress === 'woman_shiloh' || dress === 'woman_modern';
  const isKing = dress === 'king_shlomo' || dress === 'king_agrippas';
  const isKGZahav = dress === 'kohen_gadol_zahav';
  const isKGLavan = dress === 'kohen_gadol_lavan';
  const isKohen = dress === 'kohen' || isKGZahav || isKGLavan;
  const isLevi = dress === 'levi';
  const isFrumModern = dress === 'civilian_shlishi_frum';
  const isSage = dress === 'tanna_sage';
  const elder = opts.elder ?? (isKGZahav || isKGLavan || isSage);

  const skinMat = isWoman || isChild ? bank.skinLight : bank.skin;
  const beardMat = opts.beardShade === 'grey' || elder
    ? bank.hairGrey
    : opts.beardShade === 'brown' ? bank.hairBrown : bank.hairDark;

  const tunicMat = (() => {
    switch (dress) {
      case 'kohen':
      case 'kohen_gadol_zahav':
      case 'kohen_gadol_lavan':
      case 'levi':
      case 'child_shmuel':
        return bank.linenWhite;
      case 'king_shlomo':
        return bank.crimson;
      case 'king_agrippas':
        return bank.argaman;
      case 'woman_shiloh':
        return bank.indigo;
      case 'woman_modern':
        return bank.argaman;
      case 'tanna_sage':
      case 'civilian_sheni':
        return bank.linenWarm;
      case 'civilian_mishkan':
        return bank.ochre;
      case 'civilian_shiloh':
        return bank.olive;
      case 'civilian_rishon':
        return bank.crimson;
      case 'civilian_ezra':
        return bank.indigo;
      case 'civilian_shlishi_frum':
        return bank.suitBlack;
      case 'child_modern':
        return bank.shirtWhite;
    }
  })();

  // Soft ground contact shadow
  const shadow = new THREE.Mesh(bank.circle(isChild ? 0.24 : 0.36, 16), bank.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  // Articulated legs + natural bare feet with arch & toes (halachically barefoot on Har HaBayis!)
  const makeLeg = (xOff: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.82, 0);
    const legMat = isFrumModern || dress === 'child_modern' ? bank.suitBlack : tunicMat;
    const thigh = new THREE.Mesh(bank.capsule(0.068, 0.28, 4, 10), legMat);
    thigh.position.y = -0.21;
    leg.add(thigh);
    const shin = new THREE.Mesh(bank.capsule(0.052, 0.28, 4, 10), isFrumModern || dress === 'child_modern' ? bank.suitBlack : skinMat);
    shin.position.y = -0.54;
    leg.add(shin);
    const foot = new THREE.Mesh(bank.capsule(0.040, 0.095, 4, 8), skinMat);
    foot.rotation.x = Math.PI / 2;
    foot.scale.set(1.05, 1, 0.52);
    foot.position.set(0, -0.785, 0.042);
    leg.add(foot);
    root.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(0.094);
  const rightLeg = makeLeg(-0.094);

  // Sculpted anatomical torso + draped multi-layer garments
  const torso = new THREE.Group();
  torso.position.y = 0.82;
  root.add(torso);

  // Smooth contoured shoulder yoke blending seamlessly into the arms
  const shoulderYoke = new THREE.Mesh(
    bank.capsule(0.092, 0.25, 5, 10),
    isKGZahav ? bank.tekheles : tunicMat,
  );
  shoulderYoke.rotation.z = Math.PI / 2;
  shoulderYoke.scale.set(1, 1, 0.86);
  shoulderYoke.position.set(0, 0.51, 0);
  torso.add(shoulderYoke);

  if (isFrumModern) {
    // Tailored Modern-Day Frum black suit jacket with lapels, white shirt collar, buttons & tzitzis!
    const jacket = new THREE.Mesh(bank.lathe('dh-jacket', [
      [0.20, -0.22], [0.185, -0.02], [0.175, 0.14], [0.192, 0.36], [0.215, 0.51], [0.14, 0.59], [0.062, 0.62],
    ], 18), bank.suitBlack);
    jacket.scale.set(1.06, 1, 0.72);
    torso.add(jacket);

    // Crisp white dress shirt front + folded collar points
    const shirtV = new THREE.Mesh(bank.cone(0.088, 0.30, 6), bank.shirtWhite);
    shirtV.rotation.x = Math.PI;
    shirtV.position.set(0, 0.44, 0.125);
    torso.add(shirtV);
    const collarRing = new THREE.Mesh(bank.cyl(0.070, 0.082, 0.062, 12), bank.shirtWhite);
    collarRing.position.set(0, 0.60, 0);
    torso.add(collarRing);

    // Satin tailored jacket lapels & front buttons
    for (const s of [-1, 1]) {
      const lapel = new THREE.Mesh(bank.box(0.052, 0.28, 0.024), bank.suitLapel);
      lapel.position.set(s * 0.066, 0.42, 0.132);
      lapel.rotation.z = s * -0.22;
      torso.add(lapel);
    }
    const btnGeo = bank.sphere(0.012, 6, 5);
    for (const by of [0.16, 0.05]) {
      const btn = new THREE.Mesh(btnGeo, bank.suitLapel);
      btn.position.set(0, by, 0.138);
      torso.add(btn);
    }
    // Dangling white wool tzitzis strings visible cleanly at both hips!
    for (const s of [-1, 1]) {
      const tzCord = new THREE.Mesh(bank.cyl(0.011, 0.015, 0.22, 6), bank.shirtWhite);
      tzCord.position.set(s * 0.205, -0.26, 0.045);
      tzCord.rotation.z = s * -0.08;
      torso.add(tzCord);
    }
  } else if (dress === 'child_modern') {
    const shirt = new THREE.Mesh(bank.lathe('dh-boy-shirt', [
      [0.18, -0.10], [0.175, 0.16], [0.19, 0.40], [0.205, 0.51], [0.13, 0.59], [0.06, 0.62],
    ], 14), bank.shirtWhite);
    shirt.scale.set(1.02, 1, 0.72);
    torso.add(shirt);
    for (const s of [-1, 1]) {
      const tz = new THREE.Mesh(bank.cyl(0.011, 0.015, 0.20, 6), bank.shirtWhite);
      tz.position.set(s * 0.18, -0.18, 0.04);
      torso.add(tz);
    }
  } else {
    // Graceful fluted/draped woven robe (Kesones / Chaluk / Simlah / Modest dress)
    const robe = new THREE.Mesh(bank.lathe('dh-robe', [
      [0.245, -0.74], [0.22, -0.42], [0.195, -0.06], [0.178, 0.16], [0.195, 0.40], [0.215, 0.51], [0.138, 0.59], [0.062, 0.62],
    ], 18), tunicMat);
    robe.scale.set(1.04, 1, 0.74);
    torso.add(robe);

    // Woven neckline trim
    const neckTrim = new THREE.Mesh(bank.torus(0.078, 0.014, 6, 14), isKing || isKGZahav ? bank.gold : bank.linenWhite);
    neckTrim.rotation.x = Math.PI / 2;
    neckTrim.position.y = 0.60;
    torso.add(neckTrim);
  }

  // Role-specific layered vestments, cloaks, Tallitos, and Bigdei Kehunah!
  if (isKGZahav) {
    // Blue woven Me'il + 12 alternating golden bells & crimson/purple pomegranates around hem
    const meil = new THREE.Mesh(bank.lathe('dh-meil', [
      [0.258, -0.56], [0.228, -0.18], [0.202, 0.18], [0.222, 0.51], [0.145, 0.59],
    ], 18), bank.tekheles);
    meil.scale.set(1.05, 1, 0.75);
    torso.add(meil);

    const bellGeo = bank.sphere(0.018, 7, 6);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const item = new THREE.Mesh(bellGeo, i % 2 === 0 ? bank.gold : (i % 4 === 1 ? bank.crimson : bank.argaman));
      item.position.set(Math.cos(a) * 0.268, -0.56, Math.sin(a) * 0.195);
      torso.add(item);
    }

    // Embroidered Ephod back-apron & golden shoulder clasps with Avnei Shoham (onyx)
    const ephodBelt = new THREE.Mesh(bank.cyl(0.208, 0.214, 0.13, 14), bank.argaman);
    ephodBelt.scale.set(1.05, 1, 0.76);
    ephodBelt.position.y = 0.15;
    torso.add(ephodBelt);
    for (const s of [-1, 1]) {
      const strap = new THREE.Mesh(bank.box(0.044, 0.36, 0.025), bank.gold);
      strap.position.set(s * 0.10, 0.42, 0.145);
      torso.add(strap);
      const shoham = new THREE.Mesh(bank.box(0.056, 0.036, 0.042), bank.gold);
      shoham.position.set(s * 0.125, 0.59, 0.01);
      torso.add(shoham);
    }

    // Gleaming 12-Gem Choshen HaMishpat breastplate!
    const choshen = new THREE.Mesh(bank.box(0.22, 0.22, 0.034), bank.gold);
    choshen.position.set(0, 0.32, 0.165);
    torso.add(choshen);
    const gemGeo = bank.box(0.038, 0.034, 0.018);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 3; col++) {
        const gem = new THREE.Mesh(gemGeo, bank.gems[row * 3 + col]!);
        gem.position.set((col - 1) * 0.06, 0.38 - row * 0.044, 0.184);
        torso.add(gem);
      }
    }
  } else if (isKing) {
    // Royal flowing back cape + broad gold ceremonial baldric + belted waist!
    const cape = new THREE.Mesh(bank.lathe('dh-cape', [
      [0.275, -0.72], [0.24, -0.20], [0.215, 0.25], [0.23, 0.52], [0.15, 0.60],
    ], 16), dress === 'king_shlomo' ? bank.argaman : bank.crimson);
    cape.scale.set(1.06, 1, 0.78);
    cape.position.z = -0.02;
    torso.add(cape);
    const baldric = new THREE.Mesh(bank.box(0.068, 0.68, 0.34), bank.gold);
    baldric.rotation.z = 0.38;
    baldric.position.set(0, 0.25, 0.01);
    torso.add(baldric);
    const royalBelt = new THREE.Mesh(bank.cyl(0.195, 0.20, 0.085, 14), bank.gold);
    royalBelt.scale.set(1.06, 1, 0.78);
    royalBelt.position.y = 0.14;
    torso.add(royalBelt);
  } else if (isKohen || isLevi) {
    // Woven Avnet sash (4-color embroidered for Kohen Hediot, pure white for Bigdei Lavan, purple for Levi)
    const avnetMat = isKGLavan ? bank.linenWhite : isLevi ? bank.argaman : bank.tekheles;
    const avnet = new THREE.Mesh(bank.cyl(0.194, 0.202, 0.15, 16), avnetMat);
    avnet.scale.set(1.05, 1, 0.76);
    avnet.position.y = 0.22;
    torso.add(avnet);
    if (!isKGLavan) {
      // Decorative embroidered stripe along Avnet
      const trim = new THREE.Mesh(bank.cyl(0.198, 0.201, 0.036, 16), bank.crimson);
      trim.scale.set(1.05, 1, 0.76);
      trim.position.y = 0.22;
      torso.add(trim);
    }
  } else if (isWoman) {
    // Modest belted waist + graceful draped outer shawl over both shoulders
    const belt = new THREE.Mesh(bank.cyl(0.185, 0.19, 0.068, 14), bank.ochre);
    belt.scale.set(1.04, 1, 0.74);
    belt.position.y = 0.16;
    torso.add(belt);
    const shawl = new THREE.Mesh(bank.torus(0.208, 0.052, 7, 16), dress === 'woman_shiloh' ? bank.ochre : bank.linenWarm);
    shawl.rotation.x = Math.PI / 2;
    shawl.scale.set(1.06, 0.78, 1);
    shawl.position.y = 0.50;
    torso.add(shawl);
  } else if (!isFrumModern && !isChild) {
    // Period-accurate draped Tallit / Glima mantle with woven clavi, tekheles stripe & 4 tzitzis!
    const tallitMat = isSage || dress === 'civilian_sheni' ? bank.linenWhite : bank.ochre;
    const shoulderDrape = new THREE.Mesh(bank.torus(0.212, 0.048, 7, 16), tallitMat);
    shoulderDrape.rotation.x = Math.PI / 2;
    shoulderDrape.scale.set(1.06, 0.78, 1);
    shoulderDrape.position.y = 0.51;
    torso.add(shoulderDrape);

    const sashDrape = new THREE.Mesh(bank.capsule(0.052, 0.58, 4, 8), tallitMat);
    sashDrape.rotation.z = -0.52;
    sashDrape.position.set(0.02, 0.22, 0.125);
    torso.add(sashDrape);

    const stripe = new THREE.Mesh(bank.box(0.030, 0.62, 0.34), isSage || dress === 'civilian_sheni' ? bank.tekheles : bank.argaman);
    stripe.position.set(0.115, 0.15, 0.01);
    torso.add(stripe);

    const belt = new THREE.Mesh(bank.cyl(0.19, 0.196, 0.068, 14), bank.leather);
    belt.scale.set(1.04, 1, 0.75);
    belt.position.y = 0.14;
    torso.add(belt);

    // 4 knotted corner tzitzis with tekheles thread!
    for (const s of [-1, 1]) {
      const tz = new THREE.Mesh(bank.cyl(0.010, 0.015, 0.18, 6), bank.tekheles);
      tz.position.set(s * 0.215, -0.64, 0.06);
      torso.add(tz);
    }
  }

  // Two-segment articulated arms (upper arm + elbow + forearm + cuff + sculpted palm/thumb!)
  const makeArm = (xOff: number): { arm: THREE.Group; forearm: THREE.Group } => {
    const arm = new THREE.Group();
    arm.position.set(xOff, 0.50, 0);
    const sleeveMat = isKGZahav ? bank.tekheles : tunicMat;

    // Rounded deltoid cap seamlessly joining the shoulder yoke
    const cap = new THREE.Mesh(bank.sphere(0.062, 9, 7), sleeveMat);
    arm.add(cap);

    const upper = new THREE.Mesh(bank.capsule(0.052, 0.20, 4, 9), sleeveMat);
    upper.position.y = -0.14;
    arm.add(upper);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.27, 0);
    arm.add(forearm);

    const lower = new THREE.Mesh(bank.capsule(0.044, 0.19, 4, 9), sleeveMat);
    lower.position.y = -0.11;
    forearm.add(lower);

    // Crisp sleeve cuff
    const cuff = new THREE.Mesh(bank.cyl(0.044, 0.048, 0.036, 10), isFrumModern ? bank.shirtWhite : sleeveMat);
    cuff.position.y = -0.22;
    forearm.add(cuff);

    // Sculpted palm + thumb
    const palm = new THREE.Mesh(bank.capsule(0.034, 0.052, 4, 8), skinMat);
    palm.scale.set(0.85, 1, 1.12);
    palm.position.set(0, -0.275, 0.018);
    forearm.add(palm);

    const thumb = new THREE.Mesh(bank.capsule(0.013, 0.03, 3, 6), skinMat);
    thumb.rotation.z = Math.sign(xOff) * -0.55;
    thumb.position.set(Math.sign(xOff) * -0.028, -0.265, 0.038);
    forearm.add(thumb);

    torso.add(arm);
    return { arm, forearm };
  };
  const leftA = makeArm(0.202);
  const rightA = makeArm(-0.202);

  const handHold = new THREE.Group();
  handHold.position.set(0, -0.28, 0.09);
  rightA.forearm.add(handHold);

  const shoulderHold = new THREE.Group();
  shoulderHold.position.set(-0.16, 0.68, 0.02);
  torso.add(shoulderHold);

  // Expressive sculpted anatomical Head + Neck + Brows + Sclera/Iris/Pupils + Nose + Lips + Beard/Payos
  const head = new THREE.Group();
  head.position.y = 0.61;
  torso.add(head);

  const cranium = new THREE.Mesh(bank.lathe('dh-head', [
    [0.052, -0.03], [0.054, 0.04], [0.070, 0.082], [0.088, 0.135],
    [0.096, 0.195], [0.092, 0.252], [0.062, 0.292], [0.0, 0.305],
  ], 18), skinMat);
  cranium.scale.set(0.94, 1, 1.07);
  head.add(cranium);

  // Detailed eyes (sclera + brown iris + dark pupil) + sculpted eyebrows + natural ears
  for (const s of [-1, 1]) {
    const sclera = new THREE.Mesh(bank.sphere(0.0155, 7, 6), bank.eyeWhite);
    sclera.scale.set(1.15, 0.78, 0.7);
    sclera.position.set(s * 0.034, 0.190, 0.093);
    head.add(sclera);

    const iris = new THREE.Mesh(bank.sphere(0.010, 6, 5), bank.eyeIris);
    iris.position.set(s * 0.034, 0.190, 0.099);
    head.add(iris);

    const pupil = new THREE.Mesh(bank.sphere(0.006, 6, 5), bank.eyePupil);
    pupil.position.set(s * 0.034, 0.190, 0.104);
    head.add(pupil);

    const brow = new THREE.Mesh(bank.capsule(0.0065, 0.024, 3, 6), beardMat);
    brow.rotation.z = Math.PI / 2 + s * -0.10;
    brow.position.set(s * 0.034, 0.214, 0.094);
    head.add(brow);

    const ear = new THREE.Mesh(bank.capsule(0.015, 0.028, 3, 6), skinMat);
    ear.position.set(s * 0.091, 0.174, -0.004);
    head.add(ear);
  }

  // Sculpted nose bridge & tip
  const nose = new THREE.Mesh(bank.cone(0.015, 0.044, 7), bank.skinNose);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.162, 0.106);
  head.add(nose);

  // Subtle warm lips
  const lips = new THREE.Mesh(bank.capsule(0.007, 0.022, 3, 6), bank.lipMat);
  lips.rotation.z = Math.PI / 2;
  lips.position.set(0, 0.125, 0.096);
  head.add(lips);

  // Full sculpted layered beard + mustache + curling payos (for men)
  if (!isWoman && !isChild) {
    const beard = new THREE.Mesh(bank.lathe('dh-beard', [
      [0.0, 0.018], [0.046, 0.045], [0.084, 0.095], [0.094, 0.145], [0.082, 0.172],
    ], 14), beardMat);
    beard.scale.set(0.95, 1, 1.09);
    beard.position.set(0, -0.004, 0.016);
    head.add(beard);

    const mustache = new THREE.Mesh(bank.capsule(0.012, 0.044, 3, 7), beardMat);
    mustache.rotation.z = Math.PI / 2;
    mustache.position.set(0, 0.136, 0.095);
    head.add(mustache);

    for (const s of [-1, 1]) {
      const payah = new THREE.Mesh(bank.capsule(0.013, 0.072, 3, 6), beardMat);
      payah.position.set(s * 0.083, 0.152, 0.036);
      head.add(payah);
    }
  }

  // Headwear (halachic or era-accurate!)
  if (isKing) {
    // Royal velvet cap + jeweled golden Keter Malchus crown!
    const cap = new THREE.Mesh(bank.sphere(0.104, 12, 9), dress === 'king_shlomo' ? bank.crimson : bank.argaman);
    cap.position.y = 0.255;
    head.add(cap);
    const band = new THREE.Mesh(bank.cyl(0.118, 0.105, 0.075, 16), bank.gold);
    band.position.y = 0.27;
    head.add(band);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const spire = new THREE.Mesh(bank.cone(0.020, 0.075, 6), bank.gold);
      spire.position.set(Math.cos(a) * 0.105, 0.335, Math.sin(a) * 0.105);
      head.add(spire);
      if (i % 2 === 0) {
        const jewel = new THREE.Mesh(bank.sphere(0.014, 6, 5), bank.gems[i % bank.gems.length]!);
        jewel.position.set(Math.cos(a) * 0.116, 0.272, Math.sin(a) * 0.116);
        head.add(jewel);
      }
    }
  } else if (isKGZahav || isKGLavan) {
    // Wrapped linen Mitznefes turban (+ gleaming golden Tzitz for Bigdei Zahav!)
    const mitz = new THREE.Mesh(bank.lathe('dh-mitznefes', [
      [0.102, 0.22], [0.128, 0.27], [0.122, 0.33], [0.085, 0.38], [0.0, 0.40],
    ], 16), bank.linenWhite);
    head.add(mitz);
    if (isKGZahav) {
      const tzitz = new THREE.Mesh(bank.box(0.15, 0.042, 0.022), bank.gold);
      tzitz.position.set(0, 0.23, 0.106);
      head.add(tzitz);
      const cord = new THREE.Mesh(bank.torus(0.104, 0.008, 6, 16), bank.tekheles);
      cord.rotation.x = Math.PI / 2;
      cord.position.y = 0.23;
      head.add(cord);
    }
  } else if (isWoman) {
    // Modest graceful layered woven head-veil / tichel draping softly over shoulders
    const veilCrown = new THREE.Mesh(bank.sphere(0.116, 14, 10), dress === 'woman_shiloh' ? bank.linenWarm : bank.indigo);
    veilCrown.scale.set(1.06, 1.02, 1.12);
    veilCrown.position.set(0, 0.228, -0.022);
    head.add(veilCrown);
    const veilBand = new THREE.Mesh(bank.torus(0.102, 0.018, 6, 16), bank.ochre);
    veilBand.rotation.x = Math.PI * 0.38;
    veilBand.position.set(0, 0.245, 0.015);
    head.add(veilBand);
    const veilDrape = new THREE.Mesh(bank.cyl(0.108, 0.165, 0.34, 14), dress === 'woman_shiloh' ? bank.linenWarm : bank.indigo);
    veilDrape.position.set(0, 0.075, -0.048);
    head.add(veilDrape);
  } else if (isFrumModern) {
    // Contoured Borsalino black felt hat with curved brim, tapered crown & satin ribbon band!
    const hat = new THREE.Mesh(bank.lathe('dh-borsalino', [
      [0.185, 0.244], [0.16, 0.238], [0.105, 0.246], [0.098, 0.348], [0.070, 0.368], [0.0, 0.358],
    ], 18), bank.suitBlack);
    head.add(hat);
    const ribbon = new THREE.Mesh(bank.cyl(0.104, 0.106, 0.028, 16), bank.suitLapel);
    ribbon.position.y = 0.264;
    head.add(ribbon);
  } else if (dress === 'child_modern') {
    const hair = new THREE.Mesh(bank.sphere(0.10, 12, 8), bank.hairDark);
    hair.position.set(0, 0.22, -0.018);
    head.add(hair);
    const kipah = new THREE.Mesh(bank.sphere(0.088, 12, 7), bank.suitBlack);
    kipah.scale.set(1, 0.45, 1);
    kipah.position.y = 0.285;
    head.add(kipah);
  } else if (dress === 'child_shmuel') {
    const hair = new THREE.Mesh(bank.sphere(0.102, 12, 8), bank.hairBrown);
    hair.position.set(0, 0.222, -0.016);
    head.add(hair);
  } else {
    // Pleated linen Migba'as (Kohanim) or wrapped Sudar turban (Leviim, Tannaim, Biblical/Herodian pilgrims)
    const migbaas = new THREE.Mesh(bank.lathe('dh-migbaas', [
      [0.105, 0.225], [0.122, 0.28], [0.114, 0.345], [0.062, 0.398], [0.0, 0.415],
    ], 16), bank.linenWhite);
    head.add(migbaas);
    const wrapBand = new THREE.Mesh(bank.torus(0.112, 0.016, 6, 16), isSage ? bank.tekheles : bank.linenWarm);
    wrapBand.rotation.x = Math.PI / 2;
    wrapBand.position.y = 0.255;
    head.add(wrapBand);
  }

  if (isChild) root.scale.setScalar(0.64);
  else if (isWoman) root.scale.setScalar(0.92);

  return {
    root,
    torso,
    head,
    leftArm: leftA.arm,
    rightArm: rightA.arm,
    leftForearm: leftA.forearm,
    rightForearm: rightA.forearm,
    leftLeg,
    rightLeg,
    handHold,
    shoulderHold,
  };
}
