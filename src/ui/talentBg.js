// Talent tree backgrounds (art batch G): a blueprint of the cyber-skeleton for
// each direction, drawn once in code and used as a CSS background behind the
// talent list. Faint on purpose: the talents on top must stay readable.
//   chrome    : a heavy frame with plated shoulders and forearms (pink)
//   ballistic : a braced frame with smart optics and a gun mount (orange)
//   netrunner : a light frame with neural lines spreading from the skull (purple)
// Pure drawing, no game logic. talentBackground(treeId) returns a data URL.

const LOOK = {
  chrome: { col: '255,43,214', code: 'CHR-01 · CHROME FRAME' },
  ballistic: { col: '255,154,43', code: 'BAL-02 · BALLISTIC FRAME' },
  netrunner: { col: '155,92,255', code: 'NET-03 · NETRUNNER FRAME' },
};
const cache = {};

export function talentBackground(treeId) {
  if (cache[treeId]) return cache[treeId];
  const look = LOOK[treeId] || LOOK.chrome;
  const W = 360, H = 640;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  const ink = (a) => `rgba(${look.col},${a})`;
  x.fillStyle = '#060814'; x.fillRect(0, 0, W, H);
  // blueprint grid
  for (let g = 0; g <= W; g += 12) { x.fillStyle = g % 60 ? 'rgba(120,150,220,0.05)' : 'rgba(120,150,220,0.1)'; x.fillRect(g, 0, 1, H); }
  for (let g = 0; g <= H; g += 12) { x.fillStyle = g % 60 ? 'rgba(120,150,220,0.05)' : 'rgba(120,150,220,0.1)'; x.fillRect(0, g, W, 1); }

  const cx = W / 2;
  x.lineCap = 'round'; x.lineJoin = 'round';
  const line = (pts, w = 2, a = 0.5) => { x.strokeStyle = ink(a); x.lineWidth = w; x.beginPath(); pts.forEach(([a1, b], i) => (i ? x.lineTo(a1, b) : x.moveTo(a1, b))); x.stroke(); };
  const joint = (px, py, rad = 6) => { x.strokeStyle = ink(0.6); x.lineWidth = 2; x.beginPath(); x.arc(px, py, rad, 0, Math.PI * 2); x.stroke(); x.fillStyle = ink(0.15); x.fill(); };
  const plate = (pts) => { x.fillStyle = ink(0.12); x.strokeStyle = ink(0.55); x.lineWidth = 2; x.beginPath(); pts.forEach(([a1, b], i) => (i ? x.lineTo(a1, b) : x.moveTo(a1, b))); x.closePath(); x.fill(); x.stroke(); };

  // The frame, front view. Skull, spine, ribs, pelvis, limbs.
  const sk = { head: [cx, 120], neck: [cx, 160], shL: [cx - 62, 190], shR: [cx + 62, 190], elL: [cx - 86, 290], elR: [cx + 86, 290],
    hdL: [cx - 96, 380], hdR: [cx + 96, 380], hip: [cx, 350], hpL: [cx - 36, 370], hpR: [cx + 36, 370],
    knL: [cx - 44, 480], knR: [cx + 44, 480], ftL: [cx - 50, 590], ftR: [cx + 50, 590] };
  x.strokeStyle = ink(0.55); x.lineWidth = 2;
  x.beginPath(); x.ellipse(cx, 112, 30, 36, 0, 0, Math.PI * 2); x.stroke();          // skull
  x.fillStyle = 'rgba(41,240,255,0.5)'; x.fillRect(cx - 20, 108, 40, 5);                // visor
  line([sk.neck, sk.hip], 4, 0.45);                                                      // spine
  for (let k = 0; k < 9; k++) { const y = 170 + k * 20; line([[cx - 8, y], [cx + 8, y]], 3, 0.4); }
  for (let k = 0; k < 5; k++) {                                                          // ribs
    const y = 200 + k * 22, wd = 58 - k * 6;
    x.strokeStyle = ink(0.35); x.lineWidth = 2;
    x.beginPath(); x.ellipse(cx, y, wd, 12, 0, Math.PI * 0.05, Math.PI * 0.95); x.stroke();
  }
  line([sk.shL, sk.neck, sk.shR], 3);                                                    // clavicles
  plate([[cx - 40, 350], [cx + 40, 350], [cx + 30, 385], [cx - 30, 385]]);              // pelvis
  for (const s of ['L', 'R']) {
    line([sk['sh' + s], sk['el' + s], sk['hd' + s]], 3);
    line([sk['hp' + s], sk['kn' + s], sk['ft' + s]], 4);
    for (const j of ['sh', 'el', 'hd', 'kn']) joint(...sk[j + s], j === 'sh' ? 9 : 6);
    joint(...sk['hp' + s], 7);
  }

  if (treeId === 'chrome') {
    // heavy pauldrons, forearm plating, knee guards
    for (const sgn of [-1, 1]) {
      plate([[cx + sgn * 40, 172], [cx + sgn * 84, 168], [cx + sgn * 96, 200], [cx + sgn * 70, 214], [cx + sgn * 44, 200]]);
      plate([[cx + sgn * 78, 300], [cx + sgn * 104, 300], [cx + sgn * 110, 372], [cx + sgn * 84, 376]]);
      plate([[cx + sgn * 32, 462], [cx + sgn * 58, 462], [cx + sgn * 56, 500], [cx + sgn * 34, 500]]);
      x.fillStyle = ink(0.7); x.fillRect(cx + sgn * 66 - 2, 182, 4, 4);
    }
    plate([[cx - 30, 196], [cx + 30, 196], [cx + 24, 260], [cx - 24, 260]]);                // chest plate
  } else if (treeId === 'ballistic') {
    // smart optic with reticle, back stabiliser struts, gun mount on the right forearm
    x.strokeStyle = ink(0.7); x.lineWidth = 2;
    x.beginPath(); x.arc(cx + 14, 108, 11, 0, Math.PI * 2); x.stroke();
    line([[cx + 14, 92], [cx + 14, 124]], 1, 0.7); line([[cx - 2, 108], [cx + 30, 108]], 1, 0.7);
    line([[cx + 26, 96], [cx + 80, 60]], 1, 0.4);
    for (const sgn of [-1, 1]) line([[cx + sgn * 56, 186], [cx + sgn * 30, 350]], 3, 0.45);
    plate([[cx + 88, 310], [cx + 150, 318], [cx + 150, 330], [cx + 92, 334]]);              // gun rail
    line([[cx + 150, 324], [cx + 176, 324]], 2, 0.4);
    for (let k = 0; k < 4; k++) { x.fillStyle = ink(0.5); x.fillRect(cx + 100 + k * 12, 322, 6, 3); }
  } else {
    // neural lines from the skull down the spine and out to the fingertips
    const nodes = [];
    x.strokeStyle = ink(0.55); x.lineWidth = 1.5;
    const branch = (a, b, n) => {
      x.beginPath(); x.moveTo(...a);
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        const px = a[0] + (b[0] - a[0]) * t + Math.sin(i * 2.1) * 6, py = a[1] + (b[1] - a[1]) * t;
        x.lineTo(px, py); nodes.push([px, py]);
      }
      x.stroke();
    };
    branch([cx, 140], [cx, 350], 8);
    for (const s of ['L', 'R']) { branch([cx, 160], sk['el' + s], 5); branch(sk['el' + s], sk['hd' + s], 4); branch([cx, 350], sk['kn' + s], 5); }
    for (const [px, py] of nodes) { x.fillStyle = ink(0.8); x.fillRect(px - 2, py - 2, 4, 4); }
    x.strokeStyle = ink(0.45);
    for (const rr of [44, 56, 68]) { x.beginPath(); x.arc(cx, 112, rr, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); }  // signal halo
    line([[cx, 76], [cx + 10, 40]], 2, 0.6);                                                 // antenna
  }

  // callouts and the frame code, like a technical drawing
  x.font = '11px ui-monospace, Consolas, monospace';
  x.fillStyle = ink(0.55);
  x.fillText(look.code, 14, 24);
  x.fillText('REV 2089.11 · UŽUPIS BENCH', 14, 40);
  for (const [px, py, tx, ty, txt] of [[sk.shR[0], sk.shR[1], W - 110, 150, 'SHOULDER'], [sk.knL[0], sk.knL[1], 14, 520, 'KNEE SERVO'], [cx, 260, W - 110, 250, 'CORE']]) {
    line([[px, py], [tx + 40, ty + 4]], 1, 0.3);
    x.fillText(txt, tx, ty);
  }
  // fade the edges so text on top stays clear
  const v = x.createRadialGradient(cx, H / 2, 80, cx, H / 2, 420);
  v.addColorStop(0, 'rgba(6,8,20,0)'); v.addColorStop(1, 'rgba(6,8,20,0.7)');
  x.fillStyle = v; x.fillRect(0, 0, W, H);
  cache[treeId] = c.toDataURL('image/png');
  return cache[treeId];
}
