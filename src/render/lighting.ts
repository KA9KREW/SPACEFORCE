import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

export function applyPbrLighting(scene: THREE.Scene, renderer: THREE.WebGLRenderer, exposure = 1.18) {
  renderer.toneMappingExposure = exposure
  const hemi = new THREE.HemisphereLight(0xc9ddff, 0x1a2230, 0.92)
  const key = new THREE.DirectionalLight(0xffe6c4, 2.25)
  key.position.set(5.4, 8.2, 3.6)
  const rim = new THREE.DirectionalLight(0x7ecbff, 1.45)
  rim.position.set(-6.5, 2.8, -5.4)
  const fill = new THREE.DirectionalLight(0x9eb6d8, 0.55)
  fill.position.set(-2.2, 1.4, 4.8)
  scene.add(hemi, key, rim, fill)

  const pmrem = new THREE.PMREMGenerator(renderer)
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = env
  pmrem.dispose()
  return { hemi, key, rim, fill, env }
}
