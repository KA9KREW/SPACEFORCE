import type { GameState } from '../sim'

type Props = { state: GameState; onClose: () => void }

export function NewsLog({ state, onClose }: Props) {
  return (
    <div className="news-drawer">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h3>GNN News Log</h3>
        <button className="btn" onClick={onClose}>Close</button>
      </div>
      <div className="list">
        {state.newsLog.length === 0 ? <div className="muted">No broadcasts yet.</div> : null}
        {state.newsLog.map((item) => (
          <article className="news-card" key={item.id}>
            <div className="muted">T{item.turn} · {item.ticker}</div>
            <b>{item.title}</b>
            <p>{item.body}</p>
            <p className="muted">{item.impact}</p>
          </article>
        ))}
      </div>
    </div>
  )
}
