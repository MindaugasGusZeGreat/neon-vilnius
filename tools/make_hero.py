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
GUN_BACK = {'shotgun': 5.0, 'machinegun': 5.5, 'sniper': 7.0}
ANIMS = [('idle', 8), ('walk', 8), ('attack', 8), ('hit', 4), ('death', 8)]
GEARS = ['common', 'fists', 'blades', 'shotgun', 'machinegun', 'sniper', 'hacking']
# Which skeleton each look is built on (data/skeletons.js): the body tells the
# skeleton, the arms/gun tell the weapon.
SKEL = {'common': 'common', 'fists': 'chrome', 'blades': 'chrome', 'shotgun': 'ballistic',
        'machinegun': 'ballistic', 'sniper': 'ballistic', 'hacking': 'netrunner'}

# ------------------------------------------------------------------ materials
def M(ramp, rim=None):
    return {'ramp': ramp, 'rim': rim}


# Audit fix #3/#14: a slightly wider light range so the hero separates from the
# dark streets (was ['10131e', '212839', '333d56', '4a5878', '6a7ca2']).
# Batch E (#14): pushed further, darker darks and brighter lights, so the
# figure reads at 1:1 on any district colour.
COAT = M(['0b0e18', '222a40', '3c4866', '5b6d9a', '90a4d2'], '45d8f0')
PANTS = M(['0a0d14', '1a2030', '2b3448', '424f6e', '64749c'])
BOOT = M(['06070c', '12151e', '20263a', '343c54', '5a688c'])
PLATE = M(['10131c', '252b3c', '414c66', '66748f', '9aaac6'], '4fd8ec')
CHROME = M(['161a26', '3a4256', '6c7890', 'a6b4ca', 'e8f0ff'], '6fe8ff')
GAUNT = M(['0e1018', '262c3c', '465068', '6e7c98', 'aab8d0'], '4fd0e8')
MASK = M(['0b0d14', '1c2130', '30384c', '4a5674', '7282ac'], '3fb8cc')
HAIR = M(['08080c', '121119', '1d1b26', '2c2938', '403c52'])
STEEL = M(['1a1f2c', '485470', '8a99b6', 'c8d4ea', 'ffffff'])
GUNM = M(['0b0d14', '1f2533', '343e54', '52607e', '7f90b2'])
WOOD = M(['140c08', '24160e', '3a2416', '553522', '6e4a30'])
# Common skeleton: a cheap, unregistered street frame in a short work hoodie.
HOODIE = M(['0e1114', '242a30', '3c444c', '5a646e', '8a96a0'], '5fa8b4')
BONE = M(['14151a', '30323a', '545866', '80869a', 'b4bccc'])
HACKCOAT = M(['120a22', '221438', '342154', '4a3276', '66489c'], '8a5cff')
DRUM = M(['1a1406', '3a2e0e', '6b5a1a', 'a58e2a', 'e6c84a'])
SHADOW = M(['020205', '05060a', '090b11', '0e1119', '151925'])
CYAN = '29f0ff'
CYAN_D = '1497a8'
MAGENTA = 'ff2bd6'
ORANGE = 'ff9a2b'
PURPLE = 'b48cff'
# Gear accent on the body (chest lights, spine, coat lining), in the gear's
# UI colour: melee pink, guns orange, hacking purple. The visor stays cyan (= you).
ACCENT = {'fists': ('ff2bd6', 'a0186e'), 'blades': ('ff2bd6', 'a0186e'),
          'shotgun': ('ff9a2b', 'a8561a'), 'machinegun': ('ff9a2b', 'a8561a'), 'sniper': ('ff9a2b', 'a8561a'),
          'hacking': ('b48cff', '7a4dff'), 'common': ('5fc8d4', '2a5a62')}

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


def kf(t, keys):
    """Value at time t from one key per frame (8 frames), linearly in between."""
    x = max(0.0, t) * len(keys)
    i = min(int(x), len(keys) - 1)
    j = min(i + 1, len(keys) - 1)
    return keys[i] + (keys[j] - keys[i]) * (x - i)


