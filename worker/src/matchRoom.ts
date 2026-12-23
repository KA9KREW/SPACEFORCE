import { DurableObject } from 'cloudflare:workers'
import {
  applyCommandList,
  applyDraftAction,
  BLITZ_P1,
  BLITZ_P2,
  blitzResult,
  createReplayShell,
  defaultRuleset,
  emptyDraft,
  generateBlitzGalaxy,
  isReplayCommand,
  rankTier,
  resolveBlitzTurn,
  serializeReplay,
  updateMatchRatings,
  type BlitzDraft,
  type BlitzReplay,
  type BlitzRuleset,
  type Command,
  type DraftAction,
  type GameState,
  type GlickoRating,
} from '../../src/sim'
import type { FactionId } from '../../src/data'
import type { Env, SessionAttach } from './env'

type Seat = {
  playerId: string
  handle: string
  rating: GlickoRating
}

type RoomRecord = {
  code: string
  ruleset: BlitzRuleset
  seed: number
  draft: BlitzDraft
  seats: [Seat | null, Seat | null]
  game: GameState | null
  pending: { p1: Command[]; p2: Command[] }
  locked: [boolean, boolean]
  deadline: number | null
  replay: BlitzReplay | null
  phase: 'lobby' | 'draft' | 'play' | 'done'
  winnerId: string | null
}

function roomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < 6; i += 1) out += alphabet[Math.floor(Math.random() * alphabet.length)]
  return out
}

