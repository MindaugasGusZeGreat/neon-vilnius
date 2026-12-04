// The player's lasting progress between missions: money, materials, blueprints,
// medkits, the skeletons and weapons you own and wear, their upgrade levels and
// what's damaged. Pure data rules, no drawing, so the hub screens (main.js) and
// later a Godot port can both use it.
import { CONFIG } from '../../data/config.js';
import { GEAR } from '../../data/gear.js';
import { SKELETONS, PATHS } from '../../data/skeletons.js';
import { TALENT_TREES } from '../../data/talents.js';
import { IMPLANTS } from '../../data/implants.js';
import { bagTotals } from './loot.js';
import { resolveLoadout } from './loadout.js';

export const MATERIALS = ['scrap', 'circuits', 'chips'];
// Everything a cost can ask for (eddies and blueprints live outside materials).
const COST_KEYS = ['eddies', 'blueprints', ...MATERIALS];

export function newProfile() {
  return {
    eddies: 0,
    materials: { scrap: 0, circuits: 0, chips: 0 },
    blueprints: 0,
    medkits: CONFIG.hub.startMedkits,
    owned: [...CONFIG.hub.startGear],   // skeleton and weapon ids
    skeleton: 'common',
    weapon: null,                        // null = the skeleton's own kit (common)
    levels: {},                          // id -> upgrade level (missing = 1)
    damaged: [],          // ids that were worn when you got knocked out
    missions: { done: 0, failed: 0 },
    xp: 0,
    talents: {},          // talentId -> rank (data/talents.js)
    implants: [],         // implant ids you've built
    installed: [],        // implant ids in the worn skeleton's slots
  };
}

/** Old (v4) profiles: one 'equipped' weapon and no skeletons. Keep what was owned. */
export function upgradeProfile(old) {
  const p = { ...newProfile(), ...old, materials: { ...newProfile().materials, ...(old.materials || {}) } };
  if (!p.owned.includes('common')) p.owned.unshift('common');
  if (!SKELETONS[p.skeleton]) p.skeleton = 'common';
  if (p.weapon === undefined) p.weapon = null;
  delete p.equipped;
  p.levels = p.levels || {};
  return p;
}

/** v5 -> v6: XP, talents and implants added (defaults fill them in). */
export function fillProfile(old) {
  return { ...newProfile(), ...old, materials: { ...newProfile().materials, ...(old.materials || {}) } };
}

export const isSkeleton = (id) => !!SKELETONS[id];
export const itemName = (id) => (SKELETONS[id] ? SKELETONS[id].name : GEAR[id] ? GEAR[id].name : id);
export const itemLevel = (p, id) => p.levels[id] || 1;

/** What a fight uses: skeleton + weapon + levels. */
export function loadout(p) {
  return resolveLoadout({ skeleton: p.skeleton, weapon: p.weapon, levels: p.levels, talents: p.talents, implants: p.installed });
}

/** The item that takes the damage on a knock-out (the weapon, or the common kit). */
export function wornId(p) { return loadout(p).id; }

/** Survived: everything in the bag becomes yours, and unused medkits come home. */
export function bankLoot(p, bag, medkitsUsed = 0, xp = 0) {
  const t = bagTotals(bag);
  addXp(p, xp + CONFIG.xp.extract);
  p.eddies += t.eddies || 0;
  p.blueprints += t.blueprints || 0;
  for (const m of MATERIALS) p.materials[m] += t[m] || 0;
  p.medkits = Math.max(0, p.medkits - medkitsUsed) + (t.medkits || 0);
  p.missions.done++;
  return t;
}

/** Knocked out: the bag and packed medkits are gone; what you wore comes back damaged. */
export function knockedOut(p, medkitsPacked = 0, xp = 0) {
  addXp(p, xp); // XP is kept even when knocked out (brief)
  const id = wornId(p);
  if (!p.damaged.includes(id)) p.damaged.push(id);
  p.medkits = Math.max(0, p.medkits - medkitsPacked);
  p.missions.failed++;
}

