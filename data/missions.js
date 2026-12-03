// Missions: where a fight happens and how its map is built.
// A mission either names a handcrafted map in maps.js ('map') or a recipe the
// map generator (src/core/mapgen.js) builds a fresh map from every time.
//
//   recipe     'streets'   back alleys opening into courtyards
//              'warehouse' halls with shelving, offices, a loading yard
//   walkable   [min, max] squares you can stand on (the map's real size)
//   enemies    [min, max] enemies placed at the start, in groups
//   stashes    [min, max] loot stashes hidden around the map
//   medkits    how many you bring (later: bought at the hub and packed before a mission)
//   theme      colour mood from data/themes.js (art director's list)
//   objective  'extract' = reach the exit at the far end; 'clear' = kill everyone
//   waves      null = nobody comes; otherwise reinforcements arrive once the
//              alarm is up (anyone has spotted you): first wave 'delay' turns
//              after, then one every 'every' turns, 'size' enemies each, at
//              most 'max' waves. Waves stop if every alerted enemy is dead or lost you.
export const MISSIONS = {
  // The first mission: teaches the game step by step (lines in data/tutorial.js).
  // Finishing it unlocks the hub (milestone 3).
  tutorial: {
    name: 'First job: Užupis',
    district: 'Užupis',
    map: 'tutorial',
    theme: 'uzupis',
    objective: 'extract',
    loot: true,
    fog: true,
    medkits: 2,
    waves: null,
    gear: 'common',          // the common skeleton's basic kit: punch, pistol, hack, armor (owner, 2026-12-03)
    tutorial: 'first',
    brief: 'Lizdeika has a small job for you: three gang lookouts in a back yard near the river. Learn how your skeleton moves, take what you find, get out at the top.',
  },
  backstreets: {
    name: 'Užupis back streets',
    district: 'Užupis',
    recipe: 'streets',
    theme: 'uzupis',
    walkable: [500, 1000],   // owner, round 12: half size while testing
    enemies: [7, 10],
    stashes: [3, 5],
    medkits: 2,
    objective: 'extract',
    waves: null,             // owner, round 12: waves only for special events (tower assaults)
    brief: 'A gang has taken the courtyards behind the old bakery. Cut through, grab what you can, get out at the far end. Shops, stalls and back yards: watch the corners.',
  },
  warehouse: {
    name: 'Vilnelė riverside warehouse',
    district: 'Užupis',
    recipe: 'warehouse',
    theme: 'riverside',          // interim until the warehouse district has its own
    walkable: [550, 1000],
    enemies: [7, 10],
    stashes: [3, 5],
    medkits: 2,
    objective: 'extract',
    waves: null,
    brief: 'A smuggler warehouse on the river. Guards, turrets, crates of stolen tech. No backup is coming for them, but they are dug in. The loading dock at the far end is your way out.',
  },
  arena: {
    name: 'Užupis back street',
    district: 'Užupis',
    map: 'underpass',
    theme: 'uzupis',
    objective: 'clear',
    medkits: 2,
    waves: null,
    brief: 'The small test fight: one street, clear every hostile.',
  },
};
