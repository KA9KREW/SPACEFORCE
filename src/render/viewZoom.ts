export const GALAXY_MIN_DISTANCE = 1.5
export const GALAXY_MAX_DISTANCE = 420
export const GALAXY_DEFAULT_CAMERA = { x: 0, y: 106, z: 72 }
export const COMBAT_DEFAULT_ZOOM = 1
export const COMBAT_MIN_ZOOM = 0.72
export const COMBAT_MAX_ZOOM = 2.4

export function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback
}

export function clampZoom(value: number, min: number, max: number, fallback: number): number {
  const safeMin = finiteOr(min, fallback)
  const safeMax = Math.max(safeMin, finiteOr(max, fallback))
  return Math.min(safeMax, Math.max(safeMin, finiteOr(value, fallback)))
}

export function clampGalaxyDistance(distance: number): number {
  return clampZoom(distance, GALAXY_MIN_DISTANCE, GALAXY_MAX_DISTANCE, GALAXY_DEFAULT_CAMERA.y)
}

export function clampCombatZoom(zoom: number): number {
  return clampZoom(zoom, COMBAT_MIN_ZOOM, COMBAT_MAX_ZOOM, COMBAT_DEFAULT_ZOOM)
}

export function sanitizeSavedViewFields(state: Record<string, unknown>): void {
  delete state.zoom
  delete state.camera
  delete state.combatZoom
  delete state.galaxyZoom
  delete state.galaxyCamera
  delete state.combatCamera
  delete state.viewZoom
}