/** How many medkits you take on a hub mission. */
export function medkitsToPack(p) { return Math.min(p.medkits, CONFIG.hub.packMedkits); }

export function isDamaged(p, id) { return p.damaged.includes(id); }

/** 1 for gear in good shape, less for damaged gear. */
export function gearCondition(p, id = wornId(p)) {
  return isDamaged(p, id) ? CONFIG.hub.damagedStrength : 1;
}

export function repairCost() { return { ...CONFIG.hub.repair }; }

export function canAfford(p, cost) {
  return COST_KEYS.every((k) => have(p, k) >= (cost[k] || 0));
}

function have(p, k) {
  if (k === 'eddies') return p.eddies;
  if (k === 'blueprints') return p.blueprints;
  return p.materials[k];
}

function pay(p, cost) {
  p.eddies -= cost.eddies || 0;
  p.blueprints -= cost.blueprints || 0;
  for (const m of MATERIALS) p.materials[m] -= cost[m] || 0;
}

export function repair(p, id) {
  const cost = repairCost(id);
  if (!isDamaged(p, id) || !canAfford(p, cost)) return false;
  pay(p, cost);
  p.damaged = p.damaged.filter((g) => g !== id);
  return true;
}

// ------------------------------------------------------------ medkits
export function medkitCost() { return { ...CONFIG.craft.medkit }; }

export function craftMedkit(p) {
  if (!canAfford(p, medkitCost())) return false;
  pay(p, medkitCost());
  p.medkits++;
  return true;
}

// ------------------------------------------------------------ building new items
/** The next item to build on a path (null when the path is complete). */
export function nextOnPath(p, pathId) {
  return PATHS[pathId].items.find((id) => !p.owned.includes(id)) || null;
}

export function craftCost(id) {
  return { ...(isSkeleton(id) ? CONFIG.craft.skeleton : CONFIG.craft.weapon) };
}

export function craft(p, id) {
  const path = Object.keys(PATHS).find((k) => PATHS[k].items.includes(id));
  if (!path || nextOnPath(p, path) !== id || !canAfford(p, craftCost(id))) return false;
  pay(p, craftCost(id));
  p.owned.push(id);
  // Wear it straight away when it fits: a new skeleton replaces the common one,
  // a new weapon goes on if its skeleton is worn and the hands are free.
  if (isSkeleton(id) && p.skeleton === 'common') wear(p, id);
  else if (!isSkeleton(id) && SKELETONS[p.skeleton].weaponSlot === GEAR[id].slot && !p.weapon) wear(p, id);
  return true;
}

/** Money and parts given outright (Lizdeika's tutorial pay). */
export function addPay(p, pay) {
  p.eddies += pay.eddies || 0;
  p.blueprints += pay.blueprints || 0;
  for (const m of MATERIALS) p.materials[m] += pay[m] || 0;
}

/** Lizdeika's free skeleton after the tutorial (owner, 2026-12-04): the first item of a path, worn at once. */
export function claimFreeSkeleton(p, pathId) {
  const id = PATHS[pathId] && PATHS[pathId].items[0];
  if (!id || !isSkeleton(id)) return false;
  if (!p.owned.includes(id)) p.owned.push(id);
  return wear(p, id);
}

// ------------------------------------------------------------ upgrades
export function upgradeCost(p, id) {
  const next = itemLevel(p, id) + 1;
  return next > CONFIG.upgrade.maxLevel ? null : { ...CONFIG.upgrade.cost[next] };
}

export function upgrade(p, id) {
  const cost = upgradeCost(p, id);
  if (!p.owned.includes(id) || !cost || !canAfford(p, cost)) return false;
  pay(p, cost);
  p.levels[id] = itemLevel(p, id) + 1;
  return true;
}

// ------------------------------------------------------------ wearing
/** Weapons you own that fit a skeleton. */
export function weaponsFor(p, skeletonId) {
  const slot = SKELETONS[skeletonId].weaponSlot;
  return slot ? p.owned.filter((id) => GEAR[id] && GEAR[id].slot === slot) : [];
}

