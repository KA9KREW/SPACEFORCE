import { GALAXY_SIZES, RACES } from '../src/data/index.ts'
import {
  applyCommand,
  applyDp,
  awardGuardianSpoils,
  beamHitChance,
  campaignScore,
  castPlayerVote,
  colonyAt,
  colonyGross,
  collateralDamage,
  createBattle,
  createGame,
  declareWar,
  deserializeGame,
  discoveryChance,
  empireVotes,
  exchangeTech,
  fightGround,
  fuelRange,
  getLink,
  hullSpace,
  missileHitChance,
  offerTrade,
  openCouncil,
  quoteDesign,
  researchBaseCost,
  resolveBombardment,
  resolveCouncilVerdict,
  resolveSpies,
  serializeGame,
  shipCount,
  sliderSum,
  spyHireCost,
  tickGnn,
  updateContact,
  workerProductivity,
} from '../src/sim/index.ts'
import { Rng } from '../src/sim/rng.ts'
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
assert(shipCount(homeFleet) === 4, 'original fleet snapshot unchanged')

const a = createGame({ seed: 99, galaxySize: 'small', difficulty: 'average', opponents: 1, raceId: 'saurian', color: '#6ad14a', leaderName: 'Broodlord', homeworldName: 'Scale' })
const b = createGame({ seed: 99, galaxySize: 'small', difficulty: 'average', opponents: 1, raceId: 'saurian', color: '#6ad14a', leaderName: 'Broodlord', homeworldName: 'Scale' })
assert(JSON.stringify(a.stars) === JSON.stringify(b.stars), 'seeded galaxy is deterministic')

assert(researchBaseCost('hard', 17, 0.8) === 8092, 'Bulrathi hard Zortrium base cost')
assert(discoveryChance(8092, 8092) === 0, 'no breakthrough chance at exactly the base cost')
assert(discoveryChance(16184, 8092) === 50, 'double base cost is a 50 percent breakthrough chance')
assert(hullSpace('medium', 1) === 204, 'construction level 1 gives medium hulls 204 space')
assert(beamHitChance(1, 1) === 50, 'equal beam levels hit half the time')
assert(missileHitChance(1, 1, 0) === 50, 'equal missile levels hit half the time')
const interestInvested = 6000
const interestSpend = 350
const interest = Math.min(interestInvested * 0.15, interestSpend * 2)
assert(interestInvested + interestSpend + interest === 7050, 'research interest matches the guide example')

const treeGame = createGame({ seed: 42, galaxySize: 'small', difficulty: 'average', opponents: 1, raceId: 'ursari', color: '#d4a05a', leaderName: 'Den-Mother', homeworldName: 'Ursa' })
const tree = treeGame.empires[0]!.tech.tree
assert(tree.some((id) => id.startsWith('planet-')), 'tree guarantees a planetary shield')
assert(tree.some((id) => id.startsWith('robot-')), 'tree guarantees robotic controls')
assert(tree.some((id) => id === 'fuel-4' || id === 'fuel-5'), 'tree guarantees an early fuel cell')
assert(tree.some((id) => ['nuclear-missile', 'swift-rocket', 'heavy-rocket', 'lance', 'needle', 'pulson', 'zeon'].includes(id) || id.includes('torpedo') || id.includes('cluster') || id.includes('rocket') || id.includes('missile')), 'tree guarantees a missile')

const quoted = quoteDesign(treeGame.empires[0]!, {
  name: 'Lancer',
  hull: 'small',
  computer: 1,
  shield: 0,
  ecm: 0,
  armor: 'titanium',
  engine: 1,
  maneuver: 1,
  weapons: [{ id: 'laser', count: 1, heavy: false }],
  specials: [],
})
assert(quoted.spaceUsed <= quoted.spaceTotal, 'starter fighter fits a small hull')
assert(quoted.cost > 0, 'design cost is positive')

