import type {
  BiomeId,
  BuildingId,
  ArmorId,
  ChassisStyle,
  ComponentId,
  ComputerId,
  FactionId,
  GravityId,
  SpeciesPortraitId,
  HullId,
  InvaderUnitKind,
  MonsterKind,
  PlanetKind,
  PlanetSize,
  RaceBonuses,
  SpecialId,
  SpectralClass,
  SpyMissionId,
  SpyMode,
  TraitId,
  WeaponModId,
} from '../data'

export type GalaxySize = 'small' | 'medium' | 'large'
export type Difficulty = 'easy' | 'normal' | 'hard'
export type SliderKey = 'ship' | 'def' | 'ind' | 'eco' | 'tech'
export type GamePhase = 'galaxy' | 'combat' | 'assault' | 'victory' | 'defeat' | 'council' | 'crisis'
export type TreatyKind = 'trade' | 'nap' | 'war' | 'peace' | 'research' | 'alliance'
export type DiplomacyAction = 'trade' | 'nap' | 'war' | 'peace' | 'research' | 'alliance' | 'gift' | 'tribute'
export type UnitKind = 'ship' | 'starbase' | 'battlestation' | 'starFortress' | 'missileBase' | MonsterKind | InvaderUnitKind
export type EmpireKind = FactionId | 'remnant' | 'guardian' | 'monster' | 'invader'

export type Sliders = Record<SliderKey, number>

export type CustomRaceOptions = {
  name: string
  color: string
  traitIds: TraitId[]
  portraitId: SpeciesPortraitId
}

export type NewGameOptions = {
  seed: number
  galaxySize: GalaxySize
  playerFactionId: FactionId
  opponentCount: 1 | 2 | 3
  difficulty: Difficulty
  customRace?: CustomRaceOptions
  crisisEnabled: boolean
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
  kind: PlanetKind
  orbit: number
  gravity: GravityId
}

export type Star = {
  id: string
  name: string
  x: number
  y: number
  z: number
  spectral: SpectralClass
  planets: Planet[]
  ancientVault: boolean
  riftPortal: boolean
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
  storedShipProd?: number
  storedBuildProd?: number
  storedDefProd?: number
  food: number
  plagueTurns: number
  governorId: string | null
  foodImport: number
  foodExport: number
}

export type WeaponBank = {
  weaponId: ComponentId
  count: number
  mods: WeaponModId[]
}

export type ShipDesign = {
  id: string
  name: string
  hullId: HullId
  weapons: ComponentId[]
  weaponBanks?: WeaponBank[]
  shield: ComponentId | null
  drive: ComponentId
  specials: ComponentId[]
  chassisStyle?: ChassisStyle
  armor?: ArmorId
  computer?: ComputerId
}

export type Ship = {
  id: string
  designId: string
  hullId: HullId
  hp: number
  maxHp: number
  unitKind: UnitKind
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
  admiralId: string | null
  splitHold?: boolean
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
  traitIds: TraitId[]
  bonuses: RaceBonuses
  freighters: FreighterPool
  portraitId?: SpeciesPortraitId
}

export type FreighterPool = {
  total: number
  inUse: number
}

export type Outpost = {
  id: string
  planetId: string
  starId: string
  empireId: string
}

export type ColonistTransit = {
  id: string
  empireId: string
  fromColonyId: string
  toColonyId: string
  pop: number
  eta: number
  freighters: number
}

export type PendingColonize = {
  starId: string
  fleetId: string | null
  source: 'ship' | 'base'
}

export type CombatMount = {
  id: ComponentId
  name: string
  damage: number
  range: number
  missile: boolean
  fired: boolean
  count: number
  shots: number
  mods: WeaponModId[]
  armorPiercing: boolean
  pointDefense: boolean
  arc360: boolean
  autoFire: boolean
  beam: boolean
}

export type CombatFx = {
  seq: number
  kind: 'hit' | 'miss' | 'shield' | 'kill' | 'move'
  fromId: string
  toId: string
  damage: number
  missile: boolean
  label: string
  weaponId?: ComponentId
  mountCount?: number
  shots?: number
  missileTier?: number
  fromKind?: UnitKind
}

