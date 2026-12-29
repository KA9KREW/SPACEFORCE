import { TECH_BY_ID, TECH_FIELD_IDS, type SpyMission, type TechField } from '../data'
import { applyDp, declareWar, getLink } from './diplomacy'
import { colonyAt, empireById, empireGross } from './query'
import { fieldLevel } from './techEffects'
import { Rng } from './rng'
import type { GameState } from './types'

export function spyHireCost(computerLevel: number, livingSpies: number, darlok: boolean): number {
  const first = 25 + 2 * computerLevel
  const raw = first * 2 ** Math.max(0, livingSpies)
  return darlok ? Math.max(1, Math.floor(raw / 2)) : raw
}

export function securityRating(pct: number): number {
  return Math.max(0, Math.min(20, pct)) * 2
}

export function collectCovertCosts(state: GameState): void {
  for (const empire of state.empires) {
    const gross = empireGross(state, empire.id)
    const spyPct = state.empires.reduce((sum, other) => {
      if (other.id === empire.id) return sum
      return sum + getLink(state, empire.id, other.id).spySpend
    }, 0)
    const spend = gross * ((empire.securityPct + spyPct) / 100)
    empire.treasury = Math.max(0, empire.treasury - spend)
    for (const other of state.empires) {
      if (other.id === empire.id) continue
      const link = getLink(state, empire.id, other.id)
      if (!link.contacted || link.spySpend <= 0) continue
      link.spyBank += (gross * link.spySpend) / 100
      const cost = spyHireCost(fieldLevel(empire, 'computers'), link.spies, empire.raceId === 'nyxari')
      while (link.spyBank >= cost && link.spies < 12) {
        link.spyBank -= cost
        link.spies += 1
      }
    }
  }
}

function d3sum(rng: Rng, dice: number): number {
  let total = 0
  for (let i = 0; i < dice; i += 1) total += rng.int(1, 3)
  return total
}

function pushSpy(state: GameState, text: string, starId?: string, actorId?: string, techId?: string): void {
  if (state.empires.find((empire) => empire.isPlayer)) {
    state.spyQueue.push({ text, starId, actorId, techId })
    if (!state.pendingSpy) state.pendingSpy = state.spyQueue.shift() ?? null
  }
  state.events.push({ id: `spy-${state.turn}-${state.events.length}`, turn: state.turn, text, starId })
}

function stealable(thiefKnown: string[], victim: { tech: { known: string[] } }, stealNumber: number): { field: TechField; id: string }[] {
  const options: { field: TechField; id: string }[] = []
  for (const field of TECH_FIELD_IDS) {
    const candidates = victim.tech.known
      .map((id) => TECH_BY_ID[id])
      .filter((tech) => tech && tech.field === field && tech.level <= stealNumber && !thiefKnown.includes(tech.id))
      .sort((a, b) => b!.level - a!.level)
    if (candidates[0]) options.push({ field, id: candidates[0].id })
  }
  return options
}

function applySteal(state: GameState, thiefId: string, victimId: string, techId: string): void {
  const thief = empireById(state, thiefId)
  const tech = TECH_BY_ID[techId]
  if (!thief || !tech) return
  if (!thief.tech.known.includes(techId)) thief.tech.known.push(techId)
  if (thief.isPlayer || victimId === state.playerId) {
    pushSpy(state, `${thief.name} stole ${tech.name}.`, undefined, thief.id, tech.id)
  }
}

function sabotageColony(state: GameState, spyOwnerId: string, colonyStar: string, mode: 'bases' | 'factories' | 'revolt', spies: number, rng: Rng): boolean {
  const colony = colonyAt(state, colonyStar)
  const spyOwner = empireById(state, spyOwnerId)
  if (!colony || !spyOwner) return false
  const chances = Math.max(1, Math.ceil(fieldLevel(spyOwner, 'weapons') / 10))
  if (mode === 'bases') {
    if (colony.bases <= 0) return false
    let killed = 0
    for (let s = 0; s < spies; s += 1) {
      for (let c = 0; c < chances; c += 1) {
        if (colony.bases > 0 && rng.chance(0.5)) {
          colony.bases -= 1
          killed += 1
        }
      }
    }
    if (killed > 0) {
      pushSpy(state, `Saboteurs destroyed ${killed} missile base${killed === 1 ? '' : 's'} on ${colony.name}.`, colony.starId, spyOwner.id)
      return true
    }
    return false
  }
  if (mode === 'factories') {
    if (colony.factories <= 0) return false
    let killed = 0
    for (let s = 0; s < spies; s += 1) {
      for (let c = 0; c < chances; c += 1) {
        const n = Math.min(colony.factories, rng.int(1, 5))
        colony.factories -= n
        killed += n
      }
    }
    if (killed > 0) {
      pushSpy(state, `Saboteurs destroyed ${killed} factories on ${colony.name}.`, colony.starId, spyOwner.id)
      return true
    }
    return false
  }
  let added = 0
  for (let s = 0; s < spies; s += 1) {
    added += Math.max(1, Math.floor(colony.pop * (rng.int(2, 10) / 100)))
  }
  colony.rebels = Math.min(colony.pop, colony.rebels + added)
  pushSpy(state, `Unrest spreads on ${colony.name}: ${colony.rebels} million in revolt.`, colony.starId, spyOwner.id)
  if (colony.rebels >= Math.ceil(colony.pop * 0.5)) {
    state.gnnQueue.push({
      kind: 'rebellion',
      title: 'Colony Rebellion',
      text: `${colony.name} has risen in open revolt.`,
      starId: colony.starId,
    })
  }
  return true
}

