// Title / menu background (art batch H): Vilnius at night, 2089.
// A small pixel-art scene (W x H art px) composed every frame and shown
// cover-scaled with crisp pixels. Rain is drawn on top at screen resolution.
//   - three skyline layers drifting at different speeds (slow parallax)
//   - Gediminas Hill with the Iron Wolf's citadel; every few seconds the Howl
//     pulses out of it and the five relay towers answer, one after another
//   - flying traffic lanes with light trails, flickering neon signs, lit windows
//   - a wet street with reflections, rain, the odd far lightning flash
// prefers-reduced-motion: one still frame (no drift, rain, pulses or flashes),
// redrawn only when the canvas changes size.
// Pure drawing. startTitleBg(canvas) runs until the canvas leaves the page.

const W = 180, H = 300;
const HORIZON = 182;       // street level in art px
const LOOP = 2 * W;        // the skyline layers repeat every LOOP px

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** A repeating band of buildings with lit windows, LOOP px wide. */
function skylineLayer(seed, { minH, maxH, wMin, wMax, body, edge, lit, litRate, top = HORIZON }) {
  const c = document.createElement('canvas');
  c.width = LOOP; c.height = H;
  const x = c.getContext('2d');
  const r = rng(seed);
  const blocks = [];
  for (let px = -4; px < LOOP;) {
    const w = Math.round(wMin + r() * (wMax - wMin));
    const h = Math.round(minH + r() * (maxH - minH));
    blocks.push([px, w, h]);
    px += w + (r() < 0.3 ? 1 : 0);
  }
  for (const [bx, bw, bh] of blocks) {
    const y0 = top - bh;
    for (const off of [0, LOOP, -LOOP]) {   // draw wrapped copies so the loop is seamless
      x.fillStyle = body; x.fillRect(bx + off, y0, bw, bh);
      x.fillStyle = edge; x.fillRect(bx + off, y0, bw, 1); x.fillRect(bx + off, y0, 1, bh);
    }
    const rr = rng(bx * 31 + seed);
    // roof bits: antenna, water tank, setback
    if (rr() < 0.35) { x.fillStyle = edge; for (const off of [0, LOOP]) x.fillRect(bx + off + Math.floor(bw / 2), y0 - 4 - Math.floor(rr() * 6), 1, 6); }
    if (rr() < 0.25 && bw > 8) { x.fillStyle = body; for (const off of [0, LOOP]) x.fillRect(bx + off + 2, y0 - 3, bw - 4, 3); }
    for (let wy = y0 + 3; wy < top - 2; wy += 3) {
      for (let wx = bx + 2; wx < bx + bw - 1; wx += 2) {
        if (rr() < litRate) {
          x.fillStyle = lit[Math.floor(rr() * lit.length)];
          for (const off of [0, LOOP]) x.fillRect(wx + off, wy, 1, 1);
        }
      }
    }
  }
  return c;
}

