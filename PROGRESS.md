# Neon Vilnius — progress

**Play it:** https://mindaugasguszegreat.github.io/neon-vilnius/
**Code:** https://github.com/MindaugasGusZeGreat/neon-vilnius

## Status

Milestone 1 (combat prototype) is built, tested and published. **Waiting for the owner's feedback.**

## Done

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

## Testing done for M1
- Bot simulation (`tests/sim.html`), 240 fights with the real rules: 0 rule problems. A careful bot wins almost all fights (Netrunner build lost 6 of 60) with about 24–33 of 40 HP left. A reckless bot lost 20 of 20.
- Played in a phone-sized browser (375×812): moving, card targeting, shooting, noise alerting enemies, enemy turn, losing and winning. No console errors.
- All buttons are at least 44×44 px.

## Known issues / limits
- Map squares are about 31 px on a typical phone when the whole map is shown, which is under the 44 px target. Zoom helps, and every move or attack needs a confirming second tap, so a mis-tap doesn't act by itself.
- The threat overlay can cover most of the map once several enemies are alerted (it's accurate, just busy). Darker red means more damage.
- Balance is a first guess.
- No sound yet (milestone 7).

## Decisions made
- The game rules (`src/core`) never draw anything. They return events that the renderer animates, so the rules can move to Godot or an app later.
- Card text is generated from the card data, so text and numbers can't disagree.
- Diagonal steps cost 1 (same as straight). Range is measured the same way.
- Block resets at the start of its owner's turn (like Slay the Spire).
- Burn deals 3 damage per turn for N turns. Poison deals N, then N−1, and so on. Both ignore block.
- An enemy alerted during your turn won't attack on its next turn; it closes in first. This is a grace turn for stealth mistakes.
- Being hit by an attack card alerts the victim. Hacks don't.
- Starting values: player 40 HP. Thug 24 HP / 8 dmg. Gunner 18 HP / 7 dmg. Drone 12 HP / 5 dmg.

## Next
- Collect feedback on M1 and adjust.
- Then milestone 2: 50×50 mission map, following camera, enemy waves, loot, extraction point.

## Open questions (from the brief, ask when relevant)
- Is 8 squares of movement too much indoors? (Relevant now: feedback welcome.)
- Waves on a timer or from triggers? (M2)
- Unbanked loot: all lost or part? Mid-mission extraction? (M2–M3)
- Implant slot count (M3). Tower floors fixed or random (M4). BIG BAD (M5). Final title.
