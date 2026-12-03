// Colour system: one shared base palette plus a mood theme per area.
// Owned by the art director (art list, not game rules). Approved by the owner
// 2026-12-03 as proposed in team/ART_NOTES.md.
//
// RULE: colours that MEAN something never change between areas (cyan = you and
// your moves, red = threat, yellow = enemy vision, green = exit and heal,
// gold = loot). A theme only changes the AMBIENT look: the tint of floors and
// walls, the neon signs, street-light pools, rain and the dark around the map.
//
// A mission names its theme (data/missions.js: theme: 'uzupis'). A new area
// means one new entry here. Compare them all side by side: tests/themes.html.

/** Shared base palette (css/style.css uses the same values as CSS variables). */
export const PALETTE = {
  void: '#05060c',      // outside the map, page background
  night: '#0a0f1e',     // panels
  night2: '#121a33',    // raised panels, buttons
  steel: '#2a3557',     // edges, outlines
  fog: '#5c6b8f',       // dim text, unseen areas
  text: '#d4e4ff',      // body text
  // Fixed meanings, everywhere:
  cyan: '#29f0ff',      // you: hero ring, move squares, info
  red: '#ff3355',       // threat: damage, threat lines, danger squares
  yellow: '#ffe14d',    // enemy vision: cones, patrol dots, unaware
  green: '#4dff88',     // exit and heal
  gold: '#ffb02b',      // loot, legendary tier
  // Gear colours:
  pink: '#ff2bd6',      // melee gear, primary buttons
  orange: '#ff9a2b',    // gun gear
  purple: '#9b5cff',    // hacking gear, epic tier
};

/**
 * Area themes. Fields:
 *   name, place, mood   text for the check page
 *   tint      multiplies floor and wall art (near white = subtle); bright neon
 *             pixels in the art are recoloured into light / signs[0] / signs[1]
 *   desat     0..1, how much colour is drained from the art before tinting
 *   signs     neon sign colours on building fronts
 *   light     street / ceiling light pools on the floor; lamps = how many (0..1)
 *   lightA    strength of a light pool
 *   void      colour of the dark around the map
 *   rain      rain streak colour
 *   fog       veil over squares you haven't explored yet
 *   status    'approved' (in use) or 'proposal' (waiting for the owner)
 */
export const THEMES = {
  uzupis: {
    name: 'Užupis', place: 'hub and tutorial streets', status: 'approved',
    mood: 'Home turf: warm sodium light and pink neon on old brick.',
    tint: '#ffd6bc', desat: 0, signs: ['#ff9a3c', '#ff4fa3', '#ff4fa3', '#b05cff'],
    light: '#ffb060', lightA: 0.2, lamps: 0.6,
    void: '#07050a', rain: 'rgba(255,205,175,0.2)', fog: 'rgba(22,16,24,0.86)',
  },
  riverside: {
    name: 'Vilnelė riverside', place: 'warehouse missions (interim)', status: 'approved',
    mood: 'Cold river damp under orange work lamps. Interim until the warehouse district gets its own scheme.',
    tint: '#cadcea', desat: 0.1, signs: ['#29f0ff', '#ff9a3c', '#ff4fa3'],
    light: '#ffc870', lightA: 0.18, lamps: 0.5,
    void: '#04060a', rain: 'rgba(165,205,235,0.22)', fog: 'rgba(16,20,28,0.86)',
  },
  bastion: {
    name: 'Pilaitė · The Bastion', place: 'tower 1 (Wolfguard)', status: 'proposal',
    mood: 'Cold corporate security: steel blue, white floodlights, clean lines.',
    tint: '#bccfff', desat: 0.35, signs: ['#9fd8ff', '#e8f4ff', '#3d7bff'],
    light: '#cfe8ff', lightA: 0.22, lamps: 0.7,
    void: '#03060c', rain: 'rgba(205,228,255,0.26)', fog: 'rgba(14,20,32,0.86)',
  },
  stacks: {
    name: 'Šeškinė · The Stacks', place: 'tower 2 (The Ferrets)', status: 'proposal',
    mood: 'A vertical slum: toxic green signs, rust, sickly light.',
    tint: '#d6e6a4', desat: 0.2, signs: ['#9dff3a', '#d0562a', '#c8ff6a'],
    light: '#c8ff6a', lightA: 0.16, lamps: 0.45,
    void: '#050704', rain: 'rgba(195,222,150,0.2)', fog: 'rgba(16,20,12,0.86)',
  },
  tvtower: {
    name: 'Karoliniškės · The TV Tower', place: 'tower 3 (Broadcast Division)', status: 'proposal',
    mood: 'Solemn and restrained: crimson beacons, static violet, low light. A place of remembrance.',
    tint: '#d4bfe4', desat: 0.4, signs: ['#d0204a', '#a070ff', '#a070ff'],
    light: '#c86a7a', lightA: 0.12, lamps: 0.35,
    void: '#07040a', rain: 'rgba(200,185,230,0.2)', fog: 'rgba(20,14,24,0.88)',
  },
  pinelab: {
    name: 'Antakalnis · The Pine Lab', place: 'tower 4 (Vilkas Biotech)', status: 'proposal',
    mood: 'Sterile bio-lab in the pines: clinical teal light, deep green.',
    tint: '#ace6d2', desat: 0.25, signs: ['#3dffd0', '#7affc8', '#2f6b3a'],
    light: '#7affc8', lightA: 0.18, lamps: 0.6,
    void: '#020806', rain: 'rgba(170,240,220,0.2)', fog: 'rgba(10,22,18,0.86)',
  },
  spire: {
    name: 'Šnipiškės · The Spire', place: 'tower 5 (The Board)', status: 'proposal',
    mood: 'Wealth behind black glass: muted gold, champagne light. Gold is muted so it never looks like loot.',
    tint: '#e6d2a8', desat: 0.65, signs: ['#c9a24a', '#fff1c9', '#c9a24a'],
    light: '#ffd27a', lightA: 0.16, lamps: 0.55,
    void: '#030303', rain: 'rgba(230,220,200,0.18)', fog: 'rgba(14,13,12,0.88)',
  },
  hill: {
    name: 'Gediminas Hill', place: 'final tower (Iron Wolf)', status: 'proposal',
    mood: 'Black iron, ember and deep red; the old brick tower above it all.',
    tint: '#eeb0a4', desat: 0.35, signs: ['#b0182c', '#ff5a1f'],
    light: '#ff4a2a', lightA: 0.13, lamps: 0.4,
    void: '#060303', rain: 'rgba(230,180,170,0.18)', fog: 'rgba(20,10,10,0.88)',
  },
};

/** Theme for a mission: its own entry, else by map recipe, else Užupis. */
export function themeFor(mission, gridTheme) {
  if (mission && THEMES[mission.theme]) return THEMES[mission.theme];
  return gridTheme === 'warehouse' ? THEMES.riverside : THEMES.uzupis;
}
