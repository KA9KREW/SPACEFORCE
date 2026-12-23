import * as THREE from 'three'
import type { HullId } from '../data'

function glow(color: string, intensity = 1.7) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.16,
    metalness: 0.12,
  })
}

function plate(color: string, metal = 0.55) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: metal,
    roughness: 0.28,
    emissive: new THREE.Color(color).multiplyScalar(0.18),
  })
}

export function createProceduralMonster(hullId: HullId): THREE.Group {
  if (hullId === 'guardian') return createGuardian()
  if (hullId === 'shard') return createShard()
  return createLeviathan()
}

function createGuardian(): THREE.Group {
  const g = new THREE.Group()
  const gold = plate('#e0c56a', 0.78)
  const dark = plate('#3a3020', 0.8)
  const core = glow('#ffe9a0', 2.1)
  const eye = glow('#7ef0ff', 1.8)

  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), gold)
  body.scale.set(1.2, 1.4, 0.9)
  g.add(body)

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.05, 10, 28), dark)
  ring.rotation.x = Math.PI / 2
  g.add(ring)

  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.025, 8, 32), glow('#f4c56a', 1.5))
  halo.rotation.x = Math.PI / 2.4
  g.add(halo)

  const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), core)
  g.add(heart)

  for (let i = 0; i < 4; i += 1) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.55), gold)
    const ang = (i / 4) * Math.PI * 2
    arm.position.set(Math.cos(ang) * 0.48, 0.02, Math.sin(ang) * 0.48)
    arm.lookAt(0, 0, 0)
    g.add(arm)
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), eye)
    tip.position.set(Math.cos(ang) * 0.78, 0.02, Math.sin(ang) * 0.78)
    g.add(tip)
  }

  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 5), gold)
  crown.position.y = 0.52
  g.add(crown)

  g.userData.core = heart
  g.userData.halo = halo
  g.userData.kind = 'monster'
  return g
}

function createShard(): THREE.Group {
  const g = new THREE.Group()
  const ice = new THREE.MeshStandardMaterial({
    color: '#1f8eae',
    emissive: '#3ec8e0',
    emissiveIntensity: 0.55,
    roughness: 0.18,
    metalness: 0.42,
  })
  const deep = new THREE.MeshStandardMaterial({
    color: '#14607a',
    emissive: '#2aa8c4',
    emissiveIntensity: 0.4,
    roughness: 0.22,
    metalness: 0.38,
  })
  const core = glow('#9ef6ff', 1.35)

  const main = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), ice)
  main.scale.set(0.85, 1.7, 0.85)
  g.add(main)

  const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), core)
  g.add(heart)

  for (let i = 0; i < 6; i += 1) {
    const facet = new THREE.Mesh(new THREE.TetrahedronGeometry(0.2, 0), i % 2 ? deep : ice)
    const ang = (i / 6) * Math.PI * 2
    facet.position.set(Math.cos(ang) * 0.42, (i % 2) * 0.14 - 0.08, Math.sin(ang) * 0.42)
    facet.rotation.set(ang, ang * 0.4, 0.3)
    g.add(facet)
  }

  const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.62, 5), ice)
  spike.position.y = 0.72
  g.add(spike)

  g.userData.core = heart
  g.userData.kind = 'monster'
  return g
}

function createLeviathan(): THREE.Group {
  const g = new THREE.Group()
  const hide = plate('#8a3cb0', 0.32)
  const belly = plate('#3a1c4c', 0.4)
  const core = glow('#ff6bff', 1.55)
  const tent = plate('#c77dff', 0.22)

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), hide)
  body.scale.set(1.95, 0.78, 0.9)
  g.add(body)

  const under = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), belly)
  under.scale.set(1.55, 0.5, 0.78)
  under.position.y = -0.12
  g.add(under)

  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), core)
  heart.position.set(0.2, 0.06, 0)
  g.add(heart)

  const maw = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.34, 7), glow('#ff9ad8', 1.3))
  maw.rotation.z = -Math.PI / 2
  maw.position.x = 0.7
  g.add(maw)

  const tentacles: THREE.Mesh[] = []
  for (let i = 0; i < 6; i += 1) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.075, 1.15, 6), tent)
    const z = (i - 2.5) * 0.15
    arm.position.set(-0.72, -0.1, z)
    arm.rotation.z = Math.PI / 2.15
    arm.rotation.y = z * 0.55
    g.add(arm)
    tentacles.push(arm)
  }

  g.userData.core = heart
  g.userData.tentacles = tentacles
  g.userData.kind = 'monster'
  return g
}

export function tickMonster(group: THREE.Group, time: number) {
  const core = group.userData.core as THREE.Mesh | undefined
  if (core) {
    const mat = core.material as THREE.MeshStandardMaterial
    mat.emissiveIntensity = 1.6 + Math.sin(time * 5.5) * 0.45
    core.rotation.y = time * 0.8
  }
  const halo = group.userData.halo as THREE.Mesh | undefined
  if (halo) halo.rotation.z = time * 0.6
  const tentacles = group.userData.tentacles as THREE.Mesh[] | undefined
  if (tentacles) {
    tentacles.forEach((arm, i) => {
      arm.rotation.x = Math.sin(time * 3 + i) * 0.35
    })
  }
  group.rotation.y += 0.004
}
