// The city map of future Vilnius (owner pick, M3: the neon schematic, with
// the real city's rooftops drawn underneath so you see an actual place).
//
// Two layers:
//   1. the city: chunky pixel rooftops lit in each district's colour, roads,
//      the Neris and the Vilnelė, landmarks (castle hill, TV tower, the
//      Spire). Painted once per size/state and cached.
//   2. the schematic on top, redrawn each frame: districts as rings, the Howl
//      as red pulses flowing from every standing tower into Gediminas Hill, a
//      dark dashed line for each fallen tower, your safehouse in cyan.
//
// Pure drawing: no game logic. data = { districts: [{ id, name, theme, x, y,
// state: 'hub'|'open'|'locked'|'fallen', missions }] }, x/y in 0..1 of the
// canvas. The district with id (or theme) 'hill' is the central tower.
import { THEMES } from '../../data/themes.js';

const HILL_DEFAULT = { x: 0.55, y: 0.5 };
// The Neris runs west to east, bending north of the old town; the Vilnelė
// joins it by the hill and winds south-east past Užupis.
const NERIS = [[-0.05, 0.4], [0.18, 0.36], [0.38, 0.42], [0.48, 0.35], [0.62, 0.38], [0.75, 0.46], [1.05, 0.42]];
const VILNELE = [[0.6, 0.39], [0.66, 0.5], [0.72, 0.58], [0.8, 0.72], [0.9, 0.82], [1.02, 0.9]];
const FONT = 'ui-monospace, Consolas, monospace';

const isHill = (d) => d.id === 'hill' || d.theme === 'hill';
const colourOf = (d) => (d.state === 'hub' ? '#29f0ff' : (THEMES[d.theme] && THEMES[d.theme].signs[0]) || '#8fa3c7');
function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function hillOf(data) { return data.districts.find(isHill) || HILL_DEFAULT; }

function size(canvas) {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  const W = Math.round(cw * dpr), H = Math.round(ch * dpr);
  if (cw && (canvas.width !== W || canvas.height !== H)) { canvas.width = W; canvas.height = H; }
  return { dpr, cw, ch, W, H };
}

// ------------------------------------------------------------- layer 1: city
// Painted at one art pixel per 3 CSS px, then scaled up crisp.
let cityCache = { key: '', img: null };

