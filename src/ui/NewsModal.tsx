import type { Command, GameState } from '../sim'

type Props = { state: GameState; dispatch: (c: Command) => void }

export function NewsModal({ state, dispatch }: Props) {
  const news = state.pendingNews
  if (!news) return null
  const needsChoice = news.choices.length > 0 && !news.resolved
  return (
    <div className="modal-back gnn-back">
      <div className="modal gnn-modal" onClick={(e) => e.stopPropagation()}>
        <div className="gnn-ticker">{news.ticker}</div>
        <div className="gnn-stage">
          <div className="gnn-anchor" aria-hidden="true">
            <div className="gnn-halo" />
            <div className="gnn-head">
              <span className="gnn-eye" />
              <span className="gnn-eye" />
            </div>
            <div className="gnn-neck" />
            <div className="gnn-torso">
              <span className="gnn-core" />
            </div>
          </div>
          <div className="gnn-copy">
            <div className="gnn-kicker">Galactic News Network · Turn {news.turn}</div>
            <h2>{news.title}</h2>
            <p>{news.body}</p>
            <p className="gnn-impact">{news.impact}</p>
          </div>
        </div>
        {needsChoice ? (
          <div className="stack">
            {news.choices.map((choice) => (
              <button
                key={choice.id}
                className="btn gold"
                onClick={() => dispatch({ type: 'newsChoice', choiceId: choice.id })}
              >
                {choice.label}
                <div className="muted">{choice.impact}</div>
              </button>
            ))}
          </div>
        ) : (
          <button className="btn primary" onClick={() => dispatch({ type: 'dismissNews' })}>
            Acknowledge
          </button>
        )}
      </div>
    </div>
  )
}
