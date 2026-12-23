import { empireScore } from '../sim'
import type { GameState } from '../sim'
import { cutsceneUrl } from './colonyAssets'

type Props = {
  state: GameState
  onMenu: () => void
}

export function EndingOverlay({ state, onMenu }: Props) {
  const victory = state.phase === 'victory' || state.phase === 'council' || state.phase === 'crisis'
  if (!victory && state.phase !== 'defeat') return null
  const score = empireScore(state, state.playerEmpireId)
  const player = state.empires.find((e) => e.id === state.playerEmpireId)
  const title =
    state.phase === 'council'
      ? 'Galactic Council Victory'
      : state.phase === 'crisis'
        ? 'Crisis Victory'
        : victory
          ? 'Conquest Victory'
          : 'Empire Defeated'
  return (
    <div className="ending-overlay">
      <img className="ending-art" src={cutsceneUrl(victory ? 'endingVictory' : 'endingDefeat')} alt="" />
      <div className="ending-card">
        <div className="assault-kicker">{player?.name ?? 'Empire'}</div>
        <h2>{title}</h2>
        <div className="ending-stats">
          <span>Colonies {score.colonies}</span>
          <span>Pop {score.pop.toFixed(0)}</span>
          <span>Factories {score.factories.toFixed(0)}</span>
          <span>Ships {score.ships}</span>
          <span>Techs {score.techs}</span>
          <span>Score {score.total.toFixed(0)}</span>
        </div>
        <button className="btn primary" onClick={onMenu}>Return to Menu</button>
      </div>
    </div>
  )
}
