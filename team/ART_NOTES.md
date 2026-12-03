# Art notes (Art Director, chat "Neon Vilnius Visuals")

## Visual audit, 2026-12-03

Build audited: `main` @ def7e23 (round 12 art). Run locally on port 8137.
Checked: title, mission (Užupis back streets, Vilnelė warehouse), combat, skill select, enemy turn,
pause menu, how-to-play, FLATLINED screen, `tests/tiles.html`, `viewer.html`.
Sizes: 320×568, 375×812, 412×915, desktop 1280×800. No console errors. No game files changed.
Before screenshots are in `team/art_audit/` (file names start with the rank number).

### Ranked: weakest-looking parts (worst first)

| # | Problem | Fix | Size |
| --- | --- | --- | --- |
| 1 | **Small phones (320×568):** the board gets ~230 px of 568 (40%). The hero sits on the board's bottom edge, the stat chips wrap to 2 rows, the info text is cut off, and the zoom buttons cover a fifth of the board's width. (`01_small_phone_320.jpg`) | A compact HUD for short screens (height < ~680): HP and chips on one row with icons, skill cards ~84 px (name, cost, icon; full text in the info line on tap), info line 2 rows, zoom buttons smaller and see-through. Use `dvh` and safe-area insets everywhere. | M |
| 2 | **Camera framing:** missions start with the hero on the map edge and half the screen black. After a move the camera doesn't re-centre (hero ends up at the top edge, under the zoom buttons). "Fit" shows a tiny map in a black screen. (`02*`) | Soft follow: keep the hero inside the middle ~60% after each move and at turn start. Clamp the camera so empty void is at most ~15% of the view. Fit = map bounds plus padding. Pick the starting zoom from screen size. | S–M |
| 3 | **Hero hard to read:** a grey-blue hero on a grey-blue floor. Enemies have tier rings, the hero has none. When next to an enemy their figures, bars and plates overlap and the hero disappears. (`03*`) | A cyan ground ring and a soft cyan rim light on the hero. Lighter chrome highlights. Gear accent colour on the body (pink arms, orange gun, purple chip). Draw plates with a small offset when units are adjacent. | M |
| 4 | **Floating text collides:** "REINFORCEMENT" prints over "CALLING BACKUP". Damage and intent plates sit on top of other units' bodies. (`04_label_overlap.jpg`) | A label queue: stack floating texts vertically with spacing and stagger their timing; anchor plates above heads and nudge them apart. | S |
| 5 | **Street floor is noisy:** the speckle texture reads as TV static or gravel when zoomed in and fights with the move highlights. Magenta patches look like noise, not reflections. (`05_floor_noise.png`) | Calmer asphalt: about 60% less per-pixel noise, large-scale variation, real wet reflections (smeared vertical colour under each neon sign), puddles with a highlight edge. | M |
| 6 | **White truck (warehouse):** a flat, unlit, near-white 6-tile box. The brightest thing on the map, and it hides the EXIT label. (`06_white_truck.png`) | Redraw: dark cab and container, panel lines, grime, small tail and cab lights, value kept below the neon. | S |
| 7 | **Warehouse feels empty:** near-black floor, grey walls, few light sources. | Overhead sodium and fluorescent light pools, hazard stripes, shelving and pallet variety, steam vents, the river edge with water reflections. | M |
| 8 | **Title screen:** a wall of text in a box, with no key art or hierarchy. Mission and style are plain list buttons. Wide letter-spacing makes the descriptions hard to read. The logo wraps at 320 px. (`08*`) | A generated rainy skyline backdrop, a logo lockup that scales, big primary buttons. Missions and gear as cards with icons. Test buttons folded under "DEV". Keep it light: the M3 hub and city map replace most of this screen. | M |
| 9 | **Skill cards:** a 24 px icon on a mostly empty card, 10 px text, colour only on the border, and all four cards look alike. (`09_cards_combat_375.jpg`) | Slay the Spire-style cards: a 32–40 px icon on a tinted art panel, a cost gem in the corner, a type banner (Attack/Defence/Hack/Move), LOUD/quiet as an icon, and text no smaller than 11 px. | S–M |
| 10 | **Overlays (pause, help, end) are generic:** the same cyan box everywhere, and FLATLINED/EXTRACTED have no drama. (`10_end_screen.jpg`) | Panels with a header bar, corner brackets and faint scanlines. End screens get a big state word, a short glitch or fade, and a loot list with item icons and rarity frames. | S–M |
| 11 | **Desktop:** a 520 px column in a black void. (`11_desktop.jpg`) | A skyline and rain backdrop behind the column now. Later, a side panel for the feed or log above ~900 px. | S |
| 12 | **Map edges:** the map ends in black void with thin floor slabs, so the city doesn't continue past the playable area. | Draw dark backdrop buildings (lit windows, no gameplay) outside the map bounds, and fade the ground plane into the dark. Makes it feel like a city. | M |
| 13 | **HUD chips and HP bar:** many same-sized outline chips and a plain red bar. | Icons in the chips, a segmented HP bar with a block overlay, and the COMBAT state shown as a clear red strip. | S |
| 14 | **Hero sprite (viewer):** grey on grey, a flat value range, and only the blades read as gear. (`14_hero_viewer.jpg`) | In `make_hero.py`: wider light-to-dark range, emissive cyan and pink accents, gear-coloured parts. Pairs with #3. | M–L |

