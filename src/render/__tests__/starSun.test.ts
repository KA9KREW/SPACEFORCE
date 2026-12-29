import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { GALAXY_STAR_CORE, GALAXY_STAR_CORE_DIM } from '../galaxySpace'
import {
  STAR_SUN_RIM_FRACTION,
  STAR_SUN_SEGMENTS_H,
  STAR_SUN_SEGMENTS_W,
  STAR_SUN_TIME_WRAP,
  createStarSunFallbackMaterial,
  createStarSunMesh,
  disposeStarSunCache,
  getStarSunGeometry,
  getStarSunMaterial,
  starSunTimeOffset,
  wrapStarSunTime,
} from '../starSun'

describe('galaxy star sun shader cores', () => {
  it('keeps the existing explored and dim core radii', () => {
    expect(getStarSunGeometry(GALAXY_STAR_CORE).parameters.radius).toBe(GALAXY_STAR_CORE)
    expect(getStarSunGeometry(GALAXY_STAR_CORE_DIM).parameters.radius).toBe(GALAXY_STAR_CORE_DIM)
    disposeStarSunCache()
  })

  it('uses a low sphere segment count and a rim no wider than 15% of the radius', () => {
    expect(STAR_SUN_SEGMENTS_W).toBeLessThanOrEqual(16)
    expect(STAR_SUN_SEGMENTS_H).toBeLessThanOrEqual(12)
    expect(STAR_SUN_RIM_FRACTION).toBeLessThanOrEqual(0.15)
    const geo = getStarSunGeometry(GALAXY_STAR_CORE)
    expect(geo.parameters.widthSegments).toBe(STAR_SUN_SEGMENTS_W)
    expect(geo.parameters.heightSegments).toBe(STAR_SUN_SEGMENTS_H)
    disposeStarSunCache()
  })

  it('shares one highp ShaderMaterial per star class with a mediump fallback', () => {
    const yellowA = getStarSunMaterial('yellow', '#ffe08a')
    const yellowB = getStarSunMaterial('yellow', '#ffe08a')
    const red = getStarSunMaterial('red', '#ff6a4a')
    expect(yellowA).toBe(yellowB)
    expect(yellowA).not.toBe(red)
    expect(yellowA).toBeInstanceOf(THREE.ShaderMaterial)
    expect(yellowA.precision).toBe('highp')
    expect(yellowA.fragmentShader).toContain('GL_FRAGMENT_PRECISION_HIGH')
    expect(yellowA.fragmentShader).toContain('precision highp float')
    expect(yellowA.fragmentShader).toContain('precision mediump float')
    expect(yellowA.fragmentShader).toContain('fbm')
    expect(yellowA.fragmentShader).toContain('mod(uTime + uTimeOffset')
    expect(yellowA.vertexShader).not.toContain('dFdx')
    expect(yellowA.fragmentShader).not.toContain('dFdx')
    expect(yellowA.fragmentShader).not.toMatch(/for\s*\(/)
    disposeStarSunCache()
  })

  it('wraps sun time so long sessions cannot grow unbounded uniforms', () => {
    expect(wrapStarSunTime(STAR_SUN_TIME_WRAP + 3.5)).toBeCloseTo(3.5)
    expect(wrapStarSunTime(-1)).toBeCloseTo(STAR_SUN_TIME_WRAP - 1)
  })

  it('falls back to a lit emissive sphere instead of a flat disc', () => {
    const mat = createStarSunFallbackMaterial('#ff6a4a', true)
    expect(mat).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(mat.transparent).toBe(false)
    expect(mat.depthWrite).toBe(true)
    expect(mat.emissiveIntensity).toBeGreaterThan(1)
    mat.dispose()
  })

  it('gives each star a distinct time offset so granulation does not pulse in sync', () => {
    const a = starSunTimeOffset('star-1')
    const b = starSunTimeOffset('star-2')
    expect(a).not.toBe(b)
    expect(starSunTimeOffset('star-1')).toBe(a)
    const mesh = createStarSunMesh({
      classId: 'yellow',
      color: '#ffe08a',
      radius: GALAXY_STAR_CORE,
      explored: true,
      starId: 'star-1',
      seed: 4.2,
    })
    expect(mesh.userData.timeOffset).toBe(a)
    expect(mesh.geometry).toBe(getStarSunGeometry(GALAXY_STAR_CORE))
    expect(mesh.material).toBe(getStarSunMaterial('yellow', '#ffe08a'))
    disposeStarSunCache()
  })

  it('draws an opaque depth-writing sun so close zoom cannot sort-flicker', () => {
    const mat = getStarSunMaterial('red', '#ff6a4a')
    expect(mat.transparent).toBe(false)
    expect(mat.depthWrite).toBe(true)
    expect(mat.depthTest).toBe(true)
    const mesh = createStarSunMesh({
      classId: 'red',
      color: '#ff6a4a',
      radius: GALAXY_STAR_CORE,
      explored: true,
      starId: 'nacre',
      seed: 1,
    })
    expect(mesh.renderOrder).toBe(0)
    expect(mesh.userData.opacity).toBe(1)
    disposeStarSunCache()
  })
})
