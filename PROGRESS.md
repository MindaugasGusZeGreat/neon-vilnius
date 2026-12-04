# Neon Vilnius — progress

**Play it:** https://mindaugasguszegreat.github.io/neon-vilnius/
**Code:** https://github.com/MindaugasGusZeGreat/neon-vilnius

## Status

Milestones 1 and 2 are done (chats cleared 2026-12-03). **Milestone 3 in progress:** the tutorial, the hub with its final art, and skeletons/crafting/upgrades/medkits are live. XP, talents and implants are live too. Next: owner feedback, then milestone 4. See team/HANDOFF.md for next steps.

## Done

### Owner fixes: stealth and the start of the game (2026-12-04)
- Exploring: enemies take their step only after every 5 squares you walk (or END TURN), not each time you stop or use a skill. The number by your feet and the move chip count down.
- Vision cones are smaller (4 squares, 80°, was 5 and 100°) and drawn red with a red outline.
- After the tutorial Lizdeika pays 300 eddies, 50 scrap, 12 circuits, 2 chips and 2 blueprints (config hub.tutorialPay = one weapon build), gives one free specialist skeleton (Chrome, Ballistic or Netrunner), then walks you round the safehouse station by station (data/tutorial.js HUB_TOUR). Flags progress.pickSkeleton / hubTour survive a quit.

### Milestone 1: combat prototype (2026-12-02)
- One handcrafted 12×16 map ("Žirmūnai underpass") with walls, low cover, neon signs, rain and a reinforcement entry point.
- Player plus 3 enemy types: Street Thug (melee), Gunner (ranged, takes cover, one calls backup) and Hunter Drone (flies over cover, repairs allies).
- 13 cards across Chrome, Ballistics, Netrunner and the default skeleton. There are 4 starting builds to choose from on the title screen.
- Energy (3), hand of 5, draw and used piles, end turn, enemy turn, win and lose screens.
- Movement: 8 squares per turn, which you can split. Tap a square to preview, tap again to move.
- Enemy intents above every enemy. Red "threat" squares show where planned attacks will land, using the same calculation as the real attacks. The status bar shows how much you'd take if you stayed put.
- Stealth: yellow vision cones. Walking into a cone gets you spotted (you stop there). +50% damage on unaware enemies. Loud cards alert enemies within 7 squares. Enemies that just got alerted spend one turn closing in before they attack.
- Cover halves ranged damage from that side. Walls block line of sight. Hacks go through walls and ignore cover.
- Statuses: burn, freeze, poison, stun, block.
- Pinch, drag and +/− zoom. The camera follows you when zoomed in.
- Placeholder pixel art as real PNG files, all listed in `data/assets.js`.
- Versioned save in the browser (settings plus win/loss record).

### Feedback round 1 (2026-12-02)
Owner's notes after first play, and what changed (owner picked option A on every decision):
- **Step 1, feel:** movement is now 4 squares, no diagonal steps. The "MOVE 4/4" chip and a badge at your feet show moves left. Kinetic Dash gives +2 move and +3 block. Animations are about 2.5× slower and enemies act one at a time with a marker. Speed setting in MENU (slow / normal / fast). A CONFIRM button replaces the double tap. Card cost no longer covers the card text.
- **Step 2, enemies:** mostly humans with cyberware now: Street Thug (chrome arm), Ganger (smart eye, calls backup), Street Medic (heals allies). Machines are rare: one Sentry Turret on this map. Some enemies walk patrol routes (yellow dots), others stand and scan. The red threat squares were replaced with red threat lines from where each enemy would attack, plus the damage number.
- **Step 3, isometric view:** the map is drawn as a diamond grid with tall buildings, low barriers, standing figures and neon signs on the walls, like Into the Breach. It opens zoomed in on you and follows you and each acting enemy. The ⤢ button switches between the whole map and the close-up. Buildings turn see-through when someone stands behind them; the map's near edges are low barriers so they never hide the street.

### Feedback round 2 (2026-12-02)
Owner: "way better". Speed is good. Notes and changes:
- **Walls looked like buildings, too big next to people.** They're now brick street walls a bit taller than a person, with pipes and graffiti, so the map reads as a street rather than a city block.
- **Fights a bit too easy.** Enemies spotted on your turn no longer get a "close in first" grace turn; they act on their next turn, usually attacking (the red line shows it). Enemies hit harder and have more HP (Thug 28 HP / 10 dmg, Ganger 20 / 9, Medic 16 / 5, Turret 24 / 9). A second Ganger guards the west side.
- **Melee felt pointless.** Servo Punch now deals 10 damage plus 3 block. Twin Blades deal 8 twice. Other cards are unchanged.
- Deferred: real rooms/indoor maps come with milestone 2 (mission maps).

