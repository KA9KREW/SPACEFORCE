import { BIOME_DEFS, BUILDINGS, BUILDING_BY_ID, LEADER_BY_ID, SPECIAL_DEFS } from '../data'
import {
  SLIDER_KEYS,
  canBuild,
  colonyOutput,
  gravityLabel,
  queueTurnsLeft,
  rushCost,
  type Command,
  type GameState,
  type SliderKey,
} from '../sim'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onClose: () => void
}

const SLIDER_LABEL: Record<SliderKey, string> = {
  ship: 'Ship',
  def: 'Def',
  ind: 'Ind',
  eco: 'Eco',
  tech: 'Tech',
}

function skyPalette(biome: string) {
  if (biome === 'terran' || biome === 'ocean') return { sky: '#7ec8ff', haze: '#d7f0ff', ground: '#2f7a4a', ridge: '#1d5a38', water: '#1d6fa8' }
  if (biome === 'arid') return { sky: '#f0c27a', haze: '#ffe2b0', ground: '#c4924a', ridge: '#8a5a28', water: '#c4924a' }
  if (biome === 'tundra') return { sky: '#d7eef8', haze: '#f4fbff', ground: '#8fb4c9', ridge: '#dceaf2', water: '#6a93ad' }
  if (biome === 'inferno') return { sky: '#ff8a4a', haze: '#ffd0a0', ground: '#6a2414', ridge: '#c43b1d', water: '#8a2a12' }
  if (biome === 'toxic' || biome === 'radiated') return { sky: '#c6e36a', haze: '#e8f5a8', ground: '#4d6a22', ridge: '#7aa03a', water: '#5a7a28' }
  if (biome === 'barren') return { sky: '#b0aaa4', haze: '#d8d2cc', ground: '#8a8178', ridge: '#6a625c', water: '#8a8178' }
  return { sky: '#7ec8ff', haze: '#d7f0ff', ground: '#3d8f5a', ridge: '#245c38', water: '#1d6fa8' }
}

