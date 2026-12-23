type FsElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void
}

type FsDocument = Document & {
  webkitExitFullscreen?: () => Promise<void> | void
  webkitFullscreenElement?: Element | null
}

export function isTouchDevice() {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0
}

export function fullscreenSupported() {
  if (typeof document === 'undefined') return false
  const el = document.documentElement as FsElement
  return Boolean(el.requestFullscreen || el.webkitRequestFullscreen)
}

export function isFullscreen() {
  const doc = document as FsDocument
  return Boolean(document.fullscreenElement || doc.webkitFullscreenElement)
}

export async function enterImmersive() {
  try {
    const el = document.documentElement as FsElement
    if (!isFullscreen()) {
      if (el.requestFullscreen) await el.requestFullscreen()
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen()
    }
  } catch {
    // iOS Safari and some embedded browsers reject fullscreen.
  }
  try {
    const orientation = screen.orientation as ScreenOrientation & { lock?: (mode: string) => Promise<void> }
    await orientation?.lock?.('landscape')
  } catch {
    // Orientation lock is unavailable or blocked outside installed/fullscreen contexts.
  }
}

export async function toggleFullscreen() {
  try {
    const doc = document as FsDocument
    if (isFullscreen()) {
      if (document.exitFullscreen) await document.exitFullscreen()
      else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen()
      return
    }
  } catch {
    // Ignore exit failures and try entering instead.
  }
  await enterImmersive()
}
