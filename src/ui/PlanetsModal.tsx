import { useMemo, useState } from 'react'
import { BIOME_DEFS, BUILDING_BY_ID, LEADER_BY_ID } from '../data'
import { colonyOutput, gravityLabel, queueTurnsLeft, type Command, type GameState } from '../sim'
import { ModalHead } from './ModalHead'

type SortKey = 'name' | 'biome' | 'pop' | 'prod' | 'research' | 'food' | 'build' | 'turns' | 'governor'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onClose: () => void
  onOpenSurface: (starId: string, planetId: string) => void
}

export function PlanetsModal({ state, dispatch, onClose, onOpenSurface }: Props) {
  const [sort, setSort] = useState<SortKey>('name')
  const [dir, setDir] = useState<1 | -1>(1)
  const [fromId, setFromId] = useState('')
  const [toId, setToId] = useState('')
  const player = state.empires.find((e) => e.id === state.playerEmpireId)
  const freighters = player?.freighters ?? { total: 5, inUse: 0 }
  const rows = useMemo(() => {
    const colonies = state.colonies.filter((c) => c.empireId === state.playerEmpireId)
    const mapped = colonies.map((colony) => {
      const planet = state.stars.flatMap((s) => s.planets).find((p) => p.id === colony.planetId)
      const out = colonyOutput(state, colony)
      const item = colony.queue[0]
      const build = item ? (item.kind === 'building' ? BUILDING_BY_ID[item.id].name : item.designId) : '—'
      const turns = item ? queueTurnsLeft(state, colony, 0) : 0
      const governor = colony.governorId ? LEADER_BY_ID[colony.governorId]?.name ?? 'Assigned' : '—'
      const foodLabel =
        colony.foodImport > 0 || colony.foodExport > 0
          ? `${out.foodNet >= 0 ? '+' : ''}${out.foodNet.toFixed(1)} / ${colony.foodImport > 0 ? `+${colony.foodImport.toFixed(1)}` : `-${colony.foodExport.toFixed(1)}`} via Freighters`
          : `${out.foodNet >= 0 ? '+' : ''}${out.foodNet.toFixed(1)}`
      return {
        colony,
        name: planet?.name ?? colony.id,
        biome: planet ? `${BIOME_DEFS[planet.biome].name} · ${gravityLabel(planet.gravity)}` : '',
        pop: colony.pop,
        prod: out.industry,
        research: out.research,
        food: foodLabel,
        foodNet: out.foodNet,
        build,
        turns,
        governor,
      }
    })
    mapped.sort((a, b) => {
      const av = sort === 'food' ? a.foodNet : a[sort]
      const bv = sort === 'food' ? b.foodNet : b[sort]
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir
      return String(av).localeCompare(String(bv)) * dir
    })
    return mapped
  }, [state, sort, dir])

  const head = (key: SortKey, label: string) => (
    <th>
      <button
        className="btn strip-btn"
        onClick={() => {
          if (sort === key) setDir((d) => (d === 1 ? -1 : 1))
          else {
            setSort(key)
            setDir(1)
          }
        }}
      >
        {label}
      </button>
    </th>
  )

  const colonies = state.colonies.filter((c) => c.empireId === state.playerEmpireId)

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal planets-modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Planets" onClose={onClose} />
        <div className="freighter-bar">
          <span>Freighters {freighters.total - freighters.inUse}/{freighters.total} free</span>
          <label>
            From
            <select value={fromId} onChange={(e) => setFromId(e.target.value)}>
              <option value="">Colony</option>
              {colonies.filter((c) => c.pop >= 2).map((c) => {
                const planet = state.stars.flatMap((s) => s.planets).find((p) => p.id === c.planetId)
                return <option key={c.id} value={c.id}>{planet?.name ?? c.id}</option>
              })}
            </select>
          </label>
          <label>
            To
            <select value={toId} onChange={(e) => setToId(e.target.value)}>
              <option value="">Colony</option>
              {colonies.filter((c) => c.id !== fromId).map((c) => {
                const planet = state.stars.flatMap((s) => s.planets).find((p) => p.id === c.planetId)
                return <option key={c.id} value={c.id}>{planet?.name ?? c.id}</option>
              })}
            </select>
          </label>
          <button
            className="btn gold"
            disabled={!fromId || !toId || freighters.total - freighters.inUse < 1}
            onClick={() => dispatch({ type: 'sendColonist', fromColonyId: fromId, toColonyId: toId })}
          >
            Send Colonist
          </button>
        </div>
        {(state.colonistTransits ?? []).filter((t) => t.empireId === state.playerEmpireId).length > 0 ? (
          <p className="muted">
            In transit:{' '}
            {state.colonistTransits
              .filter((t) => t.empireId === state.playerEmpireId)
              .map((t) => {
                const dest = state.colonies.find((c) => c.id === t.toColonyId)
                const planet = dest ? state.stars.flatMap((s) => s.planets).find((p) => p.id === dest.planetId) : undefined
                return `${planet?.name ?? 'colony'} ${t.eta}t`
              })
              .join(', ')}
          </p>
        ) : null}
        <div className="table-wrap planets-table-wrap">
          <table className="stat-table planets-table">
            <thead>
              <tr>
                {head('name', 'Name')}
                {head('biome', 'Biome')}
                {head('pop', 'Pop')}
                {head('prod', 'Prod')}
                {head('research', 'Research')}
                {head('food', 'Food')}
                {head('build', 'Build')}
                {head('turns', 'Turns')}
                {head('governor', 'Governor')}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.colony.id}
                  className="planet-table-row"
                  onClick={() => {
                    dispatch({ type: 'selectStar', starId: row.colony.starId })
                    dispatch({ type: 'selectPlanet', planetId: row.colony.planetId })
                    onOpenSurface(row.colony.starId, row.colony.planetId)
                  }}
                >
                  <td>{row.name}</td>
                  <td>{row.biome}</td>
                  <td>{row.pop.toFixed(1)}</td>
                  <td>{row.prod.toFixed(1)}</td>
                  <td>{row.research.toFixed(1)}</td>
                  <td>{row.food}</td>
                  <td>{row.build}</td>
                  <td>{row.turns || '—'}</td>
                  <td>{row.governor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
