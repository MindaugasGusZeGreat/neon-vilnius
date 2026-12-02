# Neon Vilnius — progress

**Play it:** https://mindaugasguszegreat.github.io/neon-vilnius/
**Code:** https://github.com/MindaugasGusZeGreat/neon-vilnius

## Status

Milestone 1 (combat prototype) plus all changes from feedback round 1 are built, tested and published. **Waiting for the owner's feedback on the new version.**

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

### Feedback round 1 (2026-12-02)
Owner's notes after first play, and what changed (owner picked option A on every decision):
- **Step 1, feel:** movement is now 4 squares, no diagonal steps. The "MOVE 4/4" chip and a badge at your feet show moves left. Kinetic Dash gives +2 move and +3 block. Animations are about 2.5× slower and enemies act one at a time with a marker. Speed setting in MENU (slow / normal / fast). A CONFIRM button replaces the double tap. Card cost no longer covers the card text.
- **Step 2, enemies:** mostly humans with cyberware now: Street Thug (chrome arm), Ganger (smart eye, calls backup), Street Medic (heals allies). Machines are rare: one Sentry Turret on this map. Some enemies walk patrol routes (yellow dots), others stand and scan. The red threat squares were replaced with red threat lines from where each enemy would attack, plus the damage number.
- **Step 3, isometric view:** the map is drawn as a diamond grid with tall buildings, low barriers, standing figures and neon signs on the walls, like Into the Breach. It opens zoomed in on you and follows you and each acting enemy. The ⤢ button switches between the whole map and the close-up. Buildings turn see-through when someone stands behind them; the map's near edges are low barriers so they never hide the street.

## Testing done for M1
- Bot simulation (`tests/sim.html`), 240 fights with the real rules: 0 rule problems. A careful bot wins almost all fights (Netrunner build lost 6 of 60) with about 24–33 of 40 HP left. A reckless bot lost 20 of 20.
- Played in a phone-sized browser (375×812): moving, card targeting, shooting, noise alerting enemies, enemy turn, losing and winning. No console errors.
- All buttons are at least 44×44 px.

## Testing done for feedback round 1
- Bot simulation after each step: 0 rule problems. Careful bot wins 60/60 with every build (about 27–37 of 40 HP left); reckless bot loses 20/20.
- Phone-sized browser (375×812): planning and confirming a move by tapping diamonds, enemy turn with camera follow, threat line with damage, whole-map toggle. No console errors.

## Known issues / limits
- In the close-up view a square is about 57 px wide on a phone. In the whole-map view squares are small; zoom in to tap precisely. Moves and attacks always need CONFIRM, so a mis-tap never acts by itself.
- Tall buildings can hide a square behind them. Tapping there still picks the hidden square, and buildings go see-through when someone stands behind them.
- Tapping an enemy's body selects that enemy, even if it overlaps the square behind it.
- Balance: a careful player wins comfortably. Worth judging by feel.
- Balance is a first guess.
- No sound yet (milestone 7).

## Decisions made
- The game rules (`src/core`) never draw anything. They return events that the renderer animates, so the rules can move to Godot or an app later.
- Card text is generated from the card data, so text and numbers can't disagree.
- Movement is 4 squares, straight steps only (feedback round 1). Range is counted the same way.
- Enemies are mostly humans with cyberware; at most one machine per fight.
- Block resets at the start of its owner's turn (like Slay the Spire).
- Burn deals 3 damage per turn for N turns. Poison deals N, then N−1, and so on. Both ignore block.
- An enemy alerted during your turn won't attack on its next turn; it closes in first. This is a grace turn for stealth mistakes.
- Being hit by an attack card alerts the victim. Hacks don't.
- Starting values: player 40 HP. Thug 24 HP / 8 dmg. Gunner 18 HP / 7 dmg. Drone 12 HP / 5 dmg.

## Next
- Collect feedback on the isometric version and adjust.
- Then milestone 2: 50×50 mission map, following camera, enemy waves, loot, extraction point.

## Open questions (from the brief, ask when relevant)
- Waves on a timer or from triggers? (M2)
- Unbanked loot: all lost or part? Mid-mission extraction? (M2–M3)
- Implant slot count (M3). Tower floors fixed or random (M4). BIG BAD (M5). Final title.
