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
    maxPerFight: 1,
    attack: { damage: 10, range: 9, los: true, kind: 'shot' },
    pattern: ['attack'],
  },

  // ---------------------------------------------------------------- legendary
  juggernaut: {
    tier: 'legendary', name: 'Juggernaut', sprite: 'juggernaut', hp: 90, move: 2, patrolMove: 1, flying: false,
    scale: 1.4, maxPerFight: 1,
    immune: ['stun', 'freeze', 'push'], // too heavy to lock down or knock back
    // Never punches directly (owner feedback: it one-shot you). 'attack' only
    // tells it how close it wants to walk.
    attack: { damage: 0, range: 1, los: true, kind: 'melee' },
    slam: { damage: 22, radius: 2 },   // every square within 2 of it (5x5)
    cone: { damage: 16, length: 4 },   // widening cone toward you, 4 long
    pattern: ['heavy'],
  },
};

export const TIER_INFO = {
  basic: { label: 'BASIC', color: '#8fa3c7' },
  epic: { label: 'EPIC', color: '#9b5cff' },
  legendary: { label: 'LEGENDARY', color: '#ffb02b' },
};
