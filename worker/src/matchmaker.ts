import { DurableObject } from 'cloudflare:workers'
import {
  dailySeed,
  defaultRuleset,
  ratingsCompatible,
  utcDayKey,
  type BlitzRuleset,
  type GlickoRating,
} from '../../src/sim'
import type { Env, SessionAttach } from './env'

type QueueEntry = {
  playerId: string
  handle: string
  rating: GlickoRating
  queuedAt: number
}

type Challenge = {
  id: string
  hostId: string
  hostHandle: string
  code: string
  ruleset: BlitzRuleset
  createdAt: number
}

type MakerState = {
  queue: QueueEntry[]
  challenges: Challenge[]
}

export class Matchmaker extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    if (request.headers.get('Upgrade') === 'websocket') {
      const pair = new WebSocketPair()
      const client = pair[0]
      const server = pair[1]
      const attach: SessionAttach = {
        playerId: url.searchParams.get('playerId') ?? crypto.randomUUID(),
        handle: url.searchParams.get('handle') ?? 'Commander',
        role: 'queue',
        rating: Number(url.searchParams.get('rating') ?? 1500),
        rd: Number(url.searchParams.get('rd') ?? 350),
        volatility: Number(url.searchParams.get('vol') ?? 0.06),
      }
      this.ctx.acceptWebSocket(server, ['queue', attach.playerId])
      server.serializeAttachment(attach)
      const state = await this.load()
      server.send(JSON.stringify({ type: 'queueHello', waiting: state.queue.length, challenges: state.challenges, daily: this.dailyInfo() }))
      return new Response(null, { status: 101, webSocket: client })
    }

    if (url.pathname.endsWith('/challenges')) {
      const state = await this.load()
      return Response.json({ challenges: state.challenges, daily: this.dailyInfo() })
    }
    return Response.json({ ok: true, daily: this.dailyInfo() })
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const attach = (ws.deserializeAttachment() ?? {}) as SessionAttach
    const state = await this.load()
    let payload: { type: string; ruleset?: BlitzRuleset; challengeId?: string }
    try {
      payload = JSON.parse(typeof message === 'string' ? message : new TextDecoder().decode(message)) as typeof payload
    } catch {
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid JSON' }))
      return
    }

    if (payload.type === 'enqueue') {
      state.queue = state.queue.filter((q) => q.playerId !== attach.playerId)
      state.queue.push({
        playerId: attach.playerId,
        handle: attach.handle,
        rating: { rating: attach.rating, rd: attach.rd, volatility: attach.volatility },
        queuedAt: Date.now(),
      })
      const match = this.findMatch(state, attach.playerId)
      if (match) {
        const code = await this.openRoom(defaultRuleset('ranked'))
        state.queue = state.queue.filter((q) => q.playerId !== match.a.playerId && q.playerId !== match.b.playerId)
        this.sendTo(match.a.playerId, { type: 'matched', code, slot: 0, opponent: match.b.handle })
        this.sendTo(match.b.playerId, { type: 'matched', code, slot: 1, opponent: match.a.handle })
      } else {
        ws.send(JSON.stringify({ type: 'queued', windowWait: 0, waiting: state.queue.length }))
      }
    }

    if (payload.type === 'cancel') {
      state.queue = state.queue.filter((q) => q.playerId !== attach.playerId)
      ws.send(JSON.stringify({ type: 'cancelled' }))
    }

    if (payload.type === 'challengeCreate') {
      const ruleset = payload.ruleset ?? defaultRuleset('private')
      const code = await this.openRoom(ruleset)
      const challenge: Challenge = {
        id: crypto.randomUUID(),
        hostId: attach.playerId,
        hostHandle: attach.handle,
        code,
        ruleset,
        createdAt: Date.now(),
      }
      state.challenges.unshift(challenge)
      state.challenges = state.challenges.slice(0, 40)
      ws.send(JSON.stringify({ type: 'challengeCreated', challenge }))
      this.broadcast({ type: 'challenges', challenges: state.challenges })
    }

    if (payload.type === 'challengeAccept' && payload.challengeId) {
      const challenge = state.challenges.find((c) => c.id === payload.challengeId)
      if (challenge) {
        state.challenges = state.challenges.filter((c) => c.id !== challenge.id)
        ws.send(JSON.stringify({ type: 'matched', code: challenge.code, slot: 1, opponent: challenge.hostHandle }))
        this.sendTo(challenge.hostId, { type: 'matched', code: challenge.code, slot: 0, opponent: attach.handle })
      }
    }

    await this.save(state)
    await this.ctx.storage.setAlarm(Date.now() + 5000)
  }

  async alarm(): Promise<void> {
    const state = await this.load()
    const now = Date.now()
    for (const entry of state.queue) {
      const match = this.findMatch(state, entry.playerId, now)
      if (!match) continue
      const code = await this.openRoom(defaultRuleset('ranked'))
      state.queue = state.queue.filter((q) => q.playerId !== match.a.playerId && q.playerId !== match.b.playerId)
      this.sendTo(match.a.playerId, { type: 'matched', code, slot: 0, opponent: match.b.handle })
      this.sendTo(match.b.playerId, { type: 'matched', code, slot: 1, opponent: match.a.handle })
      break
    }
    await this.save(state)
    if (state.queue.length > 0) await this.ctx.storage.setAlarm(Date.now() + 5000)
    this.broadcast({ type: 'queueTick', waiting: state.queue.length })
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const attach = ws.deserializeAttachment() as SessionAttach | null
    if (!attach) return
    const state = await this.load()
    state.queue = state.queue.filter((q) => q.playerId !== attach.playerId)
    await this.save(state)
  }

  private findMatch(state: MakerState, playerId: string, now = Date.now()): { a: QueueEntry; b: QueueEntry } | null {
    const self = state.queue.find((q) => q.playerId === playerId)
    if (!self) return null
    for (const other of state.queue) {
      if (other.playerId === self.playerId) continue
      if (ratingsCompatible(self.rating, other.rating, now - self.queuedAt, now - other.queuedAt)) {
        return { a: self, b: other }
      }
    }
    return null
  }

  private async openRoom(ruleset: BlitzRuleset): Promise<string> {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    let code = ''
    for (let i = 0; i < 6; i += 1) code += alphabet[Math.floor(Math.random() * alphabet.length)]
    const stub = this.env.MATCH_ROOM.get(this.env.MATCH_ROOM.idFromName(code))
    await stub.fetch('https://room/init', {
      method: 'POST',
      body: JSON.stringify({ code, ruleset, seed: (Math.random() * 0xffffffff) >>> 0 }),
    })
    return code
  }

  private sendTo(playerId: string, payload: unknown) {
    const text = JSON.stringify(payload)
    for (const ws of this.ctx.getWebSockets()) {
      const attach = ws.deserializeAttachment() as SessionAttach | null
      if (attach?.playerId === playerId) ws.send(text)
    }
  }

  private broadcast(payload: unknown) {
    const text = JSON.stringify(payload)
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(text)
      } catch {
        /* ignore */
      }
    }
  }

  private dailyInfo() {
    const dayKey = utcDayKey()
    return { dayKey, seed: dailySeed(dayKey) }
  }

  private async load(): Promise<MakerState> {
    return (await this.ctx.storage.get<MakerState>('maker')) ?? { queue: [], challenges: [] }
  }

  private async save(state: MakerState) {
    await this.ctx.storage.put('maker', state)
  }
}
