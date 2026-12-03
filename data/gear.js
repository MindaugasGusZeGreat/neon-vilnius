// Combat gear. For now the player picks ONE style before a fight; later this
// becomes real equipment chosen in the hub's inventory.
// Adding a weapon or implant = adding one entry here. Each has 4 skills.
//
// Gear fields:
//   name, slot ('kit' | 'arms' | 'gun' | 'head'), desc
//   resource  what its skills spend:
//     energy  melee arms: refills FULLY every turn
//     ammo    guns: a fresh magazine every turn
//     ram     hacking chip: max is the pool, regen is added every turn
//   max, regen (ram only)
//   skills    list of 4 skills
// Guns get STEADY AIM: +30% damage while you haven't moved yet this turn
// (config.js guns.steadyAimBonus). Shoot first, then move.
//
// Skill fields:
//   name     shown on the button
//   type     'attack' | 'hack' | 'defence' | 'utility'
//   cost     how much of the gear's resource it uses
//   target   'enemy' (tap an enemy) or 'self'
//   range    max distance in squares (straight steps; enemy skills only)
//   los      true = needs line of sight (walls block). Hacks go through walls.
//   noise    'quiet' or 'loud' (loud alerts every enemy nearby)
//   icon     image name from data/assets.js
//   effects  what it does, in order:
//     { op:'damage', amount, hits }     hit the target (hits = repeat count)
//     { op:'splash', amount, radius }   also hit enemies near the target (radius 1 = next to it)
//     { op:'around', effects:[...] }    apply these effects to every enemy next to you
//     { op:'push' }                     knock the target 1 square away (into a wall = +4 damage)
//     { op:'dash' }                     jump next to the target first (needs a free square)
//     { op:'block', amount }            gain block until your next turn
//     { op:'status', status, amount }   burn | freeze | poison | stun
//     { op:'move', amount }             extra movement this turn
//     { op:'vanish' }                   enemies that can't see you lose track
export const GEAR = {
  // ---------------------------------------------------------------- common skeleton kit
  // The cheap default skeleton's built-in kit (tutorial and new players): a bit
  // of everything, weaker than any specialist weapon. Can't wear weapons.
  common: {
    name: 'Common Skeleton', slot: 'kit', resource: 'energy', max: 3,
    desc: '3 energy. A cheap skeleton with a basic kit: punch, pistol, a simple hack and armor.',
    skills: [
      { name: 'Punch', type: 'attack', cost: 1, target: 'enemy', range: 1, los: true, noise: 'quiet', icon: 'icon_fist',
        effects: [{ op: 'damage', amount: 8 }] },
      { name: 'Pistol', type: 'attack', cost: 1, target: 'enemy', range: 5, los: true, noise: 'loud', icon: 'icon_shot',
        effects: [{ op: 'damage', amount: 6 }] },
      { name: 'Simple Hack', type: 'hack', cost: 2, target: 'enemy', range: 4, los: false, noise: 'quiet', icon: 'icon_hack',
        effects: [{ op: 'damage', amount: 5 }, { op: 'status', status: 'stun', amount: 1 }] },
      { name: 'Armor', type: 'defence', cost: 1, target: 'self', noise: 'quiet', icon: 'icon_shield',
        effects: [{ op: 'block', amount: 6 }] },
    ],
  },

  // ---------------------------------------------------------------- arms (melee)
  fists: {
    name: 'Servo Fists', slot: 'arms', resource: 'energy', max: 4,
    desc: '4 energy. Heavy chrome arms: big hits, knockback, stuns, a sprint to close in.',
    skills: [
      { name: 'Jab', type: 'attack', cost: 1, target: 'enemy', range: 1, los: true, noise: 'quiet', icon: 'icon_fist',
        effects: [{ op: 'damage', amount: 9 }] },
      { name: 'Haymaker', type: 'attack', cost: 2, target: 'enemy', range: 1, los: true, noise: 'quiet', icon: 'icon_fist',
        effects: [{ op: 'damage', amount: 17 }, { op: 'push' }] },
      { name: 'Ground Slam', type: 'attack', cost: 3, target: 'self', noise: 'loud', icon: 'icon_slam',
        effects: [{ op: 'around', effects: [{ op: 'damage', amount: 12 }, { op: 'status', status: 'stun', amount: 1 }] }] },
      { name: 'Servo Sprint', type: 'movement', cost: 1, target: 'self', noise: 'quiet', icon: 'icon_move',
        effects: [{ op: 'move', amount: 3 }, { op: 'block', amount: 5 }] },
    ],
  },
  blades: {
    name: 'Arm Blades', slot: 'arms', resource: 'energy', max: 3,
    desc: 'Blades that fold out of your forearms. Fast, quiet, mobile.',
    skills: [
      { name: 'Slash', type: 'attack', cost: 1, target: 'enemy', range: 1, los: true, noise: 'quiet', icon: 'icon_blade',
        effects: [{ op: 'damage', amount: 7 }, { op: 'status', status: 'poison', amount: 2 }] },
      { name: 'Lunge', type: 'attack', cost: 2, target: 'enemy', range: 4, los: true, noise: 'quiet', icon: 'icon_blade',
        effects: [{ op: 'dash' }, { op: 'damage', amount: 13 }] },
      { name: 'Whirl', type: 'attack', cost: 3, target: 'self', noise: 'quiet', icon: 'icon_blade',
        effects: [{ op: 'around', effects: [{ op: 'damage', amount: 9, hits: 2 }] }] },
      { name: 'Optic Camo', type: 'utility', cost: 2, target: 'self', noise: 'quiet', icon: 'icon_ghost',
        effects: [{ op: 'block', amount: 5 }, { op: 'vanish' }] },
    ],
  },

  // ---------------------------------------------------------------- guns
  shotgun: {
    name: 'Shotgun', slot: 'gun', resource: 'ammo', max: 3,
    desc: '3 shells per turn. Huge damage at short range. Loud.',
    skills: [
      { name: 'Blast', type: 'attack', cost: 1, target: 'enemy', range: 3, los: true, noise: 'loud', icon: 'icon_shot',
        effects: [{ op: 'damage', amount: 11 }] },
      { name: 'Roll Shot', type: 'attack', cost: 1, target: 'enemy', range: 3, los: true, noise: 'loud', icon: 'icon_move',
        effects: [{ op: 'damage', amount: 8 }, { op: 'move', amount: 2 }] },
      { name: 'Explosive Shell', type: 'attack', cost: 2, target: 'enemy', range: 4, los: true, noise: 'loud', icon: 'icon_explode',
        effects: [{ op: 'damage', amount: 11 }, { op: 'splash', amount: 6 }] },
      { name: 'Shock Shell', type: 'attack', cost: 2, target: 'enemy', range: 3, los: true, noise: 'loud', icon: 'icon_stun',
        effects: [{ op: 'damage', amount: 6 }, { op: 'status', status: 'stun', amount: 1 }] },
    ],
  },
  machinegun: {
    name: 'Machine Gun', slot: 'gun', resource: 'ammo', max: 6,
    desc: '6 rounds per turn. Spray groups, pin enemies in place. Loud.',
    skills: [
      { name: 'Burst', type: 'attack', cost: 2, target: 'enemy', range: 6, los: true, noise: 'loud', icon: 'icon_shot',
        effects: [{ op: 'damage', amount: 3, hits: 3 }] },
      { name: 'Pinning Fire', type: 'attack', cost: 2, target: 'enemy', range: 6, los: true, noise: 'loud', icon: 'icon_freeze',
        effects: [{ op: 'damage', amount: 3, hits: 2 }, { op: 'status', status: 'freeze', amount: 1 }] },
      { name: 'Spray', type: 'attack', cost: 3, target: 'enemy', range: 6, los: true, noise: 'loud', icon: 'icon_shot',
        effects: [{ op: 'damage', amount: 5 }, { op: 'splash', amount: 5, radius: 2 }] },
      { name: 'Explosive Rounds', type: 'attack', cost: 4, target: 'enemy', range: 6, los: true, noise: 'loud', icon: 'icon_explode',
        effects: [{ op: 'damage', amount: 4, hits: 3 }, { op: 'splash', amount: 5 }] },
    ],
  },
  sniper: {
    name: 'Sniper Rifle', slot: 'gun', resource: 'ammo', max: 2,
    desc: '2 rounds per turn. Silenced, very long range, hits hard.',
    skills: [
      { name: 'Aimed Shot', type: 'attack', cost: 1, target: 'enemy', range: 12, los: true, noise: 'quiet', icon: 'icon_shot',
        effects: [{ op: 'damage', amount: 8 }] },
      { name: 'Roll Shot', type: 'attack', cost: 1, target: 'enemy', range: 10, los: true, noise: 'quiet', icon: 'icon_move',
        effects: [{ op: 'damage', amount: 5 }, { op: 'move', amount: 2 }] },
      { name: 'Explosive Round', type: 'attack', cost: 2, target: 'enemy', range: 12, los: true, noise: 'loud', icon: 'icon_explode',
        effects: [{ op: 'damage', amount: 13 }, { op: 'splash', amount: 5 }] },
      { name: 'Shock Round', type: 'attack', cost: 2, target: 'enemy', range: 12, los: true, noise: 'quiet', icon: 'icon_stun',
        effects: [{ op: 'damage', amount: 8 }, { op: 'status', status: 'stun', amount: 1 }] },
    ],
  },

  // ---------------------------------------------------------------- head (hacking)
  hacking: {
    name: 'Hacking Chip', slot: 'head', resource: 'ram', max: 8, regen: 3,
    desc: '8 RAM, +3 each turn. Hacks go through walls and stay silent.',
    skills: [
      { name: 'Short Circuit', type: 'hack', cost: 2, target: 'enemy', range: 6, los: false, noise: 'quiet', icon: 'icon_hack',
        effects: [{ op: 'damage', amount: 8 }] },
      { name: 'Overheat', type: 'hack', cost: 3, target: 'enemy', range: 6, los: false, noise: 'quiet', icon: 'icon_burn',
        effects: [{ op: 'damage', amount: 3 }, { op: 'status', status: 'burn', amount: 3 }] },
      { name: 'Contagion', type: 'hack', cost: 3, target: 'enemy', range: 6, los: false, noise: 'quiet', icon: 'icon_poison',
        effects: [{ op: 'status', status: 'poison', amount: 5 }, { op: 'splash', amount: 0, status: 'poison', statusAmount: 3 }] },
      { name: 'Cryo Lock', type: 'hack', cost: 4, target: 'enemy', range: 6, los: false, noise: 'quiet', icon: 'icon_freeze',
        effects: [{ op: 'damage', amount: 4 }, { op: 'status', status: 'freeze', amount: 2 }, { op: 'status', status: 'stun', amount: 1 }] },
    ],
  },
};

/** Play styles offered before a fight (testing only; later: the hub's inventory). */
export const STYLES = [
  { id: 'common', group: 'Basic' },
  { id: 'fists', group: 'Melee' },
  { id: 'blades', group: 'Melee' },
  { id: 'shotgun', group: 'Guns' },
  { id: 'machinegun', group: 'Guns' },
  { id: 'sniper', group: 'Guns' },
  { id: 'hacking', group: 'Hacking' },
];

export const RESOURCE = {
  energy: { label: 'ENERGY', icon: 'icon_energy', short: '⚡' },
  ammo: { label: 'AMMO', icon: 'icon_ammo', short: 'AMMO' },
  ram: { label: 'RAM', icon: 'icon_ram', short: 'RAM' },
};
