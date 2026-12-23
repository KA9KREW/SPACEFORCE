export type EventKind = 'random' | 'milestone'

export type EventChoiceDef = {
  id: string
  label: string
}

export type EventDef = {
  id: string
  kind: EventKind
  title: string
  ticker: string
  body: string
  impact: string
  minTurn: number
  weight: number
  once: boolean
  choices?: EventChoiceDef[]
}

export const EVENTS: EventDef[] = [
  {
    id: 'campaignOpen',
    kind: 'milestone',
    title: 'The Veil Lifts',
    ticker: 'GNN OPENING DESK · NEW CAMPAIGN',
    body: 'Galactic News Network comes online. Survey beacons mark a sealed Ancient Vault somewhere beyond the home lanes, and rival flags are already burning on the rim.',
    impact: 'Campaign briefing logged. Watch for vault rumors, first contact, and mid-game monster warnings.',
    minTurn: 1,
    weight: 0,
    once: true,
  },
  {
    id: 'mineralStrike',
    kind: 'random',
    title: 'Rich Mineral Strike',
    ticker: 'GNN INDUSTRY · COLONY DESK',
    body: 'Deep-core teams report a glittering seam under a settled crust. Assay drones confirm industrial-grade ore.',
    impact: 'Target colony gains a Rich mineral rating if it had none, or a production windfall.',
    minTurn: 3,
    weight: 12,
    once: false,
  },
  {
    id: 'derelict',
    kind: 'random',
    title: 'Derelict Ancient Vessel',
    ticker: 'GNN EXPLORATION · RELIC WATCH',
    body: 'A silent hull drifts on a cold orbit. Its archives still hum with half-readable star charts.',
    impact: 'Choose to salvage research or strip the hull for treasury.',
    minTurn: 4,
    weight: 10,
    once: false,
    choices: [
      { id: 'research', label: 'Decode Archives' },
      { id: 'salvage', label: 'Strip for Credits' },
    ],
  },
  {
    id: 'solarFlare',
    kind: 'random',
    title: 'Solar Flare Warning',
    ticker: 'GNN ALERT · STELLAR WEATHER',
    body: 'A nearby primary is shedding a hard flare. Colony grids will brown out unless shields or Eco crews brace the habitats.',
    impact: 'Unshielded colonies risk population and factory loss. Planetary shields blunt the storm.',
    minTurn: 5,
    weight: 9,
    once: false,
    choices: [
      { id: 'brace', label: 'Brace Habitats' },
      { id: 'ride', label: 'Ride It Out' },
    ],
  },
  {
    id: 'colonyPlague',
    kind: 'random',
    title: 'Colony Plague',
    ticker: 'GNN HEALTH · BIOHAZARD',
    body: 'A fast fever is moving through habitat rings. Planetology labs and Eco spending can crush it before the census collapses.',
    impact: 'Target colony suffers plague. Eco slider and Planetology techs shorten the outbreak.',
    minTurn: 4,
    weight: 10,
    once: false,
    choices: [
      { id: 'quarantine', label: 'Quarantine Rings' },
      { id: 'rush', label: 'Rush Field Clinics' },
    ],
  },
  {
    id: 'pirateAmbush',
    kind: 'random',
    title: 'Pirate Raider Ambush',
    ticker: 'GNN SECURITY · LANE WATCH',
    body: 'Unmarked hulls drop out of silent running near a trade lane. Local pickets are requesting support.',
    impact: 'A remnant raider pack appears near a known star. Intercept or lose treasury.',
    minTurn: 5,
    weight: 9,
    once: false,
  },
  {
    id: 'tradeBoom',
    kind: 'random',
    title: 'Trade Boom',
    ticker: 'GNN MARKETS · CREDIT WIRE',
    body: 'Freight combines report a sudden surplus. Exchange boards light gold across friendly ports.',
    impact: 'Treasury windfall. Trade pacts increase the payout.',
    minTurn: 3,
    weight: 11,
    once: false,
  },
  {
    id: 'diploSummit',
    kind: 'random',
    title: 'Diplomatic Summit',
    ticker: 'GNN POLITICS · COUNCIL DESK',
    body: 'Envoys request a quiet table. A gift of credits or a public toast could warm a wary rival.',
    impact: 'Choose to spend credits for relations, or offer a cooler public greeting.',
    minTurn: 4,
    weight: 8,
    once: false,
    choices: [
      { id: 'gift', label: 'Send Tribute' },
      { id: 'toast', label: 'Public Toast' },
    ],
  },
  {
    id: 'firstContact',
    kind: 'milestone',
    title: 'First Contact',
    ticker: 'GNN DIPLOMACY · FIRST CONTACT',
    body: 'Translation lattices lock. A new flag now has a name, a voice, and a place on the council rolls.',
    impact: 'Diplomatic channels open with the contacted empire.',
    minTurn: 1,
    weight: 0,
    once: false,
  },
  {
    id: 'warDeclared',
    kind: 'milestone',
    title: 'War Declared',
    ticker: 'GNN WAR DESK · BREAKING',
    body: 'The lane treaties are ash. Fleets are already plotting intercept courses.',
    impact: 'War state is active. Borders and trade pacts with that empire are void.',
    minTurn: 1,
    weight: 0,
    once: false,
  },
  {
    id: 'monsterSighting',
    kind: 'milestone',
    title: 'Space Monster Sighting',
    ticker: 'GNN ALERT · XENOBIOLOGY',
    body: 'Long-range scopes catch a non-imperial mass moving with purpose. Colonies down-lane should raise pickets.',
    impact: 'A roaming monster is on the board and hunting colonies. Intercept it in tactical combat.',
    minTurn: 1,
    weight: 0,
    once: false,
  },
  {
    id: 'vaultConquered',
    kind: 'milestone',
    title: 'Ancient Vault Conquered',
    ticker: 'GNN RELICS · VAULT DESK',
    body: 'The guardian lattice is dark. Paradise air and relic archives wait under a quiet sky.',
    impact: 'The vault world can be colonized. Ancient Relic Codex is unlocked for the victor.',
    minTurn: 1,
    weight: 0,
    once: true,
  },
  {
    id: 'councilCalled',
    kind: 'milestone',
    title: 'Galactic Council Called',
    ticker: 'GNN POLITICS · COUNCIL LIVE',
    body: 'Delegates convene under the old charter. Votes are counted in public for the first time this age.',
    impact: 'Council results are logged. A majority can end the campaign in diplomatic victory.',
    minTurn: 1,
    weight: 0,
    once: false,
  },
]

export const EVENT_BY_ID: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]))
