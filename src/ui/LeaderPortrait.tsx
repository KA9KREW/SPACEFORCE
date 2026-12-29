import { RACE_BY_ID, speciesPortrait, type RaceId } from '../data'
import { publicUrl } from './publicUrl'

function moodFromRelations(relations: number): 'friendly' | 'tense' | 'hostile' {
  if (relations >= 19) return 'friendly'
  if (relations >= -18) return 'tense'
  return 'hostile'
}

export function LeaderPortrait({
  raceId,
  name,
  relations,
  speaking,
  hideCaption,
}: {
  raceId: RaceId
  name: string
  relations: number
  speaking?: boolean
  hideCaption?: boolean
}) {
  const race = RACE_BY_ID[raceId]
  const mood = moodFromRelations(relations)
  const art = speciesPortrait(raceId)
  return (
    <div className={`leader-portrait mood-${mood} ${speaking ? 'speaking' : ''}`} data-testid="leader-portrait" style={{ ['--race' as string]: race.color, ['--accent' as string]: race.accent }}>
      <div className="portrait-glow" />
      <div className="portrait-layer back" />
      <img className="portrait-layer face" src={publicUrl(art)} alt={`${name} of the ${race.shortName}`} />
      <div className="portrait-layer scan" />
      <div className="portrait-layer pulse" />
      {!hideCaption && (
        <div className="portrait-caption">
          <b>{name}</b>
          <span>{race.shortName}</span>
        </div>
      )}
    </div>
  )
}

export function GnnAnchor({ speaking }: { speaking?: boolean }) {
  return (
    <div className={`leader-portrait gnn-anchor mood-tense ${speaking ? 'speaking' : ''}`} data-testid="gnn-anchor">
      <div className="portrait-glow" />
      <div className="portrait-layer back" />
      <div className="portrait-layer face procedural gnn-face" />
      <div className="portrait-layer scan" />
      <div className="portrait-layer pulse" />
      <div className="portrait-caption">
        <b>GNN</b>
        <span>Newsdroid</span>
      </div>
    </div>
  )
}
