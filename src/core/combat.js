// The combat rules: setting up a fight, player actions (moving, skills) and turn order.
//
// Every action changes `state` immediately and returns a list of events
// (moves, hits, deaths...). The renderer plays those events back as animation.
// Keeping it this way means the rules never wait on drawing, and the same
// rules can run headless in tests or in another engine later.
import { CONFIG } from '../../data/config.js';
import { MAPS } from '../../data/maps.js';
import { MISSIONS } from '../../data/missions.js';
import { generateMap } from './mapgen.js';
import { initFog, updateFog, isRevealed } from './fog.js';
import { rollItems, addPile, pickUpAt } from './loot.js';
import { updateAlarm, runWaves } from './waves.js';
import { GEAR, RESOURCE } from '../../data/gear.js';
import { loadoutForGear } from './loadout.js';
import { makeRng } from './rng.js';
import { buildGrid, findReachable, pathTo, key, gridDist, hasLOS, isWalkable } from './grid.js';
import {
  getHero, livingEnemies, blockedKeys, addPlayerUnit, spawnEnemy, calcAttackDamage,
  dealDamage, tickStatuses, faceToward, unitAt, rollEnemyKind,
} from './units.js';
import { spottersOf, checkDetection, alertEnemy, makeNoise, vanish } from './stealth.js';
import { planIntents, planIntent, runEnemyTurn } from './enemyAI.js';

/**
 * Sets up a fight. missionId picks a mission from data/missions.js: either a
 * handcrafted map (the small arena) or a freshly generated mission map.
 */
export function createCombat({ missionId = 'arena', mapId = null, gearId = 'fists', loadout = null, medkits = null, seed = Date.now(), forceKinds = null, gearCondition = 1,
  mission: missionDef = null, carry = null } = {}) {
  const gear = loadout || loadoutForGear(gearId);
  gearId = gear.id;
  // Tower floors pass a generated mission definition (src/core/towers.js floorMission).
  const mission = missionDef || MISSIONS[missionId] || MISSIONS.arena;
  let grid, playerStart, spawnPoint, slots, gen = null, exit = null, stashes = [];
  if (mission.recipe) {
    gen = generateMap(mission, seed);
    ({ grid, playerStart } = gen);
    spawnPoint = gen.spawns[0] || null;
    slots = gen.enemies;
  } else {
    const mapDef = MAPS[mapId || mission.map];
    ({ grid, playerStart, spawnPoint, exit, stashes } = buildGrid(mapDef));
    slots = mapDef.enemies;
  }
  const rng = makeRng(seed);
  const state = {
    grid, mapId: mapId || mission.map || missionId, missionId, mapName: mission.name, gearId, gear, seed, rng,
    objective: mission.objective, exit: gen ? gen.exit : exit, spawns: gen ? gen.spawns : [],
    // Loot exists on mission maps (and handcrafted ones that ask for it); the bag is lost if you die.
    loot: gen || mission.loot ? [] : null, bag: [], nextPileId: 1,
    tutorial: mission.tutorial || null,
    tierOdds: mission.tierOdds || null,  // tower floors get harder as you climb
    faction: mission.faction || 'street', // who the rolled enemies are (data/enemies.js)
    bossId: null,                         // boss floors: the fight ends when this unit falls
    gearCondition,                       // 1 = fine, less = damaged (hub repairs it)
    // Medkits you brought (later: bought at the hub and packed before a mission).
    medkits: medkits ?? mission.medkits ?? CONFIG.medkit.default, medkitsPacked: medkits ?? mission.medkits ?? CONFIG.medkit.default, medkitsUsedThisTurn: 0,
    waves: mission.waves || null, alarm: { on: false, next: 0, count: 0 },
    fog: null,
    units: [], nextUnitId: 1, turn: 1, phase: 'setup',
    // One resource pool, set by the equipped gear (energy, ammo or RAM).
    resource: gear.resource, res: 0, resMax: gear.max,
    activeUnitId: null, spawnPoint,
    stats: carry && carry.stats ? { ...carry.stats } : { damageDealt: 0, kills: 0, skillsUsed: 0, xp: 0 },
    version: 0,
  };
  const hero = addPlayerUnit(state, playerStart.x, playerStart.y);
  hero.sprite = `player_${gearId}`; // the hero visibly carries the chosen gear
  hero.hp = hero.maxHp = gear.hp;
  // Later tower floors: HP, the bag and medkits carry over from the floor below.
  if (carry) {
    hero.hp = Math.max(1, Math.min(hero.maxHp, carry.hp));
    state.bag = carry.bag.slice();
    state.medkits = carry.medkits;
    state.medkitsPacked = carry.medkitsPacked;
  }
  state.activeUnitId = hero.id;
  // Each slot rolls its enemy (basic 70% / epic 25% / legendary 5%) unless fixed.
  slots.forEach((ed, i) => {
    const kind = (forceKinds && forceKinds[i]) || ed.kind || rollEnemyKind(state);
    spawnEnemy(state, kind, ed.x, ed.y, { scan: ed.scan, pattern: ed.pattern, patrol: ed.patrol });
  });
  // Boss floors: the boss holds the lift (the exit) and the fight ends when it falls.
  if (mission.boss && state.exit) {
    const ex = state.exit;
    const taken = unitAt(state, ex.x, ex.y);
    if (taken) state.units.splice(state.units.indexOf(taken), 1); // a rolled guard on the lift makes room
    const toHero = Math.abs(playerStart.x - ex.x) >= Math.abs(playerStart.y - ex.y)
      ? (playerStart.x < ex.x ? 'W' : 'E') : (playerStart.y < ex.y ? 'N' : 'S');
    const b = spawnEnemy(state, mission.boss, ex.x, ex.y, { scan: [toHero] });
    state.bossId = b.id;
  }
  if (gen) {
    for (const s of gen.stashes) addPile(state, s.x, s.y, rollItems(state, 'stash'), true);
    initFog(state);
  } else {
    if (state.loot) for (const s of stashes) addPile(state, s.x, s.y, rollItems(state, 'stash'), true);
    if (mission.fog) initFog(state);
  }
  state.res = state.resMax; // every pool starts full
  planIntents(state);
  startPlayerTurn(state, []);
  return state;
}

