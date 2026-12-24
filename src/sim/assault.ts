import { enqueueTechCutscene, grantEmpireTech } from './cutscenes'
import { hasTreaty } from './diplomacy'
import { fireStellarConverter, fleetCanStellarConvert } from './stellar'
import { colonyById, empireById, fleetById, logLine, planetById, starById } from './query'
import { availableTechs } from './research'
import { Rng } from './rng'
import { pushSummary } from './summary'
import { isHostileNpc } from './techEffects'
import type { Colony, GameState } from './types'

export function beginAssault(state: GameState, fleetId: string, planetId: string) {
  const fleet = fleetById(state, fleetId)
  const planet = planetById(state, planetId)
  if (!fleet.starId || fleet.starId !== planet.starId || !planet.colonyId) return
  if (state.assault && !state.assault.resolved) return
  if (state.combat?.playerInvolved && !state.combat.winnerEmpireId) return
  const colony = colonyById(state, planet.colonyId)
  if (colony.empireId === fleet.empireId) return
  const enemyFleet = state.fleets.find(
    (f) => f.starId === planet.starId && f.empireId === colony.empireId && f.ships.length > 0,
  )
  if (enemyFleet) return
  const missileBases = colony.buildings.filter((b) => b === 'missile').length
  const starBases = colony.buildings.includes('starFortress') ? 3 : colony.buildings.includes('battlestation') ? 2 : colony.buildings.filter((b) => b === 'starbase').length
  const marineGarrison = colony.buildings.includes('marineBarracks') ? 12 : 0
  const planetaryShield = colony.buildings.includes('planetaryShield')
    ? empireById(state, colony.empireId).techs.includes('citadelField')
      ? 22
      : 14
    : 0
  state.assault = {
    starId: planet.starId,
    planetId: planet.id,
    colonyId: colony.id,
    attackerEmpireId: fleet.empireId,
    defenderEmpireId: colony.empireId,
    attackerFleetId: fleet.id,
    defense: 8 + missileBases * 10 + starBases * 16 + colony.pop + planetaryShield + marineGarrison,
    pop: colony.pop,
    missileBases,
    starBases,
    planetaryShield,
    bombarded: false,
    log: [`Assault opened on ${planet.name}.`],
    resolved: false,
    captured: false,
    playerInvolved: fleet.empireId === state.playerEmpireId || colony.empireId === state.playerEmpireId,
  }
  if (state.assault.playerInvolved) state.phase = 'assault'
  else autoAssault(state)
}

function fireDefenses(state: GameState) {
  const assault = state.assault
  if (!assault) return
  const fleet = state.fleets.find((f) => f.id === assault.attackerFleetId)
  if (!fleet) return
  const shots = assault.missileBases * 4 + assault.starBases * 7
  if (shots <= 0) return
  let remaining = shots
  for (const ship of fleet.ships) {
    if (remaining <= 0) break
    const hit = Math.min(ship.hp, remaining)
    ship.hp -= hit
    remaining -= hit
  }
  fleet.ships = fleet.ships.filter((s) => s.hp > 0)
  assault.log.unshift(`Planetary defenses fired for ${shots}.`)
  if (fleet.ships.length === 0) {
    state.fleets = state.fleets.filter((f) => f.id !== fleet.id)
    assault.resolved = true
    assault.captured = false
    assault.log.unshift('Attacking fleet destroyed by orbital fire.')
  }
}

export function assaultBombard(state: GameState) {
  const assault = state.assault
  if (!assault || assault.resolved || assault.bombarded) return
  const fleet = state.fleets.find((f) => f.id === assault.attackerFleetId)
  if (!fleet) return
  fireDefenses(state)
  if (state.assault?.resolved) return
  let power = fleet.ships.reduce((sum, s) => sum + (s.hullId === 'doomstar' ? 22 : s.hullId === 'titan' ? 16 : s.hullId === 'battleship' ? 10 : s.hullId === 'cruiser' ? 7 : 4), 0)
  if (assault.planetaryShield > 0) {
    const soak = Math.min(assault.planetaryShield, power * 0.45)
    power = Math.max(1, power - soak)
    assault.log.unshift(`Planetary shield soaked ${soak.toFixed(0)} bombardment.`)
  }
  assault.defense = Math.max(0, assault.defense - power)
  assault.pop = Math.max(0, assault.pop - Math.max(1, Math.round(power / 6)))
  assault.bombarded = true
  assault.log.unshift(`Orbital bombardment reduced defenses by ${power}.`)
  const colony = colonyById(state, assault.colonyId)
  colony.pop = assault.pop
}