/** Wear a skeleton (keeps a fitting weapon) or a weapon (switches to its skeleton if you own it). */
export function wear(p, id) {
  if (!p.owned.includes(id)) return false;
  if (isSkeleton(id)) {
    p.skeleton = id;
    const fits = weaponsFor(p, id);
    if (!fits.includes(p.weapon)) p.weapon = fits[0] || null;
    trimImplants(p);
    return true;
  }
  if (!GEAR[id]) return false;
  const sk = Object.keys(SKELETONS).find((k) => SKELETONS[k].weaponSlot === GEAR[id].slot);
  if (!sk || !p.owned.includes(sk)) return false;
  p.skeleton = sk;
  p.weapon = id;
  trimImplants(p);
  return true;
}

// ------------------------------------------------------------ XP and levels
/** Total XP needed to reach a level (level 1 = 0). */
export function xpForLevel(lvl) {
  let total = 0, step = CONFIG.xp.first;
  for (let l = 2; l <= lvl; l++) { total += Math.round(step); step *= CONFIG.xp.growth; }
  return total;
}

export function playerLevel(p) {
  let l = 1;
  while (l < CONFIG.xp.maxLevel && p.xp >= xpForLevel(l + 1)) l++;
  return l;
}

/** Adds XP; returns how many levels were gained. */
export function addXp(p, xp) {
  const before = playerLevel(p);
  p.xp += Math.max(0, Math.round(xp));
  return playerLevel(p) - before;
}

// ------------------------------------------------------------ talents
const spentIn = (p, tree) => TALENT_TREES[tree].talents.reduce((n, t) => n + (p.talents[t.id] || 0), 0);
export const talentsSpent = (p) => Object.keys(TALENT_TREES).reduce((n, k) => n + spentIn(p, k), 0);
export const talentPoints = (p) => (playerLevel(p) - 1) * CONFIG.talents.pointsPerLevel - talentsSpent(p);
export const tierOpen = (p, tree, tier) => spentIn(p, tree) >= CONFIG.talents.tierPoints[tier];
export { spentIn as talentsSpentIn };

export function canLearn(p, tree, talentId) {
  const t = TALENT_TREES[tree].talents.find((x) => x.id === talentId);
  return !!t && talentPoints(p) > 0 && (p.talents[t.id] || 0) < t.max && tierOpen(p, tree, t.tier);
}

export function learn(p, tree, talentId) {
  if (!canLearn(p, tree, talentId)) return false;
  p.talents[talentId] = (p.talents[talentId] || 0) + 1;
  return true;
}

/** Free at the bed for now (owner, 2026-12-03). */
export function resetTalents(p) { p.talents = {}; }

// ------------------------------------------------------------ implants
export function implantSlots(p) {
  return CONFIG.implants.baseSlots + CONFIG.implants.slotsPerLevel * (itemLevel(p, p.skeleton) - 1);
}

/** Switching to a skeleton with fewer slots takes the extras out (no fee). */
function trimImplants(p) { p.installed = p.installed.slice(0, implantSlots(p)); }

export function implantCost() { return { ...CONFIG.implants.build }; }

export function buildImplant(p, id) {
  if (!IMPLANTS[id] || IMPLANTS[id].from || p.implants.includes(id) || !canAfford(p, implantCost())) return false;
  pay(p, implantCost());
  p.implants.push(id);
  if (p.installed.length < implantSlots(p)) p.installed.push(id);
  return true;
}

export function install(p, id) {
  if (!p.implants.includes(id) || p.installed.includes(id) || p.installed.length >= implantSlots(p)) return false;
  p.installed.push(id);
  return true;
}

export function removeImplant(p, id) {
  const cost = { ...CONFIG.implants.removeCost };
  if (!p.installed.includes(id) || !canAfford(p, cost)) return false;
  pay(p, cost);
  p.installed = p.installed.filter((x) => x !== id);
  return true;
}
