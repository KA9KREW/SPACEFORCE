import * as THREE from 'three'
import type { HullId } from '../data'
import { loadHullMesh } from './assets'
import { disposeObject3D } from './dispose'

export type ShipPreviewHandle = {
  setHull: (hull: HullId, color: string) => void
  resize: () => void
  dispose: () => void
}

export function createShipPreview(canvas: HTMLCanvasElement): ShipPreviewHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 40)
  camera.position.set(0.15, 0.35, 1.15)
  scene.add(new THREE.AmbientLight(0xffffff, 0.7))
  const key = new THREE.DirectionalLight(0xffffff, 1.1)
  key.position.set(2, 3, 4)
  scene.add(key)
  let hull: THREE.Group | null = null
  let token = 0
  let frame = 0
  let alive = true

  const resize = () => {
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }

  const tick = () => {
    if (!alive) return
    frame = requestAnimationFrame(tick)
    if (hull) hull.rotation.y += 0.012
    renderer.render(scene, camera)
  }

  resize()
  tick()

  return {
    setHull(next, color) {
      const id = ++token
      void loadHullMesh(next, color).then((mesh) => {
        if (!alive || id !== token) {
          disposeObject3D(mesh)
          return
        }
        if (hull) {
          scene.remove(hull)
          disposeObject3D(hull)
        }
        hull = mesh
        scene.add(mesh)
        resize()
      })
    },
    resize,
    dispose() {
      alive = false
      cancelAnimationFrame(frame)
      if (hull) disposeObject3D(hull)
      renderer.dispose()
    },
  }
}
