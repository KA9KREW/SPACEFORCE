import { empireById, type BattleReport, type BattleSideReport, type Command, type GameState } from '../sim'

function formatCounts(counts: Record<string, number>): string {
  const rows = Object.entries(counts).filter(([, count]) => count > 0)
  if (rows.length === 0) return 'none'
  return rows.map(([name, count]) => `${count}x ${name}`).join(', ')
}

function SideBlock({ state, side, label }: { state: GameState; side: BattleSideReport; label: string }) {
  const empire = empireById(state, side.empireId)
  return (
    <div className="battle-report-side">
      <b style={{ color: empire?.color ?? '#e8eefc' }}>{empire?.name ?? label}</b>
      <span>Lost {formatCounts(side.lost)}</span>
      <span>Surviving {formatCounts(side.survived)}</span>
    </div>
  )
}

export function BattleReportModal({
  state,
  report,
  dispatch,
}: {
  state: GameState
  report: BattleReport
  dispatch: (command: Command) => void
}) {
  return (
    <div className="modal-back battle-report-back" data-testid="battle-report">
      <div className="modal battle-report" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2>Battle Report · {report.result}</h2>
        </header>
        <div className="battle-report-grid">
          <SideBlock state={state} side={report.attacker} label="Attacker" />
          <SideBlock state={state} side={report.defender} label="Defender" />
        </div>
        {report.planetInvolved && (
          <p className="battle-report-planet">
            Missile bases destroyed {report.basesDestroyed} · Planet damage {Math.round(report.planetHits)}
            {(report.popLost ?? 0) > 0 || (report.factoriesLost ?? 0) > 0
              ? ` · ${report.popLost ?? 0} population killed · ${report.factoriesLost ?? 0} factories destroyed`
              : ''}
          </p>
        )}
        <div className="row">
          <button className="btn primary" onClick={() => dispatch({ type: 'ackBattleReport' })}>OK</button>
        </div>
      </div>
    </div>
  )
}
