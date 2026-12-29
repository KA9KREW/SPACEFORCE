import * as THREE from 'three'
import type { EnvironmentId } from '../data'
import { loadPlanetMesh } from './assets'
import { disposeObject3D, disposeScene } from './dispose'
import { tickAaaPlanet } from './planetMesh'
import { bindWebGlRecovery, rendererPixelRatio } from './postfx'

export type BombardViewHandle = {
  setScene: (opts: {
    biome: EnvironmentId
    bombing: boolean
    shielded?: boolean
    seed?: number
  }) => void
  resize: () => void
  dispose: () => void
}

type Flash = {
  mesh: THREE.Mesh
  born: number
  life: number
}

function starfield(): THREE.Points {
  const count = 280
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    const radius = 9 + (i % 9) * 0.28
    const theta = (i * 2.399) % (Math.PI * 2)
    const phi = Math.acos(1 - (2 * ((i * 0.618) % 1)))
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta)
    positions[i * 3 + 1] = radius * Math.cos(phi)
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  return new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xd7e8ff, size: 0.035, transparent: true, opacity: 0.88, depthWrite: false }))
}

export function createBombardView(canvas: HTMLCanvasElement): BombardViewHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.setPixelRatio(rendererPixelRatio())
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.setClearColor(0x03060f, 1)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40)
  scene.add(new THREE.AmbientLight(0x6d7ea3, 0.34))
  const key = new THREE.DirectionalLight(0xfff1d0, 1.85)
  key.position.set(3.4, 1.8, 3.6)
  const fill = new THREE.DirectionalLight(0x7eb6ff, 0.32)
  fill.position.set(-3.2, 0.4, 2.4)
  const rim = new THREE.DirectionalLight(0x66ccff, 0.9)
  rim.position.set(-2.6, 1.1, -2.4)
  scene.add(key, fill, rim)
  scene.add(starfield())

  const planetRoot = new THREE.Group()
  const fxRoot = new THREE.Group()
  scene.add(planetRoot, fxRoot)

  let alive = true
  let frame = 0
  let token = 0
  let contextLost = false
  let bombing = false
  let sequenceStarted = 0
  let nextFlashAt = 0
  let planetMesh: THREE.Group | null = null
  const flashes: Flash[] = []
  const clock = new THREE.Clock()
  const planetRadius = 1.18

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

  const fitCamera = () => {
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    camera.aspect = width / height
    const compact = height < 280 || width < 720
    camera.fov = compact ? 38 : 32
    camera.position.set(0, compact ? 0.1 : 0.06, compact ? 4.35 : 4.55)
    camera.up.set(0, 1, 0)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
  }

  const resize = () => {
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    renderer.setPixelRatio(rendererPixelRatio())
    renderer.setSize(width, height, false)
    fitCamera()
  }

  const clearFlashes = () => {
    for (const flash of flashes) {
      fxRoot.remove(flash.mesh)
      disposeObject3D(flash.mesh)
    }
    flashes.length = 0
  }

  const surfacePoint = () => {
    const lon = (Math.random() - 0.5) * 1.35
    const lat = (Math.random() - 0.35) * 0.85
    const r = planetRadius * 1.012
    return new THREE.Vector3(r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat), r * Math.cos(lat) * Math.cos(lon))
  }

  const spawnFlash = (now: number) => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.045 + Math.random() * 0.03, 10, 8),
      new THREE.MeshBasicMaterial({
        color: Math.random() > 0.35 ? 0xffe2a0 : 0xfff6e0,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    mesh.position.copy(surfacePoint())
    fxRoot.add(mesh)
    flashes.push({ mesh, born: now, life: 0.38 + Math.random() * 0.22 })
  }

  const tick = () => {
    if (!alive) return
    frame = requestAnimationFrame(tick)
    if (contextLost) return
    const dt = clock.getDelta()
    const now = clock.elapsedTime
    if (planetMesh) tickAaaPlanet(planetMesh, dt)
    if (bombing) {
      if (!sequenceStarted) {
        sequenceStarted = now
        nextFlashAt = now
      }
      if (now >= nextFlashAt && now - sequenceStarted < 4.6) {
        spawnFlash(now)
        if (Math.random() > 0.45) spawnFlash(now)
        nextFlashAt = now + 0.16 + Math.random() * 0.18
      }
    }
    for (let i = flashes.length - 1; i >= 0; i -= 1) {
      const flash = flashes[i]!
      const u = Math.min(1, (now - flash.born) / flash.life)
      const mat = flash.mesh.material as THREE.MeshBasicMaterial
      mat.opacity = 0.92 * (1 - u)
      flash.mesh.scale.setScalar(1 + u * 1.6)
      if (u >= 1) {
        fxRoot.remove(flash.mesh)
        disposeObject3D(flash.mesh)
        flashes.splice(i, 1)
      }
    }
    renderer.render(scene, camera)
  }

  fitCamera()
  resize()
  tick()

  return {
    setScene({ biome, bombing: nextBombing, shielded = false, seed = 7 }) {
      const id = ++token
      bombing = nextBombing
      if (!nextBombing) {
        sequenceStarted = 0
        nextFlashAt = 0
        clearFlashes()
      } else if (!sequenceStarted) {
        sequenceStarted = 0
      }
      while (planetRoot.children.length) {
        const child = planetRoot.children.pop()
        if (child) disposeObject3D(child)
      }
      planetMesh = null
      void loadPlanetMesh({ biome, radius: planetRadius, colonized: true, shielded, seed }).then((mesh) => {
        if (!alive || id !== token) {
          disposeObject3D(mesh)
          return
        }
        planetMesh = mesh
        planetRoot.add(mesh)
      })
    },
    resize,
    dispose() {
      alive = false
      cancelAnimationFrame(frame)
      unbindContext()
      disposeScene(scene)
      renderer.dispose()
    },
  }
}
