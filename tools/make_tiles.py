#!/usr/bin/env python3
"""Draws the map art for Neon Vilnius: floors, walls and cover objects.

Owner feedback (round 12): map textures were too plain. This draws many
variants per place (streets, courtyards, shops, warehouse halls, offices) so
the renderer can pick the one that fits each square.

Every image is an isometric tile: a 32x16 diamond footprint at the BOTTOM of
the image, with anything standing on it rising above. So an image that is
16 + h pixels tall is drawn h pixels above the square's top corner.

Writes PNGs to assets/iso/ and the list of them to data/tiles.js (which
data/assets.js includes, so all art still goes through the one manifest).

Usage (developer only):  python tools/make_tiles.py
"""
import math
import os
import random

from make_placeholders import write_png

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..'))
W = 32
written = []  # (name, rel path)


def hexc(h, a=255):
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def shade(c, k):
    return (max(0, min(255, int(c[0] * k))), max(0, min(255, int(c[1] * k))), max(0, min(255, int(c[2] * k))), c[3])


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3)) + (255,)


class Img:
    """A tile image. lift = how many pixels the art rises above the diamond."""

    def __init__(self, lift):
        self.lift = lift
        self.h = 16 + lift
        self.px = [[(0, 0, 0, 0)] * W for _ in range(self.h)]

    def put(self, x, y, c):
        x, y = int(math.floor(x)), int(math.floor(y))
        if 0 <= x < W and 0 <= y < self.h and c:
            if len(c) == 4 and c[3] < 255:
                o = self.px[y][x]
                t = c[3] / 255
                self.px[y][x] = (int(o[0] + (c[0] - o[0]) * t), int(o[1] + (c[1] - o[1]) * t), int(o[2] + (c[2] - o[2]) * t), max(o[3], c[3]))
            else:
                self.px[y][x] = c

    def get(self, x, y):
        return self.px[y][x]

    # Ground coordinates: u runs down-right (+x on the grid), v down-left (+y),
    # both 0..1 across the square; z is height in pixels.
    def proj(self, u, v, z=0):
        return 16 + (u - v) * 16, self.lift + (u + v) * 8 - z

    def save(self, name):
        rel = f'iso/{name}.png'
        write_png(rel, self.px)
        written.append((name, f'assets/{rel}'))


def poly_fill(img, pts, colour_at):
    """Fills a polygon (screen points); colour_at(x, y) gives each pixel."""
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    for y in range(max(0, int(min(ys))), min(img.h, int(math.ceil(max(ys))) + 1)):
        for x in range(max(0, int(min(xs))), min(W, int(math.ceil(max(xs))) + 1)):
            cx, cy = x + 0.5, y + 0.5
            inside = False
            j = len(pts) - 1
            for i in range(len(pts)):
                xi, yi = pts[i]
                xj, yj = pts[j]
                if (yi > cy) != (yj > cy) and cx < (xj - xi) * (cy - yi) / (yj - yi) + xi:
                    inside = not inside
                j = i
            if inside:
                c = colour_at(x, y)
                if c:
                    img.put(x, y, c)


def inv(img, x, y, z=0):
    """Screen pixel -> ground (u, v) at height z."""
    a = (x + 0.5 - 16) / 16
    b = (y + 0.5 - img.lift + z) / 8
    return (b + a) / 2, (b - a) / 2


def box(img, u0, v0, u1, v1, z0, z1, top, left, right, tex=None, outline=True):
    """An upright box. tex(face, s, t, base) may recolour face pixels:
    face 'L' (the side facing +v, lower-left on screen), 'R' (facing +u), 'T' (top);
    s = 0..1 along the face, t = pixels above z0 (top: s,t = u,v)."""
    P = img.proj
    # Left face: v = v1, u0..u1.
    def lf(x, y):
        sx = (x + 0.5 - 16) / 16 + v1  # u - v = ... -> u
        s = (sx - u0) / max(1e-6, u1 - u0)
        ybase = img.lift + (sx + v1) * 8 - z0
        t = ybase - (y + 0.5)
        c = left
        return tex('L', s, t, c) if tex else c
    def rf(x, y):
        # u = u1, v varies: x = 16 + (u1 - v)*16
        vv = u1 - (x + 0.5 - 16) / 16
        s = (vv - v0) / max(1e-6, v1 - v0)
        ybase = img.lift + (u1 + vv) * 8 - z0
        t = ybase - (y + 0.5)
        c = right
        return tex('R', s, t, c) if tex else c
    def tf(x, y):
        u, v = inv(img, x, y, z1)
        c = top
        return tex('T', (u - u0) / max(1e-6, u1 - u0), (v - v0) / max(1e-6, v1 - v0), c) if tex else c
    if z1 > z0:
        poly_fill(img, [P(u0, v1, z0), P(u1, v1, z0), P(u1, v1, z1), P(u0, v1, z1)], lf)
        poly_fill(img, [P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1)], rf)
    poly_fill(img, [P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1)], tf)
    if outline:
        ol = hexc('090a12')
        edge_line(img, P(u0, v0, z1), P(u1, v0, z1), ol)
        edge_line(img, P(u0, v0, z1), P(u0, v1, z1), ol)
        edge_line(img, P(u0, v1, z0), P(u0, v1, z1), ol)
        edge_line(img, P(u1, v0, z0), P(u1, v0, z1), ol)
        edge_line(img, P(u0, v1, z0), P(u1, v1, z0), ol)
        edge_line(img, P(u1, v1, z0), P(u1, v0, z0), ol)
        hl = shade(top, 1.35)
        edge_line(img, P(u0, v1, z1), P(u1, v1, z1), hl)
        edge_line(img, P(u1, v1, z1), P(u1, v0, z1), hl)


def edge_line(img, a, b, c):
    n = int(max(abs(b[0] - a[0]), abs(b[1] - a[1]))) + 1
    for i in range(n + 1):
        t = i / max(1, n)
        img.put(a[0] + (b[0] - a[0]) * t - (0.5 if b[0] < a[0] else 0), a[1] + (b[1] - a[1]) * t - 0.5, c)


