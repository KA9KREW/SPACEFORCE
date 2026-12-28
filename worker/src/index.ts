import type { Env } from './env'
import { MatchRoom } from './matchRoom'
import { Matchmaker } from './matchmaker'

export { MatchRoom, Matchmaker }

/** Archived Blitz worker. Milestone 1 replaced the hybrid sim, so this host only reports health. */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
          'Access-Control-Allow-Methods': 'GET,OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        },
      })
    }
    if (url.pathname === '/api/health') {
      return new Response(JSON.stringify({ ok: true, service: 'spaceforce-pvp', status: 'archived' }), {
        headers: { 'Content-Type': 'application/json' },
      })
    }
    return new Response(JSON.stringify({ error: 'PvP is archived' }), { status: 410, headers: { 'Content-Type': 'application/json' } })
  },
}
