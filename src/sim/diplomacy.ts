import { ANCIENT_RELIC_TECH, GIFT_BC, TECH_BY_ID, TRIBUTE_BC, techById } from '../data'
import { grantEmpireTech } from './cutscenes'
import { pushMilestone } from './news'
import { empireById, logLine } from './query'
import { isHostileNpc } from './techEffects'
import type { DiplomacyAction, GameState, TechTradeOffer, TreatyKind } from './types'

export function relKey(a: string, b: string) {
  return a < b ? `${a}|${b}` : `${b}|${a}`
}

export function getRelation(state: GameState, a: string, b: string) {
  if (a === b) return 100
  return state.relations[relKey(a, b)] ?? 0
}

export function setRelation(state: GameState, a: string, b: string, value: number) {
  state.relations[relKey(a, b)] = Math.max(-100, Math.min(100, Math.round(value)))
}

export function hasTreaty(state: GameState, a: string, b: string, kind: TreatyKind) {
  return state.treaties.some((t) => t.kind === kind && ((t.a === a && t.b === b) || (t.a === b && t.b === a)))
}

export function treatiesBetween(state: GameState, a: string, b: string) {
  return state.treaties.filter((t) => (t.a === a && t.b === b) || (t.a === b && t.b === a))
}

function dropTreaties(state: GameState, a: string, b: string, kinds?: TreatyKind[]) {
  state.treaties = state.treaties.filter((t) => {
    const pair = (t.a === a && t.b === b) || (t.a === b && t.b === a)
    if (!pair) return true
    if (!kinds) return false
    return !kinds.includes(t.kind)
  })
}

function addTreaty(state: GameState, a: string, b: string, kind: TreatyKind) {
  if (!hasTreaty(state, a, b, kind)) state.treaties.push({ a, b, kind })
}

function note(state: GameState, text: string) {
  state.diplomacyNote = text
  logLine(state, text)
}

export function meetEmpire(state: GameState, empireId: string) {
  if (empireId === state.playerEmpireId) return
  const empire = state.empires.find((e) => e.id === empireId)
  if (!empire || isHostileNpc(empire.factionId)) return
  if (!state.metEmpireIds.includes(empireId)) {
    state.metEmpireIds.push(empireId)
    logLine(state, `First contact with ${empire.name}.`)
    pushMilestone(state, 'firstContact', {
      onceKey: `contact-${empireId}`,
      body: `Long-range arrays resolved ${empire.name}. Translation teams are standing by.`,
    })
  }
}

function treatyNeed(kind: TreatyKind, diplomacy: number) {
  const ease = (diplomacy - 1) * 12
  if (kind === 'nap') return -20 - ease
  if (kind === 'trade') return -8 - ease
  if (kind === 'research') return 8 - ease
  if (kind === 'alliance') return 36 - ease
  return 0
}

function canOfferTreaty(state: GameState, empireId: string, kind: TreatyKind) {
  const player = state.playerEmpireId
  const rel = getRelation(state, player, empireId)
  if (hasTreaty(state, player, empireId, 'war')) return false
  const diplomacy = empireById(state, player).bonuses.diplomacy ?? 1
  if (rel < treatyNeed(kind, diplomacy)) return false
  if (kind === 'research' && !hasTreaty(state, player, empireId, 'trade') && rel < 18) return false
  if (kind === 'alliance' && !hasTreaty(state, player, empireId, 'nap')) return false
  return true
}