def cylinder(img, u, v, r, z0, z1, body, top, band=None):
    cx, cy = img.proj(u, v, 0)
    rx, ry = r * 22, r * 11
    for y in range(img.h):
        for x in range(W):
            dx = (x + 0.5 - cx) / rx
            if abs(dx) > 1:
                continue
            e = math.sqrt(max(0, 1 - dx * dx)) * ry
            yy = y + 0.5
            if cy - z1 - e <= yy <= cy - z0 + e:
                lit = 1.15 - 0.55 * (dx + 1) / 2
                c = shade(body, lit)
                t = cy - z0 - yy
                if band and any(abs(t - b) < 0.8 for b in band):
                    c = shade(body, lit * 0.6)
                img.put(x, y, c)
    for y in range(img.h):
        for x in range(W):
            dx = (x + 0.5 - cx) / rx
            dy = (y + 0.5 - (cy - z1)) / ry
            if dx * dx + dy * dy <= 1:
                img.put(x, y, top if dx * dx + dy * dy < 0.55 else shade(top, 0.7))


# ------------------------------------------------------------------ floors

def floor(name, colour_at, seed=1):
    img = Img(0)
    rnd = random.Random(seed)
    def f(x, y):
        u, v = inv(img, x, y)
        return colour_at(u, v, x, y, rnd)
    poly_fill(img, [img.proj(0, 0), img.proj(1, 0), img.proj(1, 1), img.proj(0, 1)], f)
    # Soft dark seam on the far edges so squares read without a hard grid.
    for x in range(W):
        for y in range(16):
            u, v = inv(img, x, y)
            if 0 <= u <= 1 and 0 <= v <= 1 and (u < 0.045 or v < 0.045):
                c = img.get(x, y)
                if c[3]:
                    img.put(x, y, shade(c, 0.78))
    img.save(name)


def noise(rnd, base, amt):
    k = 1 + (rnd.random() - 0.5) * amt
    return shade(base, k)


def mottle(u, v, seed, amt=0.08):
    """Smooth, large-scale light/dark variation across a square (worn, damp
    patches) instead of per-pixel static. Audit fix #5: the old floors used
    strong per-pixel noise that read as TV static and fought the move
    highlights."""
    a = math.sin(u * 5.1 + seed * 1.7) * math.cos(v * 4.3 - seed * 0.9)
    b = math.sin((u + v) * 3.3 + seed * 2.3)
    return 1 + (a * 0.6 + b * 0.4) * amt


def wet(u, v, seed):
    """A soft diagonal sheen of rain water lying on the surface."""
    t = (u - v) * 2.2 + math.sin(seed) * 0.8
    return max(0.0, 1 - abs(t - round(t)) * 9) * 0.07


def asphalt(kind, seed):
    base = hexc('171c2c')
    def c(u, v, x, y, rnd):
        col = shade(noise(rnd, base, 0.06), mottle(u, v, seed) + wet(u, v, seed))
        if rnd.random() < 0.012:
            col = shade(col, 1.18)  # sparse aggregate, not static
        if kind == 'crack':
            if abs((u - 0.2) * 0.8 - (v - 0.3) + 0.08 * math.sin(u * 19)) < 0.025 and 0.15 < u < 0.85:
                col = hexc('0a0d16')
        if kind == 'manhole':
            d = ((u - 0.5) ** 2 + (v - 0.5) ** 2) ** 0.5
            if d < 0.26:
                col = hexc('2a2f3f') if d > 0.22 else (hexc('1d2232') if int((u + v) * 14) % 2 else hexc('262b3b'))
        if kind == 'drain':
            if 0.62 < u < 0.92 and 0.06 < v < 0.3:
                col = hexc('07090f') if int(u * 40) % 2 else hexc('31374a')
        if kind == 'paint':
            if 0.46 < v < 0.54 and int(u * 3) % 2 == 0:
                col = mix(col, hexc('b8a24a'), 0.55)
        if kind == 'puddle':
            # Dark still water with a bright rim on the far edge; the renderer
            # adds the reflected neon and lamp light on top.
            d = ((u - 0.55) / 0.34) ** 2 + ((v - 0.45) / 0.22) ** 2 + 0.06 * math.sin(u * 23 + v * 17)
            if d < 1:
                col = mix(hexc('0c1a24'), hexc('163644'), max(0.0, 1 - d) * 0.6)
                if 0.8 < d < 1 and v < 0.45:
                    col = hexc('2f6878')  # far rim catches the light
                elif 0.8 < d < 1:
                    col = hexc('0a121a')  # near rim in shadow
        if kind == 'trash':
            if rnd.random() < 0.05:
                col = rnd.choice([hexc('3b3350'), hexc('4a4466'), hexc('5a2a3a')])
        return col
    floor(f'st_asphalt_{kind}', c, seed)


def pavement(n, seed):
    def c(u, v, x, y, rnd):
        gu, gv = (u * 3) % 1, (v * 3 + (0.5 if int(u * 3) % 2 else 0)) % 1
        if gu < 0.08 or gv < 0.08:
            return hexc('151826')
        slab = int(u * 3) * 7 + int(v * 3 + (0.5 if int(u * 3) % 2 else 0)) * 3 + n
        base = [hexc('2b3044'), hexc('272c3f'), hexc('30354a')][slab % 3]
        col = shade(noise(rnd, base, 0.05), mottle(u, v, seed + slab, 0.06) + wet(u, v, seed))
        if n == 1 and ((u - 0.35) ** 2 + (v - 0.6) ** 2) < 0.03:
            col = mix(col, hexc('1b4a56'), 0.5)  # wet patch
        return col
    floor(f'st_pave_{n}', c, seed)


def cobble(n, seed):
    # Old-town cobbles (courtyards): fewer, bigger stones with soft grout, so
    # the yard reads as stone and not as static (audit fix #5).
    stones = {}
    rnd2 = random.Random(seed * 31)
    def c(u, v, x, y, rnd):
        row = int(v * 3)
        off = 0.5 if row % 2 else 0
        col_i = int(u * 3 + off)
        fu, fv = (u * 3 + off) % 1, (v * 3) % 1
        if fu < 0.08 or fv < 0.1:
            return hexc('1c1b28')
        key = (row, col_i)
        if key not in stones:
            stones[key] = rnd2.choice([hexc('33303f'), hexc('37334a'), hexc('302d3e')] + ([hexc('35304a')] if n else []))
        col = shade(noise(rnd, stones[key], 0.04), mottle(u, v, seed, 0.05) + wet(u, v, seed))
        if fv < 0.22:
            col = shade(col, 1.1)  # wet top edge of each stone catches light
        if n == 1 and ((u - 0.4) ** 2 / 0.09 + (v - 0.6) ** 2 / 0.04) < 1:
            col = mix(col, hexc('163644'), 0.6)
        return col
    floor(f'st_cobble_{n}', c, seed)


