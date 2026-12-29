import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { HullId } from '../data'
import type { BattleState, GameState } from '../sim'
import { GRID_H, GRID_W, inWeaponRange, reachable, stackCount } from '../sim'
import { brightenShipMaterials, loadGuardianMesh, loadPlanetMesh, loadRaceFlagshipMesh } from './assets'
import { makeBeamBolt, makeBombMesh, makeImpact, makeMissileMesh, type CombatFxBit } from './combatFx'
import { disposeObject3D, disposeScene } from './dispose'
import { createNebula, tickNebula } from './nebula'
import { tickAaaPlanet } from './planetMesh'
import { bindWebGlRecovery, rendererPixelRatio } from './postfx'
import { clampCombatZoom, COMBAT_DEFAULT_ZOOM } from './viewZoom'

export type CombatLabel = { id: string; x: number; y: number; text: string; color: string; kind?: 'stack' | 'bases' | 'planet' }

export type CombatViewHandle = {
  setBattle: (state: GameState, battle: BattleState, selectedId: string | null, mode: 'move' | 'fire' | 'special' | 'scan') => void
  cellAt: (clientX: number, clientY: number) => { x: number; y: number } | null
  resize: () => void
  dispose: () => void
}

const TILT = THREE.MathUtils.degToRad(31)
const TILE_FIT: Record<string, number> = {
  small: 0.56,
  medium: 0.66,
  large: 0.76,
  huge: 0.85,
  colony: 0.66,
  base: 0.56,
}

function takeTorusRings(root: THREE.Object3D) {
  const rings: THREE.Object3D[] = []
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (mesh.isMesh && mesh.geometry?.type === 'TorusGeometry') rings.push(mesh)
  })
  for (const ring of rings) ring.parent?.remove(ring)
}

function fitHullInsideTile(mesh: THREE.Object3D, hull: string) {
  takeTorusRings(mesh)
  mesh.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(mesh)
  const size = box.getSize(new THREE.Vector3())
  const longest = Math.max(size.x, size.y, size.z, 0.0001)
  const target = TILE_FIT[hull] ?? 0.66
  mesh.scale.multiplyScalar(target / longest)
  mesh.updateMatrixWorld(true)
  const fitted = new THREE.Box3().setFromObject(mesh)
  const fittedSize = fitted.getSize(new THREE.Vector3())
  const footprint = Math.max(fittedSize.x, fittedSize.z, 0.0001)
  if (footprint > 0.9) mesh.scale.multiplyScalar(0.9 / footprint)
  mesh.updateMatrixWorld(true)
  const centered = new THREE.Box3().setFromObject(mesh)
  const localCenter = mesh.worldToLocal(centered.getCenter(new THREE.Vector3()))
  for (const child of mesh.children) child.position.sub(localCenter)
}

function makeTeamRing(color: string, radius: number) {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.014, 8, 28),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }),
  )
  ring.rotation.x = Math.PI / 2
  ring.position.y = -0.08
  return ring
}

