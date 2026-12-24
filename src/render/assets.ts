import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import {
  ASSETS,
  type BiomeId,
  type ChassisStyle,
  type FactionId,
  type HullId,
  type InvaderUnitKind,
  type MonsterKind,
  type OrbitalStationTier,
} from '../data'
import { createInvaderMesh, createRiftMesh } from './invaders'
import { createMonsterMesh } from './monsters'
import { createAaaPlanetMesh, type PlanetMeshOptions } from './planetMesh'
import { createAsteroidBelt, createPlanetMesh } from './planets'
import { createProceduralShip, HULL_SCALE, STARBASE_SCALE } from './ships'

const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)
const cache = new Map<string, THREE.Group | null>()
const inflight = new Map<string, Promise<THREE.Group | null>>()

export function releaseAssetCache() {
  for (const root of cache.values()) {
    if (!root) continue
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      const material = mesh.material
      if (!material) return
      const mats = Array.isArray(material) ? material : [material]
      for (const mat of mats) mat.dispose()
    })
  }
  cache.clear()
  inflight.clear()
}

const ALIEN_FLAGSHIP_FACTIONS = new Set(['aetheri', 'varkhul', 'kith', 'ferrum', 'lumen'])
const STATION_SCALE: Record<OrbitalStationTier, number> = {
  starbase: STARBASE_SCALE,
  battlestation: 1.58,
  starFortress: 1.82,
}
const SUPPORT_SCALE = {
  troopTransport: 0.96,
  freighter: 1.05,
  strikeFighter: 0.48,
} as const
const MONSTER_SCALE: Record<MonsterKind, number> = {
  guardian: 1.42,
  shard: 1.12,
  crystal: 1.18,
  leviathan: 1.38,
  dragon: 1.46,
  eel: 1.28,
  amoeba: 1.52,
}
const INVADER_SCALE: Record<InvaderUnitKind, number> = {
  raider: 0.92,
  invaderCruiser: 1.22,
  dreadnought: 1.48,
  invader: 1.48,
  rift: 1.35,
}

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
      const gltf = await loader.loadAsync(url)
      const root = gltf.scene
      cache.set(url, root)
      return root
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
    if (!mesh.isMesh || !mesh.material) return
    mesh.castShadow = false
    mesh.receiveShadow = false
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((mat) => {
        const cloned = mat.clone()
        tuneMaterial(cloned)
        return cloned
      })
    } else {
      mesh.material = mesh.material.clone()
      tuneMaterial(mesh.material)
    }
  })
  return clone
}

function tuneMaterial(mat: THREE.Material) {
  const std = mat as THREE.MeshStandardMaterial
  if ('envMapIntensity' in std) std.envMapIntensity = 1.32
  if ('metalness' in std && std.metalness < 0.18) std.metalness = Math.max(std.metalness, 0.28)
  std.needsUpdate = true
}

function boostEmissive(group: THREE.Group, color: string, intensity: number) {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh || !mesh.material) return
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const mat of mats) {
      const std = mat as THREE.MeshStandardMaterial
      if (!('emissive' in std)) continue
      std.emissive = new THREE.Color(color)
      std.emissiveIntensity = Math.max(std.emissiveIntensity ?? 0, intensity)
      std.needsUpdate = true
    }
  })
}

function glowMat(color: string, intensity = 2.4) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.22,
    metalness: 0.12,
  })
}

function addFactionAccents(group: THREE.Group, factionColor: string, hullScale: number, rearX: number) {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.034, 8, 28),
    new THREE.MeshBasicMaterial({ color: factionColor, transparent: true, opacity: 0.92 }),
  )
  ring.rotation.x = Math.PI / 2
  ring.position.y = -0.42
  ring.userData.factionAccent = true
  group.add(ring)

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.7, 0.012, 8, 28),
    new THREE.MeshBasicMaterial({ color: factionColor, transparent: true, opacity: 0.38 }),
  )
  halo.rotation.x = Math.PI / 2
  halo.position.y = -0.42
  halo.userData.factionAccent = true
  group.add(halo)

  const engine = glowMat(factionColor, 2.6)
  const plume = glowMat('#9ef6ff', 3.1)
  const thruster = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), engine)
  const plumeMesh = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.32, 8), plume)
  plumeMesh.rotation.z = Math.PI / 2
  thruster.position.set(rearX, 0, 0)
  plumeMesh.position.set(rearX - 0.2, 0, 0)
  group.add(thruster, plumeMesh)
  group.userData.thruster = thruster
  group.userData.plume = plumeMesh
  group.userData.thrusters = [thruster]
  group.userData.plumes = [plumeMesh]
  group.userData.factionColor = factionColor
  group.userData.meshy = true
  void hullScale
}

