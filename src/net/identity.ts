import { LOCAL_HANDLE_KEY, LOCAL_RATING_KEY, defaultGlicko, rankTier, type GlickoRating } from '../sim'

export type LocalIdentity = {
  id: string
  handle: string
  rating: GlickoRating
}

function randomId(): string {
  return `p-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`
}

export function loadIdentity(): LocalIdentity {
  const handle = localStorage.getItem(LOCAL_HANDLE_KEY) || 'Commander'
  const raw = localStorage.getItem(LOCAL_RATING_KEY)
  let id = localStorage.getItem('spaceforce-player-id')
  if (!id) {
    id = randomId()
    localStorage.setItem('spaceforce-player-id', id)
  }
  let rating = defaultGlicko()
  if (raw) {
    try {
      rating = { ...rating, ...(JSON.parse(raw) as GlickoRating) }
    } catch {
      rating = defaultGlicko()
    }
  }
  return { id, handle, rating }
}

export function saveIdentity(identity: LocalIdentity) {
  localStorage.setItem(LOCAL_HANDLE_KEY, identity.handle)
  localStorage.setItem(LOCAL_RATING_KEY, JSON.stringify(identity.rating))
  localStorage.setItem('spaceforce-player-id', identity.id)
}

export function identityTier(identity: LocalIdentity) {
  return rankTier(identity.rating.rating)
}
