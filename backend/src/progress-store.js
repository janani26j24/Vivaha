import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const MAX_ENTRIES = 100;

export class ProgressStore {
  constructor(filePath = null) {
    this.filePath = filePath || null;
    this.entries = this.#readFromDisk();
  }

  add({ score, total, region, completedAt = new Date().toISOString() }) {
    const entry = {
      id: randomUUID(),
      score,
      total,
      percent: Math.round((score / total) * 100),
      region,
      completedAt,
    };
    this.entries.unshift(entry);
    if (this.entries.length > MAX_ENTRIES) {
      this.entries.length = MAX_ENTRIES;
    }
    this.#writeToDisk();
    return entry;
  }

  list() {
    return this.entries.map((entry) => ({ ...entry }));
  }

  summary() {
    if (this.entries.length === 0) {
      return { attempts: 0, bestPercent: 0, averagePercent: 0 };
    }
    const percents = this.entries.map((entry) => entry.percent);
    const bestPercent = Math.max(...percents);
    const averagePercent = Math.round(percents.reduce((sum, value) => sum + value, 0) / percents.length);
    return { attempts: this.entries.length, bestPercent, averagePercent };
  }

  clear() {
    this.entries = [];
    this.#writeToDisk();
  }

  #readFromDisk() {
    if (!this.filePath || !fs.existsSync(this.filePath)) return [];
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (entry) => entry !== null && typeof entry === 'object' && typeof entry.id === 'string',
      );
    } catch {
      return [];
    }
  }

  #writeToDisk() {
    if (!this.filePath) return;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tempFile = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tempFile, `${JSON.stringify(this.entries, null, 2)}\n`, 'utf8');
    fs.renameSync(tempFile, this.filePath);
  }
}
