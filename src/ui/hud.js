// The HTML parts of the screen: status bar, skill buttons, info line, overlays.
// HTML (not canvas) because buttons and text are easier to make readable and
// big enough for fingers.
import { GEAR, RESOURCE } from '../../data/gear.js';
import { ASSETS } from '../../data/assets.js';
import { getHero } from '../core/units.js';
import { quietStepsLeft, combatMove } from '../core/combat.js';
import { skillShort } from './text.js';
import { skillIcon } from '../../data/skill_icons.js';
import { bagTotals } from '../core/loot.js';
import { MATERIAL_LABEL, RARITY_COLOR } from '../../data/loot.js';

const $ = (id) => document.getElementById(id);
/** A small pixel icon at the start of a status chip. */
const chipIcon = (name) => (ASSETS[name] ? `<img class="ci" src="${ASSETS[name]}" alt="">` : '');

export function renderHud(state, incoming, shown = null) {
  // While an action plays out, show the HP the animation has reached (the rules
  // already know the result), so the bar drops when the hit lands (owner, 2026-12-03).
  const real = getHero(state);
  const hero = shown ? { ...real, hp: shown.hp, block: shown.block } : real;
  $('hp-fill').style.width = `${Math.max(0, (hero.hp / hero.maxHp) * 100)}%`;
  // Segmented bar (audit #13): one tick every 5 HP; block shows as a cyan
  // shield sitting on the end of the HP it protects.
  const bar = $('hp-fill').parentElement;
  bar.style.setProperty('--seg', `${(5 / hero.maxHp) * 100}%`);
  const blk = Math.min(hero.block, Math.max(0, hero.hp));
  $('hp-block').style.left = `${((hero.hp - blk) / hero.maxHp) * 100}%`;
  $('hp-block').style.width = `${(blk / hero.maxHp) * 100}%`;
  $('hp-val').textContent = `${hero.hp}/${hero.maxHp}`;
  $('block-val').innerHTML = `${chipIcon('icon_shield')}${hero.block}`;
  $('block-val').classList.toggle('dim', hero.block === 0);
  // The one resource your gear uses: pips for small pools, a number for RAM.
  const r = RESOURCE[state.resource];
  const res = $('res-val');
  res.className = `chip res-${state.resource}`;
  res.innerHTML = chipIcon(r.icon) + (state.resMax <= 6
    ? `${'◆'.repeat(state.res)}${'◇'.repeat(Math.max(0, state.resMax - state.res))}`
    : `${state.res}/${state.resMax}`);
  res.title = r.label;
  // Outside combat there are no turns and no move limit; the chip counts the
  // squares left before the enemies take their step (owner, 2026-12-04).
  const exploring = !state.units.some((u) => u.team === 'enemy' && u.alive && u.aware);
  const quiet = exploring ? quietStepsLeft(state) : null;
  $('move-val').innerHTML = `${chipIcon('icon_move')}${quiet != null ? `${quiet}/${combatMove(state)}` : `${hero.moveLeft}/${hero.move}`}`;
  $('turn-val').textContent = exploring ? '' : `T${state.combatTurn || 1}`;
  $('turn-val').classList.toggle('hidden', exploring);
  // Guns: lit while you haven't moved yet this turn.
  const gun = state.gear.slot === 'gun';
  $('aim-val').classList.toggle('hidden', !(gun && state.phase === 'player' && !hero.movedThisTurn));
  // Mission maps: what you carry (lost if you die) and the alarm countdown.
  const loot = $('loot-val');
  loot.classList.toggle('hidden', !state.loot);
  if (state.loot) loot.innerHTML = `${chipIcon('icon_buff')}LOOT ${state.bag.length}`;
  // Red COMBAT chip while anyone knows you're there (short moves); on wave
  // missions it also counts down to the backup.
  const al = $('alarm-val');
  const fighting = state.units.some((u) => u.team === 'enemy' && u.alive && u.aware);
  al.classList.toggle('hidden', !fighting);
  if (fighting) {
    const n = state.alarm.next - state.turn;
    al.innerHTML = chipIcon('icon_alert') + (state.waves && state.alarm.on ? (n > 0 ? `COMBAT · backup in ${n}` : 'COMBAT · backup NOW') : 'COMBAT');
  }
  const inc = $('incoming-val');
  inc.innerHTML = incoming > 0 ? `${chipIcon('icon_alert')}-${incoming} HERE` : 'SAFE HERE';
  inc.classList.toggle('danger', incoming > 0);
}

/** Short lines about what visible enemies just did; each fades after a few seconds. */
export function renderFeed(items) {
  const el = $('feed');
  const now = performance.now();
  el.innerHTML = items.filter((it) => now - it.t < 6000)
    .map((it) => `<div class="${now - it.t > 4500 ? 'old' : ''}"><b>${it.name}:</b> ${it.parts.join(', ')}</div>`).join('');
  clearTimeout(renderFeed.timer);
  if (el.innerHTML) renderFeed.timer = setTimeout(() => renderFeed(items), 500);
}

