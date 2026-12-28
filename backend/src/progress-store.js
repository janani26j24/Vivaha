import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';

const DEVICE_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

export function validateSnapshot(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: 'Body must be a JSON object.' };
  }
  const { deviceId, learned, bookmarked, notesCount, quizAttempts, bestScorePct, streak } = input;
  if (typeof deviceId !== 'string' || !DEVICE_ID_RE.test(deviceId)) {
    return { ok: false, error: 'deviceId must be 8–64 URL-safe characters.' };
  }
  const nums = { learned, bookmarked, notesCount, quizAttempts, bestScorePct, streak };
  const limits = {
    learned: 500,
    bookmarked: 500,
    notesCount: 500,
    quizAttempts: 10000,
    bestScorePct: 100,
    streak: 3650,
  };
  const clean = { deviceId };
  for (const [key, val] of Object.entries(nums)) {
    const n = val === undefined ? 0 : val;
    if (!Number.isInteger(n) || n < 0 || n > limits[key]) {
      return { ok: false, error: `${key} must be an integer between 0 and ${limits[key]}.` };
    }
    clean[key] = n;
  }
  clean.updatedAt = new Date().toISOString();
  return { ok: true, value: clean };
}

export class ProgressStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.snapshots = this._load();
  }

  _load() {
    if (!existsSync(this.filePath)) return {};
    try {
      const raw = JSON.parse(readFileSync(this.filePath, 'utf8'));
      return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    } catch {
      return {};
    }
  }

  _save() {
    const dir = dirname(this.filePath);
    mkdirSync(dir, { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.snapshots, null, 2), 'utf8');
    renameSync(tmp, this.filePath);
  }

  list() {
    return Object.values(this.snapshots).sort((a, b) =>
      String(b.updatedAt).localeCompare(String(a.updatedAt)),
    );
  }

  save(snapshot) {
    this.snapshots[snapshot.deviceId] = snapshot;
    this._save();
    return snapshot;
  }

  clear() {
    this.snapshots = {};
    this._save();
  }
}
