import { ModalHead } from './ModalHead'

type Props = {
  canSave: boolean
  onSave: () => void
  onLoad: () => void
  onClose: () => void
  message: string
}

export function SaveLoad({ canSave, onSave, onLoad, onClose, message }: Props) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Save / Load" onClose={onClose} />
        <p className="muted">Campaigns persist in this browser via localStorage.</p>
        <div className="row">
          <button className="btn primary" disabled={!canSave} onClick={onSave}>Save Game</button>
          <button className="btn" onClick={onLoad}>Load Game</button>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
        {message ? <p>{message}</p> : null}
      </div>
    </div>
  )
}
