# Neon Vilnius — build brief for Claude Code

> Working title. This file is the single source of truth for the project. Read it fully before writing any code, and re-read it at the start of every session.

**New chat? Read team/CONTEXT.md, then team/HANDOFF.md (current state and next steps) before anything else.**

Story, world, map, towers and bosses are defined in STORY.md — read it before writing any story, level, enemy or boss content.

## Who you are working with

- The owner is **not a programmer**. They can't run scripts, use a terminal or set up dev tools. You do all the technical work.
- Explain things in plain language. Never ask them to edit code. When you need a decision, offer 2–3 options and recommend one.
- After every milestone, tell them **exactly how to play the new version on their Android phone** (a link to open). Then ask for feedback before moving on.
- Keep a `PROGRESS.md` file: what's done, what's next, known bugs, decisions made. Update it at the end of every session.

## The game in one paragraph

A grim, single-player cyberpunk tactics game set in a future **Vilnius**. It is turn-based **grid tactics** (like *Into the Breach*: positioning, cover, visible enemy intents) where your attacks come from your **equipment**: each piece of gear gives a set of skills paid for with its own resource. *(Owner decision 2026-12-02: cards were dropped in favour of gear skills.)* You start with a default cyber-skeleton and turn it into a melee, gun or hacker build (or a hybrid) through implants. You run missions from your hub, get stronger, and climb five guardian towers to unlock the central tower and kill the BIG BAD.
**One-time purchase if ever released. No microtransactions, no pay-to-win, ever.** Don't add shops for real money, energy timers or ads.

## Technical rules

- **Platform:** a web game that runs in a mobile browser in **portrait mode**, controlled by touch. It must also work with a mouse on desktop.
- **Stack:** plain HTML + JavaScript (ES modules) + HTML5 Canvas. **No build step, no npm, no frameworks.** Opening `index.html` through any static host must just work. (Later the game will be wrapped as an Android app or moved to Godot, so keep game logic separate from rendering.)
- **Hosting:** publish every playable version with **GitHub Pages** so the owner can open it on their phone from a link. Set this up yourself in milestone 1 and walk them through any step only they can do (for example signing in to GitHub), in simple numbered steps.
- **Data-driven content:** gear and its skills, enemies, implants, weapons, talents and missions go in separate data files (`/data/*.js` or `.json`), not hard-coded in logic. Adding a new weapon or skill should mean adding one entry.
- **Swappable art:** every image is loaded through one asset manifest (`/data/assets.js`) that maps names to file paths. For now, use **placeholders**: coloured shapes, simple pixel icons drawn in code, or tiny generated PNGs. Real art will be dropped in later by replacing files. Use nearest-neighbour scaling (crisp pixels).
- **Saving:** save progress in `localStorage`, with versioned save data.
- **Code quality:** small, clearly named files with comments explaining *why*. A `README.md` that explains the folder structure in plain English.
- **Testing:** before you say a milestone is done, play through it yourself (headless/browser checks where possible). Make sure nothing crashes, a full fight can be won and lost, and touch targets are at least 44 px.

## Look and feel

- Detailed, moody **pixel art**: rainy night, neon signs (pink, cyan, purple), wet reflective streets, dark blues and teals. Clean and readable, not 3D.
- The tone is grim and serious, with no humour.
- The UI looks like a cyberpunk terminal: dark panels, neon outlines, monospace or pixel font.
- Turns are slow and thoughtful. The game never needs fast reflexes.

## Core loop

Hub (heal, repair, upgrade, equip gear from the inventory) → City map (pick a mission or tower) → Mission (fight, loot, XP) → **Survived?**
- **Yes:** bank the loot, keep XP and gear, return to the hub.
- **No:** a private trauma company extracts you. You wake at the hub fully healed and keep your XP, but you **lose the unbanked loot** from that mission and your **equipped gear is damaged** (reduced stats until repaired). If you can't afford every repair, you choose what to fix first and run easier missions for materials.