/** Talent and implant mods of what the hero wears (data/talents.js). */
export function mods(state) { return (state.gear && state.gear.mods) || {}; }

/** Squares per turn in combat: the base 5 plus talents / implants. */
export function combatMove(state) { return CONFIG.player.move + (mods(state).move || 0); }

/**
 * Outside combat (owner, 2026-12-04): the enemies only take their step once you
 * have walked a full turn's worth of squares, not every time you stop, so you
 * can stop next to an unaware enemy and strike before it turns around.
 * Returns the squares you can still walk before they move (null in combat).
 */
export function quietStepsLeft(state) {
  const h = getHero(state);
  if (!h || inCombat(state)) return null;
  return Math.max(0, combatMove(state) - (h.stepsThisTurn || 0));
}

function startPlayerTurn(state, events) {
  state.phase = 'player';
  for (const u of state.units) {
    if (u.team !== 'player' || !u.alive) continue;
    u.block = mods(state).startBlock || 0; // talents / Subdermal Armor
    tickStatuses(state, u, events);
    // Owner: 5 squares in combat; outside combat no limit (exploreMove is huge).
    u.move = inCombat(state) ? combatMove(state) : CONFIG.player.exploreMove;
    u.moveLeft = u.status.freeze > 0 ? 0 : u.move;
    u.stepsThisTurn = 0;
    u.movedThisTurn = false; // for the guns' steady-aim bonus
    if (u.status.freeze > 0) u.status.freeze--;
  }
  state.medkitsUsedThisTurn = 0;
  if (state.phase !== 'player') return; // a status effect finished you off
  // Energy refills fully, guns get a fresh magazine, RAM regenerates part-way.
  const gear = state.gear;
  state.res = gear.resource === 'ram'
    ? Math.min(state.resMax, state.res + (state.turn === 1 ? 0 : gear.regen))
    : state.resMax;
  // Outside combat there are no visible turns: the enemies just take their
  // step whenever you stop (owner, 2026-12-03), so no banners.
  // Turns you see count from the start of each fight (exploring has none).
  state.combatTurn = inCombat(state) ? (state.combatTurn || 0) + 1 : 0;
  events.push({ t: 'phase', phase: 'player', turn: state.combatTurn, quiet: !inCombat(state) });
}

