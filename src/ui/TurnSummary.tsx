import type { Command, GameState, TurnSummaryItem } from '../sim'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onJump: (item: TurnSummaryItem) => void
}

export function TurnSummary({ state, dispatch, onJump }: Props) {
  if (state.turnSummary.length === 0) return null
  return (
    <div className="turn-summary">
      <div className="turn-summary-head">
        <b>Turn Summary</b>
        <button className="btn icon-btn" onClick={() => dispatch({ type: 'dismissSummary' })} aria-label="Dismiss summary">×</button>
      </div>
      <div className="turn-summary-list">
        {state.turnSummary.map((item) => (
          <button key={item.id} className="btn turn-summary-item" onClick={() => onJump(item)}>
            {item.text}
          </button>
        ))}
      </div>
    </div>
  )
}