Not art (for the PM): during the enemy turn the info line still says "Turn 6" while the chip says T7.

**Recommended first batch:** #2, #4 and #6 (all S, quick wins), then #1 and #3 (the biggest readability gains).

### Base palette proposal

**Rule:** colours that carry meaning never change between districts. Districts change only the
ambient colours: sky and fog tint, floor base, wall base, two neon accents and the light-pool colour.

| Token | Hex | Meaning (fixed everywhere) |
| --- | --- | --- |
| `void` | `#05060c` | outside the map, page background |
| `night` | `#0a0f1e` | panels |
| `night-2` | `#121a33` | raised panels, buttons |
| `steel` | `#2a3557` | edges, outlines |
| `fog` | `#5c6b8f` | dim text, unseen areas |
| `text` | `#d4e4ff` | body text |
| `cyan` | `#29f0ff` | **you**: hero ring, move squares, info |
| `pink` | `#ff2bd6` | primary action buttons, melee gear |
| `purple` | `#9b5cff` | hacking gear, epic tier |
| `orange` | `#ff9a2b` | gun gear |
| `red` | `#ff3355` | **threat**: damage, threat lines, danger squares |
| `yellow` | `#ffe14d` | **vision**: cones, patrol dots, unaware |
| `green` | `#4dff88` | **exit and heal** |
| `gold` | `#ffb02b` | **loot**, legendary tier |

Danger overlays get a thin white inner edge, so they still stand out in red-themed districts
(TV Tower, Gediminas Hill).

### District / tower schemes (proposal for the owner to approve)

| Place | Mood | Floor / wall base | Neon A | Neon B | Light pools |
| --- | --- | --- | --- | --- | --- |
| Užupis (hub, tutorial) | home turf, warm, worn | `#120d16` / `#3a2630` brick | sodium `#ff9a3c` | pink `#ff4fa3` | warm `#ffb060` |
| Pilaitė, The Bastion | cold corporate security | `#0b1220` / `#2c3a4f` | ice `#9fd8ff` | white `#e8f4ff` | floodlight `#cfe8ff` |
| Šeškinė, The Stacks | toxic vertical slum | `#0f120b` / `#3b2c1f` rust | toxic `#9dff3a` | rust `#d0562a` | sickly `#c8ff6a` |
| Karoliniškės, The TV Tower | solemn, signal and static | `#120a16` / `#2a1f33` | crimson `#d0204a` (beacons only) | static violet `#a070ff` | dim `#c86a7a` |
| Antakalnis, The Pine Lab | sterile bio-lab in the forest | `#06110f` / `#1d3330` | bio-teal `#3dffd0` | pine `#2f6b3a` | clinical `#7affc8` |
| Šnipiškės, The Spire | wealth, black glass | `#050507` / `#15151c` glass | muted gold `#c9a24a` | champagne `#fff1c9` | `#ffd27a` |
| Gediminas Hill | iron, ember, final | `#070505` / `#1e1a1a` iron, old brick `#7a2e22` | deep red `#b0182c` | ember `#ff5a1f` | low `#ff3a2a` |

Notes:
- **TV Tower:** keep it restrained and low-saturation, with no gaudy effects. The mood is
  remembrance and a fight over what the city hears.
