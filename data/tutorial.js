// Tutorial lines: the fixer Lizdeika talks you through your first job.
// Each step shows once, in order, as soon as its trigger is true.
//
//   on: 'start'     the mission begins
//       'reach'     you are at or north of row 'maxY' (top of the map is row 0)
//       'pickup'    you took loot
//       'kill'      you killed someone
//       'combat'    someone knows you're there
//       'hurt'      your HP is below 'below' (share of max)
//       'calm'      no one is aware of you any more and you've killed at least 'kills'
//
// To change the tutorial, edit the text or reorder the steps; no code changes.
export const TUTORIALS = {
  first: [
    { on: 'start', text: 'Lizdeika here. Your skeleton is unregistered: the Howl can\'t see you. Tap a square to plan a walk, tap it again to go. While nobody knows you\'re here, there are no turns: walk as far as you\'ve seen. The gang only moves after every 5 squares you walk: the number by your feet counts down.' },
    { on: 'start', text: 'There\'s a case at the end of this street, to the east. Walk over it to take what\'s inside. Remember: whatever you carry is lost if you go down.' },
    { on: 'pickup', text: 'Good. Now north, up the alley. One of the gang is keeping watch there.' },
    { on: 'reach', maxY: 13, text: 'The red cone is what he sees. Stay out of it. He doesn\'t know you\'re here, so hit him from behind: +50% damage. Walk up behind him, pick PUNCH, then tap him. Fists are quiet; nobody else will hear.' },
    { on: 'kill', text: 'Clean. The yard ahead has two more. Look before you walk in. Your cheap skeleton has four tricks: PUNCH, a PISTOL, a SIMPLE HACK and ARMOR. Each costs energy, and you get 3 back every turn.' },
    { on: 'combat', text: 'They\'ve seen you. Now it\'s turns: 5 squares each. Red lines show who will hit you and for how much. Stand next to a crate to halve gunfire from that side. Press END TURN when you\'re done.' },
    { on: 'combat', text: 'The PISTOL hits from 5 squares, but it\'s LOUD: everyone near hears it. The SIMPLE HACK goes through walls and stuns for a turn. ARMOR blocks the next hits. Mix them.' },
    { on: 'hurt', below: 0.7, text: 'You\'re bleeding. The ✚ button patches you up for 15. One per turn, and it costs no moves.' },
    { on: 'calm', kills: 3, text: 'That\'s the yard. The exit is at the top: the green arrow. Get out.' },
  ],
};

export const TUTORIAL_DONE_TEXT = `Lizdeika: "You'll do. There's a garage-flat in a back yard in Užupis, off the Howl's map. It's yours now. I've put money and parts on top of what you carried out: enough to build your first real weapon at the bench. And I have a skeleton for you."`;

// After the tutorial (owner, 2026-12-04): Lizdeika gives you one specialist
// skeleton for free. Its weapon path is what the tutorial pay can build.
export const SKELETON_PICK_TEXT = `Three frames fell off a Howl shipment. Take one, it's yours. Chrome for close work, Ballistic for guns, Netrunner for the net. Pick the one you'll build on: the others you'll have to earn.`;

// Lizdeika walks you round the safehouse on your first visit (owner, 2026-12-04).
// station: the hub station lit up while the line shows (src/ui/hubScene.js ids).
export const HUB_TOUR = [
  { station: null, text: 'This is it. Nobody comes here unless I send them. Let me show you where things are.' },
  { station: 'map', text: 'The map on the table: jobs. Street work and warehouses for cash and parts. The guardian towers open as you get stronger.' },
  { station: 'bench', text: 'The bench. Build skeletons and weapons from blueprints and parts, upgrade what you own, repair what got broken, make medkits.' },
  { station: 'locker', text: `The locker. Choose which skeleton and weapon you wear, and fit implants into the skeleton's slots.` },
  { station: 'bed', text: `The bed upstairs. Rest. When you level up, lie down and think it over: that's where you spend talent points.` },
  { station: 'pc', text: 'The terminal in the corner. For now it opens the city map too.' },
  { station: 'bench', text: 'You have enough for your first weapon. Go to the bench, build it, and it goes straight on. Then take a job from the map.' },
];