export class MatchRoom extends DurableObject<Env> {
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
      const role = (url.searchParams.get('role') ?? 'spectator') as SessionAttach['role']
      const attach: SessionAttach = {
        playerId: url.searchParams.get('playerId') ?? crypto.randomUUID(),
        handle: url.searchParams.get('handle') ?? 'Spectator',
        role: role === 'p1' || role === 'p2' || role === 'queue' ? role : 'spectator',
        rating: Number(url.searchParams.get('rating') ?? 1500),
        rd: Number(url.searchParams.get('rd') ?? 350),
        volatility: Number(url.searchParams.get('vol') ?? 0.06),
      }
      this.ctx.acceptWebSocket(server, [attach.role, attach.playerId])
      server.serializeAttachment(attach)
      const room = await this.load()
      if (attach.role === 'p1' || attach.role === 'p2') this.sit(room, attach)
      await this.save(room)
      server.send(JSON.stringify({ type: 'hello', room: this.publicRoom(room), you: attach }))
      this.broadcast({ type: 'state', room: this.publicRoom(room) })
      return new Response(null, { status: 101, webSocket: client })
    }

    if (url.pathname.endsWith('/init') && request.method === 'POST') {
      const body = (await request.json()) as { code?: string; ruleset?: BlitzRuleset; seed?: number }
      const room = this.fresh(body.code ?? roomCode(), body.ruleset ?? defaultRuleset('private'), body.seed)
      await this.save(room)
      return Response.json({ code: room.code, seed: room.seed })
    }

    const room = await this.load()
    return Response.json(this.publicRoom(room))
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const attach = (ws.deserializeAttachment() ?? {}) as SessionAttach
    const room = await this.load()
    let payload: { type: string; action?: DraftAction; commands?: Command[]; ruleset?: BlitzRuleset }
    try {
      payload = JSON.parse(typeof message === 'string' ? message : new TextDecoder().decode(message)) as typeof payload
    } catch {
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid JSON' }))
      return
    }

    if (payload.type === 'draft' && payload.action && room.phase === 'draft') {
      const slot = this.slotOf(room, attach.playerId)
      if (slot === null || payload.action.slot !== slot) return
      room.draft = applyDraftAction(room.draft, payload.action)
      if (room.draft.complete) this.beginPlay(room)
    }

    if (payload.type === 'commands' && payload.commands && room.phase === 'play' && room.game) {
      const slot = this.slotOf(room, attach.playerId)
      if (slot === null) return
      const filtered = payload.commands.filter(isReplayCommand)
      if (slot === 0) room.pending.p1 = filtered
      else room.pending.p2 = filtered
    }

    if (payload.type === 'lock' && room.phase === 'play') {
      const slot = this.slotOf(room, attach.playerId)
      if (slot === null) return
      room.locked[slot] = true
      if (room.locked[0] && room.locked[1]) await this.advance(room)
    }

    if (payload.type === 'configure' && payload.ruleset && room.phase === 'lobby') {
      room.ruleset = payload.ruleset
    }

    await this.save(room)
    this.broadcast({ type: 'state', room: this.publicRoom(room) })
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const attach = ws.deserializeAttachment() as SessionAttach | null
    this.broadcast({ type: 'leave', playerId: attach?.playerId ?? null })
  }

  async alarm(): Promise<void> {
    const room = await this.load()
    if (room.phase === 'play' && room.deadline && Date.now() >= room.deadline) {
      room.locked = [true, true]
      await this.advance(room)
      await this.save(room)
      this.broadcast({ type: 'state', room: this.publicRoom(room) })
    }
  }

  private fresh(code: string, ruleset: BlitzRuleset, seed?: number): RoomRecord {
    return {
      code,
      ruleset,
      seed: seed ?? ((Math.random() * 0xffffffff) >>> 0),
      draft: emptyDraft(),
      seats: [null, null],
      game: null,
      pending: { p1: [], p2: [] },
      locked: [false, false],
      deadline: null,
      replay: null,
      phase: 'lobby',
      winnerId: null,
    }
  }

  private async load(): Promise<RoomRecord> {
    const stored = await this.ctx.storage.get<RoomRecord>('room')
    return stored ?? this.fresh(roomCode(), defaultRuleset('private'))
  }

  private async save(room: RoomRecord): Promise<void> {
    await this.ctx.storage.put('room', room)
  }

  private sit(room: RoomRecord, attach: SessionAttach) {
    const seat: Seat = {
      playerId: attach.playerId,
      handle: attach.handle,
      rating: { rating: attach.rating, rd: attach.rd, volatility: attach.volatility },
    }
    if (attach.role === 'p1' || (!room.seats[0] && attach.role !== 'p2')) room.seats[0] = seat
    else if (!room.seats[1] || room.seats[1].playerId === attach.playerId) room.seats[1] = seat
    if (room.seats[0] && room.seats[1] && room.phase === 'lobby') room.phase = 'draft'
  }

  private slotOf(room: RoomRecord, playerId: string): 0 | 1 | null {
    if (room.seats[0]?.playerId === playerId) return 0
    if (room.seats[1]?.playerId === playerId) return 1
    return null
  }

  private beginPlay(room: RoomRecord) {
    const p1 = (room.draft.picks[0] ?? 'terran') as FactionId
    const p2 = (room.draft.picks[1] ?? 'varkhul') as FactionId
    room.game = generateBlitzGalaxy(room.seed, p1, p2)
    room.phase = 'play'
    room.replay = createReplayShell(
      room.seed,
      room.ruleset,
      [
        {
          id: room.seats[0]?.playerId ?? 'p1',
          handle: room.seats[0]?.handle ?? 'Player 1',
          factionId: p1,
          slot: 0,
        },
        {
          id: room.seats[1]?.playerId ?? 'p2',
          handle: room.seats[1]?.handle ?? 'Player 2',
          factionId: p2,
          slot: 1,
        },
      ],
      room.draft,
    )
    this.armTimer(room)
  }

  private armTimer(room: RoomRecord) {
    room.locked = [false, false]
    room.pending = { p1: [], p2: [] }
    room.deadline = Date.now() + room.ruleset.turnTimer * 1000
    void this.ctx.storage.setAlarm(room.deadline)
  }

  private async advance(room: RoomRecord) {
    if (!room.game || !room.replay) return
    room.game = applyCommandList(room.game, BLITZ_P1, room.pending.p1)
    room.game = applyCommandList(room.game, BLITZ_P2, room.pending.p2)
    room.replay.turnActions.push({ turn: room.game.turn, p1: room.pending.p1, p2: room.pending.p2 })
    room.game = resolveBlitzTurn(room.game, room.ruleset)
    const result = blitzResult(room.game, room.ruleset)
    if (result) {
      room.phase = 'done'
      room.winnerId = result.winnerEmpireId
      room.deadline = null
      await this.finish(room, result.victoryType, result.scores[0].total, result.scores[1].total)
    } else {
      this.armTimer(room)
    }
  }

  private async finish(room: RoomRecord, victoryType: string, score1: number, score2: number) {
    if (!room.replay || !room.game) return
    const key = `replays/${room.replay.id}-${room.code}.json`
    await this.env.REPLAYS.put(key, serializeReplay(room.replay), {
      httpMetadata: { contentType: 'application/json' },
    })
    const winnerSlot = room.winnerId === BLITZ_P2 ? 1 : 0
    const loserSlot = winnerSlot === 0 ? 1 : 0
    const winner = room.seats[winnerSlot]
    const loser = room.seats[loserSlot]
    const draw = !room.winnerId
    if (winner && loser && room.ruleset.mode === 'ranked') {
      const next = updateMatchRatings(winner.rating, loser.rating, draw)
      await this.writePlayer(winner, next.winner, !draw, draw)
      await this.writePlayer(loser, next.loser, false, draw)
    }
    await this.env.DB.prepare(
      `INSERT INTO matches (id, mode, seed, winner_id, winner_faction, loser_faction, victory_type, turn_count, replay_key, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        room.replay.id + '-' + room.code,
        room.ruleset.mode,
        room.seed,
        winner?.playerId ?? null,
        room.replay.players[winnerSlot].factionId,
        room.replay.players[loserSlot].factionId,
        victoryType,
        room.game.turn,
        key,
        new Date().toISOString(),
      )
      .run()
    void score1
    void score2
  }

  private async writePlayer(seat: Seat, rating: GlickoRating, won: boolean, draw: boolean) {
    const existing = await this.env.DB.prepare('SELECT wins, losses FROM players WHERE id = ?').bind(seat.playerId).first<{
      wins: number
      losses: number
    }>()
    const wins = (existing?.wins ?? 0) + (won && !draw ? 1 : 0)
    const losses = (existing?.losses ?? 0) + (!won && !draw ? 1 : 0)
    await this.env.DB.prepare(
      `INSERT INTO players (id, handle, glicko_rating, glicko_rd, glicko_vol, wins, losses, tier)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET handle=excluded.handle, glicko_rating=excluded.glicko_rating, glicko_rd=excluded.glicko_rd,
         glicko_vol=excluded.glicko_vol, wins=excluded.wins, losses=excluded.losses, tier=excluded.tier`,
    )
      .bind(seat.playerId, seat.handle, rating.rating, rating.rd, rating.volatility, wins, losses, rankTier(rating.rating))
      .run()
  }

  private publicRoom(room: RoomRecord) {
    return {
      code: room.code,
      ruleset: room.ruleset,
      seed: room.seed,
      draft: room.draft,
      seats: room.seats.map((s) => (s ? { playerId: s.playerId, handle: s.handle, rating: s.rating.rating } : null)),
      game: room.game,
      locked: room.locked,
      deadline: room.deadline,
      phase: room.phase,
      winnerId: room.winnerId,
      replayId: room.replay?.id ?? null,
    }
  }

  private broadcast(payload: unknown) {
    const text = JSON.stringify(payload)
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(text)
      } catch {
        /* socket gone */
      }
    }
  }
}
