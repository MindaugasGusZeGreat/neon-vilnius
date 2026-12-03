// The safehouse: an Užupis garage-flat in a back courtyard, drawn as an
// isometric cutaway (owner pick, M3: concept C). A double-height garage (locker, repair
// bench with your skeleton on its stand) with the flat on a mezzanine at the
// back (Lizdeika's map table, bed under the window), rainy courtyard and old-town roofs around it.
//
// Pure drawing: no game logic. The screen code (src/main.js) puts tappable
// buttons over HUB_STATIONS and calls drawHub() again when something changes
// (pass opts.t every frame if you want the rain and lights to move).
//
// The scene is painted at 150x200 "art pixels" and scaled up with crisp
// nearest-neighbour pixels, centred in the canvas ("contain"). Station
// rectangles are fractions of that 150x200 scene box: give the canvas a 3:4
// shape (CSS aspect-ratio: 3 / 4) and they are fractions of the canvas too.
// For any other shape use hubStationRect() / hubHit(), which allow for the
// letterbox.

export const HUB_W = 150;
export const HUB_H = 200;
const K = 3.4;          // art pixels per grid unit across
const CX = 68, CY = 120; // where grid (0,0,0) lands
const P = (u, v, z) => [CX + (u - v) * K, CY + (u + v) * K / 2 - z];

// Each station: its object's box in grid units (u right-down, v left-down,
// z up in art pixels) for the highlight, colour, and the label for the button.
const STATION_DEFS = [
  { id: 'locker', label: 'LOCKER · GEAR', c: '#ff9a2b', box: [1.2, 6.5, 4.2, 10.5, 0, 22] },
  { id: 'bench', label: 'BENCH · REPAIR', c: '#29f0ff', box: [8, 9, 15, 12.5, 0, 24] },
  { id: 'map', label: 'MAP · JOBS', c: '#ff4fa3', box: [3, 1.6, 9, 5, 33, 50] },
  { id: 'bed', label: 'BED · REST', c: '#9b5cff', box: [12, 1.2, 18.5, 5, 33, 44] },
];

