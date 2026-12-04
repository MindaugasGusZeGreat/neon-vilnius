# Work log

## 2026-12-02
- Project folder created from the build brief (CLAUDE.md).
- Built milestone 1 (combat prototype): data files, rules engine (grid, stealth, enemy AI, cards, turns), canvas renderer, touch UI, save, placeholder art generator, bot simulation test.
- Tuned balance after the simulation showed fights were too easy.
- Fixed a bug where taps landed on the wrong square when the info text changed height.
- Published to GitHub Pages.

## 2026-12-02 (feedback round 1)
- Step 1: 4-square straight moves with moves-left display, slower one-at-a-time enemy turns, speed setting, CONFIRM button, card layout fix.
- Step 2: human enemies (thug, ganger, medic) with one rare turret, patrol routes, threat lines with damage numbers.
- Step 3: isometric renderer (diamond tiles, tall buildings, low border barriers, depth sorting, see-through walls, camera follow, whole-map toggle). Sim 0 problems; tap accuracy checked on a phone viewport.

## 2026-12-02 (feedback round 2)
- Walls redrawn as person-height brick street walls (WALL_H 20).
- Removed alert grace turn (config flag alertGraceTurn=false); enemies +HP/+damage; extra Ganger on map.
- Melee buff: Servo Punch 10 dmg + 3 block, Twin Blades 8x2. Sim: 0 problems, careful bot ~21-31 HP left.

## 2026-12-02 (feedback round 3)
- Cards removed (cards.js, decks.js, deck.js). New data/gear.js: 6 styles x 4 skills; resources energy/ammo/RAM.
- New skill effects: splash, around, push, dash; immunity list on enemies.
- Enemy tiers (basic/epic/legendary 70/25/5), 4 new sprites, Juggernaut ground slam with telegraphed 3x3 area.
- Walls: LED strips + wall lamps. Save v2 (lastGear). Brief rewritten for gear skills.
- Sim: 0 problems; bot fixed to use walking distance (was stuck behind walls).

## 2026-12-02 (feedback round 4)
- Juggernaut: heavy intents (5x5 ground slam / 4-long cone / advance), no direct hits.
- Guns steady-aim +30% if not moved; machine gun skills reworked; fists 4 energy + Servo Sprint; sniper nerf.
- Attack animations (lunge, slash, impact, bullets, muzzle flash, hack bolt, fireball, heal motes).
- HUD moved to the bottom above the skills. Sim 0 problems.

## 2026-12-02 (feedback round 5)
- 32x32 procedural sprites (tools/make_sprites.py): 6 hero variants per gear, all enemies redrawn, Juggernaut 48x48. Renderer draws art 1:1 (UNIT 32), tinted hit flash.
- Hack investigation: hacked unaware enemy + unaware allies within 3 walk to the hack origin (config hackAlarmRadius).
- Sim 0 problems; browser check at 375x812, no console errors.

## 2026-12-02 (feedback round 6)
- tools/rig.py: 3D skeleton -> pixel renderer (IK limbs, cylinder shading, per-part outlines, depth sort). tools/make_hero.py: hooded hero, 6 gears, idle/walk/attack/hit/death, front+back views (mirrored = 4 dirs), 64px frames drawn at 32.
- data/sprites.js sheet layout; renderer picks view/anim/frame, attack wind-up before effects, death anim before fade. viewer.html.
- Sim 0 problems; anim states verified in browser.

## 2026-12-02 (feedback round 7)
- Epic gear detail in tools/make_hero.py: gauntlet pistons/vents/shockwave, curved serrated glowing mantis blades with motion smears, gun details (heat, flash cones, casings, smoke, laser, shell eject).
- Fixed: gun shot times fell between frames, so muzzle flashes rarely showed.

## 2026-12-02 (feedback round 8)
- Keyframed attacks (kf helper): lunge punch with correct twist (yaw sign was inverted), scythe mantis blades on forearms with overhead wind-up and full-body cut, shouldered gun stance (stock mounted to shoulder in draw), sniper kneel. Attack 12 fps, renderer wind-up 300 ms.

## 2026-12-02 (enemies, round 9)
- tools/make_enemies.py: all 7 enemies on the hero rig (per-kind SPEC: build, outfit, head, weapon, attack style); turret custom tripod, Juggernaut 96px frames. tools/make_sprites.py removed.
- Renderer windUp() helper: enemy attack / heal / slam events play the source's attack anim before effects. sprites.js + viewer list all enemies.
- Sim 0 problems; in-game check at 375x812 of every enemy attack incl. Juggernaut slam, no console errors.

