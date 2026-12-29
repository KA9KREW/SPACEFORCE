import * as THREE from 'three'
import type { EnvironmentId } from '../data'
import { loadPlanetMesh } from './assets'
import { disposeObject3D, disposeScene } from './dispose'
import { bindWebGlRecovery, createRenderer, rendererPixelRatio } from './postfx'
import { tickAaaPlanet } from './planetMesh'

export type PlanetPreviewSpec = {
  biome: EnvironmentId
  colonized: boolean
  shielded?: boolean
  seed?: number
  rings?: boolean
}

export type PlanetPreviewHandle = {
  setPlanet: (spec: PlanetPreviewSpec) => Promise<void>
  resize: () => void
  dispose: () => void
}

export type PlanetPreviewMode = 'thumb' | 'showcase' | 'hero'

const HERO_MIN_ZOOM = 0.62
const HERO_MAX_ZOOM = 1.85

function starfieldBackdrop(): THREE.Points {
  const count = 220
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    const radius = 8 + (i % 7) * 0.35
    const theta = (i * 2.399) % (Math.PI * 2)
    const phi = Math.acos(1 - (2 * ((i * 0.618) % 1)))
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta)
    positions[i * 3 + 1] = radius * Math.cos(phi)
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta)
    const warm = i % 5 === 0
    colors[i * 3] = warm ? 1 : 0.72
    colors[i * 3 + 1] = warm ? 0.92 : 0.82
    colors[i * 3 + 2] = warm ? 0.74 : 1
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ size: 0.045, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false }),
  )
}

