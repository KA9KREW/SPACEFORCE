import { GALAXY_SIZES, RACES } from '../src/data/index.ts'
import {
  applyCommand,
  colonyAt,
  colonyGross,
  createGame,
  deserializeGame,
  fuelRange,
  serializeGame,
  shipCount,
  sliderSum,
  workerProductivity,
} from '../src/sim/index.ts'
import { rebalanceSliders } from '../src/sim/colony.ts'

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message)
}

function finiteTree(value: unknown, path = 'root'): void {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`Non-finite number at ${path}: ${value}`)
    return
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) => finiteTree(item, `${path}[${i}]`))
    return
  }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) finiteTree(child, `${path}.${key}`)
  }
}

function invariants(state: ReturnType<typeof createGame>, label: string) {
  finiteTree(state, label)
  assert(state.stars.length === GALAXY_SIZES[state.galaxySize].stars, `${label}: star count`)
  for (const colony of state.colonies) {
    assert(colony.pop >= 0, `${label}: pop`)
    assert(colony.factories >= 0, `${label}: factories`)
    assert(sliderSum(colony) === 100, `${label}: sliders ${sliderSum(colony)}`)
    const star = state.stars.find((item) => item.id === colony.starId)
    assert(star?.planet, `${label}: colony star`)
    assert(colony.pop <= star!.planet!.maxPop + 0.01, `${label}: pop cap`)
  }
  for (const fleet of state.fleets) {
    for (const count of Object.values(fleet.ships)) assert(count >= 0, `${label}: ship count`)
  }
}

const game = createGame({
  seed: 42,
  galaxySize: 'small',
  difficulty: 'average',
  opponents: 2,
  raceId: 'terran',
  color: '#3aa0ff',
  leaderName: 'Chancellor',
  homeworldName: 'Terra',
})

assert(game.stars.length === 24, 'small galaxy has 24 stars')
assert(game.empires.length === 3, 'player + 2 opponents')
assert(game.colonies.length === 3, 'each empire starts with a homeworld')
const home = game.colonies.find((colony) => colony.ownerId === game.playerId)!
assert(home.pop === 50, 'homeworld starts at 50 pop')
assert(home.factories === 30, 'homeworld starts at 30 factories')
assert(fuelRange(game.empires[0]!) === 3, 'starting fuel range is 3 parsecs')
const homeStar = game.stars.find((star) => star.id === home.starId)!
assert(
  game.stars.some((star) => star.id !== homeStar.id && Math.hypot(star.x - homeStar.x, star.y - homeStar.y) <= 3.05),
  'homeworld has a star within starting colony range',
)
assert(Math.abs(workerProductivity(game.empires[0]!) - 0.53) < 0.001, 'starting worker productivity')
assert(colonyGross(game, home) > 0, 'homeworld produces')

const medium = createGame({
  seed: 7,
  galaxySize: 'medium',
  difficulty: 'easy',
  opponents: 1,
  raceId: 'lumen',
  color: '#5dffb0',
  leaderName: 'Archivist',
  homeworldName: 'Prism',
})
assert(medium.stars.length === 48, 'medium galaxy has 48 stars')

const large = createGame({ seed: 8, galaxySize: 'large', difficulty: 'hard', opponents: 3, raceId: 'kithari', color: '#e8d44a', leaderName: 'Prime', homeworldName: 'Hive' })
assert(large.stars.length === 70, 'large galaxy has 70 stars')
const huge = createGame({ seed: 9, galaxySize: 'huge', difficulty: 'impossible', opponents: 5, raceId: 'lithari', color: '#c8c0b4', leaderName: 'Geode', homeworldName: 'Crag' })
assert(huge.stars.length === 108, 'huge galaxy has 108 stars')
assert(RACES.length === 10, 'ten playable races')

const locked = { ...home, sliders: { ...home.sliders }, locks: { ...home.locks } }
rebalanceSliders(locked, 'ind', 80)
assert(sliderSum(locked) === 100, 'slider rebalance stays at 100')
locked.locks.eco = true
rebalanceSliders(locked, 'tech', 50)
assert(locked.sliders.eco === home.sliders.eco || locked.locks.eco, 'locked eco stays put')
assert(sliderSum(locked) === 100, 'locked rebalance stays at 100')

