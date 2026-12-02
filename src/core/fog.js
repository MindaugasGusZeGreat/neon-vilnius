// What the player can see on big maps.
//   seen:    squares you have ever seen (shown in full; the rest is a grey outline)
//   visible: squares you can see right now (enemies elsewhere are hidden)
// An enemy that is about to attack you is always shown, so a threat is never
// invisible (the game's rule: you always see what is coming before you act).
import { CONFIG } from '../../data/config.js';
import { hasLOS } from './grid.js';
import { getHero } from './units.js';

export function initFog(state) {
  const n = state.grid.w * state.grid.h;
  state.fog = { seen: new Uint8Array(n), visible: new Uint8Array(n), version: 0 };
  updateFog(state);
}

/** Recomputes sight from the hero (call after the hero moves). */
export function updateFog(state) {
  const f = state.fog;
  if (!f) return;
  const g = state.grid;
  const hero = getHero(state);
  f.visible.fill(0);
  if (!hero) return;
  const R = CONFIG.fog.sight;
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dy * dy > (R + 0.5) * (R + 0.5)) continue;
      const x = hero.x + dx, y = hero.y + dy;
      if (x < 0 || y < 0 || x >= g.w || y >= g.h) continue;
      if ((dx || dy) && !hasLOS(g, hero, { x, y })) continue;
      const k = y * g.w + x;
      f.visible[k] = 1;
      f.seen[k] = 1;
    }
  }
  f.version++;
}

export function isVisible(state, x, y) {
  return !state.fog || state.fog.visible[y * state.grid.w + x] === 1;
}

/** Should this unit be drawn (and be tappable)? */
export function isRevealed(state, u) {
  if (!state.fog || u.team === 'player') return true;
  if (isVisible(state, u.x, u.y)) return true;
  return !!(u.aware && u.intent && (u.intent.type === 'attack' || u.intent.type === 'slam'));
}
