import type { GameState } from '../sim'
import { ModalHead } from './ModalHead'

type Props = { state: GameState; onClose: () => void }

export function NewsLog({ state, onClose }: Props) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal news-log" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="GNN News Log" onClose={onClose} />
        <p className="muted">Past Galactic News Network broadcasts, newest first.</p>
        <div className="list">
          {state.newsLog.length === 0 ? <div className="muted">No broadcasts yet.</div> : null}
          {state.newsLog.map((item) => (
            <article className="news-card" key={item.id}>
              <div className="gnn-kicker">T{item.turn} · {item.kind}</div>
              <b>{item.title}</b>
              <p>{item.body}</p>
              <p className="muted">{item.impact}</p>
            </article>
          ))}
        </div>
        <button className="btn" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