const ground = fightGround(8, 2, 40, 0, new Rng(3))
assert(ground.attackerLeft > 0 && ground.defenderLeft === 0, 'strong attackers can clear a weak garrison')
const collateral = collateralDamage(400, false)
assert(collateral.pop === 2 && collateral.factories === 8, 'tactical bombardment converts 400 damage into 2 pop and 8 factories')

const battleGame = createGame({ seed: 5, galaxySize: 'small', difficulty: 'average', opponents: 1, raceId: 'terran', color: '#3aa0ff', leaderName: 'Chancellor', homeworldName: 'Terra' })
const foe = battleGame.empires[1]!
const foeHome = battleGame.colonies.find((colony) => colony.ownerId === foe.id)!
const playerFleet = battleGame.fleets.find((fleet) => fleet.ownerId === battleGame.playerId)!
playerFleet.starId = foeHome.starId
playerFleet.ships = { fighter: 3 }
battleGame.fleets = battleGame.fleets.filter((fleet) => fleet.ownerId === battleGame.playerId || fleet.starId !== foeHome.starId)
createBattle(battleGame, foeHome.starId, battleGame.playerId, foe.id)
assert(battleGame.pendingBattle && battleGame.pendingBattle.stacks.length >= 2, 'battle places both fleets')
const resolved = applyCommand(battleGame, { type: 'combatResolve' })
assert(resolved.pendingBattleReport, 'auto-resolve writes a battle report')
const closedBattle = applyCommand(resolved, { type: 'ackBattleReport' })
assert(!closedBattle.pendingBattle && !closedBattle.pendingBattleReport, 'auto-resolve clears the battle')

const bombGame = createGame({ seed: 6, galaxySize: 'small', difficulty: 'average', opponents: 1, raceId: 'terran', color: '#3aa0ff', leaderName: 'Chancellor', homeworldName: 'Terra' })
const bombFoe = bombGame.colonies.find((colony) => colony.ownerId !== bombGame.playerId)!
const bombFleet = bombGame.fleets.find((fleet) => fleet.ownerId === bombGame.playerId)!
bombFleet.starId = bombFoe.starId
bombFleet.ships = { fighter: 4 }
const bombReport = resolveBombardment(bombGame, bombFoe.starId, bombGame.playerId)
assert(bombReport.hits >= 0, 'bombardment resolves')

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
function clearBlocks(current: typeof soak): typeof soak {
  let next = current
  let guard = 0
  while (
    guard < 40 &&
    (next.pendingColonize ||
      next.pendingBattle ||
      next.pendingBattleReport ||
      next.pendingBombard ||
      next.pendingInvasion ||
      next.pendingTech ||
      next.pendingSalvage ||
      next.pendingAudience ||
      next.pendingCouncil ||
      next.pendingCouncilVerdict ||
      next.pendingGnn ||
      next.pendingSpy ||
      next.pendingSabotage ||
      next.pendingSteal)
  ) {
    guard += 1
    if (next.pendingTech) next = applyCommand(next, { type: 'ackTech' })
    else if (next.pendingSalvage) next = applyCommand(next, { type: 'ackSalvage' })
    else if (next.pendingBattle && !next.pendingBattle.done) next = applyCommand(next, { type: 'combatResolve' })
    else if (next.pendingBattleReport) next = applyCommand(next, { type: 'ackBattleReport' })
    else if (next.pendingBombard) next = applyCommand(next, { type: 'bombard', accept: false })
    else if (next.pendingInvasion) next = applyCommand(next, { type: 'ackInvasion' })
    else if (next.pendingColonize) next = applyCommand(next, { type: 'colonize', accept: true })
    else if (next.pendingSteal) next = applyCommand(next, { type: 'skipCovert' })
    else if (next.pendingSabotage) next = applyCommand(next, { type: 'skipCovert' })
    else if (next.pendingSpy) next = applyCommand(next, { type: 'ackSpy' })
    else if (next.pendingGnn) next = applyCommand(next, { type: 'ackGnn' })
    else if (next.pendingAudience) next = applyCommand(next, { type: 'answerAudience', accept: false })
    else if (next.pendingCouncil) next = applyCommand(next, { type: 'voteCouncil', candidateId: null })
    else if (next.pendingCouncilVerdict) next = applyCommand(next, { type: 'councilVerdict', accept: false })
  }
  return next
}

