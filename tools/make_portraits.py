"""Draws character portraits for comms calls (32x32 pixel art).

Lizdeika: the fixer who talks you through jobs. An old pagan priest turned
fixer: deep moss-green hood, long grey braided beard, an oak-leaf brass
circlet, one eye replaced by an amber lens, a thin comms mic at the cheek.
Lit from the left by a warm candle and on the right by the cyan glow of his
screen. Original design.

Writes assets/portraits/*.png (data/assets.js lists them).
Usage (developer only):  python tools/make_portraits.py
"""
import math

from make_placeholders import write_png

S = 32
CLEAR = (0, 0, 0, 0)
OUTLINE = (6, 8, 14, 255)


def hexc(h, a=255):
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def ramp(*hs):
    return [hexc(h) for h in hs]


HOOD = ramp('0e1610', '18261a', '243a26', '345236', '4a6c48')
SKIN = ramp('3a2420', '5e3a30', '865644', 'a87a62', 'c89c80')
BEARD = ramp('3c4048', '62666e', '8e9298', 'b8bcc0', 'e4e6e8')
BRASS = ramp('5a3a10', '9a6a1a', 'd8a030', 'f0d070', 'fff4c8')
AMBER = ramp('7a3a0c', 'ff9a2b', 'ffd070', 'fff4c8', 'ffffff')
CYAN = hexc('29f0ff')