// ---------------------------------------------------------------- movement

/** Squares the hero can still reach this turn. */
export function heroReach(state) {
  const h = getHero(state);
  const units = blockedKeys(state, [h.id]);
  // Owner, 2026-12-03: you only walk through squares you have already seen, so a
  // long walk never marches you blind into enemies beyond the fog.
  const seen = state.fog && state.fog.seen;
  const blocked = seen ? { has: (k) => units.has(k) || !seen[k] } : units;
  return findReachable(state.grid, h, h.moveLeft, { blocked });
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
  // Enemies you can already see. If a new one comes into view on the way, you
  // stop there (owner, 2026-12-03) so you can decide what to do.
  const known = new Set(livingEnemies(state).filter((u) => isRevealed(state, u)).map((u) => u.id));
  let sighted = [];
  for (const p of pathTo(reach, k)) {
    faceToward(hero, p);
    hero.x = p.x;
    hero.y = p.y;
    walked.push(p);
    if (spottersOf(state, hero).length) break;
    if (state.fog) {
      updateFog(state);
      sighted = livingEnemies(state).filter((u) => !known.has(u.id) && isRevealed(state, u)).map((u) => u.id);
      if (sighted.length) break;
    }
  }
  hero.moveLeft -= walked.length;
  hero.stepsThisTurn = (hero.stepsThisTurn || 0) + walked.length;
  if (walked.length) hero.movedThisTurn = true;
  events.push({ t: 'move', id: hero.id, path: walked });
  if (sighted.length) {
    events.push({ t: 'sighted', ids: sighted });
    events.push({ t: 'text', id: hero.id, text: 'ENEMY IN SIGHT', color: '#ffe14d' });
  }
  // Grab loot from every square walked over.
  const end = { x: hero.x, y: hero.y };
  for (const p of walked) { hero.x = p.x; hero.y = p.y; pickUpAt(state, hero, events); }
  hero.x = end.x; hero.y = end.y;
  checkDetection(state, events);
  afterAction(state, events);
  state.version++;
  return events;
}

// ---------------------------------------------------------------- skills

/** The skill definition for slot index i (0..3) of the equipped gear. */
export function skillDef(state, i) {
  return state.gear.skills[i] || null;
}

const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** Living enemies within `radius` squares of a point (diagonals count; 1 = the 8 around it). */
export function enemiesAround(state, p, radius = 1) {
  if (radius === 1) {
    const out = [];
    for (const [dx, dy] of AROUND) {
      const u = unitAt(state, p.x + dx, p.y + dy);
      if (u && u.team === 'enemy') out.push(u);
    }
    return out;
  }
  return livingEnemies(state).filter((u) => (u.x !== p.x || u.y !== p.y) &&
    Math.max(Math.abs(u.x - p.x), Math.abs(u.y - p.y)) <= radius);
}

/** Guns hit harder if you haven't moved yet this turn. */
export function steadyAim(state) {
  const hero = getHero(state);
  return state.gear.slot === 'gun' && hero && !hero.movedThisTurn;
}

function aimed(state, amount) {
  // Damaged gear (knocked out and not yet repaired at the hub) hits softer.
  const a = amount * (state.gearCondition || 1) * (state.gear.dmgMult || 1);
  return steadyAim(state) ? Math.round(a * (1 + CONFIG.guns.steadyAimBonus + (mods(state).aimPct || 0) / 100)) : Math.round(a);
}

/** Where a Lunge would land: the closest free square beside the target. */
function dashSpot(state, hero, t, maxSteps) {
  const reach = findReachable(state.grid, hero, maxSteps, { blocked: blockedKeys(state, [hero.id]) });
  let best = null;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = t.x + dx, y = t.y + dy;
    if (x === hero.x && y === hero.y) return { x, y, path: [] };
    const k = key(state.grid, x, y);
    const n = x >= 0 && y >= 0 && x < state.grid.w && y < state.grid.h ? reach.get(k) : null;
    if (n && (!best || n.cost < best.cost)) best = { x, y, cost: n.cost, path: pathTo(reach, k) };
  }
  return best;
}