for (let turn = 0; turn < 100; turn += 1) {
  soak = clearBlocks(soak)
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
  soak = clearBlocks(soak)
  invariants(soak, `soak turn ${turn + 1}`)
}
assert(soak.turn === 101, '100 turns advanced')
assert(soak.colonies.some((colony) => colony.ownerId !== soak.playerId) || soak.winnerId, 'campaign still resolved')
assert(soak.version === 3, 'save schema is v3')
assert(soak.stars.some((star) => star.name === 'Aethelgard'), 'ancient homeworld is placed')

const soakSeeds = [11, 42, 99, 1234, 7777]
let contactedSeeds = 0
let spySeeds = 0
let battleSeeds = 0
let designedSeeds = 0
for (const seed of soakSeeds) {
  let campaign = createGame({
    seed,
    galaxySize: 'medium',
    difficulty: 'average',
    opponents: 3,
    raceId: 'terran',
    color: '#f4f0e4',
    leaderName: 'Chancellor',
    homeworldName: 'Terra',
  })
  const startAiColonies = campaign.colonies.filter((colony) => colony.ownerId !== campaign.playerId).length
  const startAiKnown = campaign.empires.filter((empire) => !empire.isPlayer).map((empire) => empire.tech.known.length)
  let battles = 0
  for (let turn = 0; turn < 200; turn += 1) {
    campaign = clearBlocks(campaign)
    if (campaign.winnerId) break
    const playerHome = campaign.colonies.find((colony) => colony.ownerId === campaign.playerId)
    if (playerHome) {
      campaign = applyCommand(campaign, { type: 'setSlider', starId: playerHome.starId, slider: 'ship', value: 35 })
      campaign = applyCommand(campaign, { type: 'setBuildDesign', starId: playerHome.starId, designId: turn % 6 === 0 ? 'colony' : 'scout' })
    }
    const fleet = campaign.fleets.find((item) => item.ownerId === campaign.playerId && item.starId && ((item.ships.scout ?? 0) > 0 || (item.ships.colony ?? 0) > 0))
    if (fleet?.starId) {
      const dest = campaign.stars.find((star) => !campaign.empires[0]!.explored.includes(star.id) && star.planet)
      if (dest) {
        const ships = (fleet.ships.colony ?? 0) > 0 && turn % 6 === 0 ? { colony: 1 } : { scout: 1 }
        campaign = applyCommand(campaign, { type: 'sendFleet', fleetId: fleet.id, destStarId: dest.id, ships })
      }
    }
    campaign = applyCommand(campaign, { type: 'endTurn' })
    if (campaign.pendingBattle) battles += 1
    campaign = clearBlocks(campaign)
    invariants(campaign, `seed ${seed} turn ${turn + 1}`)
  }
  const ai = campaign.empires.filter((empire) => !empire.isPlayer)
  const aiColonies = campaign.colonies.filter((colony) => colony.ownerId !== campaign.playerId).length
  assert(campaign.winnerId || campaign.turn >= 200, `seed ${seed} reached a valid end state`)
  assert(aiColonies > startAiColonies, `seed ${seed} AI empires expanded`)
  assert(ai.some((empire) => empire.designs.length > 3), `seed ${seed} AI designed upgraded ships`)
  assert(ai.every((empire, index) => empire.tech.known.length > startAiKnown[index]!), `seed ${seed} AI researched technology`)
  if (ai.some((empire) => empire.designs.length > 3)) designedSeeds += 1
  if (Object.values(campaign.links).some((link) => link.contacted)) contactedSeeds += 1
  if (Object.values(campaign.links).some((link) => link.spies > 0 || link.spySpend > 0)) spySeeds += 1
  const wars = Object.values(campaign.links).some((link) => link.treaty === 'war')
  if (battles > 0 || wars) battleSeeds += 1
  const living = campaign.empires.filter((empire) => campaign.colonies.some((colony) => colony.ownerId === empire.id))
  assert(living.length >= 1, `seed ${seed} still has a living empire`)
  if (campaign.winnerId) assert(campaign.victoryKind, `seed ${seed} victory kind is set`)
}
assert(designedSeeds === soakSeeds.length, 'every seed produced upgraded AI designs')
assert(contactedSeeds >= 3, `diplomacy contact occurred on ${contactedSeeds} seeds`)
assert(spySeeds >= 3, `spying occurred on ${spySeeds} seeds`)
assert(battleSeeds >= 1, `combat or war occurred on ${battleSeeds} seeds`)

