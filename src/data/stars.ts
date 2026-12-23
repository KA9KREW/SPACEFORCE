export const STAR_NAMES: string[] = [
  'Helion', 'Vespera', 'Cinder Reach', 'Nadir', 'Kaelus', 'Orryx', 'Pellucid', 'Thorne',
  'Ilyra', 'Brighthollow', 'Sable Drift', 'Quorin', 'Marrowind', 'Ecliptis', 'Juno Vale',
  'Redharbor', 'Ashen Gate', 'Lumenfall', 'Kestrel', 'Voss', 'Nacre', 'Hallowmere',
  'Pyre', 'Solenne', 'Driftglass', 'Umbra', 'Caelith', 'Rookspur', 'Amberwell',
  'Nyxara', 'Faraday', 'Glimmerdeep', 'Orrin', 'Serein', 'Blackwake', 'Talos',
  'Mirava', 'Coldhearth', 'Zephyrion', 'Iridia', 'Wraithmoor', 'Prax', 'Auralis',
  'Duskwell', 'Highcairn', 'Vanta', 'Larkspur', 'Emberlyn', 'Nocturne', 'Halcyra',
]

export const SPECTRAL_CLASSES = ['O', 'B', 'A', 'F', 'G', 'K', 'M'] as const
export type SpectralClass = (typeof SPECTRAL_CLASSES)[number]

export const SPECTRAL_COLOR: Record<SpectralClass, string> = {
  O: '#9bbcff',
  B: '#a8c7ff',
  A: '#e8f0ff',
  F: '#fff4d2',
  G: '#ffe08a',
  K: '#ffb15a',
  M: '#ff6a4a',
}

export const SPECTRAL_WEIGHT: Record<SpectralClass, number> = {
  O: 0.03,
  B: 0.07,
  A: 0.1,
  F: 0.15,
  G: 0.2,
  K: 0.22,
  M: 0.23,
}