function paintCity(cw, ch, data) {
  const PX = 3;
  const w = Math.ceil(cw / PX), h = Math.ceil(ch / PX);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  const r = rng(2089);
  const R = (a, b, ww, hh, col) => { x.fillStyle = col; x.fillRect(Math.round(a), Math.round(b), ww, hh); };
  x.fillStyle = '#05060b'; x.fillRect(0, 0, w, h);
  const ds = data.districts;
  const hill = hillOf(data);
  // The street grid: each district has its own block size and a slight skew,
  // so the districts read as different places (old town small, estates big).
  for (let by = 0; by < h; by += 1) {
    for (let bx = 0; bx < w; bx += 1) {
      if ((bx + by) % 1) continue;
    }
  }
  const blocks = [];
  for (let by = 1; by < h; by += 5) {
    for (let bx = 1; bx < w; bx += 5) {
      const jx = bx + Math.floor(r() * 2), jy = by + Math.floor(r() * 2);
      let best = null, bd = 9;
      for (const d of ds) { const dd = Math.hypot(d.x - jx / w, (d.y - jy / h) * (h / w)); if (dd < bd) { bd = dd; best = d; } }
      blocks.push({ x: jx, y: jy, d: best, near: Math.max(0, 1 - bd * 4) });
    }
  }
  for (const b of blocks) {
    if (r() < 0.12) continue; // a square or a park
    const dim = b.d.state === 'locked' ? 0.55 : b.d.state === 'fallen' ? 0.4 : 1;
    const big = isHill(b.d) ? 0 : (b.d.theme === 'stacks' || b.d.theme === 'tvtower') ? 1 : 0; // estates: big slabs
    const bw = 2 + Math.floor(r() * 2) + big, bh = 2 + Math.floor(r() * 2) + big;
    R(b.x, b.y, bw, bh, r() < 0.5 ? '#141624' : '#181a2a');
    R(b.x, b.y + bh, bw, 1, '#090a12'); // shadow side
    const th = THEMES[b.d.theme];
    if (th && r() < (0.25 + b.near * 0.55) * dim) {
      const sc = b.d.state === 'hub' ? '#29f0ff' : b.d.state === 'fallen' ? '#4a5470' : th.signs[Math.floor(r() * th.signs.length)];
      R(b.x + Math.floor(r() * bw), b.y + Math.floor(r() * bh), 1, 1, rgba(sc, 0.5 + b.near * 0.5));
    }
    if (r() < 0.3) R(b.x + Math.floor(r() * bw), b.y + Math.floor(r() * bh), 1, 1, 'rgba(255,190,110,0.55)');
  }
  // Avenues from each district into the centre.
  x.strokeStyle = '#20232f'; x.lineWidth = 1;
  for (const d of ds) {
    if (isHill(d)) continue;
    x.beginPath(); x.moveTo(d.x * w, d.y * h);
    x.quadraticCurveTo((d.x + hill.x) / 2 * w + 4, (d.y + hill.y) / 2 * h - 3, hill.x * w, hill.y * h); x.stroke();
  }
  // Rivers.
  const river = (pts, width, col) => { x.strokeStyle = col; x.lineWidth = width; x.lineJoin = 'round'; x.lineCap = 'round'; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a * w, b * h) : x.moveTo(a * w, b * h))); x.stroke(); };
  river(NERIS, 5, '#08202c'); river(NERIS, 1, '#123a4c'); river(VILNELE, 2, '#08202c');
  // Landmarks.
  {
    const hx = Math.round(hill.x * w), hy = Math.round(hill.y * h);
    x.fillStyle = '#1a1412'; x.beginPath(); x.ellipse(hx, hy + 2, 7, 4, 0, 0, Math.PI * 2); x.fill(); // the green hill, dark
    R(hx - 1, hy - 4, 3, 6, '#5a241c'); R(hx - 2, hy - 5, 5, 1, '#5a241c');                            // castle tower
  }
  for (const d of ds) {
    const px = Math.round(d.x * w), py = Math.round(d.y * h);
    if (d.theme === 'tvtower') { R(px + 5, py - 9, 1, 10, '#2a3040'); R(px + 4, py - 6, 3, 1, '#3a4256'); }
    if (d.theme === 'spire') { R(px - 6, py - 7, 2, 8, '#2a3040'); R(px - 3, py - 5, 2, 6, '#242a3a'); }
    if (d.theme === 'pinelab') for (let i = 0; i < 14; i++) R(px + 4 + Math.floor(r() * 10), py - 4 + Math.floor(r() * 9), 1, 1, '#0e2a1a'); // pine forest
  }
  return c;
}

// --------------------------------------------------------- layer 2: schematic

let DPR = 1; // set by drawCityMap, so labels never drop below a readable size

function label(x, u, px, py, a, b, col) {
  x.textAlign = 'center';
  const f1 = Math.round(Math.max(10 * u, 11 * DPR)), f2 = Math.round(Math.max(8 * u, 9 * DPR));
  const sh = Math.max(1, Math.round(u));
  x.font = `bold ${f1}px ${FONT}`;
  x.fillStyle = '#000'; x.fillText(a, px + sh, py + sh);
  x.fillStyle = col; x.fillText(a, px, py);
  x.font = `${f2}px ${FONT}`;
  x.fillStyle = '#000'; x.fillText(b, px + sh, py + f1 + sh);
  x.fillStyle = '#8a98b8'; x.fillText(b, px, py + f1);
}

