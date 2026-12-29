import { canColonize, colonyAt, createBattle, createGame, dist, quoteDesign, resolveInvasion, type GameState } from '../sim'

function armedGame(): GameState {
  const state = createGame({
    seed: 42,
    galaxySize: 'small',
    difficulty: 'average',
    opponents: 1,
    raceId: 'aetheri',
    color: '#6ec8ff',
    leaderName: 'Chancellor',
    homeworldName: 'Aerie',
  })
  const player = state.empires[0]!
  const foe = state.empires[1]!
  foe.raceId = 'varkhul'
  foe.color = '#ff6b4a'
  player.tech.known.push(
    'nuclear-missile',
    'nuclear-bomb',
    'fusion-bomb',
    'antimatter-bomb',
    'omega-bomb',
    'spores',
    'battle-scanner',
    'laser',
    'plasma',
  )
  foe.tech.known.push('nuclear-missile', 'laser')
  const cruiser = quoteDesign(
    player,
    {
      name: 'Aetheri Cruiser',
      hull: 'large',
      computer: 2,
      shield: 1,
      ecm: 0,
      armor: 'titanium',
      engine: 2,
      maneuver: 2,
      weapons: [
        { id: 'laser', count: 2, heavy: false },
        { id: 'plasma', count: 1, heavy: false },
        { id: 'nuclear-missile', count: 2, heavy: false },
        { id: 'nuclear-bomb', count: 2, heavy: false },
      ],
      specials: ['battle-scanner'],
    },
    'demo-cruiser',
  )
  player.designs.push({ ...cruiser, legal: true, id: 'demo-cruiser' })
  const foeCruiser = quoteDesign(
    foe,
    {
      name: 'Varkhul Cruiser',
      hull: 'large',
      computer: 2,
      shield: 1,
      ecm: 0,
      armor: 'titanium',
      engine: 2,
      maneuver: 2,
      weapons: [
        { id: 'laser', count: 2, heavy: false },
        { id: 'nuclear-missile', count: 2, heavy: false },
      ],
      specials: [],
    },
    'foe-cruiser',
  )
  foe.designs.push({ ...foeCruiser, legal: true, id: 'foe-cruiser' })
  return state
}

export function createCombatDemo(): GameState {
  const state = armedGame()
  const foe = state.empires[1]!
  const foeHome = state.colonies.find((colony) => colony.ownerId === foe.id)!
  foeHome.bases = 8
  foeHome.planetShield = 5
  const playerFleet = state.fleets.find((fleet) => fleet.ownerId === state.playerId)!
  playerFleet.starId = foeHome.starId
  playerFleet.ships = { fighter: 4, 'demo-cruiser': 1 }
  const foeFleet = state.fleets.find((fleet) => fleet.ownerId === foe.id && fleet.starId === foeHome.starId)
  if (foeFleet) foeFleet.ships = { fighter: 3, 'foe-cruiser': 1 }
  createBattle(state, foeHome.starId, state.playerId, foe.id)
  const battle = state.pendingBattle
  if (battle) {
    for (const stack of battle.stacks) {
      if (stack.designId === 'planet' || stack.designId === 'base') continue
      stack.x = stack.ownerId === state.playerId ? 0 : 9
      stack.moved = false
      stack.fired = false
      stack.done = false
    }
    const playerStack = battle.stacks.find((stack) => stack.ownerId === state.playerId && stack.designId !== 'planet')
    const foeStack = battle.stacks.find((stack) => stack.ownerId === foe.id && stack.designId !== 'planet' && stack.designId !== 'base')
    if (playerStack) battle.activeId = playerStack.id
    if (playerStack && foeStack) {
      battle.fx.push(
        { kind: 'beam', fromX: playerStack.x, fromY: playerStack.y, toX: foeStack.x, toY: foeStack.y, hit: true, weaponId: 'laser' },
        { kind: 'missile', fromX: playerStack.x, fromY: playerStack.y + 1, toX: foeStack.x, toY: foeStack.y, hit: true, weaponId: 'nuclear-missile' },
      )
      battle.missiles.push({
        id: 'demo-missile',
        ownerId: state.playerId,
        targetId: foeStack.id,
        x: 4,
        y: playerStack.y,
        speed: 2,
        ttl: 2,
        damage: 4,
        attack: 1,
        tier: 0,
        kind: 'missile',
        weaponId: 'nuclear-missile',
      })
    }
  }
  return state
}

