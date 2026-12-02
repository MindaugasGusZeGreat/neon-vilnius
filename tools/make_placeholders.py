#!/usr/bin/env python3
"""Draws the temporary placeholder pixel art for Neon Vilnius.

Why this exists: the brief asks for swappable art. Every image the game uses is
a real PNG listed in data/assets.js, so real art can later overwrite these files
(same names) with no code changes. The game never runs this script; it was run
once by the developer and its output is committed in /assets.

Usage (developer only):  python tools/make_placeholders.py
"""
import os
import random
import struct
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', 'assets'))

# One letter per colour so sprites can be drawn as text.
PAL = {
    '.': None,
    'k': '0b0d17', 'd': '1b2238', 'm': '2c3a5c', 'l': '4a5f8a', 's': '8fa3c7', 'w': 'e6f1ff',
    'c': '29f0ff', 'C': '127a8f', 'p': 'ff2bd6', 'P': '8a1475', 'v': '9b5cff', 'V': '4b2a8f',
    'r': 'ff3355', 'R': '8f1426', 'o': 'ff9a2b', 'y': 'ffe14d', 'g': '4dff88', 'G': '1f8a46',
    'b': '6fb6ff', 'n': 'c98d6b', 't': '12303a', 'T': '1d5560',
}


def rgba(code):
    if code is None:
        return (0, 0, 0, 0)
    return (int(code[0:2], 16), int(code[2:4], 16), int(code[4:6], 16), 255)


def write_png(rel, pixels):
    """Minimal PNG writer so no image library is needed."""
    h = len(pixels)
    w = len(pixels[0])
    raw = bytearray()
    for row in pixels:
        raw.append(0)
        for p in row:
            raw.extend(p)

    def chunk(tag, data):
        return (struct.pack('>I', len(data)) + tag + data +
                struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff))

    png = (b'\x89PNG\r\n\x1a\n' +
           chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) +
           chunk(b'IDAT', zlib.compress(bytes(raw), 9)) +
           chunk(b'IEND', b''))
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(png)


def from_rows(name, rows, size):
    out = []
    for r in range(size):
        line = rows[r] if r < len(rows) else ''
        if len(line) != size:
            print(f'  note: {name} row {r} is {len(line)} px, fitted to {size}')
        line = line.ljust(size, '.')[:size]
        out.append([rgba(PAL[ch]) for ch in line])
    return out


def blank(size, code):
    return [[rgba(code) for _ in range(size)] for _ in range(size)]


def put(px, x, y, code):
    if 0 <= y < len(px) and 0 <= x < len(px[0]):
        px[y][x] = rgba(code)


