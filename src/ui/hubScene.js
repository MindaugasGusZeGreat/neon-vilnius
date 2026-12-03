// PLACEHOLDER (project manager): the art director replaces this file with the
// real isometric cutaway hub (owner pick: concept C). Same exports, same shape.
export const HUB_STATIONS = [
  { id: 'map', x: 0.08, y: 0.10, w: 0.40, h: 0.30, label: 'MAP TABLE · JOBS' },
  { id: 'bed', x: 0.54, y: 0.10, w: 0.38, h: 0.30, label: 'BED · REST' },
  { id: 'locker', x: 0.08, y: 0.56, w: 0.34, h: 0.34, label: 'LOCKER · GEAR' },
  { id: 'bench', x: 0.48, y: 0.56, w: 0.44, h: 0.34, label: 'BENCH · REPAIR' },
];

export function drawHub(canvas, opts = {}) {
  const r = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(r.width * dpr);
  canvas.height = Math.round(r.height * dpr);
  const c = canvas.getContext('2d');
  c.scale(dpr, dpr);
  const w = r.width, h = r.height;
  c.fillStyle = '#0a0f1e'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#121a33'; c.fillRect(0, h * 0.48, w, 4); // floor between flat and garage
  for (const s of HUB_STATIONS) {
    c.strokeStyle = s.id === opts.hot ? '#29f0ff' : '#2a3557';
    c.lineWidth = 2;
    c.strokeRect(s.x * w, s.y * h, s.w * w, s.h * h);
  }
}
