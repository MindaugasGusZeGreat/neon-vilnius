// Saved data in the browser (localStorage). Versioned so later milestones can
// upgrade old saves instead of breaking them.
const KEY = 'neonVilnius.save';
const VERSION = 3;

function defaults() {
  return {
    version: VERSION,
    settings: { showDanger: true, lastGear: 'fists', lastMission: 'backstreets', speed: 1 },
    record: { wins: 0, losses: 0, extracted: 0 },
    // Story progress: the tutorial unlocks the hub (owner, round 12).
    progress: { tutorialDone: false },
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
  if (data.version === 3) {
    const d = defaults();
    return {
      ...d, ...data,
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
