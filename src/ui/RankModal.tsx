import { useEffect, useState } from 'react'
import { FACTIONS } from '../data'
import { fetchBalance, fetchLeaderboard, type BalanceRow, type LeaderboardRow } from '../net/api'
import { isLivePvpConfigured } from '../net/config'
import { identityTier, loadIdentity } from '../net/identity'
import { ModalHead } from './ModalHead'

type Props = { onClose: () => void }

const FALLBACK_BOARD: LeaderboardRow[] = [
  { id: 'local', handle: 'You', glicko_rating: 1500, glicko_rd: 350, glicko_vol: 0.06, wins: 0, losses: 0, tier: 'Silver' },
]

export function RankModal({ onClose }: Props) {
  const [identity] = useState(() => loadIdentity())
  const [board, setBoard] = useState<LeaderboardRow[]>(FALLBACK_BOARD)
  const [balance, setBalance] = useState<BalanceRow[]>(
    FACTIONS.map((f) => ({ faction: f.id, wins: 0, losses: 0, games: 0, winRate: 0, avgTurns: 0 })),
  )

  useEffect(() => {
    void fetchLeaderboard().then((rows) => {
      if (rows.length) setBoard(rows)
      else {
        setBoard([
          {
            id: identity.id,
            handle: identity.handle,
            glicko_rating: identity.rating.rating,
            glicko_rd: identity.rating.rd,
            glicko_vol: identity.rating.volatility,
            wins: 0,
            losses: 0,
            tier: identityTier(identity),
          },
        ])
      }
    })
    void fetchBalance().then((rows) => {
      if (rows.length) setBalance(rows)
    })
  }, [identity])

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal rank-modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Global Rank & Balance" onClose={onClose} />
        <div className="rank-hero">
          <div className="tier-badge">{identityTier(identity)}</div>
          <div>
            <b>{identity.handle}</b>
            <div className="muted">
              Glicko-2 {Math.round(identity.rating.rating)} · RD {Math.round(identity.rating.rd)} · σ {identity.rating.volatility.toFixed(3)}
            </div>
          </div>
        </div>
        {!isLivePvpConfigured() ? (
          <p className="muted">Showing local rating. Deploy the Worker to fill the Top 100 and live faction telemetry.</p>
        ) : null}
        <div className="rank-tables">
          <section>
            <h3>Top 100 Global Leaderboard</h3>
            <div className="table-wrap">
              <table className="stat-table">
                <thead>
                  <tr><th>#</th><th>Handle</th><th>Tier</th><th>Rating</th><th>W</th><th>L</th></tr>
                </thead>
                <tbody>
                  {board.slice(0, 100).map((row, i) => (
                    <tr key={row.id}>
                      <td>{i + 1}</td>
                      <td>{row.handle}</td>
                      <td>{row.tier}</td>
                      <td>{Math.round(row.glicko_rating)}</td>
                      <td>{row.wins}</td>
                      <td>{row.losses}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h3>Faction Win-Rate Balance</h3>
            <div className="table-wrap balance-wrap">
              <table className="stat-table">
                <thead>
                  <tr><th>Faction</th><th>Win %</th><th>Games</th><th>Avg Turns</th></tr>
                </thead>
                <tbody>
                  {balance.map((row) => (
                    <tr key={row.faction}>
                      <td>{row.faction}</td>
                      <td>{Math.round(row.winRate * 100)}%</td>
                      <td>{row.games}</td>
                      <td>{row.avgTurns.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
