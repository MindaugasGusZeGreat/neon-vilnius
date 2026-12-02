// The alarm and reinforcement waves (only on missions that have waves).
// Once any enemy is aware of you the alarm is up: the first wave arrives a
// few turns later through a reinforcement door, then more every few turns.
// If every alerted enemy is dead or has lost you, the alarm drops and the
// waves stop. Stay quiet and nobody comes.
import { CONFIG } from '../../data/config.js';
import { livingEnemies, spawnEnemy, rollEnemyKind, unitAt, getHero } from './units.js';
import { findReachable, distanceField, key } from './grid.js';

/** Living enemies that know about you (the "at most 10 active" cap counts these). */
export function activeEnemies(state) {
  return livingEnemies(state).filter((e) => e.aware).length;
}

/** Raises or drops the alarm to match who is aware of you. */
export function updateAlarm(state, events) {
  if (!state.waves) return;
  const a = state.alarm;
  const aware = livingEnemies(state).some((e) => e.aware);
  if (!a.on && aware && a.count < state.waves.max) {
    a.on = true;
    a.next = state.turn + state.waves.delay;
    events.push({ t: 'alarm', on: true, turns: a.next - state.turn });
  } else if (a.on && !aware) {
    a.on = false;
    events.push({ t: 'alarm', on: false });
  }
}

/** End of the enemy turn: a wave arrives if it is due. */
export function runWaves(state, events) {
  if (!state.waves) return;
  const a = state.alarm;
  if (!a.on || state.turn < a.next || a.count >= state.waves.max) return;
  a.count++;
  a.next = state.turn + state.waves.every;
  const [lo, hi] = state.waves.size;
  let n = lo + Math.floor(state.rng() * (hi - lo + 1));
  n = Math.min(n, CONFIG.enemies.maxActive - activeEnemies(state));
  const door = pickDoor(state);
  const ids = [];
  for (let i = 0; i < n && door; i++) {
    const tile = freeTileNear(state, door);
    if (!tile) break;
    const u = spawnEnemy(state, rollEnemyKind(state, { maxTier: 'epic' }), tile.x, tile.y, { aware: true, scan: ['S'] });
    u.reinforcement = true;
    ids.push(u.id);
    events.push({ t: 'spawn', id: u.id });
  }
  events.push({ t: 'wave', count: ids.length, last: a.count >= state.waves.max });
  if (a.count >= state.waves.max) a.on = false;
}

/** The reinforcement door to use: close enough to matter, not on top of you. */
export function pickDoor(state, near = null) {
  const doors = state.spawns || [];
  if (!doors.length) return null;
  const from = near || getHero(state);
  const d = distanceField(state.grid, from);
  const scored = doors.map((p) => ({ p, d: d[key(state.grid, p.x, p.y)] })).filter((s) => s.d < 1e9);
  if (!scored.length) return doors[0];
  const ok = scored.filter((s) => s.d >= 8).sort((x, y) => x.d - y.d);
  return (ok[0] || scored.sort((x, y) => y.d - x.d)[0]).p;
}

/** Nearest walkable, unoccupied square to p. */
export function freeTileNear(state, p) {
  const reach = findReachable(state.grid, p, 30);
  for (const n of reach.values()) {
    if (!unitAt(state, n.x, n.y)) return n;
  }
  return null;
}
