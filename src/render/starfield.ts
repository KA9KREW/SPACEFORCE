import * as THREE from 'three'

const VERT = /* glsl */ `
#include <logdepthbuf_pars_vertex>
attribute float aSize;
attribute vec3 aColor;
attribute float aPhase;
varying vec3 vColor;
varying float vPhase;
uniform float uTime;
uniform float uPixelRatio;
void main() {
  vColor = aColor;
  vPhase = aPhase;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float twinkle = 0.72 + 0.28 * sin(mod(uTime, 256.0) * 2.4 + aPhase);
  gl_PointSize = aSize * twinkle * uPixelRatio * (180.0 / max(1.0, -mv.z));
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}
`

const FRAG = /* glsl */ `
#include <logdepthbuf_pars_fragment>
varying vec3 vColor;
varying float vPhase;
uniform float uTime;
void main() {
  vec2 uv = gl_PointCoord - vec2(0.5);
  float d = length(uv);
  if (d > 0.5) discard;
  float core = smoothstep(0.5, 0.0, d);
  float glow = pow(core, 1.65);
  float twinkle = 0.78 + 0.22 * sin(mod(uTime, 256.0) * 3.1 + vPhase * 1.7);
  gl_FragColor = vec4(vColor * (0.55 + glow), glow * twinkle);
  #include <logdepthbuf_fragment>
}
`

function spectralTint(i: number): THREE.Color {
  const palette = [0x9bbcff, 0xa8c7ff, 0xe8f0ff, 0xfff4d2, 0xffe08a, 0xffb15a, 0xff8a6a, 0xffffff]
  return new THREE.Color(palette[i % palette.length])
}

function layer(count: number, radius: number, sizeMin: number, sizeMax: number) {
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  const phases = new Float32Array(count)
  for (let i = 0; i < count; i += 1) {
    const r = radius * (0.55 + Math.random() * 0.45)
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
    positions[i * 3 + 2] = r * Math.cos(phi)
    const c = spectralTint(i + Math.floor(Math.random() * 3))
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
    sizes[i] = sizeMin + Math.random() * (sizeMax - sizeMin)
    phases[i] = Math.random() * Math.PI * 2
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, window.innerWidth <= 960 ? 1.25 : 1.5) },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  return new THREE.Points(geo, mat)
}

export function createStarfield(): THREE.Group {
  const group = new THREE.Group()
  group.add(layer(2200, 860, 1.1, 2.4))
  group.add(layer(900, 620, 1.8, 3.6))
  group.add(layer(220, 420, 2.8, 5.2))
  return group
}

export function tickStarfield(group: THREE.Group, time: number) {
  group.children.forEach((child) => {
    const mat = (child as THREE.Points).material as THREE.ShaderMaterial
    mat.uniforms.uTime.value = time
  })
}

export function parallaxStarfield(group: THREE.Group, camera: THREE.Camera) {
  group.children.forEach((child, i) => {
    const factor = 0.02 + i * 0.015
    child.position.x = camera.position.x * factor
    child.position.y = camera.position.y * factor
  })
}
