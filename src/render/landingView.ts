import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { ASSETS } from '../data'
import { brightenShipMaterials, loadMappedModelIfPresent, tintShipFaction } from './assets'
import { disposeObject3D, disposeScene } from './dispose'
import { rendererPixelRatio } from './postfx'

export type LandingViewHandle = {
  skipToLanded: () => void
  resize: () => void
  dispose: () => void
}

const DESCENT_SECONDS = 5.5
const SETTLE_SECONDS = 0.55

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3
}

function glowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const glow = ctx.createRadialGradient(32, 32, 2, 32, 32, 30)
  glow.addColorStop(0, 'rgba(255, 214, 140, 0.95)')
  glow.addColorStop(0.35, 'rgba(255, 140, 60, 0.45)')
  glow.addColorStop(1, 'rgba(255, 80, 20, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 64, 64)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function dustTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = 32
  const ctx = canvas.getContext('2d')!
  const glow = ctx.createRadialGradient(16, 16, 1, 16, 16, 15)
  glow.addColorStop(0, 'rgba(210, 190, 150, 0.7)')
  glow.addColorStop(1, 'rgba(90, 70, 40, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 32, 32)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function findGearNodes(root: THREE.Object3D): THREE.Object3D[] {
  const found: THREE.Object3D[] = []
  root.traverse((obj) => {
    if (obj === root) return
    if (/leg|strut|gear|foot|skid|piston|landing/i.test(obj.name)) found.push(obj)
  })
  return found
}

async function loadColonyHull(color: string): Promise<THREE.Group | null> {
  const ships = ASSETS.ships as Record<string, string>
  const support = ASSETS.support as Record<string, string>
  const paths = [ships.colony, support.troopTransport, support.freighter].filter(Boolean)
  for (const path of paths) {
    const hull = await loadMappedModelIfPresent(path, 1.55)
    if (!hull) continue
    brightenShipMaterials(hull, 0.92)
    tintShipFaction(hull, color, 0.38)
    hull.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh || !mesh.material) return
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const mat of mats) {
        const std = mat as THREE.MeshStandardMaterial
        if ('envMapIntensity' in std) std.envMapIntensity = 0.72
        if (std.roughness !== undefined) std.roughness = Math.min(0.78, (std.roughness ?? 0.45) + 0.12)
      }
    })
    return hull
  }
  return null
}

