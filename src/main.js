// Entry point: loads art, wires the screen to the combat rules, and turns
// taps into game actions. This is the only file that knows about both the
// rules (src/core) and the presentation (src/render, src/ui).
import { ASSETS } from '../data/assets.js';
import { CONFIG } from '../data/config.js';
import { CARDS } from '../data/cards.js';
import { LOADOUTS } from '../data/decks.js';
import {
  createCombat, playerMove, playCard, endTurn, canPlayCard, validTargets, heroReach,
  previewAttack, cardInHand,
} from './core/combat.js';
import { dangerMap, enemyReach, threatsAt } from './core/enemyAI.js';
import { spottersOf } from './core/stealth.js';
import { getHero, unitAt } from './core/units.js';
import { pathTo, key, gridDist, hasLOS, tileAt } from './core/grid.js';
import { loadAssets } from './render/assets.js';
import { BoardRenderer } from './render/boardRenderer.js';
import { attachBoardInput } from './ui/input.js';
import * as hud from './ui/hud.js';
import { cardLong, cardMetaLong, enemyInfo, DIR_NAME } from './ui/text.js';
import { loadSave, writeSave } from './save.js';

const $ = (id) => document.getElementById(id);
const save = loadSave();
let state = null;
let renderer = null;
const ui = {
  selectedCard: null, // uid of the selected card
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
  // Test hook: lets automated checks drive the game. Harmless for players.
  window.__game = { get state() { return state; }, ui, get renderer() { return renderer; }, startFight, onTileTap, onCardTap, onEndTurn };
  showTitle();
}

function startFight(loadoutId) {
  save.settings.lastLoadout = loadoutId;
  writeSave(save);
  state = createCombat({ mapId: 'underpass', loadoutId, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0 });
  clearSelection();
  hud.hideOverlay();
  renderer.setState(state);
  refresh();
  hud.setInfo(`${state.mapName}. Clear every hostile. <b>Tap a square</b> to plan a move, or <b>pick a card</b>. Yellow cones = what unaware enemies see.`);
}

function clearSelection() {
  ui.selectedCard = null;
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
  ui.reach = myTurn && ui.selectedCard == null && hero.moveLeft > 0 ? heroReach(state) : null;
  ui.danger = dangerMap(state);

  const ov = {
    moveTiles: null, path: null, targets: null, rangeTiles: null,
    pendingTarget: ui.pendingTarget, inspectId: ui.inspectId,
  };
  if (ui.inspectId != null) {
    const e = state.units.find((u) => u.id === ui.inspectId);
    if (e && e.alive) ov.enemyReach = [...enemyReach(state, e).keys()];
  }
  ov.heroMoveLeft = myTurn ? hero.moveLeft : null;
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
  if (myTurn && ui.selectedCard != null) {
    const def = CARDS[cardInHand(state, ui.selectedCard).id];
    if (def.target === 'enemy') {
      ov.targets = validTargets(state, ui.selectedCard);
      ov.rangeTiles = rangeTiles(hero, def);
    }
  }
  renderer.overlay = ov;

  hud.renderHud(state, ui.danger[key(g, hero.x, hero.y)]);
  hud.renderHand(state, ui, onCardTap);
  $('btn-end').disabled = !myTurn;
  $('btn-threat').textContent = save.settings.showDanger ? 'THREAT ON' : 'THREAT OFF';
  $('btn-threat').classList.toggle('off', !save.settings.showDanger);
  const conf = $('btn-confirm');
  const label = !myTurn ? null : ui.pendingTarget != null ? 'CONFIRM ATTACK' : ui.pendingMove ? 'CONFIRM MOVE' : null;
  conf.classList.toggle('hidden', !label);
  if (label) conf.textContent = label;
}

function onConfirm() {
  if (!state || ui.busy || state.phase !== 'player') return;
  if (ui.pendingTarget != null && ui.selectedCard != null) doPlay(ui.selectedCard, ui.pendingTarget);
  else if (ui.pendingMove) doMove(ui.pendingMove.x, ui.pendingMove.y);
}

/** Squares a card can reach from the hero (respecting line of sight if needed). */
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

function defaultInfo() {
  const hero = getHero(state);
  return `Turn ${state.turn}. ${state.energy} energy, ${hero.moveLeft} move left. Tap a square to move, pick a card, or tap an enemy to see its plan.`;
}

// ---------------------------------------------------------------- input

