// Headless combat test: bots play many fights using only the rules (no drawing).
// Checks that nothing crashes, rules stay consistent, fights can be won and lost.
// Open tests/sim.html through the local server to run it.
import { GEAR, STYLES } from '../data/gear.js';
import { ENEMIES } from '../data/enemies.js';
import {
  createCombat, playerMove, useSkill, endTurn, validTargets, heroReach, previewAttack,
  canUseSkill, skillDef, enemiesAround,
} from '../src/core/combat.js';
import { dangerMap } from '../src/core/enemyAI.js';
import { getHero, livingEnemies } from '../src/core/units.js';
import { gridDist, hasLOS, isWalkable, key, distanceField } from '../src/core/grid.js';
import { activeEnemies } from '../src/core/waves.js';
import { floorMission } from '../src/core/towers.js';

/** Walking distance from each square to the nearest enemy (walls respected). */
function walkDist(state, enemies) {
  const fields = enemies.map((e) => distanceField(state.grid, e, false));
  return (k) => Math.min(...fields.map((f) => f[k]));
}

const TURN_CAP = 60;
const FIGHTS = 60;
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
  if (state.res < 0 || state.res > state.resMax) problems.push(`${where}: resource ${state.res}/${state.resMax}`);
  if (!state.loot && livingEnemies(state).length > 10) problems.push(`${where}: more than 10 enemies`);
  if (activeEnemies(state) > 12) problems.push(`${where}: ${activeEnemies(state)} aware enemies`);
  for (const p of state.loot || []) if (!isWalkable(state.grid, p.x, p.y) && state.grid.tiles[key(state.grid, p.x, p.y)] !== 'cover') problems.push(`${where}: loot in a wall`);
  for (const k of Object.keys(ENEMIES)) {
    const max = ENEMIES[k].maxPerFight;
    if (max && state.units.filter((u) => u.kind === k).length > max + 0) problems.push(`${where}: too many ${k}`);
  }
  if (hero.alive && hero.hp <= 0) problems.push(`${where}: hero alive at 0 hp`);
}

const skillsOf = (state) => state.gear.skills.map((d, i) => ({ d, i }));

/** A reasonable player: get into attack position, avoid danger, spend the resource well. */
function smartTurn(state) {
  let moved = false;
  for (let guard = 0; guard < 40 && state.phase === 'player'; guard++) {
    const hero = getHero(state);
    let best = null;
    for (const { d, i } of skillsOf(state)) {
      if (d.cost > state.res) continue;
      if (d.target === 'enemy') {
        for (const id of validTargets(state, i)) {
          const p = previewAttack(state, i, id);
          const val = ((p && p.total) || 6) / d.cost;
          if (!best || val > best.val) best = { i, id, val };
        }
      } else if (d.effects.some((e) => e.op === 'around')) {
        const n = enemiesAround(state, hero).length;
        if (n && canUseSkill(state, i).ok) {
          const val = (n * 10) / d.cost;
          if (!best || val > best.val) best = { i, id: null, val };
        }
      }
    }
    if (best) { useSkill(state, best.i, best.id); check(state, 'skill'); continue; }

    if (!moved && hero.moveLeft > 0) {
      moved = true;
      const reach = heroReach(state);
      const danger = dangerMap(state);
      const enemies = livingEnemies(state);
      const wd = walkDist(state, enemies);
      const attacks = skillsOf(state).filter(({ d }) => d.target === 'enemy' && d.cost <= state.res).map(({ d }) => d);
      let pick = null;
      for (const [k, n] of reach) {
        const canHit = attacks.some((d) => enemies.some((e) => gridDist(n, e) <= d.range && (!d.los || hasLOS(state.grid, n, e))));
        const near = wd(k);
        const score = (canHit ? 30 : 0) - danger[k] * 1.5 - near * 0.5;
        if (!pick || score > pick.score) pick = { n, score };
      }
      if (pick && (pick.n.x !== hero.x || pick.n.y !== hero.y)) { playerMove(state, pick.n.x, pick.n.y); check(state, 'move'); }
      continue;
    }

    // Leftover resource: defensive self skills (block, camo).
    const self = skillsOf(state).find(({ d, i }) => d.target === 'self' && !d.effects.some((e) => e.op === 'around') && canUseSkill(state, i).ok);
    if (self) { useSkill(state, self.i); check(state, 'self'); continue; }
    break;
  }
  if (state.phase === 'player') { endTurn(state); check(state, 'endTurn'); }
}