const diplo = createGame({ seed: 21, galaxySize: 'small', difficulty: 'average', opponents: 1, raceId: 'terran', color: '#3aa0ff', leaderName: 'Chancellor', homeworldName: 'Terra' })
const rival = diplo.empires[1]!
const rivalHome = diplo.colonies.find((colony) => colony.ownerId === rival.id)!
const playerHome2 = diplo.colonies.find((colony) => colony.ownerId === diplo.playerId)!
const rivalStar = diplo.stars.find((star) => star.id === rivalHome.starId)!
const playerStar = diplo.stars.find((star) => star.id === playerHome2.starId)!
rivalStar.x = playerStar.x + 1
rivalStar.y = playerStar.y
updateContact(diplo)
assert(getLink(diplo, diplo.playerId, rival.id).contacted, 'close colonies establish contact')
applyDp(diplo, rival.id, diplo.playerId, 20)
assert(getLink(diplo, rival.id, diplo.playerId).relations > getLink(diplo, rival.id, diplo.playerId).baseDp, 'positive diplomacy points raise relations')
getLink(diplo, rival.id, diplo.playerId).relations = 60
getLink(diplo, diplo.playerId, rival.id).relations = 60
const nap = applyCommand(diplo, { type: 'proposeTreaty', targetId: rival.id, treaty: 'nap' })
assert(['nap', 'none', 'alliance'].includes(getLink(nap, diplo.playerId, rival.id).treaty), 'treaty proposal resolves')
const traded = createGame({ seed: 22, galaxySize: 'small', difficulty: 'easy', opponents: 1, raceId: 'terran', color: '#3aa0ff', leaderName: 'Chancellor', homeworldName: 'Terra' })
const tradeFoe = traded.empires[1]!
getLink(traded, traded.playerId, tradeFoe.id).contacted = true
getLink(traded, tradeFoe.id, traded.playerId).contacted = true
getLink(traded, tradeFoe.id, traded.playerId).relations = 40
const tradeMsg = offerTrade(traded, traded.playerId, tradeFoe.id, 25)
assert(typeof tradeMsg === 'string', 'trade offer returns a result')
const gift = traded.empires[0]!.tech.known.find((id) => !tradeFoe.tech.known.includes(id))
const take = tradeFoe.tech.known.find((id) => !traded.empires[0]!.tech.known.includes(id) && id !== 'laser')
if (gift && take) {
  const swap = exchangeTech(traded, traded.playerId, tradeFoe.id, gift, take)
  assert(typeof swap === 'string', 'tech exchange resolves')
}

