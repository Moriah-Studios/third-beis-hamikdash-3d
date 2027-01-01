/**
 * Rendering engine, sky, light presets, post-processing and the hills around
 * the Temple Mount.
 *
 * World convention (same as src/data/dimensions.ts, but in metres):
 *   +X east, -X west, -Z north, +Z south, +Y up.
 *   The origin is the centre of the 500 × 500 amah platform; its floor is y = 0.
 *
 * Determinism: the picture depends only on `elapsed`, the preset and the
 * camera, plus any weather transition requested by the caller.
 */
import { chizkiyahuTunnelInfo, EARLY_BASIN_X, EARLY_BASIN_Z, earlyBasinHeight, GIHON, SHILOACH, SHILOACH_DROP, SPRING_GROUND, vaultHeight } from '../data/chizkiyahuTunnel';
import { cutTunnelOpenings, refinePoolRim, shiloachTerrain } from './tunnelOpenings';
import { createAzarahDustMotes } from '../builders/ambientAvodahFx';
import { SHARED_WEATHER } from '../materials/textures';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { LightProbeGridWebGL } from 'three/addons/lighting/LightProbeGridWebGL.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  ACES_LOOK_GLSL, ACES_SHOULDER, AERIAL_LIGHT, AGX_LOOK_GLSL, CANYON_LIGHT, CLOUD_LAYER, CONTACT_REACH, FLAGSTONE_RELIEF, GLSL_CLOUD_FIELD, GLSL_CLOUD_SHADOW, GLSL_GOLD_FLOOR, GLSL_HORIZON, GLSL_LAND_LOOK, GLSL_NEAR_SHADOW, GLSL_NOISE, GLSL_SAMPLE_NOISE_2D, GLSL_SHARPEN, GLSL_SKY_GRADE, GLSL_SOLID_EVAL, GLSL_SOLID_PARS, GLSL_SPECTRAL_AIR, GLSL_WORLD_POSITION, LAMP_LIGHT, ROOM_PROBE_SHARPEST, ROOM_PROBE_SLACK, SHARED_DETAIL_MAPS, SHARED_FIRE_LIGHTS, SHARED_HORIZON_UNIFORMS, SHARED_NEAR_SHADOW, SHARED_PARTICLE_DEPTH, SHARED_ROOM_PROBES, SHARPNESS, STONE_BOUNCE, SUN_BOUNCE, animationVisible,
  createSunbeamGeometry, createVolumetricSunbeamMaterial, enableFlagstoneRelief, enableSolidCrossSection, getLodPriorityBucket, getSharedNoise2D, getSilhouetteLod0Cutoff, importOptionalChunk, markShore, mendNormals, seededRandom, setFireSlices, sharpenPeak,
} from '../materials/shaders';
import type { AnimatedEffect, AtmosphereState } from '../materials/shaders';
import { disposeSharedDetailMaps } from '../materials/photoTextures';
import { setDevirReflectionEnvMap, setInteriorReflectionEnvMap } from '../builders/templeArchitecture';
import { applyBoxUV, createMaterialLibrary, getRendererMaxTextureSize } from '../materials/textures';
import type { MaterialLibrary, MaterialQuality } from '../materials/textures';
import type {
  GroundAerialUniformRefs,
  TerrainClearUniformRefs,
  TslSceneBridge,
  WebGpuRuntimeHandle,
} from './webgpuRuntime';
import { tagSource } from './sourceTags';
import {
  STUDIO_ENVIRONMENT_INTENSITY,
  STUDIO_HEMISPHERE_GROUND,
  STUDIO_HEMISPHERE_INTENSITY,
  STUDIO_HEMISPHERE_SKY,
  createStudioEnvironmentScene,
} from './studioEnvironment';
import { ERA_SANCTUARY_RADIOSITY_SH, type SanctuaryRadiositySet } from '../data/sanctuaryRadiosity';
import type { TempleEraId } from '../data/eras';
import { southOfWall } from '../data/herodianMount';
import type { SculptedAssetSwapper, SculptedFoliagePalette, SculptedOrnamentName } from '../builders/sculptedOrnamentLoader';
import { HOUSES, VisibilitySet, registerPatches, simplifyGeometry, indexGeometry, templeBoxToWorld } from './visibility';
import { NATIVE_BUILD, type ThermalLevel } from '../platform';
import {
  FrameGovernor, GpuFrameTimer, HeatGovernor, adaptivePostProfile, maxPostLevelFor, postLevelWithin, sceneSamples,
  type AdaptivePostProfile, type FrameBound, type TimerQueryContext,
} from './frameGovernor';
import {
  isLowVramOrIntegratedGpuName as classifyLowVramOrIntegratedGpuName,
  isSoftwareGpuName,
  touchPixelRatioCap,
} from './gpuClassifier';
import { updateFrameMatrices } from './frameMatrices';
import { compareOpaque, setOrderEye } from './opaqueOrder';
import type { FrameQueue } from './shaderWarmup';
import { StaticShadowCache, type StaticShadowStats } from './staticShadowCache';
import { HAR_HABAYIS, MOUNTAIN_PYRE, WATER_PATH } from '../data/dimensions';
import { JERUSALEM_DEM } from '../data/jerusalemDem';

/** One amah in metres. Equal to AMAH in src/data/dimensions.ts. */
const AMAH = 0.48;
/** Half of the 500-amah platform: 120 m. */
export const PLATFORM_HALF = 250 * AMAH;
/** Paved terrace outside the outer wall, at the foot of the seven gate steps. */
export const APPROACH_LEVEL = -3.5 * AMAH;
const APRON_WIDTH = 14;
/** Outer edge of the paved approach terrace, in metres (134 m). */
const TERRACE_OUTER = PLATFORM_HALF + APRON_WIDTH;

/**
 * Har HaBayis at the 57.6 cm (Chazon Ish) amah: the 500-amah square scaled 1.2x about the
 * Even HaShtiyah (x = -124 amos = -59.52 m), in metres.
 */
export const CHAZON_ISH_MOUNT_BOUNDS = { minX: -132.096, maxX: 155.904, minZ: -144, maxZ: 144 } as const;

/**
 * True where no tree, shrub or rock may stand, at any amah standard (CONSTITUTION.md Art. III §3;
 * no planting by the Mikdash, Devarim 16:21). The union of:
 * - Har HaBayis at 48 cm with its approach terrace and a 9 m canopy margin (`TERRACE_OUTER + 9`);
 * - Har HaBayis at 57.6 cm (`CHAZON_ISH_MOUNT_BOUNDS`) with the same scaled terrace and canopy margin;
 * - the Herodian survey enclosure with canopy clearance, even when its wall meshes are hidden.
 */
export function inMountExclusion(x: number, z: number): boolean {
  if (Math.max(Math.abs(x), Math.abs(z)) < TERRACE_OUTER + 9) return true;
  if (x > -154 && x < 177 && z > -165 && z < 165) return true;
  return x > -183 && x < 148 && z > -250 && z < 259;
}

let treelessGround: ((x: number, z: number) => boolean) | undefined;
const treelessListeners = new Set<() => void>();

/**
 * Ground where no tree or shrub may stand in the scene that is shown now, in world metres. Inside the walls of
 * Yerushalayim nobody keeps gardens or orchards (Bava Kamma 82b; Rambam, Beis HaBechirah 7:14), and no tree stands on Har
 * HaBayis when the visitor chooses its size of 3,000 amos (Devarim 16:21; Rambam, Avodas Kochavim 6:9).
 * `jerusalemCity.ts` sets this rule for each era. Plants that already stand there leave, and return when the rule is lifted.
 */
export function setTreelessGround(next: typeof treelessGround): void {
  if (treelessGround === next) return;
  treelessGround = next;
  for (const update of treelessListeners) update();
}

let mountHalfAmos: number = HAR_HABAYIS.half;

/** Half the side of Har HaBayis in amos, by the reading that is shown: 250, or 1,500 for five hundred reeds of six amos. */
export const shownMountHalf = (): number => mountHalfAmos;
export function setShownMountHalf(half: number): void { mountHalfAmos = half; }

/** True when (x, z), in the units of `WATER_PATH`, lies within `radius` of the stream (and of its surface, given `feetY`). */
export function nearWaterPath(x: number, z: number, radius: number, feetY?: number): boolean {
  for (let i = 1; i < WATER_PATH.length; i++) {
    const a = WATER_PATH[i - 1]!;
    const b = WATER_PATH[i]!;
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const px = x - a[0];
    const pz = z - a[2];
    const u = Math.max(0, Math.min(1, (px * dx + pz * dz) / (dx * dx + dz * dz || 1)));
    if (Math.hypot(px - u * dx, pz - u * dz) >= radius) continue;
    if (feetY === undefined || Math.abs(feetY - (a[1] + u * (b[1] - a[1]))) < 1.2) return true;
  }
  return false;
}

/**
 * The app's `keepClear` callback for `buildJerusalemTerrain`, in metres: no trees or rocks in the stream
 * east of the mount, by the mountain pyre, or inside the Ir David / Ophel / Kotel forecourts.
 * `buildJerusalemTerrain` adds `inMountExclusion` itself, so Har HaBayis stays clear whatever is passed here.
 */
export function inHillClearing(x: number, z: number): boolean {
  // The spring pool, the way down to it and the foot of the slope over it.
  if (x >= 30 && x <= 80 && z >= 530 && z <= 575) return true;
  // Keep olive crowns outside the 26 × 30 amah terrace and its approach.
  if (Math.abs(x - MOUNTAIN_PYRE[0] * AMAH) <= 26 * AMAH && Math.abs(z - MOUNTAIN_PYRE[2] * AMAH) <= 28 * AMAH) return true;
  if (nearWaterPath(x / AMAH, z / AMAH, 3.5 / AMAH)) return true;
  if (x >= -175 && x <= 148 && z >= 134 && z <= 895) return true;
  if (x >= -265 && x <= -185 && z >= -285 && z <= -210) return true;
  if (x >= -245 && x <= 125 && z >= 105 && z <= 315) return true;
  // Keep Ein Eitam Western Hill Castellum & SW ridge contour feeder clear of trees and boulders.
  if (x >= -524 && x <= -496 && z >= 86 && z <= 112) return true;
  if (x >= -566 && x <= -504 && z >= 102 && z <= 166) return true;
  return false;
}

export interface MountApproachSpec {
  readonly id: 'south' | 'north' | 'west' | 'east';
  readonly kind: 'viaduct' | 'stairs';
  /** Travel axis along the approach ('x' for east/west, 'z' for north/south). */
  readonly axis: 'x' | 'z';
  /** Coordinate where the approach joins the terrace edge, in metres. */
  readonly from: number;
  /** Coordinate where the approach meets the surrounding hillside, in metres. */
  readonly to: number;
  /** Centre line along the perpendicular axis, in metres. */
  readonly cross: number;
  /** Half-width of the clear walkway between parapets, in metres. */
  readonly halfWidth: number;
  /** Elevation at `from` and `to`, in metres. */
  readonly yFrom: number;
  readonly yTo: number;
  /** Number of arched bays (viaduct) or stepped flights/landings (stairs). */
  readonly spans: number;
}

/**
 * The four permanent stone approaches connecting Har HaBayis's approach terrace to Jerusalem's hills:
 * - South: monumental pilgrim staircase descending toward the Ophel / City of David.
 * - North: arched limestone viaduct spanning the northern saddle to the Bezetha ridge.
 * - West: arched limestone viaduct across the Tyropoeon Valley to the Upper City (hidden in Bayis Sheni,
 *   where Herod's Kiponus Bridge spans the same line at platform level).
 * - East: terraced Kidron stairway north of the East Gate, clear of the Yechezkel stream and Parah Adumah bridge.
 */
export const MOUNT_APPROACHES: readonly MountApproachSpec[] = [
  { id: 'south', kind: 'stairs', axis: 'z', from: TERRACE_OUTER, to: 216, cross: 0, halfWidth: 7, yFrom: APPROACH_LEVEL, yTo: -34.8, spans: 4 },
  { id: 'north', kind: 'viaduct', axis: 'z', from: -TERRACE_OUTER, to: -374, cross: 0, halfWidth: 5, yFrom: APPROACH_LEVEL, yTo: APPROACH_LEVEL, spans: 10 },
  { id: 'west', kind: 'viaduct', axis: 'x', from: -TERRACE_OUTER, to: -396, cross: 0, halfWidth: 5, yFrom: APPROACH_LEVEL, yTo: APPROACH_LEVEL, spans: 11 },
  { id: 'east', kind: 'stairs', axis: 'x', from: TERRACE_OUTER, to: 196, cross: -18, halfWidth: 5.0, yFrom: APPROACH_LEVEL, yTo: -49.6, spans: 4 },
];

const SKY_RADIUS = 6000;
const TERRAIN_RADIUS = 4600;

/** Change a text in a shader chunk of three.js. A chunk that no longer holds it must not go unnoticed. */
function patchChunk(chunk: keyof typeof THREE.ShaderChunk, from: string | RegExp, to: string): void {
  const source = THREE.ShaderChunk[chunk];
  const result = typeof from === 'string' ? source.replaceAll(from, () => to) : source.replace(from, () => to);
  if (result === source) throw new Error(`Shader text not found in the chunk ${chunk}: ${from}`);
  THREE.ShaderChunk[chunk] = result;
}

/** The sun adds exactly zero to a surface in full shadow. Skip the BRDF there. */
patchChunk('lights_fragment_begin',
  'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );',
  `if ( directLight.color.r + directLight.color.g + directLight.color.b > 0.0 ) {
      RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
    }`);

/**
 * Three's lit shader adds fog last, after the tone map and the sRGB curve. That suits the plain fog of three, which
 * hands over a colour that is encoded already. The haze of the hills, the city and the stone is light of the scene, so
 * it must be mixed in before. On the fast tiers, which tone-map in the material, it used to land after them and laid a
 * grey sheet over the land. So the place where materials put their haze stands before the tone map here. A material
 * without a haze of its own keeps the fog of three, at its old place.
 */
const PLAIN_FOG = THREE.ShaderChunk.fog_fragment;
for (const lit of [THREE.ShaderLib.standard, THREE.ShaderLib.physical]) {
  const [before, after, ...more] = lit.fragmentShader.split('#include <fog_fragment>');
  if (!before!.includes('#include <tonemapping_fragment>') || after === undefined || more.length) {
    throw new Error('The end of the lit shader of three.js has changed');
  }
  lit.fragmentShader = `${before!.replace('#include <tonemapping_fragment>', `#define TB_LIT_FOG
  #include <fog_fragment>
  #include <tonemapping_fragment>`)}#ifdef TB_PLAIN_FOG
    ${PLAIN_FOG}
  #endif${after}`;
}
THREE.ShaderChunk.fog_fragment = `#ifdef TB_LIT_FOG
  #define TB_PLAIN_FOG
#else
  ${PLAIN_FOG}
#endif`;

/** GLSL text of a list of numbers from the shared constants. */
const glslVec3 = (v: readonly [number, number, number]): string => `vec3( ${v.map((n) => n.toFixed(3)).join(', ')} )`;

patchChunk('lights_pars_begin',
  'light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );',
  `light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
    light.color /= 1.0 + max( light.color.r, max( light.color.g, light.color.b ) ) / ${LAMP_LIGHT.nearest.toFixed(1)};`);

// Only the directional sun on outdoor masonry and terrain. Keep bounce, lamps and ambient light intact,
// including on tiers without shadow maps. The indoor define also protects carved surfaces in the House.
patchChunk('lights_fragment_begin', 'getDirectionalLightInfo( directionalLight, directLight );',
  `getDirectionalLightInfo( directionalLight, directLight );
    #if defined( TB_CLOUD_WORLD ) && !defined( TB_INDOOR_SURFACE ) && ( UNROLLED_LOOP_INDEX == 0 )
      directLight.color *= tbCloudShadow(TB_CLOUD_WORLD, (vec4(directLight.direction, 0.0) * viewMatrix).xyz, uTbCloudCover, uTbCloudTime);
    #endif`);

/**
 * The fill lights of the rooms. As points they would show in polished gold as one hot spot on a dark ground. So most
 * of their light counts as indirect light, with no hard highlight, and the shade in hollows applies to it. It is
 * paler than the lamps, because part of it came in through the windows. The numbers are in `LAMP_LIGHT`.
 */
const ROOM_DECAY = LAMP_LIGHT.decay;
/** How far the light of the Ulam falls outside at night, in metres: over the twelve steps and the court before them. */
const ULAM_REACH = 26;
patchChunk('lights_fragment_begin', 'IncidentLight directLight;', `IncidentLight directLight;
  vec3 tbRoomDiffuse = vec3( 0.0 ), tbRoomGloss = vec3( 0.0 );
  vec3 tbMirror = reflect( - geometryViewDir, geometryNormal );
  // The floor of these rooms is golden too. Upright gold mirrors it, so it must not look like a black pit.
  float tbLow = 1.0 - smoothstep( - 0.75, 0.0, dot( tbMirror, viewMatrix[ 1 ].xyz ) );`);
patchChunk('lights_fragment_begin', 'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );',
  `vec3 irradiance = getAmbientLightIrradiance( ambientLightColor ) + tbRoomDiffuse;
  // Phase 6: anti-solar warm Jerusalem limestone multi-bounce radiosity (fills shadowed colonnades/arches warmly).
  #if ( NUM_DIR_LIGHTS > 0 )
    vec3 tbBounceW = normalize( ( vec4( geometryNormal, 0.0 ) * viewMatrix ).xyz );
    vec3 tbSunDirW = normalize( ( vec4( directionalLights[ 0 ].direction, 0.0 ) * viewMatrix ).xyz );
    vec3 tbAntiHoriz = normalize( vec3( - tbSunDirW.x, - 0.18, - tbSunDirW.z ) + vec3( 1e-4, 0.0, 0.0 ) );
    float tbBounceAmt = max( 0.0, dot( tbBounceW, tbAntiHoriz ) * 0.5 + 0.5 ) * ( 1.0 - abs( tbBounceW.y ) * 0.32 );
    float tbSunScale = min( dot( directionalLights[ 0 ].color, vec3( 0.2126, 0.7152, 0.0722 ) ), ${SUN_BOUNCE.most.toFixed(1)} );
    irradiance += ${glslVec3(SUN_BOUNCE.color)} * ( tbBounceAmt * tbSunScale * ${SUN_BOUNCE.share.toFixed(3)} );
    #ifndef TB_INDOOR_SURFACE
      float tbDayGate=smoothstep(${CANYON_LIGHT.dayMin.toFixed(2)},${CANYON_LIGHT.dayMax.toFixed(2)},tbSunScale);
      irradiance+=${glslVec3(CANYON_LIGHT.skyTint)}*((1.-smoothstep(-.35,.25,dot(tbBounceW,tbSunDirW)))*clamp(tbBounceW.y*.65+.35,0.,1.)*tbSunScale*tbDayGate*${CANYON_LIGHT.skyShare.toFixed(3)})+${glslVec3(CANYON_LIGHT.soffitTint)}*((1.-smoothstep(-.78,-.05,tbBounceW.y))*tbSunScale*tbDayGate*${CANYON_LIGHT.soffitShare.toFixed(3)});
    #endif
  #endif`);
patchChunk(
  'lights_fragment_begin',
  'vec3 radiance = getIndirectLightRadiance( reflect( - geometryViewDir, radianceNormal ), radianceNormal, material.roughness );',
  'vec3 radiance = getIndirectLightRadiance( reflect( - geometryViewDir, radianceNormal ), radianceNormal, material.roughness ) + tbRoomGloss;',
);

/**
 * The House holds up to twenty lamps and fires, and only a few of them reach any one point.
 * Use Three.js's standard unrolled loop with constant `pointLights[ i ]` indexing (100% portable
 * across WebGL2/Metal/Safari/D3D11/mobile GPUs — avoiding dynamic uniform-struct indexing and
 * `floatBitsToInt` bit-hacks that fail compilation or overflow mediump on real hardware).
 * A cheap range + facing check skips lamps that cannot reach the pixel.
 *
 * An open wood fire has no blue in its light, and no other lamp here is without it, so that marks one. It burns on an
 * altar, whose edge hides the ground close below from it. No shadow map is needed for that: ground that lies lower
 * than the top of the altar gets light only where the fire stands low over the edge.
 */
patchChunk('lights_fragment_begin', /#pragma unroll_loop_start(?=\s+for \( int i = 0; i < NUM_POINT_LIGHTS)[\s\S]*?#pragma unroll_loop_end/,
  `#ifndef TB_NO_POINT_LIGHTS
  vec3 tbTo;
  float tbReach;
  bool tbIsRoom;
  #pragma unroll_loop_start
  for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
    pointLight = pointLights[ i ];
    if ( pointLight.color.r + pointLight.color.g + pointLight.color.b > 0.0 ) {
      tbTo = pointLight.position - geometryPosition;
      tbReach = pointLight.distance;
      tbIsRoom = abs( pointLight.decay - ${ROOM_DECAY} ) < 0.01;
      if ( ( tbReach == 0.0 || dot( tbTo, tbTo ) < tbReach * tbReach ) && ( tbIsRoom
        || max( dot( geometryNormal, tbTo ), dot( geometryClearcoatNormal, tbTo ) ) > 0.0 ) ) {
        getPointLightInfo( pointLight, geometryPosition, directLight );
        if ( tbIsRoom ) {
          vec3 tbRoom = directLight.color * ${glslVec3(LAMP_LIGHT.tint)};
          float tbSide = 0.5 + 0.5 * dot( geometryNormal, directLight.direction );
          float tbLobe = 0.5 + 0.5 * dot( tbMirror, directLight.direction );
          tbRoomDiffuse += tbRoom * ( ${LAMP_LIGHT.diffuse[0].toFixed(3)} + ${LAMP_LIGHT.diffuse[1].toFixed(3)} * tbSide );
          tbRoomGloss += tbRoom * ( ${LAMP_LIGHT.gloss[0].toFixed(3)} + ${LAMP_LIGHT.gloss[1].toFixed(3)} * tbLobe * tbLobe * tbLobe + tbLow * ${glslVec3(LAMP_LIGHT.floor)} );
          directLight.color *= ${LAMP_LIGHT.direct.toFixed(3)};
        }
        if ( pointLight.color.b == 0.0 ) {
          float tbDown = dot( directLight.direction, viewMatrix[ 1 ].xyz );
          float tbBelow = dot( pointLight.position - geometryPosition, viewMatrix[ 1 ].xyz );
          directLight.color *= 1.0 - smoothstep( 2.6, 3.4, tbBelow ) * smoothstep( 0.30, 0.66, tbDown );
        }
        if ( directLight.color.r + directLight.color.g + directLight.color.b > 0.0 ) {
          RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
        }
      }
    }
  }
  #pragma unroll_loop_end
  #endif`);

// Three.js r188 natively evaluates Jimenez et al. `computeMultiBounceOcclusion` in `aomap_fragment`
// for both indirect diffuse and indirect specular on STANDARD/PHYSICAL materials.

/**
 * Phase 6: 12-tap Vogel-disk Poisson PCF filter rotated per pixel via interleaved gradient noise
 * with gentle radius scaling so shadow bases stay razor-sharp and wide courtyard penumbras stay smooth.
 */
patchChunk('shadowmap_pars_fragment', /vec2 texelSize = [\s\S]*?\) \* 0\.2;/, `vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
        vec2 radius = ( shadowRadius * 1.15 ) * texelSize;
        float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
        shadow = 0.0;
        if ( shadowMapSize.x <= 1024.5 || shadowRadius < 1.25 ) {
          for ( int sIdx = 0; sIdx < 4; sIdx ++ ) {
            vec2 sOff = vogelDiskSample( sIdx, 4, phi ) * radius;
            shadow += texture( shadowMap, vec3( shadowCoord.xy + sOff, shadowCoord.z ) );
          }
          shadow *= 0.25;
        } else {
          for ( int sIdx = 0; sIdx < 12; sIdx ++ ) {
            vec2 sOff = vogelDiskSample( sIdx, 12, phi ) * radius;
            shadow += texture( shadowMap, vec3( shadowCoord.xy + sOff, shadowCoord.z ) );
          }
          shadow *= ( 1.0 / 12.0 );
        }`);

/**
 * Room probes. See SHARED_ROOM_PROBES: a reflected ray inside the Heichal or the Devir runs to the wall that it
 * hits before the cube map is read. A wall close to the surface also shows sharper than a far one, because the cone
 * of a rough reflection is still narrow there (Lagarde and de Rousiers 2014, 4.10.2). The TSL form is
 * `RoomProbeNode` in tslShaders.ts.
 */
patchChunk('envmap_physical_pars_fragment', 'vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {', `
  #ifdef TB_INDOOR_SURFACE
    uniform vec3 uTbRoomMin[ 2 ], uTbRoomMax[ 2 ], uTbRoomEye[ 2 ];
    // xyz: the direction to look in from the probe; w: the share of the roughness that is left.
    vec4 tbRoomRay( const in vec3 ray, const in float roughness ) {
      vec3 at = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz;
      vec3 way = ray + ( 1.0 - step( 1e-5, abs( ray ) ) ) * 1e-4;
      vec4 result = vec4( ray, 1.0 );
      for ( int i = 0; i < 2; i ++ ) {
        vec3 low = uTbRoomMin[ i ], high = uTbRoomMax[ i ];
        if ( high.y > low.y && all( greaterThan( at, low - ${ROOM_PROBE_SLACK.toFixed(2)} ) ) && all( lessThan( at, high + ${ROOM_PROBE_SLACK.toFixed(2)} ) ) ) {
          vec3 from = clamp( at, low + 0.01, high - 0.01 );
          vec3 reach = max( ( high - from ) / way, ( low - from ) / way );
          float run = min( reach.x, min( reach.y, reach.z ) );
          vec3 seen = from + way * run - uTbRoomEye[ i ];
          float far = max( length( seen ), 1e-3 );
          result = vec4( seen / far, mix( clamp( run / far, ${ROOM_PROBE_SHARPEST.toFixed(2)}, 1.0 ), 1.0, roughness ) );
          break;
        }
      }
      return result;
    }
  #endif
  vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {`);
patchChunk('envmap_physical_pars_fragment', 'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );',
  `reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
      float tbRoomRough = roughness;
      #ifdef TB_INDOOR_SURFACE
        vec4 tbRoom = tbRoomRay( reflectVec, roughness );
        reflectVec = tbRoom.xyz;
        tbRoomRough *= tbRoom.w;
      #endif`);
patchChunk('envmap_physical_pars_fragment', 'textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) )',
  'textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( tbRoomRough ) )');
/** The brushed golden floor of the House (the one surface with both marks) has no shader patch of its own. */
patchChunk('color_fragment', /$/, `
#if defined( TB_INDOOR_SURFACE ) && defined( TB_NO_SHEET_WAVE )
  ${GLSL_GOLD_FLOOR}
#endif`);

/**
 * Beaten sheets are never quite flat. Broad waves, longer than the hammer marks in the textures, bend what the
 * metal mirrors, so a beam or a wall of gold shows light and shade along its length and not one even colour. They
 * follow the texture coordinates but do not fit into a tile, so they do not repeat with it.
 */
patchChunk('normalmap_pars_fragment', 'uniform vec2 normalScale;', `uniform vec2 normalScale;
  #ifdef TB_FLAGSTONE_RELIEF
    uniform float uTbHighDetail;
  #endif
  vec2 tbSheet( const in vec2 uv ) {
    float a = dot( uv, vec2( 9.1, 4.3 ) );
    float b = dot( uv, vec2( - 6.7, 15.9 ) ) + 1.3 * sin( a * 0.7 + 2.0 );
    float c = dot( uv, vec2( 23.7, - 12.1 ) ) + 1.6 * sin( b * 0.6 );
    return vec2( 0.90, 0.43 ) * 0.034 * cos( a ) + vec2( - 0.39, 0.92 ) * 0.032 * cos( b ) + vec2( 0.89, - 0.45 ) * 0.024 * cos( c );
  }`);
patchChunk('normal_fragment_maps', 'mapN.xy *= normalScale;', `mapN.xy *= normalScale;
  #if defined( STANDARD ) && !defined( TB_NO_SHEET_WAVE )
    if ( metalnessFactor > 0.5 ) mapN.xy += tbSheet( vNormalMapUv ) * min( abs( normalScale ), vec2( 1.0 ) );
  #endif`);

// Matsynth UV-free 3D solid cross-section evaluator (cedar growth rings & Turonian limestone strata, 0 KB textures).
patchChunk('fog_pars_vertex', /$/, '\n#if defined(STANDARD)&&(defined(TB_SOLID_CEDAR_CUT)||defined(TB_SOLID_LIMESTONE_STRATA))\nvarying vec3 vTbSolidPos;\n#endif');
patchChunk('begin_vertex', /$/, `\n#if defined(STANDARD)&&(defined(TB_SOLID_CEDAR_CUT)||defined(TB_SOLID_LIMESTONE_STRATA))\n{\n${GLSL_WORLD_POSITION}\nvTbSolidPos=tbWorld4.xyz;\n}\n#endif`);
patchChunk('fog_pars_fragment', /$/, `\n${GLSL_SOLID_PARS}`);
patchChunk('lights_physical_fragment', 'PhysicalMaterial material;', `\n${GLSL_SOLID_EVAL}\nPhysicalMaterial material;`);

// Three already filters the geometric normal. Add bounded slope variance from
// the normal map alone so a smooth face keeps its original specular highlight.
// Also apply procedural worn-stone flagstone specular/bevel/seam-AO relief on outdoor flat limestone/marble paving.
patchChunk('lights_physical_fragment', 'material.roughness = max( roughnessFactor, 0.045 );', `
  #if defined(TB_FLAGSTONE_RELIEF)&&defined(USE_NORMALMAP)&&defined(USE_ROUGHNESSMAP)&&!defined(TB_INDOOR_SURFACE)
    vec3 tbFN=normalize((vec4(nonPerturbedNormal,0.)*viewMatrix).xyz);
    float tbFUp=smoothstep(.86,.97,tbFN.y),tbFDry=tbFUp*(1.-step(.22,metalnessFactor))*step(.24,roughnessFactor);
    if(tbFDry>.01)roughnessFactor=mix(roughnessFactor,max(roughnessFactor,${FLAGSTONE_RELIEF.dryFloor.toFixed(2)}),tbFDry);
    vec3 tbFDpx=dFdx(-vViewPosition),tbFDpy=dFdy(-vViewPosition);
    vec2 tbFDux=dFdx(vNormalMapUv),tbFDuy=dFdy(vNormalMapUv);
    float tbFF=uTbHighDetail*(1.-smoothstep(${FLAGSTONE_RELIEF.fadeNear.toFixed(1)},${FLAGSTONE_RELIEF.fadeFar.toFixed(1)},length(vViewPosition)))*tbFDry*(1.-step(.97,roughnessFactor));
    if(tbFF>.01){
      vec4 tbFL=vec4(${FLAGSTONE_RELIEF.lattice.map(n => n.toString()).join(',')});
      vec2 tbFS=vec2(${FLAGSTONE_RELIEF.tileMeters.toFixed(1)})/tbFL.xy;
      float tbFR=floor(vNormalMapUv.y*tbFL.y);
      vec2 tbFU=vec2((vNormalMapUv.x-(mod(tbFR,2.)<.5?tbFL.z:tbFL.w))*tbFL.x,vNormalMapUv.y*tbFL.y);
      vec2 tbF=fract(tbFU),tbE=min(tbF,1.-tbF)*tbFS;
      float tbM=min(tbE.x,tbE.y),tbJ=1.-smoothstep(.016,.056,tbM),tbH=fract(sin(dot(floor(tbFU),vec2(127.1,311.7)))*43758.5453);
      float tbTR=mix(mix(roughnessFactor,mix(${FLAGSTONE_RELIEF.centerRough[0].toFixed(2)},${FLAGSTONE_RELIEF.centerRough[1].toFixed(2)},tbH),smoothstep(.08,.34,tbM)*.72),${FLAGSTONE_RELIEF.mortarRough.toFixed(2)},tbJ);
      roughnessFactor=max(mix(roughnessFactor,tbTR,tbFF),${FLAGSTONE_RELIEF.dryFloor.toFixed(2)});
      float tbJointAo=mix(1.,${FLAGSTONE_RELIEF.jointAo.toFixed(2)},tbJ*tbFF);
      material.diffuseColor*=tbJointAo;material.diffuseContribution*=tbJointAo;
      vec2 tbC=(tbF-.5)*.32+(smoothstep(.015,.09,tbF*tbFS)-smoothstep(.015,.09,(1.-tbF)*tbFS))*(1.-tbJ);
      vec3 tbFR1=cross(tbFDpy,nonPerturbedNormal),tbFR2=cross(nonPerturbedNormal,tbFDpx);
      float tbFDet=dot(tbFDpx,tbFR1),tbFOk=smoothstep(1e-6,1e-4,abs(tbFDet));
      vec3 tbFT=normalize((tbFR1*tbFDux.x+tbFR2*tbFDuy.x)*sign(tbFDet)/max(abs(tbFDet),1e-6)+vec3(1e-6,0.,0.));
      vec3 tbFB=normalize((tbFR1*tbFDux.y+tbFR2*tbFDuy.y)*sign(tbFDet)/max(abs(tbFDet),1e-6)+vec3(0.,1e-6,0.));
      normal=normalize(normal+(tbFT*tbC.x+tbFB*tbC.y)*(${FLAGSTONE_RELIEF.bevel.toFixed(3)}*tbFF*tbFOk));
    }
  #endif
  #ifdef USE_NORMALMAP
    vec3 tbSlope=normal-nonPerturbedNormal,tbDx=dFdx(tbSlope),tbDy=dFdy(tbSlope);
    roughnessFactor=sqrt(roughnessFactor*roughnessFactor+min(.36*(dot(tbDx,tbDx)+dot(tbDy,tbDy)),.12));
  #endif
  material.roughness = max( roughnessFactor, 0.045 );`);

/**
 * Multisampling shades the centre of a pixel even when a thin triangle covers only
 * its edge, so vertex colours there are extrapolated, to values in the thousands or
 * below zero. Bloom spreads one such pixel into a flash. Vertex tones in this model
 * stay under 8, and no lit surface needs more than 64.
 */
patchChunk('color_fragment', 'diffuseColor *= vColor;', 'diffuseColor *= clamp( vColor, 0.0, 8.0 );');
/** Give AgX its look (contrast and colour depth). The WebGPU renderer gets the same step in `webgpuRuntime.ts`. */
patchChunk('tonemapping_pars_fragment', 'color = AgXOutsetMatrix * color;', AGX_LOOK_GLSL);
// Fast tiers use ACES without a post pass. Roll off the brightest gilding before it goes white.
patchChunk('tonemapping_pars_fragment', 'color *= toneMappingExposure / 0.6;',
  `float tbPeak = max( color.r, max( color.g, color.b ) ) * toneMappingExposure;
  float tbExcess = max( tbPeak - ${ACES_SHOULDER.knee}, 0.0 );
  color *= (toneMappingExposure / 0.6) / (1.0 + tbExcess / ${ACES_SHOULDER.range.toFixed(1)});`);
patchChunk('tonemapping_pars_fragment', 'vec3 CustomToneMapping( vec3 color ) { return color; }', ACES_LOOK_GLSL);
// Safe finite clamp compatible with 16-bit half-float GPUs (max 65504) — avoids 1e6 overflow turning pixels black.
THREE.ShaderChunk.opaque_fragment = `
outgoingLight = vec3(
  ( outgoingLight.r == outgoingLight.r && abs( outgoingLight.r ) < 65000.0 ) ? clamp( outgoingLight.r, 0.0, 64.0 ) : 0.0,
  ( outgoingLight.g == outgoingLight.g && abs( outgoingLight.g ) < 65000.0 ) ? clamp( outgoingLight.g, 0.0, 64.0 ) : 0.0,
  ( outgoingLight.b == outgoingLight.b && abs( outgoingLight.b ) < 65000.0 ) ? clamp( outgoingLight.b, 0.0, 64.0 ) : 0.0
);
diffuseColor.a = clamp( diffuseColor.a, 0.0, 1.0 );
${THREE.ShaderChunk.opaque_fragment}`;

// ---------------------------------------------------------------------------
// Time-of-day presets
// ---------------------------------------------------------------------------

import { hourForTimeOfDay, normalizeSolarHour } from '../data/avodahSchedule';

export type TimeOfDay = 'tamid_morning' | 'midday' | 'tamid_afternoon' | 'twilight';
export const TIMES_OF_DAY: readonly TimeOfDay[] = ['tamid_morning', 'midday', 'tamid_afternoon', 'twilight'];

type LinearRGB = [number, number, number];

interface Preset {
  /** Compass bearing of the sun or moon: 90 = east, 180 = south, 270 = west. */
  bearing: number;
  /** Degrees above the horizon. */
  elevation: number;
  sunColor: LinearRGB;
  sunIntensity: number;
  /** Bearing of the brightest part of the horizon. Differs from the light only at dusk. */
  glowBearing: number;
  glowElevation: number;
  zenith: LinearRGB;
  middle: LinearRGB;
  horizonSun: LinearRGB;
  horizonAnti: LinearRGB;
  glow: LinearRGB;
  discRadiance: number;
  discSize: number;
  moon: number;
  stars: number;
  clouds: number;
  cloudLit: LinearRGB;
  cloudShade: LinearRGB;
  fogDensity: number;
  /** Mist that lies in the valleys: its density at the valley floor, per metre, and its colour. */
  mist: number;
  mistColor: LinearRGB;
  hemisphere: number;
  environment: number;
  exposure: number;
  /** Exposure inside the House. The lamps burn there at every hour, so it changes less than the one outside. */
  exposureIndoors: number;
  bloom: number;
  bloomThreshold: number;
  beams: number;
  lampGlow: number;
  /** Strength of the light that the golden rooms hold. By day the windows give part of it. */
  rooms: number;
}

const PRESETS: Record<TimeOfDay, Preset> = {
  // Low over Har HaZeisim. A little south of east so the gate piers and Ulam cast shadows across the stone.
  tamid_morning: {
    bearing: 110, elevation: 18, sunColor: [1.0, 0.73, 0.44], sunIntensity: 7.65,
    glowBearing: 110, glowElevation: 14,
    zenith: [0.032, 0.126, 0.39], middle: [0.155, 0.32, 0.62],
    horizonSun: [1.4, 0.84, 0.48], horizonAnti: [0.42, 0.51, 0.66],
    glow: [1.30, 0.72, 0.29], discRadiance: 34, discSize: 0.0135, moon: 0, stars: 0,
    clouds: 0.75, cloudLit: [1.82, 1.36, 0.88], cloudShade: [0.23, 0.32, 0.49],
    fogDensity: 0.00042, mist: 0.0074, mistColor: [1.14, 0.80, 0.52], hemisphere: 0.135, environment: 0.55,
    exposure: 0.73, exposureIndoors: 0.74,
    bloom: 0.18, bloomThreshold: 3.0, beams: 1.0, lampGlow: 0.26, rooms: 1,
  },
  // White marble in full sun has to stay below white, so that its joints and veins still show. The sun is warm and the sky deep,
  // so that the limestone keeps its honey tone in the light and the joints stay cool in the shade.
  midday: {
    bearing: 172, elevation: 62, sunColor: [1.0, 0.91, 0.755], sunIntensity: 5.85,
    glowBearing: 172, glowElevation: 62,
    zenith: [0.024, 0.112, 0.40], middle: [0.106, 0.29, 0.65],
    horizonSun: [0.66, 0.76, 0.87], horizonAnti: [0.58, 0.70, 0.84],
    glow: [0.55, 0.52, 0.44], discRadiance: 40, discSize: 0.0105, moon: 0, stars: 0,
    clouds: 0.55, cloudLit: [1.78, 1.71, 1.58], cloudShade: [0.32, 0.42, 0.56],
    fogDensity: 0.00032, mist: 0.0004, mistColor: [0.74, 0.78, 0.80], hemisphere: 0.125, environment: 0.53,
    exposure: 0.64, exposureIndoors: 0.72,
    bloom: 0.16, bloomThreshold: 2.8, beams: 0.3, lampGlow: 0.12, rooms: 1,
  },
  // The ninth hour of a winter day, between the slaughter of the afternoon Tamid and its offering. From here
  // the sun clears the House, so it still reaches the altar, and the shadows run long to the north-east.
  tamid_afternoon: {
    bearing: 218, elevation: 24, sunColor: [1.0, 0.66, 0.33], sunIntensity: 7.8,
    glowBearing: 224, glowElevation: 16,
    zenith: [0.027, 0.098, 0.315], middle: [0.175, 0.295, 0.53],
    horizonSun: [1.44, 0.78, 0.39], horizonAnti: [0.41, 0.48, 0.61],
    glow: [1.30, 0.64, 0.22], discRadiance: 32, discSize: 0.0135, moon: 0, stars: 0,
    clouds: 0.9, cloudLit: [1.88, 1.24, 0.72], cloudShade: [0.24, 0.30, 0.46],
    fogDensity: 0.00045, mist: 0.0030, mistColor: [1.12, 0.72, 0.42], hemisphere: 0.13, environment: 0.54,
    exposure: 0.74, exposureIndoors: 0.74,
    bloom: 0.28, bloomThreshold: 2.3, beams: 0.85, lampGlow: 0.33, rooms: 1,
  },
  // Full moon rising in the east, last light low in the west. The moon has to stay weak enough
  // for the fires and the doorway of the Heichal to be the brightest things in the court.
  twilight: {
    bearing: 100, elevation: 24, sunColor: [0.50, 0.66, 1.0], sunIntensity: 0.55,
    glowBearing: 268, glowElevation: 1,
    zenith: [0.0070, 0.020, 0.082], middle: [0.021, 0.056, 0.185],
    horizonSun: [0.46, 0.205, 0.105], horizonAnti: [0.038, 0.060, 0.145],
    glow: [0.085, 0.036, 0.018], discRadiance: 2.6, discSize: 0.014, moon: 1, stars: 1,
    clouds: 0.62, cloudLit: [0.26, 0.13, 0.11], cloudShade: [0.016, 0.030, 0.080],
    fogDensity: 0.00042, mist: 0.0030, mistColor: [0.055, 0.072, 0.135], hemisphere: 0.10, environment: 0.95,
    exposure: 0.94, exposureIndoors: 0.78,
    bloom: 0.24, bloomThreshold: 2.0, beams: 0.0, lampGlow: 1.0, rooms: 0.6,
  },
};

/**
 * Deep Jerusalem night sky after dusk (~19:45–04:30), distinct from the warm sunset horizon of canonical `twilight` (18:25).
 * Lower environment and exposure let the moonlit limestone stay subtly legible while altar fires, watch torches,
 * and the golden Heichal doorway glow dramatically.
 */
const DEEP_NIGHT: Preset = {
  bearing: 100, elevation: 24, sunColor: [0.56, 0.72, 1.0], sunIntensity: 0.44,
  glowBearing: 268, glowElevation: 1,
  zenith: [0.0028, 0.0072, 0.028], middle: [0.0085, 0.021, 0.068],
  horizonSun: [0.020, 0.032, 0.082], horizonAnti: [0.015, 0.026, 0.068],
  glow: [0.006, 0.010, 0.026], discRadiance: 3.1, discSize: 0.014, moon: 1, stars: 1,
  clouds: 0.45, cloudLit: [0.048, 0.068, 0.135], cloudShade: [0.006, 0.012, 0.030],
  fogDensity: 0.00046, mist: 0.0022, mistColor: [0.018, 0.028, 0.064], hemisphere: 0.11, environment: 0.56,
  exposure: 0.78, exposureIndoors: 0.78,
  bloom: 0.30, bloomThreshold: 1.75, beams: 0.0, lampGlow: 1.15, rooms: 0.78,
};

/**
 * Warm golden-hour sunset keyframe (~17:24), bridging `tamid_afternoon` (15:30) and canonical `twilight` (18:15)
 * so ~17:30 reads as low amber late-afternoon sun rather than cool slate-blue moonlight dusk.
 */
const GOLDEN_HOUR: Preset = {
  bearing: 256, elevation: 10, sunColor: [1.0, 0.60, 0.27], sunIntensity: 7.15,
  glowBearing: 262, glowElevation: 6,
  zenith: [0.025, 0.081, 0.26], middle: [0.17, 0.235, 0.42],
  horizonSun: [1.56, 0.71, 0.31], horizonAnti: [0.42, 0.39, 0.49],
  glow: [1.55, 0.64, 0.18], discRadiance: 26, discSize: 0.0145, moon: 0, stars: 0,
  clouds: 0.78, cloudLit: [1.88, 1.02, 0.52], cloudShade: [0.23, 0.245, 0.39],
  fogDensity: 0.00046, mist: 0.0038, mistColor: [1.22, 0.66, 0.34], hemisphere: 0.115, environment: 0.51,
  exposure: 0.76, exposureIndoors: 0.74,
  bloom: 0.29, bloomThreshold: 2.2, beams: 0.65, lampGlow: 0.54, rooms: 0.9,
};

/**
 * How much of its colour the sky keeps when it lights stone. The picture of the sky is graded deep blue. Used as a
 * light at full strength, that blue paints every shadow on white limestone ultramarine, which no eye and no camera
 * sees: both adapt, and shade reads as a cool grey. By day the light keeps `SKYLIGHT_CHROMA_DAY` of its colour and
 * all of its strength (luma does not change). Moonlight may stay bluer.
 */
const SKYLIGHT_CHROMA_DAY = 0.58;
const SKYLIGHT_CHROMA_NIGHT = 0.66;
const skylightChroma = (stars: number): number =>
  lerp(SKYLIGHT_CHROMA_DAY, SKYLIGHT_CHROMA_NIGHT, THREE.MathUtils.clamp(stars, 0, 1));

/**
 * Light from sunlit limestone on the fast tiers: `fromSky` is the share that it takes from the light of the sky, `gain`
 * how much stronger the hemisphere light gets for it, each under a high sun and under a low one. A low sun leaves most
 * of a court in shade and shines full on the walls, so shade needs more of both. `high` is the elevation in degrees
 * over which it goes from low to high. `warm` is how far that light goes to the colour `tint` (luma 1).
 */
const STONE_FILL = { fromSky: [0.22, 0.36], gain: [1.8, 2.1], high: [20, 55], warm: 0.72, tint: [1.24, 0.96, 0.56] } as const;

export function keepChroma(color: THREE.Color, keep: number): THREE.Color {
  const luma = color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722;
  return color.setRGB(lerp(luma, color.r, keep), lerp(luma, color.g, keep), lerp(luma, color.b, keep));
}

/** Adapt the uniforms of an environment bake (both back ends bake from them). The visible sky is not touched. */
function adaptSkylight(sky: SkyUniforms, stars: number): void {
  const keep = skylightChroma(stars);
  keepChroma(sky.uZenith.value, keep);
  keepChroma(sky.uMiddle.value, keep);
  keepChroma(sky.uCloudShade.value, keep);
  keepChroma(sky.uHorizonAnti.value, lerp(keep, 1, 0.5));
  // The direct sun is already in the lighting rig. Keep the bright cloud tops and solar aureole
  // from casting a second amber wash over every shadow when convolved into diffuse skylight.
  const day = 1 - THREE.MathUtils.clamp(stars, 0, 1);
  sky.uCloudLit.value.lerp(sky.uMiddle.value, 0.55 * day);
  sky.uHorizonSun.value.lerp(sky.uHorizonAnti.value, 0.46 * day);
  sky.uGlow.value.multiplyScalar(1 - 0.42 * day);
  sky.uSunRadiance.value.multiplyScalar(1 - 0.18 * day);
}

type SolarKey = TimeOfDay | 'golden_hour' | 'deep_night';
const SOLAR_KEYS: readonly SolarKey[] = [...TIMES_OF_DAY, 'golden_hour', 'deep_night'];
const SOLAR_PRESETS: Record<SolarKey, Preset> = { ...PRESETS, golden_hour: GOLDEN_HOUR, deep_night: DEEP_NIGHT };

/**
 * The sky across 24 solar hours, anchored to the four canonical presets plus golden-hour (17:24) and post-dusk deep-night keyframes.
 * After canonical `twilight` (18:25), the sky ramps smoothly down by 19:45 into crisp indigo-navy night until dawn.
 * At each anchor hour the preset applies exactly, so the four canonical views are unchanged.
 */
const SOLAR_KEYFRAMES: readonly (readonly [number, SolarKey])[] = [
  [0, 'deep_night'], [4.5, 'deep_night'], [6.5, 'tamid_morning'], [12, 'midday'],
  [15.5, 'tamid_afternoon'], [17.4, 'golden_hour'], [18.25, 'twilight'], [19.75, 'deep_night'], [24, 'deep_night'],
];

const SKY_COLORS = ['zenith', 'middle', 'horizonSun', 'horizonAnti', 'glow', 'cloudLit', 'cloudShade', 'mistColor'] as const;
const LIGHT_LEVELS = ['glowBearing', 'glowElevation', 'clouds', 'stars', 'fogDensity', 'mist', 'hemisphere', 'environment', 'bloom', 'bloomThreshold', 'lampGlow', 'rooms'] as const;

/**
 * A moment between two presets. The colours and levels mix. The light itself
 * fades out at its own place before the next one rises at its place, so no
 * shadow ever slides across the courts.
 */
function mixPresets(a: Preset, b: Preset, amount: number, out: Preset): Preset {
  const near = amount < 0.5 ? a : b;
  const sameLight = a.bearing === b.bearing && a.elevation === b.elevation && a.moon === b.moon;
  // The light is out only around the change itself. For most of the way it shines at its full strength.
  const light = THREE.MathUtils.smoothstep(Math.abs(amount - 0.5) * 2, 0, 0.55);
  out.bearing = near.bearing;
  out.elevation = near.elevation;
  out.sunColor = near.sunColor;
  out.discSize = near.discSize;
  out.moon = near.moon;
  out.sunIntensity = sameLight ? lerp(a.sunIntensity, b.sunIntensity, amount) : near.sunIntensity * light;
  out.discRadiance = sameLight ? lerp(a.discRadiance, b.discRadiance, amount) : near.discRadiance * light;
  for (const key of SKY_COLORS) {
    const color = out[key];
    for (let i = 0; i < 3; i++) color[i] = lerp(a[key][i]!, b[key][i]!, amount);
  }
  for (const key of LIGHT_LEVELS) out[key] = lerp(a[key], b[key], amount);
  // Keep eastern dawn glow anchored east when ramping out of DEEP_NIGHT (avoid sweeping through south).
  if (a === DEEP_NIGHT && b.moon === 0) {
    out.glowBearing = b.glowBearing;
    out.glowElevation = b.glowElevation;
  }
  // Exposure is a ratio, so it moves in equal steps of light.
  out.exposure = a.exposure * (b.exposure / a.exposure) ** amount;
  out.exposureIndoors = a.exposureIndoors * (b.exposureIndoors / a.exposureIndoors) ** amount;
  out.beams = lerp(a.beams, b.beams, Math.min(1, amount * 4));
  return out;
}

/** Unit vector for a compass bearing and an elevation, both in degrees. */
function bearingVector(bearing: number, elevation: number, out = new THREE.Vector3()): THREE.Vector3 {
  const b = THREE.MathUtils.degToRad(bearing);
  const e = THREE.MathUtils.degToRad(elevation);
  return out.set(Math.sin(b) * Math.cos(e), Math.sin(e), -Math.cos(b) * Math.cos(e));
}

// ---------------------------------------------------------------------------
// Sky
// ---------------------------------------------------------------------------

interface SkyUniforms extends Record<string, THREE.IUniform> {
  uTime: { value: number };
  uSunDirection: { value: THREE.Vector3 };
  uGlowDirection: { value: THREE.Vector3 };
  uSunRadiance: { value: THREE.Color };
  uZenith: { value: THREE.Color };
  uMiddle: { value: THREE.Color };
  uHorizonSun: { value: THREE.Color };
  uHorizonAnti: { value: THREE.Color };
  uGlow: { value: THREE.Color };
  uCloudLit: { value: THREE.Color };
  uCloudShade: { value: THREE.Color };
  /** x: radiance, y: angular radius, z: moon amount. */
  uDisc: { value: THREE.Vector3 };
  uClouds: { value: number };
  uStars: { value: number };
  /** Linear colour of the valley mist, and its density at the valley floor. */
  uMist: { value: THREE.Vector4 };
  /** Cached equirectangular sky + clouds texture (baked once per lighting preset / slow drift). */
  uSkyMap: { value: THREE.Texture | null };
  /** Multiplier to restore HDR sky radiance when stored in an 8-bit render target. */
  uSkyDecode: { value: number };
}

function createSkyUniforms(): SkyUniforms {
  const color = () => ({ value: new THREE.Color() });
  return {
    uTime: { value: 0 },
    uSunDirection: { value: new THREE.Vector3(1, 0, 0) },
    uGlowDirection: { value: new THREE.Vector3(1, 0, 0) },
    uSunRadiance: color(), uZenith: color(), uMiddle: color(),
    uHorizonSun: color(), uHorizonAnti: color(), uGlow: color(),
    uCloudLit: color(), uCloudShade: color(),
    uDisc: { value: new THREE.Vector3() },
    uClouds: { value: 0 },
    uStars: { value: 0 },
    uMist: { value: new THREE.Vector4() },
    uSkyMap: { value: null },
    uSkyDecode: { value: 1 },
  };
}

export interface HorizonUniforms {
  uGlowDirection: { value: THREE.Vector3 };
  uHorizonSun: { value: THREE.Color };
  uHorizonAnti: { value: THREE.Color };
}

/** Live sky horizon uniforms shared with distant city shaders for exact terrain/sky fog parity. */
export { GLSL_HORIZON, SHARED_HORIZON_UNIFORMS };
export function getSharedHorizonUniforms(): HorizonUniforms {
  return SHARED_HORIZON_UNIFORMS;
}

/** Live night-lift uniforms shared with Kohanim, night watchmen, and torch-bearers (0 in daylight). */
export const SHARED_NIGHT_WARM = { value: new THREE.Vector3(0, 0, 0) };
export const SHARED_NIGHT_MOON = { value: new THREE.Vector3(0, 0, 0) };

/** Cells of the sky bake around the horizon and from the lowest point to the zenith: 2.8° each. The horizon is a line of it. */
export const SKY_BAKE_GRID = [128, 64] as const;
/**
 * The twelve-band air of the sky bake. Its colour changes slowly over the sky, so it is worked out at the corners of
 * `SKY_BAKE_GRID` and not for each of up to two million texels: the live sky bakes again every six seconds, and in every
 * frame while the hour moves. The WebGPU back end works it out for each texel. The two differ by less than one step of an
 * 8-bit screen (scripts/test-webgl2-mote-parity.mjs).
 */
export const SKY_BAKE_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vAirDay, vAirOzone, vSunTrans;
uniform vec3 uGlowDirection;
uniform float uStars;
${GLSL_SKY_GRADE}
${GLSL_SPECTRAL_AIR}
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
  float phi = (uv.x - 0.5) * 6.28318530718;
  float theta = (uv.y - 0.5) * 3.14159265359;
  vec3 day = vec3(1.0), ozone = vec3(1.0);
  if (uv.y > 0.499) tbAirTints(vec3(cos(phi) * cos(theta), sin(theta), sin(phi) * cos(theta)), uGlowDirection, uStars, day, ozone);
  vAirDay = day;
  vAirOzone = ozone;
  vSunTrans = tbSunThroughAir(uGlowDirection.y);
}
`;

/**
 * Equirectangular bake shader: Jerusalem (~750 m ASL) Kasten-Young Rayleigh, twelve-band air with Chappuis ozone, two-lobe
 * and dust Mie, and 2-deck clouds, baked once per lighting update.
 */
export const SKY_BAKE_FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying vec3 vAirDay, vAirOzone, vSunTrans;
uniform float uTime, uSkyEncode, uSkyKeep;
uniform vec3 uZenith, uMiddle, uGlow, uCloudLit, uCloudShade;
uniform float uClouds, uStars;
${GLSL_SAMPLE_NOISE_2D}
${GLSL_CLOUD_FIELD}
${GLSL_HORIZON}
${GLSL_SKY_GRADE}
uniform vec3 uSunDirection;

float tbCloudDistance(vec3 d, float h) {
  return 2.0 * h / (d.y + sqrt(d.y*d.y + 4.0 * ${CLOUD_LAYER.curvature} * dot(d.xz, d.xz) * h));
}
float tbCloudHeight(vec3 p) {
  return (p.y + ${CLOUD_LAYER.curvature} * dot(p.xz, p.xz) - 1.0) / (${CLOUD_LAYER.top} - 1.0);
}
float tbCloudDensity(vec3 p, float h, vec2 wind, float bias, bool detail) {
  vec2 xz = p.xz + wind;
  float field = tbCloudField(xz);
  vec3 q = vec3(xz, p.y) * vec3(3.8, 3.8, 3.6) + 9.7;
  vec2 n = tbTexNoise3Pair(q);
  float ridge = 1.0 - abs(n.y * 2.0 - 1.0);
  float mass = field * 0.595 + n.x * 0.285 + ridge * 0.12 - bias - h*h * 0.23;
  if (detail) {
    vec2 fine = tbTexNoise3Pair(q * 2.18 + 4.2);
    mass += (fine.x - 0.5) * 0.15 + (0.28 - abs(fine.y * 2.0 - 1.0)) * 0.10;
    mass += (tbTexNoise3(q * 5.24 + 11.3) - 0.5) * 0.08;
  }
  return smoothstep(0.51, 0.64, mass) * smoothstep(0.0, 0.085, h) * (1.0 - smoothstep(0.80, 1.0, h));
}
float hg(float c, float g) {
  return (1.0 - g * g) / (12.5663706 * pow(max(1.0 + g * g - 2.0 * g * c, 1e-4), 1.5));
}
float kyAirmass(float e) {
  float elev = max(e, 0.0);
  float deg = asin(clamp(elev, 0.0, 1.0)) * 57.2957795;
  return 1.0 / max(elev + 0.15 * pow(max(deg + 3.885, 0.5), -1.253), 0.027);
}
void main() {
  float phi = (vUv.x - 0.5) * 6.28318530718;
  float theta = (vUv.y - 0.5) * 3.14159265359;
  float ct = cos(theta);
  vec3 d = vec3(cos(phi) * ct, sin(theta), sin(phi) * ct);
  float e = max(d.y, 0.0);
  float sunY = uGlowDirection.y;
  float cosGlow = clamp(dot(d, uGlowDirection), -1.0, 1.0);
  vec3 horizon = tbHorizon(d);

  const float JERUSALEM_AIR_DENSITY = 0.91;
  const vec3 BETA_R = vec3(0.055, 0.130, 0.224);
  const vec3 BETA_O3 = vec3(0.0085, 0.0260, 0.0018);
  vec3 betaExt = BETA_R * JERUSALEM_AIR_DENSITY + BETA_O3;
  float dayW = 1.0 - clamp(uStars, 0.0, 1.0);
  float amView = min(kyAirmass(e), 24.0);

  float rayDepthMid = 1.0 - exp(-e * (7.5 + 5.5 * uStars));
  float rayDepthZen = 1.0 - exp(-e * e * 4.2 - e * 0.75);
  vec3 col = mix(horizon, uMiddle, rayDepthMid);
  col = mix(col, uZenith, rayDepthZen);

  vec3 viewTrans = exp(-betaExt * max(amView - 1.0, 0.0) * 0.14);
  float rayPhase = 0.75 * (1.0 + cosGlow * cosGlow);
  float rayMod = smoothstep(0.05, 0.32, e) * dayW;
  vec3 cobaltGain = vec3(0.92, 0.98, 1.12);
  float rayLift = mix(1.0, 0.88 + 0.16 * rayPhase, rayMod * smoothstep(0.25, 0.85, e));
  col *= mix(vec3(1.0), viewTrans, rayMod * 0.48) * mix(vec3(1.0), cobaltGain, rayMod * rayDepthZen * 0.55) * rayLift;

  float hSunLuma = dot(uHorizonSun, vec3(0.2126, 0.7152, 0.0722));
  col = tbGradeSky(col, d, vAirDay, vAirOzone, uStars, smoothstep(0.04, 0.18, hSunLuma), uSkyKeep);

  vec3 mieTint = mix(vec3(1.0), vSunTrans / max(vSunTrans.r, 0.001), 0.32 * dayW);
  float mieNorm = mix(1.0, 0.65, clamp(uStars, 0.0, 1.0));
  float twoLobe = hg(cosGlow, 0.84) * 0.82 + hg(cosGlow, 0.36) * 0.78;
  float mie = mix(twoLobe, tbDustPhase(cosGlow) * 1.6, 0.65) * mieNorm;
  float mieDecay = exp(-e * (1.35 + 0.35 * uStars)) * (1.0 - 0.12 * clamp(sunY, 0.0, 1.0)) * smoothstep(0.0, 0.09, e);
  col += uGlow * mieTint * mie * mieDecay;

  // Chappuis Ozone Belt of Venus: anti-solar rose-violet twilight arch opposite low sun
  float beltWin = smoothstep(-0.08, 0.14, sunY) * (1.0 - smoothstep(0.26, 0.55, sunY)) * smoothstep(0.04, 0.18, hSunLuma);
  float antiBase = max(-cosGlow, 0.0);
  float antiW = antiBase * pow(max(antiBase, 1e-4), 0.6);
  float beltBand = exp(-e * 5.2) * smoothstep(0.015, 0.075, e);
  float venusLow = smoothstep(0.02, 0.18, sunY);
  vec3 venusTint = mix(vec3(0.11, 0.055, 0.135), vec3(0.22, 0.10, 0.17), venusLow);
  col += venusTint * beltWin * antiW * beltBand * mix(0.65, 1.0, dayW);

  if (uClouds > 0.0 && d.y > 0.012) {
    float back = 0.5 + 0.5 * cosGlow;
    float reached = mix(1.0, pow(back, 5.0), uStars);
    vec2 wind = tbCloudWind(uTime);
    vec2 p = tbTexRot * (d.xz / (d.y + 0.16) + wind * 0.55);
    float warp = tbTexFbm2(p * 0.9 + 3.0);
    float wisps = tbTexFbm2(vec2(p.x * 0.85, p.y * 3.3) + warp * 1.9);
    float hair = tbTexFbm2(vec2(p.x * 2.1 + p.y * 1.3, p.y * 13.0) + warp * 3.4);
    float patches = smoothstep(0.36, 0.68, tbTexFbm2(p * 0.55 + 21.0));
    float cirrus = smoothstep(0.42, 0.84, wisps * 0.80 + hair * 0.24) * patches * uClouds;
    col = mix(col, mix(uCloudShade, uCloudLit, (0.42 + 0.54 * back * back) * reached),
      cirrus * smoothstep(0.012, 0.20, d.y) * 0.34);

    float start = tbCloudDistance(d, 1.0);
    float stride = (tbCloudDistance(d, ${CLOUD_LAYER.top}) - start) / ${CLOUD_LAYER.steps.toFixed(1)};
    float jitter = fract(52.9829189 * fract(dot(floor(d * 940.0), vec3(0.06711056, 0.00583715, 0.043))));
    float offset = mix(jitter, 0.5, smoothstep(0.16, 0.72, d.y));
    float bias = 0.11 * (1.0 - uClouds) + 0.045 * smoothstep(0.7, 1.0, d.y) + 0.014;
    float mu = clamp(dot(d, uSunDirection), -1.0, 1.0);
    float phase = hg(mu, 0.78) * 0.65 + hg(mu, -0.22) * 0.35;
    vec3 light = vec3(0.0);
    float trans = 1.0;
    for (int i = 0; i < ${CLOUD_LAYER.steps}; ++i) {
      if (trans < 0.01) break;
      vec3 at = d * (start + (float(i) + offset) * stride);
      float h = tbCloudHeight(at);
      float rho = tbCloudDensity(at, h, wind, bias, true);
      if (rho > 0.001) {
        // Phase 6.5: 5-step volumetric cumulus sun march, now at each occupied view sample.
        float tau = 0.0;
        for (int j = 0; j < ${CLOUD_LAYER.sunSteps}; ++j) {
          vec3 sunAt = at + uSunDirection * ((float(j) + 0.5) * 0.085);
          tau += tbCloudDensity(sunAt, tbCloudHeight(sunAt), wind, bias, false) * 1.36;
        }
        float powder = 1.0 - exp(-tau * 2.0);
        float scatter = exp(-tau) * (0.81 + 0.55 * powder + 1.1 * phase);
        vec3 body = uCloudShade * (0.68 + 0.48 * h)
          + uCloudLit * ((scatter + 0.15 * h * powder) * reached);
        float opacity = 1.0 - exp(-rho * stride * 18.0 * uClouds);
        light += body * (trans * opacity);
        trans *= 1.0 - opacity;
      }
    }
    col = mix(col, col * trans + light, smoothstep(0.018, 0.245, d.y));
  }
  col = mix(horizon, col, smoothstep(-0.01, 0.05, d.y));
  gl_FragColor = vec4(col * uSkyEncode, 1.0);
}
`;

/**
 * Live Early-Z sky dome shader: single bilinear lookup into the baked equirectangular sky + clouds texture,
 * plus crisp native-resolution stars and sun/moon disc. Runs ONLY on unoccluded sky pixels (`gl_Position = clip.xyww`).
 */
const SKY_FRAGMENT = /* glsl */ `
varying vec3 vDirection;
uniform float uTime, uStars, uSkyDecode;
uniform vec3 uSunDirection, uDisc;
uniform sampler2D uSkyMap;
${GLSL_NOISE}
${GLSL_HORIZON}
vec3 starField(vec3 d) {
  vec3 total = vec3(0.0);
  for (int layer = 0; layer < 2; layer++) {
    float scale = layer == 0 ? 90.0 : 170.0;
    vec3 p = d * scale;
    vec3 c = floor(p);
    float h = tbHash13(c + float(layer) * 57.0);
    if (h > 0.972) {
      vec3 o = vec3(tbHash13(c + 11.0), tbHash13(c + 23.0), tbHash13(c + 37.0)) * 0.6 + 0.2;
      float r = length(p - c - o);
      float mag = pow(tbHash13(c + 71.0), 5.0);
      float twinkle = 0.75 + 0.25 * sin(uTime * (1.5 + 4.0 * tbHash13(c + 5.0)) + h * 900.0);
      vec3 tint = mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.86, 0.68), tbHash13(c + 91.0));
      total += tint * (0.16 + 2.6 * mag) * twinkle * (1.0 - smoothstep(0.02, 0.13 + 0.07 * mag, r));
    }
  }
  return total;
}
void main() {
  vec3 d = normalize(vDirection);
  vec2 skyUv = vec2(atan(d.z, d.x) * 0.15915494309 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830988618 + 0.5);
  vec3 col = texture2D(uSkyMap, skyUv).rgb * uSkyDecode;
  if (uStars > 0.0) {
    col += starField(d) * uStars * smoothstep(0.03, 0.32, d.y);
  }
  if (uDisc.x > 0.0) {
    float cosSun = dot(d, uSunDirection);
    float angle = acos(clamp(cosSun, -1.0, 1.0));
    float disc = 1.0 - smoothstep(uDisc.y * 0.90, uDisc.y, angle);
    if (disc > 0.0 || uDisc.z > 0.0) {
      vec3 discColor = vec3(1.0, 0.86, 0.62);
      if (uDisc.z > 0.0) {
        vec3 side = normalize(cross(uSunDirection, vec3(0.0, 1.0, 0.0)));
        vec3 top = cross(side, uSunDirection);
        vec2 m = vec2(dot(d, side), dot(d, top)) / uDisc.y;
        float maria = smoothstep(0.42, 0.66, tbFbm2(m * 1.7 + 4.2));
        discColor = mix(vec3(1.0, 0.96, 0.86), vec3(0.56, 0.57, 0.60), maria * 0.75);
        col += vec3(0.11, 0.13, 0.19) * exp(-angle * 11.0);
      }
      col = mix(col, discColor * uDisc.x, disc);
    }
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

interface SkyBaker {
  readonly target: THREE.WebGLRenderTarget;
  readonly decode: number;
  resize(width: number, height: number): void;
  /** `keep`: the share of the colour of the air that stays, 1 in the visible sky and less in light for the stone. */
  bake(renderer: THREE.WebGLRenderer, uniforms: SkyUniforms, keep?: number): void;
  dispose(): void;
}

function createSkyBaker(type: THREE.TextureDataType, width: number, height: number): SkyBaker {
  const halfFloat = type === THREE.HalfFloatType;
  const encode = halfFloat ? 1.0 : 0.25;
  const decode = halfFloat ? 1.0 : 4.0;
  const target = new THREE.WebGLRenderTarget(width, height, {
    type,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });
  const bakeUniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uSkyEncode: { value: encode },
    uSkyKeep: { value: 1 },
    uNoise2D: { value: getSharedNoise2D() },
    uSunDirection: { value: new THREE.Vector3(1, 0, 0) },
    uGlowDirection: { value: new THREE.Vector3(1, 0, 0) },
    uZenith: { value: new THREE.Color() },
    uMiddle: { value: new THREE.Color() },
    uHorizonSun: { value: new THREE.Color() },
    uHorizonAnti: { value: new THREE.Color() },
    uGlow: { value: new THREE.Color() },
    uCloudLit: { value: new THREE.Color() },
    uCloudShade: { value: new THREE.Color() },
    uClouds: { value: 0 },
    uStars: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    name: 'sky-bake',
    depthTest: false,
    depthWrite: false,
    fog: false,
    uniforms: bakeUniforms,
    vertexShader: SKY_BAKE_VERTEX,
    fragmentShader: SKY_BAKE_FRAGMENT,
  });
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, ...SKY_BAKE_GRID).deleteAttribute('normal'), mat);
  grid.frustumCulled = false;
  const lens = new THREE.OrthographicCamera();
  return {
    target,
    decode,
    resize(w: number, h: number) {
      if (target.width !== w || target.height !== h) target.setSize(w, h);
    },
    bake(renderer: THREE.WebGLRenderer, u: SkyUniforms, keep = 1) {
      bakeUniforms.uSkyKeep!.value = keep;
      bakeUniforms.uTime!.value = u.uTime.value;
      (bakeUniforms.uSunDirection!.value as THREE.Vector3).copy(u.uSunDirection.value);
      (bakeUniforms.uGlowDirection!.value as THREE.Vector3).copy(u.uGlowDirection.value);
      (bakeUniforms.uZenith!.value as THREE.Color).copy(u.uZenith.value);
      (bakeUniforms.uMiddle!.value as THREE.Color).copy(u.uMiddle.value);
      (bakeUniforms.uHorizonSun!.value as THREE.Color).copy(u.uHorizonSun.value);
      (bakeUniforms.uHorizonAnti!.value as THREE.Color).copy(u.uHorizonAnti.value);
      (bakeUniforms.uGlow!.value as THREE.Color).copy(u.uGlow.value);
      (bakeUniforms.uCloudLit!.value as THREE.Color).copy(u.uCloudLit.value);
      (bakeUniforms.uCloudShade!.value as THREE.Color).copy(u.uCloudShade.value);
      bakeUniforms.uClouds!.value = u.uClouds.value;
      bakeUniforms.uStars!.value = u.uStars.value;
      const prevTarget = renderer.getRenderTarget();
      const prevShadow = renderer.shadowMap.autoUpdate;
      const prevNeeds = renderer.shadowMap.needsUpdate;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(grid, lens);
      renderer.setRenderTarget(prevTarget);
      renderer.shadowMap.autoUpdate = prevShadow;
      renderer.shadowMap.needsUpdate = prevNeeds;
    },
    dispose() {
      grid.geometry.dispose();
      mat.dispose();
      target.dispose();
    },
  };
}

function createSkyDome(uniforms: SkyUniforms, radius: number): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 20),
    new THREE.ShaderMaterial({
      name: 'sky-dome',
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true,
      depthFunc: THREE.LessEqualDepth,
      fog: false,
      uniforms,
      vertexShader: /* glsl */ `
        varying vec3 vDirection;
        void main() {
          vDirection = position;
          vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          // Stay strictly inside [-1, 1] NDC (0.99999) so FP32 rounding never clips sky edges on Metal/ANGLE GPUs.
          gl_Position = vec4(clip.xy, clip.w * 0.99999, clip.w);
        }`,
      fragmentShader: SKY_FRAGMENT,
    }));
  dome.name = 'sky';
  // Render AFTER all opaque walls/hills/trees (Early-Z rejects 60-100% of sky pixels!) and BEFORE transparent effects.
  dome.renderOrder = 1000;
  dome.frustumCulled = false;
  return dome;
}

/**
 * Reusable environment-baking rig (mirrors `createEnvironmentRig` in webgpuRuntime.ts):
 * keeps one Scene, sky dome, stone floor, 10 walls on a shared unit BoxGeometry, and two
 * ShaderMaterials alive for the engine's lifetime instead of allocating/compiling per bake.
 */
interface EnvironmentRig {
  readonly scene: THREE.Scene;
  readonly uniforms: SkyUniforms;
  dispose(): void;
}

function createEnvironmentRig(envSkyBaker: SkyBaker): EnvironmentRig {
  const uniforms = createSkyUniforms();
  uniforms.uSkyMap.value = envSkyBaker.target.texture;
  uniforms.uSkyDecode.value = envSkyBaker.decode;
  const disposables: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const scene = new THREE.Scene();
  const dome = createSkyDome(uniforms, 400);
  own(dome.geometry);
  own(dome.material);
  scene.add(dome);
  const stone = own(new THREE.ShaderMaterial({
    name: 'env-stone',
    side: THREE.FrontSide,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vP;
      varying vec3 vN;
      void main() {
        vP = (modelMatrix * vec4(position, 1.0)).xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP;
      varying vec3 vN;
      uniform vec3 uSunDirection, uSunRadiance, uMiddle, uZenith;
      uniform float uStars;
      ${GLSL_NOISE}
      ${GLSL_HORIZON}
      void main() {
        vec3 n = normalize(vN);
        if (dot(n, vP) > 0.0) n = -n;
        vec3 albedo = vec3(0.74, 0.62, 0.45) * (0.82 + 0.36 * tbNoise3(floor(vP * 0.7)));
        float nightMix = clamp(uStars, 0.0, 1.0);
        vec3 ambient = mix(uMiddle, 0.5 * (uHorizonSun + uHorizonAnti), 0.5) * mix(0.78, 0.28, nightMix);
        vec3 light = uSunRadiance * max(dot(n, uSunDirection), 0.0) * 0.3183 + ambient;
        gl_FragColor = vec4(albedo * light, 1.0);
      }`,
  }));
  const floorGeo = own(new THREE.CircleGeometry(380, 48));
  const floor = new THREE.Mesh(floorGeo, stone);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -3;
  scene.add(floor);
  // Court walls: low enough to keep the sky open, with gaps that add contrast. All share one unit box.
  const wallBox = own(new THREE.BoxGeometry());
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2;
    const h = i % 3 === 0 ? 17 : 10;
    const wall = new THREE.Mesh(wallBox, stone);
    wall.scale.set(17, h, 2);
    wall.position.set(Math.cos(a) * 36, h / 2 - 3, Math.sin(a) * 36);
    wall.rotation.y = -a + Math.PI / 2;
    scene.add(wall);
  }
  return {
    scene,
    uniforms,
    dispose() {
      for (const item of disposables) item.dispose();
    },
  };
}

/**
 * Bake image-based light for one preset into a PMREM target using the persistent rig.
 */
function bakeEnvironment(
  renderer: THREE.WebGLRenderer,
  pmrem: THREE.PMREMGenerator,
  envSkyBaker: SkyBaker,
  rig: EnvironmentRig,
  sky: SkyUniforms,
  size: number,
): THREE.WebGLRenderTarget {
  const u = rig.uniforms;
  u.uSunDirection.value.copy(sky.uSunDirection.value);
  u.uGlowDirection.value.copy(sky.uGlowDirection.value);
  u.uSunRadiance.value.copy(sky.uSunRadiance.value);
  u.uZenith.value.copy(sky.uZenith.value);
  u.uMiddle.value.copy(sky.uMiddle.value);
  u.uHorizonSun.value.copy(sky.uHorizonSun.value);
  u.uHorizonAnti.value.copy(sky.uHorizonAnti.value);
  u.uGlow.value.copy(sky.uGlow.value);
  u.uCloudLit.value.copy(sky.uCloudLit.value);
  u.uCloudShade.value.copy(sky.uCloudShade.value);
  // Controlled soft solar specular lobe so gold, bronze, and marble catch real sunlight without PMREM fireflies.
  u.uDisc.value.set(Math.min(sky.uDisc.value.x * 0.28, 8.5), Math.max(sky.uDisc.value.y * 3.5, 0.045), sky.uDisc.value.z);
  u.uClouds.value = sky.uClouds.value;
  u.uStars.value = sky.uStars.value;
  u.uMist.value.copy(sky.uMist.value);
  u.uTime.value = 0;
  u.uSkyMap.value = envSkyBaker.target.texture;
  u.uSkyDecode.value = envSkyBaker.decode;
  envSkyBaker.bake(renderer, u, skylightChroma(sky.uStars.value));
  return pmrem.fromScene(rig.scene, 0.015, 0.1, 1000, { size });
}

/**
 * Bake the warm Sanctuary-rotunda / softbox PMREM used by Keilim 3D Studio.
 */
function bakeStudioEnvironment(pmrem: THREE.PMREMGenerator, size: number): THREE.WebGLRenderTarget {
  const rig = createStudioEnvironmentScene();
  try {
    return pmrem.fromScene(rig.scene, 0.02, 0.1, 100, { size });
  } finally {
    rig.dispose();
  }
}

// ---------------------------------------------------------------------------
// Terrain
// ---------------------------------------------------------------------------

function hash2(x: number, y: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a + (a - b + d - c) * u) * v;
}
/** Fractal noise, about -1..1. */
function fbm(x: number, y: number, octaves: number): number {
  let sum = 0;
  let amp = 0.5;
  for (let i = 0; i < octaves; i++) {
    sum += amp * (valueNoise(x, y) * 2 - 1);
    const nx = (0.8 * x - 0.6 * y) * 2.03 + 19.1;
    y = (0.6 * x + 0.8 * y) * 2.03 + 7.7;
    x = nx;
    amp *= 0.5;
  }
  return sum;
}

/** Smooth curve through [distance, height] points. */
function curve(points: readonly (readonly [number, number])[]): (x: number) => number {
  const n = points.length;
  const slope = points.map((_, i) => {
    const a = points[Math.max(0, i - 1)]!;
    const b = points[Math.min(n - 1, i + 1)]!;
    const p = points[i]!;
    // Flat at peaks and valley floors, so the curve never overshoots.
    if (i > 0 && i < n - 1 && (p[1] - a[1]) * (b[1] - p[1]) <= 0) return 0;
    return (b[1] - a[1]) / (b[0] - a[0]);
  });
  return (x) => {
    if (x <= points[0]![0]) return points[0]![1];
    if (x >= points[n - 1]![0]) return points[n - 1]![1];
    let i = 0;
    while (x > points[i + 1]![0]) i++;
    const [x0, y0] = points[i]!;
    const [x1, y1] = points[i + 1]!;
    const w = x1 - x0;
    const t = (x - x0) / w;
    const t2 = t * t;
    const t3 = t2 * t;
    return y0 * (2 * t3 - 3 * t2 + 1) + slope[i]! * w * (t3 - 2 * t2 + t)
      + y1 * (3 * t2 - 2 * t3) + slope[i + 1]! * w * (t3 - t2);
  };
}

// Ground height along each axis, measured from the platform floor. The shape
// follows the real site: Kidron about 60 m below the mount to the east, Har
// HaZeisim about 75 m above it, the shallow central valley to the west, the
// Hinnom junction to the south, and higher ridges to the north. From 660 m on
// these curves give way to the measured hills: see `measuredTerrainShare`.
const EAST = curve([[120, -22], [165, -36], [245, -64], [290, -62], [430, -22], [600, 34], [790, 76], [930, 70], [1300, 12], [1900, -10], [2700, 30], [4600, 60]]);
const LEGACY_WEST = curve([[120, -9], [160, -14], [225, -24], [300, -19], [470, 10], [680, 33], [1000, 26], [1500, 52], [2300, 64], [4600, 120]]);
const WEST = curve([[120, -9], [165, -15], [185, -15.5], [230, -7.5], [285, 2.5], [360, 14], [470, 22], [680, 34], [1000, 28], [1500, 52], [2300, 64], [4600, 120]]);
const LEGACY_SOUTH = curve([[120, -18], [190, -30], [340, -56], [520, -76], [640, -70], [900, -18], [1250, 36], [1700, 22], [2500, 62], [4600, 90]]);
const SOUTH_EXTENDED = curve([[120, -18], [190, -30], [340, -56], [430, -66], [620, -76], [850, -86], [1000, -72], [1280, 20], [1700, 22], [2500, 62], [4600, 90]]);
// Preserve bit-for-bit curve elevations inside s <= 340 while extending the downhill Tyropoeon grade to the 1-to-1 Shiloach Pool.
const SOUTH = (s: number): number => (s <= 340 ? LEGACY_SOUTH(s) : SOUTH_EXTENDED(s));
const LEGACY_NORTH = curve([[120, -9], [165, -14], [240, -15], [420, 6], [700, 24], [1050, 20], [1500, 74], [2300, 66], [4600, 120]]);
const NORTH = curve([[120, -8], [165, -8.5], [240, -5.5], [330, 0.5], [460, 10], [700, 24], [1050, 20], [1500, 74], [2300, 66], [4600, 120]]);

/** Pre-Pass-80 smooth heightfield (without noise or basin excavations) used as the J3DB re-seating baseline. */
function rawLegacyBase(x: number, z: number): number {
  const s = Math.pow(x * x * x * x + z * z * z * z, 0.25);
  const r2 = x * x + z * z || 1;
  const ew = (x * x) / r2;
  return ew * (x >= 0 ? EAST(s) : LEGACY_WEST(s)) + (1 - ew) * (z >= 0 ? LEGACY_SOUTH(s) : LEGACY_NORTH(s));
}

/** Real-Jerusalem smooth heightfield (without noise or basin excavations) across all 4 sides plus localized landforms. */
function rawNewBase(x: number, z: number): number {
  const s = Math.pow(x * x * x * x + z * z * z * z, 0.25);
  const r2 = x * x + z * z || 1;
  const ew = (x * x) / r2;
  let base = ew * (x >= 0 ? EAST(s) : WEST(s)) + (1 - ew) * (z >= 0 ? SOUTH(s) : NORTH(s));

  // South Ophel Saddle lift (Double & Triple Chuldah Gates). The second lift gives the Southern Steps about their real size: it
  // raises the hill before them to the foot of a flight from the surveyed sills (`MOUNT_SURVEY_DROP.huldahSill` in
  // herodianMount.ts), and reaches past the western end of the steps. It begins at the line of the Southern Wall and grows over
  // the next 22 m, so the ground inside of the Mount keeps its height.
  if (x > -116 && x < 120 && z > 172 && z < 336) {
    base += rectDepressionWeight(x, z, -64, 68, 224, 284, 52) * 13.5;
    const out = THREE.MathUtils.clamp(southOfWall(x, z) / 22, 0, 1);
    base += rectDepressionWeight(x, z, -84, 68, 200, 284, 26) * 7.3 * (out < 0.5 ? 2 * out * out : 1 - 2 * (1 - out) ** 2);
  }
  // NE Bethesda / Birket Israel valley dip so NE corner stays around -21..-23 m (real Birket Israel).
  if (x > 34 && x < 213 && z > -316 && z < -150) {
    base += rectDepressionWeight(x, z, 82, 165, -268, -198, 48) * -2.5;
  }
  // NW Antonia Bedrock Shoulder (zero at x <= -190 to keep Antonia Plaza & Struthion Pool untouched).
  if (x > -190 && x < -68 && z > -306 && z < -216) {
    base += rectDepressionWeight(x, z, -162, -96, -278, -244, 28) * 5.0;
  }
  // Davidson Park / Robinson's Arch Herodian Street cut (keeps -30.4 m street cleanly exposed).
  if (x > -208 && x < -132 && z > 190 && z < 270) {
    const w = rectDepressionWeight(x, z, -186, -154, 212, 248, 22);
    if (w > 0 && base > -32.8) base = lerp(base, -32.8, w);
  }
  // Narrow Herodian Tyropoeon gorge right along the Upper Western Wall up to Antonia Plaza (-13.8 m),
  // keeping Warren's Gate, Great Street & Antonia Plaza unburied while the Western Hill rises steeply west of x = -210 m.
  if (x > -216 && x < -152 && z > -268 && z < 95) {
    const w = rectDepressionWeight(x, z, -198, -162, -246, 75, 20);
    if (w > 0 && base > -16.8) base = lerp(base, -16.8, w);
  }
  return base;
}

/** Within this distance of the Even HaShtiyah, in metres, the ground is the surveyed one that walls, gates, streets and tunnels are built on. */
const SURVEYED_RADIUS = 660;
/** So are two places farther out: the lower City of David with the Shiloach pool, its dam and its wall, and the top of Har HaMishchah with its beacon. */
const SURVEYED_BEYOND = [{ x0: -200, x1: 180, z0: 400, z1: 960 }, { x0: 400, x1: 840, z0: -300, z1: 160 }] as const;
/** Over this many metres outside of them, the ground passes into the measured hills. */
const SURVEYED_EDGE = 340;

/** Share of the measured ground (`JERUSALEM_DEM`): exactly 0 in the surveyed zone round Har HaBayis, and 1 on the hills beyond it. */
export function measuredTerrainShare(x: number, z: number): number {
  let out = Math.hypot(x, z) - SURVEYED_RADIUS;
  for (const { x0, x1, z0, z1 } of SURVEYED_BEYOND) {
    if (out > 0) out = Math.min(out, Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, z0 - z, z - z1)));
  }
  return out <= 0 ? 0 : THREE.MathUtils.smoothstep(out, 0, SURVEYED_EDGE);
}

/** The curves of the four sides with hills and knolls on them, before any pool is cut. */
function modelledHeight(x: number, z: number): number {
  // A rounded square distance, so the valleys wrap the corners of the platform.
  const s = Math.pow(x * x * x * x + z * z * z * z, 0.25);
  const base = rawNewBase(x, z);
  const far = THREE.MathUtils.smoothstep(s, 180, 1100);
  const hills = fbm(x * 0.0021 + 5.2, z * 0.0021 - 3.1, 4) * lerp(3, 42, far);
  const knolls = fbm(x * 0.011 + 1.7, z * 0.011 + 8.3, 3) * lerp(1.6, 7, far);
  return Math.min(base + hills + knolls, s < 175 ? -6 : Infinity);
}

/** How far the measured hills lift or lower the modelled ground, in metres. The survey has a point every 229 m, so spurs and knolls are added between them. */
function measuredShift(x: number, z: number, modelled?: number): number {
  const share = measuredTerrainShare(x, z);
  if (share === 0) return 0;
  const spurs = fbm(x * 0.0052 + 3.3, z * 0.0052 - 6.1, 4) * 19;
  return share * (JERUSALEM_DEM.heightAt(x, z) + spurs - (modelled ?? modelledHeight(x, z)));
}

/** North of this line, in metres south of the Even HaShtiyah, `irDavidRelief` leaves the ground as it is: the Mount, the Southern Steps and the road round the Old City all lie north of it. */
export const IR_DAVID_RELIEF_NORTH = 380;
const IR_DAVID_RELIEF_SOUTH = 1560;
/**
 * The bed of the Kidron and the eastern crest of Ir David, by distance south (z). The line of the bed follows the culvert of
 * the stream on today's map, and its heights start from the spring: the bed of the Gichon is about 636 m above the sea.
 * Columns: z, x of the bed, height of the bed, x of the crest, height of the crest.
 */
const KIDRON: readonly (readonly [z: number, bedX: number, bedY: number, crestX: number, crestY: number])[] = [
  [380, 177, -56, 100, -54], [400, 150, -64, 62, -56], [422, 137, -72, 36, -58], [442, 126, -80, 16, -60],
  [471, 112, -91, 3, -63], [500, 104, -100, 3, -64], [547, 92, -109.2, 4, -66], [620, 78, -112.4, 14, -68],
  [703, 64, -115.6, 4, -75], [752, 54, -118, -12, -88], [800, 34, -120, -24, -101], [852, 12, -122, -36, -109],
  [957, -40, -124.5, -100, -103], [1064, -89, -126.5, -160, -80], [1096, -84, -127, -160, -80], [1156, -52, -127.6, -130, -84],
  [1240, -11, -128.4, -95, -92], [1302, 36, -129, -50, -98], [1430, 103, -130, 10, -98], [1560, 230, -131, 130, -98],
];
const kidronColumn = (k: 1 | 2 | 3 | 4) => curve(KIDRON.map((row) => [row[0], row[k]] as const));
const [kidronX, kidronY, crestX, crestY] = [kidronColumn(1), kidronColumn(2), kidronColumn(3), kidronColumn(4)];
/**
 * How far the floor of the Tyropoeon lies below the curves of `rawNewBase`, as a share of `SHILOACH_DROP`, so its street falls
 * evenly to the Shiloach. The drop itself may only be read in a function: in the built app this module can run before
 * chizkiyahuTunnel.ts.
 */
const tyropoeonShare = curve([[410, 0], [474, 0.1838], [524, 0.3965], [574, 0.6093], [621, 0.735], [669, 0.8221], [719, 0.9091], [768, 0.9816], [796, 1], [950, 1], [1120, 0]]);

/**
 * The ground of Ir David. The curves of the four sides make one shallow bowl south of the Ophel; here the Tyropoeon and the
 * Kidron are cut into it, with the ridge of Ir David between them, down to the real heights of the Gichon and the Shiloach.
 * It only ever lowers the ground.
 */
function irDavidRelief(x: number, z: number, h: number): number {
  if (z <= IR_DAVID_RELIEF_NORTH || z >= IR_DAVID_RELIEF_SOUTH || x <= -250 || x >= 420) return h;
  const { smoothstep } = THREE.MathUtils;
  const drop = SHILOACH_DROP * tyropoeonShare(z);
  if (drop < 0 && x < 100) {
    const valley = 1 - smoothstep(x, -92, -48);
    const across = smoothstep(x, -250, -160) * (1 - smoothstep(x, 20, 100));
    h += drop * across * (valley + (1 - valley) * smoothstep(z, 690, 796));
  }
  const bed = kidronY(z);
  if (h <= bed) return h;
  const out = Math.max(0, Math.abs(x - kidronX(z)) - 5);
  // The western side is a long gentle foot under a steep crest, and the eastern side a plain slope.
  const side = x < kidronX(z)
    ? bed + (crestY(z) - bed) * Math.pow(out / (kidronX(z) - crestX(z) - 5), 2.6)
    : bed + 0.085 * Math.pow(out, 1.4);
  h = Math.min(h, lerp(side, h, smoothstep(z, 1430, IR_DAVID_RELIEF_SOUTH)));
  // The hollow of the spring, at the foot of the slope.
  const w = rectDepressionWeight(x, z, GIHON.x - 7, GIHON.x + 16, GIHON.z - 11, GIHON.z + 11, 5);
  return w > 0 && h > SPRING_GROUND ? lerp(h, SPRING_GROUND, w) : h;
}

/** Elevation delta (m) between the drawn terrain and the legacy pre-Pass-80 baseline, used to re-seat pre-baked J3DB buildings. */
export function terrainDeltaAt(x: number, z: number): number {
  const shift = rawNewBase(x, z) - rawLegacyBase(x, z) + measuredShift(x, z);
  if (z <= IR_DAVID_RELIEF_NORTH || z >= IR_DAVID_RELIEF_SOUTH) return shift;
  const natural = modelledHeight(x, z);
  const h = natural + measuredShift(x, z, natural);
  return shift + irDavidRelief(x, z, h) - h;
}

/** Backwards-compatible alias for `terrainDeltaAt` (re-seats all 4 sides of pre-baked J3DB buildings). */
export function terrainSouthDeltaAt(x: number, z: number): number {
  return terrainDeltaAt(x, z);
}

// Precomputed rotation for the Open-Sky Struthion Pool basin (NW of Antonia, [-233.6, -250.5], 52 × 14 m, yaw 0.68).
const STRUTHION_CX = -233.6;
const STRUTHION_CZ = -250.5;
const STRUTHION_YAW = 0.68;
const STRUTHION_COS = Math.cos(STRUTHION_YAW);
const STRUTHION_SIN = Math.sin(STRUTHION_YAW);

/** 1 inside the axis-aligned rectangle, tapering smoothly to 0 over `taper` metres outside. */
function rectDepressionWeight(
  px: number, pz: number,
  x0: number, x1: number, z0: number, z1: number,
  taper: number,
): number {
  const dx = Math.max(0, x0 - px, px - x1);
  const dz = Math.max(0, z0 - pz, pz - z1);
  const dist = Math.hypot(dx, dz);
  if (dist >= taper) return 0;
  if (dist <= 0) return 1;
  return 1 - THREE.MathUtils.smoothstep(dist, 0, taper);
}

/** Era-scoped terrain depression (m) carving the Bayis Rishon Givati rock-cut defensive moat below natural hillside. */
function rishonMoatCarveDelta(x: number, z: number): number {
  if (x <= -74 || x >= 74 || z <= 318 || z >= 366) return 0;
  return 16.5 * rectDepressionWeight(x, z, -66, 66, 324, 359, 6.0);
}

/** Ground height in metres at any point outside the platform. */
export function terrainHeightAt(x: number, z: number): number {
  return poolRim(x, z, terrainSample(x, z));
}

/** `shiloachTerrain` describes the rock round the outlet at the height of an earlier pool. Move its planes down with the pool. */
const poolRim = (x: number, z: number, y: number): number =>
  z > IR_DAVID_RELIEF_NORTH ? shiloachTerrain(x, z, y - SHILOACH_DROP) + SHILOACH_DROP : y;

function terrainSample(x: number, z: number): number {
  const modelled = modelledHeight(x, z);
  let h = irDavidRelief(x, z, modelled + measuredShift(x, z, modelled));

  // The ground round the open channel from the mouth of the tunnel to the great pool, and west of the pool, is cut level just
  // below the rim. North of the mouth `shiloachTerrain` puts the rock back.
  if (x > -148 && x < -88 && z > 783 && z < 831) {
    const w = Math.max(rectDepressionWeight(x, z, -142, -94, 789, 810, 6), rectDepressionWeight(x, z, -134, -112, 808, 825, 6));
    const court = SHILOACH.rim - 0.3;
    if (w > 0 && h > court) h = lerp(h, court, w);
  }

  // Excavate the 1-to-1 Shiloach Pool basin (its floor lies 5.8 m below the rim)
  // smoothly to 10.3 m below the rim, with widened inner flat footprint so coarse 288×128 polar triangles
  // stay strictly below water at all 4 corners (incl. NW), tapering over 4.5 m so zero Mount anchors drift.
  if (x > -119.5 && x < -51.0 && z > 806.0 && z < 875.5) {
    const w = rectDepressionWeight(x, z, -114.6, -55.6, 810.6, 870.6, 4.5);
    const floor = SHILOACH.rim - 10.3;
    if (w > 0 && h > floor) h = lerp(h, floor, w);
  }

  // Excavate the Open-Sky Struthion Pool basin (NW of Antonia, yaw 0.68, floor ~-21.7 m, water ~-18.2 m)
  // smoothly below -23.0 m (target -25.5 m so polar mesh triangles stay strictly below water inside walls),
  // tapering over 3.5 m outside the basin walls (35+ m clear of Mount NW corner).
  if (x > -270 && x < -198 && z > -284 && z < -216) {
    const dx = x - STRUTHION_CX;
    const dz = z - STRUTHION_CZ;
    const u = dx * STRUTHION_COS - dz * STRUTHION_SIN;
    const v = dx * STRUTHION_SIN + dz * STRUTHION_COS;
    const w = rectDepressionWeight(u, v, -26.3, 26.3, -7.3, 7.3, 3.5);
    if (w > 0 && h > -25.5) h = lerp(h, -25.5, w);
  }

  // Keep rendered terrain (both fine & coarse polar meshes) strictly beneath the deepened -18.8 m
  // northern Kotel Plaza terrace & Wilson's Arch underpass floor (0 poke-through, inside [-22, -16.5],
  // stopping north of z=122 so the outside-wall anchor at (-164, 129) remains 0.000 m untouched).
  if (h > -20) {
    const w = rectDepressionWeight(x, z, -198, -158, 90, 118, 4);
    if (w > 0) h = lerp(h, -20, w);
  }

  return h;
}
function lerp(a: number, b: number, t: number): number { return a + (b - a) * t; }

/** Half of the carriageway of the modern road that is drawn without the photograph, and its kerbs, in metres. */
export const MODERN_ROAD = { half: 4, kerb: 0.62, rise: 0.23 } as const;

// Approximate centreline traced in world metres from the bundled near aerial.
// Follow Ma'ale HaShalom past Dung Gate, Ofel, Jericho, Sultan Suleiman,
// then the western perimeter. The square reconstruction needs room for its
// eastern stair, which extends beyond the photographed road.
function perimeterRoute(aerial: boolean) {
  const corners = [
    [-510, 488], [-395, 478], [-238, 368],
    ...(aerial ? [[-137, 356], [62, 345], [141, 258], [173, 198], [181, -36], [161, -235]]
      : [[-130, 366], [180, 376], [220, 185], [220, -197]]),
    [222, -264], [300, -420], [182, -549], [108, -659],
    [-237, -589], [-345, -531], [-465, -531], [-627, -420],
    [-765, -363], [-794, -257], [-1040, -97], [-820, 135], [-842, 320], [-786, 486],
  ].map(([x, z]) => new THREE.Vector2(x, z));
  const path = new THREE.CurvePath<THREE.Vector2>();
  const turns = corners.map((p, i) => {
    const a = corners[(i + corners.length - 1) % corners.length]!;
    const b = corners[(i + 1) % corners.length]!;
    const trim = Math.min(65, 0.44 * p.distanceTo(a), 0.44 * p.distanceTo(b));
    return new THREE.QuadraticBezierCurve(p.clone().lerp(a, trim / p.distanceTo(a)), p,
      p.clone().lerp(b, trim / p.distanceTo(b)));
  });
  turns.forEach((turn, i) => {
    path.add(turn);
    path.add(new THREE.LineCurve(turn.v2, turns[(i + 1) % turns.length]!.v0));
  });
  const length = path.getLength();
  const count = Math.ceil(length / 10) * 5;
  const points = Array.from({ length: count }, (_, i) => path.getPoint(i / count));
  const heights = points.map(p => terrainHeightAt(p.x, p.y));
  const cells = new Map<number, number[]>();
  const key = (x: number, z: number) => x * 1024 + z;
  const stations = points.map((p, i) => {
    // Symmetric triangular filter over 80 metres, wrapping across the seam.
    let y = 0;
    for (let j = -19; j <= 19; j++) y += heights[(i + count + j) % count]! * (20 - Math.abs(j)) / 400;
    const dir = points[(i + 1) % count]!.clone().sub(points[(i + count - 1) % count]!).normalize();
    const k = key(Math.floor(p.x / 64), Math.floor(p.y / 64));
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k)!.push(i);
    return { x: p.x, z: p.y, nx: -dir.y, nz: dir.x, y };
  });
  function nearest(x: number, z: number, radius: number) {
    let best = radius * radius, index = -1;
    for (let a = Math.floor((x - radius) / 64); a <= (x + radius) / 64; a++) {
      for (let b = Math.floor((z - radius) / 64); b <= (z + radius) / 64; b++) {
        const cell = cells.get(key(a, b));
        if (!cell) continue;
        for (const i of cell) {
          const p = stations[i]!;
          const d = (x - p.x) ** 2 + (z - p.z) ** 2;
          if (d < best) { best = d; index = i; }
        }
      }
    }
    if (index < 0) return;
    const p = stations[index]!;
    const along = (x - p.x) * p.nz - (z - p.z) * p.nx;
    const rise = stations[(index + 1) % count]!.y - stations[(index + count - 1) % count]!.y;
    const across = Math.abs((x - p.x) * p.nx + (z - p.z) * p.nz);
    return { distance: Math.sqrt(best), across, height: p.y + along * rise * count / (2 * length) };
  }
  // Clearance includes the interpolation error of the stride-two terrain.
  const deck = aerial ? 0 : 0.85;
  /** The top of the road that is drawn without the photograph: the carriageway and its kerbs. Null beside it. */
  function top(x: number, z: number): number | null {
    const road = nearest(x, z, 5);
    if (!road || road.across > MODERN_ROAD.half + MODERN_ROAD.kerb) return null;
    return road.height + deck + (road.across > MODERN_ROAD.half ? MODERN_ROAD.rise : 0);
  }
  return { stations, nearest, top, deck };
}
const routes: Partial<Record<'photo' | 'model', ReturnType<typeof perimeterRoute>>> = {};
export function modernPerimeter(aerial: boolean) {
  return routes[aerial ? 'photo' : 'model'] ??= perimeterRoute(aerial);
}

function applyRoadGrade(
  grade: ReturnType<typeof modernPerimeter> | undefined,
  x: number,
  z: number,
  h = terrainHeightAt(x, z),
): number {
  if (!grade || x < -1120 || x > 390 || z < -750 || z > 590) return h;
  const road = grade.nearest(x, z, 64);
  if (!road) return h;
  const bed = 6 + Math.hypot(x, z) * 0.017;
  return lerp(road.height, h, THREE.MathUtils.smoothstep(road.distance, bed, bed + 24));
}

/** Scattered layers of living trees and shrubs. The other layers are rocks and grass. */
const PLANT_LAYERS: ReadonlySet<string> = new Set([
  'olives-near', 'olives-near-gnarled', 'olives-far', 'cypress-near', 'cypress-far', 'maquis-scrub', 'date-palms-oasis',
]);

const gradeListeners = new Set<() => void>();
let activeTerrainGrade: ReturnType<typeof modernPerimeter> | undefined;

const TERRAIN_AROUND = 192;
const TERRAIN_RINGS = 96;
const TERRAIN_INNER = 112;
const TERRAIN_LOG_SPAN = Math.log(TERRAIN_RADIUS / TERRAIN_INNER);

/**
 * Ir David and the two valleys beside it, from the Stepped Stone Structure to where the valleys meet, in lines of the grid. One
 * cell of the grid is 20 to 35 m wide there. That is too coarse for a crest 60 m wide over slopes of 40 m, which it cuts off by up
 * to 10 m, so each side of its triangles is drawn in `parts`. The triangles of the coarse ground are twice as long, and get
 * `coarseParts`: enough to keep the ground within about 1 m, with few triangles for slow devices.
 */
const FINE_SLOPE = { ring0: 34, ring1: 58, a0: 38, a1: 54, parts: 5, coarseParts: 6 } as const;
type GridPoint = readonly [x: number, y: number, z: number, ring: number, a: number];

/**
 * A point inside a triangle of the grid, at `u`, `v` and `w` between its corners. On the border of `FINE_SLOPE` it stays on the
 * edge of the large triangle, so no gap opens to the next one.
 */
function fineSlopePoint(p: GridPoint, q: GridPoint, r: GridPoint, u: number, v: number, w: number): [number, number, number] {
  const mix = (k: 0 | 1 | 2 | 3 | 4) => p[k] * u + q[k] * v + r[k] * w;
  const [x, z, ring, a] = [mix(0), mix(2), mix(3), mix(4)];
  const { ring0, ring1, a0, a1 } = FINE_SLOPE;
  const border = [ring - ring0, ring1 - ring, a - a0, a1 - a].some((d) => d < 1e-6);
  return [x, border ? mix(1) : terrainSample(x, z), z];
}

/** The small triangles of one large triangle, as corners in steps of 1 / `parts` along its sides. */
function fineSlopeSplit(parts: number): [number, number][][] {
  const out: [number, number][][] = [];
  for (let i = 0; i < parts; i++) for (let j = 0; i + j < parts; j++) {
    out.push([[i, j], [i + 1, j], [i, j + 1]]);
    if (i + j < parts - 1) out.push([[i + 1, j], [i + 1, j + 1], [i, j + 1]]);
  }
  return out;
}

/** Replace the large triangles of `FINE_SLOPE` in both levels of the ground. Returns the positions with the new points added. */
function refineSlope(positions: Float32Array, layers: readonly (readonly [tiles: Uint32Array[], parts: number])[]): Float32Array<ArrayBuffer> {
  const extra: number[] = [];
  const corner = (i: number): GridPoint =>
    [positions[3 * i]!, positions[3 * i + 1]!, positions[3 * i + 2]!, Math.floor(i / TERRAIN_AROUND), i % TERRAIN_AROUND];
  const { ring0, ring1, a0, a1 } = FINE_SLOPE;
  const inside = ([, , , ring, a]: GridPoint) => ring >= ring0 && ring <= ring1 && a >= a0 && a <= a1;
  for (const [tiles, parts] of layers) tiles.forEach((tile, k) => {
    const out: number[] = [];
    let start = 0;
    for (let i = 0; i < tile.length; i += 3) {
      const [p, q, r] = [corner(tile[i]!), corner(tile[i + 1]!), corner(tile[i + 2]!)];
      if (!inside(p) || !inside(q) || !inside(r)) continue;
      for (const id of tile.subarray(start, i)) out.push(id);
      start = i + 3;
      const first = (positions.length + extra.length) / 3;
      const ids = new Map<number, number>();
      for (let u = parts; u >= 0; u--) for (let v = parts - u; v >= 0; v--) {
        ids.set(u * 100 + v, first + ids.size);
        extra.push(...fineSlopePoint(p, q, r, u / parts, v / parts, (parts - u - v) / parts));
      }
      for (const small of fineSlopeSplit(parts)) for (const [u, v] of small) out.push(ids.get(u * 100 + v)!);
    }
    if (start) {
      for (const id of tile.subarray(start)) out.push(id);
      tiles[k] = Uint32Array.from(out);
    }
  });
  return Float32Array.from([...positions, ...extra]);
}

/**
 * Open the ground where it crosses the mouth of the tunnel at the spring: the slope rises there through the passage, from below
 * its floor to above its vault. Returns copies of both levels, for the eras that have the tunnel.
 */
function cutSpringPortal(positions: Float32Array, layers: readonly Uint32Array[][]) {
  type P = [number, number, number];
  const top = GIHON.bed + vaultHeight(0) + 0.35;
  const sides: ((p: P) => number)[] = [
    (p) => p[0] - (GIHON.x - 16), (p) => GIHON.x - 3 - p[0], (p) => p[2] - (GIHON.z - 0.68), (p) => GIHON.z + 0.68 - p[2], (p) => top - p[1],
  ];
  const extra: number[] = [];
  const open = layers.map((tiles) => tiles.map((tile) => {
    const out: number[] = [];
    let start = 0;
    for (let i = 0; i < tile.length; i += 3) {
      const corners = [0, 1, 2].map((k): P => [0, 1, 2].map((axis) => positions[3 * tile[i + k]! + axis]!) as P);
      if (sides.some((side) => corners.every((p) => side(p) <= 0))) continue;
      const kept: P[][] = [];
      let rest = corners;
      for (const side of sides) {
        const within: P[] = [], beyond: P[] = [];
        rest.forEach((p, k) => {
          const q = rest[(k + 1) % rest.length]!;
          const [d, e] = [side(p), side(q)];
          if (d >= 0) within.push(p);
          if (d <= 0) beyond.push(p);
          if (d * e < 0) {
            const at = p.map((c, axis) => lerp(c, q[axis]!, d / (d - e))) as P;
            within.push(at);
            beyond.push(at);
          }
        });
        if (beyond.length > 2) kept.push(beyond);
        rest = within;
      }
      if (rest.length < 3) continue;
      for (const id of tile.subarray(start, i)) out.push(id);
      start = i + 3;
      for (const polygon of kept) {
        const first = (positions.length + extra.length) / 3;
        for (const p of polygon) extra.push(...p);
        for (let k = 2; k < polygon.length; k++) out.push(first, first + k - 1, first + k);
      }
    }
    if (!start) return tile;
    for (const id of tile.subarray(start)) out.push(id);
    return Uint32Array.from(out);
  }));
  return { positions: Float32Array.from([...positions, ...extra]), open };
}

/** `terrainSample` at each corner of the polar grid, kept once read: the trees ask for the same corners many times. */
const gridCorners: number[] = [];
const gridCornersByGrade = new WeakMap<ReturnType<typeof modernPerimeter>, number[]>();
const POLAR_R_TABLE = Float64Array.from(
  { length: TERRAIN_RINGS + 1 },
  (_, r) => TERRAIN_INNER * Math.pow(TERRAIN_RADIUS / TERRAIN_INNER, r / TERRAIN_RINGS),
);
const POLAR_COS_TABLE = Float64Array.from(
  { length: TERRAIN_AROUND },
  (_, a) => Math.cos((a / TERRAIN_AROUND) * Math.PI * 2),
);
const POLAR_SIN_TABLE = Float64Array.from(
  { length: TERRAIN_AROUND },
  (_, a) => Math.sin((a / TERRAIN_AROUND) * Math.PI * 2),
);
type MutableGridPoint = [number, number, number, number, number];
const _pgV00: MutableGridPoint = [0, 0, 0, 0, 0];
const _pgV01: MutableGridPoint = [0, 0, 0, 0, 0];
const _pgV10: MutableGridPoint = [0, 0, 0, 0, 0];
const _pgV11: MutableGridPoint = [0, 0, 0, 0, 0];

function fillPolarCorner(
  out: MutableGridPoint,
  r: number,
  a: number,
  grade: ReturnType<typeof modernPerimeter> | undefined,
  gradeCache: number[],
): GridPoint {
  const rr = POLAR_R_TABLE[r]!;
  const px = POLAR_COS_TABLE[a]! * rr;
  const pz = POLAR_SIN_TABLE[a]! * rr;
  const key = r * TERRAIN_AROUND + a;
  let y = gradeCache[key];
  if (y === undefined) {
    const base = gridCorners[key] ??= terrainSample(px, pz);
    y = gradeCache[key] = grade ? applyRoadGrade(grade, px, pz, base) : base;
  }
  out[0] = px;
  out[1] = y;
  out[2] = pz;
  out[3] = r;
  out[4] = a;
  return out;
}

function evalPolarTriY(
  x: number,
  z: number,
  a: GridPoint,
  b: GridPoint,
  c: GridPoint,
  stride: number,
  a0: number,
): number | null {
  const det = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
  if (Math.abs(det) < 1e-9) return null;
  const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / det;
  const v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / det;
  const w = 1 - u - v;
  if (u < -1e-4 || v < -1e-4 || w < -1e-4) return null;
  const { ring0, ring1, a0: fine0, a1: fine1, parts, coarseParts } = FINE_SLOPE;
  const rMin = a[3] < c[3] ? a[3] : c[3];
  if (!(rMin >= ring0 && rMin < ring1 && a0 >= fine0 && a0 < fine1)) {
    return u * a[1] + v * b[1] + w * c[1];
  }
  // The small triangle of `fineSlopeSplit` that holds the point.
  const n = stride === 1 ? parts : coarseParts;
  const i = THREE.MathUtils.clamp(Math.floor(u * n), 0, n - 1);
  const j = THREE.MathUtils.clamp(Math.floor(v * n), 0, n - 1);
  const fu = u * n - i;
  const fv = v * n - j;
  if (fu + fv <= 1 || i + j >= n - 1) {
    const y00 = fineSlopePoint(a, b, c, i / n, j / n, (n - i - j) / n)[1];
    const y10 = fineSlopePoint(a, b, c, (i + 1) / n, j / n, (n - i - 1 - j) / n)[1];
    const y01 = fineSlopePoint(a, b, c, i / n, (j + 1) / n, (n - i - j - 1) / n)[1];
    return y00 * (1 - fu - fv) + y10 * fu + y01 * fv;
  }
  const y11 = fineSlopePoint(a, b, c, (i + 1) / n, (j + 1) / n, (n - i - j - 2) / n)[1];
  const y10 = fineSlopePoint(a, b, c, (i + 1) / n, j / n, (n - i - 1 - j) / n)[1];
  const y01 = fineSlopePoint(a, b, c, i / n, (j + 1) / n, (n - i - j - 1) / n)[1];
  return y11 * (fu + fv - 1) + y10 * (1 - fv) + y01 * (1 - fu);
}

function polarGridHeight(
  grade: ReturnType<typeof modernPerimeter> | undefined,
  x: number,
  z: number,
  stride = 1,
  chords = false,
): number {
  const rad = Math.hypot(x, z);
  if (rad <= TERRAIN_INNER || rad >= TERRAIN_RADIUS) return applyRoadGrade(grade, x, z);
  let ang = Math.atan2(z, x);
  if (ang < 0) ang += Math.PI * 2;
  const rf = (Math.log(rad / TERRAIN_INNER) / TERRAIN_LOG_SPAN) * TERRAIN_RINGS;
  const af = (ang / (Math.PI * 2)) * TERRAIN_AROUND;
  const ring = Math.min(TERRAIN_RINGS - stride, Math.floor(rf / stride) * stride);
  const a0 = (Math.floor(af / stride) * stride) % TERRAIN_AROUND;
  const a1 = (a0 + stride) % TERRAIN_AROUND;
  let gradeCache = gridCorners;
  if (grade) {
    let cached = gridCornersByGrade.get(grade);
    if (!cached) {
      cached = [];
      gridCornersByGrade.set(grade, cached);
    }
    gradeCache = cached;
  }
  // Matches the exact triangle split in buildJerusalemTerrain: (i0, i1, i2) and (i1, i3, i2) for both fine (1) and coarse (2) LODs.
  fillPolarCorner(_pgV00, ring, a0, grade, gradeCache);
  fillPolarCorner(_pgV01, ring, a1, grade, gradeCache);
  fillPolarCorner(_pgV10, ring + stride, a0, grade, gradeCache);
  fillPolarCorner(_pgV11, ring + stride, a1, grade, gradeCache);
  let y = evalPolarTriY(x, z, _pgV00, _pgV01, _pgV10, stride, a0)
    ?? evalPolarTriY(x, z, _pgV01, _pgV11, _pgV10, stride, a0);
  if (y === null && chords && ring + 2 * stride <= TERRAIN_RINGS) {
    fillPolarCorner(_pgV00, ring + stride, a0, grade, gradeCache);
    fillPolarCorner(_pgV01, ring + stride, a1, grade, gradeCache);
    fillPolarCorner(_pgV10, ring + 2 * stride, a0, grade, gradeCache);
    fillPolarCorner(_pgV11, ring + 2 * stride, a1, grade, gradeCache);
    y = evalPolarTriY(x, z, _pgV00, _pgV01, _pgV10, stride, a0)
      ?? evalPolarTriY(x, z, _pgV01, _pgV11, _pgV10, stride, a0);
  }
  // The rings are drawn as chords, up to 0.4 m inside of their circles. A point between the two lies in the next cell.
  return poolRim(x, z, y ?? applyRoadGrade(grade, x, z));
}

/** Ground height in metres including the active Modern Jerusalem perimeter road embankment and coarse stride-2 LOD envelope (or pass `aerial` explicitly). */
export function gradedTerrainHeightAt(x: number, z: number, aerial?: boolean): number {
  const grade = aerial === undefined ? activeTerrainGrade : modernPerimeter(aerial);
  return Math.max(
    applyRoadGrade(grade, x, z),
    polarGridHeight(grade, x, z, 1, true),
    polarGridHeight(grade, x, z, 2, true),
  );
}

/** The grid of the ground that is drawn now: every line of it, or every second line at the lower qualities. */
let drawnGroundStride: 1 | 2 = 1;
/** True while the ground is drawn with every second line only. */
export const isGroundCoarse = (): boolean => drawnGroundStride === 2;

/** Height in metres of the ground as it is drawn now, for what must stand on it far from the Mount, where the grid is coarse. */
export function drawnTerrainHeightAt(x: number, z: number, coarse = drawnGroundStride === 2): number {
  return polarGridHeight(activeTerrainGrade, x, z, coarse ? 2 : 1, true);
}

/** Lowest terrain surface (m) across continuous `terrainHeightAt`, road grading, and both stride-1 (`q=high`) & stride-2 (`q=low`) polar grids. */
export function polarGridMinHeightAt(x: number, z: number, aerial?: boolean): number {
  return polarGridMinHeightFor(aerial === undefined ? activeTerrainGrade : modernPerimeter(aerial), x, z);
}

/** `polarGridMinHeightAt` for a given road grade (none for the historical eras). */
function polarGridMinHeightFor(grade: ReturnType<typeof modernPerimeter> | undefined, x: number, z: number): number {
  let min = Math.min(
    terrainHeightAt(x, z),
    polarGridHeight(undefined, x, z, 1),
    polarGridHeight(undefined, x, z, 2),
  );
  if (grade) {
    min = Math.min(
      min,
      applyRoadGrade(grade, x, z),
      polarGridHeight(grade, x, z, 1),
      polarGridHeight(grade, x, z, 2),
    );
  }
  return min;
}

/** Subscribe to Modern Jerusalem road-grade updates so terrain-hugging builders can re-seat cleanly. */
export function onTerrainGradeChange(listener: () => void): () => void {
  gradeListeners.add(listener);
  return () => { gradeListeners.delete(listener); };
}

/** Height where the valley mist has the density of `uMist.w`, and how fast it thins upwards, in metres. */
const MIST_FLOOR = -78;
const MIST_DEPTH = 24;

/**
 * Replace three's flat fog with haze that matches the sky behind each pixel, and
 * with mist that lies in the valleys. The mist thins with height, so the mount
 * stands clear of it. Only the hills use this: the courts stay sharp.
 */
function useAerialHaze(shader: THREE.WebGLProgramParametersWithUniforms, sky: SkyUniforms, ground = false): void {
  shader.uniforms.uGlow = sky.uGlow;
  shader.uniforms.uGlowDirection = sky.uGlowDirection;
  shader.uniforms.uHorizonSun = sky.uHorizonSun;
  shader.uniforms.uHorizonAnti = sky.uHorizonAnti;
  shader.uniforms.uMist = sky.uMist;
  shader.uniforms.uMistTime = sky.uTime;
  shader.fragmentShader = shader.fragmentShader
    .replace('void main() {', 'uniform vec3 uGlow;\nuniform vec4 uMist;\nuniform float uMistTime;\nvoid main() {')
    .replace('#include <fog_fragment>', /* glsl */ `
    #ifdef USE_FOG
      vec3 tbRay = vTbWorld - cameraPosition;
      float tbDist = length(tbRay);
      vec3 tbDir = tbRay / max(tbDist, 1e-6);
      float tbAlt = exp(-max(vTbWorld.y + 30.0, 0.0) * 0.0045);
      vec3 tbMie = uGlow * pow(max(dot(tbDir, uGlowDirection), 0.0), 6.0) * 0.18;
      vec3 tbAir = tbHorizon(tbDir) + tbMie;
      ${ground ? `
      // Suspended dust gathers below the ridges, then gives way to the common horizon colour. It is cool away from the
      // sun, and holds the light of the horizon towards it.
      float tbValley = 1.0 - smoothstep(-95.0, 65.0, vTbWorld.y);
      float tbDepthBlue = (1.0 - uAerialBlend) * smoothstep(240.0, 1050.0, tbDist)
        * (1.0 - smoothstep(1250.0, 3350.0, tbDist)) * (0.10 + 0.22 * tbValley);
      vec3 tbDustAir = mix(mix(uHorizonAnti, uMiddle, 0.62), uHorizonSun * ${glslVec3(AERIAL_LIGHT.gold)}, tbSunward(tbDir));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, tbDustAir, tbDepthBlue);
      ` : ''}
      if (uMist.w > 0.0005) {
        // Exact amount of an exponential layer between the eye and the ground.
        float tbEye = exp(-max(cameraPosition.y - ${MIST_FLOOR.toFixed(1)}, -20.0) / ${MIST_DEPTH.toFixed(1)});
        float tbEnd = exp(-max(vTbWorld.y - ${MIST_FLOOR.toFixed(1)}, -20.0) / ${MIST_DEPTH.toFixed(1)});
        float tbFall = tbRay.y / ${MIST_DEPTH.toFixed(1)};
        // Below its lower limit the layer counts as clear in every direction. Without step, an eye at the Shiloach sees a bright
        // line at its own height.
        float tbDepth = tbDist * (abs(tbFall) < 0.01 ? tbEnd * step(${(MIST_FLOOR - 20).toFixed(1)}, vTbWorld.y) : (tbEye - tbEnd) / tbFall);
        // Slow drifting banks, and more light where the ray looks towards the glow.
        // Smooth bank contrast and peak opacity at night so dark slopes never show patchy bright mist blobs.
        float tbMistLuma = dot(uMist.rgb, vec3(0.2126, 0.7152, 0.0722));
        float tbNight = 1.0 - smoothstep(0.05, 0.25, tbMistLuma);
        float tbBank = mix(0.45, 0.72, tbNight) + mix(1.1, 0.28, tbNight) * tbTexFbm2(vTbWorld.xz * 0.0046 + vec2(uMistTime * 0.0035, uMistTime * 0.0012));
        float tbMist = 1.0 - exp(-uMist.w * max(tbDepth, 0.0) * tbBank);
        float tbToGlow = pow(max(tbHorizonCosine(tbDir), 0.0), 3.0);
        vec3 tbGold = uMist.rgb * (0.62 + 0.55 * tbToGlow);
        // Far off, the mist takes the colour of the horizon, so the last hills still melt into the sky.
        tbGold = mix(tbGold, tbAir, smoothstep(900.0, 3600.0, tbDist));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, tbGold, min(tbMist, mix(0.80, 0.48, tbNight)));
      }
      gl_FragColor.rgb = tbAerial(gl_FragColor.rgb, tbDir, tbAir, tbAirDepth(fogDensity * tbDist, mix(0.68, 1.0, tbAlt)));
    #endif`);
}

export const MODERN_AERIAL_NEAR_RECT = new THREE.Vector4(-1259.52, -1200, 1 / 2400, 1 / 2400);
export const MODERN_AERIAL_WIDE_RECT = new THREE.Vector4(-4459.52, -4400, 1 / 8800, 1 / 8800);
/**
 * World footprint of `jerusalem-erosion-mask.webp` as (x0, z0, 1/span, 1/span): a 4,800 m square from
 * (-2459.52, -2400), the same `X_MIN`, `Z_MIN` and `SPAN` that scripts/build-terrain-erosion-map.mjs bakes.
 */
export const TERRAIN_EROSION_RECT = new THREE.Vector4(-2459.52, -2400, 1 / 4800, 1 / 4800);

interface GroundAerialUniforms {
  uAerialNear: { value: THREE.Texture };
  uAerialWide: { value: THREE.Texture };
  uAerialBlend: { value: number };
  uAerialNearRect: { value: THREE.Vector4 };
  uAerialWideRect: { value: THREE.Vector4 };
  uTerrainErosionRect: { value: THREE.Vector4 };
}

function createGroundMaterial(sky: SkyUniforms, aerial: GroundAerialUniforms): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    name: 'jerusalem-ground', color: 0xffffff, roughness: 0.96, metalness: 0,
  });
  material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNoise2D = { value: getSharedNoise2D() };
    shader.uniforms.uTbCloudCover = SHARED_WEATHER.uCloudCover;
    shader.uniforms.uTbCloudTime = SHARED_WEATHER.uTime;
    shader.uniforms.uAerialNear = aerial.uAerialNear;
    shader.uniforms.uAerialWide = aerial.uAerialWide;
    shader.uniforms.uAerialBlend = aerial.uAerialBlend;
    shader.uniforms.uAerialNearRect = aerial.uAerialNearRect;
    shader.uniforms.uAerialWideRect = aerial.uAerialWideRect;
    shader.uniforms.uJudeanRock = SHARED_DETAIL_MAPS.judeanRockDetail;
    shader.uniforms.uDetailReady = SHARED_DETAIL_MAPS.ready;
    shader.uniforms.uTbGroundDetail = SHARED_DETAIL_MAPS.groundDetail;
    shader.uniforms.uTerrainErosion = SHARED_DETAIL_MAPS.terrainErosion;
    shader.uniforms.uTerrainErosionRect = aerial.uTerrainErosionRect;
    shader.uniforms.uTbNearShadowMap = SHARED_NEAR_SHADOW.uMap;
    shader.uniforms.uTbNearShadowMatrix = SHARED_NEAR_SHADOW.uMatrix;
    shader.uniforms.uTbNearShadowParams = SHARED_NEAR_SHADOW.uParams;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTbWorld;\nvarying vec3 vTbNormal;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${GLSL_WORLD_POSITION}
        vTbWorld = tbWorld4.xyz;\nvTbNormal = normal;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vTbWorld;\nvarying vec3 vTbNormal;
uniform vec3 uMiddle;
uniform sampler2D uAerialNear;
uniform sampler2D uAerialWide;
uniform float uAerialBlend;
uniform vec4 uAerialNearRect;
uniform vec4 uAerialWideRect;
uniform sampler2D uJudeanRock;
uniform float uDetailReady;
uniform float uTbGroundDetail;
uniform sampler2D uTerrainErosion;
uniform vec4 uTerrainErosionRect;
#define TB_CLOUD_WORLD vTbWorld
${GLSL_SAMPLE_NOISE_2D}
${GLSL_CLOUD_SHADOW}\n${GLSL_HORIZON}\n${GLSL_NEAR_SHADOW}\n${GLSL_LAND_LOOK}
        float tbFbm2Fast(vec2 p) {
          float a = 0.5, s = 0.0;
          for (int i = 0; i < 3; i++) { s += a * tbTexNoise2(p); p = tbTexRot * p * 2.03 + 17.3; a *= 0.5; }
          return s / 0.875;
        }`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec3 tbN = normalize(vTbNormal);
        vec2 tbP = vTbWorld.xz;
        float tbSlope = 1.0 - tbN.y;
        float tbBroad = tbFbm2Fast(tbP * 0.0105);
        float tbMid = tbFbm2Fast(tbP * 0.065 + 40.0);
        // Noise finer than a pixel only flickers. Fade it to its mean before that.
        float tbPixel = max(length(dFdx(tbP)), length(dFdy(tbP)));
        float tbNear = 1.0 - smoothstep(0.16, 1.35, tbPixel);
        float tbFine = tbNear > 0.001 ? mix(0.5, tbFbm2Fast(tbP * 0.62 + 7.0), tbNear) : 0.5;
        // Baked erosion (scripts/build-terrain-erosion-map.mjs): R wadi drainage, G karst bedrock,
        // B thermal talus, A gully relief (0.5 = flat). Fades out at the mask's edge and under the modern aerial.
        vec2 tbEroUv = (tbP - uTerrainErosionRect.xy) * uTerrainErosionRect.zw;
        float tbEroEdge = smoothstep(0.0, 0.04, min(min(tbEroUv.x, 1.0 - tbEroUv.x), min(tbEroUv.y, 1.0 - tbEroUv.y)));
        float tbEroMask = tbEroEdge * uDetailReady * (1.0 - uAerialBlend * 0.85);
        vec4 tbEro = texture2D(uTerrainErosion, clamp(tbEroUv, 0.0, 1.0));
        // Ochre terra rossa, dry straw and sage scrub.
        vec3 tbSoil = mix(vec3(0.385, 0.299, 0.183), vec3(0.526, 0.434, 0.292), tbMid);
        vec3 tbGrass = mix(vec3(0.445, 0.396, 0.210), vec3(0.184, 0.215, 0.104), smoothstep(0.35, 0.7, tbBroad));
        tbGrass = mix(tbGrass, vec3(0.300, 0.312, 0.222), smoothstep(0.42, 0.72, tbFbm2Fast(tbP * 0.019 + 63.0)) * 0.6);
        vec3 tbRock = mix(vec3(0.46, 0.39, 0.29), vec3(0.70, 0.63, 0.50), tbFine);
        vec3 tbCol = mix(tbSoil, tbGrass, smoothstep(0.36, 0.62, tbMid * 0.6 + tbFine * 0.4));
        // Bare limestone on steep ground and in scattered outcrops.
        float tbBedding = vTbWorld.y * 0.58 + tbBroad * 0.9 + tbMid * 0.22;
        float tbSeam = (1.0 - smoothstep(0.0, 0.15, abs(fract(tbBedding) - 0.5)))
          * (1.0 - smoothstep(0.08, 0.5, fwidth(tbBedding)));
        tbRock *= 1.0 - 0.17 * tbSeam;
        float tbBare = smoothstep(0.035, 0.16, tbSlope + (tbMid - 0.5) * 0.16);
        tbBare = max(tbBare, smoothstep(0.60, 0.72, tbFbm2Fast(tbP * 0.030 + 90.0)) * 0.8);
        tbBare = max(tbBare, tbEro.g * tbEroMask * 0.85);
        tbCol = mix(tbCol, tbRock, tbBare * smoothstep(0.25, 0.6, tbFine + 0.15));
        // Dry wadi beds of washed limestone gravel down the Kidron, Hinnom and Tyropoeon, sage-olive along their banks.
        float tbWadiBank = smoothstep(0.16, 0.42, tbEro.r) * (1.0 - smoothstep(0.45, 0.78, tbEro.r)) * tbEroMask * 0.24;
        tbCol = mix(tbCol, vec3(0.24, 0.27, 0.16), tbWadiBank);
        tbCol = mix(tbCol, vec3(0.56, 0.49, 0.37), smoothstep(0.32, 0.85, tbEro.r) * tbEroMask * 0.55);
        // Dusty pale limestone scree at the foot of steep slopes, and shade down in the gullies.
        tbCol = mix(tbCol, vec3(0.60, 0.52, 0.40), tbEro.b * tbEroMask * 0.52);
        tbCol *= mix(1.0, clamp(1.0 + (tbEro.a - 128.0 / 255.0) * 0.28, 0.86, 1.10), tbEroMask);

        // Dry-stone terraces follow the contour lines.
        float tbLevel = vTbWorld.y / 3.4 + (tbBroad - 0.5) * 1.1;
        float tbAA = max(fwidth(tbLevel), 0.01);
        float tbStep = fract(tbLevel);
        float tbWallBand = smoothstep(0.0, 0.03 + tbAA, tbStep) * (1.0 - smoothstep(0.24, 0.27 + tbAA, tbStep));
        float tbTerraced = smoothstep(0.012, 0.035, tbSlope) * (1.0 - smoothstep(0.30, 0.42, tbSlope));
        tbTerraced *= smoothstep(0.34, 0.50, tbFbm2Fast(tbP * 0.0042 + 12.0)) * (1.0 - smoothstep(0.35, 0.9, tbAA));
        float tbStones = 0.62 + 0.55 * tbTexNoise2(vec2(dot(tbP, vec2(0.8, 0.6)) * 1.7, vTbWorld.y * 3.6));
        float tbWall = tbWallBand * tbTerraced;
        // Parcel ends drift with the hillside. Contour rows divide them into stepped plots.
        // Preserve bare cliffs, wadis and the entire mount at both scales, including the Herodian extent.
        if (uAerialBlend < 1.0) {
          float tbFarm = (1.0 - uAerialBlend) * smoothstep(300.0, 420.0, length(tbP))
            * (1.0 - smoothstep(0.05, 0.2, tbSlope)) * (1.0 - tbBare * 0.85)
            * (1.0 - tbEro.r * tbEroMask) * (1.0 - smoothstep(5.0, 18.0, tbPixel));
          vec2 tbLand = tbTexRot * tbP;
          float tbLane = tbLand.x * 0.009 + 0.6 * tbBroad + 0.2 * sin(tbLand.y * 0.019);
          vec2 tbRows = vec2(tbLane, tbLand.y * 0.014 + tbLevel * 0.24);
          vec2 tbParcel = tbTexNoise2Pair(floor(tbRows) + 32.0);
          vec3 tbCrop = mix(vec3(0.21, 0.235, 0.09), vec3(0.66, 0.48, 0.225), tbParcel.x);
          float tbOlives = smoothstep(0.46, 0.82, tbParcel.y) * smoothstep(0.32, 0.67, tbMid);
          tbCrop = mix(tbCrop, vec3(0.065, 0.108, 0.048), tbOlives);
          float tbTrack = 1.0 - smoothstep(0.006, 0.019 + tbPixel * 0.006, abs(fract(tbLane) - 0.5));
          tbTrack *= (1.0 - smoothstep(1.0, 5.0, tbPixel)) * smoothstep(0.25, 0.50, tbBroad);
          tbCol = mix(tbCol, tbCrop, tbFarm * (0.40 + 0.23 * tbTerraced));
          tbCol = mix(tbCol, vec3(0.70, 0.49, 0.25), tbFarm * tbTrack * 0.70);
        }
        tbCol = mix(tbCol, vec3(0.64, 0.54, 0.39) * tbStones, tbWall * 0.65);
        tbCol *= 1.0 - 0.26 * tbTerraced * smoothstep(0.82, 1.0, tbStep);
        // Dry earth and scrub throw back a fifth to a third of the light, much less than dressed stone does.
        tbCol = tbLandLook(tbCol);
        diffuseColor.rgb = tbCol * (0.56 + 0.42 * tbFine);
        if (uAerialBlend > 0.001) {
          vec2 tbUvNear = (tbP - uAerialNearRect.xy) * uAerialNearRect.zw;
          vec2 tbUvWide = (tbP - uAerialWideRect.xy) * uAerialWideRect.zw;
          float tbNearEdge = min(min(tbUvNear.x, 1.0 - tbUvNear.x), min(tbUvNear.y, 1.0 - tbUvNear.y));
          float tbNearMask = smoothstep(0.0, 0.05, tbNearEdge);
          float tbWideMask = 1.0 - smoothstep(3950.0, 4350.0, length(tbP - vec2(-59.52, 0.0)));
          vec3 tbAerial = mix(
            texture2D(uAerialWide, clamp(tbUvWide, 0.0, 1.0)).rgb,
            texture2D(uAerialNear, clamp(tbUvNear, 0.0, 1.0)).rgb,
            tbNearMask
          );
          // Gently lift crushed dark shadows on distant aerial ridges so tall horizon buildings don't read as floating cutouts.
          float tbFarDist = length(tbP - vec2(-59.52, 0.0));
          float tbFarMask = smoothstep(1400.0, 2900.0, tbFarDist);
          float tbAerialLuma = dot(tbAerial, vec3(0.2126, 0.7152, 0.0722));
          float tbAerialCrush = (1.0 - smoothstep(0.05, 0.22, tbAerialLuma)) * tbFarMask;
          tbAerial = mix(tbAerial, max(tbAerial * 1.38, vec3(0.20, 0.19, 0.17)), tbAerialCrush * 0.42);
          diffuseColor.rgb = mix(diffuseColor.rgb, tbAerial, uAerialBlend * tbWideMask * (1.0 - 0.12 * tbBare));
        }
        // Close-up tri-planar limestone/earth micro-detail (0 extra draws, 0 extra VRAM, fades cleanly past 180 m).
        float tbDetailDist = length(vTbWorld - cameraPosition);
        float tbClose = (1.0 - smoothstep(45.0, 180.0, tbDetailDist)) * (1.0 - smoothstep(0.18, 0.90, tbPixel)) * uTbGroundDetail;
        float tbSteep = smoothstep(0.12, 0.42, tbSlope);
        vec3 tbA = abs(tbN);
        vec3 tbW = tbA * tbA;
        tbW *= tbW;
        tbW /= max(tbW.x + tbW.y + tbW.z, 1e-4);
        float tbStrataBand = 0.5;
        if (tbClose > 0.001) {
          float tbMicro1 = tbTexNoise2(vTbWorld.yz * 1.75) * tbW.x
                         + tbTexNoise2(vTbWorld.xz * 1.75) * tbW.y
                         + tbTexNoise2(vTbWorld.xy * 1.75) * tbW.z;
          float tbMicro2 = tbTexNoise2(vTbWorld.yz * 4.8 + 19.3) * tbW.x
                         + tbTexNoise2(vTbWorld.xz * 4.8 + 19.3) * tbW.y
                         + tbTexNoise2(vTbWorld.xy * 4.8 + 19.3) * tbW.z;
          float tbMicro = tbMicro1 * 0.62 + tbMicro2 * 0.38;
          float tbStrata = tbTexNoise2(vec2((vTbWorld.x + vTbWorld.z) * 0.45, vTbWorld.y * 2.1 + tbBroad * 0.6));
          tbStrataBand = 0.5 + 0.5 * sin((vTbWorld.y * 2.1 + tbBroad * 0.6 + tbStrata * 0.35) * 6.2831853);
          vec3 tbBedrock = mix(vec3(0.46, 0.39, 0.29), vec3(0.70, 0.63, 0.50), tbMicro) * (0.86 + 0.14 * tbStrataBand);
          diffuseColor.rgb = mix(diffuseColor.rgb, tbBedrock, tbSteep * tbClose * uAerialBlend * 0.22);
          float tbGrit = 1.0 + (tbMicro - 0.5) * mix(0.22, 0.30, tbSteep) * tbClose;
          float tbLedge = 1.0 - (1.0 - tbStrataBand) * 0.16 * tbSteep * tbClose;
          diffuseColor.rgb *= tbGrit * tbLedge;
          // Phase 6: triplanar photographic Judean rock & terra rossa detail within 220 m.
          if (uDetailReady > 0.5) {
            vec3 tbRockDet = texture2D(uJudeanRock, vTbWorld.yz * 0.18).rgb * tbW.x
                           + texture2D(uJudeanRock, vTbWorld.xz * 0.18).rgb * tbW.y
                           + texture2D(uJudeanRock, vTbWorld.xy * 0.18).rgb * tbW.z;
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, tbRockDet, 0.55), tbClose * (1.0 - uAerialBlend * 0.55));
          }
        }`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        vec3 tbNw = tbN;
        if (tbNear > 0.001) {
          vec2 tbE = vec2(0.35, 0.0);
          float tbG0 = tbFbm2Fast(tbP * 0.5);
          vec2 tbG = vec2(tbFbm2Fast((tbP + tbE.xy) * 0.5) - tbG0, tbFbm2Fast((tbP + tbE.yx) * 0.5) - tbG0);
          tbNw = normalize(tbN - vec3(tbG.x, 0.0, tbG.y) * 1.15 * tbNear);
        }
        // Gully relief from the mask's alpha as a height field (one texel = 4.7 m), so a low sun picks out the gullies.
        // Central differences span two texels; fade by pixel footprint, well past where tbNear ends, before it aliases.
        vec2 tbEroEps = vec2(1.0 / 1024.0, 0.0);
        float tbEroRelief = tbEroMask * (1.0 - smoothstep(2.5, 14.0, tbPixel)) * 2.4;
        // The mask is mipmapped and the reads below sit in a per-pixel branch, so take the derivatives of the four
        // exact coordinates out here: textureGrad then picks the same level as the plain reads did. Relief is exactly 0
        // past 14 m of footprint and outside the mask, and there the four reads are left out.
        vec2 tbEroUvE = clamp(tbEroUv + tbEroEps.xy, 0.0, 1.0);
        vec2 tbEroUvW = clamp(tbEroUv - tbEroEps.xy, 0.0, 1.0);
        vec2 tbEroUvS = clamp(tbEroUv + tbEroEps.yx, 0.0, 1.0);
        vec2 tbEroUvN = clamp(tbEroUv - tbEroEps.yx, 0.0, 1.0);
        vec2 tbEroGxE = dFdx(tbEroUvE), tbEroGyE = dFdy(tbEroUvE);
        vec2 tbEroGxW = dFdx(tbEroUvW), tbEroGyW = dFdy(tbEroUvW);
        vec2 tbEroGxS = dFdx(tbEroUvS), tbEroGyS = dFdy(tbEroUvS);
        vec2 tbEroGxN = dFdx(tbEroUvN), tbEroGyN = dFdy(tbEroUvN);
        if (tbEroRelief > 0.0) {
          float tbEroDx = textureGrad(uTerrainErosion, tbEroUvE, tbEroGxE, tbEroGyE).a
            - textureGrad(uTerrainErosion, tbEroUvW, tbEroGxW, tbEroGyW).a;
          float tbEroDz = textureGrad(uTerrainErosion, tbEroUvS, tbEroGxS, tbEroGyS).a
            - textureGrad(uTerrainErosion, tbEroUvN, tbEroGxN, tbEroGyN).a;
          tbNw = normalize(tbNw - vec3(tbEroDx, 0.0, tbEroDz) * tbEroRelief);
        }
        if (tbClose > 0.001) {
          vec2 tbEm = vec2(0.14, 0.0);
          vec2 tbUyz = vTbWorld.yz * 2.6;
          vec2 tbUxz = vTbWorld.xz * 2.6;
          vec2 tbUxy = vTbWorld.xy * 2.6;
          float tbNyz = tbTexNoise2(tbUyz);
          float tbNxz = tbTexNoise2(tbUxz);
          float tbNxy = tbTexNoise2(tbUxy);
          float tbDx = (tbTexNoise2(tbUxz + tbEm.xy) - tbNxz) * tbW.y + (tbTexNoise2(tbUxy + tbEm.xy) - tbNxy) * tbW.z;
          float tbDy = (tbTexNoise2(tbUyz + tbEm.xy) - tbNyz) * tbW.x + (tbTexNoise2(tbUxy + tbEm.yx) - tbNxy) * tbW.z;
          float tbDz = (tbTexNoise2(tbUyz + tbEm.yx) - tbNyz) * tbW.x + (tbTexNoise2(tbUxz + tbEm.yx) - tbNxz) * tbW.y;
          vec3 tbMicroGrad = vec3(tbDx, tbDy + (tbStrataBand - 0.5) * 0.22 * tbSteep, tbDz);
          tbNw = normalize(tbNw - tbMicroGrad * 0.85 * tbClose);
        }
        // A terrace wall faces downhill.
        vec3 tbDown = normalize(vec3(tbN.x, 0.16, tbN.z) + 1e-5);
        tbNw = normalize(mix(tbNw, tbDown, tbWall * 0.48));
        float tbReliefKeep = max(1.0 - uAerialBlend * 0.82, 0.52 * tbClose * (0.45 + 0.55 * tbSteep));
        tbNw = normalize(mix(tbN, tbNw, tbReliefKeep));
        normal = normalize((viewMatrix * vec4(tbNw, 0.0)).xyz);`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(
        'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;',
        /* glsl */ `#if ( UNROLLED_LOOP_INDEX == 0 )
          if ( directLight.visible && receiveShadow ) {
            vec2 tbNearSh = tbSampleNearShadow( vTbWorld, tbN );
            // Fully inside the near cascade (edge fade exactly 1) the far map has weight 0 in the mix: skip its PCF.
            float tbFarSh = 1.0;
            if ( tbNearSh.y < 1.0 ) tbFarSh = getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] );
            directLight.color *= mix( tbFarSh, tbNearSh.x, tbNearSh.y );
          }
        #else
          directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
        #endif`,
      ));
    shader.uniforms.uMiddle = sky.uMiddle;
    useAerialHaze(shader, sky, true);
  };
  material.customProgramCacheKey = () => 'tb-ground';
  return material;
}

/** Shared by near trees (with ragged leaf edges) and opaque rocks/far trees (full hardware Early-Z, zero discard!). */
function createFoliageMaterial(
  sky: SkyUniforms,
  herodClear: { value: number },
  modernUrban: { value: number },
  broadWallClear: { value: number },
  allowDiscard = true,
  solidRock = false,
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    name: allowDiscard ? 'hillside-detail' : solidRock ? 'hillside-rock-opaque' : 'hillside-opaque',
    vertexColors: true, roughness: 0.9, metalness: 0,
    side: allowDiscard ? THREE.DoubleSide : THREE.FrontSide,
  });
  material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNoise2D = { value: getSharedNoise2D() };
    shader.uniforms.uHerodClear = herodClear;
    shader.uniforms.uModernUrban = modernUrban;
    shader.uniforms.uBroadWallClear = broadWallClear;
    shader.uniforms.uSunDirection = sky.uSunDirection;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aLeaf;
varying float vLeaf;
varying vec3 vTbWorld;
uniform float uHerodClear;
uniform float uModernUrban;
uniform float uBroadWallClear;
bool tbHerodInside(vec2 p, vec4 b) { return p.x > b.x && p.y > b.y && p.x < b.z && p.y < b.w; }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${GLSL_WORLD_POSITION}
        vTbWorld = tbWorld4.xyz;\nvLeaf = aLeaf;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
          vec2 tbHerodAt = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
          // Clear trees/rocks under Herod's ~488x280 m retaining enclosure, Antonia NW scarp, Huldah steps, Robinson's Arch and Wilson's Bridge.
          if ((uHerodClear > 0.5 && (
            tbHerodInside(tbHerodAt, vec4(-190.0, -286.0, 152.0, 286.0)) ||
            tbHerodInside(tbHerodAt, vec4(-225.0, 195.0, -150.0, 275.0)) ||
            tbHerodInside(tbHerodAt, vec4(-430.0, 92.0, -155.0, 118.0))
          )) || (uBroadWallClear > 0.5 && (
            tbHerodInside(tbHerodAt, vec4(-510.0, 210.0, -240.0, 405.0)) ||
            tbHerodInside(tbHerodAt, vec4(-540.0, 220.0, -475.0, 435.0)) ||
            tbHerodInside(tbHerodAt, vec4(-490.0, 400.0, -58.0, 490.0)) ||
            tbHerodInside(tbHerodAt, vec4(-96.0, 296.0, -74.0, 460.0))
          )) || (uModernUrban > 0.5 && length(tbHerodAt - vec2(-59.52, 0.0)) < 2200.0 && !(
            tbHerodInside(tbHerodAt, vec4(195.0, -420.0, 780.0, 380.0)) && length(tbHerodAt - vec2(450.5, -98.9)) > 48.0
          ))) {
            gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
          }
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vLeaf;\nvarying vec3 vTbWorld;\nuniform vec3 uSunDirection;\n${GLSL_SAMPLE_NOISE_2D}\n${GLSL_HORIZON}`)
      .replace('#include <color_fragment>', allowDiscard ? /* glsl */ `#include <color_fragment>
        float tbLeafNoise = tbTexNoise3(vTbWorld * 5.5) * 0.6 + tbTexNoise3(vTbWorld * 13.0) * 0.4;
        // Leaves merge with distance: less contrast, and the pale light that passes between them.
        float tbFarLeaf = smoothstep(120.0, 900.0, distance(vTbWorld, cameraPosition));
        float tbLeafTone = mix(tbLeafNoise, 0.56, tbFarLeaf * 0.7);
        diffuseColor.rgb *= mix(0.8 + 0.4 * tbLeafTone, 0.38 + 1.15 * tbLeafTone, vLeaf);
        // The silver underside of some of the leaves.
        float tbSilver = smoothstep(0.50, 0.72, tbTexNoise3(vTbWorld * 3.1 + 7.0)) * (1.0 - 0.5 * tbFarLeaf);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))) * vec3(1.42, 1.46, 1.26), vLeaf * tbSilver * 0.55);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.18 + vec3(0.018, 0.016, 0.010), tbFarLeaf * vLeaf);`
      : /* glsl */ `#include <color_fragment>
        // Opaque rocks & far ridge trees (620..2300 m): full hardware Early-Z, lightweight single-noise modulation.
        float tbLeafNoise = tbTexNoise3(vTbWorld * 0.45);
        diffuseColor.rgb *= mix(0.84 + 0.32 * tbLeafNoise, 0.76 + 0.48 * tbLeafNoise, vLeaf);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.16 + vec3(0.016, 0.014, 0.009), vLeaf * 0.65);
        // Weathered, fractured limestone close up: fine grain and faint horizontal sedimentary bedding on
        // solid rock only (vLeaf < 0.5), faded out by 260 m. Foliage is untouched. Same math as tslShaders.ts.
        float tbRockGrain = tbTexNoise3(vTbWorld * 3.8);
        float tbRockBedding = sin(vTbWorld.y * 5.2 + tbRockGrain * 2.5);
        float tbRockNear = (1.0 - step(0.5, vLeaf)) * (1.0 - smoothstep(40.0, 260.0, distance(vTbWorld, cameraPosition)));
        diffuseColor.rgb *= mix(1.0, (0.82 + 0.36 * tbRockGrain) * (0.92 + 0.08 * tbRockBedding), tbRockNear);`);
    if (allowDiscard) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
          bool tbDiscardLeaf = false;
          if (vLeaf > 0.5) {
            float tbRim = abs(dot(normal, normalize(vViewPosition)));
            tbDiscardLeaf = tbLeafNoise * 0.85 + 0.12 > tbRim + 0.42;
            vec2 tbJitXY = tbTexNoise3Pair(vTbWorld * 7.0);
            vec3 tbJit = vec3(tbJitXY, tbTexNoise3(vTbWorld * 7.0 + 41.0)) - 0.5;
            normal = normalize(normal + tbJit * 1.5);
          }`)
        .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
          {
            vec3 tbViewW = normalize(vTbWorld - cameraPosition + vec3(0.0, 0.0, 1e-6));
            float tbBacklit = pow(max(dot(tbViewW, uSunDirection), 0.0), 3.0) * vLeaf * 0.22;
            totalEmissiveRadiance += diffuseColor.rgb * tbBacklit;
          }`)
        .replace('#include <opaque_fragment>', 'if (tbDiscardLeaf) discard;\n#include <opaque_fragment>');
    }
    useAerialHaze(shader, sky);
  };
  material.customProgramCacheKey = () => (allowDiscard ? 'tb-foliage' : solidRock ? 'tb-foliage-rock-opaque' : 'tb-foliage-opaque');
  if (solidRock) enableSolidCrossSection(material, 'limestone_strata');
  return material;
}

type Vec3Tuple = readonly [number, number, number];

/** Set a flat colour with baked shade from bottom to top, and the leaf flag. */
function tint(g: THREE.BufferGeometry, low: Vec3Tuple, high: Vec3Tuple, leaf: number): THREE.BufferGeometry {
  const src = g.index ? g.toNonIndexed() : g;
  src.deleteAttribute('uv');
  src.computeBoundingBox();
  const box = src.boundingBox!;
  const p = src.getAttribute('position');
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - box.min.y) / Math.max(1e-6, box.max.y - box.min.y);
    for (let k = 0; k < 3; k++) colors[i * 3 + k] = lerp(low[k]!, high[k]!, t);
  }
  src.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  src.setAttribute('aLeaf', new THREE.BufferAttribute(new Float32Array(p.count).fill(leaf), 1));
  return src;
}

/** Push vertices along their direction from the centre by smooth noise. */
function roughen(g: THREE.BufferGeometry, amount: number, frequency: number, seed: number): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = 1 + amount * (fbm(x * frequency + seed + z * 0.7, y * frequency + z * frequency * 0.9, 2) * 1.6);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  return g;
}
function smoothNormalsFromCentre(g: THREE.BufferGeometry, cy: number): void {
  const p = g.getAttribute('position');
  const n = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), (p.getY(i) - cy) * 1.1, p.getZ(i)).normalize();
    n.set([v.x, v.y, v.z], i * 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
}

function oliveGeometry(detail: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const blobs: [number, number, number, number][] = detail > 0
    ? [[0, 3.5, 0, 1.75], [1.35, 3.0, 0.4, 1.3], [-1.2, 3.1, -0.55, 1.35], [0.2, 2.95, 1.35, 1.2], [-0.3, 3.2, -1.4, 1.2]]
    : [[0, 3.3, 0, 2.2], [1.1, 2.9, 0.5, 1.4], [-1.0, 3.0, -0.7, 1.5]];
  blobs.forEach(([x, y, z, r], i) => {
    const g = new THREE.IcosahedronGeometry(1, detail);
    roughen(g, 0.34, 1.6, i * 3.7 + 1);
    smoothNormalsFromCentre(g, 0);
    g.scale(r, r * 0.76, r);
    g.translate(x, y, z);
    parts.push(tint(g, [0.070, 0.082, 0.050], [0.255, 0.284, 0.184], 1));
  });
  if (detail > 0) {
    // Organic crossed double-sided foliage branch-cluster cards breaking up sphere silhouettes (amended Article VI §3).
    const cardOffsets: readonly [number, number, number, number, number, number][] = [
      [0.95, 3.3, 0.55, 0.45, 2.2, 1.55],
      [-0.85, 3.25, -0.45, 1.72, 2.1, 1.5],
      [0.15, 3.85, -0.2, 0.98, 2.0, 1.4],
    ];
    for (const [cx, cy, cz, ry, cw, ch] of cardOffsets) {
      const card = new THREE.PlaneGeometry(cw, ch);
      card.rotateY(ry);
      card.translate(cx, cy, cz);
      smoothNormalsFromCentre(card, 2.9);
      parts.push(tint(card, [0.16, 0.19, 0.12], [0.30, 0.33, 0.21], 1));
    }
  }
  const trunk = new THREE.CylinderGeometry(0.20, 0.46, 2.6, detail > 0 ? 8 : 5, detail > 0 ? 3 : 1);
  roughen(trunk, 0.22, 1.9, 8);
  trunk.translate(0, 1.2, 0);
  trunk.computeVertexNormals();
  parts.push(tint(trunk, [0.12, 0.092, 0.068], [0.21, 0.17, 0.13], 0));
  return mergeGeometries(parts)!;
}

function cypressGeometry(detail: number): THREE.BufferGeometry {
  const rows = detail > 0 ? 9 : 5;
  const points = Array.from({ length: rows + 1 }, (_, i) => {
    const t = i / rows;
    return new THREE.Vector2(Math.max(0.02, 1.12 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.75) * (1 - t * 0.42)), 0.7 + t * 10.5);
  });
  const body = new THREE.LatheGeometry(points, detail > 0 ? 12 : 6);
  const p = body.getAttribute('position');
  const segments = detail > 0 ? 12 : 6;
  for (let i = 0; i < p.count; i++) {
    // First and last columns share a seed, so the lathe seam stays closed.
    const column = Math.floor(i / (rows + 1)) % segments;
    const k = 0.80 + 0.42 * hash2(column + 3, (i % (rows + 1)) + 11);
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  body.computeVertexNormals();
  const trunk = new THREE.CylinderGeometry(0.14, 0.22, 1.4, 6, 1);
  trunk.translate(0, 0.5, 0);
  const cParts: THREE.BufferGeometry[] = [
    tint(body, [0.042, 0.055, 0.032], [0.118, 0.148, 0.080], 1),
    tint(trunk, [0.12, 0.085, 0.06], [0.16, 0.12, 0.085], 0),
  ];
  if (detail > 0) {
    for (const ry of [0.25, 1.82]) {
      const frond = new THREE.PlaneGeometry(2.35, 7.6);
      frond.rotateY(ry);
      frond.translate(0, 6.0, 0);
      smoothNormalsFromCentre(frond, 5.2);
      cParts.push(tint(frond, [0.06, 0.075, 0.042], [0.15, 0.18, 0.10], 1));
    }
  }
  return mergeGeometries(cParts)!;
}

function farOliveGeometry(): THREE.BufferGeometry {
  // 8-triangle octahedron silhouette for 600..2300 m groves (2.5x fewer tris than icosahedron 0).
  const crown = new THREE.OctahedronGeometry(2.35, 0);
  roughen(crown, 0.25, 1.3, 3.1);
  smoothNormalsFromCentre(crown, 0);
  crown.scale(1.15, 0.78, 1.15);
  crown.translate(0, 3.0, 0);
  return tint(crown, [0.075, 0.088, 0.052], [0.255, 0.284, 0.184], 1);
}

function farCypressGeometry(): THREE.BufferGeometry {
  // 12-triangle tapered 4-sided cypress spindle for 600..2300 m ridges (7x fewer tris than cypress0)
  const spire = new THREE.ConeGeometry(1.18, 9.8, 4, 1, false);
  spire.translate(0, 6.2, 0);
  spire.computeVertexNormals();
  return tint(spire, [0.042, 0.055, 0.032], [0.118, 0.148, 0.080], 1);
}

/**
 * Weathered warm Judean limestone, shared by the sculpted crag, ledge, scarp and talus GLBs and their
 * procedural stand-ins, so a rock keeps its colour when it changes LOD.
 */
const BEDROCK_LOW: Vec3Tuple = [0.22, 0.18, 0.13];
const BEDROCK_HIGH: Vec3Tuple = [0.43, 0.37, 0.28];

function rockGeometry(level: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, level);
  roughen(g, 0.55, 1.15, 21);
  g.scale(1.25, 0.62, 0.95);
  g.computeVertexNormals();
  return tint(g, BEDROCK_LOW, BEDROCK_HIGH, 0);
}

function farRockGeometry(): THREE.BufferGeometry {
  // 8-triangle closed outcrop silhouette beyond ~350 m (2.5x fewer tris than rockGeometry(0)).
  const g = new THREE.OctahedronGeometry(1, 0);
  roughen(g, 0.45, 1.15, 21);
  g.scale(1.25, 0.62, 0.95);
  g.computeVertexNormals();
  return tint(g, BEDROCK_LOW, BEDROCK_HIGH, 0);
}

const BEDROCK_PALETTE = {
  barkLow: BEDROCK_LOW, barkHigh: BEDROCK_HIGH, canopyLow: BEDROCK_LOW, canopyHigh: BEDROCK_HIGH,
} as const satisfies SculptedFoliagePalette;
/** Hillside olive canopy and bark, for both `judean_olive_sculpt` and `judean_olive_gnarled_sculpt`. */
const OLIVE_PALETTE = {
  canopyLow: [0.070, 0.082, 0.050],
  canopyHigh: [0.255, 0.284, 0.184],
  barkLow: [0.12, 0.092, 0.068],
  barkHigh: [0.21, 0.17, 0.13],
} as const satisfies SculptedFoliagePalette;
/** Low sage and thyme batha on woody stems. */
const MAQUIS_PALETTE = {
  canopyLow: [0.105, 0.115, 0.072],
  canopyHigh: [0.300, 0.318, 0.220],
  barkLow: [0.13, 0.10, 0.07],
  barkHigh: [0.24, 0.19, 0.14],
} as const satisfies SculptedFoliagePalette;
/** Dry golden-ochre tussock grass. */
const TUSSOCK_PALETTE = {
  canopyLow: [0.38, 0.30, 0.16],
  canopyHigh: [0.64, 0.54, 0.30],
  barkLow: [0.38, 0.30, 0.16],
  barkHigh: [0.64, 0.54, 0.30],
} as const satisfies SculptedFoliagePalette;
/** Judean date palm (Phoenix dactylifera) oasis palette matching baked 8x8 impostor atlas. */
const DATE_PALM_PALETTE = {
  canopyLow: [0.11, 0.18, 0.075], canopyHigh: [0.24, 0.34, 0.14],
  barkLow: [0.20, 0.14, 0.09], barkHigh: [0.30, 0.22, 0.14],
} as const satisfies SculptedFoliagePalette;

function datePalmGeometry(detail: number): THREE.BufferGeometry {
  const trunk = new THREE.CylinderGeometry(0.24, 0.36, 7.6, detail ? 6 : 5, 1).translate(0, 3.65, 0);
  const parts = [tint(trunk, DATE_PALM_PALETTE.barkLow, DATE_PALM_PALETTE.barkHigh, 0)];
  if (!detail) {
    const c = new THREE.OctahedronGeometry(3.05, 0).scale(1.12, 0.78, 1.12).translate(0, 7.35, 0);
    smoothNormalsFromCentre(c, 6.8);
    parts.push(tint(c, DATE_PALM_PALETTE.canopyLow, DATE_PALM_PALETTE.canopyHigh, 1));
  } else {
    const core = new THREE.IcosahedronGeometry(1.52, 1).scale(1.18, 0.82, 1.18).translate(0, 7.3, 0);
    smoothNormalsFromCentre(core, 6.6);
    parts.push(tint(core, DATE_PALM_PALETTE.canopyLow, DATE_PALM_PALETTE.canopyHigh, 1));
    for (const [cnt, y, rad, tilt, w, len] of [[6, 6.15, 1.6, -1.68, 0.66, 2.85], [7, 7.45, 1.7, -1.25, 0.72, 3.2], [5, 8.5, 1.1, -0.72, 0.62, 2.55]] as const) {
      for (let i = 0; i < cnt; i++) {
        const f = new THREE.ConeGeometry(w, len, 3, 1, true).rotateZ(tilt).translate(rad, y, 0).rotateY((i + cnt * 0.3) * (6.2832 / cnt));
        smoothNormalsFromCentre(f, 6.6);
        parts.push(tint(f, DATE_PALM_PALETTE.canopyLow, DATE_PALM_PALETTE.canopyHigh, 1));
      }
    }
  }
  return mergeGeometries(parts)!;
}

/**
 * Low karst cuesta, about 4.6 x 2.3 x 2.8 m (x -2.3..2.3, y -0.5..1.8, z -1.5..1.3), the size of
 * `judean_karst_scarp_sculpt`, so the far LODs match the sculpt. Its face looks along +Z; the
 * rear slope runs down toward -Z. Level -1 is the 8-triangle far silhouette.
 */
function scarpGeometry(level: number): THREE.BufferGeometry {
  const g = level < 0 ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, level);
  roughen(g, 0.38, 1.3, 47);
  g.scale(2.3, 1.15, 1.4);
  g.translate(0, 0.65, -0.1);
  g.computeVertexNormals();
  return tint(g, BEDROCK_LOW, BEDROCK_HIGH, 0);
}

/** Low batha sage/thyme clump, about 1.3 x 0.95 x 1.2 m like `judean_maquis_scrub_sculpt`. Detail 0 is a single blob. */
function shrubGeometry(detail: number, low: Vec3Tuple, high: Vec3Tuple): THREE.BufferGeometry {
  const blobs: readonly (readonly [number, number, number, number])[] = detail > 0
    ? [[0, 0.5, 0, 0.45], [0.3, 0.36, 0.2, 0.34], [-0.28, 0.38, -0.18, 0.36]]
    : [[0, 0.42, 0, 0.55]];
  return mergeGeometries(blobs.map(([x, y, z, r], i) => {
    const g = new THREE.IcosahedronGeometry(1, 0);
    roughen(g, 0.3, 2.2, i * 5.1 + 13);
    smoothNormalsFromCentre(g, 0);
    g.scale(r * 1.3, r, r * 1.25);
    g.translate(x, y, z);
    return tint(g, low, high, 1);
  }))!;
}

/** Dry tussock of crossed tapering blades, about 1.0 x 0.55 x 1.0 m like `judean_tussock_grass_sculpt`. */
function tussockGeometry(cards: number, low: Vec3Tuple, high: Vec3Tuple): THREE.BufferGeometry {
  return mergeGeometries(Array.from({ length: cards }, (_, i) => {
    const card = new THREE.PlaneGeometry(1.0, 0.55);
    const p = card.getAttribute('position');
    // Narrow the top of each card into a tuft.
    for (let k = 0; k < p.count; k++) if (p.getY(k) > 0) p.setX(k, p.getX(k) * 0.35);
    card.translate(0, 0.275, 0);
    card.rotateY((i * Math.PI) / cards + 0.3);
    smoothNormalsFromCentre(card, 0);
    return tint(card, low, high, 1);
  }))!;
}

/** One 5 cm triangle: the last level of small ground cover, once a whole tuft is under a pixel. */
function speckGeometry(low: Vec3Tuple, high: Vec3Tuple, leaf: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.025, 0, 0, 0.025, 0, 0, 0, 0.05, 0]), 3));
  g.computeVertexNormals();
  return tint(g, low, high, leaf);
}

export interface JerusalemTerrainOptions {
  /** Pave the 240 m platform just below y = 0. Default true. */
  deck?: boolean;
  /** Low wall along the edge of the approach terrace. Default true. */
  parapet?: boolean;
  /** 0..1 share of trees and rocks. Lower it on slow machines. Default 1. */
  vegetation?: number;
  /** Return true where no tree or rock may stand, for example along the river. */
  keepClear?: (x: number, z: number) => boolean;
}

export type MountTerrainMode = 'square' | 'herodian' | 'none';

export interface JerusalemTerrain {
  readonly group: THREE.Group;
  /** One representative mesh per opening terrain, limestone and pavement shader. */
  readonly openingMeshes: readonly THREE.Mesh[];
  heightAt(x: number, z: number): number;
  setPlatformVisible(visible: boolean): void;
  /** Switch terrain retaining platform between the 500×500 square, Herod's expanded enclosure (built by bayis_sheni), and bare hill (present_only). */
  setMountMode(mode: MountTerrainMode): void;
  /** Hide the shared terrace-level west viaduct in Bayis Sheni, where Kiponus Bridge spans the west valley at y = 0. */
  setWestBridgeVisible(visible: boolean): void;
  /** Toggle 2×2 decimated ground grid (4× fewer terrain triangles, zero cracks) for low quality. */
  setCoarse(coarse: boolean): void;
  /** Enable the modern grade. With both maps, drape the aerial and clear urban trees. */
  setModernAerial(near: THREE.Texture | null, wide: THREE.Texture | null, enabled: boolean): void;
  /** Clear cypress/olive trees & outcrops under Bayis Rishon's Broad Wall & Mishneh quarter when active. */
  setBroadWallClear(active: boolean): void;
  /** Carve the Givati rock-cut defensive moat into the terrain mesh strictly during Bayis Rishon. */
  setRishonMoatCarve(active: boolean): void;
  setTunnelOpenings(active: boolean, era?: TempleEraId): void;
  /**
   * Show the near Judean ground cover: `maquis-scrub` and `terrace-grass` (`visible`), and the slope
   * `karst-scarps` and `talus-scree` (`rocks`, default `visible`). All four start shown.
   */
  setNearGroundCoverVisible(visible: boolean, rocks?: boolean): void;
  /** Live aerial uniform handles shared with the lazy TSL terrain shader in WebGPU mode. */
  readonly aerialUniforms?: GroundAerialUniformRefs;
  /** Live Herodian/modern clearing handles shared with the lazy TSL foliage shader in WebGPU mode. */
  readonly clearUniforms?: TerrainClearUniformRefs;
  dispose(): void;
}

/**
 * Har HaMoriah with its retaining walls, the Kidron valley, Har HaZeisim and
 * hills on every side out to 4.6 km. The haze hides the outer edge.
 */
export function buildJerusalemTerrain(
  materials: MaterialLibrary, sky: SkyUniforms, options: JerusalemTerrainOptions = {},
): JerusalemTerrain {
  const { deck = true, parapet = true, vegetation = 1, keepClear } = options;
  const group = new THREE.Group();
  group.name = 'jerusalem-terrain';
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(item: T): T => { owned.push(item); return item; };

  // Polar grid: rings get wider with distance, so detail stays near the mount.
  // 192×96 saves 36,864 tris (low) / 73,728 tris (high) vs 288×128 (tileA=24, tileR=32 divide evenly: 8×3=24 tiles)
  // while keeping Shiloach water basin < -92.0 m and Struthion < -17.84 m.
  const around = TERRAIN_AROUND;
  const rings = TERRAIN_RINGS;
  const inner = TERRAIN_INNER;
  let positions = new Float32Array(around * (rings + 1) * 3);
  for (let r = 0, o = 0; r <= rings; r++) {
    const radius = inner * Math.pow(TERRAIN_RADIUS / inner, r / rings);
    for (let a = 0; a < around; a++) {
      const angle = (a / around) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      positions[o++] = x;
      positions[o++] = terrainSample(x, z);
      positions[o++] = z;
    }
  }
  let index = new Uint32Array(around * rings * 6);
  for (let r = 0, o = 0; r < rings; r++) {
    for (let a = 0; a < around; a++) {
      const b = (a + 1) % around;
      const i0 = r * around + a;
      const i1 = r * around + b;
      const i2 = i0 + around;
      const i3 = i1 + around;
      index[o++] = i0; index[o++] = i1; index[o++] = i2;
      index[o++] = i1; index[o++] = i3; index[o++] = i2;
    }
  }
  const whole = new THREE.BufferGeometry();
  whole.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  whole.setIndex(new THREE.BufferAttribute(index, 1));
  // Keep the original 48 visibility boxes, but gather their indices into one draw.
  const dummyAerialTex = own(new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1));
  dummyAerialTex.needsUpdate = true;
  const aerialUniforms: GroundAerialUniforms = {
    uAerialNear: { value: dummyAerialTex },
    uAerialWide: { value: dummyAerialTex },
    uAerialBlend: { value: 0 },
    uAerialNearRect: { value: MODERN_AERIAL_NEAR_RECT },
    uAerialWideRect: { value: MODERN_AERIAL_WIDE_RECT },
    uTerrainErosionRect: { value: TERRAIN_EROSION_RECT },
  };
  const ground = new THREE.Mesh(own(whole), own(createGroundMaterial(sky, aerialUniforms)));
  ground.name = 'ground';
  ground.receiveShadow = true;
  group.add(ground);

  // Only the small dam catchment exists in the earlier eras. Restore
  // the shelf under the feeder, sharing the hillside material and LODs.
  const shelf = own(new THREE.BufferGeometry());
  const shelfVertices: number[] = [], shelfIndex: number[] = [];
  const columns = EARLY_BASIN_X.length;
  for (const z of EARLY_BASIN_Z) for (const x of EARLY_BASIN_X) {
    const i = shelfVertices.length / 3;
    shelfVertices.push(x, earlyBasinHeight(x, z), z);
    if (i >= columns && i % columns) shelfIndex.push(i - columns - 1, i - 1, i, i, i - columns, i - columns - 1);
  }
  const feeder = cutTunnelOpenings(Float32Array.from(shelfVertices), [Uint32Array.from(shelfIndex)], []);
  shelf.setAttribute('position', new THREE.BufferAttribute(feeder.expanded, 3));
  shelf.setIndex(new THREE.BufferAttribute(feeder.tiles[0]!, 1));
  shelf.computeVertexNormals();
  const earlierBasin = new THREE.Mesh(shelf, ground.material);
  earlierBasin.name = 'Ir David slope to the dam';
  earlierBasin.visible = false;
  earlierBasin.userData.neverCastsShadow = true;
  group.add(earlierBasin);
  const [tileA, tileR] = [24, 32];
  const tiles: Uint32Array[] = [];
  const coarseTiles: Uint32Array[] = [];
  const tileBounds: { box: THREE.Box3; spheres: THREE.Sphere[] }[] = [];
  const point = new THREE.Vector3();
  for (let r0 = 0; r0 < rings; r0 += tileR) {
    for (let a0 = 0; a0 < around; a0 += tileA) {
      const box = new THREE.Box3();
      const tile = new Uint32Array(tileA * tileR * 6);
      const cTile = new Uint32Array((tileA / 2) * (tileR / 2) * 6);
      for (let r = 0; r <= tileR; r++) {
        const start = ((r0 + r) * around + a0) * 6;
        if (r < tileR) tile.set(index.subarray(start, start + tileA * 6), r * tileA * 6);
        for (let a = 0; a <= tileA; a++) {
          box.expandByPoint(point.fromArray(positions, ((r0 + r) * around + (a0 + a) % around) * 3));
        }
      }
      // Stride-2 half-resolution index table (4x fewer triangles, exact shared tile-edge vertices -> zero cracks).
      for (let r = 0, co = 0; r < tileR; r += 2) {
        for (let a = 0; a < tileA; a += 2) {
          const i0 = (r0 + r) * around + ((a0 + a) % around);
          const i1 = (r0 + r) * around + ((a0 + a + 2) % around);
          const i2 = (r0 + r + 2) * around + ((a0 + a) % around);
          const i3 = (r0 + r + 2) * around + ((a0 + a + 2) % around);
          cTile[co++] = i0; cTile[co++] = i1; cTile[co++] = i2;
          cTile[co++] = i1; cTile[co++] = i3; cTile[co++] = i2;
        }
      }
      tiles.push(tile);
      coarseTiles.push(cTile);
      const sphere = new THREE.Sphere(box.getCenter(new THREE.Vector3()), 0);
      let radiusSq = 0;
      for (const i of tile) radiusSq = Math.max(radiusSq, sphere.center.distanceToSquared(point.fromArray(positions, i * 3)));
      sphere.radius = Math.sqrt(radiusSq);
      tileBounds.push({ box, spheres: [sphere] });
    }
  }
  const originalCount = positions.length / 3;
  positions = refineSlope(positions, [[tiles, FINE_SLOPE.parts], [coarseTiles, FINE_SLOPE.coarseParts]]);
  // `refinePoolRim` works at the height of the earlier pool, like `shiloachTerrain`.
  const moveHeights = (by: number) => {
    for (let i = 0; i < positions.length; i += 3) if (positions[i + 2]! > IR_DAVID_RELIEF_NORTH) positions[i + 1]! += by;
  };
  moveHeights(-SHILOACH_DROP);
  positions = refinePoolRim(positions, [tiles, coarseTiles]);
  moveHeights(SHILOACH_DROP);
  // The new points of a tile can lie outside the bounds of its own corners.
  tileBounds.forEach(({ box, spheres }, k) => {
    for (const tile of [tiles[k]!, coarseTiles[k]!]) for (const i of tile) {
      if (i < originalCount) continue;
      box.expandByPoint(point.fromArray(positions, i * 3));
      spheres[0]!.radius = Math.max(spheres[0]!.radius, spheres[0]!.center.distanceTo(point));
    }
  });
  const portalStart = positions.length / 3;
  const portal = cutSpringPortal(positions, [tiles, coarseTiles]);
  positions = portal.positions;
  const [openTiles, openCoarse] = portal.open as [Uint32Array[], Uint32Array[]];
  const cuts = cutTunnelOpenings(positions, openTiles, openCoarse);
  whole.setAttribute('position', new THREE.BufferAttribute(cuts.expanded, 3));
  const normals = new Float32Array(cuts.expanded.length);
  whole.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  const drawn = (list: readonly Uint32Array[]) => list.reduce((n, tile) => n + tile.length, 0);
  const capacity = Math.max(drawn(cuts.tiles), drawn(cuts.coarseTiles));
  // Triangles that `tiles` does not hold, for the normals: the new ones of the coarse level, and those round the spring portal.
  const coarseRim: number[] = [];
  for (const tile of coarseTiles) for (const i of tile) if (i >= originalCount) coarseRim.push(i);
  for (const tile of [...openTiles, ...openCoarse]) for (const i of tile) if (i >= portalStart) coarseRim.push(i);
  const normalCount = tiles.reduce((n, tile) => n + tile.length, coarseRim.length);
  index = new Uint32Array(Math.max(normalCount, capacity));
  whole.setIndex(new THREE.BufferAttribute(index, 1));
  let openings = false;
  let coarseGround = false;
  let lastGroundLevels: Int8Array | null = null;
  const groundPatchTris = new Uint32Array(tiles.length);
  const syncGroundPatchTris = (): void => {
    const src = openings ? (coarseGround ? cuts.coarseTiles : cuts.tiles) : (coarseGround ? coarseTiles : tiles);
    for (let i = 0; i < src.length; i++) groundPatchTris[i] = Math.floor(src[i]!.length / 3);
  };
  const compactGround = (levels: Int8Array): void => {
    lastGroundLevels = levels;
    const src = openings ? (coarseGround ? cuts.coarseTiles : cuts.tiles) : (coarseGround ? coarseTiles : tiles);
    let count = 0;
    for (let i = 0; i < src.length; i++) {
      if (levels[i]! < 0) continue;
      index.set(src[i]!, count);
      count += src[i]!.length;
    }
    whole.setDrawRange(0, count);
    ground.visible = count > 0;
    whole.index!.clearUpdateRanges();
    if (count) {
      whole.index!.addUpdateRange(0, count);
      whole.index!.needsUpdate = true;
    }
  };
  whole.index!.setUsage(THREE.DynamicDrawUsage);
  syncGroundPatchTris();
  compactGround(new Int8Array(tiles.length));
  registerPatches(ground, tileBounds, [0], compactGround, {
    bucket: 0,
    protected: true,
    levelTris: [1],
    patchCounts: groundPatchTris,
  });

  // Keep the natural relief intact for historical eras. Recompute normals
  // against the complete grid, never the camera-compacted draw index.
  const natural = new Float32Array(positions.length / 3);
  for (let i = 0; i < natural.length; i++) natural[i] = positions[3 * i + 1]!;
  let grade: ReturnType<typeof modernPerimeter> | undefined;
  let rishonMoatCarve = false;
  const gradedHeight = (x: number, z: number, h = terrainHeightAt(x, z)) =>
    applyRoadGrade(grade, x, z, h);
  const reseat: (() => void)[] = [];
  /** The layers of trees and shrubs, which keep off `treelessGround` as well. */
  const replant: (() => void)[] = [];
  const onTreeless = () => { for (const update of replant) update(); };
  const rebuildGroundSurface = () => {
    for (let i = 0; i < natural.length; i++) {
      const vx = positions[3 * i]!;
      const vz = positions[3 * i + 2]!;
      let h = gradedHeight(vx, vz, natural[i]);
      if (rishonMoatCarve) h -= rishonMoatCarveDelta(vx, vz);
      positions[3 * i + 1] = h;
    }
    cuts.expanded.set(positions);
    cuts.refresh(cuts.expanded);
    whole.getAttribute('position').needsUpdate = true;
    // Include both levels' new rim vertices in the normal calculation.
    // The immutable tile lists already contain every triangle.
    let offset = 0;
    for (const tile of tiles) {
      index.set(tile, offset);
      offset += tile.length;
    }
    index.set(coarseRim, offset);
    index.fill(0, normalCount);
    whole.computeVertexNormals();
    cuts.refresh(normals);
    if (lastGroundLevels) compactGround(lastGroundLevels);
  };
  rebuildGroundSurface();
  const setGrade = (next: typeof grade) => {
    if (grade === next) return;
    grade = next;
    activeTerrainGrade = next;
    for (const update of reseat) update();
    for (const notify of gradeListeners) notify();
    rebuildGroundSurface();
  };
  const setRishonMoatCarve = (active: boolean) => {
    if (rishonMoatCarve === active) return;
    rishonMoatCarve = active;
    rebuildGroundSurface();
  };

  // Retaining walls: stacked stages, each 0.3 m wider than the one above.
  const stage = 4.8;
  const outer = PLATFORM_HALF + APRON_WIDTH;
  const chazonScale = 1.2;
  const pivotX = -124 * AMAH;
  const ciX = (x: number) => pivotX * (1 - chazonScale) + x * chazonScale;
  let lowest = 0;
  for (let t = -outer; t <= outer; t += 6) {
    lowest = Math.min(
      lowest,
      terrainHeightAt(outer, t), terrainHeightAt(outer + 6, t),
      terrainHeightAt(-outer, t), terrainHeightAt(-outer - 6, t),
      terrainHeightAt(t, outer), terrainHeightAt(t, -outer),
      // Also sample the 1.2× Chazon Ish perimeter (288×288 m around the Even HaShtiyah pivot)
      // so the retaining-wall footing skirt seats cleanly into the steep Kidron contour at 57.6 cm.
      terrainHeightAt(ciX(outer), t * chazonScale), terrainHeightAt(ciX(outer + 6), t * chazonScale),
      terrainHeightAt(ciX(-outer), t * chazonScale), terrainHeightAt(ciX(-outer - 6), t * chazonScale),
      terrainHeightAt(ciX(t), outer * chazonScale), terrainHeightAt(ciX(t), -outer * chazonScale),
    );
  }
  const stoneVariant = own(materials.createLinkedVariant('jerusalemLimestone'));
  const stone = stoneVariant.material;
  stone.defines = { ...stone.defines, TB_NO_POINT_LIGHTS: '' };
  const blockTile: [number, number] = [7.2, 7.2]; // courses of 1.2 m, larger than in the buildings
  // Extra 20 m footing margin keeps the east & south retaining walls solidly rooted into the steep Kidron slope at both 48 cm and 57.6 cm.
  const stages = Math.ceil((APPROACH_LEVEL - (lowest - 20)) / stage) + 1;
  const wallParts: THREE.BufferGeometry[] = [];
  const northBridgeParts: THREE.BufferGeometry[] = [];
  const westBridgeParts: THREE.BufferGeometry[] = [];
  const addStone = (target: THREE.BufferGeometry[], g: THREE.BufferGeometry) => {
    const raw = g.index ? g.toNonIndexed() : g;
    target.push(applyBoxUV(raw, blockTile));
  };
  for (let i = 0; i < stages; i++) {
    const half = outer + i * 0.3;
    const g = new THREE.BoxGeometry(half * 2, stage, half * 2);
    g.translate(0, APPROACH_LEVEL - stage * (i + 0.5) - 0.02, 0);
    addStone(wallParts, g);
  }
  // The short face between the terrace and the platform floor (kept separate so Bayis Rishon can wear weathered limestone).
  const riserGeo = new THREE.BoxGeometry(PLATFORM_HALF * 2, -APPROACH_LEVEL, PLATFORM_HALF * 2);
  riserGeo.translate(0, APPROACH_LEVEL / 2 - 0.04, 0);
  const riserRaw = applyBoxUV(riserGeo.index ? riserGeo.toNonIndexed() : riserGeo, blockTile);
  if (riserGeo !== riserRaw) riserGeo.dispose();
  const rishonRiserVariant = own(materials.createLinkedVariant('jerusalemLimestone', {
    name: 'jerusalem-limestone-rishon',
    // Multiplicative sRGB tint over the limestone photo (~0.4 linear): keep high enough that
    // sRGB->linear conversion produces weathered Judean stone rather than dark brown.
    color: '#e4d7c0',
    roughness: 0.92,
    metalness: 0,
    side: THREE.FrontSide,
    noPointLights: true,
  }));
  const rishonRiserMat = rishonRiserVariant.material;
  const ezraWallVariant = own(materials.createLinkedVariant('jerusalemLimestone', {
    name: 'jerusalem-limestone-ezra',
    // Weathered pre-Herodian limestone harmonizing with `m.old` (linear ~0.74, 0.65, 0.53).
    color: '#dfd3c0',
    roughness: 0.94,
    metalness: 0,
    side: THREE.FrontSide,
    noPointLights: true,
  }));
  const ezraWallMat = ezraWallVariant.material;
  ezraWallMat.name = 'jerusalem-limestone-ezra';
  ezraWallMat.defines = { ...ezraWallMat.defines, TB_NO_POINT_LIGHTS: '' };
  if (parapet) {
    // Cut clean openings in the terrace parapet where each approach connects to the Mount.
    const openingsOf = (along: 'x' | 'z', side: -1 | 1): readonly [number, number][] => {
      const out: [number, number][] = [];
      for (const a of MOUNT_APPROACHES) {
        if (a.axis !== along && Math.sign(a.from) === side) out.push([a.cross - a.halfWidth, a.cross + a.halfWidth]);
      }
      // Also leave a clean axial opening at z = 0 on the East parapet for the Parah Adumah causeway.
      if (along === 'z' && side === 1) out.push([-3.1, 3.1]);
      return out.sort((p, q) => p[0] - q[0]);
    };
    for (const s of [-1, 1] as const) {
      for (const along of ['x', 'z'] as const) {
        const minSpan = along === 'x' ? -outer : -(outer - 0.95);
        const maxSpan = along === 'x' ? outer : outer - 0.95;
        const gaps = openingsOf(along, s);
        const segments: [number, number][] = [];
        let cursor = minSpan;
        for (const [g0, g1] of gaps) {
          if (g0 > cursor) segments.push([cursor, Math.min(g0, maxSpan)]);
          cursor = Math.max(cursor, g1);
        }
        if (cursor < maxSpan) segments.push([cursor, maxSpan]);
        for (const [a0, a1] of segments) {
          const len = a1 - a0;
          if (len <= 0.1) continue;
          const midSpan = (a0 + a1) / 2;
          for (const [w, h, y] of [[0.7, 0.95, 0.475], [0.95, 0.2, 1.05]] as const) {
            const g = along === 'x' ? new THREE.BoxGeometry(len, h, w) : new THREE.BoxGeometry(w, h, len);
            const at = s * (outer - 0.5);
            g.translate(along === 'x' ? midSpan : at, APPROACH_LEVEL + y, along === 'x' ? at : midSpan);
            addStone(wallParts, g);
          }
        }
      }
    }
  }

  // Monumental stone approaches (arched viaducts & stepped staircases) connecting Har HaBayis to Jerusalem's hills.
  const buildApproach = (spec: MountApproachSpec, target: THREE.BufferGeometry[]) => {
    const dir = Math.sign(spec.to - spec.from);
    const totalLen = Math.abs(spec.to - spec.from);
    const fullWidth = spec.halfWidth * 2 + 1.4; // deck + 0.7 m parapets on each flank
    const placeBox = (a0: number, a1: number, y0: number, y1: number, c0: number, c1: number) => {
      const la = Math.abs(a1 - a0);
      const ly = Math.abs(y1 - y0);
      const lc = Math.abs(c1 - c0);
      if (la <= 0.01 || ly <= 0.01 || lc <= 0.01) return;
      const ma = (a0 + a1) / 2;
      const my = (y0 + y1) / 2;
      const mc = (c0 + c1) / 2;
      const g = spec.axis === 'x'
        ? new THREE.BoxGeometry(la, ly, lc).translate(ma, my, mc)
        : new THREE.BoxGeometry(lc, ly, la).translate(mc, my, ma);
      addStone(target, g);
    };
    const groundUnder = (along: number) => Math.min(
      terrainHeightAt(spec.axis === 'x' ? along : spec.cross - spec.halfWidth, spec.axis === 'x' ? spec.cross - spec.halfWidth : along),
      terrainHeightAt(spec.axis === 'x' ? along : spec.cross, spec.axis === 'x' ? spec.cross : along),
      terrainHeightAt(spec.axis === 'x' ? along : spec.cross + spec.halfWidth, spec.axis === 'x' ? spec.cross + spec.halfWidth : along),
    );

    if (spec.kind === 'viaduct') {
      const bayLen = totalLen / spec.spans;
      const archR = Math.min(bayLen * 0.36, 7.6);
      const deckY = spec.yFrom;
      const deckThick = 1.1;
      // Continuous road deck + slight overlap into terrace and hillside.
      const startA = spec.from - dir * 0.8;
      const endA = spec.to + dir * 4;
      placeBox(startA, endA, deckY - deckThick, deckY, spec.cross - fullWidth / 2, spec.cross + fullWidth / 2);
      // Flanking parapets with coping stones.
      for (const s of [-1, 1] as const) {
        const pCenter = spec.cross + s * (spec.halfWidth + 0.35);
        placeBox(startA, spec.to, deckY, deckY + 0.95, pCenter - 0.35, pCenter + 0.35);
        placeBox(startA, spec.to, deckY + 0.95, deckY + 1.15, pCenter - 0.48, pCenter + 0.48);
      }
      // Arched masonry bays with piers rooted 4 m below valley terrain.
      for (let i = 0; i < spec.spans; i++) {
        const bayMid = spec.from + dir * (i + 0.5) * bayLen;
        const bottom = Math.min(deckY - 4, groundUnder(bayMid) - 4);
        const spring = deckY - deckThick - archR - 0.9;
        const shape = new THREE.Shape();
        const halfBay = bayLen / 2 + 0.02;
        shape.moveTo(-halfBay, bottom);
        if (spring > bottom + 0.5) {
          shape.lineTo(-archR, bottom);
          shape.lineTo(-archR, spring);
          shape.absarc(0, spring, archR, Math.PI, 0, true);
          shape.lineTo(archR, bottom);
        }
        shape.lineTo(halfBay, bottom);
        shape.lineTo(halfBay, deckY - deckThick + 0.05);
        shape.lineTo(-halfBay, deckY - deckThick + 0.05);
        shape.closePath();
        const arch = new THREE.ExtrudeGeometry(shape, { depth: fullWidth, bevelEnabled: false, curveSegments: 10 });
        arch.translate(0, 0, -fullWidth / 2);
        if (spec.axis === 'z') arch.rotateY(Math.PI / 2);
        arch.translate(spec.axis === 'x' ? bayMid : spec.cross, 0, spec.axis === 'x' ? spec.cross : bayMid);
        addStone(target, arch);
      }
      // Monumental limestone hillside abutment + stepped wing piers so viaducts never terminate abruptly in bare slope.
      const ab0 = spec.to - dir * 1.4;
      const ab1 = spec.to + dir * 6.4;
      const abBot = Math.min(deckY - 8, groundUnder(spec.to + dir * 6) - 6);
      const wingHalf = fullWidth / 2 + 2.2;
      placeBox(ab0, ab1, abBot, deckY - 0.04, spec.cross - wingHalf, spec.cross + wingHalf);
      for (const s of [-1, 1] as const) {
        const pMid = spec.cross + s * (spec.halfWidth + 1.35);
        placeBox(ab0, ab1, deckY, deckY + 1.55, pMid - 1.1, pMid + 1.1);
        placeBox(ab0 - dir * 0.2, ab1 + dir * 0.2, deckY + 1.55, deckY + 1.85, pMid - 1.3, pMid + 1.3);
        // Outer descending wing cheek wall bedding the abutment into the ridge.
        const wStart = spec.to + dir * 6.4;
        const wEnd = spec.to + dir * 13.0;
        const wBot = Math.min(deckY - 6, groundUnder(wEnd) - 6);
        const wMid = spec.cross + s * (spec.halfWidth + 2.1);
        placeBox(wStart, wEnd, wBot, deckY - 0.15, wMid - 0.9, wMid + 0.9);
      }
      const apronEnd = spec.to + dir * 13.0;
      const apronBot = Math.min(deckY - 6, groundUnder(apronEnd) - 6);
      placeBox(ab1, apronEnd, apronBot, deckY - 0.08, spec.cross - wingHalf, spec.cross + wingHalf);
    } else {
      // Monumental stepped pilgrim staircase with broad landings, arched piers underneath, and stepped parapets.
      const totalDrop = spec.yFrom - spec.yTo;
      const steps = Math.max(24, Math.round(totalDrop / 0.72));
      const tread = totalLen / steps;
      const rise = totalDrop / steps;
      for (let i = 0; i < steps; i++) {
        const a0 = spec.from + dir * i * tread;
        const a1 = spec.from + dir * (i + 1) * tread + dir * 0.06;
        const yTop = spec.yFrom - i * rise;
        const yGround = Math.min(yTop - 3.6, groundUnder((a0 + a1) / 2) - 6.0);
        // Solid stone masonry bed beneath each broad tread.
        placeBox(a0, a1, yGround, yTop, spec.cross - fullWidth / 2, spec.cross + fullWidth / 2);
        // Stepped cheek parapets on both flanks.
        for (const s of [-1, 1] as const) {
          const pCenter = spec.cross + s * (spec.halfWidth + 0.35);
          placeBox(a0, a1, yTop, yTop + 0.95, pCenter - 0.35, pCenter + 0.35);
          placeBox(a0, a1, yTop + 0.95, yTop + 1.15, pCenter - 0.45, pCenter + 0.45);
        }
      }
      // Foot apron blending cleanly into the hillside.
      const footStart = spec.to;
      const footEnd = spec.to + dir * 6.5;
      const footGround = groundUnder(footEnd) - 6;
      placeBox(footStart, footEnd, footGround, spec.yTo, spec.cross - fullWidth / 2, spec.cross + fullWidth / 2);
    }
  };
  for (const spec of MOUNT_APPROACHES) {
    buildApproach(spec, spec.id === 'west' ? westBridgeParts : spec.id === 'north' ? northBridgeParts : wallParts);
  }

  const walls = new THREE.Mesh(own(indexGeometry(mergeGeometries(wallParts)!)), stone);
  walls.name = 'retaining-walls';
  walls.userData.defaultMaterial = stone;
  walls.userData.ezraMaterial = ezraWallMat;
  tagSource(walls, 'jerusalem_limestone');
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  // Kept as a child of `retaining-walls` so Story Theater & setMountMode hide it automatically,
  // while pre-Herodian `bayis_sheni_ezra` hides the Herodian-scale north viaduct cleanly via `hideInEzra`.
  const northBridge = new THREE.Mesh(own(indexGeometry(mergeGeometries(northBridgeParts)!)), stone);
  northBridge.name = 'north-approach-bridge';
  northBridge.userData.hideInEzra = true;
  tagSource(northBridge, 'jerusalem_limestone');
  northBridge.castShadow = true;
  northBridge.receiveShadow = true;
  walls.add(northBridge);

  const westBridge = new THREE.Mesh(own(indexGeometry(mergeGeometries(westBridgeParts)!)), stone);
  westBridge.name = 'west-approach-bridge';
  tagSource(westBridge, 'har_habayis');
  westBridge.castShadow = true;
  westBridge.receiveShadow = true;
  group.add(westBridge);

  const riserMesh = new THREE.Mesh(own(indexGeometry(riserRaw)), stone);
  riserMesh.name = 'platform-riser';
  riserMesh.userData.defaultMaterial = stone;
  riserMesh.userData.rishonMaterial = rishonRiserMat;
  riserMesh.userData.ezraMaterial = ezraWallMat;
  tagSource(riserMesh, 'jerusalem_limestone');
  riserMesh.castShadow = true;
  riserMesh.receiveShadow = true;
  group.add(riserMesh);

  const platform: THREE.Mesh[] = [walls, riserMesh];
  let mountMode: MountTerrainMode = 'square';
  let westBridgeWanted = true;
  let underlyingHill: THREE.Mesh | undefined;
  const herodClear = { value: 0 };
  const modernUrban = { value: 0 };
  const broadWallClear = { value: 0 };
  let karstScarps: THREE.Group | undefined;
  let talusScree: THREE.Group | undefined;
  let maquisScrub: THREE.Group | undefined;
  let terraceGrass: THREE.Group | undefined;

  const rishonTerraceVariant = own(materials.createLinkedVariant('courtyardPavement', {
    name: 'approach-terrace-rishon',
    color: '#e2d5be',
    roughness: 0.93,
    metalness: 0,
    side: THREE.FrontSide,
    noPointLights: true,
  }));
  const rishonTerraceMat = rishonTerraceVariant.material;
  delete rishonTerraceMat.userData.tbFlagstoneRelief;

  const ezraTerraceVariant = own(materials.createLinkedVariant('courtyardPavement', {
    name: 'approach-terrace-ezra',
    color: '#dbd0bc',
    roughness: 0.95,
    metalness: 0,
    side: THREE.FrontSide,
    noPointLights: true,
  }));
  const ezraTerraceMat = ezraTerraceVariant.material;
  delete ezraTerraceMat.userData.tbFlagstoneRelief;
  ezraTerraceMat.name = 'approach-terrace-ezra';
  ezraTerraceMat.defines = { ...ezraTerraceMat.defines, TB_NO_POINT_LIGHTS: '' };

  const deckPaveVariant = own(materials.createLinkedVariant('courtyardPavement'));
  const deckPave = deckPaveVariant.material;
  deckPave.defines = { ...deckPave.defines, TB_NO_POINT_LIGHTS: '' };
  enableFlagstoneRelief(deckPave);

  const pave = (half: number, y: number, name: string, rishonMat?: THREE.Material, ezraMat?: THREE.Material) => {
    const g = new THREE.PlaneGeometry(half * 2, half * 2, 1, 1);
    g.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(own(applyBoxUV(g, 4.8)), deckPave);
    mesh.position.y = y;
    mesh.name = name;
    if (rishonMat || ezraMat) {
      mesh.userData.defaultMaterial = deckPave;
      if (rishonMat) mesh.userData.rishonMaterial = rishonMat;
      if (ezraMat) mesh.userData.ezraMaterial = ezraMat;
    }
    tagSource(mesh, 'har_habayis');
    mesh.receiveShadow = true;
    group.add(mesh);
    platform.push(mesh);
    return mesh;
  };
  const terrace = pave(outer - 0.1, APPROACH_LEVEL, 'approach-terrace', rishonTerraceMat, ezraTerraceMat);
  if (deck) pave(PLATFORM_HALF, -0.02, 'platform-deck');

  // Trees and rocks, placed by seeded rejection sampling.
  // Near trees keep ragged leaf-edge discard; rocks & far ridge trees (7,900/9,780 instances) use opaque Early-Z material!
  const detailNear = own(createFoliageMaterial(sky, herodClear, modernUrban, broadWallClear, true));
  const detailFarTrees = own(createFoliageMaterial(sky, herodClear, modernUrban, broadWallClear, false, false));
  const detailOpaque = own(createFoliageMaterial(sky, herodClear, modernUrban, broadWallClear, false, true));
  const rand = seededRandom(770);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  /** `shapes` are versions from fine to coarse with their error in metres. `cell` is the size of one culled patch. */
  const inApproach = (x: number, z: number): boolean => MOUNT_APPROACHES.some((spec) => {
    const along = spec.axis === 'x' ? x : z;
    const across = spec.axis === 'x' ? z : x;
    const lo = Math.min(spec.from, spec.to) - 8;
    const hi = Math.max(spec.from, spec.to) + 8;
    return along >= lo && along <= hi && Math.abs(across - spec.cross) <= spec.halfWidth + 7;
  });
  /** Sculpted LOD-0 swaps (high: lite GLB, ultra: hd GLB) for the Judean landscape layers, by node name. */
  const landscapeSculpts: Readonly<Record<string, readonly [SculptedOrnamentName, SculptedFoliagePalette]>> = {
    'outcrops': ['judean_outcrop_crag_sculpt', BEDROCK_PALETTE],
    'karst-scarps': ['judean_karst_scarp_sculpt', BEDROCK_PALETTE],
    'talus-scree': ['judean_talus_boulder_sculpt', BEDROCK_PALETTE],
    'olives-near-gnarled': ['judean_olive_gnarled_sculpt', OLIVE_PALETTE],
    'maquis-scrub': ['judean_maquis_scrub_sculpt', MAQUIS_PALETTE],
    'terrace-grass': ['judean_tussock_grass_sculpt', TUSSOCK_PALETTE],
    'date-palms-oasis': ['judean_date_palm_sculpt', DATE_PALM_PALETTE],
  };
  const groveImpostors: Readonly<Record<string, string>> = {
    'olives-near': 'judean_olive',
    'olives-far': 'judean_olive',
    'olives-near-gnarled': 'judean_olive_gnarled',
    'cypress-near': 'judean_cypress',
    'cypress-far': 'judean_cypress',
    'date-palms-oasis': 'judean_date_palm',
    'karst-scarps': 'judean_karst_scarp',
    'maquis-scrub': 'judean_maquis_scrub',
    'outcrops': 'judean_outcrop_crag',
  };
  const shadedGroves: ReadonlySet<string> = new Set([
    'olives-near', 'cypress-near', 'date-palms-oasis', 'outcrops', 'olives-near-gnarled', 'karst-scarps', 'talus-scree', 'maquis-scrub', 'terrace-grass',
  ]);
  /** One rule for every layer: Har HaBayis at both amah standards, the Herodian enclosure, the approaches and `keepClear`. */
  const blocked = (x: number, z: number): boolean => inMountExclusion(x, z) || inApproach(x, z) || !!keepClear?.(x, z);
  /** Seat on the analytic ground with today's road grade, as the older layers always have. */
  const seatGraded = (x: number, z: number) => gradedHeight(x, z);
  /** Seat on the lowest of the analytic ground and both polar grid LODs, so low cover never floats above a coarse triangle. */
  const seatLowest = (x: number, z: number) => polarGridMinHeightFor(grade, x, z);
  /** Seat a tree on the triangles that are drawn now, by the lowest point round its trunk. `setCoarse` seats the trees again. */
  const seatTree = (x: number, z: number) => Math.min(...[-0.8, 0, 0.8].flatMap((d) => [[x + d, z], [x, z + d]]).map(([a, b]) => polarGridHeight(grade, a!, b!, coarseGround ? 2 : 1, true)));
  /**
   * `seat` gives the ground height that each instance's burial is measured from, at placement and in `reseat`.
   * `place` may move the instance; `scatter` checks `blocked` again at the final position.
   */
  const scatter = (
    name: string, cell: number, shapes: readonly (readonly [THREE.BufferGeometry, number])[], wanted: number, minR: number, maxR: number,
    density: (x: number, z: number, h: number, s: number) => number,
    place: (o: THREE.Object3D, c: THREE.Color) => void, sink: number,
    mat: THREE.Material = detailOpaque,
    seat: (x: number, z: number) => number = seatGraded,
    pick?: () => readonly [number, number] | null,
  ): THREE.Group | undefined => {
    const target = Math.round(wanted * vegetation);
    const earlyAsset = name === 'olives-near' ? 'judean_olive_sculpt'
      : name === 'cypress-near' ? 'judean_cypress_sculpt'
      : (landscapeSculpts[name]?.[0] ?? '');
    const earlyCut = getSilhouetteLod0Cutoff(earlyAsset);
    const patchCell = Number.isFinite(earlyCut) ? Math.min(cell, earlyCut <= 25 ? 8 : 20) : cell;
    for (const [geometry] of shapes) own(geometry);
    const patches = new Map<string, { matrix: THREE.Matrix4; color: THREE.Color; offset: number }[]>();
    let n = 0;
    for (let tries = 0; n < target && tries < target * 60; tries++) {
      let x: number, z: number, r: number, roll: number;
      if (pick) {
        const pt = pick();
        if (!pt) break;
        [x, z] = pt;
        r = Math.hypot(x, z);
        roll = 0;
      } else {
        r = Math.sqrt(lerp(minR * minR, maxR * maxR, rand()));
        const a = rand() * Math.PI * 2;
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
        roll = rand();
      }
      if (blocked(x, z)) continue;
      const h = terrainHeightAt(x, z);
      if (roll > density(x, z, h, r)) continue;
      dummy.position.set(x, seat(x, z) - sink, z);
      dummy.rotation.set(0, pick ? hash2(x, z) * 6.283 : rand() * Math.PI * 2, 0);
      place(dummy, color);
      // `place` may have stepped the instance (karst scarps move uphill): test the final position again.
      const { x: px, y: py, z: pz } = dummy.position;
      if (blocked(px, pz)) continue;
      dummy.updateMatrix();
      const key = `${Math.floor(px / patchCell)},${Math.floor(pz / patchCell)}`;
      if (!patches.has(key)) patches.set(key, []);
      // Burial below `seat`, kept per instance so `reseat` restores each one at its own depth.
      patches.get(key)!.push({ matrix: dummy.matrix.clone(), color: color.clone(), offset: py - seat(px, pz) });
      n++;
    }
    if (!n) return;
    const grove = new THREE.Group();
    grove.name = name;
    group.add(grove);
    // Each shape has one draw buffer. Keep an immutable source in patch order so
    // camera changes only copy contiguous runs of matrices and colours.
    const versions = shapes.map(([geometry], level) => {
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      const mesh = own(new THREE.InstancedMesh(geometry, mat, n));
      mesh.name = name;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
      mesh.receiveShadow = shadedGroves.has(name);
      // VisibilitySet culls every patch against the frustum and hides an empty draw buffer itself.
      // The camera-compacted `count` must never shrink the bounds, so three skips its own test.
      mesh.userData.patchCulled = true;
      mesh.frustumCulled = false;
      if (level === 0) {
        if (name === 'olives-near') {
          mesh.userData.sculptAsset = 'judean_olive_sculpt';
          mesh.userData.sculptFoliagePalette = OLIVE_PALETTE;
        } else if (name === 'cypress-near') {
          mesh.userData.sculptAsset = 'judean_cypress_sculpt';
          mesh.userData.sculptFoliagePalette = {
            canopyLow: [0.042, 0.055, 0.032],
            canopyHigh: [0.118, 0.148, 0.080],
            barkLow: [0.12, 0.085, 0.06],
            barkHigh: [0.16, 0.12, 0.085],
          } satisfies SculptedFoliagePalette;
        } else if (landscapeSculpts[name]) {
          const [asset, palette] = landscapeSculpts[name];
          mesh.userData.sculptAsset = asset;
          mesh.userData.sculptFoliagePalette = palette;
        }
      }
      if (level === shapes.length - 1 && groveImpostors[name]) {
        mesh.userData.impostorArchetype = groveImpostors[name];
      }
      mesh.visible = level === 0;
      grove.add(mesh);
      return mesh;
    });
    const matrices = new Float32Array(n * 16);
    const colors = new Float32Array(n * 3);
    const offsets = new Float32Array(n);
    const ranges: { matrices: Float32Array; colors: Float32Array }[] = [];
    const bounds: { box: THREE.Box3; spheres: THREE.Sphere[] }[] = [];
    const local = new THREE.Box3();
    const sphere = new THREE.Sphere();
    let offset = 0;
    for (const patch of patches.values()) {
      const box = new THREE.Box3();
      const start = offset;
      const spheres = shapes.map(() => new THREE.Sphere());
      for (const item of patch) {
        item.matrix.toArray(matrices, offset * 16);
        item.color.toArray(colors, offset * 3);
        offsets[offset] = item.offset;
        // Float32 transforms match the instance attributes used by three.
        dummy.matrix.fromArray(matrices, offset * 16);
        for (let i = 0; i < shapes.length; i++) {
          const geometry = shapes[i]![0];
          box.union(local.copy(geometry.boundingBox!).applyMatrix4(dummy.matrix));
          spheres[i]!.union(sphere.copy(geometry.boundingSphere!).applyMatrix4(dummy.matrix));
        }
        offset++;
      }
      // Room for the height between the fine and the coarse ground under a tree.
      const slack = seat === seatTree ? cell / 30 : 0;
      box.min.y -= slack;
      box.max.y += slack;
      for (const ball of spheres) ball.radius += slack;
      bounds.push({ box, spheres });
      ranges.push({ matrices: matrices.subarray(start * 16, offset * 16), colors: colors.subarray(start * 3, offset * 3) });
    }
    for (const mesh of versions) {
      mesh.instanceMatrix.array.set(matrices);
      mesh.instanceColor!.array.set(colors);
      // Keep conservative bounds even when only a subset is in the draw buffer.
      mesh.computeBoundingBox();
      mesh.computeBoundingSphere();
    }
    let lastLevels: Int8Array | undefined;
    const compact = (levels: Int8Array) => {
      lastLevels = levels;
      for (const mesh of versions) mesh.count = 0;
      for (let i = 0; i < levels.length; i++) {
        const mesh = versions[levels[i]!];
        if (!mesh) continue;
        const range = ranges[i]!;
        mesh.instanceMatrix.array.set(range.matrices, mesh.count * 16);
        mesh.instanceColor!.array.set(range.colors, mesh.count * 3);
        mesh.count += range.colors.length / 3;
      }
      for (const mesh of versions) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceColor!.clearUpdateRanges();
        if (!mesh.visible) continue;
        mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
        mesh.instanceColor!.addUpdateRange(0, mesh.count * 3);
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor!.needsUpdate = true;
      }
    };
    const assetTag = (versions[0]?.userData.sculptAsset as string | undefined)
      ?? (name.startsWith('olive') ? 'judean_olive_sculpt' : name.startsWith('cypress') ? 'judean_cypress_sculpt' : '');
    const lod0Cutoff = getSilhouetteLod0Cutoff(assetTag);
    const maxDistances = Number.isFinite(lod0Cutoff)
      ? shapes.map((_, idx) => (idx === 0 ? lod0Cutoff : idx === shapes.length - 1 ? Infinity : lod0Cutoff * (2.6 + idx * 1.4)))
      : undefined;
    const patchCounts = Uint32Array.from(ranges, (r) => r.colors.length / 3);
    const liveTris = new Array<number>(versions.length);
    const getLevelTris = (): readonly number[] => {
      for (let i = 0; i < versions.length; i++) {
        const g = versions[i]!.geometry;
        liveTris[i] = Math.floor((g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0)) / 3);
      }
      return liveTris;
    };
    registerPatches(grove, bounds, shapes.map(([, error]) => error), compact, {
      bucket: getLodPriorityBucket(assetTag),
      levelTris: getLevelTris().slice(),
      patchCounts,
      maxDistances,
      getLevelTris,
    });
    // Restore natural roots on era switches. Move a whole instance below
    // ground when the road occupies its footprint, including its canopy.
    const isPlant = PLANT_LAYERS.has(name);
    const seatAll = () => {
      for (let i = 0, k = 0; i < matrices.length; i += 16, k++) {
        const x = matrices[i + 12]!, z = matrices[i + 14]!;
        matrices[i + 13] = grade?.nearest(x, z, 12) || (isPlant && treelessGround?.(x, z)) ? -200 : seat(x, z) + offsets[k]!;
      }
      if (lastLevels) compact(lastLevels);
      else for (const mesh of versions) {
        mesh.instanceMatrix.array.set(matrices);
        mesh.instanceMatrix.needsUpdate = true;
      }
    };
    reseat.push(seatAll);
    if (isPlant) {
      replant.push(seatAll);
      if (treelessGround) seatAll();
    }
    return grove;
  };
  // Groves cover the western face of Har HaZeisim. Elsewhere trees stand in patches.
  const grove = (x: number, z: number) => {
    const east = THREE.MathUtils.smoothstep(x, 250, 340) * (1 - THREE.MathUtils.smoothstep(Math.abs(z) - x * 0.75, 0, 160));
    const patch = THREE.MathUtils.smoothstep(fbm(x * 0.006 + 2, z * 0.006 + 9, 3), 0.02, 0.32);
    return Math.max(east * (0.16 + 0.84 * patch), patch * 0.55);
  };
  const olive = (o: THREE.Object3D, c: THREE.Color) => {
    const s = 0.75 + rand() * 0.75;
    o.scale.set(s * (0.9 + rand() * 0.25), s * (0.85 + rand() * 0.3), s * (0.9 + rand() * 0.25));
    const k = 0.76 + rand() * 0.5;
    const [dry, silver] = [rand(), rand()];
    // From warm yellow-green through sage to silver.
    c.setRGB(k * (0.90 + dry * 0.32), k * (0.97 + dry * 0.05), k * (0.80 + silver * 0.46 - dry * 0.12));
  };
  const cypress = (o: THREE.Object3D, c: THREE.Color) => {
    const s = 0.65 + rand() * 0.75;
    o.scale.set(s * (0.85 + rand() * 0.3), s * (0.85 + rand() * 0.4), s * (0.85 + rand() * 0.3));
    const k = rand();
    c.setRGB(0.78 + k * 0.62, 0.82 + k * 0.46, 0.80 + k * 0.30);
  };
  const rock = (o: THREE.Object3D, c: THREE.Color) => {
    const s = 0.5 + Math.pow(rand(), 3) * 3.4;
    o.scale.set(s * (0.7 + rand() * 0.7), s * (0.5 + rand() * 0.7), s * (0.7 + rand() * 0.7));
    o.rotation.x = (rand() - 0.5) * 0.5;
    o.rotation.z = (rand() - 0.5) * 0.5;
    c.setScalar(0.82 + rand() * 0.3);
  };
  const copse = (x: number, z: number) => THREE.MathUtils.smoothstep(fbm(x * 0.009 + 31, z * 0.009 - 4, 3), 0.05, 0.3);
  const [olive1, olive0, oliveFar] = [oliveGeometry(1), oliveGeometry(0), farOliveGeometry()];
  const [cypress1, cypress0, cypressFar] = [cypressGeometry(1), cypressGeometry(0), farCypressGeometry()];
  // 1,020 round olives here and 720 wind-swept gnarled ones after the ledges: 1,740 near olives in all.
  scatter('olives-near', 20, [[olive1, 0], [simplifyGeometry(olive1, 0.95), 0.11], [olive0, 0.34], [oliveFar, 0.55]], 1020, 145, 620, grove, olive, 0.25, detailNear, seatTree);
  scatter('olives-far', 500, [[olive0, 0], [oliveFar, 0.16]], 4200, 620, 2300, (x, z) => grove(x, z) * 0.9 + 0.05, olive, 0.25, detailFarTrees, seatTree);
  scatter('cypress-near', 20, [[cypress1, 0], [cypress0, 0.14], [cypressFar, 0.55]], 430, 145, 620, (x, z) => copse(x, z) * 0.7 + grove(x, z) * 0.25, cypress, 0.3, detailNear, seatTree);
  scatter('cypress-far', 500, [[cypress0, 0], [cypressFar, 0.32]], 1500, 620, 2300, (x, z) => copse(x, z) * 0.8 + 0.02, cypress, 0.3, detailFarTrees, seatTree);
  scatter('outcrops', 200, [[rockGeometry(1), 0], [rockGeometry(0), 0.26], [farRockGeometry(), 0.42]], 2200, 143, 1250,
    (x, z) => 0.08 + 0.9 * THREE.MathUtils.smoothstep(fbm(x * 0.013 - 8, z * 0.013 + 5, 3), 0.05, 0.4), rock, 0.12, detailOpaque);

  // Shallow fractured ledges emerging from the foot of the square walls.
  // Share the hillside shader and keep the bridge and stair mouths clear.
  const ledges = own(new THREE.InstancedMesh(own(rockGeometry(1)), detailOpaque, 240));
  ledges.count = 0;
  const ledgeSink = 0.45;
  for (const side of [-1, 1]) for (const eastWest of [true, false]) {
    for (let t = -outer; t < outer; t += 5) {
      const edge = side * (outer + 1 + rand() * 2);
      const x = eastWest ? edge : t, z = eastWest ? t : edge;
      if (inApproach(x, z) || keepClear?.(x, z)) continue;
      dummy.position.set(x, gradedHeight(x, z) - ledgeSink, z);
      dummy.rotation.set(0, (eastWest ? Math.PI / 2 : 0) + rand() * 0.3, 0);
      dummy.scale.set(3 + rand() * 4, 1.4 + rand() * 2, 2 + rand() * 3);
      dummy.updateMatrix();
      ledges.setMatrixAt(ledges.count++, dummy.matrix);
    }
  }
  // Modern Jerusalem grades a perimeter road past the wall foot: re-seat each ledge by the graded ground,
  // keeping its own depth, and sink any ledge whose footprint the road takes, as `scatter` does.
  {
    const ledgeMatrices = ledges.instanceMatrix.array as Float32Array;
    const ledgeOffsets = new Float32Array(ledges.count);
    for (let k = 0; k < ledges.count; k++) {
      const i = k * 16;
      ledgeOffsets[k] = ledgeMatrices[i + 13]! - gradedHeight(ledgeMatrices[i + 12]!, ledgeMatrices[i + 14]!);
    }
    reseat.push(() => {
      for (let k = 0; k < ledgeOffsets.length; k++) {
        const i = k * 16;
        const x = ledgeMatrices[i + 12]!, z = ledgeMatrices[i + 14]!;
        ledgeMatrices[i + 13] = grade?.nearest(x, z, 12) ? -200 : gradedHeight(x, z) + ledgeOffsets[k]!;
      }
      ledges.instanceMatrix.needsUpdate = true;
      ledges.computeBoundingBox();
      ledges.computeBoundingSphere();
    });
  }
  ledges.name = 'moriah-bedrock';
  ledges.userData.sculptAsset = 'judean_bedrock_ledge_sculpt' satisfies SculptedOrnamentName;
  ledges.userData.sculptFoliagePalette = BEDROCK_PALETTE;
  ledges.receiveShadow = true;
  // Shallow bedrock ledges sit flush against the base of the 500-amah retaining walls; skip shadow-map cost (~130k tris/pass).
  ledges.castShadow = false;
  group.add(ledges);
  platform.push(ledges);

  // Judean landscape layers. They come last so the seeded stream above keeps the older layers where they were.
  // `scatter` keeps every one of them off Har HaBayis at 48 and 57.6 cm, the Herodian enclosure (`inMountExclusion`),
  // the approaches and `keepClear` (CONSTITUTION.md Art. III §3; no planting by the Mikdash, Devarim 16:21).
  const gnarled1 = oliveGeometry(1);
  scatter('olives-near-gnarled', 20, [[gnarled1, 0], [simplifyGeometry(gnarled1, 0.95), 0.10], [oliveGeometry(0), 0.34], [farOliveGeometry(), 0.55]], 720, 145, 620,
    grove, olive, 0.25, detailNear, seatTree);
  const slopeAt = (x: number, z: number): [number, number] => {
    const e = 2.5;
    return [
      (terrainHeightAt(x + e, z) - terrainHeightAt(x - e, z)) / (2 * e),
      (terrainHeightAt(x, z + e) - terrainHeightAt(x, z - e)) / (2 * e),
    ];
  };
  const gradeAt = (x: number, z: number) => Math.hypot(...slopeAt(x, z));
  // Karst scarps stand only on steep ground (grade above 0.35, about 19 degrees): the Kidron's east ridge,
  // the Antonia scarp, the Gihon face, the Hinnom gorge and the Givati moat. The low cuesta's face
  // (+Z, foot at y = -0.5) turns downhill, and its rear slope (to z = -1.5) runs into the hill.
  const scarpSink = 0.2;
  const scarp = (o: THREE.Object3D, c: THREE.Color) => {
    const [hx, hz] = slopeAt(o.position.x, o.position.z);
    const g = Math.max(Math.hypot(hx, hz), 1e-6);
    // Wider than tall, like the sculpt.
    const sx = 0.85 + rand() * 0.5, sy = 0.65 + rand() * 0.4, sz = 0.85 + rand() * 0.4;
    o.scale.set(sx, sy, sz);
    const yaw = Math.atan2(-hx, -hz) + (rand() - 0.5) * 0.35;
    o.rotation.set(0, yaw, 0);
    // Step uphill. `scatter` checks the mount, approaches and `keepClear` again at the new position.
    o.position.x += (hx / g) * 0.4 * sz;
    o.position.z += (hz / g) * 0.4 * sz;
    // Local +Z (the face) points downhill along (fx, fz); +X runs along the contour.
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const ground = (along: number, across: number) => polarGridMinHeightFor(grade,
      o.position.x + fx * along + fz * across, o.position.z + fz * along - fx * across);
    // The scaled rear edge uphill, the centre and the face's foot along its width. Seat the foot below the
    // lowest of them, so the face never floats and the rear slope sinks into the hill.
    const foot = Math.min(
      ground(-1.5 * sz, 0), ground(0, 0),
      ground(1.3 * sz, 0), ground(1.3 * sz, -2.3 * sx), ground(1.3 * sz, 2.3 * sx),
    );
    o.position.y = foot + 0.5 * sy - scarpSink;
    c.setScalar(0.86 + rand() * 0.24);
  };
  karstScarps = scatter('karst-scarps', 20, [[scarpGeometry(1), 0], [scarpGeometry(0), 0.14], [scarpGeometry(-1), 0.55]], 380, 155, 950,
    (x, z) => (gradeAt(x, z) > 0.35 ? 0.9 : 0), scarp, scarpSink, detailOpaque, seatLowest);
  // Talus collects at the foot of moderate to steep slopes.
  const scree = (o: THREE.Object3D, c: THREE.Color) => {
    const s = 0.35 + Math.pow(rand(), 2) * 0.85;
    o.scale.set(s * (0.8 + rand() * 0.4), s * (0.7 + rand() * 0.5), s * (0.8 + rand() * 0.4));
    o.rotation.x = (rand() - 0.5) * 0.3;
    o.rotation.z = (rand() - 0.5) * 0.3;
    c.setScalar(0.88 + rand() * 0.22);
  };
  talusScree = scatter('talus-scree', 8, [[rockGeometry(1), 0], [rockGeometry(0), 0.10], [farRockGeometry(), 0.36]], 420, 150, 720,
    (x, z) => {
      const g = gradeAt(x, z);
      return g >= 0.16 && g <= 0.38 ? 0.85 : g > 0.1 && g < 0.5 ? 0.12 : 0;
    }, scree, 0.25, detailOpaque, seatLowest);
  // Low batha scrub and dry tussock grass on the near hills. Each fades to a speck once it is under a pixel.
  const [maquisLow, maquisHigh] = [MAQUIS_PALETTE.canopyLow, MAQUIS_PALETTE.canopyHigh];
  const scrub = (o: THREE.Object3D, c: THREE.Color) => {
    const s = 0.6 + rand() * 0.7;
    o.scale.set(s * (0.85 + rand() * 0.3), s * (0.8 + rand() * 0.4), s * (0.85 + rand() * 0.3));
    const k = 0.82 + rand() * 0.34;
    c.setRGB(k * (0.94 + rand() * 0.12), k, k * (0.9 + rand() * 0.14));
  };
  maquisScrub = scatter('maquis-scrub', 8, [
    [shrubGeometry(1, maquisLow, maquisHigh), 0], [shrubGeometry(0, maquisLow, maquisHigh), 0.045], [speckGeometry(maquisLow, maquisHigh, 1), 0.4],
  ], 1050, 148, 420,
  (x, z) => (gradeAt(x, z) > 0.45 ? 0.05 : 0.2 + 0.7 * THREE.MathUtils.smoothstep(fbm(x * 0.021 + 17, z * 0.021 - 3, 3), 0.1, 0.45)),
  scrub, 0.08, detailNear, seatLowest);
  const [grassLow, grassHigh] = [TUSSOCK_PALETTE.canopyLow, TUSSOCK_PALETTE.canopyHigh];
  const tussock = (o: THREE.Object3D, c: THREE.Color) => {
    const s = 0.7 + rand() * 0.6;
    o.scale.set(s * (0.85 + rand() * 0.3), s * (0.75 + rand() * 0.5), s * (0.85 + rand() * 0.3));
    c.setScalar(0.85 + rand() * 0.3);
  };
  terraceGrass = scatter('terrace-grass', 8, [
    [tussockGeometry(3, grassLow, grassHigh), 0], [tussockGeometry(2, grassLow, grassHigh), 0.035], [speckGeometry(grassLow, grassHigh, 1), 0.35],
  ], 950, 148, 380,
  (x, z) => (x >= -242.5 && x <= -233.5 && z >= -195 && z <= 80 ? 0
    : gradeAt(x, z) > 0.3 ? 0.04 : 0.25 + 0.65 * THREE.MathUtils.smoothstep(fbm(x * 0.017 - 29, z * 0.017 + 11, 3), 0.05, 0.4)),
  tussock, 0.04, detailNear, seatLowest);

  // Phase 3 Judean Date Palm oases strictly outside ancient Jerusalem walls (Bava Kamma 82b): Ein Rogel & Lower Kidron east terraces.
  {
    const pts: [number, number][] = [];
    for (const [cx, cz, rad, n] of [[-32, 932, 16, 7], [10, 922, 15, 6], [-60, 978, 15, 6], [116, 952, 16, 6], [184, 835, 18, 6], [202, 700, 16, 6]] as const) {
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + cx * 0.1, r = rad * Math.sqrt((i + 0.5) / n), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        if (!blocked(x, z) && gradeAt(x, z) <= 0.30) pts.push([x, z]);
      }
    }
    let idx = 0;
    scatter('date-palms-oasis', 10, [[datePalmGeometry(1), 0], [datePalmGeometry(0), 0.45]], pts.length, 500, 1150, () => 1, (o, c) => {
      const h = hash2(o.position.x, o.position.z), sy = 0.86 + h * 0.28, k = 0.88 + h * 0.22;
      o.scale.set(sy, sy, sy);
      c.setRGB(k * 0.98, k, k * 0.95);
    }, 0.28, detailNear, seatTree, () => pts[idx++] ?? null);
  }

  treelessListeners.add(onTreeless);

  const setMountMode = (mode: MountTerrainMode) => {
    mountMode = mode;
    const showSquare = mode === 'square';
    for (const mesh of platform) mesh.visible = showSquare;
    westBridge.visible = showSquare && westBridgeWanted;
    herodClear.value = mode === 'herodian' ? 1 : 0;
    // Today's eastern wall sits inside the opening in the terrain grid.
    // Complete its inner ring only when no historical retaining platform covers it.
    const needHill = mode === 'none';
    if (needHill && !underlyingHill) {
      const disk = own(new THREE.CircleGeometry(inner, around).rotateX(-Math.PI / 2));
      const vertices = disk.getAttribute('position');
      for (let i = 0; i < vertices.count; i++) {
        vertices.setY(i, terrainHeightAt(vertices.getX(i), vertices.getZ(i)));
      }
      disk.computeVertexNormals();
      underlyingHill = new THREE.Mesh(disk, ground.material);
      underlyingHill.receiveShadow = true;
      group.add(underlyingHill);
    }
    if (underlyingHill) underlyingHill.visible = needHill;
  };

  return {
    group,
    openingMeshes: [ground, riserMesh, terrace],
    heightAt(x, z) {
      const road = grade?.nearest(x, z, 4.7);
      let h = grade && road ? road.height + grade.deck : gradedHeight(x, z);
      if (rishonMoatCarve) h -= rishonMoatCarveDelta(x, z);
      if (earlierBasin.visible) h = Math.max(h, earlyBasinHeight(x, z));
      return h;
    },
    aerialUniforms,
    clearUniforms: { herodClear, modernUrban, broadWallClear },
    setBroadWallClear(active) {
      broadWallClear.value = active ? 1 : 0;
    },
    setRishonMoatCarve,
    setTunnelOpenings(active, era) {
      earlierBasin.visible = active && (era === 'bayis_rishon' || era === 'bayis_sheni_ezra');
      if (openings === active) return;
      openings = active;
      syncGroundPatchTris();
      if (lastGroundLevels) compactGround(lastGroundLevels);
    },
    setNearGroundCoverVisible(visible, rocks = visible) {
      if (maquisScrub) maquisScrub.visible = visible;
      if (terraceGrass) terraceGrass.visible = visible;
      if (karstScarps) karstScarps.visible = rocks;
      if (talusScree) talusScree.visible = rocks;
    },
    setMountMode,
    setPlatformVisible(visible) {
      setMountMode(visible ? 'square' : 'none');
    },
    setWestBridgeVisible(visible) {
      westBridgeWanted = visible;
      westBridge.visible = mountMode === 'square' && visible;
    },
    setCoarse(coarse) {
      drawnGroundStride = coarse ? 2 : 1;
      if (coarseGround === coarse) return;
      coarseGround = coarse;
      syncGroundPatchTris();
      if (lastGroundLevels) compactGround(lastGroundLevels);
      onTreeless();
    },
    setModernAerial(near, wide, enabled) {
      aerialUniforms.uAerialNear.value = near ?? dummyAerialTex;
      aerialUniforms.uAerialWide.value = wide ?? dummyAerialTex;
      const active = enabled && near !== null && wide !== null;
      setGrade(enabled ? modernPerimeter(active) : undefined);
      aerialUniforms.uAerialBlend.value = active ? 1 : 0;
      modernUrban.value = active ? 1 : 0;
    },
    dispose() {
      treelessListeners.delete(onTreeless);
      group.removeFromParent();
      for (const item of owned) item.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Light shafts
// ---------------------------------------------------------------------------

export interface WindowBeamOptions {
  /** Centre of the window opening, in world metres. */
  position: THREE.Vector3Like;
  /** Horizontal direction from the window into the room. */
  inward: THREE.Vector3Like;
  /** Opening size in metres. Default 1.4 × 3.8, the Heichal clerestory. */
  width?: number;
  height?: number;
  /** Length of the visible shaft in metres. Default 17. */
  length?: number;
  /** Default 0.32. */
  strength?: number;
}

export interface SunbeamHandle {
  readonly object: THREE.Mesh;
  remove(): void;
}

interface Beam {
  mesh: THREE.Mesh<THREE.BufferGeometry, ReturnType<typeof createVolumetricSunbeamMaterial>>;
  strength: number;
  aim(sun: THREE.Vector3): number;
}

const USE_AGX = typeof location === 'undefined' || new URLSearchParams(location.search).get('tm') !== 'aces';
/** The look darkens the middle tones, so AgX asks for a little more light than ACES. */
const AGX_EXPOSURE_SCALE = 1.16;

/**
 * A share from the address, for comparisons, as in webgpuRuntime.ts: `?rcas=0..1` sets the sharpness and `?bounce=0..1`
 * scales the light from the paving.
 */
function shareParam(name: string, fallback: number): number {
  const raw = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get(name);
  const value = raw ? Number(raw) : NaN;
  return Number.isFinite(value) ? THREE.MathUtils.clamp(value, 0, 1) : fallback;
}

/** How a quality tier turns light into a picture. */
export interface ToneProfile {
  mapping: THREE.ToneMapping;
  /** Share of the exposure of the preset. */
  exposure: number;
  /** Share of the light from the sky and from the hemisphere light, out of doors. */
  ambient: number;
}

/**
 * From 'medium' up, bloom, contact shade and the filmic grade shape the picture after AgX. 'low' and 'ultra_low' draw
 * straight to the canvas and have none of these, and AgX alone left them grey: the brightest marble at noon reached 67 %
 * of white. ACES has the contrast built in, for the same work per pixel. The shade that these tiers do not draw is
 * partly made up for by a little less light from the sky, so that sunlit and shaded walls stand apart. At night the sky
 * is all the light there is, so it keeps its strength.
 * `night` is 0 by day and 1 under the stars. `?tm=aces` asks for ACES on every tier.
 */
export function toneProfileFor(preset: QualityPreset, night = 0, agx = USE_AGX): ToneProfile {
  if (!isFastPreset(preset)) {
    return agx
      ? { mapping: THREE.AgXToneMapping, exposure: AGX_EXPOSURE_SCALE, ambient: 1 }
      : { mapping: THREE.ACESFilmicToneMapping, exposure: 1, ambient: 1 };
  }
  const dark = THREE.MathUtils.clamp(night, 0, 1);
  return { mapping: THREE.ACESFilmicToneMapping, exposure: lerp(0.9, 1.7, dark), ambient: lerp(0.8, 1, dark) };
}

/** The curve to give to the renderer. The fast tiers take ACES with `ACES_LOOK`; a desktop with `?tm=aces` takes it plain. */
export const rendererCurveFor = (preset: QualityPreset, agx = USE_AGX): THREE.ToneMapping =>
  isFastPreset(preset) ? THREE.CustomToneMapping : toneProfileFor(preset, 0, agx).mapping;

/**
 * How much of the haze and of the valley mist a view keeps, 1 = all. From the air, by day, the whole city and the hills
 * lie one to three kilometres off, and the haze that gives depth from the courts turned them into one grey field. So it
 * thins as the eye rises above the walls (25 m to 90 m) and as the sun climbs (16° to 34°). Low light keeps all of it:
 * early morning, golden hour, moonlight.
 */
export function aerialHaze(eyeY: number, sunHeight: number, moon: number): { fog: number; mist: number } {
  const clear = THREE.MathUtils.smoothstep(eyeY, 25, 90)
    * THREE.MathUtils.smoothstep(sunHeight, 0.276, 0.559) * (1 - THREE.MathUtils.clamp(moon, 0, 1));
  return { fog: 1 - 0.36 * clear, mist: 1 - 0.6 * clear };
}
const HERODIAN_SHADOW_MIN = new THREE.Vector3(-186, -36, -254);
const HERODIAN_SHADOW_MAX = new THREE.Vector3(152, 109 * AMAH + 1, 264);
const DOWN = new THREE.Vector3(0, -1, 0);
const UP = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------------------
// Contact shade
// ---------------------------------------------------------------------------

/** Where contact shade is worked out: the mount (including Herod's expanded enclosure) up to the roof of the House. */
const CONTACT_BOX = new THREE.Box3(
  new THREE.Vector3(-190, APPROACH_LEVEL - 42, -260),
  new THREE.Vector3(155, 112 * AMAH, 270));
/**
 * Ground-truth ambient occlusion, fitted to this scene:
 *  - It reads the depth that the scene pass already drew and resolved, and rebuilds the normals from that depth, as the
 *    WebGPU back end does. So it costs no second draw of the scene (62 calls and 586,000 triangles in the overview).
 *  - Fire, smoke, water, light shafts and the sky write no depth, so they cast none.
 *  - Surfaces outside CONTACT_BOX, or beyond the reach of CONTACT_REACH, get none.
 *  - The shade dims sky light, not the sun or a flame, so bright pixels keep more of their light.
 *  - The noise is seeded, so the same moment always gives the same picture.
 */
/**
 * The texture that holds the picture so far, in linear HDR. The scene pass points it at its MSAA target, and each
 * later pass that draws a new picture points it at its own output. So only the scene draw uses MSAA and a depth
 * buffer, and the passes after it read and write single-sample targets.
 */
interface PostChain {
  color: THREE.Texture | null;
}

/** Keep the last scene depth separate from both alternating composer attachments.
 * Only the main camera draw can consume it, never a probe, shadow or headset render. */
class ParticleRenderPass extends RenderPass {
  private particleDepthTarget: THREE.WebGLRenderTarget | null = null;
  /**
   * The scene is drawn here, with MSAA, and resolved once. The composer's own targets are single-sample and have no
   * depth, so no pass after this one pays for a multisampled draw and a resolve blit.
   */
  readonly sceneTarget: THREE.WebGLRenderTarget;
  private readonly format: ComposerFormat;
  private readonly chain: PostChain;
  /** Exact capture: resolve the depth every frame, so a soft particle never waits a frame for it. */
  exact = false;
  /** The contact shade and the sun shafts read the depth of this same picture, so resolve it in every frame. */
  shareDepth = false;
  /** A soft particle was in the last picture, so this frame resolves the MSAA depth for the copy. */
  private depthResolveWanted = true;
  private readonly lastEye = new THREE.Vector3();
  private readonly lastRotation = new THREE.Quaternion();
  private readonly lastProjection = new THREE.Matrix4();
  private valid = false;
  /** Meshes whose material reads the shared depth. Usually a handful, so the test of each frame is cheap. */
  private readonly readers = new Set<THREE.Mesh>();
  private readersDirty = true;
  private readonly frustum = new THREE.Frustum();
  private readonly viewProjection = new THREE.Matrix4();
  private readonly reach = new THREE.Sphere();
  /** False in a closed Heichal or Devir. The ball around the courtyard shafts or the Altar smoke reaches in there. */
  outdoors = true;

  constructor(
    scene: THREE.Scene, camera: THREE.PerspectiveCamera, chain: PostChain,
    format: ComposerFormat,
  ) {
    super(scene, camera);
    this.chain = chain;
    this.format = format;
    this.sceneTarget = new THREE.WebGLRenderTarget(16, 16, {
      type: format.type,
      samples: format.samples,
      depthTexture: new THREE.DepthTexture(16, 16, THREE.UnsignedIntType),
      // Nothing draws into this target again after the scene in the same frame, so the multisampled depth need not
      // be written back to memory after the resolve (a saving on tiled mobile GPUs).
      storeMultisampledDepthBuffer: false,
    });
    this.sceneTarget.texture.name = 'scene-msaa';
  }

  /** Depth of the picture just drawn, single-sample. Valid after the pass while `shareDepth` is on. */
  get depthTexture(): THREE.DepthTexture { return this.sceneTarget.depthTexture!; }

  /** A cloned material has uniforms of its own, which no pass fills, so it does not count. */
  private static readsDepth(object: THREE.Object3D): object is THREE.Mesh {
    const { material } = object as THREE.Mesh;
    return !!material && !Array.isArray(material)
      && (material as THREE.ShaderMaterial).uniforms?.uDepthReady === SHARED_PARTICLE_DEPTH.uDepthReady;
  }

  trackObject(object: THREE.Object3D): void {
    if (ParticleRenderPass.readsDepth(object)) this.readers.add(object);
  }

  untrackObject(root: THREE.Object3D): void {
    if (this.readers.size) root.traverse((object) => { this.readers.delete(object as THREE.Mesh); });
  }

  /** Whether the picture just drawn holds a soft particle. Runs after the draw, when each LOD has chosen its level. */
  private depthWanted(): boolean {
    if (this.readersDirty) {
      this.scene.traverse((object) => { this.trackObject(object); });
      this.readersDirty = false;
    }
    if (this.readers.size === 0) return false;
    const { camera, frustum } = this;
    frustum.setFromProjectionMatrix(
      this.viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    for (const mesh of this.readers) {
      if (!ParticleRenderPass.readsDepth(mesh) || !animationVisible(mesh, frustum)) continue;
      const ball = mesh.geometry.boundingSphere;
      // Larger than any room, so it stands outside of the walls that close this view.
      if (!this.outdoors && ball && this.reach.copy(ball).applyMatrix4(mesh.matrixWorld).radius > 40) continue;
      return true;
    }
    return false;
  }

  invalidate(): void {
    this.valid = false;
    SHARED_PARTICLE_DEPTH.uDepthReady.value = 0;
    SHARED_PARTICLE_DEPTH.uDepthTex.value = null;
  }

  override setSize(width: number, height: number): void {
    this.invalidate();
    SHARED_PARTICLE_DEPTH.uDepthInvSize.value.set(1 / Math.max(1, Math.floor(width)), 1 / Math.max(1, Math.floor(height)));
    // A very large picture takes fewer samples (see `sceneSamples`). A capture always takes them all.
    const samples = this.exact ? this.format.samples : this.format.samplesFor?.(width * height) ?? this.format.samples;
    if (samples !== this.sceneTarget.samples) {
      this.sceneTarget.samples = samples;
      this.sceneTarget.dispose();
    }
    this.sceneTarget.setSize(width, height);
    this.particleDepthTarget?.setSize(width, height);
  }

  override render(...args: Parameters<RenderPass['render']>): void {
    const [renderer, writeBuffer, , deltaTime, maskActive] = args;
    const read = this.sceneTarget;
    const { width, height } = read;
    const cam = this.camera;
    const depth = SHARED_PARTICLE_DEPTH;
    // Binding an uninitialized depth texture as a sampler can allocate it at its pre-resize size.
    depth.uDepthTex.value = this.valid ? this.particleDepthTarget!.depthTexture : null;
    depth.uDepthReady.value = Number(this.valid && this.lastEye.distanceToSquared(cam.position) < 1
      && this.lastRotation.angleTo(cam.quaternion) < 0.15 && this.lastProjection.equals(cam.projectionMatrix));
    // The MSAA resolve copies the depth only while a later pass or a soft particle reads it. Else it blits colour alone.
    const depthResolved = this.exact || this.shareDepth || this.depthResolveWanted || read.samples === 0;
    read.resolveDepthBuffer = depthResolved;
    try {
      super.render(renderer, writeBuffer, read, deltaTime, maskActive);
    } finally {
      depth.uDepthReady.value = 0;
    }
    this.chain.color = read.texture;
    // Without a soft particle in view nobody reads the copy. The first picture that has one again draws it with
    // hard contact, as after a camera cut, and never against an old depth.
    const wanted = this.depthWanted();
    this.depthResolveWanted = wanted;
    // A particle that has just come into view finds no resolved depth in this frame. The next frame resolves it.
    if (!wanted || !depthResolved) {
      this.invalidate();
      return;
    }
    const target = this.particleDepthTarget ??= new THREE.WebGLRenderTarget(width, height, {
      format: THREE.RedFormat, depthTexture: new THREE.DepthTexture(width, height, THREE.UnsignedIntType),
    });
    // RenderPass writes readBuffer. Copy before any post pass clears it. r187 blits
    // DEPTH_BUFFER_BIT between initialized, matching DEPTH_COMPONENT24 framebuffers.
    renderer.setRenderTarget(null);
    renderer.initRenderTarget(target);
    renderer.copyTextureToTexture(read.depthTexture!, target.depthTexture!);
    this.lastEye.copy(cam.position);
    this.lastRotation.copy(cam.quaternion);
    this.lastProjection.copy(cam.projectionMatrix);
    this.valid = true;
  }

  override dispose(): void {
    this.invalidate();
    this.particleDepthTarget?.dispose();
    this.particleDepthTarget = null;
    this.sceneTarget.depthTexture?.dispose();
    this.sceneTarget.dispose();
    this.chain.color = null;
    this.readers.clear();
    this.readersDirty = true;
  }
}

/**
 * Taps along each shaft at quarter size, against 20 at full size before. The shaft covers the same length with the same
 * exponential fall-off, and the sum is scaled back to the old total, so the light matches and the steps are shorter.
 */
const SHAFT_TAPS = 32;
const SHAFT_DECAY = Math.pow(0.91, 20 / SHAFT_TAPS);
const SHAFT_NORM = ((1 - Math.pow(0.91, 20)) / (1 - 0.91)) / ((1 - Math.pow(SHAFT_DECAY, SHAFT_TAPS)) / (1 - SHAFT_DECAY));
/** The brightest shaft the composite adds. The shaft target stores the light as a share of it. */
const SHAFT_MAX = 0.24;

/** Apply the same cutoff to the faded strength in both renderers. */
export function shouldRenderGodrays(strength: number): boolean {
  return strength > 0.002;
}

const shaftForward = new THREE.Vector3();
/**
 * How much of the sun shafts a view shows, 0..1: none under a low sun, none with the sun at the back, and less the
 * farther the sun lies outside of the picture. `at` receives the place of the sun on the screen (-1..1). Both back
 * ends use it. Without it the shafts lie over views away from the sun as a grey veil.
 */
export function shaftFade(camera: THREE.PerspectiveCamera, sun: THREE.Vector3, at: THREE.Vector3): number {
  const elevation = THREE.MathUtils.smoothstep(sun.y, 0.04, 0.22);
  if (elevation === 0) return 0;
  const facing = THREE.MathUtils.smoothstep(camera.getWorldDirection(shaftForward).dot(sun), 0.05, 0.35);
  if (facing === 0) return 0;
  at.copy(camera.position).addScaledVector(sun, 1000).project(camera);
  return elevation * facing * (1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(at.x), Math.abs(at.y)), 0.85, 2.4));
}

/**
 * Screen-space sun shafts from the depth of the scene pass. It is no longer a pass of its own over the full
 * picture: ContactShadePass calls `renderShafts` between its AO and its composite, and adds the result in that same
 * composite. Two small draws at a quarter of the size in each direction: a sky mask (each texel averages the depth
 * texels under it), then the radial blur of that mask, so each full-size pixel reads one filtered texel.
 */
class GodraysPass extends Pass {
  private readonly mat = new THREE.ShaderMaterial({
    name: 'volumetric-godrays',
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    uniforms: {
      tDepth: { value: null },
      tMask: { value: null },
      uMaskTexel: { value: new THREE.Vector2(1 / 160, 1 / 100) },
      uSunScreenUv: { value: new THREE.Vector2(0.5, 0.7) },
      uStrength: { value: 0.0 },
      uAspect: { value: 16 / 9 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D tDepth, tMask;
      uniform vec2 uSunScreenUv, uMaskTexel;
      uniform float uStrength, uAspect;
      float tbIgn(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      float tbSky(vec2 uv) { return smoothstep(0.9990, 0.9998, texture2D(tDepth, uv).r); }
      #ifdef TB_SKY_MASK
      void main() {
        // Four taps spread over the 4 x 4 depth texels under this texel.
        vec2 o = uMaskTexel * 0.25;
        float sky = tbSky(vUv + vec2(-o.x, -o.y)) + tbSky(vUv + vec2(o.x, -o.y))
          + tbSky(vUv + vec2(-o.x, o.y)) + tbSky(vUv + vec2(o.x, o.y));
        gl_FragColor = vec4(sky * 0.25, 0.0, 0.0, 1.0);
      }
      #else
      void main() {
        vec2 delta = (uSunScreenUv - vUv) * (0.72 / ${SHAFT_TAPS.toFixed(1)});
        float jitter = tbIgn(gl_FragCoord.xy);
        vec2 sUv = vUv + delta * jitter;
        float decay = 1.0;
        float shaft = 0.0;
        for (int i = 0; i < ${SHAFT_TAPS}; i++) {
          if (sUv.x >= 0.0 && sUv.x <= 1.0 && sUv.y >= 0.0 && sUv.y <= 1.0) {
            shaft += texture2D(tMask, sUv).r * decay;
          }
          sUv += delta;
          decay *= ${SHAFT_DECAY.toFixed(6)};
        }
        shaft *= ${SHAFT_NORM.toFixed(6)};
        float angFalloff = exp(-length((vUv - uSunScreenUv) * vec2(uAspect, 1.0)) * 2.1);
        float radial = min(shaft * (uStrength / 9.5) * angFalloff, ${SHAFT_MAX.toFixed(2)});
        gl_FragColor = vec4(radial * ${(1 / SHAFT_MAX).toFixed(6)}, 0.0, 0.0, 1.0);
      }
      #endif`,
  });
  private readonly maskMat: THREE.ShaderMaterial;
  private readonly quad = new FullScreenQuad(this.mat);
  private readonly maskQuad: FullScreenQuad;
  /** The sky mask: 0..1 per texel, so eight bits hold it. */
  private readonly maskTarget: THREE.WebGLRenderTarget;
  /** The shafts as a share of SHAFT_MAX. Half float where the chain is, so the faint ends of a shaft keep no steps. */
  private readonly shaftTarget: THREE.WebGLRenderTarget;
  private readonly sunDirWorld = new THREE.Vector3(1, 0.3, 0).normalize();
  private readonly sunColor = new THREE.Color(1.0, 0.9, 0.72);
  /** The colour of the shafts for the composite, set by `prepare`. */
  readonly shaftColor = new THREE.Color(1.0, 0.9, 0.72);
  private readonly tmpWorld = new THREE.Vector3();
  private baseStrength = 0.22;
  private readonly source: ParticleRenderPass;
  private readonly cam: THREE.PerspectiveCamera;

  constructor(source: ParticleRenderPass, camera: THREE.PerspectiveCamera, type: THREE.TextureDataType) {
    super();
    this.source = source;
    this.cam = camera;
    this.needsSwap = false;
    this.maskMat = this.mat.clone();
    this.maskMat.name = 'volumetric-godrays-mask';
    this.maskMat.defines = { TB_SKY_MASK: '' };
    this.maskQuad = new FullScreenQuad(this.maskMat);
    const shared = { format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.maskTarget = new THREE.WebGLRenderTarget(16, 16, { ...shared, type: THREE.UnsignedByteType });
    this.shaftTarget = new THREE.WebGLRenderTarget(16, 16, { ...shared, type });
  }

  setSun(dir: THREE.Vector3, color: THREE.Color, strength = 0.22): void {
    this.sunDirWorld.copy(dir).normalize();
    this.sunColor.copy(color);
    this.baseStrength = strength;
  }

  /**
   * Work out the strength for this view and leave the shafts out where they would add nothing. Call it before the
   * composer runs: ContactShadePass draws and adds them only while this is enabled.
   */
  prepare(possible: boolean): void {
    this.enabled = possible && shouldRenderGodrays(this.updateStrength());
  }

  private updateStrength(): number {
    const fade = shaftFade(this.cam, this.sunDirWorld, this.tmpWorld);
    if (fade === 0) return 0;
    (this.mat.uniforms.uSunScreenUv!.value as THREE.Vector2).set(this.tmpWorld.x * 0.5 + 0.5, this.tmpWorld.y * 0.5 + 0.5);
    this.shaftColor.copy(this.sunColor);
    this.mat.uniforms.uAspect!.value = this.cam.aspect;
    const strength = this.baseStrength * fade;
    this.mat.uniforms.uStrength!.value = strength;
    return strength;
  }

  override setSize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width / 4));
    const h = Math.max(1, Math.floor(height / 4));
    this.maskTarget.setSize(w, h);
    this.shaftTarget.setSize(w, h);
    (this.maskMat.uniforms.uMaskTexel!.value as THREE.Vector2).set(1 / w, 1 / h);
  }

  /** Draw the shafts of this frame from the scene depth. Returns the texture that the composite adds. */
  renderShafts(renderer: THREE.WebGLRenderer): THREE.Texture {
    this.maskMat.uniforms.tDepth!.value = this.source.depthTexture;
    renderer.setRenderTarget(this.maskTarget);
    this.maskQuad.render(renderer);
    this.mat.uniforms.tMask!.value = this.maskTarget.texture;
    renderer.setRenderTarget(this.shaftTarget);
    this.quad.render(renderer);
    return this.shaftTarget.texture;
  }

  /** Not a pass of the composer any more: `renderShafts` runs inside ContactShadePass. */
  override render(): void {}

  override dispose(): void {
    this.quad.dispose();
    this.maskQuad.dispose();
    this.mat.dispose();
    this.maskMat.dispose();
    this.maskTarget.dispose();
    this.shaftTarget.dispose();
  }
}


export interface BloomControl {
  enabled: boolean;
  strength: number;
  radius: number;
  threshold: number;
  setSize(width: number, height: number): void;
  dispose(): void;
}

/**
 * Self-contained Karis-weighted 13-tap dual-filter bloom (Jimenez/CoD:AW downsample + fused 3x3 tent upsample).
 * Suppresses sub-pixel gold specular fireflies in the Heichal/Devir and reduces pass count & bandwidth vs
 * separable Gaussian UnrealBloomPass. Leaves its glow in `up[0]` for FilmicGradePass to add.
 */
class ChainBloomPass extends Pass implements BloomControl {
  private readonly chain: PostChain;
  private readonly bloomQuad = new FullScreenQuad();
  private readonly down: THREE.WebGLRenderTarget[] = [];
  private readonly up: THREE.WebGLRenderTarget[] = [];
  private readonly downMat: THREE.ShaderMaterial;
  private readonly upMat: THREE.ShaderMaterial;
  strength: number;
  radius: number;
  threshold: number;
  smoothWidth = 0.9;

  constructor(
    chain: PostChain, type: THREE.TextureDataType, strength: number, radius: number, threshold: number,
  ) {
    super();
    this.chain = chain;
    this.strength = strength;
    this.radius = radius;
    this.threshold = threshold;
    this.needsSwap = false;
    const targetOpts = {
      type,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    };
    for (let i = 0; i < 5; i++) this.down.push(new THREE.WebGLRenderTarget(16, 16, targetOpts));
    for (let i = 0; i < 4; i++) this.up.push(new THREE.WebGLRenderTarget(16, 16, targetOpts));
    this.downMat = new THREE.ShaderMaterial({
      name: 'karis-bloom-down',
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      uniforms: {
        uSrc: { value: null },
        uTexel: { value: new THREE.Vector2(1 / 16, 1 / 16) },
        uFirst: { value: 1 },
        uThreshold: { value: threshold },
        uSmoothWidth: { value: this.smoothWidth },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D uSrc;
        uniform vec2 uTexel;
        uniform float uFirst, uThreshold, uSmoothWidth;
        float tbLuma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
        vec3 S(vec2 uv) { return clamp(texture2D(uSrc, uv).rgb, vec3(0.0), vec3(64.0)); }
        void main() {
          vec3 a = S(vUv + uTexel * vec2(-2.0,  2.0));
          vec3 b = S(vUv + uTexel * vec2( 0.0,  2.0));
          vec3 c = S(vUv + uTexel * vec2( 2.0,  2.0));
          vec3 d = S(vUv + uTexel * vec2(-2.0,  0.0));
          vec3 e = S(vUv);
          vec3 f = S(vUv + uTexel * vec2( 2.0,  0.0));
          vec3 g = S(vUv + uTexel * vec2(-2.0, -2.0));
          vec3 h = S(vUv + uTexel * vec2( 0.0, -2.0));
          vec3 i = S(vUv + uTexel * vec2( 2.0, -2.0));
          vec3 j = S(vUv + uTexel * vec2(-1.0,  1.0));
          vec3 k = S(vUv + uTexel * vec2( 1.0,  1.0));
          vec3 l = S(vUv + uTexel * vec2(-1.0, -1.0));
          vec3 m = S(vUv + uTexel * vec2( 1.0, -1.0));
          vec3 r;
          if (uFirst > 0.5) {
            vec3 g0 = (j + k + l + m) * 0.25;
            vec3 g1 = (a + b + d + e) * 0.25;
            vec3 g2 = (b + c + e + f) * 0.25;
            vec3 g3 = (d + e + g + h) * 0.25;
            vec3 g4 = (e + f + h + i) * 0.25;
            float w0 = 0.5 / (1.0 + tbLuma(g0));
            float w1 = 0.125 / (1.0 + tbLuma(g1));
            float w2 = 0.125 / (1.0 + tbLuma(g2));
            float w3 = 0.125 / (1.0 + tbLuma(g3));
            float w4 = 0.125 / (1.0 + tbLuma(g4));
            r = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
            float br = tbLuma(r);
            r *= smoothstep(uThreshold, uThreshold + max(uSmoothWidth, 1e-4), br);
          } else {
            r = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
          }
          gl_FragColor = vec4(max(r, vec3(0.0)), 1.0);
        }`,
    });
    this.upMat = new THREE.ShaderMaterial({
      name: 'karis-bloom-up',
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      uniforms: {
        tBase: { value: null },
        tLow: { value: null },
        uTexel: { value: new THREE.Vector2(1 / 16, 1 / 16) },
        uRadiusScale: { value: 1 },
        uBaseWeight: { value: 0.28 },
        uUpWeight: { value: 0.72 },
        uFinalGain: { value: 1 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D tBase, tLow;
        uniform vec2 uTexel;
        uniform float uRadiusScale, uBaseWeight, uUpWeight, uFinalGain;
        void main() {
          vec2 t = uTexel * uRadiusScale;
          vec3 tent = texture2D(tLow, vUv).rgb * 4.0;
          tent += (texture2D(tLow, vUv + vec2(t.x, 0.0)).rgb
                 + texture2D(tLow, vUv - vec2(t.x, 0.0)).rgb
                 + texture2D(tLow, vUv + vec2(0.0, t.y)).rgb
                 + texture2D(tLow, vUv - vec2(0.0, t.y)).rgb) * 2.0;
          tent += texture2D(tLow, vUv + t).rgb
                + texture2D(tLow, vUv - t).rgb
                + texture2D(tLow, vUv + vec2(t.x, -t.y)).rgb
                + texture2D(tLow, vUv + vec2(-t.x, t.y)).rgb;
          tent *= 0.0625;
          vec3 base = texture2D(tBase, vUv).rgb;
          gl_FragColor = vec4(max(base * uBaseWeight + tent * uUpWeight, vec3(0.0)) * uFinalGain, 1.0);
        }`,
    });
  }

  /** The glow of the last frame that this pass drew, for FilmicGradePass to add. */
  get glow(): THREE.Texture {
    return this.up[0]!.texture;
  }

  override setSize(width: number, height: number): void {
    let w = Math.max(1, Math.floor(width / 2));
    let h = Math.max(1, Math.floor(height / 2));
    for (let i = 0; i < this.down.length; i++) {
      this.down[i]!.setSize(w, h);
      if (i < this.up.length) this.up[i]!.setSize(w, h);
      w = Math.max(1, Math.floor(w / 2));
      h = Math.max(1, Math.floor(h / 2));
    }
  }

  override render(renderer: THREE.WebGLRenderer): void {
    const source = this.chain.color;
    if (!source) return;
    const prevTarget = renderer.getRenderTarget();
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    const quad = this.bloomQuad;
    try {
      // 1. 5-level Karis-weighted Jimenez 13-tap downsample pyramid (starts at half-res).
      const srcImg = source.image as { width?: number; height?: number } | undefined;
      let srcTex: THREE.Texture = source;
      let srcW = Math.max(1, srcImg?.width || this.down[0]!.width * 2);
      let srcH = Math.max(1, srcImg?.height || this.down[0]!.height * 2);
      quad.material = this.downMat;
      this.downMat.uniforms.uThreshold!.value = this.threshold;
      this.downMat.uniforms.uSmoothWidth!.value = this.smoothWidth;
      for (let i = 0; i < this.down.length; i++) {
        const dst = this.down[i]!;
        this.downMat.uniforms.uSrc!.value = srcTex;
        (this.downMat.uniforms.uTexel!.value as THREE.Vector2).set(1 / srcW, 1 / srcH);
        this.downMat.uniforms.uFirst!.value = i === 0 ? 1 : 0;
        renderer.setRenderTarget(dst);
        quad.render(renderer);
        srcTex = dst.texture;
        srcW = dst.width;
        srcH = dst.height;
      }
      // 2. Fused 3x3 tent upsample + combine back to half-res `up[0]`.
      const rClamped = THREE.MathUtils.clamp(this.radius, 0, 1);
      quad.material = this.upMat;
      this.upMat.uniforms.uRadiusScale!.value = 0.65 + 0.70 * rClamped;
      this.upMat.uniforms.uBaseWeight!.value = 0.28;
      this.upMat.uniforms.uUpWeight!.value = 0.55 + 0.37 * rClamped;
      for (let i = this.up.length - 1; i >= 0; i--) {
        const base = this.down[i]!;
        const low = i === this.up.length - 1 ? this.down[i + 1]! : this.up[i + 1]!;
        this.upMat.uniforms.tBase!.value = base.texture;
        this.upMat.uniforms.tLow!.value = low.texture;
        (this.upMat.uniforms.uTexel!.value as THREE.Vector2).set(1 / low.width, 1 / low.height);
        this.upMat.uniforms.uFinalGain!.value = i === 0 ? this.strength * 0.58 : 1;
        renderer.setRenderTarget(this.up[i]!);
        quad.render(renderer);
      }
    } finally {
      renderer.setRenderTarget(prevTarget);
      renderer.autoClear = prevAutoClear;
    }
  }

  override dispose(): void {
    for (const rt of this.down) rt.dispose();
    for (const rt of this.up) rt.dispose();
    this.downMat.dispose();
    this.upMat.dispose();
    this.bloomQuad.dispose();
  }
}

/** The line of three's OutputShader that reads the picture. FilmicGradePass puts its own steps in its place. */
const OUTPUT_READ = 'gl_FragColor = texture2D( tDiffuse, vUv );';

/** The start of the last step of three's FXAAShader, and the read of the smoothed pixel that ends it. */
const FXAA_APPLY = 'vec4 ApplyFXAA( sampler2D tex2D, vec2 texSize, vec2 uv ) {';
const FXAA_READ = 'return Sample( tex2D, uv );';

/**
 * FXAA that also sharpens the smoothed picture and adds the grain of the screen, in the same draw. On WebGPU the
 * sharpening reads a target that holds the smoothed picture. Here there is none: FXAA smooths a pixel by moving its read
 * a part of a texel over the edge, so the four reads around it move by as much. Those four are not smoothed themselves and
 * have too much contrast, so the sharpening weakens by the distance of the move. On pictures of the Mikdash its strength is
 * then within 4 % of a pass of its own.
 */
export function finishFragment(fxaa: string): string {
  if (fxaa.split(FXAA_APPLY).length !== 2 || fxaa.split(FXAA_READ).length !== 2) {
    throw new Error('FilmicGradePass: the FXAAShader of this three.js version has changed');
  }
  return fxaa.replace(FXAA_APPLY, /* glsl */ `uniform float uSharpenPeak;
		${GLSL_SHARPEN}
		vec4 tbFinish( sampler2D picture, vec2 texel, vec2 at ) {
			vec3 e = Sample( picture, at ).rgb;
			if ( uSharpenPeak > 0.0 ) {
				vec3 b = Sample( picture, at - vec2( 0.0, texel.y ) ).rgb;
				vec3 d = Sample( picture, at - vec2( texel.x, 0.0 ) ).rgb;
				vec3 f = Sample( picture, at + vec2( texel.x, 0.0 ) ).rgb;
				vec3 h = Sample( picture, at + vec2( 0.0, texel.y ) ).rgb;
				e = tbSharpen( e, b, d, f, h, uSharpenPeak * max( 1.0 - length( ( at - vUv ) / texel ), 0.0 ) );
			}
			return vec4( e + tbScreenGrain(), 1.0 );
		}
		${FXAA_APPLY}`).replace(FXAA_READ, 'return tbFinish( tex2D, texSize, uv );');
}

/**
 * The last two draws of the chain, where there were five (bloom blend, filmic grade, output, FXAA from a half-float
 * target, sharpening). The first adds the glow, grades (micro-contrast pivot around middle grey 0.18, cool shade, optical
 * vignette), then runs three's own exposure, tone mapping (AgX by default, ACES with ?tm=aces) and sRGB encoding from
 * OutputPass. The second is FXAA with the sharpening and the grain (see `finishFragment`), and draws to the canvas.
 * Disabled with the composer on low/ultra_low and in VR.
 */
class FilmicGradePass extends OutputPass {
  private readonly chain: PostChain;
  private readonly bloomPass: ChainBloomPass;
  /** Stands in for the read buffer of OutputPass, which reads only its texture. */
  private readonly source = { texture: null as THREE.Texture | null };
  /**
   * The graded, tone-mapped sRGB picture, for FXAA. Ten bits per colour in the same four bytes per pixel: eight bits would
   * cut the slow gradients of the sky into steps before the grain can hide them, and the sharpening would raise the steps.
   * WebGL2 draws to and filters RGB10_A2 on every device. Three.js has no number for this type, so it takes the name.
   */
  private readonly ldrTarget = new THREE.WebGLRenderTarget(16, 16, {
    internalFormat: 'RGB10_A2', type: 'UNSIGNED_INT_2_10_10_10_REV' as unknown as THREE.TextureDataType, depthBuffer: false,
  });
  readonly fxaa = new FXAAPass();
  /** Sharpness of the finished picture, 0..1. As on WebGPU, a hot device without bloom gets the grain only. */
  sharpness: number = SHARPNESS;

  /** `lowRange`: the chain is 8-bit, so clamp where its targets clamped, to keep the picture of that path. */
  constructor(chain: PostChain, bloom: ChainBloomPass, lowRange: boolean) {
    super();
    this.chain = chain;
    this.bloomPass = bloom;
    this.ldrTarget.texture.name = 'filmic-ldr';
    const fragment = this.material.fragmentShader;
    if (!fragment.includes(OUTPUT_READ) || !fragment.includes('uniform sampler2D tDiffuse;')) {
      throw new Error('FilmicGradePass: the OutputShader of this three.js version has changed');
    }
    Object.assign(this.uniforms, {
      tBloom: { value: null },
      uBloomOn: { value: 0 },
      uLowRange: { value: lowRange ? 1 : 0 },
      uVignette: { value: 0.11 },
      uContrast: { value: 1.04 },
    });
    this.material.fragmentShader = fragment
      .replace('uniform sampler2D tDiffuse;', /* glsl */ `uniform sampler2D tDiffuse;
		uniform sampler2D tBloom;
		uniform float uBloomOn, uLowRange, uVignette, uContrast;`)
      .replace(OUTPUT_READ, /* glsl */ `vec4 tbBase = texture2D( tDiffuse, vUv );
			vec3 tbCol = tbBase.rgb;
			// The glow. UnrealBloomPass added it with blendFunc( ONE, ONE ); an 8-bit chain clamped the sum.
			if ( uBloomOn > 0.5 ) {
				tbCol += texture2D( tBloom, vUv ).rgb;
				if ( uLowRange > 0.5 ) tbCol = min( tbCol, vec3( 1.0 ) );
			}
			// Gentle filmic micro-contrast pivot around middle grey (0.18) with a cool toe in the shade.
			tbCol = max( tbCol, vec3( 0.0 ) );
			vec3 tbLifted = pow( max( tbCol / 0.18, vec3( 1e-5 ) ), vec3( uContrast ) ) * 0.18;
			tbCol = mix( tbCol, tbLifted, 0.45 );
			float tbLuma = dot( tbCol, vec3( 0.2126, 0.7152, 0.0722 ) );
			float tbShadowW = 1.0 - smoothstep( 0.02, 0.42, tbLuma );
			tbCol *= mix( vec3( 1.0 ), vec3( 0.76, 0.98, 1.30 ), tbShadowW * 0.75 );
			vec2 tbEdge = ( vUv - 0.5 ) * 2.0;
			tbCol *= 1.0 - uVignette * smoothstep( 0.45, 1.48, dot( tbEdge, tbEdge ) );
			if ( uLowRange > 0.5 ) tbCol = min( tbCol, vec3( 1.0 ) );
			gl_FragColor = vec4( tbCol, tbBase.a );`);
    this.fxaa.uniforms.uSharpenPeak = { value: 0 };
    this.fxaa.material.name = 'fxaa-finish';
    this.fxaa.material.fragmentShader = finishFragment(this.fxaa.material.fragmentShader);
  }

  override setSize(width: number, height: number): void {
    this.ldrTarget.setSize(width, height);
    // EffectComposer supplies physical pixel dimensions.
    this.fxaa.setSize(width, height);
  }

  override render(
    renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget,
    deltaTime: number, maskActive: boolean,
  ): void {
    const bloomOn = this.bloomPass.enabled;
    this.uniforms.uBloomOn!.value = bloomOn ? 1 : 0;
    this.uniforms.tBloom!.value = bloomOn ? this.bloomPass.glow : null;
    this.source.texture = this.chain.color ?? readBuffer.texture;
    const toScreen = this.renderToScreen;
    this.renderToScreen = false;
    try {
      super.render(renderer, this.ldrTarget, this.source as unknown as THREE.WebGLRenderTarget, deltaTime, maskActive);
    } finally {
      this.renderToScreen = toScreen;
    }
    // Filter contrast after tone mapping.
    this.fxaa.uniforms.uSharpenPeak!.value = bloomOn ? sharpenPeak(this.sharpness) : 0;
    this.fxaa.renderToScreen = toScreen;
    this.fxaa.render(renderer, writeBuffer, this.ldrTarget, deltaTime, maskActive);
  }

  override dispose(): void {
    super.dispose();
    this.ldrTarget.dispose();
    this.fxaa.dispose();
  }
}

class ContactShadePass extends Pass {
  private readonly camera: THREE.PerspectiveCamera;
  /** The pass that drew the scene. Its resolved depth is the only input besides the picture itself. */
  private readonly source: ParticleRenderPass;
  private readonly aoRenderTarget: THREE.WebGLRenderTarget;
  private readonly shade = new THREE.ShaderMaterial({
    name: 'contact-shade',
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    uniforms: {
      tDiffuse: { value: null },
      tAo: { value: null },
      tDepth: { value: null },
      uAmount: { value: 1 },
      uSamples: { value: 12 },
      uFar: { value: CONTACT_REACH.fadeInside },
      uContactShadow: { value: 0.56 },
      uDaylight: { value: 1 },
      uSunViewDir: { value: new THREE.Vector3(0.6, 0.6, 0.5).normalize() },
      uProj: { value: new THREE.Matrix4() },
      uInvProj: { value: new THREE.Matrix4() },
      uCamWorld: { value: new THREE.Matrix4() },
      uClipMin: { value: CONTACT_BOX.min.clone() },
      uClipMax: { value: CONTACT_BOX.max.clone() },
      uTexel: { value: new THREE.Vector2(1 / 640, 1 / 400) },
      tShafts: { value: null },
      uShaftOn: { value: 0 },
      uShaftColor: { value: new THREE.Color(1.0, 0.9, 0.72) },
      uAoDepthScale: { value: 256.0 },
      uCamPos: { value: new THREE.Vector3() },
      uAirLightGain: { value: 0.0 },
      uBounceGain: { value: 0.0 },
      uFirePos: SHARED_FIRE_LIGHTS.uPos,
      uFireCol: SHARED_FIRE_LIGHTS.uCol,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D tDiffuse, tAo, tDepth, tShafts;
      uniform float uAmount, uSamples, uFar, uContactShadow, uDaylight, uShaftOn, uAoDepthScale, uAirLightGain, uBounceGain;
      uniform vec3 uSunViewDir, uClipMin, uClipMax, uShaftColor, uCamPos;
      uniform vec3 uFirePos[3], uFireCol[3];
      uniform mat4 uProj, uInvProj, uCamWorld;
      uniform vec2 uTexel;
      float tbIgn(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      float tbBayer4(ivec2 c) {
        int a = c.x & 1; int b = c.y & 1; int d = (c.x >> 1) & 1; int e = (c.y >> 1) & 1;
        return float((a ^ b) * 8 + b * 4 + (d ^ e) * 2 + e) * 0.0625;
      }
      vec3 tbViewPos(vec2 uvCoord, float depthVal) {
        vec4 clip = vec4(uvCoord * 2.0 - 1.0, depthVal * 2.0 - 1.0, 1.0);
        vec4 view = uInvProj * clip;
        return view.xyz / max(view.w, 1e-5);
      }
      #ifdef TB_AO_HALF_RES
      vec3 tbTexelPos(ivec2 at, vec2 invSize) {
        return tbViewPos((vec2(at) + 0.5) * invSize, texelFetch(tDepth, at, 0).r);
      }
      // View-space normal from the depth. Of each pair of neighbours the one nearer in depth lies on the same surface,
      // so an edge does not bend the normal. A neighbour outside of the picture reads as very near, so it never wins.
      vec3 tbTexelNormal(ivec2 at, vec3 here, vec2 invSize) {
        vec3 l = here - tbTexelPos(at - ivec2(1, 0), invSize);
        vec3 r = tbTexelPos(at + ivec2(1, 0), invSize) - here;
        vec3 d = here - tbTexelPos(at - ivec2(0, 1), invSize);
        vec3 u = tbTexelPos(at + ivec2(0, 1), invSize) - here;
        vec3 n = cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u);
        float len = length(n);
        return len > 1e-12 ? n / len : vec3(0.0, 0.0, 1.0);
      }
      void main() {
        ivec2 depthSize = textureSize(tDepth, 0);
        vec2 invSize = 1.0 / vec2(depthSize);
        ivec2 at = min(ivec2(vUv * vec2(depthSize)), depthSize - 1);
        float cDepth = texelFetch(tDepth, at, 0).r;
        if (cDepth >= 0.9999) {
          gl_FragColor = vec4(1.0, 0.0, uAoDepthScale > 1.5 ? 1.0 : 6e4, 0.0);
          return;
        }
        float ao = 1.0;
        float contactHit = 0.0;
        float bounce = 0.0;
        vec3 pHere = tbViewPos((vec2(at) + 0.5) * invSize, cDepth);
        float dist = -pHere.z;
        vec3 viewN = tbTexelNormal(at, pHere, invSize);
        vec3 V = normalize(-pHere);
        if (dot(viewN, V) < 0.0) viewN = -viewN;
        float jitter = tbIgn(gl_FragCoord.xy);
        ivec2 cell = ivec2(gl_FragCoord.xy) & 3;
        float turn = fract(tbBayer4(cell) + 0.03125);
        float start = fract((float((cell.x - cell.y) & 3) + 0.5) * 0.25);
        vec3 wHere = (uCamWorld * vec4(pHere, 1.0)).xyz;
        bool inBox = all(greaterThanEqual(wHere, uClipMin)) && all(lessThanEqual(wHere, uClipMax));
        if (inBox && dist > 0.15 && dist < uFar) {
          float radiusW = clamp(dist * ${CONTACT_REACH.perMetre.toFixed(3)}, ${CONTACT_REACH.near.toFixed(1)}, ${CONTACT_REACH.far.toFixed(1)});
          float projScale = abs(uProj[1][1]) * 0.5 / max(dist, 0.25);
          float radiusUvY = clamp(radiusW * projScale, 2.0 * invSize.y, 0.09);
          float rPx = max(radiusUvY * float(depthSize.y), 3.0);
          int steps = int(clamp(floor(uSamples * 0.25 + 0.5), 3.0, 6.0));
          float vis = 0.0;
          for (int s = 0; s < 2; s++) {
            float phi = (float(s) + turn) * 1.5707963;
            vec2 dir = vec2(cos(phi), sin(phi));
            vec3 dirV = vec3(dir, 0.0);
            vec3 ortho = dirV - V * dot(dirV, V);
            vec3 axis = cross(ortho, V);
            axis /= max(length(axis), 1e-5);
            vec3 projN = viewN - axis * dot(viewN, axis);
            float projLen = length(projN);
            float cosN = clamp(dot(projN, V) / max(projLen, 1e-5), -1.0, 1.0);
            float n = (dot(ortho, projN) < 0.0 ? -1.0 : 1.0) * acos(cosN);
            float sinN = sin(n);
            float low0 = cos(n + 1.5707963);
            float low1 = cos(n - 1.5707963);
            float h0 = low0;
            float h1 = low1;
            for (int k = 0; k < 6; k++) {
              if (k >= steps) break;
              float t = (float(k) + start) / float(steps);
              vec2 offUv = dir * (1.5 + t * t * max(rPx - 1.5, 0.0)) * invSize;
              vec2 uvA = vUv + offUv;
              if (uvA.x > 0.0 && uvA.x < 1.0 && uvA.y > 0.0 && uvA.y < 1.0) {
                float dA = texture2D(tDepth, uvA).r;
                if (dA < 0.9999) {
                  vec3 a = tbViewPos(uvA, dA) - pHere;
                  float la = length(vec3(a.xy, a.z * 1.45));
                  float wa = clamp((radiusW - la) / max(radiusW * 0.6, 1e-3), 0.0, 1.0);
                  h0 = max(h0, mix(low0, dot(a, V) / max(length(a), 1e-5), wa));
                }
              }
              vec2 uvB = vUv - offUv;
              if (uvB.x > 0.0 && uvB.x < 1.0 && uvB.y > 0.0 && uvB.y < 1.0) {
                float dB = texture2D(tDepth, uvB).r;
                if (dB < 0.9999) {
                  vec3 b = tbViewPos(uvB, dB) - pHere;
                  float lb = length(vec3(b.xy, b.z * 1.45));
                  float wb = clamp((radiusW - lb) / max(radiusW * 0.6, 1e-3), 0.0, 1.0);
                  h1 = max(h1, mix(low1, dot(b, V) / max(length(b), 1e-5), wb));
                }
              }
            }
            float a1 = n + min(acos(clamp(h0, -1.0, 1.0)) - n, 1.5707963);
            float a0 = n + max(-acos(clamp(h1, -1.0, 1.0)) - n, -1.5707963);
            float arc = (cosN + 2.0 * a0 * sinN - cos(2.0 * a0 - n)) + (cosN + 2.0 * a1 * sinN - cos(2.0 * a1 - n));
            vis += projLen * arc * 0.25;
          }
          vis = clamp(vis * 0.5 / 0.97, 0.0, 1.0);
          float distFade = 1.0 - smoothstep(uFar * 0.6, uFar, dist);
          float sunFacing = smoothstep(0.10, 0.55, dot(viewN, uSunViewDir));
          float sunRelief = 1.0 - ${CONTACT_REACH.sunRelief.toFixed(2)} * uDaylight * sunFacing;
          float crevice = pow(vis, 1.28);
          ao = clamp(mix(1.0, crevice, distFade * sunRelief), 0.24, 1.0);
          float rise = dot(vec3(uCamWorld[0].y, uCamWorld[1].y, uCamWorld[2].y), viewN);
          vec3 inside = min(wHere - uClipMin, uClipMax - wHere);
          bounce = clamp(0.35 - 0.65 * rise, 0.0, 1.0) * (1.0 - smoothstep(0.05, 0.65, dot(viewN, uSunViewDir)))
            * mix(1.0, crevice, distFade) * distFade * smoothstep(0.0, ${CONTACT_REACH.near.toFixed(1)}, min(inside.x, min(inside.y, inside.z)));
        }
        if (uContactShadow > 0.01 && uDaylight > 0.01) {
          float ndlGate = smoothstep(0.02, 0.18, dot(viewN, uSunViewDir));
          if (dist > 0.3 && dist < 110.0 && ndlGate > 0.01) {
            float reach = clamp(dist * 0.022, 0.40, 0.95);
            float stepLen = reach / 8.0;
            vec3 startP = pHere + viewN * (0.015 + dist * 0.0008);
            for (int s = 1; s <= 8; s++) {
              vec3 rayP = startP + uSunViewDir * (stepLen * (float(s) - 0.5 + 0.5 * jitter));
              vec4 rayClip = uProj * vec4(rayP, 1.0);
              vec2 rayUv = rayClip.xy / max(rayClip.w, 1e-5) * 0.5 + 0.5;
              if (rayUv.x <= 0.0 || rayUv.x >= 1.0 || rayUv.y <= 0.0 || rayUv.y >= 1.0) break;
              float sampleD = texture2D(tDepth, rayUv).r;
              if (sampleD >= 0.9999) continue;
              vec3 occP = tbViewPos(rayUv, sampleD);
              float dz = occP.z - rayP.z;
              float bias = 0.022 + dist * 0.0014;
              if (dz > bias && dz < reach * 0.70) {
                float edge = min(min(rayUv.x, 1.0 - rayUv.x), min(rayUv.y, 1.0 - rayUv.y));
                float fade = smoothstep(0.0, 0.04, edge);
                contactHit = max(contactHit, (1.0 - float(s - 1) / 8.5) * fade * ndlGate);
              }
            }
          }
        }
        float outZ = uAoDepthScale > 1.5 ? min(dist / uAoDepthScale, 1.0) : dist;
        gl_FragColor = vec4(ao, contactHit, outZ, bounce);
      }
      #else
      void main() {
        vec4 c = texture2D(tDiffuse, vUv);
        float light = dot(max(c.rgb, 0.0), vec3(0.2126, 0.7152, 0.0722));
        float cDepth = texture2D(tDepth, vUv).r;
        vec3 aoCs = vec3(1.0, 0.0, 0.0);
        if (cDepth < 0.9999 && light < 5.0) {
          float zHere = -tbViewPos(vUv, cDepth).z;
          vec2 aoSize = 1.0 / uTexel;
          vec2 hp = vUv * aoSize - 0.5;
          vec2 b = floor(hp);
          vec2 f = hp - b;
          vec3 aoSum = vec3(0.0);
          float wSum = 0.0;
          for (int k = 0; k < 4; k++) {
            vec2 o2 = vec2(float(k & 1), float(k >> 1));
            vec2 tc = (clamp(b + o2, vec2(0.0), aoSize - 1.0) + 0.5) * uTexel;
            vec4 s = texture2D(tAo, tc);
            float zk = s.b * uAoDepthScale;
            float w = mix(1.0 - f.x, f.x, o2.x) * mix(1.0 - f.y, f.y, o2.y)
              / (1.0 + 35.0 * abs(zk - zHere) / max(zHere, 0.25));
            aoSum += s.rga * w;
            wSum += w;
          }
          aoCs = aoSum / max(wSum, 1e-5);
        }
        const float bnc = 0.35;
        float m = aoCs.x;
        float ma = 2.0404 * bnc - 0.3324;
        float mb = 0.6417 - 4.7951 * bnc;
        float mc = 2.7552 * bnc + 0.6903;
        float aoBounce = clamp(max(m, ((m * ma + mb) * m + mc) * m), 0.0, 1.0);
        float contactHit = aoCs.y;
        float k = uAmount * mix(0.30, 1.0, 1.0 - smoothstep(0.45, 2.2, light)) * (1.0 - smoothstep(2.0, 5.0, light));
        vec3 shade = mix(vec3(1.0), pow(vec3(aoBounce), vec3(0.92, 1.0, 1.06)), k);
        float sunFade = 1.0 - smoothstep(2.0, 4.2, light);
        shade *= mix(1.0, 0.38, contactHit * uContactShadow * uDaylight * sunFade);
        vec3 col = c.rgb * shade;
        if (uBounceGain > 0.0) {
          float pale = smoothstep(0.012, 0.16, light) * (1.0 - smoothstep(0.42, 1.1, light));
          vec3 own = mix(vec3(1.0), clamp(c.rgb / max(light, 1e-4), 0.0, 2.0), 0.5);
          col += vec3(${STONE_BOUNCE.tint.join(', ')}) * own * (aoCs.z * pale * uBounceGain);
        }
        if (uShaftOn > 0.5) col += uShaftColor * (texture2D(tShafts, vUv).r * ${SHAFT_MAX.toFixed(2)});
        if (uAirLightGain > 0.0005) {
          vec3 viewRay = tbViewPos(vUv, cDepth < 0.9999 ? cDepth : 0.9999);
          float t1 = cDepth < 0.9999 ? min(length(viewRay), 160.0) : 160.0;
          vec3 rd = normalize((uCamWorld * vec4(viewRay, 0.0)).xyz);
          vec3 airSum = vec3(0.0);
          for (int fi = 0; fi < 3; fi++) {
            vec3 fc = uFireCol[fi];
            if (fc.r + fc.g + fc.b <= 1e-4) continue;
            vec3 q = uFirePos[fi] - uCamPos;
            float qLen = length(q);
            float distFade = 1.0 - smoothstep(55.0, 145.0, qLen);
            if (distFade <= 0.0) continue;
            float bDot = dot(q, rd);
            float h = sqrt(max(dot(q, q) - bDot * bDot, 0.0) + 2.56);
            float integ = max(atan((t1 - bDot) / h) - atan(-bDot / h), 0.0) / h;
            float yNear = uCamPos.y + rd.y * clamp(bDot, 0.0, t1);
            float hFade = exp(-0.045 * max(yNear - 4.5, 0.0));
            float mu = dot(rd, q / max(qLen, 1e-4));
            float phase = 0.7975 / pow(max(1.2025 - 0.90 * mu, 0.05), 1.5);
            airSum += fc * (integ * hFade * phase * distFade);
          }
          col += min(airSum * uAirLightGain, vec3(0.45));
        }
        gl_FragColor = vec4(col, c.a);
      }
      #endif`,
  });
  private readonly aoMat: THREE.ShaderMaterial;
  private readonly aoQuad: FullScreenQuad;
  private readonly screen = new FullScreenQuad(this.shade);
  private readonly tmpCamPos = new THREE.Vector3();
  private readonly tmpSunView = new THREE.Vector3();
  private readonly sunDirWorld = new THREE.Vector3(1, 0.3, 0).normalize();
  private resolutionScale = 0.5;
  private lastWidth = 0;
  private lastHeight = 0;
  private readonly chain: PostChain;
  /** Drawn between the AO and the composite, and added in the composite, while it is enabled. */
  shafts: GodraysPass | null = null;

  setAirLight(gain: number): void {
    this.shade.uniforms.uAirLightGain!.value = gain;
  }

  /** Share of the light from the paving, 0..1. */
  bounceShare = 1;

  /**
   * Only sunlit paving throws light up: none by night, less in rain, and none inside the House, where the baked radiosity
   * and the room probes do this work. `interior` changes with every step of the camera, so this runs in every frame.
   */
  setBounce(interior: number): void {
    const { smoothstep } = THREE.MathUtils;
    this.shade.uniforms.uBounceGain!.value = STONE_BOUNCE.most * this.bounceShare * (this.shade.uniforms.uDaylight!.value as number)
      * smoothstep(this.sunDirWorld.y, 0.04, 0.30) * (1 - smoothstep(interior, 0.15, 0.85)) * (1 - 0.55 * SHARED_WEATHER.uRain.value);
  }

  setSunDirection(dir: THREE.Vector3, moon = 0): void {
    this.sunDirWorld.copy(dir).normalize();
    const daylight = 1 - THREE.MathUtils.clamp(moon, 0, 1);
    this.shade.uniforms.uDaylight!.value = daylight;
    this.aoMat.uniforms.uDaylight!.value = daylight;
  }

  private resizeAoTarget(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width * this.resolutionScale));
    const h = Math.max(1, Math.floor(height * this.resolutionScale));
    this.aoRenderTarget.setSize(w, h);
    (this.shade.uniforms.uTexel!.value as THREE.Vector2).set(1 / w, 1 / h);
    (this.aoMat.uniforms.uTexel!.value as THREE.Vector2).set(1 / w, 1 / h);
  }

  setResolutionScale(scale: number): void {
    if (this.resolutionScale === scale) return;
    this.resolutionScale = scale;
    if (this.lastWidth > 0 && this.lastHeight > 0) this.resizeAoTarget(this.lastWidth, this.lastHeight);
  }

  override setSize(width: number, height: number): void {
    this.lastWidth = width;
    this.lastHeight = height;
    this.shafts?.setSize(width, height);
    this.resizeAoTarget(width, height);
  }

  updateGtaoMaterial(opts: { samples?: number }): void {
    if (opts.samples !== undefined) {
      this.shade.uniforms.uSamples!.value = opts.samples;
      this.aoMat.uniforms.uSamples!.value = opts.samples;
    }
  }

  constructor(
    source: ParticleRenderPass, camera: THREE.PerspectiveCamera, chain: PostChain,
    aoType: THREE.TextureDataType = THREE.UnsignedByteType,
  ) {
    super();
    this.source = source;
    this.camera = camera;
    this.chain = chain;
    // It writes the composer's first target every frame and reads the chain, so it never swaps the two.
    this.needsSwap = false;
    this.aoRenderTarget = new THREE.WebGLRenderTarget(16, 16, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: aoType,
      depthBuffer: false,
    });
    const depthScale = aoType === THREE.HalfFloatType ? 1.0 : 256.0;
    this.shade.uniforms.uAoDepthScale!.value = depthScale;
    this.aoMat = this.shade.clone();
    this.aoMat.name = 'contact-shade-ao';
    this.aoMat.defines = { TB_AO_HALF_RES: '' };
    this.aoMat.uniforms.uAoDepthScale!.value = depthScale;
    // Bind directly to live shared firelight uniform objects (zero per-frame array copying).
    this.shade.uniforms.uFirePos = SHARED_FIRE_LIGHTS.uPos;
    this.shade.uniforms.uFireCol = SHARED_FIRE_LIGHTS.uCol;
    this.aoQuad = new FullScreenQuad(this.aoMat);
  }

  override render(
    renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget,
  ): void {
    const camInsideMount = CONTACT_BOX.containsPoint(this.camera.getWorldPosition(this.tmpCamPos));
    this.aoMat.uniforms.uFar!.value = camInsideMount ? CONTACT_REACH.fadeInside : CONTACT_REACH.fadeOutside;
    const contactShadow = 0.56 * THREE.MathUtils.smoothstep(this.sunDirWorld.y, 0.06, 0.22);
    this.tmpSunView.copy(this.sunDirWorld).transformDirection(this.camera.matrixWorldInverse).normalize();
    this.aoMat.uniforms.tDepth!.value = this.source.depthTexture;
    (this.aoMat.uniforms.uProj!.value as THREE.Matrix4).copy(this.camera.projectionMatrix);
    (this.aoMat.uniforms.uInvProj!.value as THREE.Matrix4).copy(this.camera.projectionMatrixInverse);
    (this.aoMat.uniforms.uCamWorld!.value as THREE.Matrix4).copy(this.camera.matrixWorld);
    (this.aoMat.uniforms.uSunViewDir!.value as THREE.Vector3).copy(this.tmpSunView);
    this.aoMat.uniforms.uContactShadow!.value = contactShadow;
    renderer.setRenderTarget(this.aoRenderTarget);
    this.aoQuad.render(renderer);

    const shafts = this.shafts?.enabled ? this.shafts : null;
    this.shade.uniforms.tShafts!.value = shafts ? shafts.renderShafts(renderer) : null;
    this.shade.uniforms.uShaftOn!.value = shafts ? 1 : 0;
    if (shafts) (this.shade.uniforms.uShaftColor!.value as THREE.Color).copy(shafts.shaftColor);
    this.shade.uniforms.tDiffuse!.value = this.chain.color ?? readBuffer.texture;
    this.shade.uniforms.tAo!.value = this.aoRenderTarget.texture;
    this.shade.uniforms.tDepth!.value = this.source.depthTexture;
    (this.shade.uniforms.uInvProj!.value as THREE.Matrix4).copy(this.camera.projectionMatrixInverse);
    (this.shade.uniforms.uCamWorld!.value as THREE.Matrix4).copy(this.camera.matrixWorld);
    (this.shade.uniforms.uCamPos!.value as THREE.Vector3).copy(this.tmpCamPos);
    this.shade.uniforms.uContactShadow!.value = contactShadow;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.screen.render(renderer);
    if (!this.renderToScreen) this.chain.color = writeBuffer.texture;
  }

  override dispose(): void {
    this.aoRenderTarget.dispose();
    this.aoMat.dispose();
    this.aoQuad.dispose();
    this.shade.dispose();
    this.screen.dispose();
  }
}

// ---------------------------------------------------------------------------
// Picture quality
// ---------------------------------------------------------------------------

export type QualityPreset = 'ultra_low' | 'low' | 'medium' | 'high' | 'ultra';
export const QUALITY_PRESETS: readonly QualityPreset[] = ['ultra_low', 'low', 'medium', 'high', 'ultra'];
/** Map engine quality presets to the 4-tier material library scale (`ultra_low` reuses `low`). */
export const toMaterialQuality = (preset: QualityPreset): MaterialQuality => (preset === 'ultra_low' ? 'low' : preset);
const isFastPreset = (preset: QualityPreset): boolean => preset === 'ultra_low' || preset === 'low';
const skyDimensions = (preset: QualityPreset): readonly [number, number] =>
  preset === 'ultra_low' ? [512, 256] : preset === 'low' ? [1024, 512] : [2048, 1024];

/**
 * 'low' tone maps each material by itself, straight to the canvas. Flames, smoke and sunbeams give
 * their light already multiplied by how much they cover. Mapped like that, thin smoke comes out far
 * too bright. So map the full light first, and take the share of it after that. The share is the larger of
 * the cover and the light. The great fires are many layers deep and would add up to white that way, so
 * they ask for their cover alone, with TB_OWN_COVER.
 */
const LIGHT_LAYER = 'TB_LIGHT_LAYER';
THREE.ShaderChunk.tonemapping_fragment = /* glsl */ `
#if defined( TONE_MAPPING ) && defined( ${LIGHT_LAYER} )
  #ifdef TB_OWN_COVER
    float tbShare = clamp(gl_FragColor.a, 1e-4, 1.0);
  #else
    float tbShare = clamp(max(gl_FragColor.a, max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b))), 1e-4, 1.0);
  #endif
  gl_FragColor.rgb = toneMapping(gl_FragColor.rgb / tbShare);
#else
${THREE.ShaderChunk.tonemapping_fragment}
#endif
`;
THREE.ShaderChunk.colorspace_fragment += /* glsl */ `
#if defined( TONE_MAPPING ) && defined( ${LIGHT_LAYER} )
  gl_FragColor.rgb *= tbShare;
#endif
`;

function markLightLayer(material: THREE.Material): void {
  const { isShaderMaterial, defines } = material as THREE.ShaderMaterial;
  if (!isShaderMaterial || material.blending !== THREE.CustomBlending || material.blendSrc !== THREE.OneFactor
    || LIGHT_LAYER in defines) return;
  defines[LIGHT_LAYER] = '';
  material.needsUpdate = true;
}

const probedMaterials = new WeakSet<THREE.Material>();

/** Give a surface of the rooms the boxes of the room probes. Copies of a bound material are bound again, harmlessly. */
function bindRoomProbes(material: THREE.Material): void {
  if (!material.defines || !('TB_INDOOR_SURFACE' in material.defines) || probedMaterials.has(material)) return;
  probedMaterials.add(material);
  const before = material.onBeforeCompile;
  material.onBeforeCompile = function (this: THREE.Material, shader, renderer) {
    before.call(this, shader, renderer);
    Object.assign(shader.uniforms, SHARED_ROOM_PROBES);
  };
  // Three takes the text of the hook as the program key of a material that has none of its own. This wrapper reads
  // the same around every hook, so it answers with the text of the hook inside.
  material.onBeforeCompile.toString = () => `${before.toString()} // room probes`;
  material.needsUpdate = true;
}

/**
 * Set the boxes of the Heichal and the Devir for the active era and amah. The rooms of HOUSES reach into their walls
 * (and, in the earlier Houses, through their doorways), so take that off again to get the faces of the walls.
 */
function placeRoomProbes(era: TempleEraId, heichal: THREE.Vector3, devir: THREE.Vector3): void {
  const { rooms, portals } = HOUSES[era];
  const third = era === 'bayis_shlishi';
  const last = rooms.length - 1;
  const canonical = [last - 1, last].map((index) => {
    const room = rooms[index]!.clone().expandByVector(
      third ? new THREE.Vector3(-1.4 * AMAH, -1.4 * AMAH, -4.4 * AMAH) : new THREE.Vector3().setScalar(-1.5 * AMAH));
    if (!third) {
      room.max.x = Math.min(room.max.x, portals[index - 1]!.min.x);
      if (portals[index]) room.min.x = Math.max(room.min.x, portals[index]!.max.x);
    }
    return room;
  });
  // The probes tell the scale of the amah: they lie at fixed shares of the two rooms.
  const share = (box: THREE.Box3, at: number) => lerp(box.min.x, box.max.x, at);
  const scale = (heichal.x - devir.x) / (share(rooms[last - 1]!, 0.5) - share(rooms[last]!, 0.62));
  for (const [i, eye] of [heichal, devir].entries()) {
    const box = templeBoxToWorld(canonical[i]!, scale);
    SHARED_ROOM_PROBES.uTbRoomMin.value[i]!.copy(box.min);
    SHARED_ROOM_PROBES.uTbRoomMax.value[i]!.copy(box.max);
    SHARED_ROOM_PROBES.uTbRoomEye.value[i]!.copy(eye);
  }
}

/** Without boxes, a cube map counts as endlessly far away, as in three itself. */
function clearRoomProbes(): void {
  for (const { value } of [SHARED_ROOM_PROBES.uTbRoomMin, SHARED_ROOM_PROBES.uTbRoomMax]) for (const v of value) v.set(0, 0, 0);
}

interface Quality {
  /** Upper limit. A screen with fewer pixels, or a fixed ratio, stays below it. */
  pixelRatio: number;
  shadowMap: number;
  shadows: boolean;
  bloom: boolean;
  /** Samples per pixel for contact shade. 0 turns it off. */
  contactSamples: number;
  /** LOD screen-error multiplier (1 on high/ultra, higher on low/medium/ultra_low for leaner geometry). */
  detailScale: number;
  /** Use stride-2 terrain grid (4× fewer ground tris, zero cracks) on low/ultra_low quality. */
  coarseTerrain: boolean;
  /** Skip downloading photographic textures at boot (procedural maps remain). */
  skipPhotoTextures: boolean;
}

const QUALITY: Record<QualityPreset, Quality> = {
  ultra_low: { pixelRatio: 0.85, shadowMap: 0, shadows: false, bloom: false, contactSamples: 0, detailScale: 4.0, coarseTerrain: true, skipPhotoTextures: true },
  low: { pixelRatio: 1.25, shadowMap: 1024, shadows: true, bloom: false, contactSamples: 0, detailScale: 2.5, coarseTerrain: true, skipPhotoTextures: false },
  medium: { pixelRatio: 1.5, shadowMap: 2048, shadows: true, bloom: true, contactSamples: 0, detailScale: 1.5, coarseTerrain: false, skipPhotoTextures: false },
  high: { pixelRatio: 1.75, shadowMap: 3072, shadows: true, bloom: true, contactSamples: 12, detailScale: 1.0, coarseTerrain: false, skipPhotoTextures: false },
  ultra: { pixelRatio: 2.0, shadowMap: 4096, shadows: true, bloom: true, contactSamples: 16, detailScale: 1.0, coarseTerrain: false, skipPhotoTextures: false },
};

/** Detect Safari / WebKit (excludes Chromium browsers) to guard ANGLE Metal MSAA/IOSurface retention. */
const isWebKit = typeof navigator !== 'undefined'
  && /AppleWebKit/.test(navigator.userAgent)
  && !/Chrome|Chromium|Edg|Android/.test(navigator.userAgent);

/** Detect iOS / iPadOS devices (which enforce strict WebKit Jetsam memory limits). */
const isIOS = typeof navigator !== 'undefined'
  && (/iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

/** Tighter DPR ceiling on Safari/WebKit Retina to cut RGBA16F composer & shadow VRAM ~50–70%. */
const SAFARI_PIXEL_RATIO_CAP: Record<QualityPreset, number> = {
  ultra_low: 0.85,
  low: 1.0,
  medium: 1.25,
  high: 1.5,
  ultra: 1.5,
};

/**
 * DPR ceiling on desktop. Above these ratios 4x MSAA and FXAA already hide the steps, and each further tenth costs 13 to
 * 17 % more shaded pixels. Phones keep the ratio of the preset: their pictures are small. 'ultra' keeps the full 2.0.
 */
const DESKTOP_PIXEL_RATIO_CAP: Partial<Record<QualityPreset, number>> = { medium: 1.25, high: 1.5 };

/** The most pixels a preset draws, whatever the size of the display. */
const PIXEL_BUDGET: Record<QualityPreset, number> = {
  ultra: 8_300_000,
  high: 3_686_400,
  medium: 2_500_000,
  low: 1_600_000,
  ultra_low: 1_000_000,
};

export interface DisplaySize {
  /** `devicePixelRatio` of the display. */
  device: number;
  /** A ratio that the caller has set, as captures do. It keeps the cap of the preset and nothing else. */
  fixed?: number;
  /** Size of the picture in CSS pixels, 0 while it is not known. */
  width: number;
  height: number;
  touch: boolean;
  /** `touchPixelRatioCap` of the device. 1.5 while it is not known. */
  touchCap?: number;
  webkit?: boolean;
}

/** Pixel ratio of a preset on a display: tighter on Safari (Retina), on touch screens, and on 4K and 5K displays. */
export function pixelRatioFor(preset: QualityPreset, { device, fixed, width, height, touch, touchCap = 1.5, webkit = isWebKit }: DisplaySize): number {
  let cap = webkit ? SAFARI_PIXEL_RATIO_CAP[preset] : QUALITY[preset].pixelRatio;
  if (touch) cap = Math.min(cap, touchCap);
  else if (fixed === undefined) cap = Math.min(cap, DESKTOP_PIXEL_RATIO_CAP[preset] ?? cap);
  let ratio = Math.min(fixed ?? device, cap);
  if (fixed === undefined && width > 0 && height > 0) {
    ratio = Math.min(ratio, Math.sqrt(PIXEL_BUDGET[preset] / (width * height)));
  }
  return Math.max(touch ? 0.75 : isFastPreset(preset) ? 0.55 : 0.65, ratio);
}

/** Hard cap on cached PMREM environment cubemaps (fits all 4 TimeOfDay presets, LRU-evicts extras). */
const MAX_CACHED_ENVIRONMENTS = 4;

/** Full width, in metres, of the box that the Sanctuary probe grid lights while the camera is in the House. */
const RADIOSITY_GRID_SPAN = 1e5;
/** The r188 probe grids (WebGL2 `LightProbeGridWebGL`, WebGPU `LightProbeGrid`) share these fields. */
type RadiosityGrid = THREE.Light & { width: number; height: number; depth: number; updateBoundingBox(): void };

/** Default preset when no `?q=` query parameter or explicit option is provided. */
const DEFAULT_QUALITY: QualityPreset = 'low';

/**
 * Which near Judean ground cover a preset shows, as `[scrub and grass, scarps and scree]`: scrub and grass
 * from high up, slope scarps and scree from medium up. The lean tiers keep the hills bare.
 */
export function nearGroundCoverFor(preset: QualityPreset): readonly [boolean, boolean] {
  return [preset === 'high' || preset === 'ultra', preset !== 'ultra_low' && preset !== 'low'];
}

/** Lowest pixel ratio the frame-time governor will use on touch vs desktop HiDPI. */
const GOVERNOR_FLOOR = 0.85;
const DESKTOP_GOVERNOR_FLOOR = 0.65;
/** The tier that takes over when the smallest picture of a tier is still far too slow. */
const LEANER_TIER: Partial<Record<QualityPreset, QualityPreset>> = { ultra: 'high', high: 'medium', medium: 'low' };

/** Read the GPU renderer string from the single primary WebGL context (zero extra GL contexts). */
function readWebGLRendererName(renderer: THREE.WebGLRenderer): string {
  try {
    const gl = renderer.getContext() as WebGL2RenderingContext | null;
    if (!gl) return '';
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const unmasked = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '').trim() : '';
    const raw = String(gl.getParameter(gl.RENDERER) ?? '').trim();
    return unmasked || raw;
  } catch {
    return '';
  }
}

/** Detect software WebGL renderers on the single primary context (zero extra GL contexts). */
function isSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  return isSoftwareGpuName(readWebGLRendererName(renderer));
}

/** Classify a GPU renderer string: returns true for masked/unknown, integrated, or <=4 GB laptop GPUs that should auto-cap at 'medium'. */
export function isLowVramOrIntegratedGpuName(name: string): boolean {
  return classifyLowVramOrIntegratedGpuName(name);
}

/** Detect integrated or entry-level/<=4 GB desktop GPUs so auto-quality selects 'medium' instead of 'high' (zero extra GL contexts). */
function isIntegratedDesktopGpu(renderer: THREE.WebGLRenderer): boolean {
  return isLowVramOrIntegratedGpuName(readWebGLRendererName(renderer));
}
let captureQuery: string | undefined;
let capturing = false;
/**
 * Frame capture drives the engine moment by moment, and each moment must always look the same.
 * Three places ask in every frame, so the address is parsed only when it has changed.
 */
const isCapture = (): boolean => {
  const { search } = window.location;
  if (search !== captureQuery) {
    captureQuery = search;
    capturing = new URLSearchParams(search).get('deterministic') === '1';
  }
  return capturing;
};

/** The choice in the address, such as `?quality=ultra_low` or `?q=ultra`. */
function requestedQuality(): QualityPreset | undefined {
  const sp = new URLSearchParams(window.location.search);
  const q = sp.get('quality') ?? sp.get('q');
  return QUALITY_PRESETS.find((name) => name === q);
}

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------

/** WebGL extensions alone do not guarantee a renderable RGBA16F attachment. */
function canRenderHalfFloat(gl: WebGL2RenderingContext): boolean {
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return false;
  const binding = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
  const textureBinding = gl.getParameter(gl.TEXTURE_BINDING_2D);
  const framebuffer = gl.createFramebuffer();
  const texture = gl.createTexture();
  try {
    if (!framebuffer || !texture) return false;
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, framebuffer);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, 1, 1);
    gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  } finally {
    gl.bindTexture(gl.TEXTURE_2D, textureBinding);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, binding);
    gl.deleteTexture(texture);
    gl.deleteFramebuffer(framebuffer);
  }
}

/** Colour type of the post chain, and the MSAA samples of the scene target. */
type ComposerFormat = { type: THREE.TextureDataType; samples: number; samplesFor?: (pixels: number) => number };

function targetOptions(renderer: THREE.WebGLRenderer, requested: number): ComposerFormat {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  let type: THREE.TextureDataType = THREE.UnsignedByteType;
  let samples = 0;
  const usable: number[] = [];
  if (renderer.capabilities.isWebGL2) {
    try {
      if (canRenderHalfFloat(gl)) type = THREE.HalfFloatType;
      // On Safari/WebKit ANGLE Metal, multisampled HalfFloatType renderbuffers leak IOSurface heaps across
      // resize/pause. Disable MSAA on the composer target (FXAAPass runs after OutputPass).
      if (!isWebKit) {
        // Color and depth must agree. MAX_SAMPLES alone can exceed RGBA16F support.
        const supported = (format: number): Int32Array =>
          gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) ?? [];
        const depth = supported(gl.DEPTH_COMPONENT24);
        for (const n of supported(type === THREE.HalfFloatType ? gl.RGBA16F : gl.RGBA8)) {
          if (n > requested || !depth.includes(n)) continue;
          usable.push(n);
          if (n > samples) samples = n;
        }
      }
    } catch {
      // Some drivers reject the query. A single-sample target still works.
      samples = 0;
    }
  }
  // A driver without the smaller count keeps the larger one: never a picture without any MSAA.
  const samplesFor = (pixels: number): number => {
    const wanted = sceneSamples(pixels, samples);
    return usable.includes(wanted) ? wanted : samples;
  };
  return { type, samples, samplesFor };
}

/**
 * Three r187 clamps even an explicit size of 128 to 256 and hardcodes
 * HalfFloatType on both cubes. Adapt only this generator, before allocation.
 * Its filter and the renderer derive the roughness levels from the actual size.
 */
function environmentGenerator(renderer: THREE.WebGLRenderer, type: THREE.TextureDataType): THREE.PMREMGenerator {
  const generator = new THREE.PMREMGenerator(renderer) as THREE.PMREMGenerator & {
    _cubeSize: number;
    _setSize(size: number): void;
    _allocateTarget(): THREE.WebGLCubeRenderTarget;
    _getSourceTarget(depth?: boolean): THREE.WebGLCubeRenderTarget;
  };
  const setSize = generator._setSize.bind(generator);
  generator._setSize = (size) => {
    if (size === 128) generator._cubeSize = size;
    else setSize(size);
  };
  if (type === THREE.UnsignedByteType) {
    const allocate = generator._allocateTarget.bind(generator);
    const source = generator._getSourceTarget.bind(generator);
    const asBytes = (target: THREE.WebGLCubeRenderTarget) => {
      target.texture.type = THREE.UnsignedByteType;
      return target;
    };
    generator._allocateTarget = () => asBytes(allocate());
    generator._getSourceTarget = (depth) => asBytes(source(depth));
  }
  return generator;
}

/** Only call for fixed scenery. Keep live subtrees and world propagation intact. */
export function freezeStaticTransforms(root: THREE.Object3D, live?: ReadonlySet<string>): void {
  root.updateMatrixWorld(true);
  const freeze = (part: THREE.Object3D): void => {
    const mesh = part as THREE.SkinnedMesh;
    if (live?.has(part.name) || part instanceof THREE.LOD || part instanceof THREE.Bone || part instanceof THREE.Light
      || mesh.isSkinnedMesh || mesh.morphTargetInfluences || part.animations.length || part.userData.worldBounds
      || (part.userData.detailErrors && root.name !== 'temple-architecture') || part.userData.poseSource || mesh.material instanceof THREE.ShaderMaterial
      || (mesh.material && 'update' in mesh.material)) return;
    part.matrixAutoUpdate = false;
    for (const child of part.children) freeze(child);
  };
  freeze(root);
}

export interface TempleEngineOptions {
  /** Element that receives the canvas. Default document.body. */
  container?: HTMLElement;
  /** Null defers the first environment bake while the live schedule loads. */
  timeOfDay?: TimeOfDay | null;
  /** Vertical field of view in degrees. Default 42. */
  fov?: number;
  /** Default devicePixelRatio. The quality preset sets an upper limit. Use 1 for frame capture. */
  pixelRatio?: number;
  /** Default `?q=` in the address, or else 'low'. */
  quality?: QualityPreset;
  /** When true, downgrades an auto-selected non-fast preset to 'low' if the primary GL context is software-rendered. */
  autoQuality?: boolean;
  /** Multisampling in the composer. Default 4. */
  samples?: number;
  /** Pass false to leave the hills out, for example while testing one object. */
  terrain?: JerusalemTerrainOptions | false;
  /** Wide shafts over the Azarah. Default true. */
  azarahBeams?: boolean;
  /** Optional pre-initialized WebGPU runtime (only supplied when `?renderer=webgpu` succeeded). */
  webgpu?: WebGpuRuntimeHandle | null;
  /** Optional diagnostic reason recorded when `?renderer=webgpu` fell back to WebGL2. */
  webgpuFallbackReason?: string | null;
  /** Defer initial sculpted flora GLB swap until `hydrateSculptedFlora()` is called after frame 1. */
  deferSculptedFlora?: boolean;
}

function createRainStreaks() {
  const random = seededRandom(9303);
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(650 * 6);
  const ends = new Float32Array(650 * 2);
  for (let i = 0; i < ends.length; i += 2) {
    const p = [random() * 32, random() * 32, random() * 32];
    positions.set(p, i * 3);
    positions.set(p, i * 3 + 3);
    ends[i + 1] = 1;
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aEnd', new THREE.BufferAttribute(ends, 1));
  const uniforms = { uTime: SHARED_WEATHER.uTime, uWind: SHARED_WEATHER.uWind, uRain: SHARED_WEATHER.uRain };
  const material = new THREE.ShaderMaterial({
    name: 'rain-streaks', uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      varying vec3 vDrop;
      attribute float aEnd;
      uniform float uTime;
      uniform vec2 uWind;
      void main() {
        vec3 velocity = vec3(uWind.x * 3.0, -12.0, uWind.y * 3.0);
        vec3 p = mod(position + velocity * uTime - cameraPosition + 16.0, 32.0) - 16.0;
        p += cameraPosition + velocity * (0.026 * aEnd);
        vDrop = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vDrop;
      uniform float uRain;
      void main() {
        if (vDrop.y < 0.0 || (vDrop.x < -25.0 && vDrop.x > -66.0 && abs(vDrop.z) < 5.0 && vDrop.y < 24.0)) discard;
        gl_FragColor = vec4(0.66, 0.78, 0.91, 0.29 * uRain);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  material.userData.tsl = { kind: 'rain_streaks', uniforms };
  const mesh = new THREE.LineSegments(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return { mesh, dispose() { mesh.removeFromParent(); geometry.dispose(); material.dispose(); } };
}

export class TempleEngine {
  private readonly streaks = createRainStreaks();
  private dust?: ReturnType<typeof createAzarahDustMotes>;
  private dustSprites?: THREE.Mesh;
  private weatherMode: 'clear' | 'rain' = 'clear';
  private weatherTarget = 0;

  setWeather(mode: 'clear' | 'rain', transition = true): void {
    this.weatherMode = mode;
    this.weatherTarget = mode === 'rain' ? 1 : 0;
    if (!transition) {
      this.updateWeather(6);
      this.updateDust(this.skyUniforms.uTime.value);
    }
  }

  getWeather() {
    return { mode: this.weatherMode, rain: SHARED_WEATHER.uRain.value, wetness: SHARED_WEATHER.uWetness.value };
  }

  private updateDust(elapsed: number): void {
    if (!this.dust || (this.qualityPreset !== 'high' && this.qualityPreset !== 'ultra')) return;
    this.dust.update(0, 1 - this.light.stars, SHARED_WEATHER.uRain.value, elapsed);
    if (this.dustSprites) this.dustSprites.visible = this.dust.mesh.visible;
  }

  private updateWeather(dt: number): void {
    const { uRain, uWetness } = SHARED_WEATHER;
    const before = uRain.value;
    if (before === this.weatherTarget && uWetness.value === this.weatherTarget) return;
    const approach = (v: number, seconds: number) => v + THREE.MathUtils.clamp(this.weatherTarget - v, -dt / seconds, dt / seconds);
    uRain.value = approach(before, 2);
    uWetness.value = approach(uWetness.value, this.weatherTarget ? 3 : 6);
    this.streaks.mesh.visible = uRain.value > 0.01;
    if (before !== uRain.value) this.applyWeatherLight();
  }

  private applyWeatherLight(): void {
    const rain = SHARED_WEATHER.uRain.value;
    const p = this.light;
    this.sun.intensity = p.sunIntensity * (1 - 0.46 * rain);
    if (this.scene.fog instanceof THREE.FogExp2) this.scene.fog.density = p.fogDensity * (1 + rain * 0.65);
    this.skyUniforms.uClouds.value = lerp(p.clouds, 1, rain);
    SHARED_WEATHER.uCloudCover.value = this.skyUniforms.uClouds.value * (1 - p.moon);
    this.skyUniforms.uCloudLit.value.setRGB(...p.cloudLit).multiplyScalar(1 - rain * 0.34);
    // Reuse the cached sky between coarse transition steps.
    if (rain === this.weatherTarget || Math.abs(rain - this.lastCloudRain) >= 0.2) {
      this.lastCloudRain = rain;
      this.skyDirty = true;
    }
  }
  private lastCloudRain = 0;

  readonly renderer: THREE.WebGLRenderer;
  /** Gets new parts ready for the GPU before they are shown, in turns between the frames. The page sets it. */
  warm?: (parts: readonly THREE.Object3D[]) => Promise<void>;
  /** The frames that the GPU has not finished, for a browser that does not tell when a shader is linked. `warmUp` sets it. */
  frames?: FrameQueue;
  readonly activeBackend: 'webgl2' | 'webgpu';
  /** Human-readable backend & GPU summary from the single primary renderer context. */
  readonly rendererSummary: string;
  readonly webgpuFallbackReason: string | null;
  readonly webgpuAdapterInfo: WebGpuRuntimeHandle['adapterInfo'] | undefined;
  readonly webgpuAdapterClassification: WebGpuRuntimeHandle['adapterClassification'] | undefined;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  composer: EffectComposer | null = null;
  bloom: BloomControl;
  /** Shade in corners and joints. Runs in the 'high' and 'ultra' presets (WebGL2). */
  contactShade: ContactShadePass | null = null;
  private particlePass: ParticleRenderPass | null = null;
  private contactPass: ContactShadePass | null = null;
  private godrays: GodraysPass | null = null;
  private readonly shaftAt = new THREE.Vector3();
  private filmicGrade: FilmicGradePass | null = null;
  private readonly composerTargetFormat: ComposerFormat | null;
  readonly materials: MaterialLibrary;
  /** The sun, or the moon at twilight. */
  readonly sun: THREE.DirectionalLight;
  readonly hemisphere: THREE.HemisphereLight;
  /** The colour of the upper half of `hemisphere` before the light from sunlit stone goes in, and a scratch colour. */
  private readonly skyFill = new THREE.Color();
  private readonly stoneFill = new THREE.Color();
  readonly terrain: JerusalemTerrain | null;
  /** Decides what each frame has to draw. Add every static or bounded group to it. */
  readonly visibility: VisibilitySet;
  /** Current light facts. Effects added with `addEffect` receive these. */
  readonly atmosphere: AtmosphereState = {
    sunDirection: new THREE.Vector3(1, 0, 0),
    sunRadiance: new THREE.Color(),
    ambientRadiance: new THREE.Color(),
    beamStrength: 0,
    lampGlow: 1,
  };

  private readonly webgpu: WebGpuRuntimeHandle | null;
  private readonly tslBridge: TslSceneBridge | null;
  private readonly webgpuPost: ReturnType<WebGpuRuntimeHandle['createPostProcessing']> | null;
  private readonly container: HTMLElement;
  private readonly fixedPixelRatio: number | undefined;
  /** Size in CSS pixels of the last `resize`, so the governor can change only the pixel ratio. */
  private drawWidth = 0;
  private drawHeight = 0;
  private readonly isTouchDevice: boolean;
  private readonly governorEligible: boolean;
  private readonly autoQualityEnabled: boolean;
  /** Adaptive resolution from the frame time and, where the browser tells, the GPU time. Its `ratio` caps the preset's. */
  private readonly governor = new FrameGovernor();
  /** Null on the website, where nobody tells how hot the device is. */
  private readonly heat = NATIVE_BUILD ? new HeatGovernor() : null;
  /** The tiers that heat took off, the first one first. They come back once the device has cooled down. */
  private readonly heatTiers: QualityPreset[] = [];
  /** The viewer picked the present tier while this page was open. */
  private tierChosen = false;
  /** Largest pixel ratio on a touch screen, by the GPU of the device. */
  private touchCap = 1.5;
  /** Null on touch devices (tiled GPUs report no useful time per frame), WebGPU, captures and software renderers. */
  private gpuTimer: GpuFrameTimer | null = null;
  private readonly noteGpuTime = (ms: number): void => this.governor.noteGpu(ms);
  private readonly skyUniforms = createSkyUniforms();
  private readonly envSkyUniforms = createSkyUniforms();
  private readonly sunTint = new THREE.Color();
  private readonly skyBaker: SkyBaker | null;
  private readonly envSkyBaker: SkyBaker | null;
  private readonly envRig: EnvironmentRig | null;
  private skyDirty = true;
  private lastSkyBakeTime = -1e9;
  private readonly sky: ReturnType<typeof createSkyDome>;
  private readonly pmrem: THREE.PMREMGenerator | null;
  private formatType: THREE.TextureDataType = THREE.HalfFloatType;
  private interiorCubeTarget: THREE.WebGLCubeRenderTarget | null = null;
  private interiorCubeCamera: THREE.CubeCamera | null = null;
  private interiorPmrem: THREE.WebGLRenderTarget | null = null;
  private devirPmrem: THREE.WebGLRenderTarget | null = null;
  private interiorBakedOnce = false;
  private interiorProbeDirty = false;
  private lastInteriorBakeTime = -1e9;
  private readonly interiorRadiosity: THREE.Light;
  private readonly interiorRadiosityAtlas: THREE.Data3DTexture;
  private readonly interiorRadiositySh: THREE.SphericalHarmonics3;
  private readonly interiorRadiosityScalars = new Float32Array(27);
  /** Whether the probe grid's box spans the world (as built) or is parked out of reach. See `placeRadiosityGrid`. */
  private radiosityGridLit = true;
  private lastRadiosityKey = '';
  private readonly shByEra: Readonly<Record<TempleEraId, { readonly ulam: THREE.SphericalHarmonics3; readonly heichal: THREE.SphericalHarmonics3; readonly devir: THREE.SphericalHarmonics3 }>>;
  private floraSwapper: SculptedAssetSwapper | null;
  private floraTask: Promise<void> = Promise.resolve();
  private floraDeferred = false;
  private impostorsHydrated = false;
  private impostorTier: 'mob' | 'full' | null = null;
  private readonly impostorOwned: Array<{ dispose(): void }> = [];
  private bootFastFrame = false;
  /** WebGL2: keeps the depth of the static sun casters, so a redraw for people walking nearby draws only them. */
  private readonly staticShadowCache: StaticShadowCache | null;
  private nearShadowTarget: THREE.WebGLRenderTarget | null = null;
  private webgpuNearCascade: ReturnType<WebGpuRuntimeHandle['createNearShadowCascade']> | null = null;
  private nearShadowCam: THREE.OrthographicCamera | null = null;
  private nearDepthMaterial: THREE.MeshDepthMaterial | null = null;
  private readonly nearFocusPos = new THREE.Vector3(1e9, 1e9, 1e9);
  private readonly nearSunDir = new THREE.Vector3();
  private readonly nearBox = new THREE.Box3();
  private readonly nearForward = new THREE.Vector3();
  private readonly nearCenter = new THREE.Vector3();
  private readonly nearTargetPos = new THREE.Vector3();
  private readonly nearLightMat = new THREE.Matrix4();
  private nearShadowHadMoving = true;
  private nearShadowAge = 0;
  private nearShadowSize = 0;
  private targetExposure = 0.74;
  private currentExposure = 0.74;
  private exposureSnapped = false;
  private readonly environments = new Map<SolarKey | number, { texture: THREE.Texture; dispose(): void }>();
  private studioEnvironmentActive = false;
  private studioEnvTarget: { texture: THREE.Texture; dispose(): void } | null = null;
  private environmentKey: SolarKey | number = 'tamid_morning';
  private environmentLight = PRESETS.tamid_morning;
  private readonly stepLight = structuredClone(PRESETS.tamid_morning);
  private contextLost = false;
  private contextLostHandler: ((lost: boolean) => void) | null = null;
  private readonly contextEvents = new AbortController();
  private readonly effects = new Set<AnimatedEffect>();
  private readonly lightListeners = new Set<(state: AtmosphereState) => void>();
  private readonly animated = new Set<{
    update(elapsed: number, viewerWorldPos?: THREE.Vector3): void;
    group?: THREE.Object3D;
    object?: THREE.Object3D;
    eraGroup?: THREE.Object3D;
    getEra?: () => string;
    updateForCamera?: unknown;
    updateForView?(elapsed: number, frustum: THREE.Frustum, camera: THREE.PerspectiveCamera, height: number, viewerWorldPos?: THREE.Vector3): void;
  }>();
  private readonly beams = new Set<Beam>();
  private readonly checked = new WeakSet<THREE.BufferGeometry>();
  private readonly onPart = ({ child }: { child: THREE.Object3D }): void => this.receive(child);
  private readonly onPartRemoved = ({ child }: { child: THREE.Object3D }): void => this.release(child);
  /** The fill lights of the rooms, with the strength and the reach that their builders gave them. */
  private readonly roomLights = new Map<THREE.PointLight, { power: number; reach: number }>();
  private readonly eye = new THREE.Vector3();
  private readonly shadowView = new THREE.Matrix4();
  private readonly shadowSeen = new THREE.Box3();
  private readonly shadowCrop = new THREE.Box3();
  /** The light and the region for which the shadow map was last drawn. */
  private readonly drawnSun = new THREE.Vector3();
  private readonly drawnBox = new THREE.Box3();
  private mountShadowMode: MountTerrainMode = 'square';
  private shadowFocused = false;
  private readonly shadowBox = new THREE.Box3(
    new THREE.Vector3(-PLATFORM_HALF - 4, APPROACH_LEVEL, -PLATFORM_HALF - 4),
    new THREE.Vector3(PLATFORM_HALF + 4, 109 * AMAH + 1, PLATFORM_HALF + 4));
  private preset: TimeOfDay = 'tamid_morning';
  private solarHour = hourForTimeOfDay('tamid_morning');
  /** The light in use: a preset, or a mix of two. */
  private light: Preset = PRESETS.tamid_morning;
  private readonly mixedLight = structuredClone(PRESETS.tamid_morning);
  private interior = 0;
  private qualityPreset: QualityPreset;
  /** The last size asked for, so that a change of quality keeps it. */
  private fixedSize: [width?: number, height?: number] = [];
  private disposed = false;

  constructor(options: TempleEngineOptions = {}) {
    const { container = document.body, timeOfDay = 'tamid_morning', fov = 42, samples = 4 } = options;
    this.container = container;
    this.fixedPixelRatio = options.pixelRatio;
    this.isTouchDevice = typeof window !== 'undefined'
      && ((typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window);
    // Deterministic capture and callers that fix the pixel ratio must get the same picture every time.
    this.governorEligible = !isCapture() && options.pixelRatio === undefined && typeof window !== 'undefined';
    this.autoQualityEnabled = Boolean(options.autoQuality);
    let initialQuality = options.quality ?? requestedQuality() ?? DEFAULT_QUALITY;
    this.qualityPreset = initialQuality;

    this.webgpu = options.webgpu ?? null;
    this.activeBackend = this.webgpu ? 'webgpu' : 'webgl2';
    this.webgpuFallbackReason = this.webgpu ? null : (options.webgpuFallbackReason ?? null);
    this.webgpuAdapterInfo = this.webgpu?.adapterInfo;
    this.webgpuAdapterClassification = this.webgpu?.adapterClassification;

    let targetFormat: ComposerFormat | null = null;
    if (this.webgpu) {
      const gpuRenderer = this.webgpu.renderer;
      // Apply the same integrated / <=4 GB / unknown auto-tier cap WebGL2 uses so weak WebGPU adapters never stall on 'high'/'ultra'.
      const adapterClass = this.webgpu.adapterClassification;
      if (options.autoQuality && !isFastPreset(initialQuality) && adapterClass?.isSoftware) {
        initialQuality = 'low';
        this.qualityPreset = 'low';
      } else if (options.autoQuality && (initialQuality === 'high' || initialQuality === 'ultra') && adapterClass?.isLowVramOrIntegrated) {
        initialQuality = 'medium';
        this.qualityPreset = 'medium';
      }
      const handleDeviceLost = (info: { reason: string | null; message: string }) => {
        if (this.disposed || this.contextLost) return;
        this.contextLost = true;
        console.error('WebGPU device lost:', info.reason, info.message);
        // Surface recovery UI immediately so there is never a silent black-screen hang.
        this.contextLostHandler?.(true);
        // A lost device cannot render again. Keep automated captures on the
        // requested backend, but let viewers continue in the selected era on WebGL2.
        if (isCapture()) return;
        try { window.localStorage.removeItem('mikdash-renderer'); } catch { /* ignore */ }
        try {
          window.sessionStorage.setItem('mikdash-webgpu-lost', info.reason ?? 'unknown');
          window.sessionStorage.setItem('mikdash-webgpu-lost-notice', '1');
        } catch { /* ignore */ }
        try {
          const url = new URL(window.location.href);
          url.searchParams.set('renderer', 'webgl');
          for (const item of this.animated) {
            if (item.getEra) url.searchParams.set('era', item.getEra());
          }
          window.location.replace(url);
        } catch {
          // If navigation is restricted, the contextLostHandler recovery banner remains visible.
        }
      };
      this.webgpu.onDeviceLost(handleDeviceLost);
      this.renderer = gpuRenderer as unknown as THREE.WebGLRenderer;
    } else {
      const requestedInitial = initialQuality;
      const attempts: readonly { readonly basic: boolean; readonly power: WebGLPowerPreference }[] = [
        { basic: false, power: initialQuality === 'ultra_low' ? 'low-power' : 'high-performance' },
        { basic: true, power: 'default' },
        { basic: true, power: 'low-power' },
      ];
      let created: THREE.WebGLRenderer | null = null;
      let lastError: unknown = null;
      let usedFallback = false;
      for (const attempt of attempts) {
        if (attempt.basic) {
          initialQuality = 'ultra_low';
          this.qualityPreset = 'ultra_low';
        }
        try {
          created = new THREE.WebGLRenderer({
            // Canvas MSAA is immutable, and any preset can switch to direct rendering. WebXR also reads this flag
            // for its own framebuffer, so without it a headset that starts above 'low' would get no MSAA.
            // Disable on 'ultra_low' and on iOS fast presets to avoid ANGLE Metal 4x MSAA IOSurface memory pressure.
            antialias: initialQuality !== 'ultra_low' && !(isIOS && isFastPreset(initialQuality)),
            // Only preserve the drawing buffer during deterministic frame capture; keeping it on for
            // normal users doubles backbuffer memory and causes black frames/context loss on mobile Safari.
            preserveDrawingBuffer: isCapture(),
            powerPreference: attempt.power,
          });
          usedFallback = attempt.basic;
          break;
        } catch (err) {
          lastError = err;
        }
      }
      if (!created) throw lastError instanceof Error ? lastError : new Error(String(lastError));
      this.renderer = created;
      // Skip synchronous gl.getShaderInfoLog / gl.getProgramInfoLog pipeline flushes on every program compile in prod.
      this.renderer.debug.checkShaderErrors = !import.meta.env.PROD;
      if (usedFallback && requestedInitial !== 'ultra_low') {
        initialQuality = 'low';
        this.qualityPreset = 'low';
      }
      if (options.autoQuality && !isFastPreset(initialQuality) && isSoftwareWebGL(this.renderer)) {
        initialQuality = 'low';
        this.qualityPreset = 'low';
      } else if (options.autoQuality && initialQuality === 'high' && isIntegratedDesktopGpu(this.renderer)) {
        initialQuality = 'medium';
        this.qualityPreset = 'medium';
      }
      targetFormat = targetOptions(this.renderer, samples);
      this.createGpuTimer();
      const { domElement } = this.renderer;
      const { signal } = this.contextEvents;
      domElement.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        this.particlePass?.invalidate();
        this.setContextLost(true);
      }, { signal });
      domElement.addEventListener('webglcontextrestored', () => {
        this.setContextLost(false);
        // The old queries went with the context.
        this.createGpuTimer();
        const rebakeInterior = this.interiorBakedOnce;
        this.interiorBakedOnce = false;
        setInteriorReflectionEnvMap(null);
        setDevirReflectionEnvMap(null);
        this.interiorPmrem?.dispose();
        this.interiorPmrem = null;
        this.devirPmrem?.dispose();
        this.devirPmrem = null;
        this.interiorCubeTarget?.dispose();
        this.interiorCubeTarget = null;
        this.interiorCubeCamera = null;
        this.disposeNearShadow();
        // Hook three's new shadow map before the set binds it.
        this.staticShadowCache?.install(this.renderer);
        this.visibility.bindShadowMap(this.renderer);
        this.sun.shadow.map?.dispose();
        this.sun.shadow.map = null;
        // Break GPU OOM / Windows TDR crash loops by stepping down one quality tier after context loss.
        const saferTier: QualityPreset | null = this.qualityPreset === 'ultra' || this.qualityPreset === 'high'
          ? 'medium'
          : this.qualityPreset === 'medium'
            ? 'low'
            : null;
        if (saferTier) this.switchTierTo(saferTier);
        this.skyDirty = true;
        this.resetEnvironments();
        this.visibility.invalidateShadows();
        this.render();
        if (rebakeInterior) this.bakeInteriorReflection();
      }, { signal });
    }

    if (this.webgpu) {
      const info = this.webgpuAdapterInfo;
      const adapterLabel = [info?.description, info?.vendor, info?.architecture].filter(Boolean).join(' · ');
      this.rendererSummary = adapterLabel ? `WebGPU · ${adapterLabel}` : 'WebGPU';
    } else {
      const gpuName = readWebGLRendererName(this.renderer);
      this.rendererSummary = gpuName ? `WebGL2 · ${gpuName}` : 'WebGL2';
    }

    this.renderer.toneMapping = rendererCurveFor(initialQuality);
    // Update the headset pose before our visibility pass, once per stereo frame.
    this.renderer.xr.cameraAutoUpdate = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = QUALITY[initialQuality].shadows;
    // three r187 removed PCFSoftShadowMap. PCFShadowMap is now the soft filter.
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // `render` asks for a new map when the last one no longer holds (WebGLRenderer).
    if (!this.webgpu) this.renderer.shadowMap.autoUpdate = false;
    if (this.isTouchDevice) {
      const { deviceMemory: memory } = navigator as Navigator & { deviceMemory?: number };
      this.touchCap = touchPixelRatioCap({ memory, gpu: this.webgpu ? this.webgpuAdapterClassification?.label : readWebGLRendererName(this.renderer) });
    }
    // Near things first, so that the depth test drops what stands behind them before it is shaded.
    this.renderer.setOpaqueSort(compareOpaque);
    this.renderer.setClearColor(0x0b0a0d, 1);
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(fov, 16 / 9, 0.35, 5600);
    this.camera.position.set(150, 46, 96);
    this.camera.lookAt(-20, 14, 0);

    // The scene is an identity container. Re-composing it would force every
    // static descendant to multiply its world matrix on every pass.
    this.scene.matrixAutoUpdate = false;
    this.scene.fog = new THREE.FogExp2(0xffffff, 0.0004);
    if (this.webgpu) {
      this.skyBaker = null;
      this.envSkyBaker = null;
      this.envRig = null;
      this.pmrem = null;
    } else {
      const formatType = targetFormat!.type;
      this.formatType = formatType;
      const [skyW, skyH] = skyDimensions(initialQuality);
      this.skyBaker = createSkyBaker(formatType, skyW, skyH);
      const [envW, envH] = initialQuality === 'high' || initialQuality === 'ultra'
        ? [1024, 512]
        : initialQuality === 'medium'
          ? [512, 256]
          : [256, 128];
      this.envSkyBaker = createSkyBaker(formatType, envW, envH);
      this.envRig = createEnvironmentRig(this.envSkyBaker);
      this.skyUniforms.uSkyMap.value = this.skyBaker.target.texture;
      this.skyUniforms.uSkyDecode.value = this.skyBaker.decode;
      this.pmrem = environmentGenerator(this.renderer, formatType);
    }

    this.materials = createMaterialLibrary(this.renderer, toMaterialQuality(initialQuality));
    enableFlagstoneRelief(this.materials.courtyardPavement);
    this.terrain = options.terrain === false
      ? null
      : buildJerusalemTerrain(this.materials, this.skyUniforms, {
          ...options.terrain,
          vegetation: options.terrain?.vegetation ?? (initialQuality === 'ultra_low' ? 0.25 : isIOS && isFastPreset(initialQuality) ? 0.45 : !isCapture() && isFastPreset(initialQuality) ? 0.6 : 1),
        });

    if (this.webgpu) {
      this.tslBridge = this.webgpu.createTslBridge({
        skyUniforms: this.skyUniforms,
        groundAerialUniforms: this.terrain?.aerialUniforms ?? null,
        terrainClearUniforms: this.terrain?.clearUniforms ?? null,
      });
    } else {
      this.tslBridge = null;
    }

    this.receive(this.scene);
    this.scene.add(this.streaks.mesh);
    this.sky = createSkyDome(this.skyUniforms, SKY_RADIUS);
    this.scene.add(this.sky);

    this.sun = new THREE.DirectionalLight(0xffffff, 1);
    this.sun.castShadow = QUALITY[initialQuality].shadows;
    // `render` asks for a new map when the last one no longer holds (WebGPURenderer).
    if (this.webgpu) {
      this.sun.shadow.autoUpdate = false;
      // Keep a handle to the same TSL node Three would create, so a resize can invalidate its bindings.
      this.sun.shadow.shadowNode = this.webgpu.createShadowNode(this.sun);
    }
    this.sun.shadow.bias = -0.00025;
    this.sun.shadow.normalBias = 0.08;
    this.sun.shadow.radius = 1.6;
    this.scene.add(this.sun, this.sun.target);
    this.webgpuPost = this.webgpu ? this.webgpu.createPostProcessing(this.scene, this.camera, CONTACT_BOX, this.sun) : null;
    this.hemisphere = new THREE.HemisphereLight(0xffffff, 0xffffff, 0.2);
    this.scene.add(this.hemisphere);
    const shFromTuples = (tuples: readonly (readonly [number, number, number])[]): THREE.SphericalHarmonics3 => {
      const sh = new THREE.SphericalHarmonics3();
      for (let i = 0; i < 9; i++) {
        const [r, g, b] = tuples[i]!;
        sh.coefficients[i]!.set(r, g, b);
      }
      return sh;
    };
    const shSetFromTuples = (set: SanctuaryRadiositySet) => ({
      ulam: shFromTuples(set.ulam),
      heichal: shFromTuples(set.heichal),
      devir: shFromTuples(set.devir),
    });
    this.shByEra = {
      mishkan: shSetFromTuples(ERA_SANCTUARY_RADIOSITY_SH.mishkan),
      givon: shSetFromTuples(ERA_SANCTUARY_RADIOSITY_SH.givon),
      shiloh: shSetFromTuples(ERA_SANCTUARY_RADIOSITY_SH.shiloh),
      bayis_rishon: shSetFromTuples(ERA_SANCTUARY_RADIOSITY_SH.bayis_rishon),
      bayis_sheni_ezra: shSetFromTuples(ERA_SANCTUARY_RADIOSITY_SH.bayis_sheni_ezra),
      bayis_sheni: shSetFromTuples(ERA_SANCTUARY_RADIOSITY_SH.bayis_sheni),
      bayis_shlishi: shSetFromTuples(ERA_SANCTUARY_RADIOSITY_SH.bayis_shlishi),
    };
    this.interiorRadiositySh = this.shByEra.bayis_shlishi.heichal.clone();
    // Three.js r188 replaced LightProbe with LightProbeGrid / LightProbeGridWebGL backed by a 1x1x21 HalfFloat Data3DTexture atlas.
    this.interiorRadiosityAtlas = new THREE.Data3DTexture(new Uint16Array(21 * 4), 1, 1, 21);
    this.interiorRadiosityAtlas.format = THREE.RGBAFormat;
    this.interiorRadiosityAtlas.type = THREE.HalfFloatType;
    this.interiorRadiosityAtlas.minFilter = THREE.LinearFilter;
    this.interiorRadiosityAtlas.magFilter = THREE.LinearFilter;
    this.packRadiosityAtlas(this.interiorRadiositySh);
    if (this.webgpu) {
      this.interiorRadiosity = this.webgpu.createRadiosityProbe(this.interiorRadiosityAtlas);
    } else {
      const grid = new LightProbeGridWebGL(RADIOSITY_GRID_SPAN, RADIOSITY_GRID_SPAN, RADIOSITY_GRID_SPAN, 1, 1, 1);
      grid.texture = this.interiorRadiosityAtlas;
      grid.intensity = 0;
      this.interiorRadiosity = grid;
    }
    this.interiorRadiosity.name = 'sanctuary-radiosity-probe';
    this.interiorRadiosity.visible = false;
    this.scene.add(this.interiorRadiosity);

    // Hook the far sun pass first, so that the set's wrapper (which switches the caster layers on) runs around it.
    this.staticShadowCache = this.webgpu ? null : new StaticShadowCache({
      scene: this.scene,
      light: this.sun,
      // Captures stay three's own draw, frame for frame. A headset pose is new in every frame.
      usable: () => !this.visibility.exact && !this.renderer.xr.isPresenting && !this.disposed && !this.contextLost && !this.gpuPaused,
      revision: () => `${this.visibility.getEra()}|${this.qualityPreset}`,
    });
    this.staticShadowCache?.install(this.renderer);
    this.visibility = new VisibilitySet(this.scene, this.renderer);
    this.visibility.exact = isCapture();
    this.visibility.fitShadow = (region) => this.fitShadow(region);
    if (this.terrain) {
      this.scene.add(this.terrain.group);
      freezeStaticTransforms(this.terrain.group);
      this.visibility.add(this.terrain.group);
    }
    this.floraSwapper = null;
    this.floraDeferred = Boolean(options.deferSculptedFlora);
    if (options.azarahBeams ?? true) this.addAzarahBeams();

    this.composerTargetFormat = targetFormat;
    this.bloom = {
      enabled: false,
      strength: 0.25,
      radius: 0.55,
      threshold: 2.4,
      setSize() {},
      dispose() {},
    };
    if (!this.webgpu && !isFastPreset(initialQuality)) {
      this.ensureComposer();
    }

    if (timeOfDay) this.setTimeOfDay(timeOfDay);
    this.setWeather('clear', false);
    this.setQuality(initialQuality);
    this.update(0, 0);
  }

  /** Lazily construct the WebGL2 EffectComposer pipeline only when medium/high/ultra quality is active. */
  private ensureComposer(): void {
    if (this.webgpu || this.composer || !this.composerTargetFormat) return;
    const targetFormat = this.composerTargetFormat;
    // Only the scene draw needs MSAA and depth: ParticleRenderPass owns that target. The composer's own target is
    // single-sample HDR without depth, and only ContactShadePass writes it, so its second target is never allocated.
    const target = new THREE.WebGLRenderTarget(16, 16, { type: targetFormat.type, depthBuffer: false });
    this.composer = new EffectComposer(this.renderer, target);
    const chain: PostChain = { color: null };
    this.particlePass = new ParticleRenderPass(this.scene, this.camera, chain, targetFormat);
    this.particlePass.exact = this.visibility.exact;
    this.composer.addPass(this.particlePass);
    this.contactPass = new ContactShadePass(this.particlePass, this.camera, chain, targetFormat.type);
    this.contactShade = this.contactPass;
    this.composer.addPass(this.contactPass);
    // The shafts are drawn and added inside ContactShadePass, at a quarter of the size.
    this.godrays = new GodraysPass(this.particlePass, this.camera, targetFormat.type);
    this.contactPass.shafts = this.godrays;
    const prevStrength = this.bloom.strength;
    const prevThreshold = this.bloom.threshold;
    const prevEnabled = this.bloom.enabled;
    const bloom = new ChainBloomPass(chain, targetFormat.type, prevStrength, 0.55, prevThreshold);
    this.bloom = bloom;
    this.bloom.enabled = prevEnabled;
    this.composer.addPass(bloom);
    // Bloom blend, filmic grade, tone mapping, sRGB and FXAA, in two full-size draws.
    this.filmicGrade = new FilmicGradePass(chain, bloom, targetFormat.type === THREE.UnsignedByteType);
    this.composer.addPass(this.filmicGrade);
    // Sync current sun direction to freshly allocated passes.
    const p = this.light;
    const sunDir = this.skyUniforms.uSunDirection.value;
    this.contactPass.setSunDirection(sunDir, p.moon);
    const grStrength = p.moon > 0.5 ? 0 : (0.14 + 0.16 * p.beams) * (1 - 0.55 * SHARED_WEATHER.uRain.value);
    this.godrays.setSun(sunDir, this.sun.color, grStrength);
  }

  get timeOfDay(): TimeOfDay { return this.preset; }

  get quality(): QualityPreset { return this.qualityPreset; }

  /**
   * Trade picture quality for speed. Takes effect in the next frame and may be called at any time. `chosen`: the viewer
   * asked for this tier, so heat neither leaves it nor goes back to the one before.
   */
  setQuality(preset: QualityPreset, chosen = false): void {
    if (chosen) {
      this.tierChosen = true;
      this.heatTiers.length = 0;
    }
    const ratio = this.effectiveRatio();
    const passes = this.activePostProfile();
    const prevSky = skyDimensions(this.qualityPreset);
    const nextSky = skyDimensions(preset);
    const resizeSky = prevSky[0] !== nextSky[0] || prevSky[1] !== nextSky[1]
      || isFastPreset(this.qualityPreset) !== isFastPreset(preset);
    this.qualityPreset = preset;
    // Before anything draws under the new tier: a pipeline of the WebGPU back end reads the tone mapping when it is built.
    const mapping = rendererCurveFor(preset);
    if (this.renderer.toneMapping !== mapping) {
      this.renderer.toneMapping = mapping;
      // The two curves need different exposures, so do not ease from one to the other.
      this.exposureSnapped = false;
    }
    this.setInterior(this.interior);
    SHARED_DETAIL_MAPS.pomScale.value = isFastPreset(preset) ? 0 : 1;
    SHARED_DETAIL_MAPS.groundDetail.value = isFastPreset(preset) ? 0 : 1;
    SHARED_DETAIL_MAPS.herodianDetail.value = preset === 'ultra_low' ? 0 : 1;
    SHARED_DETAIL_MAPS.highDetail.value = (preset === 'high' || preset === 'ultra') ? 1 : 0;
    this.updateInteriorRadiosity();
    if ((preset === 'high' || preset === 'ultra') && !this.dust) {
      this.dust = createAzarahDustMotes();
      if (this.tslBridge) this.dustSprites = this.dust.sprites();
      this.scene.add(this.dustSprites ?? this.dust.mesh);
    }
    if (this.dust) {
      if (preset === 'high' || preset === 'ultra') this.updateDust(this.skyUniforms.uTime.value);
      else (this.dustSprites ?? this.dust.mesh).visible = false;
    }
    this.resetGovernor(ratio, passes);
    if (resizeSky) {
      this.skyBaker?.resize(nextSky[0], nextSky[1]);
      const [envW, envH] = preset === 'high' || preset === 'ultra'
        ? [1024, 512]
        : preset === 'medium'
          ? [512, 256]
          : [256, 128];
      this.envSkyBaker?.resize(envW, envH);
      this.skyDirty = true;
      this.resetEnvironments();
      if (!this.visibility.exact) this.scene.traverse((part) => {
        if (part instanceof THREE.Mesh && part.geometry.hasAttribute('aSlice')) setFireSlices(part, isFastPreset(preset));
      });
    }
    const q = QUALITY[preset];
    this.sun.castShadow = q.shadows;
    this.renderer.shadowMap.enabled = q.shadows;
    this.sizeShadowMap();
    this.materials.setQuality(toMaterialQuality(preset));
    if (isFastPreset(preset) && (this.interiorPmrem || this.devirPmrem)) {
      setInteriorReflectionEnvMap(null);
      setDevirReflectionEnvMap(null);
      this.interiorPmrem?.dispose();
      this.interiorPmrem = null;
      this.devirPmrem?.dispose();
      this.devirPmrem = null;
      this.interiorBakedOnce = false;
    }
    if (!this.usesDualScaleShadow()) {
      this.disposeNearShadow();
    }
    this.visibility.detailScale = q.detailScale;
    this.visibility.setTriangleBudget?.(preset, this.renderer.xr.isPresenting);
    this.terrain?.setCoarse(q.coarseTerrain);
    this.terrain?.setNearGroundCoverVisible(...nearGroundCoverFor(preset));
    if (!this.floraDeferred) {
      const f = this.applyFloraQuality(preset);
      const imp = this.hydrateImpostors();
      this.floraTask = Promise.all([f, imp]).then(() => undefined);
    }
    this.visibility.refreshCasters();
    this.visibility.invalidateShadows();
    // Casters, their detail and the map size may all differ under the new tier.
    this.staticShadowCache?.invalidate();
    if (!this.webgpu && !isFastPreset(preset)) this.ensureComposer();
    this.switchBloom();
    this.applyAdaptivePost();
    this.resize(...this.fixedSize);
  }

  /**
   * Bloom follows the tier. On a hot device a tier does not bring it back once it is off: it returns when the heat governor
   * gives the passes back.
   */
  private switchBloom(): void {
    this.bloom.enabled = QUALITY[this.qualityPreset].bloom && (this.bloom.enabled || !this.heat?.active);
  }

  /** Give the shadow map the size of the tier, or half of it while the device is hot. */
  private sizeShadowMap(): void {
    const { shadows, shadowMap } = QUALITY[this.qualityPreset];
    const { shadow } = this.sun;
    if (shadows && shadowMap > 0) {
      const wanted = this.heat?.postLevel ? Math.max(1024, shadowMap / 2) : shadowMap;
      const size = Math.min(wanted, getRendererMaxTextureSize(this.renderer));
      if (shadow.mapSize.x !== size) {
        shadow.mapSize.set(size, size);
        if (this.webgpu) {
          // ShadowNode resizes its target on the next draw, destroying the old depth texture. In r188
          // NodeMaterialObserver compares only the dimensions, so a cached draw that missed the intervening
          // size would reuse a destroyed binding. LightsNode also keys on the shadow node's version.
          if (shadow.map && shadow.shadowNode) shadow.shadowNode.needsUpdate = true;
          shadow.needsUpdate = true;
        } else {
          shadow.map?.dispose();
          shadow.map = null;
        }
      }
    } else if (!this.webgpu && shadow.map) {
      shadow.map.dispose();
      shadow.map = null;
    }
  }

  /** Await any in-flight lazy sculpted flora swap (used by deterministic captures). */
  waitForSculptedAssets(): Promise<void> {
    return this.floraTask;
  }

  /** Lazily upgrade far hillside LOD meshes to 1-quad 8x8 hemi-octahedral impostors (0 B startup). */
  private hydrateImpostors(): Promise<void> {
    if (!this.terrain || typeof document === 'undefined') return Promise.resolve();
    const tier: 'mob' | 'full' = this.qualityPreset === 'ultra_low' || this.qualityPreset === 'low' ? 'mob' : 'full';
    if (this.impostorsHydrated && this.impostorTier === tier) return Promise.resolve();
    if (this.impostorsHydrated) {
      for (const item of this.impostorOwned) item.dispose();
      this.impostorOwned.length = 0;
    }
    this.impostorsHydrated = true;
    this.impostorTier = tier;
    const t = this.terrain;
    return import('../builders/jerusalemCity')
      .then((m) => m.upgradeTerrainImpostors(
        t.group, this.qualityPreset, t.clearUniforms, this.impostorOwned,
        (mesh) => {
          // Calibrate date palm impostor bounds & alpha cutout against all 37 planted palms at 74 m (< 12% cov, <= 4 px crown shift).
          if (mesh.userData.impostorArchetype === 'judean_date_palm') {
            const b = (mesh.material as THREE.Material).userData?.tsl?.uImpBounds as { value: THREE.Vector4 } | undefined;
            if (b) b.value.set(5.40, 4.90, 0.54, 8);
          }
          this.tslBridge?.upgradeObject(mesh);
        }, () => this.disposed || this.impostorTier !== tier, this.webgpu ? undefined : this.warm,
      ))
      .then((ok) => { if (ok && !this.disposed) this.visibility.invalidateShadows(); })
      .catch(() => {});
  }

  /** Lazily load `sculptedOrnamentLoader` only when `high`/`ultra` sculpted flora is requested (0 B startup). */
  private async applyFloraQuality(preset: QualityPreset): Promise<void> {
    if (!this.terrain || this.disposed) return;
    if (preset !== 'high' && preset !== 'ultra') {
      if (this.floraSwapper) await this.floraSwapper.setQuality(preset);
      return;
    }
    if (!this.floraSwapper) {
      const mod = await importOptionalChunk(/sculptedOrnamentLoader/i, () => import('../builders/sculptedOrnamentLoader'));
      if (!mod?.createSculptedAssetSwapper) {
        console.warn('[scene] sculptedOrnamentLoader unavailable; keeping procedural flora fallback.');
        return;
      }
      if (this.disposed || !this.terrain) return;
      if (!this.floraSwapper) this.floraSwapper = mod.createSculptedAssetSwapper(this.terrain.group);
    }
    await this.floraSwapper.setQuality(this.qualityPreset);
  }

  /** Trigger deferred sculpted flora GLB swap & lazy 8x8 hemi-octahedral impostor upgrade after Frame 1. */
  hydrateSculptedFlora(): Promise<void> {
    if (!this.floraDeferred) return this.impostorsHydrated ? this.floraTask : (this.floraTask = this.hydrateImpostors());
    this.floraDeferred = false;
    this.floraTask = Promise.all([this.hydrateImpostors(), this.applyFloraQuality(this.qualityPreset)]).then(() => undefined);
    return this.floraTask;
  }

  /** Skip expensive contact-shade (GTAO) and godray passes for the single fast opening paint frame. */
  setBootFastFrame(on: boolean): void {
    this.bootFastFrame = on;
  }

  /**
   * Start the link of each shader of `scope` in the variant that the frame draws: with the lights, fog and environment of
   * the scene, and for the linear HDR target of the composer. Hidden descendants count too.
   */
  linkShaders(scope: THREE.Object3D): Promise<unknown> | undefined {
    if (this.disposed || this.contextLost || this.gpuPaused) return undefined;
    const renderer = this.webgpu?.renderer ?? this.renderer;
    // r188 compiles argument one. Argument three supplies the real lights, fog and environment.
    const submit = () => renderer.compileAsync(scope, this.camera, this.scene);
    if (this.webgpu) {
      this.tslBridge?.syncFrame();
      return this.webgpuPost ? this.webgpuPost.withSceneTarget(submit) : submit();
    }
    if (!this.particlePass || isFastPreset(this.qualityPreset)) return submit();
    const previous = this.renderer.getRenderTarget();
    const face = this.renderer.getActiveCubeFace();
    const mip = this.renderer.getActiveMipmapLevel();
    try {
      this.renderer.setRenderTarget(this.particlePass.sceneTarget);
      return submit();
    } finally {
      this.renderer.setRenderTarget(previous, face, mip);
    }
  }

  /**
   * Run `draw` without the meshes of its main pass, and return those meshes. Shadows and effects are drawn. The shaders of
   * the meshes can then be linked side by side, where a plain first frame waits for one after the other.
   */
  rehearse(draw: () => void): THREE.Object3D[] {
    const { renderer, scene, camera } = this;
    const real = renderer.renderBufferDirect;
    const parts = new Set<THREE.Object3D>();
    renderer.renderBufferDirect = (...args) => {
      if (args[0] === camera && args[1] === scene) parts.add(args[4]);
      else real(...args);
    };
    try {
      draw();
    } finally {
      renderer.renderBufferDirect = real;
    }
    return [...parts];
  }

  /** Send one texture to the GPU before a frame needs it. */
  uploadTexture(texture: THREE.Texture): void {
    if (!this.disposed && !this.contextLost) (this.webgpu?.renderer ?? this.renderer).initTexture(texture);
  }

  /** Submit only the opening shaders (or an explicit subtree). Never wait for this on the paint path. */
  async prewarmShadersAsync(target?: THREE.Object3D): Promise<void> {
    if (this.disposed || this.contextLost || this.gpuPaused || this.qualityPreset === 'ultra_low'
      || (typeof window !== 'undefined' && isCapture())) return;
    if (typeof (this.webgpu?.renderer ?? this.renderer).compileAsync !== 'function') return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!this.webgpu && this.renderer.getContext?.()?.isContextLost?.()) return;
      const scope = target ?? new THREE.Group();
      if (!target) {
        // r188 traverses even hidden descendants synchronously on WebGL. Borrow only these leaves
        // without reparenting them, disturbing visibility, or updating their world matrices.
        scope.matrixWorldAutoUpdate = false;
        scope.children.push(this.sky);
        for (const mesh of this.terrain?.openingMeshes ?? []) {
          if (mesh.visible) scope.children.push(mesh);
        }
      }
      // `linkShaders` restores the state of the renderer before this yields to a draw.
      await Promise.race([this.linkShaders(scope), new Promise<void>((resolve) => { timer = setTimeout(resolve, 1500); })]);
    } catch {
      // Best effort only. A lost device or unavailable program leaves compilation to the normal draw.
    } finally {
      clearTimeout(timer);
    }
  }

  /** Current adaptive post-pass profile for the active quality preset, backend, and governor step level. */
  private activePostProfile(): AdaptivePostProfile {
    return adaptivePostProfile(this.qualityPreset, this.activeBackend, Math.max(this.governor.postLevel, this.heat?.postLevel ?? 0));
  }

  /** Apply adaptive post-pass step-down / recovery symmetrically across WebGL2 and WebGPU. */
  private applyAdaptivePost(): void {
    const q = QUALITY[this.qualityPreset];
    const post = this.activePostProfile();
    if (this.webgpu) {
      this.syncWebgpuPost(this.renderer.xr.isPresenting);
      return;
    }
    if (this.contactShade && this.contactPass) {
      const enabled = q.contactSamples > 0 && post.contactShadeEnabled;
      this.contactShade.enabled = enabled;
      this.particlePass!.shareDepth = enabled;
      this.contactPass.setResolutionScale(post.contactShadeScale);
      if (q.contactSamples) this.contactShade.updateGtaoMaterial({ samples: q.contactSamples });
    }
  }

  /** Bring the WebGPU effects in step with the quality, adaptive post level, the light and the headset. Nothing happens on WebGL2. */
  private syncWebgpuPost(stereo: boolean): void {
    const { contactSamples } = QUALITY[this.qualityPreset];
    const post = this.activePostProfile();
    const contactOn = !stereo && contactSamples > 0 && post.contactShadeEnabled;
    // Only the contact pipeline has a godray node, just as ContactShadePass owns the WebGL2 shafts.
    const godraysOn = contactOn && post.godraysEnabled
      && this.visibility.exteriorVisible && this.interior < 0.25 && this.light.moon < 0.5;
    const strength = godraysOn ? (0.14 + 0.16 * this.light.beams) * (1 - 0.55 * SHARED_WEATHER.uRain.value)
      * shaftFade(this.camera, this.skyUniforms.uSunDirection.value, this.shaftAt) : 0;
    this.webgpuPost?.setEffects({
      bloom: {
        enabled: !stereo && !isFastPreset(this.qualityPreset) && this.bloom.enabled,
        strength: this.bloom.strength,
        radius: this.bloom.radius,
        threshold: this.bloom.threshold,
      },
      grade: !stereo && !isFastPreset(this.qualityPreset),
      contactShade: {
        enabled: contactOn,
        samples: contactSamples,
        resolutionScale: post.contactShadeScale,
      },
      sunDirection: this.skyUniforms.uSunDirection.value,
      moon: this.light.moon,
      interior: this.interior,
      godrays: {
        enabled: shouldRenderGodrays(strength),
        strength,
        resolutionScale: post.godraysScale,
      },
      ssr: {
        enabled: !stereo && post.ssrEnabled,
        resolutionScale: post.ssrScale,
      },
      ssgi: {
        enabled: !stereo && post.ssgiEnabled,
        resolutionScale: post.ssgiScale,
      },
      airLightGain: stereo ? 0 : this.computeAirLightGain(),
    });
  }

  private computeAirLightGain(): number {
    if (this.studioEnvironmentActive || this.visibility.getEra() !== 'bayis_shlishi') return 0;
    const duskW = THREE.MathUtils.smoothstep(SHARED_FIRE_LIGHTS.uLampGlow.value, 0.22, 0.95);
    const outW = 1 - THREE.MathUtils.smoothstep(this.interior, 0.2, 0.75);
    const weatherBoost = 1 + 0.55 * SHARED_WEATHER.uRain.value;
    return 0.018 * duskW * outW * weatherBoost;
  }

  setTimeOfDay(name: TimeOfDay): void {
    this.preset = name;
    this.solarHour = hourForTimeOfDay(name);
    this.applyPreset(PRESETS[name], name);
  }

  /** The hour of the solar clock, `[0, 24)`, as last set. */
  getSolarHour(): number { return this.solarHour; }

  /**
   * Set the sky for any hour of the day. Sun or moon, colours, fog, exposure, lamp glow and reflections move
   * smoothly between the presets. At the hour of a preset, that preset applies exactly.
   */
  setSolarHour(hour: number): void {
    const h = normalizeSolarHour(hour);
    let i = 1;
    while (i < SOLAR_KEYFRAMES.length - 1 && h >= SOLAR_KEYFRAMES[i]![0]) i++;
    const [h0, from] = SOLAR_KEYFRAMES[i - 1]!;
    const [h1, to] = SOLAR_KEYFRAMES[i]!;
    const t = (h - h0) / (h1 - h0);
    if (from === to || t < 1e-6) this.applySolarKey(from);
    else if (t > 1 - 1e-6) this.applySolarKey(to);
    else this.blendSolarKey(from, to, THREE.MathUtils.smoothstep(t, 0, 1));
    this.solarHour = h;
  }

  private applySolarKey(key: SolarKey): void {
    this.preset = key === 'deep_night' ? 'twilight' : key === 'golden_hour' ? 'tamid_afternoon' : key;
    this.applyPreset(SOLAR_PRESETS[key], key);
  }

  /** The light between two presets, 0..1. Reflections follow in fine steps only in exact capture mode. */
  blendTimeOfDay(from: TimeOfDay, to: TimeOfDay, amount: number): void {
    this.blendSolarKey(from, to, amount);
  }

  private blendSolarKey(from: SolarKey, to: SolarKey, amount: number): void {
    const nearKey = amount < 0.5 ? from : to;
    this.preset = nearKey === 'deep_night' ? 'twilight' : nearKey === 'golden_hour' ? 'tamid_afternoon' : nearKey;
    const fromPreset = SOLAR_PRESETS[from];
    const toPreset = SOLAR_PRESETS[to];
    if (!this.visibility.exact) {
      // Live scrubbing smoothly blends sky/sun/fog every frame while snapping the PMREM cubemap to the nearest
      // solar keyframe so live 24h sweeps never churn GPU framebuffers or shader pipelines.
      this.applyPreset(mixPresets(fromPreset, toPreset, amount, this.mixedLight), nearKey, SOLAR_PRESETS[nearKey]);
      return;
    }
    const steps = 16;
    const step = Math.round(amount * steps);
    const key = step === 0 ? from : step === steps ? to : (SOLAR_KEYS.indexOf(from) * SOLAR_KEYS.length + SOLAR_KEYS.indexOf(to)) * steps + step;
    // Bake from the exact step, so that frames drawn in any order match.
    const light = typeof key === 'number'
      ? mixPresets(fromPreset, toPreset, step / steps, this.stepLight) : SOLAR_PRESETS[key];
    this.applyPreset(mixPresets(fromPreset, toPreset, amount, this.mixedLight), key, light);
  }

  private disposeStudioEnvironment(): void {
    if (!this.studioEnvTarget) return;
    if (this.scene.environment === this.studioEnvTarget.texture) this.scene.environment = null;
    this.studioEnvTarget.dispose();
    this.studioEnvTarget = null;
  }

  private applyStudioLightingOverrides(): void {
    this.scene.environmentIntensity = STUDIO_ENVIRONMENT_INTENSITY;
    this.hemisphere.color.setRGB(...STUDIO_HEMISPHERE_SKY);
    this.hemisphere.groundColor.setRGB(...STUDIO_HEMISPHERE_GROUND);
    this.hemisphere.intensity = STUDIO_HEMISPHERE_INTENSITY;
    this.interiorRadiosity.intensity = 0;
  }

  /** Switch between the outdoor solar PMREM and the warm Sanctuary-rotunda PMREM for Keilim 3D Studio. */
  setStudioEnvironment(active: boolean): void {
    if (this.disposed) return;
    if (active === this.studioEnvironmentActive) {
      if (active && !this.studioEnvTarget && !this.contextLost) this.selectEnvironment();
      return;
    }
    this.studioEnvironmentActive = active;
    if (active) {
      this.selectEnvironment();
      this.applyStudioLightingOverrides();
      this.targetExposure = this.light.exposure * this.toneProfile().exposure;
      if (!this.exposureSnapped || isCapture()) {
        this.currentExposure = this.targetExposure;
        this.exposureSnapped = true;
      }
      this.renderer.toneMappingExposure = this.currentExposure;
    } else {
      if (isFastPreset(this.qualityPreset)) this.disposeStudioEnvironment();
      this.applyPreset(this.light, this.environmentKey, this.environmentLight);
    }
  }

  private resetEnvironments(): void {
    this.disposeStudioEnvironment();
    this.scene.environment = null;
    for (const env of this.environments.values()) env.dispose();
    this.environments.clear();
    this.selectEnvironment();
  }

  private selectEnvironment(): void {
    if (this.contextLost) return;
    if (this.studioEnvironmentActive) {
      if (!this.studioEnvTarget) {
        const studioSize = isFastPreset(this.qualityPreset) ? 128 : 256;
        this.studioEnvTarget = this.webgpu
          ? this.webgpu.bakeStudioEnvironment(studioSize)
          : bakeStudioEnvironment(this.pmrem!, studioSize);
      }
      this.scene.environment = this.studioEnvTarget.texture;
      return;
    }
    const key = this.environmentKey;
    let env = this.environments.get(key);
    if (env) {
      // Refresh LRU insertion order.
      this.environments.delete(key);
      this.environments.set(key, env);
      if (this.scene.environment === env.texture) return;
    } else {
      // Cap cached PMREM cubemaps (LRU eviction + dispose) in both live and exact modes.
      while (this.environments.size >= MAX_CACHED_ENVIRONMENTS) {
        const oldestKey = this.environments.keys().next().value;
        if (oldestKey === undefined) break;
        const oldest = this.environments.get(oldestKey);
        this.environments.delete(oldestKey);
        if (oldest && oldest.texture !== this.scene.environment) {
          oldest.dispose();
        } else if (oldest) {
          this.scene.environment = null;
          oldest.dispose();
        }
      }
      // Bake using the shared scratch uniforms and persistent rig. Cap envSize at 256 (128 on low).
      const sky = this.envSkyUniforms;
      this.setSky(sky, this.environmentLight);
      adaptSkylight(sky, this.environmentLight.stars);
      const envSize = isFastPreset(this.qualityPreset) ? 128 : 256;
      env = this.webgpu && this.tslBridge
        ? this.webgpu.bakeEnvironment(sky, this.tslBridge, envSize)
        : bakeEnvironment(this.renderer, this.pmrem!, this.envSkyBaker!, this.envRig!, sky, envSize);
      this.environments.set(key, env);
    }
    this.scene.environment = env.texture;
  }

  private setSky(u: SkyUniforms, p: Preset): void {
    bearingVector(p.bearing, p.elevation, u.uSunDirection.value);
    bearingVector(p.glowBearing, p.glowElevation, u.uGlowDirection.value);
    u.uSunRadiance.value.setRGB(...p.sunColor).multiplyScalar(p.sunIntensity);
    u.uZenith.value.setRGB(...p.zenith);
    u.uMiddle.value.setRGB(...p.middle);
    u.uHorizonSun.value.setRGB(...p.horizonSun);
    u.uHorizonAnti.value.setRGB(...p.horizonAnti);
    SHARED_HORIZON_UNIFORMS.uGlowDirection.value.copy(u.uGlowDirection.value);
    SHARED_HORIZON_UNIFORMS.uHorizonSun.value.copy(u.uHorizonSun.value);
    SHARED_HORIZON_UNIFORMS.uHorizonAnti.value.copy(u.uHorizonAnti.value);
    u.uGlow.value.setRGB(...p.glow);
    u.uCloudLit.value.setRGB(...p.cloudLit);
    u.uCloudShade.value.setRGB(...p.cloudShade);
    u.uDisc.value.set(p.discRadiance, p.discSize, p.moon);
    u.uClouds.value = p.clouds;
    u.uStars.value = p.stars;
    u.uMist.value.set(...p.mistColor, p.mist);
  }

  private applyPreset(p: Preset, key: SolarKey | number, environmentLight = p): void {
    const prevKey = this.environmentKey;
    this.light = p;
    this.environmentKey = key;
    this.environmentLight = environmentLight;
    if (prevKey !== key) this.interiorProbeDirty = true;
    const u = this.skyUniforms;
    this.setSky(u, p);
    SHARED_WEATHER.uCloudCover.value = p.clouds * (1 - p.moon);
    const nightFactor = THREE.MathUtils.clamp(p.stars, 0, 1);
    SHARED_NIGHT_WARM.value.set(0.46 * nightFactor, 0.27 * nightFactor, 0.11 * nightFactor);
    SHARED_NIGHT_MOON.value.set(0.16 * nightFactor, 0.20 * nightFactor, 0.28 * nightFactor);
    this.skyDirty = true;
    this.sun.color.setRGB(...p.sunColor);
    this.sun.intensity = p.sunIntensity;
    this.placeSun();

    const fog = this.scene.fog as THREE.FogExp2;
    const haze = fog.color.copy(u.uHorizonAnti.value).lerp(u.uHorizonSun.value, 0.3);
    fog.density = p.fogDensity;
    if (SHARED_WEATHER.uRain.value) this.applyWeatherLight();
    this.hemisphere.color.copy(u.uMiddle.value).lerp(haze, 0.4);
    keepChroma(this.hemisphere.color, skylightChroma(p.stars));
    this.skyFill.copy(this.hemisphere.color);
    // Warm sunlit Jerusalem limestone bounce: prevent cool midday sky haze from draining underside warmth.
    this.sunTint.copy(u.uSunRadiance.value).multiplyScalar(0.18).add(haze);
    this.sunTint.setRGB(
      Math.min(this.sunTint.r, 1.35),
      Math.min(this.sunTint.g, 1.25),
      Math.min(this.sunTint.b, 1.15),
    );
    this.hemisphere.groundColor.setRGB(0.74, 0.62, 0.45).multiply(this.sunTint);

    this.selectEnvironment();

    this.bloom.strength = p.bloom;
    this.bloom.threshold = p.bloomThreshold;

    const a = this.atmosphere;
    a.sunDirection.copy(u.uSunDirection.value);
    a.sunRadiance.copy(u.uSunRadiance.value);
    a.ambientRadiance.copy(u.uMiddle.value).lerp(haze, 0.5);
    a.beamStrength = p.beams;
    a.lampGlow = p.lampGlow;
    SHARED_FIRE_LIGHTS.uLampGlow.value = p.lampGlow;
    for (const effect of this.effects) effect.setAtmosphere(a);
    for (const listener of this.lightListeners) listener(a);
    for (const beam of this.beams) this.applyBeam(beam);
    this.pruneRoomLights();
    for (const light of this.roomLights.keys()) this.lightRoom(light);
    this.setInterior(this.interior);
    if (this.studioEnvironmentActive) this.applyStudioLightingOverrides();
    this.contactPass?.setSunDirection(u.uSunDirection.value, p.moon);
    const grStrength = p.moon > 0.5 ? 0 : (0.14 + 0.16 * p.beams) * (1 - 0.55 * SHARED_WEATHER.uRain.value);
    this.godrays?.setSun(u.uSunDirection.value, this.sun.color, grStrength);
  }

  /** Whether the camera sees the gold of the Sanctuary, from inside or through the open cutaway. */
  private get sanctuaryInView(): boolean {
    return this.interior > 0.05 || this.visibility.cutawayOpen;
  }

  /**
   * Mark the Sanctuary reflection probes as out of date without baking now. The next `update()` that has the Sanctuary
   * in view bakes them, so a caller can change the hour or the era outdoors and leave the bake
   * until it is needed. With `soon` the next frame indoors bakes them even when a bake has only just ended or time stands still.
   */
  public invalidateInteriorReflection(soon = false): void {
    if (this.disposed) return;
    this.interiorProbeDirty = true;
    if (soon) this.lastInteriorBakeTime = -Infinity;
  }

  /**
   * Bake a live HDR CubeCamera -> PMREM reflection cubemap inside the Sanctuary once (zero per-frame cost),
   * replacing the static procedural goldenRoom fallback on all interior gilded surfaces (including brushed inFloor).
   */
  bakeInteriorReflection(position?: THREE.Vector3Like): boolean {
    if (this.disposed || this.contextLost || (!this.webgpu && !this.pmrem) || isFastPreset(this.qualityPreset)) return false;
    // Defer the synchronous 12-face Sanctuary CubeCamera bake while the camera is completely outdoors
    // (avoiding ~35 interior-only shader compiles at cold boot); it bakes immediately upon entering.
    if (!position && !this.sanctuaryInView) {
      this.interiorProbeDirty = true;
      return false;
    }
    performance.mark('interior-reflection-bake');
    const { heichal, devir, shell } = this.visibility.getSanctuaryProbePositions();
    const heichalPos = position ? new THREE.Vector3(position.x, position.y, position.z) : heichal;
    if (this.webgpu) {
      const prevInterior = this.interior;
      const prevCurrentExposure = this.currentExposure;
      const prevTargetExposure = this.targetExposure;
      const prevExposureSnapped = this.exposureSnapped;
      const prevToneExposure = this.renderer.toneMappingExposure;
      const prevRadiosity = this.interiorRadiosity.intensity;
      const prevRadiosityVisible = this.interiorRadiosity.visible;
      try {
        this.visibility.withProbeVisibility(() => {
          this.setInterior(1);
          // Intensity 0 alone keeps the radiosity out of the probe. The grid stays in the light list, so the bake
          // draws with the same programs as the frame.
          this.interiorRadiosity.intensity = 0;
          setInteriorReflectionEnvMap(null);
          setDevirReflectionEnvMap(null);
          clearRoomProbes();
          // Refresh the sky and neutral room together so probes never accumulate red reflections.
          if (this.skyDirty) {
            this.tslBridge?.invalidateSky(...skyDimensions(this.qualityPreset));
            this.lastSkyBakeTime = this.skyUniforms.uTime.value;
            this.skyDirty = false;
          }
          this.tslBridge?.syncFrame();
          // One walk for both cubes: nothing moves between them on this path.
          const baked = this.withWorldMatrices(
            () => this.webgpu!.bakeInteriorProbes(this.scene, heichalPos, position ? null : devir));
          const oldPmrem = this.interiorPmrem;
          const oldDevir = this.devirPmrem;
          this.interiorPmrem = baked.heichal as unknown as THREE.WebGLRenderTarget;
          setInteriorReflectionEnvMap(baked.heichal.texture);
          if (!position) placeRoomProbes(this.visibility.getEra(), heichalPos, devir);
          if (baked.devir) {
            this.devirPmrem = baked.devir as unknown as THREE.WebGLRenderTarget;
            setDevirReflectionEnvMap(baked.devir.texture);
          }
          oldPmrem?.dispose();
          if (baked.devir) oldDevir?.dispose();
          this.interiorBakedOnce = true;
          this.interiorProbeDirty = false;
          this.lastInteriorBakeTime = this.skyUniforms.uTime.value;
        });
        return true;
      } catch {
        return false;
      } finally {
        this.setInterior(prevInterior);
        this.interiorRadiosity.intensity = prevRadiosity;
        this.interiorRadiosity.visible = prevRadiosityVisible;
        this.currentExposure = prevCurrentExposure;
        this.targetExposure = prevTargetExposure;
        this.exposureSnapped = prevExposureSnapped;
        this.renderer.toneMappingExposure = prevToneExposure;
      }
    }
    if (!this.interiorCubeTarget || !this.interiorCubeCamera) {
      this.interiorCubeTarget = new THREE.WebGLCubeRenderTarget(256, {
        type: this.formatType,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter,
      });
      this.interiorCubeCamera = new THREE.CubeCamera(0.3, 120, this.interiorCubeTarget);
      this.interiorCubeCamera.name = 'sanctuary-interior-probe';
    }
    const prevTarget = this.renderer.getRenderTarget();
    const prevShadowAuto = this.renderer.shadowMap.autoUpdate;
    const prevShadowNeeds = this.renderer.shadowMap.needsUpdate;
    const prevInterior = this.interior;
    const prevCurrentExposure = this.currentExposure;
    const prevTargetExposure = this.targetExposure;
    const prevExposureSnapped = this.exposureSnapped;
    const prevToneExposure = this.renderer.toneMappingExposure;
    const prevRadiosity = this.interiorRadiosity.intensity;
    const prevRadiosityVisible = this.interiorRadiosity.visible;
    const prevShadowBox = this.shadowBox.clone();
    const prevShadowFocused = this.shadowFocused;
    const prevSkyPos = this.sky.position.clone();
    const prevHeichalEnv = this.interiorPmrem?.texture ?? null;
    const prevDevirEnv = this.devirPmrem?.texture ?? null;
    let committed = false;
    try {
      if (this.skyDirty && this.skyBaker) {
        this.skyBaker.bake(this.renderer, this.skyUniforms);
        this.lastSkyBakeTime = this.skyUniforms.uTime.value;
        this.skyDirty = false;
      }
      this.visibility.withProbeVisibility(() => {
        // Match interior skylight/environment attenuation inside the sealed Sanctuary.
        this.setInterior(1);
        // Intensity 0 alone keeps the radiosity out of the probe. The grid stays in the light list, so the six faces
        // draw with the same programs as the frame and compile nothing new.
        this.interiorRadiosity.intensity = 0;
        // Seed with neutral goldenRoom during capture so repeated re-bakes never compound energy into themselves.
        setInteriorReflectionEnvMap(null);
        setDevirReflectionEnvMap(null);
        clearRoomProbes();
        if (QUALITY[this.qualityPreset].shadows) {
          this.shadowBox.copy(shell).intersect(this.visibility.shadowBounds);
          if (this.shadowBox.isEmpty()) this.shadowBox.copy(shell);
          this.shadowFocused = true;
          this.fitShadow(this.shadowBox);
          // CubeCamera renders 6 faces; shadowMap.needsUpdate clears after face 0 so all faces share one Sanctuary shadow map.
          this.renderer.shadowMap.autoUpdate = false;
          this.renderer.shadowMap.needsUpdate = true;
        } else {
          this.renderer.shadowMap.autoUpdate = false;
          this.renderer.shadowMap.needsUpdate = false;
        }
        this.sky.position.copy(heichalPos);
        this.interiorCubeCamera!.position.copy(heichalPos);
        // One walk for the six faces (the sky and the sun have just moved), not one per face.
        this.withWorldMatrices(() => this.interiorCubeCamera!.update(this.renderer, this.scene));
        const nextPmrem = this.pmrem!.fromCubemap(this.interiorCubeTarget!.texture);
        let nextDevir: THREE.WebGLRenderTarget | null = null;
        if (!position) {
          // Bake a dedicated Kodesh HaKodashim (Devir) probe reflecting the Aron & Paroches accurately.
          this.sky.position.copy(devir);
          this.interiorCubeCamera!.position.copy(devir);
          this.withWorldMatrices(() => this.interiorCubeCamera!.update(this.renderer, this.scene));
          nextDevir = this.pmrem!.fromCubemap(this.interiorCubeTarget!.texture);
        }
        const oldPmrem = this.interiorPmrem;
        const oldDevir = this.devirPmrem;
        this.interiorPmrem = nextPmrem;
        setInteriorReflectionEnvMap(nextPmrem.texture);
        if (!position) placeRoomProbes(this.visibility.getEra(), heichalPos, devir);
        if (nextDevir) {
          this.devirPmrem = nextDevir;
          setDevirReflectionEnvMap(nextDevir.texture);
        } else if (prevDevirEnv) {
          setDevirReflectionEnvMap(prevDevirEnv);
        }
        oldPmrem?.dispose();
        if (nextDevir) oldDevir?.dispose();
        this.interiorBakedOnce = true;
        this.interiorProbeDirty = false;
        this.lastInteriorBakeTime = this.skyUniforms.uTime.value;
        committed = true;
      });
      return true;
    } catch {
      if (!committed) {
        setInteriorReflectionEnvMap(prevHeichalEnv);
        setDevirReflectionEnvMap(prevDevirEnv);
      }
      return false;
    } finally {
      this.setInterior(prevInterior);
      this.interiorRadiosity.intensity = prevRadiosity;
      this.interiorRadiosity.visible = prevRadiosityVisible;
      this.currentExposure = prevCurrentExposure;
      this.targetExposure = prevTargetExposure;
      this.exposureSnapped = prevExposureSnapped;
      this.renderer.toneMappingExposure = prevToneExposure;
      this.sky.position.copy(prevSkyPos);
      // The PMREM targets hold the result. The 256 HDR cube (about 4 MB with its mips and depth) is made again at
      // the next bake, which comes only after the hour, the era or the quality has changed.
      this.interiorCubeTarget?.dispose();
      this.interiorCubeTarget = null;
      this.interiorCubeCamera = null;
      this.shadowBox.copy(prevShadowBox);
      this.shadowFocused = prevShadowFocused;
      this.placeSun();
      this.visibility.invalidateShadows();
      this.renderer.setRenderTarget(prevTarget);
      this.renderer.shadowMap.autoUpdate = prevShadowAuto;
      this.renderer.shadowMap.needsUpdate = prevShadowNeeds;
    }
  }

  private toneProfile(): ToneProfile {
    return toneProfileFor(this.qualityPreset, this.light.stars);
  }

  /**
   * Adjust for a camera inside a building. Sky light does not pass through
   * walls, but image-based light ignores them. 1 lowers it and sets the
   * exposure for rooms. Animate 0..1 as the camera crosses a doorway.
   */
  setInterior(amount: number): void {
    this.interior = THREE.MathUtils.clamp(amount, 0, 1);
    if (this.studioEnvironmentActive) {
      this.applyStudioLightingOverrides();
      this.targetExposure = this.light.exposure * this.toneProfile().exposure;
      if (!this.exposureSnapped || isCapture()) {
        this.currentExposure = this.targetExposure;
        this.exposureSnapped = true;
      }
      this.renderer.toneMappingExposure = this.currentExposure;
      return;
    }
    const p = this.light;
    const tone = this.toneProfile();
    const dim = lerp(tone.ambient, 0.34, this.interior);
    // The fast tiers have no bounce pass. There, by day and out of doors, a part of the light of the sky comes as light
    // from sunlit limestone instead, so that shade is warm and not a muddy grey.
    const stone = isFastPreset(this.qualityPreset) ? (1 - THREE.MathUtils.clamp(p.stars, 0, 1)) * (1 - this.interior) : 0;
    const low = 1 - THREE.MathUtils.smoothstep(p.elevation, ...STONE_FILL.high);
    // Mobile golden-hour sun-vs-sky contrast (`low` / `medium`): keep shadowed colonnades sculpted without wet floors.
    const isMobileContrast = this.qualityPreset === 'low' || this.qualityPreset === 'medium';
    const golden = isMobileContrast
      ? (1 - THREE.MathUtils.clamp(p.stars, 0, 1)) * (1 - THREE.MathUtils.smoothstep(p.elevation, 12, 32)) * (1 - this.interior)
      : 0;
    this.scene.environmentIntensity = p.environment * dim * (1 - lerp(...STONE_FILL.fromSky, low) * stone) * (1 - 0.18 * golden);
    this.hemisphere.intensity = p.hemisphere * dim * (1 + lerp(...STONE_FILL.gain, low) * stone) * (1 - 0.16 * golden);
    this.sun.intensity = p.sunIntensity * (1 - 0.46 * SHARED_WEATHER.uRain.value)
      * (1 + (this.qualityPreset === 'low' ? 0.18 : this.qualityPreset === 'medium' ? 0.14 : 0) * golden);
    this.hemisphere.color.copy(this.skyFill);
    const luma = this.skyFill.r * 0.2126 + this.skyFill.g * 0.7152 + this.skyFill.b * 0.0722;
    this.hemisphere.color.lerp(this.stoneFill.setRGB(...STONE_FILL.tint).multiplyScalar(luma), STONE_FILL.warm * stone);
    this.targetExposure = lerp(p.exposure, p.exposureIndoors, this.interior) * tone.exposure;
    if (!this.exposureSnapped || isCapture()) {
      this.currentExposure = this.targetExposure;
      this.exposureSnapped = true;
    }
    // Always restore base exposure so callers (e.g. flythrough.applySurroundings) multiplying
    // by grade or cut factors are strictly idempotent and can never decay exposure toward 0.
    this.renderer.toneMappingExposure = this.currentExposure;
    this.updateInteriorRadiosity();
  }

  /** Pack 9 L2 SphericalHarmonics3 coefficients into the 1x1x21 HalfFloat LightProbeGrid atlas (7 sub-volumes × 3 padded slices). */
  private packRadiosityAtlas(sh: THREE.SphericalHarmonics3): void {
    const flat = this.interiorRadiosityScalars;
    for (let i = 0; i < 9; i++) {
      const c = sh.coefficients[i]!;
      flat[i * 3] = c.x;
      flat[i * 3 + 1] = c.y;
      flat[i * 3 + 2] = c.z;
    }
    const data = this.interiorRadiosityAtlas.image.data as Uint16Array;
    for (let t = 0; t < 7; t++) {
      const src = t * 4;
      const r = THREE.DataUtils.toHalfFloat(flat[src]!);
      const g = THREE.DataUtils.toHalfFloat(flat[src + 1]!);
      const b = THREE.DataUtils.toHalfFloat(flat[src + 2]!);
      const a = src + 3 < 27 ? THREE.DataUtils.toHalfFloat(flat[src + 3]!) : 0;
      for (let s = 0; s < 3; s++) {
        const dst = (t * 3 + s) * 4;
        data[dst] = r;
        data[dst + 1] = g;
        data[dst + 2] = b;
        data[dst + 3] = a;
      }
    }
    this.interiorRadiosityAtlas.needsUpdate = true;
  }

  /**
   * Where the probe grid lights. `true`: the whole world, as it always did while it was lit, so the court seen through
   * the Ulam gets the same light as before and no edge of the grid ever shows on a floor. `false`: a 1 m box 100 km
   * below the ground, which no pixel reaches, so outdoors no pixel reads the probe atlas. The grid only has
   * intensity while it lights the world.
   */
  private placeRadiosityGrid(lit: boolean): void {
    if (this.radiosityGridLit === lit) return;
    this.radiosityGridLit = lit;
    const grid = this.interiorRadiosity as RadiosityGrid;
    const span = lit ? RADIOSITY_GRID_SPAN : 1;
    grid.position.set(0, lit ? 0 : -RADIOSITY_GRID_SPAN, 0);
    grid.width = span;
    grid.height = span;
    grid.depth = span;
    grid.updateBoundingBox();
  }

  /** Smoothly blend Cycles-baked L2 SH multi-bounce radiosity across Ulam, Heichal, and Devir. */
  private updateInteriorRadiosity(camX?: number): void {
    if (this.interior <= 0.001 || isFastPreset(this.qualityPreset)) {
      this.interiorRadiosity.intensity = 0;
      if (isFastPreset(this.qualityPreset)) {
        this.interiorRadiosity.visible = false;
      } else {
        // From medium up the grid stays in the light list at all times. So crossing the Ulam doorway never changes
        // the number of probe grids, and never makes every lit material compile again. At intensity 0 it adds
        // nothing, and parked out of reach it costs one bounds test per pixel.
        this.placeRadiosityGrid(false);
        this.interiorRadiosity.visible = true;
      }
      return;
    }
    this.placeRadiosityGrid(true);
    this.interiorRadiosity.visible = true;
    const { heichal, devir } = this.visibility.getSanctuaryProbePositions();
    const x = camX ?? this.eye.x;
    const ulamX = heichal.x + (heichal.x - devir.x);
    const era = this.visibility.getEra();
    const eraSh = this.shByEra[era] ?? this.shByEra.bayis_shlishi;
    let a = eraSh.heichal;
    let b = eraSh.heichal;
    let t = 0;
    let seg = 'h';
    if (x > heichal.x) {
      a = eraSh.heichal;
      b = eraSh.ulam;
      t = THREE.MathUtils.clamp((x - heichal.x) / Math.max(1e-3, ulamX - heichal.x), 0, 1);
      seg = 'u';
    } else {
      a = eraSh.heichal;
      b = eraSh.devir;
      t = THREE.MathUtils.clamp((heichal.x - x) / Math.max(1e-3, heichal.x - devir.x), 0, 1);
      seg = 'd';
    }
    const key = `${era}:${seg}:${Math.round(t * 200)}`;
    if (key !== this.lastRadiosityKey) {
      this.lastRadiosityKey = key;
      const coeffs = this.interiorRadiositySh.coefficients;
      for (let i = 0; i < 9; i++) {
        coeffs[i]!.lerpVectors(a.coefficients[i]!, b.coefficients[i]!, t);
      }
      this.packRadiosityAtlas(this.interiorRadiositySh);
    }
    const dayFactor = THREE.MathUtils.clamp(1 - this.light.stars, 0, 1);
    this.interiorRadiosity.intensity = this.interior * (0.28 + 0.24 * dayFactor);
  }

  /** Add a fire, flame or incense effect to the scene and keep it in step with time and light. */
  addEffect<T extends AnimatedEffect>(effect: T, parent: THREE.Object3D = this.scene): T {
    this.effects.add(effect);
    effect.setAtmosphere(this.atmosphere);
    parent.add(effect.object);
    return effect;
  }

  /** Tell `listener` the light of the hour, now and at every change. */
  onAtmosphere(listener: (state: AtmosphereState) => void): void {
    this.lightListeners.add(listener);
    listener(this.atmosphere);
  }

  removeEffect(effect: AnimatedEffect): void {
    this.effects.delete(effect);
    this.release(effect.object);
    effect.dispose();
  }

  /** Call `update(elapsed)` on anything else each frame: water materials, moving figures. */
  addAnimated<T extends { update(elapsed: number): void }>(item: T): T {
    this.animated.add(item);
    const controller = item as { group?: THREE.Group; getEra?: unknown; eraGroup?: THREE.Group };
    if (controller.getEra && controller.group) this.visibility.watchChildren(controller.group);
    if (controller.eraGroup) this.visibility.watchChildren(controller.eraGroup);
    return item;
  }

  removeAnimated(item: { update(elapsed: number): void }): void { this.animated.delete(item); }

  /**
   * Prepare every part once, when it comes into the scene. This follows insertions, so it includes lazy modules and
   * what they add later under a hidden era. No per-frame scene walk.
   */
  private receive(part: THREE.Object3D): void {
    if (part.hasEventListener('childadded', this.onPart)) return;
    part.addEventListener('childadded', this.onPart);
    part.addEventListener('childremoved', this.onPartRemoved);
    const { geometry, material } = part as THREE.Mesh;
    if (material && !Array.isArray(material)) markLightLayer(material);
    this.particlePass?.trackObject(part);
    if (material && !this.tslBridge) {
      if (Array.isArray(material)) material.forEach(bindRoomProbes);
      else bindRoomProbes(material);
    }
    if (geometry?.hasAttribute('aSlice')) {
      setFireSlices(part as THREE.Mesh, isFastPreset(this.qualityPreset) && !this.visibility.exact);
    }
    if (geometry && !this.checked.has(geometry)) {
      this.checked.add(geometry);
      mendNormals(geometry);
      if (!Array.isArray(material)) markShore(geometry, material);
    }
    if (this.tslBridge && material && geometry) {
      this.tslBridge.upgradeObject(part);
    }
    const light = part as THREE.PointLight;
    if (light.isPointLight && light.decay === ROOM_DECAY) {
      this.roomLights.set(light, { power: light.intensity, reach: light.distance });
      this.lightRoom(light);
    }
    const { children } = part;
    for (let i = 0; i < children.length; i++) this.receive(children[i]!);
  }

  /** Detach listeners and drop cached references when an object subtree leaves the scene graph. */
  private release(part: THREE.Object3D): void {
    this.particlePass?.untrackObject(part);
    part.traverse((node) => {
      node.removeEventListener('childadded', this.onPart);
      node.removeEventListener('childremoved', this.onPartRemoved);
      if ((node as THREE.PointLight).isPointLight) {
        this.roomLights.delete(node as THREE.PointLight);
      }
    });
  }

  /** Drop any room lights whose ancestor chain no longer connects to this scene. */
  private pruneRoomLights(): void {
    if (this.roomLights.size === 0) return;
    for (const light of this.roomLights.keys()) {
      let cur: THREE.Object3D | null = light;
      let connected = false;
      while (cur) {
        if (cur === this.scene) {
          connected = true;
          break;
        }
        cur = cur.parent;
      }
      if (!connected) this.roomLights.delete(light);
    }
  }

  /** After dark the light of the Ulam reaches out through its high doorway and over the steps. */
  private lightRoom(light: THREE.PointLight): void {
    const { power, reach } = this.roomLights.get(light)!;
    light.intensity = power * this.light.rooms;
    light.distance = light.name.endsWith('Ulam') ? lerp(reach, ULAM_REACH, this.light.stars) : reach;
  }

  /**
   * Shaft of light from one high window (chalonei shekufim atumim). It leans
   * with the sun but always enters the room and falls, even when the sun is
   * not on that side: those shafts are weaker, as light from open sky is.
   */
  addWindowBeam(options: WindowBeamOptions): SunbeamHandle {
    const { position, inward, width = 1.4, height = 3.8, length = 17, strength = 0.32 } = options;
    const into = new THREE.Vector3(inward.x, 0, inward.z).normalize();
    const mesh = new THREE.Mesh(
      createSunbeamGeometry(length, height * 0.5, height * 0.78, width / height),
      createVolumetricSunbeamMaterial({ strength, softness: 1.9, dust: 0.75 }));
    mesh.position.set(position.x, position.y, position.z);
    mesh.material.uniforms.uSeed!.value = position.x * 0.37 + position.z * 0.11;
    const direction = new THREE.Vector3();
    return this.registerBeam({
      mesh, strength,
      aim: (sun) => {
        direction.copy(into).multiplyScalar(0.85).addScaledVector(sun, -0.5).addScaledVector(DOWN, 0.42);
        // Keep at least a little inward travel, so the shaft never grazes the wall.
        const inwardPart = direction.dot(into);
        if (inwardPart < 0.35) direction.addScaledVector(into, 0.35 - inwardPart);
        mesh.quaternion.setFromUnitVectors(DOWN, direction.normalize());
        return 0.5 + 0.5 * Math.max(0, -sun.dot(into));
      },
    });
  }

  private addAzarahBeams(): void {
    const rand = seededRandom(310);
    const specs: { foot: THREE.Vector3; length: number; r0: number; r1: number; strength: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const length = 105 + rand() * 40;
      const radius = 3.2 + rand() * 4;
      const foot = new THREE.Vector3(lerp(-26, 30, rand()), 2, lerp(-24, 24, (i + rand() * 0.7) / 6));
      specs.push({ foot, length, r0: radius * 0.6, r1: radius * 1.5, strength: 0.015 + rand() * 0.011 });
    }
    // Two grand ceremonial shafts slanting across the 40-amah Ulam portal & eastern axial steps at dawn/afternoon.
    for (const [fx, fy, fz, rad, strength] of [
      [-23, 12, 0, 6.2, 0.026],
      [16, 4, 0, 5.4, 0.02],
    ] as const) {
      specs.push({ foot: new THREE.Vector3(fx, fy, fz), length: 118, r0: rad * 0.55, r1: rad * 1.65, strength });
    }
    // Batch all 8 shafts into 1 BufferGeometry + 1 ShaderMaterial (cuts 7 draw calls & 7 shader switches).
    const parts: THREE.BufferGeometry[] = [];
    const offsets: { start: number; count: number; foot: THREE.Vector3; length: number }[] = [];
    let cursor = 0;
    let avgStrength = 0;
    for (const s of specs) {
      const g = createSunbeamGeometry(s.length, s.r0, s.r1);
      const count = g.getAttribute('position').count;
      offsets.push({ start: cursor, count, foot: s.foot, length: s.length });
      cursor += count;
      avgStrength += s.strength;
      parts.push(g);
    }
    avgStrength /= specs.length;
    const merged = mergeGeometries(parts, false)!;
    for (const g of parts) g.dispose();
    const posAttr = merged.getAttribute('position') as THREE.BufferAttribute;
    const basePos = new Float32Array(posAttr.array);
    const mat = createVolumetricSunbeamMaterial({ softness: 3.3, dust: 0.63 });
    mat.uniforms.uSeed!.value = 1.7;
    const mesh = new THREE.Mesh(merged, mat);
    const fall = new THREE.Vector3();
    const invQ = new THREE.Quaternion();
    const localFoot = new THREE.Vector3();
    this.registerBeam({
      mesh,
      strength: avgStrength,
      aim: (sun) => {
        mesh.position.set(0, 0, 0);
        mesh.quaternion.setFromUnitVectors(DOWN, fall.copy(sun).negate());
        invQ.copy(mesh.quaternion).invert();
        const dst = posAttr.array as Float32Array;
        for (const o of offsets) {
          localFoot.copy(o.foot).applyQuaternion(invQ);
          const ox = localFoot.x;
          const oy = localFoot.y + o.length;
          const oz = localFoot.z;
          const end = (o.start + o.count) * 3;
          for (let k = o.start * 3; k < end; k += 3) {
            dst[k] = basePos[k]! + ox;
            dst[k + 1] = basePos[k + 1]! + oy;
            dst[k + 2] = basePos[k + 2]! + oz;
          }
        }
        posAttr.needsUpdate = true;
        merged.computeBoundingSphere();
        return 1;
      },
    });
  }

  private registerBeam(beam: Beam): SunbeamHandle {
    beam.mesh.name = 'sunbeam';
    beam.mesh.renderOrder = 30;
    this.beams.add(beam);
    this.scene.add(beam.mesh);
    this.applyBeam(beam);
    return {
      object: beam.mesh,
      remove: () => {
        this.beams.delete(beam);
        beam.mesh.removeFromParent();
        beam.mesh.geometry.dispose();
        beam.mesh.material.dispose();
      },
    };
  }

  private applyBeam(beam: Beam): void {
    const p = this.light;
    const facing = beam.aim(this.skyUniforms.uSunDirection.value);
    const u = beam.mesh.material.uniforms;
    u.uStrength!.value = beam.strength * p.beams * facing;
    (u.uColor!.value as THREE.Color).setRGB(...p.sunColor).multiplyScalar(2.4);
    beam.mesh.visible = p.beams > 0;
  }

  private applyMountShadowBounds(): void {
    if (this.mountShadowMode === 'herodian') {
      this.shadowBox.min.copy(HERODIAN_SHADOW_MIN);
      this.shadowBox.max.copy(HERODIAN_SHADOW_MAX);
    } else {
      this.shadowBox.min.set(-PLATFORM_HALF - 4, APPROACH_LEVEL, -PLATFORM_HALF - 4);
      this.shadowBox.max.set(PLATFORM_HALF + 4, 109 * AMAH + 1, PLATFORM_HALF + 4);
    }
  }

  /** Adapt the base shadow frustum between the tight square platform and Herod's expanded enclosure. */
  setMountShadowMode(mode: MountTerrainMode): void {
    if (this.mountShadowMode === mode) return;
    this.mountShadowMode = mode;
    if (!this.shadowFocused) {
      this.applyMountShadowBounds();
      this.placeSun();
    }
  }

  /**
   * Limit shadows to a smaller region for close shots, which makes them
   * sharper. Call without arguments to cover the active mount platform again.
   */
  focusShadow(center?: THREE.Vector3Like, radius = 40): void {
    if (center) {
      this.shadowFocused = true;
      this.shadowBox.min.set(center.x - radius, Math.max(center.y - radius, APPROACH_LEVEL), center.z - radius);
      this.shadowBox.max.set(center.x + radius, center.y + radius, center.z + radius);
    } else {
      this.shadowFocused = false;
      this.applyMountShadowBounds();
    }
    this.placeSun();
  }

  /** Keep the light's orientation independent of camera motion. */
  private placeSun(): void {
    const direction = this.skyUniforms.uSunDirection.value;
    if (this.drawnSun.equals(direction) && this.drawnBox.equals(this.shadowBox)) return;
    this.drawnSun.copy(direction);
    this.drawnBox.copy(this.shadowBox);
    this.visibility.shadowBounds.copy(this.shadowBox);
    const center = this.shadowBox.getCenter(this.sun.target.position);
    this.sun.position.copy(center).addScaledVector(direction, 420);
    this.sun.target.updateMatrixWorld();
    this.sun.updateMatrixWorld();
    this.shadowView.lookAt(this.sun.position, center, UP).setPosition(this.sun.position).invert();
    this.shadowSeen.copy(this.shadowBox).applyMatrix4(this.shadowView);
    this.visibility.invalidateShadows();
    this.fitShadow(this.shadowBox);
  }

  private usesNearShadow(): boolean {
    return !this.webgpu
      && !this.renderer.xr.isPresenting
      && QUALITY[this.qualityPreset].shadows
      && (this.qualityPreset === 'high' || this.qualityPreset === 'ultra');
  }

  /** Dual-scale near cascade on WebGPU High/Ultra and shared single-pass WebXR (`medium+`). */
  private usesWebGpuNearShadow(): boolean {
    return Boolean(
      this.webgpu
      && QUALITY[this.qualityPreset].shadows
      && (this.qualityPreset === 'high' || this.qualityPreset === 'ultra' || (this.renderer.xr.isPresenting && this.qualityPreset === 'medium')),
    );
  }

  private usesXrSharedNearShadow(): boolean {
    return !this.webgpu
      && this.renderer.xr.isPresenting
      && QUALITY[this.qualityPreset].shadows
      && !isFastPreset(this.qualityPreset);
  }

  private usesDualScaleShadow(): boolean {
    return this.usesNearShadow() || this.usesWebGpuNearShadow() || this.usesXrSharedNearShadow();
  }

  private disposeNearShadow(): void {
    SHARED_NEAR_SHADOW.uParams.value.x = 0;
    this.nearShadowTarget?.depthTexture?.dispose();
    this.nearShadowTarget?.dispose();
    this.nearShadowTarget = null;
    this.webgpuNearCascade?.dispose();
    this.webgpuNearCascade = null;
    this.nearDepthMaterial?.dispose();
    this.nearDepthMaterial = null;
    this.nearShadowCam = null;
    this.nearFocusPos.set(1e9, 1e9, 1e9);
    this.nearShadowAge = 0;
    this.nearShadowSize = 0;
  }

  /** Draw both shadow maps again. `visibility.invalidateShadows` leaves the near one, which waits for the camera or for someone who moves. */
  redrawShadows(): void {
    this.visibility.invalidateShadows();
    this.nearFocusPos.set(1e9, 1e9, 1e9);
  }

  /** Render a texel-snapped near-focus shadow cascade (`24–36 m`) once per frame on WebGL2, WebGPU, and shared WebXR. */
  private updateNearShadow(cam: THREE.PerspectiveCamera, eye: THREE.Vector3): void {
    if (!this.usesDualScaleShadow() || this.interior >= 0.85 || this.sun.intensity <= 0.05) {
      SHARED_NEAR_SHADOW.uParams.value.x = 0;
      return;
    }
    const stereo = this.renderer.xr.isPresenting;
    const targetSize = this.qualityPreset === 'ultra' ? 2048 : 1536;
    const desiredSize = stereo ? 1024 : targetSize;
    if ((this.nearShadowTarget || this.webgpuNearCascade) && this.nearShadowSize !== desiredSize) {
      this.disposeNearShadow();
    }
    if (!this.nearShadowCam) {
      this.nearShadowCam = new THREE.OrthographicCamera(-36, 36, 36, -36, 1, 240);
      this.nearShadowCam.layers.set(2);
    }
    if (this.webgpu) {
      if (!this.webgpuNearCascade) {
        this.webgpuNearCascade = this.webgpu.createNearShadowCascade(desiredSize);
        this.nearShadowSize = desiredSize;
      }
    } else if (!this.nearShadowTarget || !this.nearDepthMaterial) {
      const depthTex = new THREE.DepthTexture(desiredSize, desiredSize, THREE.UnsignedIntType);
      depthTex.minFilter = THREE.NearestFilter;
      depthTex.magFilter = THREE.NearestFilter;
      depthTex.generateMipmaps = false;
      this.nearShadowTarget = new THREE.WebGLRenderTarget(desiredSize, desiredSize, {
        format: THREE.RedFormat,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        generateMipmaps: false,
        depthBuffer: true,
        stencilBuffer: false,
        depthTexture: depthTex,
      });
      this.nearShadowSize = desiredSize;
      this.nearDepthMaterial = new THREE.MeshDepthMaterial({ colorWrite: false, side: THREE.FrontSide });
    }
    const radius = stereo ? 24 : 36;
    const sunDir = this.skyUniforms.uSunDirection.value;
    cam.getWorldDirection(this.nearForward);
    this.nearForward.y = 0;
    if (this.nearForward.lengthSq() > 1e-4) this.nearForward.normalize();
    else this.nearForward.set(0, 0, -1);
    this.nearCenter.copy(eye).addScaledVector(this.nearForward, stereo ? 10 : 14);
    const sameSun = this.nearSunDir.equals(sunDir);
    const movedSq = this.nearCenter.distanceToSquared(this.nearFocusPos);
    if (!this.visibility.exact && sameSun && movedSq < 9) {
      if (!this.nearShadowHadMoving || ++this.nearShadowAge < 4) {
        SHARED_NEAR_SHADOW.uParams.value.x = 1;
        return;
      }
    }
    this.nearShadowAge = 0;
    // Snap focus center in light space to eliminate swimming/shimmering during camera pans.
    const nc = this.nearShadowCam;
    const dist = 120;
    nc.position.copy(this.nearCenter).addScaledVector(sunDir, dist);
    nc.up.copy(UP);
    nc.lookAt(this.nearCenter);
    nc.updateMatrixWorld();
    const texel = (radius * 2) / desiredSize;
    this.nearLightMat.copy(nc.matrixWorldInverse);
    this.nearTargetPos.copy(this.nearCenter).applyMatrix4(this.nearLightMat);
    this.nearTargetPos.x = Math.round(this.nearTargetPos.x / texel) * texel;
    this.nearTargetPos.y = Math.round(this.nearTargetPos.y / texel) * texel;
    this.nearTargetPos.applyMatrix4(nc.matrixWorld);
    nc.position.copy(this.nearTargetPos).addScaledVector(sunDir, dist);
    nc.lookAt(this.nearTargetPos);
    nc.left = -radius; nc.right = radius; nc.top = radius; nc.bottom = -radius;
    nc.near = 1; nc.far = dist * 2;
    if (this.webgpu) nc.coordinateSystem = THREE.WebGPUCoordinateSystem;
    nc.updateProjectionMatrix();
    nc.updateMatrixWorld();
    this.nearBox.setFromCenterAndSize(this.nearTargetPos, this.nearForward.set(radius * 2.2, 110, radius * 2.2));
    if (this.webgpu && this.webgpuNearCascade) {
      const prevXr = this.renderer.xr.enabled;
      this.renderer.xr.enabled = false;
      try {
        this.nearShadowHadMoving = this.visibility.withNearShadowCasters(this.nearBox, () => {
          this.webgpuNearCascade!.render(this.scene, nc);
        });
      } finally {
        this.renderer.xr.enabled = prevXr;
      }
      this.nearFocusPos.copy(this.nearCenter);
      this.nearSunDir.copy(sunDir);
      SHARED_NEAR_SHADOW.uMap.value = this.webgpuNearCascade.target.texture;
      SHARED_NEAR_SHADOW.uMatrix.value.multiplyMatrices(nc.projectionMatrix, nc.matrixWorldInverse);
      SHARED_NEAR_SHADOW.uParams.value.set(1, 1 / desiredSize, 0.00022, 0.028);
      return;
    }
    const prevTarget = this.renderer.getRenderTarget();
    const prevAuto = this.renderer.shadowMap.autoUpdate;
    const prevNeeds = this.renderer.shadowMap.needsUpdate;
    const prevAutoClear = this.renderer.autoClear;
    const prevOverride = this.scene.overrideMaterial;
    const prevBg = this.scene.background;
    const prevFog = this.scene.fog;
    const prevXr = this.renderer.xr.enabled;
    try {
      this.renderer.xr.enabled = false;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = false;
      this.renderer.autoClear = false;
      this.scene.overrideMaterial = this.nearDepthMaterial;
      this.scene.background = null;
      this.scene.fog = null;
      this.renderer.setRenderTarget(this.nearShadowTarget);
      this.renderer.clear(false, true, false);
      this.nearShadowHadMoving = this.visibility.withNearShadowCasters(this.nearBox, () => {
        this.renderer.render(this.scene, nc);
      });
      this.nearFocusPos.copy(this.nearCenter);
      this.nearSunDir.copy(sunDir);
      SHARED_NEAR_SHADOW.uMap.value = this.nearShadowTarget!.depthTexture!;
      SHARED_NEAR_SHADOW.uMatrix.value.multiplyMatrices(nc.projectionMatrix, nc.matrixWorldInverse);
      SHARED_NEAR_SHADOW.uParams.value.set(1, 1 / desiredSize, 0.00018, 0.025);
    } finally {
      this.renderer.xr.enabled = prevXr;
      this.scene.overrideMaterial = prevOverride;
      this.scene.background = prevBg;
      this.scene.fog = prevFog;
      this.renderer.autoClear = prevAutoClear;
      this.renderer.setRenderTarget(prevTarget);
      this.renderer.shadowMap.autoUpdate = prevAuto;
      this.renderer.shadowMap.needsUpdate = prevNeeds;
    }
  }

  /** Quantize the crop in light space. Leave space for the PCF taps and for
   * walking. Keep upstream casters between the receivers and the sun. */
  private fitShadow(region: THREE.Box3): number {
    const { camera, mapSize } = this.sun.shadow;
    const full = this.shadowSeen;
    let targetRegion = region;
    if (!this.shadowFocused && !this.usesNearShadow() && this.eye.y < 38) {
      const capR = 160;
      const clamped = this.nearBox.set(
        this.nearCenter.set(this.eye.x - capR, -36, this.eye.z - capR),
        this.nearTargetPos.set(this.eye.x + capR, region.max.y, this.eye.z + capR),
      ).intersect(region);
      if (!clamped.isEmpty()) targetRegion = clamped;
    }
    const crop = this.shadowCrop.copy(targetRegion).applyMatrix4(this.shadowView);
    const span = Math.max(crop.max.x - crop.min.x, crop.max.y - crop.min.y);
    const grid = span < 36 ? 2 : span < 100 ? 6 : 12;
    const pad = grid * 0.5;
    const left = Math.max(full.min.x, grid * Math.floor((crop.min.x - pad) / grid));
    const right = Math.min(full.max.x, grid * Math.ceil((crop.max.x + pad) / grid));
    const bottom = Math.max(full.min.y, grid * Math.floor((crop.min.y - pad) / grid));
    const top = Math.min(full.max.y, grid * Math.ceil((crop.max.y + pad) / grid));
    const far = -full.min.z + 5;
    if (camera.left !== left || camera.right !== right || camera.top !== top || camera.bottom !== bottom || camera.far !== far) {
      camera.left = left;
      camera.right = right;
      camera.bottom = bottom;
      camera.top = top;
      camera.near = 1;
      camera.far = far;
      camera.updateProjectionMatrix();
      this.visibility.invalidateShadows();
    }
    const texel = Math.max(right - left, top - bottom) / mapSize.x;
    this.sun.shadow.normalBias = THREE.MathUtils.clamp(texel * 0.65, 0.04, 0.14);
    return texel;
  }

  /** Film playback supplies absolute time only. VR also supplies a frame delta. */
  update(dt: number, elapsed: number): void {
    SHARED_WEATHER.uTime.value = elapsed;
    this.updateWeather(dt > 0 ? dt : Math.max(0, elapsed - this.skyUniforms.uTime.value));
    this.updateDust(elapsed);
    this.skyUniforms.uTime.value = elapsed;
    // Update the 3-slot shared dynamic firelight pool (zero extra PointLight constructors).
    const lamp = this.atmosphere.lampGlow;
    SHARED_FIRE_LIGHTS.uLampGlow.value = lamp;
    const fireGain = 0.28 + 1.55 * lamp;
    const posArr = SHARED_FIRE_LIGHTS.uPos.value;
    const colArr = SHARED_FIRE_LIGHTS.uCol.value;
    posArr[0]!.set(7 * AMAH, 13.8 * AMAH, 0);
    posArr[1]!.set(-8 * AMAH, 13.8 * AMAH, 8 * AMAH);
    posArr[2]!.set(-7 * AMAH, 13.8 * AMAH, -7 * AMAH);
    const f0 = 0.88 + 0.12 * Math.sin(elapsed * 5.7) * Math.cos(elapsed * 3.1);
    const f1 = 0.88 + 0.12 * Math.sin(elapsed * 5.7 + 2.1) * Math.cos(elapsed * 3.1 + 1.4);
    const f2 = 0.88 + 0.12 * Math.sin(elapsed * 5.7 + 4.2) * Math.cos(elapsed * 3.1 + 2.8);
    colArr[0]!.set(2.2 * fireGain * f0, 0.85 * fireGain * f0, 0.18 * fireGain * f0);
    colArr[1]!.set(1.3 * fireGain * f1, 0.48 * fireGain * f1, 0.10 * fireGain * f1);
    colArr[2]!.set(1.15 * fireGain * f2, 0.42 * fireGain * f2, 0.09 * fireGain * f2);
    // Smooth log-space eye adaptation in live sessions (deterministic captures snap immediately).
    if (!isCapture() && Math.abs(this.currentExposure - this.targetExposure) > 1e-4) {
      const prevExposure = this.currentExposure;
      const logCur = Math.log(Math.max(prevExposure, 1e-3));
      const logDst = Math.log(Math.max(this.targetExposure, 1e-3));
      const rate = dt > 0 ? 1 - Math.exp(-Math.min(dt, 0.25) * 5.5) : 0.09;
      this.currentExposure = Math.exp(lerp(logCur, logDst, rate));
      if (prevExposure > 1e-4) {
        this.renderer.toneMappingExposure = Math.max(1e-3, this.renderer.toneMappingExposure * (this.currentExposure / prevExposure));
      } else {
        this.renderer.toneMappingExposure = this.currentExposure;
      }
    }
    // Gently refresh cached cloud sky every 6.0 s in live mode (or whenever time changes in exact capture) instead of every frame.
    if (this.visibility.exact ? elapsed !== this.lastSkyBakeTime : Math.abs(elapsed - this.lastSkyBakeTime) >= 6.0) {
      this.skyDirty = true;
    }
    // Lazily bake Sanctuary interior probes on first entry (`!this.interiorBakedOnce`) and refresh after solar scrubbing.
    if (!this.studioEnvironmentActive && this.sanctuaryInView && (!this.interiorBakedOnce
      || (this.interiorProbeDirty && (this.visibility.exact || Math.abs(elapsed - this.lastInteriorBakeTime) >= 1.5)))) {
      this.bakeInteriorReflection();
    }
    // Pose sources are also used by earlier eras, even when the original
    // figures are hidden. Keep them current for exports and shadow planning.
    const viewer = !isCapture() ? this.eye.setFromMatrixPosition(this.camera.matrixWorld) : undefined;
    for (const item of this.animated) if (item.updateForCamera || item.eraGroup) item.update(elapsed, viewer);
  }

  private activeViewportHeight(stereo: boolean): number {
    if (!stereo) {
      const h = this.renderer.domElement.height;
      if (this.visibility.exact) return h;
      if (this.qualityPreset === 'ultra_low') return Math.min(h, 640);
      if (this.qualityPreset === 'low') return Math.min(h, 800);
      if (this.qualityPreset === 'medium') return Math.min(h, 1080);
      return h;
    }
    const xrEye = this.renderer.xr.getCamera().cameras[0] as (THREE.PerspectiveCamera & { viewport?: THREE.Vector4 }) | undefined;
    return xrEye?.viewport && xrEye.viewport.w > 0 ? xrEye.viewport.w : (this.renderer.domElement.height || 1440);
  }

  /** Pull the latest XR headset pose before audio, LOD, and crowd visibility work runs. */
  syncXrCamera(): void {
    if (this.disposed || !this.renderer.xr.isPresenting) return;
    this.camera.near = 0.08;
    this.renderer.xr.updateCamera(this.camera);
  }

  /** Tune shadow taps, drop dormant desktop render targets, and sync WebGPU post-processing & XR triangle budget. */
  setVrPresenting(active: boolean): void {
    this.sun.shadow.radius = active ? 1.2 : 1.6;
    this.visibility.setTriangleBudget?.(this.qualityPreset, active);
    if (active) {
      if (this.composer && this.composerActive) {
        this.composer.setPixelRatio(1);
        this.composer.setSize(16, 16);
        this.composerActive = false;
      }
      this.disposeNearShadow();
      this.syncWebgpuPost(true);
    } else {
      this.disposeNearShadow();
      this.syncWebgpuPost(false);
    }
  }

  private animateVisible(elapsed: number): void {
    const { frustum } = this.visibility;
    const viewer = !isCapture() ? this.eye : undefined;
    for (const effect of this.effects) {
      if (animationVisible(effect.object, frustum, effect.light)) effect.update(elapsed);
    }
    for (const item of this.animated) {
      if (item.updateForCamera || item.eraGroup || item.getEra?.() === 'bayis_shlishi') continue;
      const root = item.group ?? item.object;
      if (root && !animationVisible(root, frustum)) continue;
      if (item.updateForView) {
        if (this.renderer.xr.isPresenting) {
          item.updateForView(elapsed, frustum, this.camera, this.activeViewportHeight(true), viewer);
        } else {
          item.updateForView(elapsed, frustum, this.camera, this.renderer.domElement.height, viewer);
        }
      } else item.update(elapsed, viewer);
    }
    for (const { mesh } of this.beams) {
      if (animationVisible(mesh, frustum)) mesh.material.update(elapsed);
    }
  }

  render(): void {
    if (this.disposed || this.contextLost || this.gpuPaused) return;
    const cam = this.camera;
    const stereo = this.renderer.xr.isPresenting;
    if (stereo) {
      cam.near = 0.08;
      this.renderer.xr.updateCamera(cam);
    } else cam.updateMatrixWorld();
    const eye = this.eye.setFromMatrixPosition(cam.matrixWorld);
    this.sky.position.copy(eye);
    if (!this.studioEnvironmentActive && this.sanctuaryInView && !this.interiorBakedOnce) this.bakeInteriorReflection();
    if (!this.studioEnvironmentActive && this.interior > 0.001) this.updateInteriorRadiosity(eye.x);
    // Keep near/far tight (~9x better 24-bit depth precision outdoors -> eliminates Z-fighting & edge aliasing behind structures).
    const away = Math.max(
      Math.abs(eye.x) - PLATFORM_HALF, Math.abs(eye.z) - PLATFORM_HALF, eye.y - 109 * AMAH, 0);
    const minNear = eye.y < -54 && chizkiyahuTunnelInfo(eye.x, eye.z, this.visibility.getEra(), eye.y)
      ? 0.055 : this.interior > 0.2 ? 0.14 : 0.35;
    // Walkable stairs and tunnels extend beyond the platform and above the valley floor.
    // Only increase the near plane when clear of both terrain and the plaza elevation.
    const clearance = away > 0 ? Math.max(0, eye.y - Math.max(0, terrainHeightAt(eye.x, eye.z)) - 3) : 0;
    const near = Math.min(minNear + Math.min(away, clearance) * 0.035, 1.8);
    if (!stereo && Math.abs(near - cam.near) > 1e-4) {
      cam.near = near;
      cam.updateProjectionMatrix();
    }
    SHARED_PARTICLE_DEPTH.uCameraNearFar.value.set(cam.near, cam.far);
    if (stereo || isFastPreset(this.qualityPreset)) this.particlePass?.invalidate();
    const shadow = this.sun.shadow.camera;
    const texel = Math.max(shadow.right - shadow.left, shadow.top - shadow.bottom) / this.sun.shadow.mapSize.x;
    const visibilityShadows = this.visibility.update(
      cam, this.skyUniforms.uSunDirection.value, texel, this.activeViewportHeight(stereo));
    const shadowsNeeded = QUALITY[this.qualityPreset].shadows && visibilityShadows;
    // WebGPURenderer reads the flags of the light. Never clear them here: three.js also asks for a new map by itself,
    // when it makes one, and takes the request back once the map is drawn.
    if (!this.webgpu) this.renderer.shadowMap.needsUpdate = shadowsNeeded;
    else if (shadowsNeeded) this.sun.shadow.needsUpdate = true;
    if (this.skyDirty) {
      this.tslBridge?.invalidateSky(...skyDimensions(this.qualityPreset));
      this.skyBaker?.bake(this.renderer, this.skyUniforms);
      this.lastSkyBakeTime = this.skyUniforms.uTime.value;
      this.skyDirty = false;
    }
    this.animateVisible(this.skyUniforms.uTime.value);
    // One walk of the scene graph for the whole frame, after the animation has moved things. The near shadow, the
    // shadow map and the scene draw (or the WebGPU passes) all reuse it.
    // Only for this draw: the studio and the weather set and read the full haze.
    const fog = this.scene.fog as THREE.FogExp2;
    const mist = this.skyUniforms.uMist.value;
    const { density } = fog;
    const { w } = mist;
    const haze = aerialHaze(eye.y, this.skyUniforms.uSunDirection.value.y, this.light.moon);
    fog.density = density * haze.fog;
    mist.w = w * haze.mist;
    setOrderEye(eye);
    this.gpuTimer?.begin();
    try {
      this.withWorldMatrices(() => this.drawFrame(cam, eye, stereo));
    } finally {
      this.gpuTimer?.end();
      fog.density = density;
      mist.w = w;
    }
  }

  /**
   * Bring every world matrix up to date with one walk, then run `draw` with three's own walk switched off, so the
   * renders inside it (near shadow, shadow map, scene, cube faces, WebGPU passes) do not walk
   * the whole graph again each. The flag is put back after, so a render of this scene from elsewhere still walks.
   */
  private withWorldMatrices<T>(draw: () => T): T {
    updateFrameMatrices(this.scene, this.visibility.exact);
    const auto = this.scene.matrixWorldAutoUpdate;
    this.scene.matrixWorldAutoUpdate = false;
    try {
      return draw();
    } finally {
      this.scene.matrixWorldAutoUpdate = auto;
    }
  }

  private drawFrame(cam: THREE.PerspectiveCamera, eye: THREE.Vector3, stereo: boolean): void {
    // Evaluate near-focus shadow cascade once per frame (shared across both stereo eyes in WebXR!).
    this.updateNearShadow(cam, eye);
    if (this.webgpu && this.tslBridge && this.webgpuPost) {
      this.tslBridge.syncFrame();
      // In WebXR, lock sun shadow autoUpdate off after the single frame update so left/right eyes share both shadow maps.
      const prevSunAuto = this.sun.shadow.autoUpdate;
      if (stereo) this.sun.shadow.autoUpdate = false;
      try {
        this.syncWebgpuPost(stereo);
        this.webgpuPost.render();
      } finally {
        if (stereo) this.sun.shadow.autoUpdate = prevSunAuto;
      }
    } else if (stereo || isFastPreset(this.qualityPreset)) {
      // In WebXR, evaluate the wide shadow pass once before stereo eye rendering so both eyes share one shadow pass.
      if (stereo && this.renderer.shadowMap.enabled && this.renderer.shadowMap.needsUpdate) {
        this.renderer.shadowMap.render([this.sun], this.scene, cam);
        this.renderer.shadowMap.needsUpdate = false;
      }
      this.renderer.render(this.scene, cam);
    } else if (this.bootFastFrame) {
      // Frame 1 fast paint: keep lighting, sky, shadows, bloom & filmic output; skip GTAO/godrays until frame 2.
      const prevContact = this.contactShade!.enabled;
      this.contactShade!.enabled = false;
      this.godrays?.prepare(false);
      this.particlePass!.outdoors = this.visibility.exteriorVisible;
      try {
        this.composer!.render(0);
      } finally {
        this.contactShade!.enabled = prevContact;
      }
    } else {
      // ContactShadePass draws the shafts, and they need a sky to come from: a closed Heichal or Devir shows none.
      const outdoors = this.visibility.exteriorVisible;
      const post = this.activePostProfile();
      this.contactPass!.setAirLight(this.computeAirLightGain());
      this.contactPass!.setBounce(this.interior);
      this.godrays?.prepare(this.contactPass!.enabled && post.godraysEnabled && outdoors && this.interior < 0.25 && this.light.moon < 0.5);
      this.particlePass!.outdoors = outdoors;
      this.composer!.render(0);
    }
  }

  private composerActive = false;
  private gpuPaused = false;

  /** Counters of the static sun shadow cache (WebGL2), or null on WebGPU. */
  getStaticShadowStats(): StaticShadowStats | null {
    return this.staticShadowCache?.getStats() ?? null;
  }

  /** Shrink transient offscreen composer targets and flush pending GL work while the tab is hidden. */
  pauseGpu(): void {
    if (this.disposed || this.gpuPaused || this.renderer.xr.isPresenting) return;
    this.gpuPaused = true;
    if (this.composer && this.composerActive) {
      this.composer.setPixelRatio(1);
      this.composer.setSize(16, 16);
      this.composerActive = false;
    }
    // Up to 80 MB of cached sun depth at 4096² (24-bit depth and an R8 target). Taken again after the tab comes back.
    this.staticShadowCache?.release();
    if (!this.studioEnvironmentActive) this.disposeStudioEnvironment();
    if (!this.webgpu && !this.contextLost) {
      const gl = this.renderer.getContext();
      this.renderer.setRenderTarget(null);
      gl.flush();
    }
  }

  /** Restore composer targets when a hidden tab becomes visible again. */
  resumeGpu(): void {
    if (this.disposed || !this.gpuPaused) return;
    this.gpuPaused = false;
    if (this.drawWidth > 0 && !this.renderer.xr.isPresenting) {
      this.applyDrawSize();
      this.visibility.invalidateShadows();
    }
  }

  /** Fit the container, or set an exact size such as 1920 × 1080 for capture. */
  resize(width?: number, height?: number): void {
    if (this.renderer.xr.isPresenting) return;
    this.fixedSize = [width, height];
    const w = Math.max(1, Math.round(width ?? (this.container.clientWidth || window.innerWidth)));
    const h = Math.max(1, Math.round(height ?? (this.container.clientHeight || window.innerHeight)));
    this.drawWidth = w;
    this.drawHeight = h;
    this.applyDrawSize();
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.visibility.invalidateShadows();
  }

  /** Pixel ratio of the active preset on this display. The governor may go below it. */
  private presetPixelRatio(): number {
    return pixelRatioFor(this.qualityPreset, {
      device: window.devicePixelRatio || 1,
      fixed: this.fixedPixelRatio,
      width: this.drawWidth,
      height: this.drawHeight,
      touch: this.isTouchDevice,
      touchCap: this.touchCap,
    });
  }

  /** The pixel ratio in use: the device's, within the preset's cap, the governor's and that of a hot device. */
  private effectiveRatio(): number {
    return Math.min(this.presetPixelRatio(), this.governor.ratio ?? Infinity, this.heat?.ratio ?? Infinity);
  }

  /** Apply the pixel ratio and size to the renderer and composer. Leaves the camera and shadows alone. */
  private applyDrawSize(): void {
    const { drawWidth: w, drawHeight: h } = this;
    const ratio = this.effectiveRatio();
    // Times of the old size are still on their way.
    this.gpuTimer?.invalidate();
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h);
    // On 'low' quality or while paused we keep composer render targets dormant (16x16) to save VRAM.
    if (this.composer) {
      if (!isFastPreset(this.qualityPreset) && !this.gpuPaused) {
        if (!this.composerActive) {
          // As on WebGPU, the passes read the address each time that they come into use.
          this.contactPass!.bounceShare = shareParam('bounce', 1);
          this.filmicGrade!.sharpness = shareParam('rcas', SHARPNESS);
        }
        this.composer.setPixelRatio(ratio);
        this.composer.setSize(w, h);
        this.composerActive = true;
      } else if (this.composerActive) {
        // Reclaim offscreen VRAM when downgrading back to low or pausing a hidden tab.
        this.composer.setPixelRatio(1);
        this.composer.setSize(16, 16);
        this.composerActive = false;
      }
    }
  }

  /**
   * Another tier starts with the pixel ratio and the passes of its preset. On a hot device it keeps `ratio`, the one in use
   * so far, if that is smaller, and it gets none of the passes that were off in `passes`: neither a leaner tier nor one that
   * the viewer picks may draw more. Once cool, the frame governor goes up from there in small steps.
   */
  private resetGovernor(ratio: number, passes: AdaptivePostProfile): void {
    if (this.heat?.active) {
      const { postLevel } = this.heat;
      const level = postLevelWithin(passes, this.qualityPreset, this.activeBackend, postLevel);
      // Up to its own level the heat governor keeps the passes off, and brings them back.
      this.governor.reset(ratio < this.presetPixelRatio() ? ratio : null, level > postLevel ? level : 0);
    } else this.governor.reset();
    this.gpuTimer?.invalidate();
  }

  /** The context went away, or the next one came. Either way the fences of the frames and of the shadow cache, and its copy, are of no use. */
  private setContextLost(lost: boolean): void {
    this.contextLost = lost;
    this.frames?.setLost(lost);
    this.staticShadowCache?.release();
    this.contextLostHandler?.(lost);
  }

  /** Measure GPU time only where the governor may act on it, so a capture or a fixed ratio issues no queries at all. */
  private createGpuTimer(): void {
    this.gpuTimer = null;
    if (!this.governorEligible || this.isTouchDevice || this.webgpu || isSoftwareWebGL(this.renderer)) return;
    const timer = new GpuFrameTimer(this.renderer.getContext() as unknown as TimerQueryContext);
    if (timer.supported) this.gpuTimer = timer;
  }

  /**
   * Adaptive resolution. Call once per frame that is about to be drawn, before `render`, with the frame's timestamp
   * and whether the view is moving. The rules are in `FrameGovernor`: a slow frame that the GPU held up gets a smaller
   * picture, one that the script held up keeps its size, and a leaner tier takes over when the smallest size is still
   * far too slow. Nothing happens in captures, with a fixed `pixelRatio` or in a headset.
   */
  noteFrame(now: number, moving: boolean): void {
    if (!this.governorEligible || this.disposed || this.renderer.xr.isPresenting) return;
    if (this.heat && this.noteHeat(now, this.heat)) return;
    this.gpuTimer?.poll(this.noteGpuTime);
    const lowerTier = this.autoQualityEnabled ? LEANER_TIER[this.qualityPreset] : undefined;
    const action = this.governor.noteFrame(now, moving, {
      base: Math.min(this.presetPixelRatio(), this.heat?.ratio ?? Infinity),
      floor: this.isTouchDevice ? GOVERNOR_FLOOR : DESKTOP_GOVERNOR_FLOOR,
      canStepTier: lowerTier !== undefined,
      maxPostLevel: maxPostLevelFor(this.qualityPreset, this.activeBackend),
      canGrow: !this.heat?.active,
    });
    if (action.kind === 'post') {
      this.gpuTimer?.invalidate();
      this.applyAdaptivePost();
    } else if (action.kind === 'ratio') {
      if (this.drawWidth > 0) this.applyDrawSize();
    } else if (action.kind === 'tier' && lowerTier) {
      // Too slow whatever the heat, so cooling down must not bring the heavier tier back.
      this.heatTiers.length = 0;
      this.switchTierTo(lowerTier);
    }
  }

  /**
   * How hot the device says it is. Only the Android app knows. A hot one does without the expensive passes from now on, and
   * nothing grows any more. The next frames do the rest in small steps, see `HeatGovernor`.
   */
  setThermalLevel(level: ThermalLevel): void {
    if (this.governorEligible && this.heat?.hear(level, this.effectiveRatio())) this.applyHeatPasses();
  }

  /** The heat governor took passes off, or gave them back. The shadow map changes along with them, and bloom comes back. */
  private applyHeatPasses(): void {
    this.switchBloom();
    this.sizeShadowMap();
    this.staticShadowCache?.invalidate();
    this.visibility.invalidateShadows();
    this.applyAdaptivePost();
  }

  /** Draw less on a hot device, and more again when it has cooled down. True when this frame changed something. */
  private noteHeat(now: number, heat: HeatGovernor): boolean {
    const lowerTier = this.autoQualityEnabled && !this.tierChosen ? LEANER_TIER[this.qualityPreset] : undefined;
    const action = heat.note(now, {
      base: Math.min(this.presetPixelRatio(), this.governor.ratio ?? Infinity),
      floor: this.isTouchDevice ? GOVERNOR_FLOOR : DESKTOP_GOVERNOR_FLOOR,
      canStepTier: lowerTier !== undefined,
      tiersDown: this.heatTiers.length,
    });
    switch (action) {
      case 'none': return false;
      case 'ratio':
        if (this.drawWidth > 0) this.applyDrawSize();
        break;
      case 'post':
        this.applyHeatPasses();
        break;
      case 'tier-down':
        this.heatTiers.push(this.qualityPreset);
        this.switchTierTo(lowerTier!);
        break;
      case 'tier-up':
        this.switchTierTo(this.heatTiers.pop()!);
    }
    // Frame times from before the change say nothing about the frames that follow.
    this.gpuTimer?.invalidate();
    return true;
  }

  /**
   * The engine itself chose another tier. The viewer's page did not ask for it, so tell the figures, the city and the
   * style sheet (which drops blurs over the canvas on the fast tiers), as a choice in the settings would.
   */
  private switchTierTo(tier: QualityPreset): void {
    this.setQuality(tier);
    for (const item of this.animated) (item as { setQuality?: (tier: QualityPreset) => void }).setQuality?.(tier);
    if (typeof document !== 'undefined') document.documentElement.dataset.quality = tier;
  }

  /** What the governor sees and does, for the frame-rate read-out and for measurements. */
  getFrameStats(): { ratio: number; postLevel: number; width: number; height: number; frameMs: number | null; gpuMs: number | null; bound: FrameBound; gpuTimer: boolean } {
    const { width, height } = this.renderer.domElement;
    const { frameMs, gpuMs, bound, postLevel } = this.governor;
    return { ratio: this.effectiveRatio(), postLevel, width, height, frameMs, gpuMs, bound, gpuTimer: this.gpuTimer !== null };
  }

  setContextLostHandler(cb: ((lost: boolean) => void) | null): void {
    this.contextLostHandler = cb;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.contextLostHandler = null;
    this.gpuTimer?.dispose();
    this.gpuTimer = null;
    this.streaks.dispose();
    this.dustSprites?.removeFromParent();
    this.dustSprites?.geometry.dispose();
    this.dust?.dispose();
    this.contextEvents.abort();
    for (const effect of this.effects) effect.dispose();
    for (const beam of this.beams) {
      beam.mesh.geometry.dispose();
      beam.mesh.material.dispose();
    }
    this.effects.clear();
    this.animated.clear();
    this.beams.clear();
    this.roomLights.clear();
    this.floraSwapper?.dispose();
    for (const item of this.impostorOwned) item.dispose();
    this.impostorOwned.length = 0;
    this.terrain?.dispose();
    this.materials.dispose();
    this.disposeStudioEnvironment();
    for (const env of this.environments.values()) env.dispose();
    this.environments.clear();
    this.pmrem?.dispose();
    setInteriorReflectionEnvMap(null);
    setDevirReflectionEnvMap(null);
    this.interiorPmrem?.dispose();
    this.interiorPmrem = null;
    this.devirPmrem?.dispose();
    this.devirPmrem = null;
    this.interiorCubeTarget?.dispose();
    this.interiorCubeTarget = null;
    this.interiorCubeCamera = null;
    this.interiorRadiosity.dispose();
    this.interiorRadiosityAtlas.dispose();
    this.disposeNearShadow();
    disposeSharedDetailMaps();
    this.envRig?.dispose();
    this.skyBaker?.dispose();
    this.envSkyBaker?.dispose();
    this.sky.geometry.dispose();
    this.sky.material.dispose();
    this.staticShadowCache?.dispose();
    this.frames?.dispose();
    (this.sun.shadow as THREE.DirectionalLightShadow & { shadowNode?: { dispose?: () => void } }).shadowNode?.dispose?.();
    this.sun.shadow.dispose();
    this.contactShade?.dispose();
    this.godrays?.dispose();
    this.bloom.dispose();
    this.filmicGrade?.dispose();
    this.particlePass?.dispose();
    this.composer?.dispose();
    this.webgpuPost?.dispose();
    this.tslBridge?.dispose();
    const canvas = this.renderer.domElement;
    if (this.webgpu) {
      void this.webgpu.dispose();
    } else {
      const softwareGl = isSoftwareWebGL(this.renderer);
      this.renderer.dispose();
      // On hardware GPUs, synchronously release the WebGL2 context slot on reload/navigation so browsers
      // never hit their context cap. On software WebGL (SwiftShader/llvmpipe), skip forceContextLoss()
      // to avoid redundant synchronous ANGLE teardown stalls during pagehide.
      if (!softwareGl) {
        try {
          this.renderer.forceContextLoss();
        } catch {
          // Ignore if context is already lost or unavailable.
        }
      }
    }
    canvas.remove();
  }
}
