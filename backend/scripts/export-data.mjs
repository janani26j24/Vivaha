// Regenerates backend/src/data/*.json from the Dart content bundled with the
// Flutter frontend, so both sides share one source of truth for customs and
// quiz questions. Run from anywhere with: npm run export-data
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..');
const customsSource = path.join(repoRoot, 'frontend', 'flutter', 'lib', 'data', 'customs_data.dart');
const quizSource = path.join(repoRoot, 'frontend', 'flutter', 'lib', 'data', 'quiz_data.dart');
const outDir = path.resolve(here, '..', 'src', 'data');

function fail(message) {
  console.error(`export-data: ${message}`);
  process.exit(1);
}

function readSource(file) {
  if (!fs.existsSync(file)) fail(`missing source file ${file}`);
  return fs.readFileSync(file, 'utf8');
}

function blocks(source, constructorName) {
  return source
    .split(new RegExp(`${constructorName}\\(`))
    .slice(1)
    .filter((block) => block.includes(')'));
}

function stringField(block, key, label) {
  const match = new RegExp(`${key}:\\s*"([^"]*)"`).exec(block);
  if (!match) fail(`${label}: missing "${key}"`);
  return match[1];
}

function intField(block, key, label) {
  const match = new RegExp(`${key}:\\s*(\\d+)`).exec(block);
  if (!match) fail(`${label}: missing "${key}"`);
  return Number(match[1]);
}

function stringListField(block, key, label) {
  const match = new RegExp(`${key}:\\s*<String>\\[([\\s\\S]*?)\\]`).exec(block);
  if (!match) fail(`${label}: missing "${key}"`);
  return [...match[1].matchAll(/"([^"]*)"/g)].map((item) => item[1]);
}

const customs = blocks(readSource(customsSource), 'WeddingCustom').map((block, index) => {
  const id = stringField(block, 'id', `custom #${index + 1}`);
  const label = `custom "${id}"`;
  return {
    id,
    title: stringField(block, 'title', label),
    region: stringField(block, 'region', label),
    culture: stringField(block, 'culture', label),
    category: stringField(block, 'category', label),
    summary: stringField(block, 'summary', label),
    meaning: stringField(block, 'meaning', label),
    howItIsPracticed: stringListField(block, 'howItIsPracticed', label),
    etiquette: stringListField(block, 'etiquette', label),
    relatedIds: stringListField(block, 'relatedIds', label),
  };
});

const quizQuestions = blocks(readSource(quizSource), 'QuizQuestion').map((block, index) => {
  const id = stringField(block, 'id', `question #${index + 1}`);
  const label = `question "${id}"`;
  const question = {
    id,
    customId: stringField(block, 'customId', label),
    prompt: stringField(block, 'prompt', label),
    options: stringListField(block, 'options', label),
    correctIndex: intField(block, 'correctIndex', label),
    explanation: stringField(block, 'explanation', label),
  };
  if (question.options.length !== 4) fail(`${label}: expected 4 options`);
  if (question.correctIndex >= question.options.length) fail(`${label}: correctIndex out of range`);
  return question;
});

const customIds = new Set();
for (const custom of customs) {
  if (customIds.has(custom.id)) fail(`duplicate custom id "${custom.id}"`);
  customIds.add(custom.id);
  if (custom.howItIsPracticed.length === 0) fail(`custom "${custom.id}": no practice notes`);
  if (custom.etiquette.length === 0) fail(`custom "${custom.id}": no etiquette notes`);
}
for (const custom of customs) {
  for (const relatedId of custom.relatedIds) {
    if (!customIds.has(relatedId)) fail(`custom "${custom.id}": unknown relatedId "${relatedId}"`);
  }
}
const questionIds = new Set();
for (const question of quizQuestions) {
  if (questionIds.has(question.id)) fail(`duplicate question id "${question.id}"`);
  questionIds.add(question.id);
  if (!customIds.has(question.customId)) {
    fail(`question "${question.id}": unknown customId "${question.customId}"`);
  }
  if (new Set(question.options).size !== question.options.length) {
    fail(`question "${question.id}": duplicate options`);
  }
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'customs.json'), `${JSON.stringify(customs, null, 2)}\n`, 'utf8');
fs.writeFileSync(path.join(outDir, 'quiz_questions.json'), `${JSON.stringify(quizQuestions, null, 2)}\n`, 'utf8');

console.log(`Wrote ${customs.length} customs and ${quizQuestions.length} quiz questions to ${outDir}`);
