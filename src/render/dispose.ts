import * as THREE from 'three'

export function disposeMaterial(material: THREE.Material) {
  const std = material as THREE.MeshStandardMaterial
  const maps: Array<THREE.Texture | null | undefined> = [
    std.map,
    std.normalMap,
    std.roughnessMap,
    std.metalnessMap,
    std.emissiveMap,
    std.aoMap,
    std.alphaMap,
    std.envMap,
    (material as THREE.MeshBasicMaterial).map,
  ]
  for (const map of maps) map?.dispose()
  material.dispose()
}

export function disposeObject3D(root: THREE.Object3D, disposeGeometry = true) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (disposeGeometry && mesh.geometry && !mesh.geometry.userData.retain) mesh.geometry.dispose()
    const material = (mesh as THREE.Mesh).material
    if (!material) return
    const disposeOne = (entry: THREE.Material) => {
      if (!entry.userData.retain) disposeMaterial(entry)
    }
    if (Array.isArray(material)) material.forEach(disposeOne)
    else disposeOne(material)
  })
}

export function clearAndDispose(group: THREE.Group, disposeGeometry = true) {
  while (group.children.length) {
    const child = group.children[0]!
    group.remove(child)
    disposeObject3D(child, disposeGeometry)
  }
}

export function disposeScene(scene: THREE.Scene, disposeGeometry = true) {
  if (scene.environment) {
    scene.environment.dispose()
    scene.environment = null
  }
  disposeObject3D(scene, disposeGeometry)
}
