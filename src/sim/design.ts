import {
  ARMOR_BY_ID,
  COMPONENT_BY_ID,
  COMPUTER_BY_ID,
  HULL_BY_ID,
  WEAPON_MOD_BY_ID,
  isChassisStyle,
} from '../data'
import type { ArmorId, ComponentId, ComputerId, HullId, WeaponModId } from '../data'
import type { ShipDesign, WeaponBank } from './types'

const WEAPON_MODS: WeaponModId[] = ['heavyMount', 'pointDefense', 'armorPiercing', 'arc360', 'autoFire']

function isWeaponId(id: string): id is ComponentId {
  return COMPONENT_BY_ID[id as ComponentId]?.kind === 'weapon'
}

function cleanMods(mods: WeaponModId[] | undefined): WeaponModId[] {
  const seen = new Set<WeaponModId>()
  const next: WeaponModId[] = []
  for (const mod of mods ?? []) {
    if (!WEAPON_MODS.includes(mod) || seen.has(mod)) continue
    seen.add(mod)
    next.push(mod)
  }
  return next
}

export function banksFromWeapons(weapons: ComponentId[]): WeaponBank[] {
  const banks: WeaponBank[] = []
  for (const weaponId of weapons) {
    if (!isWeaponId(weaponId)) continue
    const last = banks[banks.length - 1]
    if (last && last.weaponId === weaponId && last.mods.length === 0) last.count += 1
    else banks.push({ weaponId, count: 1, mods: [] })
  }
  return banks
}

export function flattenBanks(banks: WeaponBank[]): ComponentId[] {
  const weapons: ComponentId[] = []
  for (const bank of banks) {
    const count = Math.max(0, Math.floor(bank.count))
    for (let i = 0; i < count; i += 1) weapons.push(bank.weaponId)
  }
  return weapons
}

export function designBanks(design: ShipDesign): WeaponBank[] {
  if (design.weaponBanks && design.weaponBanks.length > 0) {
    return design.weaponBanks
      .filter((bank) => isWeaponId(bank.weaponId) && bank.count > 0)
      .slice(0, 4)
      .map((bank) => ({
        weaponId: bank.weaponId,
        count: Math.max(1, Math.min(40, Math.floor(bank.count))),
        mods: cleanMods(bank.mods),
      }))
  }
  return banksFromWeapons(design.weapons ?? [])
}

export function normalizeDesign(design: ShipDesign): ShipDesign {
  const hullId: HullId = HULL_BY_ID[design.hullId] ? design.hullId : 'scout'
  const banks = hullId === 'colony' || hullId === 'outpost' ? [] : designBanks({ ...design, hullId })
  const armor: ArmorId = design.armor && ARMOR_BY_ID[design.armor] ? design.armor : 'titanium'
  const computer: ComputerId = design.computer && COMPUTER_BY_ID[design.computer] ? design.computer : 'none'
  const drive = COMPONENT_BY_ID[design.drive]?.kind === 'drive' ? design.drive : 'drive1'
  const shield = design.shield && COMPONENT_BY_ID[design.shield]?.kind === 'shield' ? design.shield : null
  const specials = (design.specials ?? []).filter((id) => COMPONENT_BY_ID[id]?.kind === 'special')
  return {
    id: design.id,
    name: design.name?.trim() || `Custom ${hullId}`,
    hullId,
    weapons: flattenBanks(banks),
    weaponBanks: banks,
    shield,
    drive,
    specials:
      hullId === 'colony'
        ? specials.includes('colonyModule')
          ? specials
          : ['colonyModule', ...specials]
        : hullId === 'outpost'
          ? specials.includes('outpostModule')
            ? specials
            : ['outpostModule', ...specials]
          : specials,
    chassisStyle: isChassisStyle(design.chassisStyle) ? design.chassisStyle : 0,
    armor,
    computer,
  }
}

export function battlePodSpace(hullId: HullId): number {
  return Math.max(8, Math.round(HULL_BY_ID[hullId].space * 0.12))
}

export function bankSpaceCost(bank: WeaponBank): { space: number; cost: number } {
  const weapon = COMPONENT_BY_ID[bank.weaponId]
  let spaceMul = 1
  let costMul = 1
  for (const modId of bank.mods) {
    const mod = WEAPON_MOD_BY_ID[modId]
    spaceMul *= mod.spaceMul
    costMul *= mod.costMul
  }
  return {
    space: weapon.space * bank.count * spaceMul,
    cost: weapon.cost * bank.count * costMul,
  }
}

export function bankCombatStats(bank: WeaponBank, beamFocus: boolean, combatBonus: number) {
  const weapon = COMPONENT_BY_ID[bank.weaponId]
  let damageMul = 1
  let range = weapon.range ?? 8
  for (const modId of bank.mods) {
    const mod = WEAPON_MOD_BY_ID[modId]
    damageMul *= mod.damageMul
    range = range * mod.rangeMul + mod.rangeDelta
  }
  const focus = beamFocus && weapon.beam ? 1.25 : 1
  const damage = (weapon.damage ?? 0) * damageMul * focus * combatBonus
  return {
    damage,
    range: Math.max(2, Math.round(range)),
    bombard: (weapon.bombard ?? 0) * damageMul * focus,
    shots: bank.count * (bank.mods.includes('autoFire') ? 2 : 1),
  }
}
