// Loot piles on the map (enemy drops and stashes) and the bag you carry.
// Walk over a pile to pick it up. The bag is lost if you die before the exit.
import { LOOT, DROPS, ENEMY_LOOT, FLAVOUR_CHANCE } from '../../data/loot.js';

/** Rolls the items for a drop source: an enemy tier or 'stash'. */
export function rollItems(state, source, enemyKind = null) {
  const rule = DROPS[source] || DROPS.basic;
  const rng = state.rng;
  if (rng() >= rule.chance) return [];
  const n = rule.items[0] + Math.floor(rng() * (rule.items[1] - rule.items[0] + 1));
  const items = [];
  for (let i = 0; i < n; i++) {
    const r = rng();
    const o = rule.odds;
    const rarity = r < o.legendary ? 'legendary' : r < o.legendary + o.epic ? 'epic' : 'basic';
    const pool = LOOT[rarity];
    const flavour = rarity === 'basic' && ENEMY_LOOT[enemyKind] && rng() < FLAVOUR_CHANCE;
    const t = flavour ? ENEMY_LOOT[enemyKind] : pool[Math.floor(rng() * pool.length)];
    const amount = t.amount[0] + Math.floor(rng() * (t.amount[1] - t.amount[0] + 1));
    items.push({ name: t.name, kind: t.kind, rarity, amount });
  }
  if (rule.medkit && rng() < rule.medkit) items.push({ name: 'Medkit', kind: 'medkits', rarity: 'epic', amount: 1 });
  return items;
}

/** Puts items on the ground (merging with a pile already there). */
export function addPile(state, x, y, items, stash = false) {
  if (!items.length) return null;
  let p = state.loot.find((q) => q.x === x && q.y === y);
  if (p) { p.items.push(...items); return p; }
  p = { id: state.nextPileId++, x, y, items, stash };
  state.loot.push(p);
  return p;
}

/** An enemy died: maybe it drops something where it fell. */
export function dropLoot(state, enemy, events) {
  if (!state.loot || enemy.reinforcement) return;
  const p = addPile(state, enemy.x, enemy.y, rollItems(state, enemy.tier, enemy.kind));
  if (p) events.push({ t: 'drop', pileId: p.id, x: p.x, y: p.y });
}

/** Picks up any pile on the unit's square into the bag. */
export function pickUpAt(state, unit, events) {
  if (!state.loot) return;
  const i = state.loot.findIndex((p) => p.x === unit.x && p.y === unit.y);
  if (i < 0) return;
  const p = state.loot[i];
  state.loot.splice(i, 1);
  state.bag.push(...p.items);
  events.push({ t: 'pickup', id: unit.id, pileId: p.id, items: p.items });
}

/** Bag totals per kind, e.g. { eddies: 85, scrap: 7 }. */
export function bagTotals(bag) {
  const out = {};
  for (const it of bag) out[it.kind] = (out[it.kind] || 0) + it.amount;
  return out;
}

/** Best rarity in a list of items (for the colour of a pile). */
export function bestRarity(items) {
  if (items.some((i) => i.rarity === 'legendary')) return 'legendary';
  if (items.some((i) => i.rarity === 'epic')) return 'epic';
  return 'basic';
}
