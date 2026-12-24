import { LEADER_BY_ID, LEADERS } from '../data'
import { colonyById, empireById, fleetById, logLine } from './query'
import type { CrisisState, GameState, HiredLeader } from './types'

export { emptyEspionage } from './espionage'

export function emptyCrisis(enabled: boolean): CrisisState {
  return {
    enabled,
    opened: false,
    portalStarId: null,
    portalAlive: false,
    raids: 0,
    lastRaidTurn: 0,
  }
}

export function makeLeaderPool(): HiredLeader[] {
  return LEADERS.map((def) => ({
    defId: def.id,
    hired: false,
    assignedFleetId: null,
    assignedColonyId: null,
  }))
}

export function leaderByDef(state: GameState, defId: string): HiredLeader | undefined {
  return state.leaders.find((l) => l.defId === defId)
}

export function hireLeader(state: GameState, leaderId: string) {
  const def = LEADER_BY_ID[leaderId]
  const slot = leaderByDef(state, leaderId)
  if (!def || !slot || slot.hired) return
  const player = empireById(state, state.playerEmpireId)
  if (player.treasury < def.hireCost) {
    logLine(state, `Need ${def.hireCost} treasury to hire ${def.name}.`)
    return
  }
  player.treasury -= def.hireCost
  slot.hired = true
  logLine(state, `${def.name} accepted a commission as ${def.title}.`)
}

export function dismissLeader(state: GameState, leaderId: string) {
  const slot = leaderByDef(state, leaderId)
  if (!slot?.hired) return
  if (slot.assignedFleetId) {
    const fleet = state.fleets.find((f) => f.id === slot.assignedFleetId)
    if (fleet) fleet.admiralId = null
  }
  if (slot.assignedColonyId) {
    const colony = state.colonies.find((c) => c.id === slot.assignedColonyId)
    if (colony) colony.governorId = null
  }
  slot.hired = false
  slot.assignedFleetId = null
  slot.assignedColonyId = null
  const def = LEADER_BY_ID[leaderId]
  logLine(state, `${def?.name ?? 'Leader'} was dismissed.`)
}

export function assignAdmiral(state: GameState, leaderId: string, fleetId: string | null) {
  const slot = leaderByDef(state, leaderId)
  const def = LEADER_BY_ID[leaderId]
  if (!slot?.hired || def?.kind !== 'admiral') return
  if (slot.assignedFleetId) {
    const prev = state.fleets.find((f) => f.id === slot.assignedFleetId)
    if (prev) prev.admiralId = null
  }
  slot.assignedFleetId = null
  if (!fleetId) return
  const fleet = fleetById(state, fleetId)
  if (fleet.empireId !== state.playerEmpireId) return
  if (fleet.admiralId) {
    const other = leaderByDef(state, fleet.admiralId)
    if (other) other.assignedFleetId = null
  }
  fleet.admiralId = leaderId
  slot.assignedFleetId = fleet.id
  logLine(state, `${def.name} took command of ${fleet.name}.`)
}

export function assignGovernor(state: GameState, leaderId: string, colonyId: string | null) {
  const slot = leaderByDef(state, leaderId)
  const def = LEADER_BY_ID[leaderId]
  if (!slot?.hired || def?.kind !== 'governor') return
  if (slot.assignedColonyId) {
    const prev = state.colonies.find((c) => c.id === slot.assignedColonyId)
    if (prev) prev.governorId = null
  }
  slot.assignedColonyId = null
  if (!colonyId) return
  const colony = colonyById(state, colonyId)
  if (colony.empireId !== state.playerEmpireId) return
  if (colony.governorId) {
    const other = leaderByDef(state, colony.governorId)
    if (other) other.assignedColonyId = null
  }
  colony.governorId = leaderId
  slot.assignedColonyId = colony.id
  logLine(state, `${def.name} now governs the colony.`)
}

export function tickLeaderUpkeep(state: GameState) {
  const player = empireById(state, state.playerEmpireId)
  for (const slot of state.leaders) {
    if (!slot.hired) continue
    if (slot.assignedFleetId && !state.fleets.some((f) => f.id === slot.assignedFleetId)) slot.assignedFleetId = null
    if (slot.assignedColonyId) {
      const colony = state.colonies.find((c) => c.id === slot.assignedColonyId)
      if (!colony || colony.empireId !== player.id) {
        if (colony) colony.governorId = null
        slot.assignedColonyId = null
      }
    }
    const def = LEADER_BY_ID[slot.defId]
    if (!def) continue
    if (player.treasury >= def.upkeep) player.treasury -= def.upkeep
    else {
      dismissLeader(state, slot.defId)
      logLine(state, `${def.name} left service over unpaid upkeep.`)
    }
  }
}