- **Spire:** its gold is muted so it never looks like loot. Loot always pulses and has a rim.
- **Data-driven:** a new `data/themes.js` (an art list, so the art director owns it) with one entry
  per district or tower: the tokens above plus rain colour and fog tint. A mission or tower names
  its theme, the renderer tints light pools, fog and neon from it, and the tile generator can bake
  per-theme wall and floor variants. A new area = one new entry.

## Done so far (branch `visuals`)

| Item | Commit | Notes |
| --- | --- | --- |
| #2 camera, #4 labels, #6 truck | 9159a3e | Camera clamps to real map squares, best-framing search; labels stack; truck is one dark 3×2 vehicle. |
| #1 compact HUD, #3 hero readability | 58eb62b | CSS `max-height: 700px` layout; safe areas; hero ring, outline, x-ray; gear accents; plates nudged apart. |
| Palette and themes | 13451f0 | `data/themes.js`; Užupis and riverside in use; tower schemes are proposals, compare on `tests/themes.html`. |
| #8 light title | 474cbf4 | `src/ui/skyline.js`, logo lockup, DEV TOOLS fold. |
| Batch C: #12 backdrop, #5 floors, #7 warehouse | (this commit) | Dark city blocks and a fading ground past the map edge; calm floors (smooth mottling, wet sheen, bigger cobbles); vertical neon reflections and puddle sheen (also fixed a bug that stopped sign reflections drawing at all); overhead light grid indoors in warehouses; pallets under a dark tarp. |

| Themes round 2 (owner: "make each district POP") | (this commit) | Hue wash on every floor/wall pixel, full neon recolour, brighter signs, light pools and rain. Guards: Stacks acid yellow-green, Pine Lab aqua, Spire pale brass; white inner edge on exit, danger and threat-target markers. |

| Batch D: skill icons, #9 cards, #13 HUD, #10 overlays | (this commit) | 24 detailed skill icons + 4 loot material icons (`tools/make_skill_icons.py`, check page `tests/icons.html`); reusable `nv-card`, `nv-chip`, `nv-hpbar`, `nv-panel`, `nv-slot`, `nv-tag`, `nv-stats` (see the end of `css/style.css`). |

| Batch E: #14 hero, #11 desktop, sighted ping | (this commit) | Hero ramps pushed (darker darks, brighter lights), glowing hem trim in the gear colour; desktop shows a 400×250 rainy skyline behind the column; yellow rings close in on enemies that come into sight mid-walk. All eight district themes marked approved. |

| Loot on the map (owner request) | (this commit) | Pixel-art tech case (stash), duffel bag (drop) and heap (3+ items) in basic/epic/legendary colours, drawn untinted; glow pool plus a rising mote on epic and legendary. On `tests/tiles.html` as `loot_*`. |

All 14 audit items are done.

### Reusable UI kit (for M3 hub, inventory, city map)