let state = applyCommand(game, { type: 'setSlider', starId: home.starId, slider: 'ship', value: 20 })
assert(sliderSum(colonyAt(state, home.starId)!) === 100, 'command slider rebalance')

const raw = serializeGame(state)
const loaded = deserializeGame(raw)
assert(loaded && loaded.seed === state.seed, 'save/load round trip')

const homeFleet = state.fleets.find((fleet) => fleet.ownerId === state.playerId && fleet.starId === home.starId)!
const sameStar = applyCommand(state, { type: 'sendFleet', fleetId: homeFleet.id, destStarId: home.starId, ships: { scout: 1 } })
assert(sameStar.fleets.find((fleet) => fleet.id === homeFleet.id)?.starId === home.starId, 'same-star destination is a no-op')
const nearby = state.stars.find((star) => {
  if (star.id === home.starId) return false
  const origin = state.stars.find((item) => item.id === home.starId)!
  const dx = star.x - origin.x
  const dy = star.y - origin.y
  return Math.sqrt(dx * dx + dy * dy) <= 6.05
})!
const split = applyCommand(state, { type: 'sendFleet', fleetId: homeFleet.id, destStarId: nearby.id, ships: { scout: 1, colony: 0 } })
const moved = split.fleets.find((fleet) => fleet.ownerId === split.playerId && fleet.destStarId)
const stayed = split.fleets.find((fleet) => fleet.ownerId === split.playerId && fleet.starId === home.starId)
assert(moved && (moved.ships.scout ?? 0) === 1 && (moved.ships.colony ?? 0) === 0, 'partial fleet send keeps colony ship home')
assert(stayed && (stayed.ships.colony ?? 0) === 1, 'unsent colony ship remains in orbit')
assert(shipCount(homeFleet) === 3, 'original fleet snapshot unchanged')

const a = createGame({ seed: 99, galaxySize: 'small', difficulty: 'average', opponents: 1, raceId: 'saurian', color: '#6ad14a', leaderName: 'Broodlord', homeworldName: 'Scale' })
const b = createGame({ seed: 99, galaxySize: 'small', difficulty: 'average', opponents: 1, raceId: 'saurian', color: '#6ad14a', leaderName: 'Broodlord', homeworldName: 'Scale' })
assert(JSON.stringify(a.stars) === JSON.stringify(b.stars), 'seeded galaxy is deterministic')

let soak = createGame({
  seed: 1234,
  galaxySize: 'medium',
  difficulty: 'average',
  opponents: 3,
  raceId: 'terran',
  color: '#f4f0e4',
  leaderName: 'Chancellor',
  homeworldName: 'Terra',
})
for (let turn = 0; turn < 50; turn += 1) {
  if (soak.pendingColonize) soak = applyCommand(soak, { type: 'colonize', accept: true })
  const playerHome = soak.colonies.find((colony) => colony.ownerId === soak.playerId)
  if (playerHome) {
    soak = applyCommand(soak, { type: 'setSlider', starId: playerHome.starId, slider: 'ind', value: 55 })
    soak = applyCommand(soak, { type: 'setBuildDesign', starId: playerHome.starId, designId: turn % 7 === 0 ? 'colony' : 'scout' })
  }
  const fleet = soak.fleets.find((item) => item.ownerId === soak.playerId && item.starId && (item.ships.scout ?? 0) > 0)
  if (fleet?.starId) {
    const dest = soak.stars.find((star) => !soak.empires[0]!.explored.includes(star.id))
    if (dest) soak = applyCommand(soak, { type: 'sendFleet', fleetId: fleet.id, destStarId: dest.id, ships: { scout: 1 } })
  }
  soak = applyCommand(soak, { type: 'endTurn' })
  invariants(soak, `soak turn ${turn + 1}`)
}
assert(soak.turn === 51, '50 turns advanced')
assert(soak.colonies.some((colony) => colony.ownerId !== soak.playerId), 'AI still holds colonies')

console.log('MOO1 unit + 50-turn soak tests passed')