# Shooting stances: feet planted wide, right foot back, body bladed to the target.
STANCE_RIFLE = {'pel': (-0.5, 0.0, 26.5), 'footR': (-3.8, -4.8, 2.4), 'footL': (5.0, 4.2, 2.4), 'pitch': 0.14, 'yaw': -0.22}
# Sniper: down on the right knee, left foot planted forward.
STANCE_SNIPER = {'pel': (-0.5, 0.0, 17.5), 'footR': (-11.0, -4.2, 1.6), 'footL': (6.5, 4.0, 2.4), 'pitch': 0.12, 'yaw': -0.18}
BLADE_FOLD = math.pi * 0.84
BLADE_OPEN = 0.75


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
        'tail': 0.0, 'blade': math.pi * 0.84, 'flash': 0.0, 'glow': 0.0, 'charge': 0.0, 'impact': -1.0,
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
    elif gear == 'common':
        # pistol held low by the thigh
        p.update(handR=(3.0, -6.6, 24.0), handL=(0.0, 6.8, 25.0))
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
        p['blade'] = BLADE_FOLD
        return p

    # ---------------------------------------------------------- attacks
    # Attacks are keyframed per frame (8 frames, t = i/8): wind-up, strike, recover.
    p = dict(base)
    if gear == 'fists':
        # Lunge punch: twist away with the fist cocked by the hip, then drive the
        # whole body forward (step, hips, shoulder) into a fully extended arm.
        w = kf(t, [0.0, 0.7, 1.0, 1.0, 0.0, 0.0, 0.0, 0.0])
        k = kf(t, [0.0, 0.0, 0.0, 0.6, 1.0, 1.0, 0.45, 0.1])
        p['yaw'] = base['yaw'] - 0.65 * w + 0.7 * k
        p['pel'] = add(base['pel'], (-2.5 * w + 5.5 * k, 0.0, -1.8 * w - 1.2 * k))
        p['pitch'] = base['pitch'] - 0.12 * w + 0.32 * k
        p['footR'] = add(base['footR'], (-0.5 * w + 6.5 * k, 0.0, 0.0))
        p['footL'] = add(base['footL'], (-0.8 * w + 1.5 * k, 0.0, 0.0))
        p['handR'] = lerp(lerp(base['handR'], (-4.5, -8.0, 36.0), w), (34.0, -1.0, 43.0), k)
        p['handL'] = lerp(lerp(base['handL'], (9.0, 2.0, 43.0), w), (1.0, 4.5, 39.0), k)
        p['nod'] = 0.08 * w - 0.05 * k
        p['tail'] = -1.5 * k + 0.8 * w
        p['flash'] = 1.0 if 0.33 <= t < 0.6 else 0.0
        p['charge'] = w
        p['impact'] = (t - 0.5) if 0.5 <= t < 0.85 else -1.0
        return p
    if gear == 'blades':
        # Blades snap out, both arms rise high behind the shoulders, then a
        # full-body diagonal cut down through the target, and fold back.
        w = kf(t, [0.0, 0.6, 1.0, 1.0, 0.0, 0.0, 0.0, 0.0])
        k = kf(t, [0.0, 0.0, 0.0, 0.55, 1.0, 1.0, 0.4, 0.1])
        out = kf(t, [0.0, 0.8, 1.0, 1.0, 1.0, 1.0, 0.6, 0.2])
        p['blade'] = mix(BLADE_FOLD, BLADE_OPEN, out)
        p['yaw'] = base['yaw'] - 0.5 * w + 0.55 * k
        p['pitch'] = base['pitch'] - 0.22 * w + 0.48 * k
        p['pel'] = add(base['pel'], (-2.0 * w + 5.5 * k, 0.0, 1.0 * w - 3.0 * k))
        p['footR'] = add(base['footR'], (-0.5 * w + 6.5 * k, 0.0, 0.0))
        p['handR'] = lerp(lerp(base['handR'], (-2.5, -8.0, 53.0), w), (17.0, 2.5, 22.0), k)
        p['handL'] = lerp(lerp(base['handL'], (-1.0, 7.5, 52.0), w), (15.0, -2.0, 25.0), k)
        p['nod'] = -0.12 * w + 0.1 * k
        p['tail'] = -1.8 * k + 1.0 * w
        p['flash'] = 1.0 if 0.33 <= t < 0.7 else 0.0
        return p
    if gear in ('shotgun', 'machinegun', 'sniper'):
        # Plant the feet, bring the stock to the shoulder, aim down the sights,
        # fire with real recoil. The sniper drops to one knee.
        st = kf(t, [0.0, 0.7, 1.0, 1.0, 1.0, 1.0, 1.0, 0.5])
        aim = STANCE_SNIPER if gear == 'sniper' else STANCE_RIFLE
        for key in ('pel', 'footR', 'footL'):
            p[key] = lerp(base[key], aim[key], st)
        p['pitch'] = mix(base['pitch'], aim['pitch'], st)
        p['yaw'] = mix(base['yaw'], aim['yaw'], st)
        p['nod'] = 0.14 * st
        p['breath'] = 0.3
        shots = {'shotgun': [0.375], 'machinegun': [0.375, 0.5, 0.625], 'sniper': [0.5]}[gear]
        kick_amt = {'shotgun': 3.2, 'machinegun': 1.4, 'sniper': 3.6}[gear]
        kick = 0.0
        flash = 0.0
        for sh in shots:
            if sh <= t < sh + 0.2:
                kick = max(kick, kick_amt * (1 - (t - sh) / 0.2))
            if sh <= t < sh + 0.1:
                flash = 1.0
        g = dict(p['gun'])
        g['dir'] = norm(lerp(g['dir'], norm((1.0, 0.07, 0.03 + 0.09 * kick)), st))
        g['mount'] = st
        g['kick'] = kick
        if gear == 'shotgun':
            g['pump'] = math.sin(math.pi * seg(t, 0.55, 0.8))
        g['ages'] = [t - sh for sh in shots if t >= sh]
        g['laser'] = gear == 'sniper' and 0.12 < t < shots[0]
        p['gun'] = g
        p['pitch'] -= 0.04 * kick
        p['pel'] = add(p['pel'], (-0.4 * kick, 0.0, 0.0))
        p['flash'] = flash
        return p
    if gear == 'common':
        # Snap the pistol up to eye level, one shot with a hard kick, lower.
        up = kf(t, [0.0, 0.7, 1.0, 1.0, 1.0, 0.9, 0.5, 0.15])
        kick = kf(t, [0.0, 0.0, 0.0, 1.0, 0.4, 0.1, 0.0, 0.0])
        p['handR'] = add(lerp(base['handR'], (25.0, -2.0, 42.0), up), (-3.0 * kick, 0.0, 2.0 * kick))
        p['handL'] = lerp(base['handL'], (6.0, 2.0, 33.0), up * 0.7)
        p['yaw'] = base['yaw'] - 0.25 * up
        p['nod'] = 0.06 * up
        p['flash'] = 1.0 if 0.375 <= t < 0.5 else 0.0
        p['pistol'] = up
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
    coat = HACKCOAT if gear == 'hacking' else HOODIE if gear == 'common' else COAT
    skel = SKEL[gear]
    cheap = skel == 'common'

    # ---- legs (knees bend forward)
    for side, hip, foot in (('R', hipR, P['footR']), ('L', hipL, P['footL'])):
        knee = ik(hip, foot, 14.0, 13.5, (1.0, 0.0, 0.15))
        g = 'leg' + side
        toe = add(foot, (4.6, 0.0, -1.6))
        parts.append(capsule(cam, foot, toe, 2.5, 2.1, BOOT, g))
        parts.append(capsule(cam, knee, foot, 2.7, 2.3, PANTS, g))
        parts.append(capsule(cam, hip, knee, 3.4, 2.8, PANTS, g))
        parts.append(blob(cam, add(knee, (1.2, 0, 0.3)), 2.1, 2.3, CHROME if skel == 'chrome' else BONE if cheap else PLATE, g, bias=0.2))
        if cheap:
            # the bare frame shows through torn trousers at the shin
            parts.append(line3(cam, lerp(knee, foot, 0.25), lerp(knee, foot, 0.7), '80869a', bias=0.6))
        parts.append(dots(cam, [add(foot, (2.5, 0.0, 1.0))], CYAN_D, bias=0.3))

    # ---- coat tails behind the legs (sway with walk/hit)
    sway = P['tail']
    zb = lambda q: (q[0], q[1], max(0.6, q[2]))
    tl = [add(add(waist, mul(left, 5.0)), mul(fwd, -2.5)), add(add(waist, mul(left, -5.0)), mul(fwd, -2.5)),
          zb(add(pel, (-3.6 + sway * 0.6 - abs(sway), -6.0, -16.5))),
          zb(add(pel, (-3.6 + sway * 0.6 - abs(sway), 6.0, -16.5)))]
    if not cheap:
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
        parts.append(dots(cam, lights, ACCENT[gear][0], bias=5))
    else:
        # spine of the cyber-skeleton glowing through the coat
        spine = [add(chest, add(mul(fwd, -5.6), mul(up, k))) for k in (4.0, 2.0, 0.0, -2.0, -4.0)]
        parts.append(dots(cam, spine, ACCENT[gear][0], bias=5))

    # ---- long coat, open at the front; the flaps follow the legs
    # (the common skeleton wears a short hoodie instead: a hem at the hips)
    lining = ACCENT[gear][1]
    if cheap:
        parts.append(capsule(cam, add(waist, add(mul(left, -5.2), (0, 0, -0.5))), add(waist, add(mul(left, 5.2), (0, 0, -0.5))),
                             2.0, 2.0, coat, 'torso', bias=0.3))
    for sgn, side in (() if cheap else ((1, 'L'), (-1, 'R'))):
        swing = 0.35 * (P['foot' + side][0] - stance(gear)['foot' + side][0])
        top_in = T((5.2, 1.0 * sgn, 13.0))
        top_out = T((3.0, 6.6 * sgn, 14.5))
        bot_out = zb(add(pel, (2.6 + swing, 6.9 * sgn, -17.0)))
        bot_in = zb(add(pel, (4.2 + swing, 1.6 * sgn, -17.0)))
        parts.append(poly(cam, [top_in, top_out, bot_out, bot_in], coat, 'flap' + side, bias=-1.5))
        parts.append(line3(cam, top_in, bot_in, lining, bias=-1.3))
        # glowing hem trim in the gear colour (#14: gear-coloured parts that
        # read at game size from front and back)
        parts.append(line3(cam, bot_out, bot_in, ACCENT[gear][0], bias=-1.0))
        parts.append(line3(cam, add(bot_out, (0, 0, 1.2)), add(bot_in, (0, 0, 1.2)), ACCENT[gear][1], bias=-1.0))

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
        if skel == 'ballistic':
            # smart-optics monocle over the right eye
            parts.append(blob(cam, add(eye, add(mul(left, -2.4), mul(hfwd, 0.6))), 1.3, 1.3,
                              M(['5a2a06', 'a8561a', ORANGE, 'ffc070', 'fff2c0']), 'head', bias=4))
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
    if gun and not P.get('dropped') and gun.get('mount', 0) > 0:
        # Stock in the shoulder pocket, gun along the cheek; recoil pushes it back.
        gun = dict(gun)
        butt = add(shR, add(mul(left, 2.2), (0.6, 0.0, -0.4)))
        on_shoulder = add(butt, mul(gun['dir'], GUN_BACK[gear]))
        gun['grip'] = add(lerp(gun['grip'], on_shoulder, gun['mount']), mul(gun['dir'], -0.8 * gun.get('kick', 0.0)))
        P['gun'] = gun
    if gun and not P.get('dropped'):
        handR = gun['grip']
        reach = {'shotgun': 6.5, 'machinegun': 7.5, 'sniper': 8.5}[gear] - 2.6 * gun.get('pump', 0.0)
        handL = add(add(gun['grip'], mul(gun['dir'], reach)), (0, 0, -1.1))
        poleR = (-0.5, -0.6, -1.0)
        poleL = (0.0, 0.5, -1.0)
    foreR = GAUNT if fists else BONE if cheap else PLATE
    foreL = GAUNT if fists else BONE if cheap else coat
    elR = arm('R', shR, handR, poleR, coat, foreR, fore_r, hand_r, GAUNT if fists else BONE if cheap else MASK)
    elL = arm('L', shL, handL, poleL, coat, foreL, fore_r, hand_r, GAUNT if fists else BONE if cheap else MASK)
    # armoured shoulders
    for sh, sgn, g in ((shR, -1, 'armR'), (shL, 1, 'armL')):
        if cheap:
            continue  # no armour on the cheap frame
        if skel == 'chrome':
            # heavy chrome pauldrons with a pink seam
            parts.append(blob(cam, add(sh, add(mul(left, 1.1 * sgn), (0, 0, 1.4))), 4.5, 3.4, CHROME, g, bias=0.4))
            parts.append(dots(cam, [add(sh, add(mul(left, 1.1 * sgn), (0.6, 0, 3.4)))], MAGENTA, bias=0.8))
        else:
            parts.append(blob(cam, add(sh, add(mul(left, 0.9 * sgn), (0, 0, 1.0))), 3.7, 2.8, PLATE, g, bias=0.4))
    if skel == 'ballistic' and not cam.front:
        # stabiliser rig on the back: two struts from shoulders to the hips
        for sgn in (-1, 1):
            parts.append(line3(cam, add(add(chest, mul(fwd, -5.4)), add(mul(left, 3.0 * sgn), mul(up, 4.0))),
                               add(add(waist, mul(fwd, -4.6)), mul(left, 2.4 * sgn)), '7f90b2', bias=5))
        parts.append(dots(cam, [add(chest, add(mul(fwd, -5.8), mul(up, 4.6)))], ORANGE, bias=5.5))
    pulse = 0.5 + 0.5 * math.sin(P.get('t', 0.0) * 2 * math.pi * 2)
    geo = P.setdefault('_geo', {})
    if fists:
        # Gorilla gauntlets: hydraulic pistons, elbow servo, heat vents, knuckle plates.
        for side, el, hd in (('R', elR, handR), ('L', elL, handL)):
            g = 'arm' + side
            fdir = norm(sub(hd, el))
            perp = norm(cross(fdir, (0, 0, 1))) if abs(fdir[2]) < 0.95 else (0, 1, 0)
            upv = norm(cross(perp, fdir))
            for o in (-1.3, 1.3):
                pa = add(lerp(el, hd, 0.05), add(mul(perp, o), mul(upv, 3.0)))
                pb = add(lerp(el, hd, 0.7), add(mul(perp, o), mul(upv, 2.8)))
                parts.append(capsule(cam, pa, pb, 0.9, 0.8, CHROME, g, bias=0.6))
            parts.append(blob(cam, el, 2.5, 2.5, GAUNT, g, bias=0.5))
            parts.append(dots(cam, [el], ORANGE, bias=1.0))
            heat = max(P['charge'], 0.25 + 0.25 * pulse, 1.0 if P['flash'] and side == 'R' else 0.0)
            vent = 'fff2c0' if heat > 0.85 else 'ffe14d' if heat > 0.6 else ORANGE if heat > 0.35 else 'a0400e'
            parts.append(dots(cam, [add(lerp(el, hd, k), mul(upv, -3.0)) for k in (0.3, 0.45, 0.6)], vent, bias=1.5))
            parts.append(dots(cam, [add(lerp(el, hd, k), add(mul(upv, -3.0), mul(perp, 0.9))) for k in (0.3, 0.45, 0.6)], vent, bias=1.5))
            kc = add(hd, mul(fdir, 2.2))
            parts.append(capsule(cam, add(kc, mul(perp, -2.6)), add(kc, mul(perp, 2.6)), 1.6, 1.6, CHROME, g, bias=1.0))
            parts.append(dots(cam, [add(kc, add(mul(fdir, 1.7), mul(perp, o))) for o in (-1.8, -0.6, 0.6, 1.8)], 'ffffff', bias=1.4))
            geo['fist' + side] = kc
            geo['fdir' + side] = (fdir, perp, upv)
        if P['impact'] >= 0:
            # Shockwave ring around the fist, sparks and speed lines.
            kc = geo['fistR']
            fdir, perp, upv = geo['fdirR']
            age = P['impact'] / 0.33
            rad = 3.0 + 9.0 * age
            ring = [add(add(kc, mul(fdir, 2.0 + 4 * age)), add(mul(perp, rad * math.cos(a)), mul(upv, rad * math.sin(a))))
                    for a in [i * math.pi / 8 for i in range(16)]]
            col = 'fff2c0' if age < 0.4 else 'ffb02b' if age < 0.75 else 'a0400e'
            for i in range(16):
                parts.append(line3(cam, ring[i], ring[(i + 1) % 16], col, bias=11))
            if age < 0.5:
                parts.append(blob(cam, add(kc, mul(fdir, 2.5)), 3.4 - 2 * age, 3.4 - 2 * age,
                                  M(['ff9a2b', 'ffb02b', 'ffe14d', 'fff2c0', 'ffffff']), None, line=False, bias=12))
                for i in range(6):
                    a = i * math.pi / 3 + 0.4
                    d = add(mul(perp, math.cos(a)), mul(upv, math.sin(a)))
                    parts.append(line3(cam, add(kc, mul(d, 4 + 4 * age)), add(kc, add(mul(d, 7 + 6 * age), mul(fdir, 2))), 'ffe14d', bias=12))
        if P['charge'] > 0.4 and not P['flash']:
            # charging: sparks crackle around the gauntlet
            kc = geo['fistR']
            parts.append(dots(cam, [add(kc, (0.5, -2.5, 2.5)), add(kc, (-1.5, 2.0, 3.5)), add(kc, (1.0, 1.5, -2.5))], 'ffe14d', bias=12))

    if gear == 'blades':
        # Mantis blades: curved, serrated spine, glowing cutting edge, armoured sheath.
        hot = bool(P['flash'])
        for side, el, hd in (('R', elR, handR), ('L', elL, handL)):
            fdir = norm(sub(hd, el))
            outer = norm(cross(fdir, (0, 1 if side == 'L' else -1, 0)))
            if dot(outer, (0, 0, 1)) < 0:
                outer = mul(outer, -1)
            ang = P['blade']
            bdir = norm(add(mul(fdir, math.cos(ang)), mul(outer, math.sin(ang))))
            # Scythe: the blade arcs back down toward the arm; the cutting edge is
            # the inner (concave) side, the spine the outer side.
            n = sub(mul(outer, -1), mul(bdir, dot(mul(outer, -1), bdir)))
            n = norm(n) if dot(n, n) > 1e-6 else (0, 0, -1)
            base = add(lerp(el, hd, 0.8), mul(outer, 1.4))
            L = 24.0

            def cen(f, base=base, bdir=bdir, n=n):
                return add(base, add(mul(bdir, f), mul(n, 6.0 * (f / L) ** 2)))

            def prof(f):
                x = f / L
                return math.sin(math.pi * min(1.0, x ** 0.75)) if x < 1 else 0.0
            fs = [L * k / 8 for k in range(9)]
            edge = [add(cen(f), mul(n, 0.5 + 1.0 * prof(f))) for f in fs]
            back = [add(cen(f), mul(n, -(0.9 + 2.2 * prof(f)))) for f in fs]
            belly = edge
            spine = back[::-1]
            bias = 1.0 if side == 'R' else -0.5
            parts.append(poly(cam, belly + spine, STEEL, 'blade' + side, bias=bias, edge='ffffff'))

            def bp(f, sd, n=n):
                return add(cen(f), mul(n, -sd))
            # serrations on the spine
            parts.append(dots(cam, [bp(L * k, 3.0 * prof(L * k) + 0.6) for k in (0.25, 0.35, 0.45, 0.55, 0.65)], '8a99b6', bias=bias + 0.1))
            # glowing edge: outer magenta, hot white-pink core when cutting or pulsing
            edge_col = 'ffd6f6' if hot else (MAGENTA if pulse > 0.35 else 'c21aa0')
            for i in range(len(belly) - 1):
                parts.append(line3(cam, belly[i], belly[i + 1], MAGENTA, bias=bias + 0.2))
                inner_a = add(belly[i], mul(n, -0.8))
                inner_b = add(belly[i + 1], mul(n, -0.8))
                parts.append(line3(cam, inner_a, inner_b, edge_col, bias=bias + 0.25))
            # sheath + hinge + lights
            parts.append(capsule(cam, lerp(el, hd, 0.3), lerp(el, hd, 0.95), 2.7, 2.5, PLATE, 'arm' + side, bias=0.3))
            parts.append(blob(cam, base, 1.7, 1.7, CHROME, 'arm' + side, bias=bias + 0.3))
            parts.append(dots(cam, [lerp(el, hd, 0.5), lerp(el, hd, 0.7)], MAGENTA if pulse > 0.5 or hot else 'c21aa0', bias=1.2))
            if 0.5 < ang < 2.7:
                parts.append(dots(cam, [add(base, (0.5, 0.5, 1.5)), add(base, (-1.0, -0.5, 2.5)), add(base, (1.0, 0.0, -1.5))], 'ffd6f6', bias=12))
            geo['tip' + side] = cen(L)
            geo['hinge' + side] = base
            geo['mid' + side] = cen(L * 0.55)
            geo['in' + side] = cen(L * 0.78)

    if gun:
        parts.extend(draw_gun(cam, gear, P['gun'] if not P.get('dropped') else gun, P['flash']))

    if gear == 'common':
        # cheap pistol in the right hand, pointing along the forearm
        pdir = norm(sub(handR, elR))
        pu = norm(sub((0, 0, 1), mul(pdir, pdir[2])))
        g0 = add(handR, mul(pu, 0.6))
        parts.append(poly(cam, [add(g0, mul(pu, 1.6)), add(add(g0, mul(pdir, 7.0)), mul(pu, 1.6)),
                                add(add(g0, mul(pdir, 7.0)), mul(pu, -0.2)), add(add(g0, mul(pdir, 1.2)), mul(pu, -0.2)),
                                add(g0, mul(pu, -3.0))], STEEL, 'gun', bias=7.5, edge='c8d4ea'))
        parts.append(dots(cam, [add(add(g0, mul(pdir, 5.6)), mul(pu, 1.8))], '5fc8d4', bias=8))
        if P['flash']:
            tip = add(add(g0, mul(pdir, 7.6)), mul(pu, 0.8))
            parts.append(blob(cam, add(tip, mul(pdir, 1.6)), 2.4, 2.0, M(['ffb02b', 'ffe14d', 'fff6c8', 'ffffff', 'ffffff']), None, line=False, bias=12.5))
            parts.append(line3(cam, tip, add(tip, mul(pdir, 10)), 'fff6c8', bias=13))
        # the hood is the hoodie's: a cheap visor strip, no respirator glow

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

    prev = P.get('prev')
    if prev is not None and P['flash'] and gear in ('blades', 'fists'):
        draw(gear, prev, cam)
        pg = prev.get('_geo', {})
        smear = M(['8a1475', 'b0228f', 'd83cb0', 'f070d0', 'ffa8e8']) if gear == 'blades' else M(['ffb02b'] * 5)
        light = 'ffffff' if gear == 'blades' else 'fff2c0'
        keys = (('tipR', 'hingeR'), ('tipL', 'hingeL')) if gear == 'blades' else (('fistR', 'fistR'),)
        for tip, hinge in keys:
            if tip in pg and tip in geo:
                a3, b3, h3 = pg[tip], geo[tip], geo[hinge]
                if gear == 'fists':
                    fdir, perp, upv = geo['fdirR']
                    pts = [add(a3, mul(upv, 1.5)), add(b3, mul(upv, 2.5)), add(b3, mul(upv, -2.5)), add(a3, mul(upv, -1.5))]
                else:
                    side = tip[-1]
                    pts = [pg['in' + side], a3, b3, geo['in' + side]]
                parts.append(poly(cam, pts, smear, None, line=False, bias=7.5, shade='flat' if gear == 'fists' else 'cyl'))
                parts.append(line3(cam, a3, b3, light, bias=8))
    return compose(parts)


