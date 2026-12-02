#!/usr/bin/env python3
"""Animated hero sprite sheets, one per gear (fists, blades, guns, hacking).

Each sheet holds 64x64 frames (drawn in game at 32x32, so twice the pixel
detail of the map). Rows: for each view (front-right, back-right) the
animations idle, walk, attack, hit, death; 8 columns. The game mirrors the
frames for the two left-facing directions. Layout is described for the game
in data/sprites.js.

Usage (developer only):  python tools/make_hero.py [preview_dir]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import (Camera, capsule, blob, poly, dots, line3, compose, sheet, ik,  # noqa: E402
                 add, sub, mul, norm, lerp, cross, dot, rot_pitch, rot_yaw)
from make_placeholders import write_png  # noqa: E402

VIEWS = {'front': 42, 'back': 140}        # camera angle per view (see rig.Camera)
ANIMS = [('idle', 8), ('walk', 8), ('attack', 8), ('hit', 4), ('death', 8)]
GEARS = ['fists', 'blades', 'shotgun', 'machinegun', 'sniper', 'hacking']

# ------------------------------------------------------------------ materials
def M(ramp, rim=None):
    return {'ramp': ramp, 'rim': rim}


COAT = M(['10131e', '212839', '333d56', '4a5878', '6a7ca2'], '35b4c8')
PANTS = M(['0d1018', '1a2030', '283043', '3a465e', '52607e'])
BOOT = M(['07080d', '12151e', '1e2330', '2e3546', '4a5570'])
PLATE = M(['10131c', '252b3c', '414c66', '66748f', '9aaac6'], '4fd8ec')
CHROME = M(['161a26', '3a4256', '6c7890', 'a6b4ca', 'e8f0ff'], '6fe8ff')
GAUNT = M(['0e1018', '262c3c', '465068', '6e7c98', 'aab8d0'], '4fd0e8')
MASK = M(['0b0d14', '1a1f2c', '2c3345', '434e68', '65739a'], '3fb8cc')
HAIR = M(['08080c', '121119', '1d1b26', '2c2938', '403c52'])
STEEL = M(['1a1f2c', '485470', '8a99b6', 'c8d4ea', 'ffffff'])
GUNM = M(['0b0d14', '1f2533', '343e54', '52607e', '7f90b2'])
WOOD = M(['140c08', '24160e', '3a2416', '553522', '6e4a30'])
HACKCOAT = M(['120a22', '221438', '342154', '4a3276', '66489c'], '8a5cff')
DRUM = M(['1a1406', '3a2e0e', '6b5a1a', 'a58e2a', 'e6c84a'])
SHADOW = M(['020205', '05060a', '090b11', '0e1119', '151925'])
CYAN = '29f0ff'
CYAN_D = '1497a8'
MAGENTA = 'ff2bd6'
ORANGE = 'ff9a2b'
PURPLE = 'b48cff'

# ------------------------------------------------------------------ helpers
def mix(a, b, t):
    if isinstance(a, tuple):
        return lerp(a, b, t)
    return a + (b - a) * t


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def seg(t, a, b):
    """0..1 progress of t through the window [a, b]."""
    return ease((t - a) / (b - a)) if b > a else (1.0 if t >= b else 0.0)


def blend(p, q, k):
    out = dict(p)
    for key, v in q.items():
        if key in p and isinstance(v, (tuple, float, int)) and not isinstance(v, bool):
            out[key] = mix(p[key], v, k)
        else:
            out[key] = v if k >= 0.5 else p.get(key, v)
    return out


# ------------------------------------------------------------------ poses
def stance(gear):
    """The ready pose for each gear (what idle breathes around)."""
    p = {
        'pel': (0.0, 0.0, 28.5), 'yaw': 0.0, 'pitch': 0.04, 'nod': 0.0, 'breath': 0.0,
        'footR': (1.8, -3.8, 2.4), 'footL': (-1.6, 3.9, 2.4),
        'handR': (1.5, -6.6, 24.0), 'handL': (0.2, 6.8, 24.5),
        'tail': 0.0, 'blade': math.pi * 0.93, 'flash': 0.0, 'glow': 0.0,
        'gun': None,
    }
    if gear == 'fists':
        p.update(pel=(0.0, 0.0, 27.0), pitch=0.12, footR=(3.5, -4.2, 2.4), footL=(-2.8, 4.4, 2.4),
                 handR=(6.5, -3.0, 39.0), handL=(5.0, 3.6, 41.0), yaw=0.12)
    elif gear == 'blades':
        p.update(pel=(0.0, 0.0, 26.5), pitch=0.16, footR=(3.8, -4.4, 2.4), footL=(-3.2, 4.6, 2.4),
                 handR=(6.0, -5.0, 34.0), handL=(3.5, 5.6, 35.0), yaw=0.1)
    elif gear in ('shotgun', 'machinegun', 'sniper'):
        # Low ready: muzzle tipped down, stock under the arm.
        p.update(gun={'grip': (6.5, -4.0, 32.5), 'dir': norm((1.0, -0.05, -0.18)), 'kick': 0.0, 'pump': 0.0},
                 footR=(2.6, -3.8, 2.4), footL=(-2.2, 4.0, 2.4))
    elif gear == 'hacking':
        p.update(handR=(2.5, -6.4, 25.0), handL=(0.5, 6.8, 25.0), glow=0.15)
    return p


def aim_gun(p, height=41.0, kick=0.0, up=0.0):
    g = dict(p['gun'])
    g['grip'] = (5.2 - kick, -2.6, height + up * 0.6)
    g['dir'] = norm((1.0, 0.04, up))
    g['kick'] = kick
    p['gun'] = g
    return p


def anim_pose(gear, name, t):
    base = stance(gear)
    tau = 2 * math.pi
    s = math.sin(tau * t)
    c = math.cos(tau * t)
    if name == 'idle':
        p = dict(base)
        p['breath'] = 0.55 + 0.55 * s
        p['pel'] = add(base['pel'], (0.0, 0.45 * c, -0.25 * s))
        p['handR'] = add(base['handR'], (0.2 * c, 0.0, 0.45 * s))
        p['handL'] = add(base['handL'], (-0.2 * c, 0.0, 0.5 * math.sin(tau * t + 0.8)))
        p['nod'] = 0.03 * math.sin(tau * t + 1.2)
        p['tail'] = 0.25 * math.sin(tau * t + 0.5)
        if p['gun']:
            g = dict(p['gun'])
            g['grip'] = add(g['grip'], (0.0, 0.0, 0.4 * s))
            p['gun'] = g
        if gear == 'hacking':
            p['glow'] = 0.15 + 0.1 * (s + 1)
        return p

    if name == 'walk':
        p = dict(base)
        stride = 5.0
        for side, ph in (('R', 0.0), ('L', math.pi)):
            a = tau * t + ph
            foot = base['foot' + side]
            p['foot' + side] = (foot[0] * 0.3 - stride * math.cos(a), foot[1], 2.4 + max(0.0, math.sin(a)) * 4.2)
        p['pel'] = add(base['pel'], (0.6, 0.0, -0.9 + 0.9 * abs(math.sin(tau * t))))
        p['pitch'] = base['pitch'] + 0.08
        p['yaw'] = base['yaw'] + 0.1 * math.cos(tau * t)
        p['tail'] = -1.6 - 1.0 * abs(math.sin(tau * t))
        p['breath'] = 0.4
        if not p['gun'] and gear not in ('fists', 'blades'):
            # Free arms swing against the legs.
            p['handR'] = add(base['handR'], (3.2 * math.cos(tau * t), 0.0, 0.8 * abs(math.cos(tau * t))))
            p['handL'] = add(base['handL'], (-3.2 * math.cos(tau * t), 0.0, 0.8 * abs(math.cos(tau * t))))
        else:
            p['handR'] = add(base['handR'], (0.8 * math.cos(tau * t), 0.0, 0.6 * math.sin(2 * tau * t)))
            p['handL'] = add(base['handL'], (-0.8 * math.cos(tau * t), 0.0, 0.6 * math.sin(2 * tau * t)))
            if p['gun']:
                g = dict(p['gun'])
                g['grip'] = add(g['grip'], (0.6, 0.0, -0.6 + 0.6 * abs(math.sin(tau * t))))
                p['gun'] = g
        return p

    if name == 'hit':
        k = math.sin(math.pi * min(1.0, t * 1.4))
        p = dict(base)
        p['pel'] = add(base['pel'], (-1.8 * k, 0.0, -0.8 * k))
        p['pitch'] = base['pitch'] - 0.32 * k
        p['nod'] = -0.25 * k
        p['handR'] = add(base['handR'], (-2.0 * k, -1.0 * k, 1.5 * k))
        p['handL'] = add(base['handL'], (-2.0 * k, 1.0 * k, 2.0 * k))
        p['tail'] = 1.2 * k
        if p['gun']:
            g = dict(p['gun'])
            g['grip'] = add(g['grip'], (-2.0 * k, 0.0, 1.0 * k))
            g['dir'] = norm(add(g['dir'], (0.0, 0.0, 0.5 * k)))
            p['gun'] = g
        return p

    if name == 'death':
        p = dict(base)
        a = seg(t, 0.0, 0.3)      # stagger back
        b = seg(t, 0.25, 0.6)     # knees give out
        f = seg(t, 0.55, 0.9)     # fall forward
        p['pel'] = (-2.0 * a + 2.5 * f, 0.0, mix(base['pel'][2], 15.0, b) - 11.0 * f)
        p['pitch'] = base['pitch'] - 0.3 * a + 0.6 * b + 0.8 * f
        p['nod'] = -0.3 * a + 0.4 * f
        p['footR'] = add(base['footR'], (-1.0 * b, 0.0, 0.0))
        p['footL'] = add(base['footL'], (-3.0 * b, 0.0, 0.0))
        p['handR'] = lerp(base['handR'], (12.0, -6.0, 1.8 + 8 * (1 - f)), max(b * 0.4, f))
        p['handL'] = lerp(base['handL'], (10.0, 7.0, 1.8 + 8 * (1 - f)), max(b * 0.4, f))
        p['tail'] = 2.0 * f
        p['glow'] = 0.0
        if p['gun']:
            g = dict(p['gun'])
            g['grip'] = lerp(g['grip'], (13.0, -6.5, 2.2), max(b * 0.4, f))
            g['dir'] = norm(lerp(g['dir'], (1.0, -0.3, 0.0), f))
            p['gun'] = g
            p['dropped'] = f > 0.5
        p['blade'] = math.pi * 0.93
        return p

    # ---------------------------------------------------------- attacks
    p = dict(base)
    if gear == 'fists':
        wind = seg(t, 0.0, 0.3)
        hit = seg(t, 0.3, 0.45)
        back = seg(t, 0.6, 1.0)
        k = hit * (1 - back)
        p['yaw'] = base['yaw'] + 0.3 * wind * (1 - hit) - 0.45 * k
        p['pel'] = add(base['pel'], (2.5 * k - 1.0 * wind * (1 - hit), 0.0, -1.0 * wind * (1 - back)))
        p['pitch'] = base['pitch'] + 0.12 * k
        p['footR'] = add(base['footR'], (3.0 * k, 0.0, 0.0))
        p['handR'] = add(base['handR'], (-3.0 * wind * (1 - hit) + 11.0 * k, 1.0 * k, -1.0 * wind + 1.5 * k))
        p['handL'] = add(base['handL'], (-2.5 * k, 0.0, -1.0 * k))
        p['flash'] = 1.0 if 0.38 <= t < 0.6 else 0.0
        return p
    if gear == 'blades':
        unfold = seg(t, 0.0, 0.22)
        rise = seg(t, 0.05, 0.3)
        cut = seg(t, 0.3, 0.5)
        back = seg(t, 0.65, 1.0)
        p['blade'] = mix(math.pi * 0.93, 0.15, unfold * (1 - back))
        up = rise * (1 - cut)
        down = cut * (1 - back)
        p['handR'] = add(base['handR'], (-1.0 * up + 9.0 * down, 0.5 * up + 2.5 * down, 14.0 * up - 8.0 * down))
        p['handL'] = add(base['handL'], (-1.5 * up + 8.0 * down, -0.5 * up - 3.0 * down, 13.0 * up - 7.0 * down))
        p['pitch'] = base['pitch'] - 0.15 * up + 0.35 * down
        p['pel'] = add(base['pel'], (3.0 * down, 0.0, 1.0 * up - 1.5 * down))
        p['footR'] = add(base['footR'], (3.0 * down, 0.0, 0.0))
        p['flash'] = 1.0 if 0.36 <= t < 0.62 else 0.0
        return p
    if gear in ('shotgun', 'machinegun', 'sniper'):
        raise_ = seg(t, 0.0, 0.22) * (1 - seg(t, 0.8, 1.0))
        p = blend(p, aim_gun(dict(p), 41.0 if gear != 'sniper' else 43.0), raise_)
        shots = {'shotgun': [0.3], 'machinegun': [0.28, 0.43, 0.58], 'sniper': [0.42]}[gear]
        kick_amt = {'shotgun': 2.6, 'machinegun': 1.0, 'sniper': 3.2}[gear]
        kick = 0.0
        flash = 0.0
        for st in shots:
            if st <= t < st + 0.13:
                kick = max(kick, kick_amt * (1 - (t - st) / 0.13))
            if st <= t < st + 0.07:
                flash = 1.0
        if raise_ > 0.5:
            g = dict(p['gun'])
            g['grip'] = add(g['grip'], (-kick, 0.0, 0.2 * kick))
            g['dir'] = norm(add(g['dir'], (0.0, 0.0, 0.12 * kick)))
            g['kick'] = kick
            if gear == 'shotgun':
                g['pump'] = math.sin(math.pi * seg(t, 0.5, 0.75))
            p['gun'] = g
        p['pitch'] = base['pitch'] - 0.05 * kick
        p['flash'] = flash
        return p
    if gear == 'hacking':
        lift = seg(t, 0.0, 0.28) * (1 - seg(t, 0.8, 1.0))
        p['handR'] = lerp(base['handR'], (11.0, -2.0, 41.0), lift)
        p['handL'] = lerp(base['handL'], (2.0, 6.0, 37.0), lift * 0.6)
        p['nod'] = -0.08 * lift
        p['glow'] = 0.2 + 0.8 * lift * (0.75 + 0.25 * math.sin(t * 40))
        p['flash'] = 1.0 if 0.55 <= t < 0.72 else 0.0
        p['pitch'] = base['pitch'] - 0.05 * lift
        return p
    return p


# ------------------------------------------------------------------ drawing
def draw(gear, pose, cam):
    P = pose
    pel = P['pel']
    parts = []
    br = P['breath']

    def T(o):
        q = add(pel, o)
        q = rot_yaw(q, pel, P['yaw'])
        return rot_pitch(q, pel, P['pitch'])

    fwd = norm(sub(T((1, 0, 0)), T((0, 0, 0))))
    left = norm(sub(T((0, 1, 0)), T((0, 0, 0))))
    up = norm(sub(T((0, 0, 1)), T((0, 0, 0))))
    shR, shL = T((0.0, -6.6, 15.4 + br)), T((0.0, 6.6, 15.4 + br))
    neck = T((0.3, 0.0, 17.6 + br * 0.7))
    chest = T((0.2, 0.0, 11.0 + br * 0.6))
    waist = T((0.0, 0.0, 4.0))
    headC = rot_pitch(T((0.7, 0.0, 23.2 + br * 0.4)), neck, P['nod'])
    hfwd = norm(sub(rot_pitch(add(headC, fwd), headC, P['nod']), headC))
    hipR = rot_yaw(add(pel, (0, -3.3, 0)), pel, P['yaw'] * 0.3)
    hipL = rot_yaw(add(pel, (0, 3.3, 0)), pel, P['yaw'] * 0.3)
    coat = HACKCOAT if gear == 'hacking' else COAT

    # ---- legs (knees bend forward)
    for side, hip, foot in (('R', hipR, P['footR']), ('L', hipL, P['footL'])):
        knee = ik(hip, foot, 14.0, 13.5, (1.0, 0.0, 0.15))
        g = 'leg' + side
        toe = add(foot, (4.6, 0.0, -1.6))
        parts.append(capsule(cam, foot, toe, 2.5, 2.1, BOOT, g))
        parts.append(capsule(cam, knee, foot, 2.7, 2.3, PANTS, g))
        parts.append(capsule(cam, hip, knee, 3.4, 2.8, PANTS, g))
        parts.append(blob(cam, add(knee, (1.2, 0, 0.3)), 2.1, 2.3, PLATE, g, bias=0.2))
        parts.append(dots(cam, [add(foot, (2.5, 0.0, 1.0))], CYAN_D, bias=0.3))

    # ---- coat tails behind the legs (sway with walk/hit)
    sway = P['tail']
    zb = lambda q: (q[0], q[1], max(0.6, q[2]))
    tl = [add(add(waist, mul(left, 5.0)), mul(fwd, -2.5)), add(add(waist, mul(left, -5.0)), mul(fwd, -2.5)),
          zb(add(pel, (-3.6 + sway * 0.6 - abs(sway), -6.0, -16.5))),
          zb(add(pel, (-3.6 + sway * 0.6 - abs(sway), 6.0, -16.5)))]
    parts.append(poly(cam, tl, coat, 'tail', bias=-0.5))

    # ---- torso
    parts.append(capsule(cam, hipR, hipL, 3.7, 3.7, PANTS, 'torso'))
    parts.append(capsule(cam, waist, chest, 5.0, 6.0, coat, 'torso'))
    parts.append(capsule(cam, add(shR, mul(left, 1.4)), add(shL, mul(left, -1.4)), 5.0, 5.0, coat, 'torso', bias=0.1))
    # belt with a pouch
    parts.append(capsule(cam, add(waist, add(mul(left, -4.6), (0, 0, -2.6))), add(waist, add(mul(left, 4.6), (0, 0, -2.6))),
                         1.4, 1.4, PLATE, 'torso', bias=0.6))
    if cam.front:
        plate = [add(chest, add(mul(fwd, 5.2), add(mul(left, -3.2), mul(up, 4.0)))),
                 add(chest, add(mul(fwd, 5.2), add(mul(left, 2.4), mul(up, 4.2)))),
                 add(chest, add(mul(fwd, 5.0), add(mul(left, 2.0), mul(up, -2.0)))),
                 add(chest, add(mul(fwd, 5.0), add(mul(left, -2.8), mul(up, -2.4))))]
        parts.append(poly(cam, plate, PLATE if gear != 'hacking' else HACKCOAT, 'torso', bias=4.0,
                          edge='8494b0' if gear != 'hacking' else '8a5cff'))
        lights = [add(chest, add(mul(fwd, 5.6), add(mul(left, -0.4), mul(up, k)))) for k in (-3.6, -5.0, -6.4)]
        parts.append(dots(cam, lights, CYAN if gear != 'hacking' else PURPLE, bias=5))
    else:
        # spine of the cyber-skeleton glowing through the coat
        spine = [add(chest, add(mul(fwd, -5.6), mul(up, k))) for k in (4.0, 2.0, 0.0, -2.0, -4.0)]
        parts.append(dots(cam, spine, CYAN if gear != 'hacking' else PURPLE, bias=5))

    # ---- long coat, open at the front; the flaps follow the legs
    lining = 'a0186e' if gear != 'hacking' else '7a4dff'
    for sgn, side in ((1, 'L'), (-1, 'R')):
        swing = 0.35 * (P['foot' + side][0] - stance(gear)['foot' + side][0])
        top_in = T((5.2, 1.0 * sgn, 13.0))
        top_out = T((3.0, 6.6 * sgn, 14.5))
        bot_out = zb(add(pel, (2.6 + swing, 6.9 * sgn, -17.0)))
        bot_in = zb(add(pel, (4.2 + swing, 1.6 * sgn, -17.0)))
        parts.append(poly(cam, [top_in, top_out, bot_out, bot_in], coat, 'flap' + side, bias=-1.5))
        parts.append(line3(cam, top_in, bot_in, lining, bias=-1.3))

    # high collar
    parts.append(capsule(cam, add(neck, add(mul(left, -3.0), add(mul(fwd, -0.4), (0, 0, 0.8)))),
                         add(neck, add(mul(left, 3.0), add(mul(fwd, -0.4), (0, 0, 0.8)))), 2.7, 2.7, coat, 'collar', bias=0.5))

    # ---- head: deep hood, face in shadow, glowing visor and respirator
    parts.append(capsule(cam, neck, headC, 2.0, 2.0, MASK, 'head'))
    parts.append(blob(cam, add(add(headC, mul(hfwd, -0.9)), (0, 0, 0.7)), 5.0, 5.6, coat, 'head'))
    if cam.front:
        face = add(headC, mul(hfwd, 2.3))
        parts.append(blob(cam, add(face, (0, 0, -0.3)), 3.0, 3.7, SHADOW, 'head', bias=1.0))
        eye = add(add(headC, mul(hfwd, 3.6)), (0, 0, 0.6))
        parts.append(line3(cam, add(eye, mul(left, -2.2)), add(eye, mul(left, 1.6)), CYAN, bias=3))
        parts.append(dots(cam, [add(eye, mul(left, -1.3))], 'e8ffff', bias=3.5))
        resp = add(add(headC, mul(hfwd, 3.6)), (0, 0, -2.3))
        parts.append(blob(cam, resp, 1.7, 1.2, MASK, 'head', bias=2.5))
        parts.append(dots(cam, [add(resp, mul(left, -0.6))], CYAN_D, bias=3))
    else:
        parts.append(line3(cam, add(headC, add(mul(hfwd, -5.6), (0, 0, 3.5))), add(headC, add(mul(hfwd, -5.0), (0, 0, -3.0))),
                           coat['ramp'][0], bias=0.5))
    if gear == 'hacking':
        # antenna implant and neural cables down the back
        ant0 = add(add(headC, mul(hfwd, -2.5)), (0, 0, 3.0))
        parts.append(line3(cam, ant0, add(ant0, (-2.0, 1.0, 6.0)), '8fa3c7', bias=0.2, group='head', outline=True))
        parts.append(dots(cam, [add(ant0, (-2.0, 1.0, 6.0))], MAGENTA, bias=0.4))
        for o in (-1.5, 1.5):
            parts.append(line3(cam, add(headC, add(mul(hfwd, -3.5), mul(left, o))),
                               add(neck, add(mul(fwd, -4.5), add(mul(left, o * 2.2), (0, 0, -6)))), '7a4dff', bias=-0.3))

    # ---- arms
    def arm(side, sh, hand, pole, sleeve, fore, fore_r, hand_r, hand_mat):
        el = ik(sh, hand, 10.5, 10.0, pole)
        g = 'arm' + side
        parts.append(capsule(cam, sh, el, 2.6, 2.3, sleeve, g))
        parts.append(capsule(cam, el, hand, fore_r[0], fore_r[1], fore, g))
        parts.append(blob(cam, hand, hand_r, hand_r, hand_mat, g, bias=hand_bias.get(side, 0.2)))
        return el

    fists = gear == 'fists'
    hand_bias = {'R': 7.5} if P.get('gun') and not P.get('dropped') else {}
    fore_r = (3.0, 3.5) if fists else (2.3, 2.0)
    hand_r = 2.9 if fists else 1.9
    poleR = (-0.4, -0.6, -1.0)
    poleL = (-0.4, 0.6, -1.0)
    gun = P.get('gun')
    handR, handL = P['handR'], P['handL']
    if gun and not P.get('dropped'):
        handR = gun['grip']
        reach = {'shotgun': 6.5, 'machinegun': 7.5, 'sniper': 8.5}[gear] - 2.6 * gun.get('pump', 0.0)
        handL = add(add(gun['grip'], mul(gun['dir'], reach)), (0, 0, -1.1))
        poleR = (-0.5, -0.6, -1.0)
        poleL = (0.0, 0.5, -1.0)
    elR = arm('R', shR, handR, poleR, coat, GAUNT if fists else PLATE, fore_r, hand_r, GAUNT if fists else MASK)
    elL = arm('L', shL, handL, poleL, coat, GAUNT if fists else coat, fore_r, hand_r, GAUNT if fists else MASK)
    # armoured shoulders
    for sh, sgn, g in ((shR, -1, 'armR'), (shL, 1, 'armL')):
        parts.append(blob(cam, add(sh, add(mul(left, 0.9 * sgn), (0, 0, 1.0))), 3.7, 2.8, PLATE, g, bias=0.4))
    if fists:
        for el, hd in ((elR, handR), (elL, handL)):
            parts.append(dots(cam, [lerp(el, hd, 0.15)], ORANGE, bias=1.5))
            parts.append(dots(cam, [lerp(el, hd, 0.55)], 'ffe14d', bias=1.5))
        if P['flash']:
            parts.append(dots(cam, [add(handR, (2.5, 0, 0.5)), add(handR, (3.5, 0, 2)), add(handR, (3.5, 0, -1.5)),
                                    add(handR, (4.5, 0, 0.5))], 'fff2c0', bias=8))

    if gear == 'blades':
        for side, el, hd in (('R', elR, handR), ('L', elL, handL)):
            fdir = norm(sub(hd, el))
            outer = norm(cross(fdir, (0, 1 if side == 'L' else -1, 0)))
            if dot(outer, (0, 0, 1)) < 0:
                outer = mul(outer, -1)
            ang = P['blade']
            bdir = norm(add(mul(fdir, math.cos(ang)), mul(outer, math.sin(ang))))
            side_v = norm(cross(bdir, (0, 1, 0))) if abs(bdir[1]) < 0.9 else (1, 0, 0)
            base = add(hd, mul(fdir, -1.5))
            L = 17.0
            pts = [add(base, mul(side_v, 1.7)), add(add(base, mul(bdir, L * 0.55)), mul(side_v, 2.4)),
                   add(base, mul(bdir, L)), add(add(base, mul(bdir, L * 0.5)), mul(side_v, -0.9)),
                   add(base, mul(side_v, -1.2))]
            bias = 1.0 if side == 'R' else -0.5
            parts.append(poly(cam, pts, STEEL, 'blade' + side, bias=bias, edge='ffffff'))
            parts.append(line3(cam, pts[1], pts[2], MAGENTA, bias=bias + 0.2))
            parts.append(line3(cam, pts[0], pts[1], MAGENTA, bias=bias + 0.2))
            parts.append(capsule(cam, lerp(el, hd, 0.35), lerp(el, hd, 0.95), 2.6, 2.4, PLATE, 'arm' + side, bias=0.3))
            parts.append(dots(cam, [lerp(el, hd, 0.6)], MAGENTA, bias=1.2))
        if P['flash']:
            # slash trail
            parts.append(line3(cam, (14, -4, 44), (17, 2, 24), 'ffd6f6', bias=9))
            parts.append(line3(cam, (13, 3, 45), (18, -3, 25), 'ffd6f6', bias=9))

    if gun:
        parts.extend(draw_gun(cam, gear, gun, P['flash']))

    if gear == 'hacking':
        parts.append(dots(cam, [lerp(elR, handR, 0.5), lerp(elR, handR, 0.7)], PURPLE, bias=1.2))
        if P['glow'] > 0.3:
            # holographic hex in front of the palm, brighter as it charges
            c0 = add(handR, (3.5, 0.0, 0.5))
            r = 2.0 + 2.2 * P['glow']
            ring = [add(c0, (0, r * math.cos(a), r * math.sin(a))) for a in [i * math.pi / 3 for i in range(6)]]
            col = PURPLE if P['glow'] < 0.8 else 'e6d8ff'
            for i in range(6):
                parts.append(line3(cam, ring[i], ring[(i + 1) % 6], col, bias=9))
            parts.append(dots(cam, [c0], CYAN, bias=10))
            if P['flash']:
                parts.append(line3(cam, c0, add(c0, (12, 0, 1)), 'e6d8ff', bias=10))
                parts.append(line3(cam, add(c0, (3, 0, 0)), add(c0, (9, 0, 3)), CYAN, bias=10))

    return compose(parts)


def draw_gun(cam, gear, g, flash):
    parts = []
    G, A = g['grip'], g['dir']
    U = norm(sub((0, 0, 1), mul(A, A[2])))
    S = norm(cross(A, U))
    spec = {
        'shotgun': dict(back=5.0, body=8.0, barrel=13.5, h=1.6, br=1.1),
        'machinegun': dict(back=5.5, body=10.0, barrel=16.0, h=1.9, br=0.9),
        'sniper': dict(back=6.5, body=10.0, barrel=21.0, h=1.4, br=0.7),
    }[gear]

    def at(f, u=0.0, s=0.0):
        return add(G, add(mul(A, f), add(mul(U, u), mul(S, s))))
    bias = 6.0
    stock_mat = WOOD if gear == 'shotgun' else GUNM
    parts.append(poly(cam, [at(-spec['back'], 1.0), at(0, 1.4), at(0, -1.2), at(-spec['back'], -1.8)], stock_mat, 'gun', bias=bias))
    parts.append(poly(cam, [at(-0.5, spec['h']), at(spec['body'], spec['h']), at(spec['body'], -spec['h'] * 0.6),
                            at(-0.5, -spec['h'])], GUNM, 'gun', bias=bias, edge='465473'))
    parts.append(capsule(cam, at(spec['body'] - 0.5, 0.6), at(spec['barrel'], 0.6), spec['br'], spec['br'] * 0.9, GUNM, 'gun', bias=bias))
    if gear == 'shotgun':
        parts.append(capsule(cam, at(spec['body'] - 0.5, -0.9), at(spec['barrel'] - 1.0, -0.9), 0.9, 0.9, GUNM, 'gun', bias=bias))
        pump_f = 6.5 - 2.6 * g.get('pump', 0.0)
        parts.append(capsule(cam, at(pump_f - 1.6, -1.3), at(pump_f + 1.6, -1.3), 1.3, 1.3, M(['3a1a06', '6b3410', 'ff7a1a', 'ff9a2b', 'ffc070']), 'gun', bias=bias + 0.1))
        parts.append(dots(cam, [at(1.0, -2.6), at(2.2, -2.6), at(3.4, -2.6)], 'ff3355', bias=bias + 0.3))
    elif gear == 'machinegun':
        parts.append(blob(cam, at(4.5, -3.4), 2.6, 2.6, DRUM, 'gun', bias=bias + 0.2))
        parts.append(capsule(cam, at(spec['body'], 0.6), at(spec['body'] + 4.0, 0.6), 1.6, 1.6, GUNM, 'gun', bias=bias))  # shroud
        parts.append(dots(cam, [at(spec['body'] + 1.0, 0.6), at(spec['body'] + 2.5, 0.6)], '06070b', bias=bias + 0.3))
        parts.append(dots(cam, [at(6.0, spec['h'] + 0.6)], CYAN, bias=bias + 0.3))
    elif gear == 'sniper':
        parts.append(capsule(cam, at(1.0, spec['h'] + 1.6), at(7.0, spec['h'] + 1.6), 1.3, 1.3, GUNM, 'gun', bias=bias + 0.2))
        parts.append(dots(cam, [at(7.4, spec['h'] + 1.6)], CYAN, bias=bias + 0.4))
        parts.append(dots(cam, [at(spec['barrel'] - 3, 0.6 + 2.0)], 'ff3355', bias=bias + 0.4))
        parts.append(line3(cam, at(spec['body'] + 1, -1.0), at(spec['body'] + 1.6, -5.0), '1c2230', bias=bias - 0.2))
    if flash:
        tip = at(spec['barrel'] + 1.0, 0.6)
        big = 1.0 if gear != 'machinegun' else 0.6
        parts.append(blob(cam, add(tip, mul(A, 1.5 * big)), 2.6 * big, 2.0 * big, M(['ff9a2b'] * 2 + ['ffe14d'] * 2 + ['fff6c8']), None, line=False, bias=12))
        parts.append(line3(cam, tip, add(tip, mul(A, 6 * big)), 'fff6c8', bias=12.5))
    return parts


# ------------------------------------------------------------------ build
def build(gear):
    rows = []
    for view, psi in VIEWS.items():
        cam = Camera(psi)
        for name, n in ANIMS:
            rows.append([draw(gear, anim_pose(gear, name, i / n if name not in ('hit', 'death') else i / (n - 1)), cam)
                         for i in range(n)])
    return rows


def main():
    prev = sys.argv[1] if len(sys.argv) > 1 else None
    for gear in GEARS:
        rows = build(gear)
        px = sheet(rows)
        write_png(f'units/player_{gear}.png', px)
        if prev:
            # 4x preview of the sheet for checking by eye
            big = []
            for row in px:
                r = []
                for p in row:
                    q = p if p[3] else (22, 14, 34, 255)
                    r.extend([q] * 4)
                for _ in range(4):
                    big.append(r)
            import make_placeholders as mp
            old = mp.OUT
            mp.OUT = prev
            mp.write_png(f'hero_{gear}.png', big)
            mp.OUT = old
    print('hero sheets written:', ', '.join(GEARS))


if __name__ == '__main__':
    main()
