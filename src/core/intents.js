// Small helpers for enemy intents (what an enemy will do on its next turn).
// Kept apart from enemyAI.js so stealth.js can use them without a circular import.

/** An unaware enemy's next action: turn to the next direction in its scan list. */
export function scanIntent(e) {
  const next = e.scan[(e.scanIndex + 1) % e.scan.length];
  return { type: 'scan', facing: next };
}

/**
 * Replaces an intent mid-turn (enemy alerted, lost track of you, stunned).
 * A stunned enemy always shows 'stunned' because that is what will happen.
 */
export function interruptIntent(e, type) {
  if (e.status.stun > 0) e.intent = { type: 'stunned' };
  else if (type === 'scan') e.intent = scanIntent(e);
  else e.intent = { type };
}
