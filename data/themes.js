// Colour system: one shared base palette plus a mood theme per area.
// Owned by the art director (art list, not game rules). Approved by the owner
// 2026-12-03 as proposed in team/ART_NOTES.md; all eight areas approved after
// round 2 (owner, 2026-12-03).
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
 *   wash, washA  hue every floor and wall pixel is pulled toward (0..1), at
 *             its own brightness: this is what makes a district read as one colour
 *   glow      strength of the neon light pooled under each sign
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
  // Pushed much harder after owner feedback (2026-12-03): each area's accent
  // must POP. Meaning colours are guarded by hue (see the notes per entry) and
  // by a thin white inner edge on the exit and danger markers.
  uzupis: {
    name: 'Užupis', place: 'hub and tutorial streets', status: 'approved',
    mood: 'Home turf: hot sodium amber and hot pink neon on old brick.',
    tint: '#ffc8a8', desat: 0, wash: '#ff5a2a', washA: 0.3,
    signs: ['#ff8a1a', '#ff2f9a', '#ff2f9a', '#c040ff'], glow: 0.4,
    light: '#ff9a2a', lightA: 0.32, lamps: 0.85,
    void: '#0a0508', rain: 'rgba(255,150,110,0.3)', fog: 'rgba(26,14,20,0.86)',
  },
  riverside: {
    name: 'Vilnelė riverside', place: 'warehouse missions (interim)', status: 'approved',
    mood: 'Cold electric-cyan river damp cut by orange work lamps.',
    tint: '#a8d4f0', desat: 0.1, wash: '#10b0e0', washA: 0.32,
    signs: ['#00e5ff', '#ff8a1a', '#00b0ff'], glow: 0.38,
    light: '#ffa830', lightA: 0.3, lamps: 0.7,
    void: '#03070c', rain: 'rgba(110,210,255,0.32)', fog: 'rgba(10,20,30,0.86)',
  },
  bastion: {
    name: 'Pilaitė · The Bastion', place: 'tower 1 (Wolfguard)', status: 'approved',
    mood: 'Cold corporate security: hard steel blue, white floodlights.',
    tint: '#98b4ff', desat: 0.3, wash: '#2f6bff', washA: 0.38,
    signs: ['#5cc0ff', '#f0f8ff', '#2f6bff'], glow: 0.4,
    light: '#c4e2ff', lightA: 0.34, lamps: 0.85,
    void: '#02050e', rain: 'rgba(170,205,255,0.34)', fog: 'rgba(10,16,34,0.86)',
  },
  stacks: {
    name: 'Šeškinė · The Stacks', place: 'tower 2 (The Ferrets)', status: 'approved',
    // Acid yellow-green (hue ~75) so it never reads as the mint exit/heal green (hue ~140).
    mood: 'A vertical slum: acid yellow-green signs, rust orange, sickly light.',
    tint: '#d4e880', desat: 0.15, wash: '#a8d000', washA: 0.38,
    signs: ['#c8ff00', '#ff5a14', '#e4ff30'], glow: 0.42,
    light: '#d0ff20', lightA: 0.28, lamps: 0.7,
    void: '#060802', rain: 'rgba(205,255,80,0.3)', fog: 'rgba(18,22,8,0.86)',
  },
  tvtower: {
    name: 'Karoliniškės · The TV Tower', place: 'tower 3 (Broadcast Division)', status: 'approved',
    // Deep blood red plus violet. Threat red (#ff3355) stays the only red with a white inner edge.
    mood: 'Solemn: deep blood-red beacons and static violet in the dark. A place of remembrance.',
    tint: '#d8a8c8', desat: 0.3, wash: '#b0102e', washA: 0.36,
    signs: ['#e8102a', '#9440ff', '#e8102a'], glow: 0.38,
    light: '#e82038', lightA: 0.24, lamps: 0.55,
    void: '#0a0306', rain: 'rgba(220,120,160,0.28)', fog: 'rgba(24,10,18,0.88)',
  },
  pinelab: {
    name: 'Antakalnis · The Pine Lab', place: 'tower 4 (Vilkas Biotech)', status: 'approved',
    // Aqua-teal (hue ~176), bluer than the exit green; pine is a dark green, never neon.
    mood: 'Sterile bio-lab in the pines: clinical aqua light over deep pine green.',
    tint: '#90dcc8', desat: 0.2, wash: '#008a70', washA: 0.38,
    signs: ['#00f0e0', '#a0fff4', '#1f8a3a'], glow: 0.4,
    light: '#40ffe8', lightA: 0.3, lamps: 0.8,
    void: '#010806', rain: 'rgba(120,255,235,0.28)', fog: 'rgba(6,24,20,0.86)',
  },
  spire: {
    name: 'Šnipiškės · The Spire', place: 'tower 5 (The Board)', status: 'approved',
    // Pale champagne and brass (hue ~50), lighter and greener than loot gold (hue ~38).
    mood: 'Wealth behind black glass: brass and champagne light.',
    tint: '#d8c090', desat: 0.5, wash: '#d8a038', washA: 0.32,
    signs: ['#e0c040', '#fff0b8', '#e0c040'], glow: 0.36,
    light: '#ffe48a', lightA: 0.26, lamps: 0.7,
    void: '#030302', rain: 'rgba(240,225,170,0.26)', fog: 'rgba(16,14,8,0.88)',
  },
  hill: {
    name: 'Gediminas Hill', place: 'final tower (Iron Wolf)', status: 'approved',
    mood: 'Black iron lit by ember orange and deep red; the old brick tower above it all.',
    tint: '#f0a090', desat: 0.3, wash: '#c02010', washA: 0.38,
    signs: ['#d0101e', '#ff5010'], glow: 0.4,
    light: '#ff4a14', lightA: 0.26, lamps: 0.6,
    void: '#080202', rain: 'rgba(255,140,100,0.28)', fog: 'rgba(24,8,6,0.88)',
  },
};

/** Theme for a mission: its own entry, else by map recipe, else Užupis. */
export function themeFor(mission, gridTheme) {
  if (mission && THEMES[mission.theme]) return THEMES[mission.theme];
  return gridTheme === 'warehouse' ? THEMES.riverside : THEMES.uzupis;
}
