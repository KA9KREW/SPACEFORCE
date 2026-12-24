import { TECH_BY_ID, TECHS, hasTrait, techsInField, type TechField } from '../data'
import { enqueueTechCutscene } from './cutscenes'
import { empireById, logLine } from './query'
import { pushSummary } from './summary'
import { techEffects } from './techEffects'
import type { GameState } from './types'

export function availableTechs(state: GameState, empireId: string) {
  const empire = empireById(state, empireId)
  return TECHS.filter(
    (tech) => !empire.techs.includes(tech.id) && tech.requires.every((req) => empire.techs.includes(req)),
  )
}

export function nextTechInField(state: GameState, empireId: string, field: TechField) {
  const empire = empireById(state, empireId)
  return techsInField(field).find(
    (tech) => !empire.techs.includes(tech.id) && tech.requires.every((req) => empire.techs.includes(req)),
  )
}

export function fieldProgress(state: GameState, empireId: string, field: TechField) {
  const empire = empireById(state, empireId)
  const tree = techsInField(field)
  const known = tree.filter((tech) => empire.techs.includes(tech.id)).length
  return { known, total: tree.length, ratio: tree.length ? known / tree.length : 0 }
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
  const need = Math.round(tech.cost * (hasTrait(empire.traitIds, 'uncreative') ? 1.25 : 1))
  if (empire.research >= need) {
    empire.research -= need
    const granted: string[] = []
    if (!empire.techs.includes(tech.id)) {
      empire.techs.push(tech.id)
      granted.push(tech.id)
    }
    if (hasTrait(empire.traitIds, 'creative')) {
      for (const sibling of techsInField(tech.field)) {
        if (sibling.tier === tech.tier && !empire.techs.includes(sibling.id)) {
          empire.techs.push(sibling.id)
          granted.push(sibling.id)
        }
      }
    }
    logLine(state, `${empire.name} discovered ${tech.name}.`)
    if (empire.isPlayer) {
      pushSummary(state, 'tech', `Research complete: ${tech.name}`, { open: 'tech' })
      enqueueTechCutscene(state, {
        kind: 'research',
        techIds: granted.length ? granted : [tech.id],
        empireId: empire.id,
        framedEmpireId: null,
        colonyName: null,
        planetId: null,
        biome: null,
        status: null,
        sabotageDetail: null,
      })
    }
    empire.researching = availableTechs(state, empireId)[0]?.id ?? null
  }
}

export function researchProgress(state: GameState, empireId: string) {
  const empire = empireById(state, empireId)
  const tech = empire.researching ? TECH_BY_ID[empire.researching] : undefined
  if (!tech) return { tech: null, ratio: 0, bank: empire.research, cost: 0 }
  return { tech, ratio: Math.max(0, Math.min(1, empire.research / tech.cost)), bank: empire.research, cost: tech.cost }
}

export function researchMultiplier(state: GameState, empireId: string) {
  return techEffects(empireById(state, empireId)).research
}
