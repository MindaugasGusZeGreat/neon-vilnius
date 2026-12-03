"""Draws one detailed 24x24 pixel-art icon per gear skill (owner, 2026-12-03:
"skills and their icons more detailed and better quality").

Each icon is drawn from simple shapes, then gets a dark 1 px outline so it
reads on any card colour; effects (sparks, speed lines, glow) are drawn after
the outline so they stay soft. Colours follow the shared palette: gear accent
(pink melee, orange guns, purple hacking) plus the status colours the board
uses (burn orange, freeze ice blue, poison green, shock yellow).

Writes PNGs to assets/skills/ and data/skill_icons.js (the map from each
gear skill to its icon; data/assets.js includes the paths). Game rules never
read this: the old `icon` field in data/gear.js stays as a fallback.

Usage (developer only):  python tools/make_skill_icons.py
Check them all:          tests/icons.html
"""
import math
import os

from make_placeholders import write_png

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..'))
S = 24
OUTLINE = (8, 10, 20, 255)


def hexc(h, a=255):
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


# Ramps, dark -> light.
STEEL = [hexc(c) for c in ('232a3f', '3e4a68', '6a7ca4', 'a6bad8', 'e8f2ff')]
GUNMETAL = [hexc(c) for c in ('1c2130', '2e3548', '4a5470', '7480a0', 'b8c4dc')]
PINK = [hexc(c) for c in ('7a1060', 'c01c9c', 'ff2bd6', 'ff8ae8', 'ffd6f6')]
ORANGE = [hexc(c) for c in ('7a3a0c', 'c0601a', 'ff9a2b', 'ffc070', 'fff0c8')]
PURPLE = [hexc(c) for c in ('3a1a7a', '6a3ad0', '9b5cff', 'c4a0ff', 'eee0ff')]
FIRE = [hexc(c) for c in ('8a1a0a', 'e0400e', 'ff7a1a', 'ffc040', 'fff4c0')]
ICE = [hexc(c) for c in ('1a4a8a', '2e80d0', '6fc8ff', 'b8ecff', 'f0fcff')]
TOXIC = [hexc(c) for c in ('0e5a2a', '1ea050', '4dff88', 'a8ffc8', 'eafff0')]
SHOCK = [hexc(c) for c in ('7a6a0a', 'c0a818', 'ffe14d', 'fff09a', 'ffffff')]
CYAN = [hexc(c) for c in ('0a4a5a', '128aa0', '29f0ff', '9af8ff', 'eaffff')]
BRASS = [hexc(c) for c in ('5a3a10', '9a6a1a', 'd8a030', 'f0d070', 'fff4c8')]