function normalizeLoadedHull(loaded: THREE.Group, yaw: number, scale: number, pitch = 0): THREE.Group {
  const inner = cloneWithMaterials(loaded)
  inner.rotation.x = pitch
  inner.rotation.y = yaw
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
  wrapper.userData.hullScale = scale
  return wrapper
}

function shipAssetPath(hullId: HullId, factionId?: string): string | undefined {
  if (factionId && ALIEN_FLAGSHIP_FACTIONS.has(factionId)) {
    const pack = (ASSETS.factionShips as Record<string, { cruiser: string; titan: string }>)[factionId]
    if (pack) {
      if (hullId === 'cruiser') return pack.cruiser
      if (hullId === 'battleship' || hullId === 'titan' || hullId === 'doomstar') return pack.titan
    }
  }
  const ships = ASSETS.ships as Record<string, string>
  return ships[hullId]
}

function shipYawKey(hullId: HullId, factionId?: string): string {
  if (factionId && ALIEN_FLAGSHIP_FACTIONS.has(factionId)) {
    if (hullId === 'cruiser') return `${factionId}-cruiser`
    if (hullId === 'battleship' || hullId === 'titan' || hullId === 'doomstar') return `${factionId}-titan`
  }
  return hullId
}

function shipYaw(key: string): number {
  const yaws = ASSETS.shipYaw as Record<string, number>
  return yaws[key] ?? Math.PI / 2
}

function shipPitch(key: string): number {
  const pitches = (ASSETS as { shipPitch?: Record<string, number> }).shipPitch ?? {}
  return pitches[key] ?? 0
}

async function attachStrikeFighters(group: THREE.Group, factionColor: string) {
  const path = (ASSETS.support as Record<string, string>).strikeFighter
  if (!path) return
  const loaded = await tryLoad(path)
  if (!loaded) return
  const offsets = [
    { x: 0.18, y: 0.22, z: 0.42 },
    { x: 0.18, y: 0.22, z: -0.42 },
  ]
  for (const offset of offsets) {
    const fighter = normalizeLoadedHull(loaded, shipYaw('strikeFighter'), SUPPORT_SCALE.strikeFighter, shipPitch('strikeFighter'))
    fighter.position.set(offset.x, offset.y, offset.z)
    fighter.userData.escort = true
    addFactionAccents(fighter, factionColor, SUPPORT_SCALE.strikeFighter, -0.28)
    group.add(fighter)
  }
}

export async function loadShipMesh(
  hullId: HullId,
  factionColor: string,
  chassisStyle: ChassisStyle = 0,
  factionId?: FactionId | string,
): Promise<THREE.Group> {
  if (chassisStyle !== 0) return createProceduralShip(hullId, factionColor, chassisStyle)
  const path = shipAssetPath(hullId, factionId)
  if (path) {
    const loaded = await tryLoad(path)
    if (loaded) {
      const scale = HULL_SCALE[hullId] ?? 1
      const yawKey = shipYawKey(hullId, factionId)
      const group = normalizeLoadedHull(loaded, shipYaw(yawKey), scale, shipPitch(yawKey))
      group.updateMatrixWorld(true)
      const rearX = new THREE.Box3().setFromObject(group).min.x / (group.scale.x || 1) - 0.05
      addFactionAccents(group, factionColor, scale, rearX)
      group.userData.hullId = hullId
      group.userData.chassisStyle = 0
      group.userData.factionId = factionId
      if (hullId === 'battleship' || hullId === 'titan' || hullId === 'doomstar') {
        await attachStrikeFighters(group, factionColor)
      }
      return group
    }
  }
  return createProceduralShip(hullId, factionColor, chassisStyle)
}

