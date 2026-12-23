import { COMPONENT_BY_ID, HULL_BY_ID } from '../data'
import type { ComponentId, HullId } from '../data'
import { colonyById, designStats, empireById } from './query'
import type { GameState, ShipDesign } from './types'

export function starterDesigns(prefix: string): ShipDesign[] {
  return [
    {
      id: `${prefix}-scout`,
      name: 'Picket Scout',
      hullId: 'scout',
      weapons: ['laser'],
      shield: null,
      drive: 'drive1',
      specials: [],
    },
    {
      id: `${prefix}-colony`,
      name: 'Seed Ark',
      hullId: 'colony',
      weapons: [],
      shield: null,
      drive: 'drive1',
      specials: ['colonyModule'],
    },
    {
      id: `${prefix}-destroyer`,
      name: 'Line Destroyer',
      hullId: 'destroyer',
      weapons: ['laser', 'laser'],
      shield: 'shield1',
      drive: 'drive1',
      specials: ['assaultBay'],
    },
  ]
}

export function designLegal(state: GameState, empireId: string, design: ShipDesign): string | null {
  const empire = empireById(state, empireId)
  const hull = HULL_BY_ID[design.hullId]
  if (hull.requiredTech && !empire.techs.includes(hull.requiredTech)) return 'Hull locked'
  const parts: ComponentId[] = [...design.weapons, design.drive, ...design.specials]
  if (design.shield) parts.push(design.shield)
  for (const id of parts) {
    const comp = COMPONENT_BY_ID[id]
    if (comp.requiredTech && !empire.techs.includes(comp.requiredTech)) return `${comp.name} locked`
  }
  const stats = designStats(design, empire)
  if (stats.spaceUsed > stats.space) return 'Not enough hull space'
  if (design.hullId === 'colony' && !design.specials.includes('colonyModule')) return 'Colony ships need a Colony Module'
  return null
}

export function saveDesign(state: GameState, design: ShipDesign) {
  const empire = empireById(state, state.playerEmpireId)
  const reason = designLegal(state, empire.id, design)
  if (reason) return
  const existing = empire.designs.findIndex((d) => d.id === design.id)
  if (existing >= 0) empire.designs[existing] = design
  else empire.designs.push(design)
}

export function queueShip(state: GameState, colonyId: string, designId: string) {
  const colony = colonyById(state, colonyId)
  if (colony.empireId !== state.playerEmpireId) return
  const empire = empireById(state, colony.empireId)
  const design = empire.designs.find((d) => d.id === designId)
  if (!design) return
  if (design.hullId !== 'scout' && design.hullId !== 'colony' && !colony.buildings.includes('shipyard')) return
  const stats = designStats(design, empire)
  colony.queue.push({ kind: 'ship', designId, remaining: stats.cost })
}

export function hullUnlocked(techs: string[], hullId: HullId): boolean {
  const hull = HULL_BY_ID[hullId]
  return !hull.requiredTech || techs.includes(hull.requiredTech)
}
