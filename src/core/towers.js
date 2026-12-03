// Tower mission boards and multi-floor runs: pure rules, no drawing.
import { TOWERS, SIZES, RUN, BOSS_AFTER, BOARD_SIZE, MISSION_NAMES } from '../../data/towers.js';
import { makeRng } from './rng.js';

export function towerState(p, id) {
  p.towers = p.towers || {};
  if (!p.towers[id]) p.towers[id] = { done: 0, cleared: { small: false, medium: false, large: false }, bossBeaten: false };
  return p.towers[id];
}

export const towerOpen = (level, id) => level >= TOWERS[id].minLevel;

/** Sizes this tower offers right now (owner: medium after a small clear, large after a medium). */
export function allowedSizes(p, id) {
  const t = towerState(p, id);
  const s = ['small'];
  if (t.cleared.small) s.push('medium');
  if (t.cleared.medium) s.push('large');
  return s;
}

export function bossAvailable(p, id) {
  const t = towerState(p, id);
  return t.done >= BOSS_AFTER && !t.bossBeaten;
}

/** The board: BOARD_SIZE missions (+ the boss when unlocked). Rerolls when p.boardRoll changes. */
export function missionBoard(p, id) {
  const sizes = allowedSizes(p, id);
  const rng = makeRng(hash(`${id}:${p.boardRoll || 0}`));
  const out = [];
  for (let i = 0; i < BOARD_SIZE; i++) {
    // Usually one of each unlocked size, biggest first when all are open.
    const size = sizes[(sizes.length - 1 - i % sizes.length + sizes.length) % sizes.length];
    out.push(makeMission(id, size, rng, i));
  }
  if (bossAvailable(p, id)) out.push(makeMission(id, 'boss', rng, 9));
  return out;
}

function makeMission(towerId, size, rng, i) {
  const S = SIZES[size];
  const floors = S.floors[0] + Math.floor(rng() * (S.floors[1] - S.floors[0] + 1));
  const names = MISSION_NAMES[size];
  return {
    key: `${towerId}-${size}-${i}`,
    tower: towerId, size, floors,
    name: names[Math.floor(rng() * names.length)],
    seed: Math.floor(rng() * 2 ** 31),
    reward: completionReward(towerId, size),
    bossReady: size !== 'boss' || TOWERS[towerId].bossReady,
  };
}

export function completionReward(towerId, size) {
  const k = 1 + RUN.rewardPerDifficulty * (TOWERS[towerId].difficulty - 1);
  return Object.fromEntries(Object.entries(SIZES[size].reward).map(([m, v]) => [m, Math.round(v * k)]));
}

/** Enemy tier odds for a floor (floor is 1-based). */
export function floorOdds(towerId, floor) {
  const o = RUN.odds;
  const d = TOWERS[towerId].difficulty - 1;
  const f = floor - 1;
  const epic = Math.min(o.max.epic, o.base.epic + o.perDifficulty.epic * d + o.perFloor.epic * f);
  const legendary = Math.min(o.max.legendary, o.base.legendary + o.perDifficulty.legendary * d + o.perFloor.legendary * f);
  return { basic: 1 - epic - legendary, epic, legendary };
}

/** The mid-boss floor of a boss mission (halfway up). */
export const midFloor = (m) => Math.ceil(m.floors / 2);

/** A generated mission definition for one floor, in the shape createCombat expects. */
export function floorMission(m, floor) {
  const T = TOWERS[m.tower];
  const S = SIZES[m.size];
  return {
    name: `${T.name} · ${m.name} · floor ${floor}/${m.floors}`,
    district: T.district, recipe: T.recipe, theme: T.theme,
    walkable: S.walkable, enemies: S.enemies, stashes: S.stashes,
    objective: 'extract', waves: null, fog: true,
    faction: T.faction || 'street',
    // Boss missions: the mid-boss holds the lift halfway up, the boss the top floor.
    boss: m.size !== 'boss' ? null : floor === m.floors ? T.bossKind : floor === midFloor(m) ? T.midBoss : null,
    tierOdds: floorOdds(m.tower, floor),
    brief: T.brief,
  };
}

/** Finished the top floor: reward, count, unlock the next size, reroll boards. */
export function completeMission(p, m) {
  const t = towerState(p, m.tower);
  t.done++;
  if (m.size === 'boss') t.bossBeaten = true;
  else t.cleared[m.size] = true;
  p.boardRoll = (p.boardRoll || 0) + 1;
}

/** Retreated or knocked out: no count, but the boards still reroll (a mission was played). */
export function endMissionEarly(p) { p.boardRoll = (p.boardRoll || 0) + 1; }

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
