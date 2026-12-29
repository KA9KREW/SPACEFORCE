import * as THREE from 'three'

export function createNebula(): THREE.Group {
  const group = new THREE.Group()
  const mat = new THREE.MeshBasicMaterial({
    color: 0x1a2a55,
    transparent: true,
    opacity: 0.035,
    depthWrite: false,
  })
  const cloud = new THREE.Mesh(new THREE.SphereGeometry(28, 16, 16), mat)
  cloud.position.set(-32, -18, 24)
  group.add(cloud)
  return group
}

export function tickNebula(group: THREE.Group, time: number) {
  group.rotation.y = time * 0.01
}
