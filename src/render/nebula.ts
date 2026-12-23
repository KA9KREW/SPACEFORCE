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
  for (int i = 0; i < 6; i++) {
    v += a * noise(p);
    p = p * 2.11 + 9.3;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 p = normalize(vPos);
  float n = fbm(p * 2.6 + vec3(uTime * 0.012, 0.0, uTime * 0.008));
  float m = fbm(p * 5.4 - vec3(0.0, uTime * 0.018, 0.0));
  float wisp = smoothstep(0.48, 0.78, n) * smoothstep(0.2, 0.7, m);
  float vein = pow(smoothstep(0.55, 0.92, m), 2.2);
  vec3 deep = vec3(0.008, 0.012, 0.03);
  vec3 teal = vec3(0.04, 0.16, 0.28);
  vec3 magenta = vec3(0.28, 0.05, 0.2);
  vec3 gold = vec3(0.22, 0.12, 0.05);
  vec3 col = deep;
  col = mix(col, teal, wisp * 0.85);
  col = mix(col, magenta, vein * 0.55);
  col += gold * pow(wisp, 3.0) * 0.25;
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