/** Why a skill can't hit this target from `from`, or null if it can. */
function targetProblem(state, from, def, t) {
  if (!t || !t.alive || t.team !== 'enemy') return 'Pick an enemy';
  if (gridDist(from, t) > def.range) return 'Out of range';
  if (def.los && !hasLOS(state.grid, from, t)) return 'No line of sight';
  if (def.effects.some((e) => e.op === 'dash') && !dashSpot(state, from, t, def.range)) return 'No free square to land beside it';
  return null;
}

export function canUseSkill(state, i, targetId = null) {
  if (state.phase !== 'player') return { ok: false, reason: 'Not your turn' };
  const def = skillDef(state, i);
  if (!def) return { ok: false, reason: 'No such skill' };
  if (def.cost > state.res) return { ok: false, reason: `Not enough ${RESOURCE[state.resource].label.toLowerCase()}` };
  if (def.target === 'enemy') {
    const t = state.units.find((u) => u.id === targetId);
    const problem = targetProblem(state, getHero(state), def, t);
    if (problem) return { ok: false, reason: problem };
  }
  if (def.target === 'self' && def.effects.some((e) => e.op === 'around') && !enemiesAround(state, getHero(state)).length) {
    return { ok: false, reason: 'No enemy next to you' };
  }
  return { ok: true };
}

/** Enemy ids this skill could hit right now (ignoring cost). */
export function validTargets(state, i) {
  const def = skillDef(state, i);
  if (!def || def.target !== 'enemy') return [];
  const hero = getHero(state);
  return livingEnemies(state).filter((e) => !targetProblem(state, hero, def, e)).map((e) => e.id);
}

/** Expected damage of a skill on a target, for the confirm prompt. */
export function previewAttack(state, i, targetId) {
  const def = skillDef(state, i);
  const t = state.units.find((u) => u.id === targetId);
  if (!def || !t) return null;
  const hero = getHero(state);
  const dmgEff = def.effects.find((e) => e.op === 'damage');
  if (!dmgEff) return { total: 0, hits: 0, perHit: 0, unaware: !t.aware, covered: false, block: t.block };
  const dash = def.effects.some((e) => e.op === 'dash') ? dashSpot(state, hero, t, def.range) : null;
  const r = calcAttackDamage(state, hero, t, aimed(state, dmgEff.amount), { ignoresCover: def.type === 'hack', fromPos: dash });
  const hits = dmgEff.hits || 1;
  return { total: r.amount * hits, hits, perHit: r.amount, unaware: r.unaware, covered: r.covered, block: t.block, steady: steadyAim(state) };
}

export function useSkill(state, i, targetId = null) {
  const chk = canUseSkill(state, i, targetId);
  if (!chk.ok) return { ok: false, reason: chk.reason, events: [] };
  const hero = getHero(state);
  const def = skillDef(state, i);
  state.res -= def.cost;
  state.stats.skillsUsed++;
  const target = def.target === 'enemy' ? state.units.find((u) => u.id === targetId) : hero;
  const events = [];
  // A dash happens before the strike, so the swing starts from the landing square.
  if (def.effects.some((e) => e.op === 'dash')) {
    const spot = dashSpot(state, hero, target, def.range);
    if (spot.path.length) {
      hero.x = spot.x;
      hero.y = spot.y;
      hero.movedThisTurn = true;
      events.push({ t: 'move', id: hero.id, path: spot.path });
    }
  }
  if (target !== hero) faceToward(hero, target);
  if (target !== hero) events.push({ t: 'skill', ...skillFx(def), sourceId: hero.id, targetId: target.id });
  for (const eff of def.effects) {
    if (state.phase !== 'player') break;
    applyEffect(state, hero, target, def, eff, events);
  }
  if (state.phase === 'player') {
    if (def.noise === 'loud') makeNoise(state, hero, CONFIG.stealth.loudNoiseRadius, events);
    // Getting hit gives you away; hacks stay invisible to their victim.
    if (def.type === 'hack' && target.team === 'enemy') alarmHack(state, hero, target, events);
    if (def.type === 'attack') {
      const hit = target.team === 'enemy' ? [target] : [];
      if (def.effects.some((e) => e.op === 'around')) hit.push(...enemiesAround(state, hero));
      for (const u of hit) if (u.alive) alertEnemy(state, u, events, { force: true });
    }
    // A dash can carry you into a vision cone.
    if (state.phase === 'player') checkDetection(state, events);
  }
  if (state.phase === 'player') pickUpAt(state, hero, events);
  afterAction(state, events);
  state.version++;
  return { ok: true, events };
}

