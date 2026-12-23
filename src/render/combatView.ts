import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { AssaultState, CombatState, GameState } from '../sim'
import { loadInvaderMesh, loadMonsterMesh, loadPlanetMesh, loadShipMesh } from './assets'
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
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 900)
  camera.position.set(3.8, 8.8, 12.2)
  camera.lookAt(3.5, 0.2, 2.4)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.target.set(3.5, 0.2, 2.4)
  controls.minDistance = 6
  controls.maxDistance = 22
  controls.maxPolarAngle = Math.PI * 0.48
  controls.touches.ONE = THREE.TOUCH.ROTATE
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

  const key = new THREE.DirectionalLight(0xffd2a0, 2.1)
  key.position.copy(localStar.position)
  const rim = new THREE.DirectionalLight(0x6ecbff, 1.15)
  rim.position.set(8, 5, 10)
  scene.add(key, rim, new THREE.AmbientLight(0x2a3858, 0.32))

  const grid = new THREE.Group()
  scene.add(grid)
  const units = new THREE.Group()
  scene.add(units)
  const defenses = new THREE.Group()
  scene.add(defenses)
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
  const planetPos = new THREE.Vector3(9.2, 1.1, -1.4)

  function size() {
    const w = canvas.clientWidth || window.innerWidth
    const h = canvas.clientHeight || window.innerHeight
    renderer.setSize(w, h, false)
    camera.aspect = w / Math.max(1, h)
    camera.updateProjectionMatrix()
    if (!post) post = createPostStack(renderer, scene, camera, w, h)
    else post.setSize(w, h)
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
      const mover = combat?.ships.find((s) => s.id === combat?.activeShipId)
      if (mover && mover.hp > 0 && mover.empireId === combat?.activeEmpireId) {
        const dist = Math.abs(mover.x - x) + Math.abs(mover.y - y)
        if (dist > 0 && dist <= mover.moveLeft) {
          mat.opacity = 0.28 + Math.sin(performance.now() / 220) * 0.08
          mat.color.set(0x3ee0ff)
        }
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
        ship.unitKind === 'invader' || ship.unitKind === 'rift'
          ? await loadInvaderMesh(ship.unitKind)
          : ship.unitKind && ship.unitKind !== 'ship' && ship.unitKind !== 'starbase'
            ? await loadMonsterMesh(ship.unitKind as 'guardian' | 'shard' | 'leviathan')
            : await loadShipMesh(ship.hullId, empire?.color ?? '#fff')
      const scale = ship.unitKind === 'rift' ? 1.35 : ship.unitKind === 'starbase' ? 1.05 : ship.unitKind && ship.unitKind !== 'ship' ? 1.15 : 0.95
      mesh.scale.setScalar(scale)
      mesh.userData.baseScale = scale
      mesh.position.set(ship.x, 0.42, ship.y)
      mesh.userData.tx = ship.x
      mesh.userData.tz = ship.y
      mesh.userData.baseY = 0.42
      mesh.userData.active = ship.id === combat?.activeShipId
      mesh.userData.monster = Boolean(ship.unitKind && ship.unitKind !== 'ship' && ship.unitKind !== 'starbase' && ship.unitKind !== 'invader' && ship.unitKind !== 'rift')
      mesh.userData.invader = ship.unitKind === 'invader' || ship.unitKind === 'rift'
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
          mesh.scale.setScalar(0.62)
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
    const missiles = colony?.buildings.filter((b) => b === 'missile').length ?? assault?.missileBases ?? 0
    const bases = colony?.buildings.filter((b) => b === 'starbase').length ?? assault?.starBases ?? 0
    for (let i = 0; i < missiles + Math.max(1, bases); i += 1) {
      const turret = new THREE.Group()
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.28), new THREE.MeshStandardMaterial({ color: 0x8aa0b8, metalness: 0.6, roughness: 0.3 }))
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.28, 6), new THREE.MeshStandardMaterial({ color: 0xff6b7a, emissive: 0xff4d5a, emissiveIntensity: 0.8 }))
      barrel.rotation.z = Math.PI / 2
      barrel.position.x = 0.18
      turret.add(body, barrel)
      const ang = (i / Math.max(1, missiles + bases)) * Math.PI * 2
      turret.position.set(planetPos.x + Math.cos(ang) * 1.9, planetPos.y + 0.3, planetPos.z + Math.sin(ang) * 1.9)
      defenses.add(turret)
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

  function emitBars() {
    const ships = combat?.ships ?? []
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    const bars: CombatBar[] = []
    for (const ship of ships) {
      if (ship.hp <= 0) continue
      proj.set(ship.x, 1.15, ship.y)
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
    defenses.rotation.y += 0.004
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
      if (!prev || prev.width !== next.width) buildGrid(next.width, next.height)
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
      buildGrid(8, 6)
      const fleet = game.fleets.find((f) => f.id === next.attackerFleetId)
      const fakeShips = (fleet?.ships ?? []).map((s, i) => ({
        id: s.id,
        shipId: s.id,
        empireId: next.attackerEmpireId,
        hullId: s.hullId,
        name: s.hullId,
        x: 1,
        y: Math.min(5, i),
        hp: s.hp,
        maxHp: s.maxHp,
        shields: 4,
        maxShields: 4,
        damage: 4,
        range: 3,
        move: 2,
        moveLeft: 2,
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
      const from = new THREE.Vector3(1.2, 0.6, 2)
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
        spawnMissile(turret.position.clone(), from)
      }
    },
    playInvade() {
      for (let i = 0; i < 8; i += 1) {
        const pod = new THREE.Mesh(
          new THREE.ConeGeometry(0.06, 0.22, 6),
          new THREE.MeshBasicMaterial({ color: 0xffe08a }),
        )
        pod.position.set(1.2, 1.4, 1 + i * 0.3)
        fx.add(pod)
        const dest = planetPos.clone().add(new THREE.Vector3(-0.4, -0.6, (i - 4) * 0.15))
        vfx.push({ mesh: pod, life: 0.7, vel: dest.sub(pod.position).multiplyScalar(1.6) })
      }
    },
    resize: size,
    dispose() {
      cancelAnimationFrame(raf)
      taps.dispose()
      controls.dispose()
      post?.dispose()
      renderer.dispose()
    },
  }
}