export function createBombardDemo(): GameState {
  const state = armedGame()
  const player = state.empires[0]!
  const foe = state.empires[1]!
  const foeHome = state.colonies.find((colony) => colony.ownerId === foe.id)!
  foeHome.bases = 3
  foeHome.pop = 42
  foeHome.factories = 28
  const playerFleet = state.fleets.find((fleet) => fleet.ownerId === state.playerId)!
  playerFleet.starId = foeHome.starId
  const bomber = quoteDesign(
    player,
    {
      name: 'Aetheri Bomber',
      hull: 'large',
      computer: 2,
      shield: 1,
      ecm: 0,
      armor: 'titanium',
      engine: 2,
      maneuver: 2,
      weapons: [
        { id: 'fusion-bomb', count: 2, heavy: false },
        { id: 'antimatter-bomb', count: 1, heavy: false },
        { id: 'omega-bomb', count: 1, heavy: false },
        { id: 'nuclear-bomb', count: 1, heavy: false },
      ],
      specials: [],
    },
    'demo-bomber',
  )
  player.designs.push({ ...bomber, legal: true, id: 'demo-bomber' })
  playerFleet.ships = { 'demo-cruiser': 1, 'demo-bomber': 1, fighter: 2 }
  state.fleets = state.fleets.filter((fleet) => fleet.ownerId === state.playerId || fleet.starId !== foeHome.starId)
  state.pendingBombard = { starId: foeHome.starId, attackerId: state.playerId }
  state.selectedStarId = foeHome.starId
  return state
}

export function invadeDemoResult(): 'win' | 'lose' | null {
  if (typeof window === 'undefined') return null
  const result = new URLSearchParams(window.location.search).get('result')
  if (result === 'win' || result === 'lose') return result
  return null
}

export function createInvadeDemo(): GameState {
  const state = armedGame()
  const player = state.empires[0]!
  const foe = state.empires[1]!
  const foeHome = state.colonies.find((colony) => colony.ownerId === foe.id)!
  foeHome.bases = 0
  foeHome.factories = 36
  foeHome.name = 'Kronos'
  player.tech.known.push('armor-duralloy', 'suits', 'hand-laser')
  foe.tech.known.push('gatling', 'computer-2', 'armor-zortrium', 'exo', 'hand-laser')
  const outcome = invadeDemoResult()
  if (outcome === 'lose') {
    foeHome.pop = 72
    foe.raceId = 'ursari'
  } else {
    foeHome.pop = 8
  }
  const troops = outcome === 'lose' ? 6 : 40
  const report = resolveInvasion(state, foeHome.starId, state.playerId, troops)
  if (outcome === 'win' && !report.captured) {
    report.captured = true
    report.attackerLeft = Math.max(1, report.attackerLeft)
    report.defenderLeft = 0
  }
  if (outcome === 'lose' && report.captured) {
    report.captured = false
    report.attackerLeft = 0
    report.defenderLeft = Math.max(1, foeHome.pop)
    const colony = state.colonies.find((item) => item.starId === foeHome.starId)
    if (colony) {
      colony.ownerId = foe.id
      colony.pop = report.defenderLeft
    }
  }
  if (report.captured && report.salvage.length === 0) report.salvage = ['Gatling Laser', 'Zortrium Armor']
  state.pendingInvasion = report
  state.selectedStarId = foeHome.starId
  return state
}

