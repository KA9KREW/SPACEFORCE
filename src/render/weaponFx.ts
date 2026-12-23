import * as THREE from 'three'
import { weaponFxKind, type ComponentId, type WeaponFxKind } from '../data'
import type { CombatFx } from '../sim'

export type CombatVfx = {
  mesh: THREE.Object3D
  life: number
  vel?: THREE.Vector3
  update?: (dt: number, item: CombatVfx) => void
}

export type WeaponFxHost = {
  add: (obj: THREE.Object3D) => void
  push: (item: CombatVfx) => void
}

export type WeaponFxSpec = {
  kind: WeaponFxKind
  missile: boolean
  mountCount: number
  shots: number
  missileTier: number
  hit: boolean
}

const TIER_COLOR = [0xffc056, 0x5cefff, 0xd28cff, 0xffe08a]

export function specFromFx(fx: CombatFx): WeaponFxSpec {
  const kind = fx.weaponId ? weaponFxKind(fx.weaponId) : fx.missile ? 'missile' : 'laser'
  return {
    kind,
    missile: fx.missile || kind === 'missile' || kind === 'torpedo',
    mountCount: Math.max(1, fx.mountCount ?? 1),
    shots: Math.max(1, fx.shots ?? fx.mountCount ?? 1),
    missileTier: Math.max(0, Math.min(3, fx.missileTier ?? 0)),
    hit: fx.kind !== 'miss',
  }
}

function glow(color: number, opacity = 0.9) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity })
}

function addLife(host: WeaponFxHost, mesh: THREE.Object3D, life: number, extra?: Partial<CombatVfx>) {
  host.add(mesh)
  host.push({ mesh, life, ...extra })
}

function spawnBeamLine(host: WeaponFxHost, from: THREE.Vector3, to: THREE.Vector3, color: number, radius: number, life: number) {
  const dist = Math.max(0.05, from.distanceTo(to))
  const glowMesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, dist, 7), glow(color, 0.72))
  glowMesh.position.copy(from).lerp(to, 0.5)
  glowMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())
  addLife(host, glowMesh, life)
  const core = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.38, radius * 0.38, dist, 6), glow(0xffffff, 0.9))
  core.position.copy(glowMesh.position)
  core.quaternion.copy(glowMesh.quaternion)
  addLife(host, core, life * 0.85)
}

function spawnImpact(host: WeaponFxHost, at: THREE.Vector3, color: number, size = 0.2) {
  const flash = new THREE.Mesh(new THREE.SphereGeometry(size, 10, 8), glow(color, 0.95))
  flash.position.copy(at)
  addLife(host, flash, 0.22, {
    update: (_dt, item) => {
      item.mesh.scale.multiplyScalar(1.08)
    },
  })
}

export function spawnShieldRipple(host: WeaponFxHost, at: THREE.Vector3, planetary = false) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(planetary ? 0.55 : 0.18, planetary ? 0.92 : 0.34, 22),
    new THREE.MeshBasicMaterial({ color: 0x7ef0ff, transparent: true, opacity: 0.88, side: THREE.DoubleSide }),
  )
  ring.position.copy(at)
  ring.rotation.x = -Math.PI / 2
  addLife(host, ring, 0.45, {
    update: (dt, item) => {
      item.mesh.scale.multiplyScalar(1 + dt * 2.4)
      const mat = (item.mesh as THREE.Mesh).material as THREE.MeshBasicMaterial
      mat.opacity = Math.max(0, item.life * 1.8)
    },
  })
}

function bezier(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, t: number) {
  const u = 1 - t
  return new THREE.Vector3(
    u * u * a.x + 2 * u * t * b.x + t * t * c.x,
    u * u * a.y + 2 * u * t * b.y + t * t * c.y,
    u * u * a.z + 2 * u * t * b.z + t * t * c.z,
  )
}

function spawnHomingMissile(
  host: WeaponFxHost,
  from: THREE.Vector3,
  to: THREE.Vector3,
  color: number,
  delay: number,
  curve: number,
  split: boolean,
) {
  const mid = from.clone().lerp(to, 0.48)
  mid.y += 0.55 + curve
  mid.x += curve * 0.8
  const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 6), glow(color, 0.95))
  warhead.position.copy(from)
  const trail = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), glow(0xffe0a0, 0.55))
  trail.position.copy(from)
  host.add(warhead)
  host.add(trail)
  let age = -delay
  const duration = 0.52
  host.push({
    mesh: warhead,
    life: duration + delay + 0.08,
    update: (dt, item) => {
      age += dt
      if (age < 0) {
        warhead.visible = false
        trail.visible = false
        return
      }
      warhead.visible = true
      trail.visible = true
      const t = Math.min(1, age / duration)
      const pos = bezier(from, mid, to, t)
      const next = bezier(from, mid, to, Math.min(1, t + 0.04))
      warhead.position.copy(pos)
      warhead.lookAt(next)
      warhead.rotateX(Math.PI / 2)
      trail.position.copy(pos).lerp(from, 0.08)
      trail.scale.setScalar(1 + t * 0.6)
      if (split && t > 0.55 && t < 0.58) {
        spawnImpact(host, pos, color, 0.08)
      }
      if (t >= 1) item.life = Math.min(item.life, 0.02)
    },
  })
  host.push({ mesh: trail, life: duration + delay + 0.05 })
}

