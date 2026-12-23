import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { ASSETS, type BiomeId, type ChassisStyle, type HullId, type InvaderUnitKind, type MonsterKind } from '../data'
import { createInvaderMesh, createRiftMesh } from './invaders'
import { createMonsterMesh } from './monsters'
import { createPlanetMesh } from './planets'
import { createProceduralShip } from './ships'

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

function shipAssetPath(hullId: HullId, chassisStyle: ChassisStyle): string | undefined {
  const ships = ASSETS.ships as Record<string, string>
  return ships[`${hullId}-${chassisStyle}`] ?? ships[hullId]
}

export async function loadShipMesh(hullId: HullId, factionColor: string, chassisStyle: ChassisStyle = 0): Promise<THREE.Group> {
  const path = shipAssetPath(hullId, chassisStyle)
  if (path) {
    const loaded = await tryLoad(path)
    if (loaded) {
      const clone = loaded.clone(true)
      clone.traverse((obj) => {
        const mesh = obj as THREE.Mesh
        if (mesh.isMesh && mesh.material) {
          const material = mesh.material as THREE.MeshStandardMaterial
          if (material.color) material.color = new THREE.Color(factionColor)
        }
      })
      return clone
    }
  }
  return createProceduralShip(hullId, factionColor, chassisStyle)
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
