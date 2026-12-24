import { useState } from 'react'
import { FACTION_BY_ID, GIFT_BC, TRIBUTE_BC, techById } from '../data'
import {
  attitudeLabel,
  getRelation,
  hasTreaty,
  techsTheyHaveYouLack,
  techsYouHaveTheyLack,
  treatiesBetween,
  type Command,
  type GameState,
} from '../sim'
import { ModalHead } from './ModalHead'
import { PortraitFrame } from './PortraitFrame'
import { diploMood, empirePortraitId, empirePortraitUrl } from './portraits'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onClose: () => void
  onEspionage?: () => void
}

const TREATY_LABEL: Record<string, string> = {
  trade: 'Trade',
  nap: 'NAP',
  research: 'Research',
  alliance: 'Alliance',
  war: 'War',
  peace: 'Peace',
}

export function DiplomacyModal({ state, dispatch, onClose, onEspionage }: Props) {
  const others = state.empires.filter(
    (e) => e.id !== state.playerEmpireId && e.factionId !== 'remnant' && e.factionId !== 'guardian' && e.factionId !== 'monster' && e.factionId !== 'invader',
  )
  const player = state.empires.find((e) => e.id === state.playerEmpireId)
  const [activeId, setActiveId] = useState(others[0]?.id ?? '')
  const [offerTechId, setOfferTechId] = useState('')
  const [requestTechId, setRequestTechId] = useState('')
  const [offerBc, setOfferBc] = useState(0)
  const [requestBc, setRequestBc] = useState(0)
  const active = others.find((e) => e.id === activeId) ?? others[0]
  const activeMet = active ? state.metEmpireIds.includes(active.id) : false
  const activeRel = active ? getRelation(state, state.playerEmpireId, active.id) : 0
  const activeWar = active ? hasTreaty(state, state.playerEmpireId, active.id, 'war') : false
  const activeMood = diploMood(activeRel, activeWar)
  const activeFaction = active && active.factionId in FACTION_BY_ID ? FACTION_BY_ID[active.factionId as keyof typeof FACTION_BY_ID] : null
  const playerPortrait = player ? empirePortraitUrl(player) : ''
  const playerAccent = player?.color ?? '#9ad4ff'
  const badges = active ? treatiesBetween(state, state.playerEmpireId, active.id) : []
  const theyHave = active && activeMet ? techsTheyHaveYouLack(state, active.id) : []
  const weHave = active && activeMet ? techsYouHaveTheyLack(state, active.id) : []
  const gauge = Math.max(0, Math.min(100, (activeRel + 100) / 2))

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal diplo-modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Races" onClose={onClose} />
        <div className="diplo-scroll">
          <p className="muted diplo-lead">Ambassadors, treaties, tech trade, gifts, tribute, and council vote.</p>
          {player ? (
            <div className="diplo-self">
              <PortraitFrame src={playerPortrait} alt={player.name} accent={playerAccent} size="sm" />
              <div>
                <b>{player.name}</b>
                <div className="muted">Your envoy · {empirePortraitId(player)} · {player.treasury.toFixed(0)} BC</div>
              </div>
            </div>
          ) : null}
          {active ? (
            <div className={`diplo-hero mood-${activeMet ? activeMood : 'neutral'}`}>
              <PortraitFrame
                src={empirePortraitUrl(active)}
                alt={activeMet ? active.name : 'Unknown Empire'}
                accent={active.color}
                mood={activeMet ? activeMood : 'neutral'}
                size="xl"
                className={activeMet ? '' : 'unknown-envoy'}
              />
              <div className="diplo-hero-copy">
                <div className="diplo-kicker">Species Ambassador</div>
                <h3>{activeMet ? active.name : 'Unknown Empire'}</h3>
                <div className="muted">
                  {activeMet
                    ? `${activeFaction?.archetype ?? 'Alien compact'} · ${attitudeLabel(activeRel, activeWar)} · ${activeRel}`
                    : 'No first contact yet'}
                </div>
                {activeMet ? (
                  <div className="diplo-gauge" aria-label={`Relation ${activeRel}`}>
                    <i style={{ width: `${gauge}%` }} />
                  </div>
                ) : null}
                {activeMet ? (
                  <div className="diplo-badges">
                    {badges.length === 0 ? <span className="muted">No active treaties</span> : null}
                    {badges.map((treaty) => (
                      <span key={`${treaty.kind}-${treaty.a}-${treaty.b}`} className={`diplo-badge kind-${treaty.kind}`}>
                        {TREATY_LABEL[treaty.kind] ?? treaty.kind}
                      </span>
                    ))}
                  </div>
                ) : null}
                {activeMet && activeFaction ? <p className="diplo-lore">{activeFaction.lore}</p> : null}
                {activeMet ? (
                  <p className="diplo-line">
                    {activeWar
                      ? `${active.name} will not treat while guns are live. Offer peace or press the war.`
                      : activeRel >= 40
                        ? `${active.name} is ready to discuss alliance, shared labs, and open markets.`
                        : activeRel >= 10
                          ? `${active.name} will hear trade and research proposals.`
                          : `${active.name} remains cautious. Gifts and patience may open the table.`}
                  </p>
                ) : null}
                <div className="row diplo-actions">
                  <button className="btn" disabled={!activeMet || activeWar} onClick={() => dispatch({ type: 'diplomacy', empireId: active.id, action: 'nap' })}>Non-Aggression</button>
                  <button className="btn" disabled={!activeMet || activeWar} onClick={() => dispatch({ type: 'diplomacy', empireId: active.id, action: 'trade' })}>Trade Treaty</button>
                  <button className="btn" disabled={!activeMet || activeWar} onClick={() => dispatch({ type: 'diplomacy', empireId: active.id, action: 'research' })}>Research Treaty</button>
                  <button className="btn" disabled={!activeMet || activeWar} onClick={() => dispatch({ type: 'diplomacy', empireId: active.id, action: 'alliance' })}>Alliance</button>
                  <button className="btn" disabled={!activeMet} onClick={() => dispatch({ type: 'diplomacy', empireId: active.id, action: 'gift' })}>Offer Gift ({GIFT_BC} BC)</button>
                  <button className="btn" disabled={!activeMet || activeWar} onClick={() => dispatch({ type: 'diplomacy', empireId: active.id, action: 'tribute' })}>Demand Tribute ({TRIBUTE_BC} BC)</button>
                  <button className="btn danger" disabled={!activeMet} onClick={() => dispatch({ type: 'diplomacy', empireId: active.id, action: activeWar ? 'peace' : 'war' })}>
                    {activeWar ? 'Propose Peace' : 'Declare War'}
                  </button>
                </div>
              </div>
            </div>
          ) : null}
          {active && activeMet ? (
            <div className="diplo-trade">
              <div className="diplo-kicker">Technology Exchange</div>
              <div className="diplo-trade-grid">
                <label>
                  They know, you lack
                  <select value={requestTechId} onChange={(e) => setRequestTechId(e.target.value)}>
                    <option value="">None</option>
                    {theyHave.map((id) => (
                      <option key={id} value={id}>{techById(id)?.name ?? id}</option>
                    ))}
                  </select>
                </label>
                <label>
                  You know, they lack
                  <select value={offerTechId} onChange={(e) => setOfferTechId(e.target.value)}>
                    <option value="">None</option>
                    {weHave.map((id) => (
                      <option key={id} value={id}>{techById(id)?.name ?? id}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Offer BC
                  <input type="number" min={0} value={offerBc} onChange={(e) => setOfferBc(Math.max(0, Number(e.target.value) || 0))} />
                </label>
                <label>
                  Ask BC
                  <input type="number" min={0} value={requestBc} onChange={(e) => setRequestBc(Math.max(0, Number(e.target.value) || 0))} />
                </label>
              </div>
              <div className="row">
                <button
                  className="btn gold"
                  disabled={activeWar || (!offerTechId && !requestTechId && offerBc <= 0 && requestBc <= 0)}
                  onClick={() =>
                    dispatch({
                      type: 'proposeTechTrade',
                      offer: {
                        empireId: active.id,
                        offerTechId: offerTechId || null,
                        requestTechId: requestTechId || null,
                        offerBc,
                        requestBc,
                      },
                    })
                  }
                >
                  Propose Exchange
                </button>
              </div>
              <p className="muted">1-for-1 swaps and tech-for-BC deals. The ambassador weighs research cost, relations, and treaties.</p>
            </div>
          ) : null}
          {state.diplomacyNote ? <p className="diplo-note">{state.diplomacyNote}</p> : null}
          <div className="diplo-council">
            {others.map((empire) => {
              const met = state.metEmpireIds.includes(empire.id)
              const rel = getRelation(state, state.playerEmpireId, empire.id)
              const war = hasTreaty(state, state.playerEmpireId, empire.id, 'war')
              const mood = diploMood(rel, war)
              return (
                <button
                  className={`diplo-card ${active?.id === empire.id ? 'active' : ''} mood-${met ? mood : 'neutral'}`}
                  key={empire.id}
                  onClick={() => {
                    setActiveId(empire.id)
                    setOfferTechId('')
                    setRequestTechId('')
                    setOfferBc(0)
                    setRequestBc(0)
                  }}
                >
                  <PortraitFrame
                    src={empirePortraitUrl(empire)}
                    alt={met ? empire.name : 'Unknown Empire'}
                    accent={empire.color}
                    mood={met ? mood : 'neutral'}
                    size="md"
                    className={met ? '' : 'unknown-envoy'}
                  />
                  <div>
                    <b>{met ? empire.name : 'Unknown Empire'}</b>
                    <div className="muted">{met ? `${attitudeLabel(rel, war)} · ${rel}` : 'No first contact yet'}</div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
        <div className="row diplo-foot">
          <button className="btn gold" onClick={() => dispatch({ type: 'councilVote' })}>Call Council Vote</button>
          {onEspionage ? <button className="btn" onClick={onEspionage}>Espionage</button> : null}
          <button className="btn" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}
