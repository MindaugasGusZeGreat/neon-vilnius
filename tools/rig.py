"""A tiny 3D-skeleton -> pixel-art renderer for character animation frames.

Why: hand-drawing every frame of every character in every direction is the
job of an artist. Until real art exists, characters are posed as a simple 3D
skeleton (body space: f = forward, l = left, z = up, units ~ art pixels), seen
by an isometric camera from the front-right or back-right, and drawn as shaded
pixel parts with dark outlines. The game mirrors these for the left-facing
directions, giving 4 facings.

Each part is rasterised on its own, sorted by depth, and stamped with a 1 px
dark line around it, which gives the "drawn" look with lines between limbs.
"""
import math

OUT_LINE = '0a0b12'
# Light from the upper left and slightly toward the viewer.
_L = (-0.48, -0.66, 0.58)
_n = math.sqrt(sum(c * c for c in _L))
LIGHT = tuple(c / _n for c in _L)


# ------------------------------------------------------------------ vectors
def add(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def mul(a, k): return (a[0] * k, a[1] * k, a[2] * k)
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def length(a): return math.sqrt(dot(a, a))
def lerp(a, b, t): return add(a, mul(sub(b, a), t))


def norm(a):
    n = length(a) or 1e-9
    return mul(a, 1 / n)


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def rot_pitch(p, origin, ang):
    """Lean forward (positive ang) around the left axis through origin."""
    v = sub(p, origin)
    c, s = math.cos(ang), math.sin(ang)
    f = v[0] * c + v[2] * s
    z = -v[0] * s + v[2] * c
    return add(origin, (f, v[1], z))


def rot_yaw(p, origin, ang):
    """Turn to the left (positive ang) around the up axis through origin."""
    v = sub(p, origin)
    c, s = math.cos(ang), math.sin(ang)
    return add(origin, (v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]))


def ik(root, target, a, b, pole):
    """Two-bone IK: returns the middle joint (knee/elbow) bending toward pole."""
    d_vec = sub(target, root)
    d = length(d_vec)
    d = max(abs(a - b) + 0.01, min(a + b - 0.01, d))
    dirn = norm(d_vec)
    x = (a * a - b * b + d * d) / (2 * d)
    h = math.sqrt(max(0.0, a * a - x * x))
    p = sub(pole, mul(dirn, dot(pole, dirn)))
    if length(p) < 1e-6:
        p = (0, 0, 1)
    p = norm(p)
    return add(add(root, mul(dirn, x)), mul(p, h))


# ------------------------------------------------------------------ camera
class Camera:
    """psi: 0 = facing the viewer, 90 = facing screen-right, 180 = away."""

    def __init__(self, psi_deg, w=64, h=64, ground=61):
        self.psi = math.radians(psi_deg)
        self.w, self.h, self.ground = w, h, ground
        self.cx = w / 2

    def project(self, p):
        f, l, z = p
        s, c = math.sin(self.psi), math.cos(self.psi)
        X = f * s + l * c
        Y = f * c - l * s          # toward the viewer
        return (self.cx + X, self.ground - z + 0.5 * Y, Y)

    @property
    def front(self):
        return math.cos(self.psi) > 0  # face visible


# ------------------------------------------------------------------ parts
class Part:
    """Pixels of one body part: {(x, y): colour}, plus a depth for sorting."""

    def __init__(self, depth, group=None, line=True, line_col=OUT_LINE):
        self.px = {}
        self.depth = depth
        self.group = group
        self.line = line
        self.line_col = line_col


def tone(mat, n3):
    """Pick a colour from a material ramp by how much the surface faces the light."""
    i = dot(n3, LIGHT)
    ramp = mat['ramp']  # deep, shadow, base, light, highlight
    if mat.get('rim') and n3[0] > 0.78 and n3[1] > -0.5:
        return mat['rim']
    if i > 0.86:
        return ramp[4]
    if i > 0.58:
        return ramp[3]
    if i > 0.22:
        return ramp[2]
    if i > -0.12:
        return ramp[1]
    return ramp[0]


def capsule(cam, a3, b3, ra, rb, mat, group=None, line=True, bias=0.0):
    """A rounded limb from a3 to b3 with radius ra..rb, shaded as a cylinder."""
    a, b = cam.project(a3), cam.project(b3)
    part = Part((a[2] + b[2]) / 2 + bias, group, line)
    x0 = int(math.floor(min(a[0], b[0]) - max(ra, rb) - 1))
    x1 = int(math.ceil(max(a[0], b[0]) + max(ra, rb) + 1))
    y0 = int(math.floor(min(a[1], b[1]) - max(ra, rb) - 1))
    y1 = int(math.ceil(max(a[1], b[1]) + max(ra, rb) + 1))
    dx, dy = b[0] - a[0], b[1] - a[1]
    L2 = dx * dx + dy * dy
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            px, py = x + 0.5, y + 0.5
            t = 0.0 if L2 < 1e-9 else max(0.0, min(1.0, ((px - a[0]) * dx + (py - a[1]) * dy) / L2))
            cx, cy = a[0] + dx * t, a[1] + dy * t
            r = ra + (rb - ra) * t
            ex, ey = px - cx, py - cy
            d = math.sqrt(ex * ex + ey * ey)
            if d > r:
                continue
            u = d / r if r > 0 else 0
            nx, ny = (ex / d, ey / d) if d > 1e-6 else (0, 0)
            n3 = (nx * u, ny * u, math.sqrt(max(0, 1 - u * u)))
            part.px[(x, y)] = tone(mat, n3)
    return part


