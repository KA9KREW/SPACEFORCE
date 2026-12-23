import { useEffect, useState } from 'react'

function isNarrowPortrait() {
  if (typeof window === 'undefined') return false
  return window.innerHeight > window.innerWidth && window.innerWidth <= 900
}

export function RotateBanner() {
  const [visible, setVisible] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    const update = () => setVisible(isNarrowPortrait())
    update()
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
    }
  }, [])

  if (!visible || dismissed) return null
  return (
    <div className="rotate-banner" role="status">
      <span>Rotate to landscape for best experience</span>
      <button className="btn" onClick={() => setDismissed(true)}>Dismiss</button>
    </div>
  )
}
