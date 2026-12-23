import * as THREE from 'three'
import type { ChassisStyle, HullId } from '../data'
import { loadShipMesh } from './assets'
import { createPostStack, createRenderer, type PostStack } from './postfx'
import { createStarfield, tickStarfield } from './starfield'
import { tickShip } from './ships'

export type ShipPreviewHandle = {
  show: (hullId: HullId, chassisStyle: ChassisStyle, factionColor: string) => Promise<void>
  resize: () => void
  dispose: () => void
}

export function createShipPreview(canvas: HTMLCanvasElement): ShipPreviewHandle {
  const renderer = createRenderer(canvas)
  renderer.toneMappingExposure = 1.12
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x03060f)
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40)
  camera.position.set(1.7, 0.85, 2.35)
  camera.lookAt(0, 0.05, 0)
  const starfield = createStarfield()
  scene.add(starfield)
  scene.add(new THREE.AmbientLight(0x6a7c9c, 0.38))
  const key = new THREE.DirectionalLight(0xffe2b0, 1.7)
  key.position.set(3.2, 2.4, 2.6)
  const rim = new THREE.DirectionalLight(0x6ecbff, 1.05)
  rim.position.set(-3, 1.2, -2.2)
  scene.add(key, rim)
  let ship: THREE.Group | null = null
  let raf = 0
  let post: PostStack | null = null
  let yaw = 0.55
  let pitch = 0.18
  let dragging = false
  let lastX = 0
  let lastY = 0
  let token = 0

  function size() {
    const w = canvas.clientWidth || 240
    const h = canvas.clientHeight || 160
    renderer.setSize(w, h, false)
    camera.aspect = w / Math.max(1, h)
    camera.updateProjectionMatrix()
    if (!post) post = createPostStack(renderer, scene, camera, w, h)
    else post.setSize(w, h)
  }

  const onDown = (ev: PointerEvent) => {
    dragging = true
    lastX = ev.clientX
    lastY = ev.clientY
    canvas.setPointerCapture(ev.pointerId)
  }
  const onMove = (ev: PointerEvent) => {
    if (!dragging) return
    yaw += (ev.clientX - lastX) * 0.012
    pitch = Math.max(-0.7, Math.min(0.7, pitch + (ev.clientY - lastY) * 0.01))
    lastX = ev.clientX
    lastY = ev.clientY
  }
  const onUp = (ev: PointerEvent) => {
    dragging = false
    if (canvas.hasPointerCapture(ev.pointerId)) canvas.releasePointerCapture(ev.pointerId)
  }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onUp)

  function frame() {
    raf = requestAnimationFrame(frame)
    const t = performance.now() / 1000
    tickStarfield(starfield, t)
    if (ship) {
      if (!dragging) yaw += 0.008
      ship.rotation.y = yaw
      ship.rotation.x = pitch
      tickShip(ship, t)
    }
    post?.render()
  }
  size()
  raf = requestAnimationFrame(frame)

  return {
    async show(hullId, chassisStyle, factionColor) {
      const mine = ++token
      const mesh = await loadShipMesh(hullId, factionColor, chassisStyle)
      if (mine !== token) return
      if (ship) scene.remove(ship)
      ship = mesh
      scene.add(ship)
    },
    resize: size,
    dispose() {
      token += 1
      cancelAnimationFrame(raf)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      post?.dispose()
      renderer.dispose()
    },
  }
}
