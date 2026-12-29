import { describe, expect, it } from 'vitest'
import {
  TECH_CATALOG,
  TECH_COPY,
  isGenericEffectLine,
  techEffectLine,
  techEffectLineFor,
  type TechEffect,
} from '../../data'
import { knownLibraryTechs, libraryMatches } from '../techLibrary'

const EFFECT_KINDS: TechEffect['k'][] = [
  'computer',
  'ecm',
  'robotic',
  'scanner',
  'comms',
  'oracle',
  'nullifier',
  'factory',
  'waste',
  'armor',
  'ground',
  'repair',
  'shield',
  'pshield',
  'gshield',
  'eco',
  'terraform',
  'env',
  'enrich',
  'clone',
  'bio',
  'antidote',
  'fuel',
  'engine',
  'special',
  'weapon',
  'hand',
  'gate',
  'none',
]

function sentenceCount(text: string): number {
  return text
    .split(/[.!?]+/)
    .map((part) => part.trim())
    .filter(Boolean).length
}

describe('technology descriptions and effect lines', () => {
  it('gives every catalog tech an original 1–2 sentence description', () => {
    expect(TECH_CATALOG.length).toBeGreaterThan(0)
    expect(Object.keys(TECH_COPY)).toHaveLength(TECH_CATALOG.length)
    for (const tech of TECH_CATALOG) {
      expect(tech.desc.trim().length, tech.id).toBeGreaterThan(24)
      expect(sentenceCount(tech.desc), tech.id).toBeGreaterThanOrEqual(1)
      expect(sentenceCount(tech.desc), tech.id).toBeLessThanOrEqual(2)
      expect(TECH_COPY[tech.id]?.desc).toBe(tech.desc)
    }
  })

  it('builds a specific effect line for every tech and every effect kind', () => {
    const seen = new Set<TechEffect['k']>()
    for (const tech of TECH_CATALOG) {
      const line = techEffectLineFor(tech)
      seen.add(tech.effect.k)
      expect(isGenericEffectLine(line), `${tech.id}: ${line}`).toBe(false)
    }
    for (const kind of EFFECT_KINDS) {
      if (kind === 'none') {
        expect(isGenericEffectLine(techEffectLine({ k: 'none' }))).toBe(false)
        continue
      }
      expect(seen.has(kind), kind).toBe(true)
    }
  })

  it('prints the sample effect lines with real numbers', () => {
    expect(techEffectLine({ k: 'factory', cost: 8 })).toBe('Factories cost 8 BC (was 9)')
    expect(techEffectLine({ k: 'robotic', n: 3 })).toBe('Each colonist operates 3 factories')
    expect(techEffectLine({ k: 'shield', cls: 3 })).toBe('Ship shield class 3')
    expect(techEffectLine({ k: 'eco', per: 2 })).toBe('Cleans 2 waste per BC')
    expect(techEffectLine({ k: 'env', env: 'toxic' })).toBe('Allows colonizing Toxic planets')
    expect(techEffectLine({ k: 'ground', bonus: 10 })).toBe('Ground combat +10')
    expect(techEffectLine({ k: 'fuel', range: 4 })).toBe('Fuel range 4 parsecs (was 3)')
    const laser = TECH_CATALOG.find((tech) => tech.id === 'laser')!
    expect(techEffectLineFor(laser)).toContain('1–4 damage')
    expect(techEffectLineFor(laser)).toContain('range 1')
    expect(techEffectLineFor(laser)).toContain('heavy')
  })

  it('lists only known techs in the library and can search them', () => {
    const known = knownLibraryTechs(['laser', 'eco-2', 'missing'])
    expect(known.map((tech) => tech.id).sort()).toEqual(['eco-2', 'laser'])
    const laser = known.find((tech) => tech.id === 'laser')!
    const eco = known.find((tech) => tech.id === 'eco-2')!
    expect(libraryMatches(laser, 'laser')).toBe(true)
    expect(libraryMatches(eco, 'waste')).toBe(true)
    expect(libraryMatches(laser, 'zzzz')).toBe(false)
  })
})
