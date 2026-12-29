import {
  campaignScore,
  empireById,
  empireScore,
  empireVotes,
  playerEmpire,
  type Command,
  type GameState,
} from '../sim'
import { useState } from 'react'
import { RACE_BY_ID, TECH_BY_ID, TECH_CATALOG, techEffectLineFor, type TechDef } from '../data'
import { EventCardModal } from './EventCardModal'
import { fieldDisplayName, raceEventCard } from './eventCards'
import { TechDetailPanel, TechInspectButton } from './TechDetail'
import { campaignNotice } from './campaignNotice'
import { GnnAnchor, LeaderPortrait } from './LeaderPortrait'

export function CouncilModal({ state, dispatch }: { state: GameState; dispatch: (command: Command) => void }) {
  const council = state.pendingCouncil!
  const [a, b] = council.candidateIds
  const name = (id: string) => empireById(state, id)?.name ?? id
  return (
    <div className="modal-back" data-testid="council-modal">
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>Galactic Council</h2>
        </header>
        <p>Who should rule the galaxy? {council.needed} votes are needed for a two-thirds majority.</p>
        <div className="council-grid">
          {[a, b].map((id) => {
            const empire = empireById(state, id)!
            return (
              <div key={id} className="council-card">
                <LeaderPortrait raceId={empire.raceId} name={empire.leaderName} relations={0} />
                <b>{empire.name}</b>
                <span>{council.totals[id] ?? 0} votes · {empireVotes(state, id)} electors</span>
              </div>
            )
          })}
        </div>
        <div className="stack council-votes">
          {state.empires.map((empire) => (
            <div key={empire.id} className="row-line">
              <span style={{ color: empire.color }}>{empire.name}</span>
              <span>{empireVotes(state, empire.id)} votes</span>
              <span>{council.votes[empire.id] ? name(council.votes[empire.id]!) : empire.isPlayer ? 'Your ballot' : 'Abstain'}</span>
            </div>
          ))}
        </div>
        <div className="row">
          <button className="btn primary" onClick={() => dispatch({ type: 'voteCouncil', candidateId: a })}>Vote {name(a)}</button>
          <button className="btn primary" onClick={() => dispatch({ type: 'voteCouncil', candidateId: b })}>Vote {name(b)}</button>
          <button className="btn" onClick={() => dispatch({ type: 'voteCouncil', candidateId: null })}>Abstain</button>
        </div>
      </div>
    </div>
  )
}

export function CouncilVerdictModal({ state, dispatch }: { state: GameState; dispatch: (command: Command) => void }) {
  const winner = empireById(state, state.pendingCouncilVerdict!.winnerId)
  return (
    <div className="modal-back" data-testid="council-verdict">
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header><h2>Council Verdict</h2></header>
        <p>The Galactic Council elects {winner?.name ?? 'a rival'} as ruler of the galaxy.</p>
        <div className="row">
          <button className="btn" onClick={() => dispatch({ type: 'councilVerdict', accept: true })}>Accept Defeat</button>
          <button className="btn primary" onClick={() => dispatch({ type: 'councilVerdict', accept: false })}>Reject the Verdict</button>
        </div>
      </div>
    </div>
  )
}

