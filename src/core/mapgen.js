// Mission map generator. Builds a fresh, believable map from a recipe in
// data/missions.js: back streets (alleys opening into courtyards) or a
// warehouse (halls with shelving, offices, a loading yard).
//
// How it works, in plain terms:
//  1. The area is split into a coarse grid of "blocks" (CELL x CELL squares).
//  2. Starting at the bottom, blocks are added one by one, mostly continuing
//     the latest one (so the map is a journey, not a blob) with some side
//     branches and a few loops. Unused blocks stay solid buildings, so maps
//     come out in irregular shapes, never a plain square.
//  3. Each block gets a purpose (courtyard, alley, hall, office, yard) and is
//     carved out; linked blocks are joined by alleys or doors.
//  4. Cover that fits the place is added (cars and bins outside, shelving in
//     halls, desks in offices), only where it can't cut the map in two.
//  5. Start, exit (the farthest dead end), reinforcement doors, enemy groups
//     and loot stashes are placed. The map is checked, and rebuilt if it is
//     too small, too big, or the exit is too close.
//
// Pure logic, seeded: the same seed always gives the same map.
import { makeRng } from './rng.js';

const CELL = 9;
const DIRS4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const FACE = { '0,-1': 'N', '1,-1': 'NE', '1,0': 'E', '1,1': 'SE', '0,1': 'S', '-1,1': 'SW', '-1,0': 'W', '-1,-1': 'NW' };

const RECIPES = {
  // Owner, round 12: streets felt too narrow. Now 3-4 wide streets between
  // courtyards, with small shops opening off them through a doorway.
  streets: {
    theme: 'streets',
    cw: 6, ch: 7,
    types: [['yard', 0.36], ['alley', 0.46], ['shop', 0.18]],
    startType: 'yard', exitType: 'yard',
    linkWidth: (a, b, rng) => (a.type === 'shop' || b.type === 'shop' ? 2 : rng() < 0.5 ? 3 : 4),
  },
  // The Stacks (owner, 2026-12-04): apartment-block corridors with flats off
  // them through 1-wide doorways. Tight, many corners, someone in most flats.
  stacks: {
    theme: 'streets',
    cw: 6, ch: 7,
    types: [['alley', 0.42], ['office', 0.28], ['shop', 0.30]],
    startType: 'office', exitType: 'office',
    linkWidth: (a, b, rng) => (a.type === 'shop' || b.type === 'shop' ? 1 : rng() < 0.7 ? 2 : 1),
    groups: { office: [1, 2], alley: [0, 1], shop: [1, 1] },
  },
  warehouse: {
    theme: 'warehouse',
    cw: 6, ch: 6,
    types: [['hall', 0.42], ['office', 0.33], ['yard', 0.25]],
    startType: 'yard', exitType: 'yard',
    linkWidth: (a, b) => (a.type === 'hall' && b.type === 'hall' ? 4 : 2),
  },
};

export function generateMap(mission, seed) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const m = tryGenerate(mission, (seed + attempt * 7919) >>> 0);
    if (m) return m;
  }
  throw new Error(`Could not build a map for ${mission.name}`);
}

