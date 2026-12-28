import type {
  Difficulty,
  EnvironmentId,
  GalaxySize,
  RaceId,
  HullId,
  ShipDesign,
  SpecialId,
  WeaponMount,
  StarColor,
  TechField,
  TechNotice,
  TechState,
} from '../data'

export type SliderId = 'ship' | 'def' | 'ind' | 'eco' | 'tech'
export const SLIDER_IDS: SliderId[] = ['ship', 'def', 'ind', 'eco', 'tech']

export type Planet = {
  environment: EnvironmentId
  maxPop: number
  baseMaxPop: number
  special: SpecialId
  fertile: boolean
}

export type Star = {
  id: string
  name: string
  x: number
  y: number
  z: number
  color: StarColor
  planet: Planet | null
  inNebula: boolean
  orion: boolean
}

export type Colony = {
  starId: string
  ownerId: string
  name: string
  pop: number
  popFrac: number
  factories: number
  waste: number
  bases: number
  planetShield: number
  shieldPaid: number
  sliders: Record<SliderId, number>
  locks: Record<SliderId, boolean>
  buildDesignId: string
  shipProgress: number
  relocStarId: string | null
  reserve: number
  lastGrowth: number
  justColonized: boolean
}

export type Fleet = {
  id: string
  ownerId: string
  starId: string | null
  destStarId: string | null
  fromStarId: string | null
  x: number
  y: number
  ships: Record<string, number>
  remaining: number
  speed: number
  arrived: boolean
}

export type Empire = {
  id: string
  raceId: RaceId
  name: string
  leaderName: string
  homeworldName: string
  color: string
  isPlayer: boolean
  treasury: number
  taxRate: number
  tech: TechState
  designs: ShipDesign[]
  explored: string[]
}

export type GameEvent = {
  id: string
  turn: number
  text: string
  starId?: string
}

export type NewGameOptions = {
  seed?: number
  galaxySize: GalaxySize
  difficulty: Difficulty
  opponents: number
  raceId: RaceId
  color: string
  leaderName: string
  homeworldName: string
}

export type CombatFx = {
  kind: 'beam' | 'missile' | 'torpedo' | 'bomb' | 'shield' | 'explode'
  fromX: number
  fromY: number
  toX: number
  toY: number
  hit: boolean
}

export type CombatStack = {
  id: string
  ownerId: string
  fleetId: string
  designId: string
  name: string
  hull: string
  x: number
  y: number
  hullHp: number[]
  maxHp: number
  shield: number
  computer: number
  ecm: number
  maneuver: number
  speed: number
  attack: number
  beamDef: number
  missileDef: number
  initiative: number
  scanner: boolean
  repair: number
  weapons: { id: string; count: number; heavy: boolean; ammo: number }[]
  moved: boolean
  fired: boolean
  done: boolean
  waited: boolean
  retreated: boolean
}

export type BattleMissile = {
  id: string
  ownerId: string
  targetId: string
  x: number
  y: number
  speed: number
  ttl: number
  damage: number
  attack: number
  tier: number
  kind: 'missile' | 'torpedo'
}

export type BattleState = {
  starId: string
  attackerId: string
  defenderId: string
  round: number
  stacks: CombatStack[]
  missiles: BattleMissile[]
  log: string[]
  fx: CombatFx[]
  activeId: string | null
  done: boolean
  winnerId: string | null
  planetHits: number
}

export type GroundRound = {
  attacker: number
  defender: number
  attackerLost: boolean
}

export type InvasionReport = {
  starId: string
  attackerId: string
  defenderId: string
  attackerTroops: number
  defenderTroops: number
  attackerLeft: number
  defenderLeft: number
  captured: boolean
  salvage: string[]
  rounds: GroundRound[]
}

export type GameState = {
  version: 2
  seed: number
  rngState: number
  turn: number
  year: number
  galaxySize: GalaxySize
  difficulty: Difficulty
  width: number
  height: number
  stars: Star[]
  colonies: Colony[]
  fleets: Fleet[]
  empires: Empire[]
  playerId: string
  events: GameEvent[]
  pendingColonize: { starId: string; fleetId: string } | null
  pendingBattle: BattleState | null
  pendingBombard: { starId: string; attackerId: string } | null
  pendingInvasion: InvasionReport | null
  pendingTech: TechNotice | null
  techQueue: TechNotice[]
  midTurn: boolean
  settledStars: string[]
  winnerId: string | null
  selectedStarId: string | null
}

export type Command =
  | { type: 'selectStar'; starId: string | null }
  | { type: 'setSlider'; starId: string; slider: SliderId; value: number }
  | { type: 'toggleLock'; starId: string; slider: SliderId }
  | { type: 'setBuildDesign'; starId: string; designId: string }
  | { type: 'setReloc'; starId: string; destStarId: string | null }
  | { type: 'sendFleet'; fleetId: string; destStarId: string; ships: Record<string, number> }
  | { type: 'colonize'; accept: boolean }
  | { type: 'sendTransports'; fromStarId: string; toStarId: string; pop: number }
  | { type: 'transferReserve'; starId: string; amount: number }
  | { type: 'setTax'; rate: number }
  | { type: 'setResearchSlider'; field: TechField; value: number }
  | { type: 'toggleResearchLock'; field: TechField }
  | { type: 'equalizeResearch' }
  | { type: 'setProject'; field: TechField; techId: string }
  | { type: 'ackTech' }
  | {
      type: 'saveDesign'
      draft: {
        name: string
        hull: HullId
        computer: number
        shield: number
        ecm: number
        armor: string
        engine: number
        maneuver: number
        weapons: WeaponMount[]
        specials: string[]
      }
    }
  | { type: 'scrapDesign'; designId: string }
  | { type: 'combatMove'; stackId: string; x: number; y: number }
  | { type: 'combatFire'; stackId: string; targetId: string }
  | { type: 'combatWait'; stackId: string }
  | { type: 'combatRetreat'; stackId: string }
  | { type: 'combatDone'; stackId: string }
  | { type: 'combatAuto' }
  | { type: 'combatResolve' }
  | { type: 'bombard'; accept: boolean }
  | { type: 'ackInvasion' }
  | { type: 'endTurn' }

export type { Difficulty, EnvironmentId, GalaxySize, HullId, RaceId, ShipDesign, SpecialId, StarColor, TechField, TechNotice, TechState, WeaponMount }
