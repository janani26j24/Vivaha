import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCatalog } from '../src/catalog.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const dataDir = join(__dirname, '..', 'src', 'data');

const catalog = loadCatalog(dataDir);
console.log(
  `Valid catalog: ${catalog.counts.regions} regions, ${catalog.counts.stages} stages, ${catalog.counts.categories} categories, ${catalog.counts.traditions} traditions, ${catalog.counts.ceremonyGuides} guides, ${catalog.counts.quizzes} quizzes, ${catalog.counts.scenarios} scenarios.`,
);
