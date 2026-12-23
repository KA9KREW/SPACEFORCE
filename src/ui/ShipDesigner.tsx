import { useMemo, useState } from 'react'
import { COMPONENTS, PLAYABLE_HULLS, type ComponentId, type HullId } from '../data'
import { designLegal, designStats, hullUnlocked, type Command, type GameState, type ShipDesign } from '../sim'

type Props = { state: GameState; dispatch: (c: Command) => void; onClose: () => void }

export function ShipDesigner({ state, dispatch, onClose }: Props) {
  const empire = state.empires.find((e) => e.id === state.playerEmpireId)!
  const [hullId, setHullId] = useState<HullId>('destroyer')
  const [weapon, setWeapon] = useState<ComponentId>('laser')
  const [shield, setShield] = useState<ComponentId | ''>('shield1')
  const [drive, setDrive] = useState<ComponentId>('drive1')
  const design: ShipDesign = useMemo(
    () => ({
      id: `${empire.id}-custom-${hullId}`,
      name: `Custom ${hullId}`,
      hullId,
      weapons: hullId === 'colony' ? [] : [weapon],
      shield: shield || null,
      drive,
      specials: hullId === 'colony' ? ['colonyModule'] : hullId === 'scout' ? [] : ['assaultBay'],
    }),
    [drive, empire.id, hullId, shield, weapon],
  )
  const stats = designStats(design, empire)
  const reason = designLegal(state, empire.id, design)

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Ship Designer</h2>
        <div className="design-grid">
          <label className="field">Hull
            <select value={hullId} onChange={(e) => setHullId(e.target.value as HullId)}>
              {PLAYABLE_HULLS.map((h) => (
                <option key={h.id} value={h.id} disabled={!hullUnlocked(empire.techs, h.id)}>{h.name}</option>
              ))}
            </select>
          </label>
          <label className="field">Weapon
            <select value={weapon} onChange={(e) => setWeapon(e.target.value as ComponentId)}>
              {COMPONENTS.filter((c) => c.kind === 'weapon').map((c) => (
                <option key={c.id} value={c.id} disabled={Boolean(c.requiredTech && !empire.techs.includes(c.requiredTech))}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className="field">Shield
            <select value={shield} onChange={(e) => setShield(e.target.value as ComponentId | '')}>
              <option value="">None</option>
              {COMPONENTS.filter((c) => c.kind === 'shield').map((c) => (
                <option key={c.id} value={c.id} disabled={Boolean(c.requiredTech && !empire.techs.includes(c.requiredTech))}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className="field">Drive
            <select value={drive} onChange={(e) => setDrive(e.target.value as ComponentId)}>
              {COMPONENTS.filter((c) => c.kind === 'drive').map((c) => (
                <option key={c.id} value={c.id} disabled={Boolean(c.requiredTech && !empire.techs.includes(c.requiredTech))}>{c.name}</option>
              ))}
            </select>
          </label>
        </div>
        <p>HP {stats.hp.toFixed(0)} · DMG {stats.damage} · Range {stats.range} · Fuel {stats.fuel} · Space {stats.spaceUsed}/{stats.space} · Cost {stats.cost}</p>
        {reason ? <p className="muted">{reason}</p> : null}
        <div className="row">
          <button className="btn primary" disabled={Boolean(reason)} onClick={() => dispatch({ type: 'saveDesign', design })}>Save Design</button>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
        <h3>Fleet Designs</h3>
        <div className="list">
          {empire.designs.map((d) => (
            <div className="chip" key={d.id}>{d.name} · {d.hullId}</div>
          ))}
        </div>
      </div>
    </div>
  )
}
