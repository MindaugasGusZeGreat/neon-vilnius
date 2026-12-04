// Entry point: loads art, wires the screen to the combat rules, and turns
// taps into game actions. This is the only file that knows about both the
// rules (src/core) and the presentation (src/render, src/ui).
import { ASSETS } from '../data/assets.js';
import { CONFIG } from '../data/config.js';
import { GEAR, STYLES, RESOURCE } from '../data/gear.js';
import {
  createCombat, playerMove, useSkill, endTurn, canUseSkill, validTargets, heroReach,
  previewAttack, skillDef, useMedkit, canUseMedkit, inCombat, quietStepsLeft,
} from './core/combat.js';
import { dangerMap, enemyReach, threatsAt } from './core/enemyAI.js';
import { spottersOf } from './core/stealth.js';
import { getHero, unitAt } from './core/units.js';
import { pathTo, key, gridDist, hasLOS, tileAt } from './core/grid.js';
import { isRevealed } from './core/fog.js';
import { loadAssets } from './render/assets.js';
import { BoardRenderer } from './render/boardRenderer.js';
import { attachBoardInput } from './ui/input.js';
import * as hud from './ui/hud.js';
import { skillLong, skillMetaLong, enemyInfo, costText, SLOT_NAME } from './ui/text.js';
import { loadSave, writeSave, startSlot, useSlot, leaveSlot, deleteSlot, SLOT_COUNT } from './save.js';
import { MISSIONS } from '../data/missions.js';
import { drawSkyline } from './ui/skyline.js';
import { TUTORIALS, TUTORIAL_DONE_TEXT, SKELETON_PICK_TEXT, HUB_TOUR } from '../data/tutorial.js';
import { SPEAKERS, BOSS_INTRO, BOSS_LINES, TOWER_FALLS } from '../data/story.js';
import { DISTRICTS } from '../data/districts.js';
import * as profile from './core/profile.js';
import { SKELETONS, PATHS } from '../data/skeletons.js';
import { TALENT_TREES } from '../data/talents.js';
import { IMPLANTS } from '../data/implants.js';
import { TOWERS, SIZES, BOSS_AFTER, RUN } from '../data/towers.js';
import * as towers from './core/towers.js';
import { drawHub, HUB_STATIONS } from './ui/hubScene.js';
import { drawCityMap, cityMapHit } from './ui/cityMap.js';
import { talentBackground } from './ui/talentBg.js';
import { startTitleBg } from './ui/titleBg.js';

const $ = (id) => document.getElementById(id);
const save = loadSave();
let state = null;
let renderer = null;
const ui = {
  selectedSkill: null, // index (0-3) of the selected skill
  pendingTarget: null, // enemy id tapped once (tap again to confirm)
  pendingMove: null,   // {x, y, path} tapped once (tap again to confirm)
  inspectId: null,     // enemy whose threat squares are shown
  busy: false,         // animations playing: ignore input
  reach: null,
  danger: null,
};

// ---------------------------------------------------------------- setup

async function boot() {
  const images = await loadAssets(ASSETS);
  renderer = new BoardRenderer($('board'), images);
  // Re-measure whenever the board area changes size (rotation, browser bars, layout).
  new ResizeObserver(() => renderer.resize()).observe($('board-wrap'));
  attachBoardInput($('board'), renderer, { onTap: onTileTap });
  $('btn-end').addEventListener('click', onEndTurn);
  $('btn-med').addEventListener('click', onMedkit);
  $('btn-threat').addEventListener('click', () => {
    save.settings.showDanger = !save.settings.showDanger;
    writeSave(save);
    refresh();
  });
  $('btn-help').addEventListener('click', () => showHelp(false));
  $('btn-menu').addEventListener('click', showMenu);
  const centre = () => ({ x: renderer.cssW / 2, y: renderer.cssH / 2 });
  $('btn-zoom-in').addEventListener('click', () => { const c = centre(); renderer.zoomAt(1.3, c.x, c.y); });
  $('btn-zoom-out').addEventListener('click', () => { const c = centre(); renderer.zoomAt(1 / 1.3, c.x, c.y); });
  $('btn-fit').addEventListener('click', () => renderer.fit());
  // A big button as an alternative to tapping the same square twice.
  $('btn-confirm').addEventListener('click', onConfirm);
  renderer.speed = save.settings.speed;
  renderer.onFeed = hud.renderFeed;
  // The HP bar follows the hit animations, not the instant rules result.
  renderer.onHp = (id) => {
    const hero = state && getHero(state);
    if (hero && id === hero.id) hud.renderHud(state, ui.danger[key(state.grid, hero.x, hero.y)], heroShown());
  };
  // Test hook: lets automated checks drive the game. Harmless for players.
  drawSkyline(document.getElementById('desk-bg'), 400, 250); // desktop backdrop (hidden on phones by CSS)
  window.__game = { get state() { return state; }, ui, get save() { return save; }, get renderer() { return renderer; }, startFight, onTileTap, onSkillTap, onEndTurn, onMedkit, showCityMap, showBoard, showEnd, useSlot: (i) => useSlot(save, i) };
  showTitle();
}

function startFight(gearId, forceKinds = null, missionId = null, { fromHub = false, missionDef = null, carry = null } = {}) {
  ui.fromHub = fromHub; // hub runs bank loot / damage gear; free play doesn't touch your profile
  if (!missionDef) ui.run = null; // a tower run only lives while you climb it
  if (missionDef) missionId = 'tower';
  else {
    missionId = missionId || save.settings.lastMission || 'backstreets';
    if (!MISSIONS[missionId]) missionId = 'backstreets';
    if (MISSIONS[missionId].gear) gearId = MISSIONS[missionId].gear; // the tutorial hands you its own kit
    else if (!fromHub) save.settings.lastGear = gearId;
    if (missionId !== 'arena' && missionId !== 'tutorial') save.settings.lastMission = missionId;
  }
  writeSave(save);
  // From the hub you go in with what you wear (skeleton + weapon + upgrades) and
  // the medkits you packed; free play and the tutorial use a fixed kit.
  const p = save.profile;
  const loadout = fromHub ? profile.loadout(p) : null;
  const gearCondition = fromHub ? profile.gearCondition(p) : 1;
  const medkits = fromHub ? profile.medkitsToPack(p) : null;
  state = createCombat({ missionId, gearId, loadout, medkits, forceKinds, gearCondition, mission: missionDef, carry,
    seed: missionDef && ui.run ? (ui.run.m.seed + ui.run.floor * 7919) >>> 0 : (Date.now() ^ (Math.random() * 1e9)) >>> 0 });
  clearSelection();
  hud.hideOverlay();
  renderer.setState(state);
  renderer.feed = [];
  hud.renderFeed([]);
  refresh();
  const tiers = state.units.filter((u) => u.team === 'enemy' && u.tier !== 'basic');
  const warn = tiers.some((u) => u.tier === 'legendary')
    ? ' <span style="color:#ffb02b">A LEGENDARY enemy is here. Hit and run.</span>'
    : tiers.length ? ` <span style="color:#9b5cff">${tiers.length} EPIC enem${tiers.length > 1 ? 'ies' : 'y'} here.</span>` : '';
  const goal = state.objective === 'extract'
    ? 'Reach the <span style="color:#4dff88">EXIT</span> (green arrow). Walk over loot to take it.'
    : 'Clear every hostile.';
  hud.setInfo(`<b>${state.mapName}.</b> ${goal} <b>Tap a square</b> to plan a move, or <b>pick a skill</b>.${warn}`);
  tutorialReset();
  tutorialTick([]);
  const boss = state.bossId && state.units.find((u) => u.id === state.bossId);
  if (boss) {
    hud.setInfo(`<b>${state.mapName}.</b> <span class="t-red">${boss.name}</span> holds the lift. Take them down to go on.${boss.armor ? ' Gold numbers are armour: stuns and hacks crack it.' : ''}`);
    storyLines(BOSS_INTRO[boss.kind]);
  }
}

/** Plays story lines one after another as calls (data/story.js). */
async function storyLines(lines) {
  for (const l of lines || []) {
    const s = SPEAKERS[l.who] || { name: l.who.toUpperCase() };
    await new Promise((resolve) => hud.showCall(
      { ...s, text: l.text, ...(s.hostile ? { header: 'INTERCEPT', enc: s.band || 'WOLFGUARD BAND', button: 'CONTINUE' } : {}) },
      () => { hud.hideOverlay(); resolve(); }));
  }
}

// ---------------------------------------------------------------- tutorial
// Lizdeika talks you through the first job. The lines and their triggers are
// data (data/tutorial.js); this only checks the triggers after every action.

const tut = { steps: null, shown: new Set(), flags: {} };

function tutorialReset() {
  tut.steps = state.tutorial ? TUTORIALS[state.tutorial] || null : null;
  tut.shown = new Set();
  tut.flags = {};
}

function tutorialMet(step) {
  const hero = getHero(state);
  switch (step.on) {
    case 'start': return true;
    case 'pickup': case 'kill': return !!tut.flags[step.on];
    case 'reach': return hero.y <= step.maxY;
    case 'combat': return inCombat(state);
    case 'hurt': return hero.hp < hero.maxHp * (step.below || 0.7);
    case 'calm': return !inCombat(state) && state.stats.kills >= (step.kills || 1);
    default: return false;
  }
}

/** After an action: note what happened, then show any step whose moment has come. */
async function tutorialTick(events) {
  if (!tut.steps || !state) return;
  for (const e of events) {
    if (e.t === 'pickup') tut.flags.pickup = true;
    if (e.t === 'death' && state.units.some((u) => u.id === e.id && u.team === 'enemy')) tut.flags.kill = true;
  }
  for (let i = 0; i < tut.steps.length; i++) {
    if (state.phase !== 'player') return;
    const step = tut.steps[i];
    if (tut.shown.has(i) || !tutorialMet(step)) continue;
    tut.shown.add(i);
    ui.stopWalk = true; // a new line stops a walk so you can read it
    await lizdeika(step.text);
  }
}

function lizdeika(text) {
  return new Promise((resolve) => {
    hud.showCall({ name: 'LIZDEIKA', sub: 'fixer · Užupis', portrait: 'portrait_lizdeika', text },
      () => { hud.hideOverlay(); resolve(); });
  });
}

function clearSelection() {
  ui.selectedSkill = null;
  ui.pendingTarget = null;
  ui.pendingMove = null;
  ui.inspectId = null;
}

// ---------------------------------------------------------------- redraw

