import {
  AFFINITY_CHANCE,
  AI_RESEARCH_COST,
  BASE_HP,
  DIFFICULTY_RESEARCH,
  GRADE_COST,
  POP_PURCHASE_COST,
  ROBOTIC_CONTROLS_START,
  STARTING_RANGE,
  TECH_BY_ID,
  TECH_FIELD_IDS,
  TRANSPORT_HP,
  quintile,
  type ArmorId,
  type TechDef,
  type TechField,
} from '../data'
import type { Difficulty } from '../data'
import type { Empire } from './types'
import { RACE_BY_ID } from '../data'

export function knows(empire: Empire, id: string): boolean {
  return empire.tech.known.includes(id)
}

export function techsIn(empire: Empire, field: TechField): TechDef[] {
  return empire.tech.known.map((id) => TECH_BY_ID[id]).filter((tech): tech is TechDef => Boolean(tech) && tech.field === field)
}

export function fieldLevel(empire: Empire, field: TechField): number {
  const known = techsIn(empire, field)
  const discoveries = known.filter((tech) => !tech.starter)
  const advanced = empire.tech.known
    .filter((id) => id.startsWith(`advanced:${field}:`))
    .map((id) => Number(id.split(':')[2] ?? 0))
  const highest = Math.max(0, ...known.map((tech) => tech.level), ...advanced)
  const level = Math.floor(highest * 0.8) + 1 + discoveries.length + advanced.length
  return Math.max(1, Math.min(99, level))
}

export function gradeOf(empire: Empire, field: TechField): keyof typeof GRADE_COST {
  const mod = RACE_BY_ID[empire.raceId].researchMod[field] ?? 1
  if (mod <= 0.6) return 'excellent'
  if (mod <= 0.8) return 'good'
  if (mod >= 1.25) return 'poor'
  return 'average'
}

export function affinityChance(empire: Empire, field: TechField): number {
  return AFFINITY_CHANCE[gradeOf(empire, field)] ?? 0.5
}

/** Racial research grade. 1oom applies this to both human and computer players. */
export function costModifier(empire: Empire, field: TechField): number {
  return GRADE_COST[gradeOf(empire, field)] ?? 1
}

export function researchScale(empire: Empire, difficulty: Difficulty): number {
  if (!empire.isPlayer) return AI_RESEARCH_COST
  return DIFFICULTY_RESEARCH[difficulty] ?? 30
}

export function researchBaseCost(difficulty: Difficulty, level: number, modifier: number): number {
  const scale = DIFFICULTY_RESEARCH[difficulty] ?? 30
  return Math.max(1, Math.round(scale * level * level * modifier))
}

export function projectCost(empire: Empire, difficulty: Difficulty, field: TechField): number {
  const project = empire.tech.project[field]
  if (!project) return 0
  const scale = researchScale(empire, difficulty)
  const modifier = costModifier(empire, field)
  if (project.startsWith('advanced:')) {
    const level = Number(project.split(':')[1] ?? fieldLevel(empire, field) + 5)
    return Math.max(1, Math.round(scale * level * level * modifier))
  }
  const tech = TECH_BY_ID[project]
  if (!tech) return 0
  return Math.max(1, Math.round(scale * tech.level * tech.level * modifier))
}

/** +1% chance per extra 2% of base cost. At double cost the chance is 50. */
export function discoveryChance(invested: number, base: number): number {
  if (base <= 0 || invested < base) return 0
  return Math.max(0, Math.min(100, Math.floor(((invested - base) / base) * 50)))
}

export function bulbFill(invested: number, base: number): number {
  if (base <= 0) return 0
  return Math.max(0, Math.min(1, invested / base))
}

export function bestEffect<T>(empire: Empire, pick: (tech: TechDef) => T | null, better: (a: T, b: T) => T): T | null {
  let best: T | null = null
  for (const id of empire.tech.known) {
    const tech = TECH_BY_ID[id]
    if (!tech) continue
    const value = pick(tech)
    if (value == null) continue
    best = best == null ? value : better(best, value)
  }
  return best
}

export function battleComputer(empire: Empire): number {
  return bestEffect(
    empire,
    (tech) => (tech.effect.k === 'computer' ? tech.effect.mark : null),
    Math.max,
  ) ?? 0
}

export function ecmLevel(empire: Empire): number {
  return bestEffect(
    empire,
    (tech) => (tech.effect.k === 'ecm' ? tech.effect.mark : null),
    Math.max,
  ) ?? 0
}

export function shieldClass(empire: Empire): number {
  return bestEffect(
    empire,
    (tech) => (tech.effect.k === 'shield' ? tech.effect.cls : null),
    Math.max,
  ) ?? 0
}

export function planetaryShieldClass(empire: Empire): number {
  return bestEffect(
    empire,
    (tech) => (tech.effect.k === 'pshield' ? tech.effect.cls : null),
    Math.max,
  ) ?? 0
}

export function planetaryShieldCost(empire: Empire): number {
  return bestEffect(
    empire,
    (tech) => (tech.effect.k === 'pshield' ? tech.effect.cost : null),
    (a, b) => Math.max(a, b),
  ) ?? 0
}

