// The square grid: tiles, distances, line of sight, cover and pathfinding.
// Pure logic, no drawing, so it can be reused by any renderer or engine.
import { CONFIG } from '../../data/config.js';
import { ZONES } from './mapgen.js';

export const FACING = {
  N: { x: 0, y: -1 }, NE: { x: 1, y: -1 }, E: { x: 1, y: 0 }, SE: { x: 1, y: 1 },
  S: { x: 0, y: 1 }, SW: { x: -1, y: 1 }, W: { x: -1, y: 0 }, NW: { x: -1, y: -1 },
};
export const DIRS8 = Object.values(FACING).map((f) => [f.x, f.y]);
export const DIRS4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
// Into the Breach style: no diagonal steps, so every square of movement is visible and countable.
const STEP_DIRS = CONFIG.grid.diagonalMoves ? DIRS8 : DIRS4;

/** Turns a map definition from data/maps.js into a grid. */
export function buildGrid(mapDef) {
  const rows = mapDef.rows;
  const h = rows.length;
  const w = rows[0].length;
  const tiles = new Array(w * h);
  let playerStart = null;
  let spawnPoint = null;
  let exit = null;
  const stashes = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x] || '#';
      tiles[y * w + x] = mapDef.legend[ch] || 'floor';
      if (ch === 'P') playerStart = { x, y };
      if (ch === 'R') spawnPoint = { x, y };
      if (ch === 'E') exit = { x, y };
      if (ch === 'L') stashes.push({ x, y });
    }
  }
  const grid = { w, h, tiles };
  if (mapDef.art) addArtNotes(grid, mapDef.art);
  return { grid, playerStart, spawnPoint, exit, stashes };
}

/**
 * Optional art notes on a handcrafted map (see the tutorial in data/maps.js),
 * in the same shape the map generator leaves them, so the renderer can draw a
 * cobbled yard and real crates instead of fallbacks. Purely visual: nothing
 * in the rules reads grid.zone or grid.decor.
 */
function addArtNotes(grid, art) {
  const { w, h } = grid;
  if (art.zones) {
    grid.zone = new Array(w * h).fill(0); // 0 = street
    for (const [name, x0, y0, zw, zh] of art.zones) {
      const z = Math.max(0, ZONES.indexOf(name));
      for (let y = y0; y < Math.min(h, y0 + zh); y++) for (let x = x0; x < Math.min(w, x0 + zw); x++) grid.zone[y * w + x] = z;
    }
  }
  grid.decor = {};
  for (const [at, n] of Object.entries(art.decor || {})) {
    const [x, y] = at.split(',').map(Number);
    grid.decor[y * w + x] = { n, i: 0, len: 1, h: true, v: (x * 7 + y * 3) % 4 };
  }
}

export const key = (g, x, y) => y * g.w + x;

/**
 * Outside the map counts as wall, so edge checks never need special cases.
 * Solid city blocks on generated maps ('void') also count as wall for the
 * rules; only the renderer tells them apart (it doesn't draw them).
 */
export function tileAt(g, x, y) {
  if (x < 0 || y < 0 || x >= g.w || y >= g.h) return 'wall';
  const t = g.tiles[y * g.w + x];
  return t === 'void' ? 'wall' : t;
}

/** Ground units walk on street (and the exit and reinforcement doors); flying units can also cross low cover. */
export function isWalkable(g, x, y, flying = false) {
  const t = tileAt(g, x, y);
  return t === 'floor' || t === 'spawn' || t === 'exit' || (flying && t === 'cover');
}

