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


# ---- Wolfguard (art batch J): hostile callers, cold steel lit by white floodlight from the right
STEEL = ramp('1a1f2a', '2e3644', '4a5466', '76829a', 'b4c0d4')
STEEL_D = ramp('0e1118', '1a1f2a', '2a3240', '3e4858', '5a6678')
SKIN_C = ramp('2e2226', '4e3a3a', '7a5a54', '9e7c70', 'c0a090')
RED = ramp('5a0c18', '8f1426', 'ff3355', 'ff8a9c', 'ffe0e6')
GOLD = ramp('5a3a10', '9a6a1a', 'ffb02b', 'ffd070', 'fff4c8')
WHITE = hexc('e8f2ff')


def floodlight(p):
    """Cold white rim light on the right edge (the hostile line's floodlights)."""
    for y in range(S):
        for x in range(S - 1, -1, -1):
            c = p.get(x, y)
            if c[3] and c != OUTLINE:
                p.put(x, y, (232, 242, 255, 110))
                break


def rauda():
    """Drill Sgt. Rauda: officer cap with a red band and a gold badge, cropped hair,
    a hard jaw with a scar through the lip, one red ocular, steel gorget and a gold
    rank bar on the collar. Reads as the one giving orders."""
    p = Pic()
    cx = 15.5
    # Shoulders and gorget: a steel collar plate.
    for y in range(21, S):
        half = 9 + (y - 21) * 0.9
        for x in range(S):
            d = (x + 0.5 - cx) / half
            if abs(d) <= 1:
                v = 0.45 + d * 0.3 - (y - 21) * 0.01 + (0.15 if y in (23, 27) else 0)
                p.put(x, y, shade(STEEL, v))
    # Red sash across the chest (left shoulder to right hip).
    for y in range(24, S):
        x0 = 8 + (y - 24)
        for x in (x0, x0 + 1):
            p.put(x, y, RED[2] if x == x0 else RED[1])
    # Gold rank bars on the right collar.
    for x in (20, 21, 22):
        p.put(x, 24, GOLD[2]); p.put(x, 26, GOLD[3] if x == 21 else GOLD[2])
    # Neck.
    for y in range(18, 22):
        for x in range(13, 19):
            p.put(x, y, shade(SKIN_C, 0.35 + (x - 13) * 0.08))
    # Face: narrow, hard jaw, lit from the right.
    for y in range(9, 21):
        half = 5.0 - max(0, y - 16) * 0.75
        for x in range(S):
            dx = x + 0.5 - cx
            if abs(dx) <= half:
                p.put(x, y, shade(SKIN_C, 0.5 + dx * 0.08 - (y - 9) * 0.008))
    # Cropped hair at the temples, under the cap.
    for y in (9, 10, 11):
        p.put(10, y, STEEL_D[2]); p.put(11, y, STEEL_D[1]); p.put(20, y, STEEL_D[2]); p.put(21, y, STEEL_D[3])
    # Cap: crown, red band, peak shading the eyes.
    for y in range(2, 8):
        half = 6.5 + (y - 2) * 0.55
        for x in range(S):
            d = (x + 0.5 - cx) / half
            if abs(d) <= 1:
                p.put(x, y, shade(STEEL_D, 0.5 + d * 0.3 + (y - 2) * 0.04))
    for x in range(9, 23):
        p.put(x, 7, RED[2] if x % 4 else RED[3])
        p.put(x, 8, RED[1])
    for x in range(8, 24):
        p.put(x, 9, STEEL_D[0])
    for x in range(10, 22):
        p.put(x, 10, STEEL_D[1])
    # Gold wolf badge at the front of the cap.
    p.put(15, 4, GOLD[2]); p.put(16, 4, GOLD[2]); p.put(14, 3, GOLD[3]); p.put(17, 3, GOLD[3])
    p.put(15, 5, GOLD[4]); p.put(16, 5, GOLD[1]); p.put(15, 6, GOLD[2])
    # Eyes in the peak's shadow: left a narrow dark slit, right a red ocular.
    p.put(12, 12, OUTLINE); p.put(13, 12, SKIN_C[0])
    p.put(18, 12, RED[2]); p.put(19, 12, RED[1]); p.put(18, 11, RED[4]); p.put(17, 12, STEEL_D[0])
    for y in (11, 12, 13):
        p.put(20, y, STEEL[1])
    # Brow set hard.
    for x in (11, 12, 13, 14):
        p.put(x, 11, SKIN_C[0])
    # Nose and a tight mouth with a scar through the lip.
    p.put(15, 13, SKIN_C[2]); p.put(15, 14, SKIN_C[1]); p.put(16, 14, SKIN_C[3]); p.put(15, 15, SKIN_C[0])
    for x in (13, 14, 15, 16, 17):
        p.put(x, 17, SKIN_C[0])
    p.put(14, 16, SKIN_C[4]); p.put(14, 17, SKIN_C[4]); p.put(14, 18, SKIN_C[3])
    # Comms bead at the jaw (red: hostile line).
    p.put(21, 15, STEEL[2]); p.put(21, 16, RED[2])
    p.outline()
    floodlight(p)
    return p