/** Rebuilds overlays and HUD after anything changes. */
function refresh() {
  if (!state) return;
  const hero = getHero(state);
  const g = state.grid;
  const myTurn = state.phase === 'player' && !ui.busy;
  ui.reach = myTurn && ui.selectedSkill == null && hero.moveLeft > 0 ? heroReach(state) : null;
  ui.danger = dangerMap(state);

  const ov = {
    moveTiles: null, path: null, targets: null, rangeTiles: null,
    pendingTarget: ui.pendingTarget, inspectId: ui.inspectId,
  };
  if (ui.inspectId != null) {
    const e = state.units.find((u) => u.id === ui.inspectId);
    if (e && e.alive) ov.enemyReach = [...enemyReach(state, e).keys()];
  }
  // Exploring: the badge counts the squares left before the enemies take their step.
  ov.heroMoveLeft = !myTurn ? null : hero.moveLeft < 100 ? hero.moveLeft : quietStepsLeft(state);
  // Threat lines toward where you plan to stand (or where you stand now).
  if (myTurn) {
    const at = ui.pendingMove ? { x: ui.pendingMove.x, y: ui.pendingMove.y } : { x: hero.x, y: hero.y };
    let threats = threatsAt(state, at);
    if (ui.inspectId != null) threats = threats.filter((t) => t.id === ui.inspectId);
    else if (!save.settings.showDanger) threats = [];
    ov.threats = threats;
    ov.threatTarget = at;
  }
  if (ui.reach) ov.moveTiles = [...ui.reach.keys()].filter((k) => k !== key(g, hero.x, hero.y));
  if (ui.pendingMove) ov.path = ui.pendingMove.path;
  if (myTurn && ui.selectedSkill != null) {
    const def = skillDef(state, ui.selectedSkill);
    if (def.target === 'enemy') {
      ov.targets = validTargets(state, ui.selectedSkill);
      ov.rangeTiles = rangeTiles(hero, def);
    }
  }
  renderer.overlay = ov;

  hud.renderHud(state, ui.danger[key(g, hero.x, hero.y)], heroShown());
  hud.renderSkills(state, ui, onSkillTap);
  $('btn-end').disabled = !myTurn;
  $('btn-med').textContent = `✚ ${state.medkits}`;
  $('btn-med').disabled = !myTurn || !canUseMedkit(state).ok;
  $('btn-threat').textContent = 'THREAT';
  $('btn-threat').classList.toggle('off', !save.settings.showDanger);
  const conf = $('btn-confirm');
  const label = !myTurn ? null : ui.pendingTarget != null ? 'CONFIRM ATTACK' : ui.pendingMove ? 'CONFIRM MOVE' : null;
  conf.classList.toggle('hidden', !label);
  if (label) conf.textContent = label;
}

function onConfirm() {
  if (!state || ui.busy || state.phase !== 'player') return;
  if (ui.pendingTarget != null && ui.selectedSkill != null) doUse(ui.selectedSkill, ui.pendingTarget);
  else if (ui.pendingMove) doMove(ui.pendingMove.x, ui.pendingMove.y);
}

/** Squares a skill can reach from the hero (respecting line of sight if needed). */
function rangeTiles(hero, def) {
  const g = state.grid;
  const out = [];
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      if (tileAt(g, x, y) === 'wall' || (x === hero.x && y === hero.y)) continue;
      const p = { x, y };
      if (gridDist(hero, p) > def.range) continue;
      if (def.los && !hasLOS(g, hero, p)) continue;
      out.push(key(g, x, y));
    }
  }
  return out;
}

/** The hero's HP and block as the animation currently shows them (only while one plays). */
function heroShown() {
  const hero = getHero(state);
  const d = ui.busy && hero && renderer.disp.get(hero.id);
  return d ? { hp: d.hp, block: d.block } : null;
}

function defaultInfo() {
  const hero = getHero(state);
  const r = RESOURCE[state.resource];
  const boss = state.bossId && state.units.find((u) => u.id === state.bossId);
  const goal = boss ? ` <span class="t-red">${boss.name}</span> holds the lift: take them down.`
    : state.objective === 'extract' ? ' Head for the <span style="color:#4dff88">EXIT</span>.' : '';
  if (!inCombat(state)) {
    return `<b>Exploring</b>: walk as far as you've seen; the enemies move after ${quietStepsLeft(state)} more square${quietStepsLeft(state) === 1 ? '' : 's'}. ${state.res}/${state.resMax} ${r.label.toLowerCase()}.${goal} Tap a square to move, tap the map again to stop.`;
  }
  return `Turn ${state.combatTurn || 1}. ${state.res}/${state.resMax} ${r.label.toLowerCase()}, ${hero.moveLeft} move left.${goal} Tap a square to move, pick a skill, or tap an enemy to see its plan.`;
}

// ---------------------------------------------------------------- input

function onTileTap(tx, ty) {
  // While walking, any tap on the map stops you after the current step.
  if (ui.walking) { ui.stopWalk = true; return; }
  if (!state || ui.busy || state.phase !== 'player') return;
  const g = state.grid;
  const hero = getHero(state);
  if (tx < 0 || ty < 0 || tx >= g.w || ty >= g.h) return;
  let unit = unitAt(state, tx, ty);
  if (unit && unit.team === 'enemy' && !isRevealed(state, unit)) unit = null; // you can't see it

  if (ui.selectedSkill != null) {
    const def = skillDef(state, ui.selectedSkill);
    if (def.target === 'enemy' && unit && unit.team === 'enemy') {
      const chk = canUseSkill(state, ui.selectedSkill, unit.id);
      if (!chk.ok) {
        ui.pendingTarget = null;
        hud.setInfo(`<b>${def.name}</b> can't hit the ${unit.name}: ${chk.reason.toLowerCase()}.`);
        refresh();
        return;
      }
      if (ui.pendingTarget === unit.id) { doUse(ui.selectedSkill, unit.id); return; }
      ui.pendingTarget = unit.id;
      hud.setInfo(`<b>${def.name}</b> → ${unit.name}: ${previewText(ui.selectedSkill, unit)} <b>Tap it again or press CONFIRM.</b>`);
      refresh();
      return;
    }
    if (def.target === 'self' && unit === hero) { tryUseSelf(ui.selectedSkill); return; }
    clearSelection(); // tapped elsewhere: drop the skill, treat it as a normal tap
  }

  if (unit && unit.team === 'enemy') {
    ui.pendingMove = null;
    ui.inspectId = ui.inspectId === unit.id ? null : unit.id;
    hud.setInfo(ui.inspectId ? enemyInfo(unit) + ' Orange squares = where it can walk.' : defaultInfo());
    refresh();
    return;
  }
  if (unit === hero) {
    clearSelection();
    hud.setInfo(`<b>You</b> ${hero.hp}/${hero.maxHp} HP · ${hero.block} block · ${hero.moveLeft} move left. Block soaks damage until your next turn.`);
    refresh();
    return;
  }

  const k = key(g, tx, ty);
  if (ui.reach && ui.reach.has(k)) {
    if (ui.pendingMove && ui.pendingMove.x === tx && ui.pendingMove.y === ty) { doMove(tx, ty); return; }
    const path = pathTo(ui.reach, k);
    ui.pendingMove = { x: tx, y: ty, path };
    ui.inspectId = null;
    const seenAt = path.findIndex((p) => spottersOf(state, p).length > 0);
    const lines = threatsAt(state, { x: tx, y: ty });
    const dmg = lines.reduce((a, b) => a + b.damage, 0);
    hud.setInfo(
      `Move ${path.length} square${path.length > 1 ? 's' : ''}. ` +
      (seenAt >= 0 ? `<span class="t-yellow">⚠ Crosses a vision cone: you'll be spotted and stop there.</span> ` : '') +
      (dmg > 0 ? `<span class="t-red">${lines.length} enem${lines.length > 1 ? 'ies' : 'y'} can hit you here: -${dmg}.</span> ` : 'No planned attack reaches this square. ') +
      '<b>Tap again or press CONFIRM.</b>');
    refresh();
    return;
  }
  clearSelection();
  hud.setInfo(hero.moveLeft > 0 ? `Can't reach that square. ${defaultInfo()}` : defaultInfo());
  refresh();
}

function previewText(i, enemy) {
  const def = skillDef(state, i);
  const p = previewAttack(state, i, enemy.id);
  const bits = [];
  if (p && p.total > 0) bits.push(`${p.hits > 1 ? `${p.perHit}×${p.hits} = ` : ''}${p.total} damage`);
  if (p && p.steady) bits.push('<span class="t-cyan">steady aim +30%</span>');
  if (p && p.unaware) bits.push('<span class="t-yellow">unaware +50%</span>');
  if (p && p.covered) bits.push('<span class="t-dim">in cover −50%</span>');
  if (p && p.block) bits.push(`${p.block} block absorbs first`);
  const st = def.effects.filter((e) => e.op === 'status').map((e) =>
    (enemy.def.immune && enemy.def.immune.includes(e.status) ? `<span class="t-dim">${e.status}: immune</span>` : `${e.status} ${e.amount}`));
  if (st.length) bits.push(st.join(', '));
  if (def.noise === 'loud') bits.push('<span class="t-red">LOUD</span>');
  return bits.join(' · ') + '.';
}

function onSkillTap(i) {
  if (!state || ui.busy || state.phase !== 'player') return;
  const def = skillDef(state, i);
  if (ui.selectedSkill === i) {
    if (def.target === 'self') { tryUseSelf(i); return; }
    clearSelection();
    hud.setInfo(defaultInfo());
    refresh();
    return;
  }
  clearSelection();
  ui.selectedSkill = i;
  const targets = validTargets(state, i);
  const how = def.target === 'self'
    ? '<b>Tap the skill again to use it.</b>'
    : targets.length ? '<b>Tap a highlighted enemy.</b>' : '<span class="t-yellow">No enemy in range or sight: move first.</span>';
  const poor = def.cost > state.res ? ` <span class="t-red">Not enough ${RESOURCE[state.resource].label.toLowerCase()}.</span>` : '';
  hud.setInfo(`<b>${def.name}</b> · ${costText(def, state.resource)}<br>${skillLong(def)} <span class="t-dim">${skillMetaLong(def)}.</span><br>${how}${poor}`);
  refresh();
}

function tryUseSelf(i) {
  const chk = canUseSkill(state, i, null);
  if (!chk.ok) { hud.setInfo(`${chk.reason}.`); return; }
  doUse(i, null);
}

// ---------------------------------------------------------------- actions

/**
 * Walks one square at a time (each step is its own rules move), so a tap on the
 * map can stop you, and you stop by yourself when you're spotted or a new enemy
 * comes into view (owner, 2026-12-03).
 */
