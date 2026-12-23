import { useEffect, useState } from 'react'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISS_KEY = 'spaceforce-install-dismissed'

function isStandalone() {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches || Boolean(nav.standalone)
}

function isIosSafari() {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  const iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const webkit = /WebKit/.test(ua)
  const chrome = /CriOS|FxiOS|EdgiOS/.test(ua)
  return iOS && webkit && !chrome
}

export function InstallPrompt({ enabled = true }: { enabled?: boolean }) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [iosTip] = useState(() => typeof window !== 'undefined' && isIosSafari() && !isStandalone())
  const [hidden, setHidden] = useState(() => {
    if (typeof window === 'undefined') return true
    return isStandalone() || localStorage.getItem(DISMISS_KEY) === '1'
  })

  useEffect(() => {
    if (hidden) return
    const onPrompt = (ev: Event) => {
      ev.preventDefault()
      setDeferred(ev as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [hidden])

  if (!enabled || hidden || (!deferred && !iosTip)) return null

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, '1')
    setHidden(true)
  }

  return (
    <div className="install-prompt">
      <div>
        <b>Install SpaceForce</b>
        <p className="muted">
          {deferred
            ? 'Add the campaign board to your home screen for fullscreen play.'
            : 'Tap Share, then Add to Home Screen.'}
        </p>
      </div>
      <div className="row">
        {deferred ? (
          <button
            className="btn primary"
            onClick={() => {
              void deferred.prompt().then(() => deferred.userChoice).finally(() => {
                setDeferred(null)
                dismiss()
              })
            }}
          >
            Install
          </button>
        ) : null}
        <button className="btn" onClick={dismiss}>Dismiss</button>
      </div>
    </div>
  )
}