All in the "Reusable components" section at the end of `css/style.css`. Set `--c` to the colour
(gear: `.dir-arms/.dir-gun/.dir-head`; rarity: `RARITY_COLOR`; district: the theme's sign colour).
- `nv-card`: banner + cost gem + art panel + name/desc/meta. Use for skills, items, implants, missions.
- `nv-chip`: status chip with a pixel icon (`<img class="ci">`) and a coloured left edge.
- `nv-hpbar`: segmented bar; set `--seg`; children `.fill` and `.fill-block`.
- `nv-panel`: framed panel with header bar, corner brackets and scanlines; tones `tone-won/lost/cleared`.
  `hud.showOverlay(html, actions, tone)` applies it to every overlay.
- `nv-slot` / `nv-item`: rarity-framed icon slot and item row (inventory grid = a grid of `.nv-slot`).
- `nv-tag`, `nv-stats`, `nv-state` (big end-screen word with a short glitch).
- Icons: `skillIcon(gearId, def)` from `data/skill_icons.js`; material icons `mat_<kind>`.

Testing note: a hidden browser pane pauses animation frames and resize events. In tests, drive
`renderer.frame()` from a timer and call `renderer.resize()` after changing the viewport.

## Hub art (M3, done 2026-12-03)

Owner picks: hub = concept C (isometric cutaway); city map = concept A (neon schematic) over B's rooftops.

**src/ui/hubScene.js** — `drawHub(canvas, { hot, t })`, `HUB_STATIONS` (+ `hubStationRect`, `hubHit`, `hubSceneBox`).
- 150×200 art px, crisp, "contain" in the canvas. Station x/y/w/h are fractions of the scene box = the canvas when the wrap is 3:4.
- Layout: double-height garage (roller door left wall, locker, bench + skeleton under a cyan lamp, stair on the right) with the flat on a back mezzanine (map table + hologram, Lizdeika's screen on the left wall, bed under the lit back window, railing). A full upper slab hid the garage, so the flat is a mezzanine.
- `t` adds rain and a flickering garage bulb; main.js currently draws once with no `t` (static is fine).
- CSS: `.hub-scene-wrap` is now `width: min(100%, 56vh*3/4)` + `aspect-ratio: 3/4` (the old `max-height` broke the 3:4 shape, so buttons would drift off their objects).

**src/ui/cityMap.js** — `drawCityMap(canvas, data, t)`, `cityMapHit(canvas, data, px, py)`, `CITY_MAP_DEFAULTS`.
- Text/ring scale `u = min(w, h)/320`; labels never below 11/9 CSS px. Hill sub-label is "N towers left" / "OPEN".
- Hill = district with id or theme `'hill'`.

**Check page:** tests/hub_scene.html (same markup as the game, hot toggles, district state cycling, tap readouts).
Verified 412×915, 440×956, 320×568 (smallest station 44×62 CSS px at 320), in-game hub → map → district tap, sim.html problems: 0.

## Batch F (M3 step 2, 2026-12-03): skeletons, crafting, icons

- **Hero sheets** (tools/make_hero.py): new `player_common`, a cheap unregistered frame in a short hoodie with bare-bone forearms and shins and a one-handed pistol shot. Skeleton cues: chrome (fists/blades) = chrome pauldrons + chrome knees; ballistic (guns) = orange smart-optic monocle + back stabiliser struts; netrunner (hacking) unchanged (purple coat, antenna). `SKEL` map in the tool.
- **Icons** (tools/make_skill_icons.py, 24x24):
  - common kit: Punch, Pistol, Simple Hack, Armor, in the kit cyan (#2be4ff);
  - skeleton skills, keyed by skeleton id: chrome/Plating, ballistic/Reflex Step, netrunner/Ghost Signal, in aquamarine (#7fffd4);
  - `mat_blueprints`, `mat_medkits`;
  - `item_<id>` for the 4 skeletons and 6 weapons.
- **UI** (main.js markup only + CSS): wallet 3×2 with material icons; prices carry material icons (red = can't afford, no wrapping inside a price); bench path/upgrade panels are tinted by direction (`.bench-path.dir-*`) and show item art; locker buttons have item art (`.item-row`/`.item-art`); bench tabs min-height 46.
- Check page: tests/icons.html now also shows skeleton skills, materials and items.
- **Add-on (XP, talents, implants):**
  - Icons: `imp_<id>` (6 implants; teal housing, tinted by the resource they boost) and `tal_<id>` (15 talents; hex badges in the tree colour).
  - XP line: LV chip + gold progress bar + "xp / next XP"; talent points as a gold ◆ line.
  - Talents: icon + diamond rank pips; maxed glow; locked tiers are dashed, greyed and show "🔒 N points in this tree".
  - Implants: slot strip (installed icons, dashed empty slots); panels tinted by resource (`.bench-path.dir-impl` teal otherwise); installed = inner glow.
  - `.bench-tabs` is flex-wrap now: 5 tabs on one row at 412/440, an even 3+2 at 320 (the grid auto-fit gave 4+1).
  - Hub station labels are split "NAME / sub" (they overlapped at 320).

## Batch G (2026-12-03)

- **City map** (`src/ui/cityMap.js`): layer 1 is now a 3D-ish night city. It has a 3-layer far skyline, extruded towers per district with roofs, faces and lit windows, neon strips, antennas and billboards, glowing avenues, and a river with reflections. Fog sits on top. Per frame it adds traffic dots and a bobbing holo marker over each district. The schematic layer, the labels, `cityMapHit` and `CITY_MAP_DEFAULTS` are unchanged.
- **Safehouse** (`src/ui/hubScene.js`): a tall brick-and-corrugated warehouse loft.
  - It has a crane rail with a hoist, steel posts and an I-beam.
  - The bed sits on the loft with a railing and string lights. The bench is under the loft.
  - The PC desk has 6 screens and a chair by the tall factory window. The holo map table is in the centre, and the locker is in the back corner.
  - New station `pc` ('PC · NET'). Stations are at least 28 art px, and the wrap is 60vh on short phones, so every station is ≥44 CSS px at 320×568.
- **Talent backgrounds** (`src/ui/talentBg.js`): `talentBackground(treeId)` draws a blueprint and caches it as a data URL.
  - Chrome: plated frame. Ballistic: optic and gun rail. Netrunner: neural lines.
  - It sits behind the talent list in `.talent-board`. A dark veil covers it, and the talent buttons and locked tiers get solid backs so the text stays readable.
- **Bench / upgrade icons** (`ui_*` in `tools/make_skill_icons.py`): build, upgrade, repair, medkit, implant, install, remove, done, lvl_on/lvl_off and back.
  - They are used on the bench tabs, every bench action button, install/remove, and the locker's IMPLANTS button.
  - Upgrade panels get a level strip (lit/dark chevrons, one per level).
  - The blueprint cost already uses `mat_blueprints`.

## Batch H (2026-12-04): title and save slots

- **Title background** (`src/ui/titleBg.js`, `startTitleBg(canvas)`, replaces `animateTitle`): a 180×300 art-px Vilnius night, cover-scaled with crisp pixels.
  - Three skyline layers drift slowly (parallax).
  - Gediminas Hill holds the Iron Wolf citadel with a red beam. Every 6 s the Howl rings out, and the five relay towers blink in turn.
  - Also: three flying-traffic lanes, flickering neon signs, a wet street with wobbling reflections, rain in two depths, and a far lightning flash.
  - It stops when its canvas leaves the page. It draws its first frame at once.
  - `prefers-reduced-motion`: one still frame, redrawn only on resize.
- **Logo / START**: a red "● OFF THE HOWL · UNREGISTERED" kicker. The logo has a chromatic glitch every ~5 s (CSS, via `data-text`). START has cut corners, a pulse, a light sweep and a blinking ▶. DEV stays bottom-right at 44×44.
- **Menus** (tone `menu`, `menuScreen()` in main.js): the start menu and slot screens sit on the same city behind a veil, with a scanline overlay.
  - Menu buttons have 32 px icons (`ui_new`, `ui_load`, `ui_help`, `ui_back`) and a sub-line.
  - Slot cards show the worn skeleton's `item_*` art with an LV chip in its direction colour. Empty slots are dashed, with a + in NEW mode.
  - Overwrite/delete confirms outline the slot in red and use `ui_delete`.
- **Transition**: START and menu BACK to the title glitch out (260 ms). Menus glitch in (320 ms). Both are skipped under reduced motion.

## Batch I (2026-12-04): tower screens

- **Theme accents**: `.theme-<id>` sets `--tc` / `--tc2`. Bastion is steel #c8d8ee with cold #5cc0ff floodlights. The others: Stacks acid/rust, TV Tower crimson/violet, Pine Lab teal/green, Spire gold. `tone-tower` panels take `--c` from `--tc`.
- **Crests** (`crest_<theme>`, 24 px, shown at 48): Bastion wolf head on a steel shield, Stacks rusted blocks, TV Tower mast with broadcast arcs, Pine Lab pine with a helix, Spire gold needle. New UI icons: `ui_stairs` (GO / GO UP), `ui_retreat`, `ui_skull` (boss).
- **City map** (`cityMap.js`, data gains `tower` and `level` from `cityData()`):
  - locked towers get a yellow `LV n` badge by the padlock and the label "LOCKED · LV n";
  - open towers have a blinking red Howl beacon, labelled "OPEN";
  - fallen towers show a broken grey mast with a dark lamp and drifting smoke, a small green tick, and the label "FALLEN · DARK".
- **Tower panel / board header** (`towerHead()`): crest, name, boss with a skull, floodlight beams, and a 10-segment boss track.
- **Mission cards**:
  - a CSS tower silhouette with one band per floor;
  - size tag chips; 8 diamond danger pips (`dangerPips()`);
  - frames that get heavier with size: small thin and grey-tinted, medium 2 px, large 4 px double in `--tc2`, boss 5 px red double with a glow;
  - rewards keep `priceText` icons.
- **Floor cleared**: an amber "FL 03/07" lift display with a blinking ▲ over brushed-steel doors, a floor strip (`floorStrip()`: lit cleared floors, blinking next, red failed), and an HP bar that previews the heal.
- **Run end**: a crest line with a size chip and a floor strip on all three endings. RETREATED now uses tone `cleared` (cyan) to set it apart from MISSION COMPLETE (green).
- **Fix**: `.nv-state` headers clip their 4 px glitch copies. This removes a 4 px sideways scroll that every end screen had.

## Art batch J: Wolfguard, Rauda and Kovas (2026-12-03)

- **Enemy sheets** (`tools/make_enemies.py`, the usual idle/walk/attack/hit/death sheets, front and back):
  - `wg_rifleman`: grey-steel plate, cold white visor, white wolf crest on the chest, rifle;
  - `wg_drone`: a hovering pod with four rotors, a floodlight and a lit pool on the floor ahead (no beam lines: they read as a pole), a gun under the nose; it falls and smokes on death;
  - `wg_shield`: a tower shield with a crest, a vision slit and a red light, plus a shock baton; new `bash` attack style;
  - `rauda` (frame 80): peaked officer cap with a red band and a gold badge, red sash, gold rank bars, a red ocular; reads as the leader;
  - `kovas` (frame 96): crested warden helm, castle crest with a gate on the chest plate, drum-fed riot gun;
  - `kovas_p2`: the LOCKDOWN look, with a red visor, red gate and open red vents.
- **Phase 2 in the renderer**: `drawFigure` uses `<sprite>_p2` when `u.phase2` and that sheet exists, and draws a pulsing red alarm pool under any phase-2 unit. Hit flashes key on the swapped sheet.
- **Portraits** (`tools/make_portraits.py`, 32 px): `portrait_rauda` and `portrait_kovas`, steel-cold with a white floodlight rim (Lizdeika keeps his warm candle and cyan light).
- **Hostile call**: `.nv-call.hostile` switches the panel to `--c: #ff3355` over steel. It adds red/steel hazard stripes on the INTERCEPT header, a steel frame with a red glow on the face, and a faster red scan band.
- **Armour badge**: new 8 px `icon_armor` (a gold breastplate) replaces `icon_shield` on the gold armour number. The ARMOUR BROKEN text is unchanged.
- **Implant**: `imp_bulwark`, a crenellated steel shield plate on the implant base.
- **Check page**: `tests/units.html` animates every sheet in `data/sprites.js` (`?f=` filter, `?z=` zoom).

## Art batch K: the Ferrets, Kiaunė and Šeškas (2026-12-03)

- **Palette**: dusty olive and brown scavenged layers, salvaged chrome, amber sodium-lamp tags (`SODIUM` ffb84d). The bosses wear a dark "bandit mask" band across red eyes, the gang's motif.
- **Enemy sheets** (`tools/make_enemies.py`, same rig, all five animations, front and back):
  - `fr_runner`: hunched, grey hood, faded red scarf, one red cyber-eye, a chrome plate strapped on the chest, the amber ferret tag on the back. New `stab` attack (a low lunging thrust).
  - `fr_scatter`: long brown coat with a red-shell bandolier, knit cap, respirator with amber filters, a taped sawn-off double barrel (`sawnoff`, rifle hold).
  - `fr_lurker` (epic): crouched in a ragged dark cloak and cowl with a red eye slit, purple trim, a long blade (`swing`).
  - `kiaune` (frame 80): fitted dark suit, crossed knife harness, marten-fur collar with a cream throat, black hair with a long tail, a knife in each hand. New `twin` attack (an X cut).
  - `seskas` (frame 96): bare tattooed upper arms into oversized chrome forearms, a fur mantle, a gold chain, slicked hair with a grey streak, gold teeth.
  - `seskas_p2` (FRENZY): forearms red-hot (`CHROME_HOT`) with rising steam, brighter eyes, a red back tag. The renderer swaps it in through the batch J `_p2` rule.
- **Portraits**: `portrait_kiaune` and `portrait_seskas`, lit by an amber stairwell lamp from below-left with a faint red hostile rim.
- **Intent**: new 8 px `icon_vanish` (a figure breaking into purple specks) replaces `icon_move` + '?' for Kiaunė's vanish.
