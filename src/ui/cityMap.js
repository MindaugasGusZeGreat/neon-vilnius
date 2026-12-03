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
// state: 'hub'|'open'|'locked'|'fallen', missions, tower?, level? }] }, x/y in 0..1 of the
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
// A night city seen from above at a slant: every block is an extruded tower
// (roof + lit front face), drawn back to front, with a far skyline along the
// top, glowing avenues and river, and the landmarks standing tall. Painted at
// one art pixel per 2 CSS px, cached, then scaled up crisp.
let cityCache = { key: '', img: null };
const PX = 2;

// Building height range per district look (art px): old town low, estates
// and the Spire's business district tall.
const HEIGHTS = { uzupis: [4, 9], bastion: [8, 16], stacks: [14, 26], tvtower: [10, 20], pinelab: [3, 7], spire: [16, 34], hill: [0, 0] };
const SPACING = { uzupis: 6, bastion: 8, stacks: 9, tvtower: 9, pinelab: 10, spire: 8 };

function distToPolyline(px, py, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(px - (ax + dx * t), py - (ay + dy * t)));
  }
  return best;
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

function paintCity(cw, ch, data) {
  const w = Math.ceil(cw / PX), h = Math.ceil(ch / PX);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  const r = rng(2089);
  const R = (a, b, ww, hh, col) => { x.fillStyle = col; x.fillRect(Math.round(a), Math.round(b), ww, hh); };
  const ds = data.districts;
  const hill = hillOf(data);
  const near = (px, py) => {
    let best = ds[0], bd = Infinity;
    for (const d of ds) { const dd = Math.hypot(d.x * w - px, d.y * h - py); if (dd < bd) { bd = dd; best = d; } }
    return { d: best, dist: bd };
  };
  const sign = (d) => (d.state === 'hub' ? '#29f0ff' : d.state === 'fallen' ? '#4a5470' : ((THEMES[d.theme] && THEMES[d.theme].signs) || ['#8fa3c7'])[Math.floor(r() * 3) % ((THEMES[d.theme] && THEMES[d.theme].signs.length) || 1)]);
  const dimOf = (d) => (d.state === 'locked' ? 0.6 : d.state === 'fallen' ? 0.4 : 1);
  const riverPx = (pts) => pts.map(([a, b]) => [a * w, b * h]);
  const NER = riverPx(NERIS), VIL = riverPx(VILNELE);

  // Ground: deep blue, a red Howl haze round the hill, a cyan haze round home.
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#04050c'); g.addColorStop(0.25, '#070a16'); g.addColorStop(1, '#0a0e1c');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  const haze = (px, py, rad, rgb, a) => {
    const rg = x.createRadialGradient(px, py, 0, px, py, rad);
    rg.addColorStop(0, `rgba(${rgb},${a})`); rg.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = rg; x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  };
  haze(hill.x * w, hill.y * h, w * 0.35, '255,40,70', 0.16);
  for (const d of ds) {
    if (d.state === 'hub') haze(d.x * w, d.y * h, w * 0.18, '41,240,255', 0.1);
    else if (!isHill(d) && d.state !== 'fallen' && THEMES[d.theme]) {
      const n = parseInt(THEMES[d.theme].signs[0].slice(1), 16);
      haze(d.x * w, d.y * h, w * 0.16, `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`, 0.07 * dimOf(d));
    }
  }

  // Far skyline along the top edge: three layers of towers fading into fog.
  for (const [layer, top, col, lit] of [[0, 0.02, '#0b0e1c', 0.12], [1, 0.05, '#0e1224', 0.2], [2, 0.085, '#11162a', 0.28]]) {
    let sx = -Math.floor(r() * 6);
    while (sx < w) {
      const bw = 4 + Math.floor(r() * 7), bh = Math.floor(h * (0.03 + r() * (0.05 + layer * 0.01)));
      const base = Math.floor(h * (top + 0.04));
      R(sx, base - bh, bw, bh + 2, col);
      if (r() < 0.25) R(sx + Math.floor(bw / 2), base - bh - 3, 1, 3, col);
      for (let wy = base - bh + 2; wy < base; wy += 2) for (let wx = sx + 1; wx < sx + bw - 1; wx += 2) {
        if (r() < lit) R(wx, wy, 1, 1, r() < 0.7 ? 'rgba(255,200,130,0.5)' : 'rgba(41,240,255,0.5)');
      }
      sx += bw + (r() < 0.3 ? 1 : 0);
    }
  }

  // Streets: each district's own grid, with a faint centre glow and sodium lamps.
  for (let py = Math.floor(h * 0.12); py < h; py += 1) {
    for (let px = 0; px < w; px += 1) {
      const { d } = near(px, py);
      const sp = SPACING[d.theme] || 8;
      const onX = px % sp === 0, onY = py % sp === 0;
      if (!onX && !onY) continue;
      R(px, py, 1, 1, '#0f1528');
      if (onX && onY && r() < 0.35 * dimOf(d)) R(px, py, 1, 1, 'rgba(255,170,90,0.55)');
    }
  }
  // Avenues into the hill: wide, glowing in each district's colour.
  x.lineCap = 'round';
  for (const d of ds) {
    if (isHill(d)) continue;
    const col = d.state === 'hub' ? '#29f0ff' : colourOf(d);
    const path = () => { x.beginPath(); x.moveTo(d.x * w, d.y * h); x.quadraticCurveTo((d.x + hill.x) / 2 * w + 4, (d.y + hill.y) / 2 * h - 3, hill.x * w, hill.y * h); };
    x.strokeStyle = '#0a0f1e'; x.lineWidth = 4; path(); x.stroke();
    x.strokeStyle = rgba(col, 0.25 * dimOf(d)); x.lineWidth = 3; path(); x.stroke();
    x.strokeStyle = rgba(col, 0.6 * dimOf(d)); x.lineWidth = 1; path(); x.stroke();
  }
  // Rivers: dark water, cyan glow on the banks, light reflections.
  const river = (pts, width, col, blur) => {
    x.save(); x.shadowColor = '#1ab8e0'; x.shadowBlur = blur;
    x.strokeStyle = col; x.lineWidth = width; x.lineJoin = 'round'; x.lineCap = 'round';
    x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); x.restore();
  };
  river(NER, 11, '#0a2a3c', 8); river(NER, 8, '#05121c', 0); river(NER, 1, 'rgba(41,200,240,0.5)', 0);
  river(VIL, 5, '#0a2a3c', 5); river(VIL, 3, '#05121c', 0);
  for (let i = 0; i < 90; i++) {
    const seg = Math.floor(r() * (NER.length - 1)), t = r();
    const px = NER[seg][0] + (NER[seg + 1][0] - NER[seg][0]) * t, py = NER[seg][1] + (NER[seg + 1][1] - NER[seg][1]) * t + (r() - 0.5) * 5;
    R(px, py, 1, 1 + Math.floor(r() * 3), r() < 0.6 ? 'rgba(255,190,120,0.45)' : rgba(sign(near(px, py).d), 0.55));
  }

  // Buildings: footprints on each district's grid, extruded and sorted back to front.
  const blds = [];
  for (let py = Math.floor(h * 0.13); py < h + 8; py += 1) {
    for (let px = 0; px < w; px += 1) {
      const { d, dist } = near(px, py);
      const sp = SPACING[d.theme] || 8;
      if (px % sp !== 1 || py % sp !== 1) continue;
      if (distToPolyline(px, py, NER) < 8 || distToPolyline(px, py, VIL) < 5) continue;
      if (Math.hypot(px - hill.x * w, py - hill.y * h) < w * 0.09) continue;
      if (r() < 0.12) continue; // squares and parks
      const [h0, h1] = HEIGHTS[d.theme] || [6, 14];
      const centre = Math.max(0, 1 - dist / (w * 0.22));
      const bh = Math.round(h0 + (h1 - h0) * (r() * 0.6 + centre * 0.6));
      blds.push({ x: px, y: py, w: sp - 2 - (r() < 0.3 ? 1 : 0), d: sp - 3, h: bh, dd: d });
    }
  }
  blds.sort((a, b) => a.y - b.y);
  for (const b of blds) {
    const depth = 0.55 + 0.45 * (b.y / h);           // far = darker, fogged
    const dim = dimOf(b.dd) * depth;
    const top = b.y - b.h;
    R(b.x, top, b.w, b.d, shade('#26304c', dim));               // roof
    R(b.x, top, b.w, 1, shade('#3a4668', dim));                  // roof front lip highlight
    R(b.x, top + b.d, b.w, b.h, shade('#141a2e', dim));          // front face
    R(b.x + b.w - 1, top + b.d, 1, b.h, shade('#0c1020', dim));  // shadowed edge
    // windows
    const litP = (b.dd.state === 'fallen' ? 0.08 : 0.32) * dimOf(b.dd);
    const wc = sign(b.dd);
    for (let wy = top + b.d + 1; wy < b.y + b.d - 1; wy += 2) {
      for (let wx = b.x + 1; wx < b.x + b.w - 1; wx += 2) {
        if (r() < litP) R(wx, wy, 1, 1, r() < 0.65 ? `rgba(255,205,140,${0.5 + 0.4 * depth})` : rgba(wc, 0.5 + 0.4 * depth));
      }
    }
    // rooftop details
    const roll = r();
    if (roll < 0.18 && b.dd.state !== 'fallen') R(b.x, top + b.d - 1, b.w, 1, rgba(wc, 0.85 * dim));      // neon strip
    else if (roll < 0.3 && b.h > 12) { R(b.x + 1, top - 4, 1, 4, shade('#3a4668', dim)); R(b.x + 1, top - 5, 1, 1, '#ff3355'); } // antenna
    else if (roll < 0.36 && b.h > 10 && b.dd.state !== 'fallen') { R(b.x - 1, top - 6, b.w + 2, 3, rgba(wc, 0.35)); R(b.x, top - 5, b.w, 1, rgba(wc, 0.9)); } // holo billboard
    else if (roll < 0.5) R(b.x + 1, top + 1, 2, 1, shade('#3a4668', dim));                                 // roof unit
  }

  // Landmarks, standing over the blocks.
  {
    const hx = Math.round(hill.x * w), hy = Math.round(hill.y * h);
    x.fillStyle = '#0e1410'; x.beginPath(); x.ellipse(hx, hy + 3, 13, 7, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#121c14'; x.beginPath(); x.ellipse(hx, hy + 1, 10, 5, 0, 0, Math.PI * 2); x.fill();
    const beam = x.createLinearGradient(0, hy - 70, 0, hy - 8);
    beam.addColorStop(0, 'rgba(255,40,70,0)'); beam.addColorStop(1, 'rgba(255,40,70,0.35)');
    x.fillStyle = beam; x.fillRect(hx - 2, hy - 70, 5, 62);
    R(hx - 3, hy - 12, 7, 13, '#5a241c'); R(hx - 4, hy - 13, 9, 2, '#7a3428'); R(hx + 2, hy - 12, 1, 13, '#3a1610');
    for (let k = -3; k <= 3; k += 2) R(hx + k, hy - 15, 1, 2, '#7a3428');
    R(hx, hy - 8, 1, 2, '#ff3355');
  }
  for (const d of ds) {
    const px = Math.round(d.x * w), py = Math.round(d.y * h);
    const dim = dimOf(d);
    if (d.theme === 'tvtower') {
      const tx = px + 9;
      R(tx, py - 46, 2, 46, shade('#3a4256', dim)); R(tx - 3, py - 30, 8, 3, shade('#4a5470', dim)); R(tx - 2, py - 31, 6, 1, rgba('#e8102a', 0.9 * dim));
      R(tx, py - 50, 1, 4, shade('#3a4256', dim)); R(tx, py - 51, 1, 1, '#ff3355');
    }
    if (d.theme === 'spire') {
      const sx = px - 12;
      R(sx, py - 52, 6, 52, shade('#2a3048', dim)); R(sx + 5, py - 52, 1, 52, shade('#e0c040', 0.7 * dim));
      R(sx + 1, py - 60, 4, 8, shade('#2a3048', dim)); R(sx + 2, py - 66, 2, 6, shade('#3a4060', dim)); R(sx + 2, py - 67, 2, 1, '#fff0b8');
      for (let k = 0; k < 24; k++) if (r() < 0.5) R(sx + 1 + (k % 2) * 2, py - 50 + k * 2, 1, 1, rgba('#e0c040', 0.8 * dim));
    }
    if (d.theme === 'pinelab') for (let i = 0; i < 40; i++) {
      const fx = px + 6 + Math.floor(r() * 22), fy = py - 8 + Math.floor(r() * 18);
      R(fx, fy - 2, 1, 3, '#0c2416'); R(fx - 1, fy, 3, 1, '#0e2a1a');
    }
  }
  // Fog over the far half and a vignette, so the city has depth.
  const fog = x.createLinearGradient(0, 0, 0, h * 0.6);
  fog.addColorStop(0, 'rgba(10,14,30,0.55)'); fog.addColorStop(1, 'rgba(10,14,30,0)');
  x.fillStyle = fog; x.fillRect(0, 0, w, h * 0.6);
  const vg = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
  x.fillStyle = vg; x.fillRect(0, 0, w, h);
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
  x.drawImage(cityCache.img, 0, 0, cityCache.img.width * PX * dpr, cityCache.img.height * PX * dpr);
  // A light veil so the schematic reads first, the city second.
  x.fillStyle = 'rgba(3,4,10,0.12)'; x.fillRect(0, 0, W, H);
  // Faint ops grid.
  x.strokeStyle = 'rgba(41,240,255,0.035)'; x.lineWidth = 1;
  for (let gx = 0; gx < W; gx += 20 * u) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, H); x.stroke(); }
  for (let gy = 0; gy < H; gy += 20 * u) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); }
  // River outline.
  x.lineCap = 'round'; x.lineJoin = 'round';
  x.strokeStyle = 'rgba(41,160,200,0.35)'; x.lineWidth = 1.5 * u;
  x.beginPath(); NERIS.forEach(([a, b], i) => (i ? x.lineTo(a * W, b * H) : x.moveTo(a * W, b * H))); x.stroke();

  const hill = hillOf(data);
  const hx = hill.x * W, hy = hill.y * H;
  // Traffic: light trails running along the avenues into the centre.
  for (const d of data.districts) {
    if (isHill(d) || d.state === 'fallen') continue;
    const mx = ((d.x + hill.x) / 2) * W + 4 * PX * dpr, my = ((d.y + hill.y) / 2) * H - 3 * PX * dpr;
    for (let k = 0; k < 2; k++) {
      const q = ((t / 5200) * (k ? -1 : 1) + k * 0.5 + d.y * 3) % 1, qq = q < 0 ? q + 1 : q;
      const a1 = (1 - qq) * (1 - qq), b1 = 2 * (1 - qq) * qq, c1 = qq * qq;
      const cx = a1 * d.x * W + b1 * mx + c1 * hx, cy = a1 * d.y * H + b1 * my + c1 * hy;
      x.fillStyle = k ? 'rgba(255,90,90,0.8)' : 'rgba(255,240,210,0.85)';
      x.fillRect(cx - u, cy - u, 2 * u, 2 * u);
    }
  }
  // Holo markers: a light column and a floating diamond above each district.
  for (const d of data.districts) {
    if (isHill(d) || d.state === 'fallen') continue;
    const col = d.state === 'hub' ? '#29f0ff' : colourOf(d);
    const a = d.state === 'locked' ? 0.35 : 0.8;
    const px = d.x * W, py = d.y * H, bob = Math.sin(t / 500 + d.x * 9) * 2 * u;
    const top = py - 44 * u + bob;
    const gcol = x.createLinearGradient(0, top, 0, py - 12 * u);
    gcol.addColorStop(0, rgba(col, 0)); gcol.addColorStop(1, rgba(col, 0.28 * a));
    x.fillStyle = gcol; x.fillRect(px - 3 * u, top, 6 * u, py - 12 * u - top);
    x.strokeStyle = rgba(col, a); x.lineWidth = 1.5 * u;
    x.beginPath(); x.moveTo(px, top - 6 * u); x.lineTo(px + 5 * u, top); x.lineTo(px, top + 6 * u); x.lineTo(px - 5 * u, top); x.closePath(); x.stroke();
    x.fillStyle = rgba(col, 0.25 * a); x.fill();
  }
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
      // a dead Howl beacon: a broken grey mast, its lamp dark, a little smoke (art batch I)
      x.fillStyle = '#3a4258'; x.fillRect(px - 2 * u, py - 4 * u, 4 * u, 8 * u);
      x.beginPath(); x.moveTo(px - 2 * u, py - 4 * u); x.lineTo(px + u, py - 9 * u); x.lineTo(px + 2 * u, py - 4 * u); x.fill();
      x.fillStyle = '#1a1e2a'; x.fillRect(px - u, py - 12 * u, 2 * u, 2 * u);
      for (let k = 0; k < 3; k++) {
        const q = ((t / 2400) + k / 3) % 1;
        x.fillStyle = `rgba(110,120,140,${0.35 * (1 - q)})`;
        x.beginPath(); x.arc(px + 2 * u + q * 6 * u, py - 10 * u - q * 14 * u, (1.5 + q * 2.5) * u, 0, Math.PI * 2); x.fill();
      }
      x.strokeStyle = '#4dff88'; x.lineWidth = 1.5 * u;   // small "taken" tick on the ring
      x.beginPath(); x.moveTo(px + 9 * u, py - 9 * u); x.lineTo(px + 11 * u, py - 7 * u); x.lineTo(px + 15 * u, py - 12 * u); x.stroke();
    } else if (dim) {
      // padlock with the level it opens at
      x.strokeStyle = rgba(col, 0.7); x.lineWidth = 1.5 * u;
      x.beginPath(); x.arc(px, py - 2 * u, 3 * u, Math.PI, 0); x.stroke();
      x.fillStyle = rgba(col, 0.7); x.fillRect(px - 4.5 * u, py - 2 * u, 9 * u, 7 * u);
      if (d.level) {
        const fs = Math.round(Math.max(8 * u, 8 * DPR));
        x.font = `bold ${fs}px ${FONT}`; x.textAlign = 'center';
        const txt = `LV${d.level}`, tw = x.measureText(txt).width + 6 * u;
        const bx = px + 10 * u, by = py - 16 * u;
        x.fillStyle = '#ffe14d'; x.fillRect(bx - tw / 2, by - fs * 0.6, tw, fs * 1.2);
        x.fillStyle = '#05060c'; x.fillText(txt, bx, by + fs * 0.35);
      }
    } else {
      x.fillStyle = col; x.fillRect(px - 2 * u, py - 8 * u, 4 * u, 12 * u); // tower
      // the live Howl beacon: a red lamp that blinks with a halo
      const on = Math.sin(t / 260 + px) > 0;
      if (on) { x.fillStyle = 'rgba(255,51,85,0.35)'; x.beginPath(); x.arc(px, py - 10 * u, 4 * u, 0, Math.PI * 2); x.fill(); }
      x.fillStyle = on ? '#ff3355' : '#5a1020'; x.fillRect(px - u, py - 11 * u, 2 * u, 2 * u);
    }
    const sub = d.state === 'fallen' ? 'FALLEN · DARK' : dim ? (d.level ? `LOCKED · LV ${d.level}` : 'LOCKED') : d.tower ? 'OPEN' : `${d.missions || 0} job${d.missions === 1 ? '' : 's'}`;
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
