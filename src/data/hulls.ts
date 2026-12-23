export type HullId = 'scout' | 'colony' | 'outpost' | 'destroyer' | 'cruiser' | 'battleship'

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

export const HULLS: HullDef[] = [
  { id: 'scout', name: 'Scout', cost: 20, hp: 8, armor: 0, space: 2, speed: 4, tacticalMove: 8, tacticalMoveMax: 9, requiredTech: null, desc: 'Fast picket with long legs and thin armor.' },
  { id: 'colony', name: 'Colony Ship', cost: 80, hp: 12, armor: 0, space: 1, speed: 2, tacticalMove: 5, tacticalMoveMax: 6, requiredTech: null, desc: 'Settler ark. Founds a colony on a habitable world.' },
  { id: 'outpost', name: 'Outpost Ship', cost: 45, hp: 10, armor: 0, space: 1, speed: 3, tacticalMove: 6, tacticalMoveMax: 7, requiredTech: null, desc: 'Cheap constructor. Plants an orbital outpost on any unowned body, including gas giants and belts.' },
  { id: 'destroyer', name: 'Destroyer', cost: 55, hp: 22, armor: 1, space: 4, speed: 3, tacticalMove: 6, tacticalMoveMax: 7, requiredTech: null, desc: 'Workhorse escort. Can carry a modest invasion cadre.' },
  { id: 'cruiser', name: 'Cruiser', cost: 110, hp: 40, armor: 2, space: 7, speed: 2.5, tacticalMove: 5, tacticalMoveMax: 6, requiredTech: 'reinforcedHull', desc: 'Line combatant with room for shields and batteries.' },
  { id: 'battleship', name: 'Battleship', cost: 200, hp: 70, armor: 3, space: 11, speed: 2, tacticalMove: 4, tacticalMoveMax: 5, requiredTech: 'capitalHull', desc: 'Fleet anchor. Slow, brutal, and expensive.' },
]

export const HULL_BY_ID: Record<HullId, HullDef> = Object.fromEntries(
  HULLS.map((h) => [h.id, h]),
) as Record<HullId, HullDef>

export function isCivilianHull(hullId: HullId): boolean {
  return hullId === 'scout' || hullId === 'colony' || hullId === 'outpost'
}
