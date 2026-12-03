// Cyber-skeletons: the body frame you wear. The common skeleton is what you
// start with (tutorial); at the hub you build specialist skeletons with
// blueprints and materials (owner decisions 2026-12-03).
//
// A skeleton gives your HP and one skeleton skill (paid with the weapon's
// resource), and decides which weapons you can wear (weaponSlot). In a fight
// you get the weapon's 4 skills + the skeleton skill. The common skeleton has
// its own fixed kit (data/gear.js 'common') and can't wear weapons.
export const SKELETONS = {
  common: {
    name: 'Common Skeleton', direction: null, hp: 40, kit: 'common',
    desc: 'Cheap and unregistered. Basic punch, pistol, hack and armor. Wears no weapons.',
  },
  chrome: {
    name: 'Chrome Skeleton', direction: 'chrome', hp: 50, weaponSlot: 'arms',
    desc: 'Heavy chrome frame for close fighting. More HP; wears melee arms.',
    skill: { name: 'Plating', type: 'defence', cost: 1, target: 'self', noise: 'quiet', icon: 'icon_shield',
      effects: [{ op: 'block', amount: 8 }] },
  },
  ballistic: {
    name: 'Ballistic Skeleton', direction: 'ballistic', hp: 42, weaponSlot: 'gun',
    desc: 'Stabilised frame with smart reflexes. Wears guns.',
    skill: { name: 'Reflex Step', type: 'movement', cost: 1, target: 'self', noise: 'quiet', icon: 'icon_move',
      effects: [{ op: 'move', amount: 2 }, { op: 'block', amount: 3 }] },
  },
  netrunner: {
    name: 'Netrunner Skeleton', direction: 'netrunner', hp: 38, weaponSlot: 'head',
    desc: 'Light frame wired for the net. Wears hacking decks.',
    skill: { name: 'Ghost Signal', type: 'utility', cost: 2, target: 'self', noise: 'quiet', icon: 'icon_ghost',
      effects: [{ op: 'block', amount: 4 }, { op: 'vanish' }] },
  },
};

// Unlock paths: blueprints open the next item along a direction (owner pick:
// a fixed order, you choose which direction to push).
export const PATHS = {
  chrome: { label: 'Chrome (melee)', items: ['chrome', 'blades', 'fists'] },
  ballistic: { label: 'Ballistic (guns)', items: ['ballistic', 'shotgun', 'machinegun', 'sniper'] },
  netrunner: { label: 'Netrunner (hacking)', items: ['netrunner', 'hacking'] },
};

/** The skeleton a weapon belongs on (free play picks it automatically). */
export function skeletonForWeapon(weaponId, gear) {
  if (!weaponId || weaponId === 'common') return 'common';
  const slot = gear[weaponId] && gear[weaponId].slot;
  return Object.keys(SKELETONS).find((k) => SKELETONS[k].weaponSlot === slot) || 'common';
}
