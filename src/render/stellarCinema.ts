import * as THREE from 'three'
import type { BiomeId, HullId } from '../data'
import { loadShipMesh } from './assets'
import { applyPbrLighting } from './lighting'
import { createAaaPlanetMesh, flashPlanetShield, tickAaaPlanet } from './planetMesh'
import { disposeScene } from './dispose'
import { bindWebGlRecovery, createPostStack, createRenderer, rendererPixelRatio, type PostStack } from './postfx'
import { createStarfield, tickStarfield } from './starfield'

export type StellarCinemaPhase = 'charge' | 'pierce' | 'fracture' | 'detonate' | 'belt'

export type StellarCinemaHandle = {
  setSize: (width: number, height: number) => void
  skip: () => void
  phase: () => StellarCinemaPhase
  dispose: () => void
}

function crackTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 1024, 512)
  ctx.strokeStyle = 'rgba(255, 120, 32, 1)'
  ctx.lineWidth = 4
  for (let i = 0; i < 18; i += 1) {
    ctx.beginPath()
    let x = 80 + Math.random() * 860
    let y = 80 + Math.random() * 350
    ctx.moveTo(x, y)
    for (let s = 0; s < 8; s += 1) {
      x += (Math.random() - 0.5) * 90
      y += (Math.random() - 0.5) * 50
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function createStellarCinema(
  canvas: HTMLCanvasElement,
  biome: BiomeId,
  hullId: HullId,
  shielded: boolean,
  onPhase: (phase: StellarCinemaPhase) => void,
): StellarCinemaHandle {
  const renderer = createRenderer(canvas)
  let contextLost = false
  const unbindContext = bindWebGlRecovery(
    canvas,
    () => {
      contextLost = true
    },
    () => {
      contextLost = false
      renderer.setPixelRatio(rendererPixelRatio())
      size(canvas.clientWidth || 1280, canvas.clientHeight || 800)
    },
  )
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x02040c)
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80)
  camera.position.set(-0.15, 0.62, 8.4)
  camera.lookAt(0.15, 0, 0)
  applyPbrLighting(scene, renderer, 1.02)
  const starfield = createStarfield()
  scene.add(starfield)

  let planet: THREE.Group | null = null
  let doom: THREE.Group | null = null
  const cracks = new THREE.Mesh(
    new THREE.SphereGeometry(1.22, 48, 32),
    new THREE.MeshBasicMaterial({
      map: crackTexture(),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      alphaTest: 0.08,
      blending: THREE.AdditiveBlending,
    }),
  )
  scene.add(cracks)

  const rings: THREE.Mesh[] = []
  for (let i = 0; i < 3; i += 1) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.7 + i * 0.28, 0.035, 8, 48),
      new THREE.MeshBasicMaterial({ color: i === 1 ? 0x7ef0ff : 0xf4c56a, transparent: true, opacity: 0 }),
    )
    ring.rotation.x = Math.PI / 2.2
    scene.add(ring)
    rings.push(ring)
  }

  const lance = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.16, 1, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff4c8, transparent: true, opacity: 0 }),
  )
  scene.add(lance)

  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0, depthWrite: false }),
  )
  scene.add(flash)

  const shock = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1.02, 48),
    new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
  )
  shock.rotation.x = -Math.PI / 2.4
  scene.add(shock)

  const fragments = new THREE.Group()
  scene.add(fragments)
  const belt = new THREE.Group()
  scene.add(belt)

  let assetsReady = false
  void Promise.all([
    createAaaPlanetMesh({ biome, radius: 1.15, rings: biome === 'gas', seed: 7, colonized: true, shielded }),
    loadShipMesh(hullId === 'titan' ? 'titan' : 'doomstar', '#9ad8ff', 0),
  ]).then(([mesh, ship]) => {
    planet = mesh
    scene.add(mesh)
    doom = ship
    ship.position.set(-2.35, 0.08, 0.15)
    ship.rotation.y = Math.PI / 2
    ship.scale.multiplyScalar(0.82)
    scene.add(ship)
    assetsReady = true
  })

  let post: PostStack | null = null
  let raf = 0
  let elapsed = 0
  let skipped = false
  let current: StellarCinemaPhase = 'charge'
  let started = 0

  function setPhase(next: StellarCinemaPhase) {
    if (current === next) return
    current = next
    onPhase(next)
  }

  function shatter() {
    if (fragments.children.length) return
    if (planet) planet.visible = false
    cracks.visible = false
    for (let i = 0; i < 36; i += 1) {
      const shard = new THREE.Mesh(
        new THREE.TetrahedronGeometry(0.16 + Math.random() * 0.22, 0),
        new THREE.MeshStandardMaterial({
          color: 0xff7a32,
          emissive: 0xff4a12,
          emissiveIntensity: 0.85,
          roughness: 0.55,
        }),
      )
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()
      shard.position.copy(dir).multiplyScalar(0.55 + Math.random() * 0.35)
      shard.userData.vel = dir.multiplyScalar(2.8 + Math.random() * 2.2)
      fragments.add(shard)
    }
  }

  function settleBelt() {
    if (belt.children.length) return
    fragments.visible = false
    const rock = new THREE.MeshStandardMaterial({ color: 0x6a5a48, roughness: 0.92, metalness: 0.06 })
    for (let i = 0; i < 46; i += 1) {
      const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07 + Math.random() * 0.1, 0), rock)
      mesh.position.set(0.55 + Math.random() * 1.7, (Math.random() - 0.5) * 0.55, (Math.random() - 0.5) * 1.15)
      belt.add(mesh)
    }
  }

  function size(width: number, height: number) {
    renderer.setPixelRatio(rendererPixelRatio())
    renderer.setSize(width, height, false)
    camera.aspect = width / Math.max(1, height)
    camera.updateProjectionMatrix()
    if (!post) {
      post = createPostStack(renderer, scene, camera, width, height)
      post.bloom.strength = 0.22
      post.bloom.threshold = 0.48
    } else post.setSize(width, height)
  }

  function frame() {
    raf = requestAnimationFrame(frame)
    if (contextLost) return
    const t = performance.now() / 1000
    if (assetsReady && started === 0) started = performance.now()
    elapsed = skipped ? 12 : started ? (performance.now() - started) / 1000 : 0
    tickStarfield(starfield, t)
    if (planet) tickAaaPlanet(planet, 0.016)
    if (doom) doom.rotation.y += 0.004
    belt.rotation.x = 0.55
    belt.rotation.y += 0.003

    if (elapsed < 2.2) setPhase('charge')
    else if (elapsed < 4.0) setPhase('pierce')
    else if (elapsed < 6.2) setPhase('fracture')
    else if (elapsed < 8.6) setPhase('detonate')
    else setPhase('belt')

    const charge = Math.min(1, elapsed / 2.2)
    rings.forEach((ring, i) => {
      const mat = ring.material as THREE.MeshBasicMaterial
      mat.opacity = current === 'charge' || current === 'pierce' ? 0.25 + charge * 0.6 : Math.max(0, mat.opacity - 0.04)
      ring.rotation.z += 0.02 + i * 0.01
      ring.scale.setScalar(1.15 - charge * 0.28)
    })

    const lanceMat = lance.material as THREE.MeshBasicMaterial
    if (current === 'pierce' || current === 'fracture') {
      lanceMat.opacity = 0.92
      lance.scale.set(1, 3.4, 1)
      lance.position.set(-1.55, 0.05, 0.15)
      lance.rotation.z = Math.PI / 2
      if (planet && shielded && elapsed > 2.4 && elapsed < 2.55) flashPlanetShield(planet)
    } else {
      lanceMat.opacity = Math.max(0, lanceMat.opacity - 0.08)
    }

    const crackMat = cracks.material as THREE.MeshBasicMaterial
    if (current === 'fracture') {
      cracks.visible = true
      crackMat.opacity = Math.min(0.9, crackMat.opacity + 0.035)
      cracks.rotation.y += 0.01
      camera.position.x = -0.15 + Math.sin(t * 42) * 0.045
      camera.position.y = 0.62 + Math.cos(t * 37) * 0.045
    } else if (current === 'detonate') {
      crackMat.opacity = 0
      cracks.visible = false
      camera.position.x = -0.15 + Math.sin(t * 42) * 0.02
      camera.position.y = 0.62 + Math.cos(t * 37) * 0.02
    } else {
      if (current === 'belt') {
        crackMat.opacity = 0
        cracks.visible = false
      }
      camera.position.x += (-0.15 - camera.position.x) * 0.08
      camera.position.y += (0.62 - camera.position.y) * 0.08
    }
    camera.lookAt(0.15, 0, 0)

    const flashMat = flash.material as THREE.MeshBasicMaterial
    const shockMat = shock.material as THREE.MeshBasicMaterial
    if (current === 'detonate') {
      shatter()
      flashMat.opacity = Math.max(0, 0.7 - (elapsed - 6.2) * 1.4)
      flash.scale.setScalar(1 + (elapsed - 6.2) * 0.8)
      shockMat.opacity = Math.max(0, 0.55 - (elapsed - 6.2) * 0.45)
      shock.scale.setScalar(1 + (elapsed - 6.2) * 0.7)
      fragments.children.forEach((shard) => {
        const vel = shard.userData.vel as THREE.Vector3
        shard.position.addScaledVector(vel, 0.016)
        shard.rotation.x += 0.04
        shard.rotation.y += 0.03
      })
    } else if (current === 'belt') {
      flashMat.opacity = 0
      shockMat.opacity = 0
      lanceMat.opacity = 0
      shock.visible = false
      lance.visible = false
      flash.visible = false
      settleBelt()
    }

    post?.render()
  }

  size(canvas.clientWidth || 1280, canvas.clientHeight || 800)
  raf = requestAnimationFrame(frame)
  onPhase('charge')

  return {
    setSize: size,
    skip() {
      skipped = true
    },
    phase: () => current,
    dispose() {
      cancelAnimationFrame(raf)
      unbindContext()
      post?.dispose()
      disposeScene(scene)
      renderer.dispose()
    },
  }
}