## Combat rules (starting values; keep every number in a config file for easy tuning)

- Square grid. The camera follows the player on large maps, with pinch or buttons to zoom.
- **One player character** for now (a squad may come later, so don't hard-code "one unit" deep in the logic).
- **Movement:** straight steps only. **Outside combat there are no turns and no move limit:** walk anywhere you've already seen; the enemies take their step after every 5 squares you walk, not when you stop (owner, 2026-12-04), so you can stop behind one and strike. A tap stops the walk, and a newly seen enemy stops it too. **In combat: turns, 5 squares each** (owner decisions, round 12 and 2026-12-03). Upgrades can raise it. Tap a square to see the path, then tap again or press CONFIRM.
- **Skills come from gear.** Each piece of gear gives 4 skills (a basic attack plus abilities). Each gear type spends its own resource:
  - **Melee arms** (fists, blades…): **energy**, refills fully every turn (3 for now).
  - **Guns** (shotgun, machine gun, sniper…): **ammo**, a fresh magazine every turn. Special rounds (explosive, shock) instead of a reload skill.
  - **Hacking chip** (head): **RAM**, a pool of about 8 that regains 3 per turn.
- Use as many skills per turn as the resource allows. Each skill has a cost and a **range**. Show valid targets when a skill is selected.
- For now the player picks one style before a fight. Later, the hub's inventory and equipment decide which gear (and so which skills) you carry.
- **Line of sight:** walls block it. **Cover:** standing next to cover reduces ranged damage taken from that side.
- **Enemy intents:** every enemy shows an icon for its next action (attack with damage number and target squares, hide, heal, buff, call reinforcements). The player always sees the threat before acting.
- **Stealth:** each enemy has a **vision cone** drawn on the grid. An enemy that hasn't seen you is **unaware**, and attacks on unaware enemies deal **+50%** damage. Noisy actions (shotguns, explosions) alert enemies within a radius; quiet ones (blades, hacks, silenced shots) don't.
- **Enemies:** at most 10 active at once. Reinforcement waves only in special events such as tower assaults (owner, round 12).
- **Medkits:** made at the hub bench (or a rare drop) and packed before a mission, up to 3.
- **Enemy tiers** (also used for loot rarity later): each enemy rolls **basic 70% / epic 25% / legendary 5%**.
  - Basic: fast, low damage, low HP.
  - Epic: slower, hits hard, tough but beatable.
  - Legendary: very slow, huge damage and HP, telegraphed area attacks on the ground that you must step out of. Hit and run.
- **Status effects:** burn (damage per turn), freeze (skip a turn or lose movement), poison (stacking damage), stun, armour/block.
- **Skill types:** Attack, Defence, Hack, Movement, Utility.

## Character build (no classes)

Everyone starts with the same cheap **common skeleton** with a basic kit (punch, pistol, simple hack, armor). At the hub you build **specialist skeletons** (Chrome, Ballistic, Netrunner) from blueprints and materials; a skeleton gives HP and one skill and decides which weapons fit, and the weapon gives 4 skills *(owner, 2026-12-03)*. Implants (later) push you further and allow hybrids:

| Direction | Play styles | Example gear |
| --- | --- | --- |
| Chrome (melee) | tank, agile fighter, stealth assassin | gorilla-style fists, arm blades, launchable wrist daggers, optical camo |
| Ballistics (guns) | shotgun tank, mid-range rifle with cover play, long-range sniper | shotguns, SMGs/rifles, sniper rifles, smart optics |
| Netrunner (hacking) | drone swarm (tank, damage, support drones), pure hacker (explode, poison, freeze), hack-and-blade | drone bay, quickhack deck, mono-blade |

- Hybrids are allowed and encouraged. Heavy investment in one direction unlocks its strongest implants.
- **Respec:** swap implants at the hub for materials; full reset at a high cost.
- **Equipment** is chosen at the hub (inventory) and **fixed during a mission**.
- **Talent trees:** one per direction, bought with points from levelling up. They give % bonuses and triggered effects.
- **Use original names.** Don't use Cyberpunk 2077 names or trademarks (no "Mantis Blades", "Night City", "Arasaka", etc.).

## Resources

| Resource | Comes from | Spent on |
| --- | --- | --- |
| XP | kills, objectives, bosses | levels, which give talent points |
| Eddies (cash) | missions, selling loot | weapons, implants, healing, repairs |
| Materials (scrap, circuits, rare chips) | loot, side missions | upgrades and repairs |
| Blueprints | loot | building the next skeleton or weapon, upgrades L3+ |
| Gear and implants | built at the bench from loot (no shop for now; a black market later) | equipping your build |

## World

- **Game flow (owner, round 12):** the first mission is a tutorial map. Finishing it unlocks the hub/safehouse, and from there you see the full city map and pick where to go.

- **Future Vilnius** is the city map, shown as a menu of districts.
- **Tower missions (owner, 2026-12-04, like Darkest Dungeon):** towers open by player level; each has a board of 3 generated missions (small 2–4 floors, medium 5–8 after a small win, large 9–10 after a medium win) that rerolls after every mission. 10 finished missions in a tower open its boss mission (12–15 floors, mid-boss + boss). 25% heal per floor; retreat at the stairs keeps loot but gives no reward.
- **Side missions** (streets, warehouses): short and repeatable; they give cash, materials and items.
- **5 guardian towers**: multi-floor climbs with a mid-boss partway up and a boss at the top. Beating a tower unlocks the next.
- **Central tower**: opens after all five guardian towers fall; the BIG BAD is at the top.
- Story for now: a few lines of text before and after towers and bosses.
- Endgame (much later): endless tower, New Game+, prestige reset.
- Full game target: about 40 hours. Early builds: minutes to a few hours.

## Milestones — build ONE at a time and stop for feedback after each

1. **Combat prototype** (start here)
   - One handcrafted map of about 12×16 squares (portrait), with walls and cover.
   - The player plus 3 enemy types (for example a melee thug, a gunner and a drone), each with visible intents and vision cones.
   - About 12 starter cards covering all three directions, so the owner can feel each style. *(Done, then replaced by gear skills after feedback.)*
   - Energy, hand, draw/discard piles, end turn, enemy turn, win and lose screens.
   - Placeholder art, deployed to GitHub Pages, playable on a phone.
2. **Mission prototype:** a 50×50 map with rooms and corridors, a following camera, enemy waves, loot drops and an extraction point.
3. **Hub and build loop:** hub screen, inventory and equipment (gear decides your skills), implant slots, the first talent tree, gear damage and repairs, saving.
4. **First tower (vertical slice):** city map, 2–3 side missions, one guardian tower with a mid-boss and a boss, short story text, and a first pass of real art.
5. **Content:** all three directions complete, four more towers, the central tower and the BIG BAD.
6. **Android app:** package the game so it installs on the owner's phone.
7. **Endgame and polish:** endless tower, New Game+, prestige, sound and music.

## Open questions (ask the owner when they become relevant, not before)

- ~~Is 8 squares of movement too much indoors?~~ Answered: 4 squares.
- Do waves arrive on a timer or from triggers (alarms, doors)?
- ~~How many implant slots does the skeleton have?~~ Answered: 2, +1 per skeleton upgrade level.
- Is all unbanked loot lost on failure, or only part? Are there mid-mission extraction points?
- ~~Are tower floors fixed or randomly generated?~~ Answered: random every floor, harder as you climb.
- What is the BIG BAD, and why do we fight it?
- What's the final game title?

## First session instructions

1. Read this whole file.
2. Explain your plan for **milestone 1** to the owner in 5–8 plain bullet points and wait for an OK.
3. Build it, test it yourself, and deploy it to GitHub Pages.
4. Give the owner the link and a short "how to play" (5 lines max).
5. Create `PROGRESS.md` and ask what felt fun, what felt bad and what to change.
