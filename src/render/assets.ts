import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { ASSETS, isMonsterHull, type BiomeId, type HullId } from '../data'
import { createProceduralMonster } from './monsters'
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

export async function loadMonsterMesh(hullId: HullId): Promise<THREE.Group> {
  const monsters = ASSETS.monsters as Record<string, string>
  const path = monsters[hullId]
  if (path) {
    const loaded = await tryLoad(path)
    if (loaded) {
      const clone = loaded.clone(true)
      clone.userData.kind = 'monster'
      return clone
    }
  }
  return createProceduralMonster(hullId)
}

export async function loadShipMesh(hullId: HullId, factionColor: string): Promise<THREE.Group> {
  if (isMonsterHull(hullId)) return loadMonsterMesh(hullId)
  const path = (ASSETS.ships as Record<string, string>)[hullId]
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
  return createProceduralShip(hullId, factionColor)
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
