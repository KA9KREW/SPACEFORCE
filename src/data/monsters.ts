export type MonsterKind = 'guardian' | 'shard' | 'leviathan' | 'dragon' | 'eel' | 'amoeba' | 'crystal'

export type MonsterDef = {
  id: MonsterKind
  name: string
  color: string
  hp: number
  shields: number
  damage: number
  range: number
  move: number
  desc: string
}

export const MONSTERS: MonsterDef[] = [
  {
    id: 'guardian',
    name: 'Orion Guardian',
    color: '#f4c56a',
    hp: 128,
    shields: 36,
    damage: 16,
    range: 12,
    move: 5,
    desc: 'Vault warden of gold lattice and a burning core. Defeat it to claim the Ancient Vault.',
  },
  {
    id: 'shard',
    name: 'Crystalline Shard',
    color: '#7ef0ff',
    hp: 54,
    shields: 18,
    damage: 11,
    range: 8,
    move: 8,
    desc: 'A living prism swarm that knifes toward colonies in hard vacuum.',
  },
  {
    id: 'crystal',
    name: 'Space Crystal',
    color: '#7ef0ff',
    hp: 58,
    shields: 20,
    damage: 11,
    range: 8,
    move: 8,
    desc: 'A living prism swarm that knifes toward colonies in hard vacuum.',
  },
  {
    id: 'leviathan',
    name: 'Void Leviathan',
    color: '#c084ff',
    hp: 86,
    shields: 22,
    damage: 14,
    range: 11,
    move: 5,
    desc: 'A deep-space hunter of plated hide and luminous tentacles.',
  },
  {
    id: 'dragon',
    name: 'Space Dragon',
    color: '#ff8a4d',
    hp: 92,
    shields: 24,
    damage: 15,
    range: 11,
    move: 5,
    desc: 'A winged hunter whose plasma breath lights the dark between stars.',
  },
  {
    id: 'eel',
    name: 'Space Eel',
    color: '#5ad0ff',
    hp: 72,
    shields: 16,
    damage: 13,
    range: 10,
    move: 7,
    desc: 'A serpentine vacuum predator that coils through fleet formations.',
  },
  {
    id: 'amoeba',
    name: 'Space Amoeba',
    color: '#5dff8a',
    hp: 110,
    shields: 28,
    damage: 12,
    range: 9,
    move: 4,
    desc: 'A drifting protoplasm giant that swallows escorts whole.',
  },
]

export const MONSTER_BY_ID: Record<MonsterKind, MonsterDef> = Object.fromEntries(
  MONSTERS.map((m) => [m.id, m]),
) as Record<MonsterKind, MonsterDef>

export const GUARDIAN_EMPIRE_ID = 'guardian'
export const MONSTER_EMPIRE_ID = 'monsters'
export const GUARDIAN_COLOR = '#f4c56a'
export const MONSTER_COLOR = '#c084ff'
export const ANCIENT_VAULT_NAME = 'Aether Vault'

export function isMonsterKind(kind: string | undefined): kind is MonsterKind {
  return Boolean(kind && kind in MONSTER_BY_ID)
}
