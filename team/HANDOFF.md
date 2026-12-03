# Handoff: where the work stands (read after team/CONTEXT.md)

> Rewritten at the end of each milestone or chunk of work, so a fresh chat can continue without the
> old conversation. Keep it short: the current state and the next steps only. History lives in
> PROGRESS.md and tasks/work_log.md.

**Last updated:** 2026-12-04, by Neon Vilnius main chat (project manager).

## State

- **Live, up to the latest `main`:** the tutorial, the hub base (profile, banking, damage and repair, hub/locker/bench/city map screens), the Lizdeika secure-call panel and the tutorial map art. Hub loop tested end to end.
- **Hub art is live** (merged 79e54cb, 2026-12-03): isometric cutaway hub (`src/ui/hubScene.js`) and neon schematic city map (`src/ui/cityMap.js`). Tested at 412×915: hub → map → district tap → back, locker, bench; sim problems 0. Check page: tests/hub_scene.html.
- **Skeletons, crafting, upgrades and medkits are live** (see PROGRESS.md 'Milestone 3, step 2'). Rules in src/core/profile.js and src/core/loadout.js, data in data/skeletons.js, data/loot.js, data/config.js (craft, upgrade).
- **XP, talents (bed) and implants (bench + locker)** are live; see PROGRESS.md step 3. Data: data/talents.js, data/implants.js, CONFIG.xp/talents/implants.
- **Tower missions are live** (PROGRESS.md 'Milestone 4, step 1'): city map tower states, mission board, multi-floor climbs, retreat, completion rewards, 10-mission boss counter. data/towers.js + src/core/towers.js.
- **Tower-screen art (batch I) is live.**
- **The Stacks are live** (PROGRESS.md 'Milestone 4, step 3'): Ferrets faction, Kiaunė mid-boss (vanish/ambush), Šeškas boss (vent dive, FRENZY), 'stacks' corridor maps, Ferret Reflexes trophy. Its art (batch K) is pending: borrowed sprites, no portraits.
- **The Bastion boss is live** (PROGRESS.md 'Milestone 4, step 2'): Wolfguard faction, armour rule, Rauda mid-boss, Kovas 2-phase boss, story lines (data/story.js), Kovas' Bulwark trophy. Its art (batch J) is live.

## Owner decisions for the hub (2026-12-03)

1. **What the hub does first:** bank loot as money and materials, the locker for gear, bench
   repairs, and jobs from the city map. Shops, implants and talents come later.
2. **Gear:** after the tutorial you own only the Arm Blades. Other gear comes from drops or shops
   later.
3. **Knocked out:** the bag is lost, and the equipped gear is damaged to 75% until repaired
   (60 eddies + 5 scrap).
4. **Hub look:** concept **C**, the isometric cutaway (tests/hub_concept.html).
5. **City map:** concept **A**, the neon schematic, with **B**'s buildings and rooftops drawn under
   it (tests/citymap_concept.html).

## Owner decisions for crafting (2026-12-03)

- **No shop for now.** Gear is unlocked, crafted and upgraded from mission loot. A **black market** comes later (buy specific blueprints, items or materials).
- **Medkits:** crafted at the bench (about 10 scrap + 1 circuit), plus a low-chance loot drop. Stock kept at the hub, pack up to 3; unused ones come back on extract, lost on knock-out; start with 2.
- **Blueprints are a general currency** (they drop as loot). They unlock the next item, and upgrades also cost some.
- **Crafting** a new item: about 150 eddies + 30 scrap + 8 circuits + 1 rare chip (3-4 good missions).
- **Upgrades:** levels 1-5, +10% damage per level, +1 resource at levels 3 and 5; cost about 1/2/3/5 missions of loot for levels 2/3/4/5, the last ones need rare chips.
- **Eddies** are part of every craft, upgrade and repair cost.
- **Materials:** keep scrap/circuits/chips; enemy-flavoured loot items; drop amounts raised to fit the costs.
- **Knocked out:** unchanged (bag lost, worn gear damaged). Upgrade levels are never lost.
- **Skeletons:** the tutorial uses a **common skeleton** (basic punch, shoot, simple hack, armor). At the hub you unlock specialised cyber skeletons for melee, guns or hacking.

## Next steps (in order)

1. Art batch K for the Stacks (Visuals): fr_runner, fr_scatter, fr_lurker, kiaune, seskas (+ seskas_p2), portrait_kiaune, portrait_seskas, a vanish intent icon; then set the sprite keys in data/enemies.js.
2. Owner play-test feedback on the tower runs, the Bastion and the Stacks (balance by feel).
3. Owner feedback on M3 (crafting, talents, implants) is still outstanding.
4. Later: save a tower run mid-climb; the other three towers' factions, mid-bosses and bosses (ask the owner to approve each mid-boss, STORY.md).

## Working rules that save tokens

- **The same two chats are kept and cleared at each milestone** (owner, 2026-12-03). When a
  milestone is done, the PM:
  - updates this file, PROGRESS.md and CONTEXT.md;
  - has the Visuals chat save its notes in team/ART_NOTES.md;
  - clears both chats (/clear).
  - **Clearing the Visuals chat:** the PM cannot clear it while Remote Control is connected, and auto mode refuses its self-clear. So the PM has it commit its work and write notes, then asks the **owner to type /clear in it**, then sends the restart line.
- **After a clear:** the PM sends the Visuals chat its restart line ("You are the Art Director.
  Read team/CONTEXT.md, team/ART_DIRECTOR.md, team/ART_NOTES.md and team/HANDOFF.md"). The main
  chat starts again from CLAUDE.md, CONTEXT.md and this file.
- **Visuals chat model:** Sonnet for routine art batches; Opus only for big new looks.
- **Screenshots:** fine in the Visuals chat for judging the art. In the main chat, use them only
  when needed; text and JS checks come first.
- **Hand-offs between chats:** short (what changed, files, checks).
