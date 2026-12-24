import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { SPECTRAL_COLOR, isInvaderUnitKind, isMonsterKind } from '../data'
import { fleetFuel, starById } from '../sim'
import type { GameState } from '../sim'
import { loadInvaderMesh, loadMonsterMesh, loadShipMesh, loadSupportMesh } from './assets'
import { applyPbrLighting } from './lighting'
import { tickInvader } from './invaders'
import { tickMonster } from './monsters'
import type { StarLabel } from './labels'
import { createNebula, tickNebula } from './nebula'
import { releaseAssetCache } from './assets'
import { clearAndDispose, disposeScene } from './dispose'
import { bindWebGlRecovery, createPostStack, createRenderer, rendererPixelRatio, type PostStack } from './postfx'
import { bindTapOrDrag } from './pointerTap'
import { createStarfield, parallaxStarfield, tickStarfield } from './starfield'
import { tickShip } from './ships'

export type GalaxyHit = { starId: string | null; fleetId: string | null }

export type GalaxyViewHandle = {
  setState: (state: GameState | null, menuMode: boolean) => void
  focusStar: (starId: string) => void
  resize: () => void
  dispose: () => void
}

type StarNode = {
  id: string
  group: THREE.Group
  pick: THREE.Mesh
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
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 900)
  camera.position.set(60, 78, 92)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.06
  controls.maxPolarAngle = Math.PI * 0.48
  controls.minDistance = 28
  controls.maxDistance = 180
  controls.target.set(60, 0, 36)

  const nebula = createNebula()
  const starfield = createStarfield()
  scene.add(nebula, starfield)
  applyPbrLighting(scene, renderer, 1.12)

  const galaxyRoot = new THREE.Group()
  scene.add(galaxyRoot)
  const starNodes: StarNode[] = []
  const fleetRoot = new THREE.Group()
  const lineRoot = new THREE.Group()
  const ringRoot = new THREE.Group()
  galaxyRoot.add(fleetRoot, lineRoot, ringRoot)

  let post: PostStack | null = null
  let state: GameState | null = null
  let menuMode = true
  let raf = 0
  let contextLost = false
  let fleetToken = 0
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
      size()
    },
  )

  function size() {
    const w = canvas.clientWidth || window.innerWidth
    const h = canvas.clientHeight || window.innerHeight
    renderer.setPixelRatio(rendererPixelRatio())
    renderer.setSize(w, h, false)
    camera.aspect = w / Math.max(1, h)
    camera.updateProjectionMatrix()
    if (!post) post = createPostStack(renderer, scene, camera, w, h)
    else post.setSize(w, h)
  }

  function clearGroup(group: THREE.Group) {
    clearAndDispose(group, false)
  }

  function rebuildStars(game: GameState) {
    for (const node of starNodes) galaxyRoot.remove(node.group)
    starNodes.length = 0
    for (const star of game.stars) {
      const group = new THREE.Group()
      group.position.set(star.x, star.z * 0.4, star.y)
      const color = new THREE.Color(SPECTRAL_COLOR[star.spectral])
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(star.ancientVault ? 0.86 : 0.62, 20, 16),
        new THREE.MeshBasicMaterial({ color: star.riftPortal ? 0xff4dff : star.ancientVault ? 0xf4c56a : color }),
      )
      const corona = new THREE.Mesh(
        new THREE.SphereGeometry(1.45, 16, 12),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.2 }),
      )
      const pick = new THREE.Mesh(
        new THREE.SphereGeometry(3.1, 8, 8),
        new THREE.MeshBasicMaterial({ visible: false }),
      )
      pick.userData.starId = star.id
      group.add(core, corona, pick)
      galaxyRoot.add(group)
      starNodes.push({ id: star.id, group, pick })
    }
  }

  async function rebuildFleets(game: GameState) {
    const token = ++fleetToken
    clearGroup(fleetRoot)
    fleetPicks.length = 0
    for (const fleet of game.fleets) {
      const empire = game.empires.find((e) => e.id === fleet.empireId)
      const lead = fleet.ships[0]
      const invader = isInvaderUnitKind(lead?.unitKind) ? lead.unitKind : null
      const monster = !invader && isMonsterKind(lead?.unitKind) ? lead.unitKind : null
      const mesh = invader
        ? await loadInvaderMesh(invader)
        : monster
          ? await loadMonsterMesh(monster)
          : await loadShipMesh(
            lead?.hullId ?? 'scout',
            empire?.color ?? '#ffffff',
            empire?.designs.find((d) => d.id === lead?.designId)?.chassisStyle ?? 0,
            empire?.factionId,
          )
      if (token !== fleetToken) return
      mesh.scale.multiplyScalar(invader || monster ? 1.7 : 3.4)
      mesh.position.set(fleet.x + 2.4, 1.6, fleet.y)
      mesh.userData.fleetId = fleet.id
      mesh.userData.monster = Boolean(monster)
      mesh.userData.invader = Boolean(invader)
      mesh.userData.baseY = 1.6
      const pick = new THREE.Mesh(
        new THREE.SphereGeometry(2.8, 8, 8),
        new THREE.MeshBasicMaterial({ visible: false }),
      )
      pick.userData.fleetId = fleet.id
      pick.userData.starId = fleet.starId
      mesh.add(pick)
      fleetPicks.push(pick)
      fleetRoot.add(mesh)
    }
    for (const empire of game.empires) {
      if (!empire.alive || (empire.freighters?.total ?? 0) <= 0) continue
      const colony = game.colonies.find((c) => c.empireId === empire.id)
      const star = colony ? game.stars.find((s) => s.id === colony.starId) : undefined
      if (!star) continue
      const freighter = await loadSupportMesh('freighter', empire.color)
      if (token !== fleetToken) return
      freighter.scale.multiplyScalar(2.2)
      freighter.position.set(star.x - 2.6, 1.1, star.y + 1.8)
      freighter.userData.baseY = 1.1
      fleetRoot.add(freighter)
    }
  }

  function rebuildOverlays(game: GameState) {
    clearGroup(lineRoot)
    clearGroup(ringRoot)
    for (const colony of game.colonies) {
      const star = game.stars.find((s) => s.id === colony.starId)
      const empire = game.empires.find((e) => e.id === colony.empireId)
      if (!star || !empire) continue
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(3.1, 3.45, 40),
        new THREE.MeshBasicMaterial({
          color: empire.color,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
        }),
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.set(star.x, 0.05, star.y)
      ringRoot.add(ring)
    }
    for (const outpost of game.outposts ?? []) {
      if (game.colonies.some((c) => c.starId === outpost.starId && c.empireId === outpost.empireId)) continue
      const star = game.stars.find((s) => s.id === outpost.starId)
      const empire = game.empires.find((e) => e.id === outpost.empireId)
      if (!star || !empire) continue
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.55, 2.82, 28),
        new THREE.MeshBasicMaterial({
          color: empire.color,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
        }),
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.set(star.x, 0.04, star.y)
      ringRoot.add(ring)
    }
    for (const fleet of game.fleets) {
      if (!fleet.destStarId) continue
      const dest = game.stars.find((s) => s.id === fleet.destStarId)
      if (!dest) continue
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(fleet.x, 0.4, fleet.y),
        new THREE.Vector3(dest.x, 0.4, dest.y),
      ])
      const line = new THREE.Line(
        geo,
        new THREE.LineDashedMaterial({ color: 0x7ef0ff, dashSize: 1.4, gapSize: 0.8, transparent: true, opacity: 0.8 }),
      )
      line.computeLineDistances()
      lineRoot.add(line)
    }
    if (game.selectedFleetId) {
      const fleet = game.fleets.find((f) => f.id === game.selectedFleetId)
      if (fleet?.starId) {
        const star = starById(game, fleet.starId)
        const range = fleetFuel(game, fleet)
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(range - 0.25, range, 64),
          new THREE.MeshBasicMaterial({ color: 0xf4c56a, transparent: true, opacity: 0.4, side: THREE.DoubleSide }),
        )
        ring.rotation.x = -Math.PI / 2
        ring.position.set(star.x, 0.08, star.y)
        ringRoot.add(ring)
      }
    }
    if (game.selectedStarId) {
      const star = game.stars.find((s) => s.id === game.selectedStarId)
      if (star) {
        const sel = new THREE.Mesh(
          new THREE.RingGeometry(2.7, 3.0, 32),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, side: THREE.DoubleSide }),
        )
        sel.rotation.x = -Math.PI / 2
        sel.position.set(star.x, 0.1, star.y)
        ringRoot.add(sel)
      }
    }
  }

  function pickHit(ev: PointerEvent): GalaxyHit {
    const rect = canvas.getBoundingClientRect()
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, camera)
    const fleetHits = raycaster.intersectObjects(fleetPicks, false)
    const fleetId = fleetHits[0]?.object.userData.fleetId as string | undefined
    if (fleetId) {
      const starId = (fleetHits[0]?.object.userData.starId as string | null | undefined) ?? null
      return { starId, fleetId }
    }
    const hits = raycaster.intersectObjects(starNodes.map((n) => n.pick))
    const id = hits[0]?.object.userData.starId as string | undefined
    return { starId: id ?? null, fleetId: null }
  }

  const taps = bindTapOrDrag(
    canvas,
    (ev) => {
      if (menuMode) return
      onClick(pickHit(ev))
    },
    (ev) => {
      if (menuMode) return
      onHover(pickHit(ev).starId)
    },
  )

  function emitLabels() {
    if (!state || menuMode) {
      onLabels([])
      return
    }
    const game = state
    const player = game.empires.find((e) => e.id === game.playerEmpireId)
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    const distCam = camera.position.distanceTo(controls.target)
    const scale = Math.max(0.62, Math.min(1.15, 70 / distCam))
    const labels: StarLabel[] = []
    for (const star of game.stars) {
      proj.set(star.x, star.z * 0.4 + 2.1, star.y)
      proj.project(camera)
      const x = (proj.x * 0.5 + 0.5) * w
      const y = (-proj.y * 0.5 + 0.5) * h
      const known = Boolean(player?.knownStars.includes(star.id))
      const colony = game.colonies.find((c) => c.starId === star.id)
      const outpost = (game.outposts ?? []).find((o) => o.starId === star.id)
      const empire = colony
        ? game.empires.find((e) => e.id === colony.empireId)
        : outpost
          ? game.empires.find((e) => e.id === outpost.empireId)
          : undefined
      const fleets = game.fleets.filter((f) => f.starId === star.id).reduce((n, f) => n + f.ships.length, 0)
      labels.push({
        id: star.id,
        name: known ? star.name : 'Unknown',
        x,
        y,
        visible: proj.z < 1 && x > -40 && y > -20 && x < w + 40 && y < h + 20,
        color: empire?.color ?? '#d7e6f5',
        colony: Boolean(colony),
        outpost: Boolean(outpost),
        fleets,
        known,
        scale,
      })
    }
    onLabels(labels)
  }

  function frame() {
    raf = requestAnimationFrame(frame)
    if (contextLost) return
    const t = clock.getElapsedTime()
    controls.update()
    tickNebula(nebula, t)
    tickStarfield(starfield, t)
    parallaxStarfield(starfield, camera)
    starNodes.forEach((node, i) => {
      node.group.children[1]!.scale.setScalar(1 + Math.sin(t * 1.6 + i) * 0.08)
    })
    fleetRoot.children.forEach((child) => {
      if (child.userData.invader) tickInvader(child as THREE.Group, t)
      else if (child.userData.monster) tickMonster(child as THREE.Group, t)
      else tickShip(child as THREE.Group, t)
    })
    emitLabels()
    post?.render()
  }

  size()
  raf = requestAnimationFrame(frame)

  return {
    setState(next, menu) {
      menuMode = menu
      controls.enabled = !menu
      const changedGalaxy = !state || !next || state.stars !== next.stars || state.seed !== next.seed
      state = next
      if (!next) {
        for (const node of starNodes) galaxyRoot.remove(node.group)
        starNodes.length = 0
        clearGroup(fleetRoot)
        fleetPicks.length = 0
        clearGroup(lineRoot)
        clearGroup(ringRoot)
        onLabels([])
        return
      }
      if (changedGalaxy || starNodes.length !== next.stars.length) rebuildStars(next)
      void rebuildFleets(next)
      rebuildOverlays(next)
      const playerColony = next.colonies.find((c) => c.empireId === next.playerEmpireId)
      if (playerColony && changedGalaxy) {
        const star = next.stars.find((s) => s.id === playerColony.starId)
        if (star) {
          controls.target.set(star.x, 0, star.y)
          camera.position.set(star.x + 28, 62, star.y + 38)
        }
      }
    },
    focusStar(starId: string) {
      const star = state?.stars.find((s) => s.id === starId)
      if (!star) return
      controls.target.set(star.x, 0, star.y)
      camera.position.set(star.x + 28, 62, star.y + 38)
    },
    resize: size,
    dispose() {
      cancelAnimationFrame(raf)
      fleetToken += 1
      unbindContext()
      taps.dispose()
      controls.dispose()
      post?.dispose()
      disposeScene(scene, false)
      renderer.dispose()
      releaseAssetCache()
    },
  }
}