export function roboticControlsOf(empire: Empire): number {
  const allowance =
    bestEffect(
      empire,
      (tech) => (tech.effect.k === 'robotic' ? tech.effect.n : null),
      Math.max,
    ) ?? ROBOTIC_CONTROLS_START
  return allowance + RACE_BY_ID[empire.raceId].extraFactoriesPerPop
}

export function factoryCostOf(empire: Empire): number {
  return bestEffect(
    empire,
    (tech) => (tech.effect.k === 'factory' ? tech.effect.cost : null),
    Math.min,
  ) ?? 10
}

export function wasteRateOf(empire: Empire): number {
  if (RACE_BY_ID[empire.raceId].ignoreWaste) return 0
  return bestEffect(
    empire,
    (tech) => (tech.effect.k === 'waste' ? tech.effect.rate : null),
    Math.min,
  ) ?? 1
}

export function ecoPerBc(empire: Empire): number {
  if (RACE_BY_ID[empire.raceId].ignoreWaste) return 0
  return bestEffect(
    empire,
    (tech) => (tech.effect.k === 'eco' ? tech.effect.per : null),
    Math.max,
  ) ?? 2
}

export function warpOf(empire: Empire): number {
  return bestEffect(
    empire,
    (tech) => (tech.effect.k === 'engine' ? tech.effect.warp : null),
    Math.max,
  ) ?? 1
}

export function fuelOf(empire: Empire): number {
  return bestEffect(
    empire,
    (tech) => (tech.effect.k === 'fuel' ? tech.effect.range : null),
    Math.max,
  ) ?? STARTING_RANGE
}

export function armorId(empire: Empire): ArmorId {
  const order: ArmorId[] = ['titanium', 'duralloy', 'zortrium', 'andrium', 'tritanium', 'adamantium', 'neutronium']
  let best: ArmorId = 'titanium'
  for (const id of empire.tech.known) {
    const tech = TECH_BY_ID[id]
    if (tech?.effect.k === 'armor' && order.indexOf(tech.effect.id) > order.indexOf(best)) best = tech.effect.id
  }
  return best
}

export function groundArmorBonus(empire: Empire): number {
  let armor = 0
  let suit = 0
  for (const id of empire.tech.known) {
    const tech = TECH_BY_ID[id]
    if (!tech) continue
    if (tech.effect.k === 'armor') armor = Math.max(armor, tech.effect.ground)
    if (tech.effect.k === 'ground') suit = Math.max(suit, tech.effect.bonus)
  }
  return armor + suit
}

export function groundShieldBonus(empire: Empire): number {
  return bestEffect(
    empire,
    (tech) => (tech.effect.k === 'gshield' ? tech.effect.bonus : null),
    Math.max,
  ) ?? 0
}

export function handWeaponBonus(empire: Empire): number {
  return bestEffect(
    empire,
    (tech) => (tech.effect.k === 'hand' ? tech.effect.bonus : null),
    Math.max,
  ) ?? 0
}

export function cloneCost(empire: Empire): number {
  return bestEffect(
    empire,
    (tech) => (tech.effect.k === 'clone' ? tech.effect.cost : null),
    Math.min,
  ) ?? POP_PURCHASE_COST
}

export function terraformBonus(empire: Empire): { plus: number; cost: number } {
  let plus = 0
  let cost = 5
  for (const id of empire.tech.known) {
    const tech = TECH_BY_ID[id]
    if (tech?.effect.k === 'terraform' && tech.effect.plus >= plus) {
      plus = tech.effect.plus
      cost = tech.effect.cost
    }
  }
  return { plus, cost }
}

export function hostileEnv(empire: Empire): Set<string> {
  const open = new Set<string>()
  for (const id of empire.tech.known) {
    const tech = TECH_BY_ID[id]
    if (tech?.effect.k === 'env') open.add(tech.effect.env)
  }
  return open
}

export function bestMissileId(empire: Empire): string {
  let best = 'nuclear-missile'
  let level = 1
  for (const id of empire.tech.known) {
    const tech = TECH_BY_ID[id]
    if (tech?.effect.k === 'weapon' && (tech.moo1.includes('Missile') || tech.moo1.includes('Rocket') || tech.moo1.includes('Torpedo'))) {
      if (tech.level >= level) {
        level = tech.level
        best = tech.effect.id
      }
    }
  }
  return best
}

export function baseHits(empire: Empire): number {
  return BASE_HP[armorId(empire)] ?? 50
}

export function transportHits(empire: Empire): number {
  return TRANSPORT_HP[armorId(empire)] ?? 15
}

export function openQuintile(empire: Empire, field: TechField): number {
  const known = techsIn(empire, field)
  if (known.length === 0) return 0
  return Math.max(...known.map((tech) => quintile(tech.level))) + 1
}

export function availableProjects(empire: Empire, field: TechField): TechDef[] {
  const gate = openQuintile(empire, field)
  return empire.tech.tree
    .map((id) => TECH_BY_ID[id])
    .filter((tech): tech is TechDef => Boolean(tech) && tech.field === field && !tech.starter && !knows(empire, tech.id) && quintile(tech.level) <= gate)
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
}

export function fieldNames(): TechField[] {
  return [...TECH_FIELD_IDS]
}
