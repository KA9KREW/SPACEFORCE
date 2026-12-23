/** Glicko-2 rating engine (Glickman). Ratings stay on the original Glicko scale. */

export type RankTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond' | 'Grandmaster'

export type GlickoRating = {
  rating: number
  rd: number
  volatility: number
}

export type GlickoOpponent = {
  rating: number
  rd: number
  score: number
}

export const GLICKO_SCALE = 173.7178
export const DEFAULT_RATING = 1500
export const DEFAULT_RD = 350
export const DEFAULT_VOLATILITY = 0.06
export const DEFAULT_TAU = 0.5
export const MATCH_WINDOW_BASE = 100
export const MATCH_WINDOW_STEP = 50
export const MATCH_WINDOW_STEP_MS = 10_000

const EPSILON = 1e-6

export function defaultGlicko(): GlickoRating {
  return { rating: DEFAULT_RATING, rd: DEFAULT_RD, volatility: DEFAULT_VOLATILITY }
}

export function rankTier(rating: number): RankTier {
  if (rating >= 2200) return 'Grandmaster'
  if (rating >= 2000) return 'Diamond'
  if (rating >= 1800) return 'Platinum'
  if (rating >= 1600) return 'Gold'
  if (rating >= 1400) return 'Silver'
  return 'Bronze'
}

/** Expanding skill window: ±100, then +50 every 10s of queue wait. */
export function matchWindow(waitMs: number): number {
  const steps = Math.max(0, Math.floor(waitMs / MATCH_WINDOW_STEP_MS))
  return MATCH_WINDOW_BASE + steps * MATCH_WINDOW_STEP
}

export function ratingsCompatible(a: GlickoRating, b: GlickoRating, waitMsA: number, waitMsB = waitMsA): boolean {
  const window = Math.max(matchWindow(waitMsA), matchWindow(waitMsB))
  return Math.abs(a.rating - b.rating) <= window
}

function g(phi: number): number {
  return 1 / Math.sqrt(1 + (3 * phi * phi) / (Math.PI * Math.PI))
}

function expectedScore(mu: number, muJ: number, phiJ: number): number {
  return 1 / (1 + Math.exp(-g(phiJ) * (mu - muJ)))
}

function volatilityF(x: number, delta: number, phi: number, v: number, a: number, tau: number): number {
  const ex = Math.exp(x)
  const num = ex * (delta * delta - phi * phi - v - ex)
  const den = 2 * (phi * phi + v + ex) ** 2
  return num / den - (x - a) / (tau * tau)
}

function nextVolatility(delta: number, phi: number, v: number, sigma: number, tau: number): number {
  const a = Math.log(sigma * sigma)
  let A = a
  let B: number
  if (delta * delta > phi * phi + v) {
    B = Math.log(delta * delta - phi * phi - v)
  } else {
    let k = 1
    while (volatilityF(a - k * tau, delta, phi, v, a, tau) < 0) k += 1
    B = a - k * tau
  }
  let fA = volatilityF(A, delta, phi, v, a, tau)
  let fB = volatilityF(B, delta, phi, v, a, tau)
  while (Math.abs(B - A) > EPSILON) {
    const C = A + ((A - B) * fA) / (fB - fA)
    const fC = volatilityF(C, delta, phi, v, a, tau)
    if (fC * fB <= 0) {
      A = B
      fA = fB
    } else {
      fA /= 2
    }
    B = C
    fB = fC
  }
  return Math.exp(A / 2)
}

/** Update one player after a rating period. Empty opponents only inflate RD. */
export function updateGlicko(player: GlickoRating, opponents: GlickoOpponent[], tau = DEFAULT_TAU): GlickoRating {
  const mu = (player.rating - DEFAULT_RATING) / GLICKO_SCALE
  const phi = player.rd / GLICKO_SCALE
  const sigma = player.volatility

  if (opponents.length === 0) {
    const phiStar = Math.sqrt(phi * phi + sigma * sigma)
    return { rating: player.rating, rd: GLICKO_SCALE * phiStar, volatility: sigma }
  }

  let vInv = 0
  let deltaSum = 0
  const prepared = opponents.map((opp) => {
    const muJ = (opp.rating - DEFAULT_RATING) / GLICKO_SCALE
    const phiJ = opp.rd / GLICKO_SCALE
    const gJ = g(phiJ)
    const e = expectedScore(mu, muJ, phiJ)
    vInv += gJ * gJ * e * (1 - e)
    deltaSum += gJ * (opp.score - e)
    return { gJ, e }
  })
  void prepared
  const v = 1 / vInv
  const delta = v * deltaSum
  const sigmaPrime = nextVolatility(delta, phi, v, sigma, tau)
  const phiStar = Math.sqrt(phi * phi + sigmaPrime * sigmaPrime)
  const phiPrime = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v)
  const muPrime = mu + phiPrime * phiPrime * deltaSum
  return {
    rating: GLICKO_SCALE * muPrime + DEFAULT_RATING,
    rd: GLICKO_SCALE * phiPrime,
    volatility: sigmaPrime,
  }
}

export function updateMatchRatings(
  winner: GlickoRating,
  loser: GlickoRating,
  draw = false,
): { winner: GlickoRating; loser: GlickoRating } {
  const winScore = draw ? 0.5 : 1
  const loseScore = draw ? 0.5 : 0
  return {
    winner: updateGlicko(winner, [{ rating: loser.rating, rd: loser.rd, score: winScore }]),
    loser: updateGlicko(loser, [{ rating: winner.rating, rd: winner.rd, score: loseScore }]),
  }
}
