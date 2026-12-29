import { describe, expect, it } from 'vitest'
import { createGame, serializeGame } from '../../sim'
import {
  AUTOSAVE_KEY,
  COMPRESS_PREFIX,
  createMemoryStorage,
  defaultSaveName,
  hasAnySave,
  LEGACY_SAVE_KEY,
  MIGRATION_DONE_KEY,
  listSlots,
  migrateLegacySave,
  QUOTA_SAVE_MESSAGE,
  readLatestSave,
  readSlot,
  SAVE_INDEX_KEY,
  slotStorageKey,
  writeAutosave,
  writeSlot,
  type SaveStorage,
} from '../saveSlots'

function baseGame(yearBump = 0) {
  const state = createGame({
    seed: 7,
    galaxySize: 'medium',
    difficulty: 'average',
    opponents: 3,
    raceId: 'terran',
    color: '#3a8cff',
    leaderName: 'Chancellor',
    homeworldName: 'Terra',
  })
  state.year += yearBump
  state.turn += yearBump
  return state
}

function quotaError() {
  const error = new Error('The quota has been exceeded.')
  error.name = 'QuotaExceededError'
  return error
}

describe('save slot index', () => {
  it('stores named metadata for each occupied slot', () => {
    const storage = createMemoryStorage()
    const state = baseGame()
    const savedAt = new Date('2026-12-29T16:50:00.000Z')
    expect(writeSlot(2, state, 'Terra Y2300', storage, savedAt)).toEqual({ ok: true })

    const listed = listSlots(storage)
    const slot2 = listed.find((slot) => slot.id === 2)
    expect(listed).toHaveLength(7)
    expect(listed[0]?.id).toBe('auto')
    expect(slot2?.empty).toBe(false)
    expect(slot2?.meta).toMatchObject({
      name: 'Terra Y2300',
      turn: state.turn,
      year: state.year,
      playerRace: 'Terran',
      galaxySize: 'Medium',
      savedAt: savedAt.toISOString(),
    })
    expect(listed.find((slot) => slot.id === 1)?.empty).toBe(true)
    expect(storage.getItem(slotStorageKey(2))).toBeTruthy()
    expect(JSON.parse(storage.getItem(SAVE_INDEX_KEY) ?? '{}').slots['2'].name).toBe('Terra Y2300')
    expect(defaultSaveName(state)).toBe('Terra Y2300')
  })

  it('loads a named slot through the existing sanitise path', () => {
    const storage = createMemoryStorage()
    const state = baseGame()
    writeSlot(4, state, 'Campaign', storage)
    const loaded = readSlot(4, storage)
    expect(loaded?.year).toBe(state.year)
    expect(loaded?.playerId).toBe(state.playerId)
    expect(loaded?.stars.length).toBe(state.stars.length)
  })
})

describe('legacy save migration', () => {
  it('copies spaceforce-moo1-save-v3 into Autosave and slot 1', () => {
    const state = baseGame()
    const raw = serializeGame(state)
    const storage = createMemoryStorage({ [LEGACY_SAVE_KEY]: raw })

    migrateLegacySave(storage)

    expect(storage.getItem(AUTOSAVE_KEY)).toBeTruthy()
    expect(storage.getItem(slotStorageKey(1))).toBeTruthy()
    expect(readSlot('auto', storage)?.year).toBe(state.year)
    expect(readSlot(1, storage)?.turn).toBe(state.turn)
    const listed = listSlots(storage)
    expect(listed.find((slot) => slot.id === 'auto')?.meta?.name).toBe('Autosave')
    expect(listed.find((slot) => slot.id === 1)?.meta?.name).toBe('Imported game')
    expect(storage.getItem(LEGACY_SAVE_KEY)).toBe(raw)
    expect(storage.getItem(MIGRATION_DONE_KEY)).toBe('1')
  })

  it('keeps the legacy key when a copy cannot be written', () => {
    const state = baseGame()
    const raw = serializeGame(state)
    const inner = createMemoryStorage({ [LEGACY_SAVE_KEY]: raw })
    const storage: SaveStorage = {
      getItem: (key) => inner.getItem(key),
      removeItem: (key) => inner.removeItem(key),
      setItem: (key, value) => {
        if (key === slotStorageKey(1)) throw quotaError()
        inner.setItem(key, value)
      },
    }

    migrateLegacySave(storage)

    expect(storage.getItem(LEGACY_SAVE_KEY)).toBe(raw)
    expect(storage.getItem(MIGRATION_DONE_KEY)).toBeNull()
    expect(storage.getItem(AUTOSAVE_KEY)).toBeTruthy()
    expect(storage.getItem(slotStorageKey(1))).toBeNull()
    expect(hasAnySave(storage)).toBe(true)
    expect(readLatestSave(storage)?.year).toBe(state.year)
  })
})

describe('save quota handling', () => {
  it('returns a friendly message when storage is full', () => {
    const storage: SaveStorage = {
      getItem: () => null,
      removeItem: () => undefined,
      setItem: () => {
        throw quotaError()
      },
    }
    const result = writeSlot(1, baseGame(), 'Terra Y2300', storage)
    expect(result).toEqual({ ok: false, message: QUOTA_SAVE_MESSAGE })
  })

  it('compresses the payload when the uncompressed write exceeds quota', () => {
    const inner = createMemoryStorage()
    const storage: SaveStorage = {
      getItem: (key) => inner.getItem(key),
      removeItem: (key) => inner.removeItem(key),
      setItem: (key, value) => {
        if (key.startsWith('spaceforce-save-slot-') && !value.startsWith(COMPRESS_PREFIX)) throw quotaError()
        inner.setItem(key, value)
      },
    }
    const state = baseGame()
    expect(writeSlot(3, state, 'Compressed', storage)).toEqual({ ok: true })
    expect(inner.getItem(slotStorageKey(3))?.startsWith(COMPRESS_PREFIX)).toBe(true)
    expect(readSlot(3, storage)?.year).toBe(state.year)
  })

  it('autosaves into the dedicated autosave slot', () => {
    const storage = createMemoryStorage()
    const state = baseGame(12)
    expect(writeAutosave(state, storage)).toEqual({ ok: true })
    expect(listSlots(storage).find((slot) => slot.id === 'auto')?.meta).toMatchObject({
      name: 'Autosave',
      year: state.year,
      turn: state.turn,
    })
  })
})