def shopfloor(n, seed):
    a, b = ([hexc('2c2440'), hexc('3b3156')], [hexc('203038'), hexc('2b4048')])[n]
    def c(u, v, x, y, rnd):
        col = a if (int(u * 4) + int(v * 4)) % 2 else b
        return shade(noise(rnd, col, 0.04), mottle(u, v, seed, 0.05))
    floor(f'st_shop_{n}', c, seed)


def concrete(kind, seed):
    base = hexc('262a36')
    def c(u, v, x, y, rnd):
        col = shade(noise(rnd, base, 0.05), mottle(u, v, seed, 0.1))
        if (u * 2) % 1 < 0.03 or (v * 2) % 1 < 0.03:
            col = hexc('1a1d27')  # slab joints
        if kind == 'stain' and ((u - 0.6) ** 2 + (v - 0.35) ** 2) < 0.05 + 0.02 * math.sin(u * 30):
            col = hexc('15171f')
        if kind == 'hazard' and v > 0.78:
            col = hexc('d9b23a') if int((u + v) * 8) % 2 else hexc('1a1a1a')
        if kind == 'lane' and 0.46 < u < 0.54:
            col = mix(col, hexc('d9b23a'), 0.7)
        if kind == 'plate':
            if 0.08 < u < 0.92 and 0.08 < v < 0.92:
                col = hexc('3a4050') if (int(u * 12) + int(v * 12)) % 3 else hexc('4c5468')
        if kind == 'grate':
            if 0.2 < u < 0.8 and 0.3 < v < 0.7:
                col = hexc('0a0c12') if int(u * 24) % 2 else hexc('3a4050')
        return col
    floor(f'wh_concrete_{kind}', c, seed)


def office(n, seed):
    def c(u, v, x, y, rnd):
        if (u * 2) % 1 < 0.05 or (v * 2) % 1 < 0.05:
            return hexc('17202a')
        return shade(noise(rnd, [hexc('22303c'), hexc('2a2a3c')][n], 0.04), mottle(u, v, seed, 0.05))
    floor(f'wh_office_{n}', c, seed)


# ------------------------------------------------------------------ walls

ROOF = hexc('1c1830')


def wall(name, height, face_tex, top=ROOF, left=hexc('3a2f58'), right=hexc('2a2244')):
    """A full-square building wall. face_tex(face, s, t, base, H) paints the sides."""
    img = Img(height)
    def tex(face, s, t, base):
        if face == 'T':
            return shade(top, 1.0 + (0.12 if (s < 0.1 or t < 0.1) else 0))
        c = face_tex(face, s, t, base, height)
        if c is None:
            c = base
        # Sides facing away from the light are darker.
        return c if face == 'L' else shade(c, 0.78)
    box(img, 0, 0, 1, 1, 0, height, top, left, right, tex)
    img.save(name)


def upper_floors(s, t, H, col, lit_seed):
    """Above street level: a ledge and rows of dark windows, some lit."""
    if t < 20:
        return None
    if 20 <= t < 22:
        return hexc('15121f')
    row = int((t - 22) / 13)
    wt = (t - 22) % 13
    ws = (s * 3) % 1
    if 3 <= wt <= 10 and 0.22 < ws < 0.78:
        r = random.Random(lit_seed * 97 + row * 13 + int(s * 3))
        if r.random() < 0.3:
            return hexc('ffc46b') if wt > 4 else hexc('ffe0a0')
        if r.random() < 0.15:
            return hexc('29f0ff') if wt > 4 else hexc('9ff8ff')
        return hexc('0e1320') if wt > 4 else hexc('1d2740')
    return col


