import {
  PERSONALITY_MOD,
  TECH_BY_ID,
  relationsName,
  startingDp,
  type SpyMission,
  type TreatyKind,
} from '../data'
import { dist, empireById, empireGross, fuelRange, starById } from './query'
import { enqueueNews } from './events'
import { fieldLevel } from './techEffects'
import { Rng } from './rng'
import type { DiploLink, Empire, GameState } from './types'

export function linkKey(fromId: string, toId: string): string {
  return `${fromId}>${toId}`
}

export function emptyLink(baseDp: number): DiploLink {
  return {
    contacted: false,
    relations: baseDp,
    baseDp,
    treaty: 'none',
    tradeBc: 0,
    tradeProfit: -30,
    peaceLeft: 0,
    spies: 0,
    spyBank: 0,
    spySpend: 0,
    spyMission: 'hide',
    techTribute: 0,
    oathBreak: 0,
    wars: 0,
    tempTreaty: 0,
    tempPeace: 0,
    tempTrade: 0,
    tempExchange: 0,
    tempDiplomat: 0,
    lastVote: null,
    warDealt: 0,
    warTaken: 0,
    changed: false,
  }
}

export function getLink(state: GameState, fromId: string, toId: string): DiploLink {
  const key = linkKey(fromId, toId)
  if (!state.links[key]) {
    const from = empireById(state, fromId)
    const to = empireById(state, toId)
    const base = from && to ? startingDp(from.raceId, to.raceId) : 0
    state.links[key] = emptyLink(base)
  }
  return state.links[key]!
}

export function clampDp(value: number): number {
  return Math.max(-100, Math.min(100, Math.round(value)))
}

export function applyDp(state: GameState, fromId: string, toId: string, delta: number, temporary = false): void {
  const link = getLink(state, fromId, toId)
  if (delta === 0) return
  let amount = delta
  if (!temporary) {
    const from = empireById(state, fromId)
    if (amount > 0) {
      if (link.relations >= 67) amount = Math.floor(amount / 3)
      else if (link.relations >= 34) amount = Math.floor((amount * 2) / 3)
      if (from?.raceId === 'terran') amount *= 2
      if (from && !from.isPlayer && toId !== state.playerId && state.turn > 100) amount *= 2
      if (from?.personality === 'xenophobic') amount = Math.floor(amount / 2)
    } else {
      if (link.relations <= -67) amount = Math.ceil(amount / 3)
      else if (link.relations <= -34) amount = Math.ceil((amount * 2) / 3)
      else if (link.relations >= 51) amount *= 2
      if (from?.personality === 'honorable' || from?.personality === 'xenophobic') {
        amount *= link.relations >= 51 ? 4 : 2
      }
    }
  }
  link.relations = clampDp(link.relations + amount)
  link.changed = true
}

export function coreReaction(state: GameState, fromId: string, toId: string, rng?: Rng): number {
  const from = empireById(state, fromId)
  const link = getLink(state, fromId, toId)
  if (!from) return 0
  const tribute = Math.min(30, link.techTribute * 5)
  const oath = link.oathBreak * 5
  let personality = PERSONALITY_MOD[from.personality]
  if (from.personality === 'erratic') personality = rng ? rng.int(-40, 40) : 0
  return link.baseDp + tribute - oath + personality
}

export function diplomatGone(state: GameState, fromId: string, toId: string): boolean {
  const link = getLink(state, fromId, toId)
  return coreReaction(state, fromId, toId) + link.tempDiplomat < -100
}

function decayTemp(link: DiploLink): void {
  const step = (value: number) => (value > 0 ? Math.max(0, value - 10) : Math.min(0, value + 10))
  link.tempTreaty = step(link.tempTreaty)
  link.tempPeace = step(link.tempPeace)
  link.tempTrade = step(link.tempTrade)
  link.tempExchange = step(link.tempExchange)
  link.tempDiplomat = step(link.tempDiplomat)
}

