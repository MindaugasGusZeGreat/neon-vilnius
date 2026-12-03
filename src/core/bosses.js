// Boss rules: phase changes. Data lives in data/enemies.js (phase2 on a boss).
// Kept apart from units.js so new bosses add rules here, not in the core.
import { spawnEnemy } from './units.js';
import { findReachable } from './grid.js';
import { unitAt } from './units.js';

/** After a boss takes damage: switch to phase 2 at the set share of HP (once). */
export function checkPhase(state, u, events) {
  const p2 = u.def.phase2;
  if (!p2 || u.phase2 || !u.alive || u.hp > u.maxHp * p2.at) return;
  u.phase2 = true;
  u.aware = true;
  u.pattern = p2.pattern;
  u.patternIndex = 0;
  u.moveBonus = (p2.move || u.def.move) - u.def.move;
  u.armor = Math.max(u.armor, p2.armor || 0);
  u.frenzy = !!p2.frenzy;            // attacks twice (Šeškas)
  u.takenPct = p2.takenPct || 0;     // ...but takes more damage
  u.status.stun = 0;
  events.push({ t: 'text', id: u.id, text: p2.text || 'LOCKDOWN', color: '#ff3355' });
  if (p2.armor) events.push({ t: 'armor', id: u.id, armor: u.armor });
  events.push({ t: 'bossPhase', id: u.id, line: p2.line || null });
  for (const kind of p2.call || []) {
    const tile = freeTileNear(state, u);
    if (!tile) break;
    const add = spawnEnemy(state, kind, tile.x, tile.y, { aware: true, scan: ['S'] });
    add.reinforcement = true; // no loot or XP from called guards
    events.push({ t: 'call', id: u.id });
    events.push({ t: 'spawn', id: add.id });
  }
}

function freeTileNear(state, p) {
  for (const n of findReachable(state.grid, p, 6).values()) {
    if ((n.x !== p.x || n.y !== p.y) && !unitAt(state, n.x, n.y)) return n;
  }
  return null;
}