def brick_tex(base_col, mortar):
    def f(face, s, t, base, H):
        up = upper_floors(s, t, H, None, 3)
        if up:
            return up
        row = int(t // 3)
        off = 3 if row % 2 else 0
        if t % 3 < 0.9 or int(s * 32 + off) % 6 == 0:
            return mortar
        return shade(base_col, 0.92 + 0.16 * ((row * 7 + int((s * 32 + off) / 6) * 3) % 4) / 3)
    return f


def plaster_tex(col, seed):
    rnd = random.Random(seed)
    patches = [(rnd.random(), rnd.uniform(4, 16), rnd.uniform(0.08, 0.2), rnd.uniform(2, 5)) for _ in range(3)]
    def f(face, s, t, base, H):
        up = upper_floors(s, t, H, None, seed)
        if up:
            return up
        if t < 2.5:
            return hexc('120f1c')
        for ps, pt, pw, ph in patches:
            if abs(s - ps) < pw and abs(t - pt) < ph:
                # Peeled plaster shows the brick underneath (old Užupis walls).
                return hexc('5a2f3c') if (int(t) % 3 and int(s * 32) % 5) else hexc('2a1820')
        k = 0.95 + 0.1 * math.sin(s * 23 + t * 1.7) * math.sin(t * 0.9)
        return shade(col, k)
    return f


def shop_tex(col, glow, seed):
    base_f = plaster_tex(col, seed)
    rnd = random.Random(seed)
    goods = [rnd.choice([hexc('ff2bd6'), hexc('ffe14d'), hexc('4dff88'), hexc('6fb6ff'), hexc('ff9a2b')]) for _ in range(8)]
    def f(face, s, t, base, H):
        # Awning: striped band above the window.
        if 14 <= t < 17:
            return hexc('e6f1ff') if int(s * 8) % 2 else glow
        if 0.12 < s < 0.88 and 3 <= t < 13:
            if s < 0.16 or s > 0.84 or t < 4 or t >= 12:
                return hexc('0d0b14')  # window frame
            # Lit shop window with goods on shelves.
            if int(t) in (6, 9):
                return shade(glow, 0.5)
            if int(t) in (7, 10) and int(s * 16) % 2 == 0:
                return goods[int(s * 8) % 8]
            return mix(hexc('1a1428'), glow, 0.35 + 0.1 * math.sin(s * 9))
        if 17 <= t < 19 and 0.3 < s < 0.7:
            return glow if int(s * 20) % 3 else hexc('ffffff')  # little sign over the awning
        return base_f(face, s, t, base, H)
    return f


def door_tex(col, seed):
    base_f = brick_tex(col, hexc('120e1c'))
    def f(face, s, t, base, H):
        if 0.32 < s < 0.68 and t < 13:
            if s < 0.36 or s > 0.64 or t > 12:
                return hexc('0b0a12')
            return hexc('2e3448') if int(t) % 4 else hexc('3a4258')
        if 0.42 < s < 0.58 and 14 <= t < 16:
            return hexc('ffe14d')  # lamp over the door
        if 0.3 < s < 0.7 and 13 <= t < 18:
            return mix(base_f(face, s, t, base, H) or base, hexc('ffe14d'), 0.25)
        return base_f(face, s, t, base, H)
    return f


def graffiti_tex(col, seed):
    base_f = brick_tex(col, hexc('140f22'))
    rnd = random.Random(seed)
    cols = [hexc('ff2bd6'), hexc('29f0ff'), hexc('4dff88'), hexc('ffe14d')]
    a, b = rnd.choice(cols), rnd.choice(cols)
    ph = rnd.uniform(0, 6)
    def f(face, s, t, base, H):
        if 3 < t < 15:
            y = 9 + 4 * math.sin(s * 9 + ph)
            if abs(t - y) < 1.2 and 0.08 < s < 0.92:
                return a
            if abs(t - (y - 3)) < 0.8 and 0.2 < s < 0.8 and int(s * 20) % 3:
                return b
        return base_f(face, s, t, base, H)
    return f


def vents_tex(col, seed):
    def f(face, s, t, base, H):
        up = upper_floors(s, t, H, None, seed)
        if up:
            return up
        if t < 2.5:
            return hexc('120f1c')
        if 0.15 < s < 0.5 and 9 < t < 16:
            if s < 0.18 or s > 0.47 or t < 10 or t > 15:
                return hexc('0b0a12')
            return hexc('5a6478') if int(t) % 2 else hexc('3a4256')  # AC unit
        if 0.7 < s < 0.76:
            return hexc('4a4466')  # pipe
        if 0.6 < s < 0.9 and 4 < t < 7:
            return hexc('3a3450')  # vent
        k = 0.95 + 0.08 * ((int(t / 5) + int(s * 4)) % 2)
        return shade(col, k)
    return f


def corrugated_tex(col, seed):
    def f(face, s, t, base, H):
        if t > H - 3:
            return hexc('2a3040')
        if t < 3:
            return hexc('d9b23a') if int(s * 10 + t * 0.4) % 2 else hexc('1a1a1a')
        k = 1.0 + (0.18 if int(s * 32) % 3 == 0 else -0.08 if int(s * 32) % 3 == 2 else 0)
        rust = 0.35 if math.sin(s * 13 + t * 0.7 + seed) > 0.85 else 0
        c = shade(col, k)
        return mix(c, hexc('7a3a22'), rust) if rust else c
    return f


def shutter_tex(col, seed):
    def f(face, s, t, base, H):
        if 0.1 < s < 0.9 and t < 15:
            if s < 0.14 or s > 0.86 or t > 14:
                return hexc('d9b23a') if int(t + s * 10) % 2 else hexc('1a1a1a')
            return hexc('4a5266') if int(t) % 2 else hexc('353b4c')
        if 0.45 < s < 0.55 and 16 < t < 18:
            return hexc('ff3355')  # warning lamp
        return corrugated_tex(col, seed)(face, s, t, base, H)
    return f


def panel_tex(col, seed):
    def f(face, s, t, base, H):
        if t < 3:
            return hexc('1a1d27')
        if int(s * 2 * 32) % 32 == 0 or int(t) % 10 == 0:
            return shade(col, 0.7)
        if 0.6 < s < 0.66 and t > 3:
            return hexc('5a6a80')  # conduit
        if 0.2 < s < 0.4 and 11 < t < 13:
            return hexc('29f0ff')  # strip light
        return col
    return f


# ------------------------------------------------------------------ cover / props

def prop(name, lift, draw):
    img = Img(lift)
    draw(img)
    img.save(name)


def car(colour, axis, end):
    body = hexc(colour)
    def d(img):
        if axis == 'x':
            u0, u1 = (0.12, 1.0) if end == 0 else (0.0, 0.88)
            v0, v1 = 0.16, 0.84
        else:
            v0, v1 = (0.12, 1.0) if end == 0 else (0.0, 0.88)
            u0, u1 = 0.16, 0.84
        # wheels
        for (wu, wv) in ([(0.35, v1), (0.65, v1)] if axis == 'x' else [(u1, 0.35), (u1, 0.65)]):
            x, y = img.proj(wu, wv, 0)
            for dx in range(-1, 2):
                for dy in range(-3, 0):
                    img.put(x + dx, y + dy, hexc('07080c'))
        box(img, u0, v0, u1, v1, 1, 6, shade(body, 1.1), body, shade(body, 0.75))
        # cabin with windows
        if axis == 'x':
            cu0, cu1 = (0.3, 1.0) if end == 0 else (0.0, 0.55)
            cv0, cv1 = 0.24, 0.76
        else:
            cv0, cv1 = (0.3, 1.0) if end == 0 else (0.0, 0.55)
            cu0, cu1 = 0.24, 0.76
        def win(face, s, t, c):
            if face != 'T' and 1 <= t <= 3.5:
                return hexc('1d5560') if face == 'L' else hexc('163f48')
            return c
        box(img, cu0, cv0, cu1, cv1, 6, 10, shade(body, 0.95), shade(body, 0.9), shade(body, 0.7), win)
        # lights: headlights at end 0, tail lights at end 1
        lc = hexc('fff3b0') if end == 0 else hexc('ff3355')
        if axis == 'x':
            p = img.proj(u0 if end == 0 else u1, v1, 3)
        else:
            p = img.proj(u1, v0 if end == 0 else v1, 3)
        img.put(p[0], p[1], lc)
        img.put(p[0] + (1 if axis == 'x' else -1), p[1], lc)
    return d


def dumpster(img):
    box(img, 0.15, 0.25, 0.85, 0.75, 0, 9, hexc('1f4a36'), hexc('2d6a4c'), hexc('1f4a36'),
        lambda f, s, t, c: hexc('163828') if f != 'T' and int(s * 8) % 3 == 0 else (hexc('d9b23a') if f == 'L' and 6 < t < 7.5 else c))
    box(img, 0.13, 0.23, 0.87, 0.77, 9, 10, hexc('183a2a'), hexc('183a2a'), hexc('122c20'))


def barricade(axis):
    def d(img):
        stripes = lambda f, s, t, c: (hexc('ff9a2b') if int(s * 6 + t * 0.3) % 2 == 0 else hexc('1a1a1a')) if f != 'T' and 3 <= t < 5.5 else c
        if axis == 'x':
            box(img, 0, 0.3, 1, 0.7, 0, 8, hexc('8a93a8'), hexc('5a6478'), hexc('434b5c'), stripes)
        else:
            box(img, 0.3, 0, 0.7, 1, 0, 8, hexc('8a93a8'), hexc('5a6478'), hexc('434b5c'), stripes)
    return d


def wood(f, s, t, c):
    if f == 'T':
        return shade(c, 0.9) if int(s * 6) % 2 else c
    if int(t) % 3 == 0:
        return shade(c, 0.7)
    if s < 0.08 or s > 0.92:
        return shade(c, 0.6)
    return c


def crates(v):
    def d(img):
        col = [hexc('7a5a3a'), hexc('6a4e34'), hexc('3f4a5c'), hexc('4a3c5a')][v]
        tex = wood if v < 2 else (lambda f, s, t, c: hexc('d9b23a') if f == 'L' and 0.3 < s < 0.7 and 4 < t < 6 else (shade(c, 0.75) if f != 'T' and int(s * 10) % 4 == 0 else c))
        box(img, 0.1, 0.12, 0.62, 0.88, 0, 8, shade(col, 1.15), col, shade(col, 0.75), tex)
        box(img, 0.58, 0.3, 0.92, 0.8, 0, 5, shade(col, 1.15), col, shade(col, 0.75), tex)
        if v % 2 == 0:
            box(img, 0.18, 0.3, 0.52, 0.7, 8, 13, shade(col, 1.25), shade(col, 1.05), shade(col, 0.8), tex)
    return d


def barrels(v):
    def d(img):
        cols = [(hexc('2a5a9a'), hexc('3f78c0')), (hexc('9a2a3a'), hexc('c04a55')), (hexc('6a4a2a'), hexc('8a6a3a')), (hexc('3a7a4a'), hexc('5aa06a'))]
        a, b = cols[v], cols[(v + 1) % 4]
        cylinder(img, 0.32, 0.5, 0.17, 0, 10, a[0], a[1], band=[3, 7])
        cylinder(img, 0.68, 0.55, 0.17, 0, 10, b[0], b[1], band=[3, 7])
        if v == 1:
            cx, cy = img.proj(0.68, 0.55, 10)
            img.put(cx, cy, hexc('ffe14d'))  # hazard sticker glint
    return d


def planter(img):
    box(img, 0.15, 0.15, 0.85, 0.85, 0, 6, hexc('2a2e3c'), hexc('4a5060'), hexc('363b4a'))
    rnd = random.Random(5)
    for _ in range(70):
        u, v = rnd.uniform(0.2, 0.8), rnd.uniform(0.2, 0.8)
        z = 6 + rnd.uniform(0, 9) * (1 - 2 * abs(u - 0.5)) * (1 - 2 * abs(v - 0.5)) * 1.8
        x, y = img.proj(u, v, z)
        img.put(x, y, rnd.choice([hexc('1f8a46'), hexc('2db35a'), hexc('4dff88'), hexc('ff2bd6')]))


def vending(v):
    def d(img):
        glow = [hexc('29f0ff'), hexc('ff2bd6'), hexc('ffe14d')][v]
        def tex(f, s, t, c):
            if f == 'L':
                if 0.12 < s < 0.62 and 4 < t < 14:
                    return mix(hexc('101828'), glow, 0.55) if int(t) % 3 else shade(glow, 0.4)
                if 0.7 < s < 0.88 and 7 < t < 10:
                    return hexc('e6f1ff')
                if t > 14.5:
                    return glow
            return c
        box(img, 0.2, 0.3, 0.8, 0.7, 0, 16, hexc('2c3448'), hexc('3a4258'), hexc('262c3c'), tex)
    return d


def stall(axis):
    def d(img):
        a, b = (0, 1) if True else (0, 1)
        if axis == 'x':
            box(img, 0.0, 0.25, 1.0, 0.75, 0, 6, hexc('5a4a3a'), hexc('4a3a2c'), hexc('3a2c22'),
                lambda f, s, t, c: random.Random(int(s * 9)).choice([hexc('ff9a2b'), hexc('4dff88'), hexc('ff2bd6'), hexc('ffe14d')]) if f == 'T' and int(s * 18) % 2 else c)
            for pu in (0.05, 0.95):
                x, y = img.proj(pu, 0.25, 6)
                for z in range(7):
                    img.put(x, y - z, hexc('8fa3c7'))
            box(img, 0.0, 0.15, 1.0, 0.55, 13, 14, hexc('ff2bd6'), hexc('ff2bd6'), hexc('8a1475'),
                lambda f, s, t, c: hexc('e6f1ff') if int(s * 10) % 2 else c, outline=False)
        else:
            box(img, 0.25, 0.0, 0.75, 1.0, 0, 6, hexc('5a4a3a'), hexc('4a3a2c'), hexc('3a2c22'),
                lambda f, s, t, c: random.Random(int(t * 9)).choice([hexc('ff9a2b'), hexc('4dff88'), hexc('ff2bd6'), hexc('ffe14d')]) if f == 'T' and int(t * 18) % 2 else c)
            for pv in (0.05, 0.95):
                x, y = img.proj(0.25, pv, 6)
                for z in range(7):
                    img.put(x, y - z, hexc('8fa3c7'))
            box(img, 0.15, 0.0, 0.55, 1.0, 13, 14, hexc('29f0ff'), hexc('29f0ff'), hexc('127a8f'),
                lambda f, s, t, c: hexc('e6f1ff') if int(t * 10) % 2 else c, outline=False)
    return d


def counter(axis):
    def d(img):
        tex = lambda f, s, t, c: hexc('29f0ff') if f == 'L' and 5 < t < 6 else c
        if axis == 'x':
            box(img, 0, 0.3, 1, 0.7, 0, 8, hexc('8a7aa8'), hexc('3a3050'), hexc('2c2440'), tex)
            box(img, 0.4, 0.38, 0.6, 0.55, 8, 12, hexc('1d5560'), hexc('29f0ff'), hexc('127a8f'))
        else:
            box(img, 0.3, 0, 0.7, 1, 0, 8, hexc('8a7aa8'), hexc('3a3050'), hexc('2c2440'), tex)
    return d


def rack(img):
    for z in (0, 6, 12):
        box(img, 0.2, 0.3, 0.8, 0.7, z, z + 1, hexc('5a6478'), hexc('434b5c'), hexc('343a48'))
        rnd = random.Random(z)
        for i in range(4):
            u = 0.25 + i * 0.13
            box(img, u, 0.38, u + 0.1, 0.62, z + 1, z + 4 + rnd.randint(0, 1), rnd.choice([hexc('ff2bd6'), hexc('6fb6ff'), hexc('ffe14d'), hexc('4dff88')]),
                rnd.choice([hexc('8a1475'), hexc('2a5a9a'), hexc('8a7a2a')]), hexc('2a2a3a'), outline=False)


def shelf(axis):
    def d(img):
        rnd = random.Random(7 if axis == 'x' else 8)
        if axis == 'x':
            u0, u1, v0, v1 = 0, 1, 0.28, 0.72
        else:
            u0, u1, v0, v1 = 0.28, 0.72, 0, 1
        for z in (0, 7):
            box(img, u0, v0, u1, v1, z, z + 1, hexc('d97a2a'), hexc('a85a1a'), hexc('7a4210'))
            for i in range(3):
                if rnd.random() < 0.85:
                    if axis == 'x':
                        bu0 = 0.05 + i * 0.32
                        box(img, bu0, v0 + 0.05, bu0 + 0.26, v1 - 0.05, z + 1, z + 6, hexc('a08a64'), hexc('8a7350'), hexc('6a5638'), wood)
                    else:
                        bv0 = 0.05 + i * 0.32
                        box(img, u0 + 0.05, bv0, u1 - 0.05, bv0 + 0.26, z + 1, z + 6, hexc('a08a64'), hexc('8a7350'), hexc('6a5638'), wood)
        box(img, u0, v0, u1, v1, 14, 15, hexc('d97a2a'), hexc('a85a1a'), hexc('7a4210'))
    return d


def desk(axis):
    def d(img):
        if axis == 'x':
            box(img, 0, 0.25, 1, 0.75, 0, 7, hexc('4a5266'), hexc('353b4c'), hexc('2a2f3e'))
            box(img, 0.35, 0.3, 0.7, 0.4, 7, 13, hexc('101828'), hexc('29f0ff'), hexc('1a2030'),
                lambda f, s, t, c: mix(c, hexc('ffffff'), 0.3) if f == 'L' and int(t) % 3 == 0 else c)
        else:
            box(img, 0.25, 0, 0.75, 1, 0, 7, hexc('4a5266'), hexc('353b4c'), hexc('2a2f3e'))
            box(img, 0.3, 0.35, 0.4, 0.7, 7, 13, hexc('101828'), hexc('1a2030'), hexc('29f0ff'))
    return d


def cabinet(img):
    box(img, 0.25, 0.3, 0.75, 0.7, 0, 13, hexc('5a6478'), hexc('4a5266'), hexc('343a48'),
        lambda f, s, t, c: shade(c, 0.6) if f == 'L' and int(t) % 4 == 0 else (hexc('c8d0e0') if f == 'L' and 0.45 < s < 0.55 and int(t) % 4 == 2 else c))


def server(img):
    rnd = random.Random(3)
    leds = {(int(t), int(s * 10)): rnd.choice([hexc('4dff88'), hexc('29f0ff'), hexc('ff3355'), None, None]) for t in range(16) for s in [i / 10 for i in range(10)]}
    def tex(f, s, t, c):
        if f == 'L':
            if int(t) % 3 == 0:
                return hexc('0b0d17')
            led = leds.get((int(t), int(s * 10)))
            if led and 0.15 < s < 0.85:
                return led
        return c
    box(img, 0.22, 0.25, 0.78, 0.75, 0, 16, hexc('2a2f3e'), hexc('1a1f2c'), hexc('141824'), tex)


def pallets(img):
    for z in (0, 2):
        box(img, 0.1, 0.12, 0.9, 0.88, z, z + 1.5, hexc('8a6a44'), hexc('6a5034'), hexc('54402a'), outline=False)
    # Goods under a dark tarp with straps (audit fix #7: was near-white wrap,
    # the brightest thing in the warehouse).
    box(img, 0.16, 0.2, 0.84, 0.8, 4, 9, hexc('3c4a58'), hexc('2e3a46'), hexc('242e38'),
        lambda f, s, t, c: hexc('b8862a') if f != 'T' and 0.45 < s < 0.53 else (hexc('b8862a') if f == 'T' and 0.45 < s < 0.53 else (shade(c, 1.12) if int(s * 12 + t) % 5 == 0 else c)))


def truck(dx, dy):
    """One square of a 3x2 box truck (map generator: 3 squares along x, 2 along y).
    The whole vehicle is modelled in truck space (U 0..3, V 0..2) and each square
    draws the part standing on it, so the six images line up into one truck.
    Audit fix #6: was a flat near-white box, the brightest thing on the map.
    Now dark gunmetal under the neon, cab facing the viewer (+U)."""
    def clip(a0, a1, o):
        return max(0.0, a0 - o), min(1.0, a1 - o)

    def part(img, U0, V0, U1, V1, z0, z1, top, left, right, tex=None):
        u0, u1 = clip(U0, U1, dx)
        v0, v1 = clip(V0, V1, dy)
        if u1 <= u0 or v1 <= v0:
            return
        # Faces at a slice boundary are hidden by the neighbouring square, but
        # tex gets truck-space s along the face so ribs and stripes line up.
        def wrap(f, s, t, c):
            if f == 'L':
                S = (dx + u0 + s * (u1 - u0) - U0) / (U1 - U0)
            elif f == 'R':
                S = (dy + v0 + s * (v1 - v0) - V0) / (V1 - V0)
            else:
                return tex(f, s, t, c) if tex else c
            return tex(f, S, t, c) if tex else c
        box(img, u0, v0, u1, v1, z0, z1, top, left, right, wrap, outline=False)

    gun = hexc('2a3040')
    def container(f, s, t, c):
        if f == 'T':
            return shade(c, 0.85) if int(s * 23 + t * 7) % 9 == 0 else c   # roof grime
        if 4 <= t < 5:
            return hexc('1d5560')                                           # dim reflective strip
        if int(s * 26) % 3 == 0:
            return shade(c, 0.72)                                           # ribs
        if t > 13.5:
            return shade(c, 1.25)                                           # rain-wet top lip
        if int(s * 26) % 7 == 3 and t < 9:
            return shade(c, 0.85)                                           # rust drip
        return c

    def cab(f, s, t, c):
        if f == 'R' and 6.5 <= t < 10.5 and 0.12 < s < 0.88:
            return hexc('3a7a88') if t >= 9.5 and s < 0.5 else hexc('123840')  # windshield + glint
        if f == 'L' and 6.5 <= t < 10 and 0.15 < s < 0.7:
            return hexc('123840')                                           # side window
        if f == 'R' and 2 <= t < 3 and (s < 0.2 or s > 0.8):
            return hexc('fff3b0')                                           # headlights
        if f == 'R' and 3.5 <= t < 5 and 0.3 < s < 0.7:
            return hexc('0b0d14')                                           # grille
        return c

    def d(img):
        dark = hexc('0b0d14')
        part(img, 0.15, 0.25, 2.85, 1.75, 0, 2, dark, dark, dark)                       # chassis
        part(img, 0.1, 0.15, 2.05, 1.85, 2, 17, shade(gun, 1.2), gun, shade(gun, 0.7), container)
        part(img, 2.12, 0.25, 2.9, 1.75, 2, 12, shade(hexc('33384a'), 1.2), hexc('33384a'), hexc('262b3a'), cab)
        # wheels on the visible (+V) side
        for U in (0.45, 0.95, 2.5):
            if dy == 1 and dx <= U < dx + 1:
                x, y = img.proj(U - dx, 1.75 - dy, 0)
                for ox in range(-2, 2):
                    for oy in range(-3, 0):
                        img.put(x + ox, y + oy, hexc('07080c'))
                img.put(x, y - 2, hexc('3a3f4c'))
        # amber roof markers on the cab
        if dx == 2:
            for V in (0.4, 1.6):
                if dy <= V < dy + 1:
                    x, y = img.proj(2.5 - dx, V - dy, 12)
                    img.put(x, y, hexc('ffb02b'))
    return d


def pillar(img):
    box(img, 0.25, 0.25, 0.75, 0.75, 0, 30, hexc('3a3f4c'), hexc('5a6070'), hexc('434856'),
        lambda f, s, t, c: (hexc('d9b23a') if int(t + s * 6) % 2 else hexc('1a1a1a')) if f != 'T' and t < 5 else c)


def generic_cover(img):
    box(img, 0.08, 0.08, 0.92, 0.92, 0, 9, hexc('8fa3c7'), hexc('4a5f8a'), hexc('34456a'),
        lambda f, s, t, c: (hexc('ff9a2b') if int(s * 8) % 2 == 0 else hexc('0b0d17')) if f != 'T' and 3 <= t < 5 else c)


# ------------------------------------------------------------------ main

# ------------------------------------------------------------------ loot
# Owner request (2026-12-03): loot on the map as proper pixel art that reads
# by rarity. Three shapes (a locked tech case = stash, a dropped duffel bag,
# a pile = bag + case + loose parts for 3+ items), each in the three rarity
# colours from data/loot.js. Deliberately NOT like the cover crates: dark
# hard cases with glowing seams, so loot never reads as scenery.
# The renderer draws these untinted, so rarity colours stay true in every district.
RARITY = {'basic': ('cfd8e8', '8a94a8'), 'epic': ('9b5cff', '5a2ad0'), 'legendary': ('ffb02b', 'c06a10')}


def loot_case(img, u0, v0, u1, v1, h, rar):
    lit, dim = hexc(RARITY[rar][0]), hexc(RARITY[rar][1])
    body = mix(hexc('232838'), dim, 0.3)  # hard case, tinted by rarity

    def tex(f, s, t, c):
        if f == 'T':
            if s < 0.1 or s > 0.9 or t < 0.12 or t > 0.88:
                return lit if rar != 'basic' else shade(c, 1.5)  # glowing lid rim
            if abs(s - 0.5) < 0.1 and 0.3 < t < 0.7:
                return shade(lit, 1.15)  # handle light
            return c
        if h - 2.5 < t < h - 1.0:
            return lit if f == 'L' else dim  # light strip under the lid
        if f == 'L' and 0.4 < s < 0.6 and 1.5 < t < h - 3.5:
            return hexc('fff4c8') if rar == 'legendary' else hexc('e8f0ff')  # lock
        if s < 0.1 or s > 0.9:
            return hexc('ffd23a') if rar == 'legendary' else shade(c, 1.35)  # corner guards
        return c
    box(img, u0, v0, u1, v1, 0, h, shade(body, 1.35), body, shade(body, 0.7), tex)


def loot_bag(img, cu, cv, rar, size=1.0):
    lit, dim = hexc(RARITY[rar][0]), hexc(RARITY[rar][1])
    cx, cy = img.proj(cu, cv, 0)
    rx, ry = 8.5 * size, 5.8 * size
    base = mix(hexc('4a4234'), dim, 0.4)  # canvas, tinted by rarity
    oy = cy - ry * 0.85
    pts = []
    for y in range(img.h):
        for x in range(W):
            dx = (x + 0.5 - cx) / rx
            dy = (y + 0.5 - oy) / ry
            d = dx * dx + dy * dy
            if d <= 1:
                k = 1.35 - 0.5 * (dx + 1) / 2 - 0.3 * max(0, dy)
                c = shade(base, k)
                if abs(dx + 0.2) < 0.1:
                    c = lit  # strap in rarity colour
                elif abs(dy + 0.05) < 0.1 and -0.7 < dx < 0.55:
                    c = shade(base, k * 0.6)  # zip seam
                elif d > 0.75 and dx < -0.2 and dy < -0.2:
                    c = shade(base, 1.6)  # rim light top-left
                img.put(x, y, c)
            elif d <= 1.28:
                img.put(x, y, hexc('090a12'))  # outline
    # handle loop and tag
    hx, hy = int(cx + rx * 0.15), int(oy - ry - 1)
    for k in range(-2, 3):
        img.put(hx + k, hy - (1 if abs(k) < 2 else 0), shade(base, 0.8))
    img.put(hx - 3, hy + 1, hexc('090a12'))
    img.put(int(cx + rx * 0.6), int(oy - ry * 0.4), lit)
    img.put(int(cx + rx * 0.6), int(oy - ry * 0.4) + 1, dim)


def loot_parts(img, pts, rar):
    lit = hexc(RARITY[rar][0])
    for (u, v), c in zip(pts, [hexc('a6b4ca'), lit, hexc('29f0ff'), lit]):
        x, y = img.proj(u, v, 0)
        img.put(x, y - 2, shade(c, 1.2)); img.put(x + 1, y - 2, c)
        img.put(x, y - 1, c); img.put(x + 1, y - 1, shade(c, 0.6))
        img.put(x, y, hexc('090a12')); img.put(x + 1, y, hexc('090a12'))


def loot_stash(rar):
    def d(img):
        loot_case(img, 0.12, 0.2, 0.88, 0.8, 9, rar)
    return d


def loot_bag_prop(rar):
    def d(img):
        loot_bag(img, 0.55, 0.55, rar)
    return d


def loot_pile(rar):
    def d(img):
        loot_case(img, 0.08, 0.1, 0.5, 0.5, 6, rar)
        loot_parts(img, [(0.2, 0.8), (0.85, 0.2), (0.45, 0.85), (0.9, 0.55)], rar)
        loot_bag(img, 0.62, 0.62, rar, 0.85)
    return d


def main():
    # Floors
    for i, k in enumerate(['plain', 'plain2', 'crack', 'manhole', 'drain', 'paint', 'puddle', 'trash']):
        asphalt(k, 10 + i)
    for n in range(3):
        pavement(n, 30 + n)
    for n in range(2):
        cobble(n, 40 + n)
        shopfloor(n, 50 + n)
        office(n, 70 + n)
    for i, k in enumerate(['plain', 'plain2', 'stain', 'hazard', 'lane', 'plate', 'grate']):
        concrete(k, 60 + i)

    # Walls: every look at three heights (normal street level, and two taller
    # ones used only where nothing walkable is behind them).
    plaster_cols = [hexc('3e5a5c'), hexc('5c4a3a'), hexc('4a3e5c')]
    shop_glows = [hexc('ff2bd6'), hexc('29f0ff'), hexc('ffb02b')]
    street_walls = {
        'brick': lambda: brick_tex(hexc('4a2a3a'), hexc('1a1020')),
        'brick2': lambda: brick_tex(hexc('3a2f58'), hexc('140f22')),
        'plaster0': lambda: plaster_tex(plaster_cols[0], 1),
        'plaster1': lambda: plaster_tex(plaster_cols[1], 2),
        'plaster2': lambda: plaster_tex(plaster_cols[2], 3),
        'shop0': lambda: shop_tex(plaster_cols[1], shop_glows[0], 4),
        'shop1': lambda: shop_tex(plaster_cols[0], shop_glows[1], 5),
        'shop2': lambda: shop_tex(plaster_cols[2], shop_glows[2], 6),
        'door': lambda: door_tex(hexc('3a2f58'), 7),
        'graffiti': lambda: graffiti_tex(hexc('3a2f58'), 8),
        'graffiti2': lambda: graffiti_tex(hexc('4a2a3a'), 9),
        'vents': lambda: vents_tex(hexc('34384a'), 10),
    }
    wh_walls = {
        'corr0': lambda: corrugated_tex(hexc('3a4a5a'), 1),
        'corr1': lambda: corrugated_tex(hexc('4a3f4a'), 2),
        'shutter': lambda: shutter_tex(hexc('3a4a5a'), 3),
        'panel': lambda: panel_tex(hexc('343a48'), 4),
        'brick': lambda: brick_tex(hexc('4a2f2a'), hexc('1a1214')),
    }
    for hgt, tag in ((20, ''), (34, '_t2'), (48, '_t3')):
        for k, f in street_walls.items():
            wall(f'st_wall_{k}{tag}', hgt, f())
        for k, f in wh_walls.items():
            wall(f'wh_wall_{k}{tag}', hgt, f(), top=hexc('1a1e28'))

    # Cover and props
    for ci, col in enumerate(['8a1f3a', '2a5a9a', 'b8b8c8', '2a2a34']):
        for axis in 'xy':
            for end in (0, 1):
                prop(f'car{ci}_{axis}{end}', 14, car(col, axis, end))
    prop('bin', 12, dumpster)
    for axis in 'xy':
        prop(f'barricade_{axis}', 10, barricade(axis))
        prop(f'stall_{axis}', 16, stall(axis))
        prop(f'counter_{axis}', 14, counter(axis))
        prop(f'shelf_{axis}', 17, shelf(axis))
        prop(f'desk_{axis}', 15, desk(axis))
    for v in range(4):
        prop(f'crates{v}', 15, crates(v))
        prop(f'barrels{v}', 14, barrels(v))
    for v in range(3):
        prop(f'vending{v}', 18, vending(v))
    prop('planter', 18, planter)
    prop('rack', 16, rack)
    prop('cabinet', 15, cabinet)
    prop('server', 18, server)
    prop('pallets', 11, pallets)
    for rar in RARITY:
        prop(f'loot_stash_{rar}', 10, loot_stash(rar))
        prop(f'loot_bag_{rar}', 10, loot_bag_prop(rar))
        prop(f'loot_pile_{rar}', 10, loot_pile(rar))
    for tdy in range(2):
        for tdx in range(3):
            prop(f'truck_{tdx}{tdy}', 18, truck(tdx, tdy))
    prop('pillar', 32, pillar)
    prop('cover_generic', 11, generic_cover)

    # The manifest of everything written, included by data/assets.js.
    lines = ['// Map art written by tools/make_tiles.py (do not edit by hand: rerun the tool).',
             '// Included in the asset manifest (data/assets.js).',
             'export const TILE_ASSETS = {']
    for name, path in written:
        lines.append(f"  t_{name}: '{path}',")
    lines.append('};')
    with open(os.path.join(ROOT, 'data', 'tiles.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(lines) + '\n')
    print(len(written), 'tiles written')


if __name__ == '__main__':
    main()
