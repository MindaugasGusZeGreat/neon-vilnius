// Enemy brains: choosing intents (shown to the player in advance), carrying
// them out on the enemy turn, and the "danger map" that shows where you'd be hit.
//
// The danger map and the real attack use the same function (bestAttackPlan),
// so what the player is shown is what actually happens.
import { activeEnemies, pickDoor } from './waves.js';
import { CONFIG } from '../../data/config.js';
import {
  FACING, findReachable, pathTo, distanceField, gridDist, hasLOS, isCoveredFrom,
  isWalkable, key,
} from './grid.js';
import {
  getHero, livingEnemies, blockedKeys, unitAt, calcAttackDamage, dealDamage,
  tickStatuses, spawnEnemy, faceToward, rollEnemyKind,
} from './units.js';
import { checkDetection } from './stealth.js';
import { scanIntent } from './intents.js';

/** Frozen enemies can't move this turn. */
export function moveRangeOf(e) {
  return e.status.freeze > 0 ? 0 : e.def.move + (e.moveBonus || 0);
}

function reachOf(state, e, extraFree = []) {
  return findReachable(state.grid, e, moveRangeOf(e), {
    flying: e.def.flying,
    blocked: blockedKeys(state, [e.id, ...extraFree]),
  });
}

/** Squares an enemy could walk to on its next turn (shown when you tap it). */
export function enemyReach(state, e) {
  return reachOf(state, e);
}

export function canAttackFrom(g, e, from, target) {
  if (from.x === target.x && from.y === target.y) return false;
  if (gridDist(from, target) > e.attack.range) return false;
  return !e.attack.los || hasLOS(g, from, target);
}

// ---------------------------------------------------------------- planning

export function planIntents(state) {
  for (const e of livingEnemies(state)) planIntent(state, e);
}

export function planIntent(state, e) {
  if (e.status.stun > 0) return (e.intent = { type: 'stunned' });
  if (!e.aware) {
    if (e.investigate) return (e.intent = investigateIntent(state, e));
    return (e.intent = e.patrol ? patrolIntent(state, e) : scanIntent(e));
  }
  const pat = e.pattern;
  for (let i = 0; i < pat.length; i++) {
    const type = pat[(e.patternIndex + i) % pat.length];
    // Skip actions that make no sense right now.
    if (type === 'call' && (e.calledBackup || activeEnemies(state) >= CONFIG.enemies.maxActive)) continue;
    if (type === 'heal' && !mostInjuredAlly(state, e)) continue;
    e.patternIndex = (e.patternIndex + i + 1) % pat.length;
    if (type === 'heavy') return (e.intent = heavyIntent(state, e));
    if (type === 'vent') return (e.intent = ventIntent(state, e));
    return (e.intent = buildIntent(e, type));
  }
  return (e.intent = buildIntent(e, 'attack'));
}

/**
 * Unaware patrol: walk a few squares toward the current waypoint. The planned
 * squares are stored on the intent so the player can see the route coming.
 */
function patrolIntent(state, e) {
  let wp = e.patrol[e.patrolIndex];
  if (e.x === wp.x && e.y === wp.y) {
    e.patrolIndex = (e.patrolIndex + 1) % e.patrol.length;
    wp = e.patrol[e.patrolIndex];
  }
  const steps = Math.min(e.def.patrolMove ?? 2, moveRangeOf(e));
  return { type: 'patrol', path: walkToward(state, e, wp, steps) };
}

/**
 * Something hacked it (or an ally next to it): still unaware, but it walks at
 * full speed toward where the hack came from, looking that way. Its vision cone
 * moves with it, so it may spot you. Once there, it goes back to normal duty.
 */
function investigateIntent(state, e) {
  const wp = e.investigate;
  if (gridDist(e, wp) <= 1) {
    e.investigate = null;
    return e.patrol ? patrolIntent(state, e) : scanIntent(e);
  }
  return { type: 'investigate', path: walkToward(state, e, wp, moveRangeOf(e)), to: { ...wp } };
}

/** Squares to walk this turn to get as close to `wp` as possible within `steps`. */
function walkToward(state, e, wp, steps) {
  const g = state.grid;
  const reach = findReachable(g, e, steps, { flying: e.def.flying, blocked: blockedKeys(state, [e.id]) });
  const field = distanceField(g, wp, e.def.flying);
  let best = null;
  for (const [k, n] of reach) {
    if (!best || field[k] < best.d || (field[k] === best.d && n.cost < best.cost)) best = { k, d: field[k], cost: n.cost };
  }
  return best ? pathTo(reach, best.k) : [];
}

