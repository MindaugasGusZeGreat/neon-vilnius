// Turns what you wear (skeleton + weapon + upgrade levels) into the one "gear"
// object a fight uses: resource, skills, HP and damage multiplier.
import { GEAR } from '../../data/gear.js';
import { SKELETONS, skeletonForWeapon } from '../../data/skeletons.js';
import { CONFIG } from '../../data/config.js';

export function resolveLoadout({ skeleton = 'common', weapon = null, levels = {} } = {}) {
  const sk = SKELETONS[skeleton] || SKELETONS.common;
  const kitOnly = !sk.weaponSlot || !weapon || !GEAR[weapon] || GEAR[weapon].slot !== sk.weaponSlot;
  const gearId = kitOnly ? (sk.kit || 'common') : weapon;
  const base = GEAR[gearId];
  const up = CONFIG.upgrade;
  const wl = levels[gearId] || 1;
  const sl = levels[skeleton] || 1;
  const extraRes = up.resourceLevels.filter((l) => wl >= l).length * (base.resource === 'ram' ? up.ramPerStep : 1);
  const skills = base.skills.slice();
  if (!kitOnly && sk.skill) skills.push({ ...sk.skill, fromSkeleton: true });
  return {
    id: gearId, skeleton: kitOnly && !sk.weaponSlot ? skeleton : skeleton,
    name: kitOnly ? sk.name : `${GEAR[gearId].name} · ${sk.name}`,
    slot: base.slot, resource: base.resource, max: base.max + extraRes, regen: base.regen || 0,
    skills,
    hp: Math.round(sk.hp * (1 + up.hpPerLevel * (sl - 1))),
    dmgMult: 1 + up.damagePerLevel * (wl - 1),
    level: wl, skeletonLevel: sl,
  };
}

/** Free play / tests: a weapon id on its matching skeleton, level 1. */
export function loadoutForGear(gearId) {
  return resolveLoadout({ skeleton: skeletonForWeapon(gearId, GEAR), weapon: gearId });
}
