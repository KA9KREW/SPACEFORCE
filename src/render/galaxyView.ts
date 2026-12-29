import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { ENVIRONMENT_DEFS, HULL_DEFS, STAR_COLOR_HEX } from '../data'
import {
  canReach,
  colonyAt,
  empireById,
  flagshipHull,
  fleetDestIntel,
  fleetVisibleTo,
  fleetsAt,
  fuelRange,
  isTroopTransport,
  playerEmpire,
  scannerRange,
  shipCount,
  starById,
  troopCount,
  visibleColonyOwner,
} from '../sim'
import type { Fleet, GameState } from '../sim'
import { brightenShipMaterials, loadGuardianMesh, loadPlanetMesh, loadRaceFlagshipMesh, loadTroopTransportMesh, proceduralShip, proceduralTransport, tintShipFaction } from './assets'
import { applyPbrLighting } from './lighting'
import type { StarLabel, TransportBadge } from './labels'
import { createNebula, tickNebula } from './nebula'
import { clearAndDispose, disposeScene } from './dispose'
import { bindWebGlRecovery, createPostStack, createRenderer, rendererPixelRatio, type PostStack } from './postfx'
import { clampGalaxyDistance, finiteOr, GALAXY_DEFAULT_CAMERA, GALAXY_MAX_DISTANCE, GALAXY_MIN_DISTANCE } from './viewZoom'
import { createStarfield, parallaxStarfield, tickStarfield } from './starfield'
import { tickAaaPlanet } from './planetMesh'
import {
  GALAXY_FLEET_OFFSET,
  GALAXY_FLEET_PICK_RADIUS,
  GALAXY_PICK_RADIUS,
  GALAXY_PLANET_OFFSET,
  GALAXY_PLANET_RADIUS,
  GALAXY_PLANET_RADIUS_COLONY,
  GALAXY_SHIP_SCALE,
  GALAXY_STAR_CORE,
  GALAXY_STAR_CORE_DIM,
  GALAXY_STAR_CORONA,
  GALAXY_STAR_CORONA_DIM,
  GALAXY_TRANSPORT_SCALE,
  galaxyDefaultCamera,
  galaxyMaxDistance,
  galaxyWorldHalfExtent,
  gameToWorld,
  parsecsToWorld,
} from './galaxySpace'

export type GalaxyHit = { starId: string | null; fleetId: string | null }

function colonyLabelName(
  state: GameState,
  player: ReturnType<typeof playerEmpire>,
  star: { id: string; name: string },
  menuMode: boolean,
): string {
  const ownerId = menuMode ? colonyAt(state, star.id)?.ownerId : visibleColonyOwner(state, player, star.id)
  if (!ownerId) return star.name
  return colonyAt(state, star.id)?.name ?? star.name
}

export type GalaxyViewHandle = {
  setState: (state: GameState | null, menuMode: boolean) => void
  setPreview: (fromStarId: string | null, destStarId: string | null, inRange: boolean) => void
  focusStar: (starId: string) => void
  zoomBy: (direction: number) => void
  resize: () => void
  dispose: () => void
}

type StarNode = {
  id: string
  group: THREE.Group
  pick: THREE.Mesh
  planet: THREE.Group | null
}

function starPos(star: { x: number; y: number; z: number }, width: number, height: number): THREE.Vector3 {
  const world = gameToWorld(star, width, height)
  return new THREE.Vector3(world.x, world.y, world.z)
}