function spawnMissileSalvo(host: WeaponFxHost, from: THREE.Vector3, to: THREE.Vector3, spec: WeaponFxSpec) {
  const count = Math.min(8, Math.max(2, spec.mountCount + spec.missileTier + (spec.shots > spec.mountCount ? 1 : 0)))
  const color = TIER_COLOR[spec.missileTier] ?? 0xffc056
  for (let i = 0; i < count; i += 1) {
    const curve = ((i % 2 === 0 ? 1 : -1) * (0.35 + (i % 3) * 0.18))
    spawnHomingMissile(host, from, to, color, i * 0.06, curve, spec.missileTier >= 3)
  }
}

function spawnLasers(host: WeaponFxHost, from: THREE.Vector3, to: THREE.Vector3, spec: WeaponFxSpec) {
  const beams = Math.min(5, Math.max(2, spec.mountCount))
  const dir = to.clone().sub(from)
  const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize()
  for (let i = 0; i < beams; i += 1) {
    const offset = side.clone().multiplyScalar((i - (beams - 1) / 2) * 0.07)
    spawnBeamLine(host, from.clone().add(offset), to.clone().add(offset), 0xff2a3c, 0.055, 0.34)
  }
  if (spec.hit) spawnImpact(host, to, 0xff6a72, 0.16)
}

function spawnFusion(host: WeaponFxHost, from: THREE.Vector3, to: THREE.Vector3, spec: WeaponFxSpec) {
  spawnBeamLine(host, from, to, 0x3dffc2, 0.07, 0.38)
  spawnBeamLine(host, from, to, 0x7ef0ff, 0.03, 0.32)
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), glow(0x9effe0, 0.8))
  pulse.position.copy(from)
  addLife(host, pulse, 0.34, {
    update: (_dt, item) => {
      const t = 1 - item.life / 0.34
      item.mesh.position.copy(from).lerp(to, Math.min(1, t))
    },
  })
  if (spec.hit) spawnImpact(host, to, 0x7dffd2, 0.22)
}

function spawnPhasor(host: WeaponFxHost, from: THREE.Vector3, to: THREE.Vector3, spec: WeaponFxSpec) {
  spawnBeamLine(host, from, to, 0xb56bff, 0.055, 0.34)
  const crackle = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      from,
      from.clone().lerp(to, 0.33).add(new THREE.Vector3(0.08, 0.12, -0.06)),
      from.clone().lerp(to, 0.66).add(new THREE.Vector3(-0.1, -0.08, 0.07)),
      to,
    ]),
    new THREE.LineBasicMaterial({ color: 0xe0b0ff, transparent: true, opacity: 0.9 }),
  )
  addLife(host, crackle, 0.28)
  if (spec.hit) spawnImpact(host, to, 0xd7a0ff, 0.2)
}

function spawnKinetic(host: WeaponFxHost, from: THREE.Vector3, to: THREE.Vector3, spec: WeaponFxSpec) {
  const bursts = Math.min(7, Math.max(3, spec.shots))
  for (let i = 0; i < bursts; i += 1) {
    const slug = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), glow(0xfff1c2, 0.95))
    slug.position.copy(from)
    const delay = i * 0.035
    let age = -delay
    host.add(slug)
    host.push({
      mesh: slug,
      life: 0.28 + delay,
      update: (dt, item) => {
        age += dt
        if (age < 0) {
          slug.visible = false
          return
        }
        slug.visible = true
        const t = Math.min(1, age / 0.22)
        slug.position.copy(from).lerp(to, t)
        if (t >= 1) item.life = Math.min(item.life, 0.02)
      },
    })
  }
  if (spec.hit) spawnImpact(host, to, 0xffe08a, 0.14)
}

function spawnPlasma(host: WeaponFxHost, from: THREE.Vector3, to: THREE.Vector3, spec: WeaponFxSpec) {
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), glow(0x7dff6a, 0.88))
  orb.position.copy(from)
  addLife(host, orb, 0.42, {
    update: (_dt, item) => {
      const t = 1 - item.life / 0.42
      item.mesh.position.copy(from).lerp(to, Math.min(1, t * 1.15))
      item.mesh.scale.setScalar(1 + Math.sin(t * 18) * 0.12)
    },
  })
  if (spec.hit) {
    spawnImpact(host, to, 0xb6ff7a, 0.28)
    const splash = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), glow(0x9dff6a, 0.35))
    splash.position.copy(to)
    addLife(host, splash, 0.3, {
      update: (dt, item) => {
        item.mesh.scale.multiplyScalar(1 + dt * 2.2)
      },
    })
  }
}

