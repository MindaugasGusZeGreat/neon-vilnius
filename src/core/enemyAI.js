// Enemy brains: choosing intents (shown to the player in advance), carrying
// them out on the enemy turn, and the "danger map" that shows where you'd be hit.
//
// The danger map and the real attack use the same function (bestAttackPlan),
// so what the player is shown is what actually happens.
import { CONFIG } from '../../data/config.js';
import {
  FACING, findReachable, pathTo, distanceField, gridDist, hasLOS, isCoveredFrom,
  isWalkable, key,
} from './grid.js';
import {
  getHero, livingEnemies, blockedKeys, unitAt, calcAttackDamage, dealDamage,
  tickStatuses, spawnEnemy, faceToward,
} from './units.js';
import { checkDetection } from './stealth.js';
import { scanIntent } from './intents.js';

/** Frozen enemies can't move this turn. */
export function moveRangeOf(e) {
  return e.status.freeze > 0 ? 0 : e.def.move;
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
  if (!e.aware) return (e.intent = scanIntent(e));
  const pat = e.pattern;
  for (let i = 0; i < pat.length; i++) {
    const type = pat[(e.patternIndex + i) % pat.length];
    // Skip actions that make no sense right now.
    if (type === 'call' && (e.calledBackup || livingEnemies(state).length >= CONFIG.enemies.maxActive)) continue;
    if (type === 'heal' && !mostInjuredAlly(state, e)) continue;
    e.patternIndex = (e.patternIndex + i + 1) % pat.length;
    return (e.intent = buildIntent(e, type));
  }
  return (e.intent = buildIntent(e, 'attack'));
}

function buildIntent(e, type) {
  switch (type) {
    case 'attack': return { type, damage: e.attack.damage + e.dmgBonus, range: e.attack.range, kind: e.attack.kind };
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
          const d = calcAttackDamage(state, e, target, e.attack.damage, { fromPos: n }).amount;
          if (d > best) best = d;
        }
        out[y * g.w + x] += best;
      }
    }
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
    case 'attack': {
      const plan = bestAttackPlan(state, e, hero);
      if (plan) {
        moveTo(e, plan.reach, plan.k, events);
        faceToward(e, hero);
        performAttack(state, e, hero, events);
      } else {
        approach(state, e, hero, events);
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
  events.push({ t: 'attack', id: e.id, targetId: target.id, kind: e.attack.kind, covered: r.covered });
  dealDamage(state, target, r.amount, events);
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
  if (livingEnemies(state).length >= CONFIG.enemies.maxActive) {
    events.push({ t: 'text', id: e.id, text: 'NO ANSWER', color: '#8fa3c7' });
    return;
  }
  const tile = freeTileNear(state, state.spawnPoint || { x: e.x, y: e.y });
  if (!tile) return;
  events.push({ t: 'call', id: e.id });
  const u = spawnEnemy(state, state.reinforcementKind, tile.x, tile.y, { aware: true, scan: ['S'] });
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