function wearPatience(state: GameState, fromId: string, toId: string, field: keyof Pick<DiploLink, 'tempTreaty' | 'tempPeace' | 'tempTrade' | 'tempExchange' | 'tempDiplomat'>, rejected: boolean): void {
  const link = getLink(state, fromId, toId)
  for (const key of ['tempTreaty', 'tempPeace', 'tempTrade', 'tempExchange', 'tempDiplomat'] as const) {
    link[key] -= key === field && rejected ? 30 : 10
    if (link[key] < -100) {
      const extra = Math.floor((-100 - link[key]) / 2)
      if (extra > 0) applyDp(state, fromId, toId, -extra, true)
    }
  }
}

export function updateContact(state: GameState): void {
  for (const a of state.empires) {
    for (const b of state.empires) {
      if (a.id === b.id) continue
      const link = getLink(state, a.id, b.id)
      const range = Math.max(fuelRange(a), fuelRange(b))
      let near = false
      for (const ca of state.colonies) {
        if (ca.ownerId !== a.id) continue
        const sa = starById(state, ca.starId)
        if (!sa) continue
        for (const cb of state.colonies) {
          if (cb.ownerId !== b.id) continue
          const sb = starById(state, cb.starId)
          if (sb && dist(sa, sb) <= range + 0.05) near = true
        }
      }
      if (near && !link.contacted) {
        link.contacted = true
        link.relations = link.baseDp
        if (a.isPlayer || b.isPlayer) {
          const other = a.isPlayer ? b : a
          state.events.push({
            id: `contact-${state.turn}-${other.id}`,
            turn: state.turn,
            text: `First contact with the ${other.name}.`,
          })
          if (!state.pendingAudience && a.isPlayer === false && b.isPlayer) {
            state.pendingAudience = {
              fromId: a.id,
              toId: b.id,
              kind: 'greeting',
              text: greeting(a, link.relations),
            }
          }
        }
      } else if (!near && link.contacted) {
        link.contacted = false
        link.tradeBc = 0
        link.treaty = link.treaty === 'war' ? 'war' : 'none'
        link.spyMission = 'hide'
      }
    }
  }
}

export function greeting(empire: Empire, relations: number): string {
  const mood = relationsName(relations)
  return `${empire.leaderName} of the ${empire.name} regards you as ${mood}. Speak, and we shall hear your terms.`
}

export function tradeCap(state: GameState, aId: string, bId: string): number {
  const smaller = Math.min(empireGross(state, aId), empireGross(state, bId))
  if (smaller < 100) return 0
  return Math.floor((smaller * 0.25) / 25) * 25
}

export function tradeOptions(state: GameState, aId: string, bId: string): number[] {
  const cap = tradeCap(state, aId, bId)
  if (cap < 25) return []
  return [0.2, 0.4, 0.6, 0.8, 1].map((part) => Math.max(25, Math.floor((cap * part) / 25) * 25)).filter((n, i, arr) => arr.indexOf(n) === i)
}

export function tradeIncome(state: GameState, empireId: string): number {
  let total = 0
  for (const other of state.empires) {
    if (other.id === empireId) continue
    const link = getLink(state, empireId, other.id)
    if (link.tradeBc <= 0) continue
    const bonus = empireById(state, empireId)?.raceId === 'terran' ? 1.25 : 1
    total += (link.tradeBc * link.tradeProfit * bonus) / 100
  }
  return total
}

export function tickTrade(state: GameState, rng: Rng): void {
  for (const a of state.empires) {
    for (const b of state.empires) {
      if (a.id >= b.id) continue
      const ab = getLink(state, a.id, b.id)
      const ba = getLink(state, b.id, a.id)
      if (ab.tradeBc <= 0) continue
      const roll = rng.int(1, 200)
      const growth = Math.floor((roll + ab.relations + 25) / 60)
      ab.tradeProfit = Math.max(-30, Math.min(100, ab.tradeProfit + growth))
      ba.tradeProfit = ab.tradeProfit
      const pct = Math.min(100, Math.floor((ab.tradeBc / Math.max(1, Math.min(empireGross(state, a.id), empireGross(state, b.id)))) * 100))
      const gain = rng.int(1, Math.max(1, 1 + Math.floor(pct / 5)))
      applyDp(state, a.id, b.id, gain)
      applyDp(state, b.id, a.id, gain)
    }
  }
}

