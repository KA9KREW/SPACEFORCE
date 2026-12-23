import type { HullId } from './hulls'

export type MonsterId = 'guardian' | 'shard' | 'leviathan'

export type MonsterDef = {
  id: MonsterId
  hullId: HullId
  name: string
  empireId: string
  hp: number
  shields: number
  damage: number
  range: number
  move: number
  color: string
  desc: string
}

export const ANCIENT_EMPIRE_ID = 'emp-ancient'
export const MONSTER_EMPIRE_ID = 'emp-monsters'
export const ANCIENT_COLOR = '#f4e2a0'
export const MONSTER_COLOR = '#d46bff'
export const VAULT_STAR_NAME = 'Reliquary'
export const VAULT_WORLD_NAME = 'Aether Vault'

export const MONSTERS: MonsterDef[] = [
  {
    id: 'guardian',
    hullId: 'guardian',
    name: 'Ancient Guardian',
    empireId: ANCIENT_EMPIRE_ID,
    hp: 96,
    shields: 28,
    damage: 14,
    range: 4,
    move: 2,
    color: ANCIENT_COLOR,
    desc: 'Relic sentinel coiled around the vault core.',
  },
  {
    id: 'shard',
    hullId: 'shard',
    name: 'Crystalline Shard',
    empireId: MONSTER_EMPIRE_ID,
    hp: 54,
    shields: 12,
    damage: 11,
    range: 3,
    move: 3,
    color: '#7ef0ff',
    desc: 'A hunting lattice of living crystal.',
  },
  {
    id: 'leviathan',
    hullId: 'leviathan',
    name: 'Void Leviathan',
    empireId: MONSTER_EMPIRE_ID,
    hp: 78,
    shields: 16,
    damage: 13,
    range: 3,
    move: 2,
    color: MONSTER_COLOR,
    desc: 'A void-born predator with luminous tentacles.',
  },
]

export const MONSTER_BY_ID: Record<MonsterId, MonsterDef> = Object.fromEntries(
  MONSTERS.map((m) => [m.id, m]),
) as Record<MonsterId, MonsterDef>

export const MONSTER_BY_HULL: Partial<Record<HullId, MonsterDef>> = Object.fromEntries(
  MONSTERS.map((m) => [m.hullId, m]),
)
