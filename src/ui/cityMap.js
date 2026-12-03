// PLACEHOLDER (project manager): the art director replaces this file with the
// real city map (owner pick: neon schematic A over B's buildings). Same exports.
import { THEMES } from '../../data/themes.js';

function size(canvas) {
  const r = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(r.width * dpr)) { canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr); }
  return { w: r.width, h: r.height, dpr };
}

export function drawCityMap(canvas, data, t = 0) {
  const { w, h, dpr } = size(canvas);
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#05060c'; c.fillRect(0, 0, w, h);
  const hill = data.districts.find((d) => d.id === 'gediminas');
  for (const d of data.districts) {
    if (d === hill || d.state === 'hub') continue;
    c.strokeStyle = d.state === 'fallen' ? '#2a3557' : `rgba(255,51,85,${0.35 + 0.25 * Math.sin(t / 400)})`;
    c.beginPath(); c.moveTo(d.x * w, d.y * h); c.lineTo(hill.x * w, hill.y * h); c.stroke();
  }
  c.font = '11px ui-monospace, monospace';
  c.textAlign = 'center';
  for (const d of data.districts) {
    const th = THEMES[d.theme] || {};
    const col = d.state === 'hub' ? '#29f0ff' : (th.light || '#5c6b8f');
    c.globalAlpha = d.state === 'locked' ? 0.55 : 1;
    c.strokeStyle = col; c.lineWidth = 2;
    c.beginPath(); c.arc(d.x * w, d.y * h, d.state === 'hub' ? 14 : 11, 0, Math.PI * 2); c.stroke();
    c.fillStyle = col; c.fillText(d.name, d.x * w, d.y * h + 26);
    c.globalAlpha = 1;
  }
}

export function cityMapHit(canvas, data, px, py) {
  const r = canvas.getBoundingClientRect();
  let best = null, bd = 30;
  for (const d of data.districts) {
    const dd = Math.hypot(d.x * r.width - px, d.y * r.height - py);
    if (dd < bd) { bd = dd; best = d.id; }
  }
  return best;
}