export function tickTreaties(state: GameState, rng: Rng): void {
  for (const a of state.empires) {
    for (const b of state.empires) {
      if (a.id === b.id) continue
      const link = getLink(state, a.id, b.id)
      decayTemp(link)
      if (link.treaty === 'nap') applyDp(state, a.id, b.id, rng.int(1, 3))
      if (link.treaty === 'alliance') applyDp(state, a.id, b.id, rng.int(1, 6))
      if (link.peaceLeft > 0) {
        link.peaceLeft -= 1
        if (link.peaceLeft <= 0 && link.treaty === 'peace') link.treaty = 'none'
      }
      if (!link.changed && link.contacted) {
        if (link.relations < link.baseDp) link.relations = clampDp(link.relations + 1)
        else if (link.relations > link.baseDp) link.relations = clampDp(link.relations - 1)
      }
      link.changed = false
    }
  }
}

function humanBonus(empire: Empire | undefined): number {
  return empire?.raceId === 'terran' ? 60 : 0
}

function rollAccept(core: number, temp: number, rng: Rng, acceptAt: number, counterAt: number): 'accept' | 'counter' | 'reject' {
  const sum = core + temp + rng.int(1, 100)
  if (sum >= acceptAt) return 'accept'
  if (sum >= counterAt) return 'counter'
  return 'reject'
}

function grantTech(empire: Empire, techId: string): void {
  if (!empire.tech.known.includes(techId)) empire.tech.known.push(techId)
}

export function unknownTechs(from: Empire, to: Empire): string[] {
  return from.tech.known.filter((id) => TECH_BY_ID[id] && !to.tech.known.includes(id))
}

function setTreaty(state: GameState, aId: string, bId: string, treaty: TreatyKind): void {
  getLink(state, aId, bId).treaty = treaty
  getLink(state, bId, aId).treaty = treaty
}

function oathBreak(state: GameState, breakerId: string, victimId: string): void {
  const victimView = getLink(state, victimId, breakerId)
  victimView.oathBreak += 1
  applyDp(state, victimId, breakerId, -36)
}

export function declareWar(state: GameState, aId: string, bId: string): void {
  if (state.finalWar && (aId === state.playerId || bId === state.playerId)) return
  const ab = getLink(state, aId, bId)
  const ba = getLink(state, bId, aId)
  if (ab.treaty === 'war') return
  if (ab.treaty === 'nap' || ab.treaty === 'alliance' || ab.treaty === 'peace' || ab.tradeBc > 0) oathBreak(state, aId, bId)
  ab.treaty = 'war'
  ba.treaty = 'war'
  ab.tradeBc = 0
  ba.tradeBc = 0
  ab.wars += 1
  ba.wars += 1
  ab.baseDp -= 5
  ba.baseDp -= 5
  // 1oom game_diplo_start_war: relations fall to -76..-100.
  const rng = new Rng(state.rngState)
  const rel = -75 - rng.int(1, 25)
  state.rngState = rng.state
  ab.relations = rel
  ba.relations = rel
}

function signPeace(state: GameState, aId: string, bId: string, rng: Rng): void {
  const turns = rng.int(8, 15)
  for (const [from, to] of [
    [aId, bId],
    [bId, aId],
  ] as const) {
    const link = getLink(state, from, to)
    link.treaty = 'peace'
    link.peaceLeft = turns
    link.tradeBc = 0
    link.spyMission = 'hide'
    link.warDealt = 0
    link.warTaken = 0
    applyDp(state, from, to, 40)
  }
}

