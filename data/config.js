// Every tuning number for combat lives here, so balance can change
// without touching game logic.
export const CONFIG = {
  // Pixels of art per grid square. Sprites are drawn at this size and then
  // scaled up with nearest-neighbour so pixels stay crisp.
  tileSize: 16,

  player: {
    maxHp: 40,
    move: 8,      // squares per turn (open question: maybe too much indoors)
    energy: 3,    // energy per turn
    handSize: 5,  // cards drawn per turn
  },

  stealth: {
    unawareDamageMult: 1.5, // +50% damage against enemies that haven't spotted you
    visionRange: 5,         // how far an unaware enemy sees along its cone (squares)
    visionHalfAngle: 50,    // degrees either side of where it faces (100° cone)
    shoutRadius: 4,         // an enemy that spots you alerts unaware allies this close
    loudNoiseRadius: 7,     // loud cards alert every enemy this close to you
  },

  cover: {
    rangedReduction: 0.5,   // cover halves ranged damage coming from its side
  },

  status: {
    burnDamage: 3,          // damage per turn while burning (stacks = turns left)
  },

  enemies: {
    maxActive: 10,          // hard cap on living enemies, reinforcements included
  },

  // Animation timings in milliseconds (purely visual).
  anim: { stepMs: 85, attackMs: 240, pauseMs: 110, bannerMs: 520 },
};
