import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { brightenShipMaterials, proceduralShip, tintShipFaction } from '../assets'

describe('galaxy ship materials', () => {
  it('tints hull colour without turning the mesh into a race-coloured emitter', () => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: '#c8d0d8', metalness: 0.4, roughness: 0.4 }),
    )
    const root = new THREE.Group()
    root.add(mesh)
    tintShipFaction(root, '#3a8cff', 0.36)
    const mat = mesh.material as THREE.MeshStandardMaterial
    expect(mat.emissive.getHex()).toBe(0x000000)
    expect(mat.color.getHex()).not.toBe(new THREE.Color('#c8d0d8').getHex())
    expect(mat.color.getHex()).not.toBe(new THREE.Color('#3a8cff').getHex())
  })

  it('does not raise hull emissiveIntensity when preparing GLB-style materials', () => {
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff' })
    mat.emissive.set('#3a8cff')
    mat.emissiveIntensity = 1
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat)
    const root = new THREE.Group()
    root.add(mesh)
    brightenShipMaterials(root, 1)
    expect(mat.emissive.getHex()).toBe(0x000000)
    expect(mat.emissiveIntensity).toBe(0)
    expect(mat.envMapIntensity).toBe(1)
  })

  it('keeps a small engine glow on the procedural hull', () => {
    const ship = proceduralShip('#3a8cff', 1)
    let engineGlow = 0
    let hullEmissive = 0
    ship.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh) return
      const mat = mesh.material as THREE.MeshStandardMaterial
      if (mesh.userData.engineGlow) engineGlow = mat.emissiveIntensity
      else hullEmissive = Math.max(hullEmissive, mat.emissive.r + mat.emissive.g + mat.emissive.b)
    })
    expect(engineGlow).toBeGreaterThan(0.5)
    expect(hullEmissive).toBe(0)
  })
})