export function proposeTreaty(state: GameState, actorId: string, targetId: string, treaty: 'nap' | 'alliance' | 'peace'): string {
  const actor = empireById(state, actorId)
  const target = empireById(state, targetId)
  if (!actor || !target || state.finalWar) return 'Diplomacy is closed.'
  const view = getLink(state, targetId, actorId)
  if (!view.contacted) return 'No contact.'
  if (diplomatGone(state, targetId, actorId)) return 'Their diplomat is gone.'
  const rng = new Rng(state.rngState)
  const core = coreReaction(state, targetId, actorId, rng)
  let result: 'accept' | 'counter' | 'reject' = 'reject'
  if (treaty === 'nap') {
    if (view.relations < 15) result = 'reject'
    else result = rollAccept(core, view.tempTreaty + humanBonus(actor), rng, 75, 50)
  } else if (treaty === 'alliance') {
    if (view.relations < 50) result = 'reject'
    else result = rollAccept(core, view.tempTreaty + humanBonus(actor), rng, 125, 100)
  } else {
    if (view.treaty !== 'war') return 'You are not at war.'
    result = rollAccept(core, view.tempPeace + view.warTaken - view.warDealt + humanBonus(actor), rng, 0, -25)
  }
  state.rngState = rng.state
  if (result === 'accept' || (result === 'counter' && actor.treasury >= 50)) {
    if (treaty === 'peace') signPeace(state, actorId, targetId, rng)
    else {
      setTreaty(state, actorId, targetId, treaty)
      applyDp(state, targetId, actorId, 20)
      applyDp(state, actorId, targetId, 20)
    }
    wearPatience(state, targetId, actorId, treaty === 'peace' ? 'tempPeace' : 'tempTreaty', false)
    state.rngState = rng.state
    return treaty === 'peace' ? 'Peace treaty accepted.' : `${treaty === 'nap' ? 'Non-aggression pact' : 'Alliance'} accepted.`
  }
  wearPatience(state, targetId, actorId, treaty === 'peace' ? 'tempPeace' : 'tempTreaty', true)
  state.rngState = rng.state
  return 'They are not interested at this time.'
}

export function breakTreaty(state: GameState, actorId: string, targetId: string, what: 'nap' | 'alliance' | 'peace' | 'trade'): string {
  const ab = getLink(state, actorId, targetId)
  const ba = getLink(state, targetId, actorId)
  if (what === 'trade') {
    if (ab.tradeBc <= 0) return 'No trade agreement.'
    ab.tradeBc = 0
    ba.tradeBc = 0
    oathBreak(state, actorId, targetId)
    applyDp(state, targetId, actorId, -12)
    return 'Trade agreement broken.'
  }
  if (what === 'peace') {
    if (ab.treaty !== 'peace') return 'No peace treaty.'
    ab.treaty = 'none'
    ba.treaty = 'none'
    ab.peaceLeft = 0
    ba.peaceLeft = 0
    oathBreak(state, actorId, targetId)
    return 'Peace treaty broken.'
  }
  if (ab.treaty !== what) return 'No such treaty.'
  ab.treaty = 'none'
  ba.treaty = 'none'
  oathBreak(state, actorId, targetId)
  applyDp(state, targetId, actorId, -12)
  return 'Treaty broken.'
}

export function offerTrade(state: GameState, actorId: string, targetId: string, amount: number): string {
  const actor = empireById(state, actorId)
  const target = empireById(state, targetId)
  if (!actor || !target || state.finalWar) return 'Diplomacy is closed.'
  const view = getLink(state, targetId, actorId)
  if (view.treaty === 'war') return 'Cannot trade while at war.'
  const cap = tradeCap(state, actorId, targetId)
  const trade = Math.max(0, Math.min(cap, Math.floor(amount)))
  if (trade < 25) return 'Trade amount is too small.'
  const rng = new Rng(state.rngState)
  const result = rollAccept(coreReaction(state, targetId, actorId, rng), view.tempTrade + humanBonus(actor), rng, 100, 75)
  state.rngState = rng.state
  if (result === 'reject') {
    wearPatience(state, targetId, actorId, 'tempTrade', true)
    return 'They are not interested in trade.'
  }
  const mine = getLink(state, actorId, targetId)
  mine.tradeBc = trade
  view.tradeBc = trade
  mine.tradeProfit = -30
  view.tradeProfit = -30
  wearPatience(state, targetId, actorId, 'tempTrade', false)
  return `Trade agreement set at ${trade} BC.`
}