/** Draws the city map. Call every frame with t (ms) for moving pulses, or once without. */
export function drawCityMap(canvas, data, t = 0) {
  const { dpr, cw, ch, W, H } = size(canvas);
  if (!cw || !ch || !data || !data.districts) return;
  const x = canvas.getContext('2d');
  const u = Math.min(W, H) / 320;
  DPR = dpr;
  const key = `${cw}x${ch}:${data.districts.map((d) => `${d.id}${d.state}${d.x}${d.y}`).join('|')}`;
  if (cityCache.key !== key) cityCache = { key, img: paintCity(cw, ch, data) };
  x.imageSmoothingEnabled = false;
  x.drawImage(cityCache.img, 0, 0, cityCache.img.width * 3 * dpr, cityCache.img.height * 3 * dpr);
  // A light veil so the schematic reads first, the city second.
  x.fillStyle = 'rgba(3,4,10,0.35)'; x.fillRect(0, 0, W, H);
  // Faint ops grid.
  x.strokeStyle = 'rgba(41,240,255,0.05)'; x.lineWidth = 1;
  for (let gx = 0; gx < W; gx += 20 * u) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, H); x.stroke(); }
  for (let gy = 0; gy < H; gy += 20 * u) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); }
  // River outline.
  x.lineCap = 'round'; x.lineJoin = 'round';
  x.strokeStyle = 'rgba(41,160,200,0.35)'; x.lineWidth = 1.5 * u;
  x.beginPath(); NERIS.forEach(([a, b], i) => (i ? x.lineTo(a * W, b * H) : x.moveTo(a * W, b * H))); x.stroke();

  const hill = hillOf(data);
  const hx = hill.x * W, hy = hill.y * H;
  const towers = data.districts.filter((d) => !isHill(d) && d.state !== 'hub');
  // The Howl: pulses into the hill from every standing tower; dark line from fallen ones.
  for (const d of towers) {
    const ax = d.x * W, ay = d.y * H;
    if (d.state === 'fallen') {
      x.setLineDash([3 * u, 5 * u]); x.strokeStyle = '#2a3046'; x.lineWidth = 2 * u;
      x.beginPath(); x.moveTo(ax, ay); x.lineTo(hx, hy); x.stroke(); x.setLineDash([]);
      continue;
    }
    const a = d.state === 'locked' ? 0.6 : 1;
    x.strokeStyle = `rgba(255,51,85,${0.35 * a})`; x.lineWidth = 2 * u;
    x.beginPath(); x.moveTo(ax, ay); x.lineTo(hx, hy); x.stroke();
    for (let k = 0; k < 3; k++) {
      const q = ((t / 1600) + k / 3 + d.x) % 1;
      x.fillStyle = `rgba(255,51,85,${(1 - q * 0.5) * a})`;
      x.beginPath(); x.arc(ax + (hx - ax) * q, ay + (hy - ay) * q, 2.2 * u, 0, Math.PI * 2); x.fill();
    }
  }
  // Gediminas Hill: the central tower in a shield ring.
  {
    const left = towers.filter((d) => d.state !== 'fallen').length;
    const open = hill.state === 'open';
    x.strokeStyle = open ? '#ff3355' : `rgba(255,51,85,${0.5 + 0.3 * Math.sin(t / 400)})`; x.lineWidth = 2 * u;
    x.beginPath(); x.arc(hx, hy, 20 * u, 0, Math.PI * 2); x.stroke();
    x.fillStyle = 'rgba(30,20,22,0.9)'; x.beginPath(); x.arc(hx, hy, 15 * u, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#7a2e22'; x.fillRect(hx - 4 * u, hy - 10 * u, 8 * u, 14 * u); x.fillRect(hx - 5 * u, hy - 11 * u, 10 * u, 2 * u);
    x.fillStyle = '#ff3355'; x.fillRect(hx - u, hy - 6 * u, 2 * u, 2 * u);
    label(x, u, hx, hy + 31 * u, (hill.name || 'GEDIMINAS HILL').toUpperCase(),
      open ? 'OPEN' : `${left} tower${left === 1 ? '' : 's'} left`, '#ff3355');
  }
  // Districts.
  for (const d of data.districts) {
    if (isHill(d)) continue;
    const px = d.x * W, py = d.y * H;
    const name = (d.name || d.id).toUpperCase();
    if (d.state === 'hub') {
      x.fillStyle = 'rgba(41,240,255,0.15)'; x.beginPath(); x.arc(px, py, 20 * u, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#29f0ff'; x.lineWidth = 2 * u;
      x.beginPath(); x.moveTo(px - 7 * u, py + 6 * u); x.lineTo(px - 7 * u, py - 2 * u); x.lineTo(px, py - 8 * u); x.lineTo(px + 7 * u, py - 2 * u); x.lineTo(px + 7 * u, py + 6 * u); x.closePath(); x.stroke();
      const pulse = 0.5 + 0.5 * Math.sin(t / 300);
      x.strokeStyle = `rgba(41,240,255,${0.15 + pulse * 0.25})`; x.beginPath(); x.arc(px, py, (22 + pulse * 3) * u, 0, Math.PI * 2); x.stroke();
      label(x, u, px, py + 24 * u, name, 'safehouse · YOU', '#29f0ff');
      continue;
    }
    const col = d.state === 'fallen' ? '#4a5470' : colourOf(d);
    const dim = d.state === 'locked';
    x.fillStyle = rgba(col, dim ? 0.06 : 0.14); x.beginPath(); x.arc(px, py, 22 * u, 0, Math.PI * 2); x.fill();
    x.strokeStyle = dim ? rgba(col, 0.45) : col; x.lineWidth = 2 * u;
    if (dim) x.setLineDash([4 * u, 3 * u]);
    x.beginPath(); x.arc(px, py, 12 * u, 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
    if (d.state === 'fallen') {
      x.strokeStyle = '#4dff88'; x.lineWidth = 2 * u;
      x.beginPath(); x.moveTo(px - 6 * u, py); x.lineTo(px - u, py + 5 * u); x.lineTo(px + 7 * u, py - 5 * u); x.stroke();
    } else if (dim) {
      // padlock
      x.strokeStyle = rgba(col, 0.7); x.lineWidth = 1.5 * u;
      x.beginPath(); x.arc(px, py - 2 * u, 3 * u, Math.PI, 0); x.stroke();
      x.fillStyle = rgba(col, 0.7); x.fillRect(px - 4.5 * u, py - 2 * u, 9 * u, 7 * u);
    } else {
      x.fillStyle = col; x.fillRect(px - 2 * u, py - 8 * u, 4 * u, 12 * u); // tower
      x.fillStyle = '#fff'; x.fillRect(px - u, py - 9 * u, 2 * u, u * (Math.sin(t / 250 + px) > 0 ? 1 : 0));
    }
    const sub = d.state === 'fallen' ? 'FALLEN' : dim ? 'LOCKED' : `${d.missions || 0} job${d.missions === 1 ? '' : 's'}`;
    label(x, u, px, py + 24 * u, name, sub, d.state === 'fallen' ? '#6b7a9c' : dim ? rgba(col, 0.6) : col);
    // a small dot per available job round the ring
    if (d.state === 'open') {
      for (let k = 0; k < Math.min(5, d.missions || 0); k++) {
        const a = -1.9 + k * 0.55;
        x.fillStyle = '#ffb02b'; x.beginPath(); x.arc(px + Math.cos(a) * 17 * u, py + Math.sin(a) * 17 * u, 1.8 * u, 0, Math.PI * 2); x.fill();
      }
    }
  }
  x.fillStyle = 'rgba(107,122,156,0.8)'; x.font = `${Math.round(Math.max(9 * u, 9 * dpr))}px ${FONT}`; x.textAlign = 'left';
  x.fillText('NERIS', 0.06 * W, 0.345 * H);
}

/**
 * The district under a tap: px/py in CSS pixels from the canvas's top-left.
 * Each district's tap area covers its ring and its label (at least 56 CSS px
 * across); the nearest wins. Returns the district id or null.
 */
export function cityMapHit(canvas, data, px, py) {
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  if (!cw || !data) return null;
  const u = Math.min(cw, ch) / 320;
  const half = Math.max(28, 24 * u);
  let best = null, bd = Infinity;
  for (const d of data.districts) {
    const dx = px - d.x * cw, dy = py - d.y * ch;
    if (Math.abs(dx) > half || dy < -half || dy > half + 22 * u) continue;
    const dist = Math.hypot(dx, dy);
    if (dist < bd) { bd = dist; best = d.id; }
  }
  return best;
}

/** Default positions (concept A); data/districts.js may copy or tune these. */
export const CITY_MAP_DEFAULTS = {
  bastion: { x: 0.12, y: 0.47 }, stacks: { x: 0.3, y: 0.27 }, tvtower: { x: 0.25, y: 0.66 },
  pinelab: { x: 0.84, y: 0.33 }, spire: { x: 0.55, y: 0.2 }, hill: { x: 0.55, y: 0.5 }, uzupis: { x: 0.76, y: 0.64 },
};
