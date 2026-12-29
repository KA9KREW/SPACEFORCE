import { empireById } from './query'
import type { Empire, GameState } from './types'

const BUILTIN_SHIPS = new Set(['transport', 'guardian'])

/** 1oom game_design_scrap: refund 1/4 cost and remove every ship of that design. */
export function scrapEmpireDesign(state: GameState, empire: Empire, designId: string): void {
  const design = empire.designs.find((item) => item.id === designId)
  if (!design || empire.designs.length <= 1) return
  let refund = 0
  for (const fleet of state.fleets) {
    if (fleet.ownerId !== empire.id) continue
    const count = fleet.ships[design.id] ?? 0
    refund += Math.floor(design.cost * count * 0.25)
    delete fleet.ships[design.id]
  }
  empire.treasury += refund
  empire.designs = empire.designs.filter((item) => item.id !== design.id)
  state.fleets = state.fleets.filter((fleet) => fleet.ownerId === 'guardian' || Object.values(fleet.ships).some((n) => n > 0))
  const fallback = empire.designs.find((item) => item.weapons.length > 0)?.id ?? empire.designs[0]?.id ?? ''
  for (const colony of state.colonies) {
    if (colony.ownerId === empire.id && colony.buildDesignId === design.id) colony.buildDesignId = fallback
  }
}

/**
 * Drop ships whose design no longer exists so combat never sees unbattleable hulls.
 * Called on load (sanitizeLoadedGame) and after AI scrap.
 */
/** Drop empty fleets, zero counts, and unbounded notice queues so long games stay compact. */
export function compactCampaign(state: GameState): void {
  sanitizeOrphanShips(state)
  for (const fleet of state.fleets) {
    for (const [designId, count] of Object.entries(fleet.ships)) {
      if (!Number.isFinite(count) || count <= 0) delete fleet.ships[designId]
    }
  }
  state.fleets = state.fleets.filter((fleet) => fleet.ownerId === 'guardian' || Object.values(fleet.ships).some((n) => n > 0))
  if (state.events.length > 12) state.events = state.events.slice(-12)
  if ((state.gnnQueue?.length ?? 0) > 8) state.gnnQueue = state.gnnQueue.slice(-8)
  if ((state.spyQueue?.length ?? 0) > 8) state.spyQueue = state.spyQueue.slice(-8)
  if ((state.techQueue?.length ?? 0) > 8) state.techQueue = state.techQueue.slice(-8)
}

export function sanitizeOrphanShips(state: GameState): void {
  for (const fleet of state.fleets) {
    if (fleet.ownerId === 'guardian') continue
    const empire = empireById(state, fleet.ownerId)
    if (!empire) continue
    const known = new Set(empire.designs.map((design) => design.id))
    for (const designId of Object.keys(fleet.ships)) {
      if (BUILTIN_SHIPS.has(designId) || known.has(designId)) continue
      delete fleet.ships[designId]
    }
  }
  state.fleets = state.fleets.filter((fleet) => fleet.ownerId === 'guardian' || Object.values(fleet.ships).some((n) => n > 0))
  for (const colony of state.colonies) {
    const empire = empireById(state, colony.ownerId)
    if (!empire) continue
    if (empire.designs.some((design) => design.id === colony.buildDesignId)) continue
    colony.buildDesignId = empire.designs.find((design) => design.weapons.length > 0)?.id ?? empire.designs[0]?.id ?? colony.buildDesignId
  }
}
