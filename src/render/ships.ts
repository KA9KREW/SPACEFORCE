import * as THREE from 'three'
import type { ChassisStyle, HullId } from '../data'

export const HULL_SCALE: Record<HullId, number> = {
  scout: 0.72,
  colony: 0.92,
  outpost: 0.84,
  destroyer: 1,
  cruiser: 1.22,
  battleship: 1.48,
  titan: 1.86,
  doomstar: 2.28,
}

export const STARBASE_SCALE = 1.34

function mat(color: string, metal = 0.62) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: metal,
    roughness: 0.28,
    emissive: new THREE.Color(color).multiplyScalar(0.1),
  })
}

function glow(color: string, intensity = 2.8) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.18,
    metalness: 0.08,
  })
}

function addWings(g: THREE.Group, hull: THREE.Material, span: number, chord: number, y = 0, sweep = 0.18) {
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(chord, 0.035, span), hull)
  wingL.position.set(-0.05, y, span * 0.42)
  wingL.rotation.y = sweep
  const wingR = wingL.clone()
  wingR.position.z = -span * 0.42
  wingR.rotation.y = -sweep
  g.add(wingL, wingR)
}

function hardpoint(g: THREE.Group, x: number, z: number, y = 0.02) {
  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.22, 6), mat('#9ad4ff', 0.4))
  gun.rotation.z = Math.PI / 2
  gun.position.set(x, y, z)
  g.add(gun)
}

function addThrusters(g: THREE.Group, backs: { x: number; y?: number; z?: number; scale?: number }[]) {
  const engine = glow('#7ef0ff')
  const plume = glow('#9ef6ff', 3.4)
  const thrusters: THREE.Mesh[] = []
  const plumes: THREE.Mesh[] = []
  for (const back of backs) {
    const s = back.scale ?? 1
    const thruster = new THREE.Mesh(new THREE.SphereGeometry(0.09 * s, 10, 10), engine)
    const plumeMesh = new THREE.Mesh(new THREE.ConeGeometry(0.08 * s, 0.38 * s, 8), plume)
    plumeMesh.rotation.z = Math.PI / 2
    thruster.position.set(back.x, back.y ?? 0, back.z ?? 0)
    plumeMesh.position.set(back.x - 0.22 * s, back.y ?? 0, back.z ?? 0)
    g.add(thruster, plumeMesh)
    thrusters.push(thruster)
    plumes.push(plumeMesh)
  }
  g.userData.thruster = thrusters[0]
  g.userData.plume = plumes[0]
  g.userData.thrusters = thrusters
  g.userData.plumes = plumes
}

function hullLength(hullId: HullId): number {
  if (hullId === 'doomstar') return 1.55
  if (hullId === 'titan') return 1.38
  if (hullId === 'battleship') return 1.22
  if (hullId === 'cruiser') return 1.1
  if (hullId === 'colony') return 0.95
  if (hullId === 'outpost') return 0.88
  if (hullId === 'scout') return 0.82
  return 1
}

function buildVanguard(g: THREE.Group, hullId: HullId, hull: THREE.Material, dark: THREE.Material, mark: THREE.Material) {
  const len = hullLength(hullId)
  if (hullId === 'colony') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 1.05, 12), hull)
    body.rotation.z = Math.PI / 2
    g.add(body)
    const hab = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), mat('#d9c7a2', 0.18))
    hab.position.x = 0.12
    g.add(hab)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 8, 20), dark)
    ring.rotation.y = Math.PI / 2
    g.add(ring)
    addWings(g, dark, 0.7, 0.22, -0.02)
    return -0.55
  }
  if (hullId === 'outpost') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.28), hull)
    g.add(body)
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.2), dark)
    cab.position.set(0.28, 0.14, 0)
    g.add(cab)
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.42, 10), mark)
    pod.rotation.z = Math.PI / 2
    pod.position.set(-0.18, 0.02, 0.22)
    const podR = pod.clone()
    podR.position.z = -0.22
    g.add(pod, podR)
    return -0.52
  }
  if (hullId === 'scout') {
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.05, 8), hull)
    body.rotation.z = -Math.PI / 2
    g.add(body)
    addWings(g, dark, 0.85, 0.28)
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.1), dark)
    bridge.position.set(0.05, 0.1, 0)
    g.add(bridge)
    hardpoint(g, 0.28, 0.08)
    return -0.55
  }
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.25 * len, 0.16 * len, 0.28 * len), hull)
  g.add(body)
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.14 * len, 0.46 * len, 8), hull)
  nose.rotation.z = -Math.PI / 2
  nose.position.x = 0.82 * len
  g.add(nose)
  addWings(g, hull, 1.05 * len, 0.42 * len)
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.28 * len, 0.14 * len, 0.16 * len), dark)
  bridge.position.set(-0.1 * len, 0.14 * len, 0)
  g.add(bridge)
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.7 * len, 0.02, 0.3 * len), mark)
  stripe.position.y = 0.09 * len
  g.add(stripe)
  hardpoint(g, 0.35 * len, 0.16 * len)
  hardpoint(g, 0.35 * len, -0.16 * len)
  if (hullId === 'cruiser' || hullId === 'battleship' || hullId === 'titan' || hullId === 'doomstar') {
    hardpoint(g, 0.1 * len, 0.22 * len)
    hardpoint(g, 0.1 * len, -0.22 * len)
  }
  if (hullId === 'titan' || hullId === 'doomstar') {
    const keel = new THREE.Mesh(new THREE.BoxGeometry(0.9 * len, 0.08, 0.18 * len), dark)
    keel.position.y = -0.12 * len
    g.add(keel)
  }
  return hullId === 'battleship' || hullId === 'titan' || hullId === 'doomstar' ? -1.15 * len : hullId === 'cruiser' ? -0.92 : -0.7
}

