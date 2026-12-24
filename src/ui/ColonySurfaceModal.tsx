import { BIOME_DEFS, BUILDINGS, BUILDING_BY_ID, LEADER_BY_ID, SPECIAL_DEFS } from '../data'
import { ColonySurfaceView } from './ColonySurfaceView'
import { PortraitFrame } from './PortraitFrame'
import { leaderPortraitUrl } from './portraits'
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
  ind: 'Build',
  eco: 'Eco',
  tech: 'Tech',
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
          <div className="surface-head-copy">
            <h2>{planet?.name ?? 'Colony'}</h2>
            <div className="muted">{star?.name} · {planet ? BIOME_DEFS[planet.biome].name : ''}</div>
          </div>
          {governor ? (
            <span className="leader-mini surface-gov" title={governor.name}>
              <PortraitFrame src={leaderPortraitUrl(governor.id, governor.portrait)} alt={governor.name} accent={governor.color} size="xs" />
              <span className="surface-gov-name">{governor.name}</span>
            </span>
          ) : null}
          <button className="btn icon-btn" onClick={() => switchColony(1)} aria-label="Next colony">›</button>
          <button className="btn icon-btn" onClick={onClose} aria-label="Close surface">×</button>
        </div>
        <div className="surface-grid">
          <section className="surface-visual">
            {planet ? <ColonySurfaceView biome={planet.biome} buildings={colony.buildings} pop={colony.pop} /> : null}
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
              <span className="gov-badge">
                {governor ? (
                  <span className="leader-mini">
                    <PortraitFrame src={leaderPortraitUrl(governor.id, governor.portrait)} alt={governor.name} accent={governor.color} size="xs" />
                    Gov {governor.name}
                  </span>
                ) : 'Gov —'}
              </span>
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
              <div className="surface-queue-actions">
                <button className="btn gold" disabled={!current || (player?.treasury ?? 0) < buy} onClick={() => dispatch({ type: 'rushBuild', colonyId: colony.id })}>
                  Buy / Rush · {buy} BC
                </button>
                <button className="btn" disabled={!current} onClick={() => dispatch({ type: 'cancelQueue', colonyId: colony.id, index: 0 })}>
                  Cancel Build
                </button>
              </div>
              <p className="muted surface-prod-hint">Ship builds ships. Build / Industry builds colony projects.</p>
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
                    onClick={() =>
                      dispatch({
                        type: colony.queue[0]?.kind === 'building' ? 'swapQueue' : 'queueBuilding',
                        colonyId: colony.id,
                        buildingId: b.id,
                      })
                    }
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
