// Enemy types. Adding an enemy = adding one entry here.
// Most enemies are humans with some cyberware (it's a commodity, not everyone
// has it). Machines (turrets, drones) are rare: at most one per fight.
//
// pattern: the actions an alerted enemy cycles through, one per turn.
//   'attack' move into position and hit you
//   'cover'  move behind cover and gain block
//   'heal'   patch up the most damaged ally (skipped if nobody is hurt)
//   'buff'   close in and permanently raise its own damage
//   'call'   call one reinforcement (once per enemy)
// Unaware enemies ignore the pattern: they patrol their route (see maps.js)
// or stand and look around.
// patrolMove: squares per turn while patrolling unaware (they walk slower than they chase).
export const ENEMIES = {
  thug: {
    // Human, one chrome arm.
    name: 'Street Thug', sprite: 'thug', hp: 28, move: 4, patrolMove: 2, flying: false,
    attack: { damage: 10, range: 1, los: true, kind: 'melee' },
    pattern: ['attack', 'attack', 'buff'],
    buff: { damage: 2 },
  },
  gunner: {
    // Human, smart-eye implant.
    name: 'Ganger', sprite: 'gunner', hp: 20, move: 2, patrolMove: 2, flying: false,
    attack: { damage: 9, range: 7, los: true, kind: 'shot' },
    pattern: ['attack', 'cover', 'attack'],
    cover: { block: 6 },
  },
  medic: {
    // Human, cyber-eyes. Keeps the others standing; weak pistol.
    name: 'Street Medic', sprite: 'medic', hp: 16, move: 3, patrolMove: 2, flying: false,
    attack: { damage: 5, range: 4, los: true, kind: 'shot' },
    pattern: ['heal', 'attack'],
    heal: { amount: 7, range: 3 },
  },
  turret: {
    // Machine (rare). Bolted down: never moves, hits hard at range.
    name: 'Sentry Turret', sprite: 'turret', hp: 24, move: 0, patrolMove: 0, flying: false, machine: true,
    attack: { damage: 9, range: 9, los: true, kind: 'shot' },
    pattern: ['attack'],
  },
  drone: {
    // Machine (rare). Flies over low cover.
    name: 'Hunter Drone', sprite: 'drone', hp: 12, move: 4, patrolMove: 3, flying: true, machine: true,
    attack: { damage: 5, range: 3, los: true, kind: 'shot' },
    pattern: ['attack', 'heal'],
    heal: { amount: 6, range: 4 },
  },
};