/**
 * After anything the hero does: update what you can see, the alarm, and
 * check for extraction (ending a move on the exit square).
 */
function afterAction(state, events) {
  if (state.phase !== 'player') return;
  updateFog(state);
  updateAlarm(state, events);
  const hero = getHero(state);
  // Combat started this turn: from now on you only get the combat allowance
  // (counting what you already walked), so sneaking up isn't a free 20 squares.
  if (inCombat(state) && hero.move > combatMove(state)) {
    hero.move = combatMove(state);
    hero.moveLeft = Math.max(0, Math.min(hero.moveLeft, combatMove(state) - (hero.stepsThisTurn || 0)));
    state.combatTurn = 1;
    events.push({ t: 'combat' });
  }
  if (state.exit && !state.bossId && hero.x === state.exit.x && hero.y === state.exit.y) {
    state.phase = 'won';
    events.push({ t: 'end', result: 'extracted' });
  }
}

/**
 * A hack doesn't reveal you, but it doesn't go unnoticed either: the victim (if
 * it survives) and unaware allies within a few squares of it go to investigate
 * the square the hack came from (where you stand now).
 */
function alarmHack(state, hero, target, events) {
  const r = CONFIG.stealth.hackAlarmRadius;
  for (const u of livingEnemies(state)) {
    if (u.aware || u.def.machine) continue;
    if (u !== target && Math.max(Math.abs(u.x - target.x), Math.abs(u.y - target.y)) > r) continue;
    const fresh = !u.investigate;
    u.investigate = { x: hero.x, y: hero.y };
    planIntent(state, u);
    if (fresh) events.push({ t: 'text', id: u.id, text: '?!', color: '#ffe14d' });
  }
}

/** What the screen needs to animate a skill: punch, bullets, hack bolt, explosion. */
function skillFx(def) {
  const dmg = def.effects.find((e) => e.op === 'damage') ||
    (def.effects.find((e) => e.op === 'around') || { effects: [] }).effects.find((e) => e.op === 'damage');
  return {
    type: def.type,
    range: def.range || 1,
    hits: (dmg && dmg.hits) || 1,
    explode: def.effects.some((e) => e.op === 'splash' && e.amount > 0),
    blade: def.icon === 'icon_blade',
  };
}

function hitOnce(state, hero, target, def, amount, events) {
  const r = calcAttackDamage(state, hero, target, aimed(state, amount), { ignoresCover: def.type === 'hack' });
  dealDamage(state, target, r.amount, events, { cause: r.unaware ? 'ambush' : null, hack: def.type === 'hack' });
}

function immune(target, what, events) {
  if (!target.def || !target.def.immune || !target.def.immune.includes(what)) return false;
  events.push({ t: 'text', id: target.id, text: 'IMMUNE', color: '#8fa3c7' });
  return true;
}

function addStatus(target, status, amount, events) {
  if (!target.alive || amount <= 0 || immune(target, status, events)) return;
  // Armoured targets: a stun cracks the plating instead (that's how you break a Warden).
  if (status === 'stun' && target.armor > 0) {
    const crack = (target.def.armor && target.def.armor.crack) || 10;
    target.armor = Math.max(0, target.armor - crack * amount);
    events.push({ t: 'text', id: target.id, text: target.armor ? `ARMOUR -${crack * amount}` : 'ARMOUR BROKEN', color: '#ffb02b' });
    events.push({ t: 'armor', id: target.id, armor: target.armor });
    return;
  }
  target.status[status] += amount;
  events.push({ t: 'status', id: target.id, status, amount });
  if (status === 'stun' && target.team === 'enemy') target.intent = { type: 'stunned' };
}

