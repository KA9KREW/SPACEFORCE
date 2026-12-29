const KEY = 'spaceforce-invasion-scene'

export function isInvasionSceneEnabled(): boolean {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw === '0' || raw === 'off') return false
    return true
  } catch {
    return true
  }
}

export function setInvasionSceneEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(KEY, enabled ? '1' : '0')
  } catch {
    // Ignore quota / private-mode failures; the default stays On.
  }
}
