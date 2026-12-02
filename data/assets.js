// The one place that maps every image name to a file.
// To drop in real art, overwrite the file (keep the size: units are 16x16
// figures, icons 8x8, tiles as noted below; bigger art works if proportions match).
export const ASSETS = {
  // Units
  player: 'assets/units/player.png',
  thug: 'assets/units/thug.png',
  gunner: 'assets/units/gunner.png',
  drone: 'assets/units/drone.png',
  medic: 'assets/units/medic.png',
  turret: 'assets/units/turret.png',

  // Isometric map tiles. Floor diamonds are 32x16; blocks are the same diamond
  // raised up (wall 32x48, cover 32x25) with the top face in the top 16 rows.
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
};
