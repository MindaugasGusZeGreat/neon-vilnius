# Neon Vilnius — story and world (for Claude Code)

> **Instructions for Claude Code:** This file is the source of truth for the game's story, setting, map, towers and bosses. It works alongside `CLAUDE.md`.
> When you first read it:
> 1. Add this line near the top of `CLAUDE.md`: `Story, world, map, towers and bosses are defined in STORY.md — read it before writing any story, level, enemy or boss content.`
> 2. Update any existing game content (names, text, data files, placeholder labels) so it matches this file.
> 3. Explain to the owner in plain language what you changed. They are not a programmer.
> 4. Don't build new milestones because of this file. Only use it for the milestone you are working on.
> If the owner later edits this file, re-read it and bring the game content in line with it.

## Setting

- **City:** Vilnius, Lithuania, in the year **2089**.
- **Tone:** grim and serious, with no humour. Rain, neon, wet streets.
- **Original names only.** Nothing from Cyberpunk 2077.

## Premise

Vilnius is ruled by **Geležinis Vilkas (the Iron Wolf)**, an AI corporation that built its citadel inside **Gediminas Tower** on Gediminas Hill. It controls the city through five district towers that relay its signal, called **the Howl**.

- **The legend, twisted:** Grand Duke Gediminas dreamed of an iron wolf howling on the hill, and founded Vilnius there. The corporation took the name and turned the founding myth into a brand: it says it *is* the city.
- **The Howl:** a signal broadcast from the five towers into every registered implant in the city. It tracks people, updates their cyberware and can shut it down. As long as the towers stand, the Iron Wolf can't be reached.
- **The player:** a nobody fitted with a cheap, **unregistered default skeleton** after an accident. Because the skeleton is off the grid, the Howl can't see or switch off the player. That makes them the only person who can climb the towers. (This is the story reason for the game's "everyone starts with the same default skeleton" mechanic.)
- **Contact / mission giver:** a fixer called **Lizdeika**, named after the pagan priest who interpreted Gediminas' dream in the legend. Lizdeika sends you on missions and explains what each tower guards.
- **Hub:** a garage-apartment in a back courtyard in **Užupis**, off the Howl's map.

## City map

Rough positions, not to scale. Gediminas Hill is in the centre, and each district tower is linked to it by the Howl.

| District | Position relative to Gediminas Hill | Role |
| --- | --- | --- |
| Gediminas Hill | centre | Final tower (locked until all 5 towers fall) |
| Pilaitė | far west | Tower 1 |
| Šeškinė | north-west | Tower 2 |
| Karoliniškės | west / south-west | Tower 3 |
| Antakalnis | east / north-east | Tower 4 |
| Šnipiškės | north | Tower 5 |
| Užupis | east / south-east | Player hub (no tower) |

- The city map screen shows these districts as tappable areas, with lines (the Howl) from each tower to the hill. A destroyed tower's line goes dark.
- Each district also has **side missions** (streets, courtyards, warehouses) that unlock when you reach that district.
- Užupis has the tutorial side missions.

## The five guardian towers

Listed in suggested order, easiest first. Each tower has floors that get harder, a **mid-boss** partway up (a lieutenant of that faction) and a **boss** at the top.

| # | District | Tower | Boss | Faction | What the fight tests |
| --- | --- | --- | --- | --- | --- |
| 1 | Pilaitė | **The Bastion**: a gated luxury arcology built around a fake castle (*pilaitė* means "little castle") | **Warden Kovas**, heavily armoured security chief | Wolfguard (corporate security) | The basics: using cover, breaking armour, reading intents |
| 2 | Šeškinė | **The Stacks**: old apartment blocks on the hills, piled into a vertical slum | **Šeškas** ("the Ferret"), a gang lord with chrome arms | The Ferrets (street gang) | Close-range ambushes, flanking, vision cones in tight corridors |
| 3 | Karoliniškės | **The TV Tower**: rebuilt as the Howl's main transmitter | **Signal**, a netrunner fused into the transmitter | Broadcast Division | Hacking: she disables your cards and turns turrets against you |
| 4 | Antakalnis | **The Pine Lab**: a biotech research tower hidden in the forest | **The Surgeon**, who rebuilt himself from his own experiments | Vilkas Biotech | Swarms: summoned drones and mutated test subjects |
| 5 | Šnipiškės | **The Spire**: the tallest glass tower in the business district | **The Chairman**, who never leaves his office and fights through sniper drones and mercenaries | The Board | Long range: crossing open floors under sniper fire |

