import { useEffect, useMemo, useRef, useState } from 'react'
import type { GameState } from '../sim'
import { isTouchDevice } from './fullscreen'
import {
  defaultSaveName,
  deleteSlot,
  formatSavedAt,
  listManualSlots,
  listSlots,
  LOAD_FAILED_MESSAGE,
  readSlot,
  sanitizeSaveName,
  SAVE_NAME_MAX,
  slotLabel,
  writeSlot,
  type SlotListing,
} from './saveSlots'

type Mode = 'save' | 'load'

type Dialog =
  | { kind: 'name'; slot: SlotListing; value: string }
  | { kind: 'overwrite'; slot: SlotListing; name: string }
  | { kind: 'delete'; slot: SlotListing }

export function SaveLoadScreen({
  mode,
  state,
  onClose,
  onLoaded,
}: {
  mode: Mode
  state: GameState | null
  onClose: () => void
  onLoaded: (game: GameState) => void
}) {
  const touch = isTouchDevice()
  const [slots, setSlots] = useState<SlotListing[]>(() => (mode === 'save' ? listManualSlots() : listSlots()))
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)

  const refresh = () => setSlots(mode === 'save' ? listManualSlots() : listSlots())

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !dialog) return
      event.preventDefault()
      event.stopPropagation()
      setDialog(null)
      setKeyboardOpen(false)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [dialog])

  useEffect(() => {
    if (dialog?.kind !== 'name' || touch) return
    const id = window.setTimeout(() => inputRef.current?.focus(), 40)
    return () => window.clearTimeout(id)
  }, [dialog, touch])

  useEffect(() => {
    const place = () => {
      const panel = panelRef.current
      const vv = window.visualViewport
      if (!panel) return
      if (keyboardOpen && touch && vv) {
        panel.style.top = `${Math.max(8, vv.offsetTop + 8)}px`
        panel.style.transform = 'translate(-50%, 0)'
      } else {
        panel.style.top = ''
        panel.style.transform = ''
      }
    }
    place()
    window.visualViewport?.addEventListener('resize', place)
    window.visualViewport?.addEventListener('scroll', place)
    window.addEventListener('resize', place)
    return () => {
      window.visualViewport?.removeEventListener('resize', place)
      window.visualViewport?.removeEventListener('scroll', place)
      window.removeEventListener('resize', place)
    }
  }, [keyboardOpen, dialog, touch])

  const title = mode === 'save' ? 'Save Game' : 'Load Game'
  const defaultName = useMemo(() => (state ? defaultSaveName(state) : 'Game'), [state])

  const beginSave = (slot: SlotListing) => {
    if (!state) return
    setMessage(null)
    setDialog({
      kind: 'name',
      slot,
      value: slot.meta?.name && slot.id !== 'auto' ? slot.meta.name : defaultName,
    })
  }

  const commitSave = (slot: SlotListing, name: string) => {
    if (!state) return
    const result = writeSlot(slot.id, state, name)
    if (!result.ok) {
      setMessage(result.message)
      setDialog(null)
      setKeyboardOpen(false)
      refresh()
      return
    }
    onClose()
  }

  const confirmName = () => {
    if (dialog?.kind !== 'name' || !state) return
    const name = sanitizeSaveName(dialog.value, defaultName)
    if (!dialog.slot.empty) {
      setDialog({ kind: 'overwrite', slot: dialog.slot, name })
      setKeyboardOpen(false)
      return
    }
    commitSave(dialog.slot, name)
  }

  const loadSlot = (slot: SlotListing) => {
    if (slot.empty) return
    const game = readSlot(slot.id)
    if (!game) {
      setMessage(LOAD_FAILED_MESSAGE)
      return
    }
    onLoaded(game)
  }

  return (
    <div className={`modal-back ${keyboardOpen ? 'keyboard-open' : ''}`} onClick={onClose}>
      <div
        ref={panelRef}
        className={`modal save-modal ${keyboardOpen ? 'keyboard-open' : ''}`}
        data-testid={mode === 'save' ? 'save-screen' : 'load-screen'}
        onClick={(event) => event.stopPropagation()}
      >
        <header>
          <h2>{title}</h2>
          <button className="btn" onClick={onClose}>OK</button>
        </header>
        <div className="modal-body">
          {message && <p className="save-error" data-testid="save-error" role="alert">{message}</p>}
          {dialog?.kind === 'name' && (
            <form
              className="save-name-form"
              data-testid="save-name-form"
              onSubmit={(event) => {
                event.preventDefault()
                confirmName()
              }}
            >
              <label>
                Save name
                <input
                  ref={inputRef}
                  data-testid="save-name-input"
                  value={dialog.value}
                  maxLength={SAVE_NAME_MAX}
                  autoCapitalize="words"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="done"
                  onFocus={() => setKeyboardOpen(touch)}
                  onBlur={() => setKeyboardOpen(false)}
                  onChange={(event) => setDialog({ ...dialog, value: event.target.value.slice(0, SAVE_NAME_MAX) })}
                />
              </label>
              <div className="save-dialog-actions">
                <button className="btn" type="button" onClick={() => { setDialog(null); setKeyboardOpen(false) }}>Cancel</button>
                <button className="btn primary" type="submit">Save</button>
              </div>
            </form>
          )}
          {dialog?.kind === 'overwrite' && (
            <div className="save-confirm" data-testid="save-overwrite-confirm">
              <p>Overwrite {slotLabel(dialog.slot.id)} ({dialog.slot.meta?.name ?? 'saved game'})?</p>
              <div className="save-dialog-actions">
                <button className="btn" type="button" onClick={() => setDialog(null)}>Cancel</button>
                <button className="btn primary" type="button" onClick={() => commitSave(dialog.slot, dialog.name)}>Overwrite</button>
              </div>
            </div>
          )}
          {dialog?.kind === 'delete' && (
            <div className="save-confirm" data-testid="save-delete-confirm">
              <p>Delete {slotLabel(dialog.slot.id)} ({dialog.slot.meta?.name ?? 'saved game'})?</p>
              <div className="save-dialog-actions">
                <button className="btn" type="button" onClick={() => setDialog(null)}>Cancel</button>
                <button
                  className="btn primary"
                  type="button"
                  onClick={() => {
                    deleteSlot(dialog.slot.id)
                    setDialog(null)
                    refresh()
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          )}
          {!dialog && (
            <div className="save-slot-list">
              {slots.map((slot) => (
                <div
                  key={String(slot.id)}
                  className={`save-slot ${slot.empty ? 'empty' : ''}`}
                  data-testid={`save-slot-${slot.id}`}
                >
                  <button
                    className="btnish save-slot-main"
                    disabled={mode === 'load' && slot.empty}
                    onClick={() => (mode === 'save' ? beginSave(slot) : loadSlot(slot))}
                  >
                    <span className="save-slot-title">
                      {slotLabel(slot.id)}
                      {slot.meta ? ` · ${slot.meta.name}` : ' · Empty'}
                    </span>
                    {slot.meta && (
                      <span className="save-slot-meta">
                        Turn {slot.meta.turn} · Y{slot.meta.year} · {slot.meta.playerRace} · {slot.meta.galaxySize}
                        {slot.meta.savedAt ? ` · ${formatSavedAt(slot.meta.savedAt)}` : ''}
                      </span>
                    )}
                  </button>
                  {mode === 'load' && !slot.empty && (
                    <button
                      className="btn save-slot-delete"
                      data-testid={`save-delete-${slot.id}`}
                      onClick={() => setDialog({ kind: 'delete', slot })}
                    >
                      Del
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