/**
 * Legendary heavy attacks. They always wind up: planned (and shown) one turn
 * ahead, and it stands still to deliver them, so you can always step clear.
 *   - You're within 2 squares: GROUND SLAM on every square around it.
 *   - You're in front of it, up to 4 away with a clear line: SHOCKWAVE cone at you.
 *   - Otherwise it ADVANCES (walks closer) and does not attack that turn.
 */
function heavyIntent(state, e) {
  const hero = getHero(state);
  const def = e.def;
  if (!hero) return { type: 'advance' };
  const g = state.grid;
  const cheb = Math.max(Math.abs(hero.x - e.x), Math.abs(hero.y - e.y));
  if (cheb <= def.slam.radius) {
    const tiles = [];
    const r = def.slam.radius;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = e.x + dx, y = e.y + dy;
        if ((dx || dy) && isWalkable(g, x, y, false)) tiles.push({ x, y });
      }
    }
    return { type: 'slam', shape: 'around', damage: def.slam.damage + e.dmgBonus, tiles };
  }
  // Shockwave: the cone opens toward you along the main direction you're in.
  const dx = hero.x - e.x, dy = hero.y - e.y;
  const dir = Math.abs(dx) >= Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
  const tiles = [];
  for (let f = 1; f <= def.cone.length; f++) {
    const w = Math.floor(f / 2);
    for (let l = -w; l <= w; l++) {
      const x = e.x + dir.x * f + (dir.y !== 0 ? l : 0);
      const y = e.y + dir.y * f + (dir.x !== 0 ? l : 0);
      if (isWalkable(g, x, y, false) && hasLOS(g, e, { x, y })) tiles.push({ x, y });
    }
  }
  if (tiles.some((t) => t.x === hero.x && t.y === hero.y)) {
    return { type: 'slam', shape: 'cone', damage: def.cone.damage + e.dmgBonus, tiles, dir };
  }
  return { type: 'advance' };
}

/**
 * Šeškas' vent dive: he picks a vent square next to where you stand now and,
 * on his turn, bursts out of it hitting every marked square around it. Shown a
 * turn ahead (as a slam, so the danger map and threat lines already know it):
 * step out of the red squares.
 */
function ventIntent(state, e) {
  const hero = getHero(state);
  if (!hero) return { type: 'advance' };
  const g = state.grid;
  let emerge = null;
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = hero.x + dx, y = hero.y + dy;
    if (isWalkable(g, x, y, false) && !unitAt(state, x, y)) { emerge = { x, y }; break; }
  }
  if (!emerge) return buildIntent(e, 'attack');
  const tiles = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = emerge.x + dx, y = emerge.y + dy;
      if (isWalkable(g, x, y, false)) tiles.push({ x, y });
    }
  }
  return { type: 'slam', shape: 'vent', damage: e.def.vent.damage + e.dmgBonus, tiles, emerge };
}

/** How many times an 'attack' intent hits (Šeškas' FRENZY: twice). */
const hitsOf = (e) => (e.frenzy ? 2 : 1);

function inSlam(it, pos) {
  return it.tiles.some((t) => t.x === pos.x && t.y === pos.y);
}

function buildIntent(e, type) {
  switch (type) {
    case 'attack': return { type, damage: e.attack.damage + e.dmgBonus, range: e.attack.range, kind: e.attack.kind, hits: hitsOf(e), ambush: !!(e.ambushReady && e.def.ambush) };
    case 'vanish': return { type };
    case 'cover': return { type, block: e.def.cover.block };
    case 'heal': return { type, amount: e.def.heal.amount };
    case 'buff': return { type, amount: e.def.buff.damage };
    case 'call': return { type };
    default: return { type: 'react' };
  }
}

export function mostInjuredAlly(state, e) {
  let best = null;
  for (const a of livingEnemies(state)) {
    const missing = a.maxHp - a.hp;
    if (missing > 0 && (!best || missing > best.maxHp - best.hp)) best = a;
  }
  return best;
}

// ---------------------------------------------------------------- danger map

/**
 * For every square: how much damage you'd take if you ended your turn there.
 * Only enemies whose intent is 'attack' count. onlyId limits it to one enemy.
 */
