import { compressToUTF16, decompressFromUTF16 } from 'lz-string'
import { GALAXY_SIZES, RACE_BY_ID } from '../data'
import { deserializeGame, playerEmpire, SAVE_KEY, serializeGame, type GameState } from '../sim'

export const LEGACY_SAVE_KEY = SAVE_KEY
export const MIGRATION_DONE_KEY = 'spaceforce-save-migrated-v3'
export const SAVE_INDEX_KEY = 'spaceforce-save-index'
export const AUTOSAVE_KEY = 'spaceforce-save-auto'
export const MANUAL_SLOT_COUNT = 6
export const SAVE_NAME_MAX = 24
export const COMPRESS_PREFIX = 'SFZ1:'
export const QUOTA_SAVE_MESSAGE = 'Could not save. Browser storage is full. Delete a slot and try again.'
export const SAVE_FAILED_MESSAGE = 'Could not save this game. Try again.'
export const LOAD_FAILED_MESSAGE = 'Could not load that save.'

export type ManualSlotId = 1 | 2 | 3 | 4 | 5 | 6
export type SaveSlotId = 'auto' | ManualSlotId

export type SaveSlotMeta = {
  name: string
  turn: number
  year: number
  playerRace: string
  galaxySize: string
  savedAt: string
}

export type SaveIndex = {
  version: 1
  slots: Partial<Record<string, SaveSlotMeta>>
}

export type SlotListing = {
  id: SaveSlotId
  key: string
  empty: boolean
  meta: SaveSlotMeta | null
}

export type SaveResult = { ok: true } | { ok: false; message: string }

export type SaveStorage = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export const MANUAL_SLOT_IDS: ManualSlotId[] = [1, 2, 3, 4, 5, 6]
export const LOAD_SLOT_IDS: SaveSlotId[] = ['auto', ...MANUAL_SLOT_IDS]

export function slotStorageKey(id: SaveSlotId): string {
  return id === 'auto' ? AUTOSAVE_KEY : `spaceforce-save-slot-${id}`
}

export function slotIndexId(id: SaveSlotId): string {
  return id === 'auto' ? 'auto' : String(id)
}

export function browserStorage(): SaveStorage {
  return {
    getItem(key) {
      try {
        return localStorage.getItem(key)
      } catch {
        return null
      }
    },
    setItem(key, value) {
      localStorage.setItem(key, value)
    },
    removeItem(key) {
      try {
        localStorage.removeItem(key)
      } catch {
        // Ignore storage access failures on delete.
      }
    },
  }
}

export function createMemoryStorage(initial: Record<string, string> = {}): SaveStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem(key) {
      return data.has(key) ? data.get(key)! : null
    },
    setItem(key, value) {
      data.set(key, value)
    },
    removeItem(key) {
      data.delete(key)
    },
  }
}

export function isQuotaError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const item = error as { name?: string; code?: number; message?: string }
  return (
    item.name === 'QuotaExceededError' ||
    item.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    item.code === 22 ||
    item.code === 1014 ||
    /quota/i.test(item.message ?? '')
  )
}

export function sanitizeSaveName(raw: string | undefined | null, fallback: string): string {
  const trimmed = (raw ?? '').replace(/\s+/g, ' ').trim()
  if (!trimmed) return fallback.slice(0, SAVE_NAME_MAX)
  return trimmed.slice(0, SAVE_NAME_MAX)
}

export function defaultSaveName(state: GameState): string {
  const player = playerEmpire(state)
  const home =
    player.homeworldName?.trim() ||
    state.colonies.find((colony) => colony.ownerId === player.id)?.name ||
    'Colony'
  return sanitizeSaveName(`${home} Y${state.year}`, `Game Y${state.year}`)
}

export function metaFromGame(state: GameState, name: string, savedAt: string): SaveSlotMeta {
  const player = playerEmpire(state)
  return {
    name,
    turn: state.turn,
    year: state.year,
    playerRace: RACE_BY_ID[player.raceId]?.shortName ?? player.raceId,
    galaxySize: GALAXY_SIZES[state.galaxySize]?.label ?? state.galaxySize,
    savedAt,
  }
}

export function encodeSavePayload(json: string, compress: boolean): string {
  return compress ? `${COMPRESS_PREFIX}${compressToUTF16(json)}` : json
}

