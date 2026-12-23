import { pvpWsUrl } from './config'
import type { LocalIdentity } from './identity'

export type QueueHandlers = {
  onMatched: (code: string, slot: 0 | 1, opponent: string) => void
  onQueued?: (waiting: number) => void
  onChallenges?: (challenges: unknown[]) => void
  onError?: (message: string) => void
}

export function connectQueue(identity: LocalIdentity, handlers: QueueHandlers): WebSocket | null {
  const url = pvpWsUrl(
    `/ws/queue?playerId=${encodeURIComponent(identity.id)}&handle=${encodeURIComponent(identity.handle)}&rating=${identity.rating.rating}&rd=${identity.rating.rd}&vol=${identity.rating.volatility}`,
  )
  if (!url) return null
  const ws = new WebSocket(url)
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(String(ev.data)) as {
      type: string
      code?: string
      slot?: 0 | 1
      opponent?: string
      waiting?: number
      challenges?: unknown[]
      message?: string
    }
    if (msg.type === 'matched' && msg.code) handlers.onMatched(msg.code, msg.slot ?? 0, msg.opponent ?? 'Rival')
    if (msg.type === 'queued' || msg.type === 'queueTick') handlers.onQueued?.(msg.waiting ?? 0)
    if (msg.type === 'challenges' || msg.type === 'queueHello') handlers.onChallenges?.(msg.challenges ?? [])
    if (msg.type === 'error') handlers.onError?.(msg.message ?? 'Queue error')
  })
  const ping = window.setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) ws.send('ping')
  }, 25000)
  ws.addEventListener('close', () => window.clearInterval(ping))
  return ws
}

export function connectRoom(
  code: string,
  identity: LocalIdentity,
  role: 'p1' | 'p2' | 'spectator',
  onState: (room: unknown) => void,
): WebSocket | null {
  const slot = role === 'p1' ? 'p1' : role === 'p2' ? 'p2' : 'spectator'
  const url = pvpWsUrl(
    `/ws/room/${encodeURIComponent(code)}?role=${slot}&playerId=${encodeURIComponent(identity.id)}&handle=${encodeURIComponent(identity.handle)}&rating=${identity.rating.rating}&rd=${identity.rating.rd}&vol=${identity.rating.volatility}`,
  )
  if (!url) return null
  const ws = new WebSocket(url)
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(String(ev.data)) as { type: string; room?: unknown }
    if ((msg.type === 'state' || msg.type === 'hello') && msg.room) onState(msg.room)
  })
  const ping = window.setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) ws.send('ping')
  }, 25000)
  ws.addEventListener('close', () => window.clearInterval(ping))
  return ws
}