export function createLandingDemo(): GameState {
  const state = createGame({
    seed: 42,
    galaxySize: 'small',
    difficulty: 'average',
    opponents: 1,
    raceId: 'lumen',
    color: '#2ee6c5',
    leaderName: 'Archivist',
    homeworldName: 'Prism',
  })
  const player = state.empires[0]!
  const dest = state.stars.find((star) => star.planet && !colonyAt(state, star.id) && canColonize(player, star) && !star.orion)
  const fleet = state.fleets.find((item) => item.ownerId === state.playerId)
  if (dest && fleet) {
    fleet.starId = dest.id
    fleet.destStarId = null
    fleet.x = dest.x
    fleet.y = dest.y
    fleet.ships = { colony: 1 }
    fleet.arrived = true
    state.pendingColonize = { starId: dest.id, fleetId: fleet.id }
    state.selectedStarId = dest.id
    if (dest.planet) dest.planet.environment = 'minimal'
    dest.name = 'Tyr'
  }
  return state
}

export function landingDemoStartsLanded(): boolean {
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('landed') === '1'
}

export function createGalaxyDemo(): GameState {
  const state = createGame({
    seed: 42,
    galaxySize: 'medium',
    difficulty: 'average',
    opponents: 4,
    raceId: 'terran',
    color: '#3a8cff',
    leaderName: 'Chancellor',
    homeworldName: 'Terra',
  })
  const player = state.empires[0]!
  const homeColony = state.colonies.find((colony) => colony.ownerId === player.id)
  const home = state.stars.find((star) => star.id === homeColony?.starId) ?? state.stars[0]!
  const nearby = [...state.stars]
    .filter((star) => star.id !== home.id)
    .sort((a, b) => dist(home, a) - dist(home, b))
  for (const star of nearby.slice(0, 8)) {
    if (!player.explored.includes(star.id)) player.explored.push(star.id)
  }
  nearby.slice(0, 4).forEach((star, index) => {
    const foe = state.empires[index + 1]
    if (foe) {
      const fleet = state.fleets.find((item) => item.ownerId === foe.id && item.starId)
      if (fleet) {
        fleet.starId = star.id
        fleet.x = star.x
        fleet.y = star.y
        fleet.destStarId = null
        fleet.fromStarId = null
      }
    }
    state.fleets.push({
      id: `demo-escort-${index}`,
      ownerId: player.id,
      starId: star.id,
      destStarId: null,
      fromStarId: null,
      x: star.x,
      y: star.y,
      ships: { scout: 2, colony: index === 0 ? 1 : 0 },
      remaining: 0,
      speed: 2,
      arrived: false,
    })
  })
  const dest = nearby[1] ?? nearby[0]
  if (dest) {
    state.fleets.push({
      id: 'demo-transport',
      ownerId: player.id,
      starId: null,
      destStarId: dest.id,
      fromStarId: home.id,
      x: (home.x + dest.x) / 2,
      y: (home.y + dest.y) / 2,
      ships: { transport: 12 },
      remaining: 2,
      speed: 1,
      arrived: false,
    })
    state.fleets.push({
      id: 'demo-transit',
      ownerId: player.id,
      starId: null,
      destStarId: dest.id,
      fromStarId: home.id,
      x: home.x * 0.4 + dest.x * 0.6,
      y: home.y * 0.4 + dest.y * 0.6,
      ships: { scout: 3 },
      remaining: 1,
      speed: 2,
      arrived: false,
    })
  }
  state.selectedStarId = home.id
  return state
}

export function demoKindFromUrl(): 'combat' | 'bombard' | 'invade' | 'landing' | 'galaxy' | null {
  if (typeof window === 'undefined') return null
  const params = new URLSearchParams(window.location.search)
  const demo = params.get('demo') ?? params.get('cinema')
  if (demo === 'combat' || demo === 'tactical') return 'combat'
  if (demo === 'bombard' || demo === 'assault' || demo === '1') return 'bombard'
  if (demo === 'invade' || demo === 'invasion') return 'invade'
  if (demo === 'landing' || demo === 'colonize') return 'landing'
  if (demo === 'galaxy' || demo === 'map') return 'galaxy'
  return null
}