function SurfaceSkyline({
  biome,
  buildings,
  pop,
}: {
  biome: string
  buildings: string[]
  pop: number
}) {
  const pal = skyPalette(biome)
  const factories = buildings.filter((b) => b === 'factory' || b === 'robotic').length
  const labs = buildings.filter((b) => b === 'lab').length
  const farms = buildings.filter((b) => b === 'hydroponic').length
  const missiles = buildings.filter((b) => b === 'missile').length
  const bases = buildings.filter((b) => b === 'starbase' || b === 'shipyard').length
  const shield = buildings.includes('planetaryShield')
  const cities = Math.max(1, Math.round(pop / 2))
  return (
    <svg className="surface-skyline" viewBox="0 0 640 280" role="img" aria-label={`${BIOME_DEFS[biome as keyof typeof BIOME_DEFS]?.name ?? biome} surface`}>
      <defs>
        <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={pal.sky} />
          <stop offset="70%" stopColor={pal.haze} />
          <stop offset="100%" stopColor={pal.ground} />
        </linearGradient>
      </defs>
      <rect width="640" height="280" fill="url(#skyGrad)" />
      <circle cx="520" cy="58" r="28" fill="#ffe7a3" opacity="0.9" />
      {biome === 'toxic' || biome === 'radiated' ? (
        <>
          <ellipse cx="140" cy="70" rx="90" ry="22" fill="#e8f5a8" opacity="0.45" />
          <ellipse cx="300" cy="50" rx="110" ry="26" fill="#d4ee7a" opacity="0.35" />
        </>
      ) : null}
      {biome === 'tundra' ? <path d="M0 168 L80 120 L150 168 L230 108 L320 168 L410 118 L500 168 L640 130 L640 280 L0 280 Z" fill={pal.ridge} /> : null}
      {biome === 'arid' ? <path d="M0 190 L90 140 L160 188 L250 128 L340 186 L430 136 L520 190 L640 150 L640 280 L0 280 Z" fill={pal.ridge} /> : null}
      {biome === 'inferno' ? <path d="M0 188 L70 110 L120 188 L210 96 L280 188 L370 120 L450 188 L540 108 L640 188 L640 280 L0 280 Z" fill={pal.ridge} /> : null}
      <path d="M0 198 Q160 176 320 198 T640 190 L640 280 L0 280 Z" fill={pal.ground} />
      {(biome === 'terran' || biome === 'ocean') && <path d="M0 214 Q180 200 340 220 T640 210 L640 280 L0 280 Z" fill={pal.water} opacity="0.85" />}
      {biome === 'terran' ? <path d="M40 210 L70 150 L90 210 Z M120 214 L150 142 L176 214 Z" fill="#2f8f55" /> : null}
      {Array.from({ length: cities }).map((_, i) => (
        <g key={`city-${i}`} transform={`translate(${48 + i * 46}, ${168 - (i % 3) * 8})`}>
          <rect x="0" y="18" width="18" height="36" fill="#d7e6f5" />
          <rect x="20" y="8" width="14" height="46" fill="#9ec4e0" />
          <rect x="6" y="26" width="4" height="4" fill="#7ef0ff" />
        </g>
      ))}
      {Array.from({ length: Math.max(factories, 0) }).map((_, i) => (
        <g key={`fac-${i}`} transform={`translate(${210 + i * 42}, 158)`}>
          <rect x="0" y="18" width="34" height="28" fill="#9aafc4" />
          <rect x="10" y="0" width="8" height="20" fill="#5c6e82" />
          <circle cx="26" cy="12" r="5" fill="#f4c56a" />
        </g>
      ))}
      {Array.from({ length: labs }).map((_, i) => (
        <g key={`lab-${i}`} transform={`translate(${300 + i * 32}, 170)`}>
          <rect x="0" y="18" width="22" height="28" fill="#cfe8ff" />
          <polygon points="11,0 22,18 0,18" fill="#7ef0ff" />
        </g>
      ))}
      {Array.from({ length: farms }).map((_, i) => (
        <g key={`farm-${i}`} transform={`translate(${430 + i * 28}, 188)`}>
          <ellipse cx="12" cy="16" rx="14" ry="10" fill="#7dce6a" opacity="0.9" />
          <rect x="10" y="16" width="4" height="12" fill="#3d6a28" />
        </g>
      ))}
      {Array.from({ length: missiles }).map((_, i) => (
        <g key={`msl-${i}`} transform={`translate(${250 + i * 22}, 186)`}>
          <rect x="6" y="10" width="8" height="18" fill="#8a9098" />
          <polygon points="10,0 16,12 4,12" fill="#ff6b7a" />
        </g>
      ))}
      {bases > 0 ? (
        <g transform="translate(560, 42)">
          <rect x="0" y="18" width="46" height="10" fill="#9eb4c8" />
          <rect x="16" y="0" width="14" height="28" fill="#d7e6f5" />
          <circle cx="23" cy="8" r="5" fill="#7ef0ff" />
        </g>
      ) : null}
      {shield ? <ellipse cx="320" cy="168" rx="250" ry="78" fill="none" stroke="#7ef0ff" strokeWidth="3" opacity="0.55" /> : null}
    </svg>
  )
}