/** Screen bounding box (art pixels) of a grid box. */
function boxRect([u0, v0, u1, v1, z0, z1]) {
  const pts = [P(u0, v0, z1), P(u1, v0, z1), P(u1, v0, z0), P(u1, v1, z0), P(u0, v1, z0), P(u0, v1, z1)];
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/**
 * Station hit rectangles as fractions of the scene box: each object's outline
 * with a little margin, at least 22x22 art pixels (44 CSS px on a 320 px
 * phone), and trimmed so no two overlap.
 */
export const HUB_STATIONS = (() => {
  const rs = STATION_DEFS.map((d) => {
    const r = boxRect(d.box);
    r.x0 -= 2; r.y0 -= 3; r.x1 += 2; r.y1 += 2;
    for (const [a, b] of [['x0', 'x1'], ['y0', 'y1']]) {
      const need = 22 - (r[b] - r[a]);
      if (need > 0) { r[a] -= need / 2; r[b] += need / 2; }
    }
    return r;
  });
  // Split overlaps along the axis where they overlap least.
  for (let i = 0; i < rs.length; i++) {
    for (let j = i + 1; j < rs.length; j++) {
      const a = rs[i], b = rs[j];
      const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      if (ox <= 0 || oy <= 0) continue;
      if (ox < oy) {
        const [l, r] = a.x0 < b.x0 ? [a, b] : [b, a];
        const m = (Math.max(a.x0, b.x0) + Math.min(a.x1, b.x1)) / 2;
        l.x1 = m; r.x0 = m;
      } else {
        const [t, d] = a.y0 < b.y0 ? [a, b] : [b, a];
        const m = (Math.max(a.y0, b.y0) + Math.min(a.y1, b.y1)) / 2;
        t.y1 = m; d.y0 = m;
      }
    }
  }
  const f = (n) => Math.round(n * 1000) / 1000;
  return STATION_DEFS.map((d, i) => {
    const r = rs[i];
    return { id: d.id, label: d.label, color: d.c, x: f(r.x0 / HUB_W), y: f(r.y0 / HUB_H), w: f((r.x1 - r.x0) / HUB_W), h: f((r.y1 - r.y0) / HUB_H) };
  });
})();

/** Where the scene sits inside the canvas, in CSS pixels. */
export function hubSceneBox(canvas) {
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  const s = Math.min(cw / HUB_W, ch / HUB_H);
  return { x: (cw - HUB_W * s) / 2, y: (ch - HUB_H * s) / 2, w: HUB_W * s, h: HUB_H * s, scale: s };
}

/** A station's rectangle in CSS pixels inside the canvas. */
export function hubStationRect(canvas, id) {
  const st = HUB_STATIONS.find((s) => s.id === id);
  if (!st) return null;
  const b = hubSceneBox(canvas);
  return { x: b.x + st.x * b.w, y: b.y + st.y * b.h, w: st.w * b.w, h: st.h * b.h };
}

/** The station id under a point (CSS pixels from the canvas's top-left), or null. */
export function hubHit(canvas, px, py) {
  for (const st of HUB_STATIONS) {
    const r = hubStationRect(canvas, st.id);
    if (px >= r.x && py >= r.y && px < r.x + r.w && py < r.y + r.h) return st.id;
  }
  return null;
}

// ------------------------------------------------------------------ painting

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function paint(hot) {
  const c = document.createElement('canvas');
  c.width = HUB_W; c.height = HUB_H;
  const x = c.getContext('2d');
  const r = rng(23);
  const R = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(Math.floor(a), Math.floor(b), w, h); };
  const quad = (pts, col) => { x.fillStyle = col; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill(); };
  const box = (u0, v0, u1, v1, z0, z1, top, left, right) => {
    quad([P(u0, v1, z0), P(u1, v1, z0), P(u1, v1, z1), P(u0, v1, z1)], left);
    quad([P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1)], right);
    quad([P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1)], top);
  };
  const glow = (cx, cy, rad, rgb, a) => {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  };
  const lineUV = (a, b, col) => { const [x0, y0] = a, [x1, y1] = b; const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))); for (let i = 0; i <= n; i++) R(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, 1, 1, col); };

  // Sky and the old town beyond: baroque bell towers, roofs, a far red light (the Howl).
  const sky = x.createLinearGradient(0, 0, 0, 120);
  sky.addColorStop(0, '#05040a'); sky.addColorStop(1, '#1a0f1c');
  x.fillStyle = sky; x.fillRect(0, 0, HUB_W, HUB_H);
  glow(118, 16, 30, '255,51,85', 0.18);
  R(117, 10, 2, 22, '#140c14'); R(118, 8, 1, 2, '#ff3355');                  // the Howl tower far off
  const roofs = [[0, 78, 18], [14, 70, 16], [28, 74, 14], [40, 64, 10], [50, 72, 18], [66, 76, 20], [84, 68, 14], [96, 74, 16], [110, 66, 18], [126, 72, 24]];
  for (const [rx, ry, rw] of roofs) {
    R(rx, ry, rw, 120 - ry, '#0f0a12');
    for (let i = 0; i < rw / 4; i++) if (r() < 0.35) R(rx + 1 + Math.floor(r() * (rw - 2)), ry + 3 + Math.floor(r() * 20), 1, 1, r() < 0.7 ? '#ffb060' : '#ff4fa3');
  }
  // two church bell towers (Užupis skyline), onion tops
  for (const [tx, ty] of [[34, 44], [92, 50]]) {
    R(tx, ty, 6, 80, '#120c14'); R(tx + 1, ty - 6, 4, 6, '#120c14'); R(tx + 2, ty - 10, 2, 4, '#120c14'); R(tx + 2.5, ty - 13, 1, 3, '#2a2030');
    R(tx + 2, ty + 8, 2, 3, '#3a2a1c');
  }

  // Courtyard: cobbles, a puddle with the sign's reflection, a laundry line.
  quad([P(-7, -5, 0), P(27, -5, 0), P(27, 24, 0), P(-7, 24, 0)], '#140e12');
  for (let i = 0; i < 320; i++) { const [a, b] = P(-7 + r() * 34, -5 + r() * 29, 0); R(a, b, 2, 1, r() < 0.5 ? '#1d1519' : '#0f0a0d'); }
  quad([P(20, 15, 0), P(25, 15, 0), P(25, 20, 0), P(20, 20, 0)], '#0a1820');
  { const [a, b] = P(22.5, 17.5, 0); R(a - 3, b - 1, 6, 1, 'rgba(255,79,163,0.55)'); R(a - 1, b + 1, 3, 1, 'rgba(255,79,163,0.35)'); }

  // The building. Back walls are kept, the front is cut away.
  const BR = ['#3a2630', '#2e1d25', '#24161c'];
  box(0, 0, 20, 1, 0, 64, BR[0], BR[1], BR[2]);   // back wall
  box(0, 0, 1, 16, 0, 64, BR[0], '#2a1a22', BR[2]); // left wall
  // brick courses on the inside of the garage walls, plaster upstairs
  for (let z = 3; z < 30; z += 3) {
    lineUV(P(1, 1, z), P(20, 1, z), '#24161c');
    lineUV(P(1, 1, z), P(1, 16, z), '#20131a');
    for (let u = 1 + ((z / 3) % 2); u < 20; u += 2) R(...P(u, 1, z + 2), 1, 2, '#24161c');
  }
  quad([P(1, 1, 33), P(20, 1, 33), P(20, 1, 64), P(1, 1, 64)], '#3e2c34');
  quad([P(1, 1, 33), P(1, 16, 33), P(1, 16, 64), P(1, 1, 64)], '#33232b');
  box(0, 0, 20, 16, 0, 1, '#1a161e', '#141016', '#100c12');      // garage floor
  for (let i = 0; i < 40; i++) { const [a, b] = P(1 + r() * 18, 1 + r() * 14, 1); R(a, b, 2, 1, '#221c26'); } // oil stains
  { const [a, b] = P(9, 8, 1); R(a - 4, b, 8, 2, '#0e0b10'); }

  // --- garage: roller door in the left wall (the way out), hazard stripes
  quad([P(1, 11, 0), P(1, 15.5, 0), P(1, 15.5, 22), P(1, 11, 22)], '#3a4152');
  for (let z = 2; z < 22; z += 2) lineUV(P(1, 11, z), P(1, 15.5, z), '#2a2f3c');
  for (let v = 11; v < 15.5; v += 1) R(...P(1, v + 0.5, 22), 2, 2, (v % 2) ? '#ffb02b' : '#141016');

  // --- the flat: a mezzanine over the back of the garage (cut open at the front)
  box(0, 0, 20, 6, 30, 33, '#4a3438', '#2e1d24', '#22161b');
  for (let v = 2; v < 6; v += 1.5) lineUV(P(1, v, 33), P(20, v, 33), '#3e2a2e');
  for (let u = 2; u < 20; u += 3) R(...P(u, 6, 31), 1, 1, '#ffb060');         // fairy lights under the edge

  // Lizdeika's screen on the left wall, beside the map table
  quad([P(1, 1.5, 42), P(1, 5.5, 42), P(1, 5.5, 53), P(1, 1.5, 53)], '#0a2a2a');
  for (let i = 0; i < 4; i++) lineUV(P(1, 2, 45 + i * 2), P(1, 2.6 + (i * 5) % 3, 45 + i * 2), '#3dffc8');
  { const [a, b] = P(1, 3.5, 48); glow(a, b, 10, '61,255,200', 0.3); }

  // map table (jobs) with Lizdeika's city hologram hovering over it
  box(3, 1.6, 9, 5, 33, 39, '#c8b890', '#7a6a50', '#5a4a38');
  {
    const [a, b] = P(6, 3.3, 39);
    glow(a, b - 5, 16, '255,79,163', 0.3);
    for (let k = 0; k < 9; k++) R(a - 8 + k * 2, b - 3 - ((k * 37) % 7), 1, 3 + ((k * 37) % 7), k === 4 ? '#ff3355' : (k % 2 ? '#ff4fa3' : '#29f0ff'));
    R(a - 9, b - 1, 18, 1, 'rgba(255,79,163,0.6)');
  }

  // bed along the back wall under a lit window, purple blanket
  quad([P(13, 1, 44), P(18, 1, 44), P(18, 1, 56), P(13, 1, 56)], '#ffb060');
  lineUV(P(15.5, 1, 44), P(15.5, 1, 56), '#5a3a20'); lineUV(P(13, 1, 50), P(18, 1, 50), '#5a3a20');
  { const [a, b] = P(15.5, 1, 50); glow(a, b + 6, 22, '255,176,96', 0.3); }
  box(12, 1.2, 18.5, 5, 33, 37, '#6a5a7a', '#4a3a5a', '#3a2a4a');
  box(17.3, 1.2, 18.5, 5, 37, 40, '#8a7aa0', '#6a5a80', '#5a4a6a');   // pillow end
  box(12.2, 1.4, 17.3, 4.8, 37, 38, '#9b5cff', '#6a3ad0', '#5a2ab0');

  // flat bulb
  { const [a, b] = P(10, 3, 58); lineUV([a + 0.5, b - 5], [a + 0.5, b], '#2a2030'); R(a, b, 2, 2, '#ffd9a0'); glow(a + 1, b + 1, 22, '255,200,130', 0.2); }

  // railing along the mezzanine's open edge
  lineUV(P(1, 6, 40), P(16.5, 6, 40), '#6a5a60');
  for (let u = 2; u < 17; u += 2.5) lineUV(P(u, 6, 33), P(u, 6, 40), '#4a3a40');

  // --- garage, in front: locker (gear) with an amber status light
  box(1.2, 6.5, 4.2, 10.5, 0, 22, '#56627e', '#3e4862', '#2e364a');
  lineUV(P(4.2, 8.5, 2), P(4.2, 8.5, 21), '#232a3a');
  { const [a, b] = P(4.2, 7.3, 16); R(a + 1, b, 1, 2, '#ff9a2b'); glow(a + 1, b + 1, 6, '255,154,43', 0.6); }
  { const [a, b] = P(4.2, 9.8, 12); R(a - 1, b, 2, 1, '#8a96b4'); }
  // tools hung on the locker's side
  for (let i = 0; i < 4; i++) { const [a, b] = P(1.6 + i * 0.7, 10.5, 18 - (i % 2) * 3); R(a, b, 1, 4, i % 2 ? '#a6b4ca' : '#ff9a2b'); }

  // stair up to the mezzanine, along the right side
  for (let k = 0; k < 8; k++) box(17, 13 - k * 0.9, 19.5, 13.9 - k * 0.9, k * 4, k * 4 + 2, '#5a4a40', '#3e3028', '#32261e');

  // repair bench with the skeleton on its stand, under a cyan lamp
  box(8, 9, 15, 12.5, 0, 8, '#6a4a30', '#4a3424', '#3a2818');
  for (let u = 9; u < 15; u += 1.5) { const [a, b] = P(u, 10, 8); R(a, b - 1, 2, 1, u % 3 ? '#8a99b6' : '#ffb02b'); }
  box(11, 10, 12, 11, 8, 10, '#3a4152', '#2a2f3c', '#222632');   // stand base
  box(11.3, 10.3, 11.7, 10.7, 10, 15, '#8a99b6', '#6a7ca4', '#4a5878');
  {
    // the skeleton: head, ribcage, arms, in steel with cyan joints
    const [a, b] = P(11.5, 10.5, 15);
    R(a - 2, b - 14, 4, 4, '#c8d4ea'); R(a - 1, b - 13, 1, 1, '#29f0ff'); R(a + 1, b - 13, 1, 1, '#29f0ff');
    R(a - 3, b - 9, 6, 6, '#a6b4ca'); for (let k = 0; k < 3; k++) R(a - 3, b - 8 + k * 2, 6, 1, '#6a7ca4');
    R(a - 5, b - 9, 2, 6, '#8a99b6'); R(a + 3, b - 9, 2, 6, '#8a99b6');
    R(a - 5, b - 9, 1, 1, '#29f0ff'); R(a + 4, b - 9, 1, 1, '#29f0ff');
    R(a - 1, b - 3, 2, 3, '#8a99b6');
    glow(a, b - 8, 18, '41,240,255', 0.4);
  }
  { const [a, b] = P(11.5, 10.5, 30); R(a - 2, b, 4, 1, '#29f0ff'); lineUV([a, b - 6], [a, b], '#3a4152'); }

  // garage bulb
  { const [a, b] = P(6, 12, 28); lineUV([a + 0.5, b - 6], [a + 0.5, b], '#2a2030'); R(a, b, 2, 2, '#ffd9a0'); glow(a + 1, b + 1, 24, '255,200,130', 0.2); }

  // roof edge, antenna, dish; neon sign and an outside stair on the right
  box(0, 0, 20, 1, 64, 67, '#4a3438', '#2a1a20', '#20141a');
  box(0, 0, 1, 16, 64, 67, '#4a3438', '#2a1a20', '#20141a');
  { const [a, b] = P(3, 0.5, 67); lineUV([a, b], [a, b - 14], '#3a3040'); R(a - 2, b - 14, 5, 1, '#3a3040'); R(a, b - 15, 1, 1, '#ff3355'); }
  { const [a, b] = P(15, 0.5, 67); R(a - 3, b - 6, 6, 4, '#4a5670'); R(a - 2, b - 5, 4, 2, '#6a7ca4'); }
  { const [a, b] = P(20, 1, 50); R(a + 1, b - 1, 10, 5, '#2a1020'); R(a + 2, b, 8, 3, '#ff4fa3'); glow(a + 6, b + 1, 14, '255,79,163', 0.45); }
  for (let k = 0; k < 10; k++) { const [a, b] = P(20.5 + k * 0.2, 4 + k * 0.9, k * 3.2); R(a, b, 3, 1, '#4a4a5a'); }

  // laundry line across the courtyard
  { const p0 = P(20, 1, 40), p1 = P(26, 12, 30); lineUV(p0, p1, '#2a2430'); for (let k = 1; k < 5; k++) { const t = k / 5; R(p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t + 1, 2, 3, ['#4a5670', '#6a3040', '#c8c0b0', '#3a4a3a'][k - 1]); } }

  // highlight the hot station: outline of its object plus a pulse of its colour
  const d = STATION_DEFS.find((s) => s.id === hot);
  if (d) {
    const [u0, v0, u1, v1, z0, z1] = d.box;
    const pts = [P(u0, v0, z1), P(u1, v0, z1), P(u1, v0, z0), P(u1, v1, z0), P(u0, v1, z0), P(u0, v1, z1)];
    const rr = boxRect(d.box);
    const rgb = [1, 3, 5].map((i) => parseInt(d.c.slice(i, i + 2), 16)).join(',');
    glow((rr.x0 + rr.x1) / 2, (rr.y0 + rr.y1) / 2, Math.max(rr.x1 - rr.x0, rr.y1 - rr.y0) * 0.8, rgb, 0.25);
    for (let i = 0; i < pts.length; i++) lineUV(pts[i], pts[(i + 1) % pts.length], d.c);
  }
  return c;
}

