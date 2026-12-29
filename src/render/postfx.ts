import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'

export type PostStack = {
  composer: EffectComposer
  bloom: UnrealBloomPass
  setSize: (width: number, height: number) => void
  render: () => void
  dispose: () => void
}

export function isMobileOrTouch(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.innerWidth <= 960 ||
    window.innerHeight <= 520 ||
    window.matchMedia('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0
  )
}

export function rendererPixelRatio(): number {
  const cap = isMobileOrTouch() ? 1.25 : 1.5
  return Math.min(window.devicePixelRatio || 1, cap)
}

export function bindWebGlRecovery(
  canvas: HTMLCanvasElement,
  onLost: () => void,
  onRestored: () => void,
): () => void {
  const lost = (event: Event) => {
    event.preventDefault()
    onLost()
  }
  const restored = () => onRestored()
  canvas.addEventListener('webglcontextlost', lost, false)
  canvas.addEventListener('webglcontextrestored', restored, false)
  return () => {
    canvas.removeEventListener('webglcontextlost', lost)
    canvas.removeEventListener('webglcontextrestored', restored)
  }
}

export function createRenderer(
  canvas: HTMLCanvasElement,
  opts: { logarithmicDepthBuffer?: boolean } = {},
): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isMobileOrTouch(),
    alpha: false,
    powerPreference: isMobileOrTouch() ? 'default' : 'high-performance',
    logarithmicDepthBuffer: Boolean(opts.logarithmicDepthBuffer),
  })
  renderer.setPixelRatio(rendererPixelRatio())
  renderer.toneMapping = THREE.AgXToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.setClearColor(0x03060f, 1)
  renderer.debug.checkShaderErrors = true
  return renderer
}

export function createPostStack(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  width: number,
  height: number,
): PostStack {
  const mobile = isMobileOrTouch() || window.innerWidth <= 960
  const target = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: 0,
    depthBuffer: true,
  })
  const composer = new EffectComposer(renderer, target)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    mobile ? 0.05 : 0.1,
    mobile ? 0.08 : 0.12,
    mobile ? 0.86 : 0.78,
  )
  composer.addPass(bloom)
  composer.addPass(new OutputPass())
  return {
    composer,
    bloom,
    setSize(w, h) {
      composer.setSize(w, h)
      bloom.setSize(w, h)
    },
    render() {
      composer.render()
    },
    dispose() {
      composer.dispose()
      target.dispose()
    },
  }
}