async function doMove(x, y) {
  const path = ui.pendingMove && ui.pendingMove.path ? ui.pendingMove.path : pathTo(heroReach(state), key(state.grid, x, y));
  clearSelection();
  ui.walking = true;
  ui.stopWalk = false;
  let why = '';
  try {
    for (let i = 0; i < path.length; i++) {
      if (ui.stopWalk) { why = 'tap'; break; }
      const p = path[i];
      const events = playerMove(state, p.x, p.y);
      if (!events.length) break;
      await run(events);
      // A full turn's worth of squares walked: now the enemies take their step.
      if (state.phase === 'player' && quietStepsLeft(state) === 0) await exploreTick();
      if (inCombat(state) && !events.some((e) => e.t === 'spotted')) { why = 'combat'; break; }
      const h = getHero(state);
      if (state.phase !== 'player' || !h || h.x !== p.x || h.y !== p.y) break;
      if (events.some((e) => e.t === 'spotted')) break;
      if (events.some((e) => e.t === 'sighted')) { why = 'sighted'; break; }
    }
  } finally {
    ui.walking = false;
    ui.stopWalk = false;
  }
  if (state.phase !== 'player') return;
  if (inCombat(state)) return; // spotted on the way or on the enemies' step: run() already said so
  if (why === 'tap') hud.setInfo(`You stopped. ${defaultInfo()}`);
  if (why === 'sighted') hud.setInfo(`<span class="t-yellow">Enemy in sight: you stopped.</span> Tap it to see its plan. ${defaultInfo()}`);
}

async function doUse(i, targetId) {
  const r = useSkill(state, i, targetId);
  if (!r.ok) { hud.setInfo(`${r.reason}.`); return; }
  clearSelection();
  await run(r.events); // no enemy step here: only a full walk (or END TURN) gives them one
}

/**
 * Outside combat there are no visible turns: once you have walked a full turn's
 * worth of squares (owner, 2026-12-04; before that it was every stop) the
 * enemies quietly take their step (patrols move, cones turn), and you carry on.
 */
async function exploreTick() {
  if (!state || state.phase !== 'player' || inCombat(state)) return;
  await run(endTurn(state));
}

function onMedkit() {
  if (!state || ui.busy || state.phase !== 'player') return;
  const r = useMedkit(state);
  if (!r.ok) { hud.setInfo(`${r.reason}.`); return; }
  clearSelection();
  run(r.events);
}

function onEndTurn() {
  if (!state || ui.busy || state.phase !== 'player') return;
  clearSelection();
  const turn = inCombat(state) ? state.combatTurn || 1 : 0; // the rules finish the enemy turn at once and move on to the next number
  run(endTurn(state), turn);
}

/** Plays back the events of an action, then hands control back to the player. */
async function run(events, enemyTurnOf = 0) {
  ui.busy = true;
  refresh();
  if (enemyTurnOf) {
    // While the enemy turn plays out, keep showing that turn's number, not the next one.
    $('turn-val').textContent = `T${enemyTurnOf}`;
    hud.setInfo(`<b>Enemy turn ${enemyTurnOf}.</b> What they do shows above the map.`);
  }
  await renderer.play(events);
  renderer.sync();
  ui.busy = false;
  refresh();
  if (state.phase === 'won' || state.phase === 'lost') { setTimeout(showEnd, 500); return; }
  const spotted = events.some((e) => e.t === 'spotted');
  hud.setInfo(spotted
    ? '<span class="t-yellow">You were spotted.</span> Alerted enemies will attack on their turn: check the red lines. ' + defaultInfo()
    : defaultInfo());
  await tutorialTick(events);
  for (const e of events) if (e.t === 'bossPhase' && e.line) { ui.stopWalk = true; await storyLines(BOSS_LINES[e.line]); }
}

// ---------------------------------------------------------------- screens

/** Story mode = a save slot is active; otherwise dev free play (nothing is kept). */
const inStory = () => save.activeSlot !== null;

