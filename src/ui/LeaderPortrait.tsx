import { RACE_BY_ID, speciesPortrait, type RaceId } from '../data'
import { EventCardPortrait } from './EventCardModal'
import { GNN_ANCHOR_CARD } from './eventCards'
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
    <EventCardPortrait
      src={GNN_ANCHOR_CARD}
      name="GNN"
      role="Anchor"
      alt="GNN Anchor"
      testId="gnn-anchor"
      speaking={speaking}
    />
  )
}
