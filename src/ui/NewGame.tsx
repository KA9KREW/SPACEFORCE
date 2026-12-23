import { useState } from 'react'
import { FACTIONS, type FactionId } from '../data'
import type { Difficulty, GalaxySize, NewGameOptions } from '../sim'

type Props = {
  onBack: () => void
  onStart: (options: NewGameOptions) => void
}

export function NewGame({ onBack, onStart }: Props) {
  const [faction, setFaction] = useState<FactionId>('terran')
  const [galaxySize, setGalaxySize] = useState<GalaxySize>('small')
  const [opponentCount, setOpponentCount] = useState<1 | 2 | 3>(1)
  const [difficulty, setDifficulty] = useState<Difficulty>('normal')
  const selected = FACTIONS.find((f) => f.id === faction)!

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
        </div>
        <p>{selected.lore}</p>
        <p className="muted">{selected.traits.join(' · ')}</p>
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
        </div>
        <div className="row">
          <button className="btn" onClick={onBack}>Back</button>
          <button
            className="btn primary"
            onClick={() =>
              onStart({
                seed: (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0,
                galaxySize,
                playerFactionId: faction,
                opponentCount,
                difficulty,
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
