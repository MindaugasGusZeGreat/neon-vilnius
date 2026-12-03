// Skill icons written by tools/make_skill_icons.py (do not edit by hand: rerun the tool).
// One 24x24 icon per gear skill, plus loot material icons (mat_*).
// data/assets.js includes SKILL_ICON_ASSETS;
// the UI looks icons up with skillIcon(gearId, def). Check them all: tests/icons.html.
export const SKILL_ICON_ASSETS = {
  sk_fists_jab: 'assets/skills/fists_jab.png',
  sk_fists_haymaker: 'assets/skills/fists_haymaker.png',
  sk_fists_ground_slam: 'assets/skills/fists_ground_slam.png',
  sk_fists_servo_sprint: 'assets/skills/fists_servo_sprint.png',
  sk_blades_slash: 'assets/skills/blades_slash.png',
  sk_blades_lunge: 'assets/skills/blades_lunge.png',
  sk_blades_whirl: 'assets/skills/blades_whirl.png',
  sk_blades_optic_camo: 'assets/skills/blades_optic_camo.png',
  sk_shotgun_blast: 'assets/skills/shotgun_blast.png',
  sk_shotgun_roll_shot: 'assets/skills/shotgun_roll_shot.png',
  sk_shotgun_explosive_shell: 'assets/skills/shotgun_explosive_shell.png',
  sk_shotgun_shock_shell: 'assets/skills/shotgun_shock_shell.png',
  sk_machinegun_burst: 'assets/skills/machinegun_burst.png',
  sk_machinegun_pinning_fire: 'assets/skills/machinegun_pinning_fire.png',
  sk_machinegun_spray: 'assets/skills/machinegun_spray.png',
  sk_machinegun_explosive_rounds: 'assets/skills/machinegun_explosive_rounds.png',
  sk_sniper_aimed_shot: 'assets/skills/sniper_aimed_shot.png',
  sk_sniper_roll_shot: 'assets/skills/sniper_roll_shot.png',
  sk_sniper_explosive_round: 'assets/skills/sniper_explosive_round.png',
  sk_sniper_shock_round: 'assets/skills/sniper_shock_round.png',
  sk_hacking_short_circuit: 'assets/skills/hacking_short_circuit.png',
  sk_hacking_overheat: 'assets/skills/hacking_overheat.png',
  sk_hacking_contagion: 'assets/skills/hacking_contagion.png',
  sk_hacking_cryo_lock: 'assets/skills/hacking_cryo_lock.png',
  mat_eddies: 'assets/items/eddies.png',
  mat_scrap: 'assets/items/scrap.png',
  mat_circuits: 'assets/items/circuits.png',
  mat_chips: 'assets/items/chips.png',
};

/** "gearId/Skill Name" -> asset name. */
export const SKILL_ICONS = {
  'fists/Jab': 'sk_fists_jab',
  'fists/Haymaker': 'sk_fists_haymaker',
  'fists/Ground Slam': 'sk_fists_ground_slam',
  'fists/Servo Sprint': 'sk_fists_servo_sprint',
  'blades/Slash': 'sk_blades_slash',
  'blades/Lunge': 'sk_blades_lunge',
  'blades/Whirl': 'sk_blades_whirl',
  'blades/Optic Camo': 'sk_blades_optic_camo',
  'shotgun/Blast': 'sk_shotgun_blast',
  'shotgun/Roll Shot': 'sk_shotgun_roll_shot',
  'shotgun/Explosive Shell': 'sk_shotgun_explosive_shell',
  'shotgun/Shock Shell': 'sk_shotgun_shock_shell',
  'machinegun/Burst': 'sk_machinegun_burst',
  'machinegun/Pinning Fire': 'sk_machinegun_pinning_fire',
  'machinegun/Spray': 'sk_machinegun_spray',
  'machinegun/Explosive Rounds': 'sk_machinegun_explosive_rounds',
  'sniper/Aimed Shot': 'sk_sniper_aimed_shot',
  'sniper/Roll Shot': 'sk_sniper_roll_shot',
  'sniper/Explosive Round': 'sk_sniper_explosive_round',
  'sniper/Shock Round': 'sk_sniper_shock_round',
  'hacking/Short Circuit': 'sk_hacking_short_circuit',
  'hacking/Overheat': 'sk_hacking_overheat',
  'hacking/Contagion': 'sk_hacking_contagion',
  'hacking/Cryo Lock': 'sk_hacking_cryo_lock',
};

/** Icon for a skill: its own detailed icon, else the generic one from data/gear.js. */
export function skillIcon(gearId, def) {
  return SKILL_ICONS[`${gearId}/${def.name}`] || def.icon;
}
