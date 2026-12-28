import { useMemo, useState } from 'react'
import {
  OBJECTIVE_LABEL,
  PERSONALITY_LABEL,
  TECH_BY_ID,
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
  tradeOptions,
  unknownTechs,
  type Command,
  type GameState,
} from '../sim'
import { LeaderPortrait } from './LeaderPortrait'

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
                <i className="swatch" style={{ background: empire.color }} />
                <b>{empire.name}</b>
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
            <i className="report-bar"><b style={{ width: `${(theirs / max) * 100}%` }} /></i>
            <i className="report-bar mine"><b style={{ width: `${(ours / max) * 100}%` }} /></i>
          </div>
        )
      })}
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

export function AudiencePanel({
  state,
  dispatch,
}: {
  state: GameState
  dispatch: (command: Command) => void
}) {
  const offer = state.pendingAudience!
  const other = empireById(state, offer.fromId === state.playerId ? offer.toId : offer.fromId)!
  const player = playerEmpire(state)
  const view = getLink(state, other.id, player.id)
  const trades = useMemo(() => tradeOptions(state, player.id, other.id), [state, player.id, other.id])
  const gifts = unknownTechs(player, other)
  const wants = unknownTechs(other, player)
  const [giveId, setGiveId] = useState(gifts[0] ?? '')
  const [takeId, setTakeId] = useState(wants[0] ?? '')
  const incoming = offer.fromId !== player.id && offer.kind !== 'greeting'
  return (
    <div className="modal-back" data-testid="audience-modal">
      <div className="modal wide audience-modal" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>Audience · {other.name}</h2>
          <button className="btn" onClick={() => dispatch({ type: incoming ? 'answerAudience' : 'closeAudience', accept: false })}>OK</button>
        </header>
        <div className="audience-body">
          <LeaderPortrait raceId={other.raceId} name={other.leaderName} relations={view.relations} speaking />
          <div className="audience-copy">
            <p>{offer.text}</p>
            {incoming ? (
              <div className="row">
                <button className="btn primary" onClick={() => dispatch({ type: 'answerAudience', accept: true })}>Accept</button>
                <button className="btn" onClick={() => dispatch({ type: 'answerAudience', accept: false })}>Reject</button>
              </div>
            ) : (
              <div className="audience-actions">
                <div className="row">
                  <button className="btn" onClick={() => dispatch({ type: 'proposeTreaty', targetId: other.id, treaty: 'nap' })}>Non-Aggression</button>
                  <button className="btn" onClick={() => dispatch({ type: 'proposeTreaty', targetId: other.id, treaty: 'alliance' })}>Alliance</button>
                  <button className="btn" onClick={() => dispatch({ type: 'proposeTreaty', targetId: other.id, treaty: 'peace' })}>Peace</button>
                  <button className="btn" onClick={() => dispatch({ type: 'declareWar', targetId: other.id })}>Declare War</button>
                </div>
                <div className="row">
                  {trades.map((amount) => (
                    <button key={amount} className="btn" onClick={() => dispatch({ type: 'offerTrade', targetId: other.id, amount })}>Trade {amount}</button>
                  ))}
                </div>
                <div className="row">
                  {gifts.length > 0 && (
                    <select value={giveId} onChange={(e) => setGiveId(e.target.value)}>
                      {gifts.map((id) => <option key={id} value={id}>{TECH_BY_ID[id]?.name ?? id}</option>)}
                    </select>
                  )}
                  {wants.length > 0 && (
                    <select value={takeId} onChange={(e) => setTakeId(e.target.value)}>
                      {wants.map((id) => <option key={id} value={id}>{TECH_BY_ID[id]?.name ?? id}</option>)}
                    </select>
                  )}
                  {giveId && takeId && (
                    <button className="btn" onClick={() => dispatch({ type: 'exchangeTech', targetId: other.id, giveId, takeId })}>
                      Swap Tech
                    </button>
                  )}
                  <button className="btn" onClick={() => dispatch({ type: 'giveTribute', targetId: other.id, bc: 50 })}>Offer Tribute 50 BC</button>
                  {giveId && <button className="btn" onClick={() => dispatch({ type: 'giveTribute', targetId: other.id, techId: giveId })}>Give Tech</button>}
                  <button className="btn" onClick={() => dispatch({ type: 'demandTribute', targetId: other.id })}>Demand Tribute</button>
                  <button className="btn" onClick={() => dispatch({ type: 'threaten', targetId: other.id })}>Threaten</button>
                  <button className="btn" onClick={() => dispatch({ type: 'breakTreaty', targetId: other.id, what: view.treaty === 'alliance' ? 'alliance' : view.treaty === 'nap' ? 'nap' : 'trade' })}>Break Treaty</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
