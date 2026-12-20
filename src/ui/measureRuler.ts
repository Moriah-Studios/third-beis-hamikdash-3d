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
const CLICK_SLOP = 6;
const GOLD = 0xd4af37;
const LEG_HORIZONTAL = 0xc9962c;
const LEG_VERTICAL = 0x3b8fd9;
const MARKER_SCREEN = 0.0065;
const RING_SCREEN = 0.016;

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
}

interface End {
  /** Position in the frame of the scaled group, when the end stands on it. */
  local: THREE.Vector3 | null;
  world: THREE.Vector3;
}

const formats: Record<Lang, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en', { maximumFractionDigits: 2 }),
  he: new Intl.NumberFormat('he', { maximumFractionDigits: 2 }),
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
  private readonly lines: { main: THREE.Line; horizontal: THREE.Line; vertical: THREE.Line };
  private readonly sphereGeometry = new THREE.SphereGeometry(1, 16, 12);
  private readonly ringGeometry = new THREE.RingGeometry(0.72, 1, 28);
  private readonly materials: THREE.Material[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [this.sphereGeometry, this.ringGeometry];
  private readonly worldA = new THREE.Vector3();
  private readonly worldB = new THREE.Vector3();
  private readonly elbow = new THREE.Vector3();
  private readonly scratch = new THREE.Vector3();
  private press: { id: number; x: number; y: number; moved: boolean } | null = null;
  private lang: Lang;
  private on = false;
  private shown = '';
  private placed = '';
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
    const line = (material: THREE.Material): THREE.Line => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      this.geometries.push(geometry);
      const node = new THREE.Line(geometry, material);
      node.visible = false;
      node.frustumCulled = false;
      node.renderOrder = 999;
      node.raycast = () => undefined;
      node.userData.measureIgnore = true;
      this.group.add(node);
      return node;
    };
    this.lines = {
      main: line(this.track(new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false }))),
      horizontal: line(this.track(new THREE.LineDashedMaterial({
        color: LEG_HORIZONTAL, transparent: true, opacity: 0.92, depthTest: false, depthWrite: false, dashSize: 0.6, gapSize: 0.4,
      }))),
      vertical: line(this.track(new THREE.LineDashedMaterial({
        color: LEG_VERTICAL, transparent: true, opacity: 0.92, depthTest: false, depthWrite: false, dashSize: 0.6, gapSize: 0.4,
      }))),
    };
    options.scene.add(this.group);

    this.element.className = 'measure-pill hud-panel';
    this.element.hidden = true;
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
      if (press && event.pointerId === press.id && Math.hypot(event.clientX - press.x, event.clientY - press.y) >= CLICK_SLOP) press.moved = true;
    }, { signal });
    canvas.addEventListener('pointerup', (event) => {
      const { press } = this;
      this.press = null;
      if (!this.on || !press || event.pointerId !== press.id) return;
      // The travel is checked again at release, so a drag that ended where it began is still a drag.
      if (press.moved || Math.hypot(event.clientX - press.x, event.clientY - press.y) >= CLICK_SLOP) return;
      this.place(event.clientX, event.clientY);
    }, { signal });
    canvas.addEventListener('pointercancel', () => (this.press = null), { signal });
    // Capture phase, so the keys of the film and the drawer never see the Escape that leaves the ruler.
    window.addEventListener('keydown', (event) => {
      if (!this.on || event.key !== 'Escape') return;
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
    this.element.hidden = !on;
    this.shown = '';
    this.render();
    this.options.onActive(on);
  }

  /** Forget both ends, and keep the ruler on. */
  clear(): void {
    this.ends.length = 0;
    this.placed = '';
    for (const node of [...this.markers, ...this.rings, this.lines.main, this.lines.horizontal, this.lines.vertical]) node.visible = false;
    this.group.visible = false;
    this.shown = '';
    this.render();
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
    if (this.ends.length < 2) this.lines.main.visible = this.lines.horizontal.visible = this.lines.vertical.visible = false;
    this.markers[1]!.visible = this.rings[1]!.visible = this.ends.length === 2;
    this.placed = '';
    this.shown = '';
    this.update();
  }

  private placeLines(): void {
    const { worldA: a, worldB: b, elbow } = this;
    const key = `${a.x},${a.y},${a.z},${b.x},${b.y},${b.z}`;
    this.lines.main.visible = this.lines.horizontal.visible = this.lines.vertical.visible = true;
    if (key === this.placed) return;
    this.placed = key;
    elbow.set(b.x, a.y, b.z);
    this.setLine(this.lines.main, a, b, false);
    this.setLine(this.lines.horizontal, a, elbow, true);
    this.setLine(this.lines.vertical, elbow, b, true);
  }

  private setLine(line: THREE.Line, from: THREE.Vector3, to: THREE.Vector3, dashed: boolean): void {
    const attribute = line.geometry.getAttribute('position') as THREE.BufferAttribute;
    attribute.setXYZ(0, from.x, from.y, from.z);
    attribute.setXYZ(1, to.x, to.y, to.z);
    attribute.needsUpdate = true;
    line.geometry.computeBoundingSphere();
    if (!dashed) return;
    const length = from.distanceTo(to);
    const material = line.material as THREE.LineDashedMaterial;
    material.dashSize = Math.max(0.05, length / 24);
    material.gapSize = material.dashSize * 0.6;
    line.computeLineDistances();
    // Sub-pixel legs have nothing to dash.
    line.visible = length > 1e-4;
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
    this.element.dir = lang === 'he' ? 'rtl' : 'ltr';
    this.element.innerHTML = `<div class="mr-body">${rows}</div>
<div class="mr-actions">
  <button type="button" class="hud-button" data-measure="new"${this.ends.length ? '' : ' disabled'}>${w('measureNew')}</button>
  <button type="button" class="hud-button" data-measure="end">${w('measureEnd')}</button>
</div>`;
  }
}
