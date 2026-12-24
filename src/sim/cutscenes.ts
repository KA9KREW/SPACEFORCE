import type { GameState, TechCutscene } from './types'

export function enqueueTechCutscene(state: GameState, scene: Omit<TechCutscene, 'id'>) {
  const sabotage = scene.kind === 'spy_sabotage'
  if (!sabotage && scene.techIds.length === 0) return
  const item: TechCutscene = {
    ...scene,
    sabotageDetail: scene.sabotageDetail ?? null,
    id: `cut-${state.nextId++}`,
  }
  if (!state.pendingTechCutscene) state.pendingTechCutscene = item
  else state.techCutsceneQueue.push(item)
}

export function dismissTechCutscene(state: GameState) {
  state.pendingTechCutscene = state.techCutsceneQueue.shift() ?? null
}

export function skipTechCutscenes(state: GameState) {
  state.pendingTechCutscene = null
  state.techCutsceneQueue = []
}

export function grantEmpireTech(state: GameState, empireId: string, techId: string) {
  const empire = state.empires.find((e) => e.id === empireId)
  if (!empire || empire.techs.includes(techId)) return false
  empire.techs.push(techId)
  if (empire.researching === techId) {
    empire.researching = null
  }
  return true
}
