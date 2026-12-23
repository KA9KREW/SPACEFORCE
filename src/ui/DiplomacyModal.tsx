import { useState } from 'react'
import { FACTION_BY_ID } from '../data'
import { attitudeLabel, getRelation, hasTreaty, type Command, type GameState } from '../sim'
import { ModalHead } from './ModalHead'
import { PortraitFrame } from './PortraitFrame'
import { diploMood, empirePortraitId, empirePortraitUrl } from './portraits'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onClose: () => void
  onEspionage?: () => void
}

export function DiplomacyModal({ state, dispatch, onClose, onEspionage }: Props) {
  const others = state.empires.filter(
    (e) => e.id !== state.playerEmpireId && e.factionId !== 'remnant' && e.factionId !== 'guardian' && e.factionId !== 'monster' && e.factionId !== 'invader',
  )
  const player = state.empires.find((e) => e.id === state.playerEmpireId)
  const [activeId, setActiveId] = useState(others[0]?.id ?? '')
  const active = others.find((e) => e.id === activeId) ?? others[0]
  const activeMet = active ? state.metEmpireIds.includes(active.id) : false
  const activeRel = active ? getRelation(state, state.playerEmpireId, active.id) : 0
  const activeWar = active ? hasTreaty(state, state.playerEmpireId, active.id, 'war') : false
  const activeMood = diploMood(activeRel, activeWar)
  const activeFaction = active && active.factionId in FACTION_BY_ID ? FACTION_BY_ID[active.factionId as keyof typeof FACTION_BY_ID] : null
  const playerPortrait = player ? empirePortraitUrl(player) : ''
  const playerAccent = player?.color ?? '#9ad4ff'

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal diplo-modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Races" onClose={onClose} />
        <p className="muted diplo-lead">Met factions, treaties, and a council vote for diplomatic victory.</p>
        {player ? (
          <div className="diplo-self">
            <PortraitFrame src={playerPortrait} alt={player.name} accent={playerAccent} size="sm" />
            <div>
              <b>{player.name}</b>
              <div className="muted">Your envoy · {empirePortraitId(player)}</div>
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
              <div className="diplo-kicker">Species Envoy</div>
              <h3>{activeMet ? active.name : 'Unknown Empire'}</h3>
              <div className="muted">
                {activeMet
                  ? `${activeFaction?.archetype ?? 'Alien compact'} · ${attitudeLabel(activeRel, activeWar)} · ${activeRel}`
                  : 'No first contact yet'}
              </div>
              {activeMet && activeFaction ? <p className="diplo-lore">{activeFaction.lore}</p> : null}
              <div className="row">
                <button className="btn" disabled={!activeMet} onClick={() => dispatch({ type: 'diplomacy', empireId: active.id, action: 'trade' })}>Trade Pact</button>
                <button className="btn" disabled={!activeMet} onClick={() => dispatch({ type: 'diplomacy', empireId: active.id, action: 'nap' })}>Non-Aggression</button>
                <button className="btn danger" disabled={!activeMet} onClick={() => dispatch({ type: 'diplomacy', empireId: active.id, action: activeWar ? 'peace' : 'war' })}>
                  {activeWar ? 'Offer Peace' : 'Declare War'}
                </button>
              </div>
            </div>
          </div>
        ) : null}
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
                onClick={() => setActiveId(empire.id)}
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
        <div className="row">
          <button className="btn gold" onClick={() => dispatch({ type: 'councilVote' })}>Call Council Vote</button>
          {onEspionage ? <button className="btn" onClick={onEspionage}>Espionage</button> : null}
          <button className="btn" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}