def blob(cam, c3, rx, ry, mat, group=None, line=True, bias=0.0):
    """Ellipsoid seen from the camera (heads, hands, shoulder pads)."""
    c = cam.project(c3)
    part = Part(c[2] + bias, group, line)
    for y in range(int(c[1] - ry - 1), int(c[1] + ry + 2)):
        for x in range(int(c[0] - rx - 1), int(c[0] + rx + 2)):
            ux = (x + 0.5 - c[0]) / rx
            uy = (y + 0.5 - c[1]) / ry
            q = ux * ux + uy * uy
            if q > 1:
                continue
            part.px[(x, y)] = tone(mat, (ux, uy, math.sqrt(max(0, 1 - q))))
    return part


def poly(cam, pts3, mat, group=None, line=True, bias=0.0, shade='cyl', edge=None):
    """Flat shape through 3D points (coat tails, gun bodies, blades, plates).

    shade 'cyl' fakes a rounded surface across each row; 'flat' uses one tone;
    edge colours the top-most pixel of each column (a lit edge)."""
    pts = [cam.project(p) for p in pts3]
    part = Part(sum(p[2] for p in pts) / len(pts) + bias, group, line)
    ys = [p[1] for p in pts]
    for y in range(int(math.floor(min(ys))), int(math.ceil(max(ys))) + 1):
        yc = y + 0.5
        xs = []
        n = len(pts)
        for i in range(n):
            (x1, y1, _), (x2, y2, _) = pts[i], pts[(i + 1) % n]
            if (y1 <= yc < y2) or (y2 <= yc < y1):
                xs.append(x1 + (yc - y1) * (x2 - x1) / (y2 - y1))
        xs.sort()
        for j in range(0, len(xs) - 1, 2):
            xa, xb = xs[j], xs[j + 1]
            mid, half = (xa + xb) / 2, max(0.5, (xb - xa) / 2)
            for x in range(int(math.floor(xa + 0.5)), int(math.floor(xb + 0.5))):
                if shade == 'flat':
                    col = mat['ramp'][2]
                else:
                    u = max(-1, min(1, (x + 0.5 - mid) / half))
                    col = tone(mat, (u * 0.9, -0.15, math.sqrt(max(0, 1 - 0.81 * u * u))))
                part.px[(x, y)] = col
    if edge:
        tops = {}
        for (x, y) in part.px:
            if x not in tops or y < tops[x]:
                tops[x] = y
        for x, y in tops.items():
            part.px[(x, y)] = edge
    return part


def dots(cam, pts3, col, bias=0.5, depth=None):
    """Single glowing pixels (lights, LEDs) with no outline."""
    part = Part(0, None, False)
    ds = []
    for p in pts3:
        x, y, d = cam.project(p)
        part.px[(int(math.floor(x)), int(math.floor(y)))] = col
        ds.append(d)
    part.depth = (depth if depth is not None else (sum(ds) / len(ds) if ds else 0)) + bias
    return part


def line3(cam, a3, b3, col, bias=0.3, group=None, outline=False):
    """1 px line between two 3D points (cables, edges, blade glow)."""
    a, b = cam.project(a3), cam.project(b3)
    part = Part((a[2] + b[2]) / 2 + bias, group, outline)
    x0, y0, x1, y1 = int(math.floor(a[0])), int(math.floor(a[1])), int(math.floor(b[0])), int(math.floor(b[1]))
    dx, dy = abs(x1 - x0), -abs(y1 - y0)
    sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
    err = dx + dy
    while True:
        part.px[(x0, y0)] = col
        if x0 == x1 and y0 == y1:
            break
        e2 = 2 * err
        if e2 >= dy:
            err += dy
            x0 += sx
        if e2 <= dx:
            err += dx
            y0 += sy
    return part


# ------------------------------------------------------------------ compose
def compose(parts, w=64, h=64):
    """Draw parts back to front. Each outlined part first gets a dark ring,
    except over pixels of its own group (so a limb has no line at its joints)."""
    col = [[None] * w for _ in range(h)]
    grp = [[None] * w for _ in range(h)]
    for p in sorted(parts, key=lambda q: q.depth):
        if p.line:
            ring = set()
            for (x, y) in p.px:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    q = (x + dx, y + dy)
                    if q not in p.px:
                        ring.add(q)
            for (x, y) in ring:
                if 0 <= x < w and 0 <= y < h:
                    if p.group is not None and grp[y][x] == p.group:
                        continue
                    col[y][x] = p.line_col
                    grp[y][x] = ('line', p.group)
        for (x, y), c in p.px.items():
            if 0 <= x < w and 0 <= y < h:
                col[y][x] = c
                grp[y][x] = p.group
    return col


def to_rgba(c):
    if not c:
        return (0, 0, 0, 0)
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), 255)


def sheet(frames_rows, fw=64, fh=64, cols=8):
    """frames_rows: list of rows, each a list of frame colour grids -> RGBA rows."""
    W, H = cols * fw, len(frames_rows) * fh
    out = [[(0, 0, 0, 0)] * W for _ in range(H)]
    for r, row in enumerate(frames_rows):
        for c, fr in enumerate(row):
            for y in range(fh):
                orow = out[r * fh + y]
                src = fr[y]
                for x in range(fw):
                    if src[x]:
                        orow[c * fw + x] = to_rgba(src[x])
    return out
