import { useMemo, useState } from 'react'
import { MAX_DESIGNS, WEAPON_BY_ID, type HullId } from '../data'
import { designOptions, playerEmpire, quoteDesign, type DesignDraft, type GameState } from '../sim'
import { ShipPreview3D } from './ShipPreview3D'

const HULLS: HullId[] = ['small', 'medium', 'large', 'huge']

function blank(hull: HullId = 'small'): DesignDraft {
  return {
    name: 'New Ship',
    hull,
    computer: 0,
    shield: 0,
    ecm: 0,
    armor: 'titanium',
    engine: 1,
    maneuver: 1,
    weapons: [],
    specials: [],
  }
}

export function DesignScreen({
  state,
  onSave,
  onScrap,
  onClose,
}: {
  state: GameState
  onSave: (draft: DesignDraft) => void
  onScrap: (designId: string) => void
  onClose: () => void
}) {
  const empire = playerEmpire(state)
  const options = designOptions(empire)
  const [draft, setDraft] = useState<DesignDraft>(() => blank())
  const quote = useMemo(() => quoteDesign(empire, draft), [empire, draft])
  const set = (patch: Partial<DesignDraft>) => setDraft((current) => ({ ...current, ...patch }))

  const cycle = <T,>(list: T[], current: T, dir: number): T => {
    const index = Math.max(0, list.indexOf(current))
    return list[(index + dir + list.length) % list.length] ?? current
  }

  return (
    <div className="full-panel design-screen" data-testid="design-screen">
      <header className="full-head">
        <h2>Ship Design</h2>
        <span>{empire.designs.length} / {MAX_DESIGNS} slots</span>
        <button className="btn" onClick={onClose}>OK</button>
      </header>
      <div className="design-body">
        <div className="design-slots">
          <div className="row">
            {HULLS.map((hull) => (
              <button key={hull} className={`btn ${draft.hull === hull ? 'primary' : ''}`} onClick={() => set({ hull, maneuver: 1 })}>{hull}</button>
            ))}
          </div>
          <label>Name <input value={draft.name} onChange={(event) => set({ name: event.target.value })} /></label>
          <Slot label="Computer" value={draft.computer ? `Mark ${draft.computer}` : 'None'} onPrev={() => set({ computer: cycle(options.computers, draft.computer, -1) })} onNext={() => set({ computer: cycle(options.computers, draft.computer, 1) })} />
          <Slot label="Shield" value={draft.shield ? `Class ${draft.shield}` : 'None'} onPrev={() => set({ shield: cycle(options.shields, draft.shield, -1) })} onNext={() => set({ shield: cycle(options.shields, draft.shield, 1) })} />
          <Slot label="ECM" value={draft.ecm ? `Mark ${draft.ecm}` : 'None'} onPrev={() => set({ ecm: cycle(options.ecms, draft.ecm, -1) })} onNext={() => set({ ecm: cycle(options.ecms, draft.ecm, 1) })} />
          <Slot label="Armor" value={draft.armor} onPrev={() => set({ armor: cycle(options.armors, draft.armor, -1) })} onNext={() => set({ armor: cycle(options.armors, draft.armor, 1) })} />
          <Slot label="Engine" value={`Warp ${draft.engine}`} onPrev={() => set({ engine: cycle(options.engines, draft.engine, -1), maneuver: 1 })} onNext={() => set({ engine: cycle(options.engines, draft.engine, 1), maneuver: 1 })} />
          <Slot label="Maneuver" value={`${draft.maneuver}`} onPrev={() => set({ maneuver: Math.max(1, draft.maneuver - 1) })} onNext={() => set({ maneuver: Math.min(draft.engine, draft.maneuver + 1) })} />
          {[0, 1, 2, 3].map((index) => {
            const mount = draft.weapons[index]
            const weapon = mount ? WEAPON_BY_ID[mount.id] : null
            return (
              <div key={index} className="slot-row">
                <b>W{index + 1}</b>
                <span>{weapon ? `${weapon.name} ×${mount!.count}${mount!.heavy ? ' H' : ''}` : '—'}</span>
                <button className="btn" onClick={() => {
                  const ids = options.weapons
                  if (ids.length === 0) return
                  const current = mount?.id ?? ids[0]!
                  const nextId = cycle(ids, current, 1)
                  const weapons = draft.weapons.slice()
                  weapons[index] = { id: nextId, count: mount?.count ?? 1, heavy: false }
                  set({ weapons: weapons.filter(Boolean) })
                }}>Next</button>
                <button className="btn" onClick={() => {
                  if (!mount) return
                  const weapons = draft.weapons.slice()
                  weapons[index] = { ...mount, count: mount.count + 1 }
                  set({ weapons })
                }}>+</button>
                <button className="btn" onClick={() => {
                  const weapons = draft.weapons.slice()
                  weapons.splice(index, 1)
                  set({ weapons })
                }}>×</button>
              </div>
            )
          })}
          {[0, 1, 2].map((index) => {
            const special = draft.specials[index]
            return (
              <div key={index} className="slot-row">
                <b>S{index + 1}</b>
                <span>{special ?? '—'}</span>
                <button className="btn" onClick={() => {
                  if (options.specials.length === 0) return
                  const nextId = cycle(options.specials, special ?? options.specials[0]!, 1)
                  const specials = draft.specials.slice()
                  specials[index] = nextId
                  set({ specials: specials.filter(Boolean) })
                }}>Next</button>
                <button className="btn" onClick={() => set({ specials: draft.specials.filter((_, i) => i !== index) })}>×</button>
              </div>
            )
          })}
        </div>
        <div className="design-side">
          <ShipPreview3D hull={draft.hull} color={empire.color} />
          <div className="stat-row"><span>Space</span><b>{quote.spaceUsed} / {quote.spaceTotal}</b></div>
          <div className="stat-row"><span>Cost</span><b>{quote.cost} BC</b></div>
          <div className="stat-row"><span>Hits</span><b>{quote.hp}</b></div>
          <div className="stat-row"><span>Attack</span><b>{quote.attack}</b></div>
          <div className="stat-row"><span>Defense</span><b>{quote.beamDef} / {quote.missileDef}</b></div>
          <div className="stat-row"><span>Warp</span><b>{quote.warp}</b></div>
          <div className="stat-row"><span>Speed</span><b>{quote.speed}</b></div>
          <div className="stat-row"><span>Power</span><b>{quote.power} / {quote.powerMax}</b></div>
          <p className={quote.legal ? 'good' : 'bad'}>{quote.legal ? 'Design is legal' : 'Design exceeds hull space'}</p>
          <button className="btn primary" disabled={!quote.legal || empire.designs.length >= MAX_DESIGNS} onClick={() => onSave(draft)}>Build</button>
        </div>
      </div>
      <div className="design-list">
        {empire.designs.map((design) => (
          <div key={design.id} className="design-card">
            <b>{design.name}</b> · {design.hull} · {design.cost} BC · warp {design.warp}
            <button className="btn" disabled={empire.designs.length <= 1} onClick={() => onScrap(design.id)}>Scrap</button>
          </div>
        ))}
      </div>
    </div>
  )
}

function Slot({ label, value, onPrev, onNext }: { label: string; value: string; onPrev: () => void; onNext: () => void }) {
  return (
    <div className="slot-row">
      <b>{label}</b>
      <span>{value}</span>
      <button className="btn" onClick={onPrev}>‹</button>
      <button className="btn" onClick={onNext}>›</button>
    </div>
  )
}
