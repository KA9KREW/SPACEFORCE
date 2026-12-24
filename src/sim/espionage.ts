import {
  SPY_ASSIGN_MAX,
  SPY_DEFENSE_MAX,
  SPY_HIRE_COST,
  SPY_MODE_BY_ID,
  SPY_POOL_MAX,
  SPY_UPKEEP,
  hasTrait,
  missionToMode,
  modeToMission,
  type SpyMissionId,
  type SpyMode,
} from '../data'
import { enqueueTechCutscene, grantEmpireTech } from './cutscenes'
import { setRelation, getRelation } from './diplomacy'
import { empireById, logLine, planetById } from './query'
import { pushMilestone } from './news'
import { Rng } from './rng'
import { isHostileNpc } from './techEffects'
import type { GameState, SpyAssignment } from './types'

export function emptyEspionage(): GameState['espionage'] {
  return { counterIntel: 1, networks: [], pool: 2, defense: 1, assignments: [] }
}

export function hydrateEspionage(raw: GameState['espionage'] | undefined): GameState['espionage'] {
  const next = raw ?? emptyEspionage()
  next.networks ??= []
  next.counterIntel ??= 1
  next.assignments ??= []
  if (next.defense == null) next.defense = next.counterIntel
  if (next.pool == null) next.pool = 0
  if (next.assignments.length === 0 && next.networks.length > 0) {
    next.assignments = next.networks
      .filter((n) => n.strength > 0)
      .map((n) => ({
        targetEmpireId: n.targetEmpireId,
        spies: Math.max(0, Math.round(n.strength)),
        mode: missionToMode(n.mission),
      }))
  }
  syncLegacyEspionage({ espionage: next } as GameState)
  return next
}

export function syncLegacyEspionage(state: GameState) {
  const spy = state.espionage
  spy.defense = Math.max(0, Math.round(spy.defense ?? spy.counterIntel ?? 0))
  spy.pool = Math.max(0, Math.round(spy.pool ?? 0))
  spy.assignments = (spy.assignments ?? []).filter((a) => a.spies > 0)
  spy.counterIntel = spy.defense
  spy.networks = spy.assignments.map((a) => ({
    targetEmpireId: a.targetEmpireId,
    strength: a.spies,
    mission: modeToMission(a.mode),
  }))
}

function assignedSpies(state: GameState) {
  return state.espionage.assignments.reduce((sum, a) => sum + a.spies, 0)
}

function totalSpies(state: GameState) {
  return state.espionage.pool + state.espionage.defense + assignedSpies(state)
}

export function setCounterIntel(state: GameState, value: number) {
  setSpyDefense(state, value)
}

export function setSpyDefense(state: GameState, value: number) {
  hydrateEspionage(state.espionage)
  const want = Math.max(0, Math.min(SPY_DEFENSE_MAX, Math.round(value)))
  const current = state.espionage.defense
  if (want > current) {
    const take = Math.min(want - current, state.espionage.pool)
    state.espionage.pool -= take
    state.espionage.defense += take
  } else if (want < current) {
    const give = current - want
    state.espionage.defense -= give
    state.espionage.pool += give
  }
  syncLegacyEspionage(state)
}

export function hireSpy(state: GameState) {
  hydrateEspionage(state.espionage)
  const player = empireById(state, state.playerEmpireId)
  if (totalSpies(state) >= SPY_POOL_MAX) {
    logLine(state, 'Spy rolls are full.')
    return
  }
  if (player.treasury < SPY_HIRE_COST) {
    logLine(state, `Need ${SPY_HIRE_COST} BC to train a spy.`)
    return
  }
  player.treasury -= SPY_HIRE_COST
  state.espionage.pool += 1
  syncLegacyEspionage(state)
  logLine(state, `Trained a spy for ${SPY_HIRE_COST} BC.`)
}

