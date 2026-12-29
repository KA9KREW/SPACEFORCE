import {
  campaignScore,
  empireById,
  empireScore,
  empireVotes,
  playerEmpire,
  type Command,
  type GameState,
} from '../sim'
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
      <div className="modal wide gnn-modal" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>Galactic News Network</h2>
          <button className="btn" onClick={() => dispatch({ type: 'ackGnn' })}>OK</button>
        </header>
        <div className="audience-body">
          <GnnAnchor speaking />
          <div>
            <p className="eyebrow">{gnn.title}</p>
            <p>{gnn.text}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export function SpyModals({ state, dispatch }: { state: GameState; dispatch: (command: Command) => void }) {
  if (state.pendingSteal) {
    return (
      <div className="modal-back" data-testid="steal-modal">
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <header><h2>Espionage Success</h2></header>
          <p>Choose a technology field to steal from.</p>
          <div className="row">
            {state.pendingSteal.fields.map((field) => (
              <button key={field} className="btn" onClick={() => dispatch({ type: 'chooseSteal', field })}>{field}</button>
            ))}
            <button className="btn" onClick={() => dispatch({ type: 'skipCovert' })}>Skip</button>
          </div>
        </div>
      </div>
    )
  }
  if (state.pendingSabotage) {
    const colonies = state.colonies.filter((colony) => colony.ownerId === state.pendingSabotage!.targetId)
    return (
      <div className="modal-back" data-testid="sabotage-modal">
        <div className="modal wide" onClick={(e) => e.stopPropagation()}>
          <header><h2>Sabotage Target</h2></header>
          <div className="stack">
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
        </div>
      </div>
    )
  }
  if (state.pendingSpy) {
    return (
      <div className="modal-back" data-testid="spy-report">
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <header>
            <h2>Spy Report</h2>
            <button className="btn" onClick={() => dispatch({ type: 'ackSpy' })}>OK</button>
          </header>
          <p>{state.pendingSpy.text}</p>
        </div>
      </div>
    )
  }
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

