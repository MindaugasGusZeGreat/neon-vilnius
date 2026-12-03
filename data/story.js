// Story text (STORY.md: all story lines live in data, never in game logic).
// Each line: who speaks and what. 'hostile' speakers are intercepted on the
// enemy's band (red panel); Lizdeika talks on the secure line.
// The owner will write a fuller story later: edit the text here, no code changes.
export const SPEAKERS = {
  lizdeika: { name: 'LIZDEIKA', sub: 'fixer · Užupis', portrait: 'portrait_lizdeika' },
  rauda: { name: 'DRILL SGT. RAUDA', sub: 'Wolfguard · the Bastion', portrait: 'portrait_rauda', hostile: true },
  kovas: { name: 'WARDEN KOVAS', sub: 'Wolfguard · the Bastion', portrait: 'portrait_kovas', hostile: true },
};

// Lines shown when a boss floor starts, keyed by the boss's enemy kind.
export const BOSS_INTRO = {
  rauda: [
    { who: 'rauda', text: "Unregistered skeleton on my stairwell. Squad, by the book: shields up front, rifles behind. Nobody walks past my lift." },
    { who: 'lizdeika', text: "Rauda trains the Wolfguard. Her plating soaks bullets: the gold number over her head. A stun or a hack cracks it. Then she bleeds like anyone." },
  ],
  kovas: [
    { who: 'kovas', text: "Twenty years I have kept this castle. Nobody comes in without the Wolf's say. You don't even show on the Howl. It doesn't matter. You'll show in my report." },
    { who: 'lizdeika', text: "That's Kovas. Heavy plating, a riot gun at close range. Crack the armour with stuns and hacks, fight from cover, and watch what he means to do next. When he's hurt he will call the whole floor." },
  ],
};

// Mid-fight lines (a boss's phase2.line in data/enemies.js).
export const BOSS_LINES = {
  kovasPhase2: [
    { who: 'kovas', text: "Lockdown. All units to the warden's floor. Seal the lift. Nobody leaves my castle." },
  ],
};

// Shown on the end screen when a tower falls (STORY.md beat 4 for the Bastion).
export const TOWER_FALLS = {
  bastion: [
    { who: 'kovas', text: "You think this is one tower? They're wired together. All five. The Wolf heard me go down." },
    { who: 'lizdeika', text: "The Bastion's relay is dark. One line of the Howl is quiet now. And the Wolf knows someone is coming." },
  ],
};
