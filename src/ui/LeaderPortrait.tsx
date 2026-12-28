import { RACE_BY_ID, type RaceId } from '../data'
import { publicUrl } from './publicUrl'

const SPECIES_ART: Partial<Record<RaceId, string>> = {
  aetheri: 'assets/portraits/species/aetheri.webp',
  terran: 'assets/portraits/species/terran.webp',
  ferrum: 'assets/portraits/species/ferrum.webp',
  kithari: 'assets/portraits/species/kith.webp',
  lumen: 'assets/portraits/species/lumen.webp',
  varkhul: 'assets/portraits/species/varkhul.webp',
}

export function moodFromRelations(relations: number): 'friendly' | 'tense' | 'hostile' {
  if (relations >= 19) return 'friendly'
  if (relations >= -18) return 'tense'
  return 'hostile'
}

export function LeaderPortrait({
  raceId,
  name,
  relations,
  speaking,
}: {
  raceId: RaceId
  name: string
  relations: number
  speaking?: boolean
}) {
  const race = RACE_BY_ID[raceId]
  const mood = moodFromRelations(relations)
  const art = SPECIES_ART[raceId]
  return (
    <div className={`leader-portrait mood-${mood} ${speaking ? 'speaking' : ''}`} data-testid="leader-portrait" style={{ ['--race' as string]: race.color, ['--accent' as string]: race.accent }}>
      <div className="portrait-glow" />
      <div className="portrait-layer back" />
      {art ? <img className="portrait-layer face" src={publicUrl(art)} alt="" /> : <div className="portrait-layer face procedural" />}
      <div className="portrait-layer scan" />
      <div className="portrait-layer pulse" />
      <div className="portrait-caption">
        <b>{name}</b>
        <span>{race.shortName}</span>
      </div>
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
