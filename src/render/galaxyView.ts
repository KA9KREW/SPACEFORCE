import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { ENVIRONMENT_DEFS, HULL_DEFS, STAR_COLOR_HEX } from '../data'
import {
  canReach,
  colonyAt,
  empireById,
  fleetsAt,
  playerEmpire,
  shipCount,
  starById,
} from '../sim'
import type { GameState } from '../sim'
import { loadHullMesh, loadPlanetMesh } from './assets'
import { applyPbrLighting } from './lighting'
import type { StarLabel } from './labels'
import { createNebula, tickNebula } from './nebula'
import { clearAndDispose, disposeScene } from './dispose'
import { bindWebGlRecovery, createPostStack, createRenderer, rendererPixelRatio, type PostStack } from './postfx'
import { createStarfield, parallaxStarfield, tickStarfield } from './starfield'
import { tickAaaPlanet } from './planetMesh'

export type GalaxyHit = { starId: string | null; fleetId: string | null }

export type GalaxyViewHandle = {
  setState: (state: GameState | null, menuMode: boolean) => void
  setPreview: (fromStarId: string | null, destStarId: string | null, inRange: boolean) => void
  focusStar: (starId: string) => void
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
  return new THREE.Vector3(star.x - width / 2, star.z * 0.35, star.y - height / 2)
}

