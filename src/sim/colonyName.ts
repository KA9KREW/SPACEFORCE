export const COLONY_NAME_MAX = 11

/** Trim, cap at 11 characters, and keep the default when the field is empty. */
export function sanitizeColonyName(raw: string | undefined | null, fallback: string): string {
  const trimmed = (raw ?? '').trim()
  if (!trimmed) return fallback
  return trimmed.slice(0, COLONY_NAME_MAX)
}

export function defaultColonyName(starName: string): string {
  const trimmed = starName.trim()
  return trimmed.slice(0, COLONY_NAME_MAX) || 'Colony'
}

/** Landing cinema is only for the human player's pending colony. */
export function playerOwnsPendingColony(state: {
  playerId: string
  pendingColonize: { starId: string; fleetId: string } | null
  fleets: { id: string; ownerId: string }[]
}): boolean {
  const pending = state.pendingColonize
  if (!pending) return false
  const fleet = state.fleets.find((item) => item.id === pending.fleetId)
  return Boolean(fleet && fleet.ownerId === state.playerId)
}
