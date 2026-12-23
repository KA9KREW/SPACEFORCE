import { BIOME_DEFS, WORLD_BIOMES } from './biomes'
import { BUILDINGS } from './buildings'
import { ARMORS, COMPONENTS, COMPUTERS } from './components'
import { HULLS } from './hulls'
import { ANCIENT_RELIC, ANCIENT_RELIC_TECH, TECH_BY_ID } from './techs'

const PASSIVE_UNLOCKS: Record<string, string[]> = {
  battleScanner: ['+8% beam and missile accuracy'],
  researchNet: ['+10% research'],
  ecmSuite: ['Enemy shots suffer ECM'],
  tacticalCore: ['+12% accuracy', 'Longer weapon lock'],
  oracleArray: ['Deep ECM', '+accuracy', 'Research spike'],
  reinforcedHull: ['+1 ship armor'],
  roboticWorks: ['+12% industry'],
  capitalHull: ['Cheaper hulls'],
  adamantAlloys: ['+2 ship armor', '+8% industry', 'Further ship-cost cut'],
  deflectorField: ['Improved shield recharge'],
  shields3: ['+8% shield strength'],
  citadelField: ['Fortress screens for ships and colonies'],
  hydroponics: ['Faster population growth'],
  terraforming: ['Improve a colony biome one habitability step'],
  ecoRestoration: ['Cure plagues', '+12% growth'],
  gaiaMandate: ['+8% growth', '+15% max population'],
  ionDrive: ['Longer range and faster cruise'],
  warpSails: ['Deeper fuel tanks'],
  hyperlaneDrive: ['Faster strategic movement'],
  subspaceDrive: ['Long-range jump cruise'],
  jumpCorridor: ['Maximum fuel range', 'Peak warp velocity'],
  fusionLance: ['Stronger orbital bombardment'],
  stellarBombard: ['Heavy orbital strikes'],
  stellarConverter: ['Planet-killer beam', 'Worlds become asteroid belts'],
  [ANCIENT_RELIC_TECH]: ['+25% research', 'Combat computer bonus'],
}

export function techById(techId: string) {
  if (techId === ANCIENT_RELIC_TECH) return ANCIENT_RELIC
  return TECH_BY_ID[techId]
}

export function techUnlocks(techId: string): string[] {
  const unlocks: string[] = []
  const seen = new Set<string>()
  const push = (label: string) => {
    if (seen.has(label)) return
    seen.add(label)
    unlocks.push(label)
  }

  for (const building of BUILDINGS) {
    if (building.requiredTech === techId) push(building.name)
  }
  if (techId === 'terraforming') push('Gravity Generator')
  for (const hull of HULLS) {
    if (hull.requiredTech === techId) push(hull.name)
  }
  for (const component of COMPONENTS) {
    if (component.requiredTech === techId) push(component.name)
  }
  for (const armor of ARMORS) {
    if (armor.requiredTech === techId) push(armor.name)
  }
  for (const computer of COMPUTERS) {
    if (computer.requiredTech === techId) push(`${computer.name} computer`)
  }
  for (const biomeId of WORLD_BIOMES) {
    const biome = BIOME_DEFS[biomeId]
    if (biome.colonizeTech === techId) push(`Colonize ${biome.name} worlds`)
  }
  for (const passive of PASSIVE_UNLOCKS[techId] ?? []) push(passive)

  const tech = techById(techId)
  if (unlocks.length === 0 && tech) push(tech.desc)
  return unlocks
}