function tryGenerate(mission, seed) {
  const rng = makeRng(seed);
  const ri = (a, b) => a + Math.floor(rng() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const R = RECIPES[mission.recipe];
  const [minW, maxW] = mission.walkable;
  const aim = minW + (maxW - minW) * (0.2 + 0.72 * rng());
  const W = R.cw * CELL + 3, H = R.ch * CELL + 3;

  const cells = [];
  const cellAt = (cx, cy) => cells.find((c) => c.cx === cx && c.cy === cy);
  const rollType = () => {
    let r = rng();
    for (const [t, p] of R.types) { if ((r -= p) < 0) return t; }
    return R.types[0][0];
  };
  const addCell = (cx, cy, type, from) => {
    const c = { cx, cy, type, links: [], rect: cellRect(cx, cy, type, ri) };
    cells.push(c);
    if (from) link(from, c);
    return c;
  };
  const link = (a, b) => { a.links.push(b); b.links.push(a); };

  const start = addCell(ri(1, R.cw - 2), R.ch - 1, R.startType, null);
  let last = start;
  let grid = null;
  let walk = 0;
  // Grow block by block until the map is big enough.
  for (let n = 0; n < 60; n++) {
    const open = cells.filter((c) => c.type !== 'shop');
    const from = rng() < 0.7 ? last : pick(open);
    const opts = DIRS4.map(([dx, dy]) => [from.cx + dx, from.cy + dy])
      .filter(([x, y]) => x >= 0 && y >= 0 && x < R.cw && y < R.ch && !cellAt(x, y));
    if (!opts.length) { if (from === last) last = pick(cells); continue; }
    // Prefer going up/sideways: the journey leads away from the start.
    opts.sort((a, b) => a[1] - b[1] + (rng() - 0.5) * 1.6);
    const [nx, ny] = opts[0];
    const made = addCell(nx, ny, rollType(), from);
    if (made.type !== 'shop') last = made; // shops are side rooms: the street carries on past them
    if (cells.length >= 6) {
      grid = carve(cells, W, H, R, rng, ri);
      walk = countWalk(grid);
      if (walk >= aim) break;
    }
  }
  if (!grid || walk < minW) return null;
  // A few loops, so there is more than one way around.
  const loops = ri(1, 3);
  for (let i = 0, made = 0; i < 40 && made < loops; i++) {
    const a = pick(cells);
    const [dx, dy] = pick(DIRS4);
    const b = cellAt(a.cx + dx, a.cy + dy);
    if (b && !a.links.includes(b) && a.type !== 'shop' && b.type !== 'shop') { link(a, b); made++; }
  }
  grid = carve(cells, W, H, R, rng, ri);
  addCover(grid, cells, mission.recipe, rng, ri, pick);
  walk = countWalk(grid);
  if (walk < minW || walk > maxW) return null;

  // Start: the free square nearest the bottom of the first block.
  const startPos = bestIn(grid, start.rect, (x, y) => y * 10 - Math.abs(x - (start.rect.x + start.rect.w / 2)));
  if (!startPos) return null;
  const dist = bfs(grid, startPos);
  const cellDist = (c) => {
    let best = 1e9;
    forRect(c.rect, (x, y) => { const d = dist[y * W + x]; if (d >= 0 && d < best) best = d; });
    return best;
  };
  // Exit: the farthest dead end (or the farthest block if there is none).
  const leaves = cells.filter((c) => c !== start && c.links.length === 1 && c.type !== 'shop');
  const byFar = (leaves.length ? leaves : cells.filter((c) => c !== start)).sort((a, b) => cellDist(b) - cellDist(a));
  const exitCell = byFar[0];
  const exitPos = bestIn(grid, exitCell.rect, (x, y) => dist[y * W + x]);
  if (!exitPos || dist[exitPos.y * W + exitPos.x] < 28) return null;
  grid.tiles[exitPos.y * W + exitPos.x] = 'exit';

  // Reinforcement doors: other dead ends, else the far blocks.
  const spawnCells = [...leaves.filter((c) => c !== exitCell), ...byFar.filter((c) => c !== exitCell && !leaves.includes(c))]
    .filter((c) => cellDist(c) >= 12).slice(0, 3);
  const spawns = [];
  for (const c of spawnCells) {
    const p = bestIn(grid, c.rect, (x, y) => -Math.abs(x - (c.rect.x + c.rect.w / 2)) - Math.abs(y - (c.rect.y + c.rect.h / 2)));
    if (p) { grid.tiles[p.y * W + p.x] = 'spawn'; spawns.push(p); }
  }

  // Enemy groups: none near the start, more in the big rooms, guards at the exit.
  const enemies = [];
  const taken = new Set();
  const free = (x, y) => grid.tiles[y * W + x] === 'floor' && !taken.has(y * W + x) &&
    dist[y * W + x] >= 10 && !(Math.abs(x - exitPos.x) + Math.abs(y - exitPos.y) < 2);
  const groupSize = { yard: [2, 3], hall: [2, 3], office: [1, 2], alley: [0, 1], shop: [0, 1] };
  const target = ri(mission.enemies[0], mission.enemies[1]);
  const order = [exitCell, ...shuffle(cells.filter((c) => c !== start && c !== exitCell && cellDist(c) >= 10), rng)];
  for (let pass = 0; pass < 3 && enemies.length < target; pass++) {
    for (const c of order) {
      if (enemies.length >= target) break;
      const [lo, hi] = (R.groups && R.groups[c.type]) || groupSize[c.type] || [1, 2];
      let n = pass === 0 ? ri(lo, hi) : (rng() < 0.4 ? 1 : 0);
      if (c === exitCell && pass === 0) n = Math.max(n, 2);
      for (let i = 0; i < n && enemies.length < target; i++) {
        const spots = [];
        forRect(c.rect, (x, y) => { if (free(x, y)) spots.push({ x, y }); });
        if (!spots.length) break;
        const p = pick(spots);
        taken.add(p.y * W + p.x);
        for (const [dx, dy] of DIRS4) taken.add((p.y + dy) * W + p.x + dx); // groups don't stand shoulder to shoulder
        const scan = c.links.map((o) => facing(p, centre(o.rect))).filter((f, j, a) => f && a.indexOf(f) === j).slice(0, 3);
        const e = { x: p.x, y: p.y, scan: scan.length ? scan : [pick(['N', 'E', 'S', 'W'])] };
        // Alley guards walk a beat between two blocks.
        if ((c.type === 'alley' || (pass > 0 && rng() < 0.5)) && c.type !== 'shop') {
          const o = pick(c.links);
          const wp = bestIn(grid, o.rect, () => rng());
          if (wp) e.patrol = [[p.x, p.y], [wp.x, wp.y]];
        }
        enemies.push(e);
      }
    }
  }
  if (enemies.length < mission.enemies[0]) return null;

  // Loot stashes: tucked against walls or cover, away from the start.
  const stashes = [];
  const want = ri(mission.stashes[0], mission.stashes[1]);
  const stashCells = shuffle(cells.filter((c) => c !== start && c.type !== 'alley'), rng);
  for (let i = 0; i < 80 && stashes.length < want; i++) {
    const c = stashCells[i % stashCells.length];
    if (!c) break;
    const spots = [];
    forRect(c.rect, (x, y) => {
      if (!free(x, y)) return;
      const nb = DIRS4.filter(([dx, dy]) => ['wall', 'void', 'cover'].includes(grid.tiles[(y + dy) * W + x + dx])).length;
      if (nb >= 2 && !stashes.some((s) => Math.abs(s.x - x) + Math.abs(s.y - y) < 6)) spots.push({ x, y });
    });
    if (spots.length) { const p = pick(spots); stashes.push(p); taken.add(p.y * W + p.x); }
  }

  return {
    grid, playerStart: startPos, exit: exitPos, spawns, enemies, stashes,
    blocks: cells.map((c) => ({ type: c.type, rect: c.rect })),
  };
}

// ---------------------------------------------------------------- carving

function cellRect(cx, cy, type, ri) {
  const ox = cx * CELL + 2, oy = cy * CELL + 2; // +2: a solid margin round the map
  const size = {
    yard: [[6, 8], [6, 8]], hall: [[7, 8], [7, 8]], office: [[4, 6], [4, 6]], alley: [[3, 5], [3, 5]], shop: [[3, 5], [3, 4]],
  }[type];
  const w = ri(size[0][0], size[0][1]), h = ri(size[1][0], size[1][1]);
  const x = ox + ri(0, CELL - 1 - w), y = oy + ri(0, CELL - 1 - h);
  return { x, y, w, h };
}

function carve(cells, W, H, R, rng, ri) {
  const tiles = new Array(W * H).fill('void');
  // zone: what kind of place each square is, so the art can match it
  // (0 street/passage, then the block types in ZONES order).
  const zone = new Uint8Array(W * H);
  let zid = 0;
  const set = (x, y) => {
    if (x > 0 && y > 0 && x < W - 1 && y < H - 1) {
      tiles[y * W + x] = 'floor';
      if (zid || !zone[y * W + x]) zone[y * W + x] = zid;
    }
  };
  for (const c of cells) { zid = ZONES.indexOf(c.type); forRect(c.rect, set); }
  zid = 0;
  const done = new Set();
  for (const a of cells) {
    for (const b of a.links) {
      const id = [a, b].map((c) => `${c.cx},${c.cy}`).sort().join('|');
      if (done.has(id)) continue;
      done.add(id);
      const w = R.linkWidth(a, b, rng);
      // Join the two rooms with an L-shaped passage of width w.
      const pa = { x: a.rect.x + ri(0, a.rect.w - 1), y: a.rect.y + ri(0, a.rect.h - 1) };
      const pb = { x: b.rect.x + ri(0, b.rect.w - 1), y: b.rect.y + ri(0, b.rect.h - 1) };
      if (w >= 4) {
        // Two halls side by side become one big hall.
        const x0 = Math.min(a.rect.x, b.rect.x), x1 = Math.max(a.rect.x + a.rect.w, b.rect.x + b.rect.w);
        const y0 = Math.min(a.rect.y, b.rect.y), y1 = Math.max(a.rect.y + a.rect.h, b.rect.y + b.rect.h);
        const horiz = a.cy === b.cy;
        const lo = horiz ? Math.max(a.rect.y, b.rect.y) : Math.max(a.rect.x, b.rect.x);
        const hi = horiz ? Math.min(a.rect.y + a.rect.h, b.rect.y + b.rect.h) : Math.min(a.rect.x + a.rect.w, b.rect.x + b.rect.w);
        if (hi - lo >= 3) {
          if (horiz) forRect({ x: x0, y: lo, w: x1 - x0, h: hi - lo }, set);
          else forRect({ x: lo, y: y0, w: hi - lo, h: y1 - y0 }, set);
          continue;
        }
      }
      const hFirst = rng() < 0.5;
      const corner = hFirst ? { x: pb.x, y: pa.y } : { x: pa.x, y: pb.y };
      line(pa, corner, w, set);
      line(corner, pb, w, set);
    }
  }
  // Every empty square that touches open ground becomes a building wall.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (tiles[y * W + x] !== 'void') continue;
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) {
        for (let dx = -1; dx <= 1 && !near; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < W && yy < H && tiles[yy * W + xx] === 'floor') near = true;
        }
      }
      if (near) tiles[y * W + x] = 'wall';
    }
  }
  return { w: W, h: H, tiles, zone, theme: R.theme, decor: {} };
}

