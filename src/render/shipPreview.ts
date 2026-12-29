import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { HullId } from '../data'
import { loadPreviewHull } from './assets'
import { disposeObject3D, disposeScene } from './dispose'
import { bindWebGlRecovery, rendererPixelRatio } from './postfx'

export type ShipPreviewHandle = {
  setHull: (hull: HullId, color: string, skinId?: string, raceId?: string) => void
  resize: () => void
  dispose: () => void
}

const FILL = 0.76
const MIN_ZOOM = 0.62
const MAX_ZOOM = 1.72

function hangarBackdrop(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#07101c'
  ctx.fillRect(0, 0, 512, 512)
  const glow = ctx.createRadialGradient(256, 236, 18, 256, 256, 250)
  glow.addColorStop(0, 'rgba(92, 168, 230, 0.42)')
  glow.addColorStop(0.38, 'rgba(28, 62, 108, 0.28)')
  glow.addColorStop(1, 'rgba(5, 10, 20, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 512, 512)
  ctx.strokeStyle = 'rgba(110, 176, 230, 0.13)'
  ctx.lineWidth = 1
  for (let i = 0; i <= 512; i += 32) {
    ctx.beginPath()
    ctx.moveTo(i + 0.5, 0)
    ctx.lineTo(i + 0.5, 512)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, i + 0.5)
    ctx.lineTo(512, i + 0.5)
    ctx.stroke()
  }
  ctx.fillStyle = 'rgba(210, 230, 255, 0.55)'
  for (let i = 0; i < 28; i += 1) {
    const x = (i * 97) % 512
    const y = (i * 53) % 512
    ctx.fillRect(x, y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

function meshBounds(root: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3()
  root.updateMatrixWorld(true)
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh || !mesh.geometry) return
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
    const geom = mesh.geometry.boundingBox
    if (!geom) return
    box.union(geom.clone().applyMatrix4(mesh.matrixWorld))
  })
  return box
}

function applyEnvIntensity(root: THREE.Object3D, intensity: number) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh || !mesh.material) return
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const mat of mats) {
      const std = mat as THREE.MeshStandardMaterial
      if ('envMapIntensity' in std) std.envMapIntensity = intensity
    }
  })
}

