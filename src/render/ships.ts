import * as THREE from 'three'
import type { HullId } from '../data'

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

function addWings(g: THREE.Group, hull: THREE.Material, span: number, chord: number, y = 0) {
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(chord, 0.035, span), hull)
  wingL.position.set(-0.05, y, span * 0.42)
  wingL.rotation.y = 0.18
  const wingR = wingL.clone()
  wingR.position.z = -span * 0.42
  wingR.rotation.y = -0.18
  g.add(wingL, wingR)
}

function hardpoint(g: THREE.Group, x: number, z: number) {
  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.22, 6), mat('#9ad4ff', 0.4))
  gun.rotation.z = Math.PI / 2
  gun.position.set(x, 0.02, z)
  g.add(gun)
}

function hashColor(color: string) {
  let h = 0
  for (let i = 0; i < color.length; i += 1) h = (h * 33 + color.charCodeAt(i)) >>> 0
  return h
}

function addOutpostChassis(g: THREE.Group, hull: THREE.Material, dark: THREE.Material, mark: THREE.Material, variant: number) {
  if (variant === 0) {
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
  } else if (variant === 1) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.88, 10), hull)
    body.rotation.z = Math.PI / 2
    g.add(body)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 8, 18), dark)
    ring.rotation.y = Math.PI / 2
    g.add(ring)
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), mark)
    dish.position.set(0.22, 0.16, 0)
    g.add(dish)
  } else if (variant === 2) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.14, 0.22), hull)
    g.add(body)
    const crane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.08), dark)
    crane.position.set(0.1, 0.22, 0)
    g.add(crane)
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.05), mark)
    arm.position.set(0.28, 0.38, 0)
    g.add(arm)
    addWings(g, dark, 0.62, 0.18, -0.02)
  } else {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.7, 8), hull)
    body.rotation.z = Math.PI / 2
    g.add(body)
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.22, 12), mark)
    drum.rotation.z = Math.PI / 2
    drum.position.x = 0.08
    g.add(drum)
    const tankL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), dark)
    tankL.position.set(-0.22, 0, 0.22)
    const tankR = tankL.clone()
    tankR.position.z = -0.22
    g.add(tankL, tankR)
  }
}

export function createProceduralShip(hullId: HullId, factionColor: string): THREE.Group {
  const g = new THREE.Group()
  const hull = mat(factionColor)
  const dark = mat('#151c28', 0.75)
  const mark = mat('#f4c56a', 0.35)
  const engine = glow('#7ef0ff')
  const plume = glow('#9ef6ff', 3.4)
  const variant = hashColor(factionColor) % 4

  if (hullId === 'scout') {
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.05, 8), hull)
    body.rotation.z = -Math.PI / 2
    g.add(body)
    addWings(g, dark, 0.85, 0.28)
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.1), dark)
    bridge.position.set(0.05, 0.1, 0)
    g.add(bridge)
    hardpoint(g, 0.28, 0.08)
  } else if (hullId === 'colony') {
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
  } else if (hullId === 'outpost') {
    addOutpostChassis(g, hull, dark, mark, variant)
  } else if (hullId === 'destroyer') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.16, 0.28), hull)
    g.add(body)
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.46, 8), hull)
    nose.rotation.z = -Math.PI / 2
    nose.position.x = 0.82
    g.add(nose)
    addWings(g, hull, 1.05, 0.42)
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.16), dark)
    bridge.position.set(-0.1, 0.14, 0)
    g.add(bridge)
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.02, 0.3), mark)
    stripe.position.y = 0.09
    g.add(stripe)
    hardpoint(g, 0.35, 0.16)
    hardpoint(g, 0.35, -0.16)
  } else if (hullId === 'cruiser') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.22, 0.38), hull)
    g.add(body)
    const spine = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.16), dark)
    spine.position.y = 0.16
    g.add(spine)
    addWings(g, hull, 1.25, 0.5)
    const nacL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.85, 8), dark)
    nacL.rotation.z = Math.PI / 2
    nacL.position.set(-0.15, -0.02, 0.38)
    const nacR = nacL.clone()
    nacR.position.z = -0.38
    g.add(nacL, nacR)
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.18), dark)
    bridge.position.set(-0.15, 0.24, 0)
    g.add(bridge)
    hardpoint(g, 0.45, 0.2)
    hardpoint(g, 0.45, -0.2)
    hardpoint(g, 0.1, 0)
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.3, 0.52), hull)
    g.add(body)
    const prow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.58, 6), hull)
    prow.rotation.z = -Math.PI / 2
    prow.position.x = 1.28
    g.add(prow)
    addWings(g, hull, 1.55, 0.62)
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.26), dark)
    tower.position.set(-0.25, 0.28, 0)
    g.add(tower)
    const hangar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.4), dark)
    hangar.position.set(-0.55, 0.02, 0)
    g.add(hangar)
    hardpoint(g, 0.55, 0.22)
    hardpoint(g, 0.55, -0.22)
    hardpoint(g, 0.2, 0.28)
    hardpoint(g, 0.2, -0.28)
  }

  const thruster = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), engine)
  const plumeMesh = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.38, 8), plume)
  plumeMesh.rotation.z = Math.PI / 2
  const back = hullId === 'battleship' ? -1.15 : hullId === 'cruiser' ? -0.92 : hullId === 'destroyer' ? -0.7 : hullId === 'outpost' ? -0.52 : -0.55
  thruster.position.x = back
  plumeMesh.position.x = back - 0.22
  g.add(thruster, plumeMesh)
  g.userData.thruster = thruster
  g.userData.plume = plumeMesh
  return g
}

export function tickShip(group: THREE.Group, time: number) {
  const thruster = group.userData.thruster as THREE.Mesh | undefined
  const plume = group.userData.plume as THREE.Mesh | undefined
  if (thruster) {
    const matl = thruster.material as THREE.MeshStandardMaterial
    matl.emissiveIntensity = 2.0 + Math.sin(time * 8) * 0.7
  }
  if (plume) {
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