export function createGalaxyView(
  canvas: HTMLCanvasElement,
  onHover: (starId: string | null) => void,
  onClick: (hit: GalaxyHit) => void,
  onLabels: (labels: StarLabel[]) => void,
  onBadges: (badges: TransportBadge[]) => void = () => undefined,
): GalaxyViewHandle {
  const renderer = createRenderer(canvas)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x03060f)
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 1800)
  camera.position.set(GALAXY_DEFAULT_CAMERA.x, GALAXY_DEFAULT_CAMERA.y, GALAXY_DEFAULT_CAMERA.z)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.maxPolarAngle = Math.PI * 0.46
  controls.minDistance = GALAXY_MIN_DISTANCE
  controls.maxDistance = GALAXY_MAX_DISTANCE
  controls.target.set(0, 0, 0)

  const resetGalaxyCamera = () => {
    camera.position.set(GALAXY_DEFAULT_CAMERA.x, GALAXY_DEFAULT_CAMERA.y, GALAXY_DEFAULT_CAMERA.z)
    controls.target.set(0, 0, 0)
    camera.near = 0.1
    camera.far = 1800
    camera.updateProjectionMatrix()
    controls.update()
  }

  const validateGalaxyCamera = () => {
    const values = [camera.position.x, camera.position.y, camera.position.z, controls.target.x, controls.target.y, controls.target.z, camera.near, camera.far, camera.aspect]
    if (values.some((value) => !Number.isFinite(value))) {
      resetGalaxyCamera()
      return
    }
    const offset = camera.position.clone().sub(controls.target)
    const dist = clampGalaxyDistance(offset.length())
    if (offset.lengthSq() < 1e-8) {
      resetGalaxyCamera()
      return
    }
    camera.position.copy(controls.target).add(offset.normalize().multiplyScalar(dist))
    camera.near = finiteOr(camera.near, 0.1)
    camera.far = Math.max(camera.near + 1, finiteOr(camera.far, 1800))
    if (state) {
      const half = galaxyWorldHalfExtent(state.width, state.height)
      const pad = parsecsToWorld(4)
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -half.x - pad, half.x + pad)
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -half.z - pad, half.z + pad)
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, -4, 8)
    }
  }

  const nebula = createNebula()
  const starfield = createStarfield()
  scene.add(nebula, starfield)
  const lights = applyPbrLighting(scene, renderer, 1.06)
  lights.hemi.intensity = 0.68
  lights.key.intensity = 1.88
  lights.rim.intensity = 0.7
  lights.fill.intensity = 0.38
  scene.environmentIntensity = 0.84
  const galaxyFill = new THREE.AmbientLight(0xd7e8ff, 0.2)
  scene.add(galaxyFill)

  const galaxyRoot = new THREE.Group()
  scene.add(galaxyRoot)
  const starNodes: StarNode[] = []
  const fleetRoot = new THREE.Group()
  const lineRoot = new THREE.Group()
  const rangeRoot = new THREE.Group()
  galaxyRoot.add(fleetRoot, lineRoot, rangeRoot)

  let post: PostStack | null = null
  let state: GameState | null = null
  let menuMode = true
  let raf = 0
  let contextLost = false
  let token = 0
  let preview: { from: string | null; dest: string | null; inRange: boolean } = { from: null, dest: null, inRange: true }
  const fleetPicks: THREE.Object3D[] = []
  const lastFleetPos = new Map<string, THREE.Vector3>()
  let arrivalShip: THREE.Group | null = null
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  const clock = new THREE.Clock()
  const proj = new THREE.Vector3()

  const unbindContext = bindWebGlRecovery(
    canvas,
    () => {
      contextLost = true
    },
    () => {
      contextLost = false
      renderer.setPixelRatio(rendererPixelRatio())
      resize()
    },
  )

  function resize() {
    const w = canvas.clientWidth || 800
    const h = canvas.clientHeight || 600
    renderer.setPixelRatio(rendererPixelRatio())
    renderer.setSize(w, h, false)
    camera.aspect = w / Math.max(1, h)
    camera.updateProjectionMatrix()
    validateGalaxyCamera()
    post?.setSize(w, h)
  }

  function rebuild() {
    token += 1
    const current = token
    for (const child of [...galaxyRoot.children]) {
      if (child === fleetRoot || child === lineRoot || child === rangeRoot) galaxyRoot.remove(child)
    }
    clearAndDispose(galaxyRoot)
    galaxyRoot.add(fleetRoot, lineRoot, rangeRoot)
    clearAndDispose(fleetRoot)
    clearAndDispose(lineRoot)
    clearAndDispose(rangeRoot)
    starNodes.length = 0
    fleetPicks.length = 0
    if (!state) return
    const player = playerEmpire(state)
    for (const star of state.stars) {
      const group = new THREE.Group()
      const pos = starPos(star, state.width, state.height)
      group.position.copy(pos)
      const explored = player.explored.includes(star.id) || menuMode
      const ownerId = menuMode ? colonyAt(state, star.id)?.ownerId ?? null : visibleColonyOwner(state, player, star.id)
      const color = STAR_COLOR_HEX[star.color]
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(explored ? GALAXY_STAR_CORE : GALAXY_STAR_CORE_DIM, 16, 16),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: explored ? 0.95 : 0.45 }),
      )
      group.add(glow)
      const corona = new THREE.Mesh(
        new THREE.SphereGeometry(explored ? GALAXY_STAR_CORONA : GALAXY_STAR_CORONA_DIM, 16, 16),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: explored ? 0.22 : 0.1, depthWrite: false }),
      )
      corona.userData.corona = true
      group.add(corona)
      if (state.selectedStarId === star.id) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.38, 0.04, 8, 28),
          new THREE.MeshBasicMaterial({ color: 0xf4c56a, transparent: true, opacity: 0.9 }),
        )
        ring.rotation.x = Math.PI / 2
        ring.userData.selected = true
        group.add(ring)
      }
      const pick = new THREE.Mesh(new THREE.SphereGeometry(GALAXY_PICK_RADIUS, 8, 8), new THREE.MeshBasicMaterial({ visible: false }))
      pick.userData.starId = star.id
      group.add(pick)
      if (ownerId) {
        const banner = new THREE.Mesh(
          new THREE.ConeGeometry(0.16, 0.42, 6),
          new THREE.MeshBasicMaterial({ color: empireById(state, ownerId)?.color ?? '#fff' }),
        )
        banner.position.set(0, 1.15, 0)
        group.add(banner)
      }
      galaxyRoot.add(group)
      const node: StarNode = { id: star.id, group, pick, planet: null }
      starNodes.push(node)
      if (explored && star.planet) {
        const biome = star.planet.environment
        void loadPlanetMesh({
          biome,
          radius: ownerId ? GALAXY_PLANET_RADIUS_COLONY : GALAXY_PLANET_RADIUS,
          seed: star.x * 13 + star.y * 7,
          colonized: Boolean(ownerId),
        }).then((mesh) => {
          if (token !== current) return
          mesh.position.set(GALAXY_PLANET_OFFSET.x, GALAXY_PLANET_OFFSET.y, GALAXY_PLANET_OFFSET.z)
          group.add(mesh)
          node.planet = mesh
        })
      }
    }
    rebuildFleets()
    rebuildLines()
    rebuildRings()
  }

  function rebuildRings() {
    clearAndDispose(rangeRoot)
    if (!state || menuMode) return
    const player = playerEmpire(state)
    const star = starById(state, state.selectedStarId)
    const colony = star ? colonyAt(state, star.id) : undefined
    if (!star || !colony || colony.ownerId !== player.id) return
    const pos = starPos(star, state.width, state.height)
    const addRing = (radius: number, color: number) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(Math.max(0.4, parsecsToWorld(radius)), 0.05, 8, 64),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45 }),
      )
      ring.rotation.x = Math.PI / 2
      ring.position.copy(pos)
      rangeRoot.add(ring)
    }
    addRing(fuelRange(player), 0x6ec8ff)
    addRing(scannerRange(player), 0xf4c56a)
  }

  function rebuildFleets() {
    for (const child of fleetRoot.children) {
      const fleet = child.userData.fleet as { id?: string } | undefined
      if (fleet?.id) lastFleetPos.set(fleet.id, child.position.clone())
    }
    clearAndDispose(fleetRoot)
    fleetPicks.length = 0
    if (arrivalShip) {
      galaxyRoot.remove(arrivalShip)
      arrivalShip = null
    }
    if (!state) return
    const current = token
    const viewer = playerEmpire(state)
    for (const fleet of state.fleets) {
      if (shipCount(fleet) <= 0) continue
      const empire = empireById(state, fleet.ownerId)
      if (!empire) continue
      if (!menuMode && !fleetVisibleTo(state, viewer, fleet)) continue
      const group = new THREE.Group()
      const star = fleet.starId ? starById(state, fleet.starId) : null
      if (star) {
        const pos = starPos(star, state.width, state.height)
        group.position.set(pos.x + GALAXY_FLEET_OFFSET.x, pos.y + GALAXY_FLEET_OFFSET.y, pos.z + GALAXY_FLEET_OFFSET.z)
      } else {
        group.position.copy(fleetCoursePoint(state, fleet))
      }
      const transport = isTroopTransport(fleet)
      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(GALAXY_FLEET_PICK_RADIUS, 8, 8),
        new THREE.MeshBasicMaterial({ visible: false }),
      )
      marker.userData.fleetId = fleet.id
      marker.userData.starId = fleet.starId
      group.add(marker)
      fleetPicks.push(marker)
      if (transport) {
        const fallback = proceduralTransport(empire.color, 0.28)
        fallback.userData.flagship = true
        group.add(fallback)
        void loadTroopTransportMesh(empire.color).then((mesh) => {
          if (token !== current) return
          mesh.scale.multiplyScalar(GALAXY_TRANSPORT_SCALE)
          mesh.userData.flagship = true
          const previous = group.children.find((child) => child.userData.flagship)
          if (previous) group.remove(previous)
          group.add(mesh)
        })
      } else {
        const hull = flagshipHull(empire, fleet)
        const fallback = proceduralShip(empire.color, hull === 'huge' ? 0.46 : hull === 'large' ? 0.4 : 0.34)
        tintShipFaction(fallback, empire.color, 0.36)
        fallback.userData.flagship = true
        group.add(fallback)
        const loader = hull === 'guardian' ? loadGuardianMesh(empire.color) : loadRaceFlagshipMesh(empire.raceId, hull, empire.color)
        void loader.then((mesh) => {
          if (token !== current) return
          mesh.scale.multiplyScalar(GALAXY_SHIP_SCALE)
          if (hull === 'guardian') {
            brightenShipMaterials(mesh, 1)
            tintShipFaction(mesh, empire.color, 0.36)
          }
          mesh.userData.flagship = true
          const previous = group.children.find((child) => child.userData.flagship)
          if (previous) group.remove(previous)
          group.add(mesh)
        })
      }
      const trail = new THREE.Mesh(
        transport ? new THREE.BoxGeometry(0.1, 0.02, 0.04) : new THREE.ConeGeometry(0.05, 0.28, 8),
        new THREE.MeshBasicMaterial({ color: empire.color, transparent: true, opacity: 0.55 }),
      )
      if (!transport) trail.rotation.z = Math.PI / 2
      trail.position.set(transport ? -0.18 : -0.28, 0, 0)
      trail.userData.engineTrail = true
      group.add(trail)
      fleetRoot.add(group)
      group.userData.fleet = fleet
      group.userData.transport = transport
      group.userData.target = group.position.clone()
      const previous = lastFleetPos.get(fleet.id)
      if (previous && fleet.starId) group.position.copy(previous)
      group.userData.bank = 0
      group.userData.heading = headingForFleet(state, fleet)
      if (!fleet.starId) orientAlongCourse(group, state, fleet)
      else group.rotation.y = group.userData.heading as number
    }
    if (state.pendingColonize) {
      const star = starById(state, state.pendingColonize.starId)
      if (star) {
        const pos = starPos(star, state.width, state.height)
        arrivalShip = new THREE.Group()
        arrivalShip.position.set(pos.x, 1.35, pos.z)
        arrivalShip.userData.arrival = { baseY: 1.35, starY: 0.18 }
        galaxyRoot.add(arrivalShip)
        const current = token
        const player = playerEmpire(state)
        void loadRaceFlagshipMesh(player.raceId, 'colony', player.color).then((mesh) => {
          if (token !== current || !arrivalShip) return
          mesh.scale.multiplyScalar(0.32)
          arrivalShip.add(mesh)
        })
      }
    }
  }

  function rebuildLines() {
    clearAndDispose(lineRoot)
    if (!state) return
    const addLine = (from: THREE.Vector3, to: THREE.Vector3, color: THREE.ColorRepresentation, dashed: boolean, transport = false) => {
      const geo = new THREE.BufferGeometry().setFromPoints([from, to])
      const mat = dashed
        ? new THREE.LineDashedMaterial({
            color,
            dashSize: transport ? 0.5 : 1.4,
            gapSize: transport ? 0.9 : 0.7,
            transparent: true,
            opacity: 0.92,
          })
        : new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.88 })
      const line = new THREE.Line(geo, mat)
      if (dashed) line.computeLineDistances()
      line.userData.pulse = true
      line.userData.transport = transport
      lineRoot.add(line)
    }
    const viewer = playerEmpire(state)
    for (const fleet of state.fleets) {
      if (!fleet.destStarId || !fleet.fromStarId) continue
      if (!menuMode && !fleetVisibleTo(state, viewer, fleet) && fleet.ownerId !== viewer.id) continue
      if (!menuMode && fleet.ownerId !== viewer.id && !fleetDestIntel(state, viewer, fleet)) continue
      const from = starById(state, fleet.fromStarId)
      const dest = starById(state, fleet.destStarId)
      if (!from || !dest) continue
      const empire = empireById(state, fleet.ownerId)
      const courseColor = empire?.color ?? viewer.color
      if (isTroopTransport(fleet)) {
        addLine(
          starPos(from, state.width, state.height),
          starPos(dest, state.width, state.height),
          courseColor,
          true,
          true,
        )
      } else {
        addLine(
          starPos(from, state.width, state.height),
          starPos(dest, state.width, state.height),
          courseColor,
          false,
        )
      }
    }
    if (preview.from && preview.dest) {
      const from = starById(state, preview.from)
      const dest = starById(state, preview.dest)
      if (from && dest) {
        addLine(
          starPos(from, state.width, state.height),
          starPos(dest, state.width, state.height),
          preview.inRange ? viewer.color : 0xff3b3b,
          true,
        )
      }
    }
  }

  function pick(event: PointerEvent): GalaxyHit {
    const rect = canvas.getBoundingClientRect()
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, camera)
    const fleetHits = raycaster.intersectObjects(fleetPicks, false)
    if (fleetHits[0]) {
      return { starId: (fleetHits[0].object.userData.starId as string | null) ?? null, fleetId: fleetHits[0].object.userData.fleetId as string }
    }
    const starHits = raycaster.intersectObjects(
      starNodes.map((node) => node.pick),
      false,
    )
    if (starHits[0]) return { starId: starHits[0].object.userData.starId as string, fleetId: null }
    return { starId: null, fleetId: null }
  }

  let downX = 0
  let downY = 0
  canvas.addEventListener('pointerdown', (event) => {
    downX = event.clientX
    downY = event.clientY
  })
  canvas.addEventListener('pointerup', (event) => {
    if (Math.hypot(event.clientX - downX, event.clientY - downY) > 6) return
    onClick(pick(event))
  })
  canvas.addEventListener('pointermove', (event) => {
    onHover(pick(event).starId)
  })

  function emitLabels() {
    if (!state) {
      onLabels([])
      onBadges([])
      return
    }
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    const player = playerEmpire(state)
    const labels: StarLabel[] = starNodes.map((node) => {
      const star = starById(state!, node.id)!
      node.group.getWorldPosition(proj)
      proj.project(camera)
      const explored = player.explored.includes(star.id) || menuMode
      return {
        id: star.id,
        name: explored ? colonyLabelName(state!, player, star, menuMode) : '',
        x: (proj.x * 0.5 + 0.5) * w,
        y: (-proj.y * 0.5 + 0.5) * h,
        color: (() => {
          const ownerId = menuMode ? colonyAt(state!, star.id)?.ownerId : visibleColonyOwner(state!, player, star.id)
          return ownerId ? empireById(state!, ownerId)?.color ?? '#fff' : '#d7e6ff'
        })(),
        visible: proj.z < 1 && explored,
      }
    })
    onLabels(labels)
    const badges: TransportBadge[] = []
    for (const child of fleetRoot.children) {
      const fleet = child.userData.fleet as Fleet | undefined
      if (!fleet || !child.userData.transport) continue
      if (!menuMode && !fleetVisibleTo(state, player, fleet)) continue
      child.getWorldPosition(proj)
      proj.project(camera)
      const empire = empireById(state, fleet.ownerId)
      badges.push({
        id: fleet.id,
        text: `${troopCount(fleet)}T`,
        x: (proj.x * 0.5 + 0.5) * w,
        y: (-proj.y * 0.5 + 0.5) * h,
        color: empire?.color ?? '#d7e6ff',
        visible: proj.z < 1,
      })
    }
    onBadges(badges)
  }

  function tick() {
    raf = requestAnimationFrame(tick)
    if (contextLost) return
    const dt = clock.getDelta()
    const t = clock.elapsedTime
    controls.update()
    tickStarfield(starfield, t)
    parallaxStarfield(starfield, camera)
    tickNebula(nebula, t)
    for (const node of starNodes) {
      if (node.planet) tickAaaPlanet(node.planet, dt)
      for (const child of node.group.children) {
        if (child.userData.corona) {
          const pulse = 1 + 0.06 * Math.sin(t * 2.2 + node.group.position.x)
          child.scale.setScalar(pulse)
        }
        if (child.userData.selected) child.rotation.z += dt * 0.8
      }
    }
    for (const child of fleetRoot.children) {
      const fleet = child.userData.fleet as { x: number; y: number; starId: string | null; destStarId: string | null; fromStarId: string | null } | undefined
      const transport = Boolean(child.userData.transport)
      if (fleet && state && !fleet.starId) {
        child.userData.target = fleetCoursePoint(state, fleet)
        child.userData.heading = headingForFleet(state, fleet)
        child.position.copy(child.userData.target as THREE.Vector3)
        orientAlongCourse(child, state, fleet)
      } else if (!transport) {
        child.position.y = (child.userData.target?.y ?? child.position.y) + Math.sin(t * 1.8 + child.position.x) * 0.05
      }
      const target = child.userData.target as THREE.Vector3 | undefined
      if (target && fleet?.starId) {
        const before = child.position.clone()
        child.position.lerp(target, 1 - Math.exp(-dt * 3.2))
        if (!transport) {
          const dx = child.position.x - before.x
          child.userData.bank = THREE.MathUtils.lerp(child.userData.bank ?? 0, THREE.MathUtils.clamp(dx * 8, -0.45, 0.45), 0.12)
          child.rotation.z = child.userData.bank
        } else {
          child.rotation.z = 0
        }
      }
      if (fleet?.starId) {
        const heading = (child.userData.heading as number | undefined) ?? child.rotation.y
        child.rotation.y = transport ? heading : THREE.MathUtils.lerp(child.rotation.y, heading, 1 - Math.exp(-dt * 4.5))
      }
      const trail = child.children.find((item) => item.userData.engineTrail) as THREE.Mesh | undefined
      if (trail) {
        const mat = trail.material as THREE.MeshBasicMaterial
        mat.opacity = fleet && !fleet.starId ? 0.45 + 0.25 * Math.sin(t * 8) : 0.22
      }
    }
    if (arrivalShip) {
      const data = arrivalShip.userData.arrival as { baseY: number; starY: number }
      arrivalShip.position.y = data.starY + (data.baseY - data.starY) * (0.5 + 0.5 * Math.cos(t * 1.4))
      arrivalShip.rotation.y += dt * 0.7
    }
    if (state?.pendingColonize || state?.colonies.some((colony) => colony.justColonized)) {
      for (const node of starNodes) {
        const arriving = state.pendingColonize?.starId === node.id || state.colonies.some((colony) => colony.starId === node.id && colony.justColonized)
        if (!arriving || !node.planet) continue
        node.planet.position.y = GALAXY_PLANET_OFFSET.y + Math.sin(t * 3) * 0.04
        node.planet.rotation.y += dt * 0.4
      }
    }
    const pulse = 0.55 + 0.45 * Math.sin(t * 6)
    for (const line of lineRoot.children) {
      const mat = (line as THREE.Line).material as THREE.LineBasicMaterial | THREE.LineDashedMaterial
      mat.opacity = line.userData.transport ? 0.62 + 0.3 * Math.sin(t * 5.2) : pulse
    }
    emitLabels()
    validateGalaxyCamera()
    if (post) post.render()
    else renderer.render(scene, camera)
  }

  resize()
  try {
    post = createPostStack(renderer, scene, camera, canvas.clientWidth || 800, canvas.clientHeight || 600)
  } catch {
    post = null
  }
  tick()

  return {
    setState(next, menu) {
      const sizeChanged = Boolean(next && (!state || state.width !== next.width || state.height !== next.height))
      const changed =
        !state ||
        !next ||
        state.turn !== next.turn ||
        state.stars.length !== next.stars.length ||
        state.fleets.length !== next.fleets.length ||
        state.colonies.length !== next.colonies.length ||
        state.selectedStarId !== next.selectedStarId ||
        state.pendingColonize?.starId !== next.pendingColonize?.starId ||
        fleetSignature(state) !== fleetSignature(next) ||
        playerEmpire(state).explored.length !== playerEmpire(next).explored.length
      state = next
      menuMode = menu
      if (changed) rebuild()
      else rebuildLines()
      if (next) {
        controls.maxDistance = Math.min(GALAXY_MAX_DISTANCE, galaxyMaxDistance(next.width, next.height))
        if (sizeChanged) {
          const cam = galaxyDefaultCamera(next.width, next.height)
          camera.position.set(cam.x, cam.y, cam.z)
          controls.target.set(0, 0, 0)
          controls.update()
        }
      }
    },
    setPreview(fromStarId, destStarId, inRange) {
      preview = { from: fromStarId, dest: destStarId, inRange }
      rebuildLines()
    },
    focusStar(starId) {
      if (!state) return
      const star = starById(state, starId)
      if (!star) return
      const pos = starPos(star, state.width, state.height)
      controls.target.copy(pos)
    },
    zoomBy(direction) {
      validateGalaxyCamera()
      const offset = camera.position.clone().sub(controls.target)
      const dist = clampGalaxyDistance(offset.length())
      const next = clampGalaxyDistance(dist * (direction > 0 ? 0.86 : 1.16))
      if (offset.lengthSq() < 1e-8) {
        resetGalaxyCamera()
        return
      }
      camera.position.copy(controls.target).add(offset.normalize().multiplyScalar(next))
    },
    resize,
    dispose() {
      cancelAnimationFrame(raf)
      unbindContext()
      controls.dispose()
      post?.dispose()
      disposeScene(scene)
      renderer.dispose()
    },
  }
}

