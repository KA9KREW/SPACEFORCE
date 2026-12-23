export type EventChoiceDef = {
  id: string
  label: string
  impact: string
}

export type GameEventDef = {
  id: string
  title: string
  ticker: string
  body: string
  impact: string
  weight: number
  minTurn: number
  once: boolean
  choices?: EventChoiceDef[]
}

export const GAME_EVENTS: GameEventDef[] = [
  {
    id: 'mineralStrike',
    title: 'Rich Mineral Strike',
    ticker: 'GNN · SURVEY FLASH · MINERAL STRIKE CONFIRMED',
    body: 'Deep-core teams report a glittering seam under a player colony. Refineries are already rewriting their quotas.',
    impact: 'The struck world becomes Rich, raising industrial yield.',
    weight: 1.1,
    minTurn: 11,
    once: false,
  },
  {
    id: 'derelictVessel',
    title: 'Derelict Ancient Vessel',
    ticker: 'GNN · ANOMALY DESK · DRIFTING HULK IDENTIFIED',
    body: 'A silent hull of unknown make hangs in a surveyed system. Salvage crews can strip its archives or melt the frame for credits.',
    impact: 'Choose a research cache or a treasury payout.',
    weight: 1,
    minTurn: 11,
    once: false,
    choices: [
      { id: 'research', label: 'Strip the archives', impact: '+70 research' },
      { id: 'credits', label: 'Scrap the hull', impact: '+55 treasury' },
    ],
  },
  {
    id: 'solarFlare',
    title: 'Solar Flare Warning',
    ticker: 'GNN · STELLAR WATCH · FLARE / SUPERNOVA ADVISORY',
    body: 'A nearby star is shedding a hard radiation front. Colonies can raise emergency screens or ride out the storm.',
    impact: 'Pay treasury to shield colonies, or suffer a short production dip.',
    weight: 0.9,
    minTurn: 12,
    once: false,
    choices: [
      { id: 'shield', label: 'Raise emergency screens', impact: '-30 treasury, colonies unharmed' },
      { id: 'endure', label: 'Ride out the flare', impact: 'Colonies lose stored production' },
    ],
  },
  {
    id: 'colonyPlague',
    title: 'Colony Plague',
    ticker: 'GNN · HEALTH BULLETIN · COLONY OUTBREAK',
    body: 'A fast fever is moving through habitat stacks. Eco Restoration can burn it out; otherwise the colony must quarantine.',
    impact: 'Population falls each turn until cured by Planetology or the outbreak ends.',
    weight: 0.85,
    minTurn: 12,
    once: false,
  },
  {
    id: 'pirateAmbush',
    title: 'Pirate Raider Ambush',
    ticker: 'GNN · TRAFFIC ALERT · RAIDER PACK INBOUND',
    body: 'Unmarked hulls dropped out of cruise near a trade lane. Local pickets are scrambling.',
    impact: 'A raider fleet appears near a player colony and may force combat.',
    weight: 0.8,
    minTurn: 12,
    once: false,
  },
  {
    id: 'tradeBoom',
    title: 'Trade Boom',
    ticker: 'GNN · MARKETS · CONVOY RATES SPIKE',
    body: 'Freight houses report a sudden surplus. Tariffs and convoy fees pour into the treasury.',
    impact: '+40 treasury.',
    weight: 1.15,
    minTurn: 11,
    once: false,
  },
  {
    id: 'diploSummit',
    title: 'Diplomatic Summit',
    ticker: 'GNN · COUNCIL DESK · SUMMIT CONVENED',
    body: 'Envoys gather under a neutral beacon. A public handshake can warm relations, or the player can walk out with a harder line.',
    impact: 'Choose warmer relations or a smaller relations bump plus credits.',
    weight: 0.95,
    minTurn: 11,
    once: false,
    choices: [
      { id: 'warm', label: 'Toast the summit', impact: '+12 relations with met empires' },
      { id: 'hardline', label: 'Keep a hard line', impact: '+4 relations and +20 treasury' },
    ],
  },
]

export const EVENT_BY_ID: Record<string, GameEventDef> = Object.fromEntries(GAME_EVENTS.map((e) => [e.id, e]))
