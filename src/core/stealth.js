// Stealth: vision cones, getting spotted, noise and losing pursuers.
import { CONFIG } from '../../data/config.js';
import { hasLOS, tileAt, euclid } from './grid.js';
import { getHero, livingEnemies } from './units.js';
import { interruptIntent } from './intents.js';
import { planIntent } from './enemyAI.js';
import { activeEnemies } from './waves.js';

const S = CONFIG.stealth;

/** Can this (unaware) viewer see `pos` inside its vision cone? */
export function canSeeInCone(grid, viewer, pos) {
  const dx = pos.x - viewer.x;
  const dy = pos.y - viewer.y;
  const d = Math.hypot(dx, dy);
  if (d === 0) return true;
  if (d > S.visionRange + 0.01) return false;
  const f = viewer.facing;
  const cos = (dx * f.x + dy * f.y) / (d * Math.hypot(f.x, f.y));
  if (cos < Math.cos((S.visionHalfAngle * Math.PI) / 180) - 1e-6) return false;
  return hasLOS(grid, viewer, pos);
}

/** Every square inside a viewer's cone (for drawing it on the grid). */
export function coneTiles(grid, viewer) {
  const out = [];
  const R = Math.ceil(S.visionRange);
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      if (!dx && !dy) continue;
      const p = { x: viewer.x + dx, y: viewer.y + dy };
      if (tileAt(grid, p.x, p.y) === 'wall') continue;
      if (canSeeInCone(grid, viewer, p)) out.push(p);
    }
  }
  return out;
}

/** Unaware enemies that would see someone standing at pos. */
export function spottersOf(state, pos) {
  return livingEnemies(state).filter((e) => !e.aware && canSeeInCone(state.grid, e, pos));
}

/**
 * Makes an enemy aware of you. If it happens during your turn, it immediately
 * picks a real plan (usually an attack) so it acts on its next turn - unless
 * the optional grace turn is on, in which case it only closes in first.
 */
export function alertEnemy(state, e, events, { shout = false, force = false } = {}) {
  if (!e.alive || e.aware) return;
  // At most 10 enemies hunt you at once (big maps hold more). Extra ones that
  // only heard or saw something come to look instead; one you hit always joins.
  if (!force && activeEnemies(state) >= CONFIG.enemies.maxActive) {
    if (!e.def.machine && !e.investigate) {
      const hero = getHero(state);
      e.investigate = { x: hero.x, y: hero.y };
      planIntent(state, e);
      events.push({ t: 'text', id: e.id, text: '?!', color: '#ffe14d' });
    }
    return;
  }
  e.aware = true;
  events.push({ t: 'alert', id: e.id });
  if (state.phase === 'player') {
    if (S.alertGraceTurn) interruptIntent(e, 'react');
    else planIntent(state, e);
  }
  if (shout) {
    for (const o of livingEnemies(state)) {
      if (!o.aware && euclid(o, e) <= S.shoutRadius) alertEnemy(state, o, events);
    }
  }
}

/** Checks every unaware enemy's cone against the hero. Returns true if spotted. */
export function checkDetection(state, events) {
  const hero = getHero(state);
  if (!hero || !hero.alive) return false;
  const spotters = spottersOf(state, hero);
  for (const e of spotters) {
    if (e.aware) continue; // already alerted by an earlier spotter's shout
    events.push({ t: 'spotted', id: e.id });
    alertEnemy(state, e, events, { shout: true });
  }
  return spotters.length > 0;
}

/** A loud action: every unaware enemy within radius becomes aware. */
export function makeNoise(state, pos, radius, events) {
  events.push({ t: 'noise', x: pos.x, y: pos.y, r: radius });
  for (const e of livingEnemies(state)) {
    if (!e.aware && euclid(e, pos) <= radius) alertEnemy(state, e, events);
  }
}

/** Optical camo: aware enemies without a clear view of you lose track. */
export function vanish(state, events) {
  const hero = getHero(state);
  for (const e of livingEnemies(state)) {
    if (!e.aware) continue;
    const sees = euclid(e, hero) <= S.visionRange && hasLOS(state.grid, e, hero);
    if (!sees) {
      e.aware = false;
      events.push({ t: 'lost', id: e.id });
      interruptIntent(e, 'scan');
    }
  }
}
