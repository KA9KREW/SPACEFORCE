import type { BiomeId, BuildingId, ComponentId, EmpireKind, FactionId, HullId, PlanetSize, SpecialId, SpectralClass } from '../data'

export type GalaxySize = 'small' | 'medium' | 'large'
export type Difficulty = 'easy' | 'normal' | 'hard'
export type SliderKey = 'ship' | 'def' | 'ind' | 'eco' | 'tech'
export type GamePhase = 'galaxy' | 'combat' | 'assault' | 'victory' | 'defeat' | 'council'
export type TreatyKind = 'trade' | 'nap' | 'war' | 'peace'

export type Sliders = Record<SliderKey, number>

export type NewGameOptions = {
  seed: number
  galaxySize: GalaxySize
  playerFactionId: FactionId
  opponentCount: 1 | 2 | 3
  difficulty: Difficulty
}

export type Planet = {
  id: string
  starId: string
  name: string
  biome: BiomeId
  size: PlanetSize
  special: SpecialId
  maxPop: number
  rings: boolean
  colonyId: string | null
  terraform: number
}

export type Star = {
  id: string
  name: string
  x: number
  y: number
  z: number
  spectral: SpectralClass
  planets: Planet[]
  vault: boolean
}

export type QueueItem =
  | { kind: 'building'; id: BuildingId; remaining: number }
  | { kind: 'ship'; designId: string; remaining: number }

export type Colony = {
  id: string
  planetId: string
  starId: string
  empireId: string
  pop: number
  maxPop: number
  factories: number
  sliders: Sliders
  buildings: BuildingId[]
  queue: QueueItem[]
  storedProd: number
  food: number
  plague: number
}

export type ShipDesign = {
  id: string
  name: string
  hullId: HullId
  weapons: ComponentId[]
  shield: ComponentId | null
  drive: ComponentId
  specials: ComponentId[]
}

export type Ship = {
  id: string
  designId: string
  hullId: HullId
  hp: number
  maxHp: number
}

export type Fleet = {
  id: string
  name: string
  empireId: string
  starId: string | null
  destStarId: string | null
  x: number
  y: number
  eta: number
  ships: Ship[]
}

export type Empire = {
  id: string
  factionId: EmpireKind
  name: string
  color: string
  isPlayer: boolean
  treasury: number
  research: number
  researching: string | null
  techs: string[]
  designs: ShipDesign[]
  knownStars: string[]
  alive: boolean
}

export type CombatShip = {
  id: string
  shipId: string
  empireId: string
  hullId: HullId
  name: string
  x: number
  y: number
  hp: number
  maxHp: number
  shields: number
  maxShields: number
  damage: number
  range: number
  move: number
  weapon: ComponentId
  moved: boolean
  fired: boolean
}

export type CombatState = {
  starId: string
  attackerEmpireId: string
  defenderEmpireId: string
  width: number
  height: number
  ships: CombatShip[]
  activeEmpireId: string
  selectedShipId: string | null
  log: string[]
  winnerEmpireId: string | null
  playerInvolved: boolean
}

export type AssaultState = {
  starId: string
  planetId: string
  colonyId: string
  attackerEmpireId: string
  defenderEmpireId: string
  attackerFleetId: string
  defense: number
  pop: number
  missileBases: number
  starBases: number
  bombarded: boolean
  log: string[]
  resolved: boolean
  captured: boolean
  playerInvolved: boolean
}

export type TurnLogEntry = {
  turn: number
  text: string
}

export type Treaty = {
  a: string
  b: string
  kind: TreatyKind
}

export type NewsItem = {
  id: string
  turn: number
  eventId: string
  title: string
  ticker: string
  body: string
  impact: string
  choices: { id: string; label: string }[]
  resolved: boolean
  choiceId: string | null
  payload: Record<string, string | number>
}

export type GameState = {
  version: 1
  seed: number
  rngState: number
  turn: number
  options: NewGameOptions
  phase: GamePhase
  stars: Star[]
  empires: Empire[]
  colonies: Colony[]
  fleets: Fleet[]
  playerEmpireId: string
  selectedStarId: string | null
  selectedFleetId: string | null
  combat: CombatState | null
  assault: AssaultState | null
  log: TurnLogEntry[]
  nextId: number
  relations: Record<string, number>
  treaties: Treaty[]
  metEmpireIds: string[]
  councilCooldown: number
  newsLog: NewsItem[]
  pendingNews: NewsItem | null
  newsQueue: NewsItem[]
  firedEvents: string[]
  ancientVaultStarId: string | null
  ancientVaultConquered: boolean
  monstersSpawned: number
}

export type Command =
  | { type: 'selectStar'; starId: string | null }
  | { type: 'selectFleet'; fleetId: string | null }
  | { type: 'setSlider'; colonyId: string; key: SliderKey; value: number }
  | { type: 'queueBuilding'; colonyId: string; buildingId: BuildingId }
  | { type: 'queueShip'; colonyId: string; designId: string }
  | { type: 'cancelQueue'; colonyId: string; index: number }
  | { type: 'setResearch'; techId: string }
  | { type: 'saveDesign'; design: ShipDesign }
  | { type: 'moveFleet'; fleetId: string; starId: string }
  | { type: 'colonize'; fleetId: string; planetId: string }
  | { type: 'terraform'; colonyId: string }
  | { type: 'endTurn' }
  | { type: 'combatSelect'; shipId: string | null }
  | { type: 'combatMove'; shipId: string; x: number; y: number }
  | { type: 'combatFire'; shipId: string; targetId: string }
  | { type: 'combatEndTurn' }
  | { type: 'combatRetreat' }
  | { type: 'assaultBombard' }
  | { type: 'assaultInvade' }
  | { type: 'assaultLeave' }
  | { type: 'beginAssault'; fleetId: string; planetId: string }
  | { type: 'combatAutoResolve' }
  | { type: 'combatBombard' }
  | { type: 'combatInvade' }
  | { type: 'diplomacy'; empireId: string; action: 'trade' | 'nap' | 'war' | 'peace' }
  | { type: 'councilVote' }
  | { type: 'dismissNews' }
  | { type: 'newsChoice'; choiceId: string }
