import type {
  Difficulty,
  EnvironmentId,
  GalaxySize,
  RaceId,
  ShipDesign,
  SpecialId,
  StarColor,
  TechField,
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

export type GameState = {
  version: 1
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
  | { type: 'endTurn' }

export type { Difficulty, EnvironmentId, GalaxySize, RaceId, ShipDesign, SpecialId, StarColor, TechField, TechState }