// ---------------------------------------------------------------- title flow
// Owner, 2026-12-04: START -> NEW GAME (pick 1 of 3 slots -> tutorial) or
// LOAD GAME (pick a used slot -> safehouse, or the tutorial if unfinished).
// The old mission/style picker lives on as the DEV screen.
function showTitle() {
  leaveSlot(save);
  hud.showOverlay(
    `<div class="title-screen">
       <canvas class="title-bg" aria-hidden="true"></canvas>
       <div class="title-scan" aria-hidden="true"></div>
       <div class="title-front">
         <p class="title-kicker">OFF THE HOWL · UNREGISTERED</p>
         <h1 class="logo title-logo"><span class="l1" data-text="NEON">NEON</span><span class="l2" data-text="VILNIUS">VILNIUS</span></h1>
         <p class="sub">VILNIUS · 2089</p>
         <button class="wide primary title-start" data-action="start"><span class="ts-caret" aria-hidden="true">▶</span>START</button>
       </div>
     </div>
     <button class="dev-link" data-action="dev">DEV</button>`,
    { start: () => glitchTo(showStartMenu), dev: showDev }, 'title');
  startTitleBg(document.querySelector('#overlay-box .title-bg'));
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A short glitch-out of the current overlay, then the next screen (art batch H). */
function glitchTo(next) {
  const box = document.getElementById('overlay-box');
  if (reducedMotion() || !box) return next();
  box.classList.add('glitch-out');
  setTimeout(() => { box.classList.remove('glitch-out'); next(); }, 260);
}

/** Menu screens sit on the same living city as the title, behind a dark veil. */
function menuScreen(inner, actions) {
  hud.showOverlay(
    `<div class="menu-screen"><canvas class="title-bg" aria-hidden="true"></canvas><div class="title-scan" aria-hidden="true"></div>
       <div class="menu-front">${inner}</div></div>`, actions, 'menu');
  startTitleBg(document.querySelector('#overlay-box .title-bg'));
}

function showStartMenu() {
  const any = save.slots.some(Boolean);
  menuScreen(
    `<h1 class="logo menu-logo"><span class="l1">NEON</span><span class="l2">VILNIUS</span></h1>
     <div class="menu-list">
       <button class="wide primary menu-btn" data-action="new">${art('ui_new', 'mb')}<span>NEW GAME<small>Start in an empty slot</small></span></button>
       <button class="wide menu-btn" data-action="load" ${any ? '' : 'disabled'}>${art('ui_load', 'mb')}<span>LOAD GAME<small>${any ? 'Continue a saved run' : 'No saves yet'}</small></span></button>
       <button class="wide menu-btn" data-action="help">${art('ui_help', 'mb')}<span>HOW TO PLAY<small>Controls and rules</small></span></button>
       <button class="wide menu-btn back" data-action="back">${art('ui_back', 'mb')}<span>BACK</span></button>
     </div>`,
    { new: () => showSlots('new'), load: () => showSlots('load'), help: () => showHelp(true, showStartMenu), back: () => glitchTo(showTitle) });
}

function slotSummary(sl) {
  const p = sl.profile;
  const when = new Date(sl.updated || Date.now()).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
  const where = sl.progress.tutorialDone ? `${profile.itemName(p.skeleton)} · ${p.missions.done} job${p.missions.done === 1 ? '' : 's'} done` : 'Tutorial not finished';
  return `<span class="slot-where">${where}</span><span class="t-dim small">Last played ${when}</span>`;
}

/** A save slot's face: the worn skeleton's picture with a level chip (art batch H). */
function slotFace(sl) {
  if (!sl) return `<span class="slot-face empty">${art('ui_new', 'item-art')}</span>`;
  const p = sl.profile;
  return `<span class="slot-face dir-${SKEL_DIR[p.skeleton] || 'kit'}">${art(`item_${p.skeleton}`, 'item-art')}<span class="lv-chip">LV ${profile.playerLevel(p)}</span></span>`;
}

/** Three slots. mode 'new' starts a game (asks before overwriting); 'load' continues one. */
function showSlots(mode, confirm = null) {
  const rows = save.slots.map((sl, i) => {
    const name = `SLOT ${i + 1}`;
    if (mode === 'load') {
      return sl ? `<div class="nv-panel slot${confirm === i ? ' warn' : ''}"><button class="wide primary slot-card" data-action="pick" data-arg="${i}">${slotFace(sl)}<span class="slot-info"><b>${name}</b>${slotSummary(sl)}</span></button>
        ${confirm === i ? `<button class="wide danger" data-action="del" data-arg="${i}">${art('ui_delete', 'bi')}YES, DELETE ${name} FOREVER</button>`
    : `<button class="small-btn" data-action="askdel" data-arg="${i}">${art('ui_delete', 'bi')}DELETE</button>`}</div>`
        : `<div class="nv-panel slot empty"><div class="slot-card"><span class="slot-face empty"></span><span class="slot-info"><b>${name}</b><span class="t-dim small">Empty slot</span></span></div></div>`;
    }
    if (!sl) return `<div class="nv-panel slot empty"><button class="wide primary slot-card" data-action="pick" data-arg="${i}">${slotFace(null)}<span class="slot-info"><b>${name}</b><span class="slot-where">Empty slot</span><span class="t-dim small">Start a new game here</span></span></button></div>`;
    return `<div class="nv-panel slot${confirm === i ? ' warn' : ''}"><button class="wide slot-card" data-action="pick" data-arg="${i}">${slotFace(sl)}<span class="slot-info"><b>${name}</b>${slotSummary(sl)}</span></button>
      ${confirm === i ? `<button class="wide danger" data-action="over" data-arg="${i}">${art('ui_delete', 'bi')}YES, OVERWRITE ${name}</button>` : ''}</div>`;
  }).join('');
  menuScreen(
    `<h2>${art(mode === 'new' ? 'ui_new' : 'ui_load', 'bi')}${mode === 'new' ? 'NEW GAME' : 'LOAD GAME'}</h2>
     <p class="t-dim small">${mode === 'new' ? 'Pick a save slot. A used slot is overwritten (you will be asked first).' : 'Pick a save to continue.'}</p>
     ${rows}
     <button class="wide" data-action="back">${art('ui_back', 'bi')}BACK</button>`,
    {
      pick: (a) => {
        const i = +a;
        if (mode === 'new') {
          if (save.slots[i] && confirm !== i) return showSlots('new', i);
          return newGame(i);
        }
        continueGame(i);
      },
      over: (a) => newGame(+a),
      askdel: (a) => showSlots('load', +a),
      del: (a) => { deleteSlot(save, +a); save.slots.some(Boolean) ? showSlots('load') : showStartMenu(); },
      back: showStartMenu,
    });
}

function newGame(i) {
  startSlot(save, i);
  startFight('common', null, 'tutorial');
}

function continueGame(i) {
  if (!useSlot(save, i)) return;
  writeSave(save);
  if (save.progress.tutorialDone) showHub();
  else startFight('common', null, 'tutorial');
}

// Dev tools: free play with any job and any gear. Nothing here touches a save slot.
function showDev() {
  leaveSlot(save);
  const rec = save.record;
  const cur = MISSIONS[save.settings.lastMission] ? save.settings.lastMission : 'backstreets';
  let missions = '';
  for (const [id, m] of Object.entries(MISSIONS)) {
    if (id === 'arena' || id === 'tutorial') continue;
    missions += `<button class="mission${id === cur ? ' on' : ''}" data-action="mission" data-arg="${id}">` +
      `<b>${m.name}</b>${m.waves ? ' <span class="t-red">· reinforcements</span>' : ''}<br><span class="t-dim">${m.brief}</span></button>`;
  }
  let html = '';
  let group = null;
  for (const st of STYLES) {
    const g = GEAR[st.id];
    if (st.group !== group) { group = st.group; html += `<h3>${group}</h3>`; }
    html += `<button class="loadout dir-${g.slot}" data-action="start" data-arg="${st.id}">` +
      `<b>${g.name}</b>${st.id === save.settings.lastGear ? ' <span class="t-dim">(last used)</span>' : ''}<br><span class="t-dim">${g.desc}</span></button>`;
  }
  hud.showOverlay(
    `<div class="title-head">
       <canvas class="skyline" aria-hidden="true"></canvas>
       <h1 class="logo"><span class="l1">NEON</span><span class="l2">VILNIUS</span></h1>
     </div>
     <p class="sub">DEV · FREE PLAY</p>
     <p class="t-dim small">Testing only: any job, any gear. Nothing here is saved to a slot.</p>
     <button class="wide" data-action="back">◀ BACK TO TITLE</button>
     <h3>1. Free play job</h3>
     ${missions}
     <h3>2. Play style (starts the mission)</h3>
     <p class="t-dim small">Later this will be the gear you equip at the hub. Every map is new. Enemies: 70% basic, 25% epic, 5% legendary.</p>
     ${html}
     <button class="wide" data-action="help">HOW TO PLAY</button>
     <details class="dev"><summary>DEV TOOLS</summary>
       <button class="wide" data-action="arena">SMALL TEST FIGHT (old street map, ${GEAR[save.settings.lastGear].name})</button>
       <button class="wide" data-action="boss">⚠ TEST: FIGHT A LEGENDARY (${GEAR[save.settings.lastGear].name})</button>
       <button class="wide" data-action="viewer">CHARACTER VIEWER (animations)</button>
       <button class="wide" data-action="tutorial">REPLAY TUTORIAL</button>
     </details>
     <p class="t-dim small">Record: ${rec.extracted} extracted · ${rec.wins} cleared · ${rec.losses} flatlined</p>`,
    {
      start: (id) => startFight(id),
      mission: (id) => { save.settings.lastMission = id; writeSave(save); showDev(); },
      back: showTitle,
      arena: () => startFight(save.settings.lastGear, null, 'arena'),
      boss: () => startFight(save.settings.lastGear, ['juggernaut'], 'arena'),
      help: () => showHelp(true, showDev),
      viewer: () => { location.href = 'viewer.html'; },
      tutorial: () => startFight('common', null, 'tutorial'),
    });
  const sky = document.querySelector('#overlay-box .skyline');
  if (sky) drawSkyline(sky);
}

// ---------------------------------------------------------------- hub
// The safehouse (milestone 3): a garage-flat in Užupis. Stations: the map
// table (jobs), the locker (equip gear), the bench (repairs), the bed (title).
// Rules for money and gear live in src/core/profile.js; the picture comes from
// src/ui/hubScene.js and the city map from src/ui/cityMap.js (art director).

/** A pixel-art image from the asset manifest (empty if it doesn't exist). */
function art(key, cls) {
  return ASSETS[key] ? `<img class="${cls}" src="${ASSETS[key]}" alt="">` : '';
}

function walletHtml() {
  const p = save.profile;
  const cell = (kind, n, label) => `<span><b>${art(`mat_${kind}`, 'mi')}${n}</b>${label}</span>`;
  return `<div class="nv-stats hub-wallet">${cell('eddies', p.eddies, 'eddies')}${cell('scrap', p.materials.scrap, 'scrap')}` +
    `${cell('circuits', p.materials.circuits, 'circuits')}${cell('chips', p.materials.chips, 'rare chips')}` +
    `${cell('blueprints', p.blueprints, 'blueprints')}${cell('medkits', p.medkits, 'medkits')}</div>`;
}

/** An item's picture beside its text (locker buttons, bench panels). */
function itemRow(id, html, key = `item_${id}`) {
  return `<span class="item-row">${art(key, 'item-art')}<span>${html}</span></span>`;
}

/** Upgrade steps as lit / dark chevrons: L2 of 5 = two lit, three dark. */
function levelStrip(lvl) {
  return Array.from({ length: CONFIG.upgrade.maxLevel }, (_, i) => art(i < lvl ? 'ui_lvl_on' : 'ui_lvl_off', 'lv')).join('');
}

const PRICE_LABEL = { eddies: 'eddies', blueprints: 'BP', scrap: 'scrap', circuits: 'circuits', chips: 'chips' };
/** "150 eddies · 2 BP · 30 scrap", the parts you can't afford in red. */
function priceText(cost) {
  const p = save.profile;
  const have = { eddies: p.eddies, blueprints: p.blueprints, ...p.materials };
  return Object.entries(cost).filter(([, v]) => v).map(([k, v]) =>
    `<span class="${have[k] >= v ? '' : 't-red'}">${art(`mat_${k}`, 'mi')}${v} ${PRICE_LABEL[k]}</span>`).join(' · ');
}

/** An item's name, level and damage state. */
function gearLine(id) {
  const p = save.profile;
  const lvl = profile.itemLevel(p, id);
  const dmg = profile.isDamaged(p, id);
  return `<b>${profile.itemName(id)}</b>${lvl > 1 ? ` <span class="t-yellow">L${lvl}</span>` : ''}` +
    (dmg ? ` <span class="t-red">DAMAGED (${Math.round(CONFIG.hub.damagedStrength * 100)}% strength)</span>` : '');
}

/** What you wear: skeleton, plus weapon if any. */
function wearingLine() {
  const p = save.profile;
  return gearLine(p.skeleton) + (p.weapon ? ` + ${gearLine(p.weapon)}` : '');
}

function showHub(note = '') {
  // First visit after the tutorial: the free skeleton, then Lizdeika's tour.
  if (save.progress.pickSkeleton) { showSkeletonPick(); return; }
  if (save.progress.hubTour) { showHubTour(0); return; }
  const stations = hubStationButtons();
  hud.showOverlay(
    `<h2>SAFEHOUSE · UŽUPIS</h2>
     ${walletHtml()}
     <div class="hub-scene-wrap"><canvas class="hub-scene" aria-hidden="true"></canvas>${stations}</div>
     <p>Wearing: ${wearingLine()}</p>
     ${levelLine()}
     ${note ? `<p class="t-yellow">${note}</p>` : ''}`,
    {
      map: showCityMap,
      pc: showCityMap, // PC corner (art batch G): city map for now; the PM may give it its own job
      locker: showLocker,
      bench: () => showBench(),
      bed: showRest,
    });
  const cv = document.querySelector('#overlay-box .hub-scene');
  if (cv) drawHub(cv, {});
}

/** The station buttons over the hub picture. tourOn = the one Lizdeika points at (the rest are dimmed and off). */
function hubStationButtons(tourOn) {
  const touring = tourOn !== undefined;
  return HUB_STATIONS.map((s) =>
    `<button class="hub-station${touring ? (s.id === tourOn ? ' tour-on' : ' tour-off') : ''}" data-action="${s.id}" ${touring ? 'disabled' : ''} style="left:${s.x * 100}%;top:${s.y * 100}%;width:${s.w * 100}%;height:${s.h * 100}%">` +
    `<span>${s.label.split(' · ').map((w, i) => (i ? `<small>${w}</small>` : w)).join('')}</span></button>`).join('');
}

/** Lizdeika's walk round the safehouse (data/tutorial.js HUB_TOUR), one line per station. */
function showHubTour(i) {
  const step = HUB_TOUR[i];
  const last = i >= HUB_TOUR.length - 1;
  const done = () => { save.progress.hubTour = false; writeSave(save); showHub(); };
  const s = SPEAKERS.lizdeika;
  hud.showOverlay(
    `<h2>SAFEHOUSE · UŽUPIS</h2>
     <div class="hub-scene-wrap"><canvas class="hub-scene" aria-hidden="true"></canvas>${hubStationButtons(step.station)}</div>
     <div class="nv-call hub-tour"><div class="call-face">${art(s.portrait, '')}</div>
       <div class="call-body"><b class="call-name">${s.name}</b><span class="call-sub">${s.sub}</span>
       <p class="call-text">${step.text}</p></div></div>
     <button class="wide primary" data-action="next">${last ? 'GOT IT' : 'NEXT'} <span class="t-dim">${i + 1}/${HUB_TOUR.length}</span></button>
     ${last ? '' : '<button class="wide" data-action="skip">SKIP THE TOUR</button>'}`,
    { next: () => (last ? done() : showHubTour(i + 1)), skip: done });
  const cv = document.querySelector('#overlay-box .hub-scene');
  if (cv) drawHub(cv, {});
}

/** Lizdeika's free skeleton (owner, 2026-12-04): tap a frame, then take it. */
function showSkeletonPick(chosen = null) {
  const s = SPEAKERS.lizdeika;
  const cards = Object.entries(PATHS).map(([pid, path]) => {
    const sk = SKELETONS[path.items[0]];
    const weapon = path.items[1] && GEAR[path.items[1]];
    const on = chosen === pid;
    return `<button class="loadout dir-${SKEL_DIR[pid]}${on ? ' on' : ''}" data-action="pick" data-arg="${pid}">` +
      itemRow(path.items[0], `<b>${sk.name}</b> · ${sk.hp} HP${on ? ' <span class="t-yellow">(chosen)</span>' : ''}<br>` +
        `<span class="t-dim">${sk.desc} Skill: ${sk.skill.name}.${weapon ? ` First weapon to build: ${weapon.name}.` : ''}</span>`) + '</button>';
  }).join('');
  hud.showOverlay(
    `<h2>A GIFT FROM LIZDEIKA</h2>
     <div class="nv-call hub-tour"><div class="call-face">${art(s.portrait, '')}</div>
       <div class="call-body"><b class="call-name">${s.name}</b><span class="call-sub">${s.sub}</span>
       <p class="call-text">${SKELETON_PICK_TEXT}</p></div></div>
     ${cards}
     ${chosen ? `<button class="wide primary" data-action="take">TAKE THE ${SKELETONS[PATHS[chosen].items[0]].name.toUpperCase()}</button>`
    : '<p class="t-dim small">Tap a skeleton to choose it.</p>'}`,
    {
      pick: (pid) => showSkeletonPick(pid),
      take: () => {
        profile.claimFreeSkeleton(save.profile, chosen);
        save.progress.pickSkeleton = false;
        writeSave(save);
        showHub();
      },
    });
}

// Implant panel colour by the resource it boosts (none = implant teal).
const IMPLANT_DIR = { energy: 'arms', ammo: 'gun', ram: 'head' };
const SKEL_DIR = { common: 'kit', chrome: 'arms', ballistic: 'gun', netrunner: 'head' };

function showLocker() {
  const p = save.profile;
  const skels = p.owned.filter(profile.isSkeleton).map((id) => {
    const on = id === p.skeleton;
    return `<button class="loadout dir-${SKEL_DIR[id]}${on ? ' on' : ''}" data-action="wear" data-arg="${id}">` +
      itemRow(id, `${gearLine(id)}${on ? ' <span class="t-dim">(wearing)</span>' : ''}<br><span class="t-dim">${SKELETONS[id].desc}</span>`) + '</button>';
  }).join('');
  const weapons = p.owned.filter((id) => !profile.isSkeleton(id) && GEAR[id]).map((id) => {
    const on = id === p.weapon;
    const sk = Object.keys(SKELETONS).find((k) => SKELETONS[k].weaponSlot === GEAR[id].slot);
    const usable = p.owned.includes(sk);
    return `<button class="loadout dir-${GEAR[id].slot}${on ? ' on' : ''}" data-action="wear" data-arg="${id}" ${usable ? '' : 'disabled'}>` +
      itemRow(id, `${gearLine(id)}${on ? ' <span class="t-dim">(wearing)</span>' : ''}<br><span class="t-dim">${usable ? GEAR[id].desc : `Needs the ${SKELETONS[sk].name}.`}</span>`) + '</button>';
  }).join('');
  hud.showOverlay(
    `<h2>LOCKER</h2>
     <p class="t-dim small">Your skeleton gives HP and one skill and decides which weapons fit. The weapon gives 4 skills. Build new ones at the bench.</p>
     <h3>Skeletons</h3>${skels}
     ${weapons ? `<h3>Weapons</h3>${weapons}` : ''}
     <button class="wide" data-action="implants">${art('ui_implant', 'bi')}IMPLANTS (${p.installed.length}/${profile.implantSlots(p)} slots)</button>
     <button class="wide" data-action="back">BACK</button>`,
    {
      implants: () => showImplants(),
      wear: (id) => { profile.wear(p, id); writeSave(save); showLocker(); },
      back: () => showHub(),
    });
}

// The bench: repairs, medkits, building the next item on a path, upgrades.
function showBench(tab = 'build') {
  const p = save.profile;
  const btn = (action, arg, label, cost, icon) => {
    const ok = profile.canAfford(p, cost);
    return `<button class="wide${ok ? ' primary' : ''}" data-action="${action}" data-arg="${arg}" ${ok ? '' : 'disabled'}>${art(`ui_${icon}`, 'bi')}${label}</button>
      <p class="small bench-cost">${priceText(cost)}</p>`;
  };
  let body = '';
  if (tab === 'build') {
    body = Object.entries(PATHS).map(([pid, path]) => {
      const next = profile.nextOnPath(p, pid);
      const owned = path.items.filter((id) => p.owned.includes(id)).map(profile.itemName).join(', ');
      const desc = next && (SKELETONS[next] ? SKELETONS[next].desc : GEAR[next].desc);
      const built = path.items.filter((id) => p.owned.includes(id)).map((id) => art(`item_${id}`, 'item-art sm')).join('');
      return `<div class="nv-panel bench-path dir-${SKEL_DIR[pid]}"><h3>${path.label}</h3>
        ${owned ? `<p class="t-dim small bench-built">${built}<span>Built: ${owned}</span></p>` : ''}
        ${next ? `<p>${itemRow(next, `Next: <b>${profile.itemName(next)}</b><br><span class="t-dim small">${desc}</span>`)}</p>
          ${btn('craft', next, `BUILD ${profile.itemName(next).toUpperCase()}`, profile.craftCost(next), 'build')}`
    : `<p class="t-dim done-line">${art('ui_done', 'mi')}Path complete (more later).</p>`}</div>`;
    }).join('');
  } else if (tab === 'upgrade') {
    body = p.owned.map((id) => {
      const cost = profile.upgradeCost(p, id);
      const what = id === 'common' ? `+${Math.round(CONFIG.upgrade.hpPerLevel * 100)}% HP and damage per level, +energy at L${CONFIG.upgrade.resourceLevels.join(' and L')}`
        : profile.isSkeleton(id) ? `+${Math.round(CONFIG.upgrade.hpPerLevel * 100)}% HP per level`
        : `+${Math.round(CONFIG.upgrade.damagePerLevel * 100)}% damage per level, +resource at L${CONFIG.upgrade.resourceLevels.join(' and L')}`;
      const dir = profile.isSkeleton(id) ? SKEL_DIR[id] : GEAR[id].slot;
      return `<div class="nv-panel bench-path dir-${dir}"><p>${itemRow(id, `${gearLine(id)} <span class="t-dim small">L${profile.itemLevel(p, id)}/${CONFIG.upgrade.maxLevel}</span><br><span class="t-dim small">${what}</span>`)}</p>
        <p class="lvl-strip" aria-label="level ${profile.itemLevel(p, id)} of ${CONFIG.upgrade.maxLevel}">${levelStrip(profile.itemLevel(p, id))}</p>
        ${cost ? btn('up', id, `UPGRADE TO L${profile.itemLevel(p, id) + 1}`, cost, 'upgrade') : `<p class="t-dim done-line">${art('ui_done', 'mi')}Max level.</p>`}</div>`;
    }).join('');
  } else if (tab === 'implants') {
    body = Object.entries(IMPLANTS).filter(([, imp]) => !imp.from).map(([id, imp]) => `<div class="nv-panel bench-path dir-${IMPLANT_DIR[imp.when] || 'impl'}"><p>${itemRow(null, `<b>${imp.name}</b><br><span class="t-dim small">${imp.desc}</span>`, `imp_${id}`)}</p>
      ${p.implants.includes(id) ? `<p class="t-dim small done-line">${art('ui_done', 'mi')}Built${p.installed.includes(id) ? ', installed' : ''}. Install or swap it in the locker.</p>`
    : btn('implant', id, 'BUILD IMPLANT', profile.implantCost(), 'implant')}</div>`).join('');
  } else if (tab === 'medkit') {
    body = `<div class="nv-panel"><p class="item-row">${art('mat_medkits', 'item-art')}<span>Medkits in stock: <b>${p.medkits}</b>. You pack up to ${CONFIG.hub.packMedkits} per job; ones you don't use come back, but they're lost if you're knocked out.</span></p>
      ${btn('med', 'x', 'MAKE A MEDKIT', profile.medkitCost(), 'medkit')}</div>`;
  } else {
    const cost = profile.repairCost();
    body = p.damaged.length
      ? p.damaged.map((id) => `<div class="nv-panel"><p>${itemRow(id, gearLine(id))}</p>${btn('fix', id, 'REPAIR', cost, 'repair')}</div>`).join('')
      : `<p class="done-line">${art('ui_done', 'mi')}Everything you own is in working order.</p>`;
  }
  const tabs = [['build', 'BUILD'], ['upgrade', 'UPGRADE'], ['implants', 'IMPLANTS'], ['medkit', 'MEDKITS'], ['repair', `REPAIR${p.damaged.length ? ` (${p.damaged.length})` : ''}`]]
    .map(([t, l]) => `<button class="bench-tab${t === tab ? ' on' : ''}" data-action="tab" data-arg="${t}">${art(`ui_${t === 'implants' ? 'implant' : t}`, 'ti')}<span>${l}</span></button>`).join('');
  hud.showOverlay(
    `<h2>BENCH</h2>${walletHtml()}<div class="bench-tabs">${tabs}</div>${body}<button class="wide" data-action="back">${art('ui_back', 'bi')}BACK</button>`,
    {
      tab: (t) => showBench(t),
      craft: (id) => { profile.craft(p, id); writeSave(save); showBench('build'); },
      up: (id) => { profile.upgrade(p, id); writeSave(save); showBench('upgrade'); },
      med: () => { profile.craftMedkit(p); writeSave(save); showBench('medkit'); },
      implant: (id) => { profile.buildImplant(p, id); writeSave(save); showBench('implants'); },
      fix: (id) => { profile.repair(p, id); writeSave(save); showBench('repair'); },
      back: () => showHub(),
    });
}

/** "LEVEL 3 · 140 / 250 XP · 2 talent points" under the hub picture. */
function levelLine() {
  const p = save.profile;
  const lvl = profile.playerLevel(p);
  const next = lvl < CONFIG.xp.maxLevel ? profile.xpForLevel(lvl + 1) : null;
  const pts = profile.talentPoints(p);
  const base = profile.xpForLevel(lvl);
  const pct = next ? Math.max(0, Math.min(100, Math.round(((p.xp - base) / Math.max(1, next - base)) * 100))) : 100;
  return `<div class="xp-line"><span class="xp-lvl">LV <b>${lvl}</b></span>` +
    `<span class="xp-bar" role="img" aria-label="${p.xp}${next ? ` of ${next}` : ''} XP"><i style="width:${pct}%"></i></span>` +
    `<span class="xp-num">${p.xp}${next ? ` / ${next}` : ' · MAX'} XP</span></div>` +
    (pts > 0 ? `<p class="small xp-pts"><span class="t-yellow">◆ ${pts} talent point${pts === 1 ? '' : 's'}</span>: rest at the bed</p>` : '');
}

// The bed: rest, talents (reset is free for now, owner 2026-12-03), back to the title.
function showRest() {
  const p = save.profile;
  hud.showOverlay(
    `<h2>BED · REST</h2>${levelLine()}
     <p class="t-dim small">Sleep on what you've learned. Talents of a tree only work while you wear its skeleton.</p>
     <button class="wide primary" data-action="talents">TALENTS (${profile.talentPoints(p)} point${profile.talentPoints(p) === 1 ? '' : 's'})</button>
     <button class="wide" data-action="reset" ${profile.talentsSpent(p) ? '' : 'disabled'}>RESET TALENTS (free)</button>
     <button class="wide" data-action="title">TITLE SCREEN</button>
     <button class="wide" data-action="back">BACK</button>`,
    {
      talents: () => showTalents(),
      reset: () => { profile.resetTalents(p); writeSave(save); showRest(); },
      title: showTitle,
      back: () => showHub(),
    });
}

function showTalents(open = null) {
  const p = save.profile;
  const treeId = open || (TALENT_TREES[p.skeleton] ? p.skeleton : 'chrome');
  const tree = TALENT_TREES[treeId];
  const tabs = Object.entries(TALENT_TREES).map(([id, t]) =>
    `<button class="bench-tab${id === treeId ? ' on' : ''}" data-action="tree" data-arg="${id}">${t.label.toUpperCase()}${p.skeleton === id ? ' ●' : ''}</button>`).join('');
  const rows = [1, 2, 3].map((tier) => {
    const openTier = profile.tierOpen(p, treeId, tier);
    const items = tree.talents.filter((t) => t.tier === tier).map((t) => {
      const r = p.talents[t.id] || 0;
      const ok = profile.canLearn(p, treeId, t.id);
      const pips = Array.from({ length: t.max }, (_, i) => `<i class="${i < r ? 'on' : ''}"></i>`).join('');
      return `<button class="loadout talent dir-${SKEL_DIR[treeId]}${r ? ' on' : ''}${r >= t.max ? ' maxed' : ''}" data-action="learn" data-arg="${t.id}" ${ok ? '' : 'disabled'}>` +
        itemRow(null, `<b>${t.name}</b> <span class="pips" aria-label="${r} of ${t.max}">${pips}</span><br><span class="t-dim small">${t.text}</span>`, `tal_${t.id}`) + '</button>';
    }).join('');
    return `<div class="talent-tier${openTier ? '' : ' locked'}"><h3>Tier ${tier}${openTier ? '' : ` <span class="tier-lock">🔒 ${CONFIG.talents.tierPoints[tier]} points in this tree</span>`}</h3>${items}</div>`;
  }).join('');
  const wearing = p.skeleton === tree.skeleton;
  hud.showOverlay(
    `<h2>TALENTS</h2>${levelLine()}<div class="bench-tabs talent-tabs">${tabs}</div>
     <p class="small ${wearing ? 't-dim' : 't-yellow'}">${wearing ? 'You wear this skeleton: these talents are active.' : `Only active while you wear the ${SKELETONS[tree.skeleton].name}.`}</p>
     <div class="talent-board" style="background-image:linear-gradient(rgba(6,8,20,.3),rgba(6,8,20,.3)),url(${talentBackground(treeId)})">${rows}</div>
     <button class="wide" data-action="back">BACK</button>`,
    {
      tree: (id) => showTalents(id),
      learn: (id) => { profile.learn(p, treeId, id); writeSave(save); showTalents(treeId); },
      back: () => showRest(),
    });
}

// Implants in the worn skeleton's slots. Installing is free, taking one out costs scrap.
function showImplants() {
  const p = save.profile;
  const slots = profile.implantSlots(p);
  const rm = CONFIG.implants.removeCost;
  const row = (id) => {
    const imp = IMPLANTS[id];
    const inn = p.installed.includes(id);
    const ok = inn ? profile.canAfford(p, rm) : p.installed.length < slots;
    return `<div class="nv-panel bench-path dir-${IMPLANT_DIR[imp.when] || 'impl'}${inn ? ' installed' : ''}"><p>${itemRow(null, `<b>${imp.name}</b>${inn ? ' <span class="t-green">(installed)</span>' : ''}<br><span class="t-dim small">${imp.desc}</span>`, `imp_${id}`)}</p>
      <button class="wide${inn ? '' : ' primary'}" data-action="${inn ? 'out' : 'in'}" data-arg="${id}" ${ok ? '' : 'disabled'}>${inn ? `${art('ui_remove', 'bi')}REMOVE · ${priceText(rm)}` : `${art('ui_install', 'bi')}INSTALL`}</button></div>`;
  };
  hud.showOverlay(
    `<h2>IMPLANTS</h2>
     <p>${gearLine(p.skeleton)}: <b>${p.installed.length}/${slots}</b> slots used. Each skeleton upgrade level adds a slot.</p>
     <div class="implant-slots">${Array.from({ length: slots }, (_, i) => (p.installed[i] ? art(`imp_${p.installed[i]}`, 'item-art') : '<span class="item-art empty"></span>')).join('')}</div>
     ${p.implants.length ? p.implants.map(row).join('') : '<p class="t-dim">No implants yet. Build them at the bench (IMPLANTS tab).</p>'}
     <button class="wide" data-action="back">BACK</button>`,
    {
      in: (id) => { profile.install(p, id); writeSave(save); showImplants(); },
      out: (id) => { profile.removeImplant(p, id); writeSave(save); showImplants(); },
      back: () => showLocker(),
    });
}

/** District states for the map: towers open by player level, fallen once their boss is beaten. */
function districtState(d) {
  if (d.state === 'hub') return 'hub';
  const p = save.profile;
  const lvl = profile.playerLevel(p);
  const tid = towerOf(d.id);
  if (tid) {
    if (towers.towerState(p, tid).bossBeaten) return 'fallen';
    return towers.towerOpen(lvl, tid) ? 'open' : 'locked';
  }
  if (d.theme === 'hill') return Object.keys(TOWERS).every((k) => towers.towerState(p, k).bossBeaten) ? 'open' : 'locked';
  return d.state;
}
const towerOf = (districtId) => Object.keys(TOWERS).find((k) => TOWERS[k].district === districtId) || null;

function cityData() {
  // level / tower feed the map's lock badge and tower beacons (art batch I).
  return { districts: DISTRICTS.map((d) => ({ ...d, state: districtState(d), missions: d.missions.length,
    tower: !!towerOf(d.id), level: towerOf(d.id) ? TOWERS[towerOf(d.id)].minLevel : null })) };
}

// ---- tower screen pieces (art batch I): pips, floor strips, the tower silhouette
/** Danger pips, lit up to n. */
function dangerPips(n, max = 8) {
  return `<span class="dpips" role="img" aria-label="danger ${n} of ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
}
/** Floors as segments: cleared lit, the next one blinking, a failed one red. */
function floorStrip(done, total, { fail = -1, cls = '' } = {}) {
  return `<div class="floor-strip ${cls}" role="img" aria-label="${done} of ${total} floors">${Array.from({ length: total }, (_, i) =>
    `<i class="${i === fail ? 'fail' : i < done ? 'on' : i === done ? 'next' : ''}"></i>`).join('')}</div>`;
}
/** A tiny tower, one band per floor (mission cards). */
function towerSil(floors, size) {
  return `<span class="mc-tower sz-${size}" aria-hidden="true"><b></b>${'<i></i>'.repeat(floors)}</span>`;
}
/** Crest, name and the boss track for a tower's screens. */
function towerHead(tid, tag = 'h2') {
  const T = TOWERS[tid];
  const t = towers.towerState(save.profile, tid);
  const n = Math.min(t.done, BOSS_AFTER);
  return `<div class="tower-head">${art(`crest_${T.theme}`, 'crest')}<div class="th-text"><${tag}>${T.name.toUpperCase()}</${tag}>
    <span class="small th-boss">${art('ui_skull', 'mi')}${T.boss}${t.bossBeaten ? ' <span class="t-green">· down</span>' : ''}</span></div></div>
    ${t.bossBeaten ? '' : `<div class="boss-track"><span class="small">Toward the boss <b>${n}/${BOSS_AFTER}</b></span>${floorStrip(n, BOSS_AFTER, { cls: 'boss' })}</div>`}`;
}

function showCityMap(selected = 'uzupis') {
  const sel = DISTRICTS.find((d) => d.id === selected) || DISTRICTS[0];
  const p = save.profile;
  const tid = towerOf(sel.id);
  let body;
  if (tid) {
    const T = TOWERS[tid];
    const t = towers.towerState(p, tid);
    const open = towers.towerOpen(profile.playerLevel(p), tid);
    body = `<div class="nv-panel tower-card theme-${T.theme}${open ? '' : ' locked'}${t.bossBeaten ? ' fallen' : ''}">${towerHead(tid, 'h3')}
      <p class="small">${T.brief}</p>
      <p class="small">Difficulty ${dangerPips(T.difficulty, 5)}</p>
      ${t.bossBeaten ? '<p class="t-green">The tower has fallen. Its Howl line is dark. Missions stay open for loot.</p>' : ''}
      ${open ? `<button class="wide primary" data-action="board">${art('ui_stairs', 'bi')}MISSION BOARD</button>` : `<p class="lock-line">🔒 Locked: opens at <span class="lv-chip">LV ${T.minLevel}</span></p>`}</div>`;
  } else if (sel.missions.length) {
    body = sel.missions.map((id) => `<button class="mission" data-action="job" data-arg="${id}"><b>${MISSIONS[id].name}</b><br><span class="t-dim">${MISSIONS[id].brief}</span></button>`).join('');
  } else {
    body = `<p class="t-dim">${districtState(sel) === 'locked' ? 'Sealed. The hill\'s shield drops when all five towers have fallen.' : 'No jobs here right now.'}</p>`;
  }
  hud.showOverlay(
    `<h2>CITY MAP</h2>
     <canvas class="city-map" aria-label="Map of Vilnius: tap a district"></canvas>
     ${tid ? `<p class="t-dim small map-where">${sel.name}</p>` : `<h3>${sel.name}</h3>`}
     <p class="t-dim small">You go in wearing ${wearingLine()} with ${profile.medkitsToPack(p)} medkit${profile.medkitsToPack(p) === 1 ? '' : 's'}.</p>
     ${body}
     <button class="wide" data-action="back">BACK TO SAFEHOUSE</button>`,
    {
      job: (id) => startFight(null, null, id, { fromHub: true }),
      board: () => showBoard(tid),
      back: () => showHub(),
    });
  const cv = document.querySelector('#overlay-box .city-map');
  if (!cv) return;
  const data = cityData();
  cv.addEventListener('click', (e) => {
    const r = cv.getBoundingClientRect();
    const id = cityMapHit(cv, data, e.clientX - r.left, e.clientY - r.top);
    if (id && id !== selected) showCityMap(id);
  });
  const frame = (t) => { if (!cv.isConnected) return; drawCityMap(cv, data, t); requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- tower runs
// The mission board (owner, 2026-12-04, like Darkest Dungeon): a few generated
// missions per tower; climb floor by floor; retreat at the stairs or finish.

/** 1..8 pips for a mission card: the tower's base difficulty plus the mission size. */
const danger = (m) => Math.min(8, TOWERS[m.tower].difficulty + { small: 0, medium: 1, large: 2, boss: 3 }[m.size]);

function showBoard(tid) {
  const p = save.profile;
  const T = TOWERS[tid];
  const t = towers.towerState(p, tid);
  const cards = towers.missionBoard(p, tid).map((m) => {
    const S = SIZES[m.size];
    return `<div class="nv-panel mission-card size-${m.size}">
      <div class="mc-body">${towerSil(m.floors, m.size)}<div class="mc-info">
      <p class="mc-title"><b class="size-tag">${m.size === 'boss' ? art('ui_skull', 'mi') : ''}${S.label}</b> <b class="mc-name">${m.name}</b></p>
      <p class="small">${m.floors} floors · ${m.size === 'boss' ? `${T.boss} at the top` : `${S.enemies[0]}-${S.enemies[1]} enemies a floor`}</p>
      <p class="small mc-danger">Danger ${dangerPips(danger(m))}</p>
      <p class="t-dim small">Tougher each floor.</p></div></div>
      <p class="small mc-reward">Reward: ${priceText(m.reward)}</p>
      ${m.bossReady ? `<button class="wide primary" data-action="go" data-arg="${m.key}">${art('ui_stairs', 'bi')}GO</button>`
    : '<button class="wide" disabled>COMING SOON</button>'}</div>`;
  }).join('');
  const next = !t.cleared.small ? 'Finish a small mission here to open medium ones.'
    : !t.cleared.medium ? 'Finish a medium mission here to open large ones.' : '';
  hud.showOverlay(
    `${towerHead(tid)}
     <p class="t-dim small">Pick a mission. The board changes after every mission you play. Retreat at the stairs between floors to keep your loot (no reward); go down and the bag is lost.</p>
     ${cards}
     ${next ? `<p class="t-yellow small">${next}</p>` : ''}
     <button class="wide" data-action="back">${art('ui_back', 'bi')}BACK TO MAP</button>`,
    {
      go: (key) => {
        const m = towers.missionBoard(p, tid).find((x) => x.key === key);
        if (m) startRun(m);
      },
      back: () => showCityMap(TOWERS[tid].district),
    }, `tower theme-${T.theme}`);
}

function startRun(m) {
  ui.run = { m, floor: 1 };
  startFight(null, null, null, { fromHub: true, missionDef: towers.floorMission(m, 1) });
}

/** Between floors: go up (heal a bit) or retreat with the loot. */
function showFloorCleared() {
  const r = ui.run;
  const hero = getHero(state);
  const heal = Math.round(hero.maxHp * RUN.healBetweenFloors);
  hud.showOverlay(
    `<h2 class="nv-state" data-text="FLOOR ${r.floor} CLEARED">FLOOR ${r.floor} CLEARED</h2>
     <div class="lift theme-${TOWERS[r.m.tower].theme}">
       <div class="lift-display"><span class="lift-fl">FL<b>${String(r.floor).padStart(2, '0')}</b><small>/${String(r.m.floors).padStart(2, '0')}</small></span><span class="lift-arrow">▲</span></div>
       <div class="lift-info">${art(`crest_${TOWERS[r.m.tower].theme}`, 'mi')}<b>${r.m.name}</b><br><span class="t-dim small">${TOWERS[r.m.tower].name}</span></div>
     </div>
     ${floorStrip(r.floor, r.m.floors, { cls: 'big' })}
     <div class="run-vitals"><span class="xp-lvl">HP</span><span class="hp-bar"><i style="width:${Math.round((hero.hp / hero.maxHp) * 100)}%"></i><i class="heal" style="width:${Math.round((Math.min(heal, hero.maxHp - hero.hp) / hero.maxHp) * 100)}%"></i></span>
       <span class="small">${hero.hp}/${hero.maxHp}</span><span class="small">${art('mat_medkits', 'mi')}${state.medkits}</span></div>
     <h3>Carrying</h3>${hud.bagHtml(state.bag)}
     <button class="wide primary" data-action="up">${art('ui_stairs', 'bi')}GO UP TO FLOOR ${r.floor + 1} (+${heal} HP)</button>
     <button class="wide" data-action="retreat">${art('ui_retreat', 'bi')}RETREAT WITH THE LOOT</button>
     <p class="t-dim small">Retreat: you keep what you carry and the XP, but no completion reward, and it doesn't count toward the boss.</p>`,
    {
      up: () => {
        const carry = { hp: hero.hp + heal, bag: state.bag, medkits: state.medkits, medkitsPacked: state.medkitsPacked, stats: state.stats };
        r.floor++;
        startFight(null, null, null, { fromHub: true, missionDef: towers.floorMission(r.m, r.floor), carry });
      },
      retreat: () => endRun('retreat'),
    }, 'won');
}

