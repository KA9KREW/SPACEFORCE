import * as THREE from 'three'
import { ASSETS, ENVIRONMENT_DEFS, type EnvironmentId } from '../data'

export type PlanetMeshOptions = {
  biome: EnvironmentId
  radius: number
  rings?: boolean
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

function planetMapPath(biome: EnvironmentId): string {
  const maps = (ASSETS as { planetMaps?: Record<string, string> }).planetMaps ?? {}
  const def = ENVIRONMENT_DEFS[biome]
  return maps[biome] ?? maps[def.map] ?? maps.terran ?? 'assets/planets/terran.webp'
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

function surfaceTune(biome: EnvironmentId) {
  if (biome === 'ocean') return { roughness: 0.28, metalness: 0.22, bump: 0.045 }
  if (biome === 'terran' || biome === 'jungle') return { roughness: 0.46, metalness: 0.08, bump: 0.07 }
  if (biome === 'inferno') return { roughness: 0.7, metalness: 0.14, bump: 0.11 }
  if (biome === 'barren' || biome === 'radiated' || biome === 'dead') return { roughness: 0.9, metalness: 0.05, bump: 0.12 }
  if (biome === 'toxic') return { roughness: 0.74, metalness: 0.06, bump: 0.08 }
  return { roughness: 0.78, metalness: 0.06, bump: 0.09 }
}

function cloudOpacity(biome: EnvironmentId) {
  if (biome === 'barren' || biome === 'inferno' || biome === 'dead' || biome === 'radiated') return 0
  if (biome === 'ocean') return 0.16
  return 0.28
}

export async function createAaaPlanetMesh(opts: PlanetMeshOptions): Promise<THREE.Group> {
  const { biome, radius, seed = 1, colonized = false, shielded = false } = opts
  const group = new THREE.Group()
  const def = ENVIRONMENT_DEFS[biome]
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
  if (colonized) {
    bodyMat.emissive = new THREE.Color('#ffd9a0')
    bodyMat.emissiveMap = makeNightLights(seed + 11)
    bodyMat.emissiveIntensity = biome === 'inferno' ? 0.16 : 0.22
  }
  const body = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 48), bodyMat)
  body.rotation.z = 0.18
  group.add(body)

  const cloudAlpha = cloudOpacity(biome)
  let clouds: THREE.Mesh | null = null
  if (cloudAlpha > 0) {
    clouds = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.028, 32, 32),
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

  const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.085, 32, 24), atmosphereMaterial(def.atmosphere))
  group.add(atmosphere)

  let shield: THREE.Group | null = null
  if (shielded) {
    shield = new THREE.Group()
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.16, 24, 16),
      new THREE.MeshBasicMaterial({
        color: 0x5cefff,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    shield.add(dome)
    shield.userData.dome = dome
    group.add(shield)
  }

  if (opts.rings) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.48, radius * 0.028, 8, 72),
      new THREE.MeshBasicMaterial({
        color: shielded ? 0x7af0ff : 0xcbb892,
        transparent: true,
        opacity: shielded ? 0.42 : 0.28,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    )
    ring.rotation.x = Math.PI / 2.35
    ring.rotation.z = 0.18
    group.add(ring)
    group.userData.ring = ring
  }

  group.userData.aaa = true
  group.userData.body = body
  group.userData.clouds = clouds
  group.userData.shield = shield
  group.userData.shieldFlash = 0
  return group
}

export function tickAaaPlanet(group: THREE.Group, dt: number) {
  const body = group.userData.body as THREE.Mesh | undefined
  const clouds = group.userData.clouds as THREE.Mesh | undefined
  const shield = group.userData.shield as THREE.Group | undefined
  const ring = group.userData.ring as THREE.Mesh | undefined
  if (body) body.rotation.y += dt * 0.12
  if (clouds) clouds.rotation.y += dt * 0.19
  if (ring) ring.rotation.z += dt * 0.04
  if (shield) {
    const dome = shield.userData.dome as THREE.Mesh | undefined
    const mat = dome?.material as THREE.MeshBasicMaterial | undefined
    if (mat) {
      const pulse = 0.1 + 0.07 * (0.5 + 0.5 * Math.sin(performance.now() * 0.0034))
      mat.opacity = pulse
    }
    shield.rotation.y += dt * 0.08
  }
}

export function planetMapUrl(biome: EnvironmentId): string {
  return publicUrl(planetMapPath(biome))
}
