#!/usr/bin/env python3
"""Animated enemy sprite sheets in the hero's style (same rig, same layout).

Every enemy is the same posed 3D skeleton as the hero (tools/rig.py) with its
own build, outfit, head, weapon and attack. Enemies carry red lights so they
read as hostile next to the hero's cyan. Epic enemies get purple trim, the
legendary Juggernaut gold hazard markings and a bigger 96x96 frame.

Sheet layout = data/sprites.js: rows per view (front, back) x animation
(idle, walk, attack, hit, death), 8 columns.

Usage (developer only):  python tools/make_enemies.py
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import (Camera, capsule, blob, poly, dots, line3, compose, sheet, ik,  # noqa: E402
                 add, sub, mul, norm, lerp, cross, dot, rot_pitch, rot_yaw)
from make_hero import M, kf, seg, mix, STEEL, CHROME, PLATE, SHADOW, GUNM  # noqa: E402
from make_placeholders import write_png  # noqa: E402

VIEWS = {'front': 42, 'back': 140}
ANIMS = [('idle', 8), ('walk', 8), ('attack', 8), ('hit', 4), ('death', 8)]

# ------------------------------------------------------------------ colours
RED = 'ff3355'
RED_D = 'a01430'
RED_HOT = 'ffb3c0'
ORANGE = 'ff9a2b'
GOLD = 'ffb02b'
GREEN = '4dff88'
GREEN_D = '1f8a46'
PURPLE = '9b5cff'

SKIN = M(['2e1a12', '5a3626', '8a5a42', 'b47e60', 'd8a888'])
SKIN_PALE = M(['33262a', '62504e', '957c78', 'bea29c', 'e2cac4'])
LEATHER_RED = M(['1a0508', '400a14', '6e1222', '9a2434', 'c8485a'], 'ff6a7a')
PUNK_PANTS = M(['09080d', '17131f', '261f33', '382e4b', '50436a'])
HOODIE = M(['100b08', '261a11', '40301f', '5c4630', '7e6243'], 'c08a50')
DARK_PANTS = M(['08090d', '14171f', '222631', '323846', '485062'])
BOOTS = M(['050508', '0e0f14', '191b22', '282b35', '3e4250'])
LABCOAT = M(['333a46', '5e6878', '949eb0', 'c4ccda', 'eaf0f8'], 'd0ffe4')
TANK = M(['0c0c10', '1a1a22', '2a2a36', '3e3e4e', '565668'])
ARMOR = M(['0d0f17', '1f2434', '363f56', '55617e', '8391b0'], 'b48cff')
ARMOR_D = M(['08090f', '141824', '232a3c', '363f58', '4e5a78'])
HELMET = M(['0d0f17', '262c40', '42506c', '6a7a9c', 'a2b2d0'], 'b48cff')
GUNMETAL = M(['0b0c10', '1c1e26', '30333e', '4a4e5c', '6e7486'])
RUST = M(['1a0e08', '3a2010', '5e3a1e', '84582e', 'a8784a'])
JUG = M(['111216', '2a2c33', '474a55', '6c707e', '9a9fae'], 'ffd27a')
JUG_D = M(['08090c', '17181d', '27292f', '3b3e47', '545866'])
WHITE_GUN = M(['3a404c', '6a7484', 'a8b2c2', 'd4dce8', 'f4f8ff'])
FIRE = M(['c2330a', 'ff6a1a', 'ffb02b', 'ffe14d', 'fff6c8'])
GREEN_FIRE = M(['0e5a2a', '1f8a46', GREEN, 'a8ffc8', 'eafff2'])

# Wolfguard (art batch J): the Iron Wolf's corporate security. Grey steel
# plate over dark undersuits, cold white visors and floodlights, a white wolf
# crest on the chest. Red lights stay, so they still read as hostile.
WG_PLATE = M(['1a2029', '36424f', '5c6b7c', '93a3b6', 'd6e2ee'], 'eef6ff')
WG_STEEL = M(['12161d', '262e3a', '414c5c', '64738a', '95a4ba'])
WG_DARK = M(['07080c', '11141b', '1c212b', '2a313e', '3e4757'])
VISOR = M(['3a5a74', '7aa8cc', 'c8e6fa', 'eef8ff', 'ffffff'])
VISOR_RED = M([RED_D, RED_D, RED, RED_HOT, 'ffffff'])
WG_WHITE = 'e8f2ff'

# The Ferrets (art batch K): Šeškas' street gang in the Šeškinė blocks. Dusty
# olive and brown scavenged layers, salvaged chrome, sodium-lamp amber tags,
# a dark "bandit mask" band across the bosses' eyes. Red lights stay hostile.
FR_JACKET = M(['0c0d0a', '1a1d16', '2c3124', '434a36', '5e6a4c'], 'c8b070')
FR_HOOD = M(['0b0b0d', '18181c', '28282e', '3c3c44', '56565f'])
FR_COAT = M(['0d0907', '1e140e', '33231a', '4c3626', '6a4c36'], 'b08060')
FR_CLOAK = M(['050407', '0c0a10', '15121b', '201b28', '2e2738'], '6a48b0')
FR_KNIT = M(['0e0f0a', '1e2216', '30361f', '454d2c', '5c663c'])
FUR = M(['1c0f08', '3a2010', '5e3820', '84552e', 'b07a48'])
KIA_SUIT = M(['0c0a10', '1c1824', '2e2638', '443a52', '5e5070'], '9a5a70')
CHROME_HOT = M(['2a0a10', '5a1a24', 'a04050', 'e08090', 'ffe0e6'], 'ff3355')
SODIUM = 'ffb84d'
FUR_CREAM = 'e8d4a8'

# ------------------------------------------------------------------ enemies
# size: overall scale of the skeleton; width: how broad the body is.
SPEC = {
    'punk': dict(size=0.96, width=0.86, outfit='vest', head='mohawk', weapon='pipe', style='swing',
                 top=LEATHER_RED, pants=PUNK_PANTS, boots=BOOTS, sleeve=SKIN_PALE, fore=SKIN_PALE, hand=SKIN_PALE,
                 skin=SKIN_PALE, hair='ff2bd6', trim=None),
    'gunner': dict(size=1.0, width=0.95, outfit='hoodie', head='hood', weapon='pistol', style='pistol',
                   top=HOODIE, pants=DARK_PANTS, boots=BOOTS, sleeve=HOODIE, fore=HOODIE, hand=SKIN,
                   skin=SKIN, hair=None, trim=None),
    'medic': dict(size=0.98, width=0.95, outfit='labcoat', head='medmask', weapon='injector', style='inject',
                  top=LABCOAT, pants=DARK_PANTS, boots=BOOTS, sleeve=LABCOAT, fore=LABCOAT, hand=ARMOR_D,
                  skin=SKIN, hair=None, trim=None),
    'bruiser': dict(size=1.06, width=1.22, outfit='tank', head='brawler', weapon='gauntlets', style='smash',
                    top=TANK, pants=DARK_PANTS, boots=BOOTS, sleeve=SKIN, fore=CHROME, hand=CHROME,
                    skin=SKIN, hair=None, trim=PURPLE),
    'enforcer': dict(size=1.04, width=1.15, outfit='armor', head='helmet', weapon='rifle', style='rifle',
                     top=ARMOR, pants=ARMOR_D, boots=BOOTS, sleeve=ARMOR_D, fore=ARMOR, hand=ARMOR_D,
                     skin=SKIN, hair=None, trim=PURPLE),
    'juggernaut': dict(size=1.58, width=1.5, outfit='mech', head='borg', weapon='mechfists', style='slam',
                       top=JUG, pants=JUG_D, boots=JUG_D, sleeve=JUG_D, fore=JUG, hand=JUG,
                       skin=JUG, hair=None, trim=GOLD, frame=96, ground=92),
    # ---- Wolfguard and the Bastion bosses (art batch J)
    'wg_rifleman': dict(size=1.0, width=1.0, outfit='wolfguard', head='wgvisor', weapon='rifle', style='rifle',
                        top=WG_STEEL, pants=WG_DARK, boots=WG_DARK, sleeve=WG_DARK, fore=WG_STEEL, hand=WG_DARK,
                        skin=SKIN_PALE, hair=None, trim=None, gunmat=WG_STEEL, gunline=WG_WHITE),
    'wg_shield': dict(size=1.06, width=1.15, outfit='wolfguard', head='wgvisor', weapon='shieldbaton', style='bash',
                      top=WG_STEEL, pants=WG_DARK, boots=WG_DARK, sleeve=WG_DARK, fore=WG_PLATE, hand=WG_DARK,
                      skin=SKIN_PALE, hair=None, trim=PURPLE, heavy=True),
    'rauda': dict(size=1.2, width=1.12, outfit='wolfguard', head='cap', weapon='rifle', style='rifle',
                  top=WG_STEEL, pants=WG_DARK, boots=WG_DARK, sleeve=WG_DARK, fore=WG_STEEL, hand=WG_DARK,
                  skin=SKIN_PALE, hair=None, trim=RED, officer=True, gunmat=WG_DARK, gunline=RED, gunlen=0.8,
                  frame=80, ground=77),
    'kovas': dict(size=1.5, width=1.42, outfit='warden', head='warden', weapon='riotgun', style='rifle',
                  top=WG_PLATE, pants=WG_DARK, boots=WG_STEEL, sleeve=WG_STEEL, fore=WG_PLATE, hand=WG_STEEL,
                  skin=WG_PLATE, hair=None, trim=WG_WHITE, heavy=True, frame=96, ground=92),
    # ---- the Ferrets and the Stacks bosses (art batch K)
    'fr_runner': dict(size=0.94, width=0.82, outfit='ferret', head='frhood', weapon='knife', style='stab',
                      top=FR_JACKET, pants=PUNK_PANTS, boots=BOOTS, sleeve=FR_JACKET, fore=FR_JACKET, hand=SKIN_PALE,
                      skin=SKIN_PALE, hair=None, trim=None),
    'fr_scatter': dict(size=1.0, width=1.05, outfit='greatcoat', head='beanie', weapon='sawnoff', style='rifle',
                       top=FR_COAT, pants=DARK_PANTS, boots=BOOTS, sleeve=FR_COAT, fore=FR_COAT, hand=SKIN,
                       skin=SKIN, hair=None, trim=None),
    'fr_lurker': dict(size=1.04, width=1.0, outfit='cloak', head='cowl', weapon='longblade', style='swing',
                      top=FR_CLOAK, pants=PUNK_PANTS, boots=BOOTS, sleeve=FR_CLOAK, fore=FR_CLOAK, hand=GUNMETAL,
                      skin=SKIN_PALE, hair=None, trim=PURPLE),
    'kiaune': dict(size=1.15, width=0.9, outfit='marten', head='kiaune', weapon='twinknives', style='twin',
                   top=KIA_SUIT, pants=KIA_SUIT, boots=BOOTS, sleeve=KIA_SUIT, fore=KIA_SUIT, hand=SKIN_PALE,
                   skin=SKIN_PALE, hair=None, trim=RED, frame=80, ground=77),
    'seskas': dict(size=1.42, width=1.35, outfit='gangboss', head='seskas', weapon='gauntlets', style='smash',
                   top=TANK, pants=DARK_PANTS, boots=BOOTS, sleeve=SKIN, fore=CHROME, hand=CHROME,
                   skin=SKIN, hair=None, trim=SODIUM, armscale=0.85, frame=96, ground=92),
}
# Phase 2 (LOCKDOWN): same Warden, vents open and everything lit red.
SPEC['kovas_p2'] = dict(SPEC['kovas'], p2=True, trim=RED)
# Phase 2 (FRENZY): Šeškas' chrome arms run red-hot and steam.
SPEC['seskas_p2'] = dict(SPEC['seskas'], p2=True, trim=RED, fore=CHROME_HOT, hand=CHROME_HOT)


# ------------------------------------------------------------------ poses
def stance(kind):
    p = {
        'pel': (0.0, 0.0, 28.5), 'yaw': 0.0, 'pitch': 0.05, 'nod': 0.0, 'breath': 0.0,
        'footR': (1.8, -3.8, 2.4), 'footL': (-1.6, 3.9, 2.4),
        'handR': (1.5, -6.6, 24.0), 'handL': (0.2, 6.8, 24.5),
        'wdir': (0.6, 0.0, -0.8), 'wdirL': (0.6, 0.0, -0.8), 'flash': 0.0, 'impact': -1.0, 'gun': None, 'tail': 0.0, 'charge': 0.0,
    }
    if kind == 'punk':
        # pipe resting on the shoulder, free fist up, leaning in
        # pipe held low in front and resting back over the right shoulder
        p.update(pel=(0.0, 0.0, 27.5), pitch=0.1, footR=(3.0, -4.2, 2.4), footL=(-2.5, 4.4, 2.4),
                 handR=(4.5, -6.0, 29.5), wdir=norm((-0.42, -0.04, 0.9)), handL=(2.5, 6.8, 25.0))
    elif kind == 'gunner':
        p.update(handR=(3.0, -6.8, 26.0), wdir=norm((0.5, 0.0, -0.85)))
    elif kind == 'medic':
        p.update(handR=(6.0, -3.5, 33.0), wdir=norm((1.0, 0.05, -0.3)), handL=(3.0, 4.5, 35.0))
    elif kind == 'bruiser':
        p.update(pel=(0.0, 0.0, 28.0), pitch=0.07, footR=(3.0, -4.6, 2.4), footL=(-2.5, 4.8, 2.4),
                 handR=(4.5, -8.6, 24.0), handL=(3.5, 8.6, 24.5))
    elif kind in ('enforcer', 'wg_rifleman', 'rauda', 'kovas', 'kovas_p2', 'fr_scatter'):
        p.update(gun={'grip': (6.5, -4.0, 32.5), 'dir': norm((1.0, -0.05, -0.18)), 'kick': 0.0, 'mount': 0.0},
                 footR=(2.6, -3.8, 2.4), footL=(-2.2, 4.0, 2.4))
    elif kind == 'wg_shield':
        # shield held square in front on the left arm, baton low on the right
        p.update(pitch=0.08, footR=(2.4, -4.2, 2.4), footL=(-1.6, 4.6, 2.4),
                 handL=(7.5, 3.6, 27.0), handR=(3.0, -7.4, 24.0), wdir=norm((0.35, -0.1, -0.9)))
    elif kind == 'fr_runner':
        # hunched forward on the balls of the feet, knife low, free hand out
        p.update(pel=(0.0, 0.0, 26.8), pitch=0.22, footR=(3.2, -4.4, 2.4), footL=(-2.6, 4.6, 2.4),
                 handR=(6.0, -6.2, 23.0), wdir=norm((0.9, 0.0, -0.25)), handL=(5.5, 6.0, 26.5))
    elif kind == 'fr_lurker':
        # crouched low in the cloak, long blade hanging forward
        p.update(pel=(-0.8, 0.0, 24.0), pitch=0.38, footR=(4.2, -5.0, 2.4), footL=(-3.0, 5.0, 2.4),
                 handR=(7.0, -6.0, 17.0), wdir=norm((0.75, 0.0, -0.6)), handL=(6.0, 6.0, 20.0))
    elif kind == 'kiaune':
        # light on her feet, a knife in each hand held low and forward
        p.update(pel=(0.0, 0.0, 27.4), pitch=0.14, footR=(3.0, -4.4, 2.4), footL=(-2.4, 4.6, 2.4),
                 handR=(5.5, -6.6, 25.0), wdir=norm((0.85, -0.1, -0.35)),
                 handL=(5.0, 6.6, 26.0), wdirL=norm((0.85, 0.1, -0.35)))
    elif kind in ('seskas', 'seskas_p2'):
        p.update(pel=(0.0, 0.0, 28.0), pitch=0.09, footR=(3.0, -4.8, 2.4), footL=(-2.5, 5.0, 2.4),
                 handR=(3.5, -11.5, 21.5), handL=(2.5, 11.5, 22.0))
    elif kind == 'juggernaut':
        p.update(pel=(0.0, 0.0, 27.5), pitch=0.05, footR=(2.5, -5.0, 2.4), footL=(-2.0, 5.0, 2.4),
                 handR=(3.5, -8.8, 19.0), handL=(2.5, 8.8, 19.5))
    return p


def anim_pose(kind, name, t):
    p = _anim_pose(kind, name, t)
    p['t'] = t
    return p


def _anim_pose(kind, name, t):
    base = stance(kind)
    tau = 2 * math.pi
    s, c = math.sin(tau * t), math.cos(tau * t)
    sp = SPEC[kind]
    if name == 'idle':
        p = dict(base)
        heavy = kind in ('bruiser', 'juggernaut') or sp.get('heavy')
        p['breath'] = (0.9 if heavy else 0.55) * (1 + s)
        p['pel'] = add(base['pel'], (0.0, 0.45 * c, -0.3 * s))
        p['handR'] = add(base['handR'], (0.2 * c, 0.0, 0.5 * s))
        p['handL'] = add(base['handL'], (-0.2 * c, 0.0, 0.5 * math.sin(tau * t + 0.8)))
        p['nod'] = 0.04 * math.sin(tau * t + 1.2)
        if kind in ('punk', 'fr_runner', 'kiaune'):
            p['pel'] = add(p['pel'], (0.0, 0.0, 0.5 * abs(s)))  # restless bounce
        if sp['style'] == 'bash':
            p['handL'] = add(base['handL'], (0.0, 0.0, 0.3 * s))  # shield stays up
        if p['gun']:
            g = dict(p['gun'])
            g['grip'] = add(g['grip'], (0.0, 0.0, 0.4 * s))
            p['gun'] = g
        return p
    if name == 'walk':
        p = dict(base)
        slow = kind == 'juggernaut' or sp.get('heavy')
        stride = 4.0 if slow else 5.0
        lift = 2.5 if slow else 4.2
        for side, ph in (('R', 0.0), ('L', math.pi)):
            a = tau * t + ph
            foot = base['foot' + side]
            p['foot' + side] = (foot[0] * 0.3 - stride * math.cos(a), foot[1], 2.4 + max(0.0, math.sin(a)) * lift)
        bob = 1.6 if slow else 0.9
        p['pel'] = add(base['pel'], (0.6, 0.0, -bob + bob * abs(math.sin(tau * t))))
        p['pitch'] = base['pitch'] + 0.06
        p['yaw'] = base['yaw'] + 0.1 * c
        swing = 0.0 if sp['style'] in ('rifle', 'inject', 'bash') else (1.5 if kind in ('bruiser', 'juggernaut', 'punk') else 3.0)
        p['handR'] = add(base['handR'], (swing * c, 0.0, 0.6 * abs(c)))
        p['handL'] = add(base['handL'], (-swing * c, 0.0, 0.6 * abs(c)))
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
        if p['gun']:
            g = dict(p['gun'])
            g['grip'] = add(g['grip'], (-2.0 * k, 0.0, 1.0 * k))
            p['gun'] = g
        return p
    if name == 'death':
        p = dict(base)
        a = seg(t, 0.0, 0.3)
        b = seg(t, 0.25, 0.6)
        f = seg(t, 0.55, 0.9)
        p['pel'] = (-2.0 * a + 2.5 * f, 0.0, mix(base['pel'][2], 15.0, b) - 11.0 * f)
        p['pitch'] = base['pitch'] - 0.3 * a + 0.6 * b + 0.8 * f
        p['nod'] = -0.3 * a + 0.4 * f
        p['footR'] = add(base['footR'], (-1.0 * b, 0.0, 0.0))
        p['footL'] = add(base['footL'], (-3.0 * b, 0.0, 0.0))
        p['handR'] = lerp(base['handR'], (12.0, -6.0, 1.8 + 8 * (1 - f)), max(b * 0.4, f))
        p['handL'] = lerp(base['handL'], (10.0, 7.0, 1.8 + 8 * (1 - f)), max(b * 0.4, f))
        p['wdir'] = norm(lerp(base['wdir'], (1.0, -0.4, 0.0), f))
        if p['gun']:
            g = dict(p['gun'])
            g['grip'] = lerp(g['grip'], (13.0, -6.5, 2.2), max(b * 0.4, f))
            g['dir'] = norm(lerp(g['dir'], (1.0, -0.3, 0.0), f))
            p['gun'] = g
        p['dead'] = f
        return p

    # ---------------------------------------------------------- attacks
    p = dict(base)
    w = kf(t, [0.0, 0.7, 1.0, 1.0, 0.0, 0.0, 0.0, 0.0])
    k = kf(t, [0.0, 0.0, 0.0, 0.6, 1.0, 1.0, 0.45, 0.1])
    style = sp['style']
    if style == 'swing':
        # Pipe raised high behind the head, then a lunging overhead smash.
        p['yaw'] = base['yaw'] - 0.5 * w + 0.6 * k
        p['pitch'] = base['pitch'] - 0.18 * w + 0.45 * k
        p['pel'] = add(base['pel'], (-2.0 * w + 5.0 * k, 0.0, 0.8 * w - 2.2 * k))
        p['footR'] = add(base['footR'], (-0.5 * w + 6.0 * k, 0.0, 0.0))
        p['handR'] = lerp(lerp(base['handR'], (-3.0, -7.0, 52.0), w), (17.0, -1.0, 24.0), k)
        p['handL'] = lerp(lerp(base['handL'], (7.0, 3.0, 42.0), w), (2.0, 5.0, 34.0), k)
        p['wdir'] = norm(lerp(lerp(base['wdir'], (-0.85, -0.1, -0.35), w), (0.75, 0.05, -0.65), k))
        p['flash'] = 1.0 if 0.33 <= t < 0.6 else 0.0
        p['impact'] = (t - 0.5) if 0.5 <= t < 0.8 else -1.0
        return p
    if style == 'stab':
        # Knife drawn back to the hip, then a low lunging thrust.
        p['pitch'] = base['pitch'] - 0.05 * w + 0.25 * k
        p['pel'] = add(base['pel'], (-2.0 * w + 6.5 * k, 0.0, 0.5 * w - 1.5 * k))
        p['footR'] = add(base['footR'], (7.0 * k, 0.0, 0.0))
        p['handR'] = lerp(lerp(base['handR'], (-3.0, -7.5, 30.0), w), (20.0, -1.0, 29.0), k)
        p['handL'] = lerp(base['handL'], (1.0, 6.0, 30.0), max(w, k))
        p['wdir'] = norm(lerp(lerp(base['wdir'], (-0.5, -0.2, 0.3), w), (1.0, 0.05, 0.0), k))
        p['flash'] = 1.0 if 0.33 <= t < 0.6 else 0.0
        return p
    if style == 'twin':
        # Both knives raised high, then crossed down in an X.
        p['pitch'] = base['pitch'] - 0.1 * w + 0.4 * k
        p['pel'] = add(base['pel'], (-1.5 * w + 5.0 * k, 0.0, 0.8 * w - 2.0 * k))
        p['footR'] = add(base['footR'], (6.0 * k, 0.0, 0.0))
        p['handR'] = lerp(lerp(base['handR'], (0.0, -7.0, 40.0), w), (17.0, 3.0, 24.0), k)
        p['handL'] = lerp(lerp(base['handL'], (0.0, 7.0, 40.0), w), (17.0, -3.0, 26.0), k)
        p['wdir'] = norm(lerp(lerp(base['wdir'], (-0.3, -0.2, 0.9), w), (0.8, 0.4, -0.4), k))
        p['wdirL'] = norm(lerp(lerp(base['wdirL'], (-0.3, 0.2, 0.9), w), (0.8, -0.4, -0.4), k))
        p['flash'] = 1.0 if 0.33 <= t < 0.6 else 0.0
        return p
    if style == 'bash':
        # Shield shoved forward, then the baton comes down over the top of it.
        p['pitch'] = base['pitch'] - 0.1 * w + 0.35 * k
        p['pel'] = add(base['pel'], (-1.5 * w + 4.0 * k, 0.0, 0.6 * w - 1.6 * k))
        p['footR'] = add(base['footR'], (5.0 * k, 0.0, 0.0))
        p['handL'] = add(base['handL'], (-1.0 * w + 3.5 * k, 0.0, 0.5 * w))
        p['handR'] = lerp(lerp(base['handR'], (-1.0, -6.0, 47.0), w), (15.0, -2.0, 27.0), k)
        p['wdir'] = norm(lerp(lerp(base['wdir'], (-0.7, -0.1, 0.7), w), (0.85, 0.05, -0.5), k))
        p['flash'] = 1.0 if 0.33 <= t < 0.6 else 0.0
        return p
    if style in ('pistol', 'inject'):
        # Side-on stance, arm(s) up to eye level, aim, fire.
        st = kf(t, [0.0, 0.7, 1.0, 1.0, 1.0, 1.0, 0.8, 0.3])
        p['footR'] = lerp(base['footR'], (-3.0, -4.5, 2.4), st)
        p['footL'] = lerp(base['footL'], (4.0, 4.0, 2.4), st)
        p['yaw'] = base['yaw'] - 0.35 * st
        p['pitch'] = base['pitch'] + 0.05 * st
        shots = [0.375, 0.5] if style == 'pistol' else [0.375]
        kick = 0.0
        flash = 0.0
        for sh in shots:
            if sh <= t < sh + 0.2:
                kick = max(kick, 1.0 - (t - sh) / 0.2)
            if sh <= t < sh + 0.1:
                flash = 1.0
        aim_hand = (17.0, -2.5, 43.0 + 1.5 * kick)
        p['handR'] = lerp(base['handR'], aim_hand, st)
        p['handL'] = lerp(base['handL'], (12.0, -1.0, 41.0) if style == 'inject' else (2.0, 5.0, 36.0), st)
        p['wdir'] = norm(lerp(base['wdir'], (1.0, 0.05, 0.05 + 0.35 * kick), st))
        p['nod'] = 0.1 * st
        p['flash'] = flash
        p['ages'] = [t - sh for sh in shots if t >= sh]
        return p
    if style in ('smash', 'slam'):
        # Both fists raised overhead, then hammered down into the ground in front.
        big = style == 'slam'
        p['pitch'] = base['pitch'] - 0.25 * w + (0.7 if big else 0.6) * k
        p['pel'] = add(base['pel'], (-1.5 * w + 2.5 * k, 0.0, 2.0 * w - (6.0 if big else 5.0) * k))
        p['footR'] = add(base['footR'], (4.0 * k, 0.0, 0.0))
        p['footL'] = add(base['footL'], (2.0 * k, 0.0, 0.0))
        p['handR'] = lerp(lerp(base['handR'], (2.0, -3.5, 49.0), w), (10.5, -3.0, 4.5), k)
        p['handL'] = lerp(lerp(base['handL'], (2.0, 3.5, 49.0), w), (10.5, 3.0, 4.5), k)
        p['nod'] = -0.2 * w + 0.15 * k
        p['charge'] = w
        p['flash'] = 1.0 if 0.33 <= t < 0.6 else 0.0
        p['impact'] = (t - 0.5) if 0.5 <= t < 0.9 else -1.0
        return p
    if style == 'rifle':
        st = kf(t, [0.0, 0.7, 1.0, 1.0, 1.0, 1.0, 1.0, 0.5])
        for key, v in (('pel', (-0.5, 0.0, 26.5)), ('footR', (-3.8, -4.8, 2.4)), ('footL', (5.0, 4.2, 2.4))):
            p[key] = lerp(base[key], v, st)
        p['pitch'] = mix(base['pitch'], 0.14, st)
        p['yaw'] = mix(base['yaw'], -0.22, st)
        p['nod'] = 0.12 * st
        shots = [0.375, 0.5, 0.625]
        kick = 0.0
        flash = 0.0
        for sh in shots:
            if sh <= t < sh + 0.2:
                kick = max(kick, 1.3 * (1 - (t - sh) / 0.2))
            if sh <= t < sh + 0.1:
                flash = 1.0
        g = dict(p['gun'])
        g['dir'] = norm(lerp(g['dir'], norm((1.0, 0.07, 0.03 + 0.09 * kick)), st))
        g['mount'] = st
        g['kick'] = kick
        g['ages'] = [t - sh for sh in shots if t >= sh]
        p['gun'] = g
        p['pitch'] -= 0.04 * kick
        p['flash'] = flash
        return p
    return p


# ------------------------------------------------------------------ drawing
def draw(kind, P0, cam):
    sp = SPEC[kind]
    S, W = sp['size'], sp['width']
    # Poses are written for a normal-sized body; scale positions to this one.
    P = dict(P0)
    for key in ('pel', 'footR', 'footL', 'handR', 'handL'):
        P[key] = mul(P0[key], S)
    if P0.get('gun'):
        g = dict(P0['gun'])
        g['grip'] = mul(g['grip'], S)
        P['gun'] = g
    pel = P['pel']
    br = P['breath']
    parts = []
    geo = {}

    def T(o):
        q = add(pel, mul(o, S))
        q = rot_yaw(q, pel, P['yaw'])
        return rot_pitch(q, pel, P['pitch'])

    fwd = norm(sub(T((1, 0, 0)), T((0, 0, 0))))
    left = norm(sub(T((0, 1, 0)), T((0, 0, 0))))
    up = norm(sub(T((0, 0, 1)), T((0, 0, 0))))
    shw = 6.4 * W
    short_neck = sp['head'] in ('borg', 'warden')
    shR, shL = T((0.0, -shw, 15.4 + br)), T((0.0, shw, 15.4 + br))
    neck = T((0.3, 0.0, (16.4 if short_neck else 17.6) + br * 0.7))
    chest = T((0.2, 0.0, 11.0 + br * 0.6))
    waist = T((0.0, 0.0, 4.0))
    headC = rot_pitch(T((0.9 if short_neck else 0.7, 0.0, (21.6 if short_neck else 24.0 if sp['head'] in ('helmet', 'wgvisor', 'cap') else 23.2) + br * 0.4)), neck, P['nod'])
    hfwd = norm(sub(rot_pitch(add(headC, fwd), headC, P['nod']), headC))
    hipR = rot_yaw(add(pel, (0, -3.3 * W * S, 0)), pel, P['yaw'] * 0.3)
    hipL = rot_yaw(add(pel, (0, 3.3 * W * S, 0)), pel, P['yaw'] * 0.3)
    top = sp['top']
    accent = RED
    rS = S * (0.5 + 0.5 * W)  # limb thickness grows with breadth

    # ---- legs
    for side, hip, foot in (('R', hipR, P['footR']), ('L', hipL, P['footL'])):
        knee = ik(hip, foot, 14.0 * S, 13.5 * S, (1.0, 0.0, 0.15))
        g = 'leg' + side
        toe = add(foot, (4.6 * S, 0.0, -1.6 * S))
        parts.append(capsule(cam, foot, toe, 2.5 * rS, 2.1 * rS, sp['boots'], g))
        parts.append(capsule(cam, knee, foot, 2.7 * rS, 2.3 * rS, sp['pants'], g))
        parts.append(capsule(cam, hip, knee, 3.4 * rS, 2.8 * rS, sp['pants'], g))
        if sp['outfit'] in ('armor', 'mech', 'tank', 'wolfguard', 'warden'):
            kmat = {'mech': JUG, 'wolfguard': WG_PLATE, 'warden': WG_PLATE}.get(sp['outfit'], ARMOR)
            parts.append(blob(cam, add(knee, (1.2 * S, 0, 0.3)), 2.3 * rS, 2.5 * rS, kmat, g, bias=0.2))
        if sp['outfit'] == 'warden':
            parts.append(capsule(cam, lerp(knee, foot, 0.2), lerp(knee, foot, 0.8), 3.0 * rS, 2.8 * rS, WG_PLATE, g, bias=0.3))
            parts.append(dots(cam, [add(lerp(knee, foot, k), (2.8 * rS, 0, 0)) for k in (0.3, 0.5, 0.7)], RED if sp.get('p2') else WG_WHITE, bias=0.6))
        if sp['outfit'] == 'mech':
            parts.append(capsule(cam, lerp(knee, foot, 0.2), lerp(knee, foot, 0.8), 3.0 * rS, 2.8 * rS, JUG, g, bias=0.3))
            parts.append(dots(cam, [add(lerp(knee, foot, k), (2.8 * rS, 0, 0)) for k in (0.3, 0.5, 0.7)], GOLD, bias=0.6))

    # ---- coat / labcoat tails
    if sp['outfit'] == 'labcoat':
        # Closed coat down to the knees: drawn over the thighs so legs never poke through.
        hem = add(pel, (0.6, 0.0, -10.5))
        parts.append(capsule(cam, add(pel, (0.0, 0.0, -1.5)), hem, 4.6 * rS, 5.6 * rS, top, 'torso', bias=8.0))
        parts.append(capsule(cam, add(hem, (0, -4.2, 0.2)), add(hem, (0, 4.2, 0.2)), 1.6, 1.6, top, 'torso', bias=8.1))
        if cam.front:
            # front opening of the coat
            parts.append(line3(cam, T((5.4, 0.0, 3.0)), add(hem, (5.6, 0.0, 0.8)), '5e6878', bias=8.3))
        # backpack with a green status light
        bp = add(chest, mul(fwd, -5.5 * W))
        parts.append(blob(cam, bp, 4.0 * W, 5.0, ARMOR_D, 'pack', bias=-0.6))
        parts.append(dots(cam, [add(bp, add(mul(fwd, -3.6 * W), (0, 0, 2)))], GREEN, bias=0.5))

    if sp['outfit'] in ('greatcoat', 'cloak'):
        # Heavy coat (scattergun) or a ragged cloak to the shins (lurker).
        long_ = sp['outfit'] == 'cloak'
        hem = add(pel, (-0.4 if long_ else 0.6, 0.0, -14.5 if long_ else -11.0))
        parts.append(capsule(cam, add(pel, (0.0, 0.0, -1.5)), hem, 4.8 * rS, (7.0 if long_ else 5.8) * rS, top, 'torso', bias=8.0))
        rag = [add(hem, (0.0, k * 1.4, -0.6 - (abs(k) % 2) * 0.8)) for k in (-4, -3, -2, -1, 0, 1, 2, 3, 4)]
        parts.append(dots(cam, rag, top['ramp'][0], bias=8.2))
        if cam.front and not long_:
            parts.append(line3(cam, T((5.4, 0.0, 3.0)), add(hem, (5.8, 0.0, 0.8)), '0d0907', bias=8.3))
        if long_ and cam.front:
            parts.append(line3(cam, T((5.4, -0.6, 4.0)), add(hem, (6.6, -0.6, 0.6)), PURPLE, bias=8.3))

    # ---- torso
    parts.append(capsule(cam, hipR, hipL, 3.7 * rS, 3.7 * rS, sp['pants'], 'torso'))
    parts.append(capsule(cam, waist, chest, 5.0 * rS, 6.0 * rS, top, 'torso'))
    # Shoulder line: thickness grows slowly with bulk, else broad bodies get a hump.
    rb = 4.6 * rS ** 0.35
    parts.append(capsule(cam, add(add(shR, mul(left, 1.4 * W)), mul(up, -1.8)), add(add(shL, mul(left, -1.4 * W)), mul(up, -1.8)),
                         rb, rb, top, 'torso', bias=0.1))
    if sp['outfit'] in ('tank', 'mech', 'warden', 'gangboss'):
        # big chest pushed forward, so the mass sits in front, not on the back
        parts.append(blob(cam, T((2.6, 0.0, 11.5 + br)), 6.2 * W * S, 5.0 * S, top, 'torso', bias=0.3))
    parts.append(capsule(cam, add(waist, add(mul(left, -4.6 * W), (0, 0, -2.6))), add(waist, add(mul(left, 4.6 * W), (0, 0, -2.6))),
                         1.4 * rS, 1.4 * rS, GUNMETAL, 'torso', bias=0.6))
    front = cam.front
    o = sp['outfit']
    if o == 'vest' and front:
        # open leather vest over a bare chest, studs on the collar
        strip = [T((5.6, -1.6, 14.0)), T((5.6, 1.6, 14.0)), T((5.2, 1.4, 4.0)), T((5.2, -1.4, 4.0))]
        parts.append(poly(cam, strip, sp['skin'], 'torso', bias=3.5))
        parts.append(dots(cam, [T((5.0, -4.0, 14.5)), T((4.2, -5.0, 14.8)), T((5.0, 4.0, 14.5)), T((4.2, 5.0, 14.8))], 'e6f1ff', bias=5))
    if o == 'hoodie' and front:
        parts.append(poly(cam, [T((5.6, -3.0, 6.5)), T((5.6, 3.0, 6.5)), T((5.4, 3.2, 2.5)), T((5.4, -3.2, 2.5))], HOODIE, 'torso', bias=3.5, edge='7e6243'))
        parts.append(line3(cam, T((5.8, -0.8, 14.0)), T((5.8, -0.8, 10.5)), ORANGE, bias=4))
        parts.append(line3(cam, T((5.8, 0.8, 14.0)), T((5.8, 0.8, 10.5)), ORANGE, bias=4))
    if o == 'labcoat':
        if front:
            parts.append(poly(cam, [T((5.8, -0.6, 12.0)), T((5.8, 0.6, 12.0)), T((5.8, 0.6, 7.0)), T((5.8, -0.6, 7.0))], M([GREEN] * 5), None, line=False, bias=5))
            parts.append(poly(cam, [T((5.8, -2.4, 10.2)), T((5.8, 2.4, 10.2)), T((5.8, 2.4, 8.8)), T((5.8, -2.4, 8.8))], M([GREEN] * 5), None, line=False, bias=5))
    if o == 'tank':
        # harness straps over a tank top, epic trim across the chest
        parts.append(line3(cam, T((5.8, -4.0, 15.0)), T((5.6, 3.0, 4.0)), '3a3a48', bias=3))
        parts.append(line3(cam, T((5.8, 4.0, 15.0)), T((5.6, -3.0, 4.0)), '3a3a48', bias=3))
        parts.append(line3(cam, T((5.9 if front else -5.9, -5.0, 9.0)), T((5.9 if front else -5.9, 5.0, 9.0)), PURPLE, bias=4))
    if o == 'armor':
        if front:
            plate = [T((6.2, -4.0, 14.5)), T((6.2, 4.0, 14.5)), T((6.0, 3.4, 6.5)), T((6.0, -3.4, 6.5))]
            parts.append(poly(cam, plate, HELMET, 'torso', bias=4, edge='a2b2d0'))
            parts.append(dots(cam, [T((6.6, -2.0, 11.0)), T((6.6, -2.0, 9.5))], RED, bias=5))
            parts.append(line3(cam, T((6.4, -4.4, 5.6)), T((6.4, 4.4, 5.6)), PURPLE, bias=5))
        else:
            parts.append(poly(cam, [T((-5.4, -3.6, 13.0)), T((-5.4, 3.6, 13.0)), T((-5.2, 3.2, 4.0)), T((-5.2, -3.2, 4.0))], ARMOR_D, 'torso', bias=4))
            parts.append(dots(cam, [T((-6.4, k, 12.0)) for k in (-2.0, 0.0, 2.0)], RED, bias=5))
        for sh, sgn, g in ((shR, -1, 'armR'), (shL, 1, 'armL')):
            parts.append(blob(cam, add(sh, add(mul(left, 0.9 * sgn), (0, 0, 0.4))), 3.6, 2.5, HELMET, g, bias=0.4))
    if o == 'mech':
        # Armoured chest plates around a red-hot reactor, gold hazard trim,
        # flat pauldrons, cooling fins on the back.
        if front:
            for sgn in (-1, 1):
                plate = [T((6.2, 0.6 * sgn, 15.0)), T((5.4, 6.6 * W * sgn, 15.2)), T((5.0, 5.6 * W * sgn, 8.0)), T((6.4, 0.6 * sgn, 7.0))]
                parts.append(poly(cam, plate, JUG, 'torso', bias=3.6, edge='ffd27a'))
            core = T((7.0, 0.0, 10.0))
            parts.append(blob(cam, core, 3.4, 3.4, M(['5a0810', '9a1020', 'ff3355', 'ff9a6a', 'fff0e0']), 'core', bias=4.2))
            parts.append(dots(cam, [core], 'ffffff', bias=5))
            parts.append(dots(cam, [T((6.0, k, 4.6)) for k in (-5, -3, -1, 1, 3, 5)], GOLD, bias=4.5))
        else:
            for k in (-3.6, -1.2, 1.2, 3.6):
                parts.append(line3(cam, T((-5.6, k, 14.0)), T((-5.6, k, 5.0)), '17181d', bias=4))
            parts.append(dots(cam, [T((-6.0, k, 9.5)) for k in (-2.4, 0.0, 2.4)], RED, bias=5))
        for sh, sgn, g in ((shR, -1, 'armR'), (shL, 1, 'armL')):
            pc = add(sh, add(mul(left, 1.0 * sgn), (0, 0, -0.8)))
            parts.append(capsule(cam, add(pc, mul(fwd, -2.6)), add(pc, mul(fwd, 2.6)), 2.7 * S, 2.7 * S, JUG, g, bias=0.6))
            parts.append(line3(cam, add(add(pc, mul(fwd, -3.0)), (0, 0, 2.6 * S)), add(add(pc, mul(fwd, 3.0)), (0, 0, 2.6 * S)), GOLD, bias=1.2))

    if o == 'wolfguard':
        # grey-steel chest plate with the white wolf crest, plate pauldrons
        if front:
            plate = [T((6.2, -4.2, 14.8)), T((6.2, 4.2, 14.8)), T((6.0, 3.4, 6.2)), T((6.0, -3.4, 6.2))]
            parts.append(poly(cam, plate, WG_PLATE, 'torso', bias=4, edge='d6e2ee'))
            crest = [T((6.6, -1.7, 12.6)), T((6.6, -1.0, 13.9)), T((6.6, -0.3, 12.8)), T((6.6, 0.3, 12.8)),
                     T((6.6, 1.0, 13.9)), T((6.6, 1.7, 12.6)), T((6.6, 0.0, 9.6))]
            parts.append(poly(cam, crest, M([WG_WHITE] * 5), None, line=False, bias=5))
            parts.append(dots(cam, [T((6.7, -0.6, 11.9)), T((6.7, 0.6, 11.9))], RED, bias=5.5))
            parts.append(line3(cam, T((6.4, -4.4, 5.4)), T((6.4, 4.4, 5.4)), sp['trim'] or '64738a', bias=5))
            if sp.get('officer'):
                # red sash across the plate, gold rank bars: the leader
                parts.append(line3(cam, T((6.7, 4.0, 14.4)), T((6.6, -3.6, 6.0)), RED, bias=5.2))
                parts.append(line3(cam, T((6.8, 3.6, 14.2)), T((6.7, -3.2, 6.2)), RED_D, bias=5.1))
                parts.append(dots(cam, [T((6.7, -3.0, 14.0)), T((6.7, -2.0, 14.0)), T((6.7, -3.0, 13.2))], GOLD, bias=5.6))
        else:
            parts.append(poly(cam, [T((-5.4, -3.8, 13.6)), T((-5.4, 3.8, 13.6)), T((-5.2, 3.2, 4.0)), T((-5.2, -3.2, 4.0))], WG_STEEL, 'torso', bias=4))
            parts.append(line3(cam, T((-6.2, -2.4, 12.0)), T((-6.2, 2.4, 12.0)), WG_WHITE, bias=5))  # back light bar
            parts.append(dots(cam, [T((-6.4, 0.0, 10.2))], RED, bias=5))
            if sp.get('officer'):
                parts.append(line3(cam, T((-5.8, -4.0, 14.4)), T((-5.6, 3.6, 6.0)), RED, bias=5.2))
        for sh, sgn, g in ((shR, -1, 'armR'), (shL, 1, 'armL')):
            pc = add(sh, add(mul(left, 0.9 * sgn), (0, 0, 0.5)))
            parts.append(blob(cam, pc, 3.8, 2.6, WG_PLATE, g, bias=0.4))
            if sp.get('officer'):
                parts.append(line3(cam, add(add(pc, mul(fwd, -2.2)), (0, 0, 2.4)), add(add(pc, mul(fwd, 2.2)), (0, 0, 2.4)), GOLD, bias=1.2))
                parts.append(dots(cam, [add(pc, (0, 0, 2.6))], GOLD, bias=1.4))
    if o == 'warden':
        # Heavy plate around the Bastion's castle crest; LOCKDOWN opens red vents.
        p2 = sp.get('p2')
        lite = RED if p2 else WG_WHITE
        if front:
            for sgn in (-1, 1):
                plate = [T((6.2, 0.6 * sgn, 15.0)), T((5.4, 6.6 * W * sgn, 15.2)), T((5.0, 5.6 * W * sgn, 8.0)), T((6.4, 0.6 * sgn, 7.0))]
                parts.append(poly(cam, plate, WG_PLATE, 'torso', bias=3.6, edge='eef6ff'))
            # castle crest: a keep with three battlements and a wolf-eye window
            castle = [(-3.0, 6.6), (3.0, 6.6), (3.0, 11.2), (2.0, 11.2), (2.0, 10.2), (0.9, 10.2), (0.9, 12.8), (-0.9, 12.8),
                      (-0.9, 10.2), (-2.0, 10.2), (-2.0, 11.2), (-3.0, 11.2)]
            parts.append(poly(cam, [T((7.0, y, z)) for y, z in castle], M([WG_WHITE] * 5), None, line=False, bias=4.4))
            gate = [T((7.1, -0.9, 6.6)), T((7.1, 0.9, 6.6)), T((7.1, 0.9, 8.6)), T((7.1, -0.9, 8.6))]
            parts.append(poly(cam, gate, VISOR_RED if p2 else WG_DARK, None, line=False, bias=4.6))
            parts.append(dots(cam, [T((7.2, 0.0, 11.6))], RED, bias=5))
            parts.append(dots(cam, [T((6.0, k, 4.6)) for k in (-5, -3, -1, 1, 3, 5)], lite, bias=4.5))
            if p2:
                # open chest vents glowing red-hot on both sides of the crest
                for sgn in (-1, 1):
                    parts.append(line3(cam, T((6.4, 4.6 * sgn, 13.0)), T((6.2, 4.4 * sgn, 8.6)), 'ff6a7a', bias=4.8))
                    parts.append(line3(cam, T((6.4, 3.6 * sgn, 13.4)), T((6.2, 3.4 * sgn, 8.8)), RED, bias=4.8))
        else:
            for k in (-3.6, -1.2, 1.2, 3.6):
                parts.append(line3(cam, T((-5.6, k, 14.0)), T((-5.6, k, 5.0)), RED if p2 else '262e3a', bias=4))
            parts.append(dots(cam, [T((-6.0, k, 9.5)) for k in (-2.4, 0.0, 2.4)], RED, bias=5))
        for sh, sgn, g in ((shR, -1, 'armR'), (shL, 1, 'armL')):
            pc = add(sh, add(mul(left, 1.0 * sgn), (0, 0, -0.8)))
            parts.append(capsule(cam, add(pc, mul(fwd, -2.6)), add(pc, mul(fwd, 2.6)), 2.7 * S, 2.7 * S, WG_PLATE, g, bias=0.6))
            parts.append(line3(cam, add(add(pc, mul(fwd, -3.0)), (0, 0, 2.6 * S)), add(add(pc, mul(fwd, 3.0)), (0, 0, 2.6 * S)), lite, bias=1.2))
            if p2:
                parts.append(dots(cam, [add(add(pc, mul(fwd, f)), (0, 0, 2.9 * S)) for f in (-1.6, 0.0, 1.6)], 'ffb3c0', bias=1.4))

    if o == 'ferret':
        # Patched olive jacket, a salvaged chrome plate strapped over the chest,
        # the gang's amber ferret tag sprayed on the back.
        if front:
            parts.append(poly(cam, [T((6.0, -4.2, 14.0)), T((6.0, -0.4, 14.4)), T((5.8, -0.6, 8.4)), T((5.8, -3.8, 9.0))], CHROME, 'torso', bias=4, edge='a6b4ca'))
            parts.append(line3(cam, T((6.1, 4.2, 15.0)), T((6.0, -4.0, 6.0)), '2c2420', bias=4.5))  # strap
            parts.append(dots(cam, [T((6.4, -2.2, 12.0))], RED, bias=5))
        else:
            tag = [T((-6.0, -2.4, 12.6)), T((-6.0, -1.0, 10.4)), T((-6.0, 0.4, 12.6)), T((-6.0, 1.8, 10.4)), T((-6.0, 2.6, 11.6))]
            for a, b in zip(tag, tag[1:]):
                parts.append(line3(cam, a, b, SODIUM, bias=5))
        parts.append(blob(cam, add(shL, add(mul(left, 0.9), (0, 0, 0.5))), 3.4, 2.4, CHROME, 'armL', bias=0.4))
    if o == 'greatcoat':
        # Heavy coat, turned-up collar, a bandolier of red shells.
        if front:
            parts.append(line3(cam, T((6.2, 4.4, 15.0)), T((6.0, -3.8, 5.0)), '2c1c12', bias=4.4))
            parts.append(dots(cam, [lerp(T((6.6, 4.0, 14.4)), T((6.4, -3.4, 5.6)), f) for f in (0.15, 0.3, 0.45, 0.6, 0.75)], 'd04a2a', bias=4.8))
        else:
            parts.append(line3(cam, T((-5.8, -3.0, 12.0)), T((-5.8, 3.0, 12.0)), SODIUM, bias=4.6))
        parts.append(capsule(cam, add(shR, (0, 0, 1.6)), add(shL, (0, 0, 1.6)), 2.2 * rS, 2.2 * rS, top, 'torso', bias=0.5))  # collar
    if o == 'cloak':
        # A ragged cape over the shoulders; small charms on a cord.
        parts.append(blob(cam, add(chest, add(mul(fwd, -2.0), (0, 0, 2.5))), 7.2 * W * S, 6.0 * S, top, 'torso', bias=0.4 if not front else -0.4))
        if front:
            parts.append(dots(cam, [T((6.2, k, 13.0 - abs(k) * 0.5)) for k in (-1.6, 0.0, 1.6)], 'c8bca0', bias=5))
            parts.append(dots(cam, [T((6.2, 0.0, 12.0))], RED, bias=5.2))
    if o == 'marten':
        # Fitted dark suit, crossed knife harness, marten-fur collar with a cream throat.
        if front:
            parts.append(line3(cam, T((5.9, 4.0, 15.0)), T((5.7, -3.4, 5.0)), '3a2a20', bias=4.4))
            parts.append(line3(cam, T((5.9, -4.0, 15.0)), T((5.7, 3.4, 5.0)), '3a2a20', bias=4.4))
            parts.append(dots(cam, [T((6.2, 0.0, 10.0))], SODIUM, bias=4.8))
            parts.append(line3(cam, T((6.0, -4.0, 5.4)), T((6.0, 4.0, 5.4)), RED, bias=4.6))
        else:
            parts.append(line3(cam, T((-5.6, -3.0, 13.0)), T((-5.6, 3.0, 6.0)), '3a2a20', bias=4.4))
        fc = add(neck, (0, 0, -1.8))
        parts.append(blob(cam, fc, 5.6 * W * S, 2.7 * S, FUR, 'torso', bias=0.8))
        if front:
            parts.append(dots(cam, [add(fc, mul(fwd, 3.6 * S)), add(add(fc, mul(fwd, 3.4 * S)), (0, 0, -0.8))], FUR_CREAM, bias=1.6))
    if o == 'gangboss':
        # Tank top under a fur mantle, a heavy gold chain, the ferret tag on the back.
        rbm = 4.6 * rS ** 0.35 * 1.25
        parts.append(capsule(cam, add(add(shR, mul(left, 0.4 * W)), mul(up, -0.6)), add(add(shL, mul(left, -0.4 * W)), mul(up, -0.6)),
                             rbm, rbm, FUR, 'torso', bias=0.35))
        if front:
            chain = [T((6.8 + 0.6 * math.sin(a), 4.2 * math.cos(a), 14.4 - 4.2 * math.sin(a))) for a in [i * math.pi / 8 for i in range(1, 8)]]
            parts.append(dots(cam, chain, GOLD, bias=4.6))
            parts.append(dots(cam, [T((7.4, 0.0, 9.8))], 'fff4c8', bias=4.8))
            parts.append(line3(cam, T((6.4, -5.0, 5.0)), T((6.4, 5.0, 5.0)), sp['trim'], bias=4.6))
        else:
            tag = [T((-7.2, -3.0, 13.0)), T((-7.2, -1.2, 10.0)), T((-7.2, 0.6, 13.0)), T((-7.2, 2.4, 10.0)), T((-7.2, 3.4, 11.6))]
            for a, b in zip(tag, tag[1:]):
                parts.append(line3(cam, a, b, RED if sp.get('p2') else SODIUM, bias=5))

    # ---- head
    hs = S * (0.85 if sp['head'] == 'mech' else 1.0)
    parts.append(capsule(cam, neck, headC, 2.0 * hs * (1.5 if sp['head'] == 'bald' else 1.0), 2.0 * hs, sp['skin'] if sp['head'] in ('mohawk', 'bald', 'beanie', 'kiaune', 'seskas') else ARMOR_D, 'head'))
    h = sp['head']
    if h == 'mohawk':
        parts.append(blob(cam, headC, 4.0 * hs, 4.7 * hs, sp['skin'], 'head'))
        for i in range(5):
            fz = -3.0 + i * 1.6
            parts.append(capsule(cam, add(headC, add(mul(hfwd, fz), (0, 0, 3.6 * hs))), add(headC, add(mul(hfwd, fz - 0.6), (0, 0, 7.0 * hs - abs(i - 2) * 0.8))),
                                 1.1, 0.5, M(['5a0a4a', '8a1475', 'ff2bd6', 'ff7ae6', 'ffc8f6']), 'head', bias=0.1))
        if front:
            eye = add(add(headC, mul(hfwd, 3.6 * hs)), (0, 0, 0.6))
            parts.append(dots(cam, [add(eye, mul(left, -1.4)), add(eye, mul(left, 1.2))], RED, bias=3))
            mouth = add(add(headC, mul(hfwd, 3.4 * hs)), (0, 0, -2.4))
            parts.append(capsule(cam, add(mouth, mul(left, -1.8)), add(mouth, mul(left, 1.6)), 1.2, 1.2, GUNMETAL, 'head', bias=2.5))  # jaw implant
            parts.append(dots(cam, [mouth], RED_D, bias=3))
    elif h == 'hood':
        parts.append(blob(cam, add(add(headC, mul(hfwd, -0.9)), (0, 0, 0.7)), 5.0 * hs, 5.6 * hs, HOODIE, 'head'))
        if front:
            face = add(headC, mul(hfwd, 2.3))
            parts.append(blob(cam, add(face, (0, 0, -0.3)), 3.0, 3.7, SHADOW, 'head', bias=1.0))
            eye = add(add(headC, mul(hfwd, 3.6)), (0, 0, 0.8))
            parts.append(dots(cam, [add(eye, mul(left, -1.3)), add(eye, mul(left, 1.0))], ORANGE, bias=3.5))
            band = add(add(headC, mul(hfwd, 3.6)), (0, 0, -1.6))
            parts.append(capsule(cam, add(band, mul(left, -2.2)), add(band, mul(left, 2.0)), 1.4, 1.4, M(['3a0808', '6e1010', 'b0201c', 'd8402e', 'f06a4a']), 'head', bias=2.5))
    elif h == 'medmask':
        parts.append(blob(cam, headC, 4.0 * hs, 4.7 * hs, M(['1a1f2c', '2c3345', '434e68', '65739a', '8a98b8']), 'head'))
        parts.append(blob(cam, add(headC, (0, 0, 2.2)), 4.2 * hs, 2.8 * hs, LABCOAT, 'head', bias=0.05))  # cap
        if front:
            v = add(add(headC, mul(hfwd, 3.6)), (0, 0, 0.6))
            parts.append(capsule(cam, add(v, mul(left, -2.4)), add(v, mul(left, 2.0)), 1.0, 1.0, M([GREEN_D, GREEN_D, GREEN, 'a8ffc8', 'eafff2']), 'head', bias=3))
            m = add(add(headC, mul(hfwd, 3.4)), (0, 0, -2.2))
            parts.append(blob(cam, m, 2.3, 1.6, LABCOAT, 'head', bias=2.6))
    elif h == 'brawler':
        # Human brawler: shaved head, dark stubble cap, chrome jaw, red goggle band.
        parts.append(blob(cam, headC, 4.2 * hs, 4.8 * hs, sp['skin'], 'head'))
        parts.append(blob(cam, add(add(headC, mul(hfwd, -0.8)), (0, 0, 1.6)), 4.0 * hs, 3.4 * hs, M(['0a0808', '161210', '241c18', '332822', '443630']), 'head', bias=0.05))
        if front:
            v = add(add(headC, mul(hfwd, 3.7 * hs)), (0, 0, 0.6))
            parts.append(capsule(cam, add(v, mul(left, -2.8)), add(v, mul(left, 2.4)), 1.2, 1.2, M([RED_D, RED_D, RED, RED_HOT, 'ffffff']), 'head', bias=3))
            j = add(add(headC, mul(hfwd, 3.2 * hs)), (0, 0, -2.6))
            parts.append(capsule(cam, add(j, mul(left, -2.0)), add(j, mul(left, 1.8)), 1.5, 1.5, CHROME, 'head', bias=2.6))
            parts.append(dots(cam, [add(j, mul(left, -0.6)), add(j, mul(left, 0.6))], '30333e', bias=3))
        else:
            parts.append(line3(cam, add(add(headC, mul(left, -3.8)), (0, 0, 0.6)), add(add(headC, mul(left, 3.8)), (0, 0, 0.6)), RED_D, bias=1))
            parts.append(dots(cam, [add(add(headC, mul(hfwd, -3.6)), (0, 0, -1.0 + k)) for k in (0.0, 1.4)], '8fa3c7', bias=2))
    elif h == 'helmet':
        parts.append(blob(cam, headC, 4.6 * hs, 5.0 * hs, HELMET, 'head'))
        parts.append(capsule(cam, add(headC, add(mul(hfwd, -2.5), (0, 0, 3.8))), add(headC, add(mul(hfwd, 2.5), (0, 0, 4.0))), 1.0, 1.0, ARMOR_D, 'head', bias=0.1))
        if front:
            v = add(add(headC, mul(hfwd, 4.0)), (0, 0, 0.6))
            parts.append(capsule(cam, add(v, mul(left, -2.8)), add(v, mul(left, 2.4)), 0.9, 0.9, M([RED_D, RED_D, RED, RED_HOT, 'ffffff']), 'head', bias=3))
            parts.append(blob(cam, add(add(headC, mul(hfwd, 3.6)), (0, 0, -2.4)), 2.2, 1.4, ARMOR_D, 'head', bias=2.5))
    elif h == 'wgvisor':
        # Wolfguard helmet: smooth grey shell, a cold white visor band, ear lights
        parts.append(blob(cam, headC, 4.6 * hs, 5.0 * hs, WG_PLATE, 'head'))
        parts.append(capsule(cam, add(headC, add(mul(hfwd, -2.6), (0, 0, 3.9))), add(headC, add(mul(hfwd, 2.4), (0, 0, 4.1))), 0.9, 0.9, WG_STEEL, 'head', bias=0.1))
        if front:
            v = add(add(headC, mul(hfwd, 4.0)), (0, 0, 0.6))
            parts.append(capsule(cam, add(v, mul(left, -3.0)), add(v, mul(left, 2.6)), 1.1, 1.1, VISOR, 'head', bias=3))
            parts.append(blob(cam, add(add(headC, mul(hfwd, 3.6)), (0, 0, -2.4)), 2.2, 1.4, WG_STEEL, 'head', bias=2.5))
        parts.append(dots(cam, [add(headC, add(mul(left, -4.6 * hs), (0, 0, 0.4)))], RED, bias=2))
    elif h == 'cap':
        # Drill sergeant: bare scarred face, red cyber-eye, peaked officer cap with a red band
        parts.append(blob(cam, headC, 4.1 * hs, 4.7 * hs, sp['skin'], 'head'))
        cap = add(headC, (0, 0, 3.0 * hs))
        parts.append(blob(cam, cap, 4.8 * hs, 2.4 * hs, WG_DARK, 'head', bias=0.1))
        parts.append(capsule(cam, add(cap, add(mul(left, -4.4 * hs), (0, 0, -1.4))), add(cap, add(mul(left, 4.4 * hs), (0, 0, -1.4))), 0.9, 0.9, VISOR_RED, 'head', bias=0.2))
        if front:
            peak = add(add(cap, mul(hfwd, 4.2 * hs)), (0, 0, -1.8))
            parts.append(capsule(cam, add(peak, mul(left, -2.6)), add(peak, mul(left, 2.6)), 0.9, 0.9, WG_DARK, 'head', bias=2.8))
            parts.append(dots(cam, [add(add(cap, mul(hfwd, 4.0 * hs)), (0, 0, 0.2))], GOLD, bias=3.2))  # cap badge
            eye = add(add(headC, mul(hfwd, 3.7 * hs)), (0, 0, 0.2))
            parts.append(dots(cam, [add(eye, mul(left, 1.3))], '1a1014', bias=3))
            parts.append(dots(cam, [add(eye, mul(left, -1.4))], RED, bias=3.2))
            parts.append(line3(cam, add(eye, mul(left, -1.6)), add(add(eye, mul(left, -2.2)), (0, 0, -2.4)), '7a5a5a', bias=3.1))  # scar
            j = add(add(headC, mul(hfwd, 3.3 * hs)), (0, 0, -2.6))
            parts.append(capsule(cam, add(j, mul(left, -1.6)), add(j, mul(left, 1.4)), 1.0, 1.0, M(['33262a', '4a3a3a', '62504e', '7a6460', '957c78']), 'head', bias=2.6))
    elif h == 'warden':
        # Warden Kovas: a crested great-helm, a wide visor slit (white, red in LOCKDOWN)
        parts.append(blob(cam, add(headC, mul(hfwd, -0.4)), 4.6 * hs, 4.8 * hs, WG_PLATE, 'head'))
        parts.append(capsule(cam, add(headC, add(mul(hfwd, -3.2), (0, 0, 4.0 * hs))), add(headC, add(mul(hfwd, 3.0), (0, 0, 4.6 * hs))), 1.2, 0.8, WG_STEEL, 'head', bias=0.2))
        vis = VISOR_RED if sp.get('p2') else VISOR
        if front:
            v = add(add(headC, mul(hfwd, 4.2 * hs)), (0, 0, 0.8))
            parts.append(capsule(cam, add(v, mul(left, -3.2)), add(v, mul(left, 2.8)), 1.0, 1.0, vis, 'head', bias=3))
            gr = add(add(headC, mul(hfwd, 4.0 * hs)), (0, 0, -2.2))
            parts.append(dots(cam, [add(gr, mul(left, k)) for k in (-1.6, -0.5, 0.6, 1.7)], '12161d', bias=3))
        else:
            parts.append(dots(cam, [add(add(headC, mul(hfwd, -4.4 * hs)), (0, 0, k)) for k in (-1.5, 0.0, 1.5)], RED, bias=2))
    elif h == 'frhood':
        # Ferret runner: grey hood, faded red scarf over the mouth, one red cyber-eye
        parts.append(blob(cam, add(add(headC, mul(hfwd, -0.9)), (0, 0, 0.6)), 4.8 * hs, 5.4 * hs, FR_HOOD, 'head'))
        if front:
            face = add(headC, mul(hfwd, 2.4))
            parts.append(blob(cam, add(face, (0, 0, -0.2)), 2.9, 3.6, SHADOW, 'head', bias=1.0))
            eye = add(add(headC, mul(hfwd, 3.6)), (0, 0, 0.8))
            parts.append(dots(cam, [add(eye, mul(left, -1.3))], RED, bias=3.5))
            parts.append(dots(cam, [add(eye, mul(left, 1.1))], '6a4040', bias=3.4))
            sc = add(add(headC, mul(hfwd, 3.4)), (0, 0, -1.8))
            parts.append(capsule(cam, add(sc, mul(left, -2.4)), add(sc, mul(left, 2.2)), 1.5, 1.5, M(['2a0a0e', '4a1418', '6e2228', '8e3a3a', 'a85450']), 'head', bias=2.5))
    elif h == 'beanie':
        # Scattergun: knit cap, a respirator with amber filters, red goggles
        parts.append(blob(cam, headC, 4.1 * hs, 4.7 * hs, sp['skin'], 'head'))
        parts.append(blob(cam, add(headC, (0, 0, 2.4)), 4.4 * hs, 3.0 * hs, FR_KNIT, 'head', bias=0.1))
        if front:
            g = add(add(headC, mul(hfwd, 3.8)), (0, 0, 0.6))
            parts.append(capsule(cam, add(g, mul(left, -2.6)), add(g, mul(left, 2.4)), 1.0, 1.0, GUNMETAL, 'head', bias=2.8))
            parts.append(dots(cam, [add(g, mul(left, -1.3)), add(g, mul(left, 1.2))], RED, bias=3.2))
            m = add(add(headC, mul(hfwd, 3.6)), (0, 0, -2.2))
            parts.append(blob(cam, m, 2.4, 1.7, GUNMETAL, 'head', bias=2.6))
            parts.append(dots(cam, [add(m, mul(left, -1.9)), add(m, mul(left, 1.8))], SODIUM, bias=3.0))
    elif h == 'cowl':
        # Lurker: a deep cowl, nothing inside but a red eye slit
        parts.append(blob(cam, add(add(headC, mul(hfwd, -1.0)), (0, 0, 0.8)), 5.2 * hs, 5.8 * hs, FR_CLOAK, 'head'))
        parts.append(capsule(cam, add(headC, add(mul(hfwd, -4.0), (0, 0, 4.6))), add(headC, add(mul(hfwd, -6.0), (0, 0, 1.0))), 1.6, 0.8, FR_CLOAK, 'head', bias=-0.2))
        if front:
            face = add(headC, mul(hfwd, 2.4))
            parts.append(blob(cam, face, 3.0, 3.8, SHADOW, 'head', bias=1.0))
            e = add(add(headC, mul(hfwd, 3.8)), (0, 0, 0.6))
            parts.append(line3(cam, add(e, mul(left, -1.6)), add(e, mul(left, 1.3)), RED, bias=3.5))
    elif h == 'kiaune':
        # Kiaunė: pale face, dark marten-mask band over red eyes, undercut and a long tail of hair
        parts.append(blob(cam, headC, 3.9 * hs, 4.5 * hs, sp['skin'], 'head'))
        hair = M(['070506', '120c0c', '1e1414', '2e2020', '443030'])
        parts.append(blob(cam, add(add(headC, mul(hfwd, -0.2)), (0, 0, 2.6)), 4.3 * hs, 3.0 * hs, hair, 'head', bias=0.7))
        if front:
            # a long fringe swept over one side of the brow, the undercut on the other
            fr0 = add(add(headC, mul(hfwd, 3.0 * hs)), (0, 0, 3.0 * hs))
            parts.append(capsule(cam, add(fr0, mul(left, 1.6)), add(add(fr0, mul(left, -2.6)), (0, 0, -2.0)), 1.3, 0.8, hair, 'head', bias=2.9))
        tail0 = add(add(headC, mul(hfwd, -3.6 * hs)), (0, 0, 1.6))
        parts.append(capsule(cam, tail0, add(add(tail0, mul(hfwd, -2.4)), (0, 0, -8.5)), 1.3, 0.7, hair, 'head', bias=-0.5 if front else 0.5))
        if front:
            band = add(add(headC, mul(hfwd, 3.5 * hs)), (0, 0, 0.5))
            parts.append(capsule(cam, add(band, mul(left, -2.8)), add(band, mul(left, 2.6)), 1.2, 1.2, M(['060406', '0e0a0c', '181214', '221a1c', '2e2426']), 'head', bias=2.8))
            parts.append(dots(cam, [add(band, mul(left, -1.3)), add(band, mul(left, 1.2))], RED, bias=3.3))
            parts.append(dots(cam, [add(add(headC, mul(hfwd, 3.3 * hs)), (0, 0, -2.4))], '7a5a5a', bias=3))
        else:
            parts.append(dots(cam, [add(add(headC, mul(left, k)), (0, 0, 2.6)) for k in (-1.0, 1.0)], RED_D, bias=1))
    elif h == 'seskas':
        # Šeškas: slicked-back hair with a grey streak, the ferret's mask tattooed
        # across red eyes, gold teeth
        parts.append(blob(cam, headC, 4.3 * hs, 4.8 * hs, sp['skin'], 'head'))
        hair = M(['060506', '100d0e', '1c1618', '2a2224', '3c3234'])
        parts.append(blob(cam, add(add(headC, mul(hfwd, -0.6)), (0, 0, 2.6)), 4.3 * hs, 2.9 * hs, hair, 'head', bias=0.7))
        parts.append(line3(cam, add(add(headC, mul(hfwd, 1.6)), (0, 0, 4.4 * hs)), add(add(headC, mul(hfwd, -3.6)), (0, 0, 3.2 * hs)), '8a8e98', bias=0.3))
        eyec = 'ffb3c0' if sp.get('p2') else RED
        if front:
            band = add(add(headC, mul(hfwd, 3.8 * hs)), (0, 0, 0.6))
            parts.append(capsule(cam, add(band, mul(left, -3.2)), add(band, mul(left, 3.0)), 1.4, 1.4, M(['060406', '0e0a0c', '181214', '221a1c', '2e2426']), 'head', bias=2.8))
            parts.append(dots(cam, [add(band, mul(left, -1.5)), add(band, mul(left, 1.4))], eyec, bias=3.3))
            j = add(add(headC, mul(hfwd, 3.5 * hs)), (0, 0, -2.6))
            parts.append(dots(cam, [add(j, mul(left, k)) for k in (-0.9, 0.0, 0.9)], GOLD, bias=3.2))
        else:
            parts.append(dots(cam, [add(add(headC, mul(hfwd, -4.2 * hs)), (0, 0, k)) for k in (-1.2, 0.4)], eyec, bias=2))
    elif h == 'borg':
        # Full-conversion cyborg: armoured cowl, bare chrome skull face, red optics.
        parts.append(blob(cam, add(headC, mul(hfwd, -0.6)), 4.4 * hs, 4.6 * hs, JUG_D, 'head'))
        if front:
            face = add(headC, mul(hfwd, 2.4 * hs))
            parts.append(blob(cam, add(face, (0, 0, -0.4)), 3.0 * hs, 3.6 * hs, CHROME, 'head', bias=1.0))
            eye = add(add(headC, mul(hfwd, 4.0 * hs)), (0, 0, 0.8))
            for sx in (-1.5, 1.4):
                parts.append(blob(cam, add(eye, mul(left, sx)), 1.7, 1.4, M(['050508'] * 5), 'head', bias=2.6))
            parts.append(blob(cam, add(eye, mul(left, -1.5)), 1.1, 0.9, M([RED_D, RED, RED_HOT, 'ffffff', 'ffffff']), 'head', bias=3))
            parts.append(blob(cam, add(eye, mul(left, 1.4)), 1.1, 0.9, M([RED_D, RED, RED_HOT, 'ffffff', 'ffffff']), 'head', bias=3))
            jaw = add(add(headC, mul(hfwd, 3.9 * hs)), (0, 0, -2.6))
            parts.append(dots(cam, [add(jaw, mul(left, k)) for k in (-1.6, -0.5, 0.6, 1.7)], '1c1e26', bias=3))
            parts.append(line3(cam, add(eye, mul(left, -3.0)), add(eye, mul(left, -4.4)), RED, bias=3))
        else:
            parts.append(dots(cam, [add(add(headC, mul(hfwd, -4.2 * hs)), (0, 0, k)) for k in (-1.5, 0.0, 1.5)], RED, bias=2))

    # ---- arms
    def arm(side, sh, hand, pole, sleeve, fore, fore_r, hand_r, hand_mat, hb=0.2):
        el = ik(sh, hand, 10.5 * S, 10.0 * S, pole)
        g = 'arm' + side
        parts.append(capsule(cam, sh, el, 2.6 * rS, 2.3 * rS, sleeve, g))
        parts.append(capsule(cam, el, hand, fore_r[0], fore_r[1], fore, g))
        parts.append(blob(cam, hand, hand_r, hand_r, hand_mat, g, bias=hb))
        return el

    big = sp['weapon'] in ('gauntlets', 'mechfists')
    asc = sp.get('armscale', 1.0)
    fore_r = (3.4 * rS * asc, 4.0 * rS * asc) if big else (2.3 * rS, 2.0 * rS)
    hand_r = 3.4 * rS * asc if big else 1.9 * rS
    poleR, poleL = (-0.4, -0.6, -1.0), (-0.4, 0.6, -1.0)
    handR, handL = P['handR'], P['handL']
    gun = P.get('gun')
    hand_bias = 0.2
    if gun and gun.get('mount', 0) > 0:
        gun = dict(gun)
        butt = add(shR, add(mul(left, 2.2), (0.6, 0.0, -0.4)))
        gun['grip'] = add(lerp(gun['grip'], add(butt, mul(gun['dir'], 5.5)), gun['mount']), mul(gun['dir'], -0.8 * gun.get('kick', 0.0)))
    if gun and not P.get('dead', 0) > 0.5:
        handR = gun['grip']
        handL = add(add(gun['grip'], mul(gun['dir'], 7.0)), (0, 0, -1.1))
        poleR, poleL = (-0.5, -0.6, -1.0), (0.0, 0.5, -1.0)
        hand_bias = 7.5
    elR = arm('R', shR, handR, poleR, sp['sleeve'], sp['fore'], fore_r, hand_r, sp['hand'], hb=hand_bias)
    elL = arm('L', shL, handL, poleL, sp['sleeve'], sp['fore'], fore_r, hand_r, sp['hand'])
    if o == 'vest':
        # cheap cyber-arm on the left, spiked shoulder on the right
        parts.append(capsule(cam, elL, handL, 2.2 * rS, 2.0 * rS, CHROME, 'armL', bias=0.2))
        parts.append(dots(cam, [lerp(elL, handL, 0.5)], RED, bias=1))
        parts.append(blob(cam, add(shR, (0, 0, 1.0)), 3.2, 2.4, LEATHER_RED, 'armR', bias=0.4))
        parts.append(dots(cam, [add(shR, (0.0, -1.5, 3.4)), add(shR, (1.2, -0.5, 3.6)), add(shR, (-1.2, -0.5, 3.4))], 'e6f1ff', bias=1))

    # ---- weapons
    flash = P['flash']
    wd = norm(P['wdir'])
    wp = sp['weapon']
    if wp == 'pipe':
        tip = add(handR, mul(wd, 17.0))
        parts.append(capsule(cam, add(handR, mul(wd, -2.0)), tip, 1.1, 1.3, RUST, 'weapon', bias=2))
        nails = [add(add(handR, mul(wd, f)), (0.0, 0.0, 0.0)) for f in (13.0, 15.0, 16.5)]
        parts.append(dots(cam, [add(n, (1.6, 0.0, 0.8)) for n in nails] + [add(n, (-1.4, 0.5, -0.6)) for n in nails], 'c8d4ea', bias=2.5))
        parts.append(dots(cam, [add(handR, mul(wd, f)) for f in (4.0, 6.0, 8.0)], RED, bias=2.6))  # glowing wire wrap
        geo['tip'] = tip
        geo['in'] = add(handR, mul(wd, 11.0))
    elif wp in ('pistol', 'injector'):
        L = 6.5 if wp == 'pistol' else 8.0
        upv = norm(sub((0, 0, 1), mul(wd, wd[2])))
        body = WHITE_GUN if wp == 'injector' else GUNMETAL
        pts = [add(handR, add(mul(wd, -1.0), mul(upv, 1.8))), add(handR, add(mul(wd, L), mul(upv, 1.8))),
               add(handR, add(mul(wd, L), mul(upv, 0.4))), add(handR, add(mul(wd, -1.0), mul(upv, -0.4)))]
        parts.append(poly(cam, pts, body, 'weapon', bias=11, edge='8a98b8' if wp == 'pistol' else 'ffffff'))
        parts.append(capsule(cam, add(handR, mul(upv, -0.6)), add(handR, add(mul(wd, -0.6), mul(upv, -2.6))), 0.8, 0.8, body, 'weapon', bias=10.8))
        if wp == 'injector':
            vial = add(handR, add(mul(wd, 3.0), mul(upv, 2.8)))
            parts.append(capsule(cam, add(vial, mul(wd, -1.5)), add(vial, mul(wd, 1.5)), 1.1, 1.1, GREEN_FIRE, 'weapon', bias=11.2))
            parts.append(line3(cam, add(handR, add(mul(wd, L), mul(upv, 1.1))), add(handR, add(mul(wd, L + 2.5), mul(upv, 1.1))), 'e6f1ff', bias=11.2))
        else:
            parts.append(dots(cam, [add(handR, add(mul(wd, 1.0), mul(upv, 2.0)))], RED, bias=11.3))
        if flash:
            mz = add(handR, add(mul(wd, L + 0.5), mul(upv, 1.1)))
            mat = GREEN_FIRE if wp == 'injector' else FIRE
            cone = [mz, add(mz, add(mul(wd, 5.0), mul(upv, 2.0))), add(mz, mul(wd, 7.0)), add(mz, add(mul(wd, 5.0), mul(upv, -2.0)))]
            parts.append(poly(cam, cone, mat, None, line=False, bias=12))
            parts.append(line3(cam, mz, add(mz, mul(wd, 10.0)), 'eafff2' if wp == 'injector' else 'fff6c8', bias=12.5))
        for a in P.get('ages', []):
            if 0.1 <= a < 0.5:
                kk = a / 0.5
                c3 = add(handR, add(mul(wd, L + 2 + 2 * kk), (0, 0, 1.5 + 4 * kk)))
                parts.append(dots(cam, [c3, add(c3, (0.6, 0.0, 0.8))], '5c6880', bias=12))
    elif wp in ('knife', 'twinknives', 'longblade'):
        def blade(hand, d, L, w0, mat, edge, b=2.0):
            upv = norm(sub((0, 0, 1), mul(d, d[2]))) if abs(d[2]) < 0.95 else (1, 0, 0)
            pts = [add(hand, add(mul(d, 1.0), mul(upv, w0))), add(hand, add(mul(d, L * 0.8), mul(upv, w0))),
                   add(hand, mul(d, L)), add(hand, add(mul(d, 1.0), mul(upv, -w0 * 0.4)))]
            parts.append(poly(cam, pts, mat, 'weapon', bias=b, edge=edge))
            parts.append(capsule(cam, add(hand, mul(d, -1.6)), add(hand, mul(d, 0.8)), 0.8, 0.8, GUNMETAL, 'weapon', bias=b - 0.1))
            return add(hand, mul(d, L))
        if wp == 'longblade':
            tip = blade(handR, wd, 16.0, 1.3, M(['2a2420', '4a4440', '7a746c', 'a8a29a', 'd8d4cc']), 'e8e4dc')
            parts.append(dots(cam, [add(handR, mul(wd, f)) for f in (-0.8, 0.0)], PURPLE, bias=2.6))
            geo['in'] = add(handR, mul(wd, 9.0))
        else:
            tip = blade(handR, wd, 7.0 if wp == 'knife' else 7.5, 0.9, CHROME, 'e8f0ff')
            geo['in'] = add(handR, mul(wd, 3.0))
            if wp == 'twinknives':
                blade(handL, norm(P.get('wdirL', (0.6, 0.0, -0.8))), 7.5, 0.9, CHROME, 'e8f0ff')
            parts.append(dots(cam, [add(handR, mul(wd, -0.6))], SODIUM if wp == 'knife' else RED, bias=2.6))
        geo['tip'] = tip
    elif wp in ('rifle', 'riotgun', 'sawnoff') and gun:
        G, A = gun['grip'], gun['dir']
        U = norm(sub((0, 0, 1), mul(A, A[2])))
        gl = sp.get('gunlen', 1.0)

        def at(f, u=0.0):
            return add(G, add(mul(A, f), mul(U, u)))
        if wp == 'sawnoff':
            # Ferret scattergun: a sawn-off double barrel on a taped wooden grip
            parts.append(poly(cam, [at(-4.5, 0.8), at(0, 1.2), at(0.5, -1.0), at(-3.5, -3.0)], RUST, 'gun', bias=6))
            parts.append(poly(cam, [at(-0.5, 1.8), at(3.5, 1.8), at(3.5, -1.0), at(-0.5, -1.4)], GUNMETAL, 'gun', bias=6, edge='6e7486'))
            parts.append(capsule(cam, at(3.0, 1.2), at(10.0, 1.2), 0.9, 0.9, GUNMETAL, 'gun', bias=6))
            parts.append(capsule(cam, at(3.0, -0.4), at(10.0, -0.4), 0.9, 0.9, GUNMETAL, 'gun', bias=6.05))
            parts.append(dots(cam, [at(-1.5, 0.2), at(-2.5, -0.6)], SODIUM, bias=6.4))  # tape
            muzzle = 10.5
        elif wp == 'riotgun':
            # Kovas' riot gun: a fat drum-fed shotgun with a white muzzle light
            gm = WG_STEEL
            parts.append(poly(cam, [at(-6.0, 1.6), at(0, 1.8), at(0, -1.6), at(-6.0, -2.4)], WG_DARK, 'gun', bias=6))
            parts.append(poly(cam, [at(-0.5, 2.6), at(12.0, 2.6), at(12.5, -1.4), at(-0.5, -2.2)], gm, 'gun', bias=6, edge='95a4ba'))
            parts.append(capsule(cam, at(11.5, 0.8), at(19.0, 0.8), 1.6, 1.5, WG_DARK, 'gun', bias=6))
            parts.append(blob(cam, at(5.0, -3.4), 3.0, 2.8, WG_DARK, 'gun', bias=6.1))  # drum
            parts.append(dots(cam, [at(19.2, 2.6)], WG_WHITE, bias=6.5))
            parts.append(line3(cam, at(1.0, 0.4), at(11.0, 0.4), RED if sp.get('p2') else WG_WHITE, bias=6.3))
            muzzle = 19.5
        else:
            parts.append(poly(cam, [at(-5.5, 1.2), at(0, 1.4), at(0, -1.2), at(-5.5, -1.8)], GUNMETAL, 'gun', bias=6))
            parts.append(poly(cam, [at(-0.5, 2.0), at(10.0 * gl, 2.0), at(10.5 * gl, -1.0), at(-0.5, -1.8)], sp.get('gunmat', ARMOR), 'gun', bias=6, edge='8391b0'))
            parts.append(capsule(cam, at(9.5 * gl, 0.6), at(17.0 * gl, 0.6), 0.9, 0.8, GUNMETAL, 'gun', bias=6))
            parts.append(poly(cam, [at(4.0, -1.5), at(6.0, -1.5), at(6.5, -5.0), at(4.5, -5.0)], GUNMETAL, 'gun', bias=6.1))  # magazine
            parts.append(dots(cam, [at(7.0, 2.6)], RED, bias=6.4))
            parts.append(line3(cam, at(1.0, 0.2), at(9.0 * gl, 0.2), sp.get('gunline', PURPLE), bias=6.3))
            muzzle = 17.0 * gl
        if gun.get('mount', 0) > 0.5:
            parts.append(line3(cam, at(muzzle, 0.6), at(muzzle + 13.0, 0.6), 'a01430', bias=6.2))  # laser
        if flash:
            tip = at(muzzle + 0.5, 0.6)
            cone = [tip, add(tip, add(mul(A, 6.0), mul(U, 2.2))), add(tip, mul(A, 8.0)), add(tip, add(mul(A, 6.0), mul(U, -2.2)))]
            parts.append(poly(cam, cone, FIRE, None, line=False, bias=12))
            parts.append(line3(cam, tip, add(tip, mul(A, 11.0)), 'fff6c8', bias=12.5))
        for a in gun.get('ages', []):
            if 0.05 <= a < 0.3:
                kk = a / 0.3
                c3 = at(1.5 + 2 * kk, 2.5 + 5 * kk - 6 * kk * kk)
                parts.append(dots(cam, [c3], 'ffe14d', bias=8))
    elif wp == 'shieldbaton':
        # Riot baton with a shock tip in the right hand
        tip = add(handR, mul(wd, 11.0))
        parts.append(capsule(cam, add(handR, mul(wd, -1.5)), tip, 0.9, 1.0, WG_DARK, 'weapon', bias=2))
        parts.append(dots(cam, [tip, add(tip, mul(wd, -1.2))], 'c8e6fa' if not flash else 'ffffff', bias=2.6))
        if flash:
            parts.append(dots(cam, [add(tip, (0.8, 1.2, 1.4)), add(tip, (-1.0, -0.6, 1.8)), add(tip, (1.6, -1.0, -0.4))], '9af8ff', bias=3))
        geo['tip'] = tip
        geo['in'] = add(handR, mul(wd, 6.0))
    elif big:
        # chrome / mech gauntlets: pistons, glowing vents, knuckle plates
        vent = RED if wp == 'gauntlets' else GOLD
        for side, el, hd in (('R', elR, handR), ('L', elL, handL)):
            g = 'arm' + side
            fdir = norm(sub(hd, el))
            perp = norm(cross(fdir, (0, 0, 1))) if abs(fdir[2]) < 0.95 else (0, 1, 0)
            upv = norm(cross(perp, fdir))
            for oo in (-1.4, 1.4):
                parts.append(capsule(cam, add(lerp(el, hd, 0.05), add(mul(perp, oo * rS), mul(upv, 3.4 * rS))),
                                     add(lerp(el, hd, 0.7), add(mul(perp, oo * rS), mul(upv, 3.2 * rS))), 0.9 * rS, 0.8 * rS, CHROME, g, bias=0.6))
            hot = P['charge'] > 0.5 or flash or sp.get('p2')
            parts.append(dots(cam, [add(lerp(el, hd, kk), mul(upv, -3.4 * rS)) for kk in (0.3, 0.45, 0.6)], 'ffe14d' if hot else vent, bias=1.5))
            kc = add(hd, mul(fdir, 2.4 * rS))
            parts.append(capsule(cam, add(kc, mul(perp, -2.8 * rS)), add(kc, mul(perp, 2.8 * rS)), 1.7 * rS, 1.7 * rS, CHROME if wp == 'gauntlets' else JUG, g, bias=1.0))
            geo['fist' + side] = kc
            if sp.get('p2'):
                # FRENZY: steam rising off the red-hot forearms
                ph = P.get('t', 0.0)
                puffs = []
                for j in range(3):
                    f = (ph * 2.0 + j / 3.0) % 1.0
                    base_ = lerp(el, hd, 0.25 + 0.2 * j)
                    puffs.append(add(base_, (0.6 * math.sin(6 * f + j), 0.4 * j - 0.4, 3.0 * rS + 9.0 * f)))
                parts.append(dots(cam, puffs, 'd8dce4', bias=3))
                parts.append(dots(cam, [add(q, (0.5, 0.5, -1.2)) for q in puffs], '8a909c', bias=2.9))
        if P['impact'] >= 0:
            # ground shockwave where the fists hit, with flying debris
            age = P['impact'] / 0.35
            ctr = lerp(geo['fistR'], geo['fistL'], 0.5)
            ctr = (ctr[0], ctr[1], 0.6)
            rad = (4.0 + 14.0 * age) * (1.4 if wp == 'mechfists' else 1.0)
            ring = [add(ctr, (rad * math.cos(a), rad * math.sin(a), 0.0)) for a in [i * math.pi / 10 for i in range(20)]]
            col = 'fff2c0' if age < 0.35 else GOLD if age < 0.7 else 'a0400e'
            for i in range(20):
                parts.append(line3(cam, ring[i], ring[(i + 1) % 20], col, bias=-20 if i < 10 else 20))
            if age < 0.6:
                parts.append(blob(cam, add(ctr, (0, 0, 2.0)), 5.0 - 3 * age, 3.0 - 2 * age, FIRE, None, line=False, bias=15))
                deb = [add(ctr, ((i - 3) * 2.2, ((i * 37) % 7 - 3) * 1.5, 2.0 + 9 * age - 3 * ((i * 13) % 4) * age)) for i in range(7)]
                parts.append(dots(cam, deb, '8a8f9c', bias=16))

    if wp == 'shieldbaton':
        # The tower shield on the left arm: tall plate, white wolf crest, a
        # cold window slit, red light. Faces the way the body faces.
        sc = add(handL, mul(fwd, 2.4))
        hw, top_, bot_ = 5.4 * S, 10.0 * S, -12.0 * S

        def sh(a, z):
            return add(sc, add(mul(left, a), mul(up, z)))
        quad = [sh(-hw, top_), sh(hw, top_), sh(hw, bot_), sh(-hw, bot_)]
        sb = 9.0 if cam.front else -3.0
        parts.append(poly(cam, quad, WG_PLATE if cam.front else WG_STEEL, 'shield', bias=sb, edge='eef6ff' if cam.front else None))
        if cam.front:
            out = mul(fwd, 0.4)
            parts.append(line3(cam, add(sh(-hw * 0.7, top_ - 2.6), out), add(sh(hw * 0.7, top_ - 2.6), out), '7aa8cc', bias=sb + 0.5))
            crest = [sh(-1.8, 2.6), sh(-1.0, 4.0), sh(-0.3, 2.8), sh(0.3, 2.8), sh(1.0, 4.0), sh(1.8, 2.6), sh(0.0, -0.8)]
            parts.append(poly(cam, [add(q, out) for q in crest], M([WG_WHITE] * 5), None, line=False, bias=sb + 0.6))
            parts.append(dots(cam, [add(sh(0.0, -6.0), out)], RED, bias=sb + 0.7))
            parts.append(line3(cam, add(sh(-hw, -9.0), out), add(sh(hw, -9.0), out), PURPLE, bias=sb + 0.5))

    # ---- smear for melee swings
    prev = P0.get('prev')
    if prev is not None and flash and wp in ('pipe', 'shieldbaton', 'knife', 'twinknives', 'longblade'):
        pg = draw_geo(kind, prev, cam)
        if 'tip' in pg:
            smear = M(['8f1426', 'b02030', 'ff3355', 'ff7a8a', 'ffc0c8']) if wp != 'shieldbaton' else M(['1a4a6a', '2a7aa8', '6fc8ff', 'b8ecff', 'f0fcff'])
            parts.append(poly(cam, [pg['in'], pg['tip'], geo['tip'], geo['in']], smear, None, line=False, bias=7.5))
            parts.append(line3(cam, pg['tip'], geo['tip'], 'ffd0d8' if wp != 'shieldbaton' else 'eaffff', bias=8))
    P0['_geo'] = geo
    return compose(parts, cam.w, cam.h)


def draw_geo(kind, P, cam):
    draw(kind, P, cam)
    return P.get('_geo', {})


# ------------------------------------------------------------------ turret
def box(cam, c, hx, hy, hz, yaw, mat, group, bias=0.0, pivot=None, edge=None):
    """Solid box (only faces the camera sees), flat-toned per face."""
    pv = pivot or c
    corners = {}
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                q = add(c, (sx * hx, sy * hy, sz * hz))
                corners[(sx, sy, sz)] = rot_yaw(q, pv, yaw)
    out = []
    faces = [((1, 0, 0), 2), ((-1, 0, 0), 1), ((0, 1, 0), 1), ((0, -1, 0), 2), ((0, 0, 1), 3)]
    for n, tone_i in faces:
        nn = rot_yaw(n, (0, 0, 0), yaw)
        depth = nn[0] * math.cos(cam.psi) - nn[1] * math.sin(cam.psi)
        if n[2] == 0 and depth <= 0.02:
            continue
        ax = [i for i in range(3) if n[i] != 0][0]
        others = [i for i in range(3) if i != ax]
        quad = []
        for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            key = [0, 0, 0]
            key[ax] = n[ax]
            key[others[0]] = u
            key[others[1]] = v
            quad.append(corners[tuple(key)])
        col = mat['ramp'][tone_i]
        if n[2] == 0 and n[0] == 0:
            col = mat['ramp'][1 if depth < 0.6 else 2]
        out.append(poly(cam, quad, M([col] * 5), group, bias=bias + (0.3 if n[2] else 0.0), shade='flat', edge=edge if n[2] else None))
    return out


def draw_turret(P, cam):
    """Armoured sentry gun: braced four-leg base, turning gun housing with a
    front shield, twin barrels, a big red sensor eye and an ammo drum."""
    parts = []
    Z = 1.25
    yaw = P.get('yaw', 0.0)
    dead = P.get('dead', 0.0)
    k = P.get('kick', 0.0)
    hz = 15.0 * Z - 4.0 * dead          # housing sags when destroyed

    def H(x, y, z):
        """Point on the turning housing (local x forward)."""
        q = (x * Z, y * Z, hz + z * Z)
        q = rot_yaw(q, (0, 0, hz), yaw)
        return rot_pitch(q, (0, 0, hz), 0.35 * dead) if dead else q
    leg = M(['0b0c10', '1f2330', '343b4e', '515b74', '7a86a0'])
    # four braced legs with foot pads
    for a in (0.25, 0.75, 1.25, 1.75):
        ang = math.pi * a
        foot = (10.0 * Z * math.cos(ang), 10.0 * Z * math.sin(ang), 1.0)
        knee = (6.5 * Z * math.cos(ang), 6.5 * Z * math.sin(ang), 5.5 * Z)
        parts.append(capsule(cam, (0, 0, 7.0 * Z), knee, 1.6, 1.4, leg, 'legs'))
        parts.append(capsule(cam, knee, foot, 1.4, 1.2, leg, 'legs'))
        parts.append(blob(cam, foot, 2.2, 1.1, GUNMETAL, 'legs'))
    parts.extend(box(cam, (0, 0, 6.5 * Z), 3.6 * Z, 3.6 * Z, 1.6 * Z, 0.0, ARMOR_D, 'base', edge='8391b0'))
    parts.append(capsule(cam, (0, 0, 8.0 * Z), (0, 0, hz - 3.0 * Z), 2.2 * Z, 2.2 * Z, GUNMETAL, 'post'))
    # gun housing
    parts.extend(box(cam, (0, 0, hz), 4.6 * Z, 3.6 * Z, 3.0 * Z, yaw, ARMOR, 'head', edge='a2b2d0'))
    # hazard stripes along the housing sides
    parts.append(dots(cam, [H(-3.0 + i * 1.5, s2 * 3.8, -1.6) for i in range(5) for s2 in (-1, 1)], GOLD, bias=1.0))
    # front shield plate, angled
    sh = [H(5.0, -4.6, 3.6), H(5.0, 4.6, 3.6), H(6.0, 4.6, -2.8), H(6.0, -4.6, -2.8)]
    parts.append(poly(cam, sh, HELMET, 'shield', bias=0.8, edge='a2b2d0'))
    # twin barrels through the shield
    for yy in (-1.5, 1.5):
        parts.append(capsule(cam, H(4.0 - k, yy, 0.2), H(15.0 - k, yy, 0.2), 0.9 * Z, 0.8 * Z, GUNMETAL, 'barrel', bias=1.0))
        parts.append(capsule(cam, H(13.0 - k, yy, 0.2), H(15.0 - k, yy, 0.2), 1.2 * Z, 1.2 * Z, GUNMETAL, 'barrel', bias=1.1))
    # sensor eye on top
    lit = P.get('sensor', 1.0)
    eye_mat = M([RED_D, RED_D, RED, RED_HOT, 'ffffff']) if lit > 0.5 else M(['2a0610'] * 5)
    parts.extend(box(cam, (1.5 * Z, 0, hz + 4.0 * Z), 2.2 * Z, 1.8 * Z, 1.2 * Z, yaw, GUNMETAL, 'eyebox', pivot=(0, 0, hz)))
    parts.append(blob(cam, H(3.9, 0.0, 4.0), 1.6, 1.4, eye_mat, 'eyebox', bias=2.0))
    if lit > 0.5 and not dead:
        parts.append(line3(cam, H(4.2, 0.0, 4.0), H(14.0, 0.0, 1.5), '7a1424', bias=1.5))
    # ammo drum on the side, feed belt
    parts.append(blob(cam, H(-1.5, 5.4, -0.5), 2.6, 2.6, GUNMETAL, 'drum', bias=-0.4))
    parts.append(dots(cam, [H(0.5 + i, 4.6, 0.0) for i in range(3)], ORANGE, bias=0.5))
    if P.get('flash'):
        A = norm(sub(H(1.0, 0, 0), H(0.0, 0, 0)))
        for yy in (-1.5, 1.5):
            tip = H(15.6 - k, yy, 0.2)
            cone = [tip, add(tip, add(mul(A, 5.0), (0, 0, 2.0))), add(tip, mul(A, 8.0)), add(tip, add(mul(A, 5.0), (0, 0, -2.0)))]
            parts.append(poly(cam, cone, FIRE, None, line=False, bias=12))
        parts.append(line3(cam, H(16.0 - k, 0, 0.2), add(H(16.0 - k, 0, 0.2), mul(A, 12.0)), 'fff6c8', bias=12.5))
    if dead > 0.3:
        parts.append(dots(cam, [H(0.0, 0.0, 6.0 + 4 * dead), H(1.5, 0.5, 8.0 + 5 * dead), H(-1.0, -0.5, 10.0 + 4 * dead)], '5c6880', bias=10))
        if dead < 0.8:
            parts.append(dots(cam, [H(3.0, -2.0, 3.0), H(-2.0, 2.0, 2.0), H(5.0, 1.0, 1.0)], 'ffe14d', bias=10))
    return compose(parts, cam.w, cam.h)


def turret_pose(name, t):
    tau = 2 * math.pi
    p = {'yaw': 0.0, 'kick': 0.0, 'flash': 0.0, 'sensor': 1.0, 'dead': 0.0}
    if name in ('idle', 'walk'):
        p['yaw'] = 0.18 * math.sin(tau * t)       # slow scanning sweep
        p['sensor'] = 1.0 if int(t * 8) % 4 != 3 else 0.0
    elif name == 'attack':
        for sh in (0.25, 0.375, 0.5, 0.625):
            if sh <= t < sh + 0.125:
                p['kick'] = 1.5 * (1 - (t - sh) / 0.125)
            if sh <= t < sh + 0.06:
                p['flash'] = 1.0
    elif name == 'hit':
        p['yaw'] = 0.12 * math.sin(math.pi * t * 3)
        p['sensor'] = 0.0 if t > 0.2 else 1.0
    elif name == 'death':
        p['dead'] = seg(t, 0.1, 0.8)
        p['sensor'] = 0.0
    return p


# ------------------------------------------------------------------ drone
def draw_drone(P, cam):
    """Wolfguard security drone: a small armoured pod on four rotor arms, a
    cold white floodlight on the nose throwing a pale cone to the floor, a red
    sensor and a stubby gun underneath. Hovers; drops and sparks when killed."""
    parts = []
    Z = 1.15
    yaw = P.get('yaw', 0.0)
    dead = P.get('dead', 0.0)
    tilt = P.get('tilt', 0.0) + 0.6 * dead
    hz = mix(20.0 + P.get('bob', 0.0), 4.0, seg(dead, 0.0, 0.7))

    def H(x, y, z):
        q = (x * Z, y * Z, hz + z * Z)
        q = rot_yaw(q, (0, 0, hz), yaw)
        return rot_pitch(q, (0, 0, hz), tilt)
    spin = P.get('spin', 0.0)
    for ax, ay in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
        hub = H(5.2 * ax, 5.2 * ay, 1.2)
        parts.append(capsule(cam, H(1.8 * ax, 1.8 * ay, 0.8), hub, 0.8, 0.7, WG_STEEL, 'arms'))
        # rotor: a blurred disc and two blade tips that move frame to frame
        parts.append(blob(cam, add(hub, (0, 0, 0.8)), 3.4 * Z, 0.6, M(['1c212b', '2a313e', '414c5c', '64738a', '95a4ba']), 'rotor', bias=0.4))
        if dead < 0.5:
            a0 = spin + ax * 0.7 + ay * 1.3
            parts.append(dots(cam, [add(hub, (3.0 * Z * math.cos(a0), 3.0 * Z * math.sin(a0), 1.0)),
                                    add(hub, (-3.0 * Z * math.cos(a0), -3.0 * Z * math.sin(a0), 1.0))], 'c8d4ea', bias=1.0))
        parts.append(dots(cam, [add(hub, (0, 0, -0.8))], RED if (ax + ay) == 0 else WG_WHITE, bias=0.8))
    parts.extend(box(cam, (0, 0, hz), 3.8 * Z, 3.0 * Z, 1.9 * Z, yaw, WG_PLATE, 'pod', edge='d6e2ee'))
    parts.append(blob(cam, H(0.0, 0.0, -2.0), 2.4 * Z, 1.4 * Z, WG_DARK, 'pod', bias=-0.2))
    # wolf crest chevron on the top plate, red sensor at the back
    parts.append(dots(cam, [H(-0.8, -0.8, 2.0), H(0.0, 0.0, 2.0), H(-0.8, 0.8, 2.0)], WG_WHITE, bias=1.2))
    lit = P.get('sensor', 1.0) > 0.5 and dead < 0.3
    parts.append(dots(cam, [H(-3.9, 0.0, 0.6)], RED if lit else '3a0a12', bias=1.2))
    # floodlight on the nose and its pale cone down to the floor
    lamp = H(4.2, 0.0, 0.2)
    parts.append(blob(cam, lamp, 1.5, 1.3, VISOR if dead < 0.3 else M(['1c212b'] * 5), 'lamp', bias=1.5))
    if dead < 0.3:
        # the floodlight's pool on the floor ahead (no beam lines: they read as a pole)
        pool = (lamp[0] + 8.0 * math.cos(yaw), lamp[1] + 8.0 * math.sin(yaw), 0.3)
        ring = [(pool[0] + 4.5 * math.cos(a), pool[1] + 3.2 * math.sin(a), 0.3) for a in [i * math.pi / 8 for i in range(16)]]
        parts.append(dots(cam, ring, '6a7e98', bias=-9))
        inner = [(pool[0] + 2.2 * math.cos(a), pool[1] + 1.6 * math.sin(a), 0.3) for a in [i * math.pi / 4 for i in range(8)]]
        parts.append(dots(cam, inner + [pool], 'b8cce0', bias=-9))
    # stubby gun under the nose
    k = P.get('kick', 0.0)
    parts.append(capsule(cam, H(1.5 - k, 0.0, -2.4), H(5.0 - k, 0.0, -2.6), 0.7, 0.6, WG_DARK, 'gun', bias=0.5))
    if P.get('flash'):
        A = norm(sub(H(1.0, 0, 0), H(0.0, 0, 0)))
        tip = H(5.6 - k, 0.0, -2.6)
        cone = [tip, add(tip, add(mul(A, 4.0), (0, 0, 1.5))), add(tip, mul(A, 6.0)), add(tip, add(mul(A, 4.0), (0, 0, -1.5)))]
        parts.append(poly(cam, cone, FIRE, None, line=False, bias=12))
        parts.append(line3(cam, tip, add(tip, mul(A, 10.0)), 'fff6c8', bias=12.5))
    if dead > 0.2:
        parts.append(dots(cam, [H(0.0, 0.0, 4.0 + 5 * dead), H(1.0, 0.5, 6.0 + 6 * dead), H(-1.0, -0.5, 8.0 + 5 * dead)], '5c6880', bias=10))
        if dead < 0.85:
            parts.append(dots(cam, [H(3.0, -2.0, 2.0), H(-2.0, 2.0, 1.0), H(4.0, 1.0, 0.0), H(-3.0, -1.0, 3.0)], 'ffe14d', bias=10))
    return compose(parts, cam.w, cam.h)


def drone_pose(name, t):
    tau = 2 * math.pi
    p = {'yaw': 0.0, 'kick': 0.0, 'flash': 0.0, 'sensor': 1.0, 'dead': 0.0, 'bob': 0.0, 'tilt': 0.0, 'spin': tau * t * 3}
    if name == 'idle':
        p['bob'] = 1.0 * math.sin(tau * t)
        p['yaw'] = 0.25 * math.sin(tau * t)       # the floodlight sweeps
        p['sensor'] = 1.0 if int(t * 8) % 4 != 3 else 0.0
    elif name == 'walk':
        p['bob'] = 0.6 * math.sin(tau * t * 2)
        p['tilt'] = 0.18                            # leans into the flight
    elif name == 'attack':
        p['tilt'] = 0.1
        for sh in (0.375, 0.5):
            if sh <= t < sh + 0.125:
                p['kick'] = 1.2 * (1 - (t - sh) / 0.125)
            if sh <= t < sh + 0.06:
                p['flash'] = 1.0
    elif name == 'hit':
        p['tilt'] = -0.35 * math.sin(math.pi * t)
        p['yaw'] = 0.2 * math.sin(math.pi * t * 3)
        p['sensor'] = 0.0 if t > 0.2 else 1.0
    elif name == 'death':
        p['dead'] = seg(t, 0.05, 0.85)
        p['sensor'] = 0.0
        p['spin'] = tau * t * 0.6
    return p


# ------------------------------------------------------------------ build
def build(kind):
    sp = SPEC.get(kind, {})
    fw = sp.get('frame', 64)
    rows = []
    for view, psi in VIEWS.items():
        cam = Camera(psi, fw, fw, sp.get('ground', 61))
        for name, n in ANIMS:
            row = []
            for i in range(n):
                t = i / n if name not in ('hit', 'death') else i / (n - 1)
                if kind == 'turret':
                    row.append(draw_turret(turret_pose(name, t), cam))
                    continue
                if kind == 'wg_drone':
                    row.append(draw_drone(drone_pose(name, t), cam))
                    continue
                pose = anim_pose(kind, name, t)
                if name == 'attack':
                    pose['prev'] = anim_pose(kind, name, t - 0.07)
                row.append(draw(kind, pose, cam))
            rows.append(row)
    return rows, fw


def main():
    kinds = ['punk', 'gunner', 'medic', 'bruiser', 'enforcer', 'turret', 'juggernaut',
             'wg_rifleman', 'wg_drone', 'wg_shield', 'rauda', 'kovas', 'kovas_p2',
             'fr_runner', 'fr_scatter', 'fr_lurker', 'kiaune', 'seskas', 'seskas_p2']
    for kind in (sys.argv[1:] or kinds):
        rows, fw = build(kind)
        write_png(f'units/{kind}.png', sheet(rows, fw, fw))
    print('enemy sheets written:', ', '.join(sys.argv[1:] or kinds))


if __name__ == '__main__':
    main()
