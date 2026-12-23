export type MonsterKind = 'guardian' | 'shard' | 'leviathan'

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
    name: 'Ancient Guardian',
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
]

export const MONSTER_BY_ID: Record<MonsterKind, MonsterDef> = Object.fromEntries(
  MONSTERS.map((m) => [m.id, m]),
) as Record<MonsterKind, MonsterDef>

export const GUARDIAN_EMPIRE_ID = 'guardian'
export const MONSTER_EMPIRE_ID = 'monsters'
export const GUARDIAN_COLOR = '#f4c56a'
export const MONSTER_COLOR = '#c084ff'
export const ANCIENT_VAULT_NAME = 'Aether Vault'