function politicalHit(state: GameState, victimId: string, blamedId: string, sabotage: boolean, rng: Rng): void {
  const penalty = sabotage ? d3sum(rng, 20) : d3sum(rng, 10)
  applyDp(state, victimId, blamedId, -penalty)
  if (getLink(state, victimId, blamedId).relations <= -50 && getLink(state, victimId, blamedId).treaty !== 'war') {
    declareWar(state, victimId, blamedId)
  }
}

type SpyFate = { hide: boolean; infiltrate: boolean; identified: boolean; frame: boolean; confess: boolean; killed: boolean }

function rollSecurity(state: GameState, victimId: string, spyOwnerId: string, hiding: boolean, rng: Rng): SpyFate {
  const victim = empireById(state, victimId)!
  const spyOwner = empireById(state, spyOwnerId)!
  let roll = rng.int(1, 100) + securityRating(victim.securityPct)
  const techDiff = fieldLevel(victim, 'computers') - fieldLevel(spyOwner, 'computers')
  if (techDiff > 0) roll += techDiff
  if (victim.raceId === 'nyxari') roll += 20
  if (hiding) roll -= 30
  if (roll <= 0) return { hide: hiding, infiltrate: !hiding, identified: false, frame: true, confess: false, killed: false }
  if (roll <= 30) return { hide: hiding, infiltrate: !hiding, identified: false, frame: false, confess: false, killed: false }
  if (roll <= 50) return { hide: hiding, infiltrate: !hiding, identified: true, frame: false, confess: false, killed: false }
  if (roll <= 70) return { hide: hiding, infiltrate: false, identified: false, frame: false, confess: false, killed: false }
  if (roll <= 99) return { hide: hiding, infiltrate: false, identified: false, frame: false, confess: false, killed: true }
  return { hide: hiding, infiltrate: false, identified: true, frame: false, confess: true, killed: true }
}

function rollInfiltrate(state: GameState, victimId: string, spyOwnerId: string, rng: Rng): { ok: boolean; frame: boolean } {
  const victim = empireById(state, victimId)!
  const spyOwner = empireById(state, spyOwnerId)!
  let roll = rng.int(1, 100)
  const techDiff = fieldLevel(spyOwner, 'computers') - fieldLevel(victim, 'computers')
  if (techDiff > 0) roll += techDiff
  if (spyOwner.raceId === 'nyxari') roll += 20
  if (roll >= 100) return { ok: true, frame: true }
  if (roll >= 85) return { ok: true, frame: false }
  return { ok: false, frame: false }
}