export async function loadStarbaseMesh(factionColor: string, tier: OrbitalStationTier = 'starbase'): Promise<THREE.Group> {
  const support = ASSETS.support as Record<string, string>
  const ships = ASSETS.ships as Record<string, string>
  const path = tier === 'starFortress' ? support.starFortress : tier === 'battlestation' ? support.battlestation : ships.starbase
  const yawKey = tier === 'starbase' ? 'starbase' : tier
  if (path) {
    const loaded = await tryLoad(path)
    if (loaded) {
      const scale = STATION_SCALE[tier]
      const group = normalizeLoadedHull(loaded, shipYaw(yawKey), scale, shipPitch(yawKey))
      addFactionAccents(group, factionColor, scale, -0.2)
      group.userData.hullId = tier
      await attachStrikeFighters(group, factionColor)
      return group
    }
  }
  return createProceduralShip('battleship', factionColor, 3)
}

export async function loadSupportMesh(
  kind: 'troopTransport' | 'freighter' | 'strikeFighter',
  factionColor: string,
): Promise<THREE.Group> {
  const path = (ASSETS.support as Record<string, string>)[kind]
  if (path) {
    const loaded = await tryLoad(path)
    if (loaded) {
      const scale = SUPPORT_SCALE[kind]
      const group = normalizeLoadedHull(loaded, shipYaw(kind), scale, shipPitch(kind))
      const rearX = -0.42
      addFactionAccents(group, factionColor, scale, rearX)
      group.userData.hullId = kind
      return group
    }
  }
  return createProceduralShip(kind === 'strikeFighter' ? 'scout' : 'colony', factionColor, 0)
}

export async function loadMonsterMesh(kind: MonsterKind): Promise<THREE.Group> {
  const path = (ASSETS.monsters as Record<string, string>)[kind]
  if (path) {
    const loaded = await tryLoad(path)
    if (loaded) {
      const defColor = kind === 'guardian' ? '#f4c56a' : kind === 'amoeba' ? '#5dff8a' : kind === 'dragon' || kind === 'leviathan' ? '#ff8a4d' : '#7ef0ff'
      const group = normalizeLoadedHull(loaded, shipYaw(kind), MONSTER_SCALE[kind] ?? 1.2, shipPitch(kind))
      boostEmissive(group, defColor, kind === 'guardian' ? 0.85 : 0.55)
      const core = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.12, 0),
        glowMat(defColor, 3.6),
      )
      group.add(core)
      group.userData.core = core
      group.userData.monster = true
      return group
    }
  }
  return createMonsterMesh(kind === 'crystal' || kind === 'shard' ? 'shard' : kind === 'guardian' ? 'guardian' : 'leviathan')
}

export async function loadInvaderMesh(kind: InvaderUnitKind): Promise<THREE.Group> {
  if (kind === 'rift') {
    const path = ASSETS.invaders.rift
    if (path) {
      const loaded = await tryLoad(path)
      if (loaded) return loaded.clone(true)
    }
    return createRiftMesh()
  }
  const path = (ASSETS.invaders as Record<string, string>)[kind] ?? ASSETS.invaders.invader
  if (path) {
    const loaded = await tryLoad(path)
    if (loaded) {
      const yawKey = kind === 'invader' ? 'dreadnought' : kind
      const group = normalizeLoadedHull(loaded, shipYaw(yawKey), INVADER_SCALE[kind] ?? 1.2, shipPitch(yawKey))
      boostEmissive(group, '#ff4dff', 0.62)
      addFactionAccents(group, '#ff4dff', INVADER_SCALE[kind] ?? 1.2, -0.46)
      group.userData.invader = true
      return group
    }
  }
  return createInvaderMesh()
}

export async function loadPlanetMesh(
  biome: BiomeId,
  radius: number,
  rings: boolean,
  seed: number,
  opts?: Pick<PlanetMeshOptions, 'colonized' | 'shielded'>,
): Promise<THREE.Group> {
  if (biome === 'asteroid') return createAsteroidBelt(radius, seed)
  try {
    return await createAaaPlanetMesh({
      biome,
      radius,
      rings,
      seed,
      colonized: opts?.colonized,
      shielded: opts?.shielded,
    })
  } catch {
    const path = ASSETS.planets[biome]
    if (path) {
      const loaded = await tryLoad(path)
      if (loaded) {
        const clone = loaded.clone(true)
        clone.scale.setScalar(radius)
        return clone
      }
    }
    return createPlanetMesh(biome, radius, rings, seed)
  }
}
