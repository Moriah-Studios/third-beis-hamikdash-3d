import * as THREE from 'three'

export interface VRControllerOptions {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  /** World metres. Return null for a blocked or unsupported location. */
  getFloorHeight?: (x: number, z: number, currentY: number) => number | null
  onSelectObject?: (object: THREE.Object3D) => void
  /** While true, render directly with renderer.render(scene, camera) in setAnimationLoop. */
  onSessionChange?: (inVR: boolean) => void
}

export interface VRController {
  readonly rig: THREE.Group
  readonly isPresenting: boolean
  isSupported(): Promise<boolean>
  enterVR(): Promise<boolean>
  exitVR(): Promise<void>
  teleportTo(x: number, floorY: number, z: number, yawRadians?: number): void
  /** Seconds since the previous XR frame, before rendering. */
  update(dt: number): void
  dispose(): void
}

const EYE_HEIGHT = 1.65
const HOLD_SECONDS = 0.28
const ARC_STEPS = 48
const SNAP = Math.PI / 6

/** A metre-scale, floor-relative rig. The host owns the animation loop and desktop controls.
 * Tap a trigger (or pinch) to inspect. Hold to aim, then release over a ring to move.
 */
export function createVRController(options: VRControllerOptions): VRController {
  const { scene, camera, renderer: { xr }, getFloorHeight, onSelectObject, onSessionChange } = options
  const rig = new THREE.Group()
  rig.name = 'XR floor'
  rig.visible = false
  const desktop = new THREE.PerspectiveCamera()
  let desktopParent: THREE.Object3D | null = null
  let enabled = false, foveation = 0
  let session: XRSession | null = null
  let entering: Promise<boolean> | null = null
  let exiting: Promise<void> | null = null
  let cancelled = false, presenting = false, disposed = false, spawnSet = false
  let cooldown = 0, snapReady = true

  const head = new THREE.Vector3(), forward = new THREE.Vector3()
  const origin = new THREE.Vector3(), direction = new THREE.Vector3()
  const landing = new THREE.Vector3()
  const raycaster = new THREE.Raycaster()
  const hits: THREE.Intersection[] = []
  const laserGeometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(), new THREE.Vector3(0, 0, -8),
  ])
  const laserMaterial = new THREE.LineBasicMaterial({ color: 0x92dcff, transparent: true, opacity: 0.72, depthWrite: false })
  const points = new THREE.BufferAttribute(new Float32Array(3 * (ARC_STEPS + 1)), 3).setUsage(THREE.DynamicDrawUsage)
  const arc = new THREE.Line(
    new THREE.BufferGeometry().setAttribute('position', points),
    new THREE.LineBasicMaterial({ color: 0xffce60, toneMapped: false }),
  )
  arc.frustumCulled = false
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.23, 0.29, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffce60, side: THREE.DoubleSide, toneMapped: false }),
  )
  ring.name = 'Teleport landing'
  arc.name = 'Teleport arc'
  ring.visible = arc.visible = false
  scene.add(rig, arc, ring)

  function floor(x: number, z: number, y: number) {
    const result = getFloorHeight ? getFloorHeight(x, z, y) : y
    return result !== null && Number.isFinite(result) ? result : null
  }

  // Three's XR camera uses the first view's pose. Average both eye offsets
  // to rotate around the viewer, even after physical room-scale movement.
  function readHead() {
    const view = xr.getCamera()
    const eyes = view.cameras
    if (eyes.length >= 2) head.addVectors(eyes[0].position, eyes[1].position).multiplyScalar(0.5)
    else head.copy(view.position)
    head.applyQuaternion(rig.quaternion).add(rig.position)
    forward.set(0, 0, -1).applyQuaternion(view.quaternion).applyQuaternion(rig.quaternion)
    forward.y = 0
    forward.normalize()
  }

  function teleportTo(x: number, floorY: number, z: number, yawRadians?: number) {
    if (disposed || !Number.isFinite(x) || !Number.isFinite(floorY) || !Number.isFinite(z)) return
    if (yawRadians !== undefined && Number.isFinite(yawRadians)) rig.rotation.y = yawRadians
    rig.position.set(x, floorY, z)
    if (presenting) {
      readHead()
      rig.position.x += x - head.x
      rig.position.z += z - head.z
    } else spawnSet = true
    rig.updateMatrixWorld(true)
  }

  function aim(controller: THREE.Group) {
    controller.updateWorldMatrix(true, false)
    origin.setFromMatrixPosition(controller.matrixWorld)
    direction.set(0, 0, -1).transformDirection(controller.matrixWorld)
  }

  function trace(controller: THREE.Group) {
    aim(controller)
    points.setXYZ(0, origin.x, origin.y, origin.z)
    let count = 1
    ring.visible = false
    for (let i = 1; i <= ARC_STEPS; i++) {
      const t = i * 0.04
      let x = origin.x + direction.x * 8 * t
      let z = origin.z + direction.z * 8 * t
      let y = origin.y + direction.y * 8 * t - 4.905 * t * t
      const surface = floor(x, z, rig.position.y)
      if (surface !== null && y <= surface && points.getY(i - 1) >= surface) {
        // Interpolate the final chord, then recheck the landing side of a ledge.
        const fraction = (points.getY(i - 1) - surface) / (points.getY(i - 1) - y || 1)
        x = THREE.MathUtils.lerp(points.getX(i - 1), x, fraction)
        z = THREE.MathUtils.lerp(points.getZ(i - 1), z, fraction)
        const hit = floor(x, z, rig.position.y)
        if (hit !== null && Math.abs(hit - surface) < 0.2) {
          landing.set(x, hit, z)
          y = hit + 0.025
          ring.position.set(x, y, z)
          ring.visible = true
        }
      }
      points.setXYZ(i, x, y, z)
      count++
      if (ring.visible || (surface !== null && y < surface)) break
    }
    points.needsUpdate = true
    arc.geometry.setDrawRange(0, count)
    arc.material.color.setHex(ring.visible ? 0xffce60 : 0x91a2b6)
    arc.visible = true
  }

  // Intersections are collected only on a tap. Avoid hidden era roots, the
  // camera rig, and teleport helpers, which Raycaster would otherwise hit.
  function visibleMeshes(object: THREE.Object3D) {
    if (!object.visible || object === rig || object === arc || object === ring) return
    if (object instanceof THREE.Mesh && object.material.visible !== false && object.layers.test(raycaster.layers)) {
      object.raycast(raycaster, hits)
    }
    for (let i = 0; i < object.children.length; i++) visibleMeshes(object.children[i])
  }
  function select(controller: THREE.Group) {
    if (!onSelectObject) return
    aim(controller)
    raycaster.set(origin, direction)
    hits.length = 0
    visibleMeshes(scene)
    let closest = hits[0]
    for (let i = 1; i < hits.length; i++) {
      if (hits[i].distance < closest.distance) closest = hits[i]
    }
    hits.length = 0
    if (closest) onSelectObject(closest.object)
  }

  let held: THREE.Group | null = null
  let elapsed = 0
  function release() {
    held = null
    elapsed = 0
    arc.visible = ring.visible = false
  }
  function bind(index: number) {
    const controller = xr.getController(index)
    const laser = new THREE.Line(laserGeometry, laserMaterial)
    controller.add(laser)
    rig.add(controller)
    function start() {
      if (!presenting || held) return
      held = controller
      elapsed = 0
    }
    function complete() {
      if (!presenting || (held && held !== controller)) return
      // WebXR dispatches select before selectend on a successful gesture.
      if (held && elapsed >= HOLD_SECONDS) {
        if (ring.visible && controller.visible) teleportTo(landing.x, landing.y, landing.z)
      } else select(controller)
      release()
      laser.visible = true
    }
    function cancel() {
      if (held === controller) release()
      laser.visible = true
    }
    controller.addEventListener('selectstart', start)
    controller.addEventListener('select', complete)
    controller.addEventListener('selectend', cancel)
    controller.addEventListener('disconnected', cancel)
    return {
      controller, laser,
      detach() {
        controller.removeEventListener('selectstart', start)
        controller.removeEventListener('select', complete)
        controller.removeEventListener('selectend', cancel)
        controller.removeEventListener('disconnected', cancel)
        controller.remove(laser)
        rig.remove(controller)
      },
    }
  }
  const hands = [bind(0), bind(1)]

  function update(dt: number) {
    if (!presenting || !session || disposed) return
    const delta = THREE.MathUtils.clamp(dt, 0, 0.1)
    cooldown = Math.max(0, cooldown - delta)
    let strafe = 0, walk = 0, turn = 0
    const sources = session.inputSources
    for (let i = 0; i < sources.length; i++) {
      const source = sources[i]
      const axes = source.gamepad?.axes
      if (!axes || axes.length < 2) continue
      const axis = axes.length >= 4 ? 2 : 0
      if (source.handedness === 'left') {
        strafe = axes[axis]
        walk = -axes[axis + 1]
      } else if (source.handedness === 'right') turn = axes[axis]
    }
    if (Math.abs(turn) < 0.35) snapReady = true
    if (snapReady && !cooldown && Math.abs(turn) > 0.7) {
      readHead()
      teleportTo(head.x, rig.position.y, head.z, rig.rotation.y - Math.sign(turn) * SNAP)
      cooldown = 0.32
      snapReady = false
    }
    const magnitude = Math.sqrt(walk * walk + strafe * strafe)
    if (magnitude > 0.18) {
      readHead()
      const speed = 1.65 * delta * Math.min(1, (magnitude - 0.18) / 0.82) / magnitude
      const dx = (forward.x * walk - forward.z * strafe) * speed
      const dz = (forward.z * walk + forward.x * strafe) * speed
      const y = floor(head.x + dx, head.z + dz, rig.position.y)
      if (y !== null) {
        rig.position.x += dx
        rig.position.z += dz
        rig.position.y = y
      }
    }
    rig.updateMatrixWorld(true)
    if (held) {
      elapsed += delta
      if (!held.visible) release()
      else if (elapsed >= HOLD_SECONDS) trace(held)
    }
    for (let i = 0; i < hands.length; i++) {
      hands[i].laser.visible = !arc.visible || held !== hands[i].controller
    }
  }

  async function isSupported() {
    try {
      return !disposed && typeof navigator !== 'undefined' && !!navigator.xr &&
        await navigator.xr.isSessionSupported('immersive-vr')
    } catch {
      return false
    }
  }

  function attach() {
    camera.updateWorldMatrix(true, false)
    desktopParent = camera.parent
    desktop.copy(camera, false)
    if (!spawnSet) {
      camera.getWorldPosition(head)
      camera.getWorldDirection(forward)
      rig.rotation.y = Math.atan2(-forward.x, -forward.z)
      // An aerial desktop view is not a floor. Assume sea level without a height provider.
      const y = getFloorHeight ? floor(head.x, head.z, head.y - EYE_HEIGHT) : 0
      rig.position.set(head.x, y ?? 0, head.z)
    }
    spawnSet = false
    rig.add(camera)
    camera.position.set(0, 0, 0)
    camera.quaternion.identity()
    camera.scale.setScalar(1)
    camera.updateMatrix()
    rig.visible = true
    rig.updateMatrixWorld(true)
    presenting = true
    onSessionChange?.(true)
  }

  function finish() {
    if (!session) return
    session.removeEventListener('end', finish)
    session = null
    release()
    cooldown = 0
    snapReady = true
    for (const hand of hands) hand.laser.visible = true
    xr.enabled = enabled
    xr.setFoveation?.(foveation)
    if (!presenting) return
    presenting = false
    rig.visible = false
    camera.removeFromParent()
    if (desktopParent) desktopParent.add(camera)
    desktopParent = null
    camera.position.copy(desktop.position)
    camera.quaternion.copy(desktop.quaternion)
    camera.scale.copy(desktop.scale)
    camera.matrix.copy(desktop.matrix)
    camera.fov = desktop.fov
    camera.zoom = desktop.zoom
    camera.near = desktop.near
    camera.far = desktop.far
    camera.aspect = desktop.aspect
    camera.projectionMatrix.copy(desktop.projectionMatrix)
    camera.projectionMatrixInverse.copy(desktop.projectionMatrixInverse)
    camera.updateWorldMatrix(true, true)
    onSessionChange?.(false)
  }

  async function startSession(): Promise<boolean> {
    let requested: XRSession | undefined
    try {
      // Keep requestSession in the user activation task, without a support probe.
      requested = await navigator.xr!.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
      })
      let useFloor = true
      try {
        await requested.requestReferenceSpace('local-floor')
      } catch {
        useFloor = false
      }
      if (disposed || cancelled) {
        await requested.end()
        return false
      }
      enabled = xr.enabled
      foveation = xr.getFoveation?.() ?? 1
      session = requested
      xr.enabled = true
      xr.setReferenceSpaceType(useFloor ? 'local-floor' : 'local')
      xr.setFramebufferScaleFactor(1)
      xr.setFoveation?.(1)
      // Register after Three so its native end handler restores renderer state first.
      const ready = xr.setSession(requested)
      requested.addEventListener('end', finish)
      await ready
      if (session !== requested) return false
      if (disposed || cancelled) {
        await requested.end()
        finish()
        return false
      }
      if (!useFloor) {
        const local = xr.getReferenceSpace()
        if (local) xr.setReferenceSpace(local.getOffsetReferenceSpace(new XRRigidTransform({ y: -EYE_HEIGHT })))
      }
      attach()
      return true
    } catch {
      if (requested) {
        try { await requested.end() } catch { /* May already have ended during setup. */ }
      }
      finish()
      return false
    }
  }

  function enterVR(): Promise<boolean> {
    if (disposed || exiting || typeof navigator === 'undefined' || !navigator.xr) return Promise.resolve(false)
    if (entering) return entering
    if (presenting || xr.isPresenting) return Promise.resolve(presenting)
    cancelled = false
    entering = startSession().finally(() => { entering = null })
    return entering
  }

  async function endSession() {
    if (entering) await entering
    if (session) {
      await session.end()
      finish()
    }
  }
  function exitVR(): Promise<void> {
    cancelled = true
    exiting ??= endSession().finally(() => { exiting = null })
    return exiting
  }

  return {
    rig, get isPresenting() { return presenting },
    isSupported, enterVR, exitVR, teleportTo, update,
    dispose() {
      if (disposed) return
      disposed = true
      void exitVR().catch(() => finish())
      if (presenting) finish()
      for (const hand of hands) hand.detach()
      scene.remove(rig, arc, ring)
      laserGeometry.dispose()
      laserMaterial.dispose()
      arc.geometry.dispose()
      arc.material.dispose()
      ring.geometry.dispose()
      ring.material.dispose()
    },
  }
}
