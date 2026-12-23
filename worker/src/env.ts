export type Env = {
  MATCH_ROOM: DurableObjectNamespace
  MATCHMAKER: DurableObjectNamespace
  DB: D1Database
  REPLAYS: R2Bucket
  ALLOWED_ORIGIN: string
}

export type SessionAttach = {
  playerId: string
  handle: string
  role: 'p1' | 'p2' | 'spectator' | 'queue'
  rating: number
  rd: number
  volatility: number
}
