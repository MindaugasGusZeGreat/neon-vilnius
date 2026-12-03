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


# ------------------------------------------------- common kit (cheap, cyan kit colour #2be4ff)
KIT = [hexc(c) for c in ('0a4652', '127e92', '2be4ff', '9af2ff', 'eafcff')]
# skeleton skills: aquamarine (#7fffd4, the dir-skel colour)
AQUA = [hexc(c) for c in ('0e5a48', '1ea084', '7fffd4', 'c0ffec', 'f0fffa')]
DULL = [hexc(c) for c in ('1a1d24', '2e333e', '4a515e', '6e7684', 'a2aab8')]
BONE = [hexc(c) for c in ('2a2c34', '4a4e5a', '7a8092', 'a8b0c2', 'd8e0ee')]


def pistol(ic, x, y, body=GUNMETAL):
    """A compact pistol pointing right, 12 long, 9 tall."""
    ic.rect(x, y, 12, 4, lambda xx, yy: lit(body, xx, yy, x, y, x + 12, y + 4))   # slide
    ic.line(x + 1, y, x + 10, y, body[4])
    ic.poly([(x + 1, y + 4), (x + 6, y + 4), (x + 5, y + 10), (x + 1, y + 10)], lambda xx, yy: lit(body, xx, yy, x, y + 4, x + 6, y + 10))  # grip
    ic.rect(x + 6, y + 4, 3, 2, body[1])                                             # trigger guard
    ic.put(x + 2, y + 7, KIT[2])


def punch():
    ic = Icon()
    # a plain dull-steel fist, cheap tape on the wrist
    w, h, x, y = 11, 10, 9, 7
    ic.rect(x, y + 1, w, h - 1, lambda xx, yy: lit(DULL, xx, yy, x, y, x + w, y + h))
    for k in range(4):
        ky = y + 1 + k * (h - 1) // 4
        ic.put(x + w, ky + 1, DULL[2]); ic.put(x + w - 1, ky, DULL[4])
        if k:
            ic.line(x + 3, ky, x + w - 1, ky, DULL[1])
    ic.rect(x + 1, y + h - 2, 4, 2, DULL[3])
    ic.rect(x - 5, y + 2, 5, h - 3, lambda xx, yy: hexc('c8c0a8') if (xx + yy) % 3 else hexc('9a9480'))  # tape
    ic.outline()
    for yy, x0 in ((9, 0), (12, 0), (15, 1)):
        speed(ic, x0, x0 + 4, yy, KIT[3])
    for px, py in ((22, 9), (23, 12), (22, 15)):
        ic.put(px, py, KIT[4])
    return ic


def pistol_shot():
    ic = Icon()
    pistol(ic, 2, 8)
    ic.outline()
    burst(ic, 17, 9, 4, SHOCK, 6)
    ic.line(19, 9, 23, 9, KIT[4])
    ic.line(18, 7, 23, 5, KIT[3][:3] + (160,))
    return ic


def simple_hack():
    ic = Icon()
    chip(ic, 3, 12, 10, 8, KIT)
    ic.outline()
    # one weak signal wave going out
    for r, a in ((5, 230), (8, 170), (11, 110)):
        ic.ring(8, 16, r, r + 0.9, lambda x, y, aa, a=a: KIT[3][:3] + (a,), 290, 350)
    ic.put(20, 5, KIT[4])
    return ic


def armor():
    ic = Icon()
    # a plain vest plate with rivets and a cyan edge
    pts = [(5, 3), (10, 5), (14, 5), (19, 3), (20, 14), (12, 22), (4, 14)]
    ic.poly(pts, lambda x, y: lit(DULL, x, y, 4, 3, 20, 22))
    ic.line(12, 6, 12, 20, DULL[1])
    for px, py in ((7, 6), (17, 6), (7, 13), (17, 13)):
        ic.put(px, py, DULL[4])
    ic.outline()
    for a, b in zip(pts, pts[1:] + pts[:1]):
        if a[1] >= 3 and b[1] > 5:
            ic.line(a[0], a[1], b[0], b[1], KIT[2])
    return ic


# ------------------------------------------------- skeleton skills (aquamarine)
def plating():
    ic = Icon()
    # three overlapping chrome plates locking over a frame
    for k, (x, y) in enumerate(((3, 4), (8, 8), (13, 12))):
        ic.poly([(x, y + 2), (x + 4, y), (x + 8, y + 2), (x + 8, y + 7), (x + 4, y + 9), (x, y + 7)],
                lambda xx, yy, x=x, y=y: lit(STEEL, xx, yy, x, y, x + 8, y + 9))
        ic.line(x + 1, y + 2, x + 4, y + 1, STEEL[4])
    ic.outline()
    for (x, y) in ((3, 4), (8, 8), (13, 12)):
        ic.line(x, y + 7, x + 4, y + 9, AQUA[2]); ic.line(x + 4, y + 9, x + 8, y + 7, AQUA[2])
    ic.glow(12, 12, 12, AQUA[2], 50)
    return ic


