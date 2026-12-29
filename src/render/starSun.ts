import * as THREE from 'three'

/** Low tessellation: cheap on phones, still round at galaxy min zoom 1.5. */
export const STAR_SUN_SEGMENTS_W = 16
export const STAR_SUN_SEGMENTS_H = 12
/** Limb rim stays inside this fraction of the core radius. */
export const STAR_SUN_RIM_FRACTION = 0.15

const VERT = /* glsl */ `
precision mediump float;
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vObj;
void main() {
  vObj = position;
  vNormal = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`

const FRAG = /* glsl */ `
precision mediump float;
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vObj;
uniform vec3 uColor;
uniform float uTime;
uniform float uTimeOffset;
uniform float uOpacity;
uniform float uSeed;
uniform float uDim;

float hash13(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float valueNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash13(i);
  float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash13(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
}

float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  v += a * valueNoise(p);
  p = p * 2.07 + vec3(1.7, 9.2, 2.4);
  a *= 0.5;
  v += a * valueNoise(p);
  p = p * 2.03 + vec3(8.3, 2.8, 4.1);
  a *= 0.5;
  v += a * valueNoise(p);
  return v;
}

void main() {
  float t = uTime + uTimeOffset;
  vec3 dir = normalize(vObj);
  vec3 flow = vec3(uSeed * 0.17, uSeed * 0.09, -uSeed * 0.13);
  vec3 p = dir * 3.6 + flow;
  float n1 = fbm(p + vec3(t * 0.055, t * 0.038, -t * 0.031));
  float n2 = fbm(p * 1.85 + vec3(-t * 0.041, t * 0.062, t * 0.027) + 4.2);
  float gran = clamp(n1 * 0.62 + n2 * 0.38, 0.0, 1.0);
  float heat = smoothstep(0.28, 0.78, gran);

  vec3 hot = uColor * 1.22 + vec3(0.16, 0.10, 0.03);
  vec3 cool = uColor * vec3(0.62, 0.48, 0.40);
  vec3 col = mix(cool, hot, heat);
  col *= 0.90 + 0.16 * gran;

  float ndv = max(dot(normalize(vNormal), normalize(vView)), 0.0);
  float limb = pow(ndv, 0.52);
  col *= mix(0.30, 1.0, limb);
  vec3 limbTint = uColor * vec3(0.92, 0.48, 0.30);
  col = mix(limbTint * 0.55, col, limb);

  float fres = 1.0 - ndv;
  float rim = pow(fres, 5.2) * smoothstep(0.0, ${STAR_SUN_RIM_FRACTION.toFixed(2)}, fres + 0.02);
  float flicker = 0.90 + 0.10 * sin(t * 3.15 + gran * 5.4 + uSeed);
  col += mix(uColor, vec3(1.0, 0.92, 0.78), 0.28) * rim * 0.20 * flicker;

  col *= mix(0.62, 1.0, 1.0 - uDim);
  gl_FragColor = vec4(col, uOpacity);
}
`

type StarSunUniforms = {
  uColor: { value: THREE.Color }
  uTime: { value: number }
  uTimeOffset: { value: number }
  uOpacity: { value: number }
  uSeed: { value: number }
  uDim: { value: number }
}

const materialCache = new Map<string, THREE.ShaderMaterial>()
const geometryCache = new Map<string, THREE.SphereGeometry>()

export function starSunTimeOffset(starId: string): number {
  let hash = 2166136261
  for (let i = 0; i < starId.length; i += 1) {
    hash ^= starId.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return ((hash >>> 0) % 10000) / 10000 * Math.PI * 2
}

function geometryKey(radius: number): string {
  return radius.toFixed(3)
}

export function getStarSunGeometry(radius: number): THREE.SphereGeometry {
  const key = geometryKey(radius)
  const hit = geometryCache.get(key)
  if (hit) return hit
  const geo = new THREE.SphereGeometry(radius, STAR_SUN_SEGMENTS_W, STAR_SUN_SEGMENTS_H)
  geo.userData.retain = true
  geometryCache.set(key, geo)
  return geo
}

export function getStarSunMaterial(classId: string, color: THREE.ColorRepresentation): THREE.ShaderMaterial {
  const hit = materialCache.get(classId)
  if (hit) return hit
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uTime: { value: 0 },
      uTimeOffset: { value: 0 },
      uOpacity: { value: 1 },
      uSeed: { value: 0 },
      uDim: { value: 0 },
    } satisfies StarSunUniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: false,
    depthWrite: true,
    depthTest: true,
    opacity: 1,
    side: THREE.DoubleSide,
    precision: 'mediump',
  })
  mat.userData.retain = true
  materialCache.set(classId, mat)
  return mat
}

export function createStarSunMesh(opts: {
  classId: string
  color: THREE.ColorRepresentation
  radius: number
  explored: boolean
  starId: string
  seed: number
}): THREE.Mesh {
  const mesh = new THREE.Mesh(getStarSunGeometry(opts.radius), getStarSunMaterial(opts.classId, opts.color))
  mesh.userData.starSun = true
  mesh.userData.timeOffset = starSunTimeOffset(opts.starId)
  mesh.userData.seed = opts.seed
  mesh.userData.opacity = 1
  mesh.userData.dim = opts.explored ? 0 : 1
  mesh.renderOrder = 0
  mesh.onBeforeRender = (_renderer, _scene, _camera, _geometry, material) => {
    const mat = material as THREE.ShaderMaterial
    mat.uniforms.uTimeOffset.value = mesh.userData.timeOffset as number
    mat.uniforms.uSeed.value = mesh.userData.seed as number
    mat.uniforms.uOpacity.value = mesh.userData.opacity as number
    mat.uniforms.uDim.value = mesh.userData.dim as number
  }
  return mesh
}

export function tickStarSuns(time: number) {
  for (const mat of materialCache.values()) {
    mat.uniforms.uTime.value = time
  }
}

export function disposeStarSunCache() {
  for (const mat of materialCache.values()) mat.dispose()
  for (const geo of geometryCache.values()) geo.dispose()
  materialCache.clear()
  geometryCache.clear()
}
