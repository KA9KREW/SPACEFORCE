import { useState } from 'react'
import {
  OBJECTIVE_LABEL,
  PERSONALITY_LABEL,
  RACE_BY_ID,
  TREATY_LABEL,
  relationsName,
  type SpyMission,
} from '../data'
import {
  contactedEmpires,
  empireById,
  empireGross,
  empirePower,
  fieldLevel,
  getLink,
  playerEmpire,
  type Command,
  type GameState,
} from '../sim'
import { LeaderPortrait } from './LeaderPortrait'
import { publicUrl } from './publicUrl'

export function RacesScreen({
  state,
  dispatch,
  onClose,
}: {
  state: GameState
  dispatch: (command: Command) => void
  onClose: () => void
}) {
  const player = playerEmpire(state)
  const contacted = contactedEmpires(state, player.id)
  const [selectedId, setSelectedId] = useState(contacted[0]?.id ?? '')
  const [tab, setTab] = useState<'intel' | 'spy'>('intel')
  const selected = contacted.find((empire) => empire.id === selectedId) ?? contacted[0]
  const link = selected ? getLink(state, player.id, selected.id) : null
  const theirView = selected ? getLink(state, selected.id, player.id) : null
  const spyPct = state.empires.reduce((sum, empire) => sum + (empire.id === player.id ? 0 : getLink(state, player.id, empire.id).spySpend), 0)
  const alloc = player.securityPct + spyPct

  return (
    <div className="full-panel races-screen" data-testid="races-screen">
      <header className="full-head">
        <h2>Races</h2>
        <span className="muted">Allocations: {alloc}% Planetary Resources</span>
        <button className="btn" onClick={onClose}>OK</button>
      </header>
      <div className="races-body">
        <div className="races-list">
          {contacted.length === 0 && <p className="muted">No contacted empires yet. Expand until your colonies fall within scanner range of a rival.</p>}
          {contacted.map((empire) => {
            const row = getLink(state, player.id, empire.id)
            return (
              <button key={empire.id} className={`race-row ${selected?.id === empire.id ? 'on' : ''}`} onClick={() => setSelectedId(empire.id)}>
                <img className="race-row-portrait" src={publicUrl(RACE_BY_ID[empire.raceId].portrait)} alt="" />
                <b style={{ color: empire.color }}>{RACE_BY_ID[empire.raceId].shortName}</b>
                <span>{TREATY_LABEL[row.treaty]}</span>
                <span>{relationsName(row.relations)}</span>
              </button>
            )
          })}
        </div>
        {selected && link && theirView && (
          <div className="races-detail">
            <LeaderPortrait raceId={selected.raceId} name={selected.leaderName} relations={theirView.relations} />
            <div className="relations-block">
              <div><b>{selected.name}</b> · {PERSONALITY_LABEL[selected.personality]} {OBJECTIVE_LABEL[selected.objective]}</div>
              <div>Status: {TREATY_LABEL[link.treaty]} · Trade {link.tradeBc} BC ({link.tradeBc > 0 ? `${Math.round(link.tradeProfit)}%` : 'none'})</div>
              <div className="relations-bar" data-testid="relations-bar">
                <i style={{ left: `${(theirView.relations + 100) / 2}%` }} />
                <span>{relationsName(theirView.relations)}</span>
              </div>
              <div className="love-nub" style={{ marginLeft: `${(theirView.relations + 100) / 2}%` }} />
              <div className="row">
                <button className="btn" onClick={() => setTab('intel')}>Report</button>
                <button className="btn" onClick={() => setTab('spy')}>Spies</button>
                <button className="btn primary" disabled={state.finalWar} onClick={() => dispatch({ type: 'openAudience', targetId: selected.id })}>Audience</button>
              </div>
              {tab === 'intel' ? <IntelReport state={state} targetId={selected.id} /> : (
                <SpyPanel state={state} targetId={selected.id} dispatch={dispatch} />
              )}
            </div>
          </div>
        )}
      </div>
      <footer className="races-foot">
        <label>Internal Security {player.securityPct}%
          <input data-testid="security-slider" type="range" min={0} max={20} value={player.securityPct} onChange={(e) => dispatch({ type: 'setSecurity', pct: Number(e.target.value) })} />
        </label>
      </footer>
    </div>
  )
}

