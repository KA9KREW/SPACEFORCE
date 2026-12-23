import { enterImmersive, isTouchDevice } from './fullscreen'

type Props = {
  hasSave: boolean
  onNew: () => void
  onContinue: () => void
  onSaveLoad: () => void
  onGuide: () => void
  onPvp: () => void
}

function withImmersive(action: () => void) {
  if (isTouchDevice()) void enterImmersive()
  action()
}

export function MainMenu({ hasSave, onNew, onContinue, onSaveLoad, onGuide, onPvp }: Props) {
  return (
    <div className="menu">
      <div className="menu-card">
        <h1 className="brand">SPACEFORCE</h1>
        <div className="tag">Claim the silent stars</div>
        <div className="stack">
          <button className="btn primary" onClick={() => withImmersive(onNew)}>New Game</button>
          <button className="btn gold" onClick={() => withImmersive(onPvp)}>PvP / Ranked</button>
          <button className="btn" disabled={!hasSave} onClick={() => withImmersive(onContinue)}>Continue</button>
          <button className="btn" onClick={onSaveLoad}>Save / Load</button>
          <button className="btn" onClick={onGuide}>Quick Guide</button>
        </div>
      </div>
    </div>
  )
}
