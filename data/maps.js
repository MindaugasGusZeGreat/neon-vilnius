// Handcrafted combat maps. Each row is one line of squares, top to bottom.
//   #  wall (blocks movement and line of sight)
//   .  street
//   c  low cover (blocks walking, not sight; halves ranged damage from its side)
//   R  reinforcement entry point
//   P  player start
// Enemy facing letters: N, NE, E, SE, S, SW, W, NW. 'scan' is the list of
// directions an unaware enemy turns through, one per turn.
export const MAPS = {
  underpass: {
    name: 'Žirmūnai underpass',
    rows: [
      '############',
      '#...#R.....#',
      '#...#......#',
      '#.c.#..c...#',
      '#..........#',
      '#.##....##.#',
      '#..c.......#',
      '#.......c..#',
      '###..##....#',
      '#.....#....#',
      '#.c........#',
      '#....c..##.#',
      '#.##.......#',
      '#.....c....#',
      '#....P.....#',
      '############',
    ],
    legend: { '#': 'wall', '.': 'floor', c: 'cover', R: 'spawn', P: 'floor' },
    enemies: [
      { kind: 'gunner', x: 2, y: 2, scan: ['S', 'E'] },
      { kind: 'gunner', x: 8, y: 2, scan: ['S', 'W'], pattern: ['call', 'attack', 'cover', 'attack'] },
      { kind: 'drone', x: 6, y: 4, scan: ['S', 'W', 'N', 'E'] },
      { kind: 'thug', x: 5, y: 6, scan: ['S', 'E'] },
      { kind: 'thug', x: 9, y: 9, scan: ['N', 'W'] },
    ],
    reinforcement: { kind: 'thug' },
  },
};
