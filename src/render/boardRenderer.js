// Draws the combat board on a <canvas> in an isometric (Into the Breach style)
// view: diamond floor tiles, street walls and barriers, standing figures,
// vision cones, threat lines, intents and hit effects. It only READS game state.
//
// Animation: game rules resolve instantly and hand us a list of events. We keep
// our own "display" copy of each unit (position, HP shown...) and walk it
// through those events with small animations, then snap it to the real state.
//
// Coordinates: "grid" = squares (x, y). "world" = art pixels after the
// isometric projection. "screen" = CSS pixels on the canvas (camera applied).
import { CONFIG } from '../../data/config.js';
import { TIER_INFO } from '../../data/enemies.js';
import { SPRITES, spriteRow, animMs } from '../../data/sprites.js';
import { tileAt } from '../core/grid.js';
import { coneTiles } from '../core/stealth.js';
import { isRevealed } from '../core/fog.js';
import { bestRarity } from '../core/loot.js';
import { RARITY_COLOR } from '../../data/loot.js';
import { MISSIONS } from '../../data/missions.js';
import { THEMES, themeFor } from '../../data/themes.js';
import { pickFloor, pickWall, pickCover } from './tilePicker.js';

const TW = 32;          // diamond width in art pixels
const TH = 16;          // diamond height
const WALL_H = 20;      // street/room walls: a little taller than a person
const UNIT = 32;        // figures are 32x32 art drawn 1:1 (same pixel size as the tiles)
const MAX_LIFT = 48;     // tallest map art (back buildings) above its square
const TOP_PAD = MAX_LIFT + 30; // room above the map for walls and intent plates
const KIND_COLOR = { melee: '#ff2bd6', shot: '#ff9a2b', hack: '#9b5cff' };
const STATUS_ICON = { burn: 'icon_burn', poison: 'icon_poison', freeze: 'icon_freeze', stun: 'icon_stun' };
const STATUS_COLOR = { burn: '#ff9a2b', poison: '#4dff88', freeze: '#6fb6ff', stun: '#ffe14d' };
const STATUS_LABEL = { burn: 'BURN', poison: 'POISON', freeze: 'FROZEN', stun: 'STUNNED' };
const FONT = 'ui-monospace, Consolas, monospace';

