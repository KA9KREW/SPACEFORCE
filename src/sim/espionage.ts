import { COUNTERINTEL_MAX, NETWORK_MAX, SPY_MISSION_BY_ID, hasTrait, type SpyMissionId } from '../data'
import { enqueueTechCutscene, grantEmpireTech } from './cutscenes'
import { availableTechs } from './research'
import { setRelation, getRelation } from './diplomacy'
import { empireById, logLine, planetById } from './query'
import { pushMilestone } from './news'
import { Rng } from './rng'
import { isHostileNpc } from './techEffects'
import type { GameState, SpyNetwork } from './types'

export function setCounterIntel(state: GameState, value: number) {
  state.espionage.counterIntel = Math.max(0, Math.min(COUNTERINTEL_MAX, Math.round(value)))
}

export function setSpyNetwork(state: GameState, targetEmpireId: string, strength: number, mission: SpyMissionId) {
  const target = state.empires.find((e) => e.id === targetEmpireId)
  if (!target || target.isPlayer || isHostileNpc(target.factionId) || !target.alive) return
  if (!state.metEmpireIds.includes(targetEmpireId)) return
  const clamped = Math.max(0, Math.min(NETWORK_MAX, Math.round(strength)))
  const existing = state.espionage.networks.find((n) => n.targetEmpireId === targetEmpireId)
  if (clamped <= 0) {
    state.espionage.networks = state.espionage.networks.filter((n) => n.targetEmpireId !== targetEmpireId)
    return
  }
  if (existing) {
    existing.strength = clamped
    existing.mission = mission
  } else {
    state.espionage.networks.push({ targetEmpireId, strength: clamped, mission })
  }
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
  const pick = unknown.length ? rng.pick(unknown) : availableTechs(state, player.id)[0]?.id
  if (!pick) return { detail: 'the labs were already aligned', techId: null as string | null }
  grantEmpireTech(state, player.id, pick)
  player.research += 20
  return { detail: `stole ${pick}`, techId: pick }
}

function sabotage(state: GameState, targetId: string, rng: Rng) {
  const colonies = state.colonies.filter((c) => c.empireId === targetId)
  if (colonies.length === 0) return 'found no industry to wreck'
  const colony = rng.pick(colonies)
  const planet = planetById(state, colony.planetId)
  if ((colony.buildings.includes('starFortress') || colony.buildings.includes('battlestation') || colony.buildings.includes('starbase')) && rng.chance(0.45)) {
    colony.buildings = colony.buildings.filter((b) => b !== 'starbase' && b !== 'battlestation' && b !== 'starFortress')
    return `destroyed the orbital defenses at ${planet.name}`
  }
  if (colony.buildings.includes('missile')) {
    colony.buildings = colony.buildings.filter((b) => b !== 'missile')
    return `silenced missile bases at ${planet.name}`
  }
  colony.factories = Math.max(0, colony.factories - 1)
  colony.storedProd = 0
  return `sabotaged industry at ${planet.name}`
}

function frameRival(state: GameState, targetId: string, rng: Rng) {
  const others = state.empires.filter(
    (e) => e.alive && !e.isPlayer && e.id !== targetId && !isHostileNpc(e.factionId),
  )
  if (others.length === 0) {
    setRelation(state, state.playerEmpireId, targetId, getRelation(state, state.playerEmpireId, targetId) - 18)
    return `was exposed meddling with ${empireById(state, targetId).name}`
  }
  const other = rng.pick(others)
  setRelation(state, targetId, other.id, getRelation(state, targetId, other.id) - 28)
  setRelation(state, state.playerEmpireId, targetId, getRelation(state, state.playerEmpireId, targetId) - 6)
  return `framed ${empireById(state, targetId).name} against ${other.name}`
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

function resolveNetwork(state: GameState, network: SpyNetwork, rng: Rng) {
  const player = empireById(state, state.playerEmpireId)
  const target = empireById(state, network.targetEmpireId)
  const mission = SPY_MISSION_BY_ID[network.mission]
  const spyBonus = hasTrait(player.traitIds, 'spyMasters') ? 0.12 : 0
  const chance = Math.max(
    0.12,
    Math.min(0.86, mission.baseChance + network.strength * 0.06 + spyBonus - rivalCounterIntel(state, target.id) * 0.05),
  )
  const success = rng.chance(chance)
  const captured = !success && rng.chance(0.35 + rivalCounterIntel(state, target.id) * 0.04)
  if (success) {
    let detail = ''
    if (network.mission === 'stealTech') {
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
        })
      }
    } else if (network.mission === 'sabotage') detail = sabotage(state, target.id, rng)
    else detail = frameRival(state, target.id, rng)
    logLine(state, `Spy network vs ${target.name}: ${detail}.`)
    pushMilestone(state, 'spyBreakthrough', {
      onceKey: `spy-ok-${target.id}-${state.turn}`,
      body: `Operatives inside ${target.name} completed ${mission.name}.`,
      impact: detail,
    })
    return
  }
  if (captured) {
    network.strength = Math.max(0, network.strength - 2)
    setRelation(state, player.id, target.id, getRelation(state, player.id, target.id) - 16)
    logLine(state, `${target.name} captured a ${player.name} spy. Diplomatic incident.`)
    pushMilestone(state, 'spyCaptured', {
      onceKey: `spy-cap-${target.id}-${state.turn}`,
      body: `${target.name} counter-intelligence burned a ${player.name} network.`,
      impact: 'Relations fell. Rebuild strength on the Espionage board.',
    })
    return
  }
  logLine(state, `Spy mission against ${target.name} failed without exposure.`)
}

export function tickEspionage(state: GameState) {
  const player = empireById(state, state.playerEmpireId)
  const spend =
    state.espionage.counterIntel * 3 + state.espionage.networks.reduce((sum, n) => sum + n.strength * 2, 0)
  if (player.treasury >= spend) player.treasury -= spend
  else {
    player.treasury = 0
    logLine(state, 'Espionage funding ran short this turn.')
  }

  const rng = new Rng(state.rngState)
  for (const network of state.espionage.networks) {
    if (network.strength <= 0) continue
    const target = state.empires.find((e) => e.id === network.targetEmpireId)
    if (!target?.alive) continue
    resolveNetwork(state, network, rng)
  }

  for (const empire of state.empires) {
    if (empire.isPlayer || !empire.alive || isHostileNpc(empire.factionId)) continue
    if (!state.metEmpireIds.includes(empire.id)) continue
    if (!rng.chance(0.18 + (state.options.difficulty === 'hard' ? 0.08 : 0))) continue
    const defense = state.espionage.counterIntel + (hasTrait(player.traitIds, 'spyMasters') ? 1 : 0)
    if (rng.chance(Math.min(0.8, 0.28 + defense * 0.08))) {
      logLine(state, `Counter-intelligence stopped a ${empire.name} probe.`)
      continue
    }
    const colonies = state.colonies.filter((c) => c.empireId === player.id)
    if (colonies.length && rng.chance(0.5)) {
      const colony = rng.pick(colonies)
      colony.factories = Math.max(0, colony.factories - 1)
      logLine(state, `${empire.name} spies sabotaged a player colony.`)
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
  state.espionage.networks = state.espionage.networks.filter((n) => n.strength > 0)
  state.rngState = rng.state
}
