// Missions: where a fight happens and how its map is built.
// A mission either names a handcrafted map in maps.js ('map') or a recipe the
// map generator (src/core/mapgen.js) builds a fresh map from every time.
//
//   recipe     'streets'   back alleys opening into courtyards
//              'warehouse' halls with shelving, offices, a loading yard
//   walkable   [min, max] squares you can stand on (the map's real size)
//   enemies    [min, max] enemies placed at the start, in groups
//   stashes    [min, max] loot stashes hidden around the map
//   objective  'extract' = reach the exit at the far end; 'clear' = kill everyone
//   waves      null = nobody comes; otherwise reinforcements arrive once the
//              alarm is up (anyone has spotted you): first wave 'delay' turns
//              after, then one every 'every' turns, 'size' enemies each, at
//              most 'max' waves. Waves stop if every alerted enemy is dead or lost you.
export const MISSIONS = {
  backstreets: {
    name: 'Užupis back streets',
    district: 'Užupis',
    recipe: 'streets',
    walkable: [1000, 2000],
    enemies: [12, 16],
    stashes: [5, 8],
    objective: 'extract',
    waves: { delay: 2, every: 4, size: [2, 2], max: 2 },
    brief: 'A gang has taken the courtyards behind the old bakery. Cut through, grab what you can, get out at the far end. If they raise the alarm, more will come.',
  },
  warehouse: {
    name: 'Vilnelė riverside warehouse',
    district: 'Užupis',
    recipe: 'warehouse',
    walkable: [1100, 2000],
    enemies: [12, 16],
    stashes: [6, 9],
    objective: 'extract',
    waves: null,
    brief: 'A smuggler warehouse on the river. Guards, turrets, crates of stolen tech. No backup is coming for them, but they are dug in. The loading dock at the far end is your way out.',
  },
  arena: {
    name: 'Užupis back street',
    district: 'Užupis',
    map: 'underpass',
    objective: 'clear',
    waves: null,
    brief: 'The small test fight: one street, clear every hostile.',
  },
};