export function setSpyNetwork(state: GameState, targetEmpireId: string, strength: number, mission: SpyMissionId) {
  setSpyAssignment(state, targetEmpireId, strength, missionToMode(mission))
}

export function setSpyAssignment(state: GameState, targetEmpireId: string, spies: number, mode: SpyMode) {
  hydrateEspionage(state.espionage)
  const target = state.empires.find((e) => e.id === targetEmpireId)
  if (!target || target.isPlayer || isHostileNpc(target.factionId) || !target.alive) return
  if (!state.metEmpireIds.includes(targetEmpireId)) return
  const want = Math.max(0, Math.min(SPY_ASSIGN_MAX, Math.round(spies)))
  const existing = state.espionage.assignments.find((n) => n.targetEmpireId === targetEmpireId)
  const current = existing?.spies ?? 0
  if (want > current) {
    const take = Math.min(want - current, state.espionage.pool)
    if (existing) {
      existing.spies += take
      existing.mode = mode
    } else if (take > 0) {
      state.espionage.assignments.push({ targetEmpireId, spies: take, mode })
    }
  } else if (want < current && existing) {
    const give = current - want
    existing.spies -= give
    state.espionage.pool += give
    existing.mode = mode
  } else if (existing) {
    existing.mode = mode
  }
  state.espionage.assignments = state.espionage.assignments.filter((a) => a.spies > 0)
  syncLegacyEspionage(state)
}

function rivalCounterIntel(state: GameState, empireId: string) {
  const empire = empireById(state, empireId)
  return 1 + Math.floor(empire.techs.length / 6) + (state.options.difficulty === 'hard' ? 1 : 0)
}

function stealableTechs(sourceTechs: string[], thiefTechs: string[]) {
  return sourceTechs.filter((id) => !thiefTechs.includes(id) && id !== 'ancientRelic')
}

function stealTech(state: GameState, targetId: string, rng: Rng) {
  const player = empireById(state, state.playerEmpireId)
  const target = empireById(state, targetId)
  const unknown = stealableTechs(target.techs, player.techs)
  if (!unknown.length) return { detail: 'the labs were already aligned', techId: null as string | null }
  const pick = rng.pick(unknown)
  grantEmpireTech(state, player.id, pick)
  player.research += 20
  return { detail: `stole ${pick}`, techId: pick }
}

function sabotage(state: GameState, targetId: string, rng: Rng) {
  const colonies = state.colonies.filter((c) => c.empireId === targetId)
  if (colonies.length === 0) return { detail: 'found no industry to wreck', colonyName: null as string | null, planetId: null as string | null, biome: null as GameState['stars'][0]['planets'][0]['biome'] | null }
  const colony = rng.pick(colonies)
  const planet = planetById(state, colony.planetId)
  if ((colony.buildings.includes('starFortress') || colony.buildings.includes('battlestation') || colony.buildings.includes('starbase')) && rng.chance(0.45)) {
    colony.buildings = colony.buildings.filter((b) => b !== 'starbase' && b !== 'battlestation' && b !== 'starFortress')
    return { detail: `destroyed the orbital defenses at ${planet.name}`, colonyName: planet.name, planetId: planet.id, biome: planet.biome }
  }
  if (colony.buildings.includes('missile')) {
    colony.buildings = colony.buildings.filter((b) => b !== 'missile')
    return { detail: `silenced missile bases at ${planet.name}`, colonyName: planet.name, planetId: planet.id, biome: planet.biome }
  }
  if (colony.buildings.includes('planetaryShield') && rng.chance(0.4)) {
    colony.buildings = colony.buildings.filter((b) => b !== 'planetaryShield')
    return { detail: `collapsed the planetary shield at ${planet.name}`, colonyName: planet.name, planetId: planet.id, biome: planet.biome }
  }
  const wreckable = colony.buildings.filter((b) => b !== 'shipyard')
  if (wreckable.length) {
    const building = rng.pick(wreckable)
    colony.buildings = colony.buildings.filter((b) => b !== building)
    if (building === 'factory') colony.factories = Math.max(0, colony.factories - 1)
    if (building === 'robotic') colony.factories = Math.max(0, colony.factories - 2)
    return { detail: `destroyed a ${building} at ${planet.name}`, colonyName: planet.name, planetId: planet.id, biome: planet.biome }
  }
  colony.factories = Math.max(0, colony.factories - 1)
  colony.storedProd = 0
  return { detail: `sabotaged industry at ${planet.name}`, colonyName: planet.name, planetId: planet.id, biome: planet.biome }
}

