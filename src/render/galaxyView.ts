import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { SPECTRAL_COLOR } from '../data'
import { colonyOwner, dist, fleetFuel, starById } from '../sim'
import type { GameState } from '../sim'
import { loadShipMesh } from './assets'
import { createNebula, tickNebula } from './nebula'
import { createPostStack, createRenderer, type PostStack } from './postfx'
import { createStarfield, parallaxStarfield } from './starfield'
import { tickShip } from './ships'

export type GalaxyViewHandle = {
  setState: (state: GameState | null, menuMode: boolean) => void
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
  onClick: (starId: string) => void,
): GalaxyViewHandle {
  const renderer = createRenderer(canvas)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 800)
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
  scene.add(new THREE.AmbientLight(0x6d7ea8, 0.35))
  const key = new THREE.DirectionalLight(0xfff2d2, 1.1)
  key.position.set(40, 80, 20)
  scene.add(key)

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
  let last = performance.now()
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  const clock = new THREE.Clock()

  function size() {
    const w = canvas.clientWidth || window.innerWidth
    const h = canvas.clientHeight || window.innerHeight
    renderer.setSize(w, h, false)
    camera.aspect = w / Math.max(1, h)
    camera.updateProjectionMatrix()
    if (!post) post = createPostStack(renderer, scene, camera, w, h)
    else post.setSize(w, h)
  }

  function clearGroup(group: THREE.Group) {
    while (group.children.length) {
      const child = group.children[0]!
      group.remove(child)
    }
  }

  function rebuildStars(game: GameState) {
    for (const node of starNodes) galaxyRoot.remove(node.group)
    starNodes.length = 0
    for (const star of game.stars) {
      const group = new THREE.Group()
      group.position.set(star.x, star.z * 0.4, star.y)
      const color = new THREE.Color(SPECTRAL_COLOR[star.spectral])
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.72, 20, 16),
        new THREE.MeshBasicMaterial({ color }),
      )
      const corona = new THREE.Mesh(
        new THREE.SphereGeometry(1.35, 16, 12),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22 }),
      )
      const pick = new THREE.Mesh(
        new THREE.SphereGeometry(2.2, 8, 8),
        new THREE.MeshBasicMaterial({ visible: false }),
      )
      pick.userData.starId = star.id
      group.add(core, corona, pick)
      galaxyRoot.add(group)
      starNodes.push({ id: star.id, group, pick })
    }
  }

  async function rebuildFleets(game: GameState) {
    clearGroup(fleetRoot)
    for (const fleet of game.fleets) {
      const empire = game.empires.find((e) => e.id === fleet.empireId)
      const hull = fleet.ships[0]?.hullId ?? 'scout'
      const mesh = await loadShipMesh(hull, empire?.color ?? '#ffffff')
      mesh.scale.setScalar(1.4)
      mesh.position.set(fleet.x + 2.4, 1.6, fleet.y)
      mesh.userData.fleetId = fleet.id
      fleetRoot.add(mesh)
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
          opacity: 0.45,
          side: THREE.DoubleSide,
        }),
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.set(star.x, 0.05, star.y)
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
          new THREE.MeshBasicMaterial({ color: 0xf4c56a, transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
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
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, side: THREE.DoubleSide }),
        )
        sel.rotation.x = -Math.PI / 2
        sel.position.set(star.x, 0.1, star.y)
        ringRoot.add(sel)
      }
    }
  }

  function pickStar(ev: PointerEvent): string | null {
    const rect = canvas.getBoundingClientRect()
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, camera)
    const hits = raycaster.intersectObjects(starNodes.map((n) => n.pick))
    const id = hits[0]?.object.userData.starId as string | undefined
    return id ?? null
  }

  const onMove = (ev: PointerEvent) => {
    if (menuMode) return
    onHover(pickStar(ev))
  }
  const onDown = (ev: PointerEvent) => {
    if (menuMode || ev.button !== 0) return
    const id = pickStar(ev)
    if (id) onClick(id)
  }
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerdown', onDown)

  function frame(now: number) {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const t = clock.getElapsedTime()
    controls.update()
    tickNebula(nebula, t)
    parallaxStarfield(starfield, camera)
    starNodes.forEach((node, i) => {
      node.group.children[1]!.scale.setScalar(1 + Math.sin(t * 1.6 + i) * 0.06)
    })
    fleetRoot.children.forEach((child) => tickShip(child as THREE.Group, t))
    lineRoot.children.forEach((child) => {
      const line = child as THREE.Line
      const mat = line.material as THREE.LineDashedMaterial
      mat.dashSize = 1.2 + Math.sin(t * 3) * 0.2
    })
    void dt
    post?.render()
  }

  size()
  raf = requestAnimationFrame(frame)

  return {
    setState(next, menu) {
      menuMode = menu
      const changedGalaxy = !state || !next || state.stars !== next.stars || state.seed !== next.seed
      state = next
      if (!next) {
        for (const node of starNodes) galaxyRoot.remove(node.group)
        starNodes.length = 0
        clearGroup(fleetRoot)
        clearGroup(lineRoot)
        clearGroup(ringRoot)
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
      void colonyOwner
      void dist
    },
    resize: size,
    dispose() {
      cancelAnimationFrame(raf)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerdown', onDown)
      controls.dispose()
      post?.dispose()
      renderer.dispose()
    },
  }
}
