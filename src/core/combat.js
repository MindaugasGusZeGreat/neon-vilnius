// The combat rules: setting up a fight, player actions and turn order.
//
// Every action changes `state` immediately and returns a list of events
// (moves, hits, deaths...). The renderer plays those events back as animation.
// Keeping it this way means the rules never wait on drawing, and the same
// rules can run headless in tests or in another engine later.
import { CONFIG } from '../../data/config.js';
import { MAPS } from '../../data/maps.js';
import { CARDS } from '../../data/cards.js';
import { LOADOUTS } from '../../data/decks.js';
import { makeRng } from './rng.js';
import { buildGrid, findReachable, pathTo, key, gridDist, hasLOS } from './grid.js';
import { createDeck, drawCards, discardHand, removeFromHand } from './deck.js';
import {
  getHero, livingEnemies, blockedKeys, addPlayerUnit, spawnEnemy, calcAttackDamage,
  dealDamage, tickStatuses, adjacentToCover, faceToward,
} from './units.js';
import { spottersOf, checkDetection, alertEnemy, makeNoise, vanish } from './stealth.js';
import { planIntents, runEnemyTurn } from './enemyAI.js';

export function createCombat({ mapId = 'underpass', loadoutId = 'mixed', seed = Date.now() } = {}) {
  const mapDef = MAPS[mapId];
  const { grid, playerStart, spawnPoint } = buildGrid(mapDef);
  const rng = makeRng(seed);
  const state = {
    grid, mapId, mapName: mapDef.name, loadoutId, seed, rng,
    units: [], nextUnitId: 1, turn: 1, phase: 'setup',
    energy: 0, maxEnergy: CONFIG.player.energy, deck: null, activeUnitId: null,
    spawnPoint, reinforcementKind: mapDef.reinforcement.kind,
    stats: { damageDealt: 0, kills: 0, cardsPlayed: 0 },
    version: 0,
  };
  const hero = addPlayerUnit(state, playerStart.x, playerStart.y);
  state.activeUnitId = hero.id;
  state.deck = createDeck(LOADOUTS[loadoutId].cards, rng);
  for (const ed of mapDef.enemies) {
    spawnEnemy(state, ed.kind, ed.x, ed.y, { scan: ed.scan, pattern: ed.pattern, patrol: ed.patrol });
  }
  planIntents(state);
  startPlayerTurn(state, []);
  return state;
}

function startPlayerTurn(state, events) {
  state.phase = 'player';
  for (const u of state.units) {
    if (u.team !== 'player' || !u.alive) continue;
    u.block = 0;
    tickStatuses(state, u, events);
    u.moveLeft = u.status.freeze > 0 ? 0 : u.move;
    if (u.status.freeze > 0) u.status.freeze--;
  }
  if (state.phase !== 'player') return; // a status effect finished you off
  state.energy = state.maxEnergy;
  drawCards(state.deck, CONFIG.player.handSize, state.rng);
  events.push({ t: 'phase', phase: 'player', turn: state.turn });
}

// ---------------------------------------------------------------- movement

/** Squares the hero can still reach this turn. */
export function heroReach(state) {
  const h = getHero(state);
  return findReachable(state.grid, h, h.moveLeft, { blocked: blockedKeys(state, [h.id]) });
}

/**
 * Moves the hero step by step. If an unaware enemy's cone catches you on the
 * way, you stop on that square (you've been seen).
 */
export function playerMove(state, x, y) {
  const events = [];
  if (state.phase !== 'player') return events;
  const hero = getHero(state);
  const reach = heroReach(state);
  const k = key(state.grid, x, y);
  if (!reach.has(k) || (x === hero.x && y === hero.y)) return events;
  const walked = [];
  for (const p of pathTo(reach, k)) {
    faceToward(hero, p);
    hero.x = p.x;
    hero.y = p.y;
    walked.push(p);
    if (spottersOf(state, hero).length) break;
  }
  hero.moveLeft -= walked.length;
  events.push({ t: 'move', id: hero.id, path: walked });
  checkDetection(state, events);
  state.version++;
  return events;
}

// ---------------------------------------------------------------- cards

export function cardInHand(state, uid) {
  return state.deck.hand.find((c) => c.uid === uid) || null;
}

/** Why a card can't hit this target from `from`, or null if it can. */
function targetProblem(state, from, def, t) {
  if (!t || !t.alive || t.team !== 'enemy') return 'Pick an enemy';
  if (gridDist(from, t) > def.range) return 'Out of range';
  if (def.los && !hasLOS(state.grid, from, t)) return 'No line of sight';
  return null;
}

