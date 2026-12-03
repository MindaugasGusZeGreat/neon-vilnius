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

## Hub art in progress (M3, WIP commit f079681)

PM spec: two self-contained drawing modules with no game logic. The PM wires them in and already uses placeholders with the same function names.
Owner picks: hub = concept C (isometric cutaway); city map = concept A (neon schematic) with concept B's rooftops underneath.

**src/ui/hubScene.js**: written, NOT yet viewed in a browser.
- `drawHub(canvas, { hot, t })` paints a 150×200 art-pixel scene (cached per `hot`), scales it up crisp and centres it ("contain", letterbox in the sky/ground colours). Optional `t` adds moving rain and a flickering bulb.
- `HUB_STATIONS`: locker, bench, map, bed, with x/y/w/h as fractions of the 150×200 scene box. They equal canvas fractions only if the canvas is 3:4 (CSS `aspect-ratio: 3/4`). Otherwise use `hubStationRect(canvas, id)` / `hubHit(canvas, px, py)`, which allow for the letterbox. Rects are computed from each object's iso box, at least 22 art px, overlaps split. Each station also has `color`. Tell the PM about the 3:4 point.
- Scene contents:
  - garage: roller door on the left wall, locker with an amber light, pegboard, repair bench with the skeleton on its stand under a cyan lamp, stair at the back;
  - flat: map table with a hologram plus Lizdeika's screen, bed under a lit window, bulbs;
  - outside: roof antenna and dish, pink neon sign, outside stair, laundry line, puddle, Užupis bell towers, far red Howl light.
- To do:
  - view it at 320/412/440 and desktop;
  - check the station rects sit on their objects (the bench/map positions are guesses) and are ≥44 CSS px at 320 wide;
  - tune colours;
  - check `hot` highlights.

**src/ui/cityMap.js**: written, NOT yet viewed in a browser.
- `drawCityMap(canvas, data, t)`, two layers:
  1. city: rooftop blocks at 1 art px = 3 CSS px, tinted by the nearest district's theme signs and dimmed for locked/fallen; avenues to the hill; Neris + Vilnelė; landmarks. Cached by size and district state.
  2. schematic per frame: veil, grid, river line, Howl pulses (fallen = dark dashed line), the hill shield with "locked · N towers left" or OPEN, district rings by state (hub = cyan house, open = tower + amber job dots, locked = dashed ring + padlock, fallen = green tick).
- Also exports `cityMapHit(canvas, data, px, py)` (nearest district within a ≥56 px box incl. label) and `CITY_MAP_DEFAULTS` (concept positions).
- The hill = the district with id or theme `'hill'`.
- Leftover: an empty no-op double loop at the top of `paintCity` (delete it).
- To do:
  - view it at all sizes;
  - check that the text scale `u = min(W, H*0.6)/300` is readable on 320×568;
  - make sure labels don't collide (Šeškinė/Šnipiškės are close);
  - check the city layer shows through enough under the veil.

**Then:**
- add a check page `tests/hub_scene.html` that shows both modules with a station-rect overlay and state toggles;
- verify 412×915, 440×956, 320×568 and sim.html "problems: 0";
- `git merge main`, commit by path, hand off each module to the PM.
- data/districts.js is the PM's; give positions via `CITY_MAP_DEFAULTS` only.
