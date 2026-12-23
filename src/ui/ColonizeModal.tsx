import { useMemo, useState } from 'react'
import { BIOME_DEFS, SPECIAL_DEFS } from '../data'
import { biomeBackdropUrl } from './biomeBackdrop'
import {
  biomeColonizable,
  gravityLabel,
  outpostAtPlanet,
  type Command,
  type GameState,
} from '../sim'
import { ModalHead } from './ModalHead'
import { PlanetPreview } from './PlanetPreview'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onClose: () => void
  onColonized: () => void
}

function orbitLabel(kind: string, orbit: number) {
  if (kind === 'belt') return 'Belt'
  if (kind === 'gas') return 'Gas'
  return String(orbit + 1)
}

function foodPotential(biome: keyof typeof BIOME_DEFS, maxPop: number) {
  return (BIOME_DEFS[biome].food * Math.max(1, maxPop)).toFixed(1)
}

export function ColonizeModal({ state, dispatch, onClose, onColonized }: Props) {
  const pending = state.pendingColonize
  const starId = pending?.starId ?? state.pendingColonizeStarId
  const star = state.stars.find((s) => s.id === starId)
  const player = state.empires.find((e) => e.id === state.playerEmpireId)
  const fleet =
    (pending?.fleetId ? state.fleets.find((f) => f.id === pending.fleetId) : undefined) ??
    state.fleets.find(
      (f) =>
        f.empireId === state.playerEmpireId &&
        f.starId === starId &&
        f.eta <= 0 &&
        f.ships.some((s) => s.hullId === 'colony' || s.hullId === 'outpost'),
    )
  const hasColonyShip = Boolean(fleet?.ships.some((s) => s.hullId === 'colony') || pending?.source === 'base')
  const hasOutpostShip = Boolean(fleet?.ships.some((s) => s.hullId === 'outpost'))
  const defaultPlanet = star?.planets.find((p) => !p.colonyId) ?? star?.planets[0]
  const [planetId, setPlanetId] = useState(defaultPlanet?.id ?? '')
  const planet = star?.planets.find((p) => p.id === planetId) ?? defaultPlanet
  const [name, setName] = useState(planet?.name ?? '')

  const rows = useMemo(() => {
    if (!star || !player) return []
    return star.planets.map((body) => {
      const colony = state.colonies.find((c) => c.planetId === body.id)
      const outpost = outpostAtPlanet(state, body.id)
      let status = 'Colonizable'
      if (colony) status = 'Owned'
      else if (body.kind !== 'world' || !BIOME_DEFS[body.biome].colonizable) status = 'Gas Giant / Asteroid — Outpost Only'
      else if (!biomeColonizable(body.biome, player.techs)) status = 'Needs Tech'
      else if (outpost) status = 'Outpost — Colony Ready'
      return { body, colony, outpost, status }
    })
  }, [player, star, state])

  if (!star || !planet || !player) return null

  const colony = state.colonies.find((c) => c.planetId === planet.id)
  const outpost = outpostAtPlanet(state, planet.id)
  const canColonize =
    hasColonyShip &&
    !colony &&
    planet.kind === 'world' &&
    biomeColonizable(planet.biome, player.techs) &&
    (!outpost || outpost.empireId === player.id)
  const canOutpost = hasOutpostShip && !colony && !outpost

  const leave = () => {
    dispatch({ type: 'dismissColonize' })
    onClose()
  }

  return (
    <div className="modal-back colonize-back" onClick={leave}>
      <div className="modal colonize-modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title={`${star.name} Colonization`} onClose={leave} />
        <p className="muted colonize-lead">
          {pending?.source === 'base' ? 'Colony Base ready to land.' : 'Colony and Outpost ships in orbit.'} Pick a world, name the colony, then settle or plant an outpost.
        </p>
        <div className="colonize-layout">
          <div className="colonize-orbits">
            {rows.map(({ body, status }) => (
              <button
                key={body.id}
                className={`btn colonize-orbit ${planet.id === body.id ? 'primary' : ''}`}
                onClick={() => {
                  setPlanetId(body.id)
                  setName(body.name)
                }}
              >
                <span className="colonize-badge" style={{ background: BIOME_DEFS[body.biome].color }} />
                <span className="colonize-orbit-copy">
                  <b>{body.name}</b>
                  <i>
                    Orbit {orbitLabel(body.kind, body.orbit)} · {BIOME_DEFS[body.biome].name} · {body.size} · {gravityLabel(body.gravity)}
                  </i>
                  <i>
                    {body.special !== 'none' ? SPECIAL_DEFS[body.special].name : 'Average minerals'} · Food {foodPotential(body.biome, body.maxPop)} · Pop {body.maxPop}
                  </i>
                  <em>{status}</em>
                </span>
              </button>
            ))}
          </div>
          <div className="colonize-detail">
            <div className="colonize-planetscape">
              <img src={biomeBackdropUrl(planet.biome)} alt={`${BIOME_DEFS[planet.biome].name} planetscape`} />
              <div className="surface-vignette" />
              <div className="colonize-planetscape-caption">
                <b>{planet.name}</b>
                <span>{BIOME_DEFS[planet.biome].name} · {planet.size} · {gravityLabel(planet.gravity)}</span>
              </div>
            </div>
            <PlanetPreview biome={planet.biome} rings={planet.rings} seed={star.x + star.y + planet.orbit} />
            <label className="field colonize-name">
              Colony Name
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={28} />
            </label>
            <div className="colonize-actions">
              <button
                className="btn gold"
                disabled={!canColonize}
                onClick={() => {
                  if (pending?.source === 'base') {
                    dispatch({ type: 'landColonyBase', starId: star.id, planetId: planet.id, name })
                  } else if (fleet) {
                    dispatch({ type: 'colonize', fleetId: fleet.id, planetId: planet.id, name })
                  }
                  onColonized()
                }}
              >
                Colonize
              </button>
              <button
                className="btn primary"
                disabled={!canOutpost || !fleet}
                onClick={() => {
                  if (!fleet) return
                  dispatch({ type: 'establishOutpost', fleetId: fleet.id, planetId: planet.id })
                }}
              >
                Establish Outpost
              </button>
              <button className="btn" onClick={leave}>Leave in Orbit</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
