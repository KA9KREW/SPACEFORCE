import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { ASSETS, HULL_DEFS, type HullId } from '../data'
import { createAaaPlanetMesh, type PlanetMeshOptions } from './planetMesh'

const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)
const cache = new Map<string, THREE.Group | null>()
const inflight = new Map<string, Promise<THREE.Group | null>>()

export function resolvePublicUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path
  const base = import.meta.env.BASE_URL || '/'
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  return `${normalizedBase}${path.replace(/^\//, '')}`
}

async function tryLoad(path: string): Promise<THREE.Group | null> {
  const url = resolvePublicUrl(path)
  if (cache.has(url)) return cache.get(url) ?? null
  const pending = inflight.get(url)
  if (pending) return pending
  const job = (async () => {
    try {
      const response = await fetch(url)
      if (!response.ok) {
        cache.set(url, null)
        return null
      }
      const buffer = await response.arrayBuffer()
      const gltf = await loader.parseAsync(buffer, url.slice(0, url.lastIndexOf('/') + 1))
      cache.set(url, gltf.scene)
      return gltf.scene
    } catch {
      cache.set(url, null)
      return null
    } finally {
      inflight.delete(url)
    }
  })()
  inflight.set(url, job)
  return job
}

function cloneWithMaterials(root: THREE.Object3D): THREE.Group {
  const clone = root.clone(true) as THREE.Group
  clone.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh) return
    if (mesh.geometry) mesh.geometry = mesh.geometry.clone()
    if (!mesh.material) return
    const cloneMat = (mat: THREE.Material) => {
      const next = mat.clone()
      const std = next as THREE.MeshStandardMaterial
      for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap'] as const) {
        const tex = std[key]
        if (tex) std[key] = tex.clone()
      }
      return next
    }
    if (Array.isArray(mesh.material)) mesh.material = mesh.material.map(cloneMat)
    else mesh.material = cloneMat(mesh.material)
  })
  return clone
}

function normalizeLoadedHull(loaded: THREE.Group, scale: number): THREE.Group {
  const inner = cloneWithMaterials(loaded)
  inner.rotation.y = Math.PI / 2
  inner.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(inner)
  const center = box.getCenter(new THREE.Vector3())
  inner.position.sub(center)
  inner.updateMatrixWorld(true)
  const size = new THREE.Box3().setFromObject(inner).getSize(new THREE.Vector3())
  const longest = Math.max(size.x, size.y, size.z, 0.0001)
  inner.scale.multiplyScalar(1.08 / longest)
  const wrapper = new THREE.Group()
  wrapper.add(inner)
  wrapper.scale.setScalar(scale)
  return wrapper
}

const FACTION_TINT_MIN = 0.25
const FACTION_TINT_MAX = 0.4
const FACTION_TINT_DEFAULT = 0.36

function factionTintAmount(amount: number): number {
  if (!Number.isFinite(amount)) return FACTION_TINT_DEFAULT
  return THREE.MathUtils.clamp(amount, FACTION_TINT_MIN, FACTION_TINT_MAX)
}

function isEngineGlowMaterial(mesh: THREE.Mesh, mat: THREE.Material): boolean {
  if (mesh.userData.engineTrail || mesh.userData.engineGlow) return true
  const label = `${mesh.name} ${mat.name}`.toLowerCase()
  if (/(engine|thruster|exhaust|glow)/.test(label)) return true
  const std = mat as THREE.MeshStandardMaterial
  return Boolean(std.emissiveMap)
}

export function proceduralShip(color: string, scale: number): THREE.Group {
  const group = new THREE.Group()
  const hull = new THREE.MeshStandardMaterial({ color, metalness: 0.62, roughness: 0.34 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a2438, metalness: 0.7, roughness: 0.38 })
  const glow = new THREE.MeshStandardMaterial({ color: 0x9fe8ff, emissive: 0x66d4ff, emissiveIntensity: 0.85, metalness: 0.2, roughness: 0.28 })
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.62, 6, 12), hull)
  body.rotation.z = Math.PI / 2
  group.add(body)
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), hull)
  nose.position.x = 0.42
  nose.scale.set(1.15, 0.82, 0.82)
  group.add(nose)
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.42), dark)
  wingL.position.set(-0.04, 0, 0.28)
  const wingR = wingL.clone()
  wingR.position.z = -0.28
  group.add(wingL, wingR)
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.03), dark)
  fin.position.set(-0.22, 0.14, 0)
  group.add(fin)
  const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.12, 10), glow)
  engine.rotation.z = Math.PI / 2
  engine.position.x = -0.46
  engine.userData.engineGlow = true
  group.add(engine)
  group.scale.setScalar(scale)
  return group
}

export function tintShipFaction(root: THREE.Object3D, factionColor: string, amount = FACTION_TINT_DEFAULT) {
  const tint = new THREE.Color(factionColor)
  const mix = factionTintAmount(amount)
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh || !mesh.material || mesh.userData.engineTrail) return
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const mat of mats) {
      if (isEngineGlowMaterial(mesh, mat)) continue
      const std = mat as THREE.MeshStandardMaterial
      if (std.color) std.color.lerp(tint, mix)
    }
  })
}

