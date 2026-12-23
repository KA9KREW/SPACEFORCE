import { ANCIENT_RELIC_TECH } from '../data'
import type { Empire } from './types'

export type TechEffects = {
  accuracy: number
  ecm: number
  armor: number
  industry: number
  research: number
  growth: number
  shipCost: number
  fuel: number
  speed: number
  shield: number
  bombard: number
  plagueCare: boolean
  maxPop: number
}

export function techEffects(empire: Empire): TechEffects {
  const t = new Set(empire.techs)
  const relic = t.has(ANCIENT_RELIC_TECH)
  return {
    accuracy:
      0.7 +
      (t.has('battleScanner') ? 0.08 : 0) +
      (t.has('tacticalCore') ? 0.1 : 0) +
      (t.has('oracleArray') ? 0.06 : 0) +
      (relic ? 0.05 : 0),
    ecm: (t.has('ecmSuite') ? 0.1 : 0) + (t.has('oracleArray') ? 0.08 : 0) + (relic ? 0.04 : 0),
    armor: (t.has('reinforcedHull') ? 1 : 0) + (t.has('adamantAlloys') ? 2 : 0),
    industry: (t.has('roboticWorks') ? 1.12 : 1) * (t.has('adamantAlloys') ? 1.08 : 1),
    research: (t.has('researchNet') ? 1.1 : 1) * (t.has('oracleArray') ? 1.12 : 1) * (relic ? 1.25 : 1),
    growth: (t.has('hydroponics') ? 1.08 : 1) * (t.has('ecoRestoration') ? 1.12 : 1) * (t.has('gaiaMandate') ? 1.08 : 1),
    shipCost: (t.has('capitalHull') ? 0.9 : 1) * (t.has('adamantAlloys') ? 0.9 : 1),
    fuel: (t.has('jumpCorridor') ? 1.12 : 1) * (t.has('warpSails') ? 1.06 : 1),
    speed: (t.has('hyperlaneDrive') ? 1.08 : 1) * (t.has('jumpCorridor') ? 1.1 : 1),
    shield: (t.has('deflectorField') ? 1.06 : 1) * (t.has('citadelField') ? 1.2 : 1) * (t.has('shields3') ? 1.08 : 1),
    bombard: (t.has('fusionLance') ? 1.15 : 1) * (t.has('stellarBombard') ? 1.25 : 1),
    plagueCare: t.has('ecoRestoration') || t.has('gaiaMandate'),
    maxPop: t.has('gaiaMandate') ? 1.15 : 1,
  }
}

export function isHostileNpc(factionId: Empire['factionId']): boolean {
  return factionId === 'remnant' || factionId === 'guardian' || factionId === 'monster' || factionId === 'invader'
}

export function isNeutralMonster(factionId: Empire['factionId']): boolean {
  return factionId === 'guardian' || factionId === 'monster'
}