/** The skill buttons: the weapon's 4 (or the kit's) + the skeleton skill. */
export function renderSkills(state, ui, onSkillTap) {
  const bar = $('hand');
  bar.innerHTML = '';
  const gear = state.gear;
  gear.skills.forEach((def, i) => {
    const b = document.createElement('button');
    b.className = `nv-card dir-${def.fromSkeleton ? 'skel' : gear.slot}` +
      (ui.selectedSkill === i ? ' selected' : '') +
      (def.cost > state.res ? ' unplayable' : '');
    // Card layout (art director, audit #9): type banner, cost gem, big icon
    // on a gear-coloured art panel, name, effect, range and noise tag.
    const range = def.target === 'self' ? 'self' : `R${def.range}`;
    const noise = def.type === 'hack' ? '<i class="nv-tag quiet">hack</i>'
      : def.noise === 'loud' ? '<i class="nv-tag loud">LOUD</i>' : '<i class="nv-tag quiet">quiet</i>';
    b.innerHTML =
      `<span class="nv-banner">${def.type.toUpperCase()}</span>` +
      `<span class="nv-gem">${def.cost}</span>` +
      `<span class="nv-art"><img src="${ASSETS[skillIcon(def.fromSkeleton ? state.gear.skeleton : state.gearId, def)]}" alt=""></span>` +
      `<span class="name">${def.name}</span>` +
      `<span class="desc">${skillShort(def)}</span>` +
      `<span class="meta">${range} ${noise}</span>`;
    b.addEventListener('click', () => onSkillTap(i));
    bar.appendChild(b);
  });
}

/** The loot you carry, as an HTML list (menu and end screens). */
export function bagHtml(bag) {
  if (!bag.length) return '<p class="t-dim">Nothing yet.</p>';
  // Each item in a rarity-coloured slot with its material icon (audit #10).
  const items = bag.map((it) => `<li class="nv-item rar-${it.rarity}" style="--c:${RARITY_COLOR[it.rarity]}">` +
    `<span class="nv-slot">${ASSETS[`mat_${it.kind}`] ? `<img src="${ASSETS[`mat_${it.kind}`]}" alt="">` : ''}</span>` +
    `<span class="nm">${it.name}</span> <span class="t-dim">${it.amount} ${MATERIAL_LABEL[it.kind]}</span></li>`).join('');
  const tot = Object.entries(bagTotals(bag)).map(([k, v]) => `${v} ${MATERIAL_LABEL[k]}`).join(' · ');
  return `<ul class="bag-list">${items}</ul><p><b>Total:</b> ${tot}</p>`;
}

export function setInfo(html) {
  $('info-text').innerHTML = html;
}

/**
 * Shows a full-screen panel. `actions` maps data-action names to handlers.
 * `tone` colours the frame: 'won' (green), 'lost' (red), 'cleared' (cyan),
 * or nothing for the default cyan panel.
 */
let callTimer = 0; // typewriter of the open comms call, if any

export function showOverlay(html, actions = {}, tone = '') {
  clearInterval(callTimer);
  const box = $('overlay-box');
  box.className = `nv-panel${tone ? ` tone-${tone}` : ''}`;
  box.innerHTML = html;
  box.scrollTop = 0;
  for (const el of box.querySelectorAll('[data-action]')) {
    el.addEventListener('click', () => {
      const fn = actions[el.dataset.action];
      if (fn) fn(el.dataset.arg);
    });
  }
  $('overlay').classList.remove('hidden');
}

export function hideOverlay() {
  clearInterval(callTimer);
  $('overlay').classList.add('hidden');
}

/**
 * A comms call: portrait, caller name, and the line typed out like a live
 * transmission. Tap the text to show it all at once; the button closes the
 * call straight away, even mid-sentence (one tap, never a wait).
 * The text is plain text (set with textContent, never parsed as HTML).
 */
export function showCall({ name, sub = '', portrait = null, text, button = 'GOT IT', header = 'SECURE CALL', enc = 'ENCRYPTED · OFF THE HOWL', hostile = false }, onClose) {
  const face = portrait && ASSETS[portrait] ? `<img src="${ASSETS[portrait]}" alt="">` : '';
  showOverlay(
    `<h2><span class="call-dot"></span>${header}<span class="call-enc">${enc}</span></h2>
     <div class="nv-call${hostile ? ' hostile' : ''}"><div class="call-face">${face}</div>
       <div class="call-body"><b class="call-name"></b><span class="call-sub"></span>
       <p class="call-text"><span class="tw-on"></span><span class="tw-off"></span></p></div></div>
     <button class="wide primary" data-action="ok">${button}</button>`,
    { ok: onClose }, 'call');
  const box = $('overlay-box');
  box.querySelector('.call-name').textContent = name;
  box.querySelector('.call-sub').textContent = sub;
  const on = box.querySelector('.tw-on'), off = box.querySelector('.tw-off');
  const chars = [...text];
  // The rest of the line is laid out but invisible, so the panel never jumps.
  let n = 0;
  const show = () => { on.textContent = chars.slice(0, n).join(''); off.textContent = chars.slice(n).join(''); };
  const finish = () => { clearInterval(callTimer); n = chars.length; show(); box.classList.add('call-done'); };
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return; }
  show();
  callTimer = setInterval(() => { n = Math.min(chars.length, n + 2); show(); if (n >= chars.length) finish(); }, 22);
  box.querySelector('.call-text').addEventListener('click', finish);
}