export function exchangeTech(state: GameState, actorId: string, targetId: string, giveId: string, takeId: string): string {
  const actor = empireById(state, actorId)
  const target = empireById(state, targetId)
  if (!actor || !target || state.finalWar) return 'Diplomacy is closed.'
  if (!actor.tech.known.includes(giveId) || target.tech.known.includes(giveId)) return 'Invalid gift technology.'
  if (!target.tech.known.includes(takeId) || actor.tech.known.includes(takeId)) return 'Invalid requested technology.'
  const give = TECH_BY_ID[giveId]
  const take = TECH_BY_ID[takeId]
  if (!give || !take) return 'Unknown technology.'
  const view = getLink(state, targetId, actorId)
  const uta = Math.max(0, Math.min(100, Math.round(((give.level - take.level) / Math.max(1, take.level)) * 100)))
  const rng = new Rng(state.rngState)
  const result = rollAccept(coreReaction(state, targetId, actorId, rng) + view.relations + uta, view.tempExchange + humanBonus(actor), rng, 100, 75)
  state.rngState = rng.state
  if (result === 'reject') {
    wearPatience(state, targetId, actorId, 'tempExchange', true)
    return 'Your offer does not seem fair to us.'
  }
  grantTech(actor, takeId)
  grantTech(target, giveId)
  wearPatience(state, targetId, actorId, 'tempExchange', false)
  applyDp(state, targetId, actorId, 4)
  return `Exchanged ${give.name} for ${take.name}.`
}

export function giveTribute(state: GameState, actorId: string, targetId: string, bc?: number, techId?: string): string {
  const actor = empireById(state, actorId)
  const target = empireById(state, targetId)
  if (!actor || !target) return 'Unknown empire.'
  const view = getLink(state, targetId, actorId)
  if (techId) {
    if (!actor.tech.known.includes(techId) || target.tech.known.includes(techId)) return 'Cannot give that technology.'
    grantTech(target, techId)
    actor.tech.known = actor.tech.known.filter((id) => id !== techId)
    view.techTribute += 1
    applyDp(state, targetId, actorId, 6)
    return `Tribute of ${TECH_BY_ID[techId]?.name ?? techId} accepted.`
  }
  const amount = Math.max(0, Math.floor(bc ?? 0))
  if (amount <= 0 || actor.treasury < amount) return 'Insufficient reserve.'
  actor.treasury -= amount
  target.treasury += amount
  const gross = Math.max(1, empireGross(state, targetId))
  applyDp(state, targetId, actorId, Math.floor((amount / gross) * 12))
  return `Tribute of ${amount} BC accepted.`
}

export function demandTribute(state: GameState, actorId: string, targetId: string): string {
  const actor = empireById(state, actorId)
  const target = empireById(state, targetId)
  if (!actor || !target || state.finalWar) return 'Diplomacy is closed.'
  const view = getLink(state, targetId, actorId)
  if (view.treaty === 'war') return 'They will not pay tribute while at war.'
  const powerA = empirePower(state, actorId)
  const powerB = empirePower(state, targetId)
  const relative = powerA <= powerB ? 0 : Math.min(100, Math.round(((powerA - powerB) / Math.max(1, powerB)) * 100))
  const rng = new Rng(state.rngState)
  const sum = relative + view.relations + PERSONALITY_MOD[target.personality] + rng.int(1, 100)
  state.rngState = rng.state
  applyDp(state, targetId, actorId, -8)
  if (sum >= 120) {
    const gift = unknownTechs(target, actor)[0]
    if (gift) {
      grantTech(actor, gift)
      return `${target.leaderName} yields ${TECH_BY_ID[gift]?.name} as tribute.`
    }
    const bribe = Math.min(target.treasury, Math.max(25, Math.floor(empireGross(state, targetId) * 0.15)))
    target.treasury -= bribe
    actor.treasury += bribe
    return `${target.leaderName} pays ${bribe} BC in tribute.`
  }
  if (sum >= 80) return `${target.leaderName} refuses, but does not escalate.`
  declareWar(state, targetId, actorId)
  return `${target.leaderName} rejects the demand and declares war!`
}

export function threaten(state: GameState, actorId: string, targetId: string): string {
  const actor = empireById(state, actorId)
  const target = empireById(state, targetId)
  if (!actor || !target || state.finalWar) return 'Diplomacy is closed.'
  const powerA = empirePower(state, actorId)
  const powerB = empirePower(state, targetId)
  const relative = powerA <= powerB ? 0 : Math.min(100, Math.round(((powerA - powerB) / powerB) * 100))
  const rng = new Rng(state.rngState)
  const sum = relative + PERSONALITY_MOD[target.personality] + rng.int(1, 100)
  state.rngState = rng.state
  applyDp(state, targetId, actorId, -30 + PERSONALITY_MOD[target.personality])
  if (sum >= 100) {
    const gift = unknownTechs(target, actor).find((id) => (TECH_BY_ID[id]?.level ?? 99) <= fieldLevel(target, TECH_BY_ID[id]!.field) - 10)
    if (gift) {
      grantTech(actor, gift)
      return `${target.leaderName} appeases you with ${TECH_BY_ID[gift]?.name}.`
    }
    const bribe = Math.min(target.treasury, 50 + state.turn * 5)
    target.treasury -= bribe
    actor.treasury += bribe
    return `${target.leaderName} pays ${bribe} BC to avoid war.`
  }
  if (sum >= 75) return `${target.leaderName} cowers but offers nothing.`
  if (sum >= 25) return `${target.leaderName} ignores your threat.`
  declareWar(state, targetId, actorId)
  return `${target.leaderName} declares war!`
}

