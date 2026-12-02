// The HTML parts of the screen: status bar, skill buttons, info line, overlays.
// HTML (not canvas) because buttons and text are easier to make readable and
// big enough for fingers.
import { GEAR, RESOURCE } from '../../data/gear.js';
import { ASSETS } from '../../data/assets.js';
import { getHero } from '../core/units.js';
import { skillShort, skillMeta } from './text.js';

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
  const inc = $('incoming-val');
  inc.textContent = incoming > 0 ? `⚠ -${incoming} HERE` : 'SAFE HERE';
  inc.classList.toggle('danger', incoming > 0);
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
