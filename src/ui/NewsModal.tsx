import type { Command, GameState } from '../sim'
import { cutsceneUrl } from './colonyAssets'

type Props = { state: GameState; dispatch: (c: Command) => void }

export function NewsModal({ state, dispatch }: Props) {
  const news = state.pendingNews
  if (!news) return null
  const needsChoice = news.choices.length > 0 && !news.resolved
  const council = news.sourceId === 'councilCalled'
  return (
    <div className="modal-back gnn-back">
      <div className={`modal gnn-modal gnn-broadcast ${council ? 'council-broadcast' : ''}`} onClick={(e) => e.stopPropagation()} style={{ maxHeight: 'calc(100dvh - 12px)', overflow: 'auto' }}>
        <div className="gnn-ticker">{news.ticker}</div>
        <div className="gnn-stage">
          <div className="gnn-studio" aria-hidden="true">
            <img src={cutsceneUrl(council ? 'councilChamber' : 'gnnStudio')} alt="" />
          </div>
          <div className="gnn-copy">
            <div className="gnn-kicker">{council ? 'Galactic Council' : 'Galactic News Network'} · Turn {news.turn}</div>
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
          <div className="row">
            <button className="btn primary" onClick={() => dispatch({ type: 'dismissNews' })}>
              Acknowledge
            </button>
            <button className="btn" onClick={() => dispatch({ type: 'dismissNews' })}>
              SKIP
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
