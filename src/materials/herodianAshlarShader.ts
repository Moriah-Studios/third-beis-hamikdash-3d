/**
 * Hybrid Procedural Irregular Herodian Drafted-Margin Ashlar Shader (WebGL2 GLSL).
 *
 * Layered over the existing Jerusalem limestone PBR micro-grain maps (0 KB extra
 * texture download, 0 extra ShaderMaterial/RawShaderMaterial constructors, 0 bytes
 * added to the startup bundle because only lazy retaining-wall builders import it).
 *
 * Architecture:
 *  - World/wall-tangent metre coordinates `(s, y)` with normalized super-band vertical
 *    coursing (`11.4 m` / 10 courses: ~0.95–1.28 m regular courses + occasional ~1.65–1.95 m
 *    monumental Master Course like the Western Wall's Great Course) and irregular
 *    running-bond horizontal spans (`26.0 m` / 7 blocks: ~1.8–4.8 m blocks + occasional
 *    ~6–9 m Herodian monoliths).
 *  - Authentic Herodian drafted margins (*sitsus*): ~5.2–7.0 cm recessed flat border
 *    framing a proud flat-dressed central boss with a 2.4 cm bevel ramp, analytical
 *    bevel derivatives perturbed strictly in view-space wall tangent frame `(viewWallT, viewWallB)`,
 *    analytical `fwidth()` anti-aliasing, dry-laid mortar/margin AO, and restrained ±5%
 *    honey-ivory stone-to-stone value variation.
 *  - Samples a joint-free interior crop of the photographed Jerusalem limestone face per
 *    Herodian block (with `textureGrad` using continuous world derivatives) so old uniform
 *    4×8 photo mortar seams never cut across monumental stones.
 *  - Clean ultra_low tier bypass via `SHARED_DETAIL_MAPS.herodianDetail` (0 on ultra_low,
 *    1 on low/medium/high/ultra so phones on `low` render monumental Herodian stones too).
 *  - Shared `HERODIAN_ASHLAR_PARAMS` keep WebGL2 GLSL and WebGPU TSL (`tslShaders.ts`)
 *    in exact 1-to-1 geometric parity.
 */
import * as THREE from 'three';
import { SHARED_DETAIL_MAPS } from './shaders';

/** Single source of truth for Herodian drafted-margin ashlar proportions (WebGL2 GLSL + WebGPU TSL). */
export const HERODIAN_ASHLAR_PARAMS = {
  /** World Y anchor (Kotel Plaza floor, metres) so course 0 seats cleanly on the plaza. */
  yOrigin: -13.2,
  /** Height of one 10-course vertical band in metres (mean course ~1.14 m). */
  bandHeight: 11.4,
  /** Width of one 7-block horizontal running-bond span in metres (mean block ~3.71 m). */
  spanWidth: 26.0,
  /** Half-width of tight dry-laid Herodian joint groove in metres (1.6 cm full seam). */
  jointHalfWidth: 0.008,
  /** Minimum & maximum width of the recessed flat drafted margin (*sitsus*) in metres (5.2–7.0 cm). */
  marginMin: 0.052,
  marginMax: 0.070,
  /** Bevel ramp width from recessed drafted margin up to proud flat-dressed boss in metres (2.4 cm). */
  bevelWidth: 0.024,
  /** Tangent-space bevel normal relief scale (analytical derivative, smoothly AA-faded with distance). */
  bevelNormalStrength: 0.56,
  /** Tangent-space joint-edge chamfer normal scale. */
  jointNormalStrength: 0.30,
  /** Diffuse & AO darkening inside tight dry-laid joints. */
  jointDarken: 0.44,
  /** Subtle ambient occlusion along the inner bevel toe where boss meets drafted margin. */
  creaseAO: 0.14,
  /** Slight clean comb-chiseled contrast lift on the recessed drafted margin border. */
  marginLift: 0.032,
  /** Restrained natural honey-ivory stone-to-stone brightness jitter (±5.2%). */
  lightJitter: 0.104,
  /** Restrained natural warm-limestone ↔ cream hue jitter. */
  warmJitter: 0.028,
  /** Matte Jerusalem limestone roughness floor/ceiling on boss faces and inside dry joints. */
  roughMin: 0.80,
  roughMax: 0.90,
  jointRough: 0.95,
} as const;

