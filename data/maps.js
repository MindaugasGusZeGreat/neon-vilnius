// Handcrafted combat maps. Each row is one line of squares, top to bottom.
//   #  wall (blocks movement and line of sight)
//   .  street
//   c  low cover (blocks walking, not sight; halves ranged damage from its side)
//   R  reinforcement entry point
//   P  player start
//   E  exit (extraction point)          L  loot stash
// 'enemies' are SLOTS: each one rolls a random enemy (basic / epic / legendary,
// odds in config.js) unless it names a fixed 'kind'.
// Facing letters: N, NE, E, SE, S, SW, W, NW. 'scan' is the list of
// directions an unaware enemy turns through, one per turn.
// 'patrol' is a list of [x, y] waypoints an unaware enemy walks between, in a loop.
export const MAPS = {
  // The tutorial (owner, round 12: the first mission teaches the game, then the
  // hub opens). Start bottom-left, a stash down the side street, one guard with
  // his back to you in the alley, a guarded yard, the exit at the top.
  tutorial: {
    name: 'First job: Užupis',
    rows: [
      '################',
      '######..E..#####',
      '######.....#####',
      '####..c...c..###',
      '###..........###',
      '###..c....c..###',
      '###..........###',
      '###.###..###.###',
      '#######..#######',
      '#######..#######',
      '#######..#######',
      '#######..#######',
      '#####.....######',
      '#####.c...######',
      '####......######',
      '####...........#',
      '####..P......L.#',
      '################',
    ],
    legend: { '#': 'wall', '.': 'floor', c: 'cover', P: 'floor', E: 'exit', L: 'floor' },
    enemies: [
      { x: 7, y: 9, kind: 'ganger', scan: ['N'] },                                  // back turned: the sneak attack lesson
      { x: 4, y: 6, kind: 'punk', scan: ['E'], patrol: [[4, 6], [11, 6]] },          // yard patrol
      { x: 10, y: 4, kind: 'ganger', scan: ['S', 'SW', 'W', 'SW'] },                 // yard lookout
    ],
    // Art notes, purely visual (the rules never read them): what kind of place
    // each part of the map is, and what each cover square looks like.
    //   zones: [zone, x, y, w, h], zone = 'yard' | 'alley' | 'shop' (the rest is street)
    //   decor: 'x,y' -> object name from data/tiles.js (crates, barrels, bin, vending, planter...)
    art: {
      zones: [['yard', 3, 1, 10, 7], ['alley', 5, 8, 5, 7]],
      decor: { '6,3': 'barrels', '10,3': 'crates', '5,5': 'crates', '10,5': 'bin', '6,13': 'vending' },
    },
  },
  underpass: {
    name: 'Užupis back street',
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
      { x: 2, y: 2, scan: ['S', 'SE', 'E', 'SE'] },
      { x: 8, y: 2, scan: ['S', 'W'] },
      { x: 6, y: 4, scan: ['S', 'W', 'N', 'E'] },
      { x: 5, y: 6, scan: ['E'], patrol: [[5, 6], [9, 6]] },
      { x: 9, y: 9, scan: ['S'], patrol: [[9, 9], [10, 13]] },
      { x: 2, y: 9, scan: ['E', 'S', 'N'] },
    ],
  },
};
