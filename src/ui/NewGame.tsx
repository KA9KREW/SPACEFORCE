import { useMemo, useState } from 'react'
import {
  CUSTOM_COLORS,
  FACTIONS,
  TRAITS,
  TRAIT_BUDGET,
  traitCost,
  type FactionId,
  type TraitId,
} from '../data'
import type { Difficulty, GalaxySize, NewGameOptions } from '../sim'

type Props = {
  onBack: () => void
  onStart: (options: NewGameOptions) => void
  initialFaction?: FactionId
}

export function NewGame({ onBack, onStart, initialFaction = 'terran' }: Props) {
  const [faction, setFaction] = useState<FactionId>(initialFaction)
  const [galaxySize, setGalaxySize] = useState<GalaxySize>('small')
  const [opponentCount, setOpponentCount] = useState<1 | 2 | 3>(1)
  const [difficulty, setDifficulty] = useState<Difficulty>('normal')
  const [crisisEnabled, setCrisisEnabled] = useState(true)
  const [customName, setCustomName] = useState('Helios Compact')
  const [customColor, setCustomColor] = useState(CUSTOM_COLORS[0]!)
  const [traitIds, setTraitIds] = useState<TraitId[]>([])
  const selected = faction === 'custom' ? null : FACTIONS.find((f) => f.id === faction)!
  const spent = useMemo(() => traitCost(traitIds), [traitIds])
  const remaining = TRAIT_BUDGET - spent

  const toggleTrait = (id: TraitId) => {
    setTraitIds((prev) => {
      if (prev.includes(id)) return prev.filter((t) => t !== id)
      const next = [...prev, id]
      if (traitCost(next) > TRAIT_BUDGET) return prev
      return next
    })
  }

  return (
    <div className="menu">
      <div className="setup">
        <h2>New Campaign</h2>
        <div className="faction-grid">
          {FACTIONS.map((f) => (
            <button key={f.id} className={`faction ${faction === f.id ? 'active' : ''}`} onClick={() => setFaction(f.id)}>
              <div><span className="swatch" style={{ background: f.color }} />{f.name}</div>
              <div className="muted">{f.archetype}</div>
            </button>
          ))}
          <button className={`faction ${faction === 'custom' ? 'active' : ''}`} onClick={() => setFaction('custom')}>
            <div><span className="swatch" style={{ background: customColor }} />Custom Faction</div>
            <div className="muted">Point-buy traits</div>
          </button>
        </div>
        {selected ? (
          <>
            <p>{selected.lore}</p>
            <p className="muted">{selected.traits.join(' · ')}</p>
          </>
        ) : (
          <div className="custom-race">
            <div className="row">
              <label className="field">Empire Name
                <input value={customName} onChange={(e) => setCustomName(e.target.value)} maxLength={28} />
              </label>
              <div className="field">
                <label>Color</label>
                <div className="row">
                  {CUSTOM_COLORS.map((color) => (
                    <button
                      key={color}
                      className={`swatch-btn ${customColor === color ? 'active' : ''}`}
                      style={{ background: color }}
                      onClick={() => setCustomColor(color)}
                      aria-label={color}
                    />
                  ))}
                </div>
              </div>
            </div>
            <p className="gold-line">Pick budget {remaining} / {TRAIT_BUDGET} remaining</p>
            <div className="trait-grid">
              {TRAITS.map((trait) => (
                <button
                  key={trait.id}
                  className={`btn trait-btn ${traitIds.includes(trait.id) ? 'primary' : ''} ${trait.cost < 0 ? 'gold' : ''}`}
                  onClick={() => toggleTrait(trait.id)}
                >
                  {trait.name} · {trait.cost > 0 ? `-${trait.cost}` : `+${Math.abs(trait.cost)}`}
                  <div className="muted">{trait.desc}</div>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="row" style={{ margin: '16px 0' }}>
          <div className="field">
            <label>Galaxy Size</label>
            <select value={galaxySize} onChange={(e) => setGalaxySize(e.target.value as GalaxySize)}>
              <option value="small">Small (20)</option>
              <option value="medium">Medium (32)</option>
              <option value="large">Large (45)</option>
            </select>
          </div>
          <div className="field">
            <label>Opponents</label>
            <select value={opponentCount} onChange={(e) => setOpponentCount(Number(e.target.value) as 1 | 2 | 3)}>
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
            </select>
          </div>
          <div className="field">
            <label>Difficulty</label>
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
              <option value="easy">Easy</option>
              <option value="normal">Normal</option>
              <option value="hard">Hard</option>
            </select>
          </div>
          <div className="field">
            <label>Rift Crisis</label>
            <select value={crisisEnabled ? 'on' : 'off'} onChange={(e) => setCrisisEnabled(e.target.value === 'on')}>
              <option value="on">Enabled</option>
              <option value="off">Off</option>
            </select>
          </div>
        </div>
        <div className="row">
          <button className="btn" onClick={onBack}>Back</button>
          <button
            className="btn primary"
            disabled={faction === 'custom' && remaining < 0}
            onClick={() =>
              onStart({
                seed: (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0,
                galaxySize,
                playerFactionId: faction,
                opponentCount,
                difficulty,
                crisisEnabled,
                customRace:
                  faction === 'custom'
                    ? { name: customName, color: customColor, traitIds }
                    : undefined,
              })
            }
          >
            Start Campaign
          </button>
        </div>
      </div>
    </div>
  )
}