export function resolveSpies(state: GameState, rng: Rng): void {
  for (const victim of state.empires) {
    for (const owner of state.empires) {
      if (owner.id === victim.id) continue
      const link = getLink(state, owner.id, victim.id)
      if (link.spies <= 0) continue
      const hiding = link.spyMission === 'hide' || !link.contacted
      let confessed = false
      const cleared: SpyFate[] = []
      for (let i = 0; i < link.spies; i += 1) {
        const fate = rollSecurity(state, victim.id, owner.id, hiding, rng)
        if (fate.killed) {
          link.spies = Math.max(0, link.spies - 1)
          if (victim.isPlayer || owner.isPlayer) pushSpy(state, `${victim.name} eliminated a ${owner.name} spy.`, undefined, owner.id)
        }
        if (fate.confess) confessed = true
        if (fate.infiltrate) cleared.push(fate)
      }
      if (hiding) continue
      if (confessed) {
        politicalHit(state, victim.id, owner.id, link.spyMission === 'sabotage', rng)
        continue
      }
      const successes: { identified: boolean; frame: boolean }[] = []
      for (const fate of cleared) {
        const inf = rollInfiltrate(state, victim.id, owner.id, rng)
        if (inf.ok) successes.push({ identified: fate.identified, frame: fate.frame || inf.frame })
      }
      if (successes.length === 0) continue
      let missionOk = false
      if (link.spyMission === 'espionage') {
        const victimEmpire = empireById(state, victim.id)!
        const thief = empireById(state, owner.id)!
        let stealNumber = 1
        const highest = Math.max(...TECH_FIELD_IDS.map((field) => fieldLevel(victimEmpire, field)))
        for (let i = 0; i < successes.length; i += 1) stealNumber = Math.max(stealNumber, rng.int(1, Math.max(1, highest)))
        const options = stealable(thief.tech.known, victimEmpire, stealNumber)
        if (options.length > 0) {
          missionOk = true
          if (owner.isPlayer) {
            state.pendingSteal = { targetId: victim.id, fields: options.map((item) => item.field) }
          } else {
            applySteal(state, owner.id, victim.id, rng.pick(options).id)
          }
        }
      } else if (link.spyMission === 'sabotage') {
        const colonies = state.colonies.filter((colony) => colony.ownerId === victim.id)
        if (colonies.length > 0) {
          if (owner.isPlayer) {
            state.pendingSabotage = { targetId: victim.id, spies: successes.length }
            missionOk = true
          } else {
            const target = rng.pick(colonies)
            const mode = target.bases > 0 && rng.chance(0.4) ? 'bases' : rng.chance(0.5) ? 'factories' : 'revolt'
            missionOk = sabotageColony(state, owner.id, target.starId, mode, successes.length, rng)
          }
        }
      }
      if (!missionOk) continue
      const canFrame = successes.some((item) => item.frame)
      if (canFrame) {
        const others = state.empires.filter((empire) => empire.id !== owner.id && empire.id !== victim.id && getLink(state, victim.id, empire.id).contacted)
        if (others.length >= 2) {
          const framed = rng.pick(others)
          politicalHit(state, victim.id, framed.id, link.spyMission === 'sabotage', rng)
          if (victim.isPlayer) pushSpy(state, `${victim.name} believes the ${framed.name} were responsible.`, undefined, owner.id)
        }
      } else if (successes.some((item) => item.identified)) {
        politicalHit(state, victim.id, owner.id, link.spyMission === 'sabotage', rng)
        if (victim.isPlayer || owner.isPlayer) pushSpy(state, `${victim.name} identified ${owner.name} spies.`, undefined, owner.id)
      }
    }
  }
}

export function finishSabotage(state: GameState, starId: string, mode: 'bases' | 'factories' | 'revolt'): void {
  const pending = state.pendingSabotage
  state.pendingSabotage = null
  if (!pending) return
  const rng = new Rng(state.rngState)
  sabotageColony(state, state.playerId, starId, mode, pending.spies, rng)
  state.rngState = rng.state
}

export function finishSteal(state: GameState, field: TechField): void {
  const pending = state.pendingSteal
  state.pendingSteal = null
  if (!pending) return
  const thief = empireById(state, state.playerId)
  const victim = empireById(state, pending.targetId)
  if (!thief || !victim) return
  const options = victim.tech.known
    .map((id) => TECH_BY_ID[id])
    .filter((tech) => tech && tech.field === field && !thief.tech.known.includes(tech.id))
    .sort((a, b) => b!.level - a!.level)
  if (options[0]) applySteal(state, thief.id, victim.id, options[0].id)
}

export function skipCovert(state: GameState): void {
  state.pendingSabotage = null
  state.pendingSteal = null
}

export function setSpySpend(state: GameState, targetId: string, pct: number): void {
  const link = getLink(state, state.playerId, targetId)
  link.spySpend = Math.max(0, Math.min(10, Math.round(pct)))
}

export function setSpyMission(state: GameState, targetId: string, mission: SpyMission): void {
  getLink(state, state.playerId, targetId).spyMission = mission
}

export function runAiSpies(state: GameState): void {
  for (const empire of state.empires) {
    if (empire.isPlayer) continue
    empire.securityPct = empire.personality === 'xenophobic' || empire.raceId === 'nyxari' ? 8 : 4
    for (const other of state.empires) {
      if (other.id === empire.id) continue
      const link = getLink(state, empire.id, other.id)
      if (!link.contacted) continue
      link.spySpend = empire.objective === 'technologist' || empire.raceId === 'nyxari' ? 6 : 3
      if (link.treaty === 'war' || empire.personality === 'ruthless') link.spyMission = 'sabotage'
      else if (empire.objective === 'technologist' || empire.raceId === 'nyxari') link.spyMission = 'espionage'
      else link.spyMission = 'hide'
    }
  }
}

