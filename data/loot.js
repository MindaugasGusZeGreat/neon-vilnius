// Loot: what enemies drop and stashes hold. Rarity uses the same three tiers
// as enemies (basic / epic / legendary). Everything here is "unbanked" until
// you reach the exit; die and you lose all of it (your gear only gets damaged).
// The hub (milestone 3) will turn these into money, repairs and upgrades.
//
// kind: eddies (cash), scrap / circuits / chips (materials). amount: [min, max].
export const LOOT = {
  basic: [
    { name: 'Scrap metal', kind: 'scrap', amount: [2, 5] },
    { name: 'Copper wire', kind: 'scrap', amount: [1, 3] },
    { name: 'Cred chip', kind: 'eddies', amount: [15, 40] },
    { name: 'Cheap optics', kind: 'scrap', amount: [2, 3] },
  ],
  epic: [
    { name: 'Circuit boards', kind: 'circuits', amount: [1, 3] },
    { name: 'Servo motor', kind: 'circuits', amount: [2, 3] },
    { name: 'Gang cred stick', kind: 'eddies', amount: [60, 120] },
  ],
  legendary: [
    { name: 'Rare chip', kind: 'chips', amount: [1, 1] },
    { name: 'Prototype implant core', kind: 'chips', amount: [1, 2] },
    { name: 'Corporate cred stick', kind: 'eddies', amount: [200, 350] },
  ],
};

// Who drops what. chance = odds of dropping anything; items = [min, max];
// odds = rarity of each item. Stronger enemies drop more and better loot.
// Reinforcements (waves, backup calls) drop nothing, so the alarm can't be farmed.
export const DROPS = {
  basic: { chance: 0.6, items: [1, 1], odds: { basic: 0.70, epic: 0.25, legendary: 0.05 } },
  epic: { chance: 1, items: [1, 2], odds: { basic: 0.40, epic: 0.50, legendary: 0.10 } },
  legendary: { chance: 1, items: [3, 3], odds: { basic: 0, epic: 0.60, legendary: 0.40 } },
  stash: { chance: 1, items: [2, 3], odds: { basic: 0.70, epic: 0.25, legendary: 0.05 } },
};

export const MATERIAL_LABEL = { eddies: 'eddies', scrap: 'scrap', circuits: 'circuits', chips: 'rare chips' };
export const RARITY_COLOR = { basic: '#cfd8e8', epic: '#9b5cff', legendary: '#ffb02b' };
