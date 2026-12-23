import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { COMBAT_HEIGHT, COMBAT_WIDTH, combatReachable, type AssaultState, type CombatState, type GameState } from '../sim'
import { isInvaderUnitKind, isMonsterKind, isOrbitalStationKind } from '../data'
import { loadInvaderMesh, loadMonsterMesh, loadPlanetMesh, loadShipMesh, loadStarbaseMesh, loadSupportMesh } from './assets'
import { applyPbrLighting } from './lighting'
import { tickInvader } from './invaders'
import { tickMonster } from './monsters'
import { bindTapOrDrag } from './pointerTap'
import { createNebula, tickNebula } from './nebula'
import { createPostStack, createRenderer, type PostStack } from './postfx'
import { tickPlanet } from './planets'
import { createStarfield, tickStarfield } from './starfield'
import { tickShip } from './ships'

export type CombatBar = {
  id: string
  x: number
  y: number
  hp: number
  maxHp: number
  shields: number
  maxShields: number
  visible: boolean
}

export type CombatViewHandle = {
  setCombat: (game: GameState, combat: CombatState) => void
  setAssault: (game: GameState, assault: AssaultState) => void
  playBombard: () => void
  playInvade: () => void
  fitArena: () => void
  centerActive: () => void
  resize: () => void
  dispose: () => void
}

type Vfx = { mesh: THREE.Object3D; life: number; vel?: THREE.Vector3 }