function headingForFleet(state: GameState, fleet: { x: number; y: number; starId: string | null; destStarId: string | null; fromStarId: string | null }): number {
  const dest = fleet.destStarId ? starById(state, fleet.destStarId) : null
  const from = fleet.fromStarId ? starById(state, fleet.fromStarId) : null
  const origin = from ?? { x: fleet.x, y: fleet.y }
  const target = dest ?? { x: fleet.x + 1, y: fleet.y }
  const dx = target.x - origin.x
  const dz = target.y - origin.y
  if (Math.hypot(dx, dz) < 0.001) return 0
  return Math.atan2(-dz, dx)
}

function fleetCoursePoint(state: GameState, fleet: { x: number; y: number; destStarId: string | null; fromStarId: string | null }): THREE.Vector3 {
  const from = fleet.fromStarId ? starById(state, fleet.fromStarId) : null
  const dest = fleet.destStarId ? starById(state, fleet.destStarId) : null
  if (!from || !dest) {
    const world = gameToWorld({ x: fleet.x, y: fleet.y }, state.width, state.height)
    return new THREE.Vector3(world.x, 0.2, world.z)
  }
  const fromPos = starPos(from, state.width, state.height)
  const destPos = starPos(dest, state.width, state.height)
  const dx = dest.x - from.x
  const dy = dest.y - from.y
  const len2 = dx * dx + dy * dy
  const t = len2 < 1e-6 ? 0 : THREE.MathUtils.clamp(((fleet.x - from.x) * dx + (fleet.y - from.y) * dy) / len2, 0, 1)
  return fromPos.lerp(destPos, t)
}

function orientAlongCourse(group: THREE.Object3D, state: GameState, fleet: { destStarId: string | null; fromStarId: string | null; x: number; y: number }) {
  const from = fleet.fromStarId ? starById(state, fleet.fromStarId) : null
  const dest = fleet.destStarId ? starById(state, fleet.destStarId) : null
  const dir = new THREE.Vector3(1, 0, 0)
  if (from && dest) {
    dir.copy(starPos(dest, state.width, state.height).sub(starPos(from, state.width, state.height)))
  } else {
    dir.set(1, 0, 0)
  }
  if (dir.lengthSq() < 1e-8) dir.set(1, 0, 0)
  else dir.normalize()
  group.quaternion.setFromUnitVectors(FLEET_NOSE, dir)
}

const FLEET_NOSE = new THREE.Vector3(1, 0, 0)

function fleetSignature(state: GameState): string {
  return state.fleets
    .map((fleet) => `${fleet.id}:${fleet.starId ?? ''}:${fleet.x.toFixed(2)}:${fleet.y.toFixed(2)}:${fleet.destStarId ?? ''}:${troopCount(fleet)}:${shipCount(fleet)}`)
    .join('|')
}

void ENVIRONMENT_DEFS
void HULL_DEFS
void canReach
void fleetsAt
