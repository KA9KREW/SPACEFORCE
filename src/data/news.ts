export type MilestoneId =
  | 'campaignOpen'
  | 'firstContact'
  | 'warDeclared'
  | 'monsterSighting'
  | 'vaultConquered'
  | 'councilCalled'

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
}
