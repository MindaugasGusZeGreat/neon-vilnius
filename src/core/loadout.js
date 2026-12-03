// Turns what you wear (skeleton + weapon + upgrade levels + talents + implants)
// into the one "gear" object a fight uses: resource, skills, HP, damage
// multiplier and the extra mods the combat rules read (state.gear.mods).
import { GEAR } from '../../data/gear.js';
import { SKELETONS, skeletonForWeapon } from '../../data/skeletons.js';
import { TALENT_TREES } from '../../data/talents.js';
import { IMPLANTS } from '../../data/implants.js';
import { CONFIG } from '../../data/config.js';

export const MOD_KEYS = ['hpPct', 'dmgPct', 'unawarePct', 'startBlock', 'move', 'res', 'regen', 'aimPct', 'takenPct', 'hackRange'];
const emptyMods = () => Object.fromEntries(MOD_KEYS.map((k) => [k, 0]));

function addMods(into, mods, times = 1) {
  for (const [k, v] of Object.entries(mods)) into[k] = (into[k] || 0) + v * times;
}

/**
 * Talents of the worn skeleton's tree + installed implants, summed.
 * talents: { talentId: rank }, implants: [implantId], resource: what the gear spends.
 */
export function collectMods({ skeleton, talents = {}, implants = [], resource }) {
  const mods = emptyMods();
  for (const tree of Object.values(TALENT_TREES)) {
    if (tree.skeleton !== skeleton) continue; // a tree only works on its own skeleton
    for (const t of tree.talents) if (talents[t.id]) addMods(mods, t.per, Math.min(talents[t.id], t.max));
  }
  for (const id of implants) {
    const imp = IMPLANTS[id];
    if (imp && (!imp.when || imp.when === resource)) addMods(mods, imp.mods);
  }
  return mods;
}

export function resolveLoadout({ skeleton = 'common', weapon = null, levels = {}, talents = {}, implants = [] } = {}) {
  const sk = SKELETONS[skeleton] || SKELETONS.common;
  const kitOnly = !sk.weaponSlot || !weapon || !GEAR[weapon] || GEAR[weapon].slot !== sk.weaponSlot;
  const gearId = kitOnly ? (sk.kit || 'common') : weapon;
  const base = GEAR[gearId];
  const up = CONFIG.upgrade;
  const wl = levels[gearId] || 1;
  const sl = levels[skeleton] || 1;
  const mods = collectMods({ skeleton, talents, implants, resource: base.resource });
  const extraRes = up.resourceLevels.filter((l) => wl >= l).length * (base.resource === 'ram' ? up.ramPerStep : 1);
  const skills = base.skills.map((d) => (d.type === 'hack' && mods.hackRange ? { ...d, range: d.range + mods.hackRange } : d));
  if (!kitOnly && sk.skill) skills.push({ ...sk.skill, fromSkeleton: true });
  return {
    id: gearId, skeleton,
    name: kitOnly ? sk.name : `${GEAR[gearId].name} · ${sk.name}`,
    slot: base.slot, resource: base.resource,
    max: base.max + extraRes + mods.res,
    regen: (base.regen || 0) + mods.regen,
    skills,
    hp: Math.round(sk.hp * (1 + up.hpPerLevel * (sl - 1)) * (1 + mods.hpPct / 100)),
    dmgMult: (1 + up.damagePerLevel * (wl - 1)) * (1 + mods.dmgPct / 100),
    mods,
    level: wl, skeletonLevel: sl,
  };
}

/** Free play / tests: a weapon id on its matching skeleton, level 1, no talents or implants. */
export function loadoutForGear(gearId) {
  return resolveLoadout({ skeleton: skeletonForWeapon(gearId, GEAR), weapon: gearId });
}