/** Ends a tower run: 'done' (top floor), 'retreat' or 'down' (knocked out). */
function endRun(how) {
  const p = save.profile;
  const r = ui.run;
  const xp = state.stats.xp || 0;
  const lvlBefore = profile.playerLevel(p);
  const used = state.medkitsPacked - state.medkits;
  let head, falls = null;
  if (how === 'down') {
    profile.knockedOut(p, state.medkitsPacked, xp);
    towers.endMissionEarly(p);
    head = `<h2 class="nv-state" data-text="FLATLINED">FLATLINED</h2>${runWhere(r)}${floorStrip(r.floor - 1, r.m.floors, { fail: r.floor - 1, cls: 'big' })}
      <p>Floor ${r.floor} of ${r.m.floors}. A trauma crew drags you out of ${TOWERS[r.m.tower].name}.</p>
      <p class="t-red">Everything you were carrying is gone (${state.bag.length} item${state.bag.length === 1 ? '' : 's'}), and the medkits you packed.</p>
      <p>Your ${GEAR[state.gearId].name} came back <b>damaged</b>. Repair it at the bench.</p>`;
  } else {
    profile.bankLoot(p, state.bag, used, xp);
    if (how === 'done') {
      const rw = r.m.reward;
      p.eddies += rw.eddies || 0;
      p.blueprints += rw.blueprints || 0;
      for (const k of ['scrap', 'circuits', 'chips']) p.materials[k] += rw[k] || 0;
      towers.completeMission(p, r.m);
      const t = towers.towerState(p, r.m.tower);
      // First time a tower falls: its boss implant (data/implants.js 'from').
      const trophy = r.m.size === 'boss' ? Object.keys(IMPLANTS).find((k) => IMPLANTS[k].from === r.m.tower && !p.implants.includes(k)) : null;
      if (trophy) p.implants.push(trophy);
      if (r.m.size === 'boss') falls = TOWER_FALLS[TOWERS[r.m.tower].story];
      head = `<h2 class="nv-state" data-text="MISSION COMPLETE">MISSION COMPLETE</h2>${runWhere(r)}${floorStrip(r.m.floors, r.m.floors, { cls: 'big' })}
        <p>${r.m.name}: all ${r.m.floors} floors of ${TOWERS[r.m.tower].name}.</p>
        <h3>Completion reward</h3><p class="reward-line">${priceText(rw)}</p>
        ${r.m.size === 'boss' ? `<p class="t-green">${TOWERS[r.m.tower].boss} is down. The tower falls silent.</p>${trophy ? `<p class="t-yellow">Trophy: <b>${IMPLANTS[trophy].name}</b> implant (${IMPLANTS[trophy].desc}) Install it in the locker.</p>` : ''}`
    : t.done === BOSS_AFTER ? `<p class="t-yellow">${TOWERS[r.m.tower].boss} has noticed you. The boss mission is on the board.</p>` : ''}
        <h3>Loot banked</h3>${hud.bagHtml(state.bag)}`;
    } else {
      towers.endMissionEarly(p);
      head = `<h2 class="nv-state" data-text="RETREATED">RETREATED</h2>${runWhere(r)}${floorStrip(r.floor, r.m.floors, { cls: 'big' })}
        <p>You slip down the service stairs with what you carry. No completion reward this time.</p>
        <h3>Loot banked</h3>${hud.bagHtml(state.bag)}`;
    }
  }
  writeSave(save);
  const gained = xp + (how === 'down' ? 0 : CONFIG.xp.extract);
  const lvlUp = profile.playerLevel(p) > lvlBefore;
  ui.run = null;
  // A tower falling gets its story beat first (data/story.js), then the end screen.
  if (falls) return storyLines(falls).then(() => showRunEnd(head, gained, lvlUp, how));
  showRunEnd(head, gained, lvlUp, how);
}

