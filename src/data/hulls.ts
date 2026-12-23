export type HullId = 'scout' | 'colony' | 'outpost' | 'destroyer' | 'cruiser' | 'battleship' | 'titan' | 'doomstar'

export type ChassisStyle = 0 | 1 | 2 | 3

export type HullDef = {
  id: HullId
  name: string
  cost: number
  hp: number
  armor: number
  space: number
  speed: number
  tacticalMove: number
  tacticalMoveMax: number
  requiredTech: string | null
  desc: string
}

export const CHASSIS_STYLES: { id: ChassisStyle; name: string; short: string }[] = [
  { id: 0, name: 'Vanguard', short: 'Vanguard' },
  { id: 1, name: 'Delta / Interceptor', short: 'Delta' },
  { id: 2, name: 'Twin-Hull Catamaran', short: 'Catamaran' },
  { id: 3, name: 'Monolith / Sovereign', short: 'Monolith' },
]

export const HULLS: HullDef[] = [
  { id: 'scout', name: 'Scout', cost: 20, hp: 18, armor: 0, space: 25, speed: 4, tacticalMove: 8, tacticalMoveMax: 9, requiredTech: null, desc: 'Fast picket with long legs and thin armor.' },
  { id: 'colony', name: 'Colony Ship', cost: 80, hp: 24, armor: 0, space: 20, speed: 2, tacticalMove: 5, tacticalMoveMax: 6, requiredTech: null, desc: 'Settler ark. Founds a colony on a habitable world.' },
  { id: 'outpost', name: 'Outpost Ship', cost: 45, hp: 20, armor: 0, space: 20, speed: 3, tacticalMove: 6, tacticalMoveMax: 7, requiredTech: null, desc: 'Cheap constructor. Plants an orbital outpost on any unowned body, including gas giants and belts.' },
  { id: 'destroyer', name: 'Destroyer', cost: 55, hp: 40, armor: 1, space: 60, speed: 3, tacticalMove: 6, tacticalMoveMax: 7, requiredTech: null, desc: 'Workhorse escort. Can carry a modest invasion cadre.' },
  { id: 'cruiser', name: 'Cruiser', cost: 110, hp: 80, armor: 2, space: 120, speed: 2.5, tacticalMove: 5, tacticalMoveMax: 6, requiredTech: 'reinforcedHull', desc: 'Line combatant with room for shields and batteries.' },
  { id: 'battleship', name: 'Battleship', cost: 200, hp: 140, armor: 3, space: 250, speed: 2, tacticalMove: 4, tacticalMoveMax: 5, requiredTech: 'capitalHull', desc: 'Fleet anchor. Slow, brutal, and expensive.' },
  { id: 'titan', name: 'Titan', cost: 420, hp: 280, armor: 5, space: 500, speed: 1.6, tacticalMove: 3, tacticalMoveMax: 4, requiredTech: 'titanHull', desc: 'Late-game dreadnought with a cavernous weapon bay.' },
  { id: 'doomstar', name: 'Doom Star', cost: 900, hp: 640, armor: 8, space: 1200, speed: 1.2, tacticalMove: 2, tacticalMoveMax: 3, requiredTech: 'doomStar', desc: 'Colossal battle-station hull. Fortress armor and a city of guns.' },
]

export const HULL_BY_ID: Record<HullId, HullDef> = Object.fromEntries(
  HULLS.map((h) => [h.id, h]),
) as Record<HullId, HullDef>

export function isChassisStyle(value: unknown): value is ChassisStyle {
  return value === 0 || value === 1 || value === 2 || value === 3
}

export function isCivilianHull(hullId: HullId): boolean {
  return hullId === 'scout' || hullId === 'colony' || hullId === 'outpost'
}
