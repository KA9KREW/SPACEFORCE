import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { EnvironmentId, HullId } from '../data'
import { brightenShipMaterials, loadPlanetMesh, loadRaceFlagshipMesh } from './assets'
import { beamColor, bombColor, makeBombMesh, makeMissileMesh } from './combatFx'
import { disposeObject3D, disposeScene } from './dispose'
import { bindWebGlRecovery, rendererPixelRatio } from './postfx'

export type BombardShipSpec = { hull: HullId | string; raceId: string; color: string }

export type BombardViewHandle = {
  setScene: (opts: {
    biome: EnvironmentId
    ships: BombardShipSpec[]
    payloads: string[]
    bombing: boolean
    bases: number
    factories: number
    basesAfter: number
    factoriesAfter: number
  }) => void
  resize: () => void
  dispose: () => void
}

type Flight = {
  mesh: THREE.Object3D
  from: THREE.Vector3
  to: THREE.Vector3
  born: number
  life: number
  kind: 'bomb' | 'beam' | 'defense'
  weaponId?: string
  targetShip?: THREE.Object3D
  targetSite?: SurfaceSite
}

type SurfaceSite = {
  mesh: THREE.Group
  kind: 'base' | 'factory'
  alive: boolean
}

type ImpactBit = {
  mesh: THREE.Group
  born: number
  life: number
}

const Y_AXIS = new THREE.Vector3(0, 1, 0)
const X_AXIS = new THREE.Vector3(1, 0, 0)

function additive(color: number, opacity: number) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
}

function metal(color: number, metalness = 0.72, roughness = 0.28) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 0.85 })
}

function stripFactionRings(root: THREE.Object3D) {
  const rings: THREE.Object3D[] = []
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (mesh.isMesh && mesh.geometry?.type === 'TorusGeometry') rings.push(mesh)
  })
  for (const ring of rings) ring.parent?.remove(ring)
}

function isBeamWeapon(weaponId: string) {
  return !weaponId.includes('bomb') && !weaponId.includes('missile') && !weaponId.includes('torpedo') && weaponId !== 'bio'
}

