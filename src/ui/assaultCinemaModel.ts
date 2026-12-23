import { ARMOR_BY_ID, HULL_BY_ID } from '../data'
import {
  applyCommand,
  createGame,
  factionBonuses,
  gravityLabel,
  gravityPenalty,
  raceGravity,
  type GameState,
} from '../sim'

export type AssaultCinemaKind = 'bombard' | 'invade'

export type GroundModifier = {
  label: string
  attacker: string
  defender: string
}

export type AssaultCinemaView = {
  planetName: string
  biome: string
  starName: string
  attackerName: string
  defenderName: string
  attackerColor: string
  defenderColor: string
  attackerFactionId: string
  defenderFactionId: string
  attackerHeavy: boolean
  defenderHeavy: boolean
  colonyBuildings: string[]
  playerIsAttacker: boolean
  pop: number
  startPop: number
  factories: number
  buildings: number
  defense: number
  shield: number
  missileBases: number
  starBases: number
  casualties: number
  attackerTroops: number
  defenderTroops: number
  attackerShips: { hullId: string; name: string }[]
  modifiers: GroundModifier[]
  attackPower: number
  defensePower: number
  bombarded: boolean
  resolved: boolean
  captured: boolean
  log: string[]
}

const ASSAULT_HULLS = new Set(['scout', 'colony', 'outpost'])

export function assaultTroops(state: GameState): number {
  const assault = state.assault
  if (!assault) return 0
  const fleet = state.fleets.find((f) => f.id === assault.attackerFleetId)
  return fleet?.ships.filter((s) => !ASSAULT_HULLS.has(s.hullId)).length ?? 0
}

export function defenderGarrison(defense: number, pop: number, missileBases: number): number {
  return Math.max(1, Math.round(defense / 6) + Math.round(pop) + missileBases)
}

function groundTechLabel(techs: string[]): string {
  if (techs.includes('stellarBombard') || techs.includes('fusionLance')) return 'Heavy'
  if (techs.includes('plasma')) return 'Plasma'
  if (techs.includes('missiles') || techs.includes('battleScanner')) return 'Line'
  return 'Militia'
}

function fleetArmorLabel(state: GameState, fleetId: string, empireId: string): string {
  const fleet = state.fleets.find((f) => f.id === fleetId)
  const empire = state.empires.find((e) => e.id === empireId)
  if (!fleet || !empire) return 'None'
  const scores = fleet.ships
    .filter((s) => !ASSAULT_HULLS.has(s.hullId))
    .map((s) => {
      const design = empire.designs.find((d) => d.id === s.designId)
      const hull = HULL_BY_ID[s.hullId]
      const armor = design?.armor ? ARMOR_BY_ID[design.armor]?.armor ?? 0 : 0
      return (hull?.armor ?? 0) + armor
    })
  if (scores.length === 0) return 'None'
  const avg = scores.reduce((sum, n) => sum + n, 0) / scores.length
  if (avg >= 4) return 'Powered'
  if (avg >= 2) return 'Battle'
  return 'Marine'
}

export function readAssaultCinema(state: GameState, startPop: number): AssaultCinemaView | null {
  const assault = state.assault
  if (!assault) return null
  const planet = state.stars.flatMap((s) => s.planets).find((p) => p.id === assault.planetId)
  const star = state.stars.find((s) => s.id === assault.starId)
  const colony = state.colonies.find((c) => c.id === assault.colonyId)
  const attacker = state.empires.find((e) => e.id === assault.attackerEmpireId)
  const defender = state.empires.find((e) => e.id === assault.defenderEmpireId)
  const fleet = state.fleets.find((f) => f.id === assault.attackerFleetId)
  const attackerTroops = assaultTroops(state)
  const defenderTroops = defenderGarrison(assault.defense, assault.pop, assault.missileBases)
  const attackPower = attackerTroops * 8
  const attackerBonus = attacker ? factionBonuses(attacker).combat : 1
  const defenderBonus = defender ? factionBonuses(defender).combat : 1
  const gravityAtk = attacker && planet ? gravityPenalty(attacker, planet, colony) : 1
  const gravityDef = defender && planet ? gravityPenalty(defender, planet, colony) : 1
  return {
    planetName: planet?.name ?? 'Unknown world',
    biome: planet?.biome ?? 'terran',
    starName: star?.name ?? 'Unknown star',
    attackerName: attacker?.name ?? 'Attacker',
    defenderName: defender?.name ?? 'Defender',
    attackerColor: attacker?.color ?? '#7ef0ff',
    defenderColor: defender?.color ?? '#ff6b7a',
    attackerFactionId: attacker?.factionId ?? 'terran',
    defenderFactionId: defender?.factionId ?? 'lumen',
    attackerHeavy: (attacker?.techs.includes('reinforcedHull') ?? false) || attackerTroops >= 3 || (attacker?.bonuses.combat ?? 1) >= 1.2,
    defenderHeavy: (colony?.buildings.includes('marineBarracks') ?? false) || (defender?.techs.includes('roboticWorks') ?? false) || assault.defense >= 28,
    colonyBuildings: colony?.buildings ?? [],
    playerIsAttacker: assault.attackerEmpireId === state.playerEmpireId,
    pop: assault.pop,
    startPop,
    factories: colony?.factories ?? 0,
    buildings: colony?.buildings.length ?? 0,
    defense: assault.defense,
    shield: assault.planetaryShield,
    missileBases: assault.missileBases,
    starBases: assault.starBases,
    casualties: Math.max(0, startPop - assault.pop),
    attackerTroops,
    defenderTroops,
    attackerShips: (fleet?.ships ?? []).map((s) => ({ hullId: s.hullId, name: s.hullId })),
    modifiers: [
      {
        label: 'Ground Tech',
        attacker: groundTechLabel(attacker?.techs ?? []),
        defender: groundTechLabel(defender?.techs ?? []),
      },
      {
        label: 'Armor',
        attacker: fleetArmorLabel(state, assault.attackerFleetId, assault.attackerEmpireId),
        defender: colony?.buildings.includes('marineBarracks') ? 'Garrison' : colony?.buildings.includes('missile') ? 'Militia+' : 'Militia',
      },
      {
        label: 'Gravity',
        attacker: `${gravityLabel(planet?.gravity)} · ${Math.round(gravityAtk * 100)}%`,
        defender: `${gravityLabel(defender ? raceGravity(defender) : planet?.gravity)} · ${Math.round(gravityDef * 100)}%`,
      },
      {
        label: 'Faction Combat',
        attacker: `×${attackerBonus.toFixed(2)}`,
        defender: `×${defenderBonus.toFixed(2)}`,
      },
    ],
    attackPower,
    defensePower: assault.defense,
    bombarded: assault.bombarded,
    resolved: assault.resolved,
    captured: assault.captured,
    log: assault.log,
  }
}

