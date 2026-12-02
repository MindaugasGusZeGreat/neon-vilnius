// The one place that maps every image name to a file.
// To drop in real art, overwrite the file (keep the size: units and tiles are
// 16x16, icons are 8x8; bigger art works if the proportions match).
export const ASSETS = {
  // Units
  player: 'assets/units/player.png',
  thug: 'assets/units/thug.png',
  gunner: 'assets/units/gunner.png',
  drone: 'assets/units/drone.png',
  medic: 'assets/units/medic.png',
  turret: 'assets/units/turret.png',

  // Map tiles
  tile_floor: 'assets/tiles/floor.png',
  tile_floor2: 'assets/tiles/floor2.png',
  tile_wall_top: 'assets/tiles/wall_top.png',
  tile_wall_front: 'assets/tiles/wall_front.png',
  tile_cover: 'assets/tiles/cover.png',
  tile_spawn: 'assets/tiles/spawn.png',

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
