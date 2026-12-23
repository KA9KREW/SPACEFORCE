import * as THREE from 'three'
import { ASSETS, BIOME_DEFS, type BiomeId } from '../data'

export type PlanetMeshOptions = {
  biome: BiomeId
  radius: number
  rings: boolean
  seed?: number
  colonized?: boolean
  shielded?: boolean
}

const textureCache = new Map<string, Promise<THREE.Texture | null>>()
const loader = new THREE.TextureLoader()

function publicUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path
  const base = import.meta.env.BASE_URL || '/'
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  return `${normalizedBase}${path.replace(/^\//, '')}`
}

function planetMapPath(biome: BiomeId): string {
  const maps = (ASSETS as { planetMaps?: Record<string, string> }).planetMaps ?? {}
  return maps[biome] ?? maps.terran ?? 'assets/planets/terran.webp'
}

function cloudsPath(): string {
  const maps = (ASSETS as { planetMaps?: Record<string, string> }).planetMaps ?? {}
  return maps.clouds ?? 'assets/planets/clouds.webp'
}

function loadTexture(path: string, srgb: boolean): Promise<THREE.Texture | null> {
  const url = publicUrl(path)
  const key = `${url}:${srgb ? 'srgb' : 'lin'}`
  const hit = textureCache.get(key)
  if (hit) return hit
  const pending = loader
    .loadAsync(url)
    .then((tex) => {
      tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
      tex.anisotropy = 8
      tex.wrapS = THREE.RepeatWrapping
      tex.wrapT = THREE.ClampToEdgeWrapping
      tex.needsUpdate = true
      return tex
    })
    .catch(() => null)
  textureCache.set(key, pending)
  return pending
}

function rand(seed: number, i: number) {
  const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453
  return x - Math.floor(x)
}

