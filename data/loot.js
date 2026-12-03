// Loot: what enemies drop and stashes hold. Rarity uses the same three tiers
// as enemies (basic / epic / legendary). Everything here is "unbanked" until
// you reach the exit; die and you lose all of it (your gear only gets damaged).
// The hub's bench turns them into medkits, new gear, upgrades and repairs.
//
// kind: eddies (cash), scrap / circuits / chips (materials), blueprints, medkits. amount: [min, max].
export const LOOT = {
  basic: [
    { name: 'Scrap metal', kind: 'scrap', amount: [3, 7] },
    { name: 'Copper wire', kind: 'scrap', amount: [2, 5] },
    { name: 'Cred chip', kind: 'eddies', amount: [15, 40] },
    { name: 'Cheap optics', kind: 'scrap', amount: [3, 5] },
  ],
  epic: [
    { name: 'Circuit boards', kind: 'circuits', amount: [1, 3] },
    { name: 'Servo motor', kind: 'circuits', amount: [2, 3] },
    { name: 'Gang cred stick', kind: 'eddies', amount: [60, 120] },
    { name: 'Blueprint', kind: 'blueprints', amount: [1, 1] },
  ],
  legendary: [
    { name: 'Rare chip', kind: 'chips', amount: [1, 1] },
    { name: 'Prototype implant core', kind: 'chips', amount: [1, 2] },
    { name: 'Corporate cred stick', kind: 'eddies', amount: [200, 350] },
    { name: 'Blueprint cache', kind: 'blueprints', amount: [1, 2] },
  ],
};

// Enemy flavour: half of a basic-rarity drop from these enemies is their own
// item instead (same materials, just named after what they carried).
export const ENEMY_LOOT = {
  punk: { name: 'Chrome knuckles', kind: 'scrap', amount: [3, 6] },
  ganger: { name: 'Smart-eye optics', kind: 'scrap', amount: [3, 5] },
  medic: { name: 'Stim injector', kind: 'scrap', amount: [2, 4] },
  bruiser: { name: 'Servo knuckle', kind: 'circuits', amount: [1, 2] },
  enforcer: { name: 'Gang cred stick', kind: 'eddies', amount: [60, 120] },
  turret: { name: 'Gun parts', kind: 'circuits', amount: [2, 3] },
  juggernaut: { name: 'Reactor core', kind: 'chips', amount: [1, 2] },
};
export const FLAVOUR_CHANCE = 0.5;

// Who drops what. chance = odds of dropping anything; items = [min, max];
// odds = rarity of each item; medkit = extra chance of a medkit (owner: a
// low-chance drop). Stronger enemies drop more and better loot.
// Reinforcements (waves, backup calls) drop nothing, so the alarm can't be farmed.
export const DROPS = {
  basic: { chance: 0.6, items: [1, 1], odds: { basic: 0.70, epic: 0.25, legendary: 0.05 } },
  epic: { chance: 1, items: [1, 2], odds: { basic: 0.40, epic: 0.50, legendary: 0.10 }, medkit: 0.05 },
  legendary: { chance: 1, items: [3, 3], odds: { basic: 0, epic: 0.60, legendary: 0.40 }, medkit: 0.05 },
  boss: { chance: 1, items: [4, 5], odds: { basic: 0, epic: 0.45, legendary: 0.55 }, medkit: 0.5 },
  stash: { chance: 1, items: [2, 3], odds: { basic: 0.70, epic: 0.25, legendary: 0.05 }, medkit: 0.05 },
};

export const MATERIAL_LABEL = { eddies: 'eddies', scrap: 'scrap', circuits: 'circuits', chips: 'rare chips', blueprints: 'blueprints', medkits: 'medkits' };
export const RARITY_COLOR = { basic: '#cfd8e8', epic: '#9b5cff', legendary: '#ffb02b' };
