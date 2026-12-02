// Starting builds offered on the title screen, so each style can be tried.
// (The real deck builder arrives with the hub in milestone 3.)
export const LOADOUTS = {
  mixed: {
    name: 'Default skeleton',
    desc: 'A little of everything: blades, guns and hacks.',
    cards: [
      'servo_punch', 'servo_punch', 'twin_blades', 'wrist_dart', 'ghost_skin',
      'scatter_blast', 'rifle_burst', 'rifle_burst', 'longshot', 'hunker_down',
      'overheat', 'cryo_lock', 'neural_venom', 'system_crash', 'kinetic_dash',
    ],
  },
  chrome: {
    name: 'Chrome',
    desc: 'Melee. Get close unseen, strike hard, vanish.',
    cards: [
      'servo_punch', 'servo_punch', 'servo_punch', 'twin_blades', 'twin_blades',
      'wrist_dart', 'wrist_dart', 'ghost_skin', 'ghost_skin',
      'kinetic_dash', 'kinetic_dash', 'hunker_down',
    ],
  },
  ballistics: {
    name: 'Ballistics',
    desc: 'Guns. Hold cover, shoot from range. Loud.',
    cards: [
      'rifle_burst', 'rifle_burst', 'rifle_burst', 'scatter_blast', 'scatter_blast',
      'longshot', 'longshot', 'hunker_down', 'hunker_down', 'hunker_down',
      'kinetic_dash', 'servo_punch',
    ],
  },
  netrunner: {
    name: 'Netrunner',
    desc: 'Hacks through walls: burn, freeze, poison, stun.',
    cards: [
      'overheat', 'overheat', 'cryo_lock', 'cryo_lock', 'neural_venom', 'neural_venom',
      'system_crash', 'system_crash', 'ghost_skin', 'kinetic_dash', 'hunker_down', 'wrist_dart',
    ],
  },
};
