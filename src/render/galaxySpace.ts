/** Render-only scale: 1 gameplay parsec maps to this many world units. Sim coords stay unchanged. */
export const GALAXY_RENDER_SCALE = 3.2

export type GalaxyGamePoint = { x: number; y: number; z?: number }
export type GalaxyWorldPoint = { x: number; y: number; z: number }

export function parsecsToWorld(parsecs: number): number {
  return parsecs * GALAXY_RENDER_SCALE
}

export function gameToWorld(point: GalaxyGamePoint, width: number, height: number): GalaxyWorldPoint {
  return {
    x: (point.x - width / 2) * GALAXY_RENDER_SCALE,
    y: (point.z ?? 0) * 0.35,
    z: (point.y - height / 2) * GALAXY_RENDER_SCALE,
  }
}

export function worldDistance(a: GalaxyWorldPoint, b: GalaxyWorldPoint): number {
  return Math.hypot(a.x - b.x, a.z - b.z)
}

export function galaxyWorldHalfExtent(width: number, height: number): { x: number; z: number } {
  return { x: (width / 2) * GALAXY_RENDER_SCALE, z: (height / 2) * GALAXY_RENDER_SCALE }
}

export function galaxyDefaultCamera(width: number, height: number): { x: number; y: number; z: number } {
  const span = Math.max(width, height) * GALAXY_RENDER_SCALE
  return { x: 0, y: span * 0.92, z: span * 0.62 }
}

export function galaxyMaxDistance(width: number, height: number): number {
  return Math.max(width, height) * GALAXY_RENDER_SCALE * 1.7
}

export const GALAXY_STAR_CORE = 0.58
export const GALAXY_STAR_CORE_DIM = 0.4
export const GALAXY_PLANET_RADIUS = 0.24
export const GALAXY_PLANET_RADIUS_COLONY = 0.28
/** Atmosphere shell on galaxy planets; keep this outside the sun core. */
export const GALAXY_PLANET_ATMO_SCALE = 1.085
export const GALAXY_PLANET_OFFSET = { x: 1.18, y: 0.04, z: 0.16 }

export function galaxyPlanetOffsetDistance(): number {
  return Math.hypot(GALAXY_PLANET_OFFSET.x, GALAXY_PLANET_OFFSET.y, GALAXY_PLANET_OFFSET.z)
}

export function galaxyPlanetSunClearance(): number {
  const planetShell = GALAXY_PLANET_RADIUS_COLONY * GALAXY_PLANET_ATMO_SCALE
  return galaxyPlanetOffsetDistance() - GALAXY_STAR_CORE - planetShell
}
export const GALAXY_FLEET_OFFSET = { x: -1.28, y: 0.2, z: 0 }
export const GALAXY_SHIP_SCALE = 0.38
export const GALAXY_TRANSPORT_SCALE = 0.3
export const GALAXY_PICK_RADIUS = 1.2
export const GALAXY_FLEET_PICK_RADIUS = 0.72