**Bastion mid-boss (approved 2026-12-04):** Drill Sergeant Rauda, Kovas' drill sergeant: armour and a squad, the same lesson in a smaller way.

**Stacks mid-boss (approved 2026-12-04):** Kiaunė, the Marten, Šeškas' knife: she slips out of sight and strikes from another side, the same lesson in a smaller way.

**Mid-bosses:** not designed yet for the remaining towers. When you need one, propose a lieutenant that fits that tower's faction and tests the same skill in a smaller way (for example Kovas' drill sergeant in the Bastion), and ask the owner to approve it.

**Note on the TV Tower:** on 13 January 1991, unarmed civilians died at the Vilnius TV Tower defending free broadcasting against Soviet troops. The game's theme of freeing the tower from a machine that controls what the city hears should echo that **respectfully**. Never write jokes or anything flippant about it.

## The final tower: Gediminas Hill

The old red-brick Gediminas Tower is now the visible tip of a fortress dug deep into the hill. When all five district towers fall, the Howl goes silent and the hill's shield drops.

- **Floors (in order):** the funicular station → the bunker levels inside the hill → the server vaults → the tower itself. The climb goes down into the hill, then up to the tower top.
- **The BIG BAD:** the **Iron Wolf**, the AI itself. It fights through a huge wolf-shaped war frame of black iron.
  - **Phase 1, the Wolf:** a melee and armour fight against the war frame.
  - **Phase 2, the Pack:** the frame calls back echoes of all five tower bosses, weaker versions with one signature move each.
  - **Phase 3, the Howl:** a hacking duel at the top of the tower. The AI tries to take over your skeleton, and you finish it with the build you made.
- **The ending:** the Iron Wolf goes silent, and the city hears a free broadcast for the first time in years.

## Story beats (short text scenes)

Each beat is a few lines of text on a dark screen, shown at the right moment. Keep them short, between 2 and 6 lines. The owner will write a fuller story later, so store all story text in a data file (for example `/data/story.js`), never inside game logic.

1. **Wake-up (intro):** You wake in a back-alley clinic in Užupis with a cheap skeleton in place of your spine. The doctor says it's unregistered, so the Howl can't see it. Lizdeika is waiting at the door.
2. **First jobs (tutorial):** Side missions in the Užupis back streets teach movement, cards, cover and stealth.
3. **The plan:** Lizdeika shows you the map: five towers relay the Howl, and only someone off-grid can climb them.
4. **Pilaitė falls:** Warden Kovas' last words reveal that the towers are linked. The Wolf now knows someone is coming.
5. **Šeškinė falls:** Šeškas was paid to keep the Stacks quiet. His gang turns on the corporation, and side missions in Šeškinė become easier.
6. **Karoliniškės falls:** With Signal gone, the city's broadcast flickers. For a few seconds, people hear an unfiltered voice. The Howl weakens.
7. **Antakalnis falls:** In the Surgeon's lab you find the blueprints of your own skeleton. It wasn't an accident: someone built you to do this. Lizdeika won't say who.
8. **Šnipiškės falls:** The Chairman reveals that the Board doesn't control the Iron Wolf. The Wolf controls the Board.
9. **The hill opens:** The Howl goes silent, and the shield around Gediminas Hill drops.
10. **The Iron Wolf (finale):** The three-phase fight at the top of Gediminas Tower.
11. **Ending:** a free broadcast over Vilnius. A last scene with Lizdeika hints at who built your skeleton, which is a hook for New Game+.

## Still undecided (ask the owner when it becomes relevant)

- Fixed tower order, or a free choice with the difficulty shown on the map? (Default for now: suggested order, but don't hard-code it.)
- Should the player character have a name and gender, or stay a blank?
- Who built the player's skeleton? (Ending and New Game+ hook.)
- Mid-boss designs for each tower.