export function empirePower(state: GameState, empireId: string): number {
  const pop = state.colonies.filter((colony) => colony.ownerId === empireId).reduce((sum, colony) => sum + colony.pop, 0)
  const ships = state.fleets.filter((fleet) => fleet.ownerId === empireId).reduce((sum, fleet) => sum + Object.values(fleet.ships).reduce((n, c) => n + c, 0), 0)
  const tech = empireById(state, empireId)
  const levels = tech ? fieldLevel(tech, 'weapons') + fieldLevel(tech, 'computers') : 0
  return pop + ships * 4 + levels
}

export function answerAudience(state: GameState, accept: boolean): void {
  const offer = state.pendingAudience
  state.pendingAudience = null
  if (!offer) return
  if (offer.kind === 'warning') return
  if (!accept) {
    wearPatience(state, offer.fromId, offer.toId, 'tempTreaty', true)
    return
  }
  if (offer.kind === 'trade' && offer.tradeBc) offerTrade(state, offer.toId, offer.fromId, offer.tradeBc)
  else if (offer.kind === 'peace') {
    const rng = new Rng(state.rngState)
    signPeace(state, offer.fromId, offer.toId, rng)
    state.rngState = rng.state
  } else if (offer.kind === 'nap') {
    setTreaty(state, offer.fromId, offer.toId, 'nap')
    applyDp(state, offer.fromId, offer.toId, 20)
    applyDp(state, offer.toId, offer.fromId, 20)
  } else if (offer.kind === 'alliance') {
    setTreaty(state, offer.fromId, offer.toId, 'alliance')
    applyDp(state, offer.fromId, offer.toId, 20)
  } else if (offer.kind === 'tech' && offer.giveTech && offer.wantTech) {
    exchangeTech(state, offer.toId, offer.fromId, offer.wantTech, offer.giveTech)
  } else if (offer.kind === 'war') declareWar(state, offer.fromId, offer.toId)
  else if (offer.kind === 'tribute' && offer.tributeBc) giveTribute(state, offer.toId, offer.fromId, offer.tributeBc)
}

export function runAiDiplomacy(state: GameState, rng: Rng): void {
  if (state.finalWar) {
    for (const empire of state.empires) {
      if (empire.isPlayer) continue
      if (getLink(state, empire.id, state.playerId).treaty !== 'war') declareWar(state, empire.id, state.playerId)
    }
    return
  }
  for (const ai of state.empires) {
    if (ai.isPlayer) continue
    for (const other of state.empires) {
      if (other.id === ai.id) continue
      const link = getLink(state, ai.id, other.id)
      if (!link.contacted) continue
      const myPower = empirePower(state, ai.id)
      const theirPower = empirePower(state, other.id)
      if (link.treaty === 'war') {
        if (myPower < theirPower * 0.7 && rng.chance(0.25) && other.isPlayer && !state.pendingAudience) {
          state.pendingAudience = { fromId: ai.id, toId: other.id, kind: 'peace', text: `${ai.leaderName} offers a peace treaty.` }
        }
        continue
      }
      if (link.treaty === 'none' && link.relations >= 15 && rng.chance(ai.objective === 'diplomat' ? 0.2 : 0.08) && other.isPlayer && !state.pendingAudience) {
        state.pendingAudience = { fromId: ai.id, toId: other.id, kind: 'nap', text: `${ai.leaderName} proposes a non-aggression pact.` }
      }
      if (link.tradeBc <= 0 && rng.chance(0.12) && other.isPlayer && !state.pendingAudience) {
        const cap = tradeCap(state, ai.id, other.id)
        if (cap >= 25) {
          state.pendingAudience = { fromId: ai.id, toId: other.id, kind: 'trade', tradeBc: cap, text: `${ai.leaderName} offers a trade agreement of ${cap} BC.` }
        }
      }
      wageWar(state, other.id, ai.id, rng)
      if (link.relations >= 19 && rng.chance(0.06) && other.isPlayer && !state.pendingAudience) {
        const give = unknownTechs(ai, other)[0]
        const want = unknownTechs(other, ai)[0]
        if (give && want) {
          state.pendingAudience = {
            fromId: ai.id,
            toId: other.id,
            kind: 'tech',
            giveTech: give,
            wantTech: want,
            text: `${ai.leaderName} offers ${TECH_BY_ID[give]?.name} for ${TECH_BY_ID[want]?.name}.`,
          }
        }
      }
    }
  }
}