/** Mission player: fights what it meets, otherwise heads for the exit. */
function missionTurn(state) {
  if (!state._exitField) state._exitField = distanceField(state.grid, state.exit);
  const ef = state._exitField;
  let moved = false;
  for (let guard = 0; guard < 40 && state.phase === 'player'; guard++) {
    const hero = getHero(state);
    let best = null;
    for (const { d, i } of skillsOf(state)) {
      if (d.cost > state.res || d.target !== 'enemy') continue;
      for (const id of validTargets(state, i)) {
        const p = previewAttack(state, i, id);
        const val = ((p && p.total) || 6) / d.cost;
        if (!best || val > best.val) best = { i, id, val };
      }
    }
    if (best) { useSkill(state, best.i, best.id); check(state, 'm-skill'); continue; }
    if (!moved && hero.moveLeft > 0) {
      moved = true;
      const danger = dangerMap(state);
      let pick = null;
      for (const [k, n] of heroReach(state)) {
        const score = -danger[k] * 1.2 - ef[k] * 2;
        if (!pick || score > pick.score) pick = { n, score };
      }
      if (pick && (pick.n.x !== hero.x || pick.n.y !== hero.y)) { playerMove(state, pick.n.x, pick.n.y); check(state, 'm-move'); }
      continue;
    }
    break;
  }
  if (state.phase === 'player') { endTurn(state); check(state, 'm-endTurn'); }
}

/** A careless player: walks up to the nearest enemy, uses nothing. Should lose. */
function recklessTurn(state) {
  const hero = getHero(state);
  const enemies = livingEnemies(state);
  let pick = null;
  const wd = walkDist(state, enemies);
  for (const [k, n] of heroReach(state)) {
    const near = wd(k);
    if (!pick || near < pick.near) pick = { n, near };
  }
  if (pick && (pick.n.x !== hero.x || pick.n.y !== hero.y)) playerMove(state, pick.n.x, pick.n.y);
  endTurn(state);
  check(state, 'reckless');
}

function runFight(opts, turnFn) {
  const state = createCombat(opts);
  check(state, 'start');
  const tiers = state.units.filter((u) => u.team === 'enemy').map((u) => u.tier);
  while (state.phase === 'player' && state.turn <= TURN_CAP) turnFn(state);
  return { result: state.phase === 'player' ? 'timeout' : state.phase, turns: state.turn, hp: getHero(state).hp, tiers };
}

function row(label, r, n) {
  return `${label.padEnd(12)} won ${String(r.won).padStart(2)}/${n}  lost ${String(r.lost).padStart(2)}  timeout ${r.timeout}  avg turns ${(r.turns / n).toFixed(1)}  HP left when won ${r.won ? (r.hpLeft / r.won).toFixed(1) : '-'}`;
}

