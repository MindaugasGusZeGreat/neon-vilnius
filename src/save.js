// Saved data in the browser (localStorage). Versioned so later milestones can
// upgrade old saves instead of breaking them.
//
// v7 (owner, 2026-12-04): three save slots. Settings are shared; each slot has
// its own record, story progress and profile. The game code keeps reading
// save.record / save.progress / save.profile: those point at the active slot
// (or at a throwaway slot while nothing is picked, e.g. dev free play).
import { newProfile, upgradeProfile, fillProfile } from './core/profile.js';

const KEY = 'neonVilnius.save';
const VERSION = 7;
export const SLOT_COUNT = 3;

const defaultSettings = () => ({ showDanger: true, lastGear: 'fists', lastMission: 'backstreets', speed: 1 });

/** A fresh slot: new game, tutorial not done yet. */
export function newSlot() {
  return {
    record: { wins: 0, losses: 0, extracted: 0 },
    progress: { tutorialDone: false },  // the tutorial unlocks the hub (owner, round 12)
    profile: newProfile(),
    updated: Date.now(),
  };
}

/** Fills in fields a slot from an older build may be missing. */
function fixSlot(s) {
  if (!s || typeof s !== 'object') return null;
  const d = newSlot();
  return {
    ...d, ...s,
    record: { ...d.record, ...s.record },
    progress: { ...d.progress, ...s.progress },
    profile: fillProfile(s.profile || {}),
  };
}

function defaults() {
  return { version: VERSION, settings: defaultSettings(), activeSlot: null, slots: Array(SLOT_COUNT).fill(null) };
}

/** Upgrades older save formats step by step. Unknown/corrupt data -> fresh save. */
function migrate(data) {
  if (!data || typeof data !== 'object') return defaults();
  // v1 -> v2: cards were replaced by gear skills; the remembered deck becomes a gear choice.
  if (data.version === 1) {
    const settings = { ...data.settings };
    delete settings.lastLoadout;
    data = { ...data, version: 2, settings };
  }
  // v2 -> v3: story progress added (tutorial not done yet).
  if (data.version === 2) data = { ...data, version: 3, progress: { tutorialDone: false } };
  // v3 -> v4: the hub profile (money, materials, gear).
  if (data.version === 3) data = { ...data, version: 4, profile: newProfile() };
  // v4 -> v5: skeletons, blueprints, medkit stock, upgrade levels.
  if (data.version === 4) data = { ...data, version: 5, profile: upgradeProfile(data.profile || {}) };
  // v5 -> v6: XP, talents and implants.
  if (data.version === 5) data = { ...data, version: 6, profile: fillProfile(data.profile || {}) };
  // v6 -> v7: the single save becomes slot 1 (only if it was actually played).
  if (data.version === 6) {
    const played = (data.progress && data.progress.tutorialDone) || (data.profile && data.profile.missions && data.profile.missions.done);
    const slots = Array(SLOT_COUNT).fill(null);
    if (played) slots[0] = { record: data.record, progress: data.progress, profile: data.profile, updated: Date.now() };
    data = { version: 7, settings: data.settings, activeSlot: null, slots };
  }
  if (data.version === 7) {
    const d = defaults();
    const slots = Array.from({ length: SLOT_COUNT }, (_, i) => fixSlot((data.slots || [])[i]));
    return { ...d, settings: { ...d.settings, ...data.settings }, activeSlot: null, slots };
  }
  return defaults();
}

/** Adds save.record / save.progress / save.profile, pointing at the active slot. */
function attach(root) {
  let scratch = newSlot();
  const cur = () => (root.activeSlot !== null && root.slots[root.activeSlot]) || scratch;
  for (const k of ['record', 'progress', 'profile']) {
    Object.defineProperty(root, k, { get: () => cur()[k], enumerable: false, configurable: true });
  }
  Object.defineProperty(root, 'resetScratch', { value: () => { scratch = newSlot(); }, enumerable: false });
  return root;
}

export function loadSave() {
  let data;
  try {
    data = migrate(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    data = defaults();
  }
  return attach(data);
}

export function writeSave(data) {
  if (data.activeSlot !== null && data.slots[data.activeSlot]) data.slots[data.activeSlot].updated = Date.now();
  try {
    // Getters (record/progress/profile) are not enumerable, so only the real data is stored.
    localStorage.setItem(KEY, JSON.stringify({ version: VERSION, settings: data.settings, slots: data.slots }));
  } catch {
    // Private browsing or full storage: the game still works, it just won't remember.
  }
}

/** Starts a new game in slot i (overwrites it). */
export function startSlot(data, i) {
  data.slots[i] = newSlot();
  data.activeSlot = i;
  writeSave(data);
}

/** Continues slot i. */
export function useSlot(data, i) {
  if (!data.slots[i]) return false;
  data.activeSlot = i;
  return true;
}

/** No slot picked (title screen, dev free play). */
export function leaveSlot(data) { data.activeSlot = null; data.resetScratch(); }

export function deleteSlot(data, i) {
  data.slots[i] = null;
  if (data.activeSlot === i) data.activeSlot = null;
  writeSave(data);
}