def reflex_step():
    ic = Icon()
    # a figure side-stepping, with two afterimages and a small guard arc
    def fig(x, col):
        ic.disc(x, 5, 2.4, col)
        ic.poly([(x - 3, 8), (x + 3, 8), (x + 2, 15), (x - 2, 15)], col)
        ic.line(x - 1, 15, x - 4, 21, col, 2); ic.line(x + 1, 15, x + 4, 20, col, 2)
    fig(6, AQUA[1][:3] + (90,))
    fig(10, AQUA[2][:3] + (150,))
    fig(16, lambda *a: STEEL[3])
    ic.outline()
    ic.line(15, 5, 18, 5, ORANGE[3])  # smart-optic eye
    ic.ring(16, 12, 7, 7.8, lambda x, y, a: AQUA[3], 300, 60)
    return ic


def ghost_signal():
    ic = Icon()
    # a hooded silhouette fading out, signal arcs dropping away
    def body(x, y):
        if y > 14:
            return AQUA[2][:3] + (110,) if (x + y) % 2 == 0 else (0, 0, 0, 0)
        return AQUA[2] if x < 13 else AQUA[1]
    ic.disc(11, 6, 4, lambda x, y, d: body(x, y))
    ic.poly([(5, 10), (17, 10), (18, 22), (4, 22)], body)
    ic.line(9, 6, 13, 6, PURPLE[3])  # visor
    ic.outline()
    for r, a in ((4, 200), (7, 130), (10, 70)):
        ic.ring(20, 4, r, r + 0.9, lambda x, y, aa, a=a: AQUA[4][:3] + (a,), 90, 180)
    return ic


# ------------------------------------------------- new materials
def mat_blueprints():
    ic = Icon()
    # a blueprint sheet, half rolled, grid and white schematic lines
    ic.rect(3, 5, 16, 14, lambda x, y: hexc('1a4e9a') if (x % 4 and y % 4) else hexc('2a64b8'))
    ic.rect(3, 4, 16, 1, hexc('3a78d0'))
    ic.disc(20, 12, 3.6, lambda x, y, d: hexc('4a8ae0') if d < 1.5 else hexc('2a64b8') if d < 2.8 else hexc('163e80'))
    ic.ring(7, 11, 2, 2.8, hexc('e8f2ff'))
    ic.line(9, 11, 15, 11, hexc('e8f2ff')); ic.line(15, 8, 15, 15, hexc('e8f2ff'))
    ic.line(5, 16, 11, 16, hexc('9ac4ff'))
    ic.outline()
    return ic


def mat_medkits():
    ic = Icon()
    # a hard-shell stim case with a green plus and a handle
    ic.rect(8, 4, 8, 3, GUNMETAL[2]); ic.rect(10, 5, 4, 2, (0, 0, 0, 0))
    ic.rect(3, 7, 18, 13, lambda x, y: lit(STEEL, x, y, 3, 7, 21, 20))
    ic.line(3, 11, 20, 11, STEEL[1])
    ic.rect(10, 12, 4, 7, TOXIC[2]); ic.rect(8, 14, 8, 3, TOXIC[2])
    ic.put(10, 12, TOXIC[4]); ic.put(8, 14, TOXIC[3])
    ic.outline()
    ic.glow(12, 15, 8, TOXIC[2], 40)
    return ic


# ------------------------------------------------- item art (bench / locker)
def torso(ic, frame, accent, eye=CYAN, wide=0):
    """A cyber-skeleton bust on its stand: head, neck, ribcage, shoulders."""
    ic.rect(10, 20, 4, 2, GUNMETAL[2]); ic.rect(7, 22, 10, 2, GUNMETAL[1])          # stand
    ic.rect(11, 17, 2, 3, frame[2])                                                  # spine
    ic.poly([(6 - wide, 8), (18 + wide, 8), (16, 17), (8, 17)], lambda x, y: lit(frame, x, y, 6, 8, 18, 17))
    for y in (10, 12, 14):
        ic.line(8 - (y < 12) * wide, y, 16 + (y < 12) * wide, y, frame[1])
    ic.line(12, 9, 12, 16, frame[3])
    ic.disc(12, 4, 3.2, lambda x, y, d: lit(frame, x, y, 9, 1, 15, 7))
    ic.rect(11, 7, 2, 1, frame[1])
    ic.line(10, 4, 14, 4, eye[2])
    ic.disc(5 - wide, 9, 2.2 + wide * 0.4, lambda x, y, d: lit(frame, x, y, 3, 7, 7, 11))
    ic.disc(19 + wide, 9, 2.2 + wide * 0.4, lambda x, y, d: lit(frame, x, y, 17, 7, 21, 11))
    ic.outline()
    ic.put(12, 11, accent[3]); ic.put(12, 13, accent[2]); ic.put(12, 15, accent[2])


def item_common():
    ic = Icon(); torso(ic, BONE, KIT)
    ic.put(8, 16, hexc('c8c0a8')); ic.put(9, 16, hexc('c8c0a8'))  # tape repair
    return ic


def item_chrome():
    ic = Icon(); torso(ic, STEEL, PINK, wide=1)
    ic.put(4, 8, PINK[3]); ic.put(20, 8, PINK[3])
    return ic


def item_ballistic():
    ic = Icon(); torso(ic, GUNMETAL, ORANGE)
    ic.put(14, 3, ORANGE[3]); ic.put(14, 4, ORANGE[2])           # smart-optic monocle
    ic.line(4, 12, 8, 17, ORANGE[1]); ic.line(20, 12, 16, 17, ORANGE[1])  # stabiliser struts
    return ic


