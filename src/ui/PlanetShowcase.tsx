import { ENVIRONMENT_DEFS, SPECIAL_LABEL, type EnvironmentId, type SpecialId } from '../data'
import { PlanetPreview } from './PlanetPreview'
import { starSeed } from './starSeed'

export type PlanetShowcaseReadout = {
  environment: EnvironmentId
  special: SpecialId
  maxPop: number
  fertile?: boolean
  shield?: number | null
  bases?: number | null
  ownerLabel?: string | null
}

export function PlanetShowcase({
  starId,
  colonized,
  shielded,
  readout,
  onOpen,
}: {
  starId: string
  colonized: boolean
  shielded: boolean
  readout: PlanetShowcaseReadout
  onOpen?: () => void
}) {
  const env = ENVIRONMENT_DEFS[readout.environment]
  const minerals = SPECIAL_LABEL[readout.special] || 'Average'
  return (
    <button
      type="button"
      className="planet-showcase"
      data-testid="planet-showcase"
      onClick={onOpen}
      aria-label="Open Planet View"
    >
      <PlanetPreview
        biome={readout.environment}
        colonized={colonized}
        shielded={shielded}
        seed={starSeed(starId)}
        variant="showcase"
      />
      <div className="planet-showcase-readout">
        <b>{env.name}{readout.fertile ? ' · Fertile' : ''}</b>
        <span>{minerals} minerals</span>
        <span>Max pop {readout.maxPop}</span>
        {readout.ownerLabel ? <span>{readout.ownerLabel}</span> : null}
        {readout.shield != null ? <span>Shield {readout.shield > 0 ? `Class ${readout.shield}` : 'none'}</span> : null}
        {readout.bases != null ? <span>Bases {readout.bases}</span> : null}
      </div>
    </button>
  )
}
