// Talent trees: one per direction (owner, 2026-12-03). Each level gives 1 point.
// A tree only works while you wear that direction's skeleton. Reset is free at
// the safehouse bed (a fee may come later).
//
// Talent fields: id, name, tier (1-3), max (ranks), per (the mod each rank adds), text.
// A tier opens once you've spent CONFIG.talents.tierPoints[tier] points in that tree.
// Mods (also used by implants, see src/core/loadout.js):
//   hpPct      +% max HP            dmgPct    +% damage you deal
//   unawarePct +% extra vs unaware  startBlock block at the start of each turn
//   move       +squares in combat   res       +max resource   regen  +RAM per turn
//   aimPct     +% steady-aim bonus  takenPct  -% damage you take
//   hackRange  +range of hacks
export const TALENT_TREES = {
  chrome: {
    label: 'Chrome', skeleton: 'chrome',
    talents: [
      { id: 'hardened', name: 'Hardened Frame', tier: 1, max: 3, per: { hpPct: 5 }, text: '+5% HP per rank' },
      { id: 'heavyhands', name: 'Heavy Hands', tier: 1, max: 3, per: { dmgPct: 5 }, text: '+5% damage per rank' },
      { id: 'ambusher', name: 'Ambusher', tier: 2, max: 3, per: { unawarePct: 10 }, text: '+10% damage on unaware enemies per rank' },
      { id: 'adrenal', name: 'Adrenal Plating', tier: 2, max: 3, per: { startBlock: 2 }, text: '+2 block at the start of each turn per rank' },
      { id: 'overclock', name: 'Overclock', tier: 3, max: 1, per: { res: 1 }, text: '+1 energy' },
    ],
  },
  ballistic: {
    label: 'Ballistic', skeleton: 'ballistic',
    talents: [
      { id: 'marksman', name: 'Marksman', tier: 1, max: 3, per: { dmgPct: 5 }, text: '+5% damage per rank' },
      { id: 'reflexes', name: 'Combat Reflexes', tier: 1, max: 2, per: { move: 1 }, text: '+1 move in combat per rank' },
      { id: 'steady', name: 'Dead Steady', tier: 2, max: 3, per: { aimPct: 10 }, text: '+10% steady-aim bonus per rank' },
      { id: 'hardcover', name: 'Hard Cover', tier: 2, max: 3, per: { takenPct: 5 }, text: '-5% damage taken per rank' },
      { id: 'extmag', name: 'Extended Mag', tier: 3, max: 1, per: { res: 1 }, text: '+1 ammo' },
    ],
  },
  netrunner: {
    label: 'Netrunner', skeleton: 'netrunner',
    talents: [
      { id: 'boost', name: 'Signal Boost', tier: 1, max: 3, per: { dmgPct: 5 }, text: '+5% damage per rank' },
      { id: 'buffer', name: 'Deep Buffer', tier: 1, max: 3, per: { res: 1 }, text: '+1 max RAM per rank' },
      { id: 'cycle', name: 'Fast Cycle', tier: 2, max: 2, per: { regen: 1 }, text: '+1 RAM per turn per rank' },
      { id: 'firewall', name: 'Firewall', tier: 2, max: 3, per: { takenPct: 5 }, text: '-5% damage taken per rank' },
      { id: 'longreach', name: 'Long Reach', tier: 3, max: 1, per: { hackRange: 2 }, text: '+2 range on hacks' },
    ],
  },
};