def item_netrunner():
    ic = Icon(); torso(ic, [hexc(c) for c in ('1a1030', '2e1e52', '4a3278', '6e52a6', 'a88ae0')], PURPLE, eye=PURPLE)
    ic.line(14, 1, 17, 0, STEEL[3]); ic.put(17, 0, PINK[3])      # antenna
    ic.glow(12, 12, 11, PURPLE[2], 45)
    return ic


def item_fists():
    ic = Icon()
    fist(ic, 9, 7, PINK, big=True)
    ic.rect(3, 8, 6, 9, lambda x, y: lit(GUNMETAL, x, y, 3, 8, 9, 17))
    ic.line(4, 9, 4, 15, ORANGE[2]); ic.line(6, 9, 6, 15, ORANGE[1])  # pistons
    ic.outline()
    return ic


def item_blades():
    ic = Icon()
    ic.rect(2, 15, 8, 6, lambda x, y: lit(GUNMETAL, x, y, 2, 15, 10, 21))
    ic.line(3, 16, 9, 16, PINK[2])
    arm_blade(ic, 9, 15, 22, 2)
    ic.outline()
    ic.glow(16, 8, 8, PINK[2], 40)
    return ic


def item_shotgun():
    ic = Icon()
    shotgun(ic, 3, 8)
    for k in range(3):
        ic.rect(5 + k * 3, 17, 2, 4, lambda x, y: hexc('ff3355') if y < 19 else BRASS[2])
    ic.outline()
    return ic


def item_machinegun():
    ic = Icon()
    ic.rect(1, 9, 6, 4, lambda x, y: lit(GUNMETAL, x, y, 1, 9, 7, 13))               # stock
    ic.rect(7, 8, 9, 5, lambda x, y: lit(GUNMETAL, x, y, 7, 8, 16, 13))              # receiver
    ic.rect(16, 9, 7, 3, lambda x, y: GUNMETAL[3] if y == 9 else GUNMETAL[1])        # shroud
    ic.rect(9, 6, 5, 1, GUNMETAL[2])                                                 # carry handle
    ic.disc(11, 16, 3.5, lambda x, y, d: lit(BRASS, x, y, 8, 13, 15, 20))           # drum
    ic.line(18, 12, 16, 18, GUNMETAL[1]); ic.line(21, 12, 22, 18, GUNMETAL[1])       # bipod
    ic.outline()
    ic.put(15, 9, ORANGE[3])
    return ic


def item_sniper():
    ic = Icon()
    ic.rect(1, 12, 6, 4, lambda x, y: lit(GUNMETAL, x, y, 1, 12, 7, 16))
    ic.rect(7, 11, 7, 4, lambda x, y: lit(GUNMETAL, x, y, 7, 11, 14, 15))
    ic.rect(14, 12, 9, 2, lambda x, y: GUNMETAL[3] if y == 12 else GUNMETAL[1])
    ic.rect(7, 7, 7, 3, lambda x, y: lit(GUNMETAL, x, y, 7, 7, 14, 10))              # scope
    ic.rect(14, 7, 1, 3, CYAN[2])
    ic.line(15, 15, 13, 20, GUNMETAL[1])
    ic.outline()
    ic.put(14, 8, CYAN[4])
    return ic


def item_hacking():
    ic = Icon()
    # a quickhack deck: slab with a purple screen and a cable to a jack
    ic.rect(3, 6, 18, 11, lambda x, y: lit(GUNMETAL, x, y, 3, 6, 21, 17))
    ic.rect(5, 8, 10, 6, lambda x, y: PURPLE[1] if (x + y) % 2 else PURPLE[0])
    for k, w in ((9, 6), (11, 4)):
        ic.line(6, k, 6 + w, k, PURPLE[3])
    for k in range(3):
        ic.put(17, 9 + k * 2, CYAN[3])
    ic.line(12, 17, 12, 20, GUNMETAL[2]); ic.line(12, 20, 18, 21, GUNMETAL[2])
    ic.rect(18, 20, 3, 3, STEEL[3])
    ic.outline()
    ic.glow(10, 11, 9, PURPLE[2], 45)
    return ic


# ------------------------------------------------- implants (imp_<id>): medical teal frame
IMPL = [hexc(c) for c in ('0e4a40', '1a8a74', '3dffc8', 'a8ffe6', 'effffa')]


def implant_base(ic, ramp):
    """A capsule implant housing with a lit seam: every implant icon starts here."""
    ic.disc(12, 12, 9.5, lambda x, y, d: lit(GUNMETAL, x, y, 3, 3, 21, 21) if d > 7.5 else (0, 0, 0, 0))
    ic.ring(12, 12, 7.5, 8.3, ramp[1])


def imp_subdermal():
    ic = Icon(); implant_base(ic, IMPL)
    for cx, cy in ((9, 9), (15, 9), (12, 14), (6, 14), (18, 14), (9, 19), (15, 19)):
        ic.poly([(cx - 2.5, cy), (cx - 1.2, cy - 2.2), (cx + 1.2, cy - 2.2), (cx + 2.5, cy), (cx + 1.2, cy + 2.2), (cx - 1.2, cy + 2.2)],
                lambda x, y, cx=cx, cy=cy: STEEL[3] if y < cy else STEEL[2])
    ic.outline()
    ic.ring(12, 12, 8.3, 9, IMPL[2])
    return ic


