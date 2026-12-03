// A small generated pixel skyline for the title screen (audit fix #8): rainy
// Vilnius rooftops at night, with Gediminas Hill and the Iron Wolf's lit tower
// in the middle distance. Drawn once into a tiny canvas and shown scaled up
// with crisp pixels. Same seed every time, so the title always looks the same.


function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Draws the skyline into `canvas` (its CSS size is set by the stylesheet).
 * Default 160x64 for the title; the desktop backdrop asks for a bigger one
 * (audit #11) so it isn't blown up into huge blocks.
 */
export function drawSkyline(canvas, W = 160, H = 64) {
  const k = H / 64; // vertical scale for building heights and the hill
  canvas.width = W;
  canvas.height = H;
  const x = canvas.getContext('2d');
  const r = rng(2089);
  // Night sky: deep violet into black, with a faint pink haze over the city.
  const sky = x.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#05060c');
  sky.addColorStop(0.55, '#140a24');
  sky.addColorStop(1, '#2a0d2e');
  x.fillStyle = sky;
  x.fillRect(0, 0, W, H);

  // Gediminas Hill with the citadel tower: the one landmark on the horizon.
  const cx = Math.round(W / 2), ty = Math.round(H - 42 * k);
  x.fillStyle = '#1a1226';
  x.beginPath();
  x.moveTo(cx - 28 * k, H);
  x.quadraticCurveTo(cx, H - 38 * k, cx + 28 * k, H);
  x.fill();
  x.fillStyle = '#22182e';
  x.fillRect(cx - 3, ty, 7, 14 * k);   // tower
  x.fillRect(cx - 4, ty - 1, 9, 2);    // battlements
  x.fillStyle = '#ff3355';
  x.fillRect(cx, ty + 3, 1, 2);        // the Wolf's red eye in the window
  x.globalAlpha = 0.25;
  x.fillRect(cx - 2, ty + 1, 5, 6);
  x.globalAlpha = 1;

  // Two rows of buildings: far ones dim, near ones darker with lit windows.
  const row = (base, minH, maxH, col, winP, wins) => {
    let bx = -2;
    while (bx < W) {
      const bw = 6 + Math.floor(r() * 10);
      const bh = Math.round((minH + Math.floor(r() * (maxH - minH))) * k);
      const top = H - base - bh;
      x.fillStyle = col;
      x.fillRect(bx, top, bw, bh + base);
      if (r() < 0.25) x.fillRect(bx + 2, top - 3, 1, 3); // antenna
      for (let wy = top + 2; wy < H - 2; wy += 3) {
        for (let wx = bx + 1; wx < bx + bw - 1; wx += 2) {
          if (r() < winP) {
            x.fillStyle = wins[Math.floor(r() * wins.length)];
            x.fillRect(wx, wy, 1, 1);
          }
        }
      }
      bx += bw + (r() < 0.3 ? 1 : 0);
    }
  };
  row(Math.round(6 * k), 10, 26, '#15132a', 0.1, ['#3a2f58', '#4a3a2a']);
  row(0, 4, 18, '#0a0a15', 0.16, ['#ffb060', '#ffb060', '#29f0ff', '#ff4fa3']);

  // A few neon signs on the near roofs.
  for (const [sx, col] of [[18, '#ff2bd6'], [123, '#29f0ff'], [141, '#ff9a3c']].map(([a, c]) => [Math.round(a * W / 160), c])) {
    x.fillStyle = col;
    x.fillRect(sx, H - 13, 5, 1);
    x.globalAlpha = 0.25;
    x.fillRect(sx - 2, H - 15, 9, 5);
    x.globalAlpha = 1;
  }

  // Rain: thin slanted streaks.
  x.fillStyle = 'rgba(150,190,255,0.22)';
  for (let i = 0; i < 90 * (W * H) / (160 * 64); i++) {
    const rx = Math.floor(r() * W), ry = Math.floor(r() * H);
    x.fillRect(rx, ry, 1, 2);
  }
}
