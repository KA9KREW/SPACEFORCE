import * as THREE from 'three'
import { WEAPON_BY_ID } from '../data'

export type CombatFxBit = {
  object: THREE.Object3D
  born: number
  life: number
  kind: string
  from?: THREE.Vector3
  to?: THREE.Vector3
  spin?: number
}

const BEAM_COLOR: Record<string, number> = {
  laser: 0xff4d4d,
  gatling: 0xff6a3d,
  pellet: 0xffd36a,
  'ion-cannon': 0x6ad7ff,
  'mass-driver': 0xd0d7e8,
  neutron: 0x9dff7a,
  graviton: 0xc58bff,
  hard: 0xffe08a,
  'fusion-beam': 0xfff1a8,
  megabolt: 0x7af0ff,
  phasor: 0xff9a4a,
  'auto-blaster': 0xffb347,
  tachyon: 0x7dffef,
  gauss: 0xcfd8ea,
  particle: 0x8ab4ff,
  plasma: 0xff5ad2,
  disruptor: 0xff3b6a,
  'pulse-phasor': 0xffc078,
  'tri-focus': 0xff4fd8,
  converter: 0xfff4c2,
  'death-ray': 0xff2244,
  mauler: 0xff7a2a,
}

const MISSILE_COLOR: Record<string, number> = {
  'nuclear-missile': 0xffc14a,
  'swift-rocket': 0xffe08a,
  'heavy-rocket': 0xff9a3d,
  'cluster-v': 0xffd27a,
  lance: 0xff7a4a,
  needle: 0xfff0b0,
  'antimatter-torpedo': 0xd46bff,
  'cluster-vii': 0xffc878,
  pulson: 0x7ad7ff,
  hercular: 0xff8a3a,
  hellfire: 0xff4a22,
  zeon: 0x9dff7a,
  proton: 0x8ad4ff,
  'cluster-x': 0xffe0a0,
  'plasma-torpedo': 0xff5ad2,
}

const BOMB_COLOR: Record<string, number> = {
  'nuclear-bomb': 0xffb347,
  'fusion-bomb': 0x9ef6ff,
  'antimatter-bomb': 0xd46bff,
  'omega-bomb': 0xff5a3a,
  'neutronium-bomb': 0xf4f7ff,
  bio: 0x6dff6a,
}

export function beamColor(weaponId?: string): number {
  return (weaponId && BEAM_COLOR[weaponId]) || 0x7ad7ff
}

export function missileColor(weaponId?: string): number {
  return (weaponId && MISSILE_COLOR[weaponId]) || 0xffcc66
}

export function bombColor(weaponId?: string): number {
  if (!weaponId) return 0xff6644
  if (weaponId.includes('bio') || weaponId === 'spores' || weaponId === 'virus' || weaponId === 'terminator') return BOMB_COLOR.bio!
  return BOMB_COLOR[weaponId] ?? 0xff6644
}

function additive(color: number, opacity: number) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
}

function metal(color: number) {
  return new THREE.MeshStandardMaterial({ color, metalness: 0.72, roughness: 0.28, emissive: color, emissiveIntensity: 0.18 })
}

export function makeBeamBolt(from: THREE.Vector3, to: THREE.Vector3, weaponId?: string): THREE.Group {
  const group = new THREE.Group()
  const dir = to.clone().sub(from)
  const len = Math.max(0.08, dir.length())
  const mid = from.clone().add(to).multiplyScalar(0.5)
  const color = beamColor(weaponId)
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, len, 8), additive(0xffffff, 0.95))
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, len, 8), additive(color, 0.55))
  group.add(core, glow)
  group.position.copy(mid)
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), additive(0xffffff, 0.9))
  flash.position.copy(from)
  group.userData.flash = flash
  group.userData.core = core
  group.userData.glow = glow
  return group
}