function spawnTorpedo(host: WeaponFxHost, from: THREE.Vector3, to: THREE.Vector3, spec: WeaponFxSpec) {
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), glow(0xfff4c8, 0.95))
  orb.position.copy(from)
  addLife(host, orb, 0.48, {
    update: (_dt, item) => {
      const t = 1 - item.life / 0.48
      item.mesh.position.copy(from).lerp(to, Math.min(1, t))
    },
  })
  if (spec.hit) spawnImpact(host, to, 0xffffff, 0.36)
}

function spawnFighters(host: WeaponFxHost, from: THREE.Vector3, to: THREE.Vector3, spec: WeaponFxSpec) {
  const count = Math.min(8, Math.max(4, spec.mountCount + 3))
  for (let i = 0; i < count; i += 1) {
    const dart = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 5), glow(0xffe08a, 0.95))
    const start = from.clone().add(new THREE.Vector3((i - count / 2) * 0.08, 0.1, ((i % 3) - 1) * 0.1))
    dart.position.copy(start)
    const wobble = (i - count / 2) * 0.12
    addLife(host, dart, 0.5, {
      update: (_dt, item) => {
        const t = 1 - item.life / 0.5
        const pos = start.clone().lerp(to, Math.min(1, t))
        pos.y += Math.sin(t * 12 + i) * 0.08
        pos.z += wobble * (1 - t)
        dart.position.copy(pos)
        dart.lookAt(to)
        dart.rotateX(Math.PI / 2)
      },
    })
    if (i % 2 === 0) {
      spawnBeamLine(host, start.clone().lerp(to, 0.7), to, 0xff4d5a, 0.012, 0.18)
    }
  }
  if (spec.hit) spawnImpact(host, to, 0xffcc88, 0.16)
}

function spawnStellar(host: WeaponFxHost, from: THREE.Vector3, to: THREE.Vector3) {
  spawnBeamLine(host, from, to, 0x7ef0ff, 0.11, 0.5)
  spawnBeamLine(host, from, to, 0xf4c56a, 0.05, 0.46)
  spawnImpact(host, to, 0xffffff, 0.4)
}

export function spawnWeaponFx(host: WeaponFxHost, from: THREE.Vector3, to: THREE.Vector3, spec: WeaponFxSpec) {
  switch (spec.kind) {
    case 'missile':
      spawnMissileSalvo(host, from, to, spec)
      break
    case 'torpedo':
      spawnTorpedo(host, from, to, spec)
      break
    case 'laser':
      spawnLasers(host, from, to, spec)
      break
    case 'fusion':
      spawnFusion(host, from, to, spec)
      break
    case 'phasor':
      spawnPhasor(host, from, to, spec)
      break
    case 'kinetic':
      spawnKinetic(host, from, to, spec)
      break
    case 'plasma':
      spawnPlasma(host, from, to, spec)
      break
    case 'fighter':
      spawnFighters(host, from, to, spec)
      break
    case 'stellar':
      spawnStellar(host, from, to)
      break
    default:
      if (spec.missile) spawnMissileSalvo(host, from, to, spec)
      else spawnLasers(host, from, to, spec)
  }
}

export function spawnBombardSalvo(
  host: WeaponFxHost,
  from: THREE.Vector3,
  planet: THREE.Vector3,
  missileBases: number,
  missileTier: number,
) {
  spawnWeaponFx(host, from, planet, {
    kind: 'plasma',
    missile: false,
    mountCount: 2,
    shots: 2,
    missileTier,
    hit: true,
  })
  spawnWeaponFx(host, from, planet, {
    kind: 'missile',
    missile: true,
    mountCount: Math.max(2, missileBases + 1),
    shots: Math.max(2, missileBases + 1),
    missileTier,
    hit: true,
  })
}

export function spawnDefenseCounterfire(
  host: WeaponFxHost,
  turrets: THREE.Vector3[],
  target: THREE.Vector3,
  missileTier: number,
  missileBases: number,
) {
  turrets.forEach((turret, i) => {
    spawnWeaponFx(host, turret, target, {
      kind: i < missileBases ? 'missile' : 'fusion',
      missile: i < missileBases,
      mountCount: Math.max(2, 2 + missileTier),
      shots: Math.max(2, 2 + missileTier),
      missileTier,
      hit: true,
    })
  })
}

export function defaultWeaponId(kind: WeaponFxKind): ComponentId {
  if (kind === 'missile') return 'missileRack'
  if (kind === 'torpedo') return 'antimatterTorp'
  if (kind === 'fusion') return 'fusionLance'
  if (kind === 'plasma') return 'plasma'
  if (kind === 'kinetic') return 'massDriver'
  if (kind === 'phasor') return 'phasor'
  if (kind === 'fighter') return 'fighterBay'
  if (kind === 'stellar') return 'stellarConverter'
  return 'laser'
}
