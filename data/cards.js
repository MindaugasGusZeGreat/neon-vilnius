// Every card in the game. Adding a card = adding one entry here.
//
// Fields:
//   name    shown on the card
//   dir     build direction: 'chrome' (melee), 'ballistics' (guns),
//           'netrunner' (hacking) or 'neutral' (default skeleton)
//   type    'attack' | 'defence' | 'hack' | 'movement' | 'utility'
//   cost    energy cost
//   target  'enemy' (tap an enemy) or 'self'
//   range   max distance in squares (enemy cards only; diagonals count as 1)
//   los     true = needs line of sight (walls block). Hacks go through walls.
//   noise   'quiet' or 'loud' (loud alerts every enemy nearby)
//   icon    image name from data/assets.js
//   effects list of things the card does, in order:
//     { op:'damage', amount, hits }      hit the target (hits = repeat count)
//     { op:'block', amount, coverBonus } gain block; bonus if next to cover
//     { op:'status', status, amount }    burn | freeze | poison | stun
//     { op:'move', amount }              extra movement this turn
//     { op:'vanish' }                    enemies that can't see you lose track
export const CARDS = {
  // ---- Chrome (melee) ----
  servo_punch: {
    name: 'Servo Punch', dir: 'chrome', type: 'attack', cost: 1,
    target: 'enemy', range: 1, los: true, noise: 'quiet', icon: 'icon_melee',
    // Melee hits harder than guns and guards you a little: you're standing in their face.
    effects: [{ op: 'damage', amount: 10 }, { op: 'block', amount: 3 }],
  },
  twin_blades: {
    name: 'Twin Blades', dir: 'chrome', type: 'attack', cost: 2,
    target: 'enemy', range: 1, los: true, noise: 'quiet', icon: 'icon_melee',
    effects: [{ op: 'damage', amount: 8, hits: 2 }],
  },
  wrist_dart: {
    name: 'Wrist Dart', dir: 'chrome', type: 'attack', cost: 1,
    target: 'enemy', range: 4, los: true, noise: 'quiet', icon: 'icon_melee',
    effects: [{ op: 'damage', amount: 5 }],
  },
  ghost_skin: {
    name: 'Ghost Skin', dir: 'chrome', type: 'utility', cost: 1,
    target: 'self', noise: 'quiet', icon: 'icon_ghost',
    effects: [{ op: 'block', amount: 4 }, { op: 'vanish' }],
  },

  // ---- Ballistics (guns) ----
  scatter_blast: {
    name: 'Scatter Blast', dir: 'ballistics', type: 'attack', cost: 1,
    target: 'enemy', range: 3, los: true, noise: 'loud', icon: 'icon_shot',
    effects: [{ op: 'damage', amount: 10 }],
  },
  rifle_burst: {
    name: 'Rifle Burst', dir: 'ballistics', type: 'attack', cost: 1,
    target: 'enemy', range: 7, los: true, noise: 'loud', icon: 'icon_shot',
    effects: [{ op: 'damage', amount: 4, hits: 2 }],
  },
  longshot: {
    name: 'Longshot', dir: 'ballistics', type: 'attack', cost: 2,
    target: 'enemy', range: 12, los: true, noise: 'loud', icon: 'icon_shot',
    effects: [{ op: 'damage', amount: 15 }],
  },
  hunker_down: {
    name: 'Hunker Down', dir: 'ballistics', type: 'defence', cost: 1,
    target: 'self', noise: 'quiet', icon: 'icon_shield',
    effects: [{ op: 'block', amount: 6, coverBonus: 4 }],
  },

  // ---- Netrunner (hacking) ----
  overheat: {
    name: 'Overheat', dir: 'netrunner', type: 'hack', cost: 1,
    target: 'enemy', range: 5, los: false, noise: 'quiet', icon: 'icon_burn',
    effects: [{ op: 'damage', amount: 2 }, { op: 'status', status: 'burn', amount: 3 }],
  },
  cryo_lock: {
    name: 'Cryo Lock', dir: 'netrunner', type: 'hack', cost: 1,
    target: 'enemy', range: 5, los: false, noise: 'quiet', icon: 'icon_freeze',
    effects: [{ op: 'damage', amount: 3 }, { op: 'status', status: 'freeze', amount: 1 }],
  },
  neural_venom: {
    name: 'Neural Venom', dir: 'netrunner', type: 'hack', cost: 1,
    target: 'enemy', range: 5, los: false, noise: 'quiet', icon: 'icon_poison',
    effects: [{ op: 'status', status: 'poison', amount: 5 }],
  },
  system_crash: {
    name: 'System Crash', dir: 'netrunner', type: 'hack', cost: 2,
    target: 'enemy', range: 5, los: false, noise: 'quiet', icon: 'icon_stun',
    effects: [{ op: 'damage', amount: 4 }, { op: 'status', status: 'stun', amount: 1 }],
  },

  // ---- Default skeleton ----
  kinetic_dash: {
    name: 'Kinetic Dash', dir: 'neutral', type: 'movement', cost: 0,
    target: 'self', noise: 'quiet', icon: 'icon_move',
    effects: [{ op: 'move', amount: 2 }, { op: 'block', amount: 3 }],
  },
};