export function makeMissileMesh(weaponId?: string, torpedo = false): THREE.Group {
  const group = new THREE.Group()
  const color = missileColor(weaponId)
  const bodyLen = torpedo ? 0.28 : 0.22
  const body = new THREE.Mesh(new THREE.CylinderGeometry(torpedo ? 0.045 : 0.032, torpedo ? 0.05 : 0.036, bodyLen, 10), metal(0xc9d4e8))
  body.rotation.z = Math.PI / 2
  group.add(body)
  const nose = new THREE.Mesh(new THREE.SphereGeometry(torpedo ? 0.05 : 0.036, 10, 8), metal(color))
  nose.position.x = bodyLen * 0.52
  nose.scale.set(1.25, 0.85, 0.85)
  group.add(nose)
  const band = new THREE.Mesh(new THREE.CylinderGeometry(torpedo ? 0.052 : 0.038, torpedo ? 0.052 : 0.038, 0.03, 10), metal(color))
  band.rotation.z = Math.PI / 2
  group.add(band)
  for (const z of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.07), metal(0x8a97ad))
    fin.position.set(-bodyLen * 0.38, 0, z * 0.05)
    group.add(fin)
  }
  const flare = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), additive(0xffe08a, 0.9))
  flare.position.x = -bodyLen * 0.62
  flare.userData.flare = true
  group.add(flare)
  const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.28, 8), additive(color, 0.35))
  trail.rotation.z = Math.PI / 2
  trail.position.x = -bodyLen * 0.9
  group.add(trail)
  group.userData.weaponId = weaponId
  return group
}

export function makeBombMesh(weaponId?: string): THREE.Group {
  const group = new THREE.Group()
  const color = bombColor(weaponId)
  const bio = color === BOMB_COLOR.bio
  if (bio) {
    const pod = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), metal(0x2f6a32))
    group.add(pod)
    const cloud = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), additive(color, 0.4))
    group.add(cloud)
  } else if (weaponId === 'antimatter-bomb') {
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), metal(color))
    group.add(core)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 18), additive(color, 0.7))
    ring.rotation.x = Math.PI / 2
    group.add(ring)
  } else if (weaponId === 'fusion-bomb') {
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), additive(0xffffff, 0.85))
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), additive(color, 0.4))
    group.add(core, shell)
  } else if (weaponId === 'omega-bomb') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.18, 8), metal(0x4a2030))
    body.rotation.z = Math.PI / 2
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), metal(color))
    nose.position.x = 0.1
    group.add(body, nose)
  } else {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.12, 4, 8), metal(0xb08a3a))
    body.rotation.z = Math.PI / 2
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), metal(color))
    cap.position.x = 0.1
    group.add(body, cap)
  }
  const glow = new THREE.PointLight(color, 1.4, 1.6)
  group.add(glow)
  return group
}

export function makeImpact(kind: 'shield' | 'hull' | 'bomb', at: THREE.Vector3, weaponId?: string): THREE.Group {
  const group = new THREE.Group()
  group.position.copy(at)
  if (kind === 'shield') {
    const ripple = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), additive(0x66ccff, 0.45))
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 8, 24), additive(0x9fe8ff, 0.8))
    ring.rotation.x = Math.PI / 2
    group.add(ripple, ring)
    group.userData.impact = 'shield'
    return group
  }
  const color = kind === 'bomb' ? bombColor(weaponId) : 0xffaa55
  const flash = new THREE.Mesh(new THREE.SphereGeometry(kind === 'bomb' ? 0.2 : 0.12, 12, 10), additive(0xffffff, 0.9))
  const fire = new THREE.Mesh(new THREE.SphereGeometry(kind === 'bomb' ? 0.28 : 0.16, 12, 10), additive(color, 0.7))
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 8, 24), additive(color, 0.75))
  ring.rotation.x = Math.PI / 2
  group.add(flash, fire, ring)
  if (kind === 'bomb' && (weaponId === 'bio' || weaponId === 'spores' || weaponId === 'virus' || weaponId === 'terminator')) {
    const cloud = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), additive(0x6dff6a, 0.35))
    group.add(cloud)
  }
  group.userData.impact = kind
  return group
}

export function weaponLabel(weaponId?: string): string {
  if (!weaponId) return ''
  return WEAPON_BY_ID[weaponId]?.name ?? weaponId
}
