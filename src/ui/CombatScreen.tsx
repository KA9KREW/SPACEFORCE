import { useMemo, useState } from 'react'
import { playSfx } from '../audio/sfx'
import { WEAPON_BY_ID } from '../data'
import { bestBaseMissile, colonyAt, empireById, stackCount, usableSpecials, type Command, type CombatStack, type GameState } from '../sim'
import { CombatCanvas } from './CombatCanvas'

function stackHp(stack: CombatStack): number {
  return stack.hullHp.reduce((sum, hp) => sum + Math.max(0, hp), 0)
}

export function CombatScreen({ state, dispatch }: { state: GameState; dispatch: (command: Command) => void }) {
  const battle = state.pendingBattle!
  const [mode, setMode] = useState<'move' | 'fire' | 'special' | 'scan'>('move')
  const [inspectId, setInspectId] = useState<string | null>(null)
  const [planetOpen, setPlanetOpen] = useState(false)
  const active = battle.stacks.find((stack) => stack.id === battle.activeId) ?? null
  const specials = active ? usableSpecials(active) : []
  const planet = battle.stacks.find((stack) => stack.designId === 'planet') ?? null
  const colony = colonyAt(state, battle.starId)
  const inspect = battle.stacks.find((stack) => stack.id === inspectId) ?? active
  const readout = inspect && inspect.designId !== 'planet' ? inspect : active

  const planetInfo = useMemo(() => {
    if (!colony) return null
    const owner = empireById(state, colony.ownerId)
    return {
      name: colony.name,
      pop: colony.pop,
      factories: colony.factories,
      shield: colony.planetShield,
      bases: colony.bases,
      missile: owner ? WEAPON_BY_ID[bestBaseMissile(owner)]?.name ?? 'Nuclear Missile' : 'Nuclear Missile',
    }
  }, [colony, state])

  const onCell = (x: number, y: number) => {
    const occupant = battle.stacks.find((stack) => stack.x === x && stack.y === y && stackCount(stack) > 0 && !stack.retreated)
    if (mode === 'scan') {
      if (occupant) setInspectId(occupant.id)
      return
    }
    if (!active) return
    if (mode === 'fire' && occupant && occupant.ownerId !== active.ownerId) {
      playSfx(occupant.designId === 'planet' ? 'bombard' : 'laser')
      dispatch({ type: 'combatFire', stackId: active.id, targetId: occupant.id })
      return
    }
    if (mode === 'special' && occupant && occupant.ownerId !== active.ownerId && specials[0]) {
      dispatch({ type: 'combatSpecial', stackId: active.id, special: specials[0], targetId: occupant.id })
      return
    }
    if (mode === 'move') dispatch({ type: 'combatMove', stackId: active.id, x, y })
  }

  return (
    <div className="combat-root" data-testid="combat-screen">
      <div className="combat-top">
        <b>Round {battle.round} / 50</b>
        <span>{active ? `${active.name} · move ${active.speed}` : 'Resolving'}</span>
        {readout && (
          <span className="combat-readout" data-testid="combat-readout">
            HP {Math.round(stackHp(readout))}/{Math.round(readout.maxHp * stackCount(readout))} · Sh {readout.shield} · BD {readout.beamDef} · MD {readout.missileDef} · Spd {readout.speed}
          </span>
        )}
        <span className="combat-log">{battle.log[battle.log.length - 1]}</span>
      </div>
      <CombatCanvas state={state} battle={battle} selectedId={inspect?.id ?? active?.id ?? null} mode={mode} onCell={onCell} />
      {planetOpen && planetInfo && (
        <div className="combat-inspect" data-testid="planet-inspect">
          <b>{planetInfo.name}</b>
          <span>Pop {planetInfo.pop}</span>
          <span>Factories {planetInfo.factories}</span>
          <span>Shield {planetInfo.shield}</span>
          <span>Missile Bases {planetInfo.bases}</span>
          <span>{planetInfo.missile}</span>
          <button className="btn" onClick={() => setPlanetOpen(false)}>OK</button>
        </div>
      )}
      {mode === 'scan' && inspect && inspect.designId !== 'planet' && (
        <div className="combat-inspect" data-testid="scan-inspect">
          <b>Scan · {inspect.name}</b>
          <span>HP {inspect.hullHp.filter((hp) => hp > 0).map((hp) => Math.round(hp)).join(', ') || '0'}</span>
          <span>Shield {inspect.shield}</span>
          <span>Beam Def {inspect.beamDef}</span>
          <span>Missile Def {inspect.missileDef}</span>
          <span>Speed {inspect.speed}</span>
          <span>
            Weapons{' '}
            {inspect.weapons.length === 0
              ? 'none'
              : inspect.weapons.map((mount) => `${WEAPON_BY_ID[mount.id]?.name ?? mount.id}×${mount.count}${mount.ammo ? ` (${mount.ammo})` : ''}`).join(', ')}
          </span>
          <span>Specials {inspect.specials.length ? inspect.specials.join(', ') : 'none'}</span>
          <button className="btn" onClick={() => setMode('move')}>OK</button>
        </div>
      )}
      <div className="combat-actions">
        <button className={`btn ${mode === 'move' ? 'primary' : ''}`} onClick={() => setMode('move')}>Move</button>
        <button className={`btn ${mode === 'fire' ? 'primary' : ''}`} onClick={() => setMode('fire')}>Fire</button>
        <button className={`btn ${mode === 'special' ? 'primary' : ''}`} disabled={!active || specials.length === 0} onClick={() => {
          if (!active || !specials[0]) return
          if (specials[0] === 'cloak' || specials[0] === 'black-hole' || specials[0] === 'pulsar' || specials[0] === 'ion-pulsar') {
            dispatch({ type: 'combatSpecial', stackId: active.id, special: specials[0] })
            return
          }
          setMode('special')
        }}>Specials</button>
        <button className="btn" disabled={!active} onClick={() => active && dispatch({ type: 'combatWait', stackId: active.id })}>Wait</button>
        <button className="btn" disabled={!active} onClick={() => active && dispatch({ type: 'combatRetreat', stackId: active.id })}>Retreat</button>
        <button className="btn" onClick={() => dispatch({ type: 'combatAuto' })}>Auto</button>
        <button className="btn" disabled={!active} onClick={() => active && dispatch({ type: 'combatDone', stackId: active.id })}>Done</button>
        <button className="btn primary" onClick={() => dispatch({ type: 'combatResolve' })}>Auto-Resolve</button>
        <button className={`btn ${planetOpen ? 'primary' : ''}`} disabled={!planet} onClick={() => { setPlanetOpen((open) => !open); setMode('move') }}>Planet</button>
        <button className={`btn ${mode === 'scan' ? 'primary' : ''}`} onClick={() => { setMode('scan'); setPlanetOpen(false); setInspectId(active?.id ?? null) }}>Scan</button>
      </div>
    </div>
  )
}
