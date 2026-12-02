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
