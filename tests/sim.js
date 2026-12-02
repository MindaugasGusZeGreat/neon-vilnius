// Headless combat test: bots play many fights using only the rules (no drawing).
// Checks that nothing crashes, rules stay consistent, fights can be won and lost.
// Open tests/sim.html through the local server to run it.
import { CARDS } from '../data/cards.js';
import { LOADOUTS } from '../data/decks.js';
import {
  createCombat, playerMove, playCard, endTurn, validTargets, heroReach, previewAttack, canPlayCard,
} from '../src/core/combat.js';
import { dangerMap } from '../src/core/enemyAI.js';
import { getHero, livingEnemies } from '../src/core/units.js';
import { chebyshev, hasLOS, isWalkable, key } from '../src/core/grid.js';

const TURN_CAP = 60;
const problems = [];

function check(state, where) {
  const hero = getHero(state);
  const seen = new Set();
  for (const u of state.units) {
    if (!u.alive) continue;
    const k = key(state.grid, u.x, u.y);
    if (seen.has(k)) problems.push(`${where}: two units on ${u.x},${u.y}`);
    seen.add(k);
    if (!isWalkable(state.grid, u.x, u.y, !!(u.def && u.def.flying))) problems.push(`${where}: ${u.name} on bad tile ${u.x},${u.y}`);
    if (u.hp < 0 || u.hp > u.maxHp) problems.push(`${where}: ${u.name} hp ${u.hp}`);
  }
  if (state.energy < 0) problems.push(`${where}: negative energy`);
  if (livingEnemies(state).length > 10) problems.push(`${where}: more than 10 enemies`);
  const total = state.deck.draw.length + state.deck.hand.length + state.deck.discard.length;
  if (total !== LOADOUTS[state.loadoutId].cards.length) problems.push(`${where}: deck size changed to ${total}`);
  if (state.phase === 'player' && state.deck.hand.length > 5) problems.push(`${where}: hand too big`);
  if (hero.alive && hero.hp <= 0) problems.push(`${where}: hero alive at 0 hp`);
}

/** A reasonable player: get into attack position, avoid red squares, spend energy. */
function smartTurn(state) {
  let moved = false;
  for (let guard = 0; guard < 30 && state.phase === 'player'; guard++) {
    const hero = getHero(state);
    let best = null;
    for (const c of state.deck.hand) {
      const def = CARDS[c.id];
      if (def.cost > state.energy || def.target !== 'enemy') continue;
      for (const id of validTargets(state, c.uid)) {
        const p = previewAttack(state, c.uid, id);
        const val = ((p && p.total) || 5) / (def.cost + 0.5);
        if (!best || val > best.val) best = { uid: c.uid, id, val };
      }
    }
    if (best) { playCard(state, best.uid, best.id); check(state, 'play'); continue; }

    if (!moved && hero.moveLeft > 0) {
      moved = true;
      const reach = heroReach(state);
      const danger = dangerMap(state);
      const enemies = livingEnemies(state);
      const attackCards = state.deck.hand.map((c) => CARDS[c.id]).filter((d) => d.target === 'enemy' && d.cost <= state.energy);
      let pick = null;
      for (const [k, n] of reach) {
        const canHit = attackCards.some((d) => enemies.some((e) => chebyshev(n, e) <= d.range && (!d.los || hasLOS(state.grid, n, e))));
        const near = Math.min(...enemies.map((e) => chebyshev(n, e)));
        const score = (canHit ? 30 : 0) - danger[k] * 1.5 - near * 0.5;
        if (!pick || score > pick.score) pick = { n, score };
      }
      if (pick && (pick.n.x !== hero.x || pick.n.y !== hero.y)) { playerMove(state, pick.n.x, pick.n.y); check(state, 'move'); }
      continue;
    }

    const self = state.deck.hand.find((c) => CARDS[c.id].target === 'self' && canPlayCard(state, c.uid).ok);
    if (self) { playCard(state, self.uid); check(state, 'self'); continue; }
    break;
  }
  if (state.phase === 'player') { endTurn(state); check(state, 'endTurn'); }
}

/** A careless player: walks up to the nearest enemy, plays nothing. Should lose. */
function recklessTurn(state) {
  const hero = getHero(state);
  const enemies = livingEnemies(state);
  let pick = null;
  for (const n of heroReach(state).values()) {
    const near = Math.min(...enemies.map((e) => chebyshev(n, e)));
    if (!pick || near < pick.near) pick = { n, near };
  }
  if (pick && (pick.n.x !== hero.x || pick.n.y !== hero.y)) playerMove(state, pick.n.x, pick.n.y);
  endTurn(state);
  check(state, 'reckless');
}

function runFight(loadoutId, seed, turnFn) {
  const state = createCombat({ loadoutId, seed });
  check(state, 'start');
  while ((state.phase === 'player') && state.turn <= TURN_CAP) turnFn(state);
  return { result: state.phase === 'player' ? 'timeout' : state.phase, turns: state.turn, hp: getHero(state).hp, stats: state.stats };
}

const out = [];
const summary = {};
const t0 = performance.now();
try {
  for (const loadoutId of Object.keys(LOADOUTS)) {
    const r = { won: 0, lost: 0, timeout: 0, turns: 0, hpLeft: 0 };
    for (let seed = 1; seed <= 60; seed++) {
      const f = runFight(loadoutId, seed * 7919, smartTurn);
      r[f.result]++;
      r.turns += f.turns;
      if (f.result === 'won') r.hpLeft += f.hp;
    }
    r.avgTurns = +(r.turns / 60).toFixed(1);
    r.avgHpWhenWon = r.won ? +(r.hpLeft / r.won).toFixed(1) : 0;
    summary[loadoutId] = r;
    out.push(`${loadoutId.padEnd(11)} won ${r.won}/60  lost ${r.lost}  timeout ${r.timeout}  avg turns ${r.avgTurns}  avg HP left when won ${r.avgHpWhenWon}`);
  }
  const reckless = { won: 0, lost: 0, timeout: 0 };
  for (let seed = 1; seed <= 20; seed++) reckless[runFight('mixed', seed, recklessTurn).result]++;
  summary.reckless = reckless;
  out.push(`reckless bot (charges in, plays no cards): won ${reckless.won} lost ${reckless.lost} timeout ${reckless.timeout}`);
} catch (err) {
  problems.push(`CRASH: ${err.stack || err}`);
}
out.push(`problems: ${problems.length}`);
for (const p of problems.slice(0, 20)) out.push('  ' + p);
out.push(`time ${Math.round(performance.now() - t0)} ms`);
document.getElementById('out').textContent = out.join('\n');
window.__results = { summary, problems };