export function ColonySurfaceModal({ state, dispatch, onClose }: Props) {
  const colonies = state.colonies.filter((c) => c.empireId === state.playerEmpireId)
  const colony =
    colonies.find((c) => c.planetId === state.selectedPlanetId) ??
    colonies.find((c) => c.starId === state.selectedStarId) ??
    colonies[0]
  if (!colony) return null
  const planet = state.stars.flatMap((s) => s.planets).find((p) => p.id === colony.planetId)
  const star = state.stars.find((s) => s.id === colony.starId)
  const player = state.empires.find((e) => e.id === state.playerEmpireId)
  const output = colonyOutput(state, colony)
  const index = colonies.findIndex((c) => c.id === colony.id)
  const governor = colony.governorId ? LEADER_BY_ID[colony.governorId] : undefined
  const current = colony.queue[0]
  const turns = current ? queueTurnsLeft(state, colony, 0) : 0
  const buy = rushCost(colony)
  const switchColony = (dir: number) => {
    if (colonies.length === 0) return
    const next = colonies[(index + dir + colonies.length) % colonies.length]!
    dispatch({ type: 'selectStar', starId: next.starId })
    dispatch({ type: 'selectPlanet', planetId: next.planetId })
  }

  return (
    <div className="modal-back surface-back" onClick={onClose}>
      <div className="colony-surface" onClick={(e) => e.stopPropagation()}>
        <div className="surface-head">
          <button className="btn icon-btn" onClick={() => switchColony(-1)} aria-label="Previous colony">‹</button>
          <div>
            <h2>{planet?.name ?? 'Colony'}</h2>
            <div className="muted">{star?.name} · {planet ? BIOME_DEFS[planet.biome].name : ''}</div>
          </div>
          <button className="btn icon-btn" onClick={() => switchColony(1)} aria-label="Next colony">›</button>
          <button className="btn icon-btn" onClick={onClose} aria-label="Close surface">×</button>
        </div>
        <div className="surface-grid">
          <section className="surface-visual">
            {planet ? <SurfaceSkyline biome={planet.biome} buildings={colony.buildings} pop={colony.pop} /> : null}
            <div className="surface-badges">
              <span>{planet ? BIOME_DEFS[planet.biome].name : ''}</span>
              <span>{planet ? gravityLabel(planet.gravity) : ''}</span>
              <span>
                Food {output.food.toFixed(1)} ({output.foodNet >= 0 ? '+' : ''}{output.foodNet.toFixed(1)}
                {colony.foodImport > 0 ? ` / +${colony.foodImport.toFixed(1)} via Freighters` : ''}
                {colony.foodExport > 0 ? ` / -${colony.foodExport.toFixed(1)} via Freighters` : ''})
              </span>
              <span>{planet && planet.special !== 'none' ? SPECIAL_DEFS[planet.special].name : 'Normal'}</span>
              <span>Pop {colony.pop.toFixed(1)}/{colony.maxPop}</span>
              <span>Prod {output.industry.toFixed(1)}</span>
              <span>Res {output.research.toFixed(1)}</span>
              <span className="gov-badge">{governor ? `Gov ${governor.name}` : 'Gov —'}</span>
            </div>
          </section>
          <section className="surface-controls">
            <div className="slider-stack">
              {SLIDER_KEYS.map((key) => (
                <label key={key} className="slider">
                  <span>{SLIDER_LABEL[key]}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={colony.sliders[key]}
                    onChange={(e) => dispatch({ type: 'setSlider', colonyId: colony.id, key, value: Number(e.target.value) })}
                  />
                  <span>{colony.sliders[key]}</span>
                </label>
              ))}
            </div>
            <div className="surface-queue">
              <b>Build Queue</b>
              {current ? (
                <div className="chip">
                  <span>
                    {current.kind === 'building' ? BUILDING_BY_ID[current.id].name : player?.designs.find((d) => d.id === current.designId)?.name ?? current.designId}
                    {' · '}
                    {turns}t left
                  </span>
                </div>
              ) : (
                <div className="muted">Queue empty</div>
              )}
              <button className="btn gold" disabled={!current || (player?.treasury ?? 0) < buy} onClick={() => dispatch({ type: 'rushBuild', colonyId: colony.id })}>
                Buy / Rush · {buy} BC
              </button>
            </div>
            <div className="colonist-send">
              <select
                defaultValue=""
                onChange={(e) => {
                  if (!e.target.value) return
                  dispatch({ type: 'sendColonist', fromColonyId: colony.id, toColonyId: e.target.value })
                  e.target.value = ''
                }}
              >
                <option value="">Send colonist to…</option>
                {colonies.filter((c) => c.id !== colony.id).map((c) => {
                  const dest = state.stars.flatMap((s) => s.planets).find((p) => p.id === c.planetId)
                  return <option key={c.id} value={c.id}>{dest?.name ?? c.id}</option>
                })}
              </select>
            </div>
            <div className="build-grid surface-build">
              {BUILDINGS.map((b) => {
                const reason = canBuild(state, colony, b.id)
                return (
                  <button
                    key={b.id}
                    className="btn"
                    disabled={Boolean(reason)}
                    onClick={() => dispatch({ type: 'queueBuilding', colonyId: colony.id, buildingId: b.id })}
                  >
                    {b.name}
                  </button>
                )
              })}
              <select
                defaultValue=""
                onChange={(e) => {
                  if (!e.target.value) return
                  dispatch({ type: 'queueShip', colonyId: colony.id, designId: e.target.value })
                  e.target.value = ''
                }}
              >
                <option value="">Queue ship</option>
                {player?.designs.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