export function proceduralTransport(color: string, scale: number): THREE.Group {
  const group = new THREE.Group()
  const hull = new THREE.MeshStandardMaterial({
    color: '#c5d0dc',
    metalness: 0.48,
    roughness: 0.42,
  })
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.4, 0.54), hull)
  group.add(body)
  const podMat = new THREE.MeshStandardMaterial({
    color: '#8ea0b4',
    metalness: 0.4,
    roughness: 0.46,
  })
  for (const z of [-0.36, 0.36]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.28, 0.22), podMat)
    pod.position.set(-0.06, 0, z)
    group.add(pod)
  }
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.38), hull)
  nose.position.set(0.64, 0, 0)
  group.add(nose)
  tintShipFaction(group, color, 0.36)
  group.scale.setScalar(scale)
  return group
}

const HULL_SCALE: Record<HullId, number> = {
  small: 0.55,
  medium: 0.78,
  large: 1.05,
  huge: 1.35,
  colony: 0.82,
}

export type HullSkin = { id: string; label: string; path: string }

const FACTION_MODEL_KEY: Record<string, string> = {
  aetheri: 'aetheri',
  kithari: 'kith',
  ferrum: 'ferrum',
  varkhul: 'varkhul',
  lumen: 'lumen',
}

const RACE_SIGNATURE_MODEL: Record<string, { large: string; huge: string; signature: string }> = {
  aetheri: { large: 'assets/models/aetheri-cruiser.glb', huge: 'assets/models/aetheri-titan.glb', signature: 'assets/models/aetheri-cruiser.glb' },
  kithari: { large: 'assets/models/kith-cruiser.glb', huge: 'assets/models/kith-titan.glb', signature: 'assets/models/kith-cruiser.glb' },
  ferrum: { large: 'assets/models/ferrum-cruiser.glb', huge: 'assets/models/ferrum-titan.glb', signature: 'assets/models/ferrum-cruiser.glb' },
  varkhul: { large: 'assets/models/varkhul-cruiser.glb', huge: 'assets/models/varkhul-titan.glb', signature: 'assets/models/varkhul-cruiser.glb' },
  lumen: { large: 'assets/models/lumen-cruiser.glb', huge: 'assets/models/lumen-titan.glb', signature: 'assets/models/lumen-cruiser.glb' },
  terran: { large: 'models/cruiser.glb', huge: 'models/battleship.glb', signature: 'models/cruiser.glb' },
  ursari: { large: 'models/battleship.glb', huge: 'models/titan.glb', signature: 'models/titan.glb' },
  nyxari: { large: 'models/destroyer.glb', huge: 'models/cruiser.glb', signature: 'models/destroyer.glb' },
  saurian: { large: 'assets/models/strike-fighter.glb', huge: 'models/cruiser.glb', signature: 'assets/models/strike-fighter.glb' },
  lithari: { large: 'models/doomStar.glb', huge: 'models/doomStar.glb', signature: 'models/doomStar.glb' },
}

export function raceFlagshipPath(raceId: string, hull: string): string | undefined {
  const ships = ASSETS.ships as Record<string, string>
  const signature = RACE_SIGNATURE_MODEL[raceId]
  if (hull === 'colony') return ships.colony
  if (hull === 'guardian') return (ASSETS.monsters as Record<string, string>).guardian
  if (signature) {
    if (hull === 'huge') return signature.huge
    if (hull === 'large') return signature.large
    return signature.signature
  }
  if (hull === 'huge') return ships.battleship
  if (hull === 'large') return ships.cruiser
  if (hull === 'medium') return ships.destroyer
  return ships.scout
}

export function hullSkins(hull: HullId, raceId?: string): HullSkin[] {
  const ships = ASSETS.ships as Record<string, string>
  const support = ASSETS.support as Record<string, string>
  const faction = ASSETS.factionShips as Record<string, Record<string, string>>
  const skins: HullSkin[] = []
  const push = (id: string, label: string, path?: string) => {
    if (path) skins.push({ id, label, path })
  }
  if (hull === 'small') {
    push('scout', 'Scout', ships.scout)
    push('strikeFighter', 'Strike', support.strikeFighter)
  } else if (hull === 'medium') {
    push('destroyer', 'Destroyer', ships.destroyer)
  } else if (hull === 'large') {
    push('cruiser', 'Cruiser', ships.cruiser)
    const key = raceId ? FACTION_MODEL_KEY[raceId] : undefined
    if (key) push(`${key}-cruiser`, 'Faction', faction[key]?.cruiser)
  } else if (hull === 'huge') {
    push('battleship', 'Battleship', ships.battleship)
    push('titan', 'Titan', ships.titan)
    const key = raceId ? FACTION_MODEL_KEY[raceId] : undefined
    if (key) push(`${key}-titan`, 'Faction', faction[key]?.titan)
  } else {
    push('colony', 'Colony', ships.colony)
  }
  if (skins.length === 0) {
    const model = HULL_DEFS[hull].model
    push(model, HULL_DEFS[hull].name, ships[model])
  }
  return skins
}

