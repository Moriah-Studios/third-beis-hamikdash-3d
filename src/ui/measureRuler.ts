/**
 * Two-point measuring ruler.
 *
 * With the ruler on, a short click (the pointer travels less than 6 px) on the scene drops a gold marker where the ray
 * meets visible geometry. The second click adds the other marker, a line between them, and the horizontal and vertical legs.
 * A small panel reads the distance in amos and in metres. Drag, orbit, zoom and the keys of the film stay as they were:
 * the ruler listens, and never stops or prevents an event, except `Escape`, which leaves the ruler.
 *
 * The length of the amah follows the standard in view. Each end that stands on the Temple is remembered in the frame of
 * the Temple group, so when the group is scaled to 57.6 cm the end stays on the stone, the metres grow and the amos stay.
 * The ruler adds no light, only basic materials, and disposes every geometry, material, listener and node it made.
 */
import * as THREE from 'three';
import type { Lang } from '../data/i18n';
import { escapeHtml, t } from './sourcesView';

/** A press that moves further than this, in CSS pixels, is a drag and not a click. */
const CLICK_SLOP = { mouse: 6, touch: 10 } as const;
const GOLD = 0xd4af37;
const MAIN_FILL = 0xffd24a;
const LEG_HORIZONTAL = 0xf59e0b;
const LEG_VERTICAL = 0x22a8ff;
const LINE_CASING = 0x111218;
const MARKER_SCREEN = 0.0065;
const RING_SCREEN = 0.016;
const STROKE_RADIUS_SCREEN = 0.0032;
const CASING_RADIUS_SCREEN = 0.0062;
const DASH_LEN_SCREEN = 0.028;
const DASH_GAP_SCREEN = 0.018;
const MAX_DASHES = 48;
const UP_AXIS = new THREE.Vector3(0, 1, 0);

export interface MeasureRulerOptions {
  /** Where the markers and lines live. Never a pick root, and never part of an exported model. */
  scene: THREE.Object3D;
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  /** The roots whose visible meshes may be measured. A getter, because layers are added later. */
  roots(): readonly THREE.Object3D[];
  /** The group that the length of the amah scales. Ends that stand on it follow its scale. */
  scaled: THREE.Object3D;
  /** Metres to the amah of the standard in view. */
  amahMeters(): number;
  lang: Lang;
  /** True when a measurement may start now: not in VR, not during a flight. */
  allowed(): boolean;
  /** The ruler turned itself on or off. */
  onActive(active: boolean): void;
  /** Markers or active state changed and the scene should redraw (e.g. deterministic mode). */
  onChange?(): void;
}

interface End {
  /** Position in the frame of the scaled group, when the end stands on it. */
  local: THREE.Vector3 | null;
  world: THREE.Vector3;
}

const formats: Record<Lang, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en', { maximumFractionDigits: 2 }),
  he: new Intl.NumberFormat('he', { maximumFractionDigits: 2 }),
  yi: new Intl.NumberFormat('yi', { maximumFractionDigits: 2 }),
  fr: new Intl.NumberFormat('fr', { maximumFractionDigits: 2 }),
  ru: new Intl.NumberFormat('ru', { maximumFractionDigits: 2 }),
  es: new Intl.NumberFormat('es', { maximumFractionDigits: 2 }),
};

/** Sunbeams, glow cards and invisible helpers are not surfaces. */
function isSurface(mesh: THREE.Mesh): boolean {
  if (mesh.userData.shadowOnly || mesh.userData.measureIgnore || (mesh as THREE.SkinnedMesh).isSkinnedMesh) return false;
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return materials.some((m) => m.visible !== false && m.colorWrite !== false && m.blending !== THREE.AdditiveBlending
    && !(m.transparent && (m.opacity < 0.4 || !m.depthWrite)));
}

