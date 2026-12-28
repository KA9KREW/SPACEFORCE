import { useState } from 'react'
import {
  ARMOR_HITS,
  HULL_DEFS,
  MAX_DESIGNS,
  SPECIAL_STATS,
  WEAPON_BY_ID,
  type HullId,
  type ShipDesign,
  type WeaponMount,
} from '../data'
import { hullSkins } from '../render/assets'
import { designOptions, playerEmpire, quoteDesign, type DesignDraft, type GameState } from '../sim'
import { ShipPreview3D } from './ShipPreview3D'

const HULLS: HullId[] = ['small', 'medium', 'large', 'huge']

const SPECIAL_NAME: Record<string, string> = {
  'reserve-tanks': 'Reserve Fuel Tanks',
  'colony-standard': 'Colony Base',
  'colony-barren': 'Barren Colony Base',
  'colony-tundra': 'Tundra Colony Base',
  'colony-dead': 'Dead Colony Base',
  'colony-inferno': 'Inferno Colony Base',
  'colony-toxic': 'Toxic Colony Base',
  'colony-radiated': 'Radiated Colony Base',
  'battle-scanner': 'Battle Scanner',
  repair: 'Automated Repair',
  'damage-control': 'Damage Control',
  stabilizer: 'Inertial Stabilizer',
  nullifier: 'Inertial Nullifier',
  'beam-focus': 'High Energy Focus',
  repulsor: 'Repulsor Beam',
  cloak: 'Cloaking Device',
  zyro: 'Zyro Shield',
  lightning: 'Lightning Shield',
  stasis: 'Stasis Field',
  'black-hole': 'Black Hole Generator',
  pulsar: 'Energy Pulsar',
  'ion-pulsar': 'Ionic Pulsar',
  dissipator: 'Warp Dissipator',
  teleport: 'Sub-Space Teleporter',
  interdictor: 'Sub-Space Interdictor',
  'drop-beams': 'Combat Transporters',
  displace: 'Displacement Device',
  interceptor: 'Anti-Missile Rockets',
  'ion-stream': 'Ion Stream Projector',
  'neutron-stream': 'Neutron Stream Projector',
  atmosphere: 'Atmospheric Terraforming',
}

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

function fromDesign(design: ShipDesign): DesignDraft {
  return {
    name: design.name,
    hull: design.hull,
    computer: design.computer,
    shield: design.shield,
    ecm: design.ecm,
    armor: design.armor,
    engine: design.engine,
    maneuver: design.maneuver,
    weapons: design.weapons.map((mount) => ({ ...mount })),
    specials: [...design.specials],
  }
}

function titleCase(value: string): string {
  return value.replace(/(^|[-_\s])(\w)/g, (_, sep: string, ch: string) => `${sep === '-' || sep === '_' ? ' ' : sep}${ch.toUpperCase()}`)
}

function designFleetCount(state: GameState, designId: string): number {
  return state.fleets
    .filter((fleet) => fleet.ownerId === state.playerId)
    .reduce((sum, fleet) => sum + (fleet.ships[designId] ?? 0), 0)
}

