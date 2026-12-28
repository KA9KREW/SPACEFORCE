import {
  TECH_BY_ID,
  TECH_CATALOG,
  TECH_FIELD_IDS,
  quintile,
  type TechField,
} from '../data'
import type { Empire, GameState } from './types'
import { Rng } from './rng'
import { affinityChance, availableProjects, discoveryChance, fieldLevel, projectCost } from './techEffects'

export function rebalanceResearch(empire: Empire, field: TechField, value: number): void {
  const sliders = empire.tech.sliders
  const locks = empire.tech.locks
  const next = Math.max(0, Math.min(100, Math.round(value)))
  const locked = TECH_FIELD_IDS.filter((id) => locks[id] && id !== field)
  const lockedSum = locked.reduce((sum, id) => sum + sliders[id], 0)
  const room = Math.max(0, 100 - lockedSum)
  const applied = Math.min(next, room)
  sliders[field] = applied
  const others = TECH_FIELD_IDS.filter((id) => id !== field && !locks[id])
  const remain = room - applied
  if (others.length === 0) {
    sliders[field] = room
    return
  }
  const current = others.reduce((sum, id) => sum + sliders[id], 0)
  if (current <= 0) {
    const each = Math.floor(remain / others.length)
    let leftover = remain - each * others.length
    for (const id of others) {
      sliders[id] = each + (leftover > 0 ? 1 : 0)
      leftover -= leftover > 0 ? 1 : 0
    }
    return
  }
  let assigned = 0
  others.forEach((id, index) => {
    if (index === others.length - 1) sliders[id] = remain - assigned
    else {
      const share = Math.round((sliders[id] / current) * remain)
      sliders[id] = share
      assigned += share
    }
  })
}

export function equalizeResearch(empire: Empire): void {
  const target: Record<TechField, number> = {
    computers: 16,
    construction: 16,
    forceFields: 16,
    planetology: 16,
    propulsion: 18,
    weapons: 18,
  }
  const locked = TECH_FIELD_IDS.filter((id) => empire.tech.locks[id])
  if (locked.length === 0) {
    empire.tech.sliders = { ...target }
    return
  }
  const lockedSum = locked.reduce((sum, id) => sum + empire.tech.sliders[id], 0)
  const open = TECH_FIELD_IDS.filter((id) => !empire.tech.locks[id])
  const room = Math.max(0, 100 - lockedSum)
  const weight = open.reduce((sum, id) => sum + target[id], 0) || 1
  let assigned = 0
  open.forEach((id, index) => {
    if (index === open.length - 1) empire.tech.sliders[id] = room - assigned
    else {
      const share = Math.round((target[id] / weight) * room)
      empire.tech.sliders[id] = share
      assigned += share
    }
  })
}

function hasGuarantee(ids: string[], kind: 'planetShield' | 'robotic' | 'missile' | 'fuel'): boolean {
  return ids.some((id) => TECH_BY_ID[id]?.guarantee === kind)
}

export function rollTechTree(rng: Rng, empire: Empire): void {
  let tree: string[] = []
  for (let guard = 0; guard < 40; guard += 1) {
    tree = []
    for (const field of TECH_FIELD_IDS) {
      const chance = affinityChance(empire, field)
      const group = TECH_CATALOG.filter((tech) => tech.field === field && !tech.starter)
      const picked = group.filter(() => rng.chance(chance))
      const byQ = new Map<number, typeof group>()
      for (const tech of group) {
        const q = quintile(tech.level)
        const list = byQ.get(q) ?? []
        list.push(tech)
        byQ.set(q, list)
      }
      for (const [q, list] of byQ) {
        if (list.some((tech) => picked.includes(tech))) continue
        const fallback = list[Math.floor(rng.next() * list.length)]
        if (fallback) picked.push(fallback)
        void q
      }
      for (const tech of picked) tree.push(tech.id)
    }
    if (
      hasGuarantee(tree, 'planetShield') &&
      hasGuarantee(tree, 'robotic') &&
      hasGuarantee(tree, 'missile') &&
      hasGuarantee(tree, 'fuel') &&
      tree.some((id) => id === 'fuel-6' || id === 'fuel-7' || id === 'fuel-8')
    ) {
      break
    }
  }
  if (!tree.some((id) => id === 'fuel-6' || id === 'fuel-7' || id === 'fuel-8')) tree.push('fuel-6')
  empire.tech.tree = tree
  ensureProjects(empire)
}

export function ensureProjects(empire: Empire): void {
  for (const field of TECH_FIELD_IDS) {
    const options = availableProjects(empire, field)
    const current = empire.tech.project[field]
    if (current && (options.some((tech) => tech.id === current) || current.startsWith('advanced:'))) continue
    if (options[0]) empire.tech.project[field] = options[0].id
    else if (empire.tech.tree.some((id) => TECH_BY_ID[id]?.field === field) && options.length === 0 && fieldDone(empire, field)) {
      empire.tech.project[field] = `advanced:${fieldLevel(empire, field) + 5}`
    } else empire.tech.project[field] = null
  }
}

function fieldDone(empire: Empire, field: TechField): boolean {
  return empire.tech.tree.every((id) => {
    const tech = TECH_BY_ID[id]
    return !tech || tech.field !== field || empire.tech.known.includes(id)
  })
}

export function researchSliderSum(empire: Empire): number {
  return TECH_FIELD_IDS.reduce((sum, id) => sum + empire.tech.sliders[id], 0)
}

export function advanceEmpireResearch(state: GameState, empire: Empire, rng: Rng): void {
  const fund = empire.tech.pending
  empire.tech.pending = 0
  ensureProjects(empire)
  for (const field of TECH_FIELD_IDS) {
    const spend = fund * (empire.tech.sliders[field] / 100)
    if (spend <= 0.0001) {
      empire.tech.invested[field] *= 0.9
      continue
    }
    const invested = empire.tech.invested[field]
    const interest = Math.min(invested * 0.15, spend * 2)
    empire.tech.invested[field] = invested + spend + interest
    const project = empire.tech.project[field]
    if (!project) continue
    const base = projectCost(empire, state.difficulty, field)
    if (empire.tech.invested[field] < base) continue
    const chance = discoveryChance(empire.tech.invested[field], base)
    const roll = rng.int(1, 100)
    if (chance > 0 && roll <= chance) discover(state, empire, field, project)
  }
}

export function discover(state: GameState, empire: Empire, field: TechField, project: string): void {
  empire.tech.invested[field] = 0
  if (project.startsWith('advanced:')) {
    const level = Number(project.split(':')[1] ?? fieldLevel(empire, field) + 5)
    const id = `advanced:${field}:${level}`
    if (!empire.tech.known.includes(id)) empire.tech.known.push(id)
    if (empire.isPlayer) pushNotice(state, { id, name: `Advanced ${field} ${level}`, field, moo1: 'Advanced Technology' })
  } else {
    const tech = TECH_BY_ID[project]
    if (tech && !empire.tech.known.includes(tech.id)) {
      empire.tech.known.push(tech.id)
      if (empire.isPlayer) {
        pushNotice(state, { id: tech.id, name: tech.name, field: tech.field, moo1: tech.moo1 })
        state.events.push({
          id: `tech-${state.turn}-${tech.id}`,
          turn: state.turn,
          text: `Breakthrough: ${tech.name}.`,
        })
      }
    }
  }
  empire.tech.project[field] = null
  ensureProjects(empire)
}

function pushNotice(state: GameState, note: GameState['pendingTech']): void {
  if (!note) return
  if (!state.pendingTech) state.pendingTech = note
  else state.techQueue.push(note)
}