class Icon:
    def __init__(self):
        self.px = [[(0, 0, 0, 0)] * S for _ in range(S)]

    def put(self, x, y, c):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < S and 0 <= y < S and c:
            if c[3] < 255:
                o = self.px[y][x]
                t = c[3] / 255
                if o[3] == 0:
                    self.px[y][x] = c
                else:
                    self.px[y][x] = tuple(int(o[i] + (c[i] - o[i]) * t) for i in range(3)) + (max(o[3], c[3]),)
            else:
                self.px[y][x] = c

    def rect(self, x, y, w, h, c):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.put(xx, yy, c(xx, yy) if callable(c) else c)

    def line(self, x0, y0, x1, y1, c, w=1):
        n = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
        for i in range(n + 1):
            t = i / n
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            col = c(t) if callable(c) else c
            if w == 1:
                self.put(x, y, col)
            else:
                for dy in range(-(w // 2), w - w // 2):
                    for dx in range(-(w // 2), w - w // 2):
                        self.put(x + dx, y + dy, col)

    def disc(self, cx, cy, r, c):
        for y in range(S):
            for x in range(S):
                d = math.hypot(x - cx, y - cy)
                if d <= r:
                    self.put(x, y, c(x, y, d) if callable(c) else c)

    def ring(self, cx, cy, r0, r1, c, a0=0, a1=360):
        for y in range(S):
            for x in range(S):
                d = math.hypot(x - cx, y - cy)
                if r0 <= d <= r1:
                    a = math.degrees(math.atan2(y - cy, x - cx)) % 360
                    if (a0 <= a <= a1) if a0 <= a1 else (a >= a0 or a <= a1):
                        self.put(x, y, c(x, y, a) if callable(c) else c)

    def poly(self, pts, c):
        for y in range(S):
            for x in range(S):
                if inside(pts, x + 0.5, y + 0.5):
                    self.put(x, y, c(x, y) if callable(c) else c)

    def outline(self):
        src = [row[:] for row in self.px]
        for y in range(S):
            for x in range(S):
                if src[y][x][3] > 0:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < S and 0 <= ny < S and src[ny][nx][3] > 200:
                        self.px[y][x] = OUTLINE
                        break

    def glow(self, cx, cy, r, col, a=90):
        for y in range(S):
            for x in range(S):
                d = math.hypot(x - cx, y - cy)
                if d < r and self.px[y][x][3] == 0:
                    self.put(x, y, col[:3] + (int(a * (1 - d / r) ** 1.5),))


def inside(pts, x, y):
    c = False
    j = len(pts) - 1
    for i in range(len(pts)):
        xi, yi = pts[i]
        xj, yj = pts[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-9) + xi:
            c = not c
        j = i
    return c


def lit(ramp, x, y, x0, y0, x1, y1):
    """Pick a ramp shade for a pixel by its position in a box: light from the top-left."""
    t = ((x - x0) / max(1, x1 - x0) * 0.45 + (y - y0) / max(1, y1 - y0) * 0.55)
    return ramp[max(0, min(4, 3 - int(t * 3.2)))]


# ---------------------------------------------------------------- parts

def fist(ic, x, y, accent, big=False):
    """A chrome fist seen from the side, knuckles to the right, at (x, y) top-left."""
    w, h = (11, 10) if big else (9, 8)
    ic.rect(x, y + 1, w, h - 1, lambda xx, yy: lit(STEEL, xx, yy, x, y, x + w, y + h))
    for k in range(4 if big else 3):  # knuckle bumps
        ky = y + 1 + k * (h - 1) // (4 if big else 3)
        ic.put(x + w, ky + 1, STEEL[2])
        ic.put(x + w - 1, ky, STEEL[4])
    for k in range(1, 4 if big else 3):  # finger seams
        ky = y + 1 + k * (h - 1) // (4 if big else 3)
        ic.line(x + 3, ky, x + w - 1, ky, STEEL[1])
    ic.rect(x + 1, y + h - 2, 4, 2, STEEL[3])  # thumb
    ic.rect(x - 4, y + 2, 4, h - 3, GUNMETAL[2])  # wrist
    ic.line(x - 4, y + 2, x - 4, y + h - 2, accent[2])  # accent cuff
    ic.line(x - 3, y + 2, x - 3, y + h - 2, accent[3])


def shell(ic, x, y, body, cap=BRASS):
    """A shotgun shell standing upright, 5 wide, 11 tall."""
    ic.rect(x, y, 5, 8, lambda xx, yy: body[3] if xx == x + 1 else (body[1] if xx == x + 4 else body[2]))
    ic.rect(x, y + 8, 5, 3, lambda xx, yy: cap[3] if xx == x + 1 else cap[2])
    ic.line(x, y + 8, x + 4, y + 8, cap[4])
    ic.line(x + 1, y + 2, x + 3, y + 2, body[0])


def bullet(ic, x, y, length=7, body=BRASS, tip=GUNMETAL):
    """A rifle round lying flat, pointing right (4 px tall when long)."""
    h = 4 if length >= 10 else 3
    ic.rect(x, y, length - 4, h, lambda xx, yy: body[3] if yy == y else (body[1] if yy == y + h - 1 else body[2]))
    ic.rect(x + length - 4, y, 3, h, lambda xx, yy: tip[3] if yy == y else tip[2])
    ic.rect(x + length - 1, y + 1, 1, h - 2, tip[3])
    ic.line(x + 1, y, x + 1, y + h - 1, body[4])
    ic.line(x + length - 5, y, x + length - 5, y + h - 1, body[0])


def bolt(ic, pts, ramp):
    for (a, b) in zip(pts, pts[1:]):
        ic.line(a[0], a[1], b[0], b[1], ramp[3], 2)
    for (a, b) in zip(pts, pts[1:]):
        ic.line(a[0], a[1], b[0], b[1], ramp[4])


def burst(ic, cx, cy, r, ramp, spikes=8, seed=0):
    pts = []
    for i in range(spikes * 2):
        a = math.pi * 2 * i / (spikes * 2) + seed
        rr = r if i % 2 == 0 else r * 0.5
        pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr))
    ic.poly(pts, lambda x, y: ramp[min(4, 1 + int(3 * (1 - math.hypot(x - cx, y - cy) / r)) + 1)])


def chip(ic, x, y, w, h, ramp):
    """A microchip with pins."""
    ic.rect(x, y, w, h, lambda xx, yy: lit(GUNMETAL, xx, yy, x, y, x + w, y + h))
    ic.rect(x + 2, y + 2, w - 4, h - 4, lambda xx, yy: ramp[1] if (xx + yy) % 2 else ramp[0])
    ic.put(x + 2, y + 2, ramp[3])
    for k in range(x + 1, x + w - 1, 2):
        ic.put(k, y - 1, STEEL[3]); ic.put(k, y + h, STEEL[3])
    for k in range(y + 1, y + h - 1, 2):
        ic.put(x - 1, k, STEEL[3]); ic.put(x + w, k, STEEL[3])


def speed(ic, x0, x1, y, col, a=200):
    for x in range(x0, x1):
        t = (x - x0) / max(1, x1 - x0)
        ic.put(x, y, col[:3] + (int(a * t),))


def shotgun(ic, x, y):
    """Short pump shotgun pointing right, 18 long."""
    ic.rect(x, y + 3, 6, 4, lambda xx, yy: lit(hexc_ramp_wood, xx, yy, x, y + 3, x + 6, y + 7))  # stock
    ic.rect(x + 6, y + 2, 5, 4, lambda xx, yy: lit(GUNMETAL, xx, yy, x + 6, y + 2, x + 11, y + 6))  # receiver
    ic.rect(x + 11, y + 2, 7, 2, lambda xx, yy: GUNMETAL[3] if yy == y + 2 else GUNMETAL[1])  # barrel
    ic.rect(x + 11, y + 4, 5, 2, lambda xx, yy: ORANGE[2] if yy == y + 4 else ORANGE[1])  # pump
    ic.rect(x + 7, y + 6, 2, 2, GUNMETAL[1])  # grip
    ic.put(x + 8, y + 3, ORANGE[3])


hexc_ramp_wood = [hexc(c) for c in ('2a1a14', '4a2e20', '6e4630', '96643e', 'c08a5a')]


def scope_reticle(ic, cx, cy, r, col):
    ic.ring(cx, cy, r - 1, r, col[2])
    ic.ring(cx, cy, r - 1.6, r - 1, col[1])
    for d in range(2, r - 1):
        for sx, sy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ic.put(cx + sx * d, cy + sy * d, col[3])
    ic.put(cx, cy, hexc('ff3355'))


# ---------------------------------------------------------------- icons

def jab():
    ic = Icon()
    fist(ic, 8, 6, PINK, big=True)
    ic.outline()
    for y, x0 in ((8, 0), (11, 0), (14, 1)):
        speed(ic, x0, x0 + 4, y, STEEL[4])
    ic.put(21, 8, PINK[4]); ic.put(22, 11, PINK[3]); ic.put(21, 14, PINK[4]); ic.put(22, 16, PINK[3])
    return ic


def haymaker():
    ic = Icon()
    burst(ic, 18, 11, 6, ORANGE, 7)
    fist(ic, 6, 6, PINK, big=True)
    ic.outline()
    ic.ring(9, 20, 9, 10, lambda x, y, a: STEEL[4][:3] + (150,), 200, 300)
    return ic


def ground_slam():
    ic = Icon()
    # cracked ground slab
    ic.poly([(1, 19), (12, 15), (23, 19), (12, 23)], lambda x, y: GUNMETAL[2] if (x + y) % 5 else GUNMETAL[1])
    for a, b in (((12, 19), (5, 20)), ((12, 19), (19, 21)), ((12, 19), (14, 22))):
        ic.line(a[0], a[1], b[0], b[1], PINK[2])
    # fist coming down: rotate by drawing knuckles at bottom
    ic.rect(8, 4, 8, 9, lambda xx, yy: lit(STEEL, xx, yy, 8, 4, 16, 13))
    for k in range(4):
        ic.put(8 + k * 2, 13, STEEL[4]); ic.put(9 + k * 2, 13, STEEL[2])
    for k in range(1, 4):
        ic.line(8 + k * 2, 7, 8 + k * 2, 12, STEEL[1])
    ic.rect(9, 0, 6, 4, GUNMETAL[2])
    ic.line(9, 3, 14, 3, PINK[2])
    ic.outline()
    ic.ring(12, 19, 9, 10, lambda x, y, a: PINK[3][:3] + (170,), 150, 30)
    ic.ring(12, 19, 11.5, 12.3, lambda x, y, a: PINK[2][:3] + (90,), 160, 20)
    return ic


def servo_sprint():
    ic = Icon()
    # chrome leg in stride with a boot
    ic.line(11, 3, 9, 11, lambda t: STEEL[3], 3)   # thigh
    ic.line(9, 11, 13, 17, lambda t: STEEL[2], 3)  # shin
    ic.rect(12, 17, 7, 3, lambda xx, yy: GUNMETAL[3] if yy == 17 else GUNMETAL[2])  # boot
    ic.put(9, 11, PINK[3]); ic.put(10, 11, PINK[2])  # knee servo
    ic.line(12, 20, 18, 20, PINK[2])
    ic.outline()
    for y, x0 in ((6, 1), (10, 0), (14, 2), (18, 3)):
        speed(ic, x0, x0 + 6, y, CYAN[3])
    for k in range(2):  # chevrons
        x = 18 + k * 3
        ic.line(x, 6, x + 2, 8, CYAN[2]); ic.line(x + 2, 8, x, 10, CYAN[2])
    return ic


def arm_blade(ic, x0, y0, x1, y1):
    ic.line(x0, y0, x1, y1, lambda t: STEEL[4] if t > 0.15 else STEEL[2], 2)
    ic.line(x0 + 1, y0 + 1, x1, y1 + 1, lambda t: STEEL[2], 1)
    ic.line(x0, y0, x0 + (x1 - x0) * 0.85, y0 + (y1 - y0) * 0.85, PINK[2])


def slash():
    ic = Icon()
    ic.rect(2, 16, 6, 5, lambda xx, yy: lit(GUNMETAL, xx, yy, 2, 16, 8, 21))  # forearm
    ic.line(3, 17, 7, 17, PINK[2])
    arm_blade(ic, 7, 16, 20, 3)
    ic.outline()
    ic.ring(8, 18, 13, 14.2, lambda x, y, a: PINK[3][:3] + (int(200 * (1 - abs(a - 305) / 55)),), 250, 359)
    ic.ring(8, 18, 11.8, 12.6, lambda x, y, a: PINK[4][:3] + (120,), 270, 345)
    return ic


def lunge():
    ic = Icon()
    ic.rect(2, 10, 7, 5, lambda xx, yy: lit(GUNMETAL, xx, yy, 2, 10, 9, 15))
    ic.line(3, 11, 8, 11, PINK[2])
    arm_blade(ic, 8, 12, 22, 12)
    ic.put(23, 12, STEEL[4])
    ic.outline()
    for y, x0, n in ((7, 2, 10), (17, 1, 12), (5, 8, 8), (19, 7, 8)):
        speed(ic, x0, x0 + n, y, PINK[3], 170)
    return ic


def whirl():
    ic = Icon()
    ic.ring(12, 12, 8, 10, lambda x, y, a: PINK[2] if (a % 120) < 70 else (0, 0, 0, 0))
    ic.disc(12, 12, 3, lambda x, y, d: lit(STEEL, x, y, 9, 9, 15, 15))
    for k in range(3):
        a = math.radians(k * 120 + 20)
        ic.line(12 + math.cos(a) * 3, 12 + math.sin(a) * 3, 12 + math.cos(a) * 10, 12 + math.sin(a) * 10, STEEL[4], 1)
    ic.outline()
    ic.ring(12, 12, 10.5, 11.5, lambda x, y, a: PINK[4][:3] + (int(160 * ((a % 120) / 120)),))
    return ic


def optic_camo():
    ic = Icon()
    # figure silhouette, left half solid, right half dissolving into dots
    def body(x, y):
        return PURPLE[2] if x < 12 else ((PURPLE[3][:3] + (150,)) if (x + y) % 2 == 0 else (0, 0, 0, 0))
    ic.disc(12, 5, 3.2, lambda x, y, d: body(x, y))
    ic.poly([(7, 9), (17, 9), (18, 17), (15, 17), (15, 23), (9, 23), (9, 17), (6, 17)], body)
    ic.line(11, 5, 13, 5, CYAN[3])  # visor
    ic.outline()
    for x, y in ((19, 6), (20, 12), (18, 19), (21, 16), (19, 22)):
        ic.put(x, y, PURPLE[4][:3] + (140,))
    return ic


def blast():
    ic = Icon()
    shotgun(ic, 0, 9)
    ic.outline()
    for k, (dx, dy) in enumerate(((5, -5), (6, -2), (6, 1), (5, 4), (3, -7), (3, 6))):
        ic.put(18 + dx, 11 + dy, ORANGE[4] if k % 2 else ORANGE[3])
    ic.disc(19, 11, 1.5, FIRE[4])
    ic.glow(19, 11, 5, FIRE[3], 120)
    return ic


def roll_shot(gun):
    ic = Icon()
    # curved roll arrow over a small gun
    ic.ring(12, 13, 7, 9, lambda x, y, a: CYAN[2] if a > 190 or a < 10 else (0, 0, 0, 0))
    ic.poly([(18, 13), (23, 13), (20, 17)], CYAN[3])
    if gun == 'sniper':
        ic.rect(2, 18, 20, 2, lambda xx, yy: GUNMETAL[3] if yy == 18 else GUNMETAL[1])
        ic.rect(7, 16, 6, 2, GUNMETAL[2]); ic.put(12, 16, CYAN[3])
        ic.rect(2, 20, 5, 2, hexc_ramp_wood[2])
    else:
        shotgun(ic, 3, 14)
    ic.outline()
    return ic


def explosive_shell():
    ic = Icon()
    burst(ic, 15, 8, 8, FIRE, 9)
    shell(ic, 4, 11, [hexc(c) for c in ('5a0a0a', '9a1a14', 'd8301e', 'ff6a4a', 'ffc0a8')])
    ic.outline()
    ic.glow(15, 8, 10, FIRE[3], 70)
    return ic


def shock_shell():
    ic = Icon()
    shell(ic, 5, 11, [hexc(c) for c in ('0a3a6a', '1a5aa0', '2e80d0', '6fb6ff', 'c8e6ff')])
    ic.outline()
    bolt(ic, [(13, 1), (19, 6), (14, 9), (21, 15), (16, 22)], SHOCK)
    bolt(ic, [(4, 3), (8, 7), (6, 9)], SHOCK)
    ic.glow(16, 11, 10, SHOCK[2], 70)
    return ic


def burst_icon():
    ic = Icon()
    for k in range(3):
        bullet(ic, 8 + k * 2 - 2 * (k == 1), 4 + k * 6, 12)
    ic.outline()
    for k in range(3):
        speed(ic, 0, 7 + k * 2 - 2 * (k == 1), 5 + k * 6, ORANGE[3], 200)
    return ic


def pinning_fire():
    ic = Icon()
    # rounds stitched into the ground around a pinned boot, chains of ice/freeze
    ic.poly([(0, 18), (12, 14), (24, 18), (12, 22)], lambda x, y: GUNMETAL[2] if (x * 3 + y) % 7 else GUNMETAL[1])
    for x, y in ((5, 9), (12, 6), (19, 9)):
        ic.line(x, y, x, y + 8, BRASS[2], 2)
        ic.put(x, y, BRASS[4]); ic.put(x + 1, y, BRASS[3])
    ic.outline()
    for x in (5, 12, 19):
        ic.disc(x + 0.5, 18, 1.4, ICE[3][:3] + (200,))
    ic.ring(12, 18, 8, 9, lambda x, y, a: ICE[3][:3] + (150,), 160, 20)
    return ic


def spray():
    ic = Icon()
    ic.rect(0, 13, 11, 5, lambda xx, yy: lit(GUNMETAL, xx, yy, 0, 13, 11, 18))
    ic.rect(11, 14, 4, 2, GUNMETAL[3]); ic.rect(3, 18, 2, 4, GUNMETAL[1]); ic.rect(7, 18, 3, 3, ORANGE[1])
    ic.rect(2, 11, 6, 2, GUNMETAL[2]); ic.line(1, 15, 9, 15, ORANGE[2])
    ic.outline()
    for a in (-40, -22, -6, 10, 26):
        r = math.radians(a)
        for d in (3, 7):
            x, y = 15 + math.cos(r) * d, 15 + math.sin(r) * d
            ic.line(x, y, x + math.cos(r) * 2.5, y + math.sin(r) * 2.5, ORANGE[3] if d < 6 else ORANGE[4])
    ic.glow(15, 15, 5, FIRE[3], 140)
    return ic


def explosive_rounds():
    ic = Icon()
    for k in range(4):  # ammo belt
        bullet(ic, 1, 4 + k * 4, 8, body=[hexc(c) for c in ('5a0a0a', '9a1a14', 'd8301e', 'ff6a4a', 'ffc0a8')])
        ic.put(0, 5 + k * 4, GUNMETAL[2])
    burst(ic, 17, 13, 7, FIRE, 8, 0.3)
    ic.outline()
    ic.glow(17, 13, 10, FIRE[3], 70)
    return ic


def long_round(ic, tipc):
    """A long sniper round on the diagonal, 3 px thick, tip colour = round type."""
    ic.line(3, 20, 12, 11, BRASS[2], 3)
    ic.line(2, 19, 11, 10, BRASS[3])
    ic.line(4, 22, 13, 13, BRASS[1])
    ic.line(4, 19, 6, 21, BRASS[4])
    ic.line(12, 11, 15, 8, tipc, 3)
    ic.put(16, 7, tipc)


def aimed_shot():
    ic = Icon()
    scope_reticle(ic, 12, 12, 10, CYAN)
    ic.outline()
    ic.ring(12, 12, 4, 4.8, lambda x, y, a: hexc('ff3355', 160), 0, 360)
    return ic


def explosive_round():
    ic = Icon()
    burst(ic, 17, 7, 7, FIRE, 8)
    long_round(ic, hexc('d8301e'))
    ic.outline()
    ic.glow(18, 8, 9, FIRE[3], 80)
    return ic


def shock_round():
    ic = Icon()
    long_round(ic, ICE[2])
    ic.outline()
    bolt(ic, [(15, 9), (19, 7), (17, 4), (22, 1)], SHOCK)
    bolt(ic, [(15, 9), (20, 11), (18, 14), (23, 15)], SHOCK)
    ic.glow(16, 8, 8, SHOCK[2], 70)
    return ic


def short_circuit():
    ic = Icon()
    chip(ic, 4, 7, 16, 12, PURPLE)
    ic.outline()
    bolt(ic, [(15, 0), (11, 8), (15, 11), (9, 23)], SHOCK)
    for x, y in ((3, 4), (21, 5), (2, 21), (21, 21)):
        ic.put(x, y, SHOCK[4])
    ic.glow(12, 12, 11, PURPLE[3], 70)
    return ic


def overheat():
    ic = Icon()
    # chip on fire
    for (x, h, w) in ((7, 9, 4), (12, 12, 5), (16, 8, 4)):
        ic.poly([(x - w / 2, 14), (x, 14 - h), (x + w / 2, 14)], lambda xx, yy: FIRE[2 + (1 if (14 - yy) < h * 0.5 else 0)])
    chip(ic, 5, 13, 14, 8, PURPLE)
    ic.outline()
    ic.glow(12, 9, 10, FIRE[3], 70)
    return ic


def contagion():
    ic = Icon()
    # virus: spiky core with node links (poison green)
    for k in range(8):
        a = math.radians(k * 45 + 10)
        ic.line(12, 12, 12 + math.cos(a) * 10, 12 + math.sin(a) * 10, TOXIC[1], 1)
        ic.disc(12 + math.cos(a) * 10, 12 + math.sin(a) * 10, 1.3, TOXIC[3])
    ic.disc(12, 12, 5, lambda x, y, d: TOXIC[2] if d < 4 else TOXIC[1])
    ic.put(10, 10, TOXIC[4]); ic.put(11, 10, TOXIC[3]); ic.put(13, 13, TOXIC[0]); ic.put(12, 14, TOXIC[0])
    ic.outline()
    ic.glow(12, 12, 11, TOXIC[2], 50)
    return ic


def cryo_lock():
    ic = Icon()
    # snowflake behind a padlock
    for k in range(3):
        a = math.radians(k * 60 + 90)
        ic.line(12 - math.cos(a) * 10, 9 - math.sin(a) * 10, 12 + math.cos(a) * 10, 9 + math.sin(a) * 10, ICE[3], 1)
    ic.ring(12, 13, 3, 4.5, STEEL[3], 180, 360)
    ic.rect(7, 13, 10, 8, lambda xx, yy: lit(STEEL, xx, yy, 7, 13, 17, 21))
    ic.rect(11, 15, 2, 3, PURPLE[1]); ic.put(11, 15, PURPLE[3])
    ic.outline()
    for x, y in ((2, 9), (22, 9), (7, 0), (17, 0)):
        ic.put(x, y, ICE[4])
    ic.glow(12, 12, 11, ICE[2], 60)
    return ic


# ---------------------------------------------------------------- loot icons
# Material icons for loot lists and end screens (and the hub inventory later).

def mat_eddies():
    ic = Icon()
    # a stack of credit chips with a cyan data stripe
    for k in range(3):
        y = 15 - k * 4
        ic.poly([(4, y), (12, y - 3), (20, y), (12, y + 3)], lambda x, yy: STEEL[3] if yy < y else STEEL[2])
        ic.rect(4, y, 17, 3, lambda x, yy: lit(STEEL, x, yy, 4, y, 21, y + 3) if x != 12 else STEEL[1])
        ic.line(5, y + 1, 19, y + 1, CYAN[2])
    ic.outline()
    ic.put(9, 4, CYAN[4]); ic.put(14, 5, CYAN[4])
    return ic


def mat_scrap():
    ic = Icon()
    # a gear cog and a bent bolt
    ic.disc(10, 11, 7, lambda x, y, d: (lit(GUNMETAL, x, y, 3, 4, 17, 18) if d > 2.5 else (0, 0, 0, 0)))
    for k in range(8):
        a = math.radians(k * 45)
        ic.rect(int(10 + math.cos(a) * 7.5) - 1, int(11 + math.sin(a) * 7.5) - 1, 3, 3, GUNMETAL[3])
    ic.line(15, 20, 21, 14, ORANGE[1], 2)
    ic.rect(19, 12, 4, 3, ORANGE[2])
    ic.outline()
    return ic


def mat_circuits():
    ic = Icon()
    # a small blue circuit board with traces and a chip
    ic.rect(3, 5, 18, 14, lambda x, y: hexc('123a5a') if (x + y) % 2 else hexc('15446a'))
    for y in (8, 12, 16):
        ic.line(4, y, 19, y, CYAN[1])
    ic.rect(9, 9, 6, 6, lambda x, y: lit(GUNMETAL, x, y, 9, 9, 15, 15))
    for x in (5, 18):
        ic.put(x, 8, BRASS[3]); ic.put(x, 16, BRASS[3])
    ic.outline()
    ic.put(10, 10, CYAN[4])
    return ic


def mat_chips():
    ic = Icon()
    # a rare chip: purple die in a gold frame with a glow
    ic.rect(5, 5, 14, 14, lambda x, y: lit(BRASS, x, y, 5, 5, 19, 19))
    ic.rect(8, 8, 8, 8, lambda x, y: PURPLE[3] if (x, y) == (9, 9) else (PURPLE[2] if (x + y) % 3 else PURPLE[1]))
    for k in range(7, 18, 3):
        for (x, y) in ((k, 3), (k, 20), (3, k), (20, k)):
            ic.put(x, y, BRASS[3])
    ic.outline()
    ic.glow(12, 12, 12, PURPLE[2], 60)
    return ic


ITEMS = {'eddies': mat_eddies, 'scrap': mat_scrap, 'circuits': mat_circuits, 'chips': mat_chips}


# gear id -> skill name -> drawing function
SKILLS = {
    'fists': {'Jab': jab, 'Haymaker': haymaker, 'Ground Slam': ground_slam, 'Servo Sprint': servo_sprint},
    'blades': {'Slash': slash, 'Lunge': lunge, 'Whirl': whirl, 'Optic Camo': optic_camo},
    'shotgun': {'Blast': blast, 'Roll Shot': lambda: roll_shot('shotgun'), 'Explosive Shell': explosive_shell, 'Shock Shell': shock_shell},
    'machinegun': {'Burst': burst_icon, 'Pinning Fire': pinning_fire, 'Spray': spray, 'Explosive Rounds': explosive_rounds},
    'sniper': {'Aimed Shot': aimed_shot, 'Roll Shot': lambda: roll_shot('sniper'), 'Explosive Round': explosive_round, 'Shock Round': shock_round},
    'hacking': {'Short Circuit': short_circuit, 'Overheat': overheat, 'Contagion': contagion, 'Cryo Lock': cryo_lock},
}


def slug(s):
    return ''.join(ch if ch.isalnum() else '_' for ch in s.lower())


def main():
    assets, keys = [], []
    for gear, skills in SKILLS.items():
        for name, fn in skills.items():
            aname = f'sk_{gear}_{slug(name)}'
            rel = f'skills/{gear}_{slug(name)}.png'
            write_png(rel, fn().px)
            assets.append((aname, f'assets/{rel}'))
            keys.append((f'{gear}/{name}', aname))
    for kind, fn in ITEMS.items():
        rel = f'items/{kind}.png'
        write_png(rel, fn().px)
        assets.append((f'mat_{kind}', f'assets/{rel}'))
    out = ['// Skill icons written by tools/make_skill_icons.py (do not edit by hand: rerun the tool).',
           '// One 24x24 icon per gear skill, plus loot material icons (mat_*).',
           '// data/assets.js includes SKILL_ICON_ASSETS;',
           '// the UI looks icons up with skillIcon(gearId, def). Check them all: tests/icons.html.',
           'export const SKILL_ICON_ASSETS = {']
    out += [f"  {a}: '{p}'," for a, p in assets]
    out += ['};', '', '/** "gearId/Skill Name" -> asset name. */', 'export const SKILL_ICONS = {']
    out += [f"  '{k}': '{a}'," for k, a in keys]
    out += ['};', '',
            '/** Icon for a skill: its own detailed icon, else the generic one from data/gear.js. */',
            'export function skillIcon(gearId, def) {',
            '  return SKILL_ICONS[`${gearId}/${def.name}`] || def.icon;',
            '}', '']
    with open(os.path.join(ROOT, 'data', 'skill_icons.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(out))
    print(len(assets), 'skill icons written')


if __name__ == '__main__':
    main()