function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
/** Blend two '#rrggbb' colours: t = 0 gives a, 1 gives b. */
function mixHex(a, b, t) {
  const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(((p >> s) & 255) * (1 - t) + ((q >> s) & 255) * t);
  return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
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
    this.floorLayer = null;
    this.blocks = [];
    this.disp = new Map();
    this.overlay = {};
    this.floaters = [];
    this.effects = [];
    this.banner = null;
    this.busy = false;
    this.actorId = null;
    this.speed = 1; // menu setting; tests raise it to skip animation time
    this.coneCache = new Map();
    this.ox = 0;
    this.worldW = 1;
    this.worldH = 1;
    this.rain = [];
    for (let i = 0; i < 70; i++) this.rain.push(this.newDrop(true));
    this.lastT = performance.now();
    const loop = (t) => { this.frame(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  // ------------------------------------------------------------ projection

  /** Grid point (can be fractional; corners are whole numbers) -> world pixels. */
  proj(fx, fy) {
    return { x: (fx - fy) * (TW / 2) + this.ox, y: (fx + fy) * (TH / 2) + TOP_PAD };
  }

  /** Centre of square (x, y) on the floor, in world pixels. */
  centre(x, y) {
    return this.proj(x + 0.5, y + 0.5);
  }

  worldToGrid(wx, wy) {
    const a = (wx - this.ox) / (TW / 2);
    const b = (wy - TOP_PAD) / (TH / 2);
    return { fx: (a + b) / 2, fy: (b - a) / 2 };
  }

  toScreen(wx, wy) {
    return { x: (wx - this.cam.x) * this.cam.s, y: (wy - this.cam.y) * this.cam.s };
  }

  /** Path of the diamond for square (x, y), in world pixels. */
  diamond(ctx, x, y, inset = 0) {
    const c = this.centre(x, y);
    const hw = TW / 2 - inset * 2, hh = TH / 2 - inset;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - hh);
    ctx.lineTo(c.x + hw, c.y);
    ctx.lineTo(c.x, c.y + hh);
    ctx.lineTo(c.x - hw, c.y);
    ctx.closePath();
  }

  fillTile(x, y, color) {
    this.ctx.fillStyle = color;
    this.diamond(this.ctx, x, y);
    this.ctx.fill();
  }

  // ------------------------------------------------------------ setup

  setState(state) {
    this.state = state;
    // Loot piles as shown on screen. The rules remove a pile the moment a move is
    // confirmed; the screen keeps it until the hero actually gets there.
    this.lootShown = state && state.loot ? [...state.loot] : [];
    const g = state.grid;
    this.ox = g.h * (TW / 2);
    this.worldW = (g.w + g.h) * (TW / 2);
    this.worldH = (g.w + g.h) * (TH / 2) + TOP_PAD + 8;
    // Colour mood for this area (data/themes.js). themeOverride lets the
    // check page (tests/themes.html) show one map in every theme.
    this.theme = (this.themeOverride && THEMES[this.themeOverride]) || themeFor(MISSIONS[state.missionId], g.theme);
    this.themeCache = {};
    this.greyCache = {};
    this.bounds = this.mapBounds();
    this.tileCentres = null;
    this.disp.clear();
    this.coneCache.clear();
    this.floaters = [];
    this.effects = [];
    this.banner = null;
    this.buildStatic();
    this.sync();
    this.resize();
    this.home();
  }

  /** Snap the display copy to the real game state. */
  sync() {
    if (!this.state) return;
    this.lootShown = this.state.loot ? [...this.state.loot] : [];
    for (const u of this.state.units) {
      if (!u.alive) { this.disp.delete(u.id); continue; }
      let d = this.disp.get(u.id);
      if (!d) { d = { id: u.id }; this.disp.set(u.id, d); }
      Object.assign(d, {
        x: u.x, y: u.y, hp: u.hp, maxHp: u.maxHp, block: u.block, armor: u.armor || 0,
        aware: u.aware, facing: { ...u.facing }, alpha: 1,
      });
    }
  }

  unit(id) {
    return this.state.units.find((u) => u.id === id);
  }

  /**
   * Pre-draws the floor (tiles, neon glow, reflections) into one image.
   * Buildings and barriers are drawn every frame instead, sorted with the
   * figures so nearer things correctly hide farther ones.
   */
  buildStatic() {
    const g = this.state.grid;
    const c = document.createElement('canvas');
    c.width = Math.ceil(this.worldW);
    c.height = Math.ceil(this.worldH);
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    const hash = (a, b) => (((a * 73856093) ^ (b * 19349663)) >>> 0);
    this.blocks = [];
    const signs = [];
    // Raw tiles: 'void' = solid city block outside the playable area (not drawn).
    const raw = (xx, yy) => (xx < 0 || yy < 0 || xx >= g.w || yy >= g.h ? 'void' : g.tiles[yy * g.w + xx]);
    this.drawBackdrop(x, raw, hash);
    for (let ty = 0; ty < g.h; ty++) {
      for (let tx = 0; tx < g.w; tx++) {
        const t = raw(tx, ty);
        if (t === 'void') continue;
        const top = this.proj(tx, ty);
        if (t === 'wall') {
          const deco = g.decor && g.decor[ty * g.w + tx];
          if (deco && deco.n === 'pillar') {
            if (this.img.t_st_pave_0) x.drawImage(this.timg(pickFloor(g, tx, ty)), top.x - TW / 2, top.y);
            this.blocks.push({ type: 'wall', x: tx, y: ty, k: ty * g.w + tx, img: 't_pillar', sign: null });
            continue;
          }
          const pick = pickWall(g, tx, ty);
          // Neon signs hang on faces that look onto the street.
          const faceS = tileAt(g, tx, ty + 1) !== 'wall';
          const faceE = tileAt(g, tx + 1, ty) !== 'wall';
          let sign = null;
          if (pick.sign && (faceS || faceE) && hash(tx, ty) % 4 === 0) {
            const cols = this.theme.signs;
            sign = { face: faceS ? 'S' : 'E', color: cols[hash(ty, tx) % cols.length] };
            signs.push({ tx: faceS ? tx : tx + 1, ty: faceS ? ty + 1 : ty, color: sign.color });
          }
          // The map's near edges (bottom-left and bottom-right on screen) get a low
          // barrier instead of a building, so they never hide the street.
          const near = tx === g.w - 1 || ty === g.h - 1 || raw(tx + 1, ty) === 'void' || raw(tx, ty + 1) === 'void';
          this.blocks.push({ type: near ? 'edge' : 'wall', x: tx, y: ty, k: ty * g.w + tx, img: near ? 'tile_edge' : pick.img, sign: near ? null : sign });
          continue;
        }
        const im = this.timg(pickFloor(g, tx, ty)) || this.timg(hash(tx, ty) % 4 === 0 ? 'tile_floor2' : 'tile_floor');
        if (im) x.drawImage(im, top.x - TW / 2, top.y);
        if (t === 'spawn' && this.img.tile_spawn) x.drawImage(this.img.tile_spawn, top.x - TW / 2, top.y);
        if (t === 'cover') this.blocks.push({ type: 'cover', x: tx, y: ty, k: ty * g.w + tx, img: pickCover(g, tx, ty) });
      }
    }
    // Neon light pooling on the wet street in front of each sign.
    x.globalCompositeOperation = 'lighter';
    for (const s of signs) {
      const p = this.centre(s.tx, s.ty);
      const gr = x.createRadialGradient(p.x, p.y, 1, p.x, p.y, TW * 1.8);
      gr.addColorStop(0, rgba(s.color, this.theme.glow || 0.22));
      gr.addColorStop(1, rgba(s.color, 0));
      x.fillStyle = gr;
      x.fillRect(p.x - TW * 2, p.y - TW, TW * 4, TW * 2);
      // Wet-street reflection (audit fix #5): the sign smeared straight down
      // the screen in a few broken vertical streaks that fade out.
      const h0 = hash(s.tx * 7, s.ty * 3);
      for (let i = 0; i < 5; i++) {
        const sx = Math.round(p.x) - 6 + i * 3 + ((h0 >> i) & 1);
        const len = 6 + ((h0 >> (i * 3)) % 9);
        const sy = Math.round(p.y) - 4 + ((h0 >> (i + 4)) & 3);
        for (let k = 0; k < len; k += 2) {
          x.fillStyle = rgba(s.color, (this.theme.glow || 0.22) * 1.3 * (1 - k / len));
          x.fillRect(sx, sy + k, 1, 1 + ((k >> 1) & 1));
        }
      }
    }
    // Puddles mirror whatever light is near: a soft sheen in the nearest sign
    // colour (or the theme's lamp light) over the dark water.
    for (let ty = 0; ty < g.h; ty++) {
      for (let tx = 0; tx < g.w; tx++) {
        const t = raw(tx, ty);
        if (t !== 'floor' && t !== 'cover') continue;
        if (!/puddle/.test(pickFloor(g, tx, ty))) continue;
        let col = this.theme.light, best = 9;
        for (const s of signs) {
          const d = Math.abs(s.tx - tx) + Math.abs(s.ty - ty);
          if (d < best) { best = d; col = s.color; }
        }
        const p = this.centre(tx, ty);
        x.fillStyle = rgba(col, best < 5 ? 0.3 : 0.14);
        for (let k = 0; k < 4; k++) x.fillRect(Math.round(p.x) - 2 + k * 2, Math.round(p.y) - 3 + (k & 1), 1, 3 + (k & 1) * 2);
      }
    }
    // Street / ceiling light pools in the theme's light colour, on open squares
    // beside a wall (where a lamp would hang). How many depends on the theme.
    const th = this.theme;
    for (let ty = 0; ty < g.h; ty++) {
      for (let tx = 0; tx < g.w; tx++) {
        const t = raw(tx, ty);
        if (t !== 'floor' && t !== 'cover') continue;
        const byWall = raw(tx - 1, ty) === 'wall' || raw(tx, ty - 1) === 'wall';
        if (!byWall || (hash(tx * 3 + 1, ty * 5 + 2) % 1000) / 1000 > th.lamps * 0.09) continue;
        const p = this.centre(tx, ty);
        const gr = x.createRadialGradient(p.x, p.y, 1, p.x, p.y, TW * 2.2);
        gr.addColorStop(0, rgba(th.light, th.lightA));
        gr.addColorStop(0.6, rgba(th.light, th.lightA * 0.35));
        gr.addColorStop(1, rgba(th.light, 0));
        x.fillStyle = gr;
        x.fillRect(p.x - TW * 2.5, p.y - TW * 1.3, TW * 5, TW * 2.6);
      }
    }
    // Warehouse halls (audit fix #7): rows of overhead lights, alternating
    // cold fluorescent and the theme's warm work lamps, on a fixed grid so the
    // hall reads as one big lit room.
    if (g.theme === 'warehouse' && g.zone) {
      for (let ty = 1; ty < g.h; ty += 4) {
        for (let tx = 1; tx < g.w; tx += 4) {
          const z = g.zone[ty * g.w + tx];
          if (z === 1 || z === 5) continue; // not over the open yard (1) or offices (5)
          const t = raw(tx, ty);
          if (t === 'void' || t === 'wall') continue;
          const p = this.centre(tx, ty);
          const cold = ((tx >> 2) + (ty >> 2)) % 2 === 0;
          const col = cold ? '#bfe6ff' : th.light;
          const gr = x.createRadialGradient(p.x, p.y, 1, p.x, p.y, TW * 2);
          gr.addColorStop(0, rgba(col, 0.24));
          gr.addColorStop(0.5, rgba(col, 0.1));
          gr.addColorStop(1, rgba(col, 0));
          x.fillStyle = gr;
          x.fillRect(p.x - TW * 2, p.y - TW, TW * 4, TW * 2);
        }
      }
    }
    x.globalCompositeOperation = 'source-over';
    this.floorLayer = c;
    this.fogLayer = null;
    this.fogVer = -1;
  }

  /**
   * The city past the edge of the map (audit fix #12). Void squares behind the
   * map (higher on screen) get dark silhouette blocks with a few dim windows;
   * void squares in front of it get a dark ground plane that fades out. All of
   * it is pure decoration on the pre-drawn floor layer: it never covers a
   * playable square, because a block is only placed where every square it
   * could overlap on screen is void too.
   */
  drawBackdrop(x, raw, hash) {
    const g = this.state.grid;
    const th = this.theme;
    const W = g.w, H = g.h, R = 5;
    // Distance (in squares) from each void square to the nearest map square.
    const dist = new Int8Array(W * H).fill(99);
    const q = [];
    for (let k = 0; k < W * H; k++) if (g.tiles[k] !== 'void') { dist[k] = 0; q.push(k); }
    for (let i = 0; i < q.length; i++) {
      const k = q[i], kx = k % W, ky = (k / W) | 0;
      if (dist[k] >= R) continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = kx + dx, ny = ky + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx;
        if (dist[n] > dist[k] + 1) { dist[n] = dist[k] + 1; q.push(n); }
      }
    }
    const allVoid = (tx, ty, n) => {
      for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) if (raw(tx - a, ty - b) !== 'void') return false;
      return true;
    };
    const base = mixHex(th.void, '#2a3048', 0.35);
    const ground = mixHex(th.void, '#1c2133', 0.5);
    const cells = [];
    for (let ty = 0; ty < H; ty++) {
      for (let tx = 0; tx < W; tx++) {
        const d = dist[ty * W + tx];
        if (d === 0 || d > R) continue;
        // Ground plane, fading with distance from the map.
        x.globalAlpha = 0.7 * (1 - (d - 1) / R);
        x.fillStyle = ground;
        this.diamond(x, tx, ty);
        x.fill();
        x.globalAlpha = 1;
        // Is there map in front of this square (lower on screen)? Then it is
        // "behind" the map and may hold a building, if it overlaps only void.
        const h = hash(tx * 11 + 3, ty * 13 + 5);
        const levels = 1 + Math.min(3, d - 1 + (h % 2)); // taller further back
        if (!allVoid(tx, ty, levels)) continue;
        let front = false;
        for (let s = 1; s <= R && !front; s++) front = raw(tx + s, ty + s) !== 'void' || raw(tx + s, ty) !== 'void' || raw(tx, ty + s) !== 'void';
        if (!front || h % 5 === 0) continue; // gaps between blocks
        cells.push({ tx, ty, hpx: levels * 12 + (h % 9), d, h });
      }
    }
    cells.sort((a, b) => a.tx + a.ty - (b.tx + b.ty));
    for (const c of cells) {
      const p = this.centre(c.tx, c.ty);
      const hw = TW / 2, hh = TH / 2, H2 = c.hpx;
      const fade = 1 - (c.d - 1) / (R + 1);
      const L = mixHex(th.void, base, 0.75 * fade), Rt = mixHex(th.void, base, fade), T = mixHex(th.void, base, Math.min(1, fade * 1.25));
      // left face, right face, roof
      x.fillStyle = L;
      x.beginPath(); x.moveTo(p.x - hw, p.y); x.lineTo(p.x, p.y + hh); x.lineTo(p.x, p.y + hh - H2); x.lineTo(p.x - hw, p.y - H2); x.fill();
      x.fillStyle = Rt;
      x.beginPath(); x.moveTo(p.x + hw, p.y); x.lineTo(p.x, p.y + hh); x.lineTo(p.x, p.y + hh - H2); x.lineTo(p.x + hw, p.y - H2); x.fill();
      x.fillStyle = T;
      x.beginPath(); x.moveTo(p.x, p.y - hh - H2); x.lineTo(p.x + hw, p.y - H2); x.lineTo(p.x, p.y + hh - H2); x.lineTo(p.x - hw, p.y - H2); x.fill();
      // A few dim lit windows on both faces.
      for (let wy = 6; wy < H2 - 3; wy += 4) {
        for (let wx = 2; wx < hw - 1; wx += 3) {
          const r = hash(c.tx * 31 + wx, c.ty * 17 + wy * 3) % 100;
          if (r > 9) continue;
          x.fillStyle = rgba(r < 2 ? th.signs[c.h % th.signs.length] : th.light, 0.35 * fade);
          const side = r & 1 ? 1 : -1;
          x.fillRect(Math.round(p.x + side * wx - (side < 0 ? 1 : 0)), Math.round(p.y + hh - wx / 2 - wy), 1, 1);
        }
      }
      if (c.h % 7 === 1) { // roof antenna with a red warning light
        x.fillStyle = T;
        x.fillRect(Math.round(p.x), Math.round(p.y - H2 - 8), 1, 8);
        x.fillStyle = rgba('#ff3355', 0.6 * fade);
        x.fillRect(Math.round(p.x), Math.round(p.y - H2 - 9), 1, 1);
      }
    }
  }

  /**
   * Grey veil over what you haven't explored yet (you still see the layout as
   * an outline), and a light dimming over explored squares you can't see now.
   */
  buildFog() {
    const f = this.state.fog;
    const g = this.state.grid;
    if (!this.fogLayer) {
      this.fogLayer = document.createElement('canvas');
      this.fogLayer.width = this.floorLayer.width;
      this.fogLayer.height = this.floorLayer.height;
    }
    const x = this.fogLayer.getContext('2d');
    x.clearRect(0, 0, this.fogLayer.width, this.fogLayer.height);
    x.lineWidth = 0.6;
    for (let ty = 0; ty < g.h; ty++) {
      for (let tx = 0; tx < g.w; tx++) {
        const k = ty * g.w + tx;
        const t = g.tiles[k];
        if (t === 'void' || t === 'wall' || f.visible[k]) continue;
        this.diamond(x, tx, ty);
        if (!f.seen[k]) {
          x.fillStyle = this.theme.fog;
          x.fill();
          x.strokeStyle = 'rgba(120,132,160,0.22)';
          x.stroke();
        } else {
          x.fillStyle = 'rgba(4,5,12,0.4)';
          x.fill();
        }
      }
    }
    this.fogVer = f.version;
  }

  /**
   * Map art in the area's colour theme (cached per image): drained by
   * theme.desat, then multiplied by theme.tint. Bright, saturated pixels (neon
   * windows, signs, hazard lights) stay bright but take the theme's light colours.
   */
  timg(name) {
    const im = this.img[name];
    const th = this.theme;
    if (!im || !th) return im;
    if (this.themeCache[name]) return this.themeCache[name];
    const c = document.createElement('canvas');
    c.width = im.width;
    c.height = im.height;
    const x = c.getContext('2d');
    x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height);
    const n = parseInt(th.tint.slice(1), 16);
    const tr = ((n >> 16) & 255) / 255, tg = ((n >> 8) & 255) / 255, tb = (n & 255) / 255;
    const ds = th.desat || 0;
    // Neon in the art is recoloured into the area's own lights: warm window
    // glow -> theme light, pink -> first sign colour, cyan/blue -> second.
    const rgb = (h) => { const v = parseInt(h.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
    const warm = rgb(th.light), neonA = rgb(th.signs[0]), neonB = rgb(th.signs[1 % th.signs.length]);
    // Hue wash (owner, 2026-12-03: "accent colours must be expressed more"):
    // every non-neon pixel is pulled toward the area's wash colour at its own
    // brightness, so the whole district is clearly green, red, blue... while
    // staying dark enough for the neon to glow against it.
    const wash = rgb(th.wash || th.light), wA = th.washA || 0;
    const wl = Math.max(1, wash[0] * 0.3 + wash[1] * 0.59 + wash[2] * 0.11);
    for (let i = 0; i < d.data.length; i += 4) {
      const r = d.data[i], g = d.data[i + 1], b = d.data[i + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      if (mx > 130 && mx - mn > 60) {
        const to = r >= g && r >= b ? (b > g ? neonA : warm) : neonB;
        // Full recolour, kept bright: neon is the loudest thing in the area.
        const k = Math.min(1, 0.35 + mx / 255);
        d.data[i] = to[0] * k;
        d.data[i + 1] = to[1] * k;
        d.data[i + 2] = to[2] * k;
        continue;
      }
      const l = r * 0.3 + g * 0.59 + b * 0.11;
      let R = (r + (l - r) * ds) * tr, G = (g + (l - g) * ds) * tg, B = (b + (l - b) * ds) * tb;
      if (wA) {
        const L = R * 0.3 + G * 0.59 + B * 0.11, f = L / wl;
        R += (wash[0] * f - R) * wA; G += (wash[1] * f - G) * wA; B += (wash[2] * f - B) * wA;
      }
      d.data[i] = R; d.data[i + 1] = G; d.data[i + 2] = B;
    }
    x.putImageData(d, 0, 0);
    this.themeCache[name] = c;
    return c;
  }

  /** Grey, darkened copy of an image (walls and cover you haven't seen yet). */
  greyImg(name) {
    this.greyCache = this.greyCache || {};
    if (this.greyCache[name]) return this.greyCache[name];
    const im = this.img[name];
    if (!im) return null;
    const c = document.createElement('canvas');
    c.width = im.width;
    c.height = im.height;
    const x = c.getContext('2d');
    x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = (d.data[i] * 0.3 + d.data[i + 1] * 0.59 + d.data[i + 2] * 0.11) * 0.42 + 14;
      d.data[i] = v; d.data[i + 1] = v; d.data[i + 2] = v + 6;
    }
    x.putImageData(d, 0, 0);
    this.greyCache[name] = c;
    return c;
  }

  /** Is this unit drawn? Enemies outside your sight are hidden on mission maps. */
  shown(d) {
    const u = this.unit(d.id);
    if (!u) return true;
    if (d.dyingT) return true;
    return isRevealed(this.state, u);
  }

  // ------------------------------------------------------------ camera
  //
  // Audit fix #2: the camera used to clamp to the whole isometric diamond, which
  // on these long, bent maps is mostly empty void. It now clamps to the box
  // round the squares that actually exist (plus building height), lets at most
  // CAM_SLACK of the view hang past that edge, and fits that box for "Fit".

  /** World-pixel box round every non-void square (walls include their height). */
  mapBounds() {
    const g = this.state.grid;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let ty = 0; ty < g.h; ty++) {
      for (let tx = 0; tx < g.w; tx++) {
        const t = g.tiles[ty * g.w + tx];
        if (t === 'void') continue;
        const left = this.proj(tx, ty + 1).x, right = this.proj(tx + 1, ty).x;
        const top = this.proj(tx, ty).y - (t === 'wall' ? MAX_LIFT : 0);
        const bottom = this.proj(tx + 1, ty + 1).y;
        if (left < x0) x0 = left;
        if (right > x1) x1 = right;
        if (top < y0) y0 = top;
        if (bottom > y1) y1 = bottom;
      }
    }
    if (x0 === Infinity) return { x0: 0, y0: 0, x1: this.worldW, y1: this.worldH };
    const pad = 6;
    return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.cssW = Math.max(1, r.width);
    this.cssH = Math.max(1, r.height);
    this.dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
    if (this.state) {
      const b = this.bounds;
      this.fitScale = Math.min(this.cssW / (b.x1 - b.x0), this.cssH / (b.y1 - b.y0));
      if (this.cam.s < this.fitScale) this.cam.s = this.fitScale;
      this.clampCam();
    }
  }

  /** Close-up zoom: about 6.5 squares across on a phone, never so close that a tall screen shows too little. */
  homeScale() {
    const across = this.cssW / (TW * 6.5);
    const tall = this.cssH / (TH * 16); // short boards (small phones) stay a bit wider
    return Math.max(this.fitScale, Math.min(across, Math.max(tall, across * 0.85)));
  }

  /**
   * Camera position that keeps world point c (the hero's feet) comfortably
   * inside the view while showing as much map and as little void as possible.
   * The maps are long and bent, so the box round them still has empty corners;
   * this slides the view (hero anywhere in the middle area) toward the streets.
   */
  bestView(c, vw, vh) {
    const { rx, ry } = this.camRange(vw, vh);
    const g = this.state.grid;
    if (!this.tileCentres) {
      this.tileCentres = [];
      for (let k = 0; k < g.tiles.length; k++) {
        if (g.tiles[k] === 'void') continue;
        this.tileCentres.push(this.centre(k % g.w, Math.floor(k / g.w)));
      }
    }
    let best = null;
    for (const fx of [0.5, 0.4, 0.6, 0.3, 0.7]) {
      for (const fy of [0.55, 0.45, 0.65, 0.4, 0.72]) {
        const x = clamp(c.x - vw * fx, rx[0], rx[1]), y = clamp(c.y - vh * fy, ry[0], ry[1]);
        let n = 0;
        for (const p of this.tileCentres) if (p.x > x && p.x < x + vw && p.y > y && p.y < y + vh) n++;
        // Small preference for the hero near the middle, so ties stay centred.
        const score = n - (Math.abs(fx - 0.5) + Math.abs(fy - 0.55)) * 4;
        if (!best || score > best.score) best = { x, y, score };
      }
    }
    return best;
  }

  /** Default view: zoomed in enough for comfortable taps, centred on the player. */
  home() {
    this.cam.s = this.homeScale();
    const h = this.disp.get(this.state.activeUnitId);
    if (h) {
      const v = this.bestView(this.centre(h.x, h.y), this.cssW / this.cam.s, this.cssH / this.cam.s);
      this.cam.x = v.x;
      this.cam.y = v.y;
    }
    this.camTarget = null;
    this.clampCam();
  }

  /** Toggle between the whole map and the close-up view on the player. */
  fit() {
    if (!this.isZoomed()) { this.home(); return; }
    this.cam.s = this.fitScale;
    this.camTarget = null;
    this.clampCam();
  }

  isZoomed() {
    return this.cam.s > this.fitScale * 1.02;
  }

  /** Where the camera may sit for a given view size (world pixels). */
  camRange(vw, vh) {
    const b = this.bounds;
    const SLACK = 0.1; // at most this much of the view may show void past the map edge
    const sx = vw * SLACK, sy = vh * SLACK;
    const bw = b.x1 - b.x0, bh = b.y1 - b.y0;
    const rx = vw >= bw ? [b.x0 + (bw - vw) / 2, b.x0 + (bw - vw) / 2] : [b.x0 - sx, b.x1 - vw + sx];
    const ry = vh >= bh ? [b.y0 + (bh - vh) / 2, b.y0 + (bh - vh) / 2] : [b.y0 - sy, b.y1 - vh + sy];
    return { rx, ry };
  }

  clampCam() {
    if (!this.state || !this.bounds) return;
    const vw = this.cssW / this.cam.s, vh = this.cssH / this.cam.s;
    const { rx, ry } = this.camRange(vw, vh);
    this.cam.x = clamp(this.cam.x, rx[0], rx[1]);
    this.cam.y = clamp(this.cam.y, ry[0], ry[1]);
  }

  zoomAt(factor, sx, sy) {
    const s0 = this.cam.s;
    const s1 = clamp(s0 * factor, this.fitScale, Math.max(this.fitScale * 5, 4));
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

  /** Smoothly bring a unit into view (only matters when zoomed in). */
  follow(d) {
    if (!this.isZoomed()) return;
    const c = this.centre(d.x, d.y);
    const vw = this.cssW / this.cam.s, vh = this.cssH / this.cam.s;
    // Only move if the unit leaves the middle of the view, so it doesn't swim
    // constantly. The box sits low because the figure and its plates rise above
    // its feet, and the top-right corner holds the zoom buttons.
    const sx = c.x - this.cam.x, sy = c.y - this.cam.y;
    if (sx > vw * 0.22 && sx < vw * 0.72 && sy > vh * 0.36 && sy < vh * 0.74) return;
    const v = this.bestView(c, vw, vh);
    this.camTarget = { x: v.x, y: v.y };
  }

  /** Which square was tapped. Tapping a figure counts even if it overlaps the square behind. */
  screenToTile(sx, sy) {
    const wx = this.cam.x + sx / this.cam.s, wy = this.cam.y + sy / this.cam.s;
    let hit = null;
    for (const d of this.disp.values()) {
      // Only enemies' bodies are tappable (to target or inspect them); the
      // player's own figure would otherwise steal taps meant for the square behind.
      if (d.id === this.state.activeUnitId || !this.shown(d)) continue;
      const c = this.centre(d.x, d.y);
      if (wx > c.x - 7 && wx < c.x + 7 && wy > c.y - UNIT + 2 && wy < c.y + 3) {
        if (!hit || d.x + d.y > hit.x + hit.y) hit = d;
      }
    }
    if (hit) return { x: Math.round(hit.x), y: Math.round(hit.y) };
    const g = this.worldToGrid(wx, wy);
    return { x: Math.floor(g.fx), y: Math.floor(g.fy) };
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

  /**
   * Floating text over a unit. Audit fix #4: texts that start close together
   * (same or neighbouring square, still on screen) used to print on top of each
   * other. Each new one now takes the next free "slot": it starts one line
   * higher and a moment later, so "CALLING BACKUP" and "REINFORCEMENT" both read.
   */
  float(d, text, color, big = false) {
    if (!d) return;
    const c = this.centre(d.x, d.y);
    const now = performance.now();
    const dur = 1100 / this.speed;
    let wx = c.x, wy = c.y - UNIT - 4;
    const used = new Set();
    let anchor = null;
    for (const f of this.floaters) {
      if (now - f.t0 > f.dur * 0.7) continue; // nearly faded: its spot is free again
      if (Math.abs(f.wx - wx) < TW * 1.2 && Math.abs(f.wy - wy) < TH * 1.5) {
        used.add(f.slot);
        if (!anchor) anchor = f;
      }
    }
    // Stack on the first label's spot, so a neighbour square (drawn a little
    // lower on screen) still lands on the next line up, not on top of it.
    if (anchor) { wx = anchor.wx; wy = anchor.wy; }
    let slot = 0;
    while (used.has(slot)) slot++;
    slot = Math.min(slot, 3);
    this.floaters.push({ text, color, wx, wy, slot, t0: now + (slot * 140) / this.speed, dur, big });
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

  /**
   * The enemy-turn feed: one short line per visible enemy saying what it did
   * ("Ganger: walked 3, spotted you!"), instead of the camera chasing it.
   */
  feedNote(ev, d) {
    if (!this.onFeed) return;
    if (ev.t === 'phase') { this.feedCur = null; return; }
    const id = ev.t === 'heal' ? ev.sourceId : ev.id;
    const u = id != null ? this.unit(id) : null;
    if (!u || u.team !== 'enemy') return;
    const dd = this.disp.get(id);
    if (dd && !this.shown(dd)) return;
    const hero = this.unit(this.state.activeUnitId);
    let part = null;
    switch (ev.t) {
      case 'move': if (!ev.push && ev.path.length) part = `walked ${ev.path.length}`; break;
      case 'face': part = 'looked around'; break;
      case 'attack': part = ev.targetId === hero?.id ? 'attacked you' : 'attacked'; break;
      case 'slam': part = ev.shape === 'cone' ? 'shockwave' : ev.shape === 'vent' ? 'burst out of a vent' : 'ground slam'; break;
      case 'blink': part = 'slipped away'; break;
      case 'heal': if (ev.sourceId !== ev.id) part = `patched up ${this.unit(ev.id)?.name || 'an ally'}`; break;
      case 'alert': part = 'spotted you!'; break;
      case 'lost': part = 'lost you'; break;
      case 'call': part = 'called for backup'; break;
      case 'buff': part = 'powered up'; break;
      case 'text': if (ev.text === '?!') part = 'heard something'; break;
      default:
    }
    if (!part) return;
    if (!this.feedCur || this.feedCur.id !== id) {
      this.feedCur = { id, name: u.name, parts: [], t: performance.now() };
      this.feed = [...(this.feed || []), this.feedCur].slice(-4);
    }
    const c = this.feedCur;
    // "walked 2, walked 3" reads as "walked 5"
    const last = c.parts[c.parts.length - 1];
    if (part.startsWith('walked') && last && last.startsWith('walked')) c.parts[c.parts.length - 1] = `walked ${+last.split(' ')[1] + +part.split(' ')[1]}`;
    else if (last !== part) c.parts.push(part);
    c.t = performance.now();
    this.onFeed(this.feed);
  }

  async handle(ev) {
    const A = CONFIG.anim;
    const d = ev.id != null ? this.disp.get(ev.id) : null;
    let now = performance.now();
    // Enemies out of sight act without animation, so big maps don't make you
    // wait for guards you can't see walking around.
    if (d && ['actor', 'move', 'face', 'text', 'alert', 'lost', 'call', 'buff'].includes(ev.t)) {
      const u = this.unit(ev.id);
      if (u && u.team === 'enemy' && !this.shown(d)) {
        if (ev.t === 'move' && ev.path.length) {
          const last = ev.path[ev.path.length - 1];
          const prev = ev.path.length > 1 ? ev.path[ev.path.length - 2] : d;
          const fx = Math.sign(last.x - Math.round(prev.x)), fy = Math.sign(last.y - Math.round(prev.y));
          if (fx || fy) d.facing = { x: fx, y: fy };
          d.x = last.x;
          d.y = last.y;
        }
        if (ev.t === 'face') d.facing = { ...ev.facing };
        if (ev.t === 'alert') d.aware = true;
        if (ev.t === 'lost') d.aware = false;
        return;
      }
    }
    this.feedNote(ev, d);
    switch (ev.t) {
      case 'actor':
        // One enemy at a time: mark it and pause briefly. The camera stays on
        // you (owner, round 12); a short line in the feed says what it did.
        this.actorId = ev.id;
        if (d && this.shown(d)) await this.wait(A.actorMs * 0.5);
        return;
      case 'move': {
        if (!d) return;
        if (!ev.push) d.walkT = performance.now();
        for (const p of ev.path) {
          // Knocked-back units slide without turning around.
          const fx = Math.sign(p.x - Math.round(d.x)), fy = Math.sign(p.y - Math.round(d.y));
          if ((fx || fy) && !ev.push) d.facing = { x: fx, y: fy };
          await this.tween(d, p, ev.push ? A.stepMs * 0.6 : A.stepMs);
          if (ev.id === this.state.activeUnitId) this.follow(d);
        }
        d.walkT = 0;
        return;
      }
      case 'skill': {
        if (ev.targetId === ev.sourceId) return;
        await this.windUp(ev.sourceId, ev.targetId);
        const kind = ev.type === 'hack' ? 'hack' : ev.range > 1 ? 'shot' : 'melee';
        this.lineEffect(ev.sourceId, ev.targetId, kind, now, { hits: ev.hits, explode: ev.explode, blade: ev.blade });
        await this.wait(A.attackMs);
        return;
      }
      case 'slam':
        // The legendary pounds the marked squares: a flash on each, then the shockwave.
        if (d) d.hitT = 0;
        if (await this.windUp(ev.id, null, 330)) now = performance.now();
        this.effects.push({ type: 'slam', tiles: ev.tiles, t0: now, dur: 900 / this.speed });
        this.float(d, ev.shape === 'cone' ? 'SHOCKWAVE' : ev.shape === 'vent' ? 'VENT STRIKE' : 'GROUND SLAM', '#ffb02b', true);
        await this.wait(A.attackMs);
        return;
      case 'attack':
        if (await this.windUp(ev.id, ev.targetId)) now = performance.now();
        this.lineEffect(ev.id, ev.targetId, ev.kind, now);
        if (ev.covered) this.float(this.disp.get(ev.targetId), 'COVER', '#8fa3c7');
        await this.wait(A.attackMs);
        return;
      case 'damage':
        if (d) {
          d.hp = Math.max(0, d.hp - ev.amount);
          d.block = Math.max(0, d.block - ev.absorbed);
          if (ev.armor !== undefined) d.armor = ev.armor;
          if (this.onHp) this.onHp(ev.id);
          if (ev.amount > 0) {
            const label = ev.cause === 'burn' ? ' BURN' : ev.cause === 'poison' ? ' POISON' : ev.cause === 'ambush' ? '!' : '';
            this.float(d, `-${ev.amount}${label}`, ev.cause === 'ambush' ? '#ffe14d' : '#ff3355', ev.cause === 'ambush');
            d.hitT = now;
            if (!d.act || d.act.name !== 'attack' || now - d.act.t0 > 400) d.act = { name: 'hit', t0: now };
          } else if (ev.absorbed > 0) this.float(d, 'BLOCKED', '#29f0ff');
        }
        await this.wait(A.pauseMs);
        return;
      case 'death': {
        if (!d) return;
        const du = this.unit(ev.id);
        if (du && SPRITES[du.sprite]) {
          // Play the collapse, then fade the body out.
          d.dyingT = performance.now();
          await this.wait(animMs(SPRITES[du.sprite], 'death') + 250);
        }
        const t0 = performance.now();
        while (d.alpha > 0) {
          await this.wait(30);
          d.alpha = Math.max(0, 1 - (performance.now() - t0) / (450 / this.speed));
        }
        this.disp.delete(ev.id);
        return;
      }
      case 'heal':
        if (d) { d.hp = Math.min(d.maxHp, d.hp + ev.amount); this.float(d, `+${ev.amount}`, '#4dff88'); if (this.onHp) this.onHp(ev.id); }
        if (ev.sourceId !== ev.id) {
          if (await this.windUp(ev.sourceId, ev.id)) now = performance.now();
          this.lineEffect(ev.sourceId, ev.id, 'heal', now);
        }
        await this.wait(A.attackMs);
        return;
      case 'armor':
        if (d) d.armor = ev.armor;
        return;
      case 'blink':
        // Vents and vanishing: gone from one square, there on another.
        if (d) {
          d.x = ev.to.x;
          d.y = ev.to.y;
          d.hitT = 0;
          if (ev.id === this.state.activeUnitId) this.follow(d);
        }
        await this.wait(A.pauseMs * 2);
        return;
      case 'bossPhase':
        if (d) this.float(d, 'PHASE 2', '#ff3355', true);
        await this.wait(A.pauseMs * 3);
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
        await this.wait(300);
        return;
      case 'lost':
        if (d) { d.aware = false; this.float(d, '?', '#9b5cff', true); }
        await this.wait(220);
        return;
      case 'face':
        if (d) d.facing = { ...ev.facing };
        await this.wait(260);
        return;
      case 'call':
        this.float(d, 'CALLING BACKUP', '#9b5cff');
        await this.wait(500);
        return;
      case 'spawn': {
        const u = this.unit(ev.id);
        if (u) {
          const nd = { id: u.id, x: u.x, y: u.y, hp: u.hp, maxHp: u.maxHp, block: u.block, armor: u.armor || 0, aware: u.aware, facing: { ...u.facing }, alpha: 1 };
          this.disp.set(u.id, nd);
          if (!this.shown(nd)) return; // arrived out of sight: the wave banner says so
          this.float(nd, 'REINFORCEMENT', '#ff3355');
          this.follow(nd);
        }
        await this.wait(600);
        return;
      }
      case 'pickup': {
        if (this.lootShown) this.lootShown = this.lootShown.filter((p) => p.id !== ev.pileId);
        // Each item floats up in its rarity colour.
        ev.items.forEach((it, i) => {
          setTimeout(() => this.float(d, `+${it.name}${it.amount > 1 ? ` ×${it.amount}` : ''}`, RARITY_COLOR[it.rarity]), (i * 260) / this.speed);
        });
        await this.wait(260 * ev.items.length + 200);
        return;
      }
      case 'drop': {
        const p = (this.state.loot || []).find((q) => q.id === ev.pileId);
        if (p && this.lootShown && !this.lootShown.includes(p)) this.lootShown.push(p);
        return;
      }
      case 'alarm':
        this.banner = ev.on
          ? { text: `ALARM: BACKUP IN ${ev.turns}`, color: '#ff3355', t0: now, dur: (A.bannerMs + 600) / this.speed }
          : { text: 'ALARM DOWN', color: '#4dff88', t0: now, dur: (A.bannerMs + 200) / this.speed };
        await this.wait(A.bannerMs);
        return;
      case 'combat':
        this.banner = { text: 'SPOTTED: COMBAT MOVES', color: '#ff3355', t0: now, dur: (A.bannerMs + 400) / this.speed };
        await this.wait(A.bannerMs * 0.6);
        return;
      case 'wave':
        if (ev.count > 0) {
          this.banner = { text: 'REINFORCEMENTS ARRIVED', color: '#ff3355', t0: now, dur: (A.bannerMs + 600) / this.speed };
          await this.wait(A.bannerMs);
        }
        return;
      case 'noise':
        this.effects.push({ type: 'ring', x: ev.x, y: ev.y, r: ev.r, t0: now, dur: 700 / this.speed });
        await this.wait(250);
        return;
      case 'sighted':
        // A new enemy came into view mid-walk: yellow (vision) rings close in on
        // each one, so the eye goes straight to where it is.
        for (const id of ev.ids) {
          const u = this.unit(id);
          if (u) this.effects.push({ type: 'ping', x: u.x, y: u.y, t0: now, dur: 900 / this.speed });
        }
        return;
      case 'text':
        this.float(d, ev.text, ev.color || '#cfe3ff');
        await this.wait(350);
        return;
      case 'phase':
        if (ev.quiet) return; // exploring: no turn banners
        this.banner = { text: ev.phase === 'enemy' ? 'ENEMY TURN' : `TURN ${ev.turn}`, color: ev.phase === 'enemy' ? '#ff3355' : '#29f0ff', t0: now, dur: (A.bannerMs + 400) / this.speed };
        if (ev.phase === 'player') { const h = this.disp.get(this.state.activeUnitId); if (h) this.follow(h); }
        await this.wait(A.bannerMs);
        return;
      default:
    }
  }

  /**
   * Attack animations, by kind:
   *   melee  the attacker lunges, then slash arcs (blades) or an impact burst (fists)
   *   shot   muzzle flash, then one tracer per bullet, sparks where it lands
   *   hack   a flickering electric bolt, sparks on the target
   *   heal   green motes rising off the healed unit
   * Explosive rounds add a fireball at the target.
   */
  /** Animated attackers turn to the target and play their attack; the blow,
   *  shot or heal then lands on the strike frame. Returns true if it waited. */
  async windUp(sourceId, targetId, ms = 300) {
    const src = this.disp.get(sourceId);
    const su = this.unit(sourceId);
    if (!src || !su || !SPRITES[su.sprite]) return false;
    const tb = targetId != null ? this.disp.get(targetId) : null;
    if (tb && (tb.x !== src.x || tb.y !== src.y)) src.facing = { x: Math.sign(tb.x - src.x), y: Math.sign(tb.y - src.y) };
    src.act = { name: 'attack', t0: performance.now() };
    await this.wait(ms);
    return true;
  }

  lineEffect(fromId, toId, kind, now, { hits = 1, explode = false, blade = false } = {}) {
    const a = this.disp.get(fromId), b = this.disp.get(toId);
    if (!a || !b) return;
    if (kind !== 'heal' && (b.x !== a.x || b.y !== a.y)) a.facing = { x: Math.sign(b.x - a.x), y: Math.sign(b.y - a.y) };
    const A = { x: a.x, y: a.y }, B = { x: b.x, y: b.y };
    const sp = this.speed;
    const fx = (o) => this.effects.push({ ...o, t0: now + (o.delay || 0) / sp, dur: o.dur / sp });
    if (kind === 'melee') {
      a.lunge = { to: B, t0: now, dur: 260 / sp };
      fx({ type: blade ? 'slash' : 'impact', p: B, delay: 120, dur: 320, color: blade ? '#e6f1ff' : '#ffb02b' });
      fx({ type: 'sparks', p: B, delay: 140, dur: 380, color: blade ? '#ff2bd6' : '#ffe14d', seed: Math.random() * 1e3 });
    } else if (kind === 'shot') {
      const n = Math.min(4, hits);
      for (let i = 0; i < n; i++) {
        fx({ type: 'flash', p: A, delay: i * 110, dur: 90 });
        fx({ type: 'bullet', a: A, b: B, delay: i * 110, dur: 170, color: '#ffe14d' });
        fx({ type: 'sparks', p: B, delay: i * 110 + 170, dur: 260, color: '#ff9a2b', seed: Math.random() * 1e3 });
      }
      if (explode) fx({ type: 'fireball', p: B, delay: n * 110 + 80, dur: 520 });
    } else if (kind === 'hack') {
      fx({ type: 'bolt', a: A, b: B, dur: 520, seed: Math.random() * 1e3 });
      fx({ type: 'sparks', p: B, delay: 120, dur: 420, color: '#29f0ff', seed: Math.random() * 1e3 });
    } else if (kind === 'heal') {
      fx({ type: 'motes', p: B, dur: 700, seed: Math.random() * 1e3 });
    }
  }

  // ------------------------------------------------------------ drawing

  newDrop(anyY) {
    return { x: Math.random() * (this.cssW + 80) - 60, y: anyY ? Math.random() * this.cssH : -20, len: 6 + Math.random() * 9, v: 0.35 + Math.random() * 0.35 };
  }

  frame(t) {
    const dt = Math.min(50, t - this.lastT);
    this.lastT = t;
    if (this.camTarget) {
      const k = Math.min(1, dt * 0.006);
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

  /**
   * Which animation and frame an animated figure shows right now:
   * dying > one-shot action (attack, hit) > walking > idle (breathing loop,
   * offset per unit so a crowd doesn't breathe in sync).
   */
  animFrame(d, sdef, t) {
    const sp = this.speed;
    const at = (name, t0) => {
      const a = sdef.anims[name];
      const n = Math.floor(((t - t0) / 1000) * a.fps * sp);
      return { anim: name, frame: a.loop ? ((n % a.frames) + a.frames) % a.frames : Math.min(a.frames - 1, Math.max(0, n)) };
    };
    if (d.dyingT) return at('death', d.dyingT);
    if (d.act && t - d.act.t0 < animMs(sdef, d.act.name) / sp) return at(d.act.name, d.act.t0);
    if (d.walkT) return at('walk', d.walkT);
    return at('idle', -d.id * 397);
  }

  /** On-screen size of a figure: its art is drawn 1:1, so the image decides. */
  figSize(u) {
    const im = this.img[u.sprite];
    if (SPRITES[u.sprite]) return SPRITES[u.sprite].draw;
    return im && im.width ? im.width : Math.round(UNIT * ((u.def && u.def.scale) || 1));
  }

  /** A one-colour copy of a sprite (cached), used for the hit flash. */
  tinted(name, im, col) {
    this.tintCache = this.tintCache || {};
    const key = name + col;
    if (!this.tintCache[key]) {
      const cv = document.createElement('canvas');
      cv.width = im.width;
      cv.height = im.height;
      const g = cv.getContext('2d');
      g.drawImage(im, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = col;
      g.fillRect(0, 0, cv.width, cv.height);
      this.tintCache[key] = cv;
    }
    return this.tintCache[key];
  }

  /**
   * One-pixel outline round every figure on a sprite sheet (cached): the
   * transparent pixels that touch an opaque one, in `col`. Frames have empty
   * margins, so outlines never bleed from one frame into the next.
   */
  outlined(name, im, col) {
    this.outlineCache = this.outlineCache || {};
    const key = name + col;
    if (this.outlineCache[key]) return this.outlineCache[key];
    const w = im.width, h = im.height;
    const src = document.createElement('canvas');
    src.width = w; src.height = h;
    const sg = src.getContext('2d');
    sg.drawImage(im, 0, 0);
    const a = sg.getImageData(0, 0, w, h).data;
    const out = sg.createImageData(w, h);
    const n = parseInt(col.slice(1), 16);
    const r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
    const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 100;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (solid(x, y)) continue;
        if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) {
          const i = (y * w + x) * 4;
          out.data[i] = r; out.data[i + 1] = gg; out.data[i + 2] = b; out.data[i + 3] = 150;
        }
      }
    }
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    cv.getContext('2d').putImageData(out, 0, 0);
    this.outlineCache[key] = cv;
    return cv;
  }

  /** Chest height of a square, where shots come from and land. */
  chest(p) {
    const c = this.centre(p.x, p.y);
    return { x: c.x, y: c.y - 15 };
  }

  /** Draws one attack effect. Returns false for types handled elsewhere. */
  drawFx(e, k, t) {
    const ctx = this.ctx;
    // Small deterministic random so particles don't jitter between frames.
    const rnd = (i) => { const v = Math.sin((e.seed || 1) * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
    switch (e.type) {
      case 'bullet': {
        const a = this.chest(e.a), b = this.chest(e.b);
        const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k;
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
        ctx.globalAlpha = 1;
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x - ux * 11, y - uy * 11);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
        return true;
      }
      case 'flash': {
        const p = this.chest(e.p);
        ctx.fillStyle = '#ffe14d';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4 * (1 - k) + 1, 0, Math.PI * 2);
        ctx.fill();
        return true;
      }
      case 'sparks': {
        const p = this.chest(e.p);
        ctx.fillStyle = e.color;
        for (let i = 0; i < 7; i++) {
          const ang = rnd(i) * Math.PI * 2, sp = 6 + rnd(i + 9) * 9;
          ctx.fillRect(p.x + Math.cos(ang) * sp * k - 0.75, p.y + Math.sin(ang) * sp * k * 0.7 + 6 * k * k - 0.75, 1.5, 1.5);
        }
        return true;
      }
      case 'slash': {
        // Three quick blade arcs across the target.
        const p = this.chest(e.p);
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) {
          const kk = Math.min(1, k * 3 - i * 0.4);
          if (kk <= 0) continue;
          const tilt = (i - 1) * 0.6;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 7 + i, Math.PI * 1.1 + tilt, Math.PI * 1.1 + tilt + Math.PI * 0.9 * kk);
          ctx.stroke();
        }
        return true;
      }
      case 'impact': {
        // Fist hit: an expanding shock ring and a white star.
        const p = this.chest(e.p);
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, 3 + 10 * k, 2 + 6 * k, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fff';
        const r = 5 * (1 - k);
        ctx.fillRect(p.x - r, p.y - 0.75, r * 2, 1.5);
        ctx.fillRect(p.x - 0.75, p.y - r, 1.5, r * 2);
        return true;
      }
      case 'bolt': {
        // Hack: a jagged electric arc that re-jags every few frames.
        const a = this.chest(e.a), b = this.chest(e.b);
        const seg = 8, jag = Math.floor(t / 60);
        const pts = [];
        for (let i = 0; i <= seg; i++) {
          const f = i / seg;
          const off = i === 0 || i === seg ? 0 : (rnd(i + jag * 13) - 0.5) * 9;
          const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
          pts.push({ x: a.x + dx * f - (dy / len) * off, y: a.y + dy * f + (dx / len) * off });
        }
        for (const [w, col] of [[3, 'rgba(155,92,255,0.55)'], [1.2, '#b8fbff']]) {
          ctx.strokeStyle = col;
          ctx.lineWidth = w;
          ctx.beginPath();
          pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
          ctx.stroke();
        }
        return true;
      }
      case 'fireball': {
        const p = this.chest(e.p);
        const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 4 + 18 * k);
        g.addColorStop(0, 'rgba(255,240,180,0.95)');
        g.addColorStop(0.4, 'rgba(255,154,43,0.8)');
        g.addColorStop(1, 'rgba(255,51,85,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4 + 18 * k, 0, Math.PI * 2);
        ctx.fill();
        return true;
      }
      case 'motes': {
        const p = this.chest(e.p);
        ctx.fillStyle = '#4dff88';
        for (let i = 0; i < 6; i++) {
          const x = p.x + (rnd(i) - 0.5) * 14, y = p.y + 6 - k * (12 + rnd(i + 5) * 8);
          ctx.fillRect(x - 1, y - 3, 2, 6);
          ctx.fillRect(x - 3, y - 1, 6, 2);
        }
        return true;
      }
      default:
        return false;
    }
  }

  /** Figure standing on square (fx, fy): feet at the diamond centre. */
  drawFigure(u, d, t) {
    const ctx = this.ctx;
    const c = this.centre(d.x, d.y);
    // Phase 2 (Kovas' LOCKDOWN): swap to the red-lit '<sprite>_p2' sheet if one exists.
    const skey = u.phase2 && this.img[u.sprite + '_p2'] ? u.sprite + '_p2' : u.sprite;
    const im = this.img[skey];
    const flying = u.def && u.def.flying;
    const bob = flying ? Math.round(Math.sin(t / 260 + d.id)) - 6 : 0;
    const size = this.figSize(u);
    if (d.lunge) {
      // Melee lunge: lean in toward the target and back.
      const lk = (performance.now() - d.lunge.t0) / d.lunge.dur;
      if (lk >= 1) d.lunge = null;
      else {
        const to = this.centre(d.lunge.to.x, d.lunge.to.y), fr = this.centre(d.x, d.y);
        const amt = Math.sin(lk * Math.PI) * 0.35;
        c.x += (to.x - fr.x) * amt;
        c.y += (to.y - fr.y) * amt;
      }
    }
    // Shadow on the floor.
    ctx.globalAlpha = d.alpha;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 1, 8 * size / UNIT, 3.5 * size / UNIT, 0, 0, Math.PI * 2);
    ctx.fill();
    if (u.team === 'enemy' && u.tier) {
      // Tier ring: grey basic, purple epic, pulsing gold legendary.
      const col = TIER_INFO[u.tier].color;
      const a = u.tier === 'legendary' ? 0.6 + 0.4 * Math.sin(t / 220) : u.tier === 'epic' ? 0.9 : 0.45;
      ctx.strokeStyle = rgba(col, a);
      ctx.lineWidth = u.tier === 'basic' ? 0.75 : 1.5;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 1, 10 * size / UNIT, 4.5 * size / UNIT, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (u.team === 'player') {
      // Cyan ring so you can always find yourself among the buildings (audit
      // fix #3: brighter, with a soft glow pool, so it reads on any floor).
      const glow = ctx.createRadialGradient(c.x, c.y + 1, 1, c.x, c.y + 1, 12);
      glow.addColorStop(0, 'rgba(41,240,255,0.32)');
      glow.addColorStop(1, 'rgba(41,240,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 1, 12, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(41,240,255,0.95)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 1, 10, 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (u.phase2) {
      // LOCKDOWN: a pulsing red alarm pool under the boss.
      const pr = 14 * size / UNIT, a = 0.28 + 0.18 * Math.sin(t / 180);
      const g = ctx.createRadialGradient(c.x, c.y + 1, 1, c.x, c.y + 1, pr);
      g.addColorStop(0, rgba('#ff3355', a));
      g.addColorStop(1, rgba('#ff3355', 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 1, pr, pr * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.busy && this.actorId === d.id) {
      ctx.strokeStyle = rgba('#ff9a2b', 0.5 + 0.5 * Math.sin(t / 150));
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 1, 11, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Screen-left/right in isometric is (x - y), so that decides the mirroring.
    const flip = d.facing && d.facing.x - d.facing.y < 0;
    const sdef = SPRITES[u.sprite];
    if (im && sdef) {
      // Animated sheet: pick view (facing the camera or away), animation and frame.
      const back = d.facing && d.facing.x + d.facing.y < 0;
      const { anim, frame } = this.animFrame(d, sdef, t);
      const row = spriteRow(sdef, back ? 'back' : 'front', anim);
      const k = sdef.draw / sdef.frame;
      const fx0 = Math.round(c.x - sdef.draw / 2), fy0 = Math.round(c.y - sdef.ground * k + bob);
      const blit = (src) => {
        if (flip) {
          ctx.save();
          ctx.translate(fx0 + sdef.draw, fy0);
          ctx.scale(-1, 1);
          ctx.drawImage(src, frame * sdef.frame, row * sdef.frame, sdef.frame, sdef.frame, 0, 0, sdef.draw, sdef.draw);
          ctx.restore();
        } else ctx.drawImage(src, frame * sdef.frame, row * sdef.frame, sdef.frame, sdef.frame, fx0, fy0, sdef.draw, sdef.draw);
      };
      // The hero gets a thin cyan outline (rim light) so it never melts into the
      // floor or a neighbouring enemy; the same outline is drawn again, faintly,
      // after everything else, so you can see yourself behind props and people.
      if (u.team === 'player') {
        blit(this.outlined(u.sprite, im, '#29f0ff'));
        this.heroBlit = { blit, src: this.outlined(u.sprite, im, '#29f0ff'), alpha: d.alpha };
      }
      blit(im);
      if (d.hitT && t - d.hitT < 180) {
        ctx.globalAlpha = 0.6;
        blit(this.tinted(skey, im, '#ff3355'));
      }
      ctx.globalAlpha = 1;
      return;
    }
    const x0 = Math.round(c.x - size / 2), y0 = Math.round(c.y - size + 2 + bob);
    if (!im) { ctx.fillStyle = '#f0f'; ctx.fillRect(x0 + 6, y0 + 6, 12, 12); }
    else if (flip) {
      ctx.save();
      ctx.translate(x0 + size, y0);
      ctx.scale(-1, 1);
      ctx.drawImage(im, 0, 0, size, size);
      ctx.restore();
    } else ctx.drawImage(im, x0, y0, size, size);
    // Brief red flash when hit: a red copy of the figure's own shape.
    if (im && d.hitT && t - d.hitT < 180) {
      ctx.globalAlpha = 0.7;
      const red = this.tinted(u.sprite, im, '#ff3355');
      if (flip) {
        ctx.save();
        ctx.translate(x0 + size, y0);
        ctx.scale(-1, 1);
        ctx.drawImage(red, 0, 0, size, size);
        ctx.restore();
      } else ctx.drawImage(red, x0, y0, size, size);
    }
    ctx.globalAlpha = 1;
  }

  drawBlock(b, faded, grey = false) {
    const ctx = this.ctx;
    const top = this.proj(b.x, b.y);
    // Every map image has its square's diamond at the bottom, so it is drawn
    // (image height - 16) pixels above the square's top corner.
    const name = this.img[b.img] ? b.img : `tile_${b.type}`;
    const im = grey ? this.greyImg(name) : this.timg(name);
    const h = im ? im.height - TH : WALL_H;
    ctx.globalAlpha = faded ? 0.35 : 1;
    if (im) ctx.drawImage(im, top.x - TW / 2, top.y - h);
    if (b.sign && !faded && !grey) {
      // Neon sign on the street-facing side of the building.
      ctx.fillStyle = b.sign.color;
      const l = this.proj(b.x, b.y + 1), r = this.proj(b.x + 1, b.y + 1), rr = this.proj(b.x + 1, b.y);
      const [p1, p2] = b.sign.face === 'S' ? [l, r] : [r, rr];
      for (let i = 4; i < 13; i++) {
        const k = i / 16;
        const px = p1.x + (p2.x - p1.x) * k, py = p1.y + (p2.y - p1.y) * k - h + 9;
        ctx.fillRect(Math.round(px), Math.round(py), 1, i % 4 === 0 ? 3 : 5);
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.25;
      const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2 - h + 11;
      ctx.fillRect(Math.round(mx) - 8, Math.round(my) - 6, 16, 11);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
  }

  /**
   * A loot pile on the map (owner request: proper pixel art that reads by
   * rarity). Art from tools/make_tiles.py: a locked tech case for a stash, a
   * duffel bag for a drop, a heap (bag + case + parts) for 3+ items, each in
   * its best rarity colour. Drawn untinted so rarity colours stay true in
   * every district. A pulsing pool and a rising mote mark it from afar.
   */
  drawPile(p, pulse) {
    const ctx = this.ctx;
    const c = this.centre(p.x, p.y);
    const rar = bestRarity(p.items);
    const col = RARITY_COLOR[rar];
    const x = Math.round(c.x), y = Math.round(c.y);
    // glow pool under it
    ctx.globalAlpha = 0.22 + 0.22 * pulse;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(x, y, 11, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    const kind = p.stash ? 'stash' : p.items.length >= 3 ? 'pile' : 'bag';
    const im = this.img[`t_loot_${kind}_${rar}`];
    if (im) {
      const top = this.proj(p.x, p.y);
      ctx.drawImage(im, Math.round(top.x - TW / 2), Math.round(top.y - (im.height - TH)));
    } else {
      ctx.fillStyle = col;
      ctx.fillRect(x - 3, y - 6, 6, 6);
    }
    // a mote of light rising off epic and legendary loot
    if (rar !== 'basic') {
      const k = (performance.now() / (rar === 'legendary' ? 900 : 1300)) % 1;
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = col;
      ctx.fillRect(x + (rar === 'legendary' ? 2 : -2), Math.round(y - 10 - k * 10), 1, 1);
      ctx.globalAlpha = 1;
    }
  }

  draw(t) {
    const ctx = this.ctx;
    const { dpr } = this;
    const s = this.cam.s;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.theme ? this.theme.void : '#04050b';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.state || !this.floorLayer) return;
    ctx.imageSmoothingEnabled = false;
    const g = this.state.grid;
    const ov = this.overlay || {};
    const now = performance.now();
    const pulse = 0.5 + 0.5 * Math.sin(t / 200);

    // ---- world space
    ctx.setTransform(dpr * s, 0, 0, dpr * s, -this.cam.x * dpr * s, -this.cam.y * dpr * s);
    ctx.drawImage(this.floorLayer, 0, 0);
    const fog = this.state.fog;
    if (fog) {
      if (this.fogVer !== fog.version) this.buildFog();
      ctx.drawImage(this.fogLayer, 0, 0);
    }
    const seenK = (k) => !fog || fog.seen[k] === 1;
    const visK = (k) => !fog || fog.visible[k] === 1;
    // The exit: a pulsing green square with a beam of light you can spot from afar.
    const ex = this.state.exit;
    if (ex) {
      this.fillTile(ex.x, ex.y, rgba('#4dff88', 0.3 + 0.25 * pulse));
      ctx.strokeStyle = rgba('#4dff88', 0.9);
      ctx.lineWidth = 1;
      this.diamond(ctx, ex.x, ex.y, 1);
      ctx.stroke();
      // Thin white inner edge: meaning markers carry one, district neon never does.
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      this.diamond(ctx, ex.x, ex.y, 3.5);
      ctx.stroke();
    }
    const tilesOf = (keys, color) => { for (const k of keys) this.fillTile(k % g.w, Math.floor(k / g.w), color); };

    // Floor overlays (under everything standing).
    for (const d of this.disp.values()) {
      const u = this.unit(d.id);
      if (!u || u.team !== 'enemy' || d.aware || d.alpha < 1) continue;
      // A hidden guard's torch beam still shows where it reaches into your sight.
      const hidden = !this.shown(d);
      const cone = this.cone(d).filter((c) => !hidden || visK(c.y * g.w + c.x));
      for (const c of cone) this.fillTile(c.x, c.y, 'rgba(255,59,77,0.2)');
      // Red outline round the cone's edge (owner, 2026-12-04) so it reads at a glance.
      const inCone = new Set(cone.map((c) => c.y * g.w + c.x));
      ctx.strokeStyle = '#ff3b4d';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (const c of cone) {
        const edge = (dx, dy, a, b) => {
          if (inCone.has((c.y + dy) * g.w + c.x + dx) && c.x + dx >= 0 && c.x + dx < g.w) return;
          const p = this.proj(a[0], a[1]), q = this.proj(b[0], b[1]);
          ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
        };
        edge(0, -1, [c.x, c.y], [c.x + 1, c.y]);
        edge(1, 0, [c.x + 1, c.y], [c.x + 1, c.y + 1]);
        edge(0, 1, [c.x, c.y + 1], [c.x + 1, c.y + 1]);
        edge(-1, 0, [c.x, c.y], [c.x, c.y + 1]);
      }
      ctx.stroke();
    }
    if (!this.busy) {
      if (ov.enemyReach) tilesOf(ov.enemyReach, 'rgba(255,154,43,0.25)');
      if (ov.rangeTiles) tilesOf(ov.rangeTiles, 'rgba(255,43,214,0.14)');
      if (ov.moveTiles) {
        // A light tint plus an outline round the edge of where you can go, so
        // a big exploring range (20 squares) doesn't hide the street art.
        const many = ov.moveTiles.length > 30;
        tilesOf(ov.moveTiles, many ? 'rgba(41,240,255,0.07)' : 'rgba(41,240,255,0.16)');
        const inSet = new Set(ov.moveTiles);
        const hero = this.unit(this.state.activeUnitId);
        if (hero) inSet.add(hero.y * g.w + hero.x);
        ctx.strokeStyle = 'rgba(41,240,255,0.75)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const k of ov.moveTiles) {
          const x = k % g.w, y = Math.floor(k / g.w);
          const edge = (dx, dy, a, b) => {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && ny >= 0 && nx < g.w && ny < g.h && inSet.has(ny * g.w + nx)) return;
            const p = this.proj(a[0], a[1]), q = this.proj(b[0], b[1]);
            ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
          };
          edge(0, -1, [x, y], [x + 1, y]);
          edge(1, 0, [x + 1, y], [x + 1, y + 1]);
          edge(0, 1, [x, y + 1], [x + 1, y + 1]);
          edge(-1, 0, [x, y], [x, y + 1]);
        }
        ctx.stroke();
        if (!many) {
          ctx.strokeStyle = 'rgba(41,240,255,0.3)';
          ctx.lineWidth = 0.75;
          for (const k of ov.moveTiles) { this.diamond(ctx, k % g.w, Math.floor(k / g.w), 1); ctx.stroke(); }
        }
      }
      // Patrol routes: where unaware guards walk next turn.
      for (const u of this.state.units) {
        // Patrols (yellow) and hack investigations (orange) show their next walk.
        if (!u.alive || u.team !== 'enemy' || !u.intent || (u.intent.type !== 'patrol' && u.intent.type !== 'investigate')) continue;
        if (fog && !isRevealed(this.state, u)) continue;
        const col = u.intent.type === 'investigate' ? 'rgba(255,154,43,0.95)' : 'rgba(255,225,77,0.85)';
        ctx.fillStyle = col;
        for (const p of u.intent.path) { const c = this.centre(p.x, p.y); ctx.fillRect(c.x - 1, c.y - 1, 2, 2); }
        const last = u.intent.path[u.intent.path.length - 1];
        if (last) { ctx.strokeStyle = col; ctx.lineWidth = 1; this.diamond(ctx, last.x, last.y, 4); ctx.stroke(); }
      }
      if (ov.path && ov.path.length) {
        const e = ov.path[ov.path.length - 1];
        ctx.strokeStyle = '#29f0ff';
        ctx.lineWidth = 1.5;
        this.diamond(ctx, e.x, e.y, 1);
        ctx.stroke();
      }
      if (ov.threats && ov.threats.length) {
        ctx.strokeStyle = '#ff3355';
        ctx.lineWidth = 1.5;
        this.diamond(ctx, ov.threatTarget.x, ov.threatTarget.y, 1);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1;
        this.diamond(ctx, ov.threatTarget.x, ov.threatTarget.y, 3.5);
        ctx.stroke();
      }
      // Selection rings on the floor.
      // (Slam areas are drawn below, outside this block, so they stay visible.)
      for (const d of this.disp.values()) {
        if (ov.targets && ov.targets.includes(d.id)) {
          const pending = d.id === ov.pendingTarget;
          this.fillTile(Math.round(d.x), Math.round(d.y), rgba('#ff2bd6', pending ? 0.5 : 0.2 + 0.2 * pulse));
          ctx.strokeStyle = rgba('#ff2bd6', pending ? 1 : 0.6 + 0.4 * pulse);
          ctx.lineWidth = 1.5;
          this.diamond(ctx, Math.round(d.x), Math.round(d.y), 1);
          ctx.stroke();
        }
        if (ov.inspectId === d.id) {
          ctx.strokeStyle = '#29f0ff';
          ctx.lineWidth = 1.5;
          this.diamond(ctx, Math.round(d.x), Math.round(d.y), 1);
          ctx.stroke();
        }
      }
    }

    // Legendary ground-slam areas: red, pulsing, with a crack pattern.
    // Hidden while animating: the rules have already planned the next slam by then.
    for (const u of this.busy ? [] : this.state.units) {
      if (!u.alive || u.team !== 'enemy' || !u.intent || u.intent.type !== 'slam') continue;
      if (fog && !isRevealed(this.state, u)) continue;
      for (const tl of u.intent.tiles) {
        this.fillTile(tl.x, tl.y, rgba('#ff3355', 0.35 + 0.2 * pulse));
        ctx.strokeStyle = rgba('#ffb02b', 0.8);
        ctx.lineWidth = 1;
        this.diamond(ctx, tl.x, tl.y, 1.5);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        this.diamond(ctx, tl.x, tl.y, 3.5);
        ctx.stroke();
      }
    }

    // Everything that stands up, back to front.
    const draws = [];
    // Only what is on screen (big maps have thousands of wall pieces).
    const vx0 = this.cam.x - TW, vy0 = this.cam.y - TH, vx1 = this.cam.x + this.cssW / s + TW, vy1 = this.cam.y + this.cssH / s + MAX_LIFT + TH;
    const onScreen = (x, y) => { const p = this.proj(x, y); return p.x > vx0 && p.x < vx1 && p.y > vy0 && p.y < vy1; };
    for (const b of this.blocks) if (onScreen(b.x, b.y)) draws.push({ k: b.x + b.y, k2: b.x, b });
    for (const d of this.disp.values()) {
      const u = this.unit(d.id);
      if (u && this.shown(d)) draws.push({ k: d.x + d.y + 0.01, k2: d.x, d, u });
    }
    for (const p of this.lootShown || []) {
      if (seenK(p.y * g.w + p.x) && onScreen(p.x, p.y)) draws.push({ k: p.x + p.y + 0.005, k2: p.x, pile: p });
    }
    draws.sort((a, b) => a.k - b.k || a.k2 - b.k2);
    const living = [...this.disp.values()].filter((d) => d.alpha > 0 && this.shown(d));
    this.heroBlit = null;
    for (const it of draws) {
      if (it.b) {
        // See-through buildings when someone stands just behind them.
        const b = it.b;
        // Tall props (vending machines, shelving) also fade if someone is right behind.
        const tallProp = b.type === 'cover' && this.img[b.img] && this.img[b.img].height - TH > 13;
        const faded = (b.type === 'wall' || tallProp) && living.some((d) => {
          const dx = b.x - d.x, dy = b.y - d.y;
          return dx >= -0.01 && dy >= -0.01 && dx + dy > 0 && dx + dy <= (tallProp ? 1.6 : 2.6) && Math.abs(dx - dy) <= 1.6;
        });
        this.drawBlock(b, faded, !seenK(b.k));
      } else if (it.pile) this.drawPile(it.pile, pulse);
      else this.drawFigure(it.u, it.d, t);
    }
    // X-ray outline: the hero's silhouette, faint, over whatever stands in front.
    if (this.heroBlit) {
      ctx.globalAlpha = 0.45 * this.heroBlit.alpha;
      this.heroBlit.blit(this.heroBlit.src);
      ctx.globalAlpha = 1;
    }

    // Threat lines: from where each enemy would attack to the threatened square.
    if (!this.busy && ov.threats && ov.threats.length) {
      const tc = this.centre(ov.threatTarget.x, ov.threatTarget.y);
      for (const th of ov.threats) {
        const d = this.disp.get(th.id);
        if (!d) continue;
        const dc = this.centre(d.x, d.y), fc = this.centre(th.from.x, th.from.y);
        if (th.from.x !== d.x || th.from.y !== d.y) {
          ctx.strokeStyle = 'rgba(255,154,43,0.7)';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(dc.x, dc.y);
          ctx.lineTo(fc.x, fc.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#ff9a2b';
          ctx.fillRect(fc.x - 1.5, fc.y - 1.5, 3, 3);
        }
        ctx.strokeStyle = rgba('#ff3355', 0.65 + 0.35 * pulse);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(fc.x, fc.y - 10);
        ctx.lineTo(tc.x, tc.y - 10);
        ctx.stroke();
      }
    }

    // Effects.
    this.effects = this.effects.filter((e) => now - e.t0 < e.dur);
    for (const e of this.effects) {
      if (now < e.t0) continue; // scheduled for later (e.g. the 2nd bullet of a burst)
      const k = (now - e.t0) / e.dur;
      ctx.globalAlpha = 1 - k;
      if (this.drawFx(e, k, t)) { ctx.globalAlpha = 1; continue; }
      if (e.type === 'line') {
        const a = this.centre(e.a.x, e.a.y), b = this.centre(e.b.x, e.b.y);
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y - 12);
        ctx.lineTo(b.x, b.y - 12);
        ctx.stroke();
        ctx.fillStyle = e.color;
        ctx.fillRect(b.x - 4, b.y - 16, 8, 8);
      } else if (e.type === 'slam') {
        for (const tl of e.tiles) {
          this.fillTile(tl.x, tl.y, rgba('#ffb02b', 0.7 * (1 - k)));
        }
        const mid = e.tiles[Math.floor(e.tiles.length / 2)];
        const c = this.centre(mid.x, mid.y);
        ctx.strokeStyle = '#ffb02b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, TW * (0.5 + 1.5 * k), TH * (0.5 + 1.5 * k), 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.type === 'ping') {
        const c = this.centre(e.x, e.y);
        for (const lag of [0, 0.25]) {
          const q = clamp(k * 1.25 - lag, 0, 1);
          if (q <= 0 || q >= 1) continue;
          ctx.globalAlpha = 1 - q * 0.6;
          ctx.strokeStyle = lag ? 'rgba(255,255,255,0.8)' : '#ffe14d';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, TW * (2.2 - 1.7 * q), TH * (2.2 - 1.7 * q), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (e.type === 'ring') {
        const c = this.centre(e.x, e.y);
        ctx.strokeStyle = '#ff9a2b';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, Math.max(1, e.r * (TW / 2) * k * 1.4), Math.max(1, e.r * (TH / 2) * k * 1.4), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // ---- screen space (crisp text and icons)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    // Bars and intent plates over the heads. Audit fix #3: when units stand next
    // to each other their plates used to overlap and cover the hero. Each unit's
    // stack (intent plate + HP bar) is a box; boxes are placed from the lowest
    // on screen upward, and one that would overlap is lifted clear (a thin
    // leader line joins a lifted stack to its head). The hero's goes last, on top.
    const stacks = [];
    for (const d of this.disp.values()) {
      const u = this.unit(d.id);
      if (!u || d.alpha < 1 || !this.shown(d)) continue;
      const c = this.centre(d.x, d.y);
      const head = this.toScreen(c.x, c.y - this.figSize(u) + 2);
      const plate = !this.busy && u.team === 'enemy' && u.alive && u.intent;
      stacks.push({ d, u, head, x: head.x, top: head.y - (plate ? 17 : 2), bottom: head.y + 5, lift: 0 });
    }
    stacks.sort((a, b) => b.bottom - a.bottom);
    const placed = [];
    for (const s of stacks) {
      for (let guard = 0; guard < 6; guard++) {
        const hit = placed.find((p) => Math.abs(p.x - s.x) < 30 &&
          s.top - s.lift < p.bottom - p.lift && s.bottom - s.lift > p.top - p.lift);
        if (!hit) break;
        s.lift = s.bottom - (hit.top - hit.lift) + 1;
      }
      placed.push(s);
    }
    stacks.sort((a, b) => (a.u.team === 'player') - (b.u.team === 'player'));
    for (const { d, u, head: h0, lift } of stacks) {
      const head = { x: h0.x, y: h0.y - lift };
      if (lift > 3) {
        ctx.strokeStyle = 'rgba(207,227,255,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(h0.x + 0.5, h0.y + 4);
        ctx.lineTo(h0.x + 0.5, head.y + 4);
        ctx.stroke();
      }
      // HP bar over the head.
      const bw = 26, ratio = clamp(d.hp / d.maxHp, 0, 1);
      ctx.fillStyle = '#05060c';
      ctx.fillRect(head.x - bw / 2 - 1, head.y - 1, bw + 2, 5);
      ctx.fillStyle = u.team === 'player' ? '#29f0ff' : '#ff3355';
      ctx.fillRect(head.x - bw / 2, head.y, Math.max(1, Math.round(bw * ratio)), 3);
      if (d.block > 0) this.badge(head.x - bw / 2 - 26, head.y - 4, 'icon_shield', String(d.block), '#29f0ff');
      // Armour plates (riot shields, bosses): gold, above the block badge; they don't refill each turn.
      if (d.armor > 0) this.badge(head.x - bw / 2 - 26, head.y - 16, 'icon_armor', String(d.armor), '#ffb02b');
      let i = 0;
      for (const [st, ic] of Object.entries(STATUS_ICON)) {
        if (u.status[st] > 0 && u.alive) { this.icon(ic, head.x + bw / 2 + 2 + i * 10, head.y - 3, 9); i++; }
      }
      if (!this.busy && u.team === 'enemy' && u.alive && u.intent) this.intentPlate(u, head.x, head.y - 16);
    }

    if (!this.busy && ov.threats && ov.threats.length) {
      const total = ov.threats.reduce((a, b) => a + b.damage, 0);
      const c = this.centre(ov.threatTarget.x, ov.threatTarget.y);
      const sp = this.toScreen(c.x, c.y);
      ctx.font = `bold 12px ${FONT}`;
      ctx.textAlign = 'center';
      const label = `-${total}`;
      const w = ctx.measureText(label).width + 8;
      ctx.fillStyle = '#ff3355';
      ctx.fillRect(sp.x - w / 2, sp.y + 6, w, 14);
      ctx.fillStyle = '#fff';
      ctx.fillText(label, sp.x, sp.y + 17);
    }
    if (!this.busy) {
      ctx.font = `bold 11px ${FONT}`;
      ctx.textAlign = 'center';
      if (ov.path) {
        ov.path.forEach((p, i) => {
          const c = this.centre(p.x, p.y);
          const sp = this.toScreen(c.x, c.y);
          ctx.fillStyle = 'rgba(4,5,11,0.85)';
          ctx.fillRect(sp.x - 7, sp.y - 7, 14, 14);
          ctx.fillStyle = '#29f0ff';
          ctx.fillText(String(i + 1), sp.x, sp.y + 4);
        });
      }
      const hero = this.disp.get(this.state.activeUnitId);
      if (hero && ov.heroMoveLeft != null) {
        const c = this.centre(hero.x, hero.y);
        const sp = this.toScreen(c.x + 9, c.y + 1);
        ctx.fillStyle = ov.heroMoveLeft > 0 ? '#29f0ff' : '#6b7a9c';
        ctx.fillRect(sp.x - 6, sp.y - 6, 13, 13);
        ctx.fillStyle = '#04050b';
        ctx.fillText(String(ov.heroMoveLeft), sp.x + 0.5, sp.y + 4);
      }
    }

    // EXIT label over the exit, or an arrow at the screen edge pointing to it.
    if (ex) {
      const c = this.centre(ex.x, ex.y);
      const sp = this.toScreen(c.x, c.y);
      const m = 26;
      ctx.font = `bold 11px ${FONT}`;
      ctx.textAlign = 'center';
      if (sp.x > m && sp.x < this.cssW - m && sp.y > m && sp.y < this.cssH - m) {
        ctx.fillStyle = 'rgba(4,5,11,0.8)';
        ctx.fillRect(sp.x - 16, sp.y - 36, 32, 14);
        ctx.fillStyle = '#4dff88';
        ctx.fillText('EXIT', sp.x, sp.y - 25);
        ctx.globalAlpha = 0.35 + 0.25 * pulse;
        ctx.fillRect(sp.x - 1, sp.y - 22, 2, 20);
        ctx.globalAlpha = 1;
      } else {
        const cx = this.cssW / 2, cy = this.cssH / 2;
        const dx = sp.x - cx, dy = sp.y - cy;
        const k = Math.min((this.cssW / 2 - m) / Math.abs(dx || 1e-6), (this.cssH / 2 - m) / Math.abs(dy || 1e-6));
        const ax = cx + dx * k, ay = cy + dy * k;
        const ang = Math.atan2(dy, dx);
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.fillStyle = '#4dff88';
        ctx.globalAlpha = 0.6 + 0.4 * pulse;
        ctx.beginPath();
        ctx.moveTo(10, 0); ctx.lineTo(-6, -7); ctx.lineTo(-6, 7); ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#4dff88';
        ctx.fillText('EXIT', clamp(ax - Math.cos(ang) * 22, 20, this.cssW - 20), clamp(ay - Math.sin(ang) * 16 + 4, 14, this.cssH - 6));
      }
    }

    // Floating numbers.
    this.floaters = this.floaters.filter((f) => now - f.t0 < f.dur);
    for (const f of this.floaters) {
      if (now < f.t0) continue; // staggered: waiting for its turn
      const k = (now - f.t0) / f.dur;
      const p = this.toScreen(f.wx, f.wy);
      const size = f.big ? 18 : 14;
      const y = p.y - 22 * k - (f.slot || 0) * (size + 4);
      ctx.globalAlpha = 1 - k * k;
      ctx.font = `bold ${size}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#000';
      // Keep wide labels inside the board.
      const half = ctx.measureText(f.text).width / 2 + 4;
      const x = clamp(p.x, half, Math.max(half, this.cssW - half));
      ctx.strokeText(f.text, x, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, x, y);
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
        ctx.font = `bold 22px ${FONT}`;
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
    ctx.strokeStyle = this.theme ? this.theme.rain : 'rgba(150,190,255,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const r of this.rain) {
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x + r.len * 0.22, r.y + r.len);
    }
    ctx.stroke();
  }

  icon(name, x, y, size) {
    const im = this.img[name];
    if (im) this.ctx.drawImage(im, Math.round(x), Math.round(y), size, size);
  }

  badge(x, y, iconName, text, color) {
    const ctx = this.ctx;
    ctx.font = `bold 10px ${FONT}`;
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
      attack: [it.kind === 'melee' ? 'icon_melee' : 'icon_shot', it.hits > 1 ? `${it.damage}x${it.hits}` : String(it.damage), '#ff3355'],
      vanish: ['icon_vanish', '', '#9b5cff'],
      cover: ['icon_shield', `+${it.block}`, '#29f0ff'],
      heal: ['icon_heal', `+${it.amount}`, '#4dff88'],
      buff: ['icon_buff', `+${it.amount}`, '#ff9a2b'],
      call: ['icon_call', '', '#9b5cff'],
      scan: ['icon_eye', '', '#ffe14d'],
      patrol: ['icon_patrol', '', '#ffe14d'],
      investigate: ['icon_eye', '?', '#ff9a2b'],
      react: ['icon_alert', '', '#ffe14d'],
      stunned: ['icon_stun', '', '#ffe14d'],
      slam: ['icon_slam', String(it.damage), '#ffb02b'],
      advance: ['icon_move', '', '#ffb02b'],
    };
    const [ic, text, color] = map[it.type] || ['icon_alert', '?', '#fff'];
    ctx.font = `bold 11px ${FONT}`;
    const tw = text ? ctx.measureText(text).width + 3 : 0;
    const w = 15 + tw;
    const x = Math.round(cx - w / 2), y = Math.round(top);
    ctx.fillStyle = 'rgba(4,5,11,0.9)';
    ctx.fillRect(x, y, w, 14);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 13);
    this.icon(ic, x + 3, y + 3, 9);
    if (text) {
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.fillText(text, x + 12 + 2, y + 11);
    }
  }
}
