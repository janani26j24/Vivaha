import fs from 'node:fs';
import path from 'node:path';

const MAX_SNAPSHOTS = 200;
const SNAPSHOT_FIELDS = ['deviceId', 'learned', 'mastered', 'journeysCompleted', 'streak', 'updatedAt'];

function isSnapshot(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof value.deviceId === 'string' &&
    typeof value.updatedAt === 'string' &&
    SNAPSHOT_FIELDS.every((field) => field in value)
  );
}

export class ProgressStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.snapshots = this.#load();
  }

  #load() {
    let raw;
    try {
      raw = fs.readFileSync(this.filePath, 'utf8');
    } catch (error) {
      if (error?.code === 'ENOENT') return {};
      throw error;
    }
    try {
      const parsed = JSON.parse(raw);
      const snapshots = parsed?.snapshots;
      if (!snapshots || typeof snapshots !== 'object' || Array.isArray(snapshots)) return {};
      const clean = {};
      for (const [deviceId, snapshot] of Object.entries(snapshots)) {
        if (isSnapshot(snapshot)) clean[deviceId] = snapshot;
      }
      return clean;
    } catch {
      return {};
    }
  }

  #save() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tempFile = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify({ snapshots: this.snapshots }, null, 2));
    try {
      fs.renameSync(tempFile, this.filePath);
    } catch (error) {
      if (error?.code !== 'EPERM' && error?.code !== 'EEXIST') throw error;
      fs.copyFileSync(tempFile, this.filePath);
      fs.rmSync(tempFile, { force: true });
    }
  }

  list() {
    return Object.values(this.snapshots).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  record(input, now = new Date()) {
    const snapshot = {
      deviceId: input.deviceId,
      learned: input.learned,
      mastered: input.mastered,
      journeysCompleted: input.journeysCompleted,
      streak: input.streak,
      updatedAt: now.toISOString(),
    };
    this.snapshots[snapshot.deviceId] = snapshot;

    const entries = Object.values(this.snapshots);
    if (entries.length > MAX_SNAPSHOTS) {
      entries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      this.snapshots = Object.fromEntries(entries.slice(0, MAX_SNAPSHOTS).map((item) => [item.deviceId, item]));
    }

    this.#save();
    return snapshot;
  }

  clear() {
    this.snapshots = {};
    fs.rmSync(this.filePath, { force: true });
  }
}
