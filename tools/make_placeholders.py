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
    # Basic melee: skinny street punk with a mohawk and a pipe.
    'punk': [
        '......pp........',
        '.....kppk.......',
        '.....knnnk......',
        '.....knrnk......',
        '.....knnnk......',
        '......kddk......',
        '....kkddddkk..s.',
        '...kdkddddkdks..',
        '...kdkdyddkdk...',
        '...knk.ddkknk...',
        '.......kddk.....',
        '......kmmmk.....',
        '......kmkmk.....',
        '.....kmk.kmk....',
        '.....kmk.kmk....',
        '....kkk..kkk....',
    ],
    # Epic melee: big chrome-armed bruiser (both arms replaced).
    'bruiser': [
        '................',
        '.....kkkkkk.....',
        '....knnnnnnk....',
        '....knrnnrnk....',
        '....knnnnnnk....',
        '..kkkkkddkkkkk..',
        '.kssskddddkssk..',
        'ksswskddddkswssk',
        'ksssskddddksssk.',
        'kslsskddddksslk.',
        'kcckk.kddk.kkcck',
        '.....kmmmmk.....',
        '....kmmkkmmk....',
        '....kmk..kmk....',
        '...kmmk..kmmk...',
        '...kkkk..kkkk...',
    ],
    # Epic ranged: armoured enforcer with a heavy rifle.
    'enforcer': [
        '................',
        '.....kkkkkk.....',
        '....kRRRRRRk....',
        '....kRrrrrRk....',
        '....kRRRRRRk....',
        '.....kkmmkk.....',
        '...kkmmmmmmkk...',
        '..kmmmRmmRmmmk..',
        '..kkssssssssssss',
        '..kmmmmmmmmmmk..',
        '...kk.kmmk.kk...',
        '.....kmmmmk.....',
        '....kmmkkmmk....',
        '....kmk..kmk....',
        '....kmk..kmk....',
        '...kkkk..kkkk...',
    ],
    # Legendary: hulking full-conversion cyborg. Drawn larger in game.
    'juggernaut': [
        '.....kkkkkk.....',
        '....kllllllk....',
        '....klyyyylk....',
        '...kkllllllkk...',
        '.kkllkkllkkllkk.',
        'kllllllllllllllk',
        'klslkllooollklsk',
        'klslklloooollslk',
        'klllkllooollkllk',
        'kyykkllllllkkyyk',
        'kllk.kllllk.kllk',
        '.kk.kllllllk.kk.',
        '....klllkllk....',
        '...kllk..kllk...',
        '...kllk..kllk...',
        '..kkkkk..kkkkk..',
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
    'ammo': ['.y..y..y', 'yyyyyyyy', 'oooooooo', 'oooooooo', 'oooooooo', 'oooooooo', 'kkkkkkkk', '........'],
    'ram': ['.v.v.v..', 'vvvvvvvv', 'vkcvkcvv', 'vvvvvvvv', 'vkcvkcvv', 'vvvvvvvv', '.v.v.v..', '........'],
    'slam': ['...oo...', '..oooo..', '...oo...', 'o..oo..o', '.o.oo.o.', '..oooo..', 'oooooooo', 'rrrrrrrr'],
    'blade': ['.......c', '......cc', '.....cc.', '....cc..', '...cc...', 'm.cc....', '.mm.....', 'm..m....'],
    'fist': ['........', '.ssss...', 'sswsss..', 'ssssss..', 'ssssss..', '.sssss..', '..sss...', '..lll...'],
    'explode': ['o..y..o.', '.o.y.o..', '..oyo...', 'yyywyyy.', '..oyo...', '.o.y.o..', 'o..y..o.', '........'],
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


# ---------------------------------------------------------------- isometric tiles
# Diamond tiles are 32x16 (2:1, classic pixel-art isometric). Blocks (walls,
# cover) are the same diamond raised by a height, with two visible side faces.
ISO_W, ISO_H = 32, 16


def iso_canvas(height):
    return [[(0, 0, 0, 0) for _ in range(ISO_W)] for _ in range(height)]


def in_diamond(x, y):
    """Is pixel (x, y) inside the 32x16 diamond whose top vertex is at (16, 0)?"""
    return abs(x + 0.5 - 16) / 16 + abs(y + 0.5 - 8) / 8 <= 1.0


def fill_diamond(px, top, colour_at):
    for y in range(ISO_H):
        for x in range(ISO_W):
            if in_diamond(x, y):
                c = colour_at(x, y)
                if c:
                    px[top + y][x] = rgba(c)


def block(height, top_col, left_col, right_col, deco=None):
    """A raised diamond: image is ISO_H + height tall, top face at rows 0..15."""
    px = iso_canvas(ISO_H + height)
    for x in range(ISO_W):
        # Lower edge of the top face at this column (the side faces hang from it).
        edge = 8 + x // 2 if x < 16 else 16 - (x - 16) // 2 - 1
        for y in range(edge, min(edge + height + 1, ISO_H + height)):
            px[y][x] = rgba(left_col if x < 16 else right_col)
        if deco:
            deco(px, x, edge)
    fill_diamond(px, 0, lambda x, y: top_col)
    # Dark outline along the top face edges so blocks read clearly.
    for x in range(ISO_W):
        for y in range(ISO_H):
            if in_diamond(x, y) and not (in_diamond(x - 1, y) and in_diamond(x + 1, y) and in_diamond(x, y - 1) and in_diamond(x, y + 1)):
                px[y][x] = rgba('0b0d17')
    return px


def iso_floor(seed, puddle):
    rnd = random.Random(seed)
    px = iso_canvas(ISO_H)
    def col(x, y):
        edge = not (in_diamond(x - 1, y) and in_diamond(x + 1, y) and in_diamond(x, y - 1) and in_diamond(x, y + 1))
        if edge:
            return '0f1322'
        if puddle and abs(x - 15) / 8 + abs(y - 9) / 3 <= 1:
            return '1d5560' if (x + y) % 5 else '2d7f8c'
        r = rnd.random()
        return '1d2640' if r < 0.06 else '10172a' if r < 0.12 else '141a2c'
    fill_diamond(px, 0, col)
    return px


def iso_wall():
    # Street / room wall, a bit taller than a person (figures are ~22 px):
    # grimy concrete blocks with a dark base strip and a drainpipe.
    # Lights are street fixtures, not windows: an LED strip under the top lip
    # on the left face, and a caged wall lamp on the right face.
    H = 20
    def bricks(px, x, edge):
        for dy in range(1, H + 1):
            y = edge + dy
            if y >= len(px):
                break
            row = dy // 5
            if dy % 5 == 0 or (x + row * 4) % 8 == 0:
                px[y][x] = rgba('140f22' if x < 16 else '0f0b1a')
            elif dy > H - 3:
                px[y][x] = rgba('0d0a16')  # wet grime at the base
        if x in (5, 6) and edge + 3 < len(px):  # drainpipe on the left face
            for dy in range(4, H):
                if edge + dy < len(px):
                    px[edge + dy][x] = rgba('4a4466' if x == 5 else '2c2840')
        if 1 <= x <= 14 and x not in (5, 6):  # LED strip just under the lip, left face
            px[edge + 2][x] = rgba('29f0ff' if x % 2 else 'b8fbff')
        if x in (23, 24, 25):  # wall lamp: dark bracket with a warm bulb, right face
            px[edge + 5][x] = rgba('2c2840')
            px[edge + 6][x] = rgba('ffe14d' if x == 24 else 'ff9a2b')
            px[edge + 7][x] = rgba('2c2840')
    px = block(H, '241d38', '3a2f58', '2a2244', bricks)
    for x in range(ISO_W):  # top lip highlight
        edge = 8 + x // 2 if x < 16 else 16 - (x - 16) // 2 - 1
        px[edge][x] = rgba('4a3f78')
    return px


def iso_edge():
    # Low concrete barrier for the map border: short so it never hides the street.
    H = 7
    def grime(px, x, edge):
        if x % 7 == 3 and edge + 3 < len(px):
            px[edge + 3][x] = rgba('29f0ff')
    return block(H, '2a2440', '1f1a33', '161226', grime)


def iso_cover():
    H = 9
    def stripes(px, x, edge):
        for dy in (3, 4):
            y = edge + dy
            if y < len(px):
                px[y][x] = rgba('ff9a2b' if ((x // 2) + dy) % 2 == 0 else '0b0d17')
    return block(H, '8fa3c7', '4a5f8a', '34456a', stripes)


def iso_spawn():
    px = iso_floor(7, False)
    def col(x, y):
        d = abs(x + 0.5 - 16) / 16 + abs(y + 0.5 - 8) / 8
        if 0.55 < d <= 0.7:
            return 'ff2bd6' if (x + y) % 3 == 0 else '8a1475'
        if d <= 0.55:
            return '1b1028' if (x + y) % 4 else '4b2a8f'
        return None
    fill_diamond(px, 0, col)
    return px


def main():
    for name, rows in UNITS.items():
        write_png(f'units/{name}.png', from_rows(name, rows, 16))
    for name, rows in ICONS.items():
        write_png(f'icons/{name}.png', from_rows(name, rows, 8))
    write_png('iso/floor.png', iso_floor(1, False))
    write_png('iso/floor2.png', iso_floor(2, True))
    write_png('iso/wall.png', iso_wall())
    write_png('iso/cover.png', iso_cover())
    write_png('iso/edge.png', iso_edge())
    write_png('iso/spawn.png', iso_spawn())
    print('placeholders written to', OUT)


if __name__ == '__main__':
    main()