def draw_gun(cam, gear, g, flash):
    parts = []
    G, A = g['grip'], g['dir']
    U = norm(sub((0, 0, 1), mul(A, A[2])))
    S = norm(cross(A, U))
    spec = {
        'shotgun': dict(back=5.0, body=9.5, barrel=18.0, h=2.1, br=1.3),
        'machinegun': dict(back=5.5, body=10.5, barrel=18.0, h=2.1, br=0.9),
        'sniper': dict(back=7.0, body=10.0, barrel=22.0, h=1.4, br=0.75),
    }[gear]
    ages = g.get('ages', [])
    heat = max([1 - a / 0.5 for a in ages if a < 0.5] + [0.0])

    def at(f, u=0.0, s=0.0):
        return add(G, add(mul(A, f), add(mul(U, u), mul(S, s))))
    bias = 6.0
    hot_mat = M(['5a1006', 'a02a0a', 'ff6a1a', 'ffb02b', 'ffe14d'])
    stock_mat = WOOD if gear == 'shotgun' else GUNM
    # stock with a cheek rest, receiver with a lit edge
    parts.append(poly(cam, [at(-spec['back'], 1.2), at(-1.0, 1.6), at(0, 1.4), at(0, -1.2), at(-spec['back'] + 1.0, -2.0),
                            at(-spec['back'], -1.6)], stock_mat, 'gun', bias=bias))
    parts.append(poly(cam, [at(-0.5, spec['h']), at(spec['body'], spec['h']), at(spec['body'] + 0.5, -spec['h'] * 0.6),
                            at(-0.5, -spec['h'])], GUNM, 'gun', bias=bias, edge='7f90b2'))
    parts.append(line3(cam, at(0.5, 0.0), at(spec['body'] - 1.0, 0.0), '0b0d14', bias=bias + 0.2))  # panel seam
    barrel_mat = hot_mat if heat > 0.4 else GUNM
    parts.append(capsule(cam, at(spec['body'] - 0.5, 0.6), at(spec['barrel'], 0.6), spec['br'], spec['br'] * 0.9, barrel_mat, 'gun', bias=bias))

    if gear == 'shotgun':
        parts.append(capsule(cam, at(spec['body'] - 0.5, -0.9), at(spec['barrel'] - 0.5, -0.9), 1.0, 1.0, barrel_mat, 'gun', bias=bias))
        # heat shield with vent slots
        parts.append(poly(cam, [at(spec['body'], 2.0), at(spec['barrel'] - 1.5, 2.0), at(spec['barrel'] - 1.5, 1.2), at(spec['body'], 1.2)],
                          PLATE, 'gun', bias=bias + 0.2, edge='9aaac6'))
        parts.append(dots(cam, [at(spec['body'] + k, 1.6) for k in (1.0, 2.5, 4.0)], '0b0d14', bias=bias + 0.3))
        pump_f = 6.5 - 2.6 * g.get('pump', 0.0)
        parts.append(capsule(cam, at(pump_f - 1.8, -1.5), at(pump_f + 1.8, -1.5), 1.4, 1.4,
                             M(['3a1a06', '6b3410', 'ff7a1a', 'ff9a2b', 'ffc070']), 'gun', bias=bias + 0.1))
        parts.append(dots(cam, [at(-k, -2.4) for k in (1.0, 2.2, 3.4, 4.6)], 'ff3355', bias=bias + 0.3))  # shells on the stock
        parts.append(dots(cam, [at(spec['barrel'] - 2.0, -2.4)], CYAN, bias=bias + 0.3))             # tactical light
        if g.get('pump', 0.0) > 0.3:
            # spent shell flies out
            k = g['pump']
            parts.append(capsule(cam, at(2.0 + k, 2.5 + 4 * k, 2.0 + 3 * k), at(3.0 + k, 2.8 + 4 * k, 2.0 + 3 * k), 0.8, 0.8,
                                 M(['5a0c18', '8f1426', 'ff3355', 'ff6680', 'ffb3c0']), None, bias=bias + 2))
    elif gear == 'machinegun':
        parts.append(capsule(cam, at(spec['body'], 0.6), at(spec['body'] + 5.0, 0.6), 1.8, 1.8, GUNM, 'gun', bias=bias))  # shroud
        parts.append(dots(cam, [at(spec['body'] + k, 0.6) for k in (0.8, 2.0, 3.2, 4.4)], 'ff6a1a' if heat > 0.3 else '06070b', bias=bias + 0.3))
        parts.append(capsule(cam, at(3.0, spec['h'] + 1.6), at(6.5, spec['h'] + 1.6), 0.6, 0.6, GUNM, 'gun', bias=bias + 0.2))  # carry handle
        parts.append(line3(cam, at(3.0, spec['h']), at(3.0, spec['h'] + 1.6), '28303f', bias=bias + 0.2))
        parts.append(line3(cam, at(6.5, spec['h']), at(6.5, spec['h'] + 1.6), '28303f', bias=bias + 0.2))
        parts.append(blob(cam, at(4.5, -3.8), 2.9, 2.9, DRUM, 'gun', bias=bias + 0.2))
        parts.append(dots(cam, [at(4.5, -3.8)], 'fff2a0', bias=bias + 0.4))
        # ammo belt from the drum
        parts.append(dots(cam, [at(4.5 - k, -5.8 - 0.4 * k, -0.6 * k) for k in (0.5, 1.5, 2.5, 3.5)], 'ffe14d', bias=bias + 0.1))
        parts.append(dots(cam, [at(7.5, spec['h'] + 0.5)], CYAN, bias=bias + 0.3))
        parts.append(line3(cam, at(spec['barrel'] - 3, -1.0), at(spec['barrel'] - 4.5, -4.0), '28303f', bias=bias - 0.2))  # bipod
    elif gear == 'sniper':
        parts.append(capsule(cam, at(0.5, spec['h'] + 1.8), at(8.0, spec['h'] + 1.8), 1.4, 1.4, GUNM, 'gun', bias=bias + 0.2))  # scope
        parts.append(blob(cam, at(8.2, spec['h'] + 1.8), 1.0, 1.4, M(['127a8f', '1497a8', CYAN, '9ff8ff', 'ffffff']), 'gun', bias=bias + 0.4))
        parts.append(dots(cam, [at(-k, 1.0) for k in (2.0, 3.5)], CYAN_D, bias=bias + 0.3))
        parts.append(capsule(cam, at(spec['barrel'] - 0.5, 0.6), at(spec['barrel'] + 1.5, 0.6), 1.5, 1.5, GUNM, 'gun', bias=bias + 0.1))  # muzzle brake
        parts.append(line3(cam, at(spec['body'] + 1, -1.0), at(spec['body'] + 1.8, -5.0), '1c2230', bias=bias - 0.2))
        if g.get('laser'):
            tip = at(spec['barrel'] - 2, 2.2)
            parts.append(line3(cam, tip, add(tip, mul(A, 16)), 'c21a3a', bias=bias + 3))
            parts.append(dots(cam, [add(tip, mul(A, 16))], 'ff3355', bias=bias + 3))

    # ejected casings from the port (one per recent shot)
    for a in ages:
        if 0.05 <= a < 0.3 and gear != 'shotgun':
            k = a / 0.3
            c3 = at(1.5 + 2 * k, 2.5 + 5 * k - 6 * k * k, 2.0 + 5 * k)
            parts.append(dots(cam, [c3, add(c3, mul(A, 0.8))], 'ffe14d', bias=bias + 2))
    # smoke after the shot
    for a in ages:
        if 0.1 <= a < 0.6:
            k = a / 0.6
            c3 = at(spec['barrel'] + 2 + 2 * k, 1.5 + 5 * k)
            shade = '5c6880' if k < 0.5 else '3a4256'
            parts.append(dots(cam, [c3, add(c3, (0.8, 0.0, 0.8)), add(c3, (-0.6, 0.5, 1.4))], shade, bias=bias + 4))

    if flash:
        tip = at(spec['barrel'] + 1.0, 0.6)
        big = {'shotgun': 1.4, 'machinegun': 0.9, 'sniper': 1.6}[gear]
        flame = M(['c2330a', 'ff6a1a', 'ffb02b', 'ffe14d', 'fff6c8'])
        # cone of fire, a hot core and (rifles) side jets from the muzzle brake
        cone = [tip, add(tip, add(mul(A, 7 * big), mul(U, 2.6 * big))), add(tip, mul(A, 9 * big)),
                add(tip, add(mul(A, 7 * big), mul(U, -2.6 * big)))]
        parts.append(poly(cam, cone, flame, None, line=False, bias=12))
        parts.append(blob(cam, add(tip, mul(A, 1.6)), 2.2 * big, 1.8 * big, M(['ffb02b', 'ffe14d', 'fff6c8', 'ffffff', 'ffffff']), None, line=False, bias=12.5))
        parts.append(line3(cam, tip, add(tip, mul(A, 12 * big)), 'fff6c8', bias=13))
        if gear == 'sniper':
            for sgn in (1, -1):
                parts.append(line3(cam, tip, add(tip, add(mul(U, 4 * sgn), mul(A, 1.0))), 'ffe14d', bias=13))
        if gear == 'shotgun':
            parts.append(dots(cam, [add(tip, add(mul(A, 10 + k), mul(U, (k % 3 - 1) * 2.0))) for k in range(5)], 'fff6c8', bias=13))
    return parts


# ------------------------------------------------------------------ build
def build(gear):
    rows = []
    for view, psi in VIEWS.items():
        cam = Camera(psi)
        for name, n in ANIMS:
            row = []
            for i in range(n):
                t = i / n if name not in ('hit', 'death') else i / (n - 1)
                pose = anim_pose(gear, name, t)
                pose['t'] = t
                if name == 'attack':
                    pose['prev'] = anim_pose(gear, name, t - 0.07)
                    pose['prev']['t'] = t - 0.07
                row.append(draw(gear, pose, cam))
            rows.append(row)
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