function combatBackdrop(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 768
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#050814'
  ctx.fillRect(0, 0, 1024, 768)
  const nebula = ctx.createRadialGradient(280, 220, 20, 320, 260, 340)
  nebula.addColorStop(0, 'rgba(48, 86, 150, 0.28)')
  nebula.addColorStop(1, 'rgba(5, 8, 20, 0)')
  ctx.fillStyle = nebula
  ctx.fillRect(0, 0, 1024, 768)
  const nebula2 = ctx.createRadialGradient(760, 520, 10, 780, 500, 280)
  nebula2.addColorStop(0, 'rgba(90, 42, 120, 0.18)')
  nebula2.addColorStop(1, 'rgba(5, 8, 20, 0)')
  ctx.fillStyle = nebula2
  ctx.fillRect(0, 0, 1024, 768)
  for (let i = 0; i < 220; i += 1) {
    const x = (i * 97) % 1024
    const y = (i * 53) % 768
    ctx.fillStyle = i % 9 === 0 ? 'rgba(255, 230, 180, 0.85)' : 'rgba(210, 226, 255, 0.7)'
    ctx.fillRect(x, y, i % 11 === 0 ? 2 : 1, i % 11 === 0 ? 2 : 1)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

export function createCombatView(canvas: HTMLCanvasElement, onLabels: (labels: CombatLabel[]) => void): CombatViewHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.setPixelRatio(rendererPixelRatio())
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.0
  renderer.setClearColor(0x050814, 1)

  const scene = new THREE.Scene()
  const backdrop = combatBackdrop()
  scene.background = backdrop
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 120)
  const hemi = new THREE.HemisphereLight(0xc9ddff, 0x1a2230, 0.62)
  const ambient = new THREE.AmbientLight(0xffffff, 0.22)
  const key = new THREE.DirectionalLight(0xfff1dc, 2.35)
  key.position.set(7.4, 8.6, 5.8)
  const fill = new THREE.DirectionalLight(0x8eb6e0, 0.55)
  fill.position.set(-4.6, 2.2, 3.8)
  const rim = new THREE.DirectionalLight(0x9fd4ff, 1.45)
  rim.position.set(-2.2, 4.8, -7.4)
  scene.add(hemi, ambient, key, fill, rim)

  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const env = pmrem.fromScene(room, 0.04).texture
  scene.environment = env
  scene.environmentIntensity = 0.72
  pmrem.dispose()
  disposeObject3D(room)

  const nebula = createNebula()
  nebula.scale.setScalar(0.7)
  nebula.position.set(5, -6, 4)
  scene.add(nebula)

  const grid = new THREE.Group()
  scene.add(grid)
  const marks = new THREE.Group()
  scene.add(marks)
  const rings = new THREE.Group()
  scene.add(rings)
  const ships = new THREE.Group()
  scene.add(ships)
  const missiles = new THREE.Group()
  scene.add(missiles)
  const fx = new THREE.Group()
  scene.add(fx)

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(GRID_W, GRID_H),
    new THREE.MeshStandardMaterial({ color: 0x0b1730, metalness: 0.18, roughness: 0.74, transparent: true, opacity: 0.62 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.set(GRID_W / 2, -0.03, GRID_H / 2)
  scene.add(floor)

  const lineMat = new THREE.LineBasicMaterial({ color: 0x4d7eb8, transparent: true, opacity: 0.72 })
  for (let x = 0; x <= GRID_W; x += 1) {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, 0, 0), new THREE.Vector3(x, 0, GRID_H)])
    grid.add(new THREE.Line(geo, lineMat))
  }
  for (let y = 0; y <= GRID_H; y += 1) {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, y), new THREE.Vector3(GRID_W, 0, y)])
    grid.add(new THREE.Line(geo, lineMat))
  }

  let battle: BattleState | null = null
  let game: GameState | null = null
  let selectedId: string | null = null
  let alive = true
  let frame = 0
  let token = 0
  let contextLost = false
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  const bits: CombatFxBit[] = []
  const clock = new THREE.Clock()
  const lastPos = new Map<string, THREE.Vector3>()
  const missileMeshes = new Map<string, THREE.Group>()
  let combatZoom = COMBAT_DEFAULT_ZOOM
  let baseDistance = 14
  let pinch = 0
  const pointers = new Map<number, { x: number; y: number }>()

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

  const fitCamera = () => {
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    camera.aspect = width / height
    const target = new THREE.Vector3(GRID_W * 0.5, 0, GRID_H * 0.5)
    const corners = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(GRID_W, 0, 0),
      new THREE.Vector3(0, 0, GRID_H),
      new THREE.Vector3(GRID_W, 0, GRID_H),
      new THREE.Vector3(0, 0.7, 0),
      new THREE.Vector3(GRID_W, 0.7, GRID_H),
    ]
    let distance = 14
    for (let i = 0; i < 12; i += 1) {
      camera.position.set(target.x, Math.cos(TILT) * distance, target.z + Math.sin(TILT) * distance)
      camera.up.set(0, 1, 0)
      camera.lookAt(target)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld(true)
      let minX = 1
      let maxX = -1
      let minY = 1
      let maxY = -1
      for (const corner of corners) {
        const projected = corner.clone().project(camera)
        minX = Math.min(minX, projected.x)
        maxX = Math.max(maxX, projected.x)
        minY = Math.min(minY, projected.y)
        maxY = Math.max(maxY, projected.y)
      }
      const fill = Math.max((maxX - minX) / 2, (maxY - minY) / 2)
      if (fill < 0.001) break
      distance *= fill / 0.93
    }
    baseDistance = Number.isFinite(distance) && distance > 0.1 ? distance : 14
    combatZoom = clampCombatZoom(combatZoom)
    const zoomed = baseDistance / combatZoom
    camera.position.set(target.x, Math.cos(TILT) * zoomed, target.z + Math.sin(TILT) * zoomed)
    camera.up.set(0, 1, 0)
    camera.lookAt(target)
    camera.near = 0.1
    camera.far = 120
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
  }

  const applyCombatZoom = (next: number) => {
    combatZoom = clampCombatZoom(next)
    fitCamera()
  }

  const resize = () => {
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    renderer.setPixelRatio(rendererPixelRatio())
    renderer.setSize(width, height, false)
    fitCamera()
  }

  const project = (x: number, z: number, y = 0.8) => {
    const v = new THREE.Vector3(x + 0.5, y, z + 0.5).project(camera)
    return { x: (v.x * 0.5 + 0.5) * canvas.clientWidth, y: (-v.y * 0.5 + 0.5) * canvas.clientHeight }
  }

  const spawnFx = (shot: BattleState['fx'][number], now: number) => {
    const from = new THREE.Vector3(shot.fromX + 0.5, 0.42, shot.fromY + 0.5)
    const to = new THREE.Vector3(shot.toX + 0.5, 0.42, shot.toY + 0.5)
    if (shot.kind === 'missile' || shot.kind === 'torpedo') {
      const bolt = makeMissileMesh(shot.weaponId, shot.kind === 'torpedo')
      bolt.position.copy(from)
      bolt.lookAt(to)
      bolt.rotateY(Math.PI / 2)
      fx.add(bolt)
      bits.push({ object: bolt, born: now, life: 0.7, kind: 'missile', from, to })
      return
    }
    if (shot.kind === 'bomb') {
      const bomb = makeBombMesh(shot.weaponId)
      bomb.position.copy(from)
      fx.add(bomb)
      bits.push({ object: bomb, born: now, life: 0.62, kind: 'bomb', from, to })
      const impact = makeImpact('bomb', to, shot.weaponId)
      fx.add(impact)
      bits.push({ object: impact, born: now + 0.28, life: 0.55, kind: 'impact' })
      return
    }
    if (shot.kind === 'beam') {
      const bolt = makeBeamBolt(from, to, shot.weaponId)
      fx.add(bolt)
      const flash = bolt.userData.flash as THREE.Mesh | undefined
      if (flash) {
        fx.add(flash)
        bits.push({ object: flash, born: now, life: 0.18, kind: 'flash' })
      }
      bits.push({ object: bolt, born: now, life: 0.7, kind: 'beam' })
      if (shot.hit) {
        const impact = makeImpact('hull', to, shot.weaponId)
        fx.add(impact)
        bits.push({ object: impact, born: now, life: 0.4, kind: 'impact' })
      }
      return
    }
    if (shot.kind === 'shield' || shot.kind === 'explode') {
      const impact = makeImpact(shot.kind === 'shield' ? 'shield' : 'hull', to, shot.weaponId)
      fx.add(impact)
      bits.push({ object: impact, born: now, life: shot.kind === 'shield' ? 0.48 : 0.42, kind: 'impact' })
    }
  }

  const faceFor = (stackX: number, ownerId: string) => {
    const leftSide = game ? ownerId === game.playerId || stackX <= 4 : stackX <= 4
    return leftSide ? 0 : Math.PI
  }

  const lockShipPose = (mesh: THREE.Object3D, facing: number) => {
    mesh.rotation.order = 'YXZ'
    mesh.rotation.y = facing
    mesh.rotation.x = -0.18
    mesh.rotation.z = 0
    mesh.userData.facing = facing
    mesh.userData.lockedFacing = facing
  }

  const rebuildMissiles = () => {
    if (!battle) return
    const live = new Set(battle.missiles.map((missile) => missile.id))
    for (const [id, mesh] of missileMeshes) {
      if (!live.has(id)) {
        missiles.remove(mesh)
        disposeObject3D(mesh)
        missileMeshes.delete(id)
      }
    }
    for (const missile of battle.missiles) {
      let mesh = missileMeshes.get(missile.id)
      if (!mesh) {
        mesh = makeMissileMesh(missile.weaponId, missile.kind === 'torpedo')
        missileMeshes.set(missile.id, mesh)
        missiles.add(mesh)
      }
      const dest = new THREE.Vector3(missile.x + 0.5, 0.48, missile.y + 0.5)
      mesh.userData.target = dest
      const target = battle.stacks.find((stack) => stack.id === missile.targetId)
      if (target) {
        mesh.lookAt(target.x + 0.5, 0.48, target.y + 0.5)
        mesh.rotateY(Math.PI / 2)
      }
    }
  }

  const rebuild = () => {
    const id = ++token
    for (const child of ships.children) {
      if (child.userData.stackId) lastPos.set(child.userData.stackId as string, child.position.clone())
    }
    while (ships.children.length) {
      const child = ships.children.pop()
      if (child) disposeObject3D(child)
    }
    while (marks.children.length) {
      const child = marks.children.pop()
      if (child) disposeObject3D(child)
    }
    while (rings.children.length) {
      const child = rings.children.pop()
      if (child) disposeObject3D(child)
    }
    if (!battle || !game) return
    const active = battle.stacks.find((stack) => stack.id === battle?.activeId)
    if (active && stackCount(active) > 0) {
      const cells = reachable(battle, active)
      for (const cell of cells) {
        const mark = new THREE.Mesh(
          new THREE.PlaneGeometry(0.86, 0.86),
          new THREE.MeshBasicMaterial({ color: 0x1d6a3a, transparent: true, opacity: 0.35 }),
        )
        mark.rotation.x = -Math.PI / 2
        mark.position.set(cell.x + 0.5, 0.01, cell.y + 0.5)
        marks.add(mark)
      }
      for (const foe of battle.stacks) {
        if (foe.ownerId === active.ownerId || stackCount(foe) <= 0 || foe.retreated) continue
        if (!inWeaponRange(active, foe) && foe.designId !== 'planet') continue
        const mark = new THREE.Mesh(
          new THREE.PlaneGeometry(0.9, 0.9),
          new THREE.MeshBasicMaterial({ color: 0x8a2a2a, transparent: true, opacity: 0.4 }),
        )
        mark.rotation.x = -Math.PI / 2
        mark.position.set(foe.x + 0.5, 0.015, foe.y + 0.5)
        marks.add(mark)
      }
    }
    for (const stack of battle.stacks) {
      if (stack.retreated || stackCount(stack) <= 0) continue
      const empire = game.empires.find((item) => item.id === stack.ownerId)
      const color = empire?.color ?? '#ffffff'
      const dest = new THREE.Vector3(stack.x + 0.5, stack.designId === 'planet' ? 0.4 : 0.16, stack.y + 0.5)
      if (stack.designId === 'planet') {
        const star = game.stars.find((item) => item.id === battle?.starId)
        const colony = game.colonies.find((item) => item.starId === battle?.starId)
        void loadPlanetMesh({
          biome: star?.planet?.environment ?? 'terran',
          radius: 0.38,
          colonized: true,
          shielded: (colony?.planetShield ?? stack.shield) > 0,
        }).then((mesh) => {
          if (!alive || id !== token) {
            disposeObject3D(mesh)
            return
          }
          mesh.position.copy(dest)
          mesh.userData.stackId = stack.id
          mesh.userData.planet = true
          ships.add(mesh)
        })
        continue
      }
      if (stack.designId === 'base') continue
      const team = makeTeamRing(color, 0.42)
      team.position.set(stack.x + 0.5, 0.02, stack.y + 0.5)
      rings.add(team)
      if (stack.id === selectedId || stack.id === battle?.activeId) {
        const select = makeTeamRing('#9fe8ff', 0.45)
        select.position.set(stack.x + 0.5, 0.03, stack.y + 0.5)
        rings.add(select)
      }
      const hull = stack.hull as HullId
      const loader =
        stack.designId === 'guardian'
          ? loadGuardianMesh('#f4c56a')
          : loadRaceFlagshipMesh(empire?.raceId ?? 'terran', hull === 'colony' ? 'colony' : hull, color)
      void loader.then((mesh) => {
        if (!alive || id !== token) {
          disposeObject3D(mesh)
          return
        }
        brightenShipMaterials(mesh, 0.72)
        const hullKey = stack.designId === 'guardian' ? 'huge' : stack.hull === 'colony' ? 'colony' : hull
        lockShipPose(mesh, faceFor(stack.x, stack.ownerId))
        fitHullInsideTile(mesh, hullKey)
        const previous = lastPos.get(stack.id)
        mesh.position.copy(previous ?? dest)
        mesh.userData.stackId = stack.id
        mesh.userData.target = dest
        ships.add(mesh)
      })
    }
    rebuildMissiles()
  }

  const tick = () => {
    if (!alive) return
    frame = requestAnimationFrame(tick)
    if (contextLost) return
    const dt = clock.getDelta()
    const now = clock.elapsedTime
    tickNebula(nebula, now)
    ships.traverse((obj) => {
      if (obj.userData.planet) tickAaaPlanet(obj as THREE.Group, dt)
    })
    for (const obj of ships.children) {
      const target = obj.userData.target as THREE.Vector3 | undefined
      if (target) obj.position.lerp(target, 1 - Math.exp(-dt * 6))
      if (typeof obj.userData.lockedFacing !== 'number') continue
      const locked = obj.userData.lockedFacing as number
      let facing = locked
      if (target) {
        const dx = target.x - obj.position.x
        const dz = target.z - obj.position.z
        if (dx * dx + dz * dz > 0.0008) facing = Math.atan2(-dz, dx)
      }
      const current = obj.rotation.y
      const delta = Math.atan2(Math.sin(facing - current), Math.cos(facing - current))
      obj.rotation.order = 'YXZ'
      obj.rotation.y = current + delta * (1 - Math.exp(-dt * 10))
      obj.rotation.x = -0.18
      obj.rotation.z = 0
      obj.userData.facing = obj.rotation.y
    }
    missiles.traverse((obj) => {
      const target = obj.userData.target as THREE.Vector3 | undefined
      if (target) obj.position.lerp(target, 1 - Math.exp(-dt * 8))
      obj.traverse((child) => {
        if (child.userData.flare) child.scale.setScalar(0.85 + 0.25 * Math.sin(now * 18))
      })
    })
    for (let i = bits.length - 1; i >= 0; i -= 1) {
      const bit = bits[i]!
      const age = now - bit.born
      if (age < 0) continue
      const u = Math.min(1, age / bit.life)
      if ((bit.kind === 'missile' || bit.kind === 'bomb') && bit.from && bit.to) {
        bit.object.position.lerpVectors(bit.from, bit.to, u)
        bit.object.lookAt(bit.to)
        if (bit.kind === 'missile') bit.object.rotateY(Math.PI / 2)
      }
      if (bit.kind === 'beam' || bit.kind === 'flash') {
        bit.object.traverse((child) => {
          const mesh = child as THREE.Mesh
          const mat = mesh.material as THREE.MeshBasicMaterial | undefined
          if (mat && 'opacity' in mat) mat.opacity = (mat.opacity > 0 ? 1 : 1) * (1 - u)
        })
      }
      if (bit.kind === 'impact') {
        bit.object.scale.setScalar(1 + u * 2.1)
        bit.object.traverse((child) => {
          const mesh = child as THREE.Mesh
          const mat = mesh.material as THREE.MeshBasicMaterial | undefined
          if (mat && 'opacity' in mat) mat.opacity = 0.8 * (1 - u)
        })
      }
      if (age >= bit.life) {
        fx.remove(bit.object)
        disposeObject3D(bit.object)
        bits.splice(i, 1)
      }
    }
    renderer.render(scene, camera)
    if (battle) {
      const labels: CombatLabel[] = []
      for (const stack of battle.stacks) {
        if (stack.retreated || stackCount(stack) <= 0) continue
        const pos = project(stack.x, stack.y, stack.designId === 'planet' ? 0.82 : 0.72)
        const empire = game?.empires.find((item) => item.id === stack.ownerId)
        if (stack.designId === 'planet') {
          const bases = battle.stacks.find((item) => item.designId === 'base' && item.x === stack.x && item.y === stack.y)
          labels.push({
            id: `${stack.id}-bases`,
            x: pos.x,
            y: pos.y,
            text: bases ? `MB ${stackCount(bases)}` : stack.name,
            color: '#f4f0e4',
            kind: 'planet',
          })
          continue
        }
        if (stack.designId === 'base') continue
        labels.push({ id: stack.id, x: pos.x, y: pos.y, text: String(stackCount(stack)), color: empire?.color ?? '#fff', kind: 'stack' })
      }
      onLabels(labels)
    }
  }

  const onPointerDown = (event: PointerEvent) => {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      pinch = Math.hypot(a!.x - b!.x, a!.y - b!.y)
    }
  }
  const onPointerMove = (event: PointerEvent) => {
    if (!pointers.has(event.pointerId)) return
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.size !== 2 || pinch <= 0) return
    const [a, b] = [...pointers.values()]
    const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y)
    applyCombatZoom(combatZoom * (dist / Math.max(1, pinch)))
    pinch = dist
  }
  const onPointerUp = (event: PointerEvent) => {
    pointers.delete(event.pointerId)
    if (pointers.size < 2) pinch = 0
  }
  const onWheel = (event: WheelEvent) => {
    event.preventDefault()
    applyCombatZoom(combatZoom * (event.deltaY > 0 ? 0.92 : 1.08))
  }
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerUp)
  canvas.addEventListener('wheel', onWheel, { passive: false })

  resize()
  tick()

  return {
    setBattle(state, next, nextSelected, mode) {
      game = state
      selectedId = nextSelected
      void mode
      const previousFx = battle?.fx.length ?? 0
      battle = next
      const now = clock.elapsedTime
      for (const shot of next.fx.slice(previousFx)) spawnFx(shot, now)
      rebuild()
    },
    cellAt(clientX, clientY) {
      const rect = canvas.getBoundingClientRect()
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)
      const hit = raycaster.intersectObject(floor)[0]
      if (!hit) return null
      const x = Math.floor(hit.point.x)
      const y = Math.floor(hit.point.z)
      if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return null
      return { x, y }
    },
    resize,
    dispose() {
      alive = false
      combatZoom = COMBAT_DEFAULT_ZOOM
      cancelAnimationFrame(frame)
      unbindContext()
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerUp)
      canvas.removeEventListener('wheel', onWheel)
      scene.background = null
      backdrop.dispose()
      disposeScene(scene)
      renderer.dispose()
    },
  }
}
