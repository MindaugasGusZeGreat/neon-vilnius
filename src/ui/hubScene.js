// The safehouse: an old brick workshop in an Užupis back courtyard, drawn as
// an isometric cutaway (owner pick, M3: concept C; batch G: bigger, industrial
// but homey). Double height: the bed on a loft along the back wall with the
// crafting bench (your skeleton on its stand) underneath, a PC corner with a
// wall of screens by a tall factory window, Lizdeika's holo map table in the
// middle, the locker by the stair, the roller door out to the rainy courtyard.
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
const K = 3.7;          // art pixels per grid unit across
const CX = 66, CY = 118; // where grid (0,0,0) lands
const P = (u, v, z) => [CX + (u - v) * K, CY + (u + v) * K / 2 - z];

// Each station: its object's box in grid units (u right-down, v left-down,
// z up in art pixels) for the highlight, colour, and the label for the button.
const STATION_DEFS = [
  { id: 'locker', label: 'LOCKER · GEAR', c: '#ff9a2b', box: [1.2, 0.6, 3.8, 2.8, 0, 24] },
  { id: 'pc', label: 'PC · NET', c: '#3dffc8', box: [1.2, 3.2, 4.2, 9, 0, 36] },
  { id: 'bench', label: 'BENCH · CRAFT', c: '#29f0ff', box: [12, 1.2, 20, 4.6, 0, 24] },
  { id: 'map', label: 'MAP · JOBS', c: '#ff4fa3', box: [9.2, 9.3, 13.8, 13.1, 0, 26] },
  { id: 'bed', label: 'BED · REST', c: '#9b5cff', box: [12.4, 1.2, 21.5, 5, 33, 44] },
];

