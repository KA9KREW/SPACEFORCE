import type { Command, GameState } from '../sim'

type Props = { state: GameState; dispatch: (c: Command) => void }

export function GnnModal({ state, dispatch }: Props) {
  const news = state.pendingNews
  if (!news) return null
  const needsChoice = news.choices.length > 0 && !news.resolved
  return (
    <div className="modal-back gnn-back">
      <div className="modal gnn-modal" onClick={(e) => e.stopPropagation()}>
        <div className="gnn-ticker">
          <span>GNN</span>
          <div className="gnn-ticker-track">{news.ticker} · TURN {news.turn} · {news.title.toUpperCase()}</div>
        </div>
        <div className="gnn-body">
          <div className="gnn-anchor" aria-hidden="true">
            <div className="gnn-head">
              <i className="eye left" />
              <i className="eye right" />
              <i className="mouth" />
            </div>
            <div className="gnn-neck" />
            <div className="gnn-torso">
              <i className="core" />
            </div>
            <div className="gnn-base" />
          </div>
          <div className="gnn-copy">
            <div className="gnn-kicker">Galactic News Network</div>
            <h2>{news.title}</h2>
            <p>{news.body}</p>
            <div className="gnn-impact">
              <b>Gameplay impact</b>
              <p>{news.impact}</p>
            </div>
            {needsChoice ? (
              <div className="row">
                {news.choices.map((choice) => (
                  <button key={choice.id} className="btn gold" onClick={() => dispatch({ type: 'newsChoice', choiceId: choice.id })}>
                    {choice.label}
                  </button>
                ))}
              </div>
            ) : (
              <button className="btn primary" onClick={() => dispatch({ type: 'dismissNews' })}>Acknowledge</button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