export function createStellarCinemaDemo(): GameState {
  const raw = createAssaultCinemaDemo()
  const assault = raw.assault
  const planet = raw.stars.flatMap((s) => s.planets).find((p) => p.id === assault?.planetId)
  const attacker = raw.empires.find((e) => e.id === raw.playerEmpireId)
  if (!planet || !attacker) return raw
  raw.pendingStellarCinema = {
    planetId: planet.id,
    planetName: planet.name,
    starId: planet.starId,
    biome: planet.biome === 'gas' || planet.biome === 'asteroid' ? 'terran' : planet.biome,
    shielded: true,
    attackerName: attacker.name,
    hullId: 'doomstar',
  }
  raw.assault = null
  raw.phase = 'galaxy'
  return raw
}

export function cinemaDemoKind(): AssaultCinemaKind | null {
  if (typeof window === 'undefined') return null
  const value = new URLSearchParams(window.location.search).get('cinema')
  if (value === 'invade' || value === 'invasion') return 'invade'
  if (value === 'bombard' || value === 'assault' || value === '1') return 'bombard'
  return null
}

export function stellarCinemaDemoRequested(): boolean {
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('cinema') === 'stellar'
}

export function createAssaultCinemaDemo(): GameState {
  const raw = createGame({
    seed: 42,
    galaxySize: 'small',
    playerFactionId: 'terran',
    opponentCount: 1,
    difficulty: 'normal',
    crisisEnabled: false,
  })
  const enemy = raw.empires.find(
    (e) => !e.isPlayer && e.factionId !== 'remnant' && e.factionId !== 'guardian' && e.factionId !== 'monster' && e.factionId !== 'invader',
  )
  const colony = raw.colonies.find((c) => c.empireId === enemy?.id)
  const planet = raw.stars.flatMap((s) => s.planets).find((p) => p.id === colony?.planetId)
  const playerFleet = raw.fleets.find((f) => f.empireId === raw.playerEmpireId)
  if (!enemy || !colony || !planet || !playerFleet) return raw

  colony.pop = 9
  colony.factories = 5
  colony.buildings = ['shipyard', 'factory', 'factory', 'missile', 'missile', 'planetaryShield', 'marineBarracks', 'spaceport']
  planet.biome = planet.biome === 'gas' || planet.biome === 'asteroid' ? 'terran' : planet.biome
  raw.fleets = raw.fleets.filter((f) => !(f.starId === colony.starId && f.empireId === enemy.id))
  playerFleet.starId = colony.starId
  playerFleet.destStarId = null
  playerFleet.eta = 0
  const star = raw.stars.find((s) => s.id === colony.starId)
  if (star) {
    playerFleet.x = star.x
    playerFleet.y = star.y
  }
  const destroyer = raw.empires.find((e) => e.id === raw.playerEmpireId)?.designs.find((d) => d.hullId === 'destroyer')
  if (destroyer) {
    for (let i = 0; i < 3; i += 1) {
      playerFleet.ships.push({
        id: `shp-demo-${i}`,
        designId: destroyer.id,
        hullId: i === 2 ? 'cruiser' : 'destroyer',
        hp: 48,
        maxHp: 48,
        unitKind: 'ship',
      })
    }
  }
  raw.selectedStarId = colony.starId
  raw.selectedPlanetId = colony.planetId
  raw.selectedFleetId = playerFleet.id
  raw.pendingNews = null
  return applyCommand(raw, { type: 'beginAssault', fleetId: playerFleet.id, planetId: colony.planetId })
}
