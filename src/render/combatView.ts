import * as THREE from 'three'
import type { HullId } from '../data'
import type { BattleState, GameState } from '../sim'
import { GRID_H, GRID_W, inWeaponRange, reachable, stackCount } from '../sim'
import { loadHullMesh, loadPlanetMesh } from './assets'
import { disposeObject3D, disposeScene } from './dispose'

export type CombatLabel = { id: string; x: number; y: number; text: string; color: string }

export type CombatViewHandle = {
  setBattle: (state: GameState, battle: BattleState, selectedId: string | null, mode: 'move' | 'fire') => void
  cellAt: (clientX: number, clientY: number) => { x: number; y: number } | null
  resize: () => void
  dispose: () => void
}

const CELL = 1

export function createCombatView(canvas: HTMLCanvasElement, onLabels: (labels: CombatLabel[]) => void): CombatViewHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setClearColor(0x050814, 1)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80)
  camera.position.set(GRID_W * 0.5, 9.5, GRID_H + 4.2)
  camera.lookAt(GRID_W * 0.5, 0, GRID_H * 0.5)
  scene.add(new THREE.AmbientLight(0x88a0c8, 0.7))
  const sun = new THREE.DirectionalLight(0xffffff, 1.2)
  sun.position.set(4, 10, 6)
  scene.add(sun)

  const grid = new THREE.Group()
  scene.add(grid)
  const marks = new THREE.Group()
  scene.add(marks)
  const ships = new THREE.Group()
  scene.add(ships)
  const fx = new THREE.Group()
  scene.add(fx)

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(GRID_W, GRID_H),
    new THREE.MeshBasicMaterial({ color: 0x0a1428 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.set(GRID_W / 2, -0.02, GRID_H / 2)
  scene.add(floor)

  const lineMat = new THREE.LineBasicMaterial({ color: 0x2a4a78 })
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
  let alive = true
  let frame = 0
  let token = 0
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()

  const resize = () => {
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }

  const project = (x: number, z: number) => {
    const v = new THREE.Vector3(x + 0.5, 0.8, z + 0.5).project(camera)
    return { x: (v.x * 0.5 + 0.5) * canvas.clientWidth, y: (-v.y * 0.5 + 0.5) * canvas.clientHeight }
  }

  const rebuild = () => {
    const id = ++token
    while (ships.children.length) {
      const child = ships.children.pop()
      if (child) disposeObject3D(child)
    }
    while (marks.children.length) {
      const child = marks.children.pop()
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
      if (stack.designId === 'planet') {
        const star = game.stars.find((item) => item.id === battle?.starId)
        void loadPlanetMesh({ biome: star?.planet?.environment ?? 'terran', radius: 0.42, colonized: true }).then((mesh) => {
          if (!alive || id !== token) {
            disposeObject3D(mesh)
            return
          }
          mesh.position.set(stack.x + 0.5, 0.45, stack.y + 0.5)
          ships.add(mesh)
        })
        continue
      }
      const hull = (stack.hull === 'base' ? 'small' : stack.hull) as HullId
      void loadHullMesh(hull, color).then((mesh) => {
        if (!alive || id !== token) {
          disposeObject3D(mesh)
          return
        }
        mesh.position.set(stack.x + 0.5, 0.35, stack.y + 0.5)
        mesh.userData.spin = true
        ships.add(mesh)
      })
    }
    for (const shot of battle.fx.slice(-12)) {
      const color = shot.kind === 'missile' || shot.kind === 'torpedo' ? 0xffcc66 : shot.kind === 'bomb' ? 0xff6644 : 0x7ad7ff
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(shot.fromX + 0.5, 0.4, shot.fromY + 0.5),
        new THREE.Vector3(shot.toX + 0.5, 0.4, shot.toY + 0.5),
      ])
      fx.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color })))
      if (shot.kind === 'explode' || shot.kind === 'shield') {
        const burst = new THREE.Mesh(
          new THREE.SphereGeometry(shot.kind === 'shield' ? 0.35 : 0.22, 8, 8),
          new THREE.MeshBasicMaterial({ color: shot.kind === 'shield' ? 0x66ccff : 0xffaa55, transparent: true, opacity: 0.7 }),
        )
        burst.position.set(shot.toX + 0.5, 0.4, shot.toY + 0.5)
        fx.add(burst)
      }
    }
  }

  const tick = () => {
    if (!alive) return
    frame = requestAnimationFrame(tick)
    ships.traverse((obj) => {
      if (obj.userData.spin) obj.rotation.y += 0.01
    })
    renderer.render(scene, camera)
    if (battle) {
      const labels: CombatLabel[] = []
      for (const stack of battle.stacks) {
        if (stack.retreated || stackCount(stack) <= 0 || stack.designId === 'planet') continue
        const pos = project(stack.x, stack.y)
        const empire = game?.empires.find((item) => item.id === stack.ownerId)
        labels.push({ id: stack.id, x: pos.x, y: pos.y, text: String(stackCount(stack)), color: empire?.color ?? '#fff' })
      }
      onLabels(labels)
    }
  }

  resize()
  tick()

  return {
    setBattle(state, next, selectedId, mode) {
      game = state
      battle = next
      void selectedId
      void mode
      while (fx.children.length) {
        const child = fx.children.pop()
        if (child) disposeObject3D(child)
      }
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
      cancelAnimationFrame(frame)
      disposeScene(scene)
      renderer.dispose()
    },
  }
}

void CELL