## 2026-12-02 (enemy fixes, round 10)
- make_enemies.py: punk pipe pose, medic closed coat (high draw bias), shoulder bar thinner/lower + upright pitch (no hump), helmet head raised, bruiser 'brawler' head + skin upper arms + chest blob, Juggernaut 'borg' head/chest plates/flat pauldrons, turret rebuilt with box() helper. Slam fists closer so they stay in frame.
- In-game load at fight start: no console errors.

## 2026-12-02 (round 11)
- Medic injector bias above coat, coat top lowered. STORY.md added + linked in CLAUDE.md; prototype map renamed to 'Užupis back street'.

## 2026-12-02 (milestone 2: mission prototype)
- New: data/missions.js, data/loot.js, src/core/mapgen.js (seeded room/passage generator, void outside), fog.js, loot.js, waves.js, tests/mapgen.html. combat.js mission state (exit, loot piles, bag, alarm, fog); renderer fog/piles/exit arrow/banners; title mission picker; EXTRACTED / FLATLINED screens.
- 10-aware cap: extra spotters investigate instead. Waves: delay 2, every 4, size 2, max 2 (back streets only).
- Tests: mapgen 240 maps 0 problems; sim 0 problems; browser checks of pickup, waves, extraction, death, warehouse.

## 2026-12-02 (round 12: mission feedback)
- Maps 500-1000 walkable, wider streets (3-4) + shop rooms; waves off; 20/5 movement (inCombat), medkits (2, heal 15, 1/turn); enemy-turn feed instead of camera follow.
- tools/make_tiles.py (121 tiles -> data/tiles.js), src/render/tilePicker.js (floor by zone, wall material per stretch + shop/door/graffiti/vents, tall back walls where nothing walkable behind, decor-based cover), tests/tiles.html.
- Tests: mapgen 0 problems, sim 0 problems (missions ~14 turns), browser checks at 375x812.

## 2026-12-03 — studio setup, art batches A and B
- Set up team/ (CONTEXT.md, ART_DIRECTOR.md); started the "Neon Vilnius Visuals" chat in worktree ../NeonVilnius-visuals (branch visuals).
- Fixed turn number mismatch during the enemy turn (main.js).
- Merged and published art batch A (camera framing, stacked labels, dark truck) and batch B (compact HUD for short screens, safe areas, hero ring/outline, gear-coloured hero accents). sim problems 0; checked at 320×568, 412×915, 440×956.
- Colour themes round 1+2, title screen and art batch C merged and published.
- Walking fixes: loot stays visible until pickup (renderer loot snapshot), explored-only reach (heroReach), stop on new enemy sighting (playerMove), step-by-step walking with tap-to-stop (main.js doMove).
- Art batch D merged/published. Free exploration: no turns or move limit outside combat, enemies step when you stop, combat turn count starts at 1.
- Art batch E + loot art merged/published. M3 step 1: tutorial mission (handcrafted map with exit/stash/fog support, data/tutorial.js Lizdeika steps, save v3 progress flag, title "Start here").

## 2026-12-03 (late): hub base published, Visuals restarted
- Published the hub base, the Lizdeika call panel and the tutorial map art to main. The hub loop was tested at 412×915 (bank, knock-out and damage, repair), and the live site was checked.
- The Visuals chat hit the usage limit mid hub art. It committed WIP (f079681) and notes (b11dceb), the owner cleared it, and the PM restarted it on the hub art.
- Lesson: the PM can't clear the Visuals chat (Remote Control is connected, and auto mode refuses its self-clear). The owner types /clear.

## 2026-12-03 (evening): hub art live
- Merged Visuals hub art (isometric cutaway hub, neon schematic city map, 3:4 hub wrap) as 79e54cb and published. Checked at 412×915: hub, map, district tap, locker, bench; sim problems 0. Next: rest of M3 (gear drops/shop, hub medkits, implants, first talent tree).

## 2026-12-03 (night): skeletons, crafting, upgrades, medkits
- Owner: no shop; build from loot; blueprints as currency; medkits crafted + rare drop; common skeleton in the tutorial, specialist skeletons at the hub.
- New data/skeletons.js, src/core/loadout.js; profile v5 (skeleton, weapon, levels, blueprints, medkits) with v4 migration; bench tabs build/upgrade/medkits/repair; locker skeletons + weapons; 5th skill card from the skeleton; tutorial texts for punch/pistol/hack/armor.
- Costs tuned from a 400-map loot roll. Tests: sim 0, mapgen 0, browser 412x915 + 320x568.

## 2026-12-03 (late night): XP, talents, implants
- Owner picks: XP/levels as recommended, 3 talent trees, free reset at the bed, implant slots 2 +1 per skeleton level, Neural Buffer gets more RAM and regen.
- data/talents.js, data/implants.js; loadout mods (hpPct, dmgPct, unawarePct, startBlock, move, res, regen, aimPct, takenPct, hackRange) applied in combat; profile v6; bed/talents, implants screens, bench IMPLANTS tab, XP on end screen.
- Bug found in testing: config block inserted inside craft (substring match) -> fixed. Sim 0, browser 412x915 + 320x568.
- Visuals started on art batch F.