export function decodeSavePayload(raw: string): string | null {
  if (!raw.startsWith(COMPRESS_PREFIX)) return raw
  try {
    const decoded = decompressFromUTF16(raw.slice(COMPRESS_PREFIX.length))
    return decoded || null
  } catch {
    return null
  }
}

export function parseStoredGame(raw: string | null): GameState | null {
  if (!raw) return null
  const json = decodeSavePayload(raw)
  return json ? deserializeGame(json) : null
}

function readIndex(storage: SaveStorage): SaveIndex {
  try {
    const raw = storage.getItem(SAVE_INDEX_KEY)
    if (!raw) return { version: 1, slots: {} }
    const parsed = JSON.parse(raw) as SaveIndex
    if (parsed?.version !== 1 || !parsed.slots || typeof parsed.slots !== 'object') return { version: 1, slots: {} }
    return { version: 1, slots: parsed.slots }
  } catch {
    return { version: 1, slots: {} }
  }
}

function writeIndex(storage: SaveStorage, index: SaveIndex): void {
  storage.setItem(SAVE_INDEX_KEY, JSON.stringify(index))
}

function listingFor(storage: SaveStorage, id: SaveSlotId, index: SaveIndex): SlotListing {
  const key = slotStorageKey(id)
  const raw = storage.getItem(key)
  if (!raw) return { id, key, empty: true, meta: null }
  const stored = index.slots[slotIndexId(id)]
  if (stored?.name) return { id, key, empty: false, meta: stored }
  const game = parseStoredGame(raw)
  if (!game) {
    return {
      id,
      key,
      empty: false,
      meta: {
        name: id === 'auto' ? 'Autosave' : 'Unreadable save',
        turn: 0,
        year: 0,
        playerRace: 'Unknown',
        galaxySize: 'Unknown',
        savedAt: '',
      },
    }
  }
  return {
    id,
    key,
    empty: false,
    meta: metaFromGame(game, id === 'auto' ? 'Autosave' : defaultSaveName(game), ''),
  }
}

function trySetItem(storage: SaveStorage, key: string, value: string): SaveResult {
  try {
    storage.setItem(key, value)
    return { ok: true }
  } catch (error) {
    if (isQuotaError(error)) return { ok: false, message: QUOTA_SAVE_MESSAGE }
    return { ok: false, message: SAVE_FAILED_MESSAGE }
  }
}

function writePayload(storage: SaveStorage, key: string, json: string): SaveResult {
  const plain = trySetItem(storage, key, encodeSavePayload(json, false))
  if (plain.ok) return plain
  if (plain.message !== QUOTA_SAVE_MESSAGE) return plain
  return trySetItem(storage, key, encodeSavePayload(json, true))
}

function copyRaw(storage: SaveStorage, fromKey: string, toKey: string): SaveResult {
  const raw = storage.getItem(fromKey)
  if (!raw) return { ok: false, message: SAVE_FAILED_MESSAGE }
  const game = parseStoredGame(raw)
  if (!game) return { ok: false, message: LOAD_FAILED_MESSAGE }
  return writePayload(storage, toKey, serializeGame(game))
}

export function migrateLegacySave(storage: SaveStorage = browserStorage()): void {
  if (storage.getItem(MIGRATION_DONE_KEY) === '1') return
  const legacy = storage.getItem(LEGACY_SAVE_KEY)
  if (!legacy) return
  const game = parseStoredGame(legacy)
  if (!game) return
  const index = readIndex(storage)
  const now = new Date().toISOString()
  let copiedAuto = Boolean(storage.getItem(AUTOSAVE_KEY))
  let copiedSlot1 = Boolean(storage.getItem(slotStorageKey(1)))

  if (!copiedAuto) {
    const written = copyRaw(storage, LEGACY_SAVE_KEY, AUTOSAVE_KEY)
    if (written.ok) {
      copiedAuto = true
      index.slots.auto = metaFromGame(game, 'Autosave', now)
    }
  }
  if (!copiedSlot1) {
    const written = copyRaw(storage, LEGACY_SAVE_KEY, slotStorageKey(1))
    if (written.ok) {
      copiedSlot1 = true
      index.slots['1'] = metaFromGame(game, 'Imported game', now)
    }
  }
  if (copiedAuto || copiedSlot1) {
    try {
      writeIndex(storage, index)
    } catch {
      // Payload copies still load from the slot keys if the index write fails.
    }
  }
  // Keep spaceforce-moo1-save-v3 until both copies exist, and leave it in place afterwards
  // so a later slot write cannot erase the original campaign.
  if (copiedAuto && copiedSlot1) {
    try {
      storage.setItem(MIGRATION_DONE_KEY, '1')
    } catch {
      // Retry migration on the next launch if the flag cannot be stored.
    }
  }
}

