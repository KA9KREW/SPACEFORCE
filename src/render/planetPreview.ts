import * as THREE from 'three'
import type { BiomeId } from '../data'
import { loadPlanetMesh } from './assets'
import { disposeObject3D, disposeScene } from './dispose'
import { bindWebGlRecovery, createRenderer, rendererPixelRatio } from './postfx'
import { tickPlanet } from './planets'

export function createPlanetPreview(canvas: HTMLCanvasElement) {
  const renderer = createRenderer(canvas)
  renderer.toneMappingExposure = 1.15
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 40)
  camera.position.set(0, 0.4, 4.2)
  scene.add(new THREE.AmbientLight(0x8899bb, 0.4))
  const key = new THREE.DirectionalLight(0xfff1d0, 1.4)
  key.position.set(3, 2, 4)
  const rim = new THREE.DirectionalLight(0x66ccff, 0.8)
  rim.position.set(-3, 1, -2)
  scene.add(key, rim)
  let planet: THREE.Group | null = null
  let raf = 0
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

  function size() {
    const w = canvas.clientWidth || 220
    const h = canvas.clientHeight || 160
    renderer.setPixelRatio(rendererPixelRatio())
    renderer.setSize(w, h, false)
    camera.aspect = w / Math.max(1, h)
    camera.updateProjectionMatrix()
  }

  function frame() {
    raf = requestAnimationFrame(frame)
    if (contextLost) return
    if (planet) tickPlanet(planet, 0.016)
    renderer.render(scene, camera)
  }
  size()
  raf = requestAnimationFrame(frame)

  return {
    async show(biome: BiomeId, rings: boolean, seed: number) {
      if (planet) {
        scene.remove(planet)
        disposeObject3D(planet, true)
      }
      planet = await loadPlanetMesh(biome, 1.15, rings, seed)
      scene.add(planet)
    },
    resize: size,
    dispose() {
      cancelAnimationFrame(raf)
      unbindContext()
      disposeScene(scene)
      renderer.dispose()
    },
  }
}