export function applyDiplomacy(state: GameState, empireId: string, action: DiplomacyAction) {
  const player = state.playerEmpireId
  if (empireId === player) return
  const other = state.empires.find((e) => e.id === empireId)
  if (!other || isHostileNpc(other.factionId) || !other.alive) return
  if (!state.metEmpireIds.includes(empireId)) return
  const self = empireById(state, player)
  const rel = getRelation(state, player, empireId)
  const atWar = hasTreaty(state, player, empireId, 'war')

  if (action === 'trade') {
    if (hasTreaty(state, player, empireId, 'trade')) {
      note(state, `Trade treaty with ${other.name} is already active.`)
      return
    }
    if (!canOfferTreaty(state, empireId, 'trade')) {
      note(state, `${other.name} refused a trade treaty.`)
      setRelation(state, player, empireId, rel - 2)
      return
    }
    addTreaty(state, player, empireId, 'trade')
    setRelation(state, player, empireId, rel + 12)
    self.treasury += 15
    note(state, `Trade treaty signed with ${other.name}.`)
    return
  }

  if (action === 'nap') {
    if (hasTreaty(state, player, empireId, 'nap') || hasTreaty(state, player, empireId, 'alliance')) {
      note(state, `Non-aggression with ${other.name} is already in force.`)
      return
    }
    if (!canOfferTreaty(state, empireId, 'nap')) {
      note(state, `${other.name} refused a non-aggression pact.`)
      setRelation(state, player, empireId, rel - 2)
      return
    }
    addTreaty(state, player, empireId, 'nap')
    setRelation(state, player, empireId, rel + 8)
    note(state, `Non-aggression pact with ${other.name}.`)
    return
  }

  if (action === 'research') {
    if (hasTreaty(state, player, empireId, 'research')) {
      note(state, `Research treaty with ${other.name} is already active.`)
      return
    }
    if (!canOfferTreaty(state, empireId, 'research')) {
      note(state, `${other.name} refused a research treaty.`)
      setRelation(state, player, empireId, rel - 2)
      return
    }
    addTreaty(state, player, empireId, 'research')
    setRelation(state, player, empireId, rel + 10)
    note(state, `Research treaty signed with ${other.name}. Labs will share a stipend each turn.`)
    return
  }

  if (action === 'alliance') {
    if (hasTreaty(state, player, empireId, 'alliance')) {
      note(state, `Alliance with ${other.name} is already active.`)
      return
    }
    if (!canOfferTreaty(state, empireId, 'alliance')) {
      note(state, `${other.name} refused an alliance. A non-aggression pact and warmer relations are required.`)
      setRelation(state, player, empireId, rel - 3)
      return
    }
    addTreaty(state, player, empireId, 'nap')
    addTreaty(state, player, empireId, 'alliance')
    setRelation(state, player, empireId, Math.max(rel + 14, 45))
    note(state, `Alliance sealed with ${other.name}.`)
    return
  }

  if (action === 'gift') {
    if (self.treasury < GIFT_BC) {
      note(state, `Need ${GIFT_BC} BC to offer a gift.`)
      return
    }
    self.treasury -= GIFT_BC
    other.treasury += GIFT_BC
    setRelation(state, player, empireId, rel + 8)
    note(state, `Gift of ${GIFT_BC} BC sent to ${other.name}.`)
    return
  }

  if (action === 'tribute') {
    if (atWar) {
      note(state, `${other.name} will not pay tribute while at war. Offer peace first.`)
      return
    }
    const playerPower = self.techs.length + state.colonies.filter((c) => c.empireId === player).length * 3
    const rivalPower = other.techs.length + state.colonies.filter((c) => c.empireId === other.id).length * 3
    const willing = rel >= 25 || (rel >= 5 && playerPower > rivalPower + 4)
    if (!willing || other.treasury < TRIBUTE_BC) {
      setRelation(state, player, empireId, rel - 10)
      note(state, `${other.name} refused the tribute demand.`)
      return
    }
    other.treasury -= TRIBUTE_BC
    self.treasury += TRIBUTE_BC
    setRelation(state, player, empireId, rel - 6)
    note(state, `${other.name} paid ${TRIBUTE_BC} BC in tribute.`)
    return
  }

  if (action === 'war') {
    dropTreaties(state, player, empireId)
    addTreaty(state, player, empireId, 'war')
    setRelation(state, player, empireId, Math.min(rel, -40))
    note(state, `War declared on ${other.name}.`)
    pushMilestone(state, 'warDeclared', {
      onceKey: `war-${empireId}`,
      body: `Treaties with ${other.name} are ash. Fleet boards have gone to combat stations.`,
    })
    return
  }

  if (action === 'peace') {
    if (!atWar) {
      note(state, `No war is active with ${other.name}.`)
      return
    }
    if (rel < -70 && other.techs.length > self.techs.length + 4) {
      note(state, `${other.name} refused peace.`)
      return
    }
    dropTreaties(state, player, empireId, ['war'])
    setRelation(state, player, empireId, Math.max(rel, -5))
    note(state, `Peace restored with ${other.name}.`)
  }
}

export function techsTheyHaveYouLack(state: GameState, empireId: string) {
  const player = empireById(state, state.playerEmpireId)
  const other = empireById(state, empireId)
  return other.techs.filter((id) => !player.techs.includes(id) && id !== ANCIENT_RELIC_TECH)
}

export function techsYouHaveTheyLack(state: GameState, empireId: string) {
  const player = empireById(state, state.playerEmpireId)
  const other = empireById(state, empireId)
  return player.techs.filter((id) => !other.techs.includes(id) && id !== ANCIENT_RELIC_TECH)
}

function techValue(techId: string | null) {
  if (!techId) return 0
  return techById(techId)?.cost ?? TECH_BY_ID[techId]?.cost ?? 40
}

export function evaluateTechTrade(state: GameState, offer: TechTradeOffer) {
  const player = empireById(state, state.playerEmpireId)
  const other = empireById(state, offer.empireId)
  const rel = getRelation(state, player.id, other.id)
  if (hasTreaty(state, player.id, other.id, 'war')) return { accept: false, reason: `${other.name} will not trade science during war.` }
  if (rel < -15) return { accept: false, reason: `${other.name} is too hostile to trade technology.` }
  const give = techValue(offer.offerTechId) + Math.max(0, offer.offerBc)
  const take = techValue(offer.requestTechId) + Math.max(0, offer.requestBc)
  if (give <= 0 && take <= 0) return { accept: false, reason: 'The offer is empty.' }
  let threshold = 0.92 - rel / 350
  if (hasTreaty(state, player.id, other.id, 'trade')) threshold -= 0.08
  if (hasTreaty(state, player.id, other.id, 'research')) threshold -= 0.08
  if (hasTreaty(state, player.id, other.id, 'alliance')) threshold -= 0.1
  threshold -= ((player.bonuses.diplomacy ?? 1) - 1) * 0.08
  threshold = Math.max(0.55, Math.min(1.15, threshold))
  if (give + 0.01 < take * threshold) {
    return { accept: false, reason: `${other.name} judged the offer too thin.` }
  }
  return { accept: true, reason: `${other.name} accepted the exchange.` }
}

