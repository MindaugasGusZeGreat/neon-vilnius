// The player's lasting progress between missions: money, materials, the gear
// you own and wear, and what's damaged. Pure data rules, no drawing, so the hub
// screen (main.js) and later a Godot port can both use it.
import { CONFIG } from '../../data/config.js';
import { GEAR } from '../../data/gear.js';
import { bagTotals } from './loot.js';

export const MATERIALS = ['scrap', 'circuits', 'chips'];

export function newProfile() {
  return {
    eddies: 0,
    materials: { scrap: 0, circuits: 0, chips: 0 },
    owned: [...CONFIG.hub.startGear],
    equipped: CONFIG.hub.startGear[0],
    damaged: [],          // gear ids that were equipped when you got knocked out
    missions: { done: 0, failed: 0 },
  };
}

/** Survived: everything in the bag becomes yours. Returns the totals added. */
export function bankLoot(p, bag) {
  const t = bagTotals(bag);
  p.eddies += t.eddies || 0;
  for (const m of MATERIALS) p.materials[m] += t[m] || 0;
  p.missions.done++;
  return t;
}

/** Knocked out: the bag is already gone; the gear you wore comes back damaged. */
export function knockedOut(p) {
  if (!p.damaged.includes(p.equipped)) p.damaged.push(p.equipped);
  p.missions.failed++;
}

export function isDamaged(p, gearId) { return p.damaged.includes(gearId); }

/** 1 for gear in good shape, less for damaged gear. */
export function gearCondition(p, gearId) {
  return isDamaged(p, gearId) ? CONFIG.hub.damagedStrength : 1;
}

export function repairCost() { return { ...CONFIG.hub.repair }; }

export function canAfford(p, cost) {
  return p.eddies >= (cost.eddies || 0) && MATERIALS.every((m) => p.materials[m] >= (cost[m] || 0));
}

export function repair(p, gearId) {
  const cost = repairCost(gearId);
  if (!isDamaged(p, gearId) || !canAfford(p, cost)) return false;
  p.eddies -= cost.eddies || 0;
  for (const m of MATERIALS) p.materials[m] -= cost[m] || 0;
  p.damaged = p.damaged.filter((g) => g !== gearId);
  return true;
}

export function equip(p, gearId) {
  if (!p.owned.includes(gearId) || !GEAR[gearId]) return false;
  p.equipped = gearId;
  return true;
}
