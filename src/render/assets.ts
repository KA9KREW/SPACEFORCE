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
      const gltf = await loader.loadAsync(url)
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
    if (!mesh.isMesh || !mesh.material) return
    if (Array.isArray(mesh.material)) mesh.material = mesh.material.map((mat) => mat.clone())
    else mesh.material = mesh.material.clone()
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

function proceduralShip(color: string, scale: number): THREE.Group {
  const group = new THREE.Group()
  const hull = new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: 0.32, emissive: color, emissiveIntensity: 0.12 })
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 8), hull)
  body.rotation.z = -Math.PI / 2
  group.add(body)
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

export async function loadPlanetMesh(opts: PlanetMeshOptions): Promise<THREE.Group> {
  return createAaaPlanetMesh(opts)
}

export function releaseAssetCache() {
  cache.clear()
  inflight.clear()
}