export async function loadHullMesh(hull: HullId, factionColor: string): Promise<THREE.Group> {
  const model = HULL_DEFS[hull].model
  const ships = ASSETS.ships as Record<string, string>
  const path = ships[model]
  if (path) {
    const loaded = await tryLoad(path)
    if (loaded) {
      const group = normalizeLoadedHull(loaded, HULL_SCALE[hull])
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.02, 8, 24),
        new THREE.MeshBasicMaterial({ color: factionColor, transparent: true, opacity: 0.9 }),
      )
      ring.rotation.x = Math.PI / 2
      group.add(ring)
      return group
    }
  }
  return proceduralShip(factionColor, HULL_SCALE[hull])
}

export async function loadPreviewHull(hull: HullId, factionColor: string, skinId?: string, raceId?: string): Promise<THREE.Group> {
  const skins = hullSkins(hull, raceId)
  const skin = skins.find((item) => item.id === skinId) ?? skins[0]
  if (skin) {
    const loaded = await tryLoad(skin.path)
    if (loaded) return normalizeLoadedHull(loaded, 1)
  }
  return proceduralShip(factionColor, 1)
}

export async function loadPlanetMesh(opts: PlanetMeshOptions): Promise<THREE.Group> {
  return createAaaPlanetMesh(opts)
}

export function mappedModelPaths(): string[] {
  const paths = new Set<string>()
  const walk = (value: unknown) => {
    if (typeof value === 'string' && value.endsWith('.glb')) paths.add(value)
    else if (value && typeof value === 'object') Object.values(value).forEach(walk)
  }
  walk(ASSETS.ships)
  walk(ASSETS.factionShips)
  walk(ASSETS.support)
  walk(ASSETS.monsters)
  walk(ASSETS.invaders)
  return [...paths].filter((path) => !path.includes('/planets/') && !path.endsWith('/rift.glb'))
}

export async function loadMappedModel(path: string, factionColor: string, scale = 0.7): Promise<THREE.Group> {
  const loaded = await tryLoad(path)
  if (loaded) return normalizeLoadedHull(loaded, scale)
  return proceduralShip(factionColor, scale)
}

export async function loadMappedModelIfPresent(path: string, scale = 1): Promise<THREE.Group | null> {
  const loaded = await tryLoad(path)
  if (!loaded) return null
  return normalizeLoadedHull(loaded, scale)
}

export function brightenShipMaterials(root: THREE.Object3D, intensity = 1) {
  const env = THREE.MathUtils.clamp(intensity, 0.55, 1.08)
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh || !mesh.material) return
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const mat of mats) {
      const std = mat as THREE.MeshStandardMaterial
      if ('envMapIntensity' in std) std.envMapIntensity = env
      if (isEngineGlowMaterial(mesh, mat)) continue
      if (std.emissive) {
        std.emissive.setHex(0x000000)
        std.emissiveIntensity = 0
      }
    }
  })
}

export async function loadTroopTransportMesh(factionColor: string): Promise<THREE.Group> {
  const support = ASSETS.support as Record<string, string>
  const path = support.troopTransport
  if (path) {
    const loaded = await tryLoad(path)
    if (loaded) {
      const group = normalizeLoadedHull(loaded, 1.12)
      brightenShipMaterials(group, 1)
      tintShipFaction(group, factionColor, 0.36)
      return group
    }
  }
  return proceduralTransport(factionColor, 1.12)
}

export async function loadRaceFlagshipMesh(raceId: string, hull: string, factionColor: string): Promise<THREE.Group> {
  const scale = hull === 'huge' ? 1.15 : hull === 'large' ? 0.98 : hull === 'colony' ? 0.82 : hull === 'medium' ? 0.78 : 0.7
  const path = raceFlagshipPath(raceId, hull)
  if (path) {
    const loaded = await tryLoad(path)
    if (loaded) {
      const group = normalizeLoadedHull(loaded, scale)
      brightenShipMaterials(group, 1)
      tintShipFaction(group, factionColor, 0.36)
      return group
    }
  }
  return proceduralShip(factionColor, scale)
}

export async function loadGuardianMesh(factionColor = '#f4c56a'): Promise<THREE.Group> {
  const monsters = ASSETS.monsters as Record<string, string>
  const path = monsters.guardian
  if (path) {
    const loaded = await tryLoad(path)
    if (loaded) return normalizeLoadedHull(loaded, 1.35)
  }
  return proceduralShip(factionColor, 1.35)
}

export async function preloadMappedModels(): Promise<{ loaded: number; missing: string[] }> {
  const missing: string[] = []
  let loaded = 0
  for (const path of mappedModelPaths()) {
    const mesh = await tryLoad(path)
    if (mesh) loaded += 1
    else missing.push(path)
  }
  return { loaded, missing }
}

export function releaseAssetCache() {
  cache.clear()
  inflight.clear()
}
