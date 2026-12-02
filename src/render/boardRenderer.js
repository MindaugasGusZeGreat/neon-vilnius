// Draws the combat board on a <canvas>: tiles, neon glow, rain, units, vision
// cones, threat squares, intents and hit effects. It only READS game state.
//
// Animation: game rules resolve instantly and hand us a list of events. We keep
// our own "display" copy of each unit (position, HP shown...) and walk it
// through those events with small animations, then snap it to the real state.
import { CONFIG } from '../../data/config.js';
import { CARDS } from '../../data/cards.js';
import { tileAt } from '../core/grid.js';
import { coneTiles } from '../core/stealth.js';

const T = CONFIG.tileSize;
const NEON = ['#ff2bd6', '#29f0ff', '#9b5cff'];
const KIND_COLOR = { melee: '#ff2bd6', shot: '#ff9a2b', hack: '#9b5cff' };
const STATUS_ICON = { burn: 'icon_burn', poison: 'icon_poison', freeze: 'icon_freeze', stun: 'icon_stun' };
const STATUS_COLOR = { burn: '#ff9a2b', poison: '#4dff88', freeze: '#6fb6ff', stun: '#ffe14d' };
const STATUS_LABEL = { burn: 'BURN', poison: 'POISON', freeze: 'FROZEN', stun: 'STUNNED' };

