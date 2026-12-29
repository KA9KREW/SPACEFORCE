import { WEAPON_BY_ID } from '../data'
import { colonyAt, empireById } from './query'
import { Rng } from './rng'
import { battleComputer, bestMissileId, transportHits } from './techEffects'
import type { GameState } from './types'

const MAX_TRANS_DMG = 32000

type ShotBag = Record<string, number>

function addShots(bag: ShotBag, weaponId: string, shots: number): void {
  if (shots <= 0 || !WEAPON_BY_ID[weaponId]) return
  bag[weaponId] = (bag[weaponId] ?? 0) + shots
}

function weaponShots(weaponId: string, mounts: number, ships: number, speed: number): number {
  const weapon = WEAPON_BY_ID[weaponId]
  if (!weapon || weapon.kind === 'bomb' || weapon.kind === 'bio') return 0
  let shots = ships * mounts * Math.max(1, weapon.shots) * Math.max(1, weapon.volley)
  shots = Math.min(shots, MAX_TRANS_DMG)
  if (weapon.kind === 'missile' || weapon.kind === 'torpedo') shots = Math.floor(shots / 2)
  return Math.floor((shots * 2) / Math.max(1, speed))
}

/**
 * 1oom `game_turn_transport_shoot`: missile bases fire 24 shots each; orbiting
 * warships add their racks. Bombs and bio weapons do nothing to transports.
 */
export function transportsShotDown(
  state: GameState,
  starId: string,
  invaderId: string,
  transports: number,
  speed: number,
): number {
  const colony = colonyAt(state, starId)
  const invader = empireById(state, invaderId)
  if (!colony || !invader || transports <= 0) return 0
  const rng = new Rng(state.rngState)
  const hp = Math.max(1, transportHits(invader))
  const totalHp = hp * transports
  let killed = 0
  const shooters = new Set<string>()
  if (colony.ownerId !== invaderId) shooters.add(colony.ownerId)
  for (const fleet of state.fleets) {
    if (fleet.starId !== starId || fleet.ownerId === invaderId) continue
    if (Object.entries(fleet.ships).some(([id, n]) => id !== 'transport' && n > 0)) shooters.add(fleet.ownerId)
  }
  for (const shooterId of shooters) {
    const shooter = empireById(state, shooterId)
    if (!shooter) continue
    const bag: ShotBag = {}
    const bases = shooterId === colony.ownerId ? colony.bases : 0
    if (bases > 0) addShots(bag, bestMissileId(shooter), bases * 24)
    let bestComp = 0
    for (const fleet of state.fleets) {
      if (fleet.ownerId !== shooterId || fleet.starId !== starId) continue
      for (const [designId, count] of Object.entries(fleet.ships)) {
        if (count <= 0 || designId === 'transport') continue
        const design = shooter.designs.find((item) => item.id === designId)
        if (!design) continue
        bestComp = Math.max(bestComp, design.computer)
        for (const mount of design.weapons) {
          addShots(bag, mount.id, weaponShots(mount.id, mount.count, count, speed))
        }
      }
    }
    if (bases > 0) bestComp = Math.max(bestComp, battleComputer(shooter))
    const complevel = Math.max(1, Math.min(20, (bestComp - Math.max(1, speed)) * 2 + 12))
    let totalDmg = 0
    for (const [weaponId, rawShots] of Object.entries(bag)) {
      const weapon = WEAPON_BY_ID[weaponId]
      if (!weapon || rawShots <= 0) continue
      if (weapon.min === weapon.max) {
        for (let n = 0; n < rawShots; n += 1) {
          if (rng.int(1, 20) <= complevel) totalDmg += weapon.max
        }
      } else {
        const shots = Math.floor((complevel * rawShots) / 20)
        const range = weapon.max - weapon.min + 1
        for (let n = 0; n < shots; n += 1) {
          const dmg = rng.int(1, range) + weapon.min - 1
          if (dmg > 0) totalDmg += dmg
        }
      }
      if (totalDmg >= totalHp) break
    }
    killed += Math.min(1000, Math.floor(totalDmg / hp))
    if (killed >= transports) break
  }
  state.rngState = rng.state
  return Math.max(0, Math.min(transports, killed))
}
