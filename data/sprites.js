// Animated characters: how their sprite sheets are laid out.
// A sheet is a grid of frames. Rows go view by view (front-right, then
// back-right), and inside each view one row per animation, in the order below.
// The game mirrors the frames for the two left-facing directions.
// Real art can replace a sheet file if it keeps this layout (or update it here).

const ANIMS = {
  idle: { frames: 8, fps: 7, loop: true },
  walk: { frames: 8, fps: 13, loop: true },
  attack: { frames: 8, fps: 12 },  // wind-up on frames 1-3, the blow / shot lands on frame 3-4
  hit: { frames: 4, fps: 12 },
  death: { frames: 8, fps: 10 },
};

// 64x64 frames drawn at 32x32: twice the pixel detail of the map tiles.
const HERO = { frame: 64, draw: 32, ground: 61, views: ['front', 'back'], anims: ANIMS };

export const SPRITES = {
  player_common: HERO,
  player_fists: HERO,
  player_blades: HERO,
  player_shotgun: HERO,
  player_machinegun: HERO,
  player_sniper: HERO,
  player_hacking: HERO,
  // Enemies use the same layout and timing. The Juggernaut is drawn bigger.
  punk: HERO,
  gunner: HERO,
  medic: HERO,
  bruiser: HERO,
  enforcer: HERO,
  turret: HERO,
  juggernaut: { ...HERO, frame: 96, draw: 48, ground: 92 },
  // Wolfguard and the Bastion bosses (art batch J). Rauda's 80 px frame draws
  // 1.25x the hero; Kovas uses the Juggernaut's 96 px frame. kovas_p2 is his
  // LOCKDOWN look (same layout), swapped in by the renderer when u.phase2.
  wg_rifleman: HERO,
  wg_drone: HERO,
  wg_shield: HERO,
  rauda: { ...HERO, frame: 80, draw: 40, ground: 77 },
  kovas: { ...HERO, frame: 96, draw: 48, ground: 92 },
  kovas_p2: { ...HERO, frame: 96, draw: 48, ground: 92 },
  // The Ferrets (art batch K). Kiaunė uses Rauda's 80 px frame; Šeškas and his
  // FRENZY sheet (seskas_p2, swapped in by the renderer) the 96 px one.
  fr_runner: HERO, fr_scatter: HERO, fr_lurker: HERO,
  kiaune: { ...HERO, frame: 80, draw: 40, ground: 77 },
  seskas: { ...HERO, frame: 96, draw: 48, ground: 92 },
  seskas_p2: { ...HERO, frame: 96, draw: 48, ground: 92 },
};

/** Row of the sheet for a view + animation. */
export function spriteRow(def, view, anim) {
  const names = Object.keys(def.anims);
  return def.views.indexOf(view) * names.length + names.indexOf(anim);
}

/** How long a one-shot animation lasts, in ms at normal speed. */
export function animMs(def, anim) {
  const a = def.anims[anim];
  return (a.frames / a.fps) * 1000;
}
