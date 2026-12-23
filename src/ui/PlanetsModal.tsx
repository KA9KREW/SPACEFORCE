import { useMemo, useState } from 'react'
import { BIOME_DEFS, BUILDING_BY_ID, LEADER_BY_ID } from '../data'
import { colonyOutput, queueTurnsLeft, type Command, type GameState } from '../sim'
import { ModalHead } from './ModalHead'

type SortKey = 'name' | 'biome' | 'pop' | 'prod' | 'research' | 'build' | 'turns' | 'governor'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onClose: () => void
  onOpenSurface: (starId: string, planetId: string) => void
}

export function PlanetsModal({ state, dispatch, onClose, onOpenSurface }: Props) {
  const [sort, setSort] = useState<SortKey>('name')
  const [dir, setDir] = useState<1 | -1>(1)
  const rows = useMemo(() => {
    const colonies = state.colonies.filter((c) => c.empireId === state.playerEmpireId)
    const mapped = colonies.map((colony) => {
      const planet = state.stars.flatMap((s) => s.planets).find((p) => p.id === colony.planetId)
      const out = colonyOutput(state, colony)
      const item = colony.queue[0]
      const build = item ? (item.kind === 'building' ? BUILDING_BY_ID[item.id].name : item.designId) : '—'
      const turns = item ? queueTurnsLeft(state, colony, 0) : 0
      const governor = colony.governorId ? LEADER_BY_ID[colony.governorId]?.name ?? 'Assigned' : '—'
      return {
        colony,
        name: planet?.name ?? colony.id,
        biome: planet ? BIOME_DEFS[planet.biome].name : '',
        pop: colony.pop,
        prod: out.industry,
        research: out.research,
        build,
        turns,
        governor,
      }
    })
    mapped.sort((a, b) => {
      const av = a[sort]
      const bv = b[sort]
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

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal planets-modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Planets" onClose={onClose} />
        <div className="table-wrap planets-table-wrap">
          <table className="stat-table planets-table">
            <thead>
              <tr>
                {head('name', 'Name')}
                {head('biome', 'Biome')}
                {head('pop', 'Pop')}
                {head('prod', 'Prod')}
                {head('research', 'Research')}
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
