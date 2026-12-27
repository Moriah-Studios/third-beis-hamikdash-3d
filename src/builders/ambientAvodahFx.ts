import * as THREE from 'three';
import { seededRandom, SHARED_WEATHER } from '../materials/shaders';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AMAH, HEICHAL, MENORAH } from '../data/dimensions';

type Amos = readonly [number, number, number];

const output = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** One draw for both banks plus Ulam & Heichal portal shafts. The mesh origin stays in the hall so addHeichalBeams detects it. */
export function createSunbeamShafts() {
  const { x, y, z } = HEICHAL.interior;
  const center = (x[0] + x[1]) / 2;
  const shafts = HEICHAL.windows.map((window) => {
    const side = Math.sign(window.z[0] + window.z[1]);
    const top = (window.y[0] + window.y[1]) / 2;
    const height = top - y[0] - 1;
    const start = (window.x[0] + window.x[1]) / 2;
    // Horizontal elliptical sections shear toward the aisle. Even the widest
    // section stays within the end bays and well east of the partition.
    const g = new THREE.CylinderGeometry(1, 2, height, 32, 1, true);
    g.applyMatrix4(new THREE.Matrix4().set(
      1.35, 0, 0, start - center,
      0, 1, 0, top - height / 2,
      0, side * 13 / height, 1.8, side * (z[1] - 1.85 - 6.5),
      0, 0, 0, 1,
    ));
    g.scale(AMAH, AMAH, AMAH);
    return g;
  });
  // Warm golden shafts slanting through the Heichal doorway & high Ulam portal (same merged draw & TSL material).
  const addPortalShaft = (
    xTop: number, yTop: number, zTop: number,
    xBot: number, yBot: number, zBot: number,
    rx: number, rz: number,
  ): void => {
    const h = yTop - yBot;
    const g = new THREE.CylinderGeometry(1, 2, h, 24, 1, true);
    g.applyMatrix4(new THREE.Matrix4().set(
      rx, (xTop - xBot) / h, 0, (xTop + xBot) / 2 - center,
      0, 1, 0, (yTop + yBot) / 2,
      0, (zTop - zBot) / h, rz, (zTop + zBot) / 2,
      0, 0, 0, 1,
    ));
    g.scale(AMAH, AMAH, AMAH);
    shafts.push(g);
  };
  addPortalShaft(-68.5, y[0] + 17.5, 0, -85.0, y[0] + 0.8, 0.6, 1.55, 1.95);
  for (const s of [-1, 1] as const) {
    addPortalShaft(-53.0, y[0] + 35.5, s * 2.8, -63.5, y[0] + 2.0, s * 2.4, 1.1, 1.5);
  }
  const geometry = mergeGeometries(shafts)!;
  for (const shaft of shafts) shaft.dispose();
  const material = new THREE.ShaderMaterial({
    name: 'avodah-sunbeams',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    side: THREE.DoubleSide, forceSinglePass: true,
    // Warm golden dust, softly visible at midday without washing out the gilded walls.
    uniforms: {
      uStrength: { value: 0.175 }, uDay: { value: 1 }, uSoftness: { value: 2.2 }, uTime: { value: 0 },
      uColor: { value: new THREE.Color(1, 0.78, 0.44) },
    },
    vertexShader: `
      varying vec3 vNormalView, vEye;
      varying float vHeight;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        vEye = -p.xyz;
        vNormalView = normalMatrix * normal;
        vHeight = uv.y;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 vNormalView, vEye;
      varying float vHeight;
      uniform float uStrength, uDay, uSoftness, uTime;
      uniform vec3 uColor;
      void main() {
        float facing = abs(dot(normalize(vNormalView), normalize(vEye)));
        float radial = pow(facing, uSoftness);
        float along = smoothstep(0., .84, vHeight) * (1. - smoothstep(.88, 1., vHeight));
        float dust = .94 + .06 * sin(vHeight * 37. + uTime * .38);
        float fade = smoothstep(.1, 1.2, length(vEye));
        gl_FragColor = vec4(uColor, .5 * uStrength * uDay * radial * along * dust * fade);
        ${output}
      }`,
  });
  // WebGPU translates by this tag (tslShaders.ts), sharing these very uniform objects.
  material.userData.tsl = {
    kind: 'avodah-sunbeams',
    uTime: material.uniforms.uTime, uStrength: material.uniforms.uStrength, uColor: material.uniforms.uColor,
    uDay: material.uniforms.uDay, uSoftness: material.uniforms.uSoftness,
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sunbeams';
  mesh.position.x = center * AMAH;
  mesh.userData.sunbeamMaterial = material;
  mesh.raycast = () => undefined;
  mesh.renderOrder = 30;
  return mesh;
}

/** Camera-facing, texture-free wisps or glows. Instance centers and sizes are in amos. */
function motes(name: string, count: number, color: number, opacity: number, smoke = false) {
  const material = new THREE.ShaderMaterial({
    name: 'avodah-motes',
    transparent: true, depthWrite: false,
    blending: smoke ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { tint: { value: new THREE.Color(color) }, strength: { value: opacity }, uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vOffset;
      varying float vAlpha;
      void main() {
        vec4 p = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.);
        p.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
        vOffset = uv * 2. - 1.;
        vAlpha = instanceMatrix[2].z * smoothstep(.04, .32, -p.z);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float strength;
      varying vec2 vOffset;
      varying float vAlpha;
      void main() {
        float r2 = dot(vOffset, vOffset);
        float falloff = exp(-4. * r2) * (1. - smoothstep(.6, 1., r2));
        gl_FragColor = vec4(tint, strength * vAlpha * falloff);
        ${output}
      }`,
  });
  // WebGPU translates by this tag (tslShaders.ts). `uColor`/`uOpacity` are the same objects as `tint`/`strength`.
  material.userData.tsl = {
    kind: 'avodah-motes',
    uTime: material.uniforms.uTime, uColor: material.uniforms.tint, uOpacity: material.uniforms.strength, smoke,
  };
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(), material, count);
  mesh.name = name;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.raycast = () => {};
  const matrix = new THREE.Matrix4();
  function place(i: number, x: number, y: number, z: number, width: number, height: number, alpha: number) {
    matrix.makeScale(width * AMAH, height * AMAH, alpha).setPosition(x * AMAH, y * AMAH, z * AMAH);
    mesh.setMatrixAt(i, matrix);
  }
  return (animate: (time: number, put: typeof place) => void) => {
    function update(time: number) {
      material.uniforms.uTime!.value = time;
      animate(time, place);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingSphere = null;
    }
    update(0);
    return {
      mesh, update,
      dispose() {
        mesh.removeFromParent();
        mesh.dispose();
        mesh.geometry.dispose();
        material.dispose();
      },
    };
  };
}

/** Tamid 6:3, Yoma 38a. Small curls remain close to a straight column. */
export function createKetoresPlume([x, y, z]: Amos, height: number) {
  const count = Math.ceil(height * 2) + 12;
  return motes('Ketores', count, 0xffefd1, 0.16, true)((time, put) => {
    for (let i = 0; i < count; i++) {
      const t = (i / count + time * 1.35 / height) % 1;
      const angle = t * 18 - time * 1.6;
      const curl = .14 * Math.sqrt(t);
      put(i, x + curl * Math.cos(angle), y + height * t, z + curl * Math.sin(angle),
        .58 + 1.8 * t, Math.min(height * 4 / count, 2 * height * t + .1), Math.min(1, t * count) * (1 - t) ** 1.5);
    }
  });
}

export function createLampGlows([x, y, z]: Amos) {
  return motes('Menorah lamp glow', MENORAH.lamps.length, 0xffaa42, .52)((time, put) => {
    MENORAH.lamps.forEach((lamp, i) => {
      const inward = Math.sign(3 - i);
      const flicker = .92 + .08 * Math.sin(time * 8 + i * 4);
      put(i, x - (inward ? 0 : MENORAH.wickOut), y + MENORAH.height + MENORAH.wickY + 0.04,
        z + lamp[2] - MENORAH.position[2] + inward * MENORAH.wickOut, 0.95, 1.20, flicker);
    });
  });
}

export function createHearthGlow(places: readonly Amos[]) {
  return motes('Night watch embers', places.length * 2, 0xff7926, .58)((time, put) => {
    places.forEach(([x, y, z], i) => {
      const flicker = .85 + .09 * Math.sin(time * 6 + i) + .06 * Math.sin(time * 11);
      put(2 * i, x, y + .35, z, 3.8, 2.8, flicker * .58);
      put(2 * i + 1, x, y + .27, z, 1.5, flicker, flicker);
    });
  });
}

export function createAzarahDustMotes() {
  const random = seededRandom(9302);
  const centers = new Float32Array(260 * 3);
  for (let i = 0; i < 260; i++) {
    const gate = i >= 180 && i < 220;
    const steps = i >= 220;
    const x = gate ? 50 + random() * 50 : steps ? -31 - random() * 19 : random() * 88 - 44;
    const y = (steps ? 11 : 5) + random() * 9;
    const z = (random() * 2 - 1) * (gate ? 4 : steps ? 9 : 46);
    centers.set([x * AMAH, y * AMAH, z * AMAH], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(centers, 3));
  const uniforms = { uTime: { value: 0 }, uWind: SHARED_WEATHER.uWind, uFade: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    name: 'azarah-dust-motes', uniforms,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `
      uniform float uTime;
      uniform vec2 uWind;
      void main() {
        float a = uTime * 0.39 + position.x + position.z;
        vec3 p = position + vec3(sin(a), cos(a * 0.73), sin(a * 0.6)) * 0.24;
        p.xz += uWind * sin(a * 0.4);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = 3.0;
      }`,
    fragmentShader: `
      uniform float uFade;
      void main() {
        float glow = 1.0 - smoothstep(0.0, 0.5, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(1.0, 0.72, 0.29, glow * uFade);
        ${output}
      }`,
  });
  material.userData.tsl = { kind: 'azarah_dust_motes', uniforms };
  const mesh = new THREE.Points(geometry, material);
  // Native WebGPU points are one pixel. Feed the same centers to instanced point sprites.
  function sprites() {
    const plane = new THREE.PlaneGeometry();
    const quad = new THREE.InstancedBufferGeometry();
    quad.setIndex(plane.index);
    quad.setAttribute('position', plane.attributes.position!);
    quad.setAttribute('uv', plane.attributes.uv!);
    quad.setAttribute('aCenter', new THREE.InstancedBufferAttribute(centers, 3));
    quad.instanceCount = centers.length / 3;
    plane.dispose();
    const sprite = new THREE.Mesh(quad, material);
    sprite.frustumCulled = false;
    return sprite;
  }
  return {
    mesh, sprites,
    update(dt: number, dayFactor: number, rainFactor: number, elapsed = uniforms.uTime.value + dt) {
      uniforms.uTime.value = elapsed;
      uniforms.uFade.value = 0.26 * dayFactor * (1 - rainFactor);
      mesh.visible = uniforms.uFade.value > 0;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