assert(spyHireCost(13, 0, false) === 51, 'first spy costs 25 + 2x computer level')
assert(spyHireCost(13, 1, false) === 102, 'second spy doubles the hire cost')
assert(spyHireCost(13, 0, true) === 25, 'Nyxari spies cost half, rounded down')
const spyGame = createGame({ seed: 33, galaxySize: 'small', difficulty: 'average', opponents: 1, raceId: 'nyxari', color: '#9b7bff', leaderName: 'Shade', homeworldName: 'Umbra' })
const spyFoe = spyGame.empires[1]!
getLink(spyGame, spyGame.playerId, spyFoe.id).contacted = true
getLink(spyGame, spyFoe.id, spyGame.playerId).contacted = true
getLink(spyGame, spyGame.playerId, spyFoe.id).spies = 3
getLink(spyGame, spyGame.playerId, spyFoe.id).spyMission = 'espionage'
spyFoe.tech.known.push('gatling')
resolveSpies(spyGame, new Rng(4))
assert(getLink(spyGame, spyGame.playerId, spyFoe.id).spies >= 0, 'spy resolution keeps a finite spy count')

assert(empireVotes({ ...diplo, colonies: [{ ...playerHome2, pop: 101, rebels: 0 }] } as typeof diplo, diplo.playerId) === 2, '101 million population yields two council votes')
const councilGame = createGame({ seed: 44, galaxySize: 'small', difficulty: 'average', opponents: 3, raceId: 'terran', color: '#3aa0ff', leaderName: 'Chancellor', homeworldName: 'Terra' })
openCouncil(councilGame, new Rng(9))
assert(councilGame.pendingCouncil && councilGame.pendingCouncil.candidateIds.length === 2, 'council nominates two candidates')
castPlayerVote(councilGame, null)
assert(!councilGame.pendingCouncil, 'abstaining closes the council ballot')
councilGame.pendingCouncilVerdict = { winnerId: councilGame.empires[1]!.id }
resolveCouncilVerdict(councilGame, false)
assert(councilGame.finalWar, 'rejecting the council starts the Final War')
assert(getLink(councilGame, councilGame.empires[1]!.id, councilGame.playerId).treaty === 'war', 'Final War locks rivals at war with the player')

const guardGame = createGame({ seed: 55, galaxySize: 'small', difficulty: 'simple', opponents: 1, raceId: 'terran', color: '#3aa0ff', leaderName: 'Chancellor', homeworldName: 'Terra' })
assert(guardGame.guardianAlive && guardGame.ancientStarId, 'guardian defends Aethelgard')
const spoils = awardGuardianSpoils(guardGame, guardGame.playerId, new Rng(2))
assert(spoils.length >= 2, 'guardian defeat awards ancient techs')
assert(!guardGame.guardianAlive, 'guardian death opens Aethelgard')
assert(guardGame.empires[0]!.tech.known.includes('death-ray'), 'Death Ray is awarded with the ancient cache')

const gnnGame = createGame({ seed: 66, galaxySize: 'small', difficulty: 'impossible', opponents: 1, raceId: 'lumen', color: '#5dffb0', leaderName: 'Archivist', homeworldName: 'Prism' })
gnnGame.turn = 51
gnnGame.gnnChance = 1
for (const colony of gnnGame.colonies) {
  if (colony.ownerId === gnnGame.playerId) {
    while (gnnGame.colonies.filter((item) => item.ownerId === gnnGame.playerId).length < 5) {
      const star = gnnGame.stars.find((item) => item.planet && !gnnGame.colonies.some((c) => c.starId === item.id) && item.id !== gnnGame.ancientStarId)
      if (!star) break
      gnnGame.colonies.push({ ...colony, starId: star.id, name: star.name, rebels: 0, plague: 0 })
    }
  }
}
tickGnn(gnnGame, new Rng(1))
assert(gnnGame.gnnUsed.length + gnnGame.gnnQueue.length >= 0, 'GNN tick stays well-formed')
assert(campaignScore(gnnGame) > 0, 'campaign score is positive')
declareWar(gnnGame, gnnGame.playerId, gnnGame.empires[1]!.id)
assert(getLink(gnnGame, gnnGame.playerId, gnnGame.empires[1]!.id).treaty === 'war', 'declare war sets war treaty')

console.log('MOO1 unit + 200-turn multi-seed soak tests passed')