/** Zone ids stored per square (index = id). */
export const ZONES = ['street', 'yard', 'alley', 'shop', 'hall', 'office'];

function line(a, b, w, set) {
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  if (a.y === b.y) forRect({ x: x0, y: y0, w: x1 - x0 + w, h: w }, set);
  else forRect({ x: x0, y: y0, w, h: y1 - y0 + w }, set);
}

// ---------------------------------------------------------------- cover

/** Cover pieces as lists of [dx, dy] squares. */
const PIECES = {
  streets: {
    yard: [['car', [[0, 0], [1, 0]]], ['car', [[0, 0], [0, 1]]], ['bin', [[0, 0]]], ['barricade', [[0, 0], [1, 0], [2, 0]]],
      ['crates', [[0, 0], [1, 0], [0, 1]]], ['barrels', [[0, 0], [1, 0]]], ['planter', [[0, 0]]], ['vending', [[0, 0]]], ['stall', [[0, 0], [1, 0]]]],
    alley: [['bin', [[0, 0]]], ['car', [[0, 0], [1, 0]]], ['car', [[0, 0], [0, 1]]], ['barrels', [[0, 0]]], ['vending', [[0, 0]]], ['crates', [[0, 0]]]],
    shop: [['counter', [[0, 0], [1, 0]]], ['counter', [[0, 0], [0, 1]]], ['rack', [[0, 0]]]],
  },
  warehouse: {
    hall: [['shelf', [[0, 0], [1, 0], [2, 0], [3, 0]]], ['shelf', [[0, 0], [0, 1], [0, 2], [0, 3]]], ['crates', [[0, 0], [1, 0]]], ['pillar', [[0, 0]]],
      ['barrels', [[0, 0], [0, 1]]], ['pallets', [[0, 0], [1, 0]]], ['crates', [[0, 0], [1, 0], [0, 1], [1, 1]]]],
    office: [['desk', [[0, 0], [1, 0]]], ['desk', [[0, 0], [0, 1]]], ['cabinet', [[0, 0]]], ['server', [[0, 0]]]],
    yard: [['truck', [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]], ['crates', [[0, 0], [1, 0], [1, 1]]], ['bin', [[0, 0]]], ['barrels', [[0, 0], [1, 0]]], ['pallets', [[0, 0]]]],
  },
};
PIECES.stacks = {
  alley: [['bin', [[0, 0]]], ['crates', [[0, 0]]], ['barrels', [[0, 0]]], ['vending', [[0, 0]]]],
  office: [['counter', [[0, 0], [1, 0]]], ['cabinet', [[0, 0]]], ['crates', [[0, 0], [1, 0]]], ['planter', [[0, 0]]]],
  shop: [['rack', [[0, 0]]], ['cabinet', [[0, 0]]], ['counter', [[0, 0], [0, 1]]]],
};
const AMOUNT = { yard: [3, 5], hall: [3, 6], office: [1, 3], alley: [1, 2], shop: [1, 2] };

