import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { ASSETS } from '../data'
import { loadMappedModelIfPresent, resolvePublicUrl } from './assets'
import { disposeObject3D, disposeScene } from './dispose'
import { rendererPixelRatio } from './postfx'

export type LandingViewHandle = {
  skipToLanded: () => void
  resize: () => void
  dispose: () => void
}

export type LandingViewOptions = {
  startLanded?: boolean
  onLanded?: () => void
  /** Invasion reuses the colony descent, with a troop transport and the enemy colony on the right. */
  invasion?: boolean
}

const DESCENT_SECONDS = 5.5
const SETTLE_SECONDS = 0.55
const SHIP_SCALE = 1.55 * 1.35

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

async function loadColonyHull(invasion: boolean): Promise<THREE.Group | null> {
  const ships = ASSETS.ships as Record<string, string>
  const support = ASSETS.support as Record<string, string>
  const paths = invasion
    ? [support.troopTransport, ships.colony, support.freighter].filter(Boolean)
    : [ships.colony, support.troopTransport, support.freighter].filter(Boolean)
  for (const path of paths) {
    const hull = await loadMappedModelIfPresent(path, SHIP_SCALE)
    if (hull) return hull
  }
  return null
}

function knockoutBlack(image: HTMLImageElement): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const data = pixels.data
  const w = canvas.width
  const h = canvas.height
  const seen = new Uint8Array(w * h)
  const stack: number[] = []
  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return
    const i = y * w + x
    if (seen[i]) return
    const p = i * 4
    if (data[p]! > 22 || data[p + 1]! > 22 || data[p + 2]! > 22) return
    seen[i] = 1
    stack.push(i)
  }
  for (let x = 0; x < w; x += 1) {
    push(x, 0)
    push(x, h - 1)
  }
  for (let y = 0; y < h; y += 1) {
    push(0, y)
    push(w - 1, y)
  }
  while (stack.length) {
    const i = stack.pop()!
    data[i * 4 + 3] = 0
    const x = i % w
    const y = (i / w) | 0
    push(x + 1, y)
    push(x - 1, y)
    push(x, y + 1)
    push(x, y - 1)
  }
  ctx.putImageData(pixels, 0, 0)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

function loadColonyDome(): Promise<THREE.Sprite | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => {
      const texture = knockoutBlack(image)
      const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false })
      const sprite = new THREE.Sprite(material)
      const aspect = image.naturalWidth / Math.max(1, image.naturalHeight)
      sprite.scale.set(1.72 * aspect, 1.72, 1)
      sprite.position.set(1.58, -0.18, 0.02)
      resolve(sprite)
    }
    image.onerror = () => resolve(null)
    image.src = resolvePublicUrl('assets/colony/sprites/colonyBase.webp')
  })
}

export function createLandingView(
  canvas: HTMLCanvasElement,
  opts: LandingViewOptions,
): LandingViewHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(rendererPixelRatio())
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.AgXToneMapping
  renderer.toneMappingExposure = 0.92
  renderer.setClearColor(0x000000, 0)
  renderer.shadowMap.enabled = true

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(opts.invasion ? 36 : 32, 1, 0.05, 40)
  if (opts.invasion) {
    camera.position.set(0.02, 0.38, 5.35)
    camera.lookAt(0.02, 0.02, 0)
  } else {
    camera.position.set(0.15, 0.42, 4.6)
    camera.lookAt(-0.35, 0.08, 0)
  }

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
  engine.scale.set(0.74, 0.38, 1)
  engine.position.set(0.07, -0.38, 0.1)
  shipRoot.add(engine)

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.97, 24),
    new THREE.MeshBasicMaterial({ color: 0x050308, transparent: true, opacity: 0, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(-1.58, -0.78, 0.05)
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
    new THREE.PointsMaterial({ map: dustMap, transparent: true, depthWrite: false, size: 0.22, opacity: 0.0 }),
  )
  scene.add(dust)

  const gearRest: { obj: THREE.Object3D; y: number; sy: number }[] = []
  let alive = true
  let frame = 0
  let started = 0
  let landedAt = 0
  let skipped = Boolean(opts.startLanded)
  let notified = false
  const restX = -1.62
  const restY = -0.28
  const startY = 2.85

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
      dustPos[i * 3] = restX + (Math.random() - 0.5) * 0.95
      dustPos[i * 3 + 1] = restY - 0.52
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 0.42
      dustVel[i] = {
        x: (Math.random() - 0.5) * 0.7,
        y: 0.22 + Math.random() * 0.42,
        z: (Math.random() - 0.5) * 0.24,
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

  void loadColonyHull(Boolean(opts.invasion)).then((loaded) => {
    if (!alive || !loaded) return
    loaded.rotation.y = Math.PI
    shipRoot.add(loaded)
    for (const obj of findGearNodes(loaded)) gearRest.push({ obj, y: obj.position.y, sy: obj.scale.y || 1 })
    if (skipped) applyLandedPose()
  })

  if (opts.invasion) {
    void loadColonyDome().then((dome) => {
      if (!alive || !dome) {
        dome?.material.map?.dispose()
        dome?.material.dispose()
        return
      }
      scene.add(dome)
    })
  }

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
