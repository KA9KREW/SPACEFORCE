import { useState } from 'react'
import { playSfx } from '../audio/sfx'
import { stackCount, type Command, type GameState } from '../sim'
import { CombatCanvas } from './CombatCanvas'

export function CombatScreen({ state, dispatch }: { state: GameState; dispatch: (command: Command) => void }) {
  const battle = state.pendingBattle!
  const [mode, setMode] = useState<'move' | 'fire'>('move')
  const active = battle.stacks.find((stack) => stack.id === battle.activeId) ?? null

  const onCell = (x: number, y: number) => {
    if (!active) return
    const occupant = battle.stacks.find((stack) => stack.x === x && stack.y === y && stackCount(stack) > 0 && !stack.retreated)
    if (mode === 'fire' && occupant && occupant.ownerId !== active.ownerId) {
      playSfx(occupant.designId === 'planet' ? 'bombard' : 'laser')
      dispatch({ type: 'combatFire', stackId: active.id, targetId: occupant.id })
      return
    }
    if (mode === 'move') dispatch({ type: 'combatMove', stackId: active.id, x, y })
  }

  return (
    <div className="combat-root" data-testid="combat-screen">
      <div className="combat-top">
        <b>Round {battle.round} / 50</b>
        <span>{active ? `${active.name} · move ${active.speed}` : 'Resolving'}</span>
        <span>{battle.log[battle.log.length - 1]}</span>
      </div>
      <CombatCanvas state={state} battle={battle} selectedId={active?.id ?? null} mode={mode} onCell={onCell} />
      <div className="combat-actions">
        <button className={`btn ${mode === 'move' ? 'primary' : ''}`} onClick={() => setMode('move')}>Move</button>
        <button className={`btn ${mode === 'fire' ? 'primary' : ''}`} onClick={() => setMode('fire')}>Fire</button>
        <button className="btn" disabled={!active} onClick={() => active && dispatch({ type: 'combatWait', stackId: active.id })}>Wait</button>
        <button className="btn" disabled={!active} onClick={() => active && dispatch({ type: 'combatRetreat', stackId: active.id })}>Retreat</button>
        <button className="btn" onClick={() => dispatch({ type: 'combatAuto' })}>Auto</button>
        <button className="btn" disabled={!active} onClick={() => active && dispatch({ type: 'combatDone', stackId: active.id })}>Done</button>
        <button className="btn primary" onClick={() => dispatch({ type: 'combatResolve' })}>Auto-Resolve</button>
      </div>
    </div>
  )
}