const cache = new Map();

/**
 * Draws the hub into the canvas, sized to its CSS box (sharp on high-DPI
 * screens). opts.hot: a station id to highlight. opts.t: time in ms, for
 * the rain and the flickering lights (optional).
 */
export function drawHub(canvas, opts = {}) {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  if (!cw || !ch) return;
  const W = Math.round(cw * dpr), H = Math.round(ch * dpr);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const key = opts.hot || '';
  if (!cache.has(key)) cache.set(key, paint(opts.hot));
  const art = cache.get(key);
  const x = canvas.getContext('2d');
  const b = hubSceneBox(canvas);
  // Letterbox: carry the scene's sky and ground colours out to the canvas edges.
  x.fillStyle = '#05040a'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#140e12'; x.fillRect(0, (b.y + b.h * 0.8) * dpr, W, H);
  x.imageSmoothingEnabled = false;
  x.drawImage(art, b.x * dpr, b.y * dpr, b.w * dpr, b.h * dpr);
  const t = opts.t;
  if (t == null) return;
  // Moving layer: rain streaks and a flickering garage bulb, in art pixels.
  const s = b.scale * dpr, ox = b.x * dpr, oy = b.y * dpr;
  x.fillStyle = 'rgba(255,190,170,0.22)';
  for (let i = 0; i < 70; i++) {
    const rx = (i * 53.7) % HUB_W, ry = ((i * 97.3) + t * 0.09 * (1 + (i % 3) * 0.3)) % HUB_H;
    x.fillRect(ox + Math.floor(rx) * s, oy + Math.floor(ry) * s, s, s * 3);
  }
  if (Math.sin(t / 97) + Math.sin(t / 61) > 1.6) {
    const [a, bb] = P(6, 12, 28);
    x.fillStyle = 'rgba(5,4,10,0.25)';
    x.fillRect(ox + (a - 20) * s, oy + (bb - 12) * s, 40 * s, 40 * s);
  }
}
