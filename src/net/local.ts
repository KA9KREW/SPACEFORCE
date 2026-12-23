import {
  LOCAL_DAILY_KEY,
  LOCAL_REPLAY_KEY,
  dailySeed,
  parseReplay,
  serializeReplay,
  utcDayKey,
  type BlitzReplay,
} from '../sim'
import demoBlitzReplay from '../data/demoBlitzReplay.json'

export type LocalDailyScore = {
  dayKey: string
  playerId: string
  handle: string
  score: number
  turns: number
  faction: string
}

export function loadLocalReplays(): BlitzReplay[] {
  const raw = localStorage.getItem(LOCAL_REPLAY_KEY)
  const demo = parseReplay(JSON.stringify(demoBlitzReplay))
  if (!raw) return [demo]
  try {
    const list = JSON.parse(raw) as BlitzReplay[]
    return [demo, ...list.filter((r) => r.id !== demo.id)]
  } catch {
    return [demo]
  }
}

export function saveLocalReplay(replay: BlitzReplay) {
  const existing = loadLocalReplays().filter((r) => r.id !== replay.id && r.id !== 'rpl-b1172-replay')
  existing.unshift(replay)
  localStorage.setItem(LOCAL_REPLAY_KEY, JSON.stringify(existing.slice(0, 20).map((r) => JSON.parse(serializeReplay(r)))))
}

export function loadLocalDaily(): LocalDailyScore[] {
  const raw = localStorage.getItem(LOCAL_DAILY_KEY)
  if (!raw) return []
  try {
    return JSON.parse(raw) as LocalDailyScore[]
  } catch {
    return []
  }
}

export function saveLocalDaily(entry: LocalDailyScore) {
  const list = loadLocalDaily().filter((row) => !(row.dayKey === entry.dayKey && row.playerId === entry.playerId && row.score >= entry.score))
  const prev = loadLocalDaily().find((row) => row.dayKey === entry.dayKey && row.playerId === entry.playerId)
  if (prev && prev.score >= entry.score) return
  list.push(entry)
  localStorage.setItem(LOCAL_DAILY_KEY, JSON.stringify(list))
}

export function todayDaily() {
  const dayKey = utcDayKey()
  return { dayKey, seed: dailySeed(dayKey) }
}

export function demoReplay(): BlitzReplay {
  return parseReplay(JSON.stringify(demoBlitzReplay))
}