export function proposeTechTrade(state: GameState, offer: TechTradeOffer) {
  const player = empireById(state, state.playerEmpireId)
  const other = state.empires.find((e) => e.id === offer.empireId)
  if (!other || other.isPlayer || isHostileNpc(other.factionId) || !other.alive) return
  if (!state.metEmpireIds.includes(other.id)) return
  const offerBc = Math.max(0, Math.round(offer.offerBc))
  const requestBc = Math.max(0, Math.round(offer.requestBc))
  const offerTechId = offer.offerTechId
  const requestTechId = offer.requestTechId
  if (offerTechId && (!player.techs.includes(offerTechId) || other.techs.includes(offerTechId) || offerTechId === ANCIENT_RELIC_TECH)) {
    note(state, 'That offered technology cannot be traded.')
    return
  }
  if (requestTechId && (!other.techs.includes(requestTechId) || player.techs.includes(requestTechId) || requestTechId === ANCIENT_RELIC_TECH)) {
    note(state, 'That requested technology cannot be traded.')
    return
  }
  if (player.treasury < offerBc) {
    note(state, `Need ${offerBc} BC for this offer.`)
    return
  }
  if (other.treasury < requestBc) {
    note(state, `${other.name} cannot pay ${requestBc} BC.`)
    return
  }
  const verdict = evaluateTechTrade(state, { ...offer, offerBc, requestBc })
  if (!verdict.accept) {
    setRelation(state, player.id, other.id, getRelation(state, player.id, other.id) - 2)
    note(state, verdict.reason)
    return
  }
  if (offerTechId) grantEmpireTech(state, other.id, offerTechId)
  if (requestTechId) grantEmpireTech(state, player.id, requestTechId)
  player.treasury -= offerBc
  other.treasury += offerBc
  other.treasury -= requestBc
  player.treasury += requestBc
  setRelation(state, player.id, other.id, getRelation(state, player.id, other.id) + 6)
  const bits = [
    offerTechId ? `gave ${techById(offerTechId)?.name ?? offerTechId}` : null,
    offerBc ? `gave ${offerBc} BC` : null,
    requestTechId ? `received ${techById(requestTechId)?.name ?? requestTechId}` : null,
    requestBc ? `received ${requestBc} BC` : null,
  ].filter(Boolean)
  note(state, `Tech trade with ${other.name}: ${bits.join(', ')}.`)
}

export function tickDiplomacy(state: GameState) {
  const player = state.empires.find((e) => e.id === state.playerEmpireId)
  if (!player) return
  for (const colony of state.colonies) {
    if (player.knownStars.includes(colony.starId)) meetEmpire(state, colony.empireId)
  }
  for (const fleet of state.fleets) {
    if (fleet.starId && player.knownStars.includes(fleet.starId)) meetEmpire(state, fleet.empireId)
  }
  for (const treaty of state.treaties) {
    if (treaty.kind !== 'trade' && treaty.kind !== 'research') continue
    const a = state.empires.find((e) => e.id === treaty.a)
    const b = state.empires.find((e) => e.id === treaty.b)
    if (!a?.alive || !b?.alive) continue
    if (treaty.kind === 'trade') {
      a.treasury += 4
      b.treasury += 4
    } else {
      a.research += 6
      b.research += 6
    }
  }
  if (state.councilCooldown > 0) state.councilCooldown -= 1
}

export function callCouncil(state: GameState) {
  if (state.councilCooldown > 0) return
  const player = state.playerEmpireId
  const voters = state.empires.filter((e) => e.alive && !isHostileNpc(e.factionId))
  let yes = 0
  for (const empire of voters) {
    if (empire.id === player) {
      yes += 1
      continue
    }
    const rel = getRelation(state, player, empire.id)
    const trade = hasTreaty(state, player, empire.id, 'trade')
    const alliance = hasTreaty(state, player, empire.id, 'alliance')
    if (rel >= 20 || trade || alliance) yes += 1
  }
  state.councilCooldown = 8
  logLine(state, `Galactic Council vote: ${yes}/${voters.length} in favor.`)
  pushMilestone(state, 'councilCalled', {
    onceKey: `council-${state.turn}`,
    impact: `Council vote: ${yes}/${voters.length} in favor.`,
  })
  if (yes > voters.length / 2) {
    state.phase = 'council'
  }
}

export function attitudeLabel(rel: number, war: boolean) {
  if (war) return 'War'
  if (rel >= 40) return 'Friendly'
  if (rel >= 10) return 'Cordial'
  if (rel <= -40) return 'Hostile'
  if (rel <= -10) return 'Wary'
  return 'Neutral'
}
