import * as THREE from 'three'

function glow(color: string, intensity = 3.4) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.14,
    metalness: 0.18,
  })
}

function plate(color: string, metal = 0.7) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: metal,
    roughness: 0.28,
    emissive: new THREE.Color(color).multiplyScalar(0.16),
  })
}

export function createInvaderMesh(): THREE.Group {
  const g = new THREE.Group()
  const hull = plate('#2a1038', 0.78)
  const trim = plate('#ff4dff', 0.45)
  const core = glow('#ff7dff', 4.4)
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.28, 0.5), hull)
  g.add(body)
  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 6), trim)
  prow.rotation.z = -Math.PI / 2
  prow.position.x = 1.35
  g.add(prow)
  const spine = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.16), trim)
  spine.position.y = 0.2
  g.add(spine)
  const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), core)
  heart.position.set(-0.1, 0.22, 0)
  g.add(heart)
  for (const z of [0.42, -0.42]) {
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.1, 8), hull)
    nac.rotation.z = Math.PI / 2
    nac.position.set(-0.2, -0.02, z)
    g.add(nac)
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.4, 8), glow('#c084ff', 3.8))
    plume.rotation.z = Math.PI / 2
    plume.position.set(-0.9, -0.02, z)
    g.add(plume)
  }
  g.userData.core = heart
  g.scale.setScalar(1.15)
  return g
}

export function createRiftMesh(): THREE.Group {
  const g = new THREE.Group()
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.06, 10, 36), glow('#ff4dff', 4.8))
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 10, 32), glow('#7ef0ff', 3.6))
  ringB.rotation.x = 0.7
  const ringC = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.04, 8, 28), glow('#ffe08a', 3.2))
  ringC.rotation.y = 0.9
  const wound = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xff9dff, transparent: true, opacity: 0.85 }),
  )
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xaa44ff, transparent: true, opacity: 0.16 }),
  )
  g.add(ringA, ringB, ringC, wound, halo)
  g.userData.core = wound
  g.userData.halo = ringA
  g.userData.ringB = ringB
  g.scale.setScalar(1.35)
  return g
}

export function tickInvader(group: THREE.Group, time: number) {
  const core = group.userData.core as THREE.Mesh | undefined
  if (core) {
    const mat = core.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial
    if ('emissiveIntensity' in mat) mat.emissiveIntensity = 3.4 + Math.sin(time * 6) * 1.2
  }
  const halo = group.userData.halo as THREE.Mesh | undefined
  if (halo) halo.rotation.z = time * 1.1
  const ringB = group.userData.ringB as THREE.Mesh | undefined
  if (ringB) ringB.rotation.y = time * 0.8
  group.position.y = ((group.userData.baseY as number | undefined) ?? group.position.y) + Math.sin(time * 2.4) * 0.05
}
