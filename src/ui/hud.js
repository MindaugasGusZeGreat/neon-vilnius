// The HTML parts of the screen: status bar, skill buttons, info line, overlays.
// HTML (not canvas) because buttons and text are easier to make readable and
// big enough for fingers.
import { GEAR, RESOURCE } from '../../data/gear.js';
import { ASSETS } from '../../data/assets.js';
import { getHero } from '../core/units.js';
import { skillShort, skillMeta } from './text.js';
import { bagTotals } from '../core/loot.js';
import { MATERIAL_LABEL, RARITY_COLOR } from '../../data/loot.js';

const $ = (id) => document.getElementById(id);

export function renderHud(state, incoming) {
  const hero = getHero(state);
  $('hp-fill').style.width = `${Math.max(0, (hero.hp / hero.maxHp) * 100)}%`;
  $('hp-val').textContent = `${hero.hp}/${hero.maxHp}`;
  $('block-val').textContent = `▣ ${hero.block}`;
  $('block-val').classList.toggle('dim', hero.block === 0);
  // The one resource your gear uses: pips for small pools, a number for RAM.
  const r = RESOURCE[state.resource];
  const res = $('res-val');
  res.className = `chip res-${state.resource}`;
  res.innerHTML = state.resMax <= 6
    ? `${r.short} ${'◆'.repeat(state.res)}${'◇'.repeat(Math.max(0, state.resMax - state.res))}`
    : `${r.short} ${state.res}/${state.resMax}`;
  res.title = r.label;
  $('move-val').textContent = `MOVE ${hero.moveLeft}/${hero.move}`;
  $('turn-val').textContent = `T${state.turn}`;
  // Guns: lit while you haven't moved yet this turn.
  const gun = GEAR[state.gearId].slot === 'gun';
  $('aim-val').classList.toggle('hidden', !(gun && state.phase === 'player' && !hero.movedThisTurn));
  // Mission maps: what you carry (lost if you die) and the alarm countdown.
  const loot = $('loot-val');
  loot.classList.toggle('hidden', !state.loot);
  if (state.loot) loot.textContent = `LOOT ${state.bag.length}`;
  // Red COMBAT chip while anyone knows you're there (short moves); on wave
  // missions it also counts down to the backup.
  const al = $('alarm-val');
  const fighting = state.units.some((u) => u.team === 'enemy' && u.alive && u.aware);
  al.classList.toggle('hidden', !fighting);
  if (fighting) {
    const n = state.alarm.next - state.turn;
    al.textContent = state.waves && state.alarm.on ? (n > 0 ? `COMBAT · backup in ${n}` : 'COMBAT · backup NOW') : 'COMBAT';
  }
  const inc = $('incoming-val');
  inc.textContent = incoming > 0 ? `⚠ -${incoming} HERE` : 'SAFE HERE';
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

/** The 4 skill buttons of the equipped gear. */
export function renderSkills(state, ui, onSkillTap) {
  const bar = $('hand');
  bar.innerHTML = '';
  const gear = GEAR[state.gearId];
  gear.skills.forEach((def, i) => {
    const b = document.createElement('button');
    b.className = `card dir-${gear.slot}` +
      (ui.selectedSkill === i ? ' selected' : '') +
      (def.cost > state.res ? ' unplayable' : '');
    b.innerHTML =
      `<span class="name">${def.name}</span>` +
      `<span class="art"><img src="${ASSETS[def.icon]}" alt=""><span class="cost">${def.cost}</span></span>` +
      `<span class="desc">${skillShort(def)}</span>` +
      `<span class="meta">${skillMeta(def)}</span>`;
    b.addEventListener('click', () => onSkillTap(i));
    bar.appendChild(b);
  });
}

/** The loot you carry, as an HTML list (menu and end screens). */
export function bagHtml(bag) {
  if (!bag.length) return '<p class="t-dim">Nothing yet.</p>';
  const items = bag.map((it) => `<li><span style="color:${RARITY_COLOR[it.rarity]}">${it.name}</span>` +
    ` <span class="t-dim">${it.amount} ${MATERIAL_LABEL[it.kind]}</span></li>`).join('');
  const tot = Object.entries(bagTotals(bag)).map(([k, v]) => `${v} ${MATERIAL_LABEL[k]}`).join(' · ');
  return `<ul class="bag-list">${items}</ul><p><b>Total:</b> ${tot}</p>`;
}

export function setInfo(html) {
  $('info-text').innerHTML = html;
}

/** Shows a full-screen panel. `actions` maps data-action names to handlers. */
export function showOverlay(html, actions = {}) {
  const box = $('overlay-box');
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
  $('overlay').classList.add('hidden');
}