def imp_paineditor():
    ic = Icon(); implant_base(ic, IMPL)
    # a pulse line flattened by a damper bar
    pts = [(4, 13), (8, 13), (10, 8), (12, 17), (13, 12), (20, 12)]
    for a, b in zip(pts, pts[1:]):
        ic.line(a[0], a[1], b[0], b[1], hexc('ff3355'))
    ic.rect(14, 10, 2, 5, IMPL[3])
    ic.outline()
    ic.line(14, 12, 20, 12, IMPL[4])
    return ic


def imp_servos():
    ic = Icon(); implant_base(ic, PINK)
    for k in range(8):
        a = math.radians(k * 45)
        ic.rect(int(12 + math.cos(a) * 5.5) - 1, int(12 + math.sin(a) * 5.5) - 1, 2, 2, STEEL[3])
    ic.disc(12, 12, 4.6, lambda x, y, d: lit(STEEL, x, y, 8, 8, 16, 16) if d > 1.6 else PINK[2])
    ic.outline()
    ic.put(12, 12, PINK[4])
    return ic


def imp_smartlink():
    ic = Icon(); implant_base(ic, ORANGE)
    chip(ic, 8, 9, 8, 6, ORANGE)
    ic.outline()
    scope_reticle(ic, 16, 16, 5, ORANGE)
    return ic


def imp_neuralbuffer():
    ic = Icon(); implant_base(ic, PURPLE)
    for k in range(3):
        ic.rect(7 + k * 4, 7, 3, 10, lambda x, y: PURPLE[3] if x == 7 + k * 4 else PURPLE[1])
        ic.put(8 + k * 4, 18, BRASS[3])
    ic.outline()
    ic.glow(12, 12, 10, PURPLE[2], 50)
    return ic


def imp_reflex():
    ic = Icon(); implant_base(ic, IMPL)
    bolt(ic, [(14, 4), (9, 12), (14, 12), (9, 20)], SHOCK)
    ic.outline()
    for y, x0 in ((9, 2), (14, 3)):
        speed(ic, x0, x0 + 4, y, IMPL[3])
    return ic


# ------------------------------------------------- talents (tal_<id>): tree-coloured hex badge + glyph
def badge(ramp):
    ic = Icon()
    pts = [(12, 1), (22, 6.5), (22, 17.5), (12, 23), (2, 17.5), (2, 6.5)]
    ic.poly(pts, lambda x, y: hexc('141a2c') if (x + y) % 2 else hexc('10162a'))
    for a, b in zip(pts, pts[1:] + pts[:1]):
        ic.line(a[0], a[1], b[0], b[1], ramp[2])
    ic.line(12, 2, 21, 7, ramp[3])
    return ic


def t_shield(ramp):
    ic = badge(ramp)
    ic.poly([(7, 7), (17, 7), (17, 13), (12, 18), (7, 13)], lambda x, y: lit(STEEL, x, y, 7, 7, 17, 18))
    ic.line(12, 8, 12, 16, ramp[2])
    return ic


def t_fist(ramp):
    ic = badge(ramp)
    ic.rect(8, 8, 8, 8, lambda x, y: lit(STEEL, x, y, 8, 8, 16, 16))
    for k in (10, 12, 14):
        ic.line(10, k, 15, k, STEEL[1])
    ic.rect(6, 10, 2, 5, ramp[2])
    ic.put(17, 9, ramp[4]); ic.put(17, 13, ramp[4])
    return ic


def t_eye(ramp):
    ic = badge(ramp)
    ic.poly([(5, 12), (12, 8), (19, 12), (12, 16)], STEEL[3])
    ic.disc(12, 12, 2.4, ramp[2]); ic.put(12, 12, hexc('05060c'))
    ic.line(6, 18, 18, 6, ramp[4])  # the strike from the dark
    return ic


def t_heartplate(ramp):
    ic = badge(ramp)
    ic.rect(7, 7, 10, 10, lambda x, y: lit(STEEL, x, y, 7, 7, 17, 17))
    ic.rect(11, 9, 2, 6, ramp[2]); ic.rect(9, 11, 6, 2, ramp[2])
    return ic


def t_bolt(ramp):
    ic = badge(ramp)
    bolt(ic, [(14, 4), (9, 12), (14, 12), (9, 20)], ramp)
    return ic


def t_reticle(ramp):
    ic = badge(ramp)
    scope_reticle(ic, 12, 12, 7, ramp)
    return ic


def t_chevrons(ramp):
    ic = badge(ramp)
    for x0 in (6, 11):
        ic.line(x0, 7, x0 + 5, 12, ramp[3], 2); ic.line(x0 + 5, 12, x0, 17, ramp[3], 2)
    return ic


def t_steady(ramp):
    ic = badge(ramp)
    ic.ring(12, 12, 5, 5.8, ramp[2])
    ic.line(12, 5, 12, 9, STEEL[4]); ic.line(12, 15, 12, 19, STEEL[4])
    ic.line(5, 12, 9, 12, STEEL[4]); ic.line(15, 12, 19, 12, STEEL[4])
    ic.put(12, 12, hexc('ff3355'))
    ic.line(6, 20, 18, 20, ramp[3])  # held level
    return ic


def t_wall(ramp):
    ic = badge(ramp)
    for row, y in enumerate((8, 11, 14)):
        for x in range(6 + (row % 2) * 2, 18, 4):
            ic.rect(x, y, 3, 2, lit(GUNMETAL, x, y, 6, 8, 18, 16))
    ic.line(6, 17, 18, 17, ramp[2])
    return ic


