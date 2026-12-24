import { colonyBiomeUrl, colonySpriteUrl } from './colonyAssets'

type Props = {
  planetName: string
  biome: string
  onSkip: () => void
}

export function ColonyFoundingCutscene({ planetName, biome, onSkip }: Props) {
  return (
    <div className="founding-cutscene">
      <img className="founding-biome" src={colonyBiomeUrl(biome)} alt="" />
      <img className="founding-base" src={colonySpriteUrl('colonyBase')} alt="" />
      <div className="founding-card">
        <div className="assault-kicker">Colony Founded</div>
        <h2>{planetName}</h2>
        <p>The Colony Base is online. Civic lights will grow as population fills the world.</p>
        <button className="btn primary" onClick={onSkip}>Continue</button>
      </div>
    </div>
  )
}