export class MeasureRuler {
  private readonly options: MeasureRulerOptions;
  private readonly group = new THREE.Group();
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly hits: THREE.Intersection[] = [];
  private readonly listeners = new AbortController();
  /** The readout. The HUD takes it into its root, so that its modes hide it as well. */
  readonly element = document.createElement('div');
  private readonly ends: End[] = [];
  private readonly markers: THREE.Mesh[] = [];
  private readonly rings: THREE.Mesh[] = [];
  private readonly lines: {
    main: THREE.Mesh;
    mainCasing: THREE.Mesh;
    horizontal: THREE.InstancedMesh;
    horizontalCasing: THREE.InstancedMesh;
    vertical: THREE.InstancedMesh;
    verticalCasing: THREE.InstancedMesh;
  };
  private readonly instancedMeshes: THREE.InstancedMesh[] = [];
  private readonly sphereGeometry = new THREE.SphereGeometry(1, 16, 12);
  private readonly ringGeometry = new THREE.RingGeometry(0.72, 1, 28);
  private readonly strokeGeometry = new THREE.CylinderGeometry(1, 1, 1, 6, 1, false);
  private readonly materials: THREE.Material[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [this.sphereGeometry, this.ringGeometry, this.strokeGeometry];
  private readonly worldA = new THREE.Vector3();
  private readonly worldB = new THREE.Vector3();
  private readonly elbow = new THREE.Vector3();
  private readonly scratch = new THREE.Vector3();
  private readonly segDir = new THREE.Vector3();
  private readonly segMid = new THREE.Vector3();
  private readonly segStart = new THREE.Vector3();
  private readonly segEnd = new THREE.Vector3();
  private readonly segQuat = new THREE.Quaternion();
  private readonly segScale = new THREE.Vector3();
  private readonly segMatrix = new THREE.Matrix4();
  private press: { id: number; x: number; y: number; moved: boolean } | null = null;
  private lang: Lang;
  private on = false;
  private shown = '';
  private previousCursor = '';

  constructor(options: MeasureRulerOptions) {
    this.options = options;
    this.lang = options.lang;
    this.group.name = 'measure-ruler';
    this.group.visible = false;
    // The ruler is never a surface to measure, a shadow caster or a pick root.
    this.group.userData.measureIgnore = true;

    const gold = this.track(new THREE.MeshBasicMaterial({ color: GOLD }));
    const ring = this.track(new THREE.MeshBasicMaterial({
      color: GOLD, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    }));
    for (let i = 0; i < 2; i++) {
      const marker = new THREE.Mesh(this.sphereGeometry, gold);
      const halo = new THREE.Mesh(this.ringGeometry, ring);
      for (const node of [marker, halo]) {
        node.visible = false;
        node.castShadow = false;
        node.receiveShadow = false;
        node.frustumCulled = false;
        node.raycast = () => undefined;
        node.userData.measureIgnore = true;
      }
      halo.renderOrder = 1000;
      this.markers.push(marker);
      this.rings.push(halo);
      this.group.add(marker, halo);
    }
    const strokeMat = (color: number, opacity: number): THREE.MeshBasicMaterial =>
      this.track(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false }));
    const prepStroke = <T extends THREE.Object3D>(node: T, renderOrder: number): T => {
      node.visible = false;
      node.castShadow = false;
      node.receiveShadow = false;
      node.frustumCulled = false;
      node.renderOrder = renderOrder;
      node.raycast = () => undefined;
      node.userData.measureIgnore = true;
      this.group.add(node);
      return node;
    };
    const solid = (color: number, opacity: number, renderOrder: number): THREE.Mesh =>
      prepStroke(new THREE.Mesh(this.strokeGeometry, strokeMat(color, opacity)), renderOrder);
    const dashed = (color: number, opacity: number, renderOrder: number): THREE.InstancedMesh => {
      const node = prepStroke(new THREE.InstancedMesh(this.strokeGeometry, strokeMat(color, opacity), MAX_DASHES), renderOrder);
      node.count = 0;
      this.instancedMeshes.push(node);
      return node;
    };
    // Obsidian casing underneath bright solid/dashed fills stays readable across sunlit limestone and gold.
    this.lines = {
      mainCasing: solid(LINE_CASING, 0.88, 997),
      main: solid(MAIN_FILL, 0.98, 998),
      horizontalCasing: dashed(LINE_CASING, 0.88, 997),
      horizontal: dashed(LEG_HORIZONTAL, 0.98, 998),
      verticalCasing: dashed(LINE_CASING, 0.88, 997),
      vertical: dashed(LEG_VERTICAL, 0.98, 998),
    };
    options.scene.add(this.group);

    this.element.className = 'measure-pill hud-panel';
    this.element.hidden = this.element.inert = true;
    this.element.setAttribute('role', 'status');
    this.element.setAttribute('aria-live', 'polite');
    this.element.addEventListener('click', (event) => {
      const action = (event.target as Element).closest<HTMLElement>('[data-measure]')?.dataset.measure;
      if (action === 'new') this.clear();
      else if (action === 'end') this.setActive(false);
    }, { signal: this.listeners.signal });

