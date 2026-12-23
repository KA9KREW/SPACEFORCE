import * as THREE from 'three'
import { BIOME_DEFS, type BiomeId } from '../data'

function hex(color: string) {
  return new THREE.Color(color)
}

export function makeBiomeTexture(biome: BiomeId, seed = 1): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const def = BIOME_DEFS[biome]
  ctx.fillStyle = def.color
  ctx.fillRect(0, 0, 512, 256)
  for (let i = 0; i < 900; i += 1) {
    const x = (Math.sin(i * 12.9898 + seed) * 0.5 + 0.5) * 512
    const y = (Math.sin(i * 78.233 + seed * 1.7) * 0.5 + 0.5) * 256
    const r = 4 + ((i * 17) % 28)
    ctx.fillStyle = i % 3 === 0 ? def.atmosphere : '#00000033'
    ctx.globalAlpha = 0.12 + ((i * 13) % 20) / 80
    ctx.beginPath()
    ctx.ellipse(x, y, r, r * 0.55, i, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
  if (biome === 'terran' || biome === 'ocean') {
    ctx.fillStyle = '#2f7a45aa'
    for (let i = 0; i < 18; i += 1) {
      ctx.beginPath()
      ctx.ellipse(40 + i * 26, 80 + (i % 5) * 22, 28, 14, 0.4, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function createPlanetMesh(biome: BiomeId, radius: number, rings: boolean, seed = 1): THREE.Group {
  const group = new THREE.Group()
  const def = BIOME_DEFS[biome]
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 48, 32),
    new THREE.MeshStandardMaterial({
      map: makeBiomeTexture(biome, seed),
      roughness: 0.72,
      metalness: biome === 'radiated' ? 0.25 : 0.05,
    }),
  )
  body.rotation.z = 0.2
  group.add(body)

  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.06, 32, 24),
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
          float fres = pow(1.0 - abs(dot(vNormal, vView)), 2.4);
          gl_FragColor = vec4(uColor, fres * 0.85);
        }
      `,
    }),
  )
  group.add(atmosphere)

  if (rings) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius * 1.35, radius * 2.05, 64),
      new THREE.MeshBasicMaterial({
        color: hex(def.atmosphere),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
      }),
    )
    ring.rotation.x = Math.PI / 2.4
    group.add(ring)
  }
  group.userData.body = body
  return group
}

export function tickPlanet(group: THREE.Group, dt: number) {
  const body = group.userData.body as THREE.Mesh | undefined
  if (body) body.rotation.y += dt * 0.15
}
