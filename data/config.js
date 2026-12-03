// Every tuning number for combat lives here, so balance can change
// without touching game logic.
export const CONFIG = {
  // Pixels of art per grid square. Sprites are drawn at this size and then
  // scaled up with nearest-neighbour so pixels stay crisp.
  tileSize: 16,

  grid: {
    // false = Into the Breach style: units step up/down/left/right only, and
    // range is counted the same way (owner feedback: diagonals felt like too much).
    diagonalMoves: false,
  },

  player: {
    maxHp: 40,
    move: 5,         // squares per turn in combat (someone knows you're there)
    exploreMove: 999, // no limit while no enemy is aware of you: there are no turns outside combat (owner, 2026-12-03)
    // Skills and their resources (energy / ammo / RAM) live with the gear in data/gear.js.
  },

  stealth: {
    unawareDamageMult: 1.5, // +50% damage against enemies that haven't spotted you
    visionRange: 5,         // how far an unaware enemy sees along its cone (squares)
    visionHalfAngle: 50,    // degrees either side of where it faces (100° cone)
    shoutRadius: 4,         // an enemy that spots you alerts unaware allies this close
    hackAlarmRadius: 3,     // hacking an unaware enemy sends it and allies this close to investigate
    loudNoiseRadius: 7,     // loud skills alert every enemy this close to you
    alertGraceTurn: false,  // true = an enemy alerted on your turn only closes in on its next turn
                            // false = it acts straight away (usually attacks) - feedback round 2
  },

  // The hub (milestone 3, owner decisions 2026-12-03).
  hub: {
    startGear: ['blades'],           // after the tutorial you own only the Arm Blades
    damagedStrength: 0.75,           // knocked out: equipped gear hits at 75% until repaired
    repair: { eddies: 60, scrap: 5 }, // cost to repair one damaged piece of gear
  },
  medkit: {
    heal: 15,               // HP restored by one medkit
    default: 2,             // medkits per mission until the hub sells them
    perTurn: 1,             // how many can be used in one turn
  },

  guns: {
    steadyAimBonus: 0.3,    // +30% gun damage if you haven't moved yet this turn
  },

  cover: {
    rangedReduction: 0.5,   // cover halves ranged damage coming from its side
  },

  status: {
    burnDamage: 3,          // damage per turn while burning (stacks = turns left)
  },

  enemies: {
    maxActive: 10,          // hard cap on living enemies, reinforcements included
    // Chance of each tier when a map slot (or a reinforcement) rolls an enemy.
    // Loot will use the same odds later.
    tierOdds: { basic: 0.70, epic: 0.25, legendary: 0.05 },
  },

  fog: {
    sight: 9,               // how far you see on mission maps (squares, walls block it)
  },

  // Animation timings in milliseconds at NORMAL speed (purely visual).
  // Owner feedback: turns must feel slow and readable.
  anim: { stepMs: 230, attackMs: 600, pauseMs: 320, bannerMs: 1000, actorMs: 450 },

  // Speed options in the menu (multiplies animation speed).
  speeds: [
    { name: 'SLOW', value: 0.7 },
    { name: 'NORMAL', value: 1 },
    { name: 'FAST', value: 2 },
  ],
};