const DIFFICULTY_INDEX = { simple: 0, easy: 1, average: 2, hard: 3, impossible: 4 } as const
const HULL_W: Record<string, number> = { small: 1, medium: 5, large: 25, huge: 125, colony: 5 }

function fleetWeight(state: GameState, empireId: string): number {
  const empire = empireById(state, empireId)
  if (!empire) return 1
  let sum = 0
  for (const fleet of state.fleets) {
    if (fleet.ownerId !== empireId) continue
    for (const [designId, count] of Object.entries(fleet.ships)) {
      if (count <= 0 || designId === 'transport') continue
      const hull = empire.designs.find((design) => design.id === designId)?.hull ?? 'small'
      sum += count * (HULL_W[hull] ?? 1)
    }
  }
  return Math.max(1, Math.min(3250000, sum))
}

function ratioWeight(rng: Rng, a: number, b: number): number {
  let ratio = Math.round(((a - b) * 100) / Math.max(1, b))
  ratio = Math.max(-300, Math.min(300, ratio))
  if (ratio === 0) return 0
  if (ratio < 0) return -rng.int(1, -ratio)
  return rng.int(1, ratio)
}

function announceWar(state: GameState, attackerId: string, defenderId: string): void {
  const attacker = empireById(state, attackerId)
  const defender = empireById(state, defenderId)
  if (!attacker || !defender) return
  declareWar(state, attackerId, defenderId)
  if (defender.isPlayer || attacker.isPlayer) {
    const text = `${attacker.leaderName} of the ${attacker.name} has declared war on ${defender.isPlayer ? 'your empire' : defender.name}.`
    enqueueNews(state, 'Declaration of War', text)
    state.events.push({ id: `war-${state.turn}-${attackerId}-${defenderId}`, turn: state.turn, text })
    if (defender.isPlayer && !state.pendingAudience) {
      state.pendingAudience = { fromId: attackerId, toId: defenderId, kind: 'warning', text }
    }
  }
}

function wageWarDo(state: GameState, victimId: string, actorId: string, rng: Rng): void {
  const actor = getLink(state, actorId, victimId)
  if (actor.treaty === 'alliance' || actor.treaty === 'nap') {
    if (DIFFICULTY_INDEX[state.difficulty] < 2) return
    const expansionist = empireById(state, actorId)?.objective === 'expansionist'
    const breakAlliance = actor.treaty === 'alliance' && (rng.int(0, 3) === 0 || (rng.int(0, 1) === 0 && expansionist))
    const breakNap = actor.treaty === 'nap' && (rng.int(0, 1) === 0 || expansionist)
    if (breakAlliance || breakNap) {
      const cap = actor.treaty === 'nap' ? 20 : 30
      actor.treaty = 'none'
      getLink(state, victimId, actorId).treaty = 'none'
      oathBreak(state, actorId, victimId)
      if (actor.relations > 30) {
        actor.relations = cap
        getLink(state, victimId, actorId).relations = cap
      }
    }
    return
  }
  if (actor.treaty === 'peace' && actor.peaceLeft > 0) return
  announceWar(state, actorId, victimId)
}

/**
 * 1oom game_ai_classic_diplo_wage_war. p1 is the victim, p2 is the AI considering war.
 * Declarations take effect immediately; the human is notified and cannot reject them.
 */
