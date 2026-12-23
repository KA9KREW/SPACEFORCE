import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { ASSETS, type BiomeId, type HullId } from '../data'
import { createPlanetMesh } from './planets'
import { createProceduralShip } from './ships'

const loader = new GLTFLoader()
const cache = new Map<string, THREE.Group | null>()

async function tryLoad(path: string): Promise<THREE.Group | null> {
  if (cache.has(path)) return cache.get(path) ?? null
  try {
    const gltf = await loader.loadAsync(path)
    const root = gltf.scene
    cache.set(path, root)
    return root
  } catch {
    cache.set(path, null)
    return null
  }
}

export async function loadShipMesh(hullId: HullId, factionColor: string): Promise<THREE.Group> {
  const path = ASSETS.ships[hullId]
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