function buildStatics() {
  // sky: deep violet into a pink smog glow at the horizon
  const sky = document.createElement('canvas'); sky.width = W; sky.height = H;
  const s = sky.getContext('2d');
  const g = s.createLinearGradient(0, 0, 0, HORIZON);
  g.addColorStop(0, '#04050b'); g.addColorStop(0.45, '#0f0a22'); g.addColorStop(0.8, '#2a0c33'); g.addColorStop(1, '#4a1240');
  s.fillStyle = g; s.fillRect(0, 0, W, HORIZON);
  // hazy moon behind the smog
  for (let rr = 16; rr > 0; rr--) { s.fillStyle = `rgba(255,190,220,${0.012 + (16 - rr) * 0.002})`; s.beginPath(); s.arc(138, 44, rr, 0, Math.PI * 2); s.fill(); }
  s.fillStyle = '#d9b8d0'; s.beginPath(); s.arc(138, 44, 7, 0, Math.PI * 2); s.fill();
  s.fillStyle = '#b392ad'; s.fillRect(135, 42, 2, 2); s.fillRect(140, 46, 2, 1);
  // a few stars that survive the smog
  const r = rng(7);
  for (let i = 0; i < 40; i++) { s.fillStyle = `rgba(200,210,255,${0.15 + r() * 0.35})`; s.fillRect(Math.floor(r() * W), Math.floor(r() * 90), 1, 1); }

  const far = skylineLayer(11, { minH: 30, maxH: 74, wMin: 6, wMax: 14, body: '#1a1036', edge: '#2a1a52', lit: ['#5a3a8a', '#7a4a9a'], litRate: 0.05, top: HORIZON - 6 });
  const mid = skylineLayer(23, { minH: 14, maxH: 46, wMin: 8, wMax: 18, body: '#120a22', edge: '#241640', lit: ['#ffb347', '#ffd27a', '#29f0ff', '#ff6ad5'], litRate: 0.12, top: HORIZON - 2 });
  const near = skylineLayer(37, { minH: 8, maxH: 30, wMin: 12, wMax: 24, body: '#0a0614', edge: '#1c1030', lit: ['#ffcf6a', '#ff9a2b', '#9af8ff'], litRate: 0.18, top: HORIZON + 4 });

  // Gediminas Hill and the Iron Wolf's citadel (static, centre-left)
  const hill = document.createElement('canvas'); hill.width = W; hill.height = H;
  const h = hill.getContext('2d');
  h.translate(0, -22);   // lift the hill so it clears the mid skyline
  h.fillStyle = '#0c0818';
  const hillPath = () => { h.beginPath(); h.moveTo(14, HORIZON + 22); h.quadraticCurveTo(40, 136, 62, 132); h.lineTo(86, 132); h.quadraticCurveTo(108, 136, 134, HORIZON + 22); };
  hillPath(); h.closePath(); h.fill();
  hillPath(); h.strokeStyle = 'rgba(255,43,214,0.45)'; h.lineWidth = 1; h.stroke();   // smog rim light
  h.fillStyle = '#1a1030'; h.fillRect(46, 140, 60, 1);
  for (const [tx, ty] of [[40, 152], [52, 144], [98, 146], [110, 160]]) { h.fillStyle = '#071008'; h.fillRect(tx, ty, 3, 4); h.fillRect(tx + 1, ty - 2, 1, 2); }
  // the citadel: old brick tower wrapped in black glass, with a spire
  h.fillStyle = '#16102a'; h.fillRect(64, 112, 18, 20);
  h.fillStyle = '#22183e'; h.fillRect(64, 112, 18, 1); h.fillRect(64, 112, 1, 20);
  for (let cx = 64; cx < 82; cx += 3) h.fillRect(cx, 110, 2, 2);         // battlements
  h.fillStyle = '#0e0a1c'; h.fillRect(68, 72, 10, 40);                    // glass shaft
  h.fillStyle = '#2a1e4a'; h.fillRect(68, 72, 1, 40);
  h.fillStyle = '#0e0a1c'; h.fillRect(71, 50, 4, 22); h.fillRect(72, 36, 2, 14);
  for (let wy = 76; wy < 110; wy += 4) { h.fillStyle = 'rgba(255,40,70,0.55)'; h.fillRect(70, wy, 6, 1); }
  return { sky, far, mid, near, hill };
}

// the five district relay towers (art x, top y); they answer the Howl in turn
const RELAYS = [[16, 96], [104, 104], [132, 88], [158, 100], [176, 92]];
const LANES = [
  { y: 64, speed: 14, dir: 1, n: 3, col: '#ff4fa3' },
  { y: 86, speed: -10, dir: -1, n: 3, col: '#29f0ff' },
  { y: 106, speed: 7, dir: 1, n: 4, col: '#ffd27a' },
];
// neon signs on the near buildings: [x, y, w, h, colour, flicker seed]
const SIGNS = [[6, 150, 2, 16, '#ff2bd6', 1], [30, 162, 10, 2, '#29f0ff', 2], [118, 158, 2, 12, '#9b5cff', 3], [146, 154, 12, 3, '#ff9a2b', 4], [170, 166, 2, 10, '#3dffc8', 5]];