export function createShipPreview(canvas: HTMLCanvasElement): ShipPreviewHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.setPixelRatio(rendererPixelRatio())
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.setClearColor(0x07101c, 1)

  const scene = new THREE.Scene()
  const backdrop = hangarBackdrop()
  scene.background = backdrop

  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 80)
  const hemi = new THREE.HemisphereLight(0xe6f2ff, 0x3b4a68, 0.82)
  const ambient = new THREE.AmbientLight(0xffffff, 0.26)
  const key = new THREE.DirectionalLight(0xfff6e8, 1.85)
  key.position.set(4.6, 6.4, 5.2)
  const fill = new THREE.DirectionalLight(0x99ccff, 0.52)
  fill.position.set(-5.2, 2.4, 4.4)
  const rim = new THREE.DirectionalLight(0xd8ecff, 0.88)
  rim.position.set(-1.4, 5.6, -6.2)
  scene.add(hemi, ambient, key, fill, rim)

  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const env = pmrem.fromScene(room, 0.04).texture
  scene.environment = env
  scene.environmentIntensity = 0.86
  pmrem.dispose()
  disposeObject3D(room)

  canvas.style.touchAction = 'none'

  let hull: THREE.Group | null = null
  let token = 0
  let frame = 0
  let alive = true
  let contextLost = false
  let dragging = false
  let theta = 1.18
  let phi = 1.2
  let zoom = 1
  let frameDistance = 3.2
  let lastX = 0
  let lastY = 0
  let pinch = 0
  const pointers = new Map<number, { x: number; y: number }>()

  const applyCamera = (distance = frameDistance * zoom) => {
    const sinPhi = Math.sin(phi)
    camera.position.set(distance * sinPhi * Math.sin(theta), distance * Math.cos(phi), distance * sinPhi * Math.cos(theta))
    camera.near = Math.max(0.02, distance / 80)
    camera.far = Math.max(40, distance * 12)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
  }

  const projectedFill = (box: THREE.Box3) => {
    const corners = [
      new THREE.Vector3(box.min.x, box.min.y, box.min.z),
      new THREE.Vector3(box.min.x, box.min.y, box.max.z),
      new THREE.Vector3(box.min.x, box.max.y, box.min.z),
      new THREE.Vector3(box.min.x, box.max.y, box.max.z),
      new THREE.Vector3(box.max.x, box.min.y, box.min.z),
      new THREE.Vector3(box.max.x, box.min.y, box.max.z),
      new THREE.Vector3(box.max.x, box.max.y, box.min.z),
      new THREE.Vector3(box.max.x, box.max.y, box.max.z),
    ]
    let minX = 1
    let maxX = -1
    let minY = 1
    let maxY = -1
    for (const corner of corners) {
      corner.project(camera)
      minX = Math.min(minX, corner.x)
      maxX = Math.max(maxX, corner.x)
      minY = Math.min(minY, corner.y)
      maxY = Math.max(maxY, corner.y)
    }
    return Math.max((maxX - minX) / 2, (maxY - minY) / 2)
  }

  const frameHull = () => {
    if (!hull) {
      applyCamera()
      return
    }
    hull.position.set(0, 0, 0)
    hull.updateMatrixWorld(true)
    let box = meshBounds(hull)
    if (box.isEmpty()) box = new THREE.Box3().setFromObject(hull)
    const center = box.getCenter(new THREE.Vector3())
    hull.position.sub(center)
    hull.updateMatrixWorld(true)
    box = meshBounds(hull)
    if (box.isEmpty()) box = new THREE.Box3().setFromObject(hull)
    let distance = 6
    for (let i = 0; i < 4; i += 1) {
      applyCamera(distance)
      const fill = projectedFill(box)
      if (fill < 0.001) break
      distance *= fill / FILL
    }
    frameDistance = Math.max(0.4, distance)
    applyCamera()
  }

  const resize = () => {
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    renderer.setPixelRatio(rendererPixelRatio())
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    frameHull()
  }

  const tick = () => {
    if (!alive) return
    frame = requestAnimationFrame(tick)
    if (contextLost) return
    if (!dragging) theta += 0.006
    applyCamera()
    renderer.render(scene, camera)
  }

  const onPointerDown = (event: PointerEvent) => {
    canvas.setPointerCapture(event.pointerId)
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    dragging = true
    lastX = event.clientX
    lastY = event.clientY
    if (pointers.size === 2) {
      const pts = [...pointers.values()]
      pinch = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y)
    }
  }

  const onPointerMove = (event: PointerEvent) => {
    if (!pointers.has(event.pointerId)) return
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.size === 2) {
      const pts = [...pointers.values()]
      const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y)
      if (pinch > 0) zoom = THREE.MathUtils.clamp(zoom * (pinch / Math.max(1, dist)), MIN_ZOOM, MAX_ZOOM)
      pinch = dist
      applyCamera()
      return
    }
    if (!dragging) return
    theta -= (event.clientX - lastX) * 0.01
    phi = THREE.MathUtils.clamp(phi + (event.clientY - lastY) * 0.01, 0.28, 1.42)
    lastX = event.clientX
    lastY = event.clientY
    applyCamera()
  }

  const onPointerUp = (event: PointerEvent) => {
    pointers.delete(event.pointerId)
    if (pointers.size < 2) pinch = 0
    if (pointers.size === 0) dragging = false
  }

  const onWheel = (event: WheelEvent) => {
    event.preventDefault()
    zoom = THREE.MathUtils.clamp(zoom * (event.deltaY > 0 ? 1.08 : 0.92), MIN_ZOOM, MAX_ZOOM)
    applyCamera()
  }

  const unbindContext = bindWebGlRecovery(
    canvas,
    () => {
      contextLost = true
    },
    () => {
      contextLost = false
      resize()
    },
  )

  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerUp)
  canvas.addEventListener('wheel', onWheel, { passive: false })

  resize()
  tick()

  return {
    setHull(next, color, skinId, raceId) {
      const id = ++token
      void loadPreviewHull(next, color, skinId, raceId).then((mesh) => {
        if (!alive || id !== token) {
          disposeObject3D(mesh)
          return
        }
        if (hull) {
          scene.remove(hull)
          disposeObject3D(hull)
        }
        applyEnvIntensity(mesh, 1)
        hull = mesh
        scene.add(mesh)
        zoom = 1
        frameHull()
      })
    },
    resize,
    dispose() {
      alive = false
      cancelAnimationFrame(frame)
      unbindContext()
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerUp)
      canvas.removeEventListener('wheel', onWheel)
      if (hull) {
        scene.remove(hull)
        disposeObject3D(hull)
        hull = null
      }
      scene.background = null
      backdrop.dispose()
      disposeScene(scene)
      renderer.dispose()
    },
  }
}