export function listSlots(storage: SaveStorage = browserStorage()): SlotListing[] {
  migrateLegacySave(storage)
  const index = readIndex(storage)
  return LOAD_SLOT_IDS.map((id) => listingFor(storage, id, index))
}

export function listManualSlots(storage: SaveStorage = browserStorage()): SlotListing[] {
  return listSlots(storage).filter((slot) => slot.id !== 'auto')
}

export function hasAnySave(storage: SaveStorage = browserStorage()): boolean {
  migrateLegacySave(storage)
  if (LOAD_SLOT_IDS.some((id) => Boolean(storage.getItem(slotStorageKey(id))))) return true
  if (storage.getItem(MIGRATION_DONE_KEY) === '1') return false
  return Boolean(parseStoredGame(storage.getItem(LEGACY_SAVE_KEY)))
}

export function writeSlot(
  id: SaveSlotId,
  state: GameState,
  name: string,
  storage: SaveStorage = browserStorage(),
  now: Date = new Date(),
): SaveResult {
  migrateLegacySave(storage)
  const fallback = id === 'auto' ? 'Autosave' : defaultSaveName(state)
  const meta = metaFromGame(state, sanitizeSaveName(name, fallback), now.toISOString())
  const written = writePayload(storage, slotStorageKey(id), serializeGame(state))
  if (!written.ok) return written
  const index = readIndex(storage)
  index.slots[slotIndexId(id)] = meta
  try {
    writeIndex(storage, index)
  } catch (error) {
    if (isQuotaError(error)) {
      // The game payload is stored; listing can rebuild metadata from the save.
    } else {
      return { ok: false, message: SAVE_FAILED_MESSAGE }
    }
  }
  return { ok: true }
}

export function writeAutosave(state: GameState, storage: SaveStorage = browserStorage()): SaveResult {
  return writeSlot('auto', state, 'Autosave', storage)
}

export function readSlot(id: SaveSlotId, storage: SaveStorage = browserStorage()): GameState | null {
  migrateLegacySave(storage)
  return parseStoredGame(storage.getItem(slotStorageKey(id)))
}

export function deleteSlot(id: SaveSlotId, storage: SaveStorage = browserStorage()): void {
  storage.removeItem(slotStorageKey(id))
  const index = readIndex(storage)
  delete index.slots[slotIndexId(id)]
  try {
    writeIndex(storage, index)
  } catch {
    // Slot payload is already gone.
  }
}

export function latestSlotId(storage: SaveStorage = browserStorage()): SaveSlotId | null {
  const filled = listSlots(storage).filter((slot) => !slot.empty && slot.meta)
  if (filled.length === 0) return hasAnySave(storage) ? 'auto' : null
  filled.sort((a, b) => (b.meta?.savedAt ?? '').localeCompare(a.meta?.savedAt ?? ''))
  return filled[0]?.id ?? null
}

export function readLatestSave(storage: SaveStorage = browserStorage()): GameState | null {
  const latest = latestSlotId(storage)
  if (latest) {
    const loaded = readSlot(latest, storage)
    if (loaded) return loaded
  }
  if (storage.getItem(MIGRATION_DONE_KEY) === '1') return null
  return parseStoredGame(storage.getItem(LEGACY_SAVE_KEY))
}

export function formatSavedAt(savedAt: string): string {
  if (!savedAt) return ''
  const date = new Date(savedAt)
  if (Number.isNaN(date.getTime())) return savedAt
  return date.toLocaleString(undefined, {
    month: 'numeric',
    day: 'numeric',
    year: '2-digit',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function slotLabel(id: SaveSlotId): string {
  return id === 'auto' ? 'Autosave' : `Slot ${id}`
}