function buildDelta(g: THREE.Group, hullId: HullId, hull: THREE.Material, dark: THREE.Material, mark: THREE.Material) {
  const len = hullLength(hullId)
  const dart = new THREE.Mesh(new THREE.ConeGeometry(0.13 * len, 1.35 * len, 6), hull)
  dart.rotation.z = -Math.PI / 2
  g.add(dart)
  const bladeL = new THREE.Mesh(new THREE.BoxGeometry(0.72 * len, 0.03, 0.18 * len), hull)
  bladeL.position.set(0.18 * len, 0, 0.28 * len)
  bladeL.rotation.y = -0.55
  const bladeR = bladeL.clone()
  bladeR.position.z = -0.28 * len
  bladeR.rotation.y = 0.55
  g.add(bladeL, bladeR)
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.7 * len, 0.06, 0.08 * len), dark)
  spine.position.set(-0.12 * len, 0.08 * len, 0)
  g.add(spine)
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.09 * len, 10, 8), mark)
  canopy.scale.set(1.4, 0.55, 0.8)
  canopy.position.set(0.12 * len, 0.1 * len, 0)
  g.add(canopy)
  const podL = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * len, 0.09 * len, 0.55 * len, 8), dark)
  podL.rotation.z = Math.PI / 2
  podL.position.set(-0.28 * len, -0.02, 0.22 * len)
  const podR = podL.clone()
  podR.position.z = -0.22 * len
  g.add(podL, podR)
  hardpoint(g, 0.42 * len, 0.06 * len)
  if (hullId !== 'scout' && hullId !== 'colony' && hullId !== 'outpost') hardpoint(g, 0.42 * len, -0.06 * len)
  if (hullId === 'colony' || hullId === 'outpost') {
    const hab = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), mat('#d9c7a2', 0.18))
    hab.position.set(-0.05, 0.02, 0)
    g.add(hab)
  }
  return -0.62 * len
}

function buildCatamaran(g: THREE.Group, hullId: HullId, hull: THREE.Material, dark: THREE.Material, mark: THREE.Material) {
  const len = hullLength(hullId)
  const boomL = new THREE.Mesh(new THREE.BoxGeometry(1.35 * len, 0.14 * len, 0.16 * len), hull)
  boomL.position.z = 0.28 * len
  const boomR = boomL.clone()
  boomR.position.z = -0.28 * len
  g.add(boomL, boomR)
  const noseL = new THREE.Mesh(new THREE.ConeGeometry(0.08 * len, 0.32 * len, 6), hull)
  noseL.rotation.z = -Math.PI / 2
  noseL.position.set(0.82 * len, 0, 0.28 * len)
  const noseR = noseL.clone()
  noseR.position.z = -0.28 * len
  g.add(noseL, noseR)
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.85 * len, 0.12 * len, 0.22 * len), dark)
  spine.position.set(-0.08 * len, 0.08 * len, 0)
  g.add(spine)
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.28 * len, 0.16 * len, 0.18 * len), mark)
  bridge.position.set(0.08 * len, 0.18 * len, 0)
  g.add(bridge)
  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.12 * len, 0.05, 0.56 * len), dark)
  brace.position.set(0.22 * len, 0, 0)
  g.add(brace)
  hardpoint(g, 0.4 * len, 0.28 * len)
  hardpoint(g, 0.4 * len, -0.28 * len)
  if (hullId === 'colony' || hullId === 'outpost') {
    const hab = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 10), mat('#d9c7a2', 0.18))
    hab.rotation.z = Math.PI / 2
    hab.position.set(-0.2, 0.12, 0)
    g.add(hab)
  }
  return -0.72 * len
}