class Pic:
    def __init__(self):
        self.px = [[CLEAR] * S for _ in range(S)]

    def put(self, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < S and 0 <= y < S and c:
            if c[3] < 255 and self.px[y][x][3]:
                o, t = self.px[y][x], c[3] / 255
                self.px[y][x] = tuple(int(o[i] + (c[i] - o[i]) * t) for i in range(3)) + (255,)
            else:
                self.px[y][x] = c

    def get(self, x, y):
        return self.px[y][x] if 0 <= x < S and 0 <= y < S else CLEAR

    def outline(self):
        src = [row[:] for row in self.px]
        for y in range(S):
            for x in range(S):
                if src[y][x][3]:
                    continue
                if any(0 <= x + dx < S and 0 <= y + dy < S and src[y + dy][x + dx][3] and src[y + dy][x + dx] != OUTLINE
                       for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    self.px[y][x] = OUTLINE


def shade(r, v):
    """Pick from a ramp with v in 0..1."""
    return r[max(0, min(len(r) - 1, int(v * len(r))))]


def lizdeika():
    p = Pic()
    cx = 15.5
    # Hood and cloak: a tall rounded cowl that widens into shoulders.
    for y in range(2, S):
        if y < 18:
            half = 8.5 + (y - 2) * 0.18 - max(0, 6 - y) ** 2 * 0.25
        else:
            half = 11.5 + (y - 18) * 0.45
        for x in range(S):
            d = (x + 0.5 - cx) / half
            if abs(d) <= 1:
                # light from the left (candle), folds as soft vertical bands
                v = 0.55 - d * 0.35 + 0.08 * math.sin(x * 1.3 + y * 0.2) - (y - 2) * 0.006
                p.put(x, y, shade(HOOD, v))
    # Face opening (dark inside the hood).
    for y in range(6, 22):
        half = 5.6 - max(0, 9 - y) * 0.55 - max(0, y - 18) * 0.6
        for x in range(S):
            if abs(x + 0.5 - cx) <= half:
                p.put(x, y, HOOD[0])
    # Face: weathered skin, lit from the left.
    for y in range(8, 20):
        half = 4.3 - max(0, 9.5 - y) * 0.7 - max(0, y - 16) * 0.5
        for x in range(S):
            dx = x + 0.5 - cx
            if abs(dx) <= half:
                v = 0.62 - dx * 0.09 - (y - 8) * 0.01
                p.put(x, y, shade(SKIN, v))
    # Brow ridge shadow, heavy grey brows, wrinkles.
    for x in range(12, 20):
        p.put(x, 12, SKIN[1])
    for x in (12, 13, 14):
        p.put(x, 11, BEARD[3] if x != 12 else BEARD[2])
    for x in (17, 18, 19):
        p.put(x, 11, BEARD[2])
    p.put(13, 9, SKIN[2]); p.put(14, 9, SKIN[2]); p.put(17, 9, SKIN[2])
    # Left eye: a tired dark slit.
    p.put(13, 13, OUTLINE); p.put(14, 13, BEARD[1]); p.put(13, 14, SKIN[1])
    # Right eye: amber lens in a dark brass ring.
    for dx, dy in ((0, -1), (1, -1), (-1, 0), (2, 0), (-1, 1), (2, 1), (0, 2), (1, 2)):
        p.put(17 + dx, 13 + dy, BRASS[0])
    p.put(17, 13, AMBER[2]); p.put(18, 13, AMBER[1]); p.put(17, 14, AMBER[1]); p.put(18, 14, AMBER[0])
    p.put(17, 13, AMBER[4])
    # Nose: long, lit edge on the left.
    for y in (13, 14, 15):
        p.put(15, y, SKIN[3]); p.put(16, y, SKIN[1])
    p.put(15, 16, SKIN[2]); p.put(16, 16, SKIN[0])
    # Cheek scar on the lit side.
    p.put(12, 15, SKIN[1]); p.put(12, 16, SKIN[1])
    # Beard: long, grey, two braids tied with brass rings.
    for y in range(16, S):
        if y < 26:
            half = 4.6 + (y - 16) * 0.12 - (0.8 if y == 16 else 0)
        else:
            half = 5.8 - (y - 26) * 0.9
        for x in range(S):
            dx = x + 0.5 - cx
            if abs(dx) <= half:
                streak = 0.12 * math.sin(x * 2.1 + y * 0.6)
                p.put(x, y, shade(BEARD, 0.62 - dx * 0.08 + streak))
    # Mouth line under the moustache.
    for x in (14, 15, 16, 17):
        p.put(x, 18, BEARD[0])
    p.put(13, 17, BEARD[4]); p.put(14, 17, BEARD[3]); p.put(17, 17, BEARD[2]); p.put(18, 17, BEARD[2])
    for bx in (13, 18):
        for y in range(26, S):
            p.put(bx, y, BEARD[2] if bx == 13 else BEARD[1])
            if y % 2:
                p.put(bx, y, BEARD[3] if bx == 13 else BEARD[2])
        p.put(bx, 25, BRASS[2]); p.put(bx, 24, BRASS[3] if bx == 13 else BRASS[1])
    # Oak-leaf circlet across the brow, under the hood rim.
    for x in range(11, 21):
        p.put(x, 8, BRASS[2] if (x % 3) else BRASS[3])
    for x in (12, 15, 18):
        p.put(x, 7, BRASS[1]); p.put(x + 1, 7, BRASS[2])
    p.put(15, 7, BRASS[3]); p.put(16, 7, BRASS[4])  # centre leaf catches the light
    # Sun-wheel clasp on the cloak (old Baltic sun sign, brass).
    ox, oy = 7, 26
    for a in range(8):
        ang = a * math.pi / 4
        p.put(ox + round(math.cos(ang) * 2), oy + round(math.sin(ang) * 2), BRASS[2])
    p.put(ox, oy, BRASS[4])
    # Comms mic: a thin line from under the hood to the corner of the mouth.
    for i, (x, y) in enumerate(((21, 13), (21, 14), (21, 15), (20, 16), (20, 17), (19, 18))):
        p.put(x, y, (40, 50, 64, 255) if i < 5 else CYAN)
    p.outline()
    # Cyan screen light on the right rim (after the outline so it stays soft).
    for y in range(S):
        for x in range(S - 1, -1, -1):
            c = p.get(x, y)
            if c[3] and c != OUTLINE:
                p.put(x, y, (41, 240, 255, 80))
                break
    return p


def main():
    write_png('portraits/lizdeika.png', lizdeika().px)
    print('portraits written')


if __name__ == '__main__':
    main()
