import { useMemo, useState } from 'react'
import {
  ARMORS,
  CHASSIS_STYLES,
  COMPONENTS,
  COMPUTERS,
  HULLS,
  WEAPON_MODS,
  type ArmorId,
  type ChassisStyle,
  type ComponentId,
  type ComputerId,
  type HullId,
  type WeaponModId,
} from '../data'
import {
  designBanks,
  designLegal,
  designStats,
  hullUnlocked,
  normalizeDesign,
  type Command,
  type GameState,
  type ShipDesign,
  type WeaponBank,
} from '../sim'
import { ModalHead } from './ModalHead'
import { ShipPreview3D } from './ShipPreview3D'

type Props = { state: GameState; dispatch: (c: Command) => void; onClose: () => void }

const SPECIAL_IDS: ComponentId[] = ['assaultBay', 'cloak', 'battlePods', 'repairUnit', 'tractorBeam', 'highEnergyFocus']

function defaultBanks(hullId: HullId): WeaponBank[] {
  if (hullId === 'colony' || hullId === 'outpost') return []
  return [{ weaponId: 'laser', count: hullId === 'scout' ? 1 : 2, mods: [] }]
}

export function ShipDesigner({ state, dispatch, onClose }: Props) {
  const empire = state.empires.find((e) => e.id === state.playerEmpireId)!
  const [designId, setDesignId] = useState<string | null>(null)
  const [name, setName] = useState('Line Destroyer')
  const [hullId, setHullId] = useState<HullId>('destroyer')
  const [chassisStyle, setChassisStyle] = useState<ChassisStyle>(0)
  const [banks, setBanks] = useState<WeaponBank[]>(defaultBanks('destroyer'))
  const [shield, setShield] = useState<ComponentId | ''>('shield1')
  const [drive, setDrive] = useState<ComponentId>('drive1')
  const [armor, setArmor] = useState<ArmorId>('titanium')
  const [computer, setComputer] = useState<ComputerId>('none')
  const [specials, setSpecials] = useState<ComponentId[]>(['assaultBay'])
  const unlocked = (required: string | null) => !required || empire.techs.includes(required)

  const design: ShipDesign = useMemo(
    () =>
      normalizeDesign({
        id: designId ?? `${empire.id}-draft-${hullId}`,
        name,
        hullId,
        weapons: [],
        weaponBanks: hullId === 'colony' || hullId === 'outpost' ? [] : banks,
        shield: shield || null,
        drive,
        specials: hullId === 'colony' ? ['colonyModule'] : hullId === 'outpost' ? ['outpostModule'] : specials,
        chassisStyle,
        armor,
        computer,
      }),
    [armor, banks, chassisStyle, computer, designId, drive, empire.id, hullId, name, shield, specials],
  )
  const stats = designStats(design, empire)
  const reason = designLegal(state, empire.id, design)

  const loadDesign = (next: ShipDesign) => {
    const clean = normalizeDesign(next)
    setDesignId(clean.id)
    setName(clean.name)
    setHullId(clean.hullId)
    setChassisStyle(clean.chassisStyle ?? 0)
    setBanks(designBanks(clean).length > 0 ? designBanks(clean) : defaultBanks(clean.hullId))
    setShield(clean.shield ?? '')
    setDrive(clean.drive)
    setArmor(clean.armor ?? 'titanium')
    setComputer(clean.computer ?? 'none')
    setSpecials(clean.specials.filter((id) => id !== 'colonyModule'))
  }

  const changeHull = (next: HullId) => {
    setHullId(next)
    setDesignId(null)
    setBanks(defaultBanks(next))
    if (next === 'colony' || next === 'outpost') setSpecials([])
    setName((prev) => (prev.startsWith('Custom ') || prev === 'Line Destroyer' ? `Custom ${HULLS.find((h) => h.id === next)?.name ?? next}` : prev))
  }

  const toggleSpecial = (id: ComponentId) => {
    setSpecials((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]))
  }

  const updateBank = (index: number, patch: Partial<WeaponBank>) => {
    setBanks((prev) => prev.map((bank, i) => (i === index ? { ...bank, ...patch } : bank)))
  }

  const toggleMod = (index: number, mod: WeaponModId) => {
    setBanks((prev) =>
      prev.map((bank, i) => {
        if (i !== index) return bank
        const mods = bank.mods.includes(mod) ? bank.mods.filter((m) => m !== mod) : [...bank.mods, mod]
        return { ...bank, mods }
      }),
    )
  }

  const saveExisting = () => {
    const id = designId ?? `${empire.id}-custom-${hullId}-${state.nextId}`
    dispatch({ type: 'saveDesign', design: { ...design, id, name: name.trim() || design.name } })
    setDesignId(id)
  }

  const saveAsNew = () => {
    const id = `${empire.id}-design-${Date.now()}-${Math.floor(Math.random() * 999)}`
    dispatch({ type: 'saveDesign', design: { ...design, id, name: name.trim() || design.name } })
    setDesignId(id)
  }

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal design-modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Ship Designer" onClose={onClose} />
        <div className="design-layout">
          <div className="design-preview-pane">
            <ShipPreview3D hullId={hullId} chassisStyle={chassisStyle} factionColor={empire.color} factionId={empire.factionId} />
            <div className="look-row">
              <button className="btn" onClick={() => setChassisStyle(((chassisStyle + 3) % 4) as ChassisStyle)} aria-label="Previous look">&lt;</button>
              <span className="look-label">Look {chassisStyle + 1}/4 · {CHASSIS_STYLES[chassisStyle]?.short}</span>
              <button className="btn" onClick={() => setChassisStyle(((chassisStyle + 1) % 4) as ChassisStyle)} aria-label="Next look">&gt;</button>
            </div>
            <div className="look-pips">
              {CHASSIS_STYLES.map((style) => (
                <button
                  key={style.id}
                  className={`btn ${chassisStyle === style.id ? 'primary' : ''}`}
                  onClick={() => setChassisStyle(style.id)}
                >
                  {style.id + 1}/4
                </button>
              ))}
            </div>
          </div>
          <div className="design-form">
            <label className="field">Ship Name
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={28} />
            </label>
            <div className="design-grid">
              <label className="field">Hull
                <select value={hullId} onChange={(e) => changeHull(e.target.value as HullId)}>
                  {HULLS.map((h) => (
                    <option key={h.id} value={h.id} disabled={!hullUnlocked(empire.techs, h.id)}>{h.name}</option>
                  ))}
                </select>
              </label>
              <label className="field">Armor
                <select value={armor} onChange={(e) => setArmor(e.target.value as ArmorId)}>
                  {ARMORS.map((a) => (
                    <option key={a.id} value={a.id} disabled={!unlocked(a.requiredTech)}>{a.name}</option>
                  ))}
                </select>
              </label>
              <label className="field">Battle Computer
                <select value={computer} onChange={(e) => setComputer(e.target.value as ComputerId)}>
                  {COMPUTERS.map((c) => (
                    <option key={c.id} value={c.id} disabled={!unlocked(c.requiredTech)}>{c.name}{c.hit ? ` +${Math.round(c.hit * 100)}%` : ''}</option>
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
              <div className="weapon-banks">
                <div className="bank-head">
                  <h3>Weapon Banks</h3>
                  <button className="btn" disabled={banks.length >= 4} onClick={() => setBanks((prev) => [...prev, { weaponId: 'laser', count: 1, mods: [] }])}>Add Bank</button>
                </div>
                {banks.map((bank, index) => (
                  <div className="weapon-bank" key={`${bank.weaponId}-${index}`}>
                    <select value={bank.weaponId} onChange={(e) => updateBank(index, { weaponId: e.target.value as ComponentId })}>
                      {COMPONENTS.filter((c) => c.kind === 'weapon').map((c) => (
                        <option key={c.id} value={c.id} disabled={!unlocked(c.requiredTech)}>{c.name}</option>
                      ))}
                    </select>
                    <div className="count-row">
                      <button className="btn" onClick={() => updateBank(index, { count: Math.max(1, bank.count - 1) })}>-</button>
                      <span>×{bank.count}</span>
                      <button className="btn" onClick={() => updateBank(index, { count: Math.min(40, bank.count + 1) })}>+</button>
                    </div>
                    <div className="mod-row">
                      {WEAPON_MODS.map((mod) => (
                        <button
                          key={mod.id}
                          className={`btn ${bank.mods.includes(mod.id) ? 'primary' : ''}`}
                          title={mod.desc}
                          onClick={() => toggleMod(index, mod.id)}
                        >
                          {mod.name}
                        </button>
                      ))}
                    </div>
                    {banks.length > 1 ? (
                      <button className="btn danger" onClick={() => setBanks((prev) => prev.filter((_, i) => i !== index))}>Drop</button>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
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
          </div>
        </div>
        <p className="design-stats">HP {stats.hp.toFixed(0)} · ARM {stats.armor} · HIT +{Math.round(stats.hit * 100)}% · DMG {stats.damage.toFixed(1)} · Range {stats.range} · Fuel {stats.fuel.toFixed(0)} · Space {stats.spaceUsed.toFixed(1)}/{stats.space} · Cost {stats.cost}</p>
        {reason ? <p className="muted">{reason}</p> : null}
        <div className="row design-actions">
          <button className="btn primary" disabled={Boolean(reason)} onClick={saveExisting}>Save Design</button>
          <button className="btn" disabled={Boolean(reason)} onClick={saveAsNew}>Save as New Design</button>
          <button
            className="btn danger"
            disabled={!designId || empire.designs.length <= 1}
            onClick={() => {
              if (!designId) return
              dispatch({ type: 'deleteDesign', designId })
              setDesignId(null)
            }}
          >
            Delete / Retire
          </button>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
        <h3 className="design-fleet-head">Fleet Designs</h3>
        <div className="list design-fleet-list">
          {empire.designs.map((d) => (
            <button className={`chip design-chip ${d.id === designId ? 'primary' : ''}`} key={d.id} onClick={() => loadDesign(d)}>
              {d.name} · {d.hullId} · Look {(d.chassisStyle ?? 0) + 1}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