const P = HERODIAN_ASHLAR_PARAMS;

/** GLSL procedural Herodian irregular coursing + drafted-margin (*sitsus*) evaluator. */
export const GLSL_HERODIAN_ASHLAR = /* glsl */ `
uniform float uTbHerodianDetail;

float tbHHash1(float p) {
  float q = fract(p * 0.1031);
  q *= q + 33.33;
  q *= q + q;
  return fract(q);
}

float tbHHash2(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

struct TbHerodianHit {
  vec2 cell;
  vec2 local;
  vec2 size;
  float isMaster;
  float joint;
  float margin;
  float crease;
  float ao;
  vec2 slope;
  vec3 tone;
  float chisel;
};

TbHerodianHit tbEvalHerodianAshlar(float s, float y, vec2 fwSY, float wob) {
  TbHerodianHit outH;
  float yRel = y - (${P.yOrigin.toFixed(3)});
  float bandIdx = floor(yRel / ${P.bandHeight.toFixed(3)});
  float yInBand = yRel - bandIdx * ${P.bandHeight.toFixed(3)};

  // 1. Irregular monumental vertical coursing (~0.95-1.28 m regular + occasional ~1.65-1.95 m Great Course).
  bool isPlazaBand = abs(bandIdx) < 0.5;
  bool hasMaster = isPlazaBand || tbHHash1(bandIdx * 17.3 + 5.1) > 0.30;
  float masterSlot = isPlazaBand ? 3.0 : floor(tbHHash1(bandIdx * 29.7 + 11.3) * 10.0);
  float wY[10];
  float sumY = 0.0;
  for (int i = 0; i < 10; i++) {
    float fi = float(i);
    float w = 0.96 + 0.28 * tbHHash2(vec2(bandIdx, fi + 1.3));
    if (hasMaster && abs(fi - masterSlot) < 0.5) {
      w = 1.72 + 0.24 * tbHHash1(bandIdx * 43.1 + 7.9);
    }
    wY[i] = w;
    sumY += w;
  }
  float scaleY = ${P.bandHeight.toFixed(3)} / max(sumY, 1e-4);
  float accY = 0.0;
  float rowIdx = 9.0;
  float blockH = wY[9] * scaleY;
  float yLocal = 0.0;
  for (int i = 0; i < 10; i++) {
    float h = wY[i] * scaleY;
    if (yInBand < accY + h || i == 9) {
      rowIdx = float(i);
      blockH = h;
      yLocal = clamp(yInBand - accY, 0.0, h);
      break;
    }
    accY += h;
  }
  float courseId = bandIdx * 10.0 + rowIdx;
  bool isMasterCourse = hasMaster && abs(rowIdx - masterSlot) < 0.5;

  // 2. Irregular running-bond horizontal block lengths (~1.8-4.8 m regular + occasional ~6-9 m monoliths).
  float stagger = floor(courseId * 0.5) * 4.73 + mod(courseId, 2.0) * 11.37 + tbHHash1(courseId * 13.7 + 2.9) * 5.2;
  float sShifted = s + stagger;
  float spanIdx = floor(sShifted / ${P.spanWidth.toFixed(3)});
  float sInSpan = sShifted - spanIdx * ${P.spanWidth.toFixed(3)};

  bool hasMega = isMasterCourse || tbHHash2(vec2(spanIdx, courseId) + 3.7) > 0.42;
  float megaSlot = floor(tbHHash2(vec2(spanIdx * 1.7 + 9.1, courseId * 2.3 + 4.1)) * 7.0);
  float wX[7];
  float sumX = 0.0;
  for (int j = 0; j < 7; j++) {
    float fj = float(j);
    float w = 2.0 + 2.8 * tbHHash2(vec2(spanIdx * 7.0 + fj, courseId + 19.1));
    if (hasMega && abs(fj - megaSlot) < 0.5) {
      w = 6.6 + 2.8 * tbHHash2(vec2(spanIdx + 41.3, courseId + 7.7));
    }
    wX[j] = w;
    sumX += w;
  }
  float scaleX = ${P.spanWidth.toFixed(3)} / max(sumX, 1e-4);
  float accX = 0.0;
  float colIdx = 6.0;
  float blockW = wX[6] * scaleX;
  float sLocal = 0.0;
  for (int j = 0; j < 7; j++) {
    float bw = wX[j] * scaleX;
    if (sInSpan < accX + bw || j == 6) {
      colIdx = float(j);
      blockW = bw;
      sLocal = clamp(sInSpan - accX, 0.0, bw);
      break;
    }
    accX += bw;
  }

  vec2 cell = vec2(spanIdx * 7.0 + colIdx, courseId);
  float h1 = tbHHash2(cell + vec2(17.1, 3.7));
  float h2 = tbHHash2(cell + vec2(53.9, 29.3));
  float h3 = tbHHash2(cell + vec2(91.7, 71.1));

  // 3. Authentic Herodian drafted margins (sitsus): ~5.2-7.0 cm recessed border + 2.4 cm crisp bevel ramp.
  float marginW = min(mix(${P.marginMin.toFixed(4)}, ${P.marginMax.toFixed(4)}, h3), min(blockW, blockH) * 0.25);
  float bevelW = ${P.bevelWidth.toFixed(4)};
  float jointW = ${P.jointHalfWidth.toFixed(4)};

  float dL = sLocal + wob;
  float dR = (blockW - sLocal) - wob;
  float dB = yLocal + wob * 0.7;
  float dT = (blockH - yLocal) - wob * 0.7;
  float dX = min(dL, dR);
  float dY = min(dB, dT);
  float sgnX = dL < dR ? 1.0 : -1.0;
  float sgnY = dB < dT ? 1.0 : -1.0;

  float aaX = max(fwSY.x * 1.15, 0.0025);
  float aaY = max(fwSY.y * 1.15, 0.0025);
  float fwMax = max(fwSY.x, fwSY.y);

  // Dry-laid Herodian joint groove (shimmer-free via analytical fwidth).
  float jX = 1.0 - smoothstep(jointW - aaX * 0.5, jointW + aaX * 1.35, dX);
  float jY = 1.0 - smoothstep(jointW - aaY * 0.5, jointW + aaY * 1.35, dY);
  float jointVis = mix(0.42, 1.0, 1.0 - smoothstep(0.16, 0.72, fwMax));
  float jointMask = max(jX, jY) * jointVis;

  // Proud flat-dressed central boss inside recessed drafted margin.
  float b0 = marginW;
  float b1 = marginW + bevelW;
  float bossX = smoothstep(b0 - aaX * 0.5, b1 + aaX * 0.5, dX);
  float bossY = smoothstep(b0 - aaY * 0.5, b1 + aaY * 0.5, dY);
  float bossMask = bossX * bossY;
  float marginMask = (1.0 - bossMask) * (1.0 - jointMask);

  // Exact analytical derivatives of the boss bevel & joint chamfer (zero 2x2 quad artifacts).
  float uX = clamp((dX - (b0 - aaX * 0.5)) / max(bevelW + aaX, 1e-4), 0.0, 1.0);
  float uY = clamp((dY - (b0 - aaY * 0.5)) / max(bevelW + aaY, 1e-4), 0.0, 1.0);
  float dBossX = 6.0 * uX * (1.0 - uX) * (bevelW / max(bevelW + aaX, 1e-4));
  float dBossY = 6.0 * uY * (1.0 - uY) * (bevelW / max(bevelW + aaY, 1e-4));

  float jEdgeW = 0.016;
  float jsX = (1.0 - smoothstep(jointW * 0.6, jointW + jEdgeW + aaX, dX)) * smoothstep(0.0, jointW * 0.9, dX);
  float jsY = (1.0 - smoothstep(jointW * 0.6, jointW + jEdgeW + aaY, dY)) * smoothstep(0.0, jointW * 0.9, dY);
  float normalFade = 1.0 - smoothstep(0.020, 0.115, fwMax);

  vec2 slope = vec2(
    (dBossX * bossY * ${P.bevelNormalStrength.toFixed(3)} + jsX * ${P.jointNormalStrength.toFixed(3)}) * sgnX,
    (dBossY * bossX * ${P.bevelNormalStrength.toFixed(3)} + jsY * ${P.jointNormalStrength.toFixed(3)}) * sgnY
  ) * normalFade;

  // Inner bevel-toe crease AO (frames the proud central boss cleanly even in indirect sky light).
  float creaseFade = 1.0 - smoothstep(0.032, 0.14, fwMax);
  float cX = smoothstep(b0 - 0.014 - aaX, b0 + 0.004, dX) * (1.0 - smoothstep(b0 + 0.004, b1 + 0.008 + aaX, dX)) * smoothstep(b0 - 0.018, b0, dY);
  float cY = smoothstep(b0 - 0.014 - aaY, b0 + 0.004, dY) * (1.0 - smoothstep(b0 + 0.004, b1 + 0.008 + aaY, dY)) * smoothstep(b0 - 0.018, b0, dX);
  float creaseMask = max(cX, cY) * creaseFade;

  // Close-up fine comb-chisel striations along the drafted margin border.
  float chiselFade = (1.0 - smoothstep(0.003, 0.012, fwMax)) * marginMask;
  float chiselAxis = dX < dY ? y * 145.0 : s * 145.0;
  float chisel = sin(chiselAxis) * chiselFade * 0.022;

  // Subtle natural honey-ivory stone-to-stone variation (±5%, warm cohesive Jerusalem limestone).
  float lum = 1.0 + (h1 - 0.5) * ${P.lightJitter.toFixed(4)};
  vec3 warmShift = vec3(1.0) + vec3(${P.warmJitter.toFixed(4)}, ${(P.warmJitter * 0.25).toFixed(4)}, ${(-P.warmJitter * 1.15).toFixed(4)}) * (h2 - 0.5);

  outH.cell = cell;
  outH.local = vec2(sLocal, yLocal);
  outH.size = vec2(blockW, blockH);
  outH.isMaster = isMasterCourse ? 1.0 : 0.0;
  outH.joint = jointMask;
  outH.margin = marginMask;
  outH.crease = creaseMask;
  outH.ao = clamp(1.0 - jointMask * ${P.jointDarken.toFixed(3)} - creaseMask * ${P.creaseAO.toFixed(3)}, 0.42, 1.0);
  outH.slope = slope;
  outH.tone = warmShift * lum;
  outH.chisel = chisel;
  return outH;
}

/** Map local stone metres into a non-mirrored, tangent-consistent joint-free interior crop of a random 4x8 limestone photo block. */
vec2 tbHerodianGrainUv(vec2 cell, vec2 local, vec2 size, vec4 lattice) {
  float cols = max(lattice.x, 1.0);
  float rows = max(lattice.y, 1.0);
  float cx = floor(tbHHash2(cell + vec2(7.3, 19.1)) * cols);
  float cy = floor(tbHHash2(cell + vec2(31.7, 11.9)) * rows);
  float joint = mod(cy, 2.0) < 0.5 ? lattice.z : lattice.w;
  // Strictly monotone (+X, +Y) sub-window inside the pure joint-free central boss [0.24..0.76] x [0.28..0.72]:
  // zero UV mirroring (so tangent-space normal maps never flip handedness) and zero photo-grid mortar seams.
  float uFrac = min(size.x / 3.7, 1.0);
  float vFrac = min(size.y / 1.14, 1.0);
  float uNorm = clamp(local.x / max(size.x, 3.7) + tbHHash2(cell + vec2(3.1, 14.7)) * (1.0 - uFrac), 0.0, 1.0);
  float vNorm = clamp(local.y / max(size.y, 1.14) + tbHHash2(cell + vec2(9.7, 23.3)) * (1.0 - vFrac), 0.0, 1.0);
  vec2 inner = vec2(mix(0.24, 0.76, uNorm), mix(0.28, 0.72, vNorm));
  return vec2(fract((cx + inner.x) / cols + joint), fract((cy + inner.y) / rows));
}
`;

