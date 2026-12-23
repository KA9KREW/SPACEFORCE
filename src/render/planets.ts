import * as THREE from 'three'
import { BIOME_DEFS, type BiomeId } from '../data'
import { tickAaaPlanet } from './planetMesh'

function hex(color: string) {
  return new THREE.Color(color)
}

function rand(seed: number, i: number) {
  const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453
  return x - Math.floor(x)
}

export function makeBiomeTexture(biome: BiomeId, seed = 1): { map: THREE.CanvasTexture; spec: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas')
  const specCanvas = document.createElement('canvas')
  canvas.width = specCanvas.width = 1024
  canvas.height = specCanvas.height = 512
  const ctx = canvas.getContext('2d')!
  const sctx = specCanvas.getContext('2d')!
  const def = BIOME_DEFS[biome]

  const ocean = biome === 'terran' || biome === 'ocean' ? '#0d4f86' : def.color
  ctx.fillStyle = ocean
  ctx.fillRect(0, 0, 1024, 512)
  sctx.fillStyle = biome === 'terran' || biome === 'ocean' ? '#d0e8ff' : '#222'
  sctx.fillRect(0, 0, 1024, 512)

  const land = biome === 'ocean' ? '#1f7a4a' : biome === 'terran' ? '#3f8f4e' : def.color
  const highland = biome === 'inferno' ? '#ffb15a' : biome === 'tundra' ? '#e8f4ff' : '#c2b280'
  for (let i = 0; i < 28; i += 1) {
    const cx = rand(seed, i) * 1024
    const cy = 60 + rand(seed, i + 40) * 392
    const rx = 40 + rand(seed, i + 80) * 110
    const ry = 22 + rand(seed, i + 120) * 70
    ctx.fillStyle = land
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, rand(seed, i + 3) * 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = highland
    ctx.globalAlpha = 0.35
    ctx.beginPath()
    ctx.ellipse(cx + 8, cy - 6, rx * 0.45, ry * 0.4, 0.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
    sctx.fillStyle = '#111'
    sctx.beginPath()
    sctx.ellipse(cx, cy, rx, ry, rand(seed, i + 3) * 2, 0, Math.PI * 2)
    sctx.fill()
  }

  if (biome === 'gas') {
    for (let y = 0; y < 512; y += 18) {
      ctx.fillStyle = y % 36 === 0 ? '#e0b56a' : '#b8843e'
      ctx.globalAlpha = 0.45
      ctx.fillRect(0, y, 1024, 10)
    }
    ctx.globalAlpha = 1
  }

  if (biome === 'asteroid') {
    ctx.fillStyle = '#1a1612'
    ctx.fillRect(0, 0, 1024, 512)
    for (let i = 0; i < 220; i += 1) {
      const shade = 90 + Math.floor(rand(seed, i + 200) * 90)
      ctx.fillStyle = `rgb(${shade},${shade - 12},${shade - 24})`
      ctx.beginPath()
      ctx.ellipse(
        rand(seed, i) * 1024,
        rand(seed, i + 17) * 512,
        3 + rand(seed, i + 9) * 10,
        2 + rand(seed, i + 11) * 7,
        rand(seed, i + 4) * 2,
        0,
        Math.PI * 2,
      )
      ctx.fill()
    }
  }

  const map = new THREE.CanvasTexture(canvas)
  const spec = new THREE.CanvasTexture(specCanvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  spec.anisotropy = 4
  return { map, spec }
}

function makeCloudTexture(seed: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 512, 256)
  for (let i = 0; i < 80; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.08 + rand(seed, i) * 0.18})`
    ctx.beginPath()
    ctx.ellipse(rand(seed, i + 9) * 512, rand(seed, i + 19) * 256, 18 + rand(seed, i) * 40, 8 + rand(seed, i + 2) * 16, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeRingTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 32
  const ctx = canvas.getContext('2d')!
  for (let x = 0; x < 512; x += 1) {
    const t = x / 512
    const band = 0.25 + 0.75 * Math.abs(Math.sin(t * 38.0)) * (0.4 + 0.6 * Math.abs(Math.sin(t * 9.0)))
    const fade = Math.sin(t * Math.PI)
    ctx.fillStyle = `rgba(230, 214, 180, ${band * fade})`
    ctx.fillRect(x, 0, 1, 32)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function createPlanetMesh(biome: BiomeId, radius: number, rings: boolean, seed = 1): THREE.Group {
  if (biome === 'asteroid') return createAsteroidBelt(radius, seed)
  const group = new THREE.Group()
  const def = BIOME_DEFS[biome]
  const maps = makeBiomeTexture(biome, seed)
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 64, 48),
    new THREE.MeshStandardMaterial({
      map: maps.map,
      roughnessMap: maps.spec,
      roughness: biome === 'ocean' || biome === 'terran' ? 0.42 : 0.78,
      metalness: biome === 'ocean' || biome === 'terran' ? 0.18 : 0.06,
    }),
  )
  body.rotation.z = 0.18
  group.add(body)

  const clouds = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.025, 40, 28),
    new THREE.MeshStandardMaterial({
      map: makeCloudTexture(seed + 3),
      transparent: true,
      opacity: biome === 'gas' ? 0.35 : 0.42,
      depthWrite: false,
      roughness: 1,
    }),
  )
  group.add(clouds)

  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.07, 32, 24),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      uniforms: { uColor: { value: hex(def.atmosphere) } },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vView;
        uniform vec3 uColor;
        void main() {
          float fres = pow(1.0 - abs(dot(vNormal, vView)), 2.6);
          gl_FragColor = vec4(uColor, fres * 0.9);
        }
      `,
    }),
  )
  group.add(atmosphere)

  if (rings) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius * 1.35, radius * 2.15, 96),
      new THREE.MeshBasicMaterial({
        map: makeRingTexture(),
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        opacity: 0.9,
      }),
    )
    ring.rotation.x = Math.PI / 2.35
    group.add(ring)
  }
  group.userData.body = body
  group.userData.clouds = clouds
  return group
}

export function createAsteroidBelt(radius: number, seed = 1): THREE.Group {
  const group = new THREE.Group()
  const rock = new THREE.MeshStandardMaterial({ color: 0x9a8b78, roughness: 0.86, metalness: 0.12 })
  for (let i = 0; i < 42; i += 1) {
    const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06 + rand(seed, i) * 0.1, 0), rock)
    const ang = (i / 42) * Math.PI * 2 + rand(seed, i + 3)
    const dist = radius * (1.15 + rand(seed, i + 8) * 0.55)
    mesh.position.set(Math.cos(ang) * dist, (rand(seed, i + 12) - 0.5) * 0.18, Math.sin(ang) * dist)
    mesh.rotation.set(rand(seed, i) * 3, rand(seed, i + 2) * 3, rand(seed, i + 5) * 3)
    group.add(mesh)
  }
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.22, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x6a5a48, roughness: 0.9 }),
  )
  group.add(core)
  group.userData.body = core
  return group
}

export function tickPlanet(group: THREE.Group, dt: number) {
  if (group.userData.aaa) {
    tickAaaPlanet(group, dt)
    return
  }
  const body = group.userData.body as THREE.Mesh | undefined
  const clouds = group.userData.clouds as THREE.Mesh | undefined
  if (body) body.rotation.y += dt * 0.12
  if (clouds) clouds.rotation.y += dt * 0.18
}
