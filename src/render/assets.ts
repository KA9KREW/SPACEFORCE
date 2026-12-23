import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { ASSETS, type BiomeId, type ChassisStyle, type HullId, type InvaderUnitKind, type MonsterKind } from '../data'
import { createInvaderMesh, createRiftMesh } from './invaders'
import { createMonsterMesh } from './monsters'
import { createPlanetMesh } from './planets'
import { createProceduralShip, HULL_SCALE, STARBASE_SCALE } from './ships'

const loader = new GLTFLoader()
const cache = new Map<string, THREE.Group | null>()

export function resolvePublicUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path
  const base = import.meta.env.BASE_URL || '/'
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  return `${normalizedBase}${path.replace(/^\//, '')}`
}

async function tryLoad(path: string): Promise<THREE.Group | null> {
  const url = resolvePublicUrl(path)
  if (cache.has(url)) return cache.get(url) ?? null
  try {
    const gltf = await loader.loadAsync(url)
    const root = gltf.scene
    cache.set(url, root)
    return root
  } catch {
    cache.set(url, null)
    return null
  }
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

function normalizeLoadedHull(loaded: THREE.Group, yaw: number, scale: number): THREE.Group {
  const inner = cloneWithMaterials(loaded)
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

function shipAssetPath(hullId: HullId): string | undefined {
  const ships = ASSETS.ships as Record<string, string>
  return ships[hullId]
}

function shipYaw(hullId: string): number {
  const yaws = ASSETS.shipYaw as Record<string, number>
  return yaws[hullId] ?? Math.PI / 2
}

export async function loadShipMesh(hullId: HullId, factionColor: string, chassisStyle: ChassisStyle = 0): Promise<THREE.Group> {
  if (chassisStyle !== 0) return createProceduralShip(hullId, factionColor, chassisStyle)
  const path = shipAssetPath(hullId)
  if (path) {
    const loaded = await tryLoad(path)
    if (loaded) {
      const scale = HULL_SCALE[hullId] ?? 1
      const group = normalizeLoadedHull(loaded, shipYaw(hullId), scale)
      group.updateMatrixWorld(true)
      const rearX = new THREE.Box3().setFromObject(group).min.x / (group.scale.x || 1) - 0.05
      addFactionAccents(group, factionColor, scale, rearX)
      group.userData.hullId = hullId
      group.userData.chassisStyle = 0
      return group
    }
  }
  return createProceduralShip(hullId, factionColor, chassisStyle)
}

export async function loadStarbaseMesh(factionColor: string): Promise<THREE.Group> {
  const path = (ASSETS.ships as Record<string, string>).starbase
  if (path) {
    const loaded = await tryLoad(path)
    if (loaded) {
      const group = normalizeLoadedHull(loaded, shipYaw('starbase'), STARBASE_SCALE)
      addFactionAccents(group, factionColor, STARBASE_SCALE, -0.2)
      group.userData.hullId = 'starbase'
      return group
    }
  }
  return createProceduralShip('battleship', factionColor, 3)
}

export async function loadMonsterMesh(kind: MonsterKind): Promise<THREE.Group> {
  const path = ASSETS.monsters[kind]
  if (path) {
    const loaded = await tryLoad(path)
    if (loaded) return loaded.clone(true)
  }
  return createMonsterMesh(kind)
}

export async function loadInvaderMesh(kind: InvaderUnitKind): Promise<THREE.Group> {
  const path = ASSETS.invaders[kind]
  if (path) {
    const loaded = await tryLoad(path)
    if (loaded) return loaded.clone(true)
  }
  return kind === 'rift' ? createRiftMesh() : createInvaderMesh()
}

export async function loadPlanetMesh(biome: BiomeId, radius: number, rings: boolean, seed: number): Promise<THREE.Group> {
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
