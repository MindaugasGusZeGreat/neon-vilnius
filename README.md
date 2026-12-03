# Neon Vilnius

A grim cyberpunk grid tactics game set in a future Vilnius. It's plain
HTML and JavaScript with no build step: put the folder on any static web host
and open `index.html`.

The full design brief is in `CLAUDE.md`. Progress, decisions and known bugs are in `PROGRESS.md`.

## Folder structure

| Folder / file | What it is |
| --- | --- |
| `index.html` | The page that loads the game. |
| `css/style.css` | The look of the buttons, skill bar, panels and overlays. |
| `data/` | **All game content and numbers.** Edit these to add or rebalance things. |
| `data/config.js` | Tuning numbers: HP, movement, energy, stealth, cover, animation speed. |
| `data/gear.js` | Every piece of gear and its 4 skills, plus the play styles on the title screen. Add one entry to add a weapon. |
| `data/enemies.js` | Every enemy type and its behaviour pattern. |
| `data/maps.js` | Handcrafted maps drawn as text, plus where enemies stand. |
| `data/missions.js` | Missions: map recipe or handcrafted map, size, enemies, stashes, objective, waves. |
| `data/tutorial.js` | Lizdeika's tutorial lines and when each one appears. Edit text or order freely. |
| `data/loot.js` | Loot items per rarity, enemy flavour items, blueprint and medkit drops. |
| `data/skeletons.js` | Cyber-skeletons (HP, skeleton skill, which weapons fit) and the build paths. |
| `src/core/loadout.js` | Skeleton + weapon + upgrade levels -> the skills, resource and HP a fight uses. |
| `data/tiles.js` | List of all map art (floors, walls, cover), written by `tools/make_tiles.py`. |
| `data/assets.js` | The list of every image and its file. Swap art by replacing files. |
| `assets/` | The images: `units/`, `tiles/`, `icons/`. They're placeholders for now. |
| `src/core/` | **Game rules only, with no drawing.** Grid, stealth, enemy AI (tiers, slams), skills, turns, map generator (`mapgen.js`), fog, loot, alarm and waves. Can be reused by another engine (e.g. Godot) later. |
| `src/render/` | Draws the board on a canvas and animates what the rules report. `tilePicker.js` chooses which floor/wall/cover art fits each square. |
| `src/ui/` | The HTML side of the screen (status bar, hand, info line), wording, and touch controls. |
| `src/main.js` | Connects taps to the rules and the rules to the screen. |
| `src/save.js` | Saving to the browser (versioned). |
| `tests/sim.html` | Automated test: bots play hundreds of fights and missions with the real rules. |
| `tests/tiles.html` | Shows every piece of map art. |
| `tests/mapgen.html` | Checks hundreds of generated mission maps (size, connected, exit distance). |
| `tools/` | Developer helpers: placeholder art generator, local test server. Not used by the game. |

## For developers

- Run locally: `python tools/dev_server.py 8124`, then open http://localhost:8124
  (ES modules don't load from `file://`).
- Tests: open http://localhost:8124/tests/sim.html. Expect `problems: 0`.
- Regenerate placeholder art: `python tools/make_placeholders.py` (tiles, icons), `python tools/make_hero.py` (animated hero sheets) and `python tools/make_enemies.py` (animated enemy sheets), `python tools/make_tiles.py` (map floors, walls, cover); both use `tools/rig.py`.
- `viewer.html` shows every hero animation big, for checking art.
- Live version: published from the `main` branch with GitHub Pages.