function maybeFrameTheft(state: GameState, targetId: string, rng: Rng) {
  const others = state.empires.filter(
    (e) => e.alive && !e.isPlayer && e.id !== targetId && !isHostileNpc(e.factionId),
  )
  if (others.length === 0 || !rng.chance(0.22)) return null
  const other = rng.pick(others)
  setRelation(state, targetId, other.id, getRelation(state, targetId, other.id) - 18)
  return other.id
}

function resolveAssignment(state: GameState, assignment: SpyAssignment, rng: Rng) {
  const player = empireById(state, state.playerEmpireId)
  const target = empireById(state, assignment.targetEmpireId)
  const mode = SPY_MODE_BY_ID[assignment.mode]
  const spyBonus = hasTrait(player.traitIds, 'spyMasters') ? 0.12 : 0
  if (assignment.mode === 'hide') {
    const spotted = rng.chance(Math.max(0.04, 0.1 + rivalCounterIntel(state, target.id) * 0.03 - assignment.spies * 0.01))
    if (spotted && rng.chance(0.45)) {
      assignment.spies = Math.max(0, assignment.spies - 1)
      setRelation(state, player.id, target.id, getRelation(state, player.id, target.id) - 10)
      logLine(state, `${target.name} uncovered a hidden ${player.name} agent.`)
      pushMilestone(state, 'spyCaptured', {
        onceKey: `spy-cap-${target.id}-${state.turn}`,
        body: `${target.name} counter-intelligence burned a hidden ${player.name} agent.`,
        impact: 'Relations fell. Train a replacement from the Espionage board.',
      })
    }
    return
  }
  const chance = Math.max(
    0.12,
    Math.min(0.86, mode.baseChance + assignment.spies * 0.06 + spyBonus - rivalCounterIntel(state, target.id) * 0.05),
  )
  const success = rng.chance(chance)
  const captured = !success && rng.chance(0.35 + rivalCounterIntel(state, target.id) * 0.04)
  if (success) {
    let detail = ''
    if (assignment.mode === 'espionage') {
      const stolen = stealTech(state, target.id, rng)
      detail = stolen.detail
      if (stolen.techId) {
        const framedEmpireId = maybeFrameTheft(state, target.id, rng)
        enqueueTechCutscene(state, {
          kind: 'spy_theft',
          techIds: [stolen.techId],
          empireId: target.id,
          framedEmpireId,
          colonyName: null,
          planetId: null,
          biome: null,
          status: framedEmpireId ? 'framed' : 'undetected',
          sabotageDetail: null,
        })
      }
    } else {
      const wrecked = sabotage(state, target.id, rng)
      detail = wrecked.detail
      enqueueTechCutscene(state, {
        kind: 'spy_sabotage',
        techIds: [],
        empireId: target.id,
        framedEmpireId: null,
        colonyName: wrecked.colonyName,
        planetId: wrecked.planetId,
        biome: wrecked.biome,
        status: 'undetected',
        sabotageDetail: wrecked.detail,
      })
    }
    logLine(state, `Spy network vs ${target.name}: ${detail}.`)
    pushMilestone(state, 'spyBreakthrough', {
      onceKey: `spy-ok-${target.id}-${state.turn}`,
      body: `Operatives inside ${target.name} completed ${mode.name}.`,
      impact: detail,
    })
    return
  }
  if (captured) {
    assignment.spies = Math.max(0, assignment.spies - 1)
    setRelation(state, player.id, target.id, getRelation(state, player.id, target.id) - 16)
    logLine(state, `${target.name} captured a ${player.name} spy. Diplomatic incident.`)
    pushMilestone(state, 'spyCaptured', {
      onceKey: `spy-cap-${target.id}-${state.turn}`,
      body: `${target.name} counter-intelligence burned a ${player.name} agent.`,
      impact: 'Relations fell. The spy is gone from the pool.',
    })
    return
  }
  logLine(state, `Spy mission against ${target.name} failed without exposure.`)
}

