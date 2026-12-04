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
    visionRange: 4,         // how far an unaware enemy sees along its cone (squares; 5 until owner 2026-12-04)
    visionHalfAngle: 40,    // degrees either side of where it faces (80° cone; 100° until owner 2026-12-04)
    shoutRadius: 4,         // an enemy that spots you alerts unaware allies this close
    hackAlarmRadius: 3,     // hacking an unaware enemy sends it and allies this close to investigate
    loudNoiseRadius: 7,     // loud skills alert every enemy this close to you
    alertGraceTurn: false,  // true = an enemy alerted on your turn only closes in on its next turn
                            // false = it acts straight away (usually attacks) - feedback round 2
  },

  // The hub (milestone 3, owner decisions 2026-12-03).
  hub: {
    startGear: ['common'],           // you start with only the common skeleton (owner, 2026-12-03)
    startMedkits: 2,                 // medkits in the hub stock on a new profile
    packMedkits: 3,                  // most medkits you can take on one mission
    damagedStrength: 0.75,           // knocked out: equipped gear hits at 75% until repaired
    repair: { eddies: 60, scrap: 5 }, // cost to repair one damaged piece of gear
    // Lizdeika's pay for the tutorial (owner, 2026-12-04): on top of the loot, enough
    // to build the first weapon on the free skeleton's path (= craft.weapon).
    tutorialPay: { blueprints: 2, eddies: 300, scrap: 50, circuits: 12, chips: 2 },
  },
  // Building new skeletons/weapons at the bench (owner, 2026-12-03). Blueprints are
  // a general currency from loot; each path unlocks in a fixed order (data/skeletons.js).
  craft: {
    // Tuned 2026-12-03 from a loot roll of 400 maps: a full clear gives about 290 eddies,
    // 33 scrap, 7.5 circuits, 0.8 chips, 2 blueprints; a normal run about 60% of that.
    // So one build is about 3-4 normal missions.
    skeleton: { blueprints: 3, eddies: 300, scrap: 50, circuits: 12, chips: 2 },
    weapon: { blueprints: 2, eddies: 300, scrap: 50, circuits: 12, chips: 2 },
    medkit: { scrap: 10, circuits: 1 },
  },
  // Upgrades: levels 1-5 per item. Weapons +10% damage per level and +1 resource
  // at levels 3 and 5 (RAM +2); skeletons +10% HP per level. Never lost.
  upgrade: {
    maxLevel: 5,
    damagePerLevel: 0.10,
    hpPerLevel: 0.10,
    resourceLevels: [3, 5],
    ramPerStep: 2,
    cost: {   // cost to reach that level
      2: { eddies: 120, scrap: 18, circuits: 4 },                          // ~1 normal mission
      3: { eddies: 220, scrap: 35, circuits: 8, blueprints: 1 },           // ~2
      4: { eddies: 400, scrap: 55, circuits: 12, chips: 1, blueprints: 2 }, // ~3
      5: { eddies: 700, scrap: 90, circuits: 20, chips: 3, blueprints: 3 }, // ~5
    },
  },
    // XP and levels (owner, 2026-12-03). XP is kept even when knocked out.
  xp: {
    kill: { basic: 5, epic: 15, legendary: 40, boss: 120 }, // reinforcements give none (like loot)
    extract: 20,            // bonus for getting out alive
    first: 100,             // XP from level 1 to 2
    growth: 1.2,            // each next level needs 20% more (owner, 2026-12-03; may change later)
    maxLevel: 20,
  },
  talents: {
    pointsPerLevel: 1,
    tierPoints: { 1: 0, 2: 2, 3: 5 }, // points spent in the tree to open each tier
  },
  implants: {
    baseSlots: 2,           // every skeleton starts with 2 slots...
    slotsPerLevel: 1,       // ...and gets 1 more per upgrade level (L5 = 6)
    build: { blueprints: 1, eddies: 150, scrap: 25, circuits: 6 },
    removeCost: { scrap: 20 }, // taking an implant out (swapping) costs scrap; installing is free
  },
  medkit: {
    heal: 15,               // HP restored by one medkit
    default: 2,             // medkits on missions started outside the hub (tutorial, free play)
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
