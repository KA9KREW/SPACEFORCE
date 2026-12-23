import { TECH_BY_ID, TECH_FIELDS, TECHS, type TechField } from '../data'
import { empireById, logLine } from './query'
import type { GameState } from './types'

export function availableTechs(state: GameState, empireId: string) {
  const empire = empireById(state, empireId)
  return TECHS.filter(
    (tech) =>
      tech.id !== 'ancientRelic' &&
      !empire.techs.includes(tech.id) &&
      tech.requires.every((req) => empire.techs.includes(req)),
  )
}

export function techsInField(field: TechField) {
  return TECHS.filter((t) => t.field === field && t.id !== 'ancientRelic').sort((a, b) => a.tier - b.tier)
}

export function fieldProgress(state: GameState, empireId: string, field: TechField) {
  const empire = empireById(state, empireId)
  const list = techsInField(field)
  const known = list.filter((t) => empire.techs.includes(t.id))
  const next = list.find((t) => !empire.techs.includes(t.id) && t.requires.every((req) => empire.techs.includes(req)))
  const researching = empire.researching ? TECH_BY_ID[empire.researching] : undefined
  const active = researching?.field === field ? researching : null
  const progress = active ? Math.max(0, Math.min(1, empire.research / Math.max(1, active.cost))) : known.length / Math.max(1, list.length)
  return { list, known, next, active, progress }
}

export function setResearch(state: GameState, techId: string) {
  const empire = empireById(state, state.playerEmpireId)
  const tech = TECH_BY_ID[techId]
  if (!tech || tech.id === 'ancientRelic') return
  if (empire.techs.includes(techId)) return
  if (!tech.requires.every((req) => empire.techs.includes(req))) return
  empire.researching = techId
}

export function tickResearch(state: GameState, empireId: string) {
  const empire = empireById(state, empireId)
  if (!empire.alive) return
  if (!empire.researching) {
    const next = availableTechs(state, empireId)[0]
    if (next) empire.researching = next.id
  }
  const tech = empire.researching ? TECH_BY_ID[empire.researching] : undefined
  if (!tech) return
  if (empire.research >= tech.cost) {
    empire.research -= tech.cost
    empire.techs.push(tech.id)
    logLine(state, `${empire.name} discovered ${tech.name}.`)
    empire.researching = availableTechs(state, empireId)[0]?.id ?? null
  }
}

export { TECH_FIELDS }