function onTileTap(tx, ty) {
  if (!state || ui.busy || state.phase !== 'player') return;
  const g = state.grid;
  const hero = getHero(state);
  if (tx < 0 || ty < 0 || tx >= g.w || ty >= g.h) return;
  const unit = unitAt(state, tx, ty);

  if (ui.selectedCard != null) {
    const def = CARDS[cardInHand(state, ui.selectedCard).id];
    if (def.target === 'enemy' && unit && unit.team === 'enemy') {
      const chk = canPlayCard(state, ui.selectedCard, unit.id);
      if (!chk.ok) {
        ui.pendingTarget = null;
        hud.setInfo(`<b>${def.name}</b> can't hit the ${unit.name}: ${chk.reason.toLowerCase()}.`);
        refresh();
        return;
      }
      if (ui.pendingTarget === unit.id) { doPlay(ui.selectedCard, unit.id); return; }
      ui.pendingTarget = unit.id;
      hud.setInfo(`<b>${def.name}</b> → ${unit.name}: ${previewText(ui.selectedCard, unit)} <b>Tap it again or press CONFIRM.</b>`);
      refresh();
      return;
    }
    if (def.target === 'self' && unit === hero) { tryPlaySelf(ui.selectedCard); return; }
    clearSelection(); // tapped elsewhere: drop the card, treat it as a normal tap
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

function previewText(uid, enemy) {
  const def = CARDS[cardInHand(state, uid).id];
  const p = previewAttack(state, uid, enemy.id);
  const bits = [];
  if (p && p.total > 0) bits.push(`${p.hits > 1 ? `${p.perHit}×${p.hits} = ` : ''}${p.total} damage`);
  if (p && p.unaware) bits.push('<span class="t-yellow">unaware +50%</span>');
  if (p && p.covered) bits.push('<span class="t-dim">in cover −50%</span>');
  if (p && p.block) bits.push(`${p.block} block absorbs first`);
  const st = def.effects.filter((e) => e.op === 'status').map((e) => `${e.status} ${e.amount}`);
  if (st.length) bits.push(st.join(', '));
  if (def.noise === 'loud') bits.push('<span class="t-red">LOUD</span>');
  return bits.join(' · ') + '.';
}

function onCardTap(uid) {
  if (!state || ui.busy || state.phase !== 'player') return;
  const def = CARDS[cardInHand(state, uid).id];
  if (ui.selectedCard === uid) {
    if (def.target === 'self') { tryPlaySelf(uid); return; }
    clearSelection();
    hud.setInfo(defaultInfo());
    refresh();
    return;
  }
  clearSelection();
  ui.selectedCard = uid;
  const targets = validTargets(state, uid);
  const how = def.target === 'self'
    ? '<b>Tap the card again to use it.</b>'
    : targets.length ? '<b>Tap a highlighted enemy.</b>' : '<span class="t-yellow">No enemy in range or sight: move first.</span>';
  const poor = def.cost > state.energy ? ' <span class="t-red">Not enough energy.</span>' : '';
  hud.setInfo(`<b>${def.name}</b> · ${def.cost}⚡ · ${DIR_NAME[def.dir]} ${def.type}<br>${cardLong(def)} <span class="t-dim">${cardMetaLong(def)}.</span><br>${how}${poor}`);
  refresh();
}

function tryPlaySelf(uid) {
  const chk = canPlayCard(state, uid, null);
  if (!chk.ok) { hud.setInfo(`${chk.reason}.`); return; }
  doPlay(uid, null);
}

// ---------------------------------------------------------------- actions

function doMove(x, y) {
  const events = playerMove(state, x, y);
  clearSelection();
  run(events);
}

function doPlay(uid, targetId) {
  const r = playCard(state, uid, targetId);
  if (!r.ok) { hud.setInfo(`${r.reason}.`); return; }
  clearSelection();
  run(r.events);
}

function onEndTurn() {
  if (!state || ui.busy || state.phase !== 'player') return;
  clearSelection();
  run(endTurn(state));
}

/** Plays back the events of an action, then hands control back to the player. */
async function run(events) {
  ui.busy = true;
  refresh();
  await renderer.play(events);
  renderer.sync();
  ui.busy = false;
  refresh();
  if (state.phase === 'won' || state.phase === 'lost') { setTimeout(showEnd, 500); return; }
  const spotted = events.some((e) => e.t === 'spotted');
  hud.setInfo(spotted
    ? '<span class="t-yellow">You were spotted.</span> Alerted enemies will attack on their turn: check the red lines. ' + defaultInfo()
    : defaultInfo());
}

// ---------------------------------------------------------------- screens

function showTitle() {
  const rec = save.record;
  const builds = Object.entries(LOADOUTS).map(([id, l]) =>
    `<button class="loadout dir-${id === 'mixed' ? 'neutral' : id}" data-action="start" data-arg="${id}">` +
    `<b>${l.name}</b>${id === save.settings.lastLoadout ? ' <span class="t-dim">(last used)</span>' : ''}<br><span class="t-dim">${l.desc}</span></button>`).join('');
  hud.showOverlay(
    `<h1 class="title">NEON VILNIUS</h1>
     <p class="sub">COMBAT PROTOTYPE · M1</p>
     <p class="flavor">The rain hasn't stopped in years. A gang holds the Žirmūnai underpass. Clear it.</p>
     <h3>Choose a build</h3>${builds}
     <button class="wide" data-action="help">HOW TO PLAY</button>
     <p class="t-dim small">Record: ${rec.wins} cleared · ${rec.losses} flatlined</p>`,
    { start: startFight, help: () => showHelp(true) });
}

function showHelp(fromTitle) {
  hud.showOverlay(
    `<h2>HOW TO PLAY</h2>
     <ul class="help">
       <li><b>Move:</b> tap a cyan square to see the path, tap again (or press CONFIRM) to go. 4 squares per turn, up/down/left/right, split as you like. The number by your feet is what's left.</li>
       <li><b>Cards:</b> tap a card, then tap a pink enemy, then tap it again or press CONFIRM. Self cards: tap the card twice. 3 energy per turn.</li>
       <li><b>Threat:</b> red lines show which enemies will hit you where you stand (or where you plan to move) and for how much. Icons above enemies show their next move. Tap an enemy to see its plan and how far it can walk.</li>
       <li><b>Stealth:</b> yellow cones = what unaware enemies see; yellow dots = where a patrolling guard walks next. Walk in and you're spotted. Hitting unaware enemies deals +50%. LOUD cards alert everyone nearby.</li>
       <li><b>Cover:</b> stand beside a barrier or wall to halve gunfire from that side. Walls block line of sight; hacks go through them.</li>
       <li><b>End turn</b> when done. Unused cards are discarded; you draw 5 new ones.</li>
     </ul>
     <p class="t-dim small">Zoom with two fingers or the + / − buttons, drag to look around.</p>
     <button class="wide primary" data-action="back">${fromTitle ? 'BACK' : 'RESUME'}</button>`,
    { back: () => (fromTitle ? showTitle() : hud.hideOverlay()) });
}

function showMenu() {
  if (ui.busy) return;
  hud.showOverlay(
    `<h2>PAUSED</h2>
     <button class="wide primary" data-action="resume">RESUME</button>
     <button class="wide" data-action="restart">RESTART FIGHT</button>
     <button class="wide" data-action="title">CHANGE BUILD</button>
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
      restart: () => startFight(state ? state.loadoutId : save.settings.lastLoadout),
      title: showTitle,
      help: () => showHelp(false),
    });
}

function speedName() {
  const s = CONFIG.speeds.find((x) => x.value === save.settings.speed);
  return s ? s.name : 'NORMAL';
}

function showEnd() {
  const won = state.phase === 'won';
  if (won) save.record.wins++; else save.record.losses++;
  writeSave(save);
  const s = state.stats;
  hud.showOverlay(
    won
      ? `<h2 class="t-cyan">UNDERPASS CLEARED</h2>
         <p>The last body hits the wet concrete. Sirens somewhere far off. Nobody is coming for them.</p>`
      : `<h2 class="t-red">FLATLINED</h2>
         <p>Your vitals drop to zero. A trauma-response drone tags your body for extraction. You'll wake up at the hub (in a later build).</p>`
    + `<p class="t-dim">Turns: ${state.turn} · Kills: ${s.kills} · Damage dealt: ${s.damageDealt} · Cards played: ${s.cardsPlayed}</p>
       <button class="wide primary" data-action="again">FIGHT AGAIN</button>
       <button class="wide" data-action="title">CHANGE BUILD</button>`,
    { again: () => startFight(state.loadoutId), title: showTitle });
}

boot();
