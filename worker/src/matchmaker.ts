import { DurableObject } from 'cloudflare:workers'
import type { Env } from './env'

/** Stub retained so the archived worker bindings still resolve. No sim imports. */
export class Matchmaker extends DurableObject<Env> {
  async fetch(): Promise<Response> {
    return new Response(JSON.stringify({ error: 'PvP is archived' }), { status: 410 })
  }
}
