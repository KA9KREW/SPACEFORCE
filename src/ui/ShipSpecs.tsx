import type { ShipInspect } from './shipReadout'

export function ShipSpecs({ spec }: { spec: ShipInspect }) {
  return (
    <div className="ship-specs" data-testid="ship-specs">
      <b>{spec.name}</b>
      <div className="ship-spec-grid">
        <span>Hull</span><em>{spec.hullName}</em>
        <span>Fleet</span><em>{spec.fleetCount}</em>
        <span>Hits</span><em>{spec.hp}</em>
        <span>Shield</span><em>{spec.shield > 0 ? `Class ${spec.shield}` : 'None'}</em>
        <span>Beam Def</span><em>{spec.beamDef}</em>
        <span>Missile Def</span><em>{spec.missileDef}</em>
        <span>Warp</span><em>{spec.warp}</em>
        <span>Combat</span><em>{spec.speed}</em>
      </div>
      <p className="ship-spec-list"><span>Weapons</span> {spec.weapons.length ? spec.weapons.join(' · ') : 'None'}</p>
      <p className="ship-spec-list"><span>Specials</span> {spec.specials.length ? spec.specials.join(' · ') : 'None'}</p>
    </div>
  )
}
