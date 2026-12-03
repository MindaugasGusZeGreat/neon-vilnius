// Enemy types. Adding an enemy = adding one entry here.
// Most enemies are humans with some cyberware (it's a commodity, not everyone
// has it). Machines (turrets) are rare: at most one per fight.
//
// tier: how dangerous it is. Each map slot rolls a tier (odds in config.js):
//   basic      fast, weak hits, low HP
//   epic       slower, hits hard, tough but beatable
//   legendary  very slow, enormous damage and HP, slams the ground in an area.
//              Hit and run: step out of the marked squares.
//
// pattern: the actions an alerted enemy cycles through, one per turn.
//   'attack' move into position and hit you
//   'cover'  move behind cover and gain block
//   'heal'   patch up the most damaged ally (skipped if nobody is hurt)
//   'buff'   close in and permanently raise its own damage
//   'call'   call one reinforcement (once per enemy)
//   'heavy'  legendary wind-up attacks, always shown a turn ahead and delivered
//            standing still: a ground slam around itself if you're close, a
//            shockwave cone if you're in front of it, otherwise it just walks closer.
// Unaware enemies ignore the pattern: they patrol their route (see maps.js)
// or stand and look around.
// patrolMove: squares per turn while patrolling unaware.
// maxPerFight: optional cap (rare machines, legendaries).
// scale: optional bigger drawing (legendaries loom).
// immune: statuses (and 'push') that don't work on it.
// faction: who fields it ('street' = Užupis gangs, 'wolfguard' = the Bastion).
//   An array means several factions use it. Missing = 'street'.
// armor: { max } plates that soak damage before HP and do NOT come back each
//   turn (unlike block). Hacks hit armour twice as hard, and a stun cracks
//   'crack' points of it instead of stunning while any armour is left.
// tier 'boss': never rolled; placed by tower boss floors (src/core/towers.js).
// phase2: { at, armor, pattern, call, move, line } - at that share of HP the
//   boss re-plates, changes pattern and calls the listed kinds (src/core/bosses.js).
export const ENEMIES = {
  // ---------------------------------------------------------------- basic
  punk: {
    tier: 'basic', name: 'Street Punk', sprite: 'punk', hp: 14, move: 5, patrolMove: 2, flying: false,
    attack: { damage: 5, range: 1, los: true, kind: 'melee' },
    pattern: ['attack'],
  },
  ganger: {
    tier: 'basic', name: 'Ganger', sprite: 'gunner', hp: 12, move: 4, patrolMove: 2, flying: false,
    attack: { damage: 4, range: 6, los: true, kind: 'shot' },
    pattern: ['attack', 'cover', 'attack'],
    cover: { block: 4 },
  },
  medic: {
    tier: 'basic', name: 'Street Medic', sprite: 'medic', hp: 12, move: 4, patrolMove: 2, flying: false,
    attack: { damage: 3, range: 4, los: true, kind: 'shot' },
    pattern: ['heal', 'attack'],
    heal: { amount: 6, range: 3 },
  },

  // ---------------------------------------------------------------- epic
  bruiser: {
    tier: 'epic', name: 'Chrome Bruiser', sprite: 'bruiser', hp: 40, move: 3, patrolMove: 2, flying: false,
    attack: { damage: 12, range: 1, los: true, kind: 'melee' },
    pattern: ['attack', 'attack', 'buff'],
    buff: { damage: 3 },
  },
  enforcer: {
    tier: 'epic', name: 'Gang Enforcer', sprite: 'enforcer', hp: 32, move: 3, patrolMove: 2, flying: false,
    attack: { damage: 10, range: 7, los: true, kind: 'shot' },
    pattern: ['call', 'attack', 'cover', 'attack'],
    cover: { block: 8 },
  },
  turret: {
    // Machine (rare). Bolted down: never moves, hits hard at range.
    tier: 'epic', name: 'Sentry Turret', sprite: 'turret', hp: 30, move: 0, patrolMove: 0, flying: false, machine: true,
    maxPerFight: 1, faction: ['street', 'wolfguard'],
    attack: { damage: 10, range: 9, los: true, kind: 'shot' },
    pattern: ['attack'],
  },

  // ---------------------------------------------------------------- legendary
  juggernaut: {
    tier: 'legendary', name: 'Juggernaut', sprite: 'juggernaut', hp: 90, move: 2, patrolMove: 1, flying: false,
    scale: 1.4, maxPerFight: 1, faction: ['street', 'wolfguard'],
    immune: ['stun', 'freeze', 'push'], // too heavy to lock down or knock back
    // Never punches directly (owner feedback: it one-shot you). 'attack' only
    // tells it how close it wants to walk.
    attack: { damage: 0, range: 1, los: true, kind: 'melee' },
    slam: { damage: 22, radius: 2 },   // every square within 2 of it (5x5)
    cone: { damage: 16, length: 4 },   // widening cone toward you, 4 long
    pattern: ['heavy'],
  },

  // ---------------------------------------------------------------- Wolfguard (the Bastion)
  // Corporate security: disciplined, armoured, fond of cover. The Bastion teaches
  // cover, breaking armour and reading intents (STORY.md). Sprites: art batch J
  // (tools/make_enemies.py); Kovas swaps to kovas_p2 in LOCKDOWN (boardRenderer).
  wg_rifleman: {
    tier: 'basic', faction: 'wolfguard', name: 'Wolfguard Rifleman', sprite: 'wg_rifleman', hp: 13, move: 4, patrolMove: 2, flying: false,
    attack: { damage: 4, range: 6, los: true, kind: 'shot' },
    pattern: ['attack', 'cover', 'attack'],
    cover: { block: 5 },
  },
  wg_drone: {
    tier: 'basic', faction: 'wolfguard', name: 'Security Drone', sprite: 'wg_drone', hp: 9, move: 5, patrolMove: 3, flying: true, machine: true,
    maxPerFight: 2, scale: 0.8,
    attack: { damage: 3, range: 4, los: true, kind: 'shot' },
    pattern: ['attack'],
  },
  wg_shield: {
    tier: 'epic', faction: 'wolfguard', name: 'Riot Shield Trooper', sprite: 'wg_shield', hp: 30, move: 3, patrolMove: 2, flying: false,
    armor: { max: 12, crack: 12 }, immune: ['push'],
    attack: { damage: 9, range: 1, los: true, kind: 'melee' },
    pattern: ['cover', 'attack', 'attack'],
    cover: { block: 6 },
  },

  // ---------------------------------------------------------------- bosses
  rauda: {
    // Mid-boss: Kovas' drill sergeant. The same lesson, smaller: armour, a squad.
    tier: 'boss', faction: 'wolfguard', name: 'Drill Sergeant Rauda', sprite: 'rauda', hp: 70, move: 3, patrolMove: 0, flying: false,
    scale: 1.2, armor: { max: 20, crack: 10 }, immune: ['push'],
    attack: { damage: 7, range: 5, los: true, kind: 'shot' },
    pattern: ['call', 'attack', 'buff', 'attack', 'cover'],
    buff: { damage: 2 }, cover: { block: 8 },
  },
  kovas: {
    // Boss: Warden Kovas. Phase 1 behind heavy plating with a riot gun; at half
    // HP he locks the floor down, re-plates, calls shields and starts slamming.
    tier: 'boss', faction: 'wolfguard', name: 'Warden Kovas', sprite: 'kovas', hp: 140, move: 2, patrolMove: 0, flying: false,
    scale: 1.35, armor: { max: 36, crack: 12 }, immune: ['push'],
    attack: { damage: 10, range: 3, los: true, kind: 'shot' },
    pattern: ['attack', 'cover', 'attack'],
    cover: { block: 10 },
    slam: { damage: 18, radius: 1 },
    cone: { damage: 14, length: 4 },
    phase2: { at: 0.5, armor: 24, move: 3, pattern: ['heavy'], call: ['wg_shield', 'wg_rifleman'], line: 'kovasPhase2' },
  },
};

/** Which factions field an enemy kind. */
export const factionsOf = (def) => (Array.isArray(def.faction) ? def.faction : [def.faction || 'street']);

export const TIER_INFO = {
  basic: { label: 'BASIC', color: '#8fa3c7' },
  epic: { label: 'EPIC', color: '#9b5cff' },
  legendary: { label: 'LEGENDARY', color: '#ffb02b' },
  boss: { label: 'BOSS', color: '#ff3355' },
};
