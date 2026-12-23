import { isPlanetKiller, type HullId } from '../data'
import { checkEnd } from './assault'
import { designBanks, normalizeDesign } from './design'
import { colonyById, empireById, logLine, planetById } from './query'
import { pushSummary } from './summary'
import type { Fleet, GameState, Planet } from './types'

export function shipHasStellarConverter(state: GameState, fleet: Fleet, shipId: string): boolean {
  const ship = fleet.ships.find((s) => s.id === shipId)
  if (!ship) return false
  if (ship.hullId !== 'titan' && ship.hullId !== 'doomstar') return false
  const empire = empireById(state, fleet.empireId)
  const design = empire.designs.find((d) => d.id === ship.designId)
  if (!design) return false
  const next = normalizeDesign(design)
  return designBanks(next).some((bank) => isPlanetKiller(bank.weaponId)) || next.weapons.some((id) => isPlanetKiller(id))
}

export function fleetStellarHull(state: GameState, fleet: Fleet): HullId | null {
  for (const ship of fleet.ships) {
    if (shipHasStellarConverter(state, fleet, ship.id)) return ship.hullId
  }
  return null
}

export function fleetCanStellarConvert(state: GameState, fleet: Fleet): boolean {
  return fleetStellarHull(state, fleet) !== null
}

export function destroyPlanetToBelt(state: GameState, planet: Planet) {
  const colony = planet.colonyId ? state.colonies.find((c) => c.id === planet.colonyId) : undefined
  if (colony) {
    state.colonies = state.colonies.filter((c) => c.id !== colony.id)
  }
  state.outposts = state.outposts.filter((o) => o.planetId !== planet.id)
  planet.colonyId = null
  planet.biome = 'asteroid'
  planet.kind = 'belt'
  planet.rings = false
  planet.maxPop = 0
  planet.special = 'none'
}

export function fireStellarConverter(state: GameState, fleetId?: string, planetId?: string) {
  const assault = state.assault
  const combat = state.combat
  const fleet =
    (fleetId ? state.fleets.find((f) => f.id === fleetId) : undefined) ??
    (assault ? state.fleets.find((f) => f.id === assault.attackerFleetId) : undefined) ??
    state.fleets.find((f) => f.empireId === state.playerEmpireId && f.starId && (combat ? f.starId === combat.starId : true))
  if (!fleet || !fleet.starId) return
  const hullId = fleetStellarHull(state, fleet)
  if (!hullId) {
    if (combat) combat.log.unshift('No Stellar Converter-armed Titan or Doom Star in this fleet.')
    if (assault) assault.log.unshift('No Stellar Converter-armed Titan or Doom Star in this fleet.')
    return
  }
  const planet =
    (planetId ? planetById(state, planetId) : undefined) ??
    (assault ? planetById(state, assault.planetId) : undefined) ??
    (state.selectedPlanetId ? state.stars.flatMap((s) => s.planets).find((p) => p.id === state.selectedPlanetId) : undefined) ??
    state.colonies
      .filter((c) => c.starId === fleet.starId && c.empireId !== fleet.empireId)
      .map((c) => planetById(state, c.planetId))[0]
  if (!planet || planet.starId !== fleet.starId) return
  if (planet.kind !== 'world' || planet.biome === 'asteroid' || planet.biome === 'gas') {
    if (combat) combat.log.unshift('Stellar Converter needs a terrestrial world.')
    return
  }
  const colony = planet.colonyId ? colonyById(state, planet.colonyId) : null
  if (colony && colony.empireId === fleet.empireId) return
  const shielded = Boolean(colony?.buildings.includes('planetaryShield') || (assault && assault.planetaryShield > 0))
  const attacker = empireById(state, fleet.empireId)
  const cinema = {
    planetId: planet.id,
    planetName: planet.name,
    starId: planet.starId,
    biome: planet.biome,
    shielded,
    attackerName: attacker.name,
    hullId,
  }
  destroyPlanetToBelt(state, planet)
  logLine(state, `${attacker.name} fired a Stellar Converter. ${cinema.planetName} reduced to an asteroid belt.`)
  if (combat) {
    combat.log.unshift(`${cinema.planetName} destroyed by Stellar Converter.`)
    combat.winnerEmpireId = combat.winnerEmpireId ?? fleet.empireId
  }
  if (assault) {
    assault.resolved = true
    assault.captured = false
    assault.pop = 0
    assault.log.unshift(`${cinema.planetName} destroyed by Stellar Converter.`)
    state.assault = null
  }
  if (state.combat && state.combat.starId === cinema.starId) {
    state.combat = null
  }
  const playerSees = fleet.empireId === state.playerEmpireId || colony?.empireId === state.playerEmpireId
  if (playerSees) {
    state.pendingStellarCinema = cinema
    state.phase = 'galaxy'
    pushSummary(state, 'colony', `${cinema.planetName} reduced to asteroid belt`, {
      starId: cinema.starId,
      planetId: cinema.planetId,
      open: 'system',
    })
  } else {
    state.phase = checkEnd(state)
  }
}

export function dismissStellarCinema(state: GameState) {
  state.pendingStellarCinema = null
  if (state.phase === 'galaxy' || state.phase === 'assault' || state.phase === 'combat') {
    state.phase = checkEnd(state)
  }
}