function IntelReport({ state, targetId }: { state: GameState; targetId: string }) {
  const target = empireById(state, targetId)!
  const player = playerEmpire(state)
  const colonies = state.colonies.filter((colony) => colony.ownerId === targetId)
  const mine = state.colonies.filter((colony) => colony.ownerId === player.id)
  const ships = state.fleets.filter((fleet) => fleet.ownerId === targetId).reduce((sum, fleet) => sum + Object.values(fleet.ships).reduce((n, c) => n + c, 0), 0)
  const myShips = state.fleets.filter((fleet) => fleet.ownerId === player.id).reduce((sum, fleet) => sum + Object.values(fleet.ships).reduce((n, c) => n + c, 0), 0)
  const pop = colonies.reduce((sum, colony) => sum + colony.pop, 0)
  const myPop = mine.reduce((sum, colony) => sum + colony.pop, 0)
  const tech = fieldLevel(target, 'computers') + fieldLevel(target, 'construction') + fieldLevel(target, 'forceFields') + fieldLevel(target, 'planetology') + fieldLevel(target, 'propulsion') + fieldLevel(target, 'weapons')
  const myTech = fieldLevel(player, 'computers') + fieldLevel(player, 'construction') + fieldLevel(player, 'forceFields') + fieldLevel(player, 'planetology') + fieldLevel(player, 'propulsion') + fieldLevel(player, 'weapons')
  const rows: [string, number, number][] = [
    ['Fleet', ships, myShips],
    ['Tech', tech, myTech],
    ['Planets', colonies.length, mine.length],
    ['Pop', pop, myPop],
    ['Production', empireGross(state, targetId), empireGross(state, player.id)],
    ['Total Power', empirePower(state, targetId), empirePower(state, player.id)],
  ]
  return (
    <div className="intel-box">
      <div>Colonies {colonies.length} · Pop {pop} · Ships {ships}</div>
      <div>Tech C{fieldLevel(target, 'computers')} N{fieldLevel(target, 'construction')} F{fieldLevel(target, 'forceFields')} P{fieldLevel(target, 'planetology')} D{fieldLevel(target, 'propulsion')} W{fieldLevel(target, 'weapons')}</div>
      <div className="muted">Gross {Math.floor(empireGross(state, targetId))} BC</div>
      {rows.map(([label, theirs, ours]) => {
        const max = Math.max(1, theirs, ours)
        return (
          <div key={label} className="report-row">
            <span>{label}</span>
            <i className="report-bar"><b style={{ width: `${(theirs / max) * 100}%`, background: target.color }} /></i>
            <i className="report-bar mine"><b style={{ width: `${(ours / max) * 100}%`, background: player.color }} /></i>
          </div>
        )
      })}
      <PowerRanking state={state} />
    </div>
  )
}

function SpyPanel({ state, targetId, dispatch }: { state: GameState; targetId: string; dispatch: (command: Command) => void }) {
  const link = getLink(state, state.playerId, targetId)
  return (
    <div className="spy-box">
      <div>Spies {link.spies} · Bank {Math.floor(link.spyBank)} BC</div>
      <label>Spy funding {link.spySpend}%
        <input data-testid="spy-slider" type="range" min={0} max={10} value={link.spySpend} onChange={(e) => dispatch({ type: 'setSpySpend', targetId, pct: Number(e.target.value) })} />
      </label>
      <div className="row">
        {(['hide', 'espionage', 'sabotage'] as SpyMission[]).map((mission) => (
          <button key={mission} className={`btn ${link.spyMission === mission ? 'primary' : ''}`} onClick={() => dispatch({ type: 'setSpyMission', targetId, mission })}>{mission}</button>
        ))}
      </div>
    </div>
  )
}

function PowerRanking({ state }: { state: GameState }) {
  const player = playerEmpire(state)
  const contacted = contactedEmpires(state, player.id)
  const rows = [player, ...contacted]
    .map((empire) => ({ empire, power: empirePower(state, empire.id) }))
    .sort((a, b) => b.power - a.power)
  const max = Math.max(1, ...rows.map((row) => row.power))
  return (
    <div className="power-rank" data-testid="power-rank">
      <div className="muted">Status · relative power</div>
      {rows.map(({ empire, power }) => (
        <div key={empire.id} className="power-rank-row">
          <span style={{ color: empire.color }}>{empire.isPlayer ? 'You' : RACE_BY_ID[empire.raceId].shortName}</span>
          <i className="report-bar"><b style={{ width: `${(power / max) * 100}%`, background: empire.color }} /></i>
        </div>
      ))}
    </div>
  )
}

export { AudiencePanel } from './AudiencePanel'
