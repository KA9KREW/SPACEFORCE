import * as THREE from 'three'
import type { MonsterKind } from '../data'

function glow(color: string, intensity = 3.2) {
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
    roughness: 0.32,
    emissive: new THREE.Color(color).multiplyScalar(0.18),
  })
}

function crystal(color: string) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 0.2,
    roughness: 0.12,
    emissive: color,
    emissiveIntensity: 2.4,
    transparent: true,
    opacity: 0.92,
  })
}

export function createGuardianMesh(): THREE.Group {
  const g = new THREE.Group()
  const gold = plate('#d4a24a', 0.72)
  const dark = plate('#2a2114', 0.8)
  const core = glow('#ffe08a', 4.2)
  const ring = glow('#f4c56a', 2.6)

  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), gold)
  g.add(body)
  const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), core)
  g.add(heart)
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.045, 8, 28), ring)
  halo.rotation.x = Math.PI / 2
  g.add(halo)
  const halo2 = halo.clone()
  halo2.rotation.x = 0.4
  halo2.rotation.y = 0.8
  g.add(halo2)

  for (let i = 0; i < 6; i += 1) {
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.55, 5), gold)
    const ang = (i / 6) * Math.PI * 2
    shard.position.set(Math.cos(ang) * 0.72, Math.sin(ang * 2) * 0.08, Math.sin(ang) * 0.72)
    shard.lookAt(0, 0, 0)
    shard.rotateX(Math.PI / 2)
    g.add(shard)
  }
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 6), dark)
  crown.position.y = 0.62
  g.add(crown)
  g.userData.core = heart
  g.userData.halo = halo
  g.scale.setScalar(1.15)
  return g
}

export function createShardMesh(): THREE.Group {
  const g = new THREE.Group()
  const ice = crystal('#7ef0ff')
  const deep = crystal('#3aa0ff')
  const core = glow('#d8fbff', 4.6)
  const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), core)
  g.add(heart)
  for (let i = 0; i < 7; i += 1) {
    const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.16 + (i % 3) * 0.05, 0), i % 2 ? ice : deep)
    const ang = (i / 7) * Math.PI * 2
    prism.position.set(Math.cos(ang) * 0.38, (i % 2) * 0.16 - 0.08, Math.sin(ang) * 0.38)
    prism.rotation.set(ang, ang * 0.5, 0.4)
    prism.scale.set(0.7, 1.6, 0.7)
    g.add(prism)
  }
  const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.7, 5), ice)
  spike.rotation.z = -Math.PI / 2
  spike.position.x = 0.42
  g.add(spike)
  g.userData.core = heart
  return g
}

export function createLeviathanMesh(): THREE.Group {
  const g = new THREE.Group()
  const hide = plate('#5b2d86', 0.35)
  const belly = plate('#2a1844', 0.4)
  const glowVein = glow('#e0a0ff', 3.4)
  const maw = glow('#ff6b7a', 2.2)

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), hide)
  body.scale.set(1.7, 0.85, 0.9)
  g.add(body)
  const under = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), belly)
  under.scale.set(1.5, 0.55, 0.8)
  under.position.y = -0.12
  g.add(under)
  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), glowVein)
  heart.position.set(0.1, 0.08, 0)
  g.add(heart)
  const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 6), maw)
  jaw.rotation.z = -Math.PI / 2
  jaw.position.set(0.72, -0.04, 0)
  g.add(jaw)

  for (let i = 0; i < 5; i += 1) {
    const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.07, 0.7, 6), glowVein)
    tent.position.set(-0.15 - i * 0.08, -0.28, (i - 2) * 0.16)
    tent.rotation.z = 0.7
    tent.rotation.x = (i - 2) * 0.18
    g.add(tent)
  }
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 4), hide)
  fin.position.set(-0.2, 0.38, 0)
  g.add(fin)
  g.userData.core = heart
  g.scale.setScalar(1.2)
  return g
}

export function createMonsterMesh(kind: MonsterKind): THREE.Group {
  if (kind === 'guardian') return createGuardianMesh()
  if (kind === 'shard' || kind === 'crystal') return createShardMesh()
  return createLeviathanMesh()
}

export function tickMonster(group: THREE.Group, time: number) {
  const core = group.userData.core as THREE.Mesh | undefined
  if (core) {
    const mat = core.material as THREE.MeshStandardMaterial
    mat.emissiveIntensity = 3.2 + Math.sin(time * 5.5) * 1.1
  }
  const halo = group.userData.halo as THREE.Mesh | undefined
  if (halo) halo.rotation.z = time * 0.8
  group.rotation.y += 0.004
  group.position.y = (group.userData.baseY as number | undefined ?? group.position.y) + Math.sin(time * 2.2) * 0.04
}