export function assaultInvade(state: GameState) {
  const assault = state.assault
  if (!assault || assault.resolved) return
  const fleet = state.fleets.find((f) => f.id === assault.attackerFleetId)
  if (!fleet) return
  const troops = fleet.ships.filter((s) => s.hullId !== 'scout' && s.hullId !== 'colony' && s.hullId !== 'outpost').length
  if (troops <= 0) {
    assault.log.unshift('No assault-capable ships in fleet.')
    return
  }
  fireDefenses(state)
  if (state.assault?.resolved) return
  const rng = new Rng(state.rngState)
  const attack = troops * 8 + rng.int(0, 6)
  state.rngState = rng.state
  assault.log.unshift(`Drop pods inbound. Ground strength ${attack} vs defense ${Math.round(assault.defense)}.`)
  if (attack >= assault.defense) {
    captureColony(state)
  } else {
    assault.defense = Math.max(0, assault.defense - attack * 0.5)
    const victim = fleet.ships.find((s) => s.hullId !== 'scout')
    if (victim) victim.hp -= 4
    fleet.ships = fleet.ships.filter((s) => s.hp > 0)
    assault.log.unshift('Invasion beaten back.')
  }
}

export function salvageColonyTech(
  state: GameState,
  attackerEmpireId: string,
  defenderEmpireId: string,
  colony: Colony,
) {
  const attacker = empireById(state, attackerEmpireId)
  const defender = empireById(state, defenderEmpireId)
  const unknown = defender.techs.filter((id) => !attacker.techs.includes(id) && id !== 'ancientRelic')
  if (unknown.length === 0) return [] as string[]

  const rng = new Rng(state.rngState)
  const labs = colony.buildings.filter((b) => b === 'lab').length
  const chance = Math.max(
    0.28,
    Math.min(0.88, 0.34 + labs * 0.16 + colony.factories * 0.04 + Math.min(colony.pop, 12) * 0.02 + unknown.length * 0.015),
  )
  const salvaged: string[] = []
  if (rng.chance(chance)) {
    const first = rng.pick(unknown)
    if (grantEmpireTech(state, attacker.id, first)) salvaged.push(first)
    const remaining = unknown.filter((id) => id !== first)
    const secondChance = labs > 0 || colony.pop >= 6 || defender.techs.length >= attacker.techs.length + 3
    if (remaining.length && secondChance && rng.chance(0.42 + labs * 0.1)) {
      const second = rng.pick(remaining)
      if (grantEmpireTech(state, attacker.id, second)) salvaged.push(second)
    }
  }
  state.rngState = rng.state

  if (salvaged.length && attacker.researching && salvaged.includes(attacker.researching)) {
    attacker.researching = availableTechs(state, attacker.id)[0]?.id ?? null
  }
  if (salvaged.length) {
    const planet = planetById(state, colony.planetId)
    logLine(state, `${attacker.name} salvaged ${salvaged.join(', ')} from ${planet.name}.`)
    if (attacker.isPlayer) {
      pushSummary(state, 'tech', `Salvaged ${salvaged.length} tech${salvaged.length > 1 ? 's' : ''} from ${planet.name}`, {
        starId: colony.starId,
        planetId: colony.planetId,
        colonyId: colony.id,
        open: 'tech',
      })
      enqueueTechCutscene(state, {
        kind: 'invasion_salvage',
        techIds: salvaged,
        empireId: defender.id,
        framedEmpireId: null,
        colonyName: planet.name,
        planetId: planet.id,
        biome: planet.biome,
        status: null,
        sabotageDetail: null,
      })
    }
  }
  return salvaged
}