# ---------------------------------------------------------------- units 16x16
UNITS = {
    'player': [
        '................',
        '.....kkkkkk.....',
        '....kssssssk....',
        '....kcccccck....',
        '....kssssssk....',
        '.....kkmmkk.....',
        '...kkllssllkk...',
        '..kslkmcsmklsk..',
        '..kslkmssmklsk..',
        '..ksk.kmmk.ksk..',
        '..kck.kddk.kck..',
        '.....kmmmmk.....',
        '....kskkksk.....',
        '....ksk..ksk....',
        '....ksk..ksk....',
        '...kkkk..kkkk...',
    ],
    'thug': [
        '.......pp.......',
        '......kppk......',
        '....knnnnnnk....',
        '....knrnnrnk....',
        '....knnnnnnk....',
        '...kkkkddkkkk...',
        '..kPPPddddPPPk..',
        '.kPPPddddddPPPk.',
        '.knnkddddddkssk.',
        '.knnkddddddkslk.',
        '.kkk.kddddk.kck.',
        '.....kmmmmk.....',
        '....kmmkkmmk....',
        '....kmk..kmk....',
        '....kmk..kmk....',
        '...kkkk..kkkk...',
    ],
    'gunner': [
        '................',
        '.....kkkkkk.....',
        '....kVVVVVVk....',
        '....kVppppVk....',
        '....kVVVVVVk....',
        '.....kkllkk.....',
        '...kkllllllkk...',
        '..klllvllvlllk..',
        '..kksssssssssskk',
        '..kllllllllllk..',
        '...kk.kmmk.kk...',
        '.....kmmmmk.....',
        '.....kmkkmk.....',
        '....kmk..kmk....',
        '....kmk..kmk....',
        '...kkkk..kkkk...',
    ],
    'medic': [
        '................',
        '.....kkkkkk.....',
        '....knnnnnnk....',
        '....knbnnbnk....',
        '....knnnnnnk....',
        '.....kkwwkk.....',
        '...kkwwwwwwkk...',
        '..kwwwwggwwwwk..',
        '..kwwwggggwwwk..',
        '..kwkwwggwwkwk..',
        '..knk.kwwk.knk..',
        '.....kmmmmk.....',
        '.....kmkkmk.....',
        '....kmk..kmk....',
        '....kmk..kmk....',
        '...kkkk..kkkk...',
    ],
    'turret': [
        '................',
        '................',
        '.....kkkkkk.....',
        '....kllllllk....',
        '....klrrlllkkkkk',
        '....kllllllsssss',
        '....kllllllkkkkk',
        '.....kkkkkk.....',
        '......kmmk......',
        '......kmmk......',
        '.....kmmmmk.....',
        '....kmk..kmk....',
        '...kmk....kmk...',
        '..kmk......kmk..',
        '.kkk........kkk.',
        '................',
    ],
    'drone': [
        '................',
        '.kkk........kkk.',
        '.kcck......kcck.',
        '..kk.kkkkkk.kk..',
        '....kllllllk....',
        '...kllkkkkllk...',
        '...klkrrrrklk...',
        '...klkrwwrklk...',
        '...klkrrrrklk...',
        '...kllkkkkllk...',
        '....kllllllk....',
        '.....kkkkkk.....',
        '......kcck......',
        '.......cc.......',
        '................',
        '................',
    ],
}

# ---------------------------------------------------------------- icons 8x8
ICONS = {
    'melee': ['......rr', '.....rr.', '....rr..', '...rr...', 'o.rr....', '.oo.....', '.oo.....', 'o..o....'],
    'shot': ['...rr...', '.rrrrrr.', '.r.rr.r.', 'rrr..rrr', 'rrr..rrr', '.r.rr.r.', '.rrrrrr.', '...rr...'],
    'shield': ['cccccccc', 'cwwccccc', 'cwcccccc', 'cccccccc', 'cccccccc', '.cccccc.', '..cccc..', '...cc...'],
    'heal': ['..gggg..', '..gggg..', 'gggggggg', 'gggggggg', 'gggggggg', 'gggggggg', '..gggg..', '..gggg..'],
    'buff': ['...oo...', '..oooo..', '.oooooo.', 'oooooooo', '...oo...', '...oo...', '...oo...', '...oo...'],
    'call': ['..v..v..', '.v.vv.v.', 'v.v..v.v', '...vv...', '...vv...', '...vv...', '..vvvv..', '.vvvvvv.'],
    'eye': ['........', '..yyyy..', '.yy..yy.', 'yy.yy.yy', 'yy.yy.yy', '.yy..yy.', '..yyyy..', '........'],
    'alert': ['...yy...', '...yy...', '...yy...', '...yy...', '...yy...', '........', '...yy...', '...yy...'],
    'stun': ['...y....', 'y..y..y.', '.y.y.y..', '..yyy...', 'yyyyyyy.', '..yyy...', '.y.y.y..', 'y..y..y.'],
    'burn': ['...o....', '..oo....', '..oyo...', '.oyyo.o.', '.oyyyoo.', 'oyywyyo.', 'oyywwyo.', '.oyyyo..'],
    'freeze': ['...b....', '.b.b.b..', '..bbb...', 'bbbwbbb.', '..bbb...', '.b.b.b..', '...b....', '........'],
    'poison': ['...g....', '...g....', '..ggg...', '.ggggg..', 'ggwgggg.', 'ggwgggg.', 'ggggggg.', '.ggggg..'],
    'move': ['....c...', '....cc..', 'ccccccc.', 'cccccccc', 'ccccccc.', '....cc..', '....c...', '........'],
    'hack': ['.v.v.v..', 'vvvvvvv.', '.vkkkv..', 'vvkckvv.', '.vkkkv..', 'vvvvvvv.', '.v.v.v..', '........'],
    'ghost': ['..vvvv..', '.vvvvvv.', 'vvwvvwvv', 'vvvvvvvv', 'vvvvvvvv', 'vvvvvvvv', 'v.vv.vv.', '........'],
    'patrol': ['yy......', 'yyy.....', '.yy.....', '....yy..', '....yyy.', '.....yy.', '........', '........'],
    'energy': ['....yy..', '...yy...', '..yy....', '.yyyyy..', '...yy...', '..yy....', '.yy.....', 'y.......'],
}