export function tickEspionage(state: GameState) {
  hydrateEspionage(state.espionage)
  const player = empireById(state, state.playerEmpireId)
  const spend = totalSpies(state) * SPY_UPKEEP
  if (player.treasury >= spend) player.treasury -= spend
  else {
    player.treasury = 0
    logLine(state, 'Espionage funding ran short this turn.')
  }

  const rng = new Rng(state.rngState)
  for (const assignment of state.espionage.assignments) {
    if (assignment.spies <= 0) continue
    const target = state.empires.find((e) => e.id === assignment.targetEmpireId)
    if (!target?.alive) {
      state.espionage.pool += assignment.spies
      assignment.spies = 0
      continue
    }
    resolveAssignment(state, assignment, rng)
  }

  for (const empire of state.empires) {
    if (empire.isPlayer || !empire.alive || isHostileNpc(empire.factionId)) continue
    if (!state.metEmpireIds.includes(empire.id)) continue
    if (!rng.chance(0.18 + (state.options.difficulty === 'hard' ? 0.08 : 0))) continue
    const defense = state.espionage.defense + (hasTrait(player.traitIds, 'spyMasters') ? 1 : 0)
    if (rng.chance(Math.min(0.86, 0.22 + defense * 0.1))) {
      logLine(state, `Counter-intelligence stopped a ${empire.name} probe.`)
      continue
    }
    const colonies = state.colonies.filter((c) => c.empireId === player.id)
    if (colonies.length && rng.chance(0.5)) {
      const colony = rng.pick(colonies)
      colony.factories = Math.max(0, colony.factories - 1)
      logLine(state, `${empire.name} spies sabotaged a player colony.`)
      const planet = planetById(state, colony.planetId)
      enqueueTechCutscene(state, {
        kind: 'spy_sabotage',
        techIds: [],
        empireId: empire.id,
        framedEmpireId: null,
        colonyName: planet.name,
        planetId: planet.id,
        biome: planet.biome,
        status: 'breach',
        sabotageDetail: `${empire.name} agents wrecked industry on ${planet.name}.`,
      })
    } else if (player.techs.length > 4 && rng.chance(0.5)) {
      const unknown = stealableTechs(player.techs, empire.techs)
      if (unknown.length) {
        const stolen = rng.pick(unknown)
        grantEmpireTech(state, empire.id, stolen)
        empire.research += 8
        logLine(state, `${empire.name} spies stole ${stolen} from ${player.name}.`)
        enqueueTechCutscene(state, {
          kind: 'spy_breach',
          techIds: [stolen],
          empireId: empire.id,
          framedEmpireId: null,
          colonyName: null,
          planetId: null,
          biome: null,
          status: 'breach',
          sabotageDetail: null,
        })
      } else {
        empire.research += 18
        logLine(state, `${empire.name} spies copied research notes.`)
      }
    } else {
      setRelation(state, player.id, empire.id, getRelation(state, player.id, empire.id) - 8)
      logLine(state, `${empire.name} ran a quiet influence operation.`)
    }
  }
  state.espionage.assignments = state.espionage.assignments.filter((n) => n.spies > 0)
  syncLegacyEspionage(state)
  state.rngState = rng.state
}
