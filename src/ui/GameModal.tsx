import { ModalHead } from './ModalHead'

type Props = {
  onSaveLoad: () => void
  onGuide: () => void
  onMenu: () => void
  onClose: () => void
  onPvp?: () => void
  onRanks?: () => void
}

export function GameModal({ onSaveLoad, onGuide, onMenu, onClose, onPvp, onRanks }: Props) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal game-modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Game" onClose={onClose} />
        <div className="stack">
          <button className="btn" onClick={onSaveLoad}>Save / Load</button>
          <button className="btn" onClick={onGuide}>Quick Guide</button>
          {onRanks ? <button className="btn" onClick={onRanks}>Rank & Balance</button> : null}
          {onPvp ? <button className="btn gold" onClick={onPvp}>PvP Hub</button> : null}
          <button className="btn" onClick={onMenu}>Main Menu</button>
        </div>
      </div>
    </div>
  )
}