export function createBombardView(canvas: HTMLCanvasElement): BombardViewHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.setPixelRatio(rendererPixelRatio())
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.setClearColor(0x050814, 1)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 90)
  const hemi = new THREE.HemisphereLight(0xc9ddff, 0x1a2230, 0.58)
  const ambient = new THREE.AmbientLight(0xffffff, 0.18)
  const key = new THREE.DirectionalLight(0xfff1dc, 2.55)
  key.position.set(5.2, 6.4, 5.8)
  const fill = new THREE.DirectionalLight(0x8eb6e0, 0.48)
  fill.position.set(-4.2, 1.8, 4.2)
  const rim = new THREE.DirectionalLight(0x9fd4ff, 1.55)
  rim.position.set(-3.6, 2.8, -5.4)
  scene.add(hemi, ambient, key, fill, rim)

  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = pmrem.fromScene(room, 0.04).texture
  scene.environmentIntensity = 0.78
  pmrem.dispose()
  disposeObject3D(room)

  const starGeo = new THREE.BufferGeometry()
  const starPos = new Float32Array(260 * 3)
  for (let i = 0; i < 260; i += 1) {
    starPos[i * 3] = (Math.random() - 0.5) * 34
    starPos[i * 3 + 1] = Math.random() * 14 - 3
    starPos[i * 3 + 2] = (Math.random() - 0.5) * 18 - 4
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xd7e8ff, size: 0.045 })))

  const planetRoot = new THREE.Group()
  const surfaceRoot = new THREE.Group()
  const shipRoot = new THREE.Group()
  const fxRoot = new THREE.Group()
  scene.add(planetRoot, surfaceRoot, shipRoot, fxRoot)

  let alive = true
  let frame = 0
  let token = 0
  let contextLost = false
  let bombing = false
  let sequenceStarted = 0
  let payloads: string[] = ['nuclear-bomb']
  let basesBefore = 0
  let factoriesBefore = 0
  let basesAfter = 0
  let factoriesAfter = 0
  let planetMesh: THREE.Group | null = null
  let shipDestroyed = false
  const flights: Flight[] = []
  const impacts: ImpactBit[] = []
  const sites: SurfaceSite[] = []
  const clock = new THREE.Clock()
  const planetCenter = new THREE.Vector3(0, -3.42, 0)
  const planetRadius = 3.62
  const surfaceRadius = planetRadius * 1.055

  const unbindContext = bindWebGlRecovery(
    canvas,
    () => {
      contextLost = true
    },
    () => {
      contextLost = false
      resize()
    },
  )

  const fitCamera = () => {
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    const aspect = width / height
    camera.aspect = aspect
    const compact = height < 420 || width < 980
    camera.fov = compact ? 42 : 37
    camera.position.set(0, compact ? 1.88 : 2.22, compact ? 8.15 : 7.35)
    camera.up.set(0, 1, 0)
    camera.lookAt(0, compact ? -0.18 : -0.02, 0.12)
    camera.updateProjectionMatrix()
  }

  const resize = () => {
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    renderer.setPixelRatio(rendererPixelRatio())
    renderer.setSize(width, height, false)
    fitCamera()
  }

  const surfacePoint = (lon: number, lat: number) => {
    return new THREE.Vector3(
      planetCenter.x + surfaceRadius * Math.cos(lat) * Math.sin(lon),
      planetCenter.y + surfaceRadius * Math.sin(lat),
      planetCenter.z + surfaceRadius * Math.cos(lat) * Math.cos(lon),
    )
  }

  const radialUp = (point: THREE.Vector3) => point.clone().sub(planetCenter).normalize()

  const standOnSurface = (mesh: THREE.Object3D, point: THREE.Vector3) => {
    mesh.position.copy(point)
    mesh.quaternion.setFromUnitVectors(Y_AXIS, radialUp(point))
  }

  const aimShipAtPlanet = (ship: THREE.Object3D) => {
    const target = new THREE.Vector3(planetCenter.x * 0.35 + ship.position.x * 0.18, planetCenter.y + planetRadius * 0.78, planetCenter.z + 0.55)
    const dir = target.sub(ship.position).normalize()
    ship.quaternion.setFromUnitVectors(X_AXIS, dir)
    const localUp = new THREE.Vector3(0, 1, 0).applyQuaternion(ship.quaternion)
    const worldUp = new THREE.Vector3(0, 1, 0)
    const rollAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(ship.quaternion)
    const projectedUp = worldUp.clone().sub(rollAxis.clone().multiplyScalar(worldUp.dot(rollAxis))).normalize()
    const projectedLocal = localUp.clone().sub(rollAxis.clone().multiplyScalar(localUp.dot(rollAxis))).normalize()
    if (projectedUp.lengthSq() > 0.001 && projectedLocal.lengthSq() > 0.001) {
      const roll = Math.atan2(rollAxis.dot(projectedLocal.clone().cross(projectedUp)), projectedLocal.dot(projectedUp))
      ship.rotateX(roll)
    }
  }

  const makeBase = () => {
    const group = new THREE.Group()
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.06, 12), metal(0x3d4658, 0.45, 0.55))
    pad.position.y = 0.03
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.42, 12), metal(0x8d97aa, 0.74, 0.28))
    silo.position.y = 0.26
    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 12), metal(0xc5d0e2, 0.62, 0.24))
    hatch.position.y = 0.48
    const turret = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), metal(0xd5deec, 0.68, 0.22))
    turret.position.y = 0.58
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.38, 8), metal(0x6f7c90, 0.78, 0.22))
    barrel.position.set(0.02, 0.7, 0.16)
    barrel.rotation.x = 0.85
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8, 0, Math.PI), metal(0x9aa8bc, 0.55, 0.32))
    dish.position.set(-0.2, 0.42, -0.08)
    dish.rotation.z = 0.7
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), additive(0xff6a4a, 0.95))
    glow.position.set(0.04, 0.82, 0.28)
    const lamp = new THREE.PointLight(0xff7a4a, 0.55, 1.4)
    lamp.position.set(0, 0.7, 0.1)
    group.add(pad, silo, hatch, turret, barrel, dish, glow, lamp)
    group.userData.kind = 'base'
    return group
  }

  const makeFactory = () => {
    const group = new THREE.Group()
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.05, 0.58), metal(0x3a4334, 0.28, 0.62))
    pad.position.y = 0.025
    const hall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 0.36), metal(0x6f8254, 0.32, 0.5))
    hall.position.y = 0.18
    const annex = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.22), metal(0x8a7a4a, 0.3, 0.48))
    annex.position.set(0.32, 0.14, 0.06)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.38), metal(0x4d5a3c, 0.4, 0.42))
    roof.position.y = 0.33
    const stackA = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.42, 8), metal(0x4d5564, 0.62, 0.32))
    stackA.position.set(-0.14, 0.5, -0.06)
    const stackB = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.32, 8), metal(0x5a6272, 0.62, 0.32))
    stackB.position.set(-0.02, 0.45, -0.1)
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 8), metal(0x7a8494, 0.7, 0.28))
    pipe.rotation.z = Math.PI / 2
    pipe.position.set(0.08, 0.22, 0.2)
    const windowGlow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.03), additive(0xffd27a, 0.85))
    windowGlow.position.set(0, 0.16, 0.19)
    const smoke = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x9aa3ad, transparent: true, opacity: 0.28, depthWrite: false }),
    )
    smoke.position.set(-0.14, 0.74, -0.06)
    group.add(pad, hall, annex, roof, stackA, stackB, pipe, windowGlow, smoke)
    group.userData.kind = 'factory'
    return group
  }

  const placeSurface = (bases: number, factories: number) => {
    while (surfaceRoot.children.length) {
      const child = surfaceRoot.children.pop()
      if (child) disposeObject3D(child)
    }
    sites.length = 0
    const baseCount = Math.max(0, Math.min(8, bases))
    const factoryCount = factories <= 0 ? 0 : Math.max(1, Math.min(8, Math.ceil(factories / 4)))
    for (let i = 0; i < baseCount; i += 1) {
      const mesh = makeBase()
      const lon = -0.52 + (i % 4) * 0.34
      const lat = 0.98 + Math.floor(i / 4) * 0.12
      standOnSurface(mesh, surfacePoint(lon, lat))
      mesh.scale.setScalar(1.28)
      surfaceRoot.add(mesh)
      sites.push({ mesh, kind: 'base', alive: true })
    }
    for (let i = 0; i < factoryCount; i += 1) {
      const mesh = makeFactory()
      const lon = -0.62 + (i % 4) * 0.4
      const lat = 0.74 + Math.floor(i / 4) * 0.12
      standOnSurface(mesh, surfacePoint(lon, lat))
      mesh.scale.setScalar(1.32)
      surfaceRoot.add(mesh)
      sites.push({ mesh, kind: 'factory', alive: true })
    }
  }

  const clearFx = () => {
    for (const flight of flights) {
      const contrail = flight.mesh.userData.contrail as THREE.Object3D | undefined
      if (contrail) {
        fxRoot.remove(contrail)
        disposeObject3D(contrail)
      }
      fxRoot.remove(flight.mesh)
      disposeObject3D(flight.mesh)
    }
    flights.length = 0
    for (const impact of impacts) {
      fxRoot.remove(impact.mesh)
      disposeObject3D(impact.mesh)
    }
    impacts.length = 0
  }

  const makeSurfaceImpact = (at: THREE.Vector3, weaponId: string | undefined) => {
    const group = new THREE.Group()
    const up = radialUp(at)
    group.position.copy(at)
    group.quaternion.setFromUnitVectors(Y_AXIS, up)
    const color = bombColor(weaponId)
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 12), additive(0xffffff, 0.75))
    const fire = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), additive(color, 0.58))
    const shock = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 8, 28), additive(color, 0.8))
    shock.rotation.x = Math.PI / 2
    const crater = new THREE.Mesh(
      new THREE.CircleGeometry(0.26, 18),
      new THREE.MeshBasicMaterial({ color: 0x1a120c, transparent: true, opacity: 0.72, depthWrite: false }),
    )
    crater.rotation.x = -Math.PI / 2
    crater.position.y = 0.02
    const smoke = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x5a5148, transparent: true, opacity: 0.55, depthWrite: false }),
    )
    smoke.position.y = 0.22
    const plume = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.16, 0.55, 8),
      new THREE.MeshBasicMaterial({ color: 0x6a5e52, transparent: true, opacity: 0.42, depthWrite: false }),
    )
    plume.position.y = 0.38
    group.add(flash, fire, shock, crater, smoke, plume)
    if (weaponId === 'bio' || weaponId === 'spores' || weaponId === 'virus' || weaponId === 'terminator') {
      group.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), additive(0x6dff6a, 0.38)))
    }
    return group
  }

  const makeHullBurst = (at: THREE.Vector3, shield: boolean) => {
    const group = new THREE.Group()
    group.position.copy(at)
    if (shield) {
      group.add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), additive(0x66ccff, 0.38)))
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 8, 24), additive(0x9fe8ff, 0.8))
      ring.rotation.x = Math.PI / 2
      group.add(ring)
      return group
    }
    group.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), additive(0xffffff, 0.9)))
    group.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), additive(0xff8a3a, 0.72)))
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.028, 8, 24), additive(0xffc14a, 0.8))
    ring.rotation.x = Math.PI / 2
    group.add(ring)
    return group
  }

  const addImpact = (mesh: THREE.Group, now: number, life: number) => {
    fxRoot.add(mesh)
    impacts.push({ mesh, born: now, life })
  }

  const darkenSite = (site: SurfaceSite) => {
    if (!site.alive) return
    site.alive = false
    site.mesh.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      const mat = mesh.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial | undefined
      if (!mat) return
      if ('color' in mat) mat.color = new THREE.Color(0x2a241c)
      if ('emissive' in mat) (mat as THREE.MeshStandardMaterial).emissive = new THREE.Color(0x1a0c08)
      if ('opacity' in mat && mat.transparent) mat.opacity = Math.min(mat.opacity, 0.7)
    })
    const plume = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.18, 0.62, 8),
      new THREE.MeshBasicMaterial({ color: 0x3d342c, transparent: true, opacity: 0.62, depthWrite: false }),
    )
    plume.position.y = 0.42
    site.mesh.add(plume)
    const ember = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), additive(0xff6a2a, 0.55))
    ember.position.y = 0.18
    site.mesh.add(ember)
  }

  const makeBombardBeam = (from: THREE.Vector3, to: THREE.Vector3, weaponId: string) => {
    const group = new THREE.Group()
    const dir = to.clone().sub(from)
    const len = Math.max(0.08, dir.length())
    const mid = from.clone().add(to).multiplyScalar(0.5)
    const color = beamColor(weaponId)
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 8), additive(0xffffff, 0.8))
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, len, 8), additive(color, 0.42))
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), additive(color, 0.7))
    muzzle.position.y = len * 0.5
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), additive(color, 0.65))
    hit.position.y = -len * 0.5
    group.add(core, glow, muzzle, hit)
    group.position.copy(mid)
    group.quaternion.setFromUnitVectors(Y_AXIS, dir.clone().normalize())
    return group
  }

  const makeFallingBomb = (weaponId: string) => {
    const mesh = makeBombMesh(weaponId)
    mesh.traverse((obj) => {
      if ((obj as THREE.Light).isLight) obj.visible = false
    })
    mesh.scale.setScalar(2.35)
    const color = bombColor(weaponId)
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), additive(color, 0.42))
    mesh.add(halo)
    const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.07, 0.48, 8), additive(color, 0.38))
    trail.rotation.z = Math.PI / 2
    trail.position.x = -0.34
    mesh.add(trail)
    return mesh
  }

  const makeDefenseMissile = () => {
    const mesh = makeMissileMesh('nuclear-missile', false)
    mesh.scale.setScalar(2.35)
    const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.07, 1.05, 8), additive(0x9fe8ff, 0.9))
    trail.rotation.z = Math.PI / 2
    trail.position.x = -0.64
    mesh.add(trail)
    const plume = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), additive(0xffffff, 0.95))
    plume.position.x = -0.24
    mesh.add(plume)
    return mesh
  }

  const startSequence = (now: number) => {
    clearFx()
    sequenceStarted = now
    const ships = shipRoot.children.filter((ship) => ship.visible)
    const liveBases = sites.filter((site) => site.kind === 'base' && site.alive)
    const liveFactories = sites.filter((site) => site.kind === 'factory' && site.alive)
    const strikeTargets = [...liveBases, ...liveFactories]
    const salvo = payloads.length ? payloads : ['nuclear-bomb']
    const shots = Math.max(salvo.length, Math.min(6, strikeTargets.length || 3))
    for (let index = 0; index < shots; index += 1) {
      const weaponId = salvo[index % salvo.length]!
      const ship = ships[index % Math.max(1, ships.length)]
      const target = strikeTargets[index % Math.max(1, strikeTargets.length)]
      const from = ship ? ship.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3((index - 2) * 0.8, 1.7, 2.4)
      const to = target ? target.mesh.position.clone() : surfacePoint((index - 2) * 0.28, 0.42)
      if (isBeamWeapon(weaponId)) {
        const bolt = makeBombardBeam(from, to, weaponId)
        fxRoot.add(bolt)
        flights.push({
          mesh: bolt,
          from,
          to,
          born: now + 0.28 + index * 0.16,
          life: 0.85,
          kind: 'beam',
          weaponId,
          targetSite: target,
        })
      } else {
        const mesh = weaponId.includes('missile') || weaponId.includes('torpedo') ? makeDefenseMissile() : makeFallingBomb(weaponId)
        mesh.position.copy(from)
        fxRoot.add(mesh)
        flights.push({
          mesh,
          from,
          to,
          born: now + 0.55 + index * 0.2,
          life: 1.85,
          kind: 'bomb',
          weaponId,
          targetSite: target,
        })
      }
    }
    shipDestroyed = false
    if (liveBases.length > 0 && ships.length > 0) {
      liveBases.forEach((base, index) => {
        const ship = ships[index % ships.length]!
        const from = base.mesh.position.clone().add(radialUp(base.mesh.position).multiplyScalar(0.85))
        const to = ship.getWorldPosition(new THREE.Vector3())
        const mesh = makeDefenseMissile()
        const plume = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.08, 1, 8),
          additive(0x9fe8ff, 0.85),
        )
        mesh.userData.contrail = plume
        mesh.position.copy(from)
        fxRoot.add(mesh)
        fxRoot.add(plume)
        flights.push({
          mesh,
          from,
          to,
          born: now + 0.18 + index * 0.14,
          life: 2.15,
          kind: 'defense',
          weaponId: 'nuclear-missile',
          targetShip: ship,
        })
      })
    }
  }

  const applyAftermath = () => {
    const baseSites = sites.filter((site) => site.kind === 'base')
    const keepBases = Math.max(0, Math.min(baseSites.length, basesAfter))
    baseSites.forEach((site, index) => {
      if (index >= keepBases) darkenSite(site)
    })
    const factorySites = sites.filter((site) => site.kind === 'factory')
    const lost = Math.max(0, factoriesBefore - factoriesAfter)
    const darkenCount =
      lost <= 0 || factorySites.length === 0
        ? 0
        : Math.max(1, Math.round((factorySites.length * lost) / Math.max(1, factoriesBefore)))
    factorySites.forEach((site, index) => {
      if (index >= factorySites.length - darkenCount) darkenSite(site)
    })
  }

  const tick = () => {
    if (!alive) return
    frame = requestAnimationFrame(tick)
    if (contextLost) return
    const dt = clock.getDelta()
    const now = clock.elapsedTime
    if (planetMesh) {
      const clouds = planetMesh.userData.clouds as THREE.Mesh | undefined
      if (clouds) clouds.rotation.y += dt * 0.08
    }
    for (const ship of shipRoot.children) {
      if (typeof ship.userData.destroyAt === 'number' && now >= ship.userData.destroyAt) {
        addImpact(makeHullBurst(ship.getWorldPosition(new THREE.Vector3()), false), now, 0.85)
        ship.visible = false
        ship.userData.destroyAt = undefined
      }
      if (ship.visible) aimShipAtPlanet(ship)
    }
    for (const flight of flights) {
      const age = now - flight.born
      const contrail = flight.mesh.userData.contrail as THREE.Mesh | undefined
      if (age < 0) {
        flight.mesh.visible = false
        if (contrail) contrail.visible = false
        continue
      }
      flight.mesh.visible = true
      if (contrail) contrail.visible = true
      const u = Math.min(1, age / flight.life)
      if (flight.kind === 'beam') {
        flight.mesh.traverse((child) => {
          const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined
          if (mat && 'opacity' in mat) mat.opacity = 0.92 * (1 - u * 0.25)
        })
      } else {
        const dest = flight.targetShip ? flight.targetShip.getWorldPosition(new THREE.Vector3()) : flight.to
        const arc = flight.kind === 'bomb' ? Math.sin(u * Math.PI) * 0.35 : Math.sin(u * Math.PI) * 0.55
        flight.mesh.position.lerpVectors(flight.from, dest, u)
        flight.mesh.position.add(radialUp(flight.to).multiplyScalar(arc))
        flight.mesh.lookAt(dest)
        flight.mesh.rotateY(Math.PI / 2)
        if (contrail) {
          const mid = flight.from.clone().add(flight.mesh.position).multiplyScalar(0.5)
          const span = flight.mesh.position.clone().sub(flight.from)
          const len = Math.max(0.12, span.length())
          contrail.position.copy(mid)
          contrail.scale.set(1, len, 1)
          contrail.quaternion.setFromUnitVectors(Y_AXIS, span.normalize())
        }
      }
      if (u >= 1 && !flight.mesh.userData.done) {
        flight.mesh.userData.done = true
        flight.mesh.visible = false
        if (contrail) contrail.visible = false
        if (flight.kind === 'defense' && flight.targetShip) {
          addImpact(makeHullBurst(flight.targetShip.getWorldPosition(new THREE.Vector3()), true), now, 0.55)
          const living = shipRoot.children.filter((ship) => ship.visible)
          const victim = living.find((ship) => ship.position.x > 0.4) ?? living[living.length - 1]
          if (!shipDestroyed && living.length > 1 && victim && victim.userData.destroyAt === undefined) {
            addImpact(makeHullBurst(victim.getWorldPosition(new THREE.Vector3()), false), now, 0.7)
            victim.userData.destroyAt = now + 0.28
            shipDestroyed = true
          } else {
            addImpact(makeHullBurst(flight.targetShip.getWorldPosition(new THREE.Vector3()), false), now + 0.12, 0.5)
          }
        } else {
          addImpact(makeSurfaceImpact(flight.to, flight.weaponId), now, 1.35)
          if (flight.targetSite) darkenSite(flight.targetSite)
        }
      }
    }
    if (bombing && basesBefore > 0 && sequenceStarted > 0 && now - sequenceStarted > 1.95) {
      const victim = shipRoot.children.find((ship) => ship.visible && ship.position.x > 0.4)
      if (!shipDestroyed && victim && victim.userData.destroyAt === undefined && !victim.userData.destroyedOnce) {
        addImpact(makeHullBurst(victim.getWorldPosition(new THREE.Vector3()), false), now, 0.75)
        victim.userData.destroyAt = now + 0.22
        victim.userData.destroyedOnce = true
        shipDestroyed = true
      }
    }
    if (bombing && sequenceStarted > 0 && now - sequenceStarted > 3.15) applyAftermath()
    if (bombing && sequenceStarted > 0 && now - sequenceStarted > 5.4) {
      for (const ship of shipRoot.children) {
        ship.visible = true
        ship.userData.destroyAt = undefined
        ship.userData.destroyedOnce = false
      }
      startSequence(now)
    }
    for (let i = impacts.length - 1; i >= 0; i -= 1) {
      const impact = impacts[i]!
      const u = Math.min(1, (now - impact.born) / impact.life)
      if (now < impact.born) {
        impact.mesh.visible = false
        continue
      }
      impact.mesh.visible = true
      impact.mesh.scale.setScalar(1 + u * 1.15)
      impact.mesh.traverse((child) => {
        const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined
        if (!mat || !('opacity' in mat)) return
        if (mat.userData.baseOpacity === undefined) mat.userData.baseOpacity = mat.opacity
        mat.opacity = Math.max(0, (mat.userData.baseOpacity as number) * (1 - u))
      })
      if (u >= 1) {
        fxRoot.remove(impact.mesh)
        disposeObject3D(impact.mesh)
        impacts.splice(i, 1)
      }
    }
    renderer.render(scene, camera)
  }

  fitCamera()
  resize()
  tick()

  return {
    setScene({
      biome,
      ships,
      payloads: nextPayloads,
      bombing: nextBombing,
      bases,
      factories,
      basesAfter: nextBasesAfter,
      factoriesAfter: nextFactoriesAfter,
    }) {
      payloads = nextPayloads.length ? nextPayloads : ['nuclear-bomb']
      basesBefore = bases
      factoriesBefore = factories
      basesAfter = nextBasesAfter
      factoriesAfter = nextFactoriesAfter
      const id = ++token
      while (planetRoot.children.length) {
        const child = planetRoot.children.pop()
        if (child) disposeObject3D(child)
      }
      planetMesh = null
      void loadPlanetMesh({ biome, radius: planetRadius, colonized: true }).then((mesh) => {
        if (!alive || id !== token) {
          disposeObject3D(mesh)
          return
        }
        mesh.position.copy(planetCenter)
        mesh.userData.aaa = false
        planetMesh = mesh
        planetRoot.add(mesh)
      })
      placeSurface(bases, factories)
      while (shipRoot.children.length) {
        const child = shipRoot.children.pop()
        if (child) disposeObject3D(child)
      }
      const specs = ships.slice(0, 3)
      let loaded = 0
      specs.forEach((spec, index) => {
        const hull = (spec.hull === 'base' ? 'small' : spec.hull) as HullId
        void loadRaceFlagshipMesh(spec.raceId, hull, spec.color).then((mesh) => {
          if (!alive || id !== token) {
            disposeObject3D(mesh)
            return
          }
          stripFactionRings(mesh)
          brightenShipMaterials(mesh, 0.78)
          mesh.scale.multiplyScalar(hull === 'large' || hull === 'huge' ? 1.72 : 1.48)
          const spread = specs.length === 1 ? 0 : 2.35
          mesh.position.set((index - (specs.length - 1) / 2) * spread, 1.58, 2.48)
          mesh.userData.staticShip = true
          aimShipAtPlanet(mesh)
          shipRoot.add(mesh)
          loaded += 1
          if (nextBombing && loaded === specs.length) {
            bombing = true
            startSequence(clock.elapsedTime)
          }
        })
      })
      if (!nextBombing) {
        bombing = false
        sequenceStarted = 0
        clearFx()
      } else if (specs.length === 0) {
        bombing = true
        startSequence(clock.elapsedTime)
      }
    },
    resize,
    dispose() {
      alive = false
      cancelAnimationFrame(frame)
      unbindContext()
      disposeScene(scene)
      renderer.dispose()
    },
  }
}