export function dangerMap(state, onlyId = null) {
  const g = state.grid;
  const out = new Float32Array(g.w * g.h);
  const hero = getHero(state);
  for (const e of livingEnemies(state)) {
    if (onlyId !== null && e.id !== onlyId) continue;
    if (e.aware && e.intent && e.intent.type === 'slam') {
      for (const t of e.intent.tiles) out[t.y * g.w + t.x] += e.intent.damage;
      continue;
    }
    if (!e.aware || !e.intent || e.intent.type !== 'attack') continue;
    // The hero will have moved, so their current square doesn't block the enemy.
    const reach = reachOf(state, e, hero ? [hero.id] : []);
    for (let y = 0; y < g.h; y++) {
      for (let x = 0; x < g.w; x++) {
        if (!isWalkable(g, x, y, false)) continue;
        const target = { x, y, team: 'player' };
        let best = 0;
        for (const n of reach.values()) {
          if (n.x === x && n.y === y) continue;
          if (!canAttackFrom(g, e, n, target)) continue;
          const d = calcAttackDamage(state, e, target, e.attack.damage, { fromPos: n }).amount * hitsOf(e);
          if (d > best) best = d;
        }
        out[y * g.w + x] += best;
      }
    }
  }
  return out;
}

/**
 * Who would hit someone standing at `pos` at the end of your turn, from where,
 * and for how much. Same choice as the real attack (bestAttackPlan scoring).
 */
export function threatsAt(state, pos) {
  const g = state.grid;
  const hero = getHero(state);
  const target = { x: pos.x, y: pos.y, team: 'player' };
  const out = [];
  for (const e of livingEnemies(state)) {
    if (e.aware && e.intent && e.intent.type === 'slam') {
      if (inSlam(e.intent, pos)) out.push({ id: e.id, from: { x: e.x, y: e.y }, damage: e.intent.damage, kind: 'slam' });
      continue;
    }
    if (!e.aware || !e.intent || e.intent.type !== 'attack') continue;
    const reach = reachOf(state, e, hero ? [hero.id] : []);
    let best = null;
    for (const n of reach.values()) {
      if (n.x === pos.x && n.y === pos.y) continue;
      if (!canAttackFrom(g, e, n, target)) continue;
      const dmg = calcAttackDamage(state, e, target, e.attack.damage, { fromPos: n }).amount * hitsOf(e);
      const safe = e.attack.range > 1 && isCoveredFrom(g, n, target) ? 3 : 0;
      const score = dmg * 10 + safe - n.cost;
      if (!best || score > best.score) best = { score, from: { x: n.x, y: n.y }, damage: dmg };
    }
    if (best) out.push({ id: e.id, from: best.from, damage: best.damage, kind: e.attack.kind });
  }
  return out;
}

// ---------------------------------------------------------------- enemy turn

export function runEnemyTurn(state, events) {
  // livingEnemies returns a new array: units spawned during this turn act next turn.
  for (const e of livingEnemies(state)) {
    if (state.phase !== 'enemy') return;
    if (!e.alive) continue;
    // Marks whose turn it is, so the screen can show enemies acting one at a time.
    events.push({ t: 'actor', id: e.id });
    e.block = 0; // block lasts until the owner's next turn
    tickStatuses(state, e, events);
    if (!e.alive || state.phase !== 'enemy') continue;
    if (e.status.stun > 0) {
      e.status.stun--;
      if (e.status.freeze > 0) e.status.freeze--;
      events.push({ t: 'text', id: e.id, text: 'STUNNED', color: '#ffe14d' });
      continue;
    }
    act(state, e, events);
    if (e.status.freeze > 0) e.status.freeze--;
    if (state.phase === 'enemy') checkDetection(state, events);
  }
}

