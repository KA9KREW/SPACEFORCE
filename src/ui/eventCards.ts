import {
  TECH_BY_ID,
  TECH_FIELDS,
  WEAPON_BY_ID,
  type RaceId,
  type TechEffect,
  type TechField,
  type TechNotice,
} from '../data'

export type EventCardKind = 'scientist' | 'spy' | 'conquered-tech'

export const GNN_ANCHOR_CARD = 'assets/portraits/cards/gnn-anchor.webp'

export function raceEventCard(raceId: RaceId, kind: EventCardKind): string {
  return `assets/portraits/cards/${raceId}-${kind}.webp`
}

export function fieldDisplayName(field: TechField): string {
  return TECH_FIELDS.find((item) => item.id === field)?.name ?? field
}

const SPECIAL_BLURB: Record<string, string> = {
  'reserve-tanks': 'Ships can mount reserve fuel tanks for extra range.',
  'battle-scanner': 'Combat scanner that reveals enemy ship details.',
  stabilizer: 'Inertial stabilizer improves beam accuracy in combat.',
  nullifier: 'Inertial nullifier raises ship defense against beams.',
  'beam-focus': 'High energy focus extends beam weapon range.',
  repulsor: 'Repulsor beam pushes attacking ships away.',
  cloak: 'Cloaking device hides the ship until it fires.',
  zyro: 'Zyro shield weakens incoming missiles.',
  lightning: 'Lightning shield damages nearby enemy ships.',
  stasis: 'Stasis field freezes a target ship for a round.',
  'black-hole': 'Black hole generator destroys a ship outright.',
  pulsar: 'Energy pulsar damages every enemy ship in range.',
  'ion-pulsar': 'Ionic pulsar strips shields from nearby enemies.',
  dissipator: 'Warp dissipator slows enemy ships in combat.',
  teleport: 'Sub-space teleporter lets the ship jump during battle.',
  interdictor: 'Sub-space interdictor blocks enemy retreats.',
  'drop-beams': 'Combat transporters drop troops onto a planet.',
  displace: 'Displacement device randomly relocates the ship.',
  interceptor: 'Anti-missile rockets shoot down incoming missiles.',
  'ion-stream': 'Ion stream projector disables enemy systems.',
  'neutron-stream': 'Neutron stream projector kills enemy crews.',
  atmosphere: 'Terraforms a planet toward a friendlier atmosphere.',
}

export function techEffectBlurb(effect: TechEffect): string {
  switch (effect.k) {
    case 'computer':
      return `Improves ship targeting with Battle Computer Mark ${effect.mark}.`
    case 'ecm':
      return `Jams enemy fire control with ECM Mark ${effect.mark}.`
    case 'robotic':
      return `Lets each colonist operate ${effect.n} factories.`
    case 'scanner':
      return `Extends scanner range to ${effect.range} parsecs.`
    case 'comms':
      return 'Enables hyperspace communications with distant fleets.'
    case 'oracle':
      return 'Reveals enemy colonies and fleets across the galaxy.'
    case 'nullifier':
      return 'Nullifies enemy computers during combat.'
    case 'factory':
      return `Lowers factory construction cost to ${effect.cost} BC.`
    case 'waste':
      return `Cuts industrial waste to ${Math.round(effect.rate * 100)}%.`
    case 'armor':
      return `Upgrades ship armor and adds +${effect.ground} ground combat.`
    case 'ground':
      return `Improves ground troops by +${effect.bonus}.`
    case 'repair':
      return `Repairs ${Math.round(effect.pct * 100)}% of ship damage after combat.`
    case 'shield':
      return `Equips Class ${effect.cls} deflector shields.`
    case 'pshield':
      return `Colony shield Class ${effect.cls} for ${effect.cost} BC.`
    case 'gshield':
      return `Personal shields add +${effect.bonus} ground combat.`
    case 'eco':
      return `Cleans ${effect.per} waste per colonist.`
    case 'terraform':
      return `Raises terraforming to +${effect.plus} at ${effect.cost} BC per step.`
    case 'env':
      return `Allows colonies on ${effect.env} worlds.`
    case 'enrich':
      return 'Soil enrichment raises colony size and growth.'
    case 'clone':
      return `Cloning costs ${effect.cost} BC per million colonists.`
    case 'bio':
      return `Biological weapon that kills ${effect.pop} million colonists per hit.`
    case 'antidote':
      return 'Protects colonies against biological attacks.'
    case 'fuel':
      return effect.range >= 99 ? 'Unlimited fuel range.' : `Fuel range ${effect.range} parsecs.`
    case 'engine':
      return `Warp ${effect.warp} engines.`
    case 'special':
      return SPECIAL_BLURB[effect.id] ?? 'Unlocks a new ship system.'
    case 'weapon': {
      const weapon = WEAPON_BY_ID[effect.id]
      return weapon ? `${weapon.name}: ${weapon.min}–${weapon.max} damage, range ${weapon.range}.` : 'New ship weapon.'
    }
    case 'hand':
      return `Ground troops gain +${effect.bonus} from better sidearms.`
    case 'gate':
      return 'Star gates move fleets instantly between gated colonies.'
    case 'none':
      return ''
  }
}

export function techNoticeBlurb(note: TechNotice): string {
  const tech = TECH_BY_ID[note.id]
  if (tech) {
    const effect = techEffectBlurb(tech.effect)
    if (effect) return effect
    if (tech.moo1 && tech.moo1 !== tech.name) return tech.moo1
    return `${fieldDisplayName(tech.field)} discovery.`
  }
  if (note.id.startsWith('advanced:')) {
    return `Advances ${fieldDisplayName(note.field)} research beyond the known tree.`
  }
  if (note.moo1 && note.moo1 !== note.name) return note.moo1
  return `${fieldDisplayName(note.field)} discovery.`
}