export function createLandingView(
  canvas: HTMLCanvasElement,
  opts: { color: string; startLanded?: boolean; onLanded?: () => void },
): LandingViewHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(rendererPixelRatio())
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.AgXToneMapping
  renderer.toneMappingExposure = 0.92
  renderer.setClearColor(0x000000, 0)
  renderer.shadowMap.enabled = true

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 40)
  camera.position.set(0.15, 0.42, 4.6)
  camera.lookAt(-0.35, 0.08, 0)

  const hemi = new THREE.HemisphereLight(0xc9b89a, 0x1a1410, 0.55)
  const key = new THREE.DirectionalLight(0xffe0b8, 1.35)
  key.position.set(3.4, 4.2, 3.8)
  const rim = new THREE.DirectionalLight(0xffb070, 1.15)
  rim.position.set(-4.2, 1.6, -3.4)
  const fill = new THREE.DirectionalLight(0x8aa0b8, 0.28)
  fill.position.set(-1.4, 0.8, 3.6)
  scene.add(hemi, key, rim, fill)

  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const env = pmrem.fromScene(room, 0.04).texture
  scene.environment = env
  scene.environmentIntensity = 0.62
  pmrem.dispose()
  disposeObject3D(room)

  const shipRoot = new THREE.Group()
  scene.add(shipRoot)

  const glowMap = glowTexture()
  const engine = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, transparent: true, depthWrite: false, opacity: 0.85 }))
  engine.scale.set(0.55, 0.28, 1)
  engine.position.set(0.05, -0.28, 0.1)
  shipRoot.add(engine)

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.72, 24),
    new THREE.MeshBasicMaterial({ color: 0x050308, transparent: true, opacity: 0, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(-1.15, -0.62, 0.05)
  scene.add(shadow)

  const dustMap = dustTexture()
  const dustCount = 28
  const dustPos = new Float32Array(dustCount * 3)
  const dustVel: { x: number; y: number; z: number; life: number }[] = []
  for (let i = 0; i < dustCount; i += 1) {
    dustVel.push({ x: 0, y: 0, z: 0, life: 0 })
  }
  const dustGeom = new THREE.BufferGeometry()
  dustGeom.setAttribute('position', new THREE.BufferAttribute(dustPos, 3))
  const dust = new THREE.Points(
    dustGeom,
    new THREE.PointsMaterial({ map: dustMap, transparent: true, depthWrite: false, size: 0.16, opacity: 0.0 }),
  )
  scene.add(dust)

  const gearRest: { obj: THREE.Object3D; y: number; sy: number }[] = []
  let alive = true
  let frame = 0
  let started = 0
  let landedAt = 0
  let skipped = Boolean(opts.startLanded)
  let notified = false
  const restX = -1.22
  const restY = -0.18
  const startY = 2.35

  const resize = () => {
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  resize()

  const burstDust = () => {
    for (let i = 0; i < dustCount; i += 1) {
      dustPos[i * 3] = restX + (Math.random() - 0.5) * 0.7
      dustPos[i * 3 + 1] = restY - 0.42
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 0.35
      dustVel[i] = {
        x: (Math.random() - 0.5) * 0.55,
        y: 0.18 + Math.random() * 0.35,
        z: (Math.random() - 0.5) * 0.2,
        life: 0.55 + Math.random() * 0.45,
      }
    }
    dustGeom.attributes.position!.needsUpdate = true
    ;(dust.material as THREE.PointsMaterial).opacity = 0.85
  }

  const applyLandedPose = () => {
    shipRoot.position.set(restX, restY, 0)
    shipRoot.rotation.z = 0
    engine.material.opacity = 0
    ;(shadow.material as THREE.MeshBasicMaterial).opacity = 0.42
    for (const item of gearRest) {
      item.obj.position.y = item.y - 0.08
      item.obj.scale.y = item.sy * 1.18
    }
  }

  void loadColonyHull(opts.color).then((loaded) => {
    if (!alive || !loaded) return
    loaded.rotation.y = Math.PI
    shipRoot.add(loaded)
    for (const obj of findGearNodes(loaded)) gearRest.push({ obj, y: obj.position.y, sy: obj.scale.y || 1 })
    if (skipped) applyLandedPose()
  })

  const notifyLanded = () => {
    if (notified) return
    notified = true
    opts.onLanded?.()
  }

  const tick = (now: number) => {
    if (!alive) return
    if (!started) started = now
    const t = (now - started) / 1000
    if (skipped) {
      applyLandedPose()
      notifyLanded()
    } else if (t < DESCENT_SECONDS) {
      const u = easeOutCubic(Math.min(1, t / DESCENT_SECONDS))
      const bob = Math.sin(t * 7.4) * 0.018 * (1 - u)
      const sway = Math.sin(t * 3.1) * 0.012 * (1 - u)
      shipRoot.position.set(restX + sway, startY + (restY - startY) * u + bob, 0)
      shipRoot.rotation.z = Math.sin(t * 2.4) * 0.018 * (1 - u)
      engine.material.opacity = 0.55 + 0.35 * Math.abs(Math.sin(t * 11))
      const gearU = Math.max(0, (t - DESCENT_SECONDS * 0.72) / (DESCENT_SECONDS * 0.28))
      for (const item of gearRest) {
        item.obj.position.y = item.y - 0.08 * gearU
        item.obj.scale.y = item.sy * (1 + 0.18 * gearU)
      }
      ;(shadow.material as THREE.MeshBasicMaterial).opacity = 0.08 + u * 0.22
    } else {
      if (!landedAt) {
        landedAt = now
        burstDust()
      }
      const settle = Math.min(1, (now - landedAt) / 1000 / SETTLE_SECONDS)
      const bounce = Math.sin(settle * Math.PI) * (1 - settle) * 0.07
      shipRoot.position.set(restX, restY + bounce, 0)
      shipRoot.rotation.z = Math.sin(settle * Math.PI * 2) * (1 - settle) * 0.02
      engine.material.opacity = Math.max(0, 0.7 * (1 - settle * 1.4))
      ;(shadow.material as THREE.MeshBasicMaterial).opacity = 0.28 + settle * 0.16
      if (settle >= 1) notifyLanded()
    }

    const dt = 0.016
    let anyDust = false
    for (let i = 0; i < dustCount; i += 1) {
      const puff = dustVel[i]!
      if (puff.life <= 0) continue
      anyDust = true
      puff.life -= dt
      dustPos[i * 3] += puff.x * dt
      dustPos[i * 3 + 1] += puff.y * dt
      dustPos[i * 3 + 2] += puff.z * dt
      puff.y -= 0.22 * dt
    }
    if (anyDust) {
      dustGeom.attributes.position!.needsUpdate = true
    } else {
      ;(dust.material as THREE.PointsMaterial).opacity = 0
    }

    renderer.render(scene, camera)
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)

  return {
    skipToLanded() {
      skipped = true
      applyLandedPose()
      burstDust()
      notifyLanded()
    },
    resize,
    dispose() {
      alive = false
      cancelAnimationFrame(frame)
      disposeScene(scene)
      glowMap.dispose()
      dustMap.dispose()
      dustGeom.dispose()
      renderer.dispose()
      env.dispose()
    },
  }
}