    const { canvas } = options;
    const { signal } = this.listeners;
    canvas.addEventListener('pointerdown', (event) => {
      // A second finger means a pinch.
      this.press = this.on && event.isPrimary && event.button === 0
        ? { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false } : null;
    }, { signal });
    canvas.addEventListener('pointermove', (event) => {
      const { press } = this;
      const slop = event.pointerType === 'mouse' ? CLICK_SLOP.mouse : CLICK_SLOP.touch;
      if (press && event.pointerId === press.id && Math.hypot(event.clientX - press.x, event.clientY - press.y) >= slop) press.moved = true;
    }, { signal });
    canvas.addEventListener('pointerup', (event) => {
      const { press } = this;
      this.press = null;
      if (!this.on || !press || event.pointerId !== press.id) return;
      const slop = event.pointerType === 'mouse' ? CLICK_SLOP.mouse : CLICK_SLOP.touch;
      // The travel is checked again at release, so a drag that ended where it began is still a drag.
      if (press.moved || Math.hypot(event.clientX - press.x, event.clientY - press.y) >= slop) return;
      this.place(event.clientX, event.clientY);
    }, { signal });
    canvas.addEventListener('pointercancel', () => (this.press = null), { signal });
    // Capture phase, so the keys of the film never see the Escape that leaves the ruler,
    // while yielding to any open dialog, drawer, menu, or takeover mode.
    window.addEventListener('keydown', (event) => {
      if (!this.on || event.defaultPrevented || event.key !== 'Escape') return;
      if (
        document.body.classList.contains('has-search')
        || document.body.classList.contains('has-inline-review')
        || document.body.classList.contains('story-active')
        || document.body.classList.contains('pt-active')
        || document.body.classList.contains('keilim-studio-active')
        || document.querySelector('.hud.has-drawer, .hud.has-era-menu')
        || document.querySelector('[role="dialog"][aria-modal="true"]:not([hidden]):not([inert])')
      ) return;
      event.preventDefault();
      event.stopPropagation();
      this.setActive(false);
    }, { signal, capture: true });
  }

  get active(): boolean { return this.on; }

  /** Turn the ruler on or off. Off clears the measurement and frees what it held. */
  setActive(on: boolean): void {
    if (on === this.on) return;
    if (on && !this.options.allowed()) return;
    this.on = on;
    this.press = null;
    const { canvas } = this.options;
    if (on) {
      this.previousCursor = canvas.style.cursor;
      canvas.style.cursor = 'crosshair';
    } else {
      canvas.style.cursor = this.previousCursor;
      this.clear();
    }
    this.element.hidden = this.element.inert = !on;
    this.shown = '';
    this.render();
    this.options.onActive(on);
    this.options.onChange?.();
  }

  /** Forget both ends, and keep the ruler on. */
  clear(): void {
    this.ends.length = 0;
    for (const node of [...this.markers, ...this.rings, ...Object.values(this.lines)]) node.visible = false;
    this.group.visible = false;
    this.shown = '';
    this.render();
    this.options.onChange?.();
  }

  setLanguage(lang: Lang): void {
    this.lang = lang;
    this.shown = '';
    this.render();
  }

  /** Call every frame. Follows a change of the amah standard and keeps the markers the same size on the screen. */
  update(): void {
    if (!this.on || !this.ends.length) return;
    const { camera, scaled } = this.options;
    scaled.updateWorldMatrix(true, false);
    const worlds = [this.worldA, this.worldB];
    this.ends.forEach((end, i) => {
      const world = worlds[i]!;
      if (end.local) world.copy(end.local).applyMatrix4(scaled.matrixWorld);
      else world.copy(end.world);
      const distance = Math.max(0.05, camera.position.distanceTo(world));
      const marker = this.markers[i]!;
      const halo = this.rings[i]!;
      const unit = distance * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
      marker.position.copy(world);
      marker.scale.setScalar(unit * MARKER_SCREEN * 2);
      marker.visible = true;
      halo.position.copy(world);
      halo.scale.setScalar(unit * RING_SCREEN * 2);
      halo.quaternion.copy(camera.quaternion);
      halo.visible = true;
    });
    if (this.ends.length === 2) this.placeLines();
    this.group.visible = true;
    this.render();
  }

  dispose(): void {
    this.listeners.abort();
    if (this.on) {
      this.options.canvas.style.cursor = this.previousCursor;
      this.on = false;
      this.options.onActive(false);
    }
    this.options.scene.remove(this.group);
    for (const mesh of this.instancedMeshes) mesh.dispose();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.element.remove();
    this.ends.length = 0;
  }

  private track<T extends THREE.Material>(material: T): T {
    this.materials.push(material);
    return material;
  }

  /** The first visible surface under the pointer, or null over sky and gaps. */
  private pick(clientX: number, clientY: number): { point: THREE.Vector3; object: THREE.Object3D } | null {
    const { canvas, camera, roots } = this.options;
    const box = canvas.getBoundingClientRect();
    this.ndc.set(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2);
    const { raycaster, hits } = this;
    raycaster.setFromCamera(this.ndc, camera);
    raycaster.near = camera.near;
    raycaster.far = camera.far;
    const nearest: { hit: { point: THREE.Vector3; object: THREE.Object3D; distance: number } | null } = { hit: null };
    const visit = (object: THREE.Object3D): void => {
      // A hidden era, a culled group and the ruler itself are not there to be measured.
      if (!object.visible || object.userData.measureIgnore) return;
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh && mesh.layers.test(raycaster.layers) && isSurface(mesh)) {
        hits.length = 0;
        mesh.raycast(raycaster, hits);
        for (const hit of hits) {
          if (hit.distance < raycaster.near || (nearest.hit && hit.distance >= nearest.hit.distance)) continue;
          nearest.hit = { point: hit.point.clone(), object: mesh, distance: hit.distance };
        }
      }
      for (const child of object.children) visit(child);
    };
    try {
      for (const root of roots()) visit(root);
    } finally {
      hits.length = 0;
    }
    return nearest.hit;
  }

  private place(clientX: number, clientY: number): void {
    if (!this.options.allowed()) return;
    const found = this.pick(clientX, clientY);
    if (!found) return;
    // A click after a finished measurement starts the next one.
    if (this.ends.length >= 2) this.ends.length = 0;
    const { scaled } = this.options;
    scaled.updateWorldMatrix(true, false);
    let onTemple = false;
    for (let node: THREE.Object3D | null = found.object; node; node = node.parent) {
      if (node === scaled) {
        onTemple = true;
        break;
      }
    }
    this.ends.push({
      world: found.point.clone(),
      local: onTemple ? scaled.worldToLocal(found.point.clone()) : null,
    });
    if (this.ends.length < 2) {
      for (const node of Object.values(this.lines)) node.visible = false;
    }
    this.markers[1]!.visible = this.rings[1]!.visible = this.ends.length === 2;
    this.shown = '';
    this.update();
    this.options.onChange?.();
  }

  private screenUnit(point: THREE.Vector3): number {
    const { camera } = this.options;
    const distance = Math.max(0.05, camera.position.distanceTo(point));
    return distance * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  }

  private placeLines(): void {
    const { worldA: a, worldB: b, elbow } = this;
    elbow.set(b.x, a.y, b.z);
    this.setSolidStroke(this.lines.main, this.lines.mainCasing, a, b);
    this.setDashedStroke(this.lines.horizontal, this.lines.horizontalCasing, a, elbow);
    this.setDashedStroke(this.lines.vertical, this.lines.verticalCasing, elbow, b);
  }

  private setSolidStroke(fill: THREE.Mesh, casing: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3): void {
    const length = from.distanceTo(to);
    if (length <= 1e-4) {
      fill.visible = casing.visible = false;
      return;
    }
    this.segDir.subVectors(to, from).divideScalar(length);
    this.segQuat.setFromUnitVectors(UP_AXIS, this.segDir);
    this.segMid.addVectors(from, to).multiplyScalar(0.5);
    const unit = this.screenUnit(this.segMid);
    const rFill = unit * STROKE_RADIUS_SCREEN;
    const rCase = unit * CASING_RADIUS_SCREEN;
    const pad = rCase - rFill;

    fill.position.copy(this.segMid);
    fill.quaternion.copy(this.segQuat);
    fill.scale.set(rFill, length, rFill);
    fill.visible = true;

    casing.position.copy(this.segMid);
    casing.quaternion.copy(this.segQuat);
    casing.scale.set(rCase, length + pad * 2, rCase);
    casing.visible = true;
  }

  private setDashedStroke(fill: THREE.InstancedMesh, casing: THREE.InstancedMesh, from: THREE.Vector3, to: THREE.Vector3): void {
    const length = from.distanceTo(to);
    if (length <= 1e-4) {
      fill.count = casing.count = 0;
      fill.visible = casing.visible = false;
      return;
    }
    this.segDir.subVectors(to, from).divideScalar(length);
    this.segQuat.setFromUnitVectors(UP_AXIS, this.segDir);
    this.segMid.addVectors(from, to).multiplyScalar(0.5);
    const unit = this.screenUnit(this.segMid);
    const desiredDash = Math.max(0.04, unit * DASH_LEN_SCREEN);
    const desiredGap = desiredDash * (DASH_GAP_SCREEN / DASH_LEN_SCREEN);
    const count = Math.min(MAX_DASHES, Math.max(1, Math.round((length + desiredGap) / (desiredDash + desiredGap))));
    const stride = count === 1 ? length : (length + desiredGap) / count;
    const dashLen = count === 1 ? length : Math.max(0.02, stride - desiredGap);

    for (let i = 0; i < count; i++) {
      const t0 = i * stride;
      const t1 = Math.min(length, t0 + dashLen);
      const len = Math.max(0.01, t1 - t0);
      this.segStart.copy(from).addScaledVector(this.segDir, t0);
      this.segEnd.copy(from).addScaledVector(this.segDir, t1);
      this.segMid.addVectors(this.segStart, this.segEnd).multiplyScalar(0.5);
      const localUnit = this.screenUnit(this.segMid);
      const rFill = localUnit * STROKE_RADIUS_SCREEN;
      const rCase = localUnit * CASING_RADIUS_SCREEN;
      const pad = rCase - rFill;

      this.segScale.set(rFill, len, rFill);
      this.segMatrix.compose(this.segMid, this.segQuat, this.segScale);
      fill.setMatrixAt(i, this.segMatrix);

      this.segScale.set(rCase, len + pad * 2, rCase);
      this.segMatrix.compose(this.segMid, this.segQuat, this.segScale);
      casing.setMatrixAt(i, this.segMatrix);
    }
    fill.count = casing.count = count;
    fill.instanceMatrix.needsUpdate = casing.instanceMatrix.needsUpdate = true;
    fill.visible = casing.visible = true;
  }

  private readout(): { total: number; horizontal: number; vertical: number; amah: number } | null {
    if (this.ends.length < 2) return null;
    const { worldA: a, worldB: b } = this;
    const amah = this.options.amahMeters();
    return {
      total: a.distanceTo(b),
      horizontal: this.scratch.set(b.x - a.x, 0, b.z - a.z).length(),
      vertical: Math.abs(b.y - a.y),
      amah,
    };
  }

  private render(): void {
    const reading = this.readout();
    const key = `${this.lang}|${this.ends.length}|${this.on}|${reading ? `${reading.total.toFixed(4)},${reading.horizontal.toFixed(4)},${reading.vertical.toFixed(4)},${reading.amah}` : ''}`;
    if (key === this.shown) return;
    this.shown = key;
    if (!this.on) {
      this.element.replaceChildren();
      return;
    }
    const lang = this.lang;
    const w = (name: string): string => escapeHtml(t(lang, name));
    const pair = (meters: number, amah: number): string =>
      `<bdi dir="ltr" class="mr-num">${formats[lang].format(meters / amah)}</bdi> ${w('measureAmos')}`
      + ` <i aria-hidden="true">·</i> <bdi dir="ltr" class="mr-num">${formats[lang].format(meters)}</bdi> ${w('measureMeters')}`;
    const rows = reading
      ? ([
        ['measureTotal', reading.total, 'mr-total'],
        ['measureHorizontal', reading.horizontal, 'mr-leg-h'],
        ['measureVertical', reading.vertical, 'mr-leg-v'],
      ] as const).map(([label, meters, tone]) => `<div class="mr-row ${tone}"><span class="mr-label">${w(label)}</span><span class="mr-value">${pair(meters, reading.amah)}</span></div>`).join('')
      + `<p class="mr-note">${escapeHtml(t(lang, 'measureStandard', '@@NUM@@')).replace('@@NUM@@', `<bdi dir="ltr">${escapeHtml(formats[lang].format(Math.round(reading.amah * 1000) / 10))}</bdi>`)}</p>`
      : `<p class="mr-prompt">${w(this.ends.length === 0 ? 'measureFirst' : 'measureSecond')}</p>`;
    this.element.lang = lang;
    this.element.dir = lang === 'he' || lang === 'yi' ? 'rtl' : 'ltr';
    this.element.innerHTML = `<div class="mr-body">${rows}</div>
<div class="mr-actions">
  <button type="button" class="hud-button" data-measure="new"${this.ends.length ? '' : ' disabled'}>${w('measureNew')}</button>
  <button type="button" class="hud-button" data-measure="end">${w('measureEnd')}</button>
</div>`;
  }
}