function addCover(grid, cells, recipe, rng, ri, pick) {
  const { w: W, tiles } = grid;
  let open = countWalk(grid);
  for (const c of cells) {
    const list = PIECES[recipe][c.type];
    if (!list) continue;
    const n = ri(AMOUNT[c.type][0], AMOUNT[c.type][1]);
    for (let i = 0, placed = 0; i < n * 6 && placed < n; i++) {
      const [name, shape] = pick(list);
      const ox = c.rect.x + ri(0, c.rect.w - 1), oy = c.rect.y + ri(0, c.rect.h - 1);
      const sq = shape.map(([dx, dy]) => [ox + dx, oy + dy]);
      // Pieces sit fully inside the room and don't block doorways.
      if (!sq.every(([x, y]) => x >= c.rect.x && y >= c.rect.y && x < c.rect.x + c.rect.w && y < c.rect.y + c.rect.h &&
        tiles[y * W + x] === 'floor')) continue;
      if (sq.some(([x, y]) => onEdgeOpening(grid, c.rect, x, y))) continue;
      const kind = name === 'pillar' ? 'wall' : 'cover';
      for (const [x, y] of sq) tiles[y * W + x] = kind;
      const left = countReach(grid);
      if (left !== open - sq.length) { for (const [x, y] of sq) tiles[y * W + x] = 'floor'; continue; }
      // Remember what each square is, so the renderer draws a car, not a box.
      const horiz = shape.every(([, dy]) => dy === 0);
      sq.forEach(([x, y], i) => { grid.decor[y * W + x] = { n: name, i, len: sq.length, h: horiz, v: Math.floor(rng() * 4) }; });
      open -= sq.length;
      placed++;
    }
  }
}

