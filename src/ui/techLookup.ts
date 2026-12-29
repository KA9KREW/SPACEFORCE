import { TECH_BY_ID, TECH_BY_NAME, type TechDef } from '../data'

export function techFromIdOrName(idOrName: string): TechDef | undefined {
  return TECH_BY_ID[idOrName] ?? TECH_BY_NAME[idOrName]
}