export function createPlanetPreview(canvas: HTMLCanvasElement, mode: boolean | PlanetPreviewMode = false): PlanetPreviewHandle {
  const resolved: PlanetPreviewMode = mode === true ? 'showcase' : mode === false ? 'thumb' : mode
  const showcase = resolved === 'showcase'
  const hero = resolved === 'hero'
  const scenic = showcase || hero
  const renderer = createRenderer(canvas)
  renderer.toneMappingExposure = hero ? 1.28 : showcase ? 1.22 : 1.15
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(scenic ? 0x02050d : 0x050814)
  const camera = new THREE.PerspectiveCamera(hero ? 34 : showcase ? 36 : 40, 1, 0.1, 40)
  camera.position.set(0, hero ? 0.22 : showcase ? 0.18 : 0.4, hero ? 3.35 : showcase ? 3.55 : 4.2)
  scene.add(new THREE.AmbientLight(0x6d7ea3, scenic ? 0.28 : 0.4))
  const key = new THREE.DirectionalLight(0xfff1d0, hero ? 2.05 : showcase ? 1.85 : 1.4)
  key.position.set(scenic ? 4.2 : 3, scenic ? 1.6 : 2, 3.4)
  const fill = new THREE.DirectionalLight(0x7eb6ff, scenic ? 0.42 : 0.2)
  fill.position.set(-3.4, 0.4, 2.2)
  const rim = new THREE.DirectionalLight(0x66ccff, scenic ? 0.95 : 0.8)
  rim.position.set(-3, 1, -2)
  scene.add(key, fill, rim)
  const stars = scenic ? starfieldBackdrop() : null
  if (stars) scene.add(stars)

  let planet: THREE.Group | null = null
  let raf = 0
  let alive = true
  let token = 0
  let contextLost = false
  let dragging = false
  let theta = 0.42
  let phi = 1.18
  let zoom = 1
  let lastX = 0
  let lastY = 0
  let pinch = 0
  const pointers = new Map<number, { x: number; y: number }>()

  const heroFitDistance = () => {
    const radius = 1.95
    const vFov = (camera.fov * Math.PI) / 180
    const aspect = Math.max(0.35, camera.aspect || 1)
    const fitH = radius / Math.tan(vFov / 2)
    const fitW = radius / (Math.tan(vFov / 2) * aspect)
    return Math.max(fitH, fitW) * 1.08
  }

  const applyHeroCamera = () => {
    const distance = heroFitDistance() * zoom
    const sinPhi = Math.sin(phi)
    camera.position.set(distance * sinPhi * Math.sin(theta), distance * Math.cos(phi), distance * sinPhi * Math.cos(theta))
    camera.near = Math.max(0.05, distance / 80)
    camera.far = Math.max(40, distance * 12)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
  }

  const unbindContext = bindWebGlRecovery(
    canvas,
    () => {
      contextLost = true
    },
    () => {
      contextLost = false
      renderer.setPixelRatio(rendererPixelRatio())
      size()
    },
  )

  function framePlanet() {
    if (hero) {
      if (planet) planet.position.set(0, 0, 0)
      applyHeroCamera()
      return
    }
    if (!planet) return
    if (!showcase) {
      planet.position.set(0, 0, 0)
      camera.position.set(0, 0.4, 4.2)
      camera.lookAt(0, 0, 0)
      return
    }
    const aspect = camera.aspect || 1
    const x = -0.78 * Math.max(0.78, Math.min(1.22, aspect))
    const y = aspect < 1.35 ? -0.52 : -0.62
    planet.position.set(x, y, 0)
    camera.position.set(0.18, 0.22, aspect < 1.15 ? 3.55 : 3.15)
    camera.lookAt(0.22, 0.16, 0)
  }

  function size() {
    const w = canvas.clientWidth || (hero ? 420 : showcase ? 280 : 220)
    const h = canvas.clientHeight || (hero ? 360 : showcase ? 180 : 160)
    renderer.setPixelRatio(rendererPixelRatio())
    renderer.setSize(w, h, false)
    camera.aspect = w / Math.max(1, h)
    camera.updateProjectionMatrix()
    framePlanet()
  }

  function tick() {
    raf = requestAnimationFrame(tick)
    if (!alive || contextLost) return
    if (planet) tickAaaPlanet(planet, 0.016)
    if (stars) stars.rotation.y += 0.00035
    if (hero && !dragging) theta += 0.0024
    if (hero) applyHeroCamera()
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
      if (pinch > 0) zoom = THREE.MathUtils.clamp(zoom * (pinch / Math.max(1, dist)), HERO_MIN_ZOOM, HERO_MAX_ZOOM)
      pinch = dist
      applyHeroCamera()
      return
    }
    if (!dragging) return
    theta -= (event.clientX - lastX) * 0.01
    phi = THREE.MathUtils.clamp(phi + (event.clientY - lastY) * 0.01, 0.28, 1.48)
    lastX = event.clientX
    lastY = event.clientY
    applyHeroCamera()
  }

  const onPointerUp = (event: PointerEvent) => {
    pointers.delete(event.pointerId)
    if (pointers.size < 2) pinch = 0
    if (pointers.size === 0) dragging = false
  }

  const onWheel = (event: WheelEvent) => {
    event.preventDefault()
    zoom = THREE.MathUtils.clamp(zoom * (event.deltaY > 0 ? 1.08 : 0.92), HERO_MIN_ZOOM, HERO_MAX_ZOOM)
    applyHeroCamera()
  }

  if (hero) {
    canvas.style.touchAction = 'none'
    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerUp)
    canvas.addEventListener('wheel', onWheel, { passive: false })
  }

  size()
  tick()

  return {
    async setPlanet(spec) {
      const id = ++token
      const next = await loadPlanetMesh({
        biome: spec.biome,
        radius: hero ? 1.28 : showcase ? 1.42 : 1.15,
        colonized: spec.colonized,
        shielded: Boolean(spec.shielded),
        seed: spec.seed ?? 7,
        rings: spec.rings ?? scenic,
      })
      if (!alive || id !== token) {
        disposeObject3D(next)
        return
      }
      if (planet) {
        scene.remove(planet)
        disposeObject3D(planet)
      }
      planet = next
      scene.add(planet)
      if (hero) zoom = 1
      framePlanet()
    },
    resize: size,
    dispose() {
      alive = false
      cancelAnimationFrame(raf)
      unbindContext()
      if (hero) {
        canvas.removeEventListener('pointerdown', onPointerDown)
        canvas.removeEventListener('pointermove', onPointerMove)
        canvas.removeEventListener('pointerup', onPointerUp)
        canvas.removeEventListener('pointercancel', onPointerUp)
        canvas.removeEventListener('wheel', onWheel)
      }
      if (planet) {
        scene.remove(planet)
        disposeObject3D(planet)
        planet = null
      }
      disposeScene(scene)
      renderer.dispose()
    },
  }
}
