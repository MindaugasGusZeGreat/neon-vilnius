// Touch and mouse on the board: tap = select a square, drag = pan,
// pinch or mouse wheel = zoom. Pointer events cover touch, mouse and pen alike.
export function attachBoardInput(canvas, renderer, { onTap }) {
  const pts = new Map();
  let start = null;   // first finger: where it went down and where it was last
  let moved = false;  // became a drag/pinch, so lifting the finger isn't a tap
  let pinch = null;

  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const twoFinger = () => {
    const [a, b] = [...pts.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  };

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    const p = pos(e);
    pts.set(e.pointerId, p);
    if (pts.size === 1) {
      start = { x: p.x, y: p.y, last: p };
      moved = false;
    } else if (pts.size === 2) {
      pinch = twoFinger();
      moved = true;
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    const p = pos(e);
    pts.set(e.pointerId, p);
    if (pts.size >= 2 && pinch) {
      const now = twoFinger();
      renderer.zoomAt(now.d / pinch.d, now.mid.x, now.mid.y);
      renderer.panBy(now.mid.x - pinch.mid.x, now.mid.y - pinch.mid.y);
      pinch = now;
    } else if (pts.size === 1 && start) {
      if (!moved && Math.hypot(p.x - start.x, p.y - start.y) > 10) moved = true;
      if (moved) renderer.panBy(p.x - start.last.x, p.y - start.last.y);
      start.last = p;
    }
  });

  const up = (e) => {
    if (!pts.has(e.pointerId)) return;
    const p = pos(e);
    pts.delete(e.pointerId);
    if (pts.size === 0) {
      if (!moved && start && e.type === 'pointerup') {
        const t = renderer.screenToTile(p.x, p.y);
        onTap(t.x, t.y);
      }
      start = null;
      pinch = null;
    } else if (pts.size === 1) {
      // One finger left after a pinch: keep panning from where it is.
      pinch = null;
      const rest = [...pts.values()][0];
      start = { x: rest.x, y: rest.y, last: rest };
    }
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = pos(e);
    renderer.zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, p.x, p.y);
  }, { passive: false });
}