/** Screen bounding box (art pixels) of a grid box. */
function boxRect([u0, v0, u1, v1, z0, z1]) {
  const pts = [P(u0, v0, z1), P(u1, v0, z1), P(u1, v0, z0), P(u1, v1, z0), P(u0, v1, z0), P(u0, v1, z1)];
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/**
 * Station hit rectangles as fractions of the scene box: each object's outline
 * with a little margin, at least 28x28 art pixels (44 CSS px on a 320x568
 * phone, where the scene is about 240 px wide), and trimmed so no two overlap.
 */
export const HUB_STATIONS = (() => {
  const rs = STATION_DEFS.map((d) => {
    const r = boxRect(d.box);
    r.x0 -= 2; r.y0 -= 3; r.x1 += 2; r.y1 += 2;
    for (const [a, b] of [['x0', 'x1'], ['y0', 'y1']]) {
      const need = 28 - (r[b] - r[a]);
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
  // A window in the back-right wall (plane v = 0) or the back-left wall (plane u = 0).
  const winBR = (u0, u1, z0, z1, glass, frame) => {
    quad([P(u0, 0.95, z0), P(u1, 0.95, z0), P(u1, 0.95, z1), P(u0, 0.95, z1)], glass);
    for (let u = u0; u <= u1 + 0.01; u += (u1 - u0) / 3) lineUV(P(u, 0.95, z0), P(u, 0.95, z1), frame);
    for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 3) lineUV(P(u0, 0.95, z), P(u1, 0.95, z), frame);
  };
  const winBL = (v0, v1, z0, z1, glass, frame) => {
    quad([P(0.95, v0, z0), P(0.95, v1, z0), P(0.95, v1, z1), P(0.95, v0, z1)], glass);
    for (let v = v0; v <= v1 + 0.01; v += (v1 - v0) / 3) lineUV(P(0.95, v, z0), P(0.95, v, z1), frame);
    for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 4) lineUV(P(0.95, v0, z), P(0.95, v1, z), frame);
  };

  // Sky and the old town beyond: bell towers, roofs, the Howl's far red light.
  const sky = x.createLinearGradient(0, 0, 0, 110);
  sky.addColorStop(0, '#05040a'); sky.addColorStop(1, '#1a0f1c');
  x.fillStyle = sky; x.fillRect(0, 0, HUB_W, HUB_H);
  glow(122, 14, 26, '255,51,85', 0.2);
  R(121, 8, 2, 22, '#140c14'); R(122, 6, 1, 2, '#ff3355');
  for (const [rx, ry, rw] of [[0, 66, 18], [14, 58, 16], [30, 62, 14], [44, 54, 12], [56, 60, 18], [74, 64, 20], [92, 56, 14], [104, 62, 16], [118, 54, 18], [134, 60, 18]]) {
    R(rx, ry, rw, 120 - ry, '#0f0a12');
    for (let i = 0; i < rw / 4; i++) if (r() < 0.4) R(rx + 1 + Math.floor(r() * (rw - 2)), ry + 3 + Math.floor(r() * 18), 1, 1, r() < 0.7 ? '#ffb060' : '#ff4fa3');
  }
  for (const [tx, ty] of [[24, 36], [100, 40]]) {
    R(tx, ty, 6, 80, '#120c14'); R(tx + 1, ty - 6, 4, 6, '#120c14'); R(tx + 2, ty - 10, 2, 4, '#120c14'); R(tx + 2.5, ty - 13, 1, 3, '#2a2030');
    R(tx + 2, ty + 8, 2, 3, '#3a2a1c');
  }

  // Courtyard: wet cobbles and a puddle with the sign's reflection.
  quad([P(-3, -3, 0), P(26, -3, 0), P(26, 20, 0), P(-3, 20, 0)], '#140e12');
  for (let i = 0; i < 260; i++) { const [a, b] = P(-3 + r() * 29, -3 + r() * 23, 0); R(a, b, 2, 1, r() < 0.5 ? '#1d1519' : '#0f0a0d'); }
  quad([P(23, 13, 0), P(25.5, 13, 0), P(25.5, 17, 0), P(23, 17, 0)], '#0a1820');
  { const [a, b] = P(24.2, 15, 0); R(a - 3, b - 1, 6, 1, 'rgba(255,79,163,0.55)'); }

  // ---- the building: an old brick workshop, double height, front cut away
  const BW = 22, BD = 16, TOP = 84;
  box(0, 0, BW, 1, 0, TOP, '#3a2630', '#2e1d25', '#24161c');
  box(0, 0, 1, BD, 0, TOP, '#3a2630', '#2a1a22', '#24161c');
  // brick below, painted steel sheet above (the loft level)
  for (let z = 3; z < 30; z += 3) {
    lineUV(P(1, 1, z), P(BW, 1, z), '#24161c');
    lineUV(P(1, 1, z), P(1, BD, z), '#20131a');
    for (let u = 1 + ((z / 3) % 2); u < BW; u += 2) R(...P(u, 1, z + 2), 1, 2, '#24161c');
  }
  quad([P(1, 1, 30), P(BW, 1, 30), P(BW, 1, TOP), P(1, 1, TOP)], '#3a2c36');
  quad([P(1, 1, 30), P(1, BD, 30), P(1, BD, TOP), P(1, 1, TOP)], '#30232c');
  for (let u = 2; u < BW; u += 1.5) lineUV(P(u, 1, 31), P(u, 1, TOP - 1), '#33262f');   // corrugated ribs
  for (let v = 2; v < BD; v += 1.5) lineUV(P(1, v, 31), P(1, v, TOP - 1), '#2a1e27');

  // tall factory window in the left wall (night blue), behind the PC desk
  winBL(3.2, 8.6, 14, 66, '#12304a', '#0a1622');
  for (let i = 0; i < 14; i++) { const [a, b] = P(0.95, 3.6 + r() * 4.6, 16 + r() * 48); R(a, b, 1, 2, 'rgba(160,210,255,0.35)'); } // rain on glass
  { const [a, b] = P(1, 6, 34); glow(a + 8, b + 6, 26, '80,160,255', 0.16); }
  // loft window in the back wall, warm, above the bed
  winBR(14, 21, 40, 68, '#ffb060', '#6a3a20');
  { const [a, b] = P(17.5, 1, 52); glow(a, b + 8, 28, '255,176,96', 0.25); }

  // roller door in the left wall, hazard stripes
  quad([P(1, 10.5, 0), P(1, 15.5, 0), P(1, 15.5, 22), P(1, 10.5, 22)], '#3a4152');
  for (let z = 2; z < 22; z += 2) lineUV(P(1, 10.5, z), P(1, 15.5, z), '#2a2f3c');
  for (let v = 10.5; v < 15.5; v += 1) R(...P(1, v + 0.5, 22), 2, 2, (Math.floor(v) % 2) ? '#ffb02b' : '#141016');

  // floor: polished concrete, oil stains, a warm rug in the living corner
  box(0, 0, BW, BD, 0, 1, '#1c1820', '#141016', '#100c12');
  for (let i = 0; i < 50; i++) { const [a, b] = P(1 + r() * 20, 1 + r() * 14, 1); R(a, b, 2, 1, '#241e28'); }
  quad([P(8, 8.5, 1), P(15, 8.5, 1), P(15, 14, 1), P(8, 14, 1)], '#3a1c2c');
  quad([P(8.6, 9.1, 1), P(14.4, 9.1, 1), P(14.4, 13.4, 1), P(8.6, 13.4, 1)], '#4a2438');
  for (let u = 9; u < 14.5; u += 1.4) lineUV(P(u, 9.1, 1), P(u, 13.4, 1), '#5a2c44');

  // pegboard of tools on the back wall, in the crafting corner under the loft
  quad([P(12, 1, 10), P(21, 1, 10), P(21, 1, 27), P(12, 1, 27)], '#4a3a30');
  for (let i = 0; i < 12; i++) { const [a, b] = P(12.5 + i * 0.7, 1, 14 + (i % 3) * 4); R(a, b, 1, 4 + (i % 2) * 2, i % 3 ? '#a6b4ca' : '#ff9a2b'); }

  // overhead crane rail along the back wall, a chain hoist hanging from it
  lineUV(P(1, 1.6, 76), P(BW, 1.6, 76), '#6a5a40');
  lineUV(P(1, 1.8, 75), P(BW, 1.8, 75), '#3a3024');
  for (let u = 3; u < BW; u += 4) R(...P(u, 1.6, 77), 1, 2, '#ffb02b');
  { const [a, b] = P(8, 1.7, 75); lineUV([a, b], [a, b + 22], '#7a7a8a'); R(a - 1, b + 22, 3, 2, '#ffb02b'); R(a - 1, b + 24, 1, 2, '#ffb02b'); }

  // locker (gear) in the back-left corner, amber status light
  box(1.2, 0.6, 3.8, 2.8, 0, 24, '#56627e', '#3e4862', '#2e364a');
  lineUV(P(3.8, 1.7, 2), P(3.8, 1.7, 23), '#232a3a');
  { const [a, b] = P(3.8, 1.1, 18); R(a + 1, b, 1, 2, '#ff9a2b'); glow(a + 1, b + 1, 6, '255,154,43', 0.6); }

  // stair up along the back wall to the loft
  for (let k = 0; k < 8; k++) box(5.6 + k * 0.55, 1, 6.2 + k * 0.55, 3, k * 3.9, k * 3.9 + 2, '#5a4a40', '#3e3028', '#32261e');
  lineUV(P(5.6, 3, 8), P(10, 3, 38), '#6a5a60');

  // crafting bench under the loft, the skeleton on its stand under a cyan lamp
  box(12, 1.2, 20, 4.6, 0, 8, '#6a4a30', '#4a3424', '#3a2818');
  for (let u = 13; u < 19.5; u += 1.5) { const [a, b] = P(u, 2.5, 8); R(a, b - 1, 2, 1, u % 3 ? '#8a99b6' : '#ffb02b'); }
  box(15.5, 2.4, 16.5, 3.4, 8, 10, '#3a4152', '#2a2f3c', '#222632');
  box(15.8, 2.7, 16.2, 3.1, 10, 15, '#8a99b6', '#6a7ca4', '#4a5878');
  {
    const [a, b] = P(16, 2.9, 15);
    R(a - 2, b - 14, 4, 4, '#c8d4ea'); R(a - 1, b - 13, 1, 1, '#29f0ff'); R(a + 1, b - 13, 1, 1, '#29f0ff');
    R(a - 3, b - 9, 6, 6, '#a6b4ca'); for (let k = 0; k < 3; k++) R(a - 3, b - 8 + k * 2, 6, 1, '#6a7ca4');
    R(a - 5, b - 9, 2, 6, '#8a99b6'); R(a + 3, b - 9, 2, 6, '#8a99b6');
    R(a - 5, b - 9, 1, 1, '#29f0ff'); R(a + 4, b - 9, 1, 1, '#29f0ff');
    R(a - 1, b - 3, 2, 3, '#8a99b6');
    glow(a, b - 8, 18, '41,240,255', 0.4);
  }
  { const [a, b] = P(16, 2.9, 29); R(a - 2, b, 4, 1, '#29f0ff'); glow(a, b + 2, 10, '41,240,255', 0.3); }

  // ---- the loft: a steel mezzanine along the back wall, open to the room
  for (const u of [10.2, 15.8, 21.4]) box(u, 6, u + 0.6, 6.6, 0, 30, '#5a6680', '#3e4862', '#2a3246');
  box(10, 0, BW, 6.5, 30, 33, '#4a3438', '#2e1d24', '#22161b');
  box(10, 6.2, BW, 6.7, 27, 30, '#4a5670', '#3a4458', '#2a3246');          // I-beam
  for (let u = 10.6; u < BW; u += 1.2) R(...P(u, 6.7, 28.5), 1, 1, '#8a99b6');   // rivets
  for (let v = 1.5; v < 6.5; v += 1.2) lineUV(P(10, v, 33), P(BW, v, 33), '#3e2a2e');
  // bed under the window: purple blanket, pillows, a cat asleep on it
  box(15, 1.2, 21.5, 5, 33, 37, '#6a5a7a', '#4a3a5a', '#3a2a4a');
  box(20.2, 1.2, 21.5, 5, 37, 40, '#8a7aa0', '#6a5a80', '#5a4a6a');
  box(15.2, 1.4, 20.2, 4.8, 37, 38, '#9b5cff', '#6a3ad0', '#5a2ab0');
  { const [a, b] = P(17, 3, 38); R(a - 2, b - 2, 4, 2, '#1a1418'); R(a + 1, b - 3, 2, 1, '#1a1418'); R(a + 2, b - 3, 1, 1, '#3dffc8'); }
  // bedside crate with a lamp, a plant
  box(12.4, 1.4, 14.2, 3, 33, 37, '#6a4a30', '#4a3424', '#3a2818');
  { const [a, b] = P(13.3, 2.2, 37); R(a, b - 3, 2, 3, '#ffd9a0'); glow(a + 1, b - 2, 10, '255,200,130', 0.35); }
  box(10.6, 1.2, 11.8, 2.4, 33, 36, '#5a3a2a', '#3e281c', '#2e1e14');
  { const [a, b] = P(11.2, 1.8, 36); R(a - 2, b - 5, 5, 4, '#2e6a3a'); R(a - 1, b - 7, 2, 2, '#3e8a4a'); }
  // railing with string lights along the loft edge
  lineUV(P(10, 6.5, 40), P(BW, 6.5, 40), '#6a5a60');
  for (let u = 10.5; u < BW; u += 2.3) lineUV(P(u, 6.5, 33), P(u, 6.5, 40), '#4a3a40');
  for (let u = 10.5; u < BW; u += 1.1) { const [a, b] = P(u, 6.5, 41 - Math.sin((u - 10) * 1.4) * 1.2); R(a, b, 1, 1, ['#ffd9a0', '#ff4fa3', '#29f0ff'][Math.floor(u * 3) % 3]); }

  // ---- PC corner by the tall window: a wall of screens, a desk, a chair
  box(1.2, 3.2, 4.2, 9, 0, 11, '#2a2f3c', '#20242e', '#181b24');        // desk
  const scr = [['#0a2a2a', '#3dffc8'], ['#1a0a2a', '#ff4fa3'], ['#0a1a2a', '#29f0ff'], ['#2a1a0a', '#ffb02b'], ['#0a2a2a', '#3dffc8'], ['#14102a', '#9b5cff']];
  let si = 0;
  for (const [v0, v1, z0, z1] of [[3.6, 6, 13, 21], [6.3, 8.7, 13, 21], [3.6, 6, 22.5, 29], [6.3, 8.7, 22.5, 29], [4.4, 7.9, 30.5, 36], [2.2, 3.4, 15, 24]]) {
    const [bg, fg] = scr[si++ % scr.length];
    quad([P(1.3, v0, z0), P(1.3, v1, z0), P(1.3, v1, z1), P(1.3, v0, z1)], '#06070c');
    quad([P(1.35, v0 + 0.2, z0 + 1), P(1.35, v1 - 0.2, z0 + 1), P(1.35, v1 - 0.2, z1 - 1), P(1.35, v0 + 0.2, z1 - 1)], bg);
    for (let k = 0; k < 3; k++) lineUV(P(1.35, v0 + 0.4, z0 + 2 + k * 2), P(1.35, v0 + 0.4 + (v1 - v0 - 0.8) * (0.4 + ((k * 7 + si) % 5) / 8), z0 + 2 + k * 2), fg);
  }
  { const [a, b] = P(1.5, 6, 22); glow(a + 4, b + 4, 22, '61,255,200', 0.22); }
  box(2, 4.5, 3.4, 7.5, 11, 12, '#3a4152', '#2a2f3c', '#222632');        // keyboard
  // chair: seat, back, a cushion in pink
  box(5, 5.2, 6.8, 7, 7, 9, '#3a2a3a', '#2a1e2a', '#20161f');
  box(6.5, 5.2, 7, 7, 9, 18, '#3a2a3a', '#2a1e2a', '#20161f');
  box(5.1, 5.4, 6.5, 6.8, 9, 10, '#ff4fa3', '#c01c9c', '#7a1060');
  lineUV(P(5.9, 6.1, 7), P(5.9, 6.1, 1), '#4a4a5a');

  // ---- holo map table in the middle of the room, Lizdeika's city hologram
  box(9.5, 9.6, 13.5, 12.8, 0, 9, '#3a4152', '#2a2f3c', '#20242e');
  box(9.2, 9.3, 13.8, 13.1, 9, 10, '#5a6680', '#3e4862', '#2e364a');
  {
    const [a, b] = P(11.5, 11.2, 10);
    glow(a, b - 6, 18, '255,79,163', 0.3);
    for (let k = 0; k < 11; k++) R(a - 10 + k * 2, b - 3 - ((k * 37) % 9), 1, 3 + ((k * 37) % 9), k === 5 ? '#ff3355' : (k % 2 ? '#ff4fa3' : '#29f0ff'));
    R(a - 11, b - 1, 22, 1, 'rgba(255,79,163,0.6)');
    R(a - 1, b - 16, 2, 2, '#ff3355');
  }

  // crates by the roller door, a potted palm, hanging bulbs
  box(2, 13.5, 4.4, 15.8, 0, 6, '#6a4a30', '#4a3424', '#3a2818');
  box(2.4, 13.8, 4, 15.4, 6, 11, '#5a3e28', '#3e2c1c', '#2e2014');
  box(19.5, 12.5, 20.7, 13.7, 0, 4, '#5a3a2a', '#3e281c', '#2e1e14');
  { const [a, b] = P(20.1, 13.1, 4); R(a - 3, b - 9, 7, 6, '#2e6a3a'); R(a - 1, b - 12, 3, 3, '#3e8a4a'); R(a, b - 3, 1, 3, '#2e4a2a'); }
  for (const [u, v, z] of [[7, 8, 58], [16, 10, 60]]) { const [a, b] = P(u, v, z); lineUV([a + 0.5, b - 8], [a + 0.5, b], '#2a2030'); R(a, b, 2, 2, '#ffd9a0'); glow(a + 1, b + 1, 24, '255,200,130', 0.18); }

  // roof edge, antenna, dish; neon sign on the back wall's outside
  box(0, 0, BW, 1, TOP, TOP + 3, '#4a3438', '#2a1a20', '#20141a');
  box(0, 0, 1, BD, TOP, TOP + 3, '#4a3438', '#2a1a20', '#20141a');
  { const [a, b] = P(4, 0.5, TOP + 3); lineUV([a, b], [a, b - 12], '#3a3040'); R(a - 2, b - 12, 5, 1, '#3a3040'); R(a, b - 13, 1, 1, '#ff3355'); }
  { const [a, b] = P(17, 0.5, TOP + 3); R(a - 3, b - 6, 6, 4, '#4a5670'); R(a - 2, b - 5, 4, 2, '#6a7ca4'); }
  { const [a, b] = P(BW, 0.5, 52); R(a + 1, b - 1, 4, 12, '#2a1020'); R(a + 2, b, 2, 10, '#ff4fa3'); glow(a + 3, b + 5, 12, '255,79,163', 0.45); }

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
    const [a, bb] = P(7, 8, 58);
    x.fillStyle = 'rgba(5,4,10,0.25)';
    x.fillRect(ox + (a - 20) * s, oy + (bb - 12) * s, 40 * s, 40 * s);
  }
}
