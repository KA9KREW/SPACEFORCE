export type MilestoneId =
  | 'campaignOpen'
  | 'firstContact'
  | 'warDeclared'
  | 'monsterSighting'
  | 'vaultConquered'
  | 'councilCalled'
  | 'spyBreakthrough'
  | 'spyCaptured'
  | 'riftOpened'
  | 'riftRaid'
  | 'crisisVictory'
  | 'leaderHired'

export type MilestoneDef = {
  id: MilestoneId
  title: string
  ticker: string
  body: string
  impact: string
}

export const MILESTONES: Record<MilestoneId, MilestoneDef> = {
  campaignOpen: {
    id: 'campaignOpen',
    title: 'GNN Online',
    ticker: 'GNN · OPENING DESK · THIS IS GALACTIC NEWS',
    body: 'The synth anchor comes online as the first fleets leave home dock. Survey nets, colony boards, and war desks will interrupt with confirmed reports.',
    impact: 'News Log stores every broadcast. Watch for vault rumors, monster warnings, and random events.',
  },
  firstContact: {
    id: 'firstContact',
    title: 'First Contact',
    ticker: 'GNN · DIPLOMATIC FLASH · NEW SIGNATURE CONFIRMED',
    body: 'Long-range arrays have resolved a foreign drive plume. Translation teams are standing by.',
    impact: 'A rival empire is now known. Open Diplomacy to trade, pact, or declare war.',
  },
  warDeclared: {
    id: 'warDeclared',
    title: 'War Declared',
    ticker: 'GNN · WAR DESK · HOSTILITIES OPEN',
    body: 'Treaties are ash. Fleet boards across the sector have gone to combat stations.',
    impact: 'War is active. Hostile fleets sharing a star will trigger tactical combat.',
  },
  monsterSighting: {
    id: 'monsterSighting',
    title: 'Space Monster Sighting',
    ticker: 'GNN · XENOBIOLOGY ALERT · ROAMING HOSTILE',
    body: 'Survey buoys tracked a non-imperial mass on a colony heading. Interceptors are advised.',
    impact: 'A space monster is traveling toward inhabited worlds. Meet it in tactical combat.',
  },
  vaultConquered: {
    id: 'vaultConquered',
    title: 'Ancient Vault Conquered',
    ticker: 'GNN · RELIQUARY DESK · GUARDIAN SILENCED',
    body: 'The Ancient Guardian at the vault star has gone dark. Paradise-grade worlds and relic science are open.',
    impact: 'Colonize the vault world and keep the Aether Reliquary research bonus.',
  },
  councilCalled: {
    id: 'councilCalled',
    title: 'Galactic Council Called',
    ticker: 'GNN · COUNCIL DESK · VOTE IN SESSION',
    body: 'Delegates have been summoned. A majority can close the campaign by council acclaim.',
    impact: 'Council vote resolved. Check the result on the galactic board.',
  },
  spyBreakthrough: {
    id: 'spyBreakthrough',
    title: 'Espionage Breakthrough',
    ticker: 'GNN · SHADOW DESK · NETWORK SUCCESS',
    body: 'A funded spy network completed its assigned mission.',
    impact: 'Check Espionage and the event log for stolen science, sabotage, or a diplomatic incident.',
  },
  spyCaptured: {
    id: 'spyCaptured',
    title: 'Spy Network Captured',
    ticker: 'GNN · SHADOW DESK · AGENT BURNED',
    body: 'Counter-intelligence rolled up a foreign network. Relations cooled.',
    impact: 'Rebuild the network from the Espionage board if the mission still matters.',
  },
  riftOpened: {
    id: 'riftOpened',
    title: 'Dimensional Rift Opened',
    ticker: 'GNN · CRISIS DESK · EXTRA-GALACTIC BREACH',
    body: 'Survey nets confirmed a glowing wound in realspace. Rift Invaders are pouring through.',
    impact: 'Raids will strike colonies until a fleet collapses the Invader Rift Portal in tactical combat.',
  },
  riftRaid: {
    id: 'riftRaid',
    title: 'Rift Invader Raid',
    ticker: 'GNN · CRISIS DESK · DIMENSIONAL RAID',
    body: 'Invader dreadnoughts translated in over an inhabited system.',
    impact: 'Intercept the raid or the colony will burn.',
  },
  crisisVictory: {
    id: 'crisisVictory',
    title: 'Rift Collapsed',
    ticker: 'GNN · CRISIS DESK · PORTAL SILENCED',
    body: 'The Invader Rift Portal is gone. Extra-galactic drive signatures are fading.',
    impact: 'Crisis Victory. The campaign can close on this triumph.',
  },
  leaderHired: {
    id: 'leaderHired',
    title: 'Leader Commissioned',
    ticker: 'GNN · PERSONNEL DESK · NEW COMMISSION',
    body: 'A fleet admiral or colony governor accepted a commission.',
    impact: 'Assign leaders from the Leaders board to fleets or colonies.',
  },
}
