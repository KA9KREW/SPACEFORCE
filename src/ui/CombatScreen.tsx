import { useEffect, useMemo, useRef, useState } from 'react'
import { playSfx } from '../audio/sfx'
import { WEAPON_BY_ID } from '../data'
import { bestBaseMissile, colonyAt, empireById, stackCount, usableSpecials, type Command, type CombatStack, type GameState } from '../sim'
import { BattleReportModal } from './BattleReportModal'
import { CombatCanvas } from './CombatCanvas'
import { combatAutoDelayMs, readCombatAutoSpeed, writeCombatAutoSpeed, type CombatAutoSpeed } from './combatAutoSettings'

function stackHp(stack: CombatStack): number {
  return stack.hullHp.reduce((sum, hp) => sum + Math.max(0, hp), 0)
}

export function CombatScreen({ state, dispatch }: { state: GameState; dispatch: (command: Command) => void }) {
  const battle = state.pendingBattle
  const report = state.pendingBattleReport
  const [mode, setMode] = useState<'move' | 'fire' | 'special' | 'scan'>('move')
  const [inspectId, setInspectId] = useState<string | null>(null)
  const [planetOpen, setPlanetOpen] = useState(false)
  const [autoPlay, setAutoPlay] = useState(false)
  const [speed, setSpeed] = useState<CombatAutoSpeed>(() => readCombatAutoSpeed())
  const dispatchRef = useRef(dispatch)
  useEffect(() => {
    dispatchRef.current = dispatch
  }, [dispatch])
  const active = battle?.stacks.find((stack) => stack.id === battle.activeId) ?? null
  const specials = active ? usableSpecials(active) : []
  const planet = battle?.stacks.find((stack) => stack.designId === 'planet') ?? null
  const colony = battle ? colonyAt(state, battle.starId) : undefined
  const inspect = battle?.stacks.find((stack) => stack.id === inspectId) ?? active
  const readout = inspect && inspect.designId !== 'planet' ? inspect : active
  const battleOver = Boolean(battle?.done || report)
  const playing = autoPlay && !battleOver

  const planetInfo = useMemo(() => {
    if (!colony) return null
    const owner = empireById(state, colony.ownerId)
    return {
      name: colony.name,
      pop: colony.pop,
      factories: colony.factories,
      shield: colony.planetShield,
      bases: (() => {
        const stack = battle?.stacks.find((item) => item.id === 'bases')
        return stack ? stackCount(stack) : colony.bases
      })(),
      missile: owner ? WEAPON_BY_ID[bestBaseMissile(owner)]?.name ?? 'Nuclear Missile' : 'Nuclear Missile',
    }
  }, [battle, colony, state])

  useEffect(() => {
    if (!playing || !battle || battle.done || report) return
    const timer = window.setTimeout(() => dispatchRef.current({ type: 'combatStep' }), combatAutoDelayMs(speed))
    return () => window.clearTimeout(timer)
  }, [playing, battle, report, speed])

  const stopAuto = () => {
    setAutoPlay(false)
    dispatch({ type: 'combatResumeAi' })
  }

  const onCell = (x: number, y: number) => {
    if (!battle || playing || battleOver) return
    const cell = battle.stacks.filter((stack) => stack.x === x && stack.y === y && stackCount(stack) > 0 && !stack.retreated)
    const occupant = cell.find((stack) => stack.designId !== 'planet' && stack.designId !== 'base') ?? cell.find((stack) => stack.designId === 'base') ?? cell[0]
    if (mode === 'scan') {
      if (occupant) setInspectId(occupant.id)
      return
    }
    if (!active || active.ownerId !== state.playerId) return
    const fireTarget = cell.find((stack) => stack.designId !== 'planet' && stack.designId !== 'base')
      ?? cell.find((stack) => stack.designId === 'planet')
      ?? occupant
    if (mode === 'fire' && fireTarget && fireTarget.ownerId !== active.ownerId) {
      playSfx(fireTarget.designId === 'planet' || fireTarget.designId === 'base' ? 'bombard' : 'laser')
      dispatch({ type: 'combatFire', stackId: active.id, targetId: fireTarget.id })
      return
    }
    if (mode === 'special' && occupant && occupant.ownerId !== active.ownerId && specials[0]) {
      dispatch({ type: 'combatSpecial', stackId: active.id, special: specials[0], targetId: occupant.id })
      return
    }
    if (mode === 'move') dispatch({ type: 'combatMove', stackId: active.id, x, y })
  }

  if (!battle) {
    return report ? <BattleReportModal state={state} report={report} dispatch={dispatch} /> : null
  }

  return (
    <div className="combat-root" data-testid="combat-screen">
      <div className="combat-top">
        <b>Round {battle.round} / 50</b>
        <span>{playing ? `Auto ${speed}x` : active ? `${active.name} · move ${active.speed}` : 'Resolving'}</span>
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
        <button className={`btn ${mode === 'move' ? 'primary' : ''}`} disabled={playing || battleOver} onClick={() => setMode('move')}>Move</button>
        <button className={`btn ${mode === 'fire' ? 'primary' : ''}`} disabled={playing || battleOver} onClick={() => setMode('fire')}>Fire</button>
        <button className={`btn ${mode === 'special' ? 'primary' : ''}`} disabled={playing || battleOver || !active || specials.length === 0} onClick={() => {
          if (!active || !specials[0]) return
          if (specials[0] === 'cloak' || specials[0] === 'black-hole' || specials[0] === 'pulsar' || specials[0] === 'ion-pulsar') {
            dispatch({ type: 'combatSpecial', stackId: active.id, special: specials[0] })
            return
          }
          setMode('special')
        }}>Specials</button>
        <button className="btn" disabled={playing || battleOver || !active} onClick={() => active && dispatch({ type: 'combatWait', stackId: active.id })}>Wait</button>
        <button className="btn" disabled={battleOver || !active || active.ownerId !== state.playerId} onClick={() => active && dispatch({ type: 'combatRetreat', stackId: active.id })}>Retreat</button>
        <button
          className={`btn ${playing ? 'primary' : ''}`}
          data-testid="combat-auto"
          disabled={battleOver}
          onClick={() => {
            if (playing) stopAuto()
            else setAutoPlay(true)
          }}
        >
          Auto
        </button>
        <button className="btn" data-testid="combat-manual" disabled={!playing || battleOver} onClick={stopAuto}>Manual</button>
        <button
          className="btn"
          data-testid="combat-auto-speed"
          disabled={battleOver}
          onClick={() => {
            const next: CombatAutoSpeed = speed === 1 ? 2 : speed === 2 ? 4 : 1
            setSpeed(next)
            writeCombatAutoSpeed(next)
          }}
        >
          {speed}x
        </button>
        <button className="btn" disabled={playing || battleOver || !active} onClick={() => active && dispatch({ type: 'combatDone', stackId: active.id })}>Done</button>
        <button className="btn" disabled={playing || battleOver} onClick={() => dispatch({ type: 'combatResolve' })}>Auto-Resolve</button>
        <button className={`btn ${planetOpen ? 'primary' : ''}`} disabled={!planet} onClick={() => { setPlanetOpen((open) => !open); setMode('move') }}>Planet</button>
        <button className={`btn ${mode === 'scan' ? 'primary' : ''}`} onClick={() => { setMode('scan'); setPlanetOpen(false); setInspectId(active?.id ?? null) }}>Scan</button>
      </div>
      {report && <BattleReportModal state={state} report={report} dispatch={dispatch} />}
    </div>
  )
}
