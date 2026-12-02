// Enemy types. Adding an enemy = adding one entry here.
//
// pattern: the actions an alerted enemy cycles through, one per turn.
//   'attack' move into position and hit you
//   'cover'  move behind cover and gain block
//   'heal'   repair the most damaged ally (skipped if nobody is hurt)
//   'buff'   close in and permanently raise its own damage
//   'call'   call one reinforcement (once per enemy)
// Unaware enemies ignore the pattern and just scan (turn to look around).
export const ENEMIES = {
  thug: {
    name: 'Street Thug', sprite: 'thug', hp: 24, move: 4, flying: false,
    attack: { damage: 8, range: 1, los: true, kind: 'melee' },
    pattern: ['attack', 'attack', 'buff'],
    buff: { damage: 2 },
  },
  gunner: {
    name: 'Gunner', sprite: 'gunner', hp: 18, move: 3, flying: false,
    attack: { damage: 7, range: 6, los: true, kind: 'shot' },
    pattern: ['attack', 'cover', 'attack'],
    cover: { block: 6 },
  },
  drone: {
    // Flies: can cross low cover.
    name: 'Hunter Drone', sprite: 'drone', hp: 12, move: 5, flying: true,
    attack: { damage: 5, range: 3, los: true, kind: 'shot' },
    pattern: ['attack', 'heal'],
    heal: { amount: 6, range: 4 },
  },
};