function applyEffect(state, hero, target, def, eff, events) {
  switch (eff.op) {
    case 'dash':
      return; // handled before the strike
    case 'damage': {
      const hits = eff.hits || 1;
      for (let i = 0; i < hits && target.alive; i++) hitOnce(state, hero, target, def, eff.amount, events);
      return;
    }
    case 'splash': {
      // Everyone standing next to the target also gets hit.
      for (const u of enemiesAround(state, target, eff.radius || 1)) {
        if (u === target) continue;
        if (eff.amount > 0) hitOnce(state, hero, u, def, eff.amount, events);
        if (eff.status) addStatus(u, eff.status, eff.statusAmount || 1, events);
      }
      return;
    }
    case 'around': {
      for (const u of enemiesAround(state, hero)) {
        if (state.phase !== 'player') return;
        faceToward(hero, u);
        events.push({ t: 'skill', ...skillFx(def), range: 1, sourceId: hero.id, targetId: u.id });
        for (const sub of eff.effects) applyEffect(state, hero, u, def, sub, events);
      }
      return;
    }
    case 'push': {
      if (!target.alive || target.team !== 'enemy' || immune(target, 'push', events)) return;
      const dx = Math.sign(target.x - hero.x), dy = Math.sign(target.y - hero.y);
      const nx = target.x + dx, ny = target.y + dy;
      if (isWalkable(state.grid, nx, ny, !!target.def.flying) && !unitAt(state, nx, ny)) {
        target.x = nx;
        target.y = ny;
        events.push({ t: 'move', id: target.id, path: [{ x: nx, y: ny }], push: true });
      } else {
        // Nowhere to fly: it slams into whatever is behind it.
        events.push({ t: 'text', id: target.id, text: 'SLAMMED', color: '#ff9a2b' });
        dealDamage(state, target, 4, events);
      }
      return;
    }
    case 'block':
      hero.block += eff.amount;
      events.push({ t: 'block', id: hero.id, amount: eff.amount });
      return;
    case 'status':
      addStatus(target, eff.status, eff.amount, events);
      return;
    case 'move':
      hero.moveLeft += eff.amount;
      events.push({ t: 'text', id: hero.id, text: `+${eff.amount} MOVE`, color: '#29f0ff' });
      return;
    case 'vanish':
      vanish(state, events);
      return;
    default:
      throw new Error(`Unknown skill effect: ${eff.op}`);
  }
}

/** Someone knows you're there (you get the short combat move). */
export function inCombat(state) {
  return livingEnemies(state).some((e) => e.aware);
}

// ---------------------------------------------------------------- medkits

export function canUseMedkit(state) {
  const hero = getHero(state);
  if (state.phase !== 'player' || !hero) return { ok: false, reason: 'Not your turn' };
  if (state.medkits <= 0) return { ok: false, reason: 'No medkits left' };
  if (hero.hp >= hero.maxHp) return { ok: false, reason: 'Already at full HP' };
  if (state.medkitsUsedThisTurn >= CONFIG.medkit.perTurn) return { ok: false, reason: 'One medkit per turn' };
  return { ok: true };
}

/** Uses a medkit: heals the hero. Doesn't cost moves or skill resource. */
export function useMedkit(state) {
  const chk = canUseMedkit(state);
  if (!chk.ok) return { ok: false, reason: chk.reason, events: [] };
  const hero = getHero(state);
  const amount = Math.min(CONFIG.medkit.heal, hero.maxHp - hero.hp);
  hero.hp += amount;
  state.medkits--;
  state.medkitsUsedThisTurn++;
  state.version++;
  return { ok: true, events: [{ t: 'heal', id: hero.id, sourceId: hero.id, amount }] };
}

// ---------------------------------------------------------------- turns

export function endTurn(state) {
  const events = [];
  if (state.phase !== 'player') return events;
  for (const u of state.units) if (u.team === 'player') u.moveLeft = 0;
  const quiet = !inCombat(state);
  state.phase = 'enemy';
  events.push({ t: 'phase', phase: 'enemy', quiet });
  runEnemyTurn(state, events);
  if (state.phase === 'enemy') {
    updateAlarm(state, events);
    runWaves(state, events);
    updateFog(state);
    planIntents(state);
    state.turn++;
    startPlayerTurn(state, events);
  }
  state.version++;
  return events;
}