def t_mag(ramp):
    ic = badge(ramp)
    ic.poly([(9, 5), (15, 5), (16, 19), (10, 19)], lambda x, y: lit(GUNMETAL, x, y, 9, 5, 16, 19))
    for y in (7, 9, 11):
        ic.rect(11, y, 3, 1, BRASS[3])
    ic.rect(14, 16, 4, 3, ramp[2])  # the extension
    return ic


def t_signal(ramp):
    ic = badge(ramp)
    ic.disc(8, 16, 1.6, ramp[4])
    for r, a in ((4, 255), (7, 200), (10, 140)):
        ic.ring(8, 16, r, r + 0.9, lambda x, y, aa, a=a: ramp[3][:3] + (a,), 270, 360)
    return ic


def t_buffer(ramp):
    ic = badge(ramp)
    for k, h in enumerate((5, 8, 11)):
        ic.rect(7 + k * 4, 18 - h, 3, h, lambda x, y: ramp[3] if y == 18 - h else ramp[1])
    return ic


def t_cycle(ramp):
    ic = badge(ramp)
    ic.ring(12, 12, 5, 6.2, ramp[3], 20, 160)
    ic.ring(12, 12, 5, 6.2, ramp[3], 200, 340)
    ic.poly([(17, 12), (20, 9), (20, 14)], ramp[4]); ic.poly([(7, 12), (4, 15), (4, 10)], ramp[4])
    return ic


def t_firewall(ramp):
    ic = badge(ramp)
    for x in (7, 11, 15):
        ic.rect(x, 14, 3, 2, GUNMETAL[3]); ic.rect(x - 2, 17, 3, 2, GUNMETAL[2])
    burst(ic, 12, 10, 4, FIRE, 5)
    return ic


def t_reach(ramp):
    ic = badge(ramp)
    ic.line(7, 19, 7, 9, STEEL[3]); ic.disc(7, 8, 1.4, ramp[4])
    ic.ring(7, 19, 10, 11, ramp[3], 280, 340)
    ic.put(17, 10, ramp[4])
    return ic


def imp_bulwark():
    """Kovas' Bulwark (boss drop, the Bastion): a crenellated steel tower-shield plate
    with the Wolfguard's cold white crest light, on the implant base."""
    ic = Icon(); implant_base(ic, IMPL)
    ic.poly([(6, 7), (18, 7), (18, 14), (12, 20), (6, 14)], lambda x, y: STEEL[3] if x < 12 else STEEL[2])
    for bx in (6, 10, 14):
        ic.rect(bx, 5, 3, 2, STEEL[3])
    ic.rect(11, 9, 2, 6, STEEL[1])
    ic.rect(9, 11, 6, 2, STEEL[1])
    ic.outline()
    ic.put(11, 9, STEEL[4]); ic.put(12, 9, hexc('e8f2ff'))
    ic.ring(12, 12, 8.3, 9, IMPL[2])
    ic.glow(12, 11, 5, STEEL[4], 50)
    return ic


IMPLANT_ART = {'subdermal': imp_subdermal, 'paineditor': imp_paineditor, 'servos': imp_servos,
               'smartlink': imp_smartlink, 'neuralbuffer': imp_neuralbuffer, 'reflex': imp_reflex,
               'bulwark': imp_bulwark}

TALENT_ART = {
    'hardened': (t_shield, PINK), 'heavyhands': (t_fist, PINK), 'ambusher': (t_eye, PINK),
    'adrenal': (t_heartplate, PINK), 'overclock': (t_bolt, PINK),
    'marksman': (t_reticle, ORANGE), 'reflexes': (t_chevrons, ORANGE), 'steady': (t_steady, ORANGE),
    'hardcover': (t_wall, ORANGE), 'extmag': (t_mag, ORANGE),
    'boost': (t_signal, PURPLE), 'buffer': (t_buffer, PURPLE), 'cycle': (t_cycle, PURPLE),
    'firewall': (t_firewall, PURPLE), 'longreach': (t_reach, PURPLE),
}


# ------------------------------------------------- bench / upgrade UI icons (art batch G)
def ui_build():
    ic = Icon()
    # a hammer crossed with a wrench over a cyan spark: BUILD tab and build buttons
    ic.line(5, 19, 16, 8, GUNMETAL[3], 2)
    ic.rect(13, 3, 8, 5, lambda x, y: lit(STEEL, x, y, 13, 3, 21, 8))
    ic.line(19, 19, 8, 8, STEEL[3], 2)
    ic.ring(7, 7, 2, 3.4, STEEL[4], 200, 70)
    ic.outline()
    ic.glow(12, 13, 7, CYAN[2], 60)
    return ic


def ui_upgrade():
    ic = Icon()
    # three stacked chevrons pointing up, brightest on top
    for k, ramp_i in ((0, 4), (5, 3), (10, 2)):
        ic.line(4, 11 + k, 12, 3 + k, CYAN[ramp_i], 2)
        ic.line(12, 3 + k, 20, 11 + k, CYAN[ramp_i], 2)
    ic.outline()
    ic.glow(12, 8, 9, CYAN[2], 50)
    return ic


