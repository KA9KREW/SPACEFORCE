export type HullId =
  | 'scout'
  | 'colony'
  | 'destroyer'
  | 'cruiser'
  | 'battleship'
  | 'guardian'
  | 'shard'
  | 'leviathan'

export type HullDef = {
  id: HullId
  name: string
  cost: number
  hp: number
  space: number
  speed: number
  requiredTech: string | null
  desc: string
  monster?: boolean
}

export const HULLS: HullDef[] = [
  { id: 'scout', name: 'Scout', cost: 20, hp: 8, space: 2, speed: 4, requiredTech: null, desc: 'Fast picket with long legs and thin armor.' },
  { id: 'colony', name: 'Colony Ship', cost: 80, hp: 12, space: 1, speed: 2, requiredTech: null, desc: 'Settler ark. Founds a colony on a habitable world.' },
  { id: 'destroyer', name: 'Destroyer', cost: 55, hp: 22, space: 4, speed: 3, requiredTech: null, desc: 'Workhorse escort. Can carry a modest invasion cadre.' },
  { id: 'cruiser', name: 'Cruiser', cost: 110, hp: 40, space: 7, speed: 2.5, requiredTech: 'reinforcedHull', desc: 'Line combatant with room for shields and batteries.' },
  { id: 'battleship', name: 'Battleship', cost: 200, hp: 70, space: 11, speed: 2, requiredTech: 'capitalHull', desc: 'Fleet anchor. Slow, brutal, and expensive.' },
  { id: 'guardian', name: 'Ancient Guardian', cost: 0, hp: 96, space: 12, speed: 2, requiredTech: null, desc: 'Vault sentinel. Relic guns and a singing core.', monster: true },
  { id: 'shard', name: 'Crystalline Shard', cost: 0, hp: 54, space: 8, speed: 3, requiredTech: null, desc: 'Living crystal hunter. Facets flare under fire.', monster: true },
  { id: 'leviathan', name: 'Void Leviathan', cost: 0, hp: 78, space: 10, speed: 2.4, requiredTech: null, desc: 'Deep-space predator. Tentacles lash across the grid.', monster: true },
]

export const HULL_BY_ID: Record<HullId, HullDef> = Object.fromEntries(
  HULLS.map((h) => [h.id, h]),
) as Record<HullId, HullDef>

export const PLAYABLE_HULLS = HULLS.filter((h) => !h.monster)

export function isMonsterHull(hullId: HullId): boolean {
  return Boolean(HULL_BY_ID[hullId]?.monster)
}