# ---------------------------------------------------------------- tiles 16x16
def floor(seed, puddle):
    rnd = random.Random(seed)
    px = blank(16, '141a2c')
    for i in range(16):          # faint seam so the grid stays readable
        put(px, i, 0, '0f1322')
        put(px, 0, i, '0f1322')
    for _ in range(16):          # grit on the asphalt
        put(px, rnd.randrange(1, 16), rnd.randrange(1, 16),
            rnd.choice(['1b2238', '182036', '10172a', '1d2640']))
    if puddle:                   # a shallow puddle that catches neon light
        for x in range(4, 12):
            put(px, x, 9, '12303a')
        for x in range(3, 13):
            put(px, x, 10, '1d5560')
        for x in range(5, 11):
            put(px, x, 11, '12303a')
        put(px, 6, 10, '2d7f8c')
    return px


def wall_top():
    px = blank(16, '191426')
    for i in range(16):
        put(px, i, 0, '0b0d17')
        put(px, 0, i, '0b0d17')
    for (x, y) in [(4, 4), (5, 4), (11, 9), (12, 9), (7, 12)]:
        put(px, x, y, '231c38')
    return px


def wall_front():
    px = blank(16, '191426')
    for i in range(16):
        put(px, i, 0, '0b0d17')
        put(px, i, 5, '3a2f66')   # roof lip
        for y in range(6, 15):
            put(px, i, y, '231a3d')
        put(px, i, 15, '0b0d17')  # dark line where the wall meets the street
    lit = {(2, 8): 'ffe14d', (10, 12): '29f0ff'}
    for wx in (2, 6, 10):
        for wy in (8, 12):
            col = lit.get((wx, wy), '2c3a5c')
            for dx in range(2):
                for dy in range(2):
                    put(px, wx + dx, wy + dy, col)
    return px


def cover():
    px = blank(16, None)
    for x in range(1, 15):
        put(px, x, 6, '8fa3c7')
        for y in range(7, 13):
            put(px, x, y, '4a5f8a')
        put(px, x, 13, '2c3a5c')
        put(px, x, 14, '0b0d17')
    for y in range(6, 14):
        put(px, 1, y, '0b0d17')
        put(px, 14, y, '0b0d17')
    for x in range(2, 14):        # hazard stripes
        for y in (9, 10):
            put(px, x, y, 'ff9a2b' if ((x + y) // 2) % 2 == 0 else '0b0d17')
    return px


def spawn():
    px = floor(7, False)
    for i in range(2, 14):
        put(px, i, 2, '8a1475')
        put(px, i, 13, '8a1475')
        put(px, 2, i, '8a1475')
        put(px, 13, i, '8a1475')
    for y in range(3, 13):
        for x in range(3, 13):
            put(px, x, y, '1b1028')
    for i in range(3, 13):
        put(px, i, 7, '4b2a8f')
        put(px, 7, i, '4b2a8f')
    for (x, y) in [(2, 2), (13, 2), (2, 13), (13, 13)]:
        put(px, x, y, 'ff2bd6')
    return px


def main():
    for name, rows in UNITS.items():
        write_png(f'units/{name}.png', from_rows(name, rows, 16))
    for name, rows in ICONS.items():
        write_png(f'icons/{name}.png', from_rows(name, rows, 8))
    write_png('tiles/floor.png', floor(1, False))
    write_png('tiles/floor2.png', floor(2, True))
    write_png('tiles/wall_top.png', wall_top())
    write_png('tiles/wall_front.png', wall_front())
    write_png('tiles/cover.png', cover())
    write_png('tiles/spawn.png', spawn())
    print('placeholders written to', OUT)


if __name__ == '__main__':
    main()
