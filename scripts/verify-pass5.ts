import {
  defaultGlicko,
  generateBlitzGalaxy,
  hashState,
  mapSymmetryReport,
  matchWindow,
  ratingsCompatible,
  reconstructReplay,
  recordAiBlitzReplay,
  replayStateHashes,
  rankTier,
  updateGlicko,
  updateMatchRatings,
} from '../src/sim/index.ts'

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message)
}

function almost(actual: number, expected: number, eps: number, label: string) {
  if (Math.abs(actual - expected) > eps) {
    throw new Error(`${label}: expected ${expected} ± ${eps}, got ${actual}`)
  }
}

function verifyGlicko() {
  const player = { rating: 1500, rd: 200, volatility: 0.06 }
  const updated = updateGlicko(player, [
    { rating: 1400, rd: 30, score: 1 },
    { rating: 1550, rd: 100, score: 0 },
    { rating: 1700, rd: 300, score: 0 },
  ])
  almost(updated.rating, 1464.06, 0.05, 'Glicko-2 example rating')
  almost(updated.rd, 151.52, 0.05, 'Glicko-2 example RD')
  almost(updated.volatility, 0.05999, 0.00002, 'Glicko-2 example volatility')

  const idle = updateGlicko({ rating: 1500, rd: 200, volatility: 0.06 }, [])
  assert(idle.rating === 1500, 'idle rating stays put')
  assert(idle.rd > 200, 'idle RD inflates')

  const start = defaultGlicko()
  assert(start.rating === 1500 && start.rd === 350 && start.volatility === 0.06, 'default Glicko')
  assert(rankTier(1399) === 'Bronze', 'bronze')
  assert(rankTier(1400) === 'Silver', 'silver')
  assert(rankTier(1600) === 'Gold', 'gold')
  assert(rankTier(1800) === 'Platinum', 'platinum')
  assert(rankTier(2000) === 'Diamond', 'diamond')
  assert(rankTier(2200) === 'Grandmaster', 'grandmaster')

  assert(matchWindow(0) === 100, 'base window')
  assert(matchWindow(10_000) === 150, 'expanded window')
  assert(ratingsCompatible(start, { ...start, rating: 1590 }, 0), 'within ±100')
  assert(!ratingsCompatible(start, { ...start, rating: 1610 }, 0), 'outside ±100')
  assert(ratingsCompatible(start, { ...start, rating: 1610 }, 10_000), 'window expands with wait')

  const bout = updateMatchRatings(start, start)
  assert(bout.winner.rating > start.rating, 'winner rating rises')
  assert(bout.loser.rating < start.rating, 'loser rating falls')
  console.log('Glicko-2 math OK', updated)
}

function verifySymmetry() {
  for (const seed of [1, 42, 0xb1172, 20261223]) {
    const state = generateBlitzGalaxy(seed, 'terran', 'varkhul')
    const report = mapSymmetryReport(state)
    assert(report.ok, `map symmetry failed for seed ${seed}: ${JSON.stringify(report)}`)
    const vault = state.stars.find((s) => s.ancientVault)
    assert(vault?.id === 'star-vault', 'central vault present')
    const homeA = state.stars.find((s) => s.id === 'star-home-a')!
    const homeB = state.stars.find((s) => s.id === 'star-home-b')!
    assert(homeA.planets[0]?.biome === homeB.planets[0]?.biome, 'mirrored home biomes')
    assert(state.colonies.length === 2, 'two home colonies')
  }
  console.log('Mirrored Blitz map symmetry OK')
}

function verifyReplay() {
  const replay = recordAiBlitzReplay(0xb1172, 12)
  assert(replay.turnActions.length > 0, 'demo replay recorded turns')
  const liveHashes = replayStateHashes(replay)
  const rebuilt = reconstructReplay(replay)
  const rebuiltHashes = replayStateHashes(replay)
  assert(liveHashes.join(',') === rebuiltHashes.join(','), 'hash lists diverge')
  assert(hashState(rebuilt) === liveHashes[liveHashes.length - 1], 'final state hash mismatch')
  const mid = reconstructReplay(replay, 4)
  assert(hashState(mid) === liveHashes[4], 'mid-replay hash mismatch')
  const again = reconstructReplay(replay)
  assert(hashState(again) === hashState(rebuilt), 'second playback diverged')
  console.log('Deterministic replay hashes OK', {
    turns: replay.turnActions.length,
    final: liveHashes[liveHashes.length - 1],
  })
}

verifyGlicko()
verifySymmetry()
verifyReplay()
console.log('Pass 5 verification passed')