def kovas():
    """Warden Kovas: a crested steel helm with a cold white visor slit, the jaw
    showing below it (grey stubble), a heavy gorget and the castle crest with a
    wolf's head on the chest plate."""
    p = Pic()
    cx = 15.5
    # Massive shoulder plates and the chest plate.
    for y in range(19, S):
        half = 11 + (y - 19) * 0.7
        for x in range(S):
            d = (x + 0.5 - cx) / half
            if abs(d) <= 1:
                band = 0.12 if (y - 19) % 5 == 0 else 0
                p.put(x, y, shade(STEEL, 0.42 + d * 0.32 + band))
    # Pauldron seams.
    for y in range(20, S):
        p.put(8 - (y - 20) // 3, y, STEEL_D[1]); p.put(23 + (y - 20) // 3, y, STEEL_D[1])
    # Castle crest on the chest: three towers and a gate.
    for x in range(11, 21):
        for y in range(25, 30):
            p.put(x, y, STEEL_D[2])
    for tx in (11, 15, 19):
        for y in (23, 24):
            p.put(tx, y, STEEL_D[2]); p.put(tx + 1, y, STEEL_D[2])
    for x in range(11, 21):
        p.put(x, 25, WHITE if x % 2 else STEEL[3])
    p.put(15, 28, OUTLINE); p.put(16, 28, OUTLINE); p.put(15, 27, OUTLINE); p.put(16, 27, OUTLINE)
    p.put(15, 26, STEEL_D[0]); p.put(16, 26, STEEL_D[0])
    # Jaw and stubble below the helm.
    for y in range(13, 20):
        half = 5.2 - max(0, y - 16) * 0.9
        for x in range(S):
            dx = x + 0.5 - cx
            if abs(dx) <= half:
                v = 0.45 + dx * 0.07
                c = shade(SKIN_C, v)
                if y >= 15 and (x + y) % 2 == 0:
                    c = shade(STEEL_D, 0.6 + dx * 0.05)  # grey stubble
                p.put(x, y, c)
    for x in (14, 15, 16, 17):
        p.put(x, 17, SKIN_C[0])  # set mouth
    # Gorget ring.
    for x in range(10, 22):
        p.put(x, 19, STEEL[3] if x > 15 else STEEL[2])
        p.put(x, 20, STEEL_D[1])
    # Helm: a broad dome with a cheek guard each side.
    for y in range(2, 14):
        half = 7.5 + min(y - 2, 4) * 0.35
        for x in range(S):
            dx = x + 0.5 - cx
            d = dx / half
            if abs(d) <= 1 and not (y >= 12 and abs(dx) < 4.5):
                p.put(x, y, shade(STEEL, 0.4 + d * 0.32 - (y - 2) * 0.012))
    # Crest ridge down the middle (a wolf's mane in steel).
    for y in range(0, 8):
        p.put(15, y, STEEL[4] if y < 3 else STEEL[3]); p.put(16, y, STEEL[2])
    p.put(14, 1, STEEL[2]); p.put(17, 1, STEEL[1])
    # Visor slit: cold white with a bright core.
    for x in range(10, 22):
        p.put(x, 9, STEEL_D[0])
        p.put(x, 10, WHITE if 11 <= x <= 20 else STEEL_D[0])
        p.put(x, 11, STEEL_D[0])
    p.put(12, 10, (255, 255, 255, 255)); p.put(19, 10, (255, 255, 255, 255))
    # Breathing grille on the cheek guards.
    for y in (12, 13):
        p.put(10, y, STEEL_D[1]); p.put(21, y, STEEL_D[2])
    p.outline()
    floodlight(p)
    return p


# ---- the Ferrets (art batch K): lit from below by an amber sodium stairwell lamp
FUR_P = ramp('1c0f08', '3a2010', '5e3820', '84552e', 'b07a48')
CREAM = ramp('6a5a40', '9a8664', 'c8b48c', 'e8d4a8', 'fff4dc')
HAIR = ramp('060506', '100d0e', '1c1618', '2a2224', '3c3234')
SUIT = ramp('0c0a10', '1c1824', '2e2638', '443a52', '5e5070')
CHROME_P = ramp('161a26', '3a4256', '6c7890', 'a6b4ca', 'e8f0ff')
SKIN_D = ramp('2e1a12', '5a3626', '8a5a42', 'b47e60', 'd8a888')
MASK_C = hexc('120c0e')


def sodium(p):
    """Amber stairwell light on the lower-left rim."""
    for y in range(S):
        for x in range(S):
            c = p.get(x, y)
            if c[3] and c != OUTLINE and (x == 0 or not p.get(x - 1, y)[3] or p.get(x - 1, y) == OUTLINE):
                if y > 10:
                    p.put(x, y, (255, 184, 77, 110))
                break


def kiaune():
    """Kiaunė, the Marten: a lean pale face, the marten's dark mask band over red
    eyes, black hair swept over one side, a thick marten-fur collar with a cream
    throat, a knife hilt at the shoulder."""
    p = Pic()
    cx = 15.5
    # shoulders: dark fitted suit
    for y in range(22, S):
        half = 8 + (y - 22) * 0.9
        for x in range(S):
            d = (x + 0.5 - cx) / half
            if abs(d) <= 1:
                p.put(x, y, shade(SUIT, 0.45 - d * 0.25 - (y - 22) * 0.01))
    # knife hilt over the right shoulder
    for i in range(6):
        p.put(23 + i // 2, 21 - i, CHROME_P[3] if i > 2 else HAIR[3])
    p.put(26, 17, CHROME_P[4])
    # face: narrow and pale
    for y in range(7, 21):
        half = 4.6 - max(0, y - 15) * 0.7 - max(0, 8.5 - y) * 0.8
        for x in range(S):
            dx = x + 0.5 - cx
            if abs(dx) <= half:
                p.put(x, y, shade(SKIN_C, 0.62 - dx * 0.07 - (y - 7) * 0.008))
    # fur collar: a thick ruff with a cream throat
    for y in range(17, 25):
        half = 7.5 + math.sin((y - 17) / 7 * math.pi) * 2.5
        for x in range(S):
            dx = x + 0.5 - cx
            if abs(dx) <= half and not (y < 20 and abs(dx) < 3.2):
                v = 0.5 - dx * 0.05 + 0.18 * math.sin(x * 1.7 + y * 0.9)
                p.put(x, y, shade(FUR_P, v))
    for (x, y) in ((14, 20), (15, 20), (16, 20), (17, 20), (15, 21), (16, 21), (14, 19), (17, 19)):
        p.put(x, y, CREAM[3] if x < 16 else CREAM[2])
    # hair: dark cap, long fringe swept down over the left side
    for y in range(3, 11):
        half = 5.8 - max(0, 5 - y) * 0.8
        for x in range(S):
            if abs(x + 0.5 - cx) <= half:
                p.put(x, y, shade(HAIR, 0.5 + (x - cx) * 0.03))
    for y in range(8, 16):
        for x in range(10, 13 - (y - 8) // 4):
            p.put(x, y, HAIR[2] if x == 10 else HAIR[1])
    # tail of hair falling behind the right shoulder
    for y in range(9, 22):
        p.put(21, y, HAIR[2]); p.put(22, y, HAIR[1])
    # the mask band and red eyes
    for x in range(10, 21):
        p.put(x, 12, MASK_C)
        p.put(x, 13, MASK_C if 11 <= x <= 20 else p.get(x, 13))
    p.put(13, 12, RED[2]); p.put(14, 12, RED[1]); p.put(18, 12, RED[2]); p.put(19, 12, RED[3])
    # nose, a thin mouth, a pale scar
    p.put(16, 15, SKIN_C[2]); p.put(16, 16, SKIN_C[1])
    for x in (15, 16, 17):
        p.put(x, 18, SKIN_C[1])
    p.put(19, 15, SKIN_C[4]); p.put(19, 16, SKIN_C[4])
    p.outline()
    sodium(p)
    floodlight_red(p)
    return p


def floodlight_red(p):
    """A faint red rim on the right: the hostile line."""
    for y in range(S):
        for x in range(S - 1, -1, -1):
            c = p.get(x, y)
            if c[3] and c != OUTLINE:
                p.put(x, y, (255, 51, 85, 70))
                break


def seskas():
    """Šeškas, the Ferret: a broad head with hair slicked back and a grey streak,
    the ferret's mask tattooed across red eyes, gold teeth, a fur mantle and the
    tops of two oversized chrome arms."""
    p = Pic()
    cx = 15.5
    # chrome shoulders, huge, filling the bottom corners
    for y in range(20, S):
        for x in range(S):
            for sx in (4.0, 27.0):
                d = math.hypot((x + 0.5 - sx) / 7.5, (y + 0.5 - 29) / 9.0)
                if d <= 1:
                    v = 0.7 - (x + 0.5 - sx) * 0.05 * (1 if sx < 16 else -1) - (y - 20) * 0.02
                    p.put(x, y, shade(CHROME_P, v))
    for y in (24, 27, 30):
        for x in list(range(0, 8)) + list(range(24, 32)):
            if p.get(x, y)[3]:
                p.put(x, y, CHROME_P[1])
    p.put(5, 25, RED[2]); p.put(26, 25, RED[2]); p.put(5, 28, RED[1]); p.put(26, 28, RED[1])
    # fur mantle across the neck
    for y in range(19, 27):
        half = 8.0 + (y - 19) * 0.3
        for x in range(S):
            dx = x + 0.5 - cx
            if abs(dx) <= half and not (y < 22 and abs(dx) < 3.6):
                p.put(x, y, shade(FUR_P, 0.5 - dx * 0.03 + 0.2 * math.sin(x * 1.9 + y * 1.1)))
    # gold chain in the gap
    for x, y in ((13, 23), (14, 24), (15, 25), (16, 25), (17, 24), (18, 23)):
        p.put(x, y, GOLD[3] if x < 16 else GOLD[2])
    # neck and a broad face
    for y in range(6, 22):
        half = 5.8 - max(0, y - 16) * 0.55 - max(0, 8 - y) * 0.9
        for x in range(S):
            dx = x + 0.5 - cx
            if abs(dx) <= half:
                p.put(x, y, shade(SKIN_D, 0.5 - dx * 0.06 - (y - 6) * 0.006))
    # slicked-back hair with a grey streak
    for y in range(3, 9):
        half = 6.2 - max(0, 5 - y) * 0.9
        for x in range(S):
            if abs(x + 0.5 - cx) <= half:
                p.put(x, y, shade(HAIR, 0.45 + 0.15 * math.sin(x * 0.9)))
    for y in range(3, 8):
        p.put(17, y, (138, 142, 152, 255)); p.put(18, y + 1, (100, 104, 114, 255))
    # the tattooed mask: a dark band dipping to points under each eye
    for x in range(9, 23):
        p.put(x, 11, MASK_C); p.put(x, 12, MASK_C)
    for x in (11, 12, 19, 20):
        p.put(x, 13, MASK_C)
    p.put(12, 11, RED[2]); p.put(13, 11, RED[3]); p.put(18, 11, RED[2]); p.put(19, 11, RED[1])
    # heavy brow, broken nose, a grin of gold teeth
    for x in range(10, 22):
        p.put(x, 10, SKIN_D[1])
    p.put(15, 14, SKIN_D[3]); p.put(16, 14, SKIN_D[1]); p.put(15, 15, SKIN_D[2]); p.put(16, 16, SKIN_D[0])
    for x in range(12, 20):
        p.put(x, 18, SKIN_D[0])
    for x in (14, 15, 17):
        p.put(x, 18, GOLD[2])
    p.put(16, 18, GOLD[3])
    p.outline()
    sodium(p)
    floodlight_red(p)
    return p


def main():
    write_png('portraits/lizdeika.png', lizdeika().px)
    write_png('portraits/rauda.png', rauda().px)
    write_png('portraits/kovas.png', kovas().px)
    write_png('portraits/kiaune.png', kiaune().px)
    write_png('portraits/seskas.png', seskas().px)
    print('portraits written')


if __name__ == '__main__':
    main()