function signAlpha(t, seed) {
  const k = Math.sin(t / (300 + seed * 70) + seed) * Math.sin(t / (1100 + seed * 130));
  if (k > 0.93) return 0.15;                        // a brief stutter
  return 0.75 + 0.25 * Math.sin(t / (90 + seed * 13));
}

export function startTitleBg(cv) {
  if (!cv) return;
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const st = buildStatics();
  const art = document.createElement('canvas'); art.width = W; art.height = H;
  const a = art.getContext('2d');
  const drops = Array.from({ length: 110 }, (_, i) => ({ x: Math.random(), y: Math.random(), v: 0.7 + Math.random() * 0.9, near: i % 4 === 0 }));
  let last = 0, sized = '';

  function compose(t) {
    a.clearRect(0, 0, W, H);
    a.drawImage(st.sky, 0, 0);
    // far lightning: a soft flash behind the skyline every ~11 s
    const flash = still ? 0 : Math.max(0, 1 - Math.abs(((t / 1000) % 11) - 6.2) * 8);
    if (flash > 0) { a.fillStyle = `rgba(180,140,255,${flash * 0.18})`; a.fillRect(0, 0, W, HORIZON); }
    const layer = (img, speed, alpha = 1) => {
      const off = -((t / 1000) * speed % LOOP);
      a.globalAlpha = alpha;
      a.drawImage(img, Math.floor(off), 0); a.drawImage(img, Math.floor(off) + LOOP, 0);
      a.globalAlpha = 1;
    };
    layer(st.far, 1.2);
    // the five relay towers on the far layer line
    const howl = (t / 1000) % 6;                     // the Howl cycle: 6 s
    for (let i = 0; i < RELAYS.length; i++) {
      const [rx, ry] = RELAYS[i];
      a.fillStyle = '#140c2a'; a.fillRect(rx - 1, ry, 3, HORIZON - ry); a.fillRect(rx, ry - 8, 1, 8);
      const lag = howl - 0.9 - i * 0.18;
      const on = !still && lag > 0 && lag < 0.5;
      a.fillStyle = on ? '#ff3b5c' : 'rgba(255,59,92,0.45)'; a.fillRect(rx, ry - 9, 1, 1);
      if (on) { a.fillStyle = 'rgba(255,59,92,0.25)'; a.fillRect(rx - 2, ry - 11, 5, 5); }
    }
    a.drawImage(st.hill, 0, 0);
    // the Howl: a red beam up from the spire, and a ring pulse every cycle
    const beam = still ? 0.35 : 0.3 + 0.15 * Math.sin(t / 400);
    const bg = a.createLinearGradient(0, 0, 0, 14);
    bg.addColorStop(0, 'rgba(255,40,70,0)'); bg.addColorStop(1, `rgba(255,40,70,${beam})`);
    a.fillStyle = bg; a.fillRect(72, 0, 2, 14);
    a.fillStyle = '#ff2846'; a.fillRect(72, 13, 2, 2);
    if (!still && howl < 1.6) {
      const k = howl / 1.6;
      a.strokeStyle = `rgba(255,40,70,${0.6 * (1 - k)})`; a.lineWidth = 1;
      a.beginPath(); a.ellipse(73, 14, 6 + k * 90, 2 + k * 26, 0, 0, Math.PI * 2); a.stroke();
    }
    layer(st.mid, 3.5);
    // flying traffic: little cars with a head light and a fading trail
    for (const ln of LANES) {
      for (let k = 0; k < ln.n; k++) {
        const span = W + 40;
        const base = (k / ln.n) * span + ln.y * 3;
        const px = still ? (base % span) - 20 : ((((t / 1000) * ln.speed + base) % span) + span) % span - 20;
        const x0 = Math.round(px), y0 = ln.y + (k % 2) * 3;
        for (let tr = 1; tr < 10; tr++) { a.fillStyle = `rgba(255,255,255,${0.05 * (10 - tr) / 10})`; a.fillRect(x0 - ln.dir * tr, y0, 1, 1); }
        a.fillStyle = '#1e2238'; a.fillRect(x0 - 1, y0 - 1, 4, 2);
        a.fillStyle = ln.col; a.fillRect(ln.dir > 0 ? x0 + 3 : x0 - 2, y0, 1, 1);
        a.fillStyle = '#ff2846'; a.fillRect(ln.dir > 0 ? x0 - 2 : x0 + 3, y0, 1, 1);
      }
    }
    layer(st.near, 7);
    // neon signs on the near row (they ride with that layer)
    const nearOff = -((t / 1000) * 7 % LOOP);
    for (const [sx, sy, sw, sh, col, seed] of SIGNS) {
      for (const rep of [0, W, 2 * W]) {
        const x = Math.floor(((sx + rep + nearOff) % LOOP + LOOP) % LOOP);
        if (x > W + 4) continue;
        const al = still ? 0.9 : signAlpha(t, seed);
        a.globalAlpha = al * 0.3; a.fillStyle = col; a.fillRect(x - 2, sy - 2, sw + 4, sh + 4);
        a.globalAlpha = al; a.fillRect(x, sy, sw, sh);
        a.globalAlpha = 1;
      }
    }
    // wet street: dark asphalt with a mirrored, wobbling copy of the skyline
    a.fillStyle = '#06040c'; a.fillRect(0, HORIZON + 4, W, H - HORIZON - 4);
    a.save();
    a.globalAlpha = 0.28;
    for (let y = HORIZON + 4; y < H; y += 2) {
      const src = 2 * (HORIZON + 4) - y;
      if (src < 0) break;
      const wob = still ? 0 : Math.round(Math.sin(y * 0.7 + t / 260) * 1.2);
      a.drawImage(art, 0, src, W, 1, wob, y, W, 1);
    }
    a.restore();
    // kerb light strip and puddle glints
    a.fillStyle = 'rgba(41,240,255,0.35)'; a.fillRect(0, HORIZON + 4, W, 1);
    a.fillStyle = 'rgba(255,43,214,0.2)'; a.fillRect(0, HORIZON + 5, W, 1);
  }

  function frame(t) {
    if (!cv.isConnected) return;
    const w = cv.clientWidth, h = cv.clientHeight;
    const key = `${w}x${h}`;
    if (still && key === sized) { requestAnimationFrame(frame); return; }
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    sized = key;
    const g = cv.getContext('2d');
    compose(still ? 2500 : t);
    g.imageSmoothingEnabled = false;
    // cover-scale; anchor near the top so the skyline stays above the logo
    const sc = Math.max(w / W, h / H);
    const ox = Math.floor((w - W * sc) / 2), oy = Math.floor(Math.min(0, (h - H * sc) * 0.35));
    g.fillStyle = '#05060c'; g.fillRect(0, 0, w, h);
    g.drawImage(art, ox, oy, W * sc, H * sc);
    if (still) { requestAnimationFrame(frame); return; }
    // rain at screen resolution: far thin drops, a few bright near ones
    const dt = last ? Math.min(50, t - last) : 16;
    last = t;
    for (const pass of [false, true]) {
      g.strokeStyle = pass ? 'rgba(200,235,255,0.5)' : 'rgba(150,200,255,0.22)';
      g.lineWidth = pass ? 1.5 : 1;
      g.beginPath();
      for (const d of drops) {
        if (d.near !== pass) continue;
        d.y += d.v * dt / (pass ? 650 : 1000);
        d.x -= d.v * dt / 9000;
        if (d.y > 1.05) { d.y = -0.05; d.x = Math.random() * 1.15; }
        const x = d.x * w, y = d.y * h, len = pass ? 14 : 8;
        g.moveTo(x, y); g.lineTo(x - len * 0.2, y + len);
      }
      g.stroke();
    }
    requestAnimationFrame(frame);
  }
  frame(performance.now());   // draw at once: no blank first frame, and the still frame never waits on rAF
}