def ui_repair():
    ic = Icon()
    # an open-end wrench with a green check spark
    ic.line(6, 19, 15, 10, STEEL[3], 3)
    ic.disc(17, 7, 4.5, lambda x, y, d: lit(STEEL, x, y, 12, 2, 22, 12))
    ic.rect(16, 2, 3, 6, (0, 0, 0, 0))
    ic.line(3, 9, 5, 11, TOXIC[3], 1); ic.line(5, 11, 9, 5, TOXIC[3], 1)
    ic.outline()
    return ic


def ui_medkit():
    ic = Icon()
    # a stim injector with a green plus: MEDKITS tab, make-a-medkit button
    ic.line(5, 19, 15, 9, STEEL[3], 3)
    ic.line(6, 18, 14, 10, TOXIC[2], 1)
    ic.line(15, 9, 19, 5, STEEL[4], 1)
    ic.rect(3, 18, 4, 2, GUNMETAL[3])
    ic.rect(15, 14, 7, 3, TOXIC[3]); ic.rect(17, 12, 3, 7, TOXIC[3])
    ic.outline()
    ic.glow(18, 15, 6, TOXIC[2], 60)
    return ic


def ui_implant():
    ic = Icon()
    # a chip with gold pins and a violet core: IMPLANTS tab, build implant
    for k in range(4):
        ic.rect(7 + k * 3, 3, 1, 3, BRASS[3]); ic.rect(7 + k * 3, 18, 1, 3, BRASS[3])
        ic.rect(3, 7 + k * 3, 3, 1, BRASS[3]); ic.rect(18, 7 + k * 3, 3, 1, BRASS[3])
    ic.rect(6, 6, 12, 12, lambda x, y: lit(GUNMETAL, x, y, 6, 6, 18, 18))
    ic.rect(9, 9, 6, 6, PURPLE[2]); ic.rect(10, 10, 2, 2, PURPLE[4])
    ic.outline()
    ic.glow(12, 12, 11, PURPLE[2], 50)
    return ic


def _chip_small(ic):
    ic.rect(4, 13, 10, 8, lambda x, y: lit(GUNMETAL, x, y, 4, 13, 14, 21))
    ic.rect(7, 15, 4, 4, PURPLE[2])
    for k in range(3):
        ic.rect(5 + k * 3, 21, 1, 2, BRASS[3])


def ui_install():
    ic = Icon()
    # a green arrow down into a chip slot
    _chip_small(ic)
    ic.line(17, 3, 17, 13, TOXIC[3], 2)
    ic.poly([(13, 10), (22, 10), (17.5, 16)], TOXIC[3])
    ic.outline()
    return ic


def ui_remove():
    ic = Icon()
    # a red arrow up out of a chip slot
    _chip_small(ic)
    ic.line(17, 8, 17, 18, FIRE[2], 2)
    ic.poly([(13, 9), (22, 9), (17.5, 3)], FIRE[2])
    ic.outline()
    return ic


def ui_done():
    ic = Icon()
    # a green check in a hex badge: path complete, max level, built
    hexp = [(12, 2), (21, 7), (21, 17), (12, 22), (3, 17), (3, 7)]
    ic.poly(hexp, lambda x, y: lit(GUNMETAL, x, y, 3, 2, 21, 22))
    ic.line(7, 12, 10, 16, TOXIC[3], 2); ic.line(10, 16, 17, 7, TOXIC[3], 2)
    ic.outline()
    return ic


def ui_lvl(on):
    def f():
        ic = Icon()
        # one upgrade step: a filled or hollow level chevron block
        ramp = CYAN if on else DULL
        ic.poly([(3, 20), (12, 6), (21, 20), (16, 20), (12, 13), (8, 20)], ramp[3 if on else 2])
        if on:
            ic.line(12, 7, 20, 19, ramp[4])
        ic.outline()
        if on:
            ic.glow(12, 14, 10, CYAN[2], 60)
        return ic
    return f


def ui_back():
    ic = Icon()
    ic.line(6, 12, 19, 12, STEEL[3], 2)
    ic.poly([(3, 12), (10, 5), (10, 19)], STEEL[4])
    ic.outline()
    return ic


UI_ART = {'build': ui_build, 'upgrade': ui_upgrade, 'repair': ui_repair, 'medkit': ui_medkit,
          'implant': ui_implant, 'install': ui_install, 'remove': ui_remove, 'done': ui_done,
          'lvl_on': ui_lvl(True), 'lvl_off': ui_lvl(False), 'back': ui_back}


# ------------------------------------------------- title menu icons (art batch H)
def ui_new():
    ic = Icon()
    # a fresh skeleton chip with a pink plus: NEW GAME
    ic.rect(4, 4, 16, 16, lambda x, y: lit(GUNMETAL, x, y, 4, 4, 20, 20))
    ic.rect(10, 6, 4, 12, PINK[3]); ic.rect(6, 10, 12, 4, PINK[3])
    ic.rect(10, 6, 4, 1, PINK[4]); ic.rect(6, 10, 1, 4, PINK[4])
    ic.outline()
    ic.glow(12, 12, 12, PINK[2], 60)
    return ic