function buildMonolith(g: THREE.Group, hullId: HullId, hull: THREE.Material, dark: THREE.Material, mark: THREE.Material) {
  const len = hullLength(hullId)
  if (hullId === 'doomstar') {
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.72, 22, 16), hull)
    g.add(core)
    const trench = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.045, 8, 28), dark)
    trench.rotation.y = Math.PI / 2
    g.add(trench)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.035, 8, 32), glow('#7ef0ff', 1.8))
    ring.rotation.x = Math.PI / 2
    g.add(ring)
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), mark)
    dish.position.set(0.62, 0.08, 0)
    g.add(dish)
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 8, 24), dark)
    band.rotation.z = Math.PI / 2
    g.add(band)
    for (let i = 0; i < 6; i += 1) {
      const ang = (i / 6) * Math.PI * 2
      hardpoint(g, Math.cos(ang) * 0.55, Math.sin(ang) * 0.55, 0.18)
    }
    return -0.78
  }
  const plate = new THREE.Mesh(new THREE.BoxGeometry(1.45 * len, 0.18 * len, 0.62 * len), hull)
  g.add(plate)
  const dorsal = new THREE.Mesh(new THREE.BoxGeometry(1.15 * len, 0.16 * len, 0.22 * len), dark)
  dorsal.position.y = 0.16 * len
  g.add(dorsal)
  const crown = new THREE.Mesh(new THREE.BoxGeometry(0.55 * len, 0.14 * len, 0.16 * len), hull)
  crown.position.set(-0.12 * len, 0.3 * len, 0)
  g.add(crown)
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.12 * len, 12, 10), glow('#9ef6ff', 2.2))
  core.position.set(0.18 * len, 0.22 * len, 0)
  g.add(core)
  const slabL = new THREE.Mesh(new THREE.BoxGeometry(0.9 * len, 0.08 * len, 0.18 * len), hull)
  slabL.position.set(-0.05, -0.02, 0.38 * len)
  const slabR = slabL.clone()
  slabR.position.z = -0.38 * len
  g.add(slabL, slabR)
  const prow = new THREE.Mesh(new THREE.BoxGeometry(0.28 * len, 0.12 * len, 0.34 * len), mark)
  prow.position.x = 0.78 * len
  g.add(prow)
  hardpoint(g, 0.5 * len, 0.2 * len)
  hardpoint(g, 0.5 * len, -0.2 * len)
  if (hullId === 'colony' || hullId === 'outpost') {
    const hab = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), mat('#d9c7a2', 0.18))
    hab.position.set(-0.2, 0.08, 0)
    g.add(hab)
  }
  return -0.78 * len
}

export function createProceduralShip(hullId: HullId, factionColor: string, chassisStyle: ChassisStyle = 0): THREE.Group {
  const g = new THREE.Group()
  const hull = mat(factionColor)
  const dark = mat('#151c28', 0.75)
  const mark = mat('#f4c56a', 0.35)
  const style: ChassisStyle = chassisStyle === 1 || chassisStyle === 2 || chassisStyle === 3 ? chassisStyle : 0
  let back = -0.7
  if (style === 1) back = buildDelta(g, hullId, hull, dark, mark)
  else if (style === 2) back = buildCatamaran(g, hullId, hull, dark, mark)
  else if (style === 3) back = buildMonolith(g, hullId, hull, dark, mark)
  else back = buildVanguard(g, hullId, hull, dark, mark)

  if (style === 1 || style === 2) {
    const z = style === 2 ? 0.28 * hullLength(hullId) : 0.22 * hullLength(hullId)
    addThrusters(g, [
      { x: back, z, scale: 0.9 },
      { x: back, z: -z, scale: 0.9 },
    ])
  } else if (style === 3 && hullId === 'doomstar') {
    addThrusters(g, [
      { x: back, y: 0.12, scale: 1.15 },
      { x: back, y: -0.12, scale: 1.15 },
    ])
  } else {
    addThrusters(g, [{ x: back }])
  }
  g.scale.setScalar(HULL_SCALE[hullId] ?? 1)
  g.userData.chassisStyle = style
  g.userData.hullId = hullId
  return g
}

export function tickShip(group: THREE.Group, time: number) {
  const thrusters = (group.userData.thrusters as THREE.Mesh[] | undefined) ?? (group.userData.thruster ? [group.userData.thruster as THREE.Mesh] : [])
  const plumes = (group.userData.plumes as THREE.Mesh[] | undefined) ?? (group.userData.plume ? [group.userData.plume as THREE.Mesh] : [])
  for (const thruster of thrusters) {
    const matl = thruster.material as THREE.MeshStandardMaterial
    matl.emissiveIntensity = 2.0 + Math.sin(time * 8) * 0.7
  }
  for (const plume of plumes) {
    plume.scale.setScalar(0.85 + Math.sin(time * 10) * 0.18)
  }
  if (group.userData.cloaked) {
    const shimmer = 0.28 + (Math.sin(time * 9) * 0.5 + 0.5) * 0.35
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh || !mesh.material) return
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const mat of mats) {
        const std = mat as THREE.MeshStandardMaterial
        std.transparent = true
        std.opacity = shimmer
      }
    })
  }
}
