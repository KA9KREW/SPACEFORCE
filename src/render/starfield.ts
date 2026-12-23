import * as THREE from 'three'

function layer(count: number, radius: number, size: number, color: number, opacity: number) {
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    const r = radius * (0.55 + Math.random() * 0.45)
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
    positions[i * 3 + 2] = r * Math.cos(phi)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const mat = new THREE.PointsMaterial({
    color,
    size,
    transparent: true,
    opacity,
    depthWrite: false,
    sizeAttenuation: true,
  })
  return new THREE.Points(geo, mat)
}

export function createStarfield(): THREE.Group {
  const group = new THREE.Group()
  group.add(layer(1800, 260, 0.35, 0x9bb7ff, 0.75))
  group.add(layer(900, 180, 0.55, 0xffffff, 0.9))
  group.add(layer(280, 120, 0.85, 0xffe6b0, 0.95))
  return group
}

export function parallaxStarfield(group: THREE.Group, camera: THREE.Camera) {
  group.children.forEach((child, i) => {
    const factor = 0.02 + i * 0.015
    child.position.x = camera.position.x * factor
    child.position.y = camera.position.y * factor
  })
}
