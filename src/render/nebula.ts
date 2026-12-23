import * as THREE from 'three'

const VERT = /* glsl */ `
varying vec3 vPos;
void main() {
  vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const FRAG = /* glsl */ `
precision highp float;
varying vec3 vPos;
uniform float uTime;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.03 + 11.7;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 p = normalize(vPos);
  float n = fbm(p * 3.2 + vec3(uTime * 0.015, 0.0, uTime * 0.01));
  float m = fbm(p * 6.0 - vec3(0.0, uTime * 0.02, 0.0));
  vec3 deep = vec3(0.015, 0.02, 0.06);
  vec3 teal = vec3(0.05, 0.18, 0.28);
  vec3 magenta = vec3(0.22, 0.05, 0.18);
  vec3 col = mix(deep, teal, smoothstep(0.35, 0.8, n));
  col = mix(col, magenta, smoothstep(0.55, 0.95, m) * 0.55);
  gl_FragColor = vec4(col, 1.0);
}
`

export function createNebula(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(420, 48, 32)
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.BackSide,
    depthWrite: false,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.frustumCulled = false
  return mesh
}

export function tickNebula(mesh: THREE.Mesh, time: number) {
  const mat = mesh.material as THREE.ShaderMaterial
  mat.uniforms.uTime.value = time
}
