import * as THREE from 'three'
import type { CombatState, GameState } from '../sim'
import { loadPlanetMesh, loadShipMesh } from './assets'
import { createPostStack, createRenderer, type PostStack } from './postfx'
import { tickPlanet } from './planets'
import { tickShip } from './ships'

export type CombatViewHandle = {
  setCombat: (game: GameState, combat: CombatState) => void
  resize: () => void
  dispose: () => void
}

type Vfx = { mesh: THREE.Object3D; life: number }

export function createCombatView(
  canvas: HTMLCanvasElement,
  onCell: (x: number, y: number) => void,
  onShip: (shipId: string) => void,
): CombatViewHandle {
  const renderer = createRenderer(canvas)
  const scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(0x050814, 0.018)
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 200)
  camera.position.set(3.6, 9.5, 11.5)
  camera.lookAt(3.5, 0, 2.5)

  const key = new THREE.DirectionalLight(0xffe2b0, 1.6)
  key.position.set(10, 16, 6)
  const rim = new THREE.DirectionalLight(0x6ecbff, 0.9)
  rim.position.set(-8, 6, -10)
  scene.add(key, rim, new THREE.AmbientLight(0x334466, 0.4))

  const grid = new THREE.Group()
  scene.add(grid)
  const units = new THREE.Group()
  scene.add(units)
  const fx = new THREE.Group()
  scene.add(fx)
  let planet: THREE.Group | null = null
  let post: PostStack | null = null
  let combat: CombatState | null = null
  let raf = 0
  const vfx: Vfx[] = []
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  const pickables: THREE.Object3D[] = []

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
    for (let x = 0; x < width; x += 1) {
      for (let y = 0; y < height; y += 1) {
        const cell = new THREE.Mesh(
          new THREE.PlaneGeometry(0.92, 0.92),
          new THREE.MeshStandardMaterial({
            color: (x + y) % 2 === 0 ? 0x122033 : 0x0c1828,
            metalness: 0.2,
            roughness: 0.7,
            transparent: true,
            opacity: 0.9,
          }),
        )
        cell.rotation.x = -Math.PI / 2
        cell.position.set(x, 0, y)
        cell.userData.cell = { x, y }
        grid.add(cell)
        pickables.push(cell)
      }
    }
  }

  async function rebuildUnits(game: GameState, next: CombatState) {
    while (units.children.length) units.remove(units.children[0]!)
    for (const ship of next.ships) {
      if (ship.hp <= 0) continue
      const empire = game.empires.find((e) => e.id === ship.empireId)
      const mesh = await loadShipMesh(ship.hullId, empire?.color ?? '#fff')
      mesh.position.set(ship.x, 0.45, ship.y)
      mesh.rotation.y = ship.empireId === next.attackerEmpireId ? Math.PI / 2 : -Math.PI / 2
      mesh.userData.shipId = ship.id
      mesh.traverse((obj) => {
        obj.userData.shipId = ship.id
      })
      units.add(mesh)
      pickables.push(mesh)
    }
  }

  function spawnBeam(from: THREE.Vector3, to: THREE.Vector3, color: number) {
    const geo = new THREE.BufferGeometry().setFromPoints([from, to])
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 }))
    fx.add(line)
    vfx.push({ mesh: line, life: 0.25 })
    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    )
    flash.position.copy(to)
    fx.add(flash)
    vfx.push({ mesh: flash, life: 0.2 })
  }

  const onDown = (ev: PointerEvent) => {
    if (!combat) return
    const rect = canvas.getBoundingClientRect()
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, camera)
    const hits = raycaster.intersectObjects(pickables, true)
    const hit = hits[0]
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
  canvas.addEventListener('pointerdown', onDown)

  function frame() {
    raf = requestAnimationFrame(frame)
    const t = performance.now() / 1000
    if (planet) tickPlanet(planet, 0.016)
    units.children.forEach((c) => tickShip(c as THREE.Group, t))
    for (let i = vfx.length - 1; i >= 0; i -= 1) {
      const item = vfx[i]!
      item.life -= 0.016
      if (item.life <= 0) {
        fx.remove(item.mesh)
        vfx.splice(i, 1)
      }
    }
    post?.render()
  }

  size()
  raf = requestAnimationFrame(frame)

  return {
    setCombat(game, next) {
      const prev = combat
      combat = next
      if (!prev || prev.width !== next.width) buildGrid(next.width, next.height)
      void rebuildUnits(game, next)
      const star = game.stars.find((s) => s.id === next.starId)
      const world = star?.planets[0]
      if (world && !planet) {
        void loadPlanetMesh(world.biome, 2.4, world.rings, 3).then((mesh) => {
          planet = mesh
          mesh.scale.setScalar(0.55)
          mesh.position.set(-1.8, 1.6, -3.2)
          scene.add(mesh)
        })
      }
      if (prev) {
        for (const ship of next.ships) {
          const before = prev.ships.find((s) => s.id === ship.id)
          if (before && ship.hp < before.hp) {
            const attacker = next.ships.find((s) => s.fired && s.empireId !== ship.empireId) ?? next.ships[0]
            if (attacker) {
              spawnBeam(
                new THREE.Vector3(attacker.x, 0.5, attacker.y),
                new THREE.Vector3(ship.x, 0.5, ship.y),
                ship.hp <= 0 ? 0xff8844 : 0x7ef0ff,
              )
            }
            if (ship.hp <= 0) {
              const burst = new THREE.Points(
                new THREE.BufferGeometry().setAttribute(
                  'position',
                  new THREE.BufferAttribute(new Float32Array(Array.from({ length: 60 }, () => (Math.random() - 0.5) * 1.4)), 3),
                ),
                new THREE.PointsMaterial({ color: 0xffaa55, size: 0.12 }),
              )
              burst.position.set(ship.x, 0.5, ship.y)
              fx.add(burst)
              vfx.push({ mesh: burst, life: 0.6 })
            }
          }
        }
      }
    },
    resize: size,
    dispose() {
      cancelAnimationFrame(raf)
      canvas.removeEventListener('pointerdown', onDown)
      post?.dispose()
      renderer.dispose()
    },
  }
}
