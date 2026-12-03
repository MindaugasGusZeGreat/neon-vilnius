// Saved data in the browser (localStorage). Versioned so later milestones can
// upgrade old saves instead of breaking them.
import { newProfile, upgradeProfile, fillProfile } from './core/profile.js';

const KEY = 'neonVilnius.save';
const VERSION = 6;

function defaults() {
  return {
    version: VERSION,
    settings: { showDanger: true, lastGear: 'fists', lastMission: 'backstreets', speed: 1 },
    record: { wins: 0, losses: 0, extracted: 0 },
    // Story progress: the tutorial unlocks the hub (owner, round 12).
    progress: { tutorialDone: false },
    // Money, materials, owned/equipped/damaged gear (src/core/profile.js).
    profile: newProfile(),
  };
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
  // v4 -> v5: skeletons, blueprints, medkit stock, upgrade levels (owner, 2026-12-03).
  if (data.version === 4) data = { ...data, version: 5, profile: upgradeProfile(data.profile || {}) };
  // v5 -> v6: XP, talents and implants.
  if (data.version === 5) data = { ...data, version: 6, profile: fillProfile(data.profile || {}) };
  if (data.version === 6) {
    const d = defaults();
    return {
      ...d, ...data,
      profile: { ...d.profile, ...data.profile, materials: { ...d.profile.materials, ...(data.profile || {}).materials } },
      settings: { ...d.settings, ...data.settings },
      record: { ...d.record, ...data.record },
      progress: { ...d.progress, ...data.progress },
    };
  }
  return defaults();
}

export function loadSave() {
  try {
    return migrate(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return defaults();
  }
}

export function writeSave(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...data, version: VERSION }));
  } catch {
    // Private browsing or full storage: the game still works, it just won't remember.
  }
}