/**
 * Upgrade a cloned `jerusalemLimestone` retaining-wall material with the procedural
 * Herodian Drafted-Margin Ashlar overlay (WebGL2 GLSL) and register metadata for the
 * matching WebGPU TSL bridge (`tb-herodian-ashlar`, 0 `tslFallbackSites`).
 */
export function addHerodianDraftedAshlar(material: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = function (this: THREE.MeshStandardMaterial | undefined, shader, renderer) {
    if (typeof prevCompile === 'function') {
      prevCompile.call(this, shader, renderer);
    }
    shader.uniforms.uTbHerodianDetail = SHARED_DETAIL_MAPS.herodianDetail;

    let frag = shader.fragmentShader;
    // Inject Herodian ashlar functions right after `#include <common>` declarations.
    if (frag.includes('vec2 tbStoneMove(')) {
      frag = frag.replace('vec2 tbStoneMove(', `${GLSL_HERODIAN_ASHLAR}\nvec2 tbStoneMove(`);
    } else {
      frag = frag.replace('#include <common>', `#include <common>\n${GLSL_HERODIAN_ASHLAR}`);
    }

    // Evaluate Herodian block + joint-free interior grain UV immediately after `tbCamDist` is computed.
    const herodianEvalHeader = /* glsl */ `
      float tbCamDist = length(tbCamVec);
      // Right-handed wall tangent matching applyBoxUV (+u = cross(UP, N) = (N.z, 0, -N.x); +v = cross(N, T) = +Y)
      // so dot(grainTangent, boxUvTangent) == +1.00 across all 4 cardinal walls (South, North, East, West).
      vec3 tbHWallT = vec3(tbWorldN.z, 0.0, -tbWorldN.x);
      float tbHTLen = length(tbHWallT);
      tbHWallT = tbHTLen > 1e-4 ? tbHWallT / tbHTLen : vec3(1.0, 0.0, 0.0);
      vec3 tbHWallB = normalize(cross(tbWorldN, tbHWallT));
      float tbHS = dot(vTbMacro.xz, tbHWallT.xz);
      float tbHY = vTbMacro.y;
      vec2 tbHWorldSY = vec2(tbHS, tbHY);
      vec2 tbHFwSY = clamp(fwidth(tbHWorldSY), vec2(1e-4), vec2(0.45));
      // Exact crop gradient scale: [0.24..0.76] / 4 cols = 0.130 over 3.7 m mean width; [0.28..0.72] / 8 rows = 0.055 over 1.14 m mean course height.
      vec2 tbHGrainScale = vec2(0.130 / 3.7, 0.055 / 1.14);
      vec2 tbHGrainDx = clamp(dFdx(tbHWorldSY * tbHGrainScale), vec2(-0.12), vec2(0.12));
      vec2 tbHGrainDy = clamp(dFdy(tbHWorldSY * tbHGrainScale), vec2(-0.12), vec2(0.12));
      float tbHWallMask = (1.0 - smoothstep(0.42, 0.76, abs(tbWorldN.y))) * step(0.5, uTbHerodianDetail);
      float tbHActive = 0.0;
      float tbHProcFallback = 0.0;
      vec2 tbHGrainUv = vec2(0.5);
      vec3 tbHProcCol = vec3(0.79, 0.68, 0.48);
      float tbHProcRough = 0.85;
      TbHerodianHit tbH;
      tbH.cell = vec2(0.0);
      tbH.local = vec2(0.0);
      tbH.size = vec2(3.7, 1.14);
      tbH.isMaster = 0.0;
      tbH.joint = 0.0;
      tbH.margin = 0.0;
      tbH.crease = 0.0;
      tbH.ao = 1.0;
      tbH.slope = vec2(0.0);
      tbH.tone = vec3(1.0);
      tbH.chisel = 0.0;
      if (tbHWallMask > 0.01) {
        float tbHWob = (tbTexNoise2(tbHWorldSY * 1.35) - 0.5) * 0.008;
        tbH = tbEvalHerodianAshlar(tbHS, tbHY, tbHFwSY, tbHWob);
        tbHActive = tbHWallMask;
        #ifdef USE_MAP
          if (uTbLattice.x > 0.5) {
            tbHGrainUv = tbHerodianGrainUv(tbH.cell, tbH.local, tbH.size, uTbLattice);
          } else {
            // Procedural fallback when photo atlas is blocked/delayed: synthesize seam-free warm
            // Jerusalem limestone grain (linear Y ~0.68 >= 0.55) instead of sampling limestonePainter's brick grid.
            tbHProcFallback = tbHActive;
            float tbHProcG1 = tbTexNoise2(vec2(tbHS * 0.65, tbHY * 2.4) + tbH.cell * 1.7);
            float tbHProcG2 = tbTexNoise2(vec2(tbHS * 3.8, tbHY * 4.6) + tbH.cell * 3.1);
            float tbHProcG = (tbHProcG1 * 0.62 + tbHProcG2 * 0.38) - 0.5;
            tbHProcCol = vec3(0.79, 0.68, 0.48) * (1.0 + tbHProcG * 0.11);
            tbHProcRough = clamp(0.85 - tbHProcG * 0.08, ${P.roughMin.toFixed(2)}, ${P.roughMax.toFixed(2)});
          }
        #endif
      }
    `;
    frag = frag.replace('float tbCamDist = length(tbCamVec);', herodianEvalHeader);

    // Swap EVERY map, roughnessMap, normalMap (including USE_NORMALMAP_TANGENTSPACE!) & aoMap lookup to our
    // joint-free interior limestone grain when photo is active, or seam-free procedural fallback when photo is absent.
    // Precompute UV derivatives outside the conditional so GPU derivatives stay 100% uniform at bevels/corners.
    const swapSample = (source: string, mapName: string, uvName: string, tag: string, procExpr: string): string => {
      const patterns = [
        `textureGrad( ${mapName}, ${uvName} + tbPomOff, dFdx( ${uvName} ), dFdy( ${uvName} ) )`,
        `texture2D( ${mapName}, ${uvName} + tbPomOff )`,
        `texture2D( ${mapName}, ${uvName} )`,
      ];
      let out = source;
      let count = 0;
      for (const needle of patterns) {
        let searchFrom = 0;
        while (true) {
          const idx = out.indexOf(needle, searchFrom);
          if (idx < 0) break;
          count++;
          const dxVar = `tbH_${tag}${count}_dx`;
          const dyVar = `tbH_${tag}${count}_dy`;
          const lineStart = out.lastIndexOf('\n', idx) + 1;
          const pre = `vec2 ${dxVar} = dFdx( ${uvName} ); vec2 ${dyVar} = dFdy( ${uvName} );\n`;
          const fallbackUv = needle.includes('tbPomOff') ? `( ${uvName} + tbPomOff )` : uvName;
          const texCall = `textureGrad( ${mapName}, tbHActive > 0.5 ? tbHGrainUv : ${fallbackUv}, tbHActive > 0.5 ? tbHGrainDx : ${dxVar}, tbHActive > 0.5 ? tbHGrainDy : ${dyVar} )`;
          const call = `mix( ${texCall}, ${procExpr}, tbHProcFallback )`;
          out = out.slice(0, lineStart) + pre + out.slice(lineStart, idx) + call + out.slice(idx + needle.length);
          searchFrom = lineStart + pre.length + (idx - lineStart) + call.length;
        }
      }
      return out;
    };
    frag = swapSample(frag, 'map', 'vMapUv', 'm', 'vec4( tbHProcCol, 1.0 )');
    frag = swapSample(frag, 'roughnessMap', 'vRoughnessMapUv', 'r', 'vec4( 0.0, tbHProcRough, 0.0, 1.0 )');
    frag = swapSample(frag, 'normalMap', 'vNormalMapUv', 'n', 'vec4( 0.5, 0.5, 1.0, 1.0 )');
    frag = swapSample(frag, 'aoMap', 'vAoMapUv', 'a', 'vec4( 1.0 )');

    // Suppress the old uniform 4x8 per-block tint when procedural Herodian coursing is active, and apply Herodian tone + drafted-margin shading.
    frag = frag.replace(
      'if (uTbLattice.x > 0.0) {\n          vec2 tbPerPixel',
      'if (uTbLattice.x > 0.0 && tbHActive < 0.5) {\n          vec2 tbPerPixel',
    );
    frag = frag.replace(
      '// Phase 2: distance-faded micro-grain mineral depth',
      /* glsl */ `if (tbHActive > 0.01) {
          vec3 tbHCol = diffuseColor.rgb * tbH.tone;
          tbHCol *= 1.0 + tbH.margin * ${P.marginLift.toFixed(3)} + tbH.chisel;
          tbHCol *= tbH.ao;
          diffuseColor.rgb = mix(diffuseColor.rgb, tbHCol, tbHActive);
        }
        // Phase 2: distance-faded micro-grain mineral depth`,
    );

    // Keep matte limestone roughness (~0.80-0.90 on dressed boss faces, 0.95 inside dry mortar joints).
    frag = frag.replace(
      '// Phase 1: geometric specular anti-aliasing',
      /* glsl */ `if (tbHActive > 0.01) {
          float tbHRough = clamp(roughnessFactor, ${P.roughMin.toFixed(2)}, ${P.roughMax.toFixed(2)});
          tbHRough = clamp(tbHRough + tbH.margin * 0.035 + tbH.chisel * 0.5, ${P.roughMin.toFixed(2)}, 0.93);
          tbHRough = mix(tbHRough, ${P.jointRough.toFixed(2)}, tbH.joint);
          roughnessFactor = mix(roughnessFactor, tbHRough, tbHActive);
        }
        // Phase 1: geometric specular anti-aliasing`,
    );

    // Perturb view-space normal strictly in the orthonormal view-space wall tangent frame (viewWallT, viewWallB).
    frag = frag.replace(
      '#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>',
    );
    const rainMarker = '#ifndef TB_INDOOR_SURFACE\n        if (uTbWeatherRain > 0.01 && tbPool > 0.001)';
    if (frag.includes(rainMarker)) {
      frag = frag.replace(
        rainMarker,
        /* glsl */ `if (tbHActive > 0.01) {
          vec3 tbHViewT = normalize(mat3(viewMatrix) * tbHWallT);
          vec3 tbHViewB = normalize(mat3(viewMatrix) * tbHWallB);
          normal = normalize(normal - tbHViewT * (tbH.slope.x * tbHActive) - tbHViewB * (tbH.slope.y * tbHActive));
        }
        ${rainMarker}`,
      );
    }

    // Apply Herodian dry-joint & margin-crease AO cleanly to direct & indirect lighting.
    const creviceMarker = 'float tbCrevice = mix(1.0, ambientOcclusion,';
    if (frag.includes(creviceMarker)) {
      frag = frag.replace(
        creviceMarker,
        `ambientOcclusion *= mix(1.0, tbH.ao, tbHActive);\n          ${creviceMarker}`,
      );
    }

    shader.fragmentShader = frag;
  };

  material.customProgramCacheKey = () => 'tb-herodian-ashlar';
  material.userData.tsl = {
    ...(typeof material.userData.tsl === 'object' && material.userData.tsl ? material.userData.tsl : {}),
    kind: 'herodian-ashlar',
    herodianAshlar: true,
  };
  material.needsUpdate = true;
  return material;
}