function weaponNote(id: string, heavy: boolean): string {
  const weapon = WEAPON_BY_ID[id]
  if (!weapon) return ''
  const bits: string[] = [weapon.kind]
  if (weapon.shots > 1) bits.push(`${weapon.shots} shot`)
  if (weapon.ammo > 0) bits.push(`${weapon.ammo} ammo`)
  if (heavy) bits.push('heavy')
  return bits.join(' · ')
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
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [skinIndex, setSkinIndex] = useState(0)
  const quote = quoteDesign(empire, draft)
  const skins = hullSkins(draft.hull, empire.raceId)
  const skin = skins[skinIndex % Math.max(1, skins.length)]
  const available = quote.spaceTotal - quote.spaceUsed
  const armorHits = ARMOR_HITS[draft.armor]?.[draft.hull] ?? ARMOR_HITS.titanium![draft.hull]
  const set = (patch: Partial<DesignDraft>) => setDraft((current) => ({ ...current, ...patch }))

  const loadSlot = (design: ShipDesign) => {
    setSelectedId(design.id)
    setDraft(fromDesign(design))
    setSkinIndex(0)
  }

  const startNew = () => {
    setSelectedId(null)
    setDraft(blank())
    setSkinIndex(0)
  }

  const setWeapon = (index: number, mount: WeaponMount | null) => {
    const weapons = [0, 1, 2, 3].map((slot) => (slot === index ? mount : draft.weapons[slot] ?? null))
    set({ weapons: weapons.filter((item): item is WeaponMount => Boolean(item && item.count > 0)) })
  }

  const setSpecial = (index: number, id: string) => {
    const specials = [0, 1, 2].map((slot) => (slot === index ? id : draft.specials[slot] ?? ''))
    set({ specials: specials.filter(Boolean) })
  }

  return (
    <div className="full-panel design-screen" data-testid="design-screen">
      <header className="design-top">
        <h2>Ship Design</h2>
        <div className="design-slot-strip">
          {Array.from({ length: MAX_DESIGNS }, (_, index) => {
            const design = empire.designs[index]
            return (
              <button
                key={design?.id ?? `empty-${index}`}
                className={`design-slot ${design && selectedId === design.id ? 'on' : ''}`}
                disabled={!design}
                onClick={() => design && loadSlot(design)}
              >
                <b>{index + 1}</b>
                <span>{design ? design.name : '—'}</span>
                <em>{design ? designFleetCount(state, design.id) : ''}</em>
              </button>
            )
          })}
        </div>
        <button className="btn" onClick={startNew}>New</button>
        <button
          className="btn"
          disabled={!selectedId || empire.designs.length <= 1}
          onClick={() => {
            if (!selectedId || empire.designs.length <= 1) return
            onScrap(selectedId)
            startNew()
          }}
        >
          Scrap
        </button>
        <button className="btn" onClick={onClose}>Esc</button>
      </header>

      <div className="design-body">
        <section className="design-hero">
          <div className="design-preview-wrap">
            <ShipPreview3D hull={draft.hull} color={empire.color} skinId={skin?.id} raceId={empire.raceId} />
          </div>
          <div className="design-hero-controls">
            <div className="design-size-row">
              <span>Ship Size</span>
              {HULLS.map((hull) => (
                <button
                  key={hull}
                  className={`btn ${draft.hull === hull ? 'primary' : ''}`}
                  onClick={() => {
                    set({ hull, maneuver: 1 })
                    setSkinIndex(0)
                  }}
                >
                  {HULL_DEFS[hull].name}
                </button>
              ))}
            </div>
            <div className="design-model-row">
              <span>Model</span>
              <button className="btn" onClick={() => setSkinIndex((index) => (index - 1 + skins.length) % Math.max(1, skins.length))}>&lt;</button>
              <b>{skin?.label ?? HULL_DEFS[draft.hull].name}</b>
              <button className="btn" onClick={() => setSkinIndex((index) => (index + 1) % Math.max(1, skins.length))}>&gt;</button>
            </div>
          </div>
        </section>

        <section className="design-grid">
          <div className="design-core">
            <label>
              <span>Computer</span>
              <select value={draft.computer} onChange={(event) => set({ computer: Number(event.target.value) })}>
                {options.computers.map((mark) => <option key={mark} value={mark}>{mark ? `Mark ${mark}` : 'None'}</option>)}
              </select>
              <em>Attack Level {quote.attack}</em>
            </label>
            <label>
              <span>Armor</span>
              <select value={draft.armor} onChange={(event) => set({ armor: event.target.value })}>
                {options.armors.map((id) => <option key={id} value={id}>{titleCase(id)}</option>)}
              </select>
              <em>{titleCase(draft.armor)} · Hit Points {armorHits}</em>
            </label>
            <label>
              <span>Shield</span>
              <select value={draft.shield} onChange={(event) => set({ shield: Number(event.target.value) })}>
                {options.shields.map((cls) => <option key={cls} value={cls}>{cls ? `Class ${cls}` : 'None'}</option>)}
              </select>
              <em>Class {draft.shield}</em>
            </label>
            <label>
              <span>Engine</span>
              <select
                value={draft.engine}
                onChange={(event) => {
                  const warp = Number(event.target.value)
                  set({ engine: warp, maneuver: Math.min(draft.maneuver, warp) })
                }}
              >
                {options.engines.map((warp) => <option key={warp} value={warp}>{warp === 1 ? 'Retros' : `Warp ${warp}`}</option>)}
              </select>
              <em>{draft.engine === 1 ? 'Retros' : `Warp ${draft.engine}`} · Def {quote.beamDef}</em>
            </label>
            <label>
              <span>ECM</span>
              <select value={draft.ecm} onChange={(event) => set({ ecm: Number(event.target.value) })}>
                {options.ecms.map((mark) => <option key={mark} value={mark}>{mark ? `Mark ${mark}` : 'None'}</option>)}
              </select>
              <em>Missile Def {quote.missileDef}</em>
            </label>
            <label>
              <span>Maneuver</span>
              <select value={draft.maneuver} onChange={(event) => set({ maneuver: Number(event.target.value) })}>
                {Array.from({ length: Math.max(1, draft.engine) }, (_, i) => i + 1).map((level) => (
                  <option key={level} value={level}>{level}</option>
                ))}
              </select>
              <em>{draft.maneuver} · Combat Speed {quote.speed}</em>
            </label>
          </div>

          <table className="design-weapons">
            <thead>
              <tr><th>Count</th><th>Ship Weapons</th><th>Dmg</th><th>Rng</th><th>Notes</th></tr>
            </thead>
            <tbody>
              {[0, 1, 2, 3].map((index) => {
                const mount = draft.weapons[index]
                const weapon = mount ? WEAPON_BY_ID[mount.id] : null
                return (
                  <tr key={index}>
                    <td className="design-count">
                      <button className="btn" onClick={() => {
                        if (!mount) return
                        if (mount.count <= 1) setWeapon(index, null)
                        else setWeapon(index, { ...mount, count: mount.count - 1 })
                      }}>−</button>
                      <b>{mount?.count ?? 0}</b>
                      <button className="btn" onClick={() => {
                        const id = mount?.id ?? options.weapons[0]
                        if (!id) return
                        setWeapon(index, { id, count: (mount?.count ?? 0) + 1, heavy: mount?.heavy ?? false })
                      }}>+</button>
                    </td>
                    <td>
                      <select
                        value={mount?.id ?? ''}
                        onChange={(event) => {
                          const id = event.target.value
                          if (!id) setWeapon(index, null)
                          else setWeapon(index, { id, count: mount?.count || 1, heavy: false })
                        }}
                      >
                        <option value="">—</option>
                        {options.weapons.map((id) => <option key={id} value={id}>{WEAPON_BY_ID[id]?.name ?? id}</option>)}
                      </select>
                    </td>
                    <td>{weapon ? `${weapon.min}–${weapon.max}` : '—'}</td>
                    <td>{weapon ? weapon.range : '—'}</td>
                    <td>
                      {weapon ? weaponNote(weapon.id, Boolean(mount?.heavy)) : '—'}
                      {weapon?.allowHeavy && mount && (
                        <button
                          className={`btn design-heavy ${mount.heavy ? 'primary' : ''}`}
                          onClick={() => setWeapon(index, { ...mount, heavy: !mount.heavy })}
                        >
                          Hv
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          <div className="design-specials">
            {[0, 1, 2].map((index) => {
              const special = draft.specials[index] ?? ''
              const stats = special ? SPECIAL_STATS[special] : null
              return (
                <label key={index}>
                  <span>Special {index + 1}</span>
                  <select value={special} onChange={(event) => setSpecial(index, event.target.value)}>
                    <option value="">—</option>
                    {options.specials.map((id) => <option key={id} value={id}>{SPECIAL_NAME[id] ?? titleCase(id)}</option>)}
                  </select>
                  <em>{stats ? `${stats.size} sp · ${stats.cost} BC` : 'None'}</em>
                </label>
              )
            })}
          </div>
        </section>
      </div>

      <footer className="design-foot">
        <label>Name <input value={draft.name} onChange={(event) => set({ name: event.target.value })} /></label>
        <span>Ship Cost <b>{quote.cost} BC</b></span>
        <span>Total Space <b>{quote.spaceTotal}</b></span>
        <span className={available < 0 ? 'bad' : ''}>Available Space <b>{available}</b></span>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn" onClick={startNew}>Clear</button>
        <button
          className="btn primary"
          data-testid="design-build"
          disabled={!quote.legal || empire.designs.length >= MAX_DESIGNS}
          onClick={() => onSave(draft)}
        >
          Build
        </button>
      </footer>
    </div>
  )
}
