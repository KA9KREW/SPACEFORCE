import { TECH_BY_ID, TECHS } from '../data'
import { empireById, logLine } from './query'
import type { GameState } from './types'

export function availableTechs(state: GameState, empireId: string) {
  const empire = empireById(state, empireId)
  return TECHS.filter(
    (tech) => !empire.techs.includes(tech.id) && tech.requires.every((req) => empire.techs.includes(req)),
  )
}

export function setResearch(state: GameState, techId: string) {
  const empire = empireById(state, state.playerEmpireId)
  const tech = TECH_BY_ID[techId]
  if (!tech) return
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
