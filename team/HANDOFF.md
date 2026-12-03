# Handoff: where the work stands (read after team/CONTEXT.md)

> Rewritten at the end of each milestone or chunk of work, so a fresh chat can continue without the
> old conversation. Keep it short: the current state and the next steps only. History lives in
> PROGRESS.md and tasks/work_log.md.

**Last updated:** 2026-12-03, by Neon Vilnius main chat (project manager).

## State

- **Live, up to the latest `main`:** the tutorial, the hub base (profile, banking, damage and repair, hub/locker/bench/city map screens), the Lizdeika secure-call panel and the tutorial map art. Hub loop tested end to end.
- **`src/ui/hubScene.js` and `src/ui/cityMap.js` are still PLACEHOLDERS.** The art director replaces them (same exports, spec below).
- **The Visuals chat** was NOT cleared (its usage limit hit; it had a queued message). The owner was asked to /clear it and paste the restart line.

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

1. The hub art spec was sent to the art director before the clear, but it is not confirmed done. After the clear it is re-sent in the Visuals chat's restart message. Wire its modules in when it hands them off:
   - `src/ui/hubScene.js`: `drawHub(canvas, opts)` and `HUB_STATIONS` (id, x, y, w, h,
     label in canvas fractions, ids map/bed/locker/bench).
   - `src/ui/cityMap.js`: `drawCityMap(canvas, data, t)` and
     `cityMapHit(canvas, data, px, py)`.
   - `data` is `{ districts: [{ id, name, theme, x, y, state, missions }] }`.
2. Then the rest of milestone 3: gear drops or a shop (so more gear can be owned), medkits bought at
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
