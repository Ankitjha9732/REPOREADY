// Per-process, per-user analysis lock. Prevents a single account from starting
// overlapping analyses. Multi-instance deployments should back this with a
// shared store. The lock has a 10-minute TTL so a crashed/aborted request can
// never wedge a user permanently.

export const ANALYSIS_LOCK_TTL_MS = 10 * 60 * 1000;

const locks = new Map();

/**
 * Try to acquire the lock for a user.
 * Returns { acquired: true, entry } or { acquired: false, repositoryId }.
 */
export function acquireAnalysisLock(userId, repositoryId, now = Date.now()) {
  const key = String(userId);
  const current = locks.get(key);

  if (current && now - current.startedAt < ANALYSIS_LOCK_TTL_MS) {
    return { acquired: false, repositoryId: current.repositoryId };
  }

  // Expired entry (timeout path): clear it before taking a new lock.
  if (current) {
    if (current.timer) clearTimeout(current.timer);
    locks.delete(key);
  }

  const entry = {
    repositoryId: String(repositoryId),
    startedAt: now,
    timer: null,
  };

  entry.timer = setTimeout(() => {
    if (locks.get(key) === entry) {
      locks.delete(key);
    }
  }, ANALYSIS_LOCK_TTL_MS);
  entry.timer.unref?.();

  locks.set(key, entry);
  return { acquired: true, entry };
}

/** Release the lock if this entry still owns it (success/error/abort paths). */
export function releaseAnalysisLock(userId, entry) {
  const key = String(userId);
  if (locks.get(key) === entry) {
    if (entry.timer) clearTimeout(entry.timer);
    locks.delete(key);
  }
}

/** Clear every in-process lock (used during graceful shutdown). */
export function releaseAllAnalysisLocks() {
  for (const entry of locks.values()) {
    if (entry.timer) clearTimeout(entry.timer);
  }
  locks.clear();
}

/** Inspect the current lock for a user (used by tests). */
export function getAnalysisLock(userId, now = Date.now()) {
  const entry = locks.get(String(userId));
  if (!entry) return null;
  if (now - entry.startedAt >= ANALYSIS_LOCK_TTL_MS) return null;
  return entry;
}
