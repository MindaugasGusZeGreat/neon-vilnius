// Story text (STORY.md: all story lines live in data, never in game logic).
// Each line: who speaks and what. 'hostile' speakers are intercepted on the
// enemy's band (red panel); Lizdeika talks on the secure line.
// The owner will write a fuller story later: edit the text here, no code changes.
export const SPEAKERS = {
  lizdeika: { name: 'LIZDEIKA', sub: 'fixer · Užupis', portrait: 'portrait_lizdeika' },
  rauda: { name: 'DRILL SGT. RAUDA', sub: 'Wolfguard · the Bastion', portrait: 'portrait_rauda', hostile: true },
  kovas: { name: 'WARDEN KOVAS', sub: 'Wolfguard · the Bastion', portrait: 'portrait_kovas', hostile: true },
  kiaune: { name: 'KIAUNĖ', sub: 'the Ferrets · the Stacks', portrait: 'portrait_kiaune', hostile: true, band: 'FERRET BAND' },
  seskas: { name: 'ŠEŠKAS', sub: 'the Ferrets · the Stacks', portrait: 'portrait_seskas', hostile: true, band: 'FERRET BAND' },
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
  kiaune: [
    { who: 'kiaune', text: "Sixth floor, and nobody heard you on the stairs. Neat. Nobody hears me either. Let's see who hears who first." },
    { who: 'lizdeika', text: "Kiaunė, Šeškas' knife. She won't stand and trade. She drops out of sight and comes back from a side you aren't watching, and that hit lands hard. Keep your back to a wall and watch the doorways." },
  ],
  seskas: [
    { who: 'seskas', text: "These blocks were mine before the Wolf was a rumour. They pay me to keep the Stacks quiet. You're noise." },
    { who: 'lizdeika', text: "Šeškas. Chrome arms, fast, and he lives in the vents. When he dives, the red squares show where he'll come out: don't be standing in them. Hurt him and he loses his head. He hits twice, but he stops guarding himself." },
  ],
};

// Mid-fight lines (a boss's phase2.line in data/enemies.js).
export const BOSS_LINES = {
  kovasPhase2: [
    { who: 'kovas', text: "Lockdown. All units to the warden's floor. Seal the lift. Nobody leaves my castle." },
  ],
  seskasPhase2: [
    { who: 'seskas', text: "Ferrets! Every one of you, up here, now! I'll take this one apart with my hands." },
  ],
};

// Shown on the end screen when a tower falls (STORY.md beat 4 for the Bastion).
export const TOWER_FALLS = {
  bastion: [
    { who: 'kovas', text: "You think this is one tower? They're wired together. All five. The Wolf heard me go down." },
    { who: 'lizdeika', text: "The Bastion's relay is dark. One line of the Howl is quiet now. And the Wolf knows someone is coming." },
  ],
  // STORY.md beat 5.
  stacks: [
    { who: 'seskas', text: "They paid me. The corporation paid me to keep my own blocks quiet while they wired the roof. Paid me, and now they'll forget me." },
    { who: 'lizdeika', text: "Word's moving through Šeškinė: the Ferrets have turned on the corporation. The Stacks' relay is dark, and the streets down there just got a lot quieter for us." },
  ],
};
