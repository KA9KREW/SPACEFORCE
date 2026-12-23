import { ASSETS, BIOME_DEFS, BUILDINGS, BUILDING_BY_ID, LEADER_BY_ID, SPECIAL_DEFS, orbitalStationTier } from '../data'
import { biomeBackdropUrl } from './biomeBackdrop'
import { publicUrl } from './publicUrl'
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

function SurfaceSkyline({
  biome,
  buildings,
  pop,
}: {
  biome: string
  buildings: string[]
  pop: number
}) {
  const factories = buildings.filter((b) => b === 'factory' || b === 'robotic').length
  const labs = buildings.filter((b) => b === 'lab').length
  const farms = buildings.filter((b) => b === 'hydroponic').length
  const missiles = buildings.filter((b) => b === 'missile').length
  const station = orbitalStationTier(buildings)
  const sprites = ASSETS.colonySprites as Record<string, string>
  const stationSprite = station ? sprites[station] : buildings.includes('shipyard') ? sprites.starbase : undefined
  const shield = buildings.includes('planetaryShield')
  const cities = Math.max(1, Math.round(pop / 2))
  const biomeName = BIOME_DEFS[biome as keyof typeof BIOME_DEFS]?.name ?? biome
  return (
    <div className="surface-planetscape" role="img" aria-label={`${biomeName} surface`}>
      <img className="surface-skyline" src={biomeBackdropUrl(biome)} alt="" />
      <div className="surface-vignette" />
      {stationSprite ? <img className="surface-orbital" src={publicUrl(stationSprite)} alt="" /> : null}
      <svg className="surface-overlay" viewBox="0 0 640 280" aria-hidden="true">
        {Array.from({ length: cities }).map((_, i) => (
          <g key={`city-${i}`} transform={`translate(${48 + i * 46}, ${168 - (i % 3) * 8})`}>
            <rect x="0" y="18" width="18" height="36" fill="#d7e6f5" opacity="0.88" />
            <rect x="20" y="8" width="14" height="46" fill="#9ec4e0" opacity="0.88" />
            <rect x="6" y="26" width="4" height="4" fill="#7ef0ff" />
          </g>
        ))}
        {Array.from({ length: Math.max(factories, 0) }).map((_, i) => (
          <g key={`fac-${i}`} transform={`translate(${210 + i * 42}, 158)`}>
            <rect x="0" y="18" width="34" height="28" fill="#9aafc4" opacity="0.9" />
            <rect x="10" y="0" width="8" height="20" fill="#5c6e82" />
            <circle cx="26" cy="12" r="5" fill="#f4c56a" />
          </g>
        ))}
        {Array.from({ length: labs }).map((_, i) => (
          <g key={`lab-${i}`} transform={`translate(${300 + i * 32}, 170)`}>
            <rect x="0" y="18" width="22" height="28" fill="#cfe8ff" opacity="0.9" />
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
        {shield ? <ellipse cx="320" cy="168" rx="250" ry="78" fill="none" stroke="#7ef0ff" strokeWidth="3" opacity="0.55" /> : null}
      </svg>
    </div>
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
