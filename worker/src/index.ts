import { utcDayKey } from '../../src/sim'
import type { Env } from './env'
import { MatchRoom } from './matchRoom'
import { Matchmaker } from './matchmaker'

export { MatchRoom, Matchmaker }

function corsHeaders(env: Env): HeadersInit {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  }
}

function json(env: Env, data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(env) },
  })
}

async function ensurePlayer(
  env: Env,
  id: string,
  handle: string,
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO players (id, handle, glicko_rating, glicko_rd, glicko_vol, wins, losses, tier)
     VALUES (?, ?, 1500, 350, 0.06, 0, 0, 'Silver')
     ON CONFLICT(id) DO UPDATE SET handle=excluded.handle`,
  )
    .bind(id, handle)
    .run()
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(env) })

    if (url.pathname === '/api/health') return json(env, { ok: true, service: 'spaceforce-pvp' })

    if (url.pathname === '/api/leaderboard') {
      const rows = await env.DB.prepare(
        `SELECT id, handle, glicko_rating, glicko_rd, glicko_vol, wins, losses, tier
         FROM players ORDER BY glicko_rating DESC LIMIT 100`,
      ).all()
      return json(env, { players: rows.results ?? [] })
    }

    if (url.pathname === '/api/balance') {
      const rows = await env.DB.prepare(
        `SELECT winner_faction AS faction, COUNT(*) AS wins FROM matches WHERE winner_faction IS NOT NULL GROUP BY winner_faction`,
      ).all<{ faction: string; wins: number }>()
      const losses = await env.DB.prepare(
        `SELECT loser_faction AS faction, COUNT(*) AS losses FROM matches WHERE loser_faction IS NOT NULL GROUP BY loser_faction`,
      ).all<{ faction: string; losses: number }>()
      const turns = await env.DB.prepare(
        `SELECT winner_faction AS faction, AVG(turn_count) AS avgTurns FROM matches WHERE winner_faction IS NOT NULL GROUP BY winner_faction`,
      ).all<{ faction: string; avgTurns: number }>()
      const factions = new Set<string>()
      for (const row of rows.results ?? []) factions.add(row.faction)
      for (const row of losses.results ?? []) factions.add(row.faction)
      const table = [...factions].map((faction) => {
        const wins = rows.results?.find((r) => r.faction === faction)?.wins ?? 0
        const loss = losses.results?.find((r) => r.faction === faction)?.losses ?? 0
        const avgTurns = turns.results?.find((r) => r.faction === faction)?.avgTurns ?? 0
        const games = wins + loss
        return { faction, wins, losses: loss, games, winRate: games ? wins / games : 0, avgTurns }
      })
      return json(env, { factions: table })
    }

    if (url.pathname === '/api/daily' && request.method === 'GET') {
      const dayKey = url.searchParams.get('day') ?? utcDayKey()
      const rows = await env.DB.prepare(
        `SELECT d.day_key, d.player_id, p.handle, d.score, d.turns, d.faction
         FROM daily_scores d LEFT JOIN players p ON p.id = d.player_id
         WHERE d.day_key = ? ORDER BY d.score DESC LIMIT 100`,
      )
        .bind(dayKey)
        .all()
      return json(env, { dayKey, scores: rows.results ?? [] })
    }

    if (url.pathname === '/api/daily' && request.method === 'POST') {
      const body = (await request.json()) as {
        playerId: string
        handle: string
        score: number
        turns: number
        faction: string
        dayKey?: string
      }
      const dayKey = body.dayKey ?? utcDayKey()
      await ensurePlayer(env, body.playerId, body.handle)
      await env.DB.prepare(
        `INSERT INTO daily_scores (day_key, player_id, score, turns, faction)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(day_key, player_id) DO UPDATE SET
           score = CASE WHEN excluded.score > daily_scores.score THEN excluded.score ELSE daily_scores.score END,
           turns = CASE WHEN excluded.score > daily_scores.score THEN excluded.turns ELSE daily_scores.turns END,
           faction = CASE WHEN excluded.score > daily_scores.score THEN excluded.faction ELSE daily_scores.faction END`,
      )
        .bind(dayKey, body.playerId, body.score, body.turns, body.faction)
        .run()
      return json(env, { ok: true, dayKey })
    }

    if (url.pathname === '/api/player' && request.method === 'POST') {
      const body = (await request.json()) as { id: string; handle: string }
      await ensurePlayer(env, body.id, body.handle)
      const row = await env.DB.prepare('SELECT * FROM players WHERE id = ?').bind(body.id).first()
      return json(env, { player: row })
    }

    if (url.pathname.startsWith('/api/replays/')) {
      const id = decodeURIComponent(url.pathname.slice('/api/replays/'.length))
      const listed = await env.REPLAYS.list({ prefix: 'replays/' })
      const match = listed.objects.find((obj) => obj.key.includes(id))
      const key = match?.key ?? (id.startsWith('replays/') ? id : `replays/${id}.json`)
      const obj = await env.REPLAYS.get(key)
      if (!obj) return json(env, { error: 'Replay not found' }, 404)
      return new Response(obj.body, { headers: { 'Content-Type': 'application/json', ...corsHeaders(env) } })
    }

    if (url.pathname === '/api/challenges') {
      const stub = env.MATCHMAKER.get(env.MATCHMAKER.idFromName('global'))
      const res = await stub.fetch('https://maker/challenges')
      const data = await res.json()
      return json(env, data)
    }

    if (url.pathname === '/ws/queue') {
      const stub = env.MATCHMAKER.get(env.MATCHMAKER.idFromName('global'))
      return stub.fetch(request)
    }

    const roomMatch = url.pathname.match(/^\/ws\/room\/([A-Za-z0-9]+)$/)
    if (roomMatch) {
      const code = roomMatch[1]!.toUpperCase()
      const stub = env.MATCH_ROOM.get(env.MATCH_ROOM.idFromName(code))
      return stub.fetch(request)
    }

    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      const body = (await request.json()) as { ruleset?: unknown }
      const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
      let code = ''
      for (let i = 0; i < 6; i += 1) code += alphabet[Math.floor(Math.random() * alphabet.length)]
      const stub = env.MATCH_ROOM.get(env.MATCH_ROOM.idFromName(code))
      const res = await stub.fetch('https://room/init', { method: 'POST', body: JSON.stringify({ code, ruleset: body.ruleset }) })
      return json(env, await res.json())
    }

    return json(env, { error: 'Not found' }, 404)
  },
}
