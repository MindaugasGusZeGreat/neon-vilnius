// The one place that maps every image name to a file.
import { TILE_ASSETS } from './tiles.js';
import { SKILL_ICON_ASSETS } from './skill_icons.js';
// To drop in real art, overwrite the file (keep the size: units are 32x32
// enemies (Juggernaut 48x48), drawn 1:1; hero sheets are laid out in data/sprites.js; icons 8x8, tiles as noted below; bigger art works if proportions match).
export const ASSETS = {
  // Units
  // The hero has one look per play style, so you can see what you carry.
  player_common: 'assets/units/player_common.png', // cheap street frame in a hoodie, one-handed pistol
  player_fists: 'assets/units/player_fists.png',
  player_blades: 'assets/units/player_blades.png',
  player_shotgun: 'assets/units/player_shotgun.png',
  player_machinegun: 'assets/units/player_machinegun.png',
  player_sniper: 'assets/units/player_sniper.png',
  player_hacking: 'assets/units/player_hacking.png',
  gunner: 'assets/units/gunner.png',
  medic: 'assets/units/medic.png',
  turret: 'assets/units/turret.png',
  punk: 'assets/units/punk.png',
  bruiser: 'assets/units/bruiser.png',
  enforcer: 'assets/units/enforcer.png',
  juggernaut: 'assets/units/juggernaut.png',
  wg_rifleman: 'assets/units/wg_rifleman.png', // Wolfguard (art batch J)
  wg_drone: 'assets/units/wg_drone.png',
  wg_shield: 'assets/units/wg_shield.png',
  rauda: 'assets/units/rauda.png',
  kovas: 'assets/units/kovas.png',
  kovas_p2: 'assets/units/kovas_p2.png', // Kovas in LOCKDOWN (phase 2)
  fr_runner: 'assets/units/fr_runner.png', // the Ferrets (art batch K)
  fr_scatter: 'assets/units/fr_scatter.png',
  fr_lurker: 'assets/units/fr_lurker.png',
  kiaune: 'assets/units/kiaune.png',
  seskas: 'assets/units/seskas.png',
  seskas_p2: 'assets/units/seskas_p2.png', // Šeškas in FRENZY (phase 2)

  // Isometric map tiles. Floor diamonds are 32x16; blocks are the same diamond
  // raised up (wall 32x36, cover 32x25) with the top face in the top 16 rows.
  tile_floor: 'assets/iso/floor.png',
  tile_floor2: 'assets/iso/floor2.png',
  tile_wall: 'assets/iso/wall.png',
  tile_cover: 'assets/iso/cover.png',
  tile_edge: 'assets/iso/edge.png', // low border wall (32x23)
  tile_spawn: 'assets/iso/spawn.png',

  // Icons (cards, intents, statuses)
  icon_melee: 'assets/icons/melee.png',
  icon_shot: 'assets/icons/shot.png',
  icon_shield: 'assets/icons/shield.png',
  icon_armor: 'assets/icons/armor.png',
  icon_vanish: 'assets/icons/vanish.png',
  icon_heal: 'assets/icons/heal.png',
  icon_buff: 'assets/icons/buff.png',
  icon_call: 'assets/icons/call.png',
  icon_eye: 'assets/icons/eye.png',
  icon_alert: 'assets/icons/alert.png',
  icon_stun: 'assets/icons/stun.png',
  icon_burn: 'assets/icons/burn.png',
  icon_freeze: 'assets/icons/freeze.png',
  icon_poison: 'assets/icons/poison.png',
  icon_move: 'assets/icons/move.png',
  icon_hack: 'assets/icons/hack.png',
  icon_ghost: 'assets/icons/ghost.png',
  icon_energy: 'assets/icons/energy.png',
  icon_patrol: 'assets/icons/patrol.png',
  icon_ammo: 'assets/icons/ammo.png',
  icon_ram: 'assets/icons/ram.png',
  icon_slam: 'assets/icons/slam.png',
  icon_blade: 'assets/icons/blade.png',
  icon_fist: 'assets/icons/fist.png',
  icon_explode: 'assets/icons/explode.png',

  // Map art (floors, walls, cover objects), drawn by tools/make_tiles.py.
  // Names start with t_; see tests/tiles.html for all of them.
  ...TILE_ASSETS,
  // One detailed 24x24 icon per gear skill (tools/make_skill_icons.py).
  ...SKILL_ICON_ASSETS,
  // Comms portraits, 32x32 (tools/make_portraits.py).
  portrait_lizdeika: 'assets/portraits/lizdeika.png',
  portrait_rauda: 'assets/portraits/rauda.png',
  portrait_kovas: 'assets/portraits/kovas.png',
  portrait_kiaune: 'assets/portraits/kiaune.png',
  portrait_seskas: 'assets/portraits/seskas.png',
};
