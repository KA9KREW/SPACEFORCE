import { useEffect, useRef } from 'react'
import { titleBackdropUrl } from './biomeBackdrop'
import { enterImmersive, isTouchDevice } from './fullscreen'

type Props = {
  hasSave: boolean
  onNew: () => void
  onContinue: () => void
  onSaveLoad: () => void
  onGuide: () => void
  onPvp: () => void
  onCustom: () => void
}

function withImmersive(action: () => void) {
  if (isTouchDevice()) void enterImmersive()
  action()
}

export function MainMenu({ hasSave, onNew, onContinue, onSaveLoad, onGuide, onPvp, onCustom }: Props) {
  const backdropRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = backdropRef.current
    if (!node) return
    const onMove = (ev: PointerEvent) => {
      const x = (ev.clientX / window.innerWidth - 0.5) * 12
      const y = (ev.clientY / window.innerHeight - 0.5) * 8
      node.style.setProperty('--drift-x', `${x}px`)
      node.style.setProperty('--drift-y', `${y}px`)
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  return (
    <div className="menu title-screen">
      <div
        ref={backdropRef}
        className="title-backdrop"
        style={{ backgroundImage: `url(${titleBackdropUrl()})` }}
      />
      <div className="title-vignette" />
      <div className="menu-card command-console">
        <div className="brand-lockup">
          <svg className="brand-emblem" viewBox="0 0 84 84" aria-hidden="true">
            <defs>
              <linearGradient id="emblemMetal" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f4fbff" />
                <stop offset="42%" stopColor="#8fd4ff" />
                <stop offset="100%" stopColor="#1d4f78" />
              </linearGradient>
            </defs>
            <circle cx="42" cy="42" r="38" fill="none" stroke="url(#emblemMetal)" strokeWidth="2.2" />
            <circle cx="42" cy="42" r="30" fill="none" stroke="#f4c56a" strokeWidth="1.1" opacity="0.85" />
            <polygon points="42,12 50,38 42,32 34,38" fill="url(#emblemMetal)" />
            <polygon points="42,72 50,46 42,52 34,46" fill="#7ef0ff" opacity="0.9" />
            <circle cx="42" cy="42" r="6" fill="#f4c56a" />
          </svg>
          <h1 className="brand">SPACEFORCE</h1>
        </div>
        <div className="tag">Orbital Command · Claim the silent stars</div>
        <div className="stack menu-commands">
          <button className="btn primary" onClick={() => withImmersive(onNew)}>New Campaign</button>
          <button className="btn gold" onClick={() => withImmersive(onPvp)}>1v1 Blitz PvP</button>
          <button className="btn" onClick={() => (hasSave ? withImmersive(onContinue) : onSaveLoad())}>Continue / Load</button>
          <button className="btn" onClick={() => withImmersive(onCustom)}>Custom Race</button>
          <button className="btn" onClick={onGuide}>Quick Guide</button>
        </div>
      </div>
    </div>
  )
}