function makeNightLights(seed: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 420; i += 1) {
    const x = rand(seed, i) * 1024
    const y = 70 + rand(seed, i + 19) * 372
    const warm = rand(seed, i + 7) > 0.35
    ctx.fillStyle = warm ? `rgba(255, 214, 140, ${0.35 + rand(seed, i + 3) * 0.55})` : `rgba(180, 230, 255, ${0.25 + rand(seed, i + 5) * 0.4})`
    ctx.fillRect(x, y, 1.4 + rand(seed, i + 11) * 1.8, 1.2 + rand(seed, i + 13) * 1.4)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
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

function atmosphereMaterial(color: string) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(color) } },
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
        float fres = pow(1.0 - abs(dot(vNormal, vView)), 2.35);
        gl_FragColor = vec4(uColor, fres * 0.62);
      }
    `,
  })
}

function surfaceTune(biome: BiomeId) {
  if (biome === 'ocean') return { roughness: 0.28, metalness: 0.22, bump: 0.045 }
  if (biome === 'terran') return { roughness: 0.46, metalness: 0.08, bump: 0.07 }
  if (biome === 'gas') return { roughness: 0.58, metalness: 0.04, bump: 0.03 }
  if (biome === 'inferno') return { roughness: 0.7, metalness: 0.14, bump: 0.11 }
  if (biome === 'barren' || biome === 'radiated') return { roughness: 0.9, metalness: 0.05, bump: 0.12 }
  if (biome === 'toxic') return { roughness: 0.74, metalness: 0.06, bump: 0.08 }
  return { roughness: 0.78, metalness: 0.06, bump: 0.09 }
}

function cloudOpacity(biome: BiomeId) {
  if (biome === 'barren' || biome === 'inferno' || biome === 'asteroid') return 0
  if (biome === 'ocean') return 0.16
  if (biome === 'gas') return 0.22
  return 0.28
}

export async function createAaaPlanetMesh(opts: PlanetMeshOptions): Promise<THREE.Group> {
  const { biome, radius, rings, seed = 1, colonized = false, shielded = false } = opts
  const group = new THREE.Group()
  const def = BIOME_DEFS[biome]
  const tune = surfaceTune(biome)
  const [map, cloudsMap] = await Promise.all([loadTexture(planetMapPath(biome), true), loadTexture(cloudsPath(), true)])

  const bodyMat = new THREE.MeshStandardMaterial({
    map: map ?? null,
    bumpMap: map ?? null,
    bumpScale: tune.bump,
    roughness: tune.roughness,
    metalness: tune.metalness,
    color: map ? 0xffffff : def.color,
    envMapIntensity: 0.55,
  })
  if (biome === 'inferno') {
    bodyMat.emissive = new THREE.Color('#ff4a12')
    bodyMat.emissiveMap = map ?? null
    bodyMat.emissiveIntensity = 0.38
  }
  if (colonized && biome !== 'gas' && biome !== 'asteroid') {
    bodyMat.emissive = new THREE.Color('#ffd9a0')
    bodyMat.emissiveMap = makeNightLights(seed + 11)
    bodyMat.emissiveIntensity = biome === 'inferno' ? 0.16 : 0.22
  }
  const body = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 64), bodyMat)
  body.rotation.z = 0.18
  group.add(body)

  const cloudAlpha = cloudOpacity(biome)
  let clouds: THREE.Mesh | null = null
  if (cloudAlpha > 0) {
    clouds = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.028, 64, 64),
      new THREE.MeshStandardMaterial({
        map: cloudsMap ?? null,
        alphaMap: cloudsMap ?? null,
        color: 0xf4f7ff,
        transparent: true,
        opacity: cloudAlpha,
        depthWrite: false,
        roughness: 1,
        metalness: 0,
        envMapIntensity: 0.2,
      }),
    )
    group.add(clouds)
  }

  const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.085, 48, 32), atmosphereMaterial(def.atmosphere))
  group.add(atmosphere)

  if (rings || biome === 'gas') {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius * 1.38, radius * 2.22, 96),
      new THREE.MeshBasicMaterial({
        map: makeRingTexture(),
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        opacity: 0.82,
      }),
    )
    ring.rotation.x = Math.PI / 2.35
    group.add(ring)
  }

  let shield: THREE.Group | null = null
  if (shielded) {
    shield = new THREE.Group()
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.16, 32, 24),
      new THREE.MeshBasicMaterial({
        color: 0x5cefff,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    const geo = new THREE.IcosahedronGeometry(radius * 1.17, 2)
    const wire = new THREE.LineSegments(
      new THREE.WireframeGeometry(geo),
      new THREE.LineBasicMaterial({ color: 0x7ef0ff, transparent: true, opacity: 0.55 }),
    )
    geo.dispose()
    shield.add(dome, wire)
    shield.userData.dome = dome
    shield.userData.wire = wire
    group.add(shield)
  }

  group.userData.aaa = true
  group.userData.body = body
  group.userData.clouds = clouds
  group.userData.shield = shield
  group.userData.shieldFlash = 0
  return group
}

export function flashPlanetShield(group: THREE.Group) {
  group.userData.shieldFlash = 1
}

export function tickAaaPlanet(group: THREE.Group, dt: number) {
  const body = group.userData.body as THREE.Mesh | undefined
  const clouds = group.userData.clouds as THREE.Mesh | undefined
  const shield = group.userData.shield as THREE.Group | undefined
  if (body) body.rotation.y += dt * 0.12
  if (clouds) clouds.rotation.y += dt * 0.19
  if (shield) {
    shield.rotation.y -= dt * 0.08
    const flash = Math.max(0, ((group.userData.shieldFlash as number) ?? 0) - dt * 2.4)
    group.userData.shieldFlash = flash
    const dome = shield.userData.dome as THREE.Mesh | undefined
    const wire = shield.userData.wire as THREE.LineSegments | undefined
    if (dome) (dome.material as THREE.MeshBasicMaterial).opacity = 0.12 + flash * 0.55
    if (wire) (wire.material as THREE.LineBasicMaterial).opacity = 0.45 + flash * 0.5
  }
}

export function planetMapUrl(biome: BiomeId): string {
  return publicUrl(planetMapPath(biome))
}
