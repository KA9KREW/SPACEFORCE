import { useMemo, useState } from 'react'
import { COMPONENTS, HULLS, type ComponentId, type HullId } from '../data'
import { designLegal, designStats, hullUnlocked, type Command, type GameState, type ShipDesign } from '../sim'
import { ModalHead } from './ModalHead'

type Props = { state: GameState; dispatch: (c: Command) => void; onClose: () => void }

const SPECIAL_IDS: ComponentId[] = ['assaultBay', 'cloak', 'battlePods', 'repairUnit', 'tractorBeam']

export function ShipDesigner({ state, dispatch, onClose }: Props) {
  const empire = state.empires.find((e) => e.id === state.playerEmpireId)!
  const [hullId, setHullId] = useState<HullId>('destroyer')
  const [weapon, setWeapon] = useState<ComponentId>('laser')
  const [shield, setShield] = useState<ComponentId | ''>('shield1')
  const [drive, setDrive] = useState<ComponentId>('drive1')
  const [specials, setSpecials] = useState<ComponentId[]>(['assaultBay'])
  const design: ShipDesign = useMemo(
    () => ({
      id: `${empire.id}-custom-${hullId}`,
      name: `Custom ${hullId}`,
      hullId,
      weapons: hullId === 'colony' || hullId === 'outpost' ? [] : [weapon],
      shield: shield || null,
      drive,
      specials: hullId === 'colony' ? ['colonyModule'] : hullId === 'outpost' ? ['outpostModule'] : specials,
    }),
    [drive, empire.id, hullId, shield, specials, weapon],
  )
  const stats = designStats(design, empire)
  const reason = designLegal(state, empire.id, design)
  const unlocked = (required: string | null) => !required || empire.techs.includes(required)

  const toggleSpecial = (id: ComponentId) => {
    setSpecials((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]))
  }

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal design-modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Ship Designer" onClose={onClose} />
        <div className="design-grid">
          <label className="field">Hull
            <select value={hullId} onChange={(e) => setHullId(e.target.value as HullId)}>
              {HULLS.map((h) => (
                <option key={h.id} value={h.id} disabled={!hullUnlocked(empire.techs, h.id)}>{h.name}</option>
              ))}
            </select>
          </label>
          <label className="field">Weapon
            <select value={weapon} onChange={(e) => setWeapon(e.target.value as ComponentId)}>
              {COMPONENTS.filter((c) => c.kind === 'weapon').map((c) => (
                <option key={c.id} value={c.id} disabled={!unlocked(c.requiredTech)}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className="field">Shield
            <select value={shield} onChange={(e) => setShield(e.target.value as ComponentId | '')}>
              <option value="">None</option>
              {COMPONENTS.filter((c) => c.kind === 'shield').map((c) => (
                <option key={c.id} value={c.id} disabled={!unlocked(c.requiredTech)}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className="field">Drive
            <select value={drive} onChange={(e) => setDrive(e.target.value as ComponentId)}>
              {COMPONENTS.filter((c) => c.kind === 'drive').map((c) => (
                <option key={c.id} value={c.id} disabled={!unlocked(c.requiredTech)}>{c.name}</option>
              ))}
            </select>
          </label>
        </div>
        {hullId !== 'colony' && hullId !== 'outpost' ? (
          <div className="special-grid">
            <h3 style={{ gridColumn: '1 / -1' }}>Special Systems</h3>
            {COMPONENTS.filter((c) => SPECIAL_IDS.includes(c.id)).map((c) => (
              <button
                key={c.id}
                className={`btn ${specials.includes(c.id) ? 'primary' : ''}`}
                disabled={!unlocked(c.requiredTech)}
                onClick={() => toggleSpecial(c.id)}
              >
                {c.name}{!unlocked(c.requiredTech) ? ' · locked' : ''}
                <div className="muted">{c.desc}</div>
              </button>
            ))}
          </div>
        ) : null}
        <p className="design-stats">HP {stats.hp.toFixed(0)} · DMG {stats.damage.toFixed(1)} · Range {stats.range} · Fuel {stats.fuel.toFixed(0)} · Space {stats.spaceUsed}/{stats.space} · Cost {stats.cost}</p>
        {reason ? <p className="muted">{reason}</p> : null}
        <div className="row design-actions">
          <button className="btn primary" disabled={Boolean(reason)} onClick={() => dispatch({ type: 'saveDesign', design })}>Save Design</button>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
        <h3 className="design-fleet-head">Fleet Designs</h3>
        <div className="list design-fleet-list">
          {empire.designs.map((d) => (
            <div className="chip" key={d.id}>{d.name} · {d.hullId} · {d.specials.join(', ') || 'no specials'}</div>
          ))}
        </div>
      </div>
    </div>
  )
}
