// The HTML parts of the screen: status bar, hand of cards, info line, overlays.
// HTML (not canvas) because buttons and text are easier to make readable and
// big enough for fingers.
import { CARDS } from '../../data/cards.js';
import { ASSETS } from '../../data/assets.js';
import { getHero } from '../core/units.js';
import { cardShort, cardMeta } from './text.js';

const $ = (id) => document.getElementById(id);

export function renderHud(state, incoming) {
  const hero = getHero(state);
  $('hp-fill').style.width = `${Math.max(0, (hero.hp / hero.maxHp) * 100)}%`;
  $('hp-val').textContent = `${hero.hp}/${hero.maxHp}`;
  $('block-val').textContent = `▣ ${hero.block}`;
  $('block-val').classList.toggle('dim', hero.block === 0);
  $('energy-val').innerHTML = `⚡ ${'◆'.repeat(state.energy)}${'◇'.repeat(Math.max(0, state.maxEnergy - state.energy))}`;
  $('move-val').textContent = `MOVE ${hero.moveLeft}/${hero.move}`;
  $('turn-val').textContent = `T${state.turn}`;
  $('pile-val').textContent = `DECK ${state.deck.draw.length}/${state.deck.discard.length}`;
  $('pile-val').title = 'Cards left to draw / cards used';
  const inc = $('incoming-val');
  inc.textContent = incoming > 0 ? `⚠ -${incoming} HERE` : 'SAFE HERE';
  inc.classList.toggle('danger', incoming > 0);
}

export function renderHand(state, ui, onCardTap) {
  const hand = $('hand');
  hand.innerHTML = '';
  for (const c of state.deck.hand) {
    const def = CARDS[c.id];
    const b = document.createElement('button');
    b.className = `card dir-${def.dir}` +
      (ui.selectedCard === c.uid ? ' selected' : '') +
      (def.cost > state.energy ? ' unplayable' : '');
    // Cost sits beside the picture, so the name keeps the full width.
    b.innerHTML =
      `<span class="name">${def.name}</span>` +
      `<span class="art"><img src="${ASSETS[def.icon]}" alt=""><span class="cost">${def.cost}</span></span>` +
      `<span class="desc">${cardShort(def)}</span>` +
      `<span class="meta">${cardMeta(def)}</span>`;
    b.addEventListener('click', () => onCardTap(c.uid));
    hand.appendChild(b);
  }
  if (!state.deck.hand.length) hand.innerHTML = '<div class="empty-hand">No cards left this turn.</div>';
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
