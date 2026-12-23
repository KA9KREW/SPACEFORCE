import { ARMOR_BY_ID, COMPONENT_BY_ID, COMPUTER_BY_ID, HULL_BY_ID } from '../data'
import type { ComponentId, HullId } from '../data'
import { normalizeDesign } from './design'
import { colonyById, designStats, empireById, fleetById, logLine } from './query'
import type { GameState, ShipDesign } from './types'

export { banksFromWeapons, designBanks, flattenBanks, normalizeDesign } from './design'

export function starterDesigns(prefix: string): ShipDesign[] {
  return [
    normalizeDesign({
      id: `${prefix}-scout`,
      name: 'Picket Scout',
      hullId: 'scout',
      weapons: ['laser'],
      shield: null,
      drive: 'drive1',
      specials: [],
    }),
    normalizeDesign({
      id: `${prefix}-colony`,
      name: 'Seed Ark',
      hullId: 'colony',
      weapons: [],
      shield: null,
      drive: 'drive1',
      specials: ['colonyModule'],
    }),
    normalizeDesign({
      id: `${prefix}-outpost`,
      name: 'Claim Tender',
      hullId: 'outpost',
      weapons: [],
      shield: null,
      drive: 'drive1',
      specials: ['outpostModule'],
    }),
    normalizeDesign({
      id: `${prefix}-destroyer`,
      name: 'Line Destroyer',
      hullId: 'destroyer',
      weapons: ['laser', 'laser'],
      shield: 'shield1',
      drive: 'drive1',
      specials: ['assaultBay'],
    }),
  ]
}

export function designLegal(state: GameState, empireId: string, design: ShipDesign): string | null {
  const empire = empireById(state, empireId)
  const next = normalizeDesign(design)
  const hull = HULL_BY_ID[next.hullId]
  if (hull.requiredTech && !empire.techs.includes(hull.requiredTech)) return 'Hull locked'
  const parts: ComponentId[] = [...next.weapons, next.drive, ...next.specials]
  if (next.shield) parts.push(next.shield)
  for (const id of parts) {
    const comp = COMPONENT_BY_ID[id]
    if (comp.requiredTech && !empire.techs.includes(comp.requiredTech)) return `${comp.name} locked`
  }
  const armor = ARMOR_BY_ID[next.armor ?? 'titanium']
  if (armor.requiredTech && !empire.techs.includes(armor.requiredTech)) return `${armor.name} locked`
  const computer = COMPUTER_BY_ID[next.computer ?? 'none']
  if (computer.requiredTech && !empire.techs.includes(computer.requiredTech)) return `${computer.name} locked`
  if ((next.weaponBanks?.length ?? 0) > 4) return 'Maximum of 4 weapon banks'
  const stats = designStats(next, empire)
  if (stats.spaceUsed - stats.space > 0.05) return 'Not enough hull space'
  if (next.hullId === 'colony' && !next.specials.includes('colonyModule')) return 'Colony ships need a Colony Module'
  if (next.hullId === 'outpost' && !next.specials.includes('outpostModule')) return 'Outpost ships need an Outpost Module'
  if (next.weapons.includes('stellarConverter') && next.hullId !== 'titan' && next.hullId !== 'doomstar') {
    return 'Stellar Converter mounts only on Titans and Doom Stars'
  }
  return null
}

export function saveDesign(state: GameState, design: ShipDesign) {
  const empire = empireById(state, state.playerEmpireId)
  const next = normalizeDesign(design)
  const reason = designLegal(state, empire.id, next)
  if (reason) return
  const existing = empire.designs.findIndex((d) => d.id === next.id)
  if (existing >= 0) empire.designs[existing] = next
  else empire.designs.push(next)
}

export function deleteDesign(state: GameState, designId: string) {
  const empire = empireById(state, state.playerEmpireId)
  const design = empire.designs.find((d) => d.id === designId)
  if (!design) return
  if (empire.designs.length <= 1) {
    logLine(state, 'Keep at least one fleet design.')
    return
  }
  const inUse = state.fleets.some((fleet) => fleet.empireId === empire.id && fleet.ships.some((ship) => ship.designId === designId))
  const queued = state.colonies.some((colony) => colony.empireId === empire.id && colony.queue.some((item) => item.kind === 'ship' && item.designId === designId))
  if (inUse || queued) {
    logLine(state, `${design.name} is still in service.`)
    return
  }
  empire.designs = empire.designs.filter((d) => d.id !== designId)
  logLine(state, `Retired ${design.name}.`)
}

export function queueShip(state: GameState, colonyId: string, designId: string) {
  const colony = colonyById(state, colonyId)
  if (colony.empireId !== state.playerEmpireId) return
  const empire = empireById(state, colony.empireId)
  const design = empire.designs.find((d) => d.id === designId)
  if (!design) return
  if (design.hullId !== 'scout' && design.hullId !== 'colony' && design.hullId !== 'outpost' && !colony.buildings.includes('shipyard')) return
  const stats = designStats(design, empire)
  colony.queue.push({ kind: 'ship', designId, remaining: stats.cost })
}

export function hullUnlocked(techs: string[], hullId: HullId): boolean {
  const hull = HULL_BY_ID[hullId]
  return !hull.requiredTech || techs.includes(hull.requiredTech)
}

export function canRefitAt(state: GameState, fleetId: string): string | null {
  const fleet = fleetById(state, fleetId)
  if (fleet.empireId !== state.playerEmpireId || !fleet.starId || fleet.eta > 0) return 'Fleet must be in orbit'
  const colony = state.colonies.find((c) => c.starId === fleet.starId && c.empireId === state.playerEmpireId)
  if (!colony) return 'Need a friendly colony'
  if (!colony.buildings.includes('shipyard') && !colony.buildings.includes('starbase') && !colony.buildings.includes('battlestation') && !colony.buildings.includes('starFortress')) return 'Need a Shipyard or Star Base'
  return null
}

export function refitFleet(state: GameState, fleetId: string, designId: string) {
  const reason = canRefitAt(state, fleetId)
  if (reason) {
    logLine(state, reason)
    return
  }
  const fleet = fleetById(state, fleetId)
  const empire = empireById(state, fleet.empireId)
  const design = empire.designs.find((d) => d.id === designId)
  if (!design) return
  const legal = designLegal(state, empire.id, design)
  if (legal) {
    logLine(state, legal)
    return
  }
  let cost = 0
  const targets = fleet.ships.filter((s) => s.unitKind === 'ship' && s.hullId === design.hullId && s.designId !== design.id)
  if (targets.length === 0) {
    logLine(state, 'No matching hulls to refit.')
    return
  }
  for (const ship of targets) {
    const old = empire.designs.find((d) => d.id === ship.designId)
    const oldCost = old ? designStats(old, empire).cost : HULL_BY_ID[ship.hullId].cost
    cost += Math.max(8, designStats(design, empire).cost - oldCost)
  }
  if (empire.treasury < cost) {
    logLine(state, `Refit needs ${cost} treasury.`)
    return
  }
  empire.treasury -= cost
  const stats = designStats(design, empire)
  for (const ship of targets) {
    ship.designId = design.id
    ship.maxHp = stats.hp
    ship.hp = Math.min(ship.maxHp, Math.max(ship.hp, Math.round(ship.maxHp * 0.85)))
  }
  logLine(state, `Orbital refit upgraded ${targets.length} hulls to ${design.name} for ${cost}.`)
}
