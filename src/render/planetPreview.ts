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

export function createPlanetPreview(canvas: HTMLCanvasElement, showcase = false): PlanetPreviewHandle {
  const renderer = createRenderer(canvas)
  renderer.toneMappingExposure = showcase ? 1.22 : 1.15
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(showcase ? 0x02050d : 0x050814)
  const camera = new THREE.PerspectiveCamera(showcase ? 36 : 40, 1, 0.1, 40)
  camera.position.set(0, showcase ? 0.18 : 0.4, showcase ? 3.55 : 4.2)
  scene.add(new THREE.AmbientLight(0x6d7ea3, showcase ? 0.28 : 0.4))
  const key = new THREE.DirectionalLight(0xfff1d0, showcase ? 1.85 : 1.4)
  key.position.set(showcase ? 4.2 : 3, showcase ? 1.6 : 2, 3.4)
  const fill = new THREE.DirectionalLight(0x7eb6ff, showcase ? 0.42 : 0.2)
  fill.position.set(-3.4, 0.4, 2.2)
  const rim = new THREE.DirectionalLight(0x66ccff, showcase ? 0.95 : 0.8)
  rim.position.set(-3, 1, -2)
  scene.add(key, fill, rim)
  const stars = showcase ? starfieldBackdrop() : null
  if (stars) scene.add(stars)

  let planet: THREE.Group | null = null
  let raf = 0
  let alive = true
  let token = 0
  let contextLost = false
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
    const w = canvas.clientWidth || (showcase ? 280 : 220)
    const h = canvas.clientHeight || (showcase ? 180 : 160)
    renderer.setPixelRatio(rendererPixelRatio())
    renderer.setSize(w, h, false)
    camera.aspect = w / Math.max(1, h)
    camera.updateProjectionMatrix()
    framePlanet()
  }

  function tick() {
    raf = requestAnimationFrame(tick)
    if (contextLost) return
    if (planet) tickAaaPlanet(planet, 0.016)
    if (stars) stars.rotation.y += 0.00035
    renderer.render(scene, camera)
  }

  size()
  tick()

  return {
    async setPlanet(spec) {
      const id = ++token
      const next = await loadPlanetMesh({
        biome: spec.biome,
        radius: showcase ? 1.42 : 1.15,
        colonized: spec.colonized,
        shielded: Boolean(spec.shielded),
        seed: spec.seed ?? 7,
        rings: spec.rings ?? showcase,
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
      framePlanet()
    },
    resize: size,
    dispose() {
      alive = false
      cancelAnimationFrame(raf)
      unbindContext()
      disposeScene(scene)
      renderer.dispose()
    },
  }
}
