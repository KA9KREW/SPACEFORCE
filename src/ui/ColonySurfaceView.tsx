import { useMemo, useState } from 'react'
import { BUILDING_BY_ID, orbitalStationTier, type BuildingId } from '../data'
import { colonyBiomeUrl, colonySpriteUrl } from './colonyAssets'

type SpriteSlot = {
  id: string
  buildingId: BuildingId | 'colonyBase'
  x: number
  y: number
  scale: number
  label: string
}

const ZONES: { buildingId: BuildingId | 'colonyBase'; x: number; y: number; scale: number }[] = [
  { buildingId: 'starbase', x: 78, y: 14, scale: 0.72 },
  { buildingId: 'shipyard', x: 22, y: 16, scale: 0.7 },
  { buildingId: 'planetaryShield', x: 50, y: 28, scale: 0.78 },
  { buildingId: 'gravityGenerator', x: 18, y: 34, scale: 0.62 },
  { buildingId: 'supercomputer', x: 34, y: 32, scale: 0.64 },
  { buildingId: 'lab', x: 66, y: 33, scale: 0.62 },
  { buildingId: 'missile', x: 82, y: 36, scale: 0.6 },
  { buildingId: 'marineBarracks', x: 12, y: 46, scale: 0.66 },
  { buildingId: 'hydroponic', x: 28, y: 52, scale: 0.64 },
  { buildingId: 'factory', x: 46, y: 54, scale: 0.68 },
  { buildingId: 'robotic', x: 62, y: 53, scale: 0.68 },
  { buildingId: 'pollutionProcessor', x: 78, y: 52, scale: 0.62 },
  { buildingId: 'colonyBase', x: 50, y: 72, scale: 0.92 },
  { buildingId: 'spaceport', x: 28, y: 74, scale: 0.74 },
  { buildingId: 'cloningCenter', x: 70, y: 74, scale: 0.72 },
  { buildingId: 'holoSimulator', x: 86, y: 70, scale: 0.66 },
]

type Props = {
  biome: string
  buildings: string[]
  pop: number
  interactive?: boolean
}

export function ColonySurfaceView({ biome, buildings, pop, interactive = true }: Props) {
  const [hover, setHover] = useState<string | null>(null)
  const slots = useMemo(() => {
    const next: SpriteSlot[] = []
    next.push({
      id: 'colonyBase',
      buildingId: 'colonyBase',
      x: 50,
      y: 72,
      scale: 0.92,
      label: 'Colony Base',
    })
    for (const zone of ZONES) {
      if (zone.buildingId === 'colonyBase') continue
      if (zone.buildingId === 'starbase') {
        const station = orbitalStationTier(buildings)
        if (!station) continue
        next.push({
          id: `${station}-0`,
          buildingId: station,
          x: zone.x,
          y: zone.y,
          scale: station === 'starFortress' ? 0.92 : station === 'battlestation' ? 0.82 : zone.scale,
          label: BUILDING_BY_ID[station]?.name ?? station,
        })
        continue
      }
      const have = buildings.filter((b) => b === zone.buildingId).length
      if (have <= 0) continue
      const copies = zone.buildingId === 'factory' || zone.buildingId === 'missile' || zone.buildingId === 'lab' || zone.buildingId === 'hydroponic' || zone.buildingId === 'robotic' ? have : 1
      for (let i = 0; i < copies; i += 1) {
        next.push({
          id: `${zone.buildingId}-${i}`,
          buildingId: zone.buildingId,
          x: zone.x + i * 6,
          y: zone.y + i * 2,
          scale: zone.scale,
          label: BUILDING_BY_ID[zone.buildingId]?.name ?? zone.buildingId,
        })
      }
    }
    return next.sort((a, b) => a.y - b.y)
  }, [buildings])

  const lights = Math.max(2, Math.min(18, Math.round(pop * 1.4)))
  const shield = buildings.includes('planetaryShield')

  return (
    <div className="colony-surface-view" role="img" aria-label="Colony surface">
      <img className="colony-surface-biome" src={colonyBiomeUrl(biome)} alt="" />
      <div className="colony-surface-vignette" />
      {shield ? <div className="colony-shield-dome" /> : null}
      <div className="colony-civic-lights" aria-hidden="true">
        {Array.from({ length: lights }).map((_, i) => (
          <i
            key={`light-${i}`}
            style={{
              left: `${38 + (i % 7) * 4.2}%`,
              top: `${64 + Math.floor(i / 7) * 5 + (i % 3)}%`,
              opacity: 0.35 + Math.min(0.55, pop / 16),
            }}
          />
        ))}
      </div>
      {slots.map((slot) => (
        <button
          key={slot.id}
          type="button"
          className="colony-sprite"
          style={{
            left: `${slot.x}%`,
            top: `${slot.y}%`,
            width: `${18 * slot.scale}%`,
            zIndex: Math.round(slot.y * 10),
          }}
          title={slot.label}
          onMouseEnter={() => interactive && setHover(slot.label)}
          onMouseLeave={() => setHover(null)}
          onFocus={() => interactive && setHover(slot.label)}
          onBlur={() => setHover(null)}
        >
          <img src={colonySpriteUrl(slot.buildingId)} alt={slot.label} />
        </button>
      ))}
      {hover ? <div className="colony-sprite-tip">{hover}</div> : null}
    </div>
  )
}