/** A square on a room's border that leads out of the room (a doorway). */
function onEdgeOpening(grid, r, x, y) {
  const { w: W, tiles } = grid;
  const edge = x === r.x || y === r.y || x === r.x + r.w - 1 || y === r.y + r.h - 1;
  if (!edge) return false;
  for (const [dx, dy] of DIRS4) {
    const xx = x + dx, yy = y + dy;
    const inside = xx >= r.x && yy >= r.y && xx < r.x + r.w && yy < r.y + r.h;
    if (!inside && tiles[yy * W + xx] === 'floor') return true;
  }
  return false;
}

// ---------------------------------------------------------------- helpers

function countWalk(grid) {
  let n = 0;
  for (const t of grid.tiles) if (t === 'floor' || t === 'exit' || t === 'spawn') n++;
  return n;
}

/** Open squares reachable from the first open square (to catch cut-off pockets). */
function countReach(grid) {
  const i0 = grid.tiles.findIndex((t) => t === 'floor');
  if (i0 < 0) return 0;
  const d = bfs(grid, { x: i0 % grid.w, y: Math.floor(i0 / grid.w) });
  return d.filter((v) => v >= 0).length;
}

function bfs(grid, s) {
  const { w: W, h: H, tiles } = grid;
  const d = new Array(W * H).fill(-1);
  const open = (t) => t === 'floor' || t === 'exit' || t === 'spawn';
  d[s.y * W + s.x] = 0;
  let q = [s.y * W + s.x];
  while (q.length) {
    const nq = [];
    for (const k of q) {
      const x = k % W, y = Math.floor(k / W);
      for (const [dx, dy] of DIRS4) {
        const nk = (y + dy) * W + x + dx;
        if (d[nk] === -1 && open(tiles[nk])) { d[nk] = d[k] + 1; nq.push(nk); }
      }
    }
    q = nq;
  }
  return d;
}

function forRect(r, fn) {
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) fn(x, y);
}

function centre(r) {
  return { x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) };
}

/** Free square in a room with the highest score. */
function bestIn(grid, r, score) {
  let best = null;
  forRect(r, (x, y) => {
    if (grid.tiles[y * grid.w + x] !== 'floor') return;
    const s = score(x, y);
    if (!best || s > best.s) best = { x, y, s };
  });
  return best && { x: best.x, y: best.y };
}

function facing(from, to) {
  const dx = Math.sign(to.x - from.x), dy = Math.sign(to.y - from.y);
  return FACE[`${dx},${dy}`] || null;
}

function shuffle(a, rng) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