export function createGalaxyView(
  canvas: HTMLCanvasElement,
  onHover: (starId: string | null) => void,
  onClick: (hit: GalaxyHit) => void,
  onLabels: (labels: StarLabel[]) => void,
): GalaxyViewHandle {
  const renderer = createRenderer(canvas)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x03060f)
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 600)
  camera.position.set(0, 42, 28)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.maxPolarAngle = Math.PI * 0.46
  controls.minDistance = 12
  controls.maxDistance = 90
  controls.target.set(0, 0, 0)

  const nebula = createNebula()
  const starfield = createStarfield()
  scene.add(nebula, starfield)
  applyPbrLighting(scene, renderer, 1.12)

  const galaxyRoot = new THREE.Group()
  scene.add(galaxyRoot)
  const starNodes: StarNode[] = []
  const fleetRoot = new THREE.Group()
  const lineRoot = new THREE.Group()
  galaxyRoot.add(fleetRoot, lineRoot)

  let post: PostStack | null = null
  let state: GameState | null = null
  let menuMode = true
  let raf = 0
  let contextLost = false
  let token = 0
  let preview: { from: string | null; dest: string | null; inRange: boolean } = { from: null, dest: null, inRange: true }
  const fleetPicks: THREE.Object3D[] = []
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
    post?.setSize(w, h)
  }

  function rebuild() {
    token += 1
    const current = token
    clearAndDispose(galaxyRoot)
    galaxyRoot.add(fleetRoot, lineRoot)
    clearAndDispose(fleetRoot)
    clearAndDispose(lineRoot)
    starNodes.length = 0
    fleetPicks.length = 0
    if (!state) return
    const player = playerEmpire(state)
    for (const star of state.stars) {
      const group = new THREE.Group()
      const pos = starPos(star, state.width, state.height)
      group.position.copy(pos)
      const explored = player.explored.includes(star.id) || menuMode
      const colony = colonyAt(state, star.id)
      const color = STAR_COLOR_HEX[star.color]
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(explored ? 0.28 : 0.2, 12, 12),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: explored ? 0.95 : 0.45 }),
      )
      group.add(glow)
      const pick = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 8), new THREE.MeshBasicMaterial({ visible: false }))
      pick.userData.starId = star.id
      group.add(pick)
      if (colony) {
        const banner = new THREE.Mesh(
          new THREE.ConeGeometry(0.16, 0.42, 6),
          new THREE.MeshBasicMaterial({ color: empireById(state, colony.ownerId)?.color ?? '#fff' }),
        )
        banner.position.set(0, 0.7, 0)
        group.add(banner)
      }
      galaxyRoot.add(group)
      const node: StarNode = { id: star.id, group, pick, planet: null }
      starNodes.push(node)
      if (explored && star.planet) {
        const biome = star.planet.environment
        void loadPlanetMesh({
          biome,
          radius: colony ? 0.62 : 0.42,
          seed: star.x * 13 + star.y * 7,
          colonized: Boolean(colony),
        }).then((mesh) => {
          if (token !== current) return
          mesh.position.set(0.0, 0.05, 0)
          group.add(mesh)
          node.planet = mesh
        })
      }
    }
    rebuildFleets()
    rebuildLines()
  }

  function rebuildFleets() {
    clearAndDispose(fleetRoot)
    fleetPicks.length = 0
    if (!state) return
    const current = token
    for (const fleet of state.fleets) {
      if (shipCount(fleet) <= 0) continue
      const empire = empireById(state, fleet.ownerId)
      if (!empire) continue
      if (!empire.isPlayer && fleet.starId && !playerEmpire(state).explored.includes(fleet.starId) && !menuMode) continue
      const group = new THREE.Group()
      const star = fleet.starId ? starById(state, fleet.starId) : null
      if (star) {
        const pos = starPos(star, state.width, state.height)
        group.position.set(pos.x + 1.15, pos.y + 0.15, pos.z)
      } else {
        group.position.set(fleet.x - state.width / 2, 0.2, fleet.y - state.height / 2)
      }
      const marker = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.22),
        new THREE.MeshBasicMaterial({ color: empire.color }),
      )
      marker.userData.fleetId = fleet.id
      marker.userData.starId = fleet.starId
      group.add(marker)
      fleetPicks.push(marker)
      const hull = (Object.entries(fleet.ships).find(([, n]) => n > 0)?.[0] ?? 'scout') as string
      const design = empire.designs.find((item) => item.id === hull)
      const hullId = design?.hull ?? 'small'
      void loadHullMesh(hullId, empire.color).then((mesh) => {
        if (token !== current) return
        mesh.scale.multiplyScalar(0.55)
        group.add(mesh)
      })
      fleetRoot.add(group)
      group.userData.fleet = fleet
    }
  }

  function rebuildLines() {
    clearAndDispose(lineRoot)
    if (!state) return
    const addLine = (from: THREE.Vector3, to: THREE.Vector3, color: number) => {
      const geo = new THREE.BufferGeometry().setFromPoints([from, to])
      const mat = new THREE.LineDashedMaterial({ color, dashSize: 0.45, gapSize: 0.22, transparent: true, opacity: 0.9 })
      const line = new THREE.Line(geo, mat)
      line.computeLineDistances()
      line.userData.pulse = true
      lineRoot.add(line)
    }
    for (const fleet of state.fleets) {
      if (!fleet.destStarId || !fleet.fromStarId) continue
      const from = starById(state, fleet.fromStarId)
      const dest = starById(state, fleet.destStarId)
      if (!from || !dest) continue
      addLine(starPos(from, state.width, state.height), starPos(dest, state.width, state.height), 0x3dff7a)
    }
    if (preview.from && preview.dest) {
      const from = starById(state, preview.from)
      const dest = starById(state, preview.dest)
      if (from && dest) {
        addLine(starPos(from, state.width, state.height), starPos(dest, state.width, state.height), preview.inRange ? 0x3dff7a : 0xff3b3b)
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
        name: explored ? star.name : '',
        x: (proj.x * 0.5 + 0.5) * w,
        y: (-proj.y * 0.5 + 0.5) * h,
        color: colonyAt(state!, star.id) ? empireById(state!, colonyAt(state!, star.id)!.ownerId)?.color ?? '#fff' : '#d7e6ff',
        visible: proj.z < 1 && explored,
      }
    })
    onLabels(labels)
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
    }
    for (const child of fleetRoot.children) {
      const fleet = child.userData.fleet as { x: number; y: number; starId: string | null } | undefined
      if (fleet && state && !fleet.starId) {
        child.position.set(fleet.x - state.width / 2, 0.25, fleet.y - state.height / 2)
      }
      child.rotation.y += dt * 0.4
    }
    const pulse = 0.55 + 0.45 * Math.sin(t * 6)
    for (const line of lineRoot.children) {
      const mat = (line as THREE.Line).material as THREE.LineDashedMaterial
      mat.opacity = pulse
    }
    emitLabels()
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
      const changed =
        !state ||
        !next ||
        state.turn !== next.turn ||
        state.stars.length !== next.stars.length ||
        state.fleets.length !== next.fleets.length ||
        state.colonies.length !== next.colonies.length ||
        state.selectedStarId !== next.selectedStarId
      state = next
      menuMode = menu
      if (changed) rebuild()
      else rebuildLines()
      if (next && !menu) {
        controls.maxDistance = Math.max(next.width, next.height) * 1.6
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

void ENVIRONMENT_DEFS
void HULL_DEFS
void canReach
void fleetsAt