## 2026-12-03 (late night): art batch F live
- Merged Visuals batch F (common/skeleton hero looks, kit + skeleton skill icons, mat_blueprints/medkits, item art, bench/locker look) and published. Checked 320x568 + 412x915: all bench tabs, talents, a common-kit fight; no broken images, no overflow; sim 0. Implant/talent icons still to come from Visuals.
- Batch F add-on merged (implant/talent icons, XP bar, talent tiers, implant slot strip, hub labels fix). XP growth 1.5 -> 1.2 (owner): L10 at 2080 XP, L20 at 15475. Checked 320x568 hub/bench/locker/implants/talents, sim 0.
- Art batch G merged (3D night city map, warehouse loft hub with PC station -> city map for now, talent blueprint backgrounds, ui_* icons). Checked 412x915 + 320x568, sim 0. Milestone 4 plan sent to owner, awaiting decisions.

## 2026-12-04: game structure
- Title (animated START), NEW/LOAD with 3 slots (save v7, old save -> slot 1), DEV tab for free play, story-aware pause/end menus, ABANDON JOB. Tested 412x915 + 320x568: migration, load, new game -> tutorial -> hub, overwrite confirm, abandon, dev free play leaves slots untouched; sim 0.
- Art batch H merged (animated Vilnius title with Howl pulse, glitch logo, START, menu + slot cards, glitch transitions). Checked 412x915 + 320x568 (load -> hub, new game slots, buttons >=44), sim 0. Tower run decisions sent to owner.

## 2026-12-04: tower missions (M4 step 1)
- Owner re-explained missions (Darkest Dungeon style); 10 answers taken. Built data/towers.js, src/core/towers.js, combat accepts a mission def + carry-over; map tower states by level, mission board with danger/reward, floor-cleared GO UP / RETREAT, run end (complete/retreat/flatlined), abandon rerolls the board.
- Tested: sim 0; 412x915 full 3-floor climb, death, retreat, abandon, medium unlock; 320x568 no overflow, buttons >=44. Published.
- Art batch I merged (tower crests/themes, map lock/open/fallen states, mission board cards by size, floor-cleared lift screen, run-end strips; retreat now cyan). Checked 320x568: map, board, floor cleared, retreat, flatline: no overflow, buttons >=44, no broken images; sim 0. Published.

## 2026-12-04: Bastion boss (M4 step 2)
- Wolfguard faction (rifleman, drone, riot shield), armour rule (hacks x2, stuns crack it), boss floors (Rauda mid, Kovas top, boss on the lift, floor ends on its death, loot to bag), Kovas phase 2 (lockdown, re-plate, guards, slams), data/story.js calls, Kovas' Bulwark trophy implant.
- Fixed: stale end timer could flatline a tower run after a floor change; boss drop was left on the floor.
- Tested: sim 0; rules checks on boss floors/armour/phase 2; browser 412 + 320 boss card, calls, victory, trophy, fallen map. Published. Visuals briefed (batch J).
- Art batch J merged (Wolfguard rifleman/drone/shield, Rauda, Kovas + phase-2 sheet with red alarm glow, portraits, hostile INTERCEPT call, icon_armor, imp_bulwark). Checked 412x915: Kovas floor call with portrait, phase 2 swap, all new sheets loaded; Visuals checked 320/412/440; sim 0. Published.

## 2026-12-04 (main chat): the Stacks
- Owner approved the Stacks plan as recommended.
- Built: the Ferrets (runner, scattergun with falloff, lurker with ambush), Kiaunė (vanish + ambush), Šeškas (vent dive, FRENZY phase 2), the 'stacks' corridor map recipe, story lines (beat 5), and the Ferret Reflexes trophy.
- Fixed during testing: vanish found no square in open rooms (now falls back to behind you, max 14 squares); Šeškas' frenzy hit 24 per turn (punch 12 -> 10, HP 130 -> 120); a missing brace in story.js.
- Sim problems 0 (it now covers the tower floors); checked in the game at 412 wide. Art batch K is pending.
- Art batch K merged (fd0b32f) and published. Sim problems 0; all new sprites, portraits and the icon load at 412 wide.

## 2026-12-04: stealth and start-of-game fixes
- Owner asked: enemies move only when your moves run out; smaller red-outlined cones; free skeleton after the tutorial; enough pay for the first weapon; Lizdeika explains the hub.
- Built all five. Tested in the game at 412 wide: stopping leaves enemies frozen, they step after the 5th square; cone outline visible; tutorial win -> pay -> skeleton pick -> 7-step tour -> shotgun buildable and auto-worn. Sim problems 0. The TV Tower plan still waits for the owner's approval.