function showRunEnd(head, gained, lvlUp, how) {
  const p = save.profile;
  hud.showOverlay(head + `<p class="t-yellow">+${gained} XP${lvlUp ? ` · LEVEL UP: you're level ${profile.playerLevel(p)}.` : ''}</p>
    <button class="wide primary" data-action="hub">${art('ui_back', 'bi')}BACK TO THE SAFEHOUSE</button>`,
  { hub: () => showHub() }, how === 'down' ? 'lost' : how === 'retreat' ? 'cleared' : 'won');
}

/** "<crest> The Bastion · Lobby sweep SMALL" over a run's end screen. */
function runWhere(r) {
  const T = TOWERS[r.m.tower];
  return `<p class="run-where">${art(`crest_${T.theme}`, 'mi')}<b>${T.name}</b> · ${r.m.name} <span class="size-tag sz-${r.m.size}">${SIZES[r.m.size].label}</span></p>`;
}

function showHelp(fromTitle, backTo = showTitle) {
  hud.showOverlay(
    `<h2>HOW TO PLAY</h2>
     <ul class="help">
       <li><b>Move:</b> tap a cyan square to see the path, tap again (or press CONFIRM) to go. Outside combat there are no turns and no limit: walk anywhere you've seen. The enemies only take their step after every 5 squares you walk (the number by your feet counts down), so you can stop behind one and strike before it turns. END TURN lets them step without you moving. Once anyone knows you're there (red COMBAT chip) it's turns again, with 5 squares each. Up/down/left/right, split as you like. The number by your feet is what's left. You can only walk where you've already seen. Tap the map while walking to stop; you also stop by yourself if a new enemy comes into view.</li>
       <li><b>Skills:</b> your weapon gives 4 skills and your skeleton 1 more (the common skeleton has its own basic kit of 4). Tap one, then tap a pink enemy, then tap it again or press CONFIRM. Self skills: tap twice. Use as many as your resource allows: melee <b>energy</b> refills every turn, guns get a fresh <b>magazine</b> every turn, the hacking chip has 8 <b>RAM</b> and gets +3 back each turn.</li>
       <li><b>Threat:</b> red lines show which enemies will hit you where you stand (or where you plan to move) and for how much. Icons above enemies show their next move. Tap an enemy to see its plan and how far it can walk.</li>
       <li><b>Enemies:</b> grey ring = basic (fast, weak), purple = epic (slower, hits hard), gold = LEGENDARY (very slow, huge damage, slams the ground: get out of the red squares, hit and run).</li>
       <li><b>Stealth:</b> yellow cones = what unaware enemies see; yellow dots = where a patrolling guard walks next. Walk in and you're spotted. Hitting unaware enemies deals +50%. LOUD skills alert everyone nearby.</li>
       <li><b>Cover:</b> stand beside a barrier or wall to halve gunfire from that side. Walls block line of sight; hacks go through them.</li>
       <li><b>Missions:</b> reach the green <b>EXIT</b> at the far end (an arrow points to it). Grey areas are places you haven't seen yet: you see the layout, not who is there. Enemies out of your sight are hidden, but one about to attack you is always shown.</li>
       <li><b>Loot:</b> crates and fallen enemies leave loot; walk over it to take it (gold edge = legendary, purple = epic). It's only yours once you reach the exit. Die and you lose all of it; your gear is only damaged.</li>
       <li><b>Medkits ✚:</b> make them at the safehouse bench and pack up to 3 per job (free play and the tutorial give you 2). Tap ✚ to heal 15 HP (one per turn, costs no moves). Rarely, one drops as loot.</li>
       <li><b>End turn</b> when done. Enemies then act one by one; a short line at the top says what each one you can see did.</li>
     </ul>
     <p class="t-dim small">Zoom with two fingers or the + / − buttons, drag to look around.</p>
     <button class="wide primary" data-action="back">${fromTitle ? 'BACK' : 'RESUME'}</button>`,
    { back: () => (fromTitle ? backTo() : hud.hideOverlay()) });
}

function showMenu() {
  if (ui.busy) return;
  hud.showOverlay(
    `<h2>PAUSED</h2>
     <button class="wide primary" data-action="resume">RESUME</button>
     ${state && state.loot ? `<button class="wide" data-action="bag">LOOT BAG (${state.bag.length})</button>` : ''}
     ${!inStory() ? `<button class="wide" data-action="restart">RESTART (NEW MAP)</button>
     <button class="wide" data-action="title">CHANGE STYLE (DEV)</button>`
    : state && state.tutorial ? `<button class="wide" data-action="restart">RESTART TUTORIAL</button>
     <button class="wide" data-action="quit">QUIT TO TITLE</button>`
      : `<button class="wide" data-action="abandon">ABANDON JOB</button>`}
     <button class="wide" data-action="speed">ANIMATION: ${speedName()}</button>
     <button class="wide" data-action="help">HOW TO PLAY</button>`,
    {
      resume: () => hud.hideOverlay(),
      speed: () => {
        const list = CONFIG.speeds;
        const i = list.findIndex((s) => s.value === save.settings.speed);
        save.settings.speed = list[(i + 1) % list.length].value;
        renderer.speed = save.settings.speed;
        writeSave(save);
        showMenu();
      },
      restart: () => startFight(state ? state.gearId : save.settings.lastGear, null, state ? state.missionId : null),
      bag: () => hud.showOverlay(`<h2>LOOT BAG</h2><p class="t-dim small">Not yours until you reach the exit. Die and it's gone.</p>${hud.bagHtml(state.bag)}
        <button class="wide primary" data-action="back">BACK</button>`, { back: showMenu }),
      title: showDev,
      quit: showTitle,
      abandon: () => hud.showOverlay(
        `<h2>ABANDON JOB?</h2><p>You slip out the way you came. The loot bag and the medkits you packed stay behind. Your gear is fine, and you keep the XP.</p>
         <button class="wide danger" data-action="yes">ABANDON</button><button class="wide" data-action="no">KEEP GOING</button>`,
        { yes: abandonJob, no: showMenu }),
      help: () => showHelp(false),
    });
}

/** Leaving a hub job early: bag and packed medkits are lost, gear isn't damaged, XP is kept. */
function abandonJob() {
  const p = save.profile;
  if (ui.run) { towers.endMissionEarly(p); ui.run = null; }
  p.medkits = Math.max(0, p.medkits - (state.medkitsPacked || 0));
  profile.addXp(p, state.stats.xp || 0);
  p.missions.failed++;
  writeSave(save);
  showHub('You pulled out. The bag stayed behind.');
}

function speedName() {
  const s = CONFIG.speeds.find((x) => x.value === save.settings.speed);
  return s ? s.name : 'NORMAL';
}

function showEnd() {
  if (ui.run) {
    if (state.phase !== 'won' && state.phase !== 'lost') return; // a stale timer from the floor below
    if (state.phase !== 'won') return endRun('down');
    return ui.run.floor < ui.run.m.floors ? showFloorCleared() : endRun('done');
  }
  const won = state.phase === 'won';
  const mission = !!state.loot;
  if (!won) save.record.losses++;
  else if (mission) save.record.extracted++;
  else save.record.wins++;
  writeSave(save);
  const s = state.stats;
  let head;
  const tutorial = !!state.tutorial;
  const hub = inStory() && (ui.fromHub || (tutorial && won));
  // Hub jobs: unused packed medkits come home (lost on a knock-out). The tutorial's
  // medkits aren't from your stock, so they cost nothing.
  const packed = ui.fromHub ? state.medkitsPacked : 0;
  const lvlBefore = profile.playerLevel(save.profile);
  const xp = state.stats.xp || 0;
  if (hub && won) profile.bankLoot(save.profile, state.bag, ui.fromHub ? packed - state.medkits : 0, xp);
  if (hub && !won) profile.knockedOut(save.profile, packed, xp);
  const gained = hub ? xp + (won ? CONFIG.xp.extract : 0) : 0;
  const lvlUp = hub && profile.playerLevel(save.profile) > lvlBefore;
  const xpHtml = hub ? `<p class="t-yellow">+${gained} XP${lvlUp ? ` · LEVEL UP: you're level ${profile.playerLevel(save.profile)}. Spend talent points at the bed.` : ''}</p>` : '';
  writeSave(save);
  if (won && tutorial) {
    // Lizdeika pays enough for the first weapon, then offers a free skeleton and
    // shows you round the safehouse (owner, 2026-12-04). The flags survive a quit.
    if (hub && !save.progress.tutorialDone) {
      profile.addPay(save.profile, CONFIG.hub.tutorialPay);
      save.progress.pickSkeleton = true;
      save.progress.hubTour = true;
    }
    save.progress.tutorialDone = true;
    writeSave(save);
    const pay = Object.entries(CONFIG.hub.tutorialPay).filter(([, v]) => v)
      .map(([k, v]) => `<span>${art(`mat_${k}`, 'mi')}${v} ${PRICE_LABEL[k]}</span>`).join(' · ');
    head = `<h2 class="nv-state" data-text="EXTRACTED">EXTRACTED</h2>
      <p>${TUTORIAL_DONE_TEXT}</p>
      <h3>Loot brought back</h3>${hud.bagHtml(state.bag)}
      ${hub ? `<h3>Lizdeika's pay</h3><p>${pay}</p>` : ''}`;
  } else if (won && hub) {
    head = `<h2 class="nv-state" data-text="EXTRACTED">EXTRACTED</h2>
      <p>The loading door grinds shut behind you. Rain, sirens, and the weight of what you carried out.</p>
      <h3>Banked at the safehouse</h3>${hud.bagHtml(state.bag)}`;
  } else if (!won && hub) {
    head = `<h2 class="nv-state" data-text="FLATLINED">FLATLINED</h2>
      <p>Your vitals drop to zero. A trauma crew drags you out and you wake up in the safehouse, patched and aching.</p>
      <p class="t-red">Everything you were carrying is gone (${state.bag.length} item${state.bag.length === 1 ? '' : 's'}).</p>
      ${state.medkitsPacked ? `<p class="t-red">The ${state.medkitsPacked} medkit${state.medkitsPacked === 1 ? '' : 's'} you packed are gone too.</p>` : ''}
      <p>Your ${GEAR[state.gearId].name} came back <b>damaged</b> (${Math.round(CONFIG.hub.damagedStrength * 100)}% strength). Repair it at the bench.</p>`;
  } else if (won && mission) {
    head = `<h2 class="nv-state" data-text="EXTRACTED">EXTRACTED</h2>
      <p>The loading door grinds shut behind you. Rain, sirens, and the weight of what you carried out.</p>
      <h3>Loot brought back</h3>${hud.bagHtml(state.bag)}
      <p class="t-dim small">The hub (next milestone) will let you sell it and use it for repairs and upgrades.</p>`;
  } else if (won) {
    head = `<h2 class="nv-state" data-text="STREET CLEARED">STREET CLEARED</h2>
      <p>The last body hits the wet concrete. Sirens somewhere far off. Nobody is coming for them.</p>`;
  } else {
    head = `<h2 class="nv-state" data-text="FLATLINED">FLATLINED</h2>
      <p>Your vitals drop to zero. A trauma team drags you out and you wake up at the hub (in a later build).</p>` +
      (mission ? `<p class="t-red">Everything you were carrying is gone (${state.bag.length} item${state.bag.length === 1 ? '' : 's'}).</p>
      <p>Your gear came back with you, but <b>damaged</b>: it will need repairs at the hub.</p>` : '');
  }
  hud.showOverlay(
    head + xpHtml + `<div class="nv-stats"><span><b>${state.turn}</b>turns</span><span><b>${s.kills}</b>kills</span>` +
      `<span><b>${s.damageDealt}</b>damage</span><span><b>${s.skillsUsed}</b>skills</span></div>
       ${hub ? `<button class="wide primary" data-action="hub">${save.progress.pickSkeleton ? 'TAKE LIZDEIKA\'S SKELETON' : 'BACK TO THE SAFEHOUSE'}</button>`
    : `<button class="wide primary" data-action="again">${tutorial ? 'TRY AGAIN' : mission ? 'NEW MAP, SAME MISSION' : 'FIGHT AGAIN'}</button>
       ${inStory() ? '<button class="wide" data-action="quit">QUIT TO TITLE</button>' : '<button class="wide" data-action="title">CHANGE MISSION OR STYLE (DEV)</button>'}`}`,
    { again: () => startFight(state.gearId, null, state.missionId), title: showDev, quit: showTitle, hub: () => showHub() },
    !won ? 'lost' : mission ? 'won' : 'cleared');
}

boot();