function act(state, e, events) {
  const hero = getHero(state);
  const it = e.intent || { type: 'react' };
  switch (it.type) {
    case 'scan': {
      e.scanIndex = (e.scanIndex + 1) % e.scan.length;
      e.facing = { ...FACING[e.scan[e.scanIndex]] };
      events.push({ t: 'face', id: e.id, facing: { ...e.facing } });
      return;
    }
    case 'react':
      approach(state, e, hero, events);
      return;
    case 'investigate':
    case 'patrol': {
      // Walk the planned route, stopping early if someone now stands in the way.
      const walked = [];
      for (const p of it.path || []) {
        if (unitAt(state, p.x, p.y)) break;
        const dx = Math.sign(p.x - e.x), dy = Math.sign(p.y - e.y);
        if (dx || dy) e.facing = { x: dx, y: dy };
        e.x = p.x;
        e.y = p.y;
        walked.push(p);
      }
      if (walked.length) events.push({ t: 'move', id: e.id, path: walked, facing: { ...e.facing } });
      // Investigators look toward where the hack came from.
      if (it.type === 'investigate') {
        faceToward(e, it.to);
        events.push({ t: 'face', id: e.id, facing: { ...e.facing } });
        if (gridDist(e, it.to) <= 1) e.investigate = null;
      }
      return;
    }
    case 'attack': {
      const plan = bestAttackPlan(state, e, hero);
      if (plan) {
        moveTo(e, plan.reach, plan.k, events);
        faceToward(e, hero);
        performAttack(state, e, hero, events);
        // FRENZY: a second swing if you're still standing and in reach.
        if (e.frenzy && e.alive && hero.alive && state.phase === 'enemy' && canAttackFrom(state.grid, e, e, hero)) {
          performAttack(state, e, hero, events);
        }
      } else {
        approach(state, e, hero, events);
      }
      return;
    }
    case 'advance':
      approach(state, e, hero, events);
      return;
    case 'vanish':
      vanish(state, e, hero, events);
      return;
    case 'slam': {
      if (it.emerge) {
        // Out of the vent: the nearest free square to the planned one.
        const to = unitAt(state, it.emerge.x, it.emerge.y) ? freeTileNear(state, it.emerge) : it.emerge;
        if (to) blink(e, to, events);
        if (hero) faceToward(e, hero);
      }
      if (it.dir) e.facing = { ...it.dir };
      events.push({ t: 'slam', id: e.id, tiles: it.tiles, shape: it.shape });
      for (const u of state.units) {
        if (u.alive && u.team === 'player' && inSlam(it, u)) dealDamage(state, u, it.damage, events);
      }
      return;
    }
    case 'cover':
      takeCover(state, e, hero, it, events);
      return;
    case 'heal':
      healAlly(state, e, it, events);
      return;
    case 'buff':
      approach(state, e, hero, events);
      e.dmgBonus += it.amount;
      events.push({ t: 'buff', id: e.id, amount: it.amount });
      return;
    case 'call':
      callBackup(state, e, events);
      return;
    default:
  }
}

/** Where to stand to hit the target hardest (ties: shortest walk, prefer cover). */
export function bestAttackPlan(state, e, target) {
  const g = state.grid;
  const reach = reachOf(state, e);
  let best = null;
  for (const [k, n] of reach) {
    if (!canAttackFrom(g, e, n, target)) continue;
    const dmg = calcAttackDamage(state, e, target, e.attack.damage, { fromPos: n }).amount;
    const safe = e.attack.range > 1 && isCoveredFrom(g, n, target) ? 3 : 0;
    const score = dmg * 10 + safe - n.cost;
    if (!best || score > best.score) best = { k, score, reach };
  }
  return best;
}

function moveTo(e, reach, k, events) {
  const path = pathTo(reach, k);
  if (!path.length) return;
  const last = path[path.length - 1];
  const prev = path.length > 1 ? path[path.length - 2] : { x: e.x, y: e.y };
  const dx = Math.sign(last.x - prev.x);
  const dy = Math.sign(last.y - prev.y);
  if (dx || dy) e.facing = { x: dx, y: dy };
  e.x = last.x;
  e.y = last.y;
  events.push({ t: 'move', id: e.id, path });
}

/** Get closer: prefer a square it could attack from, else the nearest by walking distance. */
function approach(state, e, target, events) {
  const g = state.grid;
  const field = distanceField(g, target, e.def.flying);
  const reach = reachOf(state, e);
  let best = null;
  for (const [k, n] of reach) {
    const canHit = canAttackFrom(g, e, n, target);
    const score = (canHit ? 1000 : 0) - field[k] * 10 - n.cost;
    if (!best || score > best.score) best = { k, score };
  }
  if (best && best.k !== key(g, e.x, e.y)) moveTo(e, reach, best.k, events);
  faceToward(e, target);
}

function performAttack(state, e, target, events) {
  const r = calcAttackDamage(state, e, target, e.attack.damage);
  e.ambushReady = false;
  events.push({ t: 'attack', id: e.id, targetId: target.id, kind: e.attack.kind, covered: r.covered });
  if (r.ambush) events.push({ t: 'text', id: e.id, text: 'AMBUSH', color: '#ff3355' });
  dealDamage(state, target, r.amount, events);
}

