import * as THREE from 'three'
import type { HullId } from '../data'

function mat(color: string, metal = 0.55) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: metal,
    roughness: 0.32,
    emissive: new THREE.Color(color).multiplyScalar(0.08),
  })
}

function glow(color: string) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 2.4,
    roughness: 0.2,
    metalness: 0.1,
  })
}

export function createProceduralShip(hullId: HullId, factionColor: string): THREE.Group {
  const g = new THREE.Group()
  const hull = mat(factionColor)
  const dark = mat('#1b2433', 0.7)
  const engine = glow('#7ef0ff')

  if (hullId === 'scout') {
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 8), hull)
    body.rotation.z = -Math.PI / 2
    g.add(body)
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.7), dark)
    g.add(wing)
  } else if (hullId === 'colony') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.9, 10), hull)
    body.rotation.z = Math.PI / 2
    g.add(body)
    const hab = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), mat('#d9c7a2', 0.2))
    hab.position.x = 0.1
    g.add(hab)
  } else if (hullId === 'destroyer') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 0.32), hull)
    g.add(body)
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.4, 8), hull)
    nose.rotation.z = -Math.PI / 2
    nose.position.x = 0.7
    g.add(nose)
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.04), dark)
    fin.position.set(-0.2, 0.16, 0)
    g.add(fin)
  } else if (hullId === 'cruiser') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.24, 0.42), hull)
    g.add(body)
    const spine = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.16), dark)
    spine.position.y = 0.16
    g.add(spine)
    const nacL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.7, 8), dark)
    nacL.rotation.z = Math.PI / 2
    nacL.position.set(-0.2, 0, 0.32)
    const nacR = nacL.clone()
    nacR.position.z = -0.32
    g.add(nacL, nacR)
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.32, 0.55), hull)
    g.add(body)
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.28, 0.28), dark)
    tower.position.set(-0.2, 0.28, 0)
    g.add(tower)
    const prow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 6), hull)
    prow.rotation.z = -Math.PI / 2
    prow.position.x = 1.15
    g.add(prow)
  }

  const thruster = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), engine)
  thruster.position.x = hullId === 'battleship' ? -1.0 : hullId === 'cruiser' ? -0.8 : -0.5
  g.add(thruster)
  g.userData.thruster = thruster
  return g
}

export function tickShip(group: THREE.Group, time: number) {
  const thruster = group.userData.thruster as THREE.Mesh | undefined
  if (thruster) {
    const matl = thruster.material as THREE.MeshStandardMaterial
    matl.emissiveIntensity = 1.8 + Math.sin(time * 8) * 0.6
  }
}