### Feedback round 3 (2026-12-02): cards replaced by gear skills
Owner: the card plan isn't working; attacks should come from equipment. Damage and enemy damage felt good.
- **No more cards.** You pick one play style before a fight (testing only; later the hub's inventory and equipment decide it). Each gives 4 skills:
  - **Servo Fists** (energy 3, refills every turn): Jab 9 · Haymaker 17 and knockback · Ground Slam 12 to everyone next to you and stun · Brace +8 block.
  - **Arm Blades** (energy 3): Slash 7 and poison 2 · Lunge (dash up to 4 squares, then 13) · Whirl 9×2 to everyone next to you · Optic Camo (block and vanish).
  - **Shotgun** (3 shells per turn): Blast 11 · Roll Shot 8 and +2 move · Explosive Shell 11 plus 6 splash · Shock Shell 6 and stun.
  - **Machine Gun** (6 rounds): Burst 3×3 · Roll Shot · Explosive Rounds · Shock Rounds. Range 6.
  - **Sniper Rifle** (2 rounds, silenced): Aimed Shot 10 at range 12 · Roll Shot · Explosive Round 16 plus splash (loud) · Shock Round 10 and stun.
  - **Hacking Chip** (8 RAM, +3 per turn): Short Circuit 8 · Overheat (burn) · Contagion (poison that spreads to neighbours) · Cryo Lock (freeze and stun). Through walls, silent.
  - Guns: no reload skill. You get a fresh magazine every turn, and special rounds (explosive, shock) replace reloading, as the owner asked.
- **Enemy tiers.** Each enemy spot on the map rolls basic 70% / epic 25% / legendary 5%:
  - Basic (grey ring): Street Punk (fast melee), Ganger, Street Medic. Fast, weak hits, low HP.
  - Epic (purple ring): Chrome Bruiser (melee 12), Gang Enforcer (rifle 10, calls backup), Sentry Turret (max 1). Slower, tough.
  - Legendary (gold ring, drawn bigger): **Juggernaut**. 90 HP, moves 2, punches for 26. When it can't reach you, it marks a 3×3 patch of ground around you in red and slams it for 16 on its turn: step out. Immune to stun, freeze and knockback, so it can't be locked down.
  - Title screen has a "TEST: FIGHT A LEGENDARY" button to try the Juggernaut on purpose.
- **Wall lights** are now LED strips under the wall tops and caged wall lamps, not window-like dots.
- The brief (CLAUDE.md) was updated: gear skills instead of cards, enemy tiers, 4-square movement.

### Feedback round 4 (2026-12-02)
Owner: Blades fun, Fists a bit slow, guns underwhelming ("shoot, shoot, shoot"), the Juggernaut one-shots you and slams at range, wants attack animations, and wants the HP/resource bar at the bottom.
- **Juggernaut reworked.** It never punches directly any more, and every attack is wound up a turn ahead while it stands still:
  - You're within 2 squares: **Ground Slam** on every square around it (5×5), 22 damage.
  - You're in front of it, up to 4 away: **Shockwave** in a widening cone toward you, 16 damage.
  - Otherwise it **advances** 2 squares and doesn't attack that turn.
- **Guns: Steady Aim.** +30% gun damage while you haven't moved yet this turn (the "AIM +30%" chip lights up). Shoot first, then move.
- **Machine Gun** skills now differ: Burst (3×3) · Pinning Fire (freezes the target in place) · Spray (hits everyone within 2 squares of the target) · Explosive Rounds.
- **Fists:** 4 energy (was 3). Brace was replaced by **Servo Sprint** (+3 move, +5 block) so you can close in.
- **Sniper** toned down a little (it was the strongest by far).
- **Attack animations:** melee lunge plus slash arcs (blades) or impact burst (fists); guns fire muzzle flashes and visible tracer bullets, one per shot in a burst; hacks shoot a flickering electric bolt; explosive rounds burst into a fireball; heals give rising green crosses.
- **HUD** (HP, block, energy/ammo/RAM, moves, danger) moved to the bottom, just above the skills.

### Feedback round 5 (2026-12-02)
Owner: fists, blades, guns, hacking and the Juggernaut feel good. Characters look goofy ("walking TV", "bubbles"); wants more detail and to see the hero's gear. Hacked enemies should go looking for the hacker. RAM regen maybe a bit low, to be solved with talents later (no change now).
- **New character art at double the detail** (32×32 instead of 16×16, Juggernaut 48×48), drawn at the same pixel size as the street tiles.
- **The hero shows the gear you picked:** chrome gorilla fists, arm blades, shotgun at the hip, machine gun with drum mag and ammo belt, hooded sniper with a long rifle and monocle, or a hacker's purple circuit coat, antenna implant and holo-hex.
- **Every enemy redrawn:** Punk (pink mohawk, spiked pipe), Ganger (hood, bandana, pistol), Medic (white coat, mask, injector), Bruiser (chrome arms, red visor), Enforcer (riot armour, rifle), Turret (tripod gun), Juggernaut (war frame with a glowing core).
- Hit flash now tints the figure's own shape red instead of a box.
- **Hack investigation:** an unaware enemy damaged by a hack, and unaware allies within 3 squares of it, shout "?!" and walk toward the spot the hack came from (orange "?" plate, orange dots for their path). They stay unaware until they actually see you.

### Feedback round 6 (2026-12-02): animated hero
Owner: characters still goofy; wants more detail at the same size, a meaner cyberpunk look, 4 facing directions, real walk / idle / attack animations. Decisions: same on-screen size with twice the pixel detail; hero first, then enemies in his style; left/right mirrored; faces behind masks and visors.
- **New hero**: hooded long-coat runner, face in shadow with a glowing visor and respirator, armoured shoulders, cyber-spine glowing through the back of the coat. Drawn at 64×64 and shown at the old size, so twice the detail.
- **Four directions**: facing you (right/left) and facing away (right/left).
- **Animations** for every gear: breathing idle, walk cycle (coat swings with the legs), attack, flinch when hit, collapse when killed.
  - Fists: wind-up and straight punch with the chrome gauntlets.
  - Blades: mantis blades fold out of the forearms, rise and slash down, then fold back.
  - Shotgun: raise, fire with recoil, pump. Machine gun: 3-shot burst. Sniper: slow aim, heavy kick.
  - Hacking: hand raises, a holo-hex charges and fires.
- In game the hero walks while moving, attacks before the shot/bolt/blow lands, flinches on damage and plays the collapse on death.
- **Character viewer** (button on the title screen): every hero animation, big, in all 4 directions, with slow motion.
- Enemies still use the round-5 art; they get redrawn in the hero's style once the hero is approved.

### Feedback round 7 (2026-12-02): epic gear
Owner: the hero is "perfect"; make the fists, mantis blades and guns more epic, then do the enemies in the same style.
- **Fists:** hydraulic pistons along the gauntlets, glowing elbow servos, heat vents that pulse at rest and go white-hot while charging, chrome knuckle plates. The punch crackles with sparks on the wind-up and lands with a flash, sparks and an expanding shockwave ring.
- **Mantis blades:** longer, curved and hooked, with a serrated spine and a glowing magenta edge that pulses at rest and goes white-hot mid-cut. Sparks fly at the hinge as they unfold, and pink motion arcs trail the slash.
- **Guns:** muzzle flash cone on every shot (it was often missing before because shots fell between frames), barrels glow hot after firing, smoke puffs, ejected casings.
  - Shotgun: double barrel, heat shield, spare shells on the stock, tactical light, and a red shell flies out on the pump.
  - Machine gun: cooling shroud that glows, carry handle, drum mag with ammo belt, 3-round burst.
  - Sniper: glowing scope lens, big muzzle brake with side blasts, and a red laser sight while aiming.

### Feedback round 8 (2026-12-02): attacks with weight
Owner: attacks looked weak. The punch came from the chest, the blades looked like sticks, and the guns fired from the hip.
- **Punch:** full-body wind-up (the shoulders twist away, the fist is cocked by the hip and the weight goes on the back foot), then a lunge step that drives the hips and shoulder into a fully extended arm. Shockwave on contact. (The old wind-up twisted the wrong way.)
- **Mantis blades:** bigger scythe blades (curved, hooked, serrated spine, glowing inner edge) mounted on top of the forearms and sticking out past the elbows at rest. Attack: the blades snap open, both arms rise high behind the shoulders, then a full-body diagonal cut down through the target with motion arcs.
- **Guns:** he plants his feet in a wide stance, brings the stock to the shoulder and aims down the gun, with recoil pushing the gun and body back. The sniper drops to one knee with the laser on target. Shotgun made longer.
- Attack animation slowed slightly (12 fps), and in game the hit / shot now lands exactly on the strike frame.

## Testing done for M1
- Bot simulation (`tests/sim.html`), 240 fights with the real rules: 0 rule problems. A careful bot wins almost all fights (Netrunner build lost 6 of 60) with about 24–33 of 40 HP left. A reckless bot lost 20 of 20.
- Played in a phone-sized browser (375×812): moving, card targeting, shooting, noise alerting enemies, enemy turn, losing and winning. No console errors.
- All buttons are at least 44×44 px.

## Testing done for feedback round 1
- Bot simulation after each step: 0 rule problems. Careful bot wins 60/60 with every build (about 27–37 of 40 HP left); reckless bot loses 20/20.
- Phone-sized browser (375×812): planning and confirming a move by tapping diamonds, enemy turn with camera follow, threat line with damage, whole-map toggle. No console errors.

## Testing done for feedback round 2
- Bot simulation: 0 rule problems. A careful bot now ends fights with about 21–31 of 40 HP (before: 33–36). It loses 1–2 of 60 fights with mixed, Chrome and Ballistics, and 13 of 60 with Netrunner. A reckless bot loses 20 of 20.
- Phone-sized view checked: new walls, no console errors. A Street Thug spotted on your turn switches straight to "Attack 10".

## Testing done for feedback round 3
- Bot simulation, 60 fights per style plus 30 forced Juggernaut fights per style: 0 rule problems. Tiers rolled 73% / 23% / 5%.
  - Normal fights, careful bot wins: Fists 47, Blades 49, Shotgun 53, Machine Gun 53, Sniper 56, Hacking 54 (out of 60).
  - With the Juggernaut: Fists 19, Blades 16, Shotgun 15, Machine Gun 19, Sniper 26, Hacking 20 (out of 30). Properly hard.
  - The Fists bot sometimes runs out the turn limit against the Juggernaut. That's the bot not splitting its moves for hit and run, not a game bug.
  - Reckless bot loses 20 of 20.
- Played on a phone-sized screen: style picker, skill bar, Jab and Haymaker by real taps (energy spent, knockback, kill), Juggernaut slam marked in red with a −16 threat line. Standing in the slam cost 16 HP. Stepping out took only the 9 damage the preview predicted. RAM regains +3 per turn, guns reload to full every turn. No console errors.

## Testing done for feedback round 4
- Bot simulation: 0 rule problems.
  - Normal fights, careful bot wins: Fists 56, Blades 49, Shotgun 54, Machine Gun 56, Sniper 57, Hacking 55 (out of 60).
  - Juggernaut fights (out of 30): Fists 27, Blades 8, Shotgun 20, Machine Gun 25, Sniper 27, Hacking 18. The bot's Blades result is low because it lunges in last and can't step back out. A person can (lunge, then move away).
- Phone-sized check: bottom HUD, AIM chip, bullets/muzzle flash, fireball, hack bolt, Lunge dash, Juggernaut cone (−16) and ground slam (−22) shown a turn ahead. No console errors.

## Testing done for feedback round 5
- Bot simulation: 0 rule problems; win rates unchanged from round 4.
- Browser check: hacking an unaware Bruiser sent it and a nearby Ganger walking toward the hacker; next turn they spotted the hero. New sprites checked on a phone-sized screen in close-up and whole-map view, attacks and hit flash work, no console errors.

## Testing done for feedback round 6
- Bot simulation: 0 rule problems (rules unchanged).
- In game: walk → idle, attack, hit and death animations all play (checked frame by frame), front and back views, mirroring, no console errors. Viewer page checked on a phone-sized screen.

## Testing done for feedback round 7
- Contact sheets checked for every gear and both views; viewer checked on a phone-sized screen (all 4 directions), no console errors. Rules untouched.

## Testing done for feedback round 8
- Contact sheets checked for every gear, front and back. In game the punch effect lands at ~330 ms, on the strike frame. No console errors.

## Milestone 2: mission prototype (2026-12-02)
Owner's answers: maps of 1000–2000 walkable squares in irregular shapes that make sense; waves only on some missions; on death you lose all unbanked loot and your gear comes back damaged; extraction only at the far end (emergency extraction maybe later); unexplored areas grey with outlines, not black.
- **Two missions on the title screen**, each a fresh random map every time (`data/missions.js`, `src/core/mapgen.js`):
  - **Užupis back streets:** alleys opening into courtyards. 12–16 enemies, 5–8 loot stashes. **Has waves.**
  - **Vilnelė riverside warehouse:** big halls with shelving, offices, a loading yard. 12–16 enemies, 6–9 stashes. **No waves.**
  - "SMALL TEST FIGHT" keeps the old one-street fight.
- **Map shapes:** built from a grid of rooms and passages with loops, so there's more than one way through. The outside is empty void, so maps aren't rectangles. Start at one end, exit at the farthest dead end (at least 40 steps away).
- **Fog:** you see 9 squares around you (walls block sight). Unexplored squares are grey with their outlines visible; squares you've seen but can't see now are dimmed. Enemies out of sight are hidden, except one about to attack you.
- **Loot:** glowing piles at stashes and from killed enemies, coloured by rarity (rarity follows the enemy's tier). Walk over a pile to take it. LOOT chip shows the count, MENU → LOOT BAG lists it. Reinforcements drop nothing.
- **Alarm and waves:** once anyone is aware of you the ALARM chip blinks. On wave missions, backup arrives 2 turns later through a door near you, then again 4 turns later (2 enemies each, 2 waves max). If every alerted enemy is dead or loses you, the alarm drops.
- **At most 10 aware enemies:** if more would spot you, the extra ones only investigate.
- **Extraction:** step onto the green EXIT square (an arrow points to it when it's off screen) → EXTRACTED screen with the loot you carried out.
- **Death:** FLATLINED screen. All loot carried is lost, gear is marked as damaged (repairs come with the hub, milestone 3).

## Feedback round 12 (mission feedback)
Owner: maps too big for testing, walking too slow, no need for the camera to jump to each enemy, wants medkits, no waves for now, back alleys too narrow (should feel like a city with shops), floor/wall/crate art too plain; taller buildings OK where they don't hide the player.
- **Maps half the size:** 500–1000 walkable squares (avg ~770), 7–10 enemies, 3–5 stashes.
- **Movement:** 20 squares a turn while no enemy knows you're there, 5 in combat (red COMBAT chip; "SPOTTED: COMBAT MOVES" banner). If you're spotted mid-turn, what you already walked counts against the 5.
- **Enemy turn:** the camera stays on you. A short feed at the top of the map says what each enemy you can see did ("Ganger: walked 3, spotted you!").
- **Medkits:** 2 per mission, ✚ button next to END TURN, heals 15 HP, one per turn, costs no moves. Later bought at the hub.
- **Waves off** on all missions (kept in the code for special events such as tower assaults). Enemies that "call backup" still can.
- **Wider streets:** streets are 3–4 squares wide between cobbled courtyards, with small shops (2-wide doorway) opening off them.
- **New map art** (tools/make_tiles.py, about 120 pieces, all listed in data/tiles.js, see tests/tiles.html):
  - Floors: asphalt (cracks, manholes, drains, puddles with neon reflections, litter), pavement along building walls, old-town cobbles in courtyards, checkered shop floors; warehouse concrete (stains, steel plates, grates, hazard and lane markings), office floors.
  - Walls: brick, peeling plaster, lit shopfronts with awnings, doors with lamps, graffiti, AC units; warehouse corrugated metal, roller shutters, panels. Back buildings are drawn 2–3 storeys tall with lit windows, only where nothing walkable is behind them.
  - Cover: cars, dumpsters, concrete barriers, wooden and metal crates, barrels, planters, vending machines, market stalls, shop counters and racks; warehouse shelving, pallets, container truck, desks, filing cabinets, server racks, pillars.
- Big move ranges are shown as a light tint with an outline, so the street art stays visible.

## Testing done for feedback round 12
- Map generator, 240 maps: 0 problems. Bot simulation incl. missions: 0 problems; bots now extract in about 14 turns (was 30+).
- Phone-sized browser: 20 moves out of combat, 5 after being spotted, medkit heals and is limited to one per turn, enemy feed lines, both map types with the new art. No console errors.

## Testing done for milestone 2
- Map generator (`tests/mapgen.html`), 240 maps: 0 problems. Back streets 1111–1523 walkable squares, warehouse about 1400; exit 67–261 steps from the start; ~10 ms per map.
- Bot simulation incl. 18 missions per map type: 0 problems (never more than 10 aware enemies, no loot inside walls, wins only on the exit). Bots extracted 10/18 (streets) and 11/18 (warehouse).
- Phone-sized browser: both missions load, fog and exit arrow show, loot pickup (bag 0 → 3), alarm chip and a wave arriving, EXTRACTED screen with the loot list, FLATLINED screen. No console errors.

## Milestone 3, step 2: skeletons, crafting and upgrades (2026-12-03)
Owner decisions: no shop for now (a black market comes later); everything is built from mission loot.
- **Skeletons:** you start with the **Common Skeleton** (40 HP) and its basic kit: Punch, Pistol (loud, 5 squares), Simple Hack (through walls, stuns) and Armor, on 3 energy. The tutorial now uses it.
- At the bench you build **specialist skeletons**: Chrome (50 HP, wears melee arms, skill Plating), Ballistic (42 HP, guns, Reflex Step), Netrunner (38 HP, hacking, Ghost Signal). In a fight you get the weapon's 4 skills plus the skeleton's skill.
- **Build paths** (fixed order, you pick the direction): Chrome → Arm Blades → Servo Fists; Ballistic → Shotgun → Machine Gun → Sniper; Netrunner → Hacking Chip.
- **Blueprints** are a general currency from loot. Building a skeleton costs 3 blueprints, a weapon 2, plus 300 eddies, 50 scrap, 12 circuits, 2 rare chips (about 3–4 normal missions).
- **Upgrades:** levels 1–5 for every skeleton and weapon. Weapons +10% damage per level and +1 resource at levels 3 and 5 (RAM +2); skeletons +10% HP per level. Costs grow (~1, 2, 3, 5 missions); levels 3+ need blueprints. Never lost.
- **Medkits:** made at the bench (10 scrap + 1 circuit), rare loot drop (5% from epic/legendary enemies and stashes). Stock at the safehouse (start with 2), you pack up to 3 per job; unused ones come home, all packed ones are lost on a knock-out.
- **Loot:** more scrap per item; enemies drop their own flavour items half the time (Chrome knuckles, Smart-eye optics, Gun parts, Reactor core…).
- **Bench** has tabs: BUILD, UPGRADE, MEDKITS, REPAIR. **Locker** lists skeletons and weapons (a weapon needs its skeleton).
- Old saves (v4) move to v5: they get the Common Skeleton and keep what they owned.

## Testing done for step 2
- Bot simulation: problems 0 (common kit wins 54/60). Map generator: problems 0.
- Loot roll over 400 maps (full clear): about 290 eddies, 33 scrap, 7.5 circuits, 0.8 chips, 2 blueprints, 0.45 medkits per mission (before the medkit drop was lowered to 5%).
- Profile rules: v4 migration, build order, wearing, upgrades to L5, medkit craft/bank/knock-out.
- Browser at 412×915 and 320×568: bench tabs, building the Chrome Skeleton, locker, a job with 5 skill cards, extraction banking (blueprints, medkits) and the knock-out screen; the tutorial on the common kit. No horizontal scroll.

## Milestone 3, step 3: XP, talents and implants (2026-12-03)
- **XP:** basic enemy 5, epic 15, legendary 40 (reinforcements give none), +20 for getting out. Kept even when knocked out. Level 2 at 100 XP, each next level needs 20% more (owner changed from 50%); cap 20. The hub shows your level and XP; the end screen shows +XP and LEVEL UP.
- **Talents:** 1 point per level, spent at the **bed** (TALENTS). Three trees (Chrome, Ballistic, Netrunner), 5 talents each in 3 tiers (tier 2 opens after 2 points in that tree, tier 3 after 5). A tree only works while you wear its skeleton. **Reset is free** at the bed for now.
- **Implants:** built at the bench (IMPLANTS tab: 1 blueprint, 150 eddies, 25 scrap, 6 circuits), installed in the locker (IMPLANTS button). **2 slots, +1 per skeleton upgrade level.** Installing is free; taking one out costs 20 scrap. Any implant fits any skeleton (hybrids).
- First implants: Subdermal Armor (3 block each turn), Pain Editor (+10% HP), Kinetic Servos (+1 energy), Smart Link (+15% gun damage), Neural Buffer (+3 RAM and +1 RAM per turn, owner asked for more RAM), Reflex Booster (+1 move in combat).
- Save v6 (old saves keep everything, start at level 1).

## Testing done for step 3
- Bot simulation problems 0 (one crash found and fixed during testing: misplaced config block). Rules: level curve, tier locks, talent points, implant slots growing with skeleton level, removal fee, slots trimmed on a skeleton switch, free reset. A Netrunner loadout with talents + implants gives 13 RAM, +5 RAM a turn, 6 moves, 3 block at turn start, as expected.
- Browser 412×915 and 320×568: bench IMPLANTS tab, locker implants screen, a job with Subdermal Armor (3 block on turn 1), +115 XP and level up on extract, talents screen with tier locks. No horizontal scroll.

## Game structure: title, save slots, dev tab (2026-12-04)
Owner: start structuring it as a game.
- Opening the game shows a **title screen** with an animated rainy skyline and a **START** button (placeholder animation; the art director will improve it).
- START → **NEW GAME** (pick 1 of 3 save slots; a used slot asks before overwriting) → the tutorial → the safehouse. **LOAD GAME** → pick a used slot → the safehouse (or the tutorial if it wasn't finished). Slots can be deleted (asks first).
- The old mission/gear picker is now a small **DEV** button in the corner of the title screen: free play with any job and gear, never saved to a slot.
- In a safehouse job the pause menu has **ABANDON JOB** (the bag and packed medkits are lost, gear is fine, XP is kept). In the tutorial: RESTART TUTORIAL / QUIT TO TITLE.
- Save v7: settings shared, each slot keeps its own record, progress and profile. The old single save becomes slot 1.

## Milestone 4, step 1: tower missions (2026-12-04)
Owner: missions work like Darkest Dungeon.
- The **city map** shows all five towers. They open by player level (Bastion 1, Stacks 3, TV Tower 5, Pine Lab 7, Spire 9). Gediminas Hill stays sealed until all five bosses fall. A beaten tower shows as fallen (dark).
- Tap a tower → **MISSION BOARD** with 3 freshly generated missions. Each card shows size, floors, danger and the completion reward.
  - Small: small maps, 2–4 floors. Medium: 5–8 floors (shown only after you finish a small one there). Large: 9–10 floors (only after a medium).
  - The board rerolls after every mission you play (finished, retreated, died or abandoned).
  - After **10 finished missions in that tower** the **boss mission** (12–15 floors) appears and stays until beaten. The Bastion's boss content is next, so its card says COMING SOON for now.
- **Climbing:** every floor is a new random map that gets a bit harder (more epic/legendary enemies the higher you go, and each tower starts harder than the last). HP carries over with a **25% heal** on each new floor, and medkits carry.
- Between floors: **GO UP** or **RETREAT** (keep the loot and XP, no completion reward, doesn't count toward the boss). Go down and the bag is lost, gear is damaged. Finishing the top floor banks the loot plus the completion reward (bigger for medium/large).
- The Užupis street jobs stay as quick one-floor jobs.
- Code: data/towers.js (towers, sizes, rewards, difficulty), src/core/towers.js (board, progress, per-floor mission), screens in src/main.js (showCityMap, showBoard, showFloorCleared, endRun).

## Testing done for M4 step 1
- Sim: problems 0. Map sizes checked on 400 maps: small 181–286 walkable, medium 287–428, large 449–625, no failures.
- Browser 412×915: map states (Bastion open, Stacks locked at level 1, hill sealed), board (3 small missions, then medium appears after one small win), a 3-floor climb (heal 20→30, bag and medkits carried, reward + counter saved), death on floor 2 (bag and medkits lost, gear damaged, counter unchanged, board rerolled), retreat (loot banked, no reward), abandon (board rerolled). 320×568: no overflow, buttons ≥44 px.

## Milestone 4, step 2: the Bastion boss (2026-12-04)
- **Wolfguard** now guard every Bastion floor (enemies roll by faction; Užupis keeps the street gangs). Rifleman (basic, cover), Security Drone (basic, flying machine, max 2), Riot Shield Trooper (epic, 12 armour). The turret and the Juggernaut appear in both.
- **Armour** (new rule): gold number over a unit's head. It soaks damage before HP and does not come back each turn. Hacks hit armour twice as hard, and a stun cracks it instead of stunning while plating is left. That's the Bastion's lesson: break armour, use cover, read intents.
- **Boss mission** (after 10 finished Bastion missions, 12–15 floors):
  - Halfway up: **Drill Sergeant Rauda** holds the lift (70 HP, 20 armour, calls a guard, buffs, takes cover). Beat her to go on.
  - Top floor: **Warden Kovas** (140 HP, 36 armour, riot gun range 3). At half HP: LOCKDOWN, re-plates to 24, calls a shield trooper and a rifleman, moves faster and switches to telegraphed slams and shockwave cones.
  - On boss floors the boss stands on the lift and the floor ends the moment it falls. Its loot goes straight into the bag.
- Story: intercepted Wolfguard lines and Lizdeika's tips when each boss floor starts, Kovas' lockdown line, and story beat 4 ("Pilaitė falls") before the victory screen. All text is in data/story.js.
- Trophy: **Kovas' Bulwark** implant (start each turn with 4 block, take 10% less damage), given the first time the Bastion falls. It can't be built at the bench. The Bastion then shows as fallen on the map; its missions stay open for loot.
- Code: data/enemies.js (faction, armor, phase2, tier 'boss'), src/core/bosses.js (phase change), boss floors in src/core/towers.js, data/story.js.

## Testing done for M4 step 2
- Sim: problems 0. Rules: all 13 floors of a boss mission generate; only Wolfguard/shared kinds roll; Rauda on the mid floor and Kovas on the top floor stand on the lift; armour soaks shots and hacks double; Simple Hack on Kovas took 36 → 12 armour; phase 2 at half HP (24 armour, 2 guards, slams); boss death wins the floor with its loot in the bag.
- Browser 412×915: boss card on the board, intro calls (Kovas then Lizdeika), armour badges on the map, victory → Kovas and Lizdeika lines → MISSION COMPLETE with the trophy, Bastion fallen on the map. 320×568: Rauda call fits, floor 6 cleared → floor 7.
- Bug found and fixed: a leftover end-of-turn timer could end a tower run as a death after the floor had changed; it's ignored now.

## Milestone 4, step 3: the Stacks (2026-12-04)

Owner approved all five items "as recommended".

- **The Ferrets** (faction 'ferrets', data/enemies.js), plus the Chrome Bruiser and the Juggernaut:
  - Ferret Runner (basic): fast knife, move 6.
  - Ferret Scattergun (basic): 8 point-blank, -2 per square further (`attack.falloff`).
  - Ferret Lurker (epic): never patrols (`lurk`); its first hit does +50% (`ambush`).
- **Mid-boss Kiaunė, the Marten:** knife, calls backup; 'vanish' moves her out of your sight (or behind you) within 14 squares and re-arms her ambush.
- **Boss Šeškas, the Ferret:** chrome-arm melee; 'vent' dives and bursts out next to where you stood, hitting a 3x3 shown a turn ahead (a slam with `emerge`). At half HP: FRENZY, 2 runners, hits twice per attack, takes +25% damage.
- **Corridor maps:** mapgen recipe 'stacks' (corridors, 1-wide doors into flats, someone in most flats).
- **Story:** intros, the frenzy line and STORY.md beat 5 (data/story.js), on a "FERRET BAND" intercept.
- **Trophy:** Ferret Reflexes (+1 move, +15% sneak-attack damage).
- **Art:** batch K is live (merged fd0b32f): Ferret sprites, Kiaunė, Šeškas plus his FRENZY sheet, both portraits and the vanish icon. The Bruiser and the Juggernaut keep their street art.

**Testing:**
- The sim now plays tower floors 1, 7 and 13 for the Bastion and the Stacks; problems 0.
- Bots with level-1 gear won 12/12 on Stacks floor 1, 10/12 against Kiaunė and 5/12 against Šeškas (Kovas: 8/12). Balance is a guess; the player should be level 3+ by then.
- Checked by script: vanish, ambush (+50%), vent strike, frenzy x2 and the phase-2 call.
- In the game at 412x915: the intro calls (red FERRET BAND panel), the vent squares, the vent strike landing next to you, FRENZY and the info text, and a Stacks corridor floor.

## Known issues / limits
- Boss balance is a guess: judge by feel.
- A tower run is not saved mid-run: closing the app during a climb loses the run (no penalty, no loot).
- The hero art is generated by code from a simple 3D skeleton (tools/make_hero.py), not hand-drawn. An artist can replace the sheets later using the layout in data/sprites.js.
- Character art is still generated placeholder art (better than before, not final). It faces right and is mirrored when facing left.
- Guns may still feel plain. Ideas for later: overwatch (leftover ammo shoots enemies that move into view), bonus from cover, headshots on unaware targets.
- Sniper is the strongest style and Shotgun/Blades the riskiest. Judge by feel.
- Skills don't have their own art yet (placeholder icons).
- In the close-up view a square is about 57 px wide on a phone. In the whole-map view squares are small; zoom in to tap precisely. Moves and attacks always need CONFIRM, so a mis-tap never acts by itself.
- Tall buildings can hide a square behind them. Tapping there still picks the hidden square, and buildings go see-through when someone stands behind them.
- Tapping an enemy's body selects that enemy, even if it overlaps the square behind it.
- Balance is still a guess; judge by feel.
- Bots don't use medkits yet (tests only).
- No sound yet (milestone 7).

## Decisions made
- The game rules (`src/core`) never draw anything. They return events that the renderer animates, so the rules can move to Godot or an app later.
- Skill text is generated from the gear data, so text and numbers can't disagree.
- Cards are gone (feedback round 3). Skills come from gear, each gear type with its own resource: energy (full refill), ammo (fresh magazine), RAM (8, +3 per turn).
- Enemy tier odds 70/25/5 are in `data/config.js`. Loot rarity will use the same odds.
- Legendaries are immune to stun, freeze and knockback, and their attacks are always wound up a turn ahead (never instant).
- Guns get +30% damage if you haven't moved yet this turn (steady aim).
- Movement is 4 squares, straight steps only (feedback round 1). Range is counted the same way.
- Enemies are mostly humans with cyberware; at most one machine per fight.
- Block resets at the start of its owner's turn (like Slay the Spire).
- Burn deals 3 damage per turn for N turns. Poison deals N, then N−1, and so on. Both ignore block.
- An enemy alerted during your turn acts normally on its next turn (no grace turn, feedback round 2). The old grace turn can be switched back on in `data/config.js` (`alertGraceTurn`).
- Being hit by an attack skill alerts the victim. Hacks don't, but a damaged victim and unaware allies within 3 squares go to investigate where the hack came from (round 5).
- The hero's look comes from the equipped gear (`player_<gear>` sprite), so later inventory changes will show on the character.
- Melee hits hardest per turn, as payment for standing next to enemies.
- Missions (M2, round 12): 500–1000 walkable squares while testing, random each time; waves only for special events (tower assaults); 20 moves out of combat / 5 in combat; 2 medkits per mission; all unbanked loot lost on death, gear damaged not lost; extraction only at the far end; unexplored = grey outline.

## Testing done for feedback round 9 (enemies redrawn)
- Every enemy redrawn in the hero's style (tools/make_enemies.py): Street Punk (spiked pipe, overhead smash), Ganger (hood, pistol), Street Medic (lab coat, injector), Chrome Bruiser (chrome gauntlets, two-fist smash with shockwave), Gang Enforcer (riot armour, shouldered rifle, 3-round burst), Sentry Turret (scanning, recoil, smoking death), Juggernaut (bigger 96px mech, reactor core, ground pound). Same animations as the hero: idle, walk, attack, hit, death, 4 directions.
- Enemies wind up before their shot / blow / heal / slam lands, the same as the hero.
- Bot simulation: 0 rule problems (rules unchanged). In game on a phone-sized screen: enemies walk, Ganger / Medic / Punk / Enforcer attacks and the Juggernaut slam all play their animation, hero hit and death play, no console errors. Viewer shows all enemies.

## Feedback round 10 (enemy fixes)
- Punk: pipe now held low in front and resting over the shoulder (the arm looked dislocated). Free arm hangs relaxed.
- Medic: one closed knee-length coat drawn over the legs (the open flaps let the legs show through).
- Hunched backs fixed for every broad enemy: thinner, lower shoulder line, upright posture, smaller shoulder pads.
- Bruiser reworked as a human brawler: shaved head, chrome jaw, red goggles, bare arms into chrome gauntlets, big chest.
- Turret reworked: braced four-leg emplacement, armoured housing with a front shield, twin barrels, red sensor eye with a targeting line, ammo drum.
- Juggernaut reworked: towering upright full-conversion cyborg, chrome skull face with red optics, armoured chest around a red-hot reactor, flat pauldrons, cooling fins on the back. (Owner asked for an "Adam Smasher" feel; kept as an original design per the no-trademarks rule.)
- Slam fists pulled in so the ground punch stays inside the frame.

## Round 11
- Medic: injector gun now drawn over the coat (it was hidden inside it).
- Story: owner's STORY.md saved in the project and linked from CLAUDE.md. The prototype fight now takes place in an Užupis back street (Užupis holds the tutorial missions in the story) instead of Žirmūnai.

## Studio setup and visual pass (2026-12-03)
- **The project now runs as a small studio.**
  - This chat ("Neon Vilnius main chat") is the project manager and the only one that publishes.
  - "Neon Vilnius Visuals" is the art director, working in its own copy (branch `visuals`).
  - Briefs are in `team/`.
- **The art director's audit** is in `team/ART_NOTES.md`.
  - The owner approved all recommendations: camera fix, stacked labels, warehouse truck, compact
    HUD for short screens, hero readability, the colour system (fixed meaning colours plus one
    mood theme per district or tower, with a check page for approval first), and a light title
    screen.
- **Target devices:** Galaxy S24 Ultra (owner) and iPhone 16–18 Pro Max, plus small phones and
  desktop.
- **Published:** art batches A and B (camera, labels, truck, compact HUD, safe areas, hero readability). **Fixed:** during the enemy turn, the info line and the turn chip showed
  different turn numbers.

- **District colour themes approved** (owner, 2026-12-03, round 2): all eight areas, as shown on tests/themes.html.

## Walking fixes (owner, 2026-12-03)
- Loot no longer vanishes when you tap to walk to it: it stays on screen until you arrive and pick it up.
- You can only walk through squares you have already seen (no blind marches into the fog).
- You walk one square at a time: tap the map while walking to stop. You also stop by yourself when a new enemy comes into view ("ENEMY IN SIGHT").
- Sim: problems 0. Missions take ~18 turns instead of ~14 because bots stop more often.

## Free exploration (owner, 2026-12-03)
- Outside combat there are no turns and no move limit: walk anywhere you've seen (move chip shows FREE, no turn number, no turn banners). Each time you stop walking or use a skill, the enemies quietly take one step (patrols move, cones turn).
- Once anyone is aware of you it's turns again, 5 squares each, and the turn count starts at 1 for that fight.
- Still stop on a tap, when spotted, or when a new enemy comes into view.
- The HP bar at the bottom now drops when each hit lands, not the moment the enemy turn starts.
- Art batch D (detailed skill icons, card-style skills, HUD chips, segmented HP bar, framed overlays and end screens) merged and published. Loot bags/stashes detail queued with the art director (owner request).

## Milestone 3, step 1: the tutorial (2026-12-03)
- New first mission **"First job: Užupis"**, a handcrafted map (data/maps.js `tutorial`), with:
  - a start street and a loot case down the side street;
  - an alley guard with his back to you (the sneak attack lesson);
  - a yard with a patrol and a lookout behind crates (the combat lesson);
  - the exit at the top.
- Lizdeika, the fixer, talks you through it in short pop-ups (data/tutorial.js): walking, loot, vision cones and +50% sneak attacks with Lunge, combat turns and red lines, cover, medkits, the exit.
- You always get quiet Arm Blades in the tutorial.
- Finishing it is saved (save version 3, `progress.tutorialDone`). The end screen says the hub opens next.
- Until it's done, the title screen shows "Start here" at the top. The other missions stay available as "Free play (testing)". Replay it from DEV TOOLS.
- Tested: a full scripted run (stash, sneak kill, yard fight, extraction, save flag), sim problems 0, no console errors.
- Next step: the hub base.

## Milestone 3, step 2: hub base (2026-12-03)
- After the tutorial, the title shows ENTER THE SAFEHOUSE. The safehouse shows money and materials and four stations:
  - map table: city map, then a district, then its jobs;
  - locker: equip owned gear;
  - bench: repair damaged gear;
  - bed: back to the title.
- Jobs started from the hub:
  - Extract: your loot is banked as eddies and materials.
  - Knocked out: the bag is lost and the gear you wore comes back damaged (75% strength) until repaired at the bench (60 eddies + 5 scrap).
- You own only the Arm Blades after the tutorial. Free play on the title stays for testing and never touches the safehouse.
- Save version 4 (profile). Lizdeika's tutorial lines are now a "secure call" panel with his portrait (art director).
- Tested: extract and bank, knock-out and damage, bench repair (gear back to full strength), old save upgraded, sim problems 0, no console errors.

## Next
- Owner feedback on round 12 (map art, movement, medkits).
- Planned structure (owner, round 12): the first mission is a tutorial map; finishing it unlocks the hub/safehouse; from the hub you see the whole city map and choose where to go. This shapes milestone 3/4.
- RAM regen: revisit with the hacking talent tree (owner, round 5).
- Milestone 3: hub with inventory and equipment, which replaces the style picker.

## Open questions (from the brief, ask when relevant)
- Implant slot count (M3). Tower floors fixed or random (M4). BIG BAD (M5). Final title.
