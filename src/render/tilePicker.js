// Chooses which piece of map art (data/tiles.js) to draw on each square, so
// maps get variety that still makes sense: cobbled courtyards, pavements
// along building walls, shop floors inside shops, concrete in warehouse halls;
// whole stretches of wall in one material with shops, doors and graffiti
// mixed in; and taller buildings at the back where they can't hide anything.
//
// Purely visual: the rules never look at this.
import { ZONES } from '../core/mapgen.js';

const hash = (a, b, c = 0) => ((((a * 73856093) ^ (b * 19349663) ^ (c * 83492791)) >>> 0) % 1000003);

/** Weighted pick from [[name, weight], ...] using a hash value. */
function weighted(list, h) {
  const total = list.reduce((s, [, w]) => s + w, 0);
  let r = (h % 10007) / 10007 * total;
  for (const [name, w] of list) { if ((r -= w) < 0) return name; }
  return list[0][0];
}

const ASPHALT = [['plain', 46], ['plain2', 22], ['crack', 8], ['manhole', 3], ['drain', 5], ['puddle', 7], ['trash', 7], ['paint', 2]];
const CONCRETE = [['plain', 50], ['plain2', 25], ['stain', 9], ['plate', 6], ['grate', 4], ['hazard', 3], ['lane', 3]];

function raw(g, x, y) {
  return x < 0 || y < 0 || x >= g.w || y >= g.h ? 'void' : g.tiles[y * g.w + x];
}
const solid = (t) => t === 'wall' || t === 'void';
const walkable = (t) => t === 'floor' || t === 'cover' || t === 'exit' || t === 'spawn';

function zoneOf(g, x, y) {
  return g.zone ? ZONES[g.zone[y * g.w + x]] || 'street' : 'street';
}

/** Floor image for a walkable square. */
export function pickFloor(g, x, y) {
  const z = zoneOf(g, x, y);
  const h = hash(x, y, 7);
  const block = hash(Math.floor(x / 9), Math.floor(y / 9), 3); // same choice across one room
  if (g.theme === 'warehouse') {
    if (z === 'office') return `t_wh_office_${block % 2}`;
    if (z === 'yard') return `t_st_asphalt_${weighted(ASPHALT, h)}`;
    return `t_wh_concrete_${weighted(CONCRETE, h)}`;
  }
  if (z === 'yard') return `t_st_cobble_${h % 7 === 0 ? 1 : 0}`;
  if (z === 'shop') return `t_st_shop_${block % 2}`;
  // Streets: a pavement strip along the buildings, road in the middle.
  const nearWall = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => solid(raw(g, x + dx, y + dy)));
  if (nearWall) return `t_st_pave_${h % 3}`;
  return `t_st_asphalt_${weighted(ASPHALT, h)}`;
}

/**
 * How much taller than street level this wall may be drawn (0, 1 or 2) without
 * hiding anything: only if no walkable square is behind it on screen.
 */
function tallLevel(g, x, y) {
  const clear = (k) => {
    for (let s = 1; s <= k; s++) {
      for (let a = 0; a <= s; a++) {
        const b = s - a;
        if (Math.abs(a - b) > 1) continue;
        if (walkable(raw(g, x - a, y - b))) return false;
      }
    }
    return true;
  };
  if (!clear(3)) return 0;
  return clear(6) ? 2 : 1;
}

const STREET_MATERIALS = ['brick', 'brick2', 'plaster0', 'plaster1', 'plaster2'];
const WH_MATERIALS = ['corr0', 'corr1', 'panel', 'brick'];

/**
 * Wall image for a building square, plus whether a neon sign may hang on it
 * (not on shops and doors, which have their own lights).
 */
export function pickWall(g, x, y) {
  const faces = solid(raw(g, x, y + 1)) && solid(raw(g, x + 1, y)) ? false : true; // shows a face to the street
  const h = hash(x, y, 11);
  const bh = hash(Math.floor(x / 4), Math.floor(y / 4), 5); // one material per stretch of wall
  let lvl = tallLevel(g, x, y);
  if (lvl === 2 && bh % 3 === 0) lvl = 1; // vary the skyline
  const tag = ['', '_t2', '_t3'][lvl];
  if (g.theme === 'warehouse') {
    let m = WH_MATERIALS[bh % WH_MATERIALS.length];
    if (faces && m !== 'brick' && h % 10 === 0) m = 'shutter';
    return { img: `t_wh_wall_${m}${tag}`, sign: false };
  }
  let m = STREET_MATERIALS[bh % STREET_MATERIALS.length];
  let feature = false;
  if (faces) {
    const r = h % 100;
    const nearShop = [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dy]) => {
      const xx = x + dx, yy = y + dy;
      return walkable(raw(g, xx, yy)) && zoneOf(g, xx, yy) === 'shop';
    });
    if (nearShop ? r < 30 : r < 16) { m = `shop${(bh + (h >> 3)) % 3}`; feature = true; }
    else if (r < 24) { m = 'door'; feature = true; }
    else if (r < 32 && m.startsWith('brick')) { m = m === 'brick' ? 'graffiti2' : 'graffiti'; feature = true; }
    else if (r < 39) { m = 'vents'; feature = true; }
  }
  return { img: `t_st_wall_${m}${tag}`, sign: faces && !feature };
}

const FALLBACK_COVER = ['crates0', 'crates1', 'barricade_x', 'bin', 'barrels0', 'cover_generic'];

/** Image for a cover square (or a pillar), from what the map generator placed there. */
export function pickCover(g, x, y) {
  const d = g.decor ? g.decor[y * g.w + x] : null;
  if (!d) return `t_${FALLBACK_COVER[hash(x, y, 13) % FALLBACK_COVER.length]}`;
  const ax = d.h ? 'x' : 'y';
  switch (d.n) {
    case 'car': return `t_car${d.v % 4}_${ax}${d.i === 0 ? 0 : 1}`;
    case 'barricade': case 'stall': case 'counter': case 'shelf': case 'desk':
      return `t_${d.n}_${ax}`;
    case 'crates': return `t_crates${g.theme === 'warehouse' ? 2 + (d.v % 2) : d.v % 2}`;
    case 'barrels': return `t_barrels${d.v % 4}`;
    case 'vending': return `t_vending${d.v % 3}`;
    // The truck is one 3x2 vehicle (3 along x, 2 along y) cut into six squares.
    case 'truck': return `t_truck_${d.i % 3}${Math.floor(d.i / 3)}`;
    case 'bin': case 'planter': case 'rack': case 'cabinet': case 'server': case 'pallets': case 'pillar':
      return `t_${d.n}`;
    default: return 't_cover_generic';
  }
}
