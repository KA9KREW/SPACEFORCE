type Props = {
  title: string
  onClose: () => void
}

export function ModalHead({ title, onClose }: Props) {
  return (
    <div className="modal-head">
      <h2>{title}</h2>
      <button className="btn icon-btn" onClick={onClose} aria-label="Close">
        ×
      </button>
    </div>
  )
}
