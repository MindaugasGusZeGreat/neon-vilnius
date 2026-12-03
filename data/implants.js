// Implants: built at the bench (blueprints + materials) and installed in a
// skeleton's slots. Any implant fits any skeleton: that's how hybrids work.
// Slots: 2, +1 per skeleton upgrade level (owner, 2026-12-03; CONFIG.implants).
// 'when' limits an implant to a resource (energy / ammo / ram); mods as in data/talents.js.
export const IMPLANTS = {
  subdermal: { name: 'Subdermal Armor', mods: { startBlock: 3 }, desc: 'Start each turn with 3 block.' },
  paineditor: { name: 'Pain Editor', mods: { hpPct: 10 }, desc: '+10% max HP.' },
  servos: { name: 'Kinetic Servos', when: 'energy', mods: { res: 1 }, desc: '+1 energy (melee arms and the common kit).' },
  smartlink: { name: 'Smart Link', when: 'ammo', mods: { dmgPct: 15 }, desc: '+15% damage with guns.' },
  neuralbuffer: { name: 'Neural Buffer', when: 'ram', mods: { res: 3, regen: 1 }, desc: '+3 max RAM and +1 RAM per turn (hacking).' },
  reflex: { name: 'Reflex Booster', mods: { move: 1 }, desc: '+1 move in combat.' },
  // Boss trophies: 'from' = the tower whose boss drops it the first time it falls. Never built at the bench.
  bulwark: { name: "Kovas' Bulwark", from: 'bastion', mods: { startBlock: 4, takenPct: 10 }, desc: 'Start each turn with 4 block and take 10% less damage.' },
  ferret: { name: 'Ferret Reflexes', from: 'stacks', mods: { move: 1, unawarePct: 15 }, desc: '+1 move in combat and +15% damage on sneak attacks.' },
};