/** Instant reposition (vents, vanishing): no walk animation, no path. */
function blink(e, to, events) {
  e.x = to.x;
  e.y = to.y;
  events.push({ t: 'blink', id: e.id, to: { x: to.x, y: to.y } });
}

/**
 * Kiaunė slips away to a free square near you that you can't see, preferring
 * one behind you (out of sight first, then behind you if the room is open).
 * She never jumps across the map: only squares within 14 of where she is.
 * Her next hit is an ambush.
 */
function vanish(state, e, hero, events) {
  const g = state.grid;
  const range = e.def.vanish.range;
  let best = null;
  if (hero) {
    const R = range + 4;
    for (let y = hero.y - R; y <= hero.y + R; y++) {
      for (let x = hero.x - R; x <= hero.x + R; x++) {
        const d = gridDist(hero, { x, y });
        if (d < 2 || d > R || gridDist(e, { x, y }) > 14 || !isWalkable(g, x, y, false) || unitAt(state, x, y)) continue;
        const hidden = !hasLOS(g, hero, { x, y });
        const behind = (x - hero.x) * (hero.facing?.x || 0) + (y - hero.y) * (hero.facing?.y || 0) < 0;
        const score = (hidden ? 20 : 0) + (behind ? 6 : 0) - (d > range ? (d - range) * 3 : 0) - d + state.rng() * 2;
        if (!best || score > best.score) best = { x, y, score };
      }
    }
  }
  events.push({ t: 'text', id: e.id, text: 'VANISHED', color: '#9b5cff' });
  if (best) blink(e, best, events);
  if (hero) faceToward(e, hero);
  e.block += e.def.vanish.block;
  e.ambushReady = true;
}

function takeCover(state, e, hero, it, events) {
  const g = state.grid;
  const reach = reachOf(state, e);
  let best = null;
  for (const [k, n] of reach) {
    const covered = isCoveredFrom(g, n, hero);
    const shoot = canAttackFrom(g, e, n, hero);
    const score = (covered ? 20 : 0) + (shoot ? 6 : 0) - n.cost * 0.5;
    if (!best || score > best.score) best = { k, score };
  }
  if (best && best.k !== key(g, e.x, e.y)) moveTo(e, reach, best.k, events);
  faceToward(e, hero);
  e.block += it.block;
  events.push({ t: 'block', id: e.id, amount: it.block });
}

function healAlly(state, e, it, events) {
  const ally = mostInjuredAlly(state, e);
  if (!ally) {
    events.push({ t: 'text', id: e.id, text: 'IDLE', color: '#8fa3c7' });
    return;
  }
  const range = e.def.heal.range;
  if (gridDist(e, ally) > range) {
    const reach = reachOf(state, e);
    let best = null;
    for (const [k, n] of reach) {
      const d = gridDist(n, ally);
      const score = (d <= range ? 1000 : 0) - d * 10 - n.cost;
      if (!best || score > best.score) best = { k, score };
    }
    if (best && best.k !== key(state.grid, e.x, e.y)) moveTo(e, reach, best.k, events);
  }
  if (gridDist(e, ally) <= range) {
    const amount = Math.min(it.amount, ally.maxHp - ally.hp);
    ally.hp += amount;
    events.push({ t: 'heal', id: ally.id, amount, sourceId: e.id });
  }
}

function callBackup(state, e, events) {
  e.calledBackup = true;
  if (activeEnemies(state) >= CONFIG.enemies.maxActive) {
    events.push({ t: 'text', id: e.id, text: 'NO ANSWER', color: '#8fa3c7' });
    return;
  }
  // Backup comes through the reinforcement door nearest the caller.
  const door = (state.spawns && state.spawns.length ? pickDoor(state, e) : null) || state.spawnPoint || { x: e.x, y: e.y };
  const tile = freeTileNear(state, door);
  if (!tile) return;
  events.push({ t: 'call', id: e.id });
  // Backup rolls like any enemy, but never a legendary.
  const u = spawnEnemy(state, rollEnemyKind(state, { maxTier: 'epic' }), tile.x, tile.y, { aware: true, scan: ['S'] });
  u.reinforcement = true; // no loot from backup, so calls can't be farmed
  events.push({ t: 'spawn', id: u.id });
}

/** Nearest walkable, unoccupied square to p (reinforcements arrive here). */
function freeTileNear(state, p) {
  const reach = findReachable(state.grid, p, 30);
  for (const n of reach.values()) {
    if (!unitAt(state, n.x, n.y)) return n;
  }
  return null;
}