export function captureColonyWorld(
  state: GameState,
  colony: Colony,
  attackerEmpireId: string,
  remainingPop: number,
) {
  const defenderEmpireId = colony.empireId
  colony.empireId = attackerEmpireId
  colony.pop = Math.max(1, Math.round(remainingPop * 0.6))
  salvageColonyTech(state, attackerEmpireId, defenderEmpireId, colony)
}

function captureColony(state: GameState) {
  const assault = state.assault
  if (!assault) return
  const colony = colonyById(state, assault.colonyId)
  captureColonyWorld(state, colony, assault.attackerEmpireId, assault.pop)
  assault.captured = true
  assault.resolved = true
  assault.log.unshift(`${empireById(state, assault.attackerEmpireId).name} captured ${planetById(state, assault.planetId).name}.`)
  logLine(state, assault.log[0] ?? 'Colony captured.')
}

export function assaultLeave(state: GameState) {
  if (!state.assault) return
  const planetId = state.assault.planetId
  state.dismissedAssaultPlanetIds ??= []
  if (!state.dismissedAssaultPlanetIds.includes(planetId)) {
    state.dismissedAssaultPlanetIds.push(planetId)
  }
  state.assault = null
  state.phase = checkEnd(state)
}

function autoAssault(state: GameState) {
  const assault = state.assault
  const fleet = assault ? state.fleets.find((f) => f.id === assault.attackerFleetId) : undefined
  if (fleet && fleetCanStellarConvert(state, fleet)) {
    fireStellarConverter(state, fleet.id, assault?.planetId)
    state.assault = null
    return
  }
  assaultBombard(state)
  assaultInvade(state)
  state.assault = null
}

export function checkEnd(state: GameState): GameState['phase'] {
  const playerColonies = state.colonies.filter((c) => c.empireId === state.playerEmpireId)
  if (playerColonies.length === 0) return 'defeat'
  if (state.phase === 'crisis') return 'crisis'
  const enemies = state.empires.filter(
    (e) =>
      !e.isPlayer &&
      e.factionId !== 'remnant' &&
      e.factionId !== 'guardian' &&
      e.factionId !== 'monster' &&
      e.factionId !== 'invader' &&
      e.alive,
  )
  const enemyColonies = state.colonies.filter((c) => enemies.some((e) => e.id === c.empireId))
  if (enemyColonies.length === 0) return 'victory'
  return 'galaxy'
}

function canAutoOfferAssault(state: GameState, defenderEmpireId: string) {
  const defender = state.empires.find((e) => e.id === defenderEmpireId)
  if (!defender) return false
  if (isHostileNpc(defender.factionId)) return true
  return hasTreaty(state, state.playerEmpireId, defenderEmpireId, 'war')
}

export function clearDismissedAssaultsAtStar(state: GameState, starId: string) {
  const planetIds = new Set(state.stars.find((s) => s.id === starId)?.planets.map((p) => p.id) ?? [])
  state.dismissedAssaultPlanetIds = (state.dismissedAssaultPlanetIds ?? []).filter((id) => !planetIds.has(id))
}

export function maybeOfferAssault(state: GameState) {
  if (state.phase !== 'galaxy') return
  const dismissed = new Set(state.dismissedAssaultPlanetIds ?? [])
  const playerFleets = state.fleets.filter((f) => f.empireId === state.playerEmpireId && f.starId)
  for (const fleet of playerFleets) {
    const colony = state.colonies.find((c) => c.starId === fleet.starId && c.empireId !== fleet.empireId)
    if (!colony) continue
    if (!canAutoOfferAssault(state, colony.empireId)) continue
    if (dismissed.has(colony.planetId)) continue
    const defenders = state.fleets.some((f) => f.starId === fleet.starId && f.empireId === colony.empireId)
    if (!defenders) {
      beginAssault(state, fleet.id, colony.planetId)
      return
    }
  }
}

export { starById }
