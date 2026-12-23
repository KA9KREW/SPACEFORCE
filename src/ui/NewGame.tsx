import { useMemo, useState, type CSSProperties } from 'react'
import {
  CUSTOM_COLORS,
  CUSTOM_FACTION,
  FACTIONS,
  SPECIES_PORTRAIT_IDS,
  TRAITS,
  TRAIT_BUDGET,
  traitCost,
  type FactionId,
  type SpeciesPortraitId,
  type TraitId,
} from '../data'
import type { Difficulty, GalaxySize, NewGameOptions } from '../sim'
import { PortraitFrame } from './PortraitFrame'
import { speciesPortraitUrl } from './portraits'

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
  const [portraitId, setPortraitId] = useState<SpeciesPortraitId>('custom')
  const [traitIds, setTraitIds] = useState<TraitId[]>([])
  const selected = faction === 'custom' ? null : FACTIONS.find((f) => f.id === faction)!
  const spent = useMemo(() => traitCost(traitIds), [traitIds])
  const remaining = TRAIT_BUDGET - spent
  const customAccent = customColor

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
      <div className="setup race-setup">
        <h2>New Campaign</h2>
        <div className="race-grid">
          {FACTIONS.map((f) => (
            <button
              key={f.id}
              className={`race-card ${faction === f.id ? 'active' : ''}`}
              style={{ '--race-accent': f.accent, '--race-color': f.color } as CSSProperties}
              onClick={() => setFaction(f.id)}
            >
              <PortraitFrame src={speciesPortraitUrl(f.portraitId)} alt={f.name} accent={f.accent} size="lg" />
              <div className="race-card-copy">
                <b>{f.name}</b>
                <div className="race-archetype">{f.archetype}</div>
                <p className="race-lore">{f.lore}</p>
                <div className="trait-badges">
                  {f.traits.map((trait) => (
                    <span key={trait} className="trait-badge">{trait}</span>
                  ))}
                </div>
              </div>
            </button>
          ))}
          <button
            className={`race-card ${faction === 'custom' ? 'active' : ''}`}
            style={{ '--race-accent': customAccent, '--race-color': customColor } as CSSProperties}
            onClick={() => setFaction('custom')}
          >
            <PortraitFrame src={speciesPortraitUrl(portraitId)} alt="Custom Compact" accent={customAccent} size="lg" />
            <div className="race-card-copy">
              <b>Custom Faction</b>
              <div className="race-archetype">{CUSTOM_FACTION.archetype}</div>
              <p className="race-lore">{CUSTOM_FACTION.lore}</p>
              <div className="trait-badges">
                {CUSTOM_FACTION.traits.map((trait) => (
                  <span key={trait} className="trait-badge">{trait}</span>
                ))}
              </div>
            </div>
          </button>
        </div>
        {selected ? (
          <div className="race-selected">
            <PortraitFrame src={speciesPortraitUrl(selected.portraitId)} alt={selected.name} accent={selected.accent} size="md" />
            <div>
              <b>{selected.name}</b>
              <div className="muted">{selected.archetype}</div>
              <p>{selected.lore}</p>
              <div className="trait-badges">
                {selected.traits.map((trait) => (
                  <span key={trait} className="trait-badge">{trait}</span>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="custom-race">
            <div className="portrait-picker">
              <div className="portrait-picker-head">
                <PortraitFrame src={speciesPortraitUrl(portraitId)} alt="Chosen species portrait" accent={customAccent} size="md" />
                <div>
                  <b>Species Portrait</b>
                  <div className="muted">Choose the face your custom empire presents in council and diplomacy.</div>
                </div>
              </div>
              <div className="portrait-picker-grid">
                {SPECIES_PORTRAIT_IDS.map((id) => {
                  const def = id === 'custom' ? CUSTOM_FACTION : FACTIONS.find((f) => f.id === id)!
                  return (
                    <button
                      key={id}
                      className={`portrait-pick ${portraitId === id ? 'active' : ''}`}
                      style={{ '--race-accent': def.accent } as CSSProperties}
                      onClick={() => setPortraitId(id)}
                      aria-label={`${def.shortName} portrait`}
                    >
                      <PortraitFrame src={speciesPortraitUrl(id)} alt={def.shortName} accent={def.accent} size="sm" />
                      <span>{def.shortName}</span>
                    </button>
                  )
                })}
              </div>
            </div>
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
        <div className="row race-options">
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
        <div className="row race-actions">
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
                    ? { name: customName, color: customColor, traitIds, portraitId }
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
