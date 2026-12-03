# Handoff: where the work stands (read after team/CONTEXT.md)

> Rewritten at the end of each milestone or chunk of work, so a fresh chat can continue without the
> old conversation. Keep it short: the current state and the next steps only. History lives in
> PROGRESS.md and tasks/work_log.md.

**Last updated:** 2026-12-03, by Neon Vilnius main chat (project manager).

## State

- **Live** (GitHub Pages, `main`), up to commit 084983e:
  - all 14 art-audit fixes, the approved district themes and the detailed loot art;
  - free exploration: no turns and no move limit outside combat, enemies step whenever you stop,
    you can only walk on seen squares, tap to stop, and you stop on a new enemy sighting;
  - the HP bar drops when each hit lands;
  - the tutorial mission ("First job: Užupis", data/tutorial.js), which saves `progress.tutorialDone`.
- **On `main`, not pushed:** 1397a2f (the hub base, milestone 3 step 2, still work in progress) and the doc commits after it. Push once the hub loop is tested.
  - **New files:**
    - `src/core/profile.js`: money, materials, owned/equipped/damaged gear, banking, repair.
    - `data/districts.js`: the city map districts.
    - `src/ui/hubScene.js` and `src/ui/cityMap.js`: **placeholder** art from the PM, to be
      replaced by the art director's versions with the same exports.
  - **Save:** version 4, which adds `profile`.
  - **Gear condition:** `createCombat({ gearCondition })` scales the player's damage (damaged = 0.75).
  - **main.js screens:** `showHub` (4 station buttons), `showLocker`, `showBench`, `showCityMap`.
    Missions started from the hub have `ui.fromHub = true`, so the end screen banks loot or damages
    gear.
  - **Title screen:** shows ENTER THE SAFEHOUSE once the tutorial is done. Free play stays as testing.
  - **Tested so far:** the hub, its stations and the city map render, and the Užupis jobs are
    listed.
  - **Not yet tested:**
    - a job started from the hub, extracting (loot banked) and getting knocked out (gear damaged);
    - a bench repair and equipping in the locker;
    - sim.html;
    - phone sizes.
- **On branch `visuals`, not merged** (worktree `C:\Claude Code\NeonVilnius-visuals`): c6d39cb.
  - The Lizdeika SECURE CALL panel (`hud.showCall`, portrait, typewriter text).
  - Tutorial map art (an optional `art` field on maps, read in `buildGrid`).
  - Merge it into main. Expect conflicts in `src/main.js` (only the `lizdeika()` body), `css/style.css`
    and `src/core/grid.js`.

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

## Next steps (in order)

1. Merge `visuals` (c6d39cb) into main and resolve the conflicts.
2. Test the hub loop end to end at 412×915: job → extract → banked; job → knocked out → damaged
   → bench repair. Run sim.html. Then push and update PROGRESS.md.
3. The hub art spec was sent to the art director before the clear, but it is not confirmed done. After the clear it is re-sent in the Visuals chat's restart message. Wire its modules in when it hands them off:
   - `src/ui/hubScene.js`: `drawHub(canvas, opts)` and `HUB_STATIONS` (id, x, y, w, h,
     label in canvas fractions, ids map/bed/locker/bench).
   - `src/ui/cityMap.js`: `drawCityMap(canvas, data, t)` and
     `cityMapHit(canvas, data, px, py)`.
   - `data` is `{ districts: [{ id, name, theme, x, y, state, missions }] }`.
4. Then the rest of milestone 3: gear drops or a shop (so more gear can be owned), medkits bought at
   the hub, implant slots and the first talent tree. Ask the owner about the implant slot count
   when you get there.

## Working rules that save tokens

- **The same two chats are kept and cleared at each milestone** (owner, 2026-12-03). When a
  milestone is done, the PM:
  - updates this file, PROGRESS.md and CONTEXT.md;
  - has the Visuals chat save its notes in team/ART_NOTES.md;
  - clears both chats (/clear).
- **After a clear:** the PM sends the Visuals chat its restart line ("You are the Art Director.
  Read team/CONTEXT.md, team/ART_DIRECTOR.md, team/ART_NOTES.md and team/HANDOFF.md"). The main
  chat starts again from CLAUDE.md, CONTEXT.md and this file.
- **Visuals chat model:** Sonnet for routine art batches; Opus only for big new looks.
- **Screenshots:** fine in the Visuals chat for judging the art. In the main chat, use them only
  when needed; text and JS checks come first.
- **Hand-offs between chats:** short (what changed, files, checks).
