// Units (the player and enemies): creation, lookups, damage and statuses.
// Teams are generic ('player' / 'enemy') so a squad can be added later.
import { CONFIG } from '../../data/config.js';
import { ENEMIES, factionsOf } from '../../data/enemies.js';
import { checkPhase } from './bosses.js';
import { FACING, gridDist, isCoveredFrom, key, tileAt } from './grid.js';
import { dropLoot } from './loot.js';

export function emptyStatus() {
  return { burn: 0, poison: 0, freeze: 0, stun: 0 };
}

/** The player unit currently being controlled. */
export function getHero(state) {
  return state.units.find((u) => u.id === state.activeUnitId) || null;
}

export function livingEnemies(state) {
  return state.units.filter((u) => u.team === 'enemy' && u.alive);
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

/** Squares other living units stand on (so paths go around them). */
export function blockedKeys(state, exceptIds = []) {
  const s = new Set();
  for (const u of state.units) {
    if (u.alive && !exceptIds.includes(u.id)) s.add(key(state.grid, u.x, u.y));
  }
  return s;
}

export function addPlayerUnit(state, x, y) {
  const u = {
    id: state.nextUnitId++, team: 'player', kind: 'player', name: 'You', sprite: 'player',
    x, y, hp: CONFIG.player.maxHp, maxHp: CONFIG.player.maxHp, block: 0, alive: true,
    status: emptyStatus(), facing: { x: 0, y: -1 }, move: CONFIG.player.move, moveLeft: 0,
    dmgBonus: 0, aware: true,
  };
  state.units.push(u);
  return u;
}

/**
 * Rolls a random enemy: first the tier (basic 70% / epic 25% / legendary 5%,
 * see config.js), then a kind from that tier. Kinds with maxPerFight already
 * in the fight are skipped; if a tier has nothing left, it drops a tier.
 */
export function rollEnemyKind(state, { maxTier = 'legendary' } = {}) {
  const order = ['basic', 'epic', 'legendary'];
  const odds = state.tierOdds || CONFIG.enemies.tierOdds;
  let r = state.rng();
  let tier = 'basic';
  if (r < odds.legendary) tier = 'legendary';
  else if (r < odds.legendary + odds.epic) tier = 'epic';
  let ti = Math.min(order.indexOf(tier), order.indexOf(maxTier));
  for (; ti >= 0; ti--) {
    const pool = Object.keys(ENEMIES).filter((k) => {
      const d = ENEMIES[k];
      if (d.tier !== order[ti]) return false;
      if (!factionsOf(d).includes(state.faction || 'street')) return false;
      const have = state.units.filter((u) => u.kind === k).length;
      return !d.maxPerFight || have < d.maxPerFight;
    });
    if (pool.length) return pool[Math.floor(state.rng() * pool.length)];
  }
  return 'punk';
}

export function spawnEnemy(state, kind, x, y, opts = {}) {
  const def = ENEMIES[kind];
  if (!def) throw new Error(`Unknown enemy kind: ${kind}`);
  const scan = opts.scan && opts.scan.length ? opts.scan : ['S'];
  const u = {
    id: state.nextUnitId++, team: 'enemy', kind, name: def.name, sprite: def.sprite, def, tier: def.tier,
    x, y, hp: def.hp, maxHp: def.hp, block: 0, alive: true, status: emptyStatus(),
    facing: { ...FACING[scan[0]] }, scan, scanIndex: 0, aware: !!opts.aware,
    pattern: opts.pattern || def.pattern, patternIndex: 0, attack: { ...def.attack },
    dmgBonus: 0, calledBackup: false, intent: { type: 'react' },
    armor: def.armor ? def.armor.max : 0, moveBonus: 0,
    ambushReady: !!def.ambush, frenzy: false, takenPct: 0,
    // Patrol route as waypoints; patrolIndex is the waypoint it is heading to.
    // Lurkers never patrol: they wait where they were put.
    patrol: opts.patrol && !def.lurk ? opts.patrol.map(([px, py]) => ({ x: px, y: py })) : null, patrolIndex: 0,
  };
  state.units.push(u);
  return u;
}

/**
 * Damage of one hit before block. Unaware targets take +50%; ranged hits on a
 * target behind cover are halved (hacks ignore cover).
 */
export function calcAttackDamage(state, attacker, target, base, { fromPos = null, ignoresCover = false } = {}) {
  let dmg = base + (attacker.dmgBonus || 0);
  const res = { amount: 0, unaware: false, covered: false, ambush: false };
  const from0 = fromPos || attacker;
  // Scatterguns: full damage point-blank, less per square further out.
  if (attacker.attack && attacker.attack.falloff && base === attacker.attack.damage) {
    dmg = Math.max(1, dmg - attacker.attack.falloff * Math.max(0, gridDist(from0, target) - 1));
  }
  // Lurkers and Kiaunė: the first hit out of hiding lands harder.
  if (attacker.team === 'enemy' && attacker.ambushReady && attacker.def.ambush) {
    dmg *= attacker.def.ambush;
    res.ambush = true;
  }
  if (target.team === 'enemy' && target.takenPct) dmg *= 1 + target.takenPct / 100; // Šeškas' FRENZY
  const m = (state.gear && state.gear.mods) || {};
  if (target.team === 'enemy' && !target.aware) {
    dmg *= CONFIG.stealth.unawareDamageMult + (attacker.team === 'player' ? (m.unawarePct || 0) / 100 : 0);
    res.unaware = true;
  }
  const from = fromPos || attacker;
  if (!ignoresCover && gridDist(from, target) > 1 && isCoveredFrom(state.grid, target, from)) {
    dmg *= 1 - CONFIG.cover.rangedReduction;
    res.covered = true;
  }
  if (target.team === 'player' && m.takenPct) dmg *= 1 - Math.min(m.takenPct, 60) / 100; // Hard Cover / Firewall
  res.amount = Math.max(0, Math.floor(dmg));
  return res;
}

/** Applies damage (block absorbs it first unless pierceBlock), handles death. */
export function dealDamage(state, target, amount, events, { pierceBlock = false, cause = null, hack = false } = {}) {
  if (!target.alive) return 0;
  let absorbed = 0;
  if (!pierceBlock && target.block > 0) {
    absorbed = Math.min(target.block, amount);
    target.block -= absorbed;
  }
  // Armour plates soak what gets past block. Hacks fry plating twice as fast.
  let plated = 0;
  if (!pierceBlock && target.armor > 0 && amount - absorbed > 0) {
    const left = amount - absorbed;
    const bite = hack ? left * 2 : left;
    const took = Math.min(target.armor, bite);
    target.armor -= took;
    plated = hack ? Math.ceil(took / 2) : took;
    if (target.armor <= 0) events.push({ t: 'text', id: target.id, text: 'ARMOUR BROKEN', color: '#ffb02b' });
  }
  const hpLoss = Math.min(target.hp, amount - absorbed - plated);
  target.hp -= hpLoss;
  events.push({ t: 'damage', id: target.id, amount: amount - absorbed - plated, absorbed, cause, armor: target.armor || 0, plated });
  if (target.team === 'enemy') state.stats.damageDealt += hpLoss;
  if (target.hp <= 0) {
    target.alive = false;
    events.push({ t: 'death', id: target.id });
    if (target.team === 'enemy') {
      state.stats.kills++;
      if (!target.reinforcement && state.stats.xp !== undefined) state.stats.xp += CONFIG.xp.kill[target.tier] || 0;
      dropLoot(state, target, events);
      // The fight ends the moment a boss falls, so its drop goes straight into the bag.
      if (target.id === state.bossId && state.loot) {
        const i = state.loot.findIndex((p) => p.x === target.x && p.y === target.y);
        if (i >= 0) state.bag.push(...state.loot.splice(i, 1)[0].items);
      }
    }
    checkCombatEnd(state, events);
  } else if (target.team === 'enemy') checkPhase(state, target, events);
  return hpLoss;
}

/** Damage-over-time at the start of a unit's turn. Ignores block. */
export function tickStatuses(state, u, events) {
  if (u.status.burn > 0) {
    u.status.burn--;
    dealDamage(state, u, CONFIG.status.burnDamage, events, { pierceBlock: true, cause: 'burn' });
  }
  if (u.alive && u.status.poison > 0) {
    const p = u.status.poison;
    u.status.poison--;
    dealDamage(state, u, p, events, { pierceBlock: true, cause: 'poison' });
  }
}

export function checkCombatEnd(state, events) {
  if (state.phase === 'won' || state.phase === 'lost') return;
  if (!state.units.some((u) => u.team === 'player' && u.alive)) {
    state.phase = 'lost';
    events.push({ t: 'end', result: 'lost' });
  } else if (state.bossId && !state.units.some((u) => u.id === state.bossId && u.alive)) {
    // Boss floors end when the boss goes down; the rest of the squad scatters.
    state.phase = 'won';
    events.push({ t: 'end', result: 'boss' });
  } else if (state.objective !== 'extract' && livingEnemies(state).length === 0) {
    // On extraction missions killing everyone isn't the goal: the exit is.
    state.phase = 'won';
    events.push({ t: 'end', result: 'won' });
  }
}

/** Standing directly beside a low-cover square (not diagonal). */
export function adjacentToCover(g, u) {
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tileAt(g, u.x + dx, u.y + dy) === 'cover');
}

export function faceToward(u, t) {
  const dx = Math.sign(t.x - u.x);
  const dy = Math.sign(t.y - u.y);
  if (dx || dy) u.facing = { x: dx, y: dy };
}