export type CombatShip = {
  id: string
  shipId: string
  empireId: string
  hullId: HullId
  chassisStyle?: ChassisStyle
  unitKind: UnitKind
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
  moveLeft: number
  weapon: ComponentId
  mounts: CombatMount[]
  accuracy: number
  ecm: number
  armor: number
  initiative: number
  moved: boolean
  fired: boolean
  acted: boolean
  cloaked: boolean
  cloakReady: boolean
  repair: number
  tractor: boolean
  immobilized: boolean
  firstStrike: boolean
}

export type CombatObstacle = {
  x: number
  y: number
}

export type CombatState = {
  starId: string
  attackerEmpireId: string
  defenderEmpireId: string
  width: number
  height: number
  obstacles: CombatObstacle[]
  ships: CombatShip[]
  activeEmpireId: string
  selectedShipId: string | null
  activeShipId: string | null
  targetShipId: string | null
  initiativeOrder: string[]
  round: number
  log: string[]
  winnerEmpireId: string | null
  playerInvolved: boolean
  riftBattle: boolean
  lastFx: CombatFx | null
  fxSeq: number
}

export type TurnSummaryKind = 'build' | 'ship' | 'tech' | 'fleet' | 'colony' | 'spy' | 'event' | 'diplo' | 'other'

export type TurnSummaryItem = {
  id: string
  kind: TurnSummaryKind
  text: string
  starId: string | null
  planetId: string | null
  colonyId: string | null
  fleetId: string | null
  open: 'surface' | 'tech' | 'system' | 'fleets' | null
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
  planetaryShield: number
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

export type NewsChoice = {
  id: string
  label: string
  impact: string
}

export type NewsItem = {
  id: string
  turn: number
  kind: 'event' | 'milestone'
  sourceId: string
  title: string
  ticker: string
  body: string
  impact: string
  choices: NewsChoice[]
  resolved: boolean
}

export type SpyNetwork = {
  targetEmpireId: string
  strength: number
  mission: SpyMissionId
}

export type SpyAssignment = {
  targetEmpireId: string
  spies: number
  mode: SpyMode
}

export type EspionageState = {
  counterIntel: number
  networks: SpyNetwork[]
  pool: number
  defense: number
  assignments: SpyAssignment[]
}

export type TechTradeOffer = {
  empireId: string
  offerTechId: string | null
  requestTechId: string | null
  offerBc: number
  requestBc: number
}

export type HiredLeader = {
  defId: string
  hired: boolean
  assignedFleetId: string | null
  assignedColonyId: string | null
}

export type CrisisState = {
  enabled: boolean
  opened: boolean
  portalStarId: string | null
  portalAlive: boolean
  raids: number
  lastRaidTurn: number
}

export type TechCutsceneKind = 'research' | 'spy_theft' | 'spy_breach' | 'spy_sabotage' | 'invasion_salvage'
export type TechCutsceneStatus = 'undetected' | 'framed' | 'breach'

export type StellarCinema = {
  planetId: string
  planetName: string
  starId: string
  biome: BiomeId
  shielded: boolean
  attackerName: string
  hullId: HullId
}

export type TechCutscene = {
  id: string
  kind: TechCutsceneKind
  techIds: string[]
  empireId: string | null
  framedEmpireId: string | null
  colonyName: string | null
  planetId: string | null
  biome: BiomeId | null
  status: TechCutsceneStatus | null
  sabotageDetail: string | null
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
  selectedPlanetId: string | null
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
  newsQueue: NewsItem[]
  pendingNews: NewsItem | null
  firedEvents: string[]
  lastMajorEventTurn: number
  eventCooldown: number
  turnSummary: TurnSummaryItem[]
  milestones: string[]
  ancientVaultStarId: string | null
  guardianDefeated: boolean
  monstersSpawned: number
  espionage: EspionageState
  leaders: HiredLeader[]
  crisis: CrisisState
  outposts: Outpost[]
  pendingColonizeStarId: string | null
  pendingColonize: PendingColonize | null
  pendingColonizeQueue: PendingColonize[]
  colonistTransits: ColonistTransit[]
  pendingTechCutscene: TechCutscene | null
  techCutsceneQueue: TechCutscene[]
  pendingStellarCinema: StellarCinema | null
  dismissedAssaultPlanetIds: string[]
  diplomacyNote: string | null
}

export type Command =
  | { type: 'selectStar'; starId: string | null }
  | { type: 'selectPlanet'; planetId: string | null }
  | { type: 'selectFleet'; fleetId: string | null }
  | { type: 'splitFleet'; fleetId: string; shipIds: string[] }
  | { type: 'moveShips'; fleetId: string; shipIds: string[]; starId: string }
  | { type: 'setSlider'; colonyId: string; key: SliderKey; value: number }
  | { type: 'queueBuilding'; colonyId: string; buildingId: BuildingId; swap?: boolean }
  | { type: 'queueShip'; colonyId: string; designId: string }
  | { type: 'cancelQueue'; colonyId: string; index: number }
  | { type: 'swapQueue'; colonyId: string; buildingId: BuildingId }
  | { type: 'rushBuild'; colonyId: string }
  | { type: 'setResearch'; techId: string }
  | { type: 'saveDesign'; design: ShipDesign }
  | { type: 'deleteDesign'; designId: string }
  | { type: 'moveFleet'; fleetId: string; starId: string }
  | { type: 'colonize'; fleetId: string; planetId: string; name?: string }
  | { type: 'establishOutpost'; fleetId: string; planetId: string }
  | { type: 'openColonize'; starId: string }
  | { type: 'dismissColonize' }
  | { type: 'landColonyBase'; starId: string; planetId: string; name?: string }
  | { type: 'sendColonist'; fromColonyId: string; toColonyId: string }
  | { type: 'terraform'; colonyId: string }
  | { type: 'endTurn' }
  | { type: 'combatSelect'; shipId: string | null }
  | { type: 'combatTarget'; shipId: string | null }
  | { type: 'combatMove'; shipId: string; x: number; y: number }
  | { type: 'combatFire'; shipId: string; targetId: string; mountIndex?: number }
  | { type: 'combatFireAll'; shipId: string; targetId: string }
  | { type: 'combatSpecial'; shipId: string; targetId?: string }
  | { type: 'combatWait' }
  | { type: 'combatDone' }
  | { type: 'combatEndTurn' }
  | { type: 'combatRetreat' }
  | { type: 'dismissSummary' }
  | { type: 'assaultBombard' }
  | { type: 'assaultInvade' }
  | { type: 'assaultLeave' }
  | { type: 'beginAssault'; fleetId: string; planetId: string }
  | { type: 'combatAutoResolve' }
  | { type: 'combatBombard' }
  | { type: 'combatInvade' }
  | { type: 'fireStellarConverter'; fleetId?: string; planetId?: string }
  | { type: 'dismissStellarCinema' }
  | { type: 'diplomacy'; empireId: string; action: DiplomacyAction }
  | { type: 'proposeTechTrade'; offer: TechTradeOffer }
  | { type: 'councilVote' }
  | { type: 'dismissNews' }
  | { type: 'newsChoice'; choiceId: string }
  | { type: 'setCounterIntel'; value: number }
  | { type: 'setSpyNetwork'; targetEmpireId: string; strength: number; mission: SpyMissionId }
  | { type: 'hireSpy' }
  | { type: 'setSpyDefense'; value: number }
  | { type: 'setSpyAssignment'; targetEmpireId: string; spies: number; mode: SpyMode }
  | { type: 'hireLeader'; leaderId: string }
  | { type: 'dismissLeader'; leaderId: string }
  | { type: 'assignAdmiral'; leaderId: string; fleetId: string | null }
  | { type: 'assignGovernor'; leaderId: string; colonyId: string | null }
  | { type: 'refitFleet'; fleetId: string; designId: string }
  | { type: 'dismissTechCutscene' }
  | { type: 'skipTechCutscenes' }
