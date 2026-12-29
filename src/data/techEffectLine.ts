import { ENVIRONMENT_DEFS } from './planets'
import { TECH_CATALOG, type ArmorId, type TechDef, type TechEffect } from './techCatalog'
import { WEAPON_BY_ID, type WeaponDef } from './weapons'

export const GENERIC_EFFECT_LINES = [
  'New ship weapon.',
  'Unlocks a new ship system.',
  'Research discovery.',
  'No direct empire bonus.',
] as const

const ARMOR_NAME: Record<ArmorId, string> = {
  titanium: 'Titanium',
  duralloy: 'Duralloy',
  zortrium: 'Zortrium',
  andrium: 'Andrium',
  tritanium: 'Tritanium',
  adamantium: 'Adamantium',
  neutronium: 'Neutronium',
}

const SPECIAL_LINE: Record<string, string> = {
  'reserve-tanks': 'Ship range +3 parsecs',
  'battle-scanner': 'Combat scanner · attack +1 · initiative +3',
  stabilizer: 'Combat maneuver +2 · black hole damage −15%',
  nullifier: 'Combat maneuver +4 · black hole damage −30%',
  'beam-focus': 'Beam weapon range +3',
  repulsor: 'Pushes an attacking ship back 1 space',
  cloak: 'Cloaked defense +5 · uncloaks to fire',
  zyro: 'Destroys missiles 75% of the time, −1% per missile level',
  lightning: 'Destroys missiles 100% of the time, −1% per missile level',
  stasis: 'Freezes one enemy group for 1 turn',
  'black-hole': 'Destroys 25–100% of a stack, −2% per shield class',
  pulsar: 'Hits adjacent ships for 5 damage +1 per 2 firing ships',
  'ion-pulsar': 'Hits adjacent ships for 10 damage +1 per firing ship',
  dissipator: '50% chance to cut enemy combat speed by 1',
  teleport: 'Jumps anywhere on the combat map · first fire',
  interdictor: 'Blocks enemy sub-space teleporters',
  'drop-beams': '50% chance troops land before orbital defenses fire',
  displace: 'Avoids 1/3 of directed weapon attacks',
  interceptor: 'Shoots down missiles 40% of the time, −1% per missile level',
  'ion-stream': 'Strips 20%+ armor from a stack · range 2',
  'neutron-stream': 'Strips 40%+ armor from a stack · range 2',
  atmosphere: 'Converts hostile worlds to Minimal · 200 BC',
}

function previousFactoryCost(cost: number): number {
  const steps = [10, 9, 8, 7, 6, 5, 4, 3, 2]
  const index = steps.indexOf(cost)
  return index <= 0 ? 10 : steps[index - 1]!
}

function previousFuelRange(range: number): number {
  if (range >= 99) return 10
  return Math.max(3, range - 1)
}

function weaponSpecials(weapon: WeaponDef): string[] {
  const specials: string[] = []
  if (weapon.shots > 1) specials.push(`${weapon.shots} shots`)
  if (weapon.volley > 1) specials.push(`${weapon.volley}-warhead volley`)
  if (weapon.halveShield) specials.push('halves shields')
  if (weapon.stream) specials.push('streaming')
  if (weapon.allowHeavy) specials.push(`heavy ${weapon.min}–${weapon.heavyMax} damage, range ${weapon.heavyRange}`)
  if (weapon.kind === 'missile' || weapon.kind === 'torpedo') {
    specials.push(`speed ${weapon.speed}`)
    if (weapon.tracking > 0) specials.push(`tracking +${weapon.tracking}`)
  }
  if (weapon.kind === 'torpedo') specials.push('fires every other turn')
  if (weapon.kind === 'bomb') specials.push('planetary bombardment only')
  return specials
}

export function weaponEffectLine(weapon: WeaponDef): string {
  const damage = weapon.min === weapon.max ? `${weapon.min} damage` : `${weapon.min}–${weapon.max} damage`
  const specials = weaponSpecials(weapon)
  return [`${damage}, range ${weapon.range}`, ...specials].join(' · ')
}

export function techEffectLine(effect: TechEffect): string {
  switch (effect.k) {
    case 'computer':
      return `Battle computer mark ${effect.mark}`
    case 'ecm':
      return `ECM mark ${effect.mark}`
    case 'robotic':
      return `Each colonist operates ${effect.n} factories`
    case 'scanner':
      return `Scanner range ${effect.range} parsecs`
    case 'comms':
      return 'Redirect fleets already in hyperspace'
    case 'oracle':
      return 'Halves enemy shield strength against beams'
    case 'nullifier':
      return 'Scrambles enemy computers and ECM by 2–6 marks'
    case 'factory':
      return `Factories cost ${effect.cost} BC (was ${previousFactoryCost(effect.cost)})`
    case 'waste':
      return effect.rate <= 0 ? 'Factories produce no waste' : `Factory waste ${Math.round(effect.rate * 100)}%`
    case 'armor':
      return `${ARMOR_NAME[effect.id]} armor · ground combat +${effect.ground}`
    case 'ground':
      return `Ground combat +${effect.bonus}`
    case 'repair':
      return `Repairs ${Math.round(effect.pct * 100)}% of hull each combat turn`
    case 'shield':
      return `Ship shield class ${effect.cls}`
    case 'pshield':
      return `Colony shield class ${effect.cls} · ${effect.cost} BC`
    case 'gshield':
      return `Ground combat +${effect.bonus}`
    case 'eco':
      return `Cleans ${effect.per} waste per BC`
    case 'terraform':
      return `Terraforming +${effect.plus} · ${effect.cost} BC per million`
    case 'env':
      return `Allows colonizing ${ENVIRONMENT_DEFS[effect.env].name} planets`
    case 'enrich':
      return effect.size >= 0.5
        ? `Gaia worlds · size +${Math.round(effect.size * 100)}% · growth ×${effect.growth} · ${effect.cost} BC`
        : `Fertile worlds · size +${Math.round(effect.size * 100)}% · growth +${Math.round((effect.growth - 1) * 100)}% · ${effect.cost} BC`
    case 'clone':
      return `Cloning costs ${effect.cost} BC per million colonists`
    case 'bio':
      return `Lowers enemy max population by ${effect.pop} million per hit`
    case 'antidote':
      return `Cancels ${effect.pop} million bio casualties per attack`
    case 'fuel':
      return effect.range >= 99
        ? 'Unlimited fuel range'
        : `Fuel range ${effect.range} parsecs (was ${previousFuelRange(effect.range)})`
    case 'engine':
      return `Warp ${effect.warp} engines`
    case 'special':
      return SPECIAL_LINE[effect.id] ?? ''
    case 'weapon': {
      const weapon = WEAPON_BY_ID[effect.id]
      return weapon ? weaponEffectLine(weapon) : ''
    }
    case 'hand':
      return `Ground combat +${effect.bonus}`
    case 'gate':
      return 'Star gates move fleets instantly between gated colonies'
    case 'none':
      return 'Field level increases with no extra device'
  }
}

export function techEffectLineFor(tech: TechDef): string {
  return techEffectLine(tech.effect)
}

export function isGenericEffectLine(line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed) return true
  return (GENERIC_EFFECT_LINES as readonly string[]).includes(trimmed)
}

export function missingTechCopyIds(): string[] {
  return TECH_CATALOG.filter((tech) => !tech.desc?.trim()).map((tech) => tech.id)
}