export function GnnModal({ state, dispatch }: { state: GameState; dispatch: (command: Command) => void }) {
  const gnn = state.pendingGnn!
  return (
    <div className="modal-back" data-testid="gnn-modal">
      <div className="modal wide gnn-modal event-card-modal" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>Galactic News Network</h2>
          <button className="btn" onClick={() => dispatch({ type: 'ackGnn' })}>OK</button>
        </header>
        <div className="event-card-body">
          <GnnAnchor speaking />
          <div className="event-card-copy">
            <p className="eyebrow">{gnn.title}</p>
            <p>{gnn.text}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export function BreakthroughModal({ state, dispatch }: { state: GameState; dispatch: (command: Command) => void }) {
  const note = state.pendingTech!
  const player = playerEmpire(state)
  const race = RACE_BY_ID[player.raceId]
  const tech = TECH_BY_ID[note.id]
  return (
    <EventCardModal
      testId="breakthrough-modal"
      title="Research Breakthrough"
      portraitSrc={raceEventCard(player.raceId, 'scientist')}
      portraitName={race.shortName}
      portraitRole="Scientist"
      portraitAlt={`${race.shortName} scientist`}
      portraitTestId="breakthrough-scientist"
      eyebrow={fieldDisplayName(note.field)}
      onOk={() => dispatch({ type: 'ackTech' })}
    >
      <p className="event-tech-name">{note.name}</p>
      {tech ? (
        <>
          <p data-testid="breakthrough-desc">{tech.desc}</p>
          <p className="tech-detail-effect" data-testid="breakthrough-effect">{techEffectLineFor(tech)}</p>
          {tech.tip ? <p className="tech-detail-tip">{tech.tip}</p> : null}
        </>
      ) : (
        <p>{note.id.startsWith('advanced:') ? `Advances ${fieldDisplayName(note.field)} research beyond the known tree.` : `${fieldDisplayName(note.field)} discovery.`}</p>
      )}
    </EventCardModal>
  )
}

export function SalvageModal({ state, dispatch }: { state: GameState; dispatch: (command: Command) => void }) {
  const salvage = state.pendingSalvage!
  const race = RACE_BY_ID[salvage.raceId]
  const [inspect, setInspect] = useState<TechDef | null>(null)
  return (
    <>
      <EventCardModal
        testId="salvage-modal"
        title="Technology Captured"
        portraitSrc={raceEventCard(salvage.raceId, 'conquered-tech')}
        portraitName={race.shortName}
        portraitRole="Salvage"
        portraitAlt={`${race.shortName} technology salvage`}
        portraitTestId="salvage-card"
        eyebrow="Captured research"
        onOk={() => dispatch({ type: 'ackSalvage' })}
      >
        <p className="event-tech-name">{salvage.techs.length === 1 ? salvage.techs[0] : `${salvage.techs.length} technologies`}</p>
        <ul className="event-salvage-list">
          {salvage.techs.map((name) => (
            <li key={name}>
              <TechInspectButton techId={name} label={name} onInspect={setInspect} />
            </li>
          ))}
        </ul>
        <p className="muted">Tap a technology name for its description.</p>
      </EventCardModal>
      {inspect ? <TechDetailPanel tech={inspect} onClose={() => setInspect(null)} /> : null}
    </>
  )
}

export function SpyModals({ state, dispatch }: { state: GameState; dispatch: (command: Command) => void }) {
  const player = playerEmpire(state)
  const playerRace = RACE_BY_ID[player.raceId]
  if (state.pendingSteal) {
    return (
      <EventCardModal
        testId="steal-modal"
        title="Espionage Success"
        portraitSrc={raceEventCard(player.raceId, 'spy')}
        portraitName={playerRace.shortName}
        portraitRole="Spy"
        portraitAlt={`${playerRace.shortName} spy`}
        portraitTestId="steal-spy"
        hideOk
      >
        <p>Choose a technology field to steal from.</p>
        <div className="row event-card-actions">
          {state.pendingSteal.fields.map((field) => (
            <button key={field} className="btn" onClick={() => dispatch({ type: 'chooseSteal', field })}>
              {fieldDisplayName(field)}
            </button>
          ))}
          <button className="btn" onClick={() => dispatch({ type: 'skipCovert' })}>Skip</button>
        </div>
      </EventCardModal>
    )
  }
  if (state.pendingSabotage) {
    const colonies = state.colonies.filter((colony) => colony.ownerId === state.pendingSabotage!.targetId)
    return (
      <EventCardModal
        testId="sabotage-modal"
        title="Sabotage Target"
        portraitSrc={raceEventCard(player.raceId, 'spy')}
        portraitName={playerRace.shortName}
        portraitRole="Spy"
        portraitAlt={`${playerRace.shortName} spy`}
        portraitTestId="sabotage-spy"
        hideOk
      >
        <div className="stack event-sabotage-list">
          {colonies.map((colony) => (
            <div key={colony.starId} className="row">
              <b>{colony.name}</b>
              <button className="btn" onClick={() => dispatch({ type: 'chooseSabotage', starId: colony.starId, mode: 'bases' })}>Bases</button>
              <button className="btn" onClick={() => dispatch({ type: 'chooseSabotage', starId: colony.starId, mode: 'factories' })}>Factories</button>
              <button className="btn" onClick={() => dispatch({ type: 'chooseSabotage', starId: colony.starId, mode: 'revolt' })}>Revolt</button>
            </div>
          ))}
          <button className="btn" onClick={() => dispatch({ type: 'skipCovert' })}>Abort</button>
        </div>
      </EventCardModal>
    )
  }
  if (state.pendingSpy) {
    return <SpyReportModal state={state} dispatch={dispatch} />
  }
  return null
}

function stolenTechFromReport(text: string, techId?: string): TechDef | undefined {
  if (techId) return TECH_BY_ID[techId]
  return TECH_CATALOG.find((tech) => text.includes(tech.name))
}

function SpyReportModal({ state, dispatch }: { state: GameState; dispatch: (command: Command) => void }) {
  const player = playerEmpire(state)
  const report = state.pendingSpy!
  const actor = report.actorId ? empireById(state, report.actorId) : null
  const raceId = actor?.raceId ?? player.raceId
  const race = RACE_BY_ID[raceId]
  const stolen = stolenTechFromReport(report.text, report.techId)
  const [inspect, setInspect] = useState<TechDef | null>(null)
  return (
    <>
      <EventCardModal
        testId="spy-report"
        title="Spy Report"
        portraitSrc={raceEventCard(raceId, 'spy')}
        portraitName={race.shortName}
        portraitRole="Spy"
        portraitAlt={`${race.shortName} spy`}
        portraitTestId="spy-report-card"
        onOk={() => dispatch({ type: 'ackSpy' })}
      >
        {stolen ? (
          <p>
            {report.text.split(stolen.name)[0]}
            <TechInspectButton techId={stolen.id} label={stolen.name} onInspect={setInspect} />
            {report.text.split(stolen.name)[1] ?? ''}
          </p>
        ) : (
          <p>{report.text}</p>
        )}
        {stolen ? <p className="muted">Tap the technology name for its description.</p> : null}
      </EventCardModal>
      {inspect ? <TechDetailPanel tech={inspect} onClose={() => setInspect(null)} /> : null}
    </>
  )
}

export function CampaignNoticeGate({ state, dispatch }: { state: GameState; dispatch: (command: Command) => void }) {
  const notice = campaignNotice(state)
  if (notice === 'tech') return <BreakthroughModal state={state} dispatch={dispatch} />
  if (notice === 'salvage') return <SalvageModal state={state} dispatch={dispatch} />
  if (notice === 'spy') return <SpyModals state={state} dispatch={dispatch} />
  if (notice === 'gnn') return <GnnModal state={state} dispatch={dispatch} />
  return null
}

export function VictoryScreen({
  state,
  onAgain,
  onMenu,
}: {
  state: GameState
  onAgain: () => void
  onMenu: () => void
}) {
  const player = playerEmpire(state)
  const colonies = state.colonies.filter((colony) => colony.ownerId === player.id)
  const ships = state.fleets.filter((fleet) => fleet.ownerId === player.id).reduce((sum, fleet) => sum + Object.values(fleet.ships).reduce((n, c) => n + c, 0), 0)
  const title =
    state.victoryKind === 'diplomatic' ? 'Diplomatic Victory' :
    state.victoryKind === 'conquest' ? 'Conquest Victory' :
    state.victoryKind === 'councilLoss' ? 'Council Defeat' : 'Empire Eliminated'
  return (
    <div className="modal-back" data-testid="victory-screen">
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header><h2>{title}</h2></header>
        <p>Turns played {state.turn} · Year {state.year}</p>
        <p>Colonies {colonies.length} · Population {colonies.reduce((sum, colony) => sum + colony.pop, 0)}</p>
        <p>Fleets {ships} · Known techs {player.tech.known.length}</p>
        <p>Score {campaignScore(state)}</p>
        <div className="victory-scores" data-testid="victory-scores">
          {[...state.empires]
            .map((empire) => ({ empire, score: empireScore(state, empire.id) }))
            .sort((a, b) => b.score - a.score)
            .map(({ empire, score }) => (
              <div key={empire.id} className="row-line">
                <span style={{ color: empire.color }}>{empire.name}</span>
                <span>{score}</span>
              </div>
            ))}
        </div>
        <div className="row">
          <button className="btn primary" onClick={onAgain}>Play Again</button>
          <button className="btn" onClick={onMenu}>Main Menu</button>
        </div>
      </div>
    </div>
  )
}