def ui_load():
    ic = Icon()
    # a data shard with a cyan read light: LOAD GAME
    ic.poly([(5, 3), (16, 3), (20, 7), (20, 21), (5, 21)], lambda x, y: lit(STEEL, x, y, 5, 3, 20, 21))
    ic.rect(8, 4, 8, 6, GUNMETAL[1]); ic.rect(13, 5, 2, 4, STEEL[3])
    ic.rect(7, 13, 11, 6, CYAN[1]); ic.rect(8, 14, 9, 1, CYAN[3]); ic.rect(8, 16, 6, 1, CYAN[2])
    ic.outline()
    ic.glow(12, 16, 8, CYAN[2], 50)
    return ic


def ui_help():
    ic = Icon()
    # a terminal window with a yellow question mark: HOW TO PLAY
    ic.rect(3, 4, 18, 16, GUNMETAL[1]); ic.rect(3, 4, 18, 2, STEEL[2])
    q = SHOCK[3]
    ic.rect(9, 8, 6, 2, q); ic.rect(14, 9, 2, 4, q); ic.rect(11, 12, 4, 2, q); ic.rect(11, 13, 2, 2, q); ic.rect(11, 16, 2, 2, q)
    ic.outline()
    return ic


def ui_delete():
    ic = Icon()
    # a red cross over a shard: DELETE
    ic.poly([(6, 4), (15, 4), (18, 7), (18, 20), (6, 20)], lambda x, y: lit(GUNMETAL, x, y, 6, 4, 18, 20))
    ic.line(5, 6, 19, 20, FIRE[2], 2); ic.line(19, 6, 5, 20, FIRE[2], 2)
    ic.outline()
    return ic


UI_ART.update({'new': ui_new, 'load': ui_load, 'help': ui_help, 'delete': ui_delete})


# ------------------------------------------------- tower crests and run icons (art batch I)
def _shield(ic, ramp):
    pts = [(3, 2), (21, 2), (21, 13), (12, 22), (3, 13)]
    ic.poly(pts, lambda x, y: lit(ramp, x, y, 3, 2, 21, 22))
    ic.line(3, 2, 21, 2, ramp[4])


STEELC = [hexc(c) for c in ('1a2232', '34425e', '6a7ea4', 'b4c6e0', 'f0f8ff')]
ACID = [hexc(c) for c in ('2a3a00', '5a7a00', 'a8e000', 'c8ff00', 'f0ffb0')]
CRIMSON = [hexc(c) for c in ('4a0610', '8a0c1e', 'e8102a', 'ff6070', 'ffd0d6')]
TEAL = [hexc(c) for c in ('063a36', '0a7a70', '00f0e0', 'a0fff4', 'e8fffc')]
GOLD = [hexc(c) for c in ('4a3a08', '8a6e14', 'e0c040', 'fff0b8', 'fffbe8')]


def crest_bastion():
    ic = Icon()
    # Wolfguard: a steel shield with a white wolf head under a floodlight bar
    _shield(ic, STEELC)
    w = STEELC[4]
    ic.poly([(7, 7), (9, 5), (10, 8), (14, 8), (15, 5), (17, 7), (16, 12), (12, 17), (8, 12)], STEELC[1])
    ic.poly([(8, 8), (9, 6), (10, 9), (14, 9), (15, 6), (16, 8), (15, 12), (12, 16), (9, 12)], w)
    ic.put(10, 11, CYAN[2]); ic.put(14, 11, CYAN[2])
    ic.rect(11, 14, 3, 1, STEELC[1])
    ic.outline()
    ic.glow(12, 10, 12, STEELC[4], 40)
    return ic


def crest_stacks():
    ic = Icon()
    # the Stacks: rusty blocks piled crooked, acid signs
    _shield(ic, [hexc(c) for c in ('2a1606', '5a2e0c', 'a04a14', 'ff5a14', 'ffb080')])
    for i, (x, y, w) in enumerate([(7, 14, 10), (8, 10, 8), (6, 6, 9)]):
        ic.rect(x, y, w, 4, GUNMETAL[1]); ic.rect(x, y, w, 1, GUNMETAL[3])
        for k in range(x + 1, x + w - 1, 2):
            ic.put(k, y + 2, ACID[3] if (k + i) % 3 else ORANGE[3])
    ic.outline()
    ic.glow(12, 11, 11, ACID[3], 40)
    return ic


def crest_tvtower():
    ic = Icon()
    # the TV Tower: the mast with broadcast arcs, crimson and violet
    _shield(ic, [hexc(c) for c in ('140818', '2a1036', '4a1c5a', '9440ff', 'd8b8ff')])
    ic.line(12, 5, 12, 19, STEEL[3]); ic.rect(10, 11, 5, 3, STEEL[2]); ic.line(9, 19, 15, 19, STEEL[2])
    ic.put(12, 4, CRIMSON[3])
    for r in (3, 5):
        ic.ring(12, 6, r, r + 0.8, CRIMSON[2], 200, 340)
    ic.outline()
    ic.glow(12, 5, 8, CRIMSON[2], 70)
    return ic


def crest_pinelab():
    ic = Icon()
    # the Pine Lab: a pine tree with a teal helix through it
    _shield(ic, [hexc(c) for c in ('041a12', '0a3a24', '1f8a3a', '3ac060', 'a0ffc0')])
    ic.poly([(12, 4), (17, 11), (14, 11), (18, 16), (6, 16), (10, 11), (7, 11)], hexc('0c4a22'))
    ic.rect(11, 16, 3, 3, BRASS[1])
    for yy in range(5, 18):
        dx = round(math.sin(yy * 0.9) * 3)
        ic.put(12 + dx, yy, TEAL[3]); ic.put(12 - dx, yy, TEAL[2])
    ic.outline()
    ic.glow(12, 11, 10, TEAL[2], 50)
    return ic


