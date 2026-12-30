import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_FILE = fileURLToPath(new URL('../storage/progress.json', import.meta.url));

export const SNAPSHOT_LIMITS = {
  learned: 1000,
  bookmarked: 1000,
  journeysCompleted: 1000,
  quizzesTaken: 10000,
  streak: 3650,
};

export function emptyStore() {
  return { version: 1, snapshots: {} };
}

export function validateSnapshotPayload(payload) {
  const errors = [];
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { errors: ['Request body must be a JSON object.'], value: null };
  }
  const deviceId = payload.deviceId;
  if (typeof deviceId !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(deviceId)) {
    errors.push('deviceId must be 8-64 characters using letters, numbers, hyphens or underscores.');
  }
  const value = { deviceId };
  for (const [key, max] of Object.entries(SNAPSHOT_LIMITS)) {
    const raw = payload[key] ?? 0;
    if (!Number.isInteger(raw) || raw < 0 || raw > max) {
      errors.push(`${key} must be an integer between 0 and ${max}.`);
    } else {
      value[key] = raw;
    }
  }
  const bestScore = payload.bestScore ?? 0;
  if (!Number.isInteger(bestScore) || bestScore < 0 || bestScore > 100) {
    errors.push('bestScore must be an integer between 0 and 100.');
  } else {
    value.bestScore = bestScore;
  }
  return { errors, value: errors.length ? null : value };
}

export class ProgressStore {
  constructor({ file = DEFAULT_FILE } = {}) {
    this.file = file;
    this.ensureDir();
  }

  ensureDir() {
    const dir = path.dirname(this.file);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  }

  read() {
    try {
      if (!existsSync(this.file)) return emptyStore();
      const parsed = JSON.parse(readFileSync(this.file, 'utf8'));
      if (!parsed || typeof parsed !== 'object' || typeof parsed.snapshots !== 'object' || parsed.snapshots === null) {
        return emptyStore();
      }
      return { version: 1, snapshots: { ...parsed.snapshots } };
    } catch {
      return emptyStore();
    }
  }

  write(store) {
    this.ensureDir();
    const temp = `${this.file}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(temp, `${JSON.stringify(store, null, 2)}\n`, 'utf8');
    renameSync(temp, this.file);
  }

  list() {
    const store = this.read();
    return Object.values(store.snapshots).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  }

  save(value) {
    const store = this.read();
    const previous = store.snapshots[value.deviceId];
    const snapshot = {
      ...value,
      createdAt: previous?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.snapshots[value.deviceId] = snapshot;
    this.write(store);
    return snapshot;
  }

  clear() {
    this.write(emptyStore());
  }

  summary() {
    const snapshots = this.list();
    return {
      devices: snapshots.length,
      totalLearned: snapshots.reduce((sum, item) => sum + (item.learned ?? 0), 0),
      journeysCompleted: snapshots.reduce((sum, item) => sum + (item.journeysCompleted ?? 0), 0),
      quizzesTaken: snapshots.reduce((sum, item) => sum + (item.quizzesTaken ?? 0), 0),
      bestScore: snapshots.reduce((best, item) => Math.max(best, item.bestScore ?? 0), 0),
    };
  }
}

export default ProgressStore;