export function canPlayCard(state, uid, targetId = null) {
  if (state.phase !== 'player') return { ok: false, reason: 'Not your turn' };
  const card = cardInHand(state, uid);
  if (!card) return { ok: false, reason: 'Card not in hand' };
  const def = CARDS[card.id];
  if (def.cost > state.energy) return { ok: false, reason: 'Not enough energy' };
  if (def.target === 'enemy') {
    const t = state.units.find((u) => u.id === targetId);
    const problem = targetProblem(state, getHero(state), def, t);
    if (problem) return { ok: false, reason: problem };
  }
  return { ok: true };
}

/** Enemy ids this card could hit right now (ignoring energy). */
export function validTargets(state, uid) {
  const card = cardInHand(state, uid);
  if (!card) return [];
  const def = CARDS[card.id];
  if (def.target !== 'enemy') return [];
  const hero = getHero(state);
  return livingEnemies(state).filter((e) => !targetProblem(state, hero, def, e)).map((e) => e.id);
}

/** Expected damage of a card on a target, for the confirm prompt. */
export function previewAttack(state, uid, targetId) {
  const card = cardInHand(state, uid);
  const t = state.units.find((u) => u.id === targetId);
  if (!card || !t) return null;
  const def = CARDS[card.id];
  const hero = getHero(state);
  const dmgEff = def.effects.find((e) => e.op === 'damage');
  if (!dmgEff) return { total: 0, hits: 0, perHit: 0, unaware: !t.aware, covered: false, block: t.block };
  const r = calcAttackDamage(state, hero, t, dmgEff.amount, { ignoresCover: def.type === 'hack' });
  const hits = dmgEff.hits || 1;
  return { total: r.amount * hits, hits, perHit: r.amount, unaware: r.unaware, covered: r.covered, block: t.block };
}

export function playCard(state, uid, targetId = null) {
  const chk = canPlayCard(state, uid, targetId);
  if (!chk.ok) return { ok: false, reason: chk.reason, events: [] };
  const hero = getHero(state);
  const card = removeFromHand(state.deck, uid);
  const def = CARDS[card.id];
  state.energy -= def.cost;
  state.deck.discard.push(card);
  state.stats.cardsPlayed++;
  const target = def.target === 'enemy' ? state.units.find((u) => u.id === targetId) : hero;
  if (target !== hero) faceToward(hero, target);
  const events = [{ t: 'card', cardId: card.id, sourceId: hero.id, targetId: target.id }];
  for (const eff of def.effects) {
    if (state.phase !== 'player') break;
    applyEffect(state, hero, target, def, eff, events);
  }
  if (state.phase === 'player') {
    if (def.noise === 'loud') makeNoise(state, hero, CONFIG.stealth.loudNoiseRadius, events);
    // Getting hit gives you away; hacks stay invisible to their victim.
    if (target.team === 'enemy' && target.alive && def.type === 'attack') alertEnemy(state, target, events);
  }
  state.version++;
  return { ok: true, events };
}

function applyEffect(state, hero, target, def, eff, events) {
  switch (eff.op) {
    case 'damage': {
      const hits = eff.hits || 1;
      for (let i = 0; i < hits && target.alive; i++) {
        const r = calcAttackDamage(state, hero, target, eff.amount, { ignoresCover: def.type === 'hack' });
        dealDamage(state, target, r.amount, events, { cause: r.unaware ? 'ambush' : null });
      }
      return;
    }
    case 'block': {
      const bonus = eff.coverBonus && adjacentToCover(state.grid, hero) ? eff.coverBonus : 0;
      hero.block += eff.amount + bonus;
      events.push({ t: 'block', id: hero.id, amount: eff.amount + bonus });
      return;
    }
    case 'status': {
      if (!target.alive) return;
      target.status[eff.status] += eff.amount;
      events.push({ t: 'status', id: target.id, status: eff.status, amount: eff.amount });
      if (eff.status === 'stun' && target.team === 'enemy') target.intent = { type: 'stunned' };
      return;
    }
    case 'move':
      hero.moveLeft += eff.amount;
      events.push({ t: 'text', id: hero.id, text: `+${eff.amount} MOVE`, color: '#29f0ff' });
      return;
    case 'vanish':
      vanish(state, events);
      return;
    default:
      throw new Error(`Unknown card effect: ${eff.op}`);
  }
}

// ---------------------------------------------------------------- turns

export function endTurn(state) {
  const events = [];
  if (state.phase !== 'player') return events;
  discardHand(state.deck);
  for (const u of state.units) if (u.team === 'player') u.moveLeft = 0;
  state.phase = 'enemy';
  events.push({ t: 'phase', phase: 'enemy' });
  runEnemyTurn(state, events);
  if (state.phase === 'enemy') {
    planIntents(state);
    state.turn++;
    startPlayerTurn(state, events);
  }
  state.version++;
  return events;
}
