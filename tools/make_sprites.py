#!/usr/bin/env python3
"""Draws the 32x32 character sprites (48x48 for the Juggernaut).

Why procedural: every figure is built from the same body parts (legs, torso,
arms, head) plus gear on top, so the hero can wear a different weapon per
play style without hand-drawing six full sprites. Shading is simple: lit from
the upper left, darker on the right, then a dark outline is added around the
whole figure so it reads on the busy neon floor.

All figures face screen-right; the game mirrors them when they face left.
Real art can later replace assets/units/*.png with the same names.

Usage (developer only):  python tools/make_sprites.py [preview.png]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_placeholders import write_png  # noqa: E402

OUTLINE = '0b0d17'


def hexrgba(c):
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), 255)


class Spr:
    def __init__(self, w=32, h=32):
        self.w, self.h = w, h
        self.px = [[None] * w for _ in range(h)]

    def set(self, x, y, c):
        if c and 0 <= x < self.w and 0 <= y < self.h:
            self.px[y][x] = c

    def rect(self, x, y, w, h, c):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.set(xx, yy, c)

    def box(self, x, y, w, h, base, hi=None, sh=None, top=None):
        """Filled block, light on its left edge, dark on its right edge."""
        self.rect(x, y, w, h, base)
        if hi:
            self.rect(x, y, 1, h, hi)
        if sh and w > 1:
            self.rect(x + w - 1, y, 1, h, sh)
        if top:
            self.rect(x, y, w, 1, top)

    def line(self, x0, y0, x1, y1, c):
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
        err = dx + dy
        while True:
            self.set(x0, y0, c)
            if x0 == x1 and y0 == y1:
                return
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x0 += sx
            if e2 <= dx:
                err += dx
                y0 += sy

    def outline(self, c=OUTLINE):
        add = []
        for y in range(self.h):
            for x in range(self.w):
                if self.px[y][x]:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < self.w and 0 <= yy < self.h and self.px[yy][xx] and self.px[yy][xx] != c:
                        add.append((x, y))
                        break
        for x, y in add:
            self.px[y][x] = c

    def glow(self, x, y, c):
        """A light that sits on top of the outline (drawn after it)."""
        self.set(x, y, c)

    def pixels(self):
        return [[hexrgba(c) if c else (0, 0, 0, 0) for c in row] for row in self.px]


# ------------------------------------------------------------------ palettes
SKIN = ('d9a07c', 'b07656', '7d4e38')       # light, base, shadow
SKIN_PALE = ('e8c3a8', 'c49a80', '8c6a58')
CHROME = ('e6f1ff', 'a9b8d4', '5c6b8a')
DARK_CHROME = ('8fa3c7', '4a5f8a', '2c3a5c')


def tone(t):
    return {'hi': t[0], 'base': t[1], 'sh': t[2]}


# ------------------------------------------------------------------ body parts
# Coordinates for a 32x32 figure facing right. Feet on row 30, head top ~row 4.
def legs(s, pants, boots, wide=0, stance=1):
    hi, base, sh = pants
    # back leg (darker), front leg
    s.box(13 - wide - stance, 21, 3, 8, sh, sh, sh)
    s.box(16 + stance, 21, 3, 8, base, hi, sh)
    # knees
    s.set(17 + stance, 24, hi)
    # boots: toes point right
    s.box(12 - wide - stance, 28, 4, 2, boots[2], boots[1], boots[2])
    s.box(16 + stance, 28, 5, 2, boots[1], boots[0], boots[2], top=boots[0])
    # hips / belt
    s.box(13 - wide, 20, 6 + 2 * wide, 2, base, hi, sh)


def torso(s, jacket, wide=0, top_y=12):
    hi, base, sh = jacket
    x = 12 - wide
    w = 8 + 2 * wide
    s.box(x, top_y, w, 9 - (top_y - 12), base, hi, sh)
    # chest plane catches more light; side in shadow
    s.rect(x + 1, top_y + 1, w // 2 - 1, 3, hi)
    s.rect(x + w - 2, top_y, 1, 8, sh)
    return x, w


def belt(s, col, buckle, wide=0):
    s.rect(13 - wide, 20, 6 + 2 * wide, 1, col)
    s.set(16, 20, buckle)


def head(s, skin, hair, style='short', y=4, x=13, face=None):
    """7x7 head, face on the right. `style` adds hair/helmet shapes."""
    hi, base, sh = skin
    s.box(x, y + 1, 7, 6, base, hi, sh)
    s.rect(x + 1, y, 5, 1, base)
    # jaw and neck
    s.rect(x + 2, y + 7, 4, 1, sh)
    s.rect(x + 3, y + 8, 2, 1, sh)
    # eye + nose on the facing side
    s.set(x + 5, y + 3, OUTLINE)
    s.set(x + 6, y + 4, hi)
    s.set(x + 5, y + 5, sh)  # mouth line
    if style == 'short':
        s.rect(x, y - 1, 6, 2, hair)
        s.rect(x - 1, y, 3, 4, hair)
        s.set(x + 6, y, hair)
    elif style == 'mohawk':
        s.rect(x + 1, y - 3, 3, 4, hair)
        s.rect(x + 2, y - 4, 2, 1, hair)
        s.rect(x - 1, y + 1, 2, 2, sh)
    elif style == 'hood':
        s.rect(x - 1, y - 1, 8, 2, hair)
        s.rect(x - 1, y, 3, 8, hair)
        s.rect(x + 6, y, 1, 3, hair)
    elif style == 'bald':
        s.rect(x, y, 2, 3, hi)
    if face:
        face(s, x, y)


def visor(col, glow=None):
    def f(s, x, y):
        s.rect(x + 3, y + 3, 4, 1, col)
        if glow:
            s.set(x + 6, y + 3, glow)
    return f


def cyber_eye(col):
    def f(s, x, y):
        s.set(x + 5, y + 3, col)
        s.set(x + 4, y + 2, '5c6b8a')
        s.set(x + 6, y + 2, '5c6b8a')
    return f


def helmet(s, shell, slit, y=4, x=13):
    hi, base, sh = shell
    s.box(x - 1, y - 1, 8, 8, base, hi, sh, top=hi)
    s.rect(x - 1, y + 6, 8, 1, sh)
    s.rect(x + 2, y + 3, 5, 1, OUTLINE)
    s.rect(x + 3, y + 3, 4, 1, slit)
    s.rect(x + 3, y + 7, 3, 2, sh)  # neck guard


def arm_down(s, x, y, sleeve, hand, length=7, back=False):
    hi, base, sh = sleeve
    if back:
        s.box(x, y, 2, length, sh, sh, sh)
    else:
        s.box(x, y, 3, length, base, hi, sh)
    s.rect(x, y + length, 2, 2, hand[2] if back else hand[1])


def arm_forward(s, sx, sy, hx, hy, sleeve, hand, back=False):
    """Upper arm down from the shoulder, forearm out to the hand at (hx, hy)."""
    hi, base, sh = sleeve
    c = sh if back else base
    s.box(sx, sy, 2, 4, c, sh if back else hi, sh)
    s.line(sx + 1, sy + 4, hx - 1, hy, c)
    s.line(sx, sy + 4, hx - 1, hy + 1, sh)
    s.rect(hx, hy, 2, 2, hand[2] if back else hand[1])


def shoulder_pad(s, x, y, col, w=4):
    hi, base, sh = col
    s.box(x, y, w, 3, base, hi, sh, top=hi)


# ------------------------------------------------------------------ hero
HERO_JACKET = ('4a5f8a', '2c3a5c', '1b2238')
HERO_PANTS = ('3a4a6a', '232c44', '161b2c')
HERO_BOOTS = ('4a5f8a', '1b2238', '0f1220')
HERO_HAIR = '161824'
CYAN = '29f0ff'
CYAN_D = '127a8f'


def hero_fists(s):
    """Gorilla arms: huge chrome forearms with orange servo joints."""
    legs(s, HERO_PANTS, HERO_BOOTS, stance=1)
    # back arm: big fist raised in guard behind
    s.box(9, 12, 3, 4, DARK_CHROME[1], DARK_CHROME[0], DARK_CHROME[2])
    s.box(7, 15, 5, 5, DARK_CHROME[1], DARK_CHROME[0], DARK_CHROME[2])
    s.rect(7, 19, 5, 1, DARK_CHROME[2])
    torso(s, HERO_JACKET)
    s.rect(15, 13, 1, 6, CYAN_D)
    s.set(15, 14, CYAN)
    belt(s, '0f1220', CHROME[0])
    head(s, SKIN, HERO_HAIR, 'short', face=cyber_eye(CYAN))
    # front arm: pistons from shoulder to a fist bigger than the head
    s.box(18, 11, 5, 4, CHROME[1], CHROME[0], CHROME[2], top=CHROME[0])
    s.rect(20, 15, 2, 2, '5c6b8a')
    s.set(20, 15, 'ff9a2b')  # servo light
    s.box(19, 17, 7, 6, CHROME[1], CHROME[0], CHROME[2], top=CHROME[0])
    s.rect(25, 18, 1, 4, CHROME[2])
    # knuckle plates
    for k in range(4):
        s.set(25, 18 + k, 'ff9a2b' if k % 2 == 0 else CHROME[2])
    s.rect(20, 22, 5, 1, CHROME[2])
    s.set(21, 19, 'ffe14d')


def hero_blades(s):
    """Arm blades folding out of the forearms, magenta edge glow."""
    legs(s, HERO_PANTS, HERO_BOOTS, stance=2)
    # back arm with blade sweeping down-back
    arm_forward(s, 11, 13, 8, 20, HERO_JACKET, SKIN, back=True)
    s.line(8, 21, 3, 27, '8fa3c7')
    s.line(7, 21, 2, 26, 'ff2bd6')
    hero_torso_head(s)
    # front arm raised forward, blade pointing up-forward
    arm_forward(s, 19, 12, 23, 15, HERO_JACKET, SKIN)
    s.rect(21, 16, 3, 2, '5c6b8a')  # blade housing
    s.line(24, 15, 30, 6, 'e6f1ff')
    s.line(25, 15, 31, 7, '8fa3c7')
    s.line(23, 14, 29, 5, 'ff2bd6')


def hero_torso_head(s, jacket=HERO_JACKET):
    torso(s, jacket)
    s.rect(15, 13, 1, 6, CYAN_D)
    s.set(15, 14, CYAN)
    s.rect(13, 12, 6, 1, CHROME[1])
    belt(s, '0f1220', CHROME[0])
    head(s, SKIN, HERO_HAIR, 'short', face=cyber_eye(CYAN))


def gun(s, x, y, length, body, barrel, extra=None):
    """Horizontal gun with its stock at x, muzzle at x+length."""
    s.rect(x, y, length, 2, body)
    s.rect(x, y, length, 1, barrel)
    if extra:
        extra(s, x, y, length)


def hero_shotgun(s):
    legs(s, HERO_PANTS, HERO_BOOTS)
    arm_forward(s, 11, 13, 20, 18, HERO_JACKET, SKIN, back=True)
    hero_torso_head(s)
    # shells on a bandolier
    for i in range(3):
        s.set(13 + i, 16 + i, 'ff3355')
    # stubby thick shotgun at the hip
    s.rect(14, 16, 6, 3, '3a2a20')       # stock
    s.rect(18, 15, 11, 2, '5c6b8a')      # double barrel
    s.rect(18, 15, 11, 1, 'a9b8d4')
    s.rect(21, 17, 4, 2, 'ff9a2b')       # pump grip
    s.rect(21, 17, 4, 1, 'ffb85c')
    s.set(29, 15, '1b2238')
    arm_forward(s, 19, 12, 22, 17, HERO_JACKET, SKIN)


def hero_machinegun(s):
    legs(s, HERO_PANTS, HERO_BOOTS, wide=0, stance=2)
    arm_forward(s, 11, 13, 20, 17, HERO_JACKET, SKIN, back=True)
    hero_torso_head(s)
    # ammo belt across the chest
    for i in range(6):
        s.set(13 + i, 13 + i, 'ffe14d' if i % 2 == 0 else 'b8941f')
    # long heavy gun with a drum mag and a cooling shroud
    s.rect(13, 15, 5, 3, '232c44')       # stock
    s.rect(17, 14, 9, 3, '4a5f8a')       # body
    s.rect(17, 14, 9, 1, '8fa3c7')
    s.rect(26, 15, 5, 1, 'a9b8d4')       # barrel
    s.rect(24, 13, 2, 1, CYAN)           # sight
    s.box(19, 17, 4, 4, '6b5a2a', 'ffe14d', '3a2a10')  # drum mag
    s.set(31, 15, 'ff9a2b')
    arm_forward(s, 19, 12, 24, 17, HERO_JACKET, SKIN)


def hero_sniper(s):
    legs(s, HERO_PANTS, HERO_BOOTS, stance=0)
    arm_forward(s, 11, 13, 20, 16, HERO_JACKET, SKIN, back=True)
    # long coat tails, a marksman's look
    s.rect(12, 20, 2, 5, '1b2238')
    s.rect(18, 20, 2, 4, '1b2238')
    torso(s, ('3a4a6a', '232c44', '161b2c'))
    s.rect(15, 13, 1, 6, CYAN_D)
    belt(s, '0f1220', CHROME[0])
    head(s, SKIN, HERO_HAIR, 'hood', face=None)
    # targeting monocle
    s.rect(17, 7, 2, 1, '5c6b8a')
    s.set(19, 7, 'ff3355')
    s.set(19, 6, 'ff3355')
    # very long thin rifle with scope
    s.rect(12, 15, 5, 2, '3a2a20')       # stock against the shoulder
    s.rect(16, 15, 9, 2, '2c3a5c')
    s.rect(16, 15, 9, 1, '4a5f8a')
    s.rect(24, 15, 8, 1, 'a9b8d4')       # long barrel
    s.box(17, 13, 6, 2, '161b2c', '4a5f8a', '0f1220')  # scope
    s.set(22, 13, CYAN)
    s.set(21, 17, '2c3a5c')              # bipod leg
    s.set(21, 18, '2c3a5c')
    arm_forward(s, 19, 12, 22, 16, HERO_JACKET, SKIN)


def hero_hacking(s):
    legs(s, HERO_PANTS, HERO_BOOTS)
    arm_down(s, 10, 13, HERO_JACKET, SKIN, back=True)
    torso(s, ('5a4a8a', '3b2f66', '231b40'))
    # glowing circuit lines on the coat
    s.rect(14, 14, 1, 5, '9b5cff')
    s.rect(14, 16, 3, 1, '9b5cff')
    s.set(16, 16, 'd8b8ff')
    belt(s, '0f1220', 'c9a8ff')
    head(s, SKIN, HERO_HAIR, 'short', face=visor('4b2a8f', 'd8b8ff'))
    # neural port cables from the back of the head down to the spine
    s.rect(12, 5, 1, 3, '9b5cff')
    s.line(12, 8, 11, 12, '4b2a8f')
    s.set(13, 4, 'd8b8ff')
    # antenna implant
    s.line(14, 3, 13, 0, '8fa3c7')
    s.set(13, 0, 'ff2bd6')
    # front arm raised, palm casting a hack
    arm_forward(s, 19, 12, 24, 13, ('5a4a8a', '3b2f66', '231b40'), SKIN)
    s.rect(21, 15, 2, 1, '9b5cff')       # wrist deck


def hero_hacking_fx(s):
    # holographic hex next to the hand, drawn above the outline so it glows
    for x, y in ((27, 11), (28, 11), (26, 12), (29, 12), (26, 13), (29, 13), (27, 14), (28, 14)):
        s.glow(x, y, 'c9a8ff')
    s.glow(27, 12, '9b5cff')
    s.glow(28, 13, '29f0ff')


HEROES = {
    'player_fists': (hero_fists, None),
    'player_blades': (hero_blades, None),
    'player_shotgun': (hero_shotgun, None),
    'player_machinegun': (hero_machinegun, None),
    'player_sniper': (hero_sniper, None),
    'player_hacking': (hero_hacking, hero_hacking_fx),
}


# ------------------------------------------------------------------ enemies
def punk(s):
    """Basic melee: skinny street punk, magenta mohawk, spiked pipe."""
    pants = ('4a3a5a', '2e2440', '1c1628')
    jacket = ('c2334d', '8f1426', '5a0c18')
    legs(s, pants, ('5a5a6a', '2a2a34', '15151c'), stance=2)
    arm_forward(s, 11, 13, 8, 19, jacket, SKIN_PALE, back=True)
    torso(s, jacket)
    s.rect(14, 13, 3, 6, SKIN_PALE[1])   # open vest, bare chest
    s.rect(14, 13, 1, 6, SKIN_PALE[0])
    s.set(13, 12, 'e6f1ff')              # studs
    s.set(18, 12, 'e6f1ff')
    belt(s, '15151c', 'ffe14d')
    head(s, SKIN_PALE, 'ff2bd6', 'mohawk', face=None)
    s.set(18, 7, 'ff3355')               # red cheap optic
    # pipe raised over the shoulder
    arm_forward(s, 19, 12, 21, 15, jacket, SKIN_PALE)
    s.line(22, 15, 27, 6, '8a8f9c')
    s.line(23, 15, 28, 6, '5c6066')
    for x, y in ((26, 7), (28, 9), (25, 9)):
        s.set(x, y, 'e6f1ff')


def ganger(s):
    """Basic ranged: hooded ganger with a bandana and a sidearm."""
    pants = ('3a3a44', '24242c', '16161c')
    hood = ('7a5a3a', '5a3f26', '3a2817')
    legs(s, pants, ('5a4a3a', '2a2018', '15100c'))
    arm_down(s, 10, 13, hood, SKIN, back=True)
    torso(s, hood)
    s.rect(14, 17, 4, 2, '3a2817')       # hoodie pocket
    s.rect(15, 13, 1, 3, 'ff9a2b')       # drawstring
    belt(s, '16161c', 'ff9a2b')
    head(s, SKIN, '3a2817', 'hood', face=None)
    s.rect(16, 8, 4, 2, 'c22e1e')        # bandana over the face
    s.set(18, 7, 'ffe14d')               # eye glint
    # one-handed pistol, arm stretched
    arm_forward(s, 19, 12, 23, 15, hood, SKIN)
    s.rect(24, 14, 5, 2, '3a3a44')
    s.rect(24, 14, 5, 1, '8a8f9c')
    s.set(24, 16, '3a3a44')
    s.set(28, 14, 'ff9a2b')


def medic(s):
    """Basic support: street medic, pale coat, green cross, injector gun."""
    coat = ('e6f1ff', 'b8c6e0', '7a8aa8')
    pants = ('3a4a5a', '24303c', '161e26')
    legs(s, pants, ('4a5a6a', '232c34', '12161c'))
    # backpack with a green status light
    s.box(9, 12, 3, 7, '2c3a5c', '4a5f8a', '1b2238')
    s.set(9, 14, '4dff88')
    arm_down(s, 10, 14, coat, SKIN, back=True)
    torso(s, coat)
    s.rect(13, 19, 6, 2, coat[1])        # coat hem
    s.rect(15, 14, 1, 3, '1fbf5a')       # green cross
    s.rect(14, 15, 3, 1, '1fbf5a')
    belt(s, '24303c', '4dff88')
    head(s, SKIN, '2a2a34', 'short', face=None)
    s.rect(16, 8, 4, 2, 'd8e0ea')        # surgical mask
    s.rect(16, 6, 4, 1, '1f8a46')        # green visor
    s.set(19, 6, '4dff88')
    arm_forward(s, 19, 12, 22, 16, coat, SKIN)
    s.rect(23, 15, 4, 2, '8fa3c7')       # injector
    s.set(26, 15, '4dff88')
    s.set(24, 14, '4dff88')


def bruiser(s):
    """Epic melee: wide chrome-armed brawler with a red visor."""
    pants = ('4a4a5a', '2c2c3a', '1a1a24')
    vest = ('6a5a8a', '45386b', '2a2244')
    legs(s, pants, ('5a5a6a', '26262e', '121216'), wide=1, stance=2)
    # back chrome arm
    s.box(7, 12, 4, 4, DARK_CHROME[1], DARK_CHROME[0], DARK_CHROME[2])
    s.box(6, 16, 5, 6, DARK_CHROME[1], DARK_CHROME[0], DARK_CHROME[2])
    torso(s, vest, wide=2, top_y=11)
    s.rect(12, 14, 8, 1, '9b5cff')       # epic purple trim
    belt(s, '1a1a24', 'ffe14d', wide=1)
    head(s, SKIN, None, 'bald', y=5, face=visor('ff3355', 'ffb3c0'))
    s.rect(13, 11, 7, 1, SKIN[2])        # thick neck
    # front chrome arm, fist clenched low and forward
    s.box(19, 10, 5, 5, CHROME[1], CHROME[0], CHROME[2], top=CHROME[0])
    s.rect(20, 15, 3, 2, '5c6b8a')
    s.set(21, 15, 'ff3355')
    s.box(20, 17, 6, 6, CHROME[1], CHROME[0], CHROME[2], top=CHROME[0])
    for k in range(3):
        s.set(25, 18 + k * 2, 'ff3355')


def enforcer(s):
    """Epic ranged: corporate riot armour, red slit visor, assault rifle."""
    armour = ('5c6b8a', '3a4560', '232a3c')
    legs(s, armour, ('4a5f8a', '1b2238', '0f1220'), stance=1)
    arm_forward(s, 11, 13, 20, 17, armour, ('4a5f8a', '2c3a5c', '1b2238'), back=True)
    torso(s, armour, wide=1)
    s.rect(13, 14, 6, 4, '2c3a5c')       # chest plate
    s.rect(13, 14, 6, 1, '8fa3c7')
    s.set(14, 16, 'ff3355')
    s.rect(12, 19, 8, 1, '9b5cff')       # epic trim
    belt(s, '0f1220', '8fa3c7', wide=1)
    helmet(s, ('8fa3c7', '4a5f8a', '2c3a5c'), 'ff3355')
    shoulder_pad(s, 18, 11, ('8fa3c7', '4a5f8a', '2c3a5c'))
    # rifle
    s.rect(14, 15, 4, 2, '232a3c')
    s.rect(18, 14, 10, 2, '2c3a5c')
    s.rect(18, 14, 10, 1, '8fa3c7')
    s.rect(28, 14, 3, 1, 'a9b8d4')
    s.rect(21, 16, 2, 3, '232a3c')       # magazine
    s.set(25, 13, 'ff3355')              # laser sight
    arm_forward(s, 19, 13, 23, 16, armour, ('4a5f8a', '2c3a5c', '1b2238'))


def turret(s):
    """Epic machine: tripod auto-turret, red sensor, long barrel."""
    leg = ('8fa3c7', '4a5f8a', '2c3a5c')
    s.line(16, 20, 9, 29, leg[2])
    s.line(16, 20, 23, 29, leg[1])
    s.line(16, 20, 16, 30, leg[0])
    s.line(17, 20, 17, 30, leg[1])
    s.rect(8, 29, 3, 1, leg[2])
    s.rect(22, 29, 3, 1, leg[1])
    s.rect(15, 30, 3, 1, leg[1])
    s.box(13, 17, 7, 3, '4a5f8a', '8fa3c7', '2c3a5c')  # rotator
    s.box(10, 9, 12, 8, '5c6b8a', '8fa3c7', '2c3a5c', top='a9b8d4')  # housing
    s.rect(10, 15, 12, 1, '2c3a5c')
    s.rect(11, 13, 10, 1, 'ffb02b')      # hazard stripe
    for x in range(11, 21, 2):
        s.set(x, 13, '0b0d17')
    s.rect(18, 10, 3, 2, '0b0d17')       # sensor
    s.set(19, 10, 'ff3355')
    s.set(20, 11, 'ff8899')
    s.rect(22, 11, 9, 2, '4a5f8a')       # barrel
    s.rect(22, 11, 9, 1, 'a9b8d4')
    s.rect(24, 10, 2, 4, '2c3a5c')       # muzzle brake
    s.rect(8, 10, 2, 5, '2c3a5c')        # ammo box
    s.rect(14, 8, 1, 1, '8fa3c7')
    s.line(14, 8, 13, 5, '8fa3c7')       # antenna
    s.set(13, 5, 'ff3355')


def juggernaut():
    """Legendary (48x48): full-conversion war frame, molten core, huge fists."""
    s = Spr(48, 48)
    plate = ('8a8f9c', '5c6070', '33363f')
    dark = ('4a4d58', '2c2e36', '17181d')
    hazard = 'ffb02b'
    # legs: thick pistons
    s.box(14, 32, 7, 11, dark[1], dark[0], dark[2])
    s.box(25, 32, 8, 11, plate[1], plate[0], plate[2])
    s.rect(26, 36, 6, 1, plate[2])
    s.box(12, 42, 10, 4, dark[2], dark[1], dark[2])
    s.box(24, 42, 12, 4, plate[1], plate[0], plate[2], top=plate[0])
    for x in range(25, 35, 2):
        s.set(x, 44, hazard)
    # back arm hanging, fist near the floor
    s.box(5, 14, 7, 10, dark[1], dark[0], dark[2])
    s.box(3, 24, 9, 11, dark[1], dark[0], dark[2], top=dark[0])
    s.rect(4, 33, 7, 1, dark[2])
    # torso: barrel chest, hunched
    s.box(11, 12, 24, 21, plate[1], plate[0], plate[2], top=plate[0])
    s.rect(12, 13, 10, 6, plate[0])
    s.rect(33, 12, 2, 21, plate[2])
    s.rect(11, 29, 24, 4, dark[1])
    for x in range(11, 35, 4):         # hazard stripes on the waist plate
        s.rect(x, 29, 2, 2, hazard)
    # molten reactor core
    s.box(19, 18, 9, 8, '8f3a10', 'ff9a2b', '5a2008')
    s.rect(21, 20, 5, 4, 'ff9a2b')
    s.rect(22, 21, 3, 2, 'ffe14d')
    s.set(23, 21, 'fff6c8')
    # vents
    for y in (15, 17):
        s.rect(13, y, 5, 1, dark[2])
    # head sunk between shoulders
    s.box(19, 6, 9, 7, dark[1], dark[0], dark[2], top=dark[0])
    s.rect(21, 9, 7, 2, '0b0d17')
    s.rect(23, 9, 2, 1, 'ffe14d')
    s.rect(26, 9, 2, 1, 'ffe14d')
    # shoulder pauldrons
    s.box(7, 9, 11, 6, plate[1], plate[0], plate[2], top=plate[0])
    s.box(30, 8, 12, 7, plate[1], plate[0], plate[2], top=plate[0])
    for x in range(31, 41, 3):
        s.set(x, 10, hazard)
    # front arm: piston + giant fist forward
    s.box(33, 15, 7, 9, plate[1], plate[0], plate[2])
    s.rect(35, 21, 3, 2, '33363f')
    s.set(36, 21, 'ff9a2b')
    s.box(32, 24, 13, 12, plate[1], plate[0], plate[2], top=plate[0])
    for k in range(4):
        s.rect(44, 25 + k * 3, 1, 2, hazard)
    s.rect(33, 35, 11, 1, plate[2])
    s.outline()
    # glowing bits over the outline
    s.glow(23, 9, 'fff6c8')
    s.glow(26, 9, 'fff6c8')
    return s


ENEMIES = {
    'punk': punk, 'gunner': ganger, 'medic': medic,
    'bruiser': bruiser, 'enforcer': enforcer, 'turret': turret,
}


def build_all():
    out = {}
    for name, (draw, fx) in HEROES.items():
        s = Spr()
        draw(s)
        s.outline()
        if fx:
            fx(s)
        out[name] = s
    for name, draw in ENEMIES.items():
        s = Spr()
        draw(s)
        s.outline()
        out[name] = s
    out['juggernaut'] = juggernaut()
    return out


def preview(sprites, path, scale=6):
    """Contact sheet on a dark floor colour, for checking by eye."""
    cell = 48
    names = list(sprites)
    cols = 7
    rows = (len(names) + cols - 1) // cols
    W, H = cols * cell * scale, rows * cell * scale
    bg = (27, 16, 40, 255)
    img = [[bg] * W for _ in range(H)]
    for i, n in enumerate(names):
        s = sprites[n]
        ox = (i % cols) * cell + (cell - s.w) // 2
        oy = (i // cols) * cell + (cell - s.h)
        px = s.pixels()
        for y in range(s.h):
            for x in range(s.w):
                if px[y][x][3]:
                    for yy in range(scale):
                        row = img[(oy + y) * scale + yy]
                        for xx in range(scale):
                            row[(ox + x) * scale + xx] = px[y][x]
    import struct
    import zlib
    raw = bytearray()
    for row in img:
        raw.append(0)
        for p in row:
            raw.extend(p)

    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', W, H, 8, 6, 0, 0, 0)) +
                chunk(b'IDAT', zlib.compress(bytes(raw), 6)) + chunk(b'IEND', b''))


def main():
    sprites = build_all()
    for name, s in sprites.items():
        write_png(f'units/{name}.png', s.pixels())
    if len(sys.argv) > 1:
        preview(sprites, sys.argv[1])
    print('sprites written:', ', '.join(sprites))


if __name__ == '__main__':
    main()
