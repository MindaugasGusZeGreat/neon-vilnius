// Guardian towers and their mission boards (owner, 2026-12-04; like Darkest
// Dungeon's mission list). Tap an open tower on the city map -> a board of
// freshly generated missions. Pick one, climb its floors, finish or retreat.
//
// Rules (src/core/towers.js):
//   - a tower opens at minLevel (player level); Gediminas Hill after all 5 bosses
//   - the board offers 3 missions; medium only after you've cleared a small one
//     in that tower, large only after a medium; it rerolls after every mission
//   - after BOSS_AFTER completed missions in that tower, the boss mission appears
//     and stays until beaten (only towers with boss content ready: bossReady)
//   - finished mission = loot + completion reward + counts toward the boss
//   - retreat at the stairs = keep loot, no reward, doesn't count; die = lose the bag
export const BOSS_AFTER = 10;
export const BOARD_SIZE = 3;

export const TOWERS = {
  bastion: { district: 'pilaite', name: 'The Bastion', minLevel: 1, difficulty: 1, recipe: 'warehouse', theme: 'bastion',
    boss: 'Warden Kovas', bossReady: true, faction: 'wolfguard', midBoss: 'rauda', bossKind: 'kovas', story: 'bastion',
    brief: 'A gated luxury arcology around a fake castle. Wolfguard security on every floor.' },
  stacks: { district: 'seskine', name: 'The Stacks', minLevel: 3, difficulty: 2, recipe: 'stacks', theme: 'stacks',
    boss: 'Šeškas, the Ferret', bossReady: true, faction: 'ferrets', midBoss: 'kiaune', bossKind: 'seskas', story: 'stacks',
    brief: 'Old apartment blocks piled into a vertical slum. Tight corridors, gang ambushes.' },
  tvtower: { district: 'karoliniskes', name: 'The TV Tower', minLevel: 5, difficulty: 3, recipe: 'warehouse', theme: 'tvtower',
    boss: 'Signal', bossReady: false,
    brief: 'The Howl\'s main transmitter. Broadcast Division netrunners and turned turrets.' },
  pinelab: { district: 'antakalnis', name: 'The Pine Lab', minLevel: 7, difficulty: 4, recipe: 'warehouse', theme: 'pinelab',
    boss: 'The Surgeon', bossReady: false,
    brief: 'A biotech tower hidden in the forest. Drones and test subjects.' },
  spire: { district: 'snipiskes', name: 'The Spire', minLevel: 9, difficulty: 5, recipe: 'warehouse', theme: 'spire',
    boss: 'The Chairman', bossReady: false,
    brief: 'The tallest glass tower in the business district. Open floors under sniper fire.' },
};

// Mission sizes. floors [min, max]; each floor's map uses walkable/enemies/stashes.
export const SIZES = {
  small: { label: 'SMALL', floors: [2, 4], walkable: [150, 250], enemies: [3, 5], stashes: [1, 2],
    reward: { eddies: 80, scrap: 10, circuits: 2 } },
  medium: { label: 'MEDIUM', floors: [5, 8], walkable: [250, 400], enemies: [5, 7], stashes: [2, 3],
    reward: { eddies: 200, scrap: 25, circuits: 5, blueprints: 1 } },
  large: { label: 'LARGE', floors: [9, 10], walkable: [400, 600], enemies: [6, 9], stashes: [2, 4],
    reward: { eddies: 400, scrap: 45, circuits: 10, chips: 1, blueprints: 2 } },
  boss: { label: 'BOSS', floors: [12, 15], walkable: [400, 600], enemies: [6, 9], stashes: [2, 4],
    reward: { eddies: 800, scrap: 80, circuits: 20, chips: 3, blueprints: 4 } },
};

export const RUN = {
  healBetweenFloors: 0.25,   // share of max HP healed on each new floor
  rewardPerDifficulty: 0.25, // +25% completion reward per tower difficulty step
  // Enemy tier odds on a floor: base + per tower difficulty step + per floor climbed.
  odds: {
    base: { epic: 0.20, legendary: 0.02 },
    perDifficulty: { epic: 0.03, legendary: 0.01 },
    perFloor: { epic: 0.012, legendary: 0.004 },
    max: { epic: 0.45, legendary: 0.15 },
  },
};

export const MISSION_NAMES = {
  small: ['Lobby sweep', 'Service stairs', 'Night shift', 'Loading bay', 'Security office'],
  medium: ['Mid-level raid', 'Archive run', 'Generator floors', 'Barracks climb', 'Data vault'],
  large: ['Deep climb', 'Executive floors', 'Full sweep', 'Relay hunt', 'High security'],
  boss: ['Top of the tower'],
};
