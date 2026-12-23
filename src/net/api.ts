import { pvpApiUrl } from './config'

export type LeaderboardRow = {
  id: string
  handle: string
  glicko_rating: number
  glicko_rd: number
  glicko_vol: number
  wins: number
  losses: number
  tier: string
}

export type BalanceRow = {
  faction: string
  wins: number
  losses: number
  games: number
  winRate: number
  avgTurns: number
}

export type DailyRow = {
  day_key: string
  player_id: string
  handle?: string
  score: number
  turns: number
  faction: string
}

async function getJson<T>(path: string): Promise<T | null> {
  const base = pvpApiUrl()
  if (!base) return null
  try {
    const res = await fetch(`${base}${path}`)
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

export async function fetchLeaderboard(): Promise<LeaderboardRow[]> {
  const data = await getJson<{ players: LeaderboardRow[] }>('/api/leaderboard')
  return data?.players ?? []
}

export async function fetchBalance(): Promise<BalanceRow[]> {
  const data = await getJson<{ factions: BalanceRow[] }>('/api/balance')
  return data?.factions ?? []
}

export async function fetchDaily(dayKey?: string): Promise<DailyRow[]> {
  const q = dayKey ? `?day=${encodeURIComponent(dayKey)}` : ''
  const data = await getJson<{ scores: DailyRow[] }>(`/api/daily${q}`)
  return data?.scores ?? []
}

export async function fetchReplay(id: string): Promise<unknown | null> {
  return getJson(`/api/replays/${encodeURIComponent(id)}`)
}

export async function submitDailyScore(body: {
  playerId: string
  handle: string
  score: number
  turns: number
  faction: string
  dayKey: string
}): Promise<void> {
  const base = pvpApiUrl()
  if (!base) return
  try {
    await fetch(`${base}/api/daily`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    /* offline fallback keeps the local ladder */
  }
}

export async function createPrivateRoom(ruleset: unknown): Promise<{ code: string } | null> {
  const base = pvpApiUrl()
  if (!base) return null
  try {
    const res = await fetch(`${base}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ruleset }),
    })
    if (!res.ok) return null
    return (await res.json()) as { code: string }
  } catch {
    return null
  }
}