export function wageWar(state: GameState, victimId: string, actorId: string, rng: Rng): void {
  const actor = empireById(state, actorId)
  const victim = empireById(state, victimId)
  if (!actor || !victim || actor.isPlayer) return
  const link = getLink(state, actorId, victimId)
  if (link.treaty === 'war' || !link.contacted) return
  const difficulty = DIFFICULTY_INDEX[state.difficulty]
  const ceasefire = link.treaty === 'peace' && link.peaceLeft > 0
  if (actor.personality === 'erratic' && rng.int(1, 300) <= difficulty && (victim.isPlayer ? !ceasefire : true)) {
    announceWar(state, actorId, victimId)
  } else {
    if (rng.int(0, 19) === 0 && (actor.objective === 'militarist' || actor.objective === 'expansionist') && actor.personality !== 'honorable' && (victim.isPlayer ? !ceasefire : true)) {
      const fleet = ratioWeight(rng, fleetWeight(state, victimId), fleetWeight(state, actorId))
      const score = link.relations - fleet + PERSONALITY_MOD[actor.personality]
      if (score < -150) wageWarDo(state, victimId, actorId, rng)
    }
    if (rng.int(0, 19) === 0 && (victim.isPlayer ? !ceasefire : true)) {
      const prod = ratioWeight(rng, Math.max(1, empireGross(state, victimId)), Math.max(1, empireGross(state, actorId)))
      const score = link.relations - prod + PERSONALITY_MOD[actor.personality]
      if (score < -150) wageWarDo(state, victimId, actorId, rng)
    }
  }
  if (victim.isPlayer && difficulty >= 2) {
    let wars = 0
    for (const other of state.empires) {
      if (other.id !== victimId && getLink(state, victimId, other.id).treaty === 'war') wars += 1
    }
    if (wars < difficulty && link.relations < -30) {
      const chance = Math.floor(-link.relations / 10)
      if (rng.int(1, 10) <= chance) wageWarDo(state, victimId, actorId, rng)
    }
  }
  if (link.relations <= -80 && getLink(state, actorId, victimId).treaty !== 'war') wageWarDo(state, victimId, actorId, rng)
}

export function applyCouncilVoteRelations(state: GameState, voterId: string, votedFor: string | null, candidates: [string, string]): void {
  const [a, b] = candidates
  if (votedFor && votedFor !== voterId) {
    applyDp(state, votedFor, voterId, 24)
    const other = votedFor === a ? b : a
    if (other !== voterId) applyDp(state, other, voterId, -12)
  } else if (!votedFor) {
    if (a !== voterId) applyDp(state, a, voterId, -6)
    if (b !== voterId) applyDp(state, b, voterId, -6)
  }
}

export function shareFinalWarTech(state: GameState): void {
  const ais = state.empires.filter((empire) => !empire.isPlayer)
  const pool = new Set<string>()
  for (const empire of ais) for (const id of empire.tech.known) pool.add(id)
  for (const empire of ais) {
    for (const id of pool) grantTech(empire, id)
    for (const other of ais) {
      if (other.id === empire.id) continue
      setTreaty(state, empire.id, other.id, 'alliance')
    }
    declareWar(state, empire.id, state.playerId)
    getLink(state, empire.id, state.playerId).relations = -100
    getLink(state, state.playerId, empire.id).relations = -100
  }
}

export function setSpyMissionSafe(state: GameState, fromId: string, toId: string, mission: SpyMission): void {
  getLink(state, fromId, toId).spyMission = mission
}

export function contactedEmpires(state: GameState, empireId: string): Empire[] {
  return state.empires.filter((empire) => empire.id !== empireId && getLink(state, empireId, empire.id).contacted)
}

export function noteBombardment(state: GameState, attackerId: string, defenderId: string): void {
  applyDp(state, defenderId, attackerId, -20)
  getLink(state, attackerId, defenderId).warDealt += 8
  getLink(state, defenderId, attackerId).warTaken += 8
  const treaty = getLink(state, attackerId, defenderId).treaty
  if (treaty === 'peace' || treaty === 'nap' || treaty === 'alliance') {
    oathBreak(state, attackerId, defenderId)
    declareWar(state, attackerId, defenderId)
  } else if (treaty !== 'war') declareWar(state, attackerId, defenderId)
}