def crest_spire():
    ic = Icon()
    # the Spire: a gold glass needle with a lit crown
    _shield(ic, [hexc(c) for c in ('121008', '2a2410', '4a4020', 'e0c040', 'fff0b8')])
    ic.poly([(12, 3), (15, 19), (9, 19)], lambda x, y: lit(ICE, x, y, 9, 3, 15, 19))
    for yy in range(8, 19, 3):
        ic.line(10 + (19 - yy) // 6, yy, 14 - (19 - yy) // 6, yy, GOLD[3])
    ic.put(12, 3, GOLD[4])
    ic.outline()
    ic.glow(12, 5, 9, GOLD[3], 70)
    return ic


def ui_stairs():
    ic = Icon()
    # stairs going up with a green arrow: GO UP / GO
    for k in range(4):
        ic.rect(3 + k * 4, 17 - k * 4, 18 - k * 4, 4, lambda x, y: lit(STEEL, x, y, 3, 5, 21, 21))
    ic.line(6, 9, 12, 3, TOXIC[3], 2); ic.poly([(9, 2), (14, 2), (14, 7)], TOXIC[3])
    ic.outline()
    return ic


def ui_retreat():
    ic = Icon()
    # a loot bag with an arrow down and away: RETREAT
    ic.disc(9, 15, 6, lambda x, y, d: lit(BRASS, x, y, 3, 9, 15, 21))
    ic.rect(7, 7, 4, 3, BRASS[2]); ic.line(6, 7, 12, 7, BRASS[4])
    ic.line(15, 4, 20, 13, CYAN[3], 2); ic.poly([(16, 14), (22, 14), (21, 8)], CYAN[3])
    ic.outline()
    return ic


def ui_skull():
    ic = Icon()
    # a cracked chrome skull: boss marker, flatlined
    ic.disc(12, 10, 7.5, lambda x, y, d: lit(STEEL, x, y, 4, 2, 20, 18))
    ic.rect(8, 15, 8, 5, STEEL[2])
    ic.rect(8, 9, 3, 3, CRIMSON[2]); ic.rect(13, 9, 3, 3, CRIMSON[2])
    ic.put(12, 13, OUTLINE)
    for k in range(9, 16, 2):
        ic.rect(k, 18, 1, 2, OUTLINE)
    ic.line(12, 3, 10, 7, OUTLINE)
    ic.outline()
    ic.glow(12, 10, 11, CRIMSON[2], 50)
    return ic


UI_ART.update({'stairs': ui_stairs, 'retreat': ui_retreat, 'skull': ui_skull})
CRESTS = {'bastion': crest_bastion, 'stacks': crest_stacks, 'tvtower': crest_tvtower, 'pinelab': crest_pinelab, 'spire': crest_spire}


ITEMS = {'eddies': mat_eddies, 'scrap': mat_scrap, 'circuits': mat_circuits, 'chips': mat_chips,
         'blueprints': mat_blueprints, 'medkits': mat_medkits}

# Skeletons and weapons as items (bench BUILD/UPGRADE, locker): item_<id>.
ITEM_ART = {'common': item_common, 'chrome': item_chrome, 'ballistic': item_ballistic, 'netrunner': item_netrunner,
            'fists': item_fists, 'blades': item_blades, 'shotgun': item_shotgun, 'machinegun': item_machinegun,
            'sniper': item_sniper, 'hacking': item_hacking}


# gear id -> skill name -> drawing function
SKILLS = {
    'common': {'Punch': punch, 'Pistol': pistol_shot, 'Simple Hack': simple_hack, 'Armor': armor},
    # skeleton skills are looked up by skeleton id (hud.js)
    'chrome': {'Plating': plating},
    'ballistic': {'Reflex Step': reflex_step},
    'netrunner': {'Ghost Signal': ghost_signal},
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
    for iid, fn in ITEM_ART.items():
        rel = f'items/item_{iid}.png'
        write_png(rel, fn().px)
        assets.append((f'item_{iid}', f'assets/{rel}'))
    for iid, fn in IMPLANT_ART.items():
        rel = f'items/imp_{iid}.png'
        write_png(rel, fn().px)
        assets.append((f'imp_{iid}', f'assets/{rel}'))
    for uid, fn in UI_ART.items():
        rel = f'items/ui_{uid}.png'
        write_png(rel, fn().px)
        assets.append((f'ui_{uid}', f'assets/{rel}'))
    for cid, fn in CRESTS.items():
        rel = f'items/crest_{cid}.png'
        write_png(rel, fn().px)
        assets.append((f'crest_{cid}', f'assets/{rel}'))
    for tid, (fn, ramp) in TALENT_ART.items():
        rel = f'items/tal_{tid}.png'
        ic = fn(ramp)
        ic.outline()
        write_png(rel, ic.px)
        assets.append((f'tal_{tid}', f'assets/{rel}'))
    out = ['// Skill icons written by tools/make_skill_icons.py (do not edit by hand: rerun the tool).',
           '// One 24x24 icon per gear and skeleton skill, loot material icons (mat_*), item art (item_*), implants (imp_*), talents (tal_*), UI icons (ui_*) and tower crests (crest_*).',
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