function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class BoardRenderer {
  constructor(canvas, images) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.img = images;
    this.cssW = 400;
    this.cssH = 600;
    this.dpr = 1;
    this.cam = { x: 0, y: 0, s: 2 };
    this.fitScale = 1;
    this.camTarget = null;
    this.state = null;
    this.staticLayer = null;
    this.disp = new Map();
    this.overlay = {};
    this.floaters = [];
    this.effects = [];
    this.banner = null;
    this.busy = false;
    this.speed = 1; // tests can raise this to skip animation time
    this.coneCache = new Map();
    this.rain = [];
    for (let i = 0; i < 70; i++) this.rain.push(this.newDrop(true));
    this.lastT = performance.now();
    const loop = (t) => { this.frame(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  // ------------------------------------------------------------ setup

  setState(state) {
    this.state = state;
    this.disp.clear();
    this.coneCache.clear();
    this.floaters = [];
    this.effects = [];
    this.banner = null;
    this.buildStatic();
    this.sync();
    this.resize();
    this.fit();
  }

  /** Snap the display copy to the real game state. */
  sync() {
    if (!this.state) return;
    for (const u of this.state.units) {
      if (!u.alive) { this.disp.delete(u.id); continue; }
      let d = this.disp.get(u.id);
      if (!d) { d = { id: u.id }; this.disp.set(u.id, d); }
      Object.assign(d, {
        x: u.x, y: u.y, hp: u.hp, maxHp: u.maxHp, block: u.block,
        aware: u.aware, facing: { ...u.facing }, alpha: 1,
      });
    }
  }

  unit(id) {
    return this.state.units.find((u) => u.id === id);
  }

  /** Pre-draws the map (tiles, neon signs, glow) once into an off-screen image. */
  buildStatic() {
    const g = this.state.grid;
    const c = document.createElement('canvas');
    c.width = g.w * T;
    c.height = g.h * T;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    const hash = (a, b) => (((a * 73856093) ^ (b * 19349663)) >>> 0);
    const draw = (name, px, py) => {
      const im = this.img[name];
      if (im) x.drawImage(im, px, py, T, T);
      else { x.fillStyle = '#f0f'; x.fillRect(px, py, T, T); }
    };
    const signs = [];
    const roofs = [];
    for (let ty = 0; ty < g.h; ty++) {
      for (let tx = 0; tx < g.w; tx++) {
        const t = tileAt(g, tx, ty);
        const px = tx * T, py = ty * T;
        if (t === 'wall') {
          const front = ty + 1 < g.h && tileAt(g, tx, ty + 1) !== 'wall';
          draw(front ? 'tile_wall_front' : 'tile_wall_top', px, py);
          if (front && hash(tx, ty) % 4 === 0) signs.push({ tx, ty, color: NEON[hash(ty, tx) % 3] });
          if (!front) roofs.push([px, py]);
          continue;
        }
        draw(hash(tx, ty) % 4 === 0 ? 'tile_floor2' : 'tile_floor', px, py);
        if (t === 'cover') draw('tile_cover', px, py);
        if (t === 'spawn') draw('tile_spawn', px, py);
      }
    }
    // Neon light spilling onto the wet street.
    x.globalCompositeOperation = 'lighter';
    for (const s of signs) {
      const cx = s.tx * T + 8, cy = s.ty * T + T + 2;
      const gr = x.createRadialGradient(cx, cy, 1, cx, cy, T * 3.2);
      gr.addColorStop(0, rgba(s.color, 0.2));
      gr.addColorStop(1, rgba(s.color, 0));
      x.fillStyle = gr;
      x.fillRect(cx - T * 3.5, cy - T, T * 7, T * 4.5);
      // Streaky reflections in the puddles below the sign.
      for (let k = 0; k < 3; k++) {
        if (tileAt(g, s.tx, s.ty + 1 + k) === 'wall') break;
        x.fillStyle = rgba(s.color, 0.28 - k * 0.08);
        x.fillRect(s.tx * T + 4 + ((k * 5) % 8), (s.ty + 1 + k) * T + 2, 1, 10);
        x.fillRect(s.tx * T + 10 - k, (s.ty + 1 + k) * T + 5, 1, 7);
      }
    }
    x.globalCompositeOperation = 'source-over';
    for (const [px, py] of roofs) draw('tile_wall_top', px, py); // keep rooftops dark
    for (const s of signs) {
      const px = s.tx * T, py = s.ty * T;
      x.fillStyle = rgba(s.color, 0.35);
      x.fillRect(px + 1, py + 7, 14, 7);
      x.fillStyle = s.color;
      x.fillRect(px + 2, py + 8, 12, 5);
      x.fillStyle = '#0b0d17'; // glyphs cut into the sign
      x.fillRect(px + 4, py + 9, 1, 3);
      x.fillRect(px + 6, py + 10, 2, 1);
      x.fillRect(px + 9, py + 9, 1, 3);
      x.fillRect(px + 11, py + 9, 1, 1);
      x.fillRect(px + 11, py + 11, 1, 1);
    }
    this.staticLayer = c;
  }

  // ------------------------------------------------------------ camera

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.cssW = Math.max(1, r.width);
    this.cssH = Math.max(1, r.height);
    this.dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
    if (this.state) {
      const g = this.state.grid;
      this.fitScale = Math.min(this.cssW / (g.w * T), this.cssH / (g.h * T));
      if (this.cam.s < this.fitScale) this.cam.s = this.fitScale;
      this.clampCam();
    }
  }

  fit() {
    this.cam.s = this.fitScale;
    this.camTarget = null;
    this.clampCam();
  }

  isZoomed() {
    return this.cam.s > this.fitScale * 1.02;
  }

  clampCam() {
    if (!this.state) return;
    const W = this.state.grid.w * T, H = this.state.grid.h * T;
    const vw = this.cssW / this.cam.s, vh = this.cssH / this.cam.s;
    this.cam.x = vw >= W ? (W - vw) / 2 : clamp(this.cam.x, 0, W - vw);
    this.cam.y = vh >= H ? (H - vh) / 2 : clamp(this.cam.y, 0, H - vh);
  }

  zoomAt(factor, sx, sy) {
    const s0 = this.cam.s;
    const s1 = clamp(s0 * factor, this.fitScale, this.fitScale * 4);
    const wx = this.cam.x + sx / s0, wy = this.cam.y + sy / s0;
    this.cam.s = s1;
    this.cam.x = wx - sx / s1;
    this.cam.y = wy - sy / s1;
    this.camTarget = null;
    this.clampCam();
  }

  panBy(dx, dy) {
    this.cam.x -= dx / this.cam.s;
    this.cam.y -= dy / this.cam.s;
    this.camTarget = null;
    this.clampCam();
  }

  /** Smoothly keep a unit in view when zoomed in. */
  follow(d) {
    if (!this.isZoomed()) return;
    this.camTarget = {
      x: (d.x + 0.5) * T - this.cssW / this.cam.s / 2,
      y: (d.y + 0.5) * T - this.cssH / this.cam.s / 2,
    };
  }

  screenToTile(sx, sy) {
    return {
      x: Math.floor((this.cam.x + sx / this.cam.s) / T),
      y: Math.floor((this.cam.y + sy / this.cam.s) / T),
    };
  }

  toScreen(wx, wy) {
    return { x: (wx - this.cam.x) * this.cam.s, y: (wy - this.cam.y) * this.cam.s };
  }

  // ------------------------------------------------------------ event playback

  wait(ms) {
    return new Promise((r) => setTimeout(r, ms / this.speed));
  }

  /** Slides a display unit to a square (setTimeout-based so it also runs in background tabs). */
  tween(d, to, ms) {
    const from = { x: d.x, y: d.y };
    const dur = ms / this.speed;
    const t0 = performance.now();
    return new Promise((resolve) => {
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / dur);
        d.x = from.x + (to.x - from.x) * k;
        d.y = from.y + (to.y - from.y) * k;
        if (k < 1) setTimeout(step, 16);
        else resolve();
      };
      step();
    });
  }

  float(d, text, color, big = false) {
    if (!d) return;
    this.floaters.push({ text, color, wx: (d.x + 0.5) * T, wy: d.y * T, t0: performance.now(), dur: 950 / this.speed, big });
  }

  async play(events) {
    this.busy = true;
    try {
      for (const ev of events) await this.handle(ev);
    } finally {
      this.busy = false;
      this.actorId = null;
    }
  }

  async handle(ev) {
    const A = CONFIG.anim;
    const d = ev.id != null ? this.disp.get(ev.id) : null;
    const now = performance.now();
    switch (ev.t) {
      case 'actor': {
        // One enemy at a time: mark it, bring it into view, pause so it can be followed.
        this.actorId = ev.id;
        if (d) this.follow(d);
        await this.wait(A.actorMs);
        return;
      }
      case 'move': {
        if (!d) return;
        for (const p of ev.path) {
          const fx = Math.sign(p.x - Math.round(d.x)), fy = Math.sign(p.y - Math.round(d.y));
          if (fx || fy) d.facing = { x: fx, y: fy };
          await this.tween(d, p, A.stepMs);
          this.follow(d);
        }
        return;
      }
      case 'card': {
        const def = CARDS[ev.cardId];
        if (ev.targetId === ev.sourceId) return;
        const kind = def.type === 'hack' ? 'hack' : def.range > 1 ? 'shot' : 'melee';
        this.lineEffect(ev.sourceId, ev.targetId, kind, now);
        await this.wait(A.attackMs);
        return;
      }
      case 'attack': {
        this.lineEffect(ev.id, ev.targetId, ev.kind, now);
        if (ev.covered) this.float(this.disp.get(ev.targetId), 'COVER', '#8fa3c7');
        await this.wait(A.attackMs);
        return;
      }
      case 'damage': {
        if (d) {
          d.hp = Math.max(0, d.hp - ev.amount);
          d.block = Math.max(0, d.block - ev.absorbed);
          if (ev.amount > 0) {
            const label = ev.cause === 'burn' ? ' BURN' : ev.cause === 'poison' ? ' POISON' : ev.cause === 'ambush' ? '!' : '';
            this.float(d, `-${ev.amount}${label}`, ev.cause === 'ambush' ? '#ffe14d' : '#ff3355', ev.cause === 'ambush');
          } else if (ev.absorbed > 0) this.float(d, 'BLOCKED', '#29f0ff');
        }
        await this.wait(A.pauseMs);
        return;
      }
      case 'death': {
        if (!d) return;
        const t0 = performance.now();
        while (d.alpha > 0) {
          await this.wait(30);
          d.alpha = Math.max(0, 1 - (performance.now() - t0) / (320 / this.speed));
        }
        this.disp.delete(ev.id);
        return;
      }
      case 'heal':
        if (d) { d.hp = Math.min(d.maxHp, d.hp + ev.amount); this.float(d, `+${ev.amount}`, '#4dff88'); }
        if (ev.sourceId !== ev.id) this.lineEffect(ev.sourceId, ev.id, 'heal', now);
        await this.wait(A.attackMs);
        return;
      case 'block':
        if (d) { d.block += ev.amount; this.float(d, `+${ev.amount} BLOCK`, '#29f0ff'); }
        await this.wait(A.pauseMs * 2);
        return;
      case 'status':
        this.float(d, `${STATUS_LABEL[ev.status]} ${ev.amount}`, STATUS_COLOR[ev.status]);
        await this.wait(A.pauseMs * 2);
        return;
      case 'buff':
        this.float(d, `+${ev.amount} DMG`, '#ff9a2b');
        await this.wait(A.pauseMs * 2);
        return;
      case 'spotted':
        this.float(this.disp.get(this.state.activeUnitId), 'SPOTTED', '#ffe14d', true);
        return;
      case 'alert':
        if (d) { d.aware = true; this.float(d, '!', '#ffe14d', true); }
        await this.wait(220);
        return;
      case 'lost':
        if (d) { d.aware = false; this.float(d, '?', '#9b5cff', true); }
        await this.wait(160);
        return;
      case 'face':
        if (d) d.facing = { ...ev.facing };
        await this.wait(170);
        return;
      case 'call':
        this.float(d, 'CALLING BACKUP', '#9b5cff');
        await this.wait(350);
        return;
      case 'spawn': {
        const u = this.unit(ev.id);
        if (u) {
          const nd = { id: u.id, x: u.x, y: u.y, hp: u.hp, maxHp: u.maxHp, block: u.block, aware: u.aware, facing: { ...u.facing }, alpha: 1 };
          this.disp.set(u.id, nd);
          this.float(nd, 'REINFORCEMENT', '#ff3355');
        }
        await this.wait(350);
        return;
      }
      case 'noise':
        this.effects.push({ type: 'ring', x: ev.x, y: ev.y, r: ev.r, t0: now, dur: 600 / this.speed });
        await this.wait(200);
        return;
      case 'text':
        this.float(d, ev.text, ev.color || '#cfe3ff');
        await this.wait(260);
        return;
      case 'phase':
        this.banner = { text: ev.phase === 'enemy' ? 'ENEMY TURN' : `TURN ${ev.turn}`, color: ev.phase === 'enemy' ? '#ff3355' : '#29f0ff', t0: now, dur: (A.bannerMs + 400) / this.speed };
        await this.wait(A.bannerMs);
        return;
      default:
    }
  }

  lineEffect(fromId, toId, kind, now) {
    const a = this.disp.get(fromId), b = this.disp.get(toId);
    if (!a || !b) return;
    const color = kind === 'heal' ? '#4dff88' : KIND_COLOR[kind] || '#fff';
    this.effects.push({ type: 'line', a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, color, t0: now, dur: 380 / this.speed });
    if (b.x !== a.x && kind !== 'heal') a.facing = { x: Math.sign(b.x - a.x), y: 0 };
  }

  // ------------------------------------------------------------ drawing

  newDrop(anyY) {
    return { x: Math.random() * (this.cssW + 80) - 60, y: anyY ? Math.random() * this.cssH : -20, len: 6 + Math.random() * 9, v: 0.35 + Math.random() * 0.35 };
  }

  frame(t) {
    const dt = Math.min(50, t - this.lastT);
    this.lastT = t;
    if (this.camTarget) {
      const k = Math.min(1, dt * 0.01);
      this.cam.x += (this.camTarget.x - this.cam.x) * k;
      this.cam.y += (this.camTarget.y - this.cam.y) * k;
      this.clampCam();
      if (Math.abs(this.camTarget.x - this.cam.x) + Math.abs(this.camTarget.y - this.cam.y) < 0.5) this.camTarget = null;
    }
    for (const d of this.rain) {
      d.y += d.v * dt;
      d.x += d.v * dt * 0.22;
      if (d.y > this.cssH + 20) Object.assign(d, this.newDrop(false));
    }
    this.draw(t);
  }

  cone(d) {
    const k = `${Math.round(d.x)},${Math.round(d.y)},${d.facing.x},${d.facing.y}`;
    let c = this.coneCache.get(k);
    if (!c) {
      c = coneTiles(this.state.grid, { x: Math.round(d.x), y: Math.round(d.y), facing: d.facing });
      this.coneCache.set(k, c);
    }
    return c;
  }

  sprite(name, x, y, flip) {
    const ctx = this.ctx;
    const im = this.img[name];
    if (!im) { ctx.fillStyle = '#f0f'; ctx.fillRect(x + 3, y + 3, 10, 10); return; }
    if (flip) {
      ctx.save();
      ctx.translate(x + T, y);
      ctx.scale(-1, 1);
      ctx.drawImage(im, 0, 0, T, T);
      ctx.restore();
    } else {
      ctx.drawImage(im, x, y, T, T);
    }
  }

  icon(name, x, y, size) {
    const im = this.img[name];
    if (im) this.ctx.drawImage(im, Math.round(x), Math.round(y), size, size);
  }

  draw(t) {
    const ctx = this.ctx;
    const { dpr } = this;
    const s = this.cam.s;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#04050b';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.state || !this.staticLayer) return;
    ctx.imageSmoothingEnabled = false;
    const g = this.state.grid;
    const ov = this.overlay || {};
    const now = performance.now();

    // ---- world space (1 unit = 1 art pixel)
    ctx.setTransform(dpr * s, 0, 0, dpr * s, -this.cam.x * dpr * s, -this.cam.y * dpr * s);
    ctx.drawImage(this.staticLayer, 0, 0);
    const fillKeys = (keys, color) => {
      ctx.fillStyle = color;
      for (const k of keys) ctx.fillRect((k % g.w) * T, Math.floor(k / g.w) * T, T, T);
    };

    // Vision cones of unaware enemies.
    ctx.fillStyle = 'rgba(255,225,77,0.15)';
    for (const d of this.disp.values()) {
      const u = this.unit(d.id);
      if (!u || u.team !== 'enemy' || d.aware || d.alpha < 1) continue;
      for (const c of this.cone(d)) ctx.fillRect(c.x * T, c.y * T, T, T);
    }

    if (!this.busy) {
      // Patrol routes of unaware enemies: where they will walk next turn.
      ctx.fillStyle = 'rgba(255,225,77,0.75)';
      for (const u of this.state.units) {
        if (!u.alive || u.team !== 'enemy' || !u.intent || u.intent.type !== 'patrol') continue;
        for (const p of u.intent.path) ctx.fillRect(p.x * T + 7, p.y * T + 7, 2, 2);
        const last = u.intent.path[u.intent.path.length - 1];
        if (last) { ctx.strokeStyle = 'rgba(255,225,77,0.75)'; ctx.lineWidth = 1; ctx.strokeRect(last.x * T + 4.5, last.y * T + 4.5, 7, 7); }
      }
      if (ov.rangeTiles) fillKeys(ov.rangeTiles, 'rgba(255,43,214,0.12)');
      if (ov.enemyReach) fillKeys(ov.enemyReach, 'rgba(255,154,43,0.2)');
      if (ov.moveTiles) {
        fillKeys(ov.moveTiles, 'rgba(41,240,255,0.10)');
        ctx.fillStyle = 'rgba(41,240,255,0.55)'; // centre dot so reachable squares read on any background
        for (const k of ov.moveTiles) ctx.fillRect((k % g.w) * T + 7, Math.floor(k / g.w) * T + 7, 2, 2);
      }
      if (ov.path && ov.path.length) {
        ctx.fillStyle = '#29f0ff';
        for (const p of ov.path) ctx.fillRect(p.x * T + 6, p.y * T + 6, 4, 4);
        const e = ov.path[ov.path.length - 1];
        ctx.strokeStyle = '#29f0ff';
        ctx.lineWidth = 1;
        ctx.strokeRect(e.x * T + 0.5, e.y * T + 0.5, T - 1, T - 1);
      }
    }

    // Units, back to front.
    const list = [...this.disp.values()].sort((a, b) => a.y - b.y);
    const pulse = 0.5 + 0.5 * Math.sin(t / 200);
    for (const d of list) {
      const u = this.unit(d.id);
      if (!u) continue;
      const px = d.x * T, py = d.y * T;
      if (!this.busy && ov.targets && ov.targets.includes(d.id)) {
        const pending = d.id === ov.pendingTarget;
        ctx.fillStyle = rgba('#ff2bd6', pending ? 0.45 : 0.18 + 0.2 * pulse);
        ctx.fillRect(px, py, T, T);
        ctx.strokeStyle = rgba('#ff2bd6', pending ? 1 : 0.6 + 0.4 * pulse);
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 1, py + 1, T - 2, T - 2);
      }
      if (!this.busy && ov.inspectId === d.id) {
        ctx.strokeStyle = '#29f0ff';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
      }
      if (this.busy && this.actorId === d.id) {
        ctx.strokeStyle = rgba('#ff9a2b', 0.5 + 0.5 * pulse);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(px + 8, py + 14, 7, 3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = d.alpha;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.ellipse(px + 8, py + 14.5, 5, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
      const bob = u.def && u.def.flying ? Math.round(Math.sin(t / 260 + d.id)) - 2 : 0;
      this.sprite(u.sprite, px, py + bob, d.facing && d.facing.x < 0);
      ctx.globalAlpha = 1;
      if (d.alpha >= 1) {
        const ratio = clamp(d.hp / d.maxHp, 0, 1);
        ctx.fillStyle = '#05060c';
        ctx.fillRect(px + 1, py + T - 2, T - 2, 2);
        ctx.fillStyle = u.team === 'player' ? '#29f0ff' : '#ff3355';
        ctx.fillRect(px + 1, py + T - 2, Math.max(1, Math.round((T - 2) * ratio)), 2);
      }
    }

    // Threat lines: each enemy that would hit the target square, from where it would shoot.
    if (!this.busy && ov.threats && ov.threats.length) {
      const tgt = ov.threatTarget;
      const t = pulse;
      for (const th of ov.threats) {
        const d = this.disp.get(th.id);
        if (!d) continue;
        ctx.strokeStyle = 'rgba(255,154,43,0.55)';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 2]);
        if (th.from.x !== d.x || th.from.y !== d.y) {
          ctx.beginPath();
          ctx.moveTo(d.x * T + 8, d.y * T + 8);
          ctx.lineTo(th.from.x * T + 8, th.from.y * T + 8);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.strokeStyle = rgba('#ff3355', 0.65 + 0.35 * t);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(th.from.x * T + 8, th.from.y * T + 8);
        ctx.lineTo(tgt.x * T + 8, tgt.y * T + 8);
        ctx.stroke();
        ctx.fillStyle = '#ff3355';
        ctx.fillRect(th.from.x * T + 6, th.from.y * T + 6, 4, 4);
      }
      ctx.strokeStyle = '#ff3355';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tgt.x * T + 1, tgt.y * T + 1, T - 2, T - 2);
    }

    // Effects.
    this.effects = this.effects.filter((e) => now - e.t0 < e.dur);
    for (const e of this.effects) {
      const k = (now - e.t0) / e.dur;
      ctx.globalAlpha = 1 - k;
      if (e.type === 'line') {
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(e.a.x * T + 8, e.a.y * T + 7);
        ctx.lineTo(e.b.x * T + 8, e.b.y * T + 7);
        ctx.stroke();
        ctx.fillStyle = e.color;
        ctx.fillRect(e.b.x * T + 5, e.b.y * T + 4, 6, 6);
      } else if (e.type === 'ring') {
        ctx.strokeStyle = '#ff9a2b';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(e.x * T + 8, e.y * T + 8, Math.max(1, e.r * T * k), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // ---- screen space (crisp text and icons)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    const ts = T * s;
    for (const d of list) {
      const u = this.unit(d.id);
      if (!u || d.alpha < 1) continue;
      const p = this.toScreen(d.x * T, d.y * T);
      if (d.block > 0) this.badge(p.x - 2, p.y + ts - 12, 'icon_shield', String(d.block), '#29f0ff');
      let i = 0;
      for (const [st, ic] of Object.entries(STATUS_ICON)) {
        if (u.status[st] > 0 && u.alive) {
          this.icon(ic, p.x + ts - 9, p.y + 1 + i * 10, 9);
          i++;
        }
      }
      if (!this.busy && u.team === 'enemy' && u.alive && u.intent) this.intentPlate(u, p.x + ts / 2, p.y);
    }

    if (!this.busy && ov.threats && ov.threats.length) {
      // Total damage label on the threatened square.
      const total = ov.threats.reduce((a, b) => a + b.damage, 0);
      const sp = this.toScreen((ov.threatTarget.x + 0.5) * T, ov.threatTarget.y * T);
      ctx.font = 'bold 12px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      const label = `-${total}`;
      const w = ctx.measureText(label).width + 8;
      ctx.fillStyle = '#ff3355';
      ctx.fillRect(sp.x - w / 2, sp.y - 15, w, 14);
      ctx.fillStyle = '#fff';
      ctx.fillText(label, sp.x, sp.y - 4);
    }
    if (!this.busy) {
      ctx.font = 'bold 11px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      // Step numbers along the planned path, so you can count your moves.
      if (ov.path) {
        ov.path.forEach((p, i) => {
          const sp = this.toScreen((p.x + 0.5) * T, (p.y + 0.5) * T);
          ctx.fillStyle = 'rgba(4,5,11,0.85)';
          ctx.fillRect(sp.x - 7, sp.y - 7, 14, 14);
          ctx.fillStyle = '#29f0ff';
          ctx.fillText(String(i + 1), sp.x, sp.y + 4);
        });
      }
      // Moves left, right at your feet.
      const hero = this.disp.get(this.state.activeUnitId);
      if (hero && ov.heroMoveLeft != null) {
        const hp = this.toScreen(hero.x * T, hero.y * T);
        const txt = `${ov.heroMoveLeft}`;
        ctx.fillStyle = ov.heroMoveLeft > 0 ? '#29f0ff' : '#6b7a9c';
        ctx.fillRect(hp.x + ts - 12, hp.y + ts - 12, 13, 13);
        ctx.fillStyle = '#04050b';
        ctx.fillText(txt, hp.x + ts - 5.5, hp.y + ts - 2);
      }
    }

    // Floating numbers.
    this.floaters = this.floaters.filter((f) => now - f.t0 < f.dur);
    for (const f of this.floaters) {
      const k = (now - f.t0) / f.dur;
      const p = this.toScreen(f.wx, f.wy);
      ctx.globalAlpha = 1 - k * k;
      ctx.font = `bold ${f.big ? 17 : 13}px ui-monospace, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#000';
      ctx.strokeText(f.text, p.x, p.y - 4 - 20 * k);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, p.x, p.y - 4 - 20 * k);
      ctx.globalAlpha = 1;
    }

    // Turn banner.
    if (this.banner) {
      const b = this.banner;
      const k = (now - b.t0) / b.dur;
      if (k >= 1) this.banner = null;
      else {
        const a = k < 0.15 ? k / 0.15 : k > 0.75 ? (1 - k) / 0.25 : 1;
        ctx.globalAlpha = a;
        ctx.fillStyle = 'rgba(4,5,11,0.78)';
        ctx.fillRect(0, this.cssH / 2 - 24, this.cssW, 48);
        ctx.fillStyle = b.color;
        ctx.fillRect(0, this.cssH / 2 - 24, this.cssW, 1);
        ctx.fillRect(0, this.cssH / 2 + 23, this.cssW, 1);
        ctx.font = 'bold 22px ui-monospace, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 12;
        ctx.fillText(b.text, this.cssW / 2, this.cssH / 2);
        ctx.shadowBlur = 0;
        ctx.textBaseline = 'alphabetic';
        ctx.globalAlpha = 1;
      }
    }

    // Rain over everything.
    ctx.strokeStyle = 'rgba(150,190,255,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const r of this.rain) {
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x + r.len * 0.22, r.y + r.len);
    }
    ctx.stroke();
  }

  badge(x, y, iconName, text, color) {
    const ctx = this.ctx;
    ctx.font = 'bold 10px ui-monospace, Consolas, monospace';
    const w = 12 + ctx.measureText(text).width + 3;
    ctx.fillStyle = 'rgba(4,5,11,0.85)';
    ctx.fillRect(x, y, w, 11);
    this.icon(iconName, x + 1, y + 1, 9);
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.fillText(text, x + 12, y + 9);
  }

  intentPlate(u, cx, top) {
    const ctx = this.ctx;
    const it = u.intent;
    const map = {
      attack: [it.kind === 'melee' ? 'icon_melee' : 'icon_shot', String(it.damage), '#ff3355'],
      cover: ['icon_shield', `+${it.block}`, '#29f0ff'],
      heal: ['icon_heal', `+${it.amount}`, '#4dff88'],
      buff: ['icon_buff', `+${it.amount}`, '#ff9a2b'],
      call: ['icon_call', '', '#9b5cff'],
      scan: ['icon_eye', '', '#ffe14d'],
      patrol: ['icon_patrol', '', '#ffe14d'],
      react: ['icon_alert', '', '#ffe14d'],
      stunned: ['icon_stun', '', '#ffe14d'],
    };
    const [ic, text, color] = map[it.type] || ['icon_alert', '?', '#fff'];
    ctx.font = 'bold 11px ui-monospace, Consolas, monospace';
    const tw = text ? ctx.measureText(text).width + 3 : 0;
    const w = 14 + tw;
    const x = Math.round(cx - w / 2), y = Math.round(top - 9);
    ctx.fillStyle = 'rgba(4,5,11,0.88)';
    ctx.fillRect(x, y, w, 13);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 12);
    this.icon(ic, x + 2, y + 2, 9);
    if (text) {
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.fillText(text, x + 13, y + 10);
    }
  }
}