/** Grid distance where diagonals count as 1 (used for movement and range). */
export function chebyshev(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

/**
 * The distance used for movement and card/attack range. Without diagonal moves
 * it's "steps along the grid" (Manhattan), matching how far you can walk.
 */
export function gridDist(a, b) {
  return CONFIG.grid.diagonalMoves ? chebyshev(a, b) : Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function euclid(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Walls block sight; cover and units do not. We sample points along the line
 * between square centres, which is simple and good enough for small grids.
 */
export function hasLOS(g, a, b) {
  const ax = a.x + 0.5, ay = a.y + 0.5, bx = b.x + 0.5, by = b.y + 0.5;
  const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 4);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = Math.floor(ax + (bx - ax) * t);
    const y = Math.floor(ay + (by - ay) * t);
    if ((x === a.x && y === a.y) || (x === b.x && y === b.y)) continue;
    if (tileAt(g, x, y) === 'wall') return false;
  }
  return true;
}

/**
 * Is the defender protected by cover against an attack from `attacker`?
 * Cover counts if a cover or wall square touches the defender on the side the
 * attack comes from. Point-blank (adjacent) attacks ignore cover.
 */
export function isCoveredFrom(g, def, att) {
  const dx = att.x - def.x;
  const dy = att.y - def.y;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (Math.max(ax, ay) <= 1) return false;
  const checks = [];
  if (ax > 0 && ax >= ay * 0.5) checks.push([def.x + Math.sign(dx), def.y]);
  if (ay > 0 && ay >= ax * 0.5) checks.push([def.x, def.y + Math.sign(dy)]);
  return checks.some(([x, y]) => {
    const t = tileAt(g, x, y);
    return t === 'cover' || t === 'wall';
  });
}

/** One step from (fx,fy) by (dx,dy). Diagonals can't squeeze past wall corners. */
function canStep(g, fx, fy, dx, dy, flying) {
  if (!isWalkable(g, fx + dx, fy + dy, flying)) return false;
  if (dx && dy) {
    if (tileAt(g, fx + dx, fy) === 'wall' || tileAt(g, fx, fy + dy) === 'wall') return false;
  }
  return true;
}

/**
 * All squares reachable within maxSteps (every step costs 1, diagonals too).
 * Returns a Map of key -> {x, y, cost, prev}. Map order is nearest-first.
 * `blocked` is a Set of keys occupied by other units.
 */
export function findReachable(g, start, maxSteps, { flying = false, blocked = new Set() } = {}) {
  const res = new Map();
  const k0 = key(g, start.x, start.y);
  res.set(k0, { x: start.x, y: start.y, cost: 0, prev: -1 });
  let frontier = [k0];
  for (let step = 1; step <= maxSteps && frontier.length; step++) {
    const next = [];
    for (const k of frontier) {
      const n = res.get(k);
      for (const [dx, dy] of STEP_DIRS) {
        if (!canStep(g, n.x, n.y, dx, dy, flying)) continue;
        const nk = key(g, n.x + dx, n.y + dy);
        if (res.has(nk) || blocked.has(nk)) continue;
        res.set(nk, { x: n.x + dx, y: n.y + dy, cost: step, prev: k });
        next.push(nk);
      }
    }
    frontier = next;
  }
  return res;
}

/** The path (excluding the start square) to key k in a findReachable result. */
export function pathTo(reach, k) {
  const path = [];
  let n = reach.get(k);
  while (n && n.prev !== -1) {
    path.push({ x: n.x, y: n.y });
    n = reach.get(n.prev);
  }
  return path.reverse();
}

/** Walking distance from every square to `target`, ignoring units. */
export function distanceField(g, target, flying = false) {
  const INF = 1e9;
  const d = new Array(g.w * g.h).fill(INF);
  const k0 = key(g, target.x, target.y);
  d[k0] = 0;
  let frontier = [k0];
  while (frontier.length) {
    const next = [];
    for (const k of frontier) {
      const x = k % g.w;
      const y = Math.floor(k / g.w);
      for (const [dx, dy] of STEP_DIRS) {
        if (!canStep(g, x, y, dx, dy, flying)) continue;
        const nk = key(g, x + dx, y + dy);
        if (d[nk] !== INF) continue;
        d[nk] = d[k] + 1;
        next.push(nk);
      }
    }
    frontier = next;
  }
  return d;
}