export function createCombatView(
  canvas: HTMLCanvasElement,
  onCell: (x: number, y: number) => void,
  onShip: (shipId: string) => void,
  onBars: (bars: CombatBar[]) => void,
): CombatViewHandle {
  const renderer = createRenderer(canvas)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x03060f)
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 900)
  camera.position.set(8.5, 22, 24)
  camera.lookAt(10.5, 0.2, 6.5)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.target.set(10.5, 0.2, 6.5)
  controls.minDistance = 8
  controls.maxDistance = 48
  controls.minPolarAngle = Math.PI * 0.18
  controls.maxPolarAngle = Math.PI * 0.42
  controls.enableRotate = false
  controls.enablePan = true
  controls.screenSpacePanning = true
  controls.mouseButtons.LEFT = THREE.MOUSE.PAN
  controls.mouseButtons.RIGHT = THREE.MOUSE.PAN
  controls.touches.ONE = THREE.TOUCH.PAN
  controls.touches.TWO = THREE.TOUCH.DOLLY_PAN

  const nebula = createNebula()
  const starfield = createStarfield()
  scene.add(nebula, starfield)

  const localStar = new THREE.Mesh(
    new THREE.SphereGeometry(1.8, 24, 18),
    new THREE.MeshBasicMaterial({ color: 0xffd27a }),
  )
  localStar.position.set(-7.5, 6.2, -3.5)
  const starGlow = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.18 }),
  )
  starGlow.position.copy(localStar.position)
  scene.add(localStar, starGlow)

  applyPbrLighting(scene, renderer, 1.24)
  const key = new THREE.DirectionalLight(0xffd2a0, 1.58)
  key.position.copy(localStar.position)
  const rimBoost = new THREE.DirectionalLight(0x8ad8ff, 0.82)
  rimBoost.position.set(-10, 6, 12)
  scene.add(key, rimBoost)

  const grid = new THREE.Group()
  scene.add(grid)
  const units = new THREE.Group()
  scene.add(units)
  const defenses = new THREE.Group()
  scene.add(defenses)
  const rocks = new THREE.Group()
  scene.add(rocks)
  const fx = new THREE.Group()
  scene.add(fx)
  let planet: THREE.Group | null = null
  let rift: THREE.Group | null = null
  let post: PostStack | null = null
  let combat: CombatState | null = null
  let assault: AssaultState | null = null
  let hoverCell: { x: number; y: number } | null = null
  let raf = 0
  const vfx: Vfx[] = []
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  const pickables: THREE.Object3D[] = []
  const cellMeshes = new Map<string, THREE.Mesh>()
  const proj = new THREE.Vector3()
  const planetPos = new THREE.Vector3(21.7, 1.15, 6.5)
  let cameraMode: 'fit' | 'center' | 'free' = 'fit'
  let fittedOnce = false

  function arenaCenter(width = combat?.width ?? COMBAT_WIDTH, height = combat?.height ?? COMBAT_HEIGHT) {
    return new THREE.Vector3((width - 1) / 2, 0.2, (height - 1) / 2)
  }

  function fitArena() {
    const width = combat?.width ?? COMBAT_WIDTH
    const height = combat?.height ?? COMBAT_HEIGHT
    const look = new THREE.Vector3((width - 1) / 2 + 0.7, 0.15, (height - 1) / 2)
    const dir = new THREE.Vector3(-0.2, 0.8, 0.56).normalize()
    const corners = [
      new THREE.Vector3(-0.7, 0, -0.7),
      new THREE.Vector3(width - 0.3, 0, -0.7),
      new THREE.Vector3(-0.7, 0, height - 0.3),
      new THREE.Vector3(width - 0.3, 0, height - 0.3),
      new THREE.Vector3(planetPos.x + 1.6, 0.2, planetPos.z),
      new THREE.Vector3(planetPos.x, 1.8, planetPos.z),
    ]
    let dist = 26
    for (let i = 0; i < 20; i += 1) {
      camera.position.copy(look).addScaledVector(dir, dist)
      controls.target.copy(look)
      camera.up.set(0, 1, 0)
      camera.lookAt(look)
      camera.updateMatrixWorld()
      camera.updateProjectionMatrix()
      let fits = true
      for (const corner of corners) {
        const projected = corner.clone().project(camera)
        if (Math.abs(projected.x) > 0.9 || projected.y > 0.9 || projected.y < -0.72) {
          fits = false
          break
        }
      }
      if (fits) break
      dist *= 1.07
    }
    controls.minDistance = Math.max(10, dist * 0.35)
    controls.maxDistance = Math.max(48, dist * 1.8)
    controls.update()
    cameraMode = 'fit'
    fittedOnce = true
  }

  function centerActive() {
    const ship = combat?.ships.find((s) => s.id === combat?.activeShipId && s.hp > 0)
    const target = ship ? new THREE.Vector3(ship.x, 0.2, ship.y) : arenaCenter()
    const offset = camera.position.clone().sub(controls.target)
    controls.target.copy(target)
    camera.position.copy(target).add(offset.length() > 0.1 ? offset : new THREE.Vector3(-4, 12, 10))
    camera.lookAt(target)
    controls.update()
    cameraMode = 'center'
  }

  function size() {
    const w = canvas.clientWidth || window.innerWidth
    const h = canvas.clientHeight || window.innerHeight
    renderer.setSize(w, h, false)
    camera.aspect = w / Math.max(1, h)
    camera.updateProjectionMatrix()
    if (!post) post = createPostStack(renderer, scene, camera, w, h)
    else post.setSize(w, h)
    if (!fittedOnce || cameraMode === 'fit') fitArena()
  }

  function buildGrid(width: number, height: number) {
    while (grid.children.length) grid.remove(grid.children[0]!)
    pickables.length = 0
    cellMeshes.clear()
    const lineMat = new THREE.LineBasicMaterial({ color: 0x4fd6ff, transparent: true, opacity: 0.45 })
    for (let x = 0; x <= width; x += 1) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x - 0.5, 0.01, -0.5),
        new THREE.Vector3(x - 0.5, 0.01, height - 0.5),
      ])
      grid.add(new THREE.Line(geo, lineMat))
    }
    for (let y = 0; y <= height; y += 1) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.5, 0.01, y - 0.5),
        new THREE.Vector3(width - 0.5, 0.01, y - 0.5),
      ])
      grid.add(new THREE.Line(geo, lineMat))
    }
    for (let x = 0; x < width; x += 1) {
      for (let y = 0; y < height; y += 1) {
        const cell = new THREE.Mesh(
          new THREE.PlaneGeometry(0.92, 0.92),
          new THREE.MeshBasicMaterial({
            color: 0x123044,
            transparent: true,
            opacity: 0.04,
            side: THREE.DoubleSide,
          }),
        )
        cell.rotation.x = -Math.PI / 2
        cell.position.set(x, 0.02, y)
        cell.userData.cell = { x, y }
        grid.add(cell)
        pickables.push(cell)
        cellMeshes.set(`${x},${y}`, cell)
      }
    }
  }

  function paintGrid() {
    const mover = combat?.ships.find((s) => s.id === combat?.activeShipId)
    const reachable = mover && combat && mover.hp > 0 && mover.empireId === combat.activeEmpireId
      ? new Set(combatReachable(combat, mover).map((c) => `${c.x},${c.y}`))
      : null
    for (const [key, mesh] of cellMeshes) {
      const [xs, ys] = key.split(',')
      const x = Number(xs)
      const y = Number(ys)
      const mat = mesh.material as THREE.MeshBasicMaterial
      mat.opacity = 0.05
      mat.color.set(0x123044)
      if (hoverCell && hoverCell.x === x && hoverCell.y === y) {
        mat.opacity = 0.22
        mat.color.set(0x7ef0ff)
      }
      const rock = combat?.obstacles?.some((o) => o.x === x && o.y === y)
      if (rock) {
        mat.opacity = 0.28
        mat.color.set(0x6a5844)
      }
      if (reachable?.has(key)) {
        mat.opacity = 0.28 + Math.sin(performance.now() / 220) * 0.08
        mat.color.set(0x3ee0ff)
      }
      const enemy = combat?.ships.find((s) => s.hp > 0 && s.x === x && s.y === y && s.empireId !== combat?.activeEmpireId)
      if (enemy && mover && mover.empireId === combat?.activeEmpireId) {
        const dist = Math.abs(mover.x - enemy.x) + Math.abs(mover.y - enemy.y)
        if (dist <= mover.range) {
          mat.opacity = 0.4 + Math.sin(performance.now() / 180) * 0.12
          mat.color.set(0xff4d5a)
        }
      }
    }
  }

  async function rebuildUnits(game: GameState, ships: CombatState['ships'], attackerId: string) {
    while (units.children.length) units.remove(units.children[0]!)
    pickables.splice(0, pickables.length, ...[...cellMeshes.values()])
    for (const ship of ships) {
      if (ship.hp <= 0) continue
      const empire = game.empires.find((e) => e.id === ship.empireId)
      const mesh =
        isInvaderUnitKind(ship.unitKind)
          ? await loadInvaderMesh(ship.unitKind)
          : isOrbitalStationKind(ship.unitKind)
            ? await loadStarbaseMesh(empire?.color ?? '#fff', ship.unitKind)
            : isMonsterKind(ship.unitKind)
              ? await loadMonsterMesh(ship.unitKind)
              : await loadShipMesh(ship.hullId, empire?.color ?? '#fff', ship.chassisStyle ?? 0, empire?.factionId)
      const sceneScale = ship.unitKind === 'rift' ? 1.28 : isOrbitalStationKind(ship.unitKind) ? 1.68 : ship.unitKind === 'missileBase' ? 1.41 : isMonsterKind(ship.unitKind) || isInvaderUnitKind(ship.unitKind) ? 1.18 : 1.95
      mesh.scale.multiplyScalar(sceneScale)
      const scale = mesh.scale.x
      mesh.userData.baseScale = scale
      mesh.position.set(ship.x, 0.42, ship.y)
      mesh.userData.tx = ship.x
      mesh.userData.tz = ship.y
      mesh.userData.baseY = 0.42
      mesh.userData.active = ship.id === combat?.activeShipId
      mesh.userData.monster = isMonsterKind(ship.unitKind)
      mesh.userData.invader = isInvaderUnitKind(ship.unitKind)
      mesh.userData.cloaked = Boolean(ship.cloaked)
      mesh.rotation.y = ship.empireId === attackerId ? Math.PI / 2 : -Math.PI / 2
      mesh.userData.shipId = ship.id
      mesh.traverse((obj) => {
        obj.userData.shipId = ship.id
      })
      if (mesh.userData.active) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.62, 0.035, 8, 24),
          new THREE.MeshBasicMaterial({ color: 0x7ef0ff }),
        )
        ring.rotation.x = Math.PI / 2
        ring.position.y = -0.28
        mesh.add(ring)
      }
      units.add(mesh)
      pickables.push(mesh)
    }
    if (assault) {
      const empire = game.empires.find((e) => e.id === assault?.attackerEmpireId)
      for (let i = 0; i < 2; i += 1) {
        const transport = await loadSupportMesh('troopTransport', empire?.color ?? '#fff')
        transport.scale.multiplyScalar(1.35)
        transport.position.set(0.35, 0.42, 3.1 + i * 1.5)
        transport.rotation.y = Math.PI / 2
        transport.userData.baseY = 0.42
        units.add(transport)
      }
    }
  }

  function spawnBeam(from: THREE.Vector3, to: THREE.Vector3, color: number) {
    const geo = new THREE.BufferGeometry().setFromPoints([from, to])
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 }))
    fx.add(line)
    vfx.push({ mesh: line, life: 0.32 })
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, from.distanceTo(to), 6),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55 }),
    )
    glow.position.copy(from).lerp(to, 0.5)
    glow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())
    fx.add(glow)
    vfx.push({ mesh: glow, life: 0.28 })
    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    )
    flash.position.copy(to)
    fx.add(flash)
    vfx.push({ mesh: flash, life: 0.22 })
  }

  function spawnMissile(from: THREE.Vector3, to: THREE.Vector3) {
    const bolt = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffc56a }),
    )
    bolt.position.copy(from)
    fx.add(bolt)
    const vel = to.clone().sub(from).multiplyScalar(2.4)
    vfx.push({ mesh: bolt, life: 0.5, vel })
    const trail = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.7 }),
    )
    trail.position.copy(from)
    fx.add(trail)
    vfx.push({ mesh: trail, life: 0.42, vel: vel.clone().multiplyScalar(0.82) })
  }

  function spawnShieldRipple(at: THREE.Vector3) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.34, 18),
      new THREE.MeshBasicMaterial({ color: 0x7ef0ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    )
    ring.position.copy(at)
    ring.rotation.x = -Math.PI / 2
    fx.add(ring)
    vfx.push({ mesh: ring, life: 0.4 })
  }

  function ensurePlanet(game: GameState, starId: string) {
    const star = game.stars.find((s) => s.id === starId)
    const colony = game.colonies.find((c) => c.starId === starId)
    const world = colony ? star?.planets.find((p) => p.id === colony.planetId) : star?.planets[0]
    if (!world) return
    if (!planet) {
      void loadPlanetMesh(world.biome, 2.2, world.rings || true, 3).then((mesh) => {
          planet = mesh
          mesh.scale.setScalar(0.78)
          mesh.position.copy(planetPos)
          scene.add(mesh)
      })
    }
    if (star?.riftPortal && !rift) {
      void loadInvaderMesh('rift').then((mesh) => {
        rift = mesh
        mesh.position.set(planetPos.x - 2.4, planetPos.y + 1.6, planetPos.z + 0.4)
        mesh.userData.baseY = mesh.position.y
        scene.add(mesh)
      })
    }
    while (defenses.children.length) defenses.remove(defenses.children[0]!)
    defenses.userData.perimeter = false
    const missiles = colony?.buildings.filter((b) => b === 'missile').length ?? assault?.missileBases ?? 0
    const bases = colony
      ? (colony.buildings.includes('starFortress') || colony.buildings.includes('battlestation') || colony.buildings.includes('starbase') ? 1 : 0)
      : assault?.starBases ?? 0
    for (let i = 0; i < missiles + Math.max(1, bases); i += 1) {
      const turret = new THREE.Group()
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.28), new THREE.MeshStandardMaterial({ color: 0x8aa0b8, metalness: 0.6, roughness: 0.3 }))
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.28, 6), new THREE.MeshStandardMaterial({ color: 0xff6b7a, emissive: 0xff4d5a, emissiveIntensity: 0.8 }))
      barrel.rotation.z = Math.PI / 2
      barrel.position.x = 0.18
      turret.add(body, barrel)
      turret.userData.turret = true
      const ang = (i / Math.max(1, missiles + bases)) * Math.PI * 2
      turret.position.set(planetPos.x + Math.cos(ang) * 1.9, planetPos.y + 0.3, planetPos.z + Math.sin(ang) * 1.9)
      defenses.add(turret)
    }
    if (!defenses.userData.perimeter) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.35, 0.045, 8, 48),
        new THREE.MeshBasicMaterial({ color: 0x7ef0ff, transparent: true, opacity: 0.72 }),
      )
      ring.rotation.x = Math.PI / 2
      ring.position.copy(planetPos)
      ring.position.y = 0.18
      defenses.add(ring)
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(2.05, 2.55, 40),
        new THREE.MeshBasicMaterial({ color: 0x4fd6ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide }),
      )
      halo.rotation.x = -Math.PI / 2
      halo.position.copy(planetPos)
      halo.position.y = 0.06
      defenses.add(halo)
      defenses.userData.perimeter = true
    }
  }

  let rockKey = ''
  function rebuildAsteroids(obstacles: CombatState['obstacles'] | undefined) {
    const nextKey = (obstacles ?? []).map((o) => `${o.x},${o.y}`).join('|')
    if (nextKey === rockKey && rocks.children.length === (obstacles?.length ?? 0)) return
    rockKey = nextKey
    while (rocks.children.length) rocks.remove(rocks.children[0]!)
    for (const rock of obstacles ?? []) {
      const group = new THREE.Group()
      const core = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.34, 0),
        new THREE.MeshStandardMaterial({ color: 0x8a7760, roughness: 0.92, metalness: 0.08 }),
      )
      const shard = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.18, 0),
        new THREE.MeshStandardMaterial({ color: 0x6d5b48, roughness: 0.95, metalness: 0.05 }),
      )
      shard.position.set(0.22, 0.08, -0.12)
      group.add(core, shard)
      group.position.set(rock.x, 0.28, rock.y)
      group.rotation.set(rock.x * 0.3, rock.y * 0.4, 0.2)
      rocks.add(group)
    }
  }

  const pickAt = (ev: PointerEvent) => {
    const rect = canvas.getBoundingClientRect()
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, camera)
    return raycaster.intersectObjects(pickables, true)[0]
  }

  const hoverFrom = (ev: PointerEvent) => {
    const hit = pickAt(ev)
    hoverCell = null
    let obj: THREE.Object3D | null = hit?.object ?? null
    while (obj) {
      if (obj.userData.cell) {
        hoverCell = obj.userData.cell as { x: number; y: number }
        break
      }
      obj = obj.parent
    }
  }

  const tapAt = (ev: PointerEvent) => {
    const hit = pickAt(ev)
    if (!hit) return
    let obj: THREE.Object3D | null = hit.object
    while (obj) {
      if (obj.userData.shipId) {
        onShip(obj.userData.shipId as string)
        return
      }
      if (obj.userData.cell) {
        const cell = obj.userData.cell as { x: number; y: number }
        onCell(cell.x, cell.y)
        return
      }
      obj = obj.parent
    }
  }
  const taps = bindTapOrDrag(canvas, tapAt, hoverFrom)
  const markFree = () => {
    cameraMode = 'free'
  }
  canvas.addEventListener('pointerdown', markFree)
  canvas.addEventListener('wheel', markFree, { passive: true })

  function emitBars() {
    const ships = combat?.ships ?? []
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    const bars: CombatBar[] = []
    for (const ship of ships) {
      if (ship.hp <= 0) continue
      proj.set(ship.x, 3.55, ship.y)
      proj.project(camera)
      bars.push({
        id: ship.id,
        x: (proj.x * 0.5 + 0.5) * w,
        y: (-proj.y * 0.5 + 0.5) * h,
        hp: ship.hp,
        maxHp: ship.maxHp,
        shields: ship.shields,
        maxShields: ship.maxShields,
        visible: proj.z < 1,
      })
    }
    onBars(bars)
  }

  function frame() {
    raf = requestAnimationFrame(frame)
    const t = performance.now() / 1000
    controls.update()
    tickNebula(nebula, t)
    tickStarfield(starfield, t)
    if (planet) tickPlanet(planet, 0.016)
    units.children.forEach((c) => {
      const tx = (c.userData.tx as number | undefined) ?? c.position.x
      const tz = (c.userData.tz as number | undefined) ?? c.position.z
      const dx = tx - c.position.x
      const dz = tz - c.position.z
      if (Math.hypot(dx, dz) > 0.01) {
        c.position.x += dx * 0.12
        c.position.z += dz * 0.12
        c.rotation.y = Math.atan2(dx, dz)
        c.userData.thrust = 1
      } else {
        c.userData.thrust = 0
      }
      if (c.userData.invader) tickInvader(c as THREE.Group, t)
      else if (c.userData.monster) tickMonster(c as THREE.Group, t)
      else tickShip(c as THREE.Group, t)
      if (c.userData.active) {
        c.scale.setScalar((c.userData.baseScale as number | undefined) ?? c.scale.x)
      }
    })
    if (rift) tickInvader(rift, t)
    for (const child of defenses.children) {
      if (child.userData.turret) child.rotation.y += 0.01
    }
    paintGrid()
    for (let i = vfx.length - 1; i >= 0; i -= 1) {
      const item = vfx[i]!
      item.life -= 0.016
      if (item.vel) item.mesh.position.addScaledVector(item.vel, 0.016)
      if (item.life <= 0) {
        fx.remove(item.mesh)
        vfx.splice(i, 1)
      }
    }
    emitBars()
    post?.render()
  }

  size()
  raf = requestAnimationFrame(frame)

  return {
    setCombat(game, next) {
      const prev = combat
      combat = next
      assault = null
      if (!prev || prev.width !== next.width || prev.height !== next.height) buildGrid(next.width, next.height)
      rebuildAsteroids(next.obstacles)
      if (!fittedOnce) fitArena()
      const sameRoster =
        prev &&
        prev.ships.length === next.ships.length &&
        prev.ships.every((s, i) => s.id === next.ships[i]?.id && (s.hp > 0) === (next.ships[i]!.hp > 0))
      if (!sameRoster) void rebuildUnits(game, next.ships, next.attackerEmpireId)
      else {
        for (const ship of next.ships) {
          const mesh = units.children.find((c) => c.userData.shipId === ship.id)
          if (!mesh) continue
          mesh.userData.tx = ship.x
          mesh.userData.tz = ship.y
          mesh.userData.active = ship.id === next.activeShipId
        }
      }
      ensurePlanet(game, next.starId)
      const fxEvent = next.lastFx
      if (fxEvent && fxEvent.seq !== (prev?.lastFx?.seq ?? 0) && fxEvent.kind !== 'move') {
        const fromShip = next.ships.find((s) => s.id === fxEvent.fromId)
        const toShip = next.ships.find((s) => s.id === fxEvent.toId)
        if (fromShip && toShip) {
          const from = new THREE.Vector3(fromShip.x, 0.5, fromShip.y)
          const to = new THREE.Vector3(toShip.x, 0.5, toShip.y)
          if (fxEvent.missile) spawnMissile(from, to)
          else spawnBeam(from, to, fxEvent.kind === 'miss' ? 0x88a0b8 : fxEvent.kind === 'kill' ? 0xff8844 : 0x7ef0ff)
          if (fxEvent.kind === 'shield') spawnShieldRipple(to)
          if (fxEvent.kind === 'kill' || fxEvent.kind === 'hit') {
            const burst = new THREE.Points(
              new THREE.BufferGeometry().setAttribute(
                'position',
                new THREE.BufferAttribute(new Float32Array(Array.from({ length: 60 }, () => (Math.random() - 0.5) * 1.4)), 3),
              ),
              new THREE.PointsMaterial({ color: 0xffaa55, size: 0.12 }),
            )
            burst.position.copy(to)
            fx.add(burst)
            vfx.push({ mesh: burst, life: 0.6 })
          }
        }
      }
    },
    setAssault(game, next) {
      assault = next
      combat = null
      buildGrid(COMBAT_WIDTH, COMBAT_HEIGHT)
      rebuildAsteroids([])
      if (!fittedOnce) fitArena()
      const fleet = game.fleets.find((f) => f.id === next.attackerFleetId)
      const fakeShips = (fleet?.ships ?? []).map((s, i) => ({
        id: s.id,
        shipId: s.id,
        empireId: next.attackerEmpireId,
        hullId: s.hullId,
        chassisStyle: game.empires.find((e) => e.id === next.attackerEmpireId)?.designs.find((d) => d.id === s.designId)?.chassisStyle ?? 0,
        name: s.hullId,
        x: 1 + (i % 3),
        y: Math.min(COMBAT_HEIGHT - 1, 4 + Math.floor(i / 3)),
        hp: s.hp,
        maxHp: s.maxHp,
        shields: 4,
        maxShields: 4,
        damage: 4,
        range: 8,
        move: 6,
        moveLeft: 6,
        weapon: 'laser' as const,
        mounts: [],
        unitKind: 'ship' as const,
        accuracy: 0.8,
        ecm: 0,
        armor: 0,
        initiative: 20,
        moved: false,
        fired: false,
        acted: false,
        cloaked: false,
        cloakReady: false,
        repair: 0,
        tractor: false,
        immobilized: false,
        firstStrike: false,
      }))
      void rebuildUnits(game, fakeShips, next.attackerEmpireId)
      ensurePlanet(game, next.starId)
    },
    playBombard() {
      const from = new THREE.Vector3(2.2, 0.6, 6.5)
      spawnBeam(from, planetPos, 0xff8844)
      spawnMissile(from, planetPos)
      const flare = new THREE.Mesh(
        new THREE.SphereGeometry(0.7, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xffcc88, transparent: true, opacity: 0.7 }),
      )
      flare.position.copy(planetPos)
      fx.add(flare)
      vfx.push({ mesh: flare, life: 0.45 })
      for (const turret of defenses.children) {
        if (turret.userData.turret) spawnMissile(turret.position.clone(), from)
      }
    },
    fitArena,
    centerActive,
    playInvade() {
      for (let i = 0; i < 8; i += 1) {
        const pod = new THREE.Mesh(
          new THREE.ConeGeometry(0.06, 0.22, 6),
          new THREE.MeshBasicMaterial({ color: 0xffe08a }),
        )
        pod.position.set(2.2, 1.4, 4.5 + i * 0.3)
        fx.add(pod)
        const dest = planetPos.clone().add(new THREE.Vector3(-0.4, -0.6, (i - 4) * 0.15))
        vfx.push({ mesh: pod, life: 0.7, vel: dest.sub(pod.position).multiplyScalar(1.6) })
      }
    },
    resize: size,
    dispose() {
      cancelAnimationFrame(raf)
      taps.dispose()
      canvas.removeEventListener('pointerdown', markFree)
      canvas.removeEventListener('wheel', markFree)
      controls.dispose()
      post?.dispose()
      renderer.dispose()
    },
  }
}