const out = [];
const summary = {};
const t0 = performance.now();
try {
  const tierCount = { basic: 0, epic: 0, legendary: 0 };
  for (const { id } of STYLES) {
    const r = { won: 0, lost: 0, timeout: 0, turns: 0, hpLeft: 0, legWon: 0, legFights: 0 };
    for (let seed = 1; seed <= FIGHTS; seed++) {
      const f = runFight({ gearId: id, seed: seed * 7919 }, smartTurn);
      r[f.result]++;
      r.turns += f.turns;
      if (f.result === 'won') r.hpLeft += f.hp;
      for (const t of f.tiers) tierCount[t]++;
      if (f.tiers.includes('legendary')) { r.legFights++; if (f.result === 'won') r.legWon++; }
    }
    summary[id] = r;
    out.push(row(id, r, FIGHTS) + `  (with legendary: won ${r.legWon}/${r.legFights})`);
  }
  const tot = tierCount.basic + tierCount.epic + tierCount.legendary;
  out.push(`enemy tiers rolled: basic ${(100 * tierCount.basic / tot).toFixed(0)}%  epic ${(100 * tierCount.epic / tot).toFixed(0)}%  legendary ${(100 * tierCount.legendary / tot).toFixed(1)}%`);

  // Forced Juggernaut fight: every style against one legendary plus basics.
  out.push('--- forced: Juggernaut in slot 1, other slots random ---');
  const force = ['juggernaut']; // other slots roll normally
  for (const { id } of STYLES) {
    const r = { won: 0, lost: 0, timeout: 0, turns: 0, hpLeft: 0 };
    for (let seed = 1; seed <= 30; seed++) {
      const f = runFight({ gearId: id, seed: seed * 104729, forceKinds: force }, smartTurn);
      r[f.result]++;
      r.turns += f.turns;
      if (f.result === 'won') r.hpLeft += f.hp;
    }
    out.push(row(id, r, 30));
  }

  // Generated missions: the bot fights through to the exit.
  out.push('--- missions (generated maps, bot heads for the exit) ---');
  for (const missionId of ['backstreets', 'warehouse']) {
    const r = { won: 0, lost: 0, timeout: 0, turns: 0, items: 0, lostItems: 0, waves: 0, kills: 0 };
    const N = 18;
    for (let seed = 1; seed <= N; seed++) {
      const id = STYLES[seed % STYLES.length].id;
      const state = createCombat({ missionId, gearId: id, seed: seed * 15485863 });
      check(state, 'm-start');
      const piles = state.loot.length;
      if (!piles) problems.push(`${missionId}: no loot stashes`);
      while (state.phase === 'player' && state.turn <= 80) missionTurn(state);
      const res = state.phase === 'player' ? 'timeout' : state.phase;
      r[res]++;
      r.turns += state.turn;
      r.kills += state.stats.kills;
      r.waves += state.alarm.count;
      if (res === 'won') r.items += state.bag.length; else r.lostItems += state.bag.length;
      if (res === 'won' && (getHero(state).x !== state.exit.x || getHero(state).y !== state.exit.y)) problems.push(`${missionId}: won away from the exit`);
    }
    out.push(`${missionId.padEnd(12)} extracted ${r.won}/${N}  died ${r.lost}  timeout ${r.timeout}  avg turns ${(r.turns / N).toFixed(1)}  kills ${(r.kills / N).toFixed(1)}  loot kept ${r.items} / lost ${r.lostItems}  waves ${r.waves}`);
  }

  // Tower floors per faction: normal floors (bot heads for the exit) and the
  // mid-boss / boss floors (smart bot fights it out).
  out.push('--- tower floors (boss mission: floor 1, mid-boss, top boss) ---');
  for (const tower of ['bastion', 'stacks']) {
    const m = { tower, size: 'boss', floors: 13, name: 'sim', seed: 1 };
    for (const floor of [1, 7, 13]) {
      const r = { won: 0, lost: 0, timeout: 0, turns: 0, kinds: new Set() };
      const N = 12;
      for (let seed = 1; seed <= N; seed++) {
        const id = STYLES[seed % STYLES.length].id;
        const state = createCombat({ gearId: id, mission: floorMission(m, floor), seed: seed * 7727 + floor });
        check(state, `${tower}${floor}-start`);
        for (const u of state.units) if (u.team === 'enemy') r.kinds.add(u.kind);
        const fn = state.bossId ? smartTurn : missionTurn;
        while (state.phase === 'player' && state.turn <= 80) fn(state);
        const res = state.phase === 'player' ? 'timeout' : state.phase;
        r[res]++;
        r.turns += state.turn;
      }
      out.push(`${(tower + ' f' + floor).padEnd(12)} won ${r.won}/${N}  lost ${r.lost}  timeout ${r.timeout}  avg turns ${(r.turns / N).toFixed(1)}  kinds ${[...r.kinds].join(',')}`);
    }
  }

  const reckless = { won: 0, lost: 0, timeout: 0 };
  for (let seed = 1; seed <= 20; seed++) reckless[runFight({ gearId: 'fists', seed }, recklessTurn).result]++;
  summary.reckless = reckless;
  out.push(`reckless bot (charges in, uses nothing): won ${reckless.won} lost ${reckless.lost} timeout ${reckless.timeout}`);
} catch (err) {
  problems.push(`CRASH: ${err.stack || err}`);
}
out.push(`problems: ${problems.length}`);
for (const p of problems.slice(0, 20)) out.push('  ' + p);
out.push(`time ${Math.round(performance.now() - t0)} ms`);
document.getElementById('out').textContent = out.join('\n');
window.__results = { summary, problems };
