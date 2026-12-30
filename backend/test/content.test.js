import test from 'node:test';
import assert from 'node:assert/strict';

import catalogDefault, { createCatalog, loadCatalog, validateCatalogData } from '../src/catalog.js';

test('catalogue exposes the expected counts', () => {
  assert.deepEqual(catalogDefault.counts, {
    customs: 40,
    regions: 8,
    stages: 5,
    themes: 8,
    journeys: 6,
    quiz: 40,
    scenarios: 8,
    glossary: 42,
    etiquette: 8,
  });
});

test('every region has exactly five customs and an etiquette guide', () => {
  assert.equal(catalogDefault.regions.length, 8);
  for (const region of catalogDefault.regions) {
    const customs = catalogDefault.customs.filter((custom) => custom.regionId === region.id);
    assert.equal(customs.length, 5, `${region.id} should have 5 customs`);
    assert.equal(region.customCount, 5);
    const guide = catalogDefault.getEtiquette(region.id);
    assert.ok(guide, `${region.id} should have an etiquette guide`);
    assert.equal(guide.dos.length, 5);
    assert.equal(guide.donts.length, 5);
    assert.equal(guide.region.id, region.id);
  }
});

test('custom ids, content and cross references are clean', () => {
  const ids = catalogDefault.customs.map((custom) => custom.id);
  assert.equal(new Set(ids).size, 40);
  for (const custom of catalogDefault.customs) {
    assert.ok(custom.name.length > 1, `${custom.id} name`);
    assert.ok(custom.summary.length > 40, `${custom.id} summary too short`);
    assert.ok(custom.meaning.length > 160, `${custom.id} meaning too short`);
    assert.ok(custom.meaning.includes('\n\n'), `${custom.id} meaning should have paragraphs`);
    assert.ok(custom.how.length >= 4, `${custom.id} how`);
    assert.ok(custom.symbols.length >= 3, `${custom.id} symbols`);
    assert.ok(custom.dos.length >= 4, `${custom.id} dos`);
    assert.ok(custom.donts.length >= 4, `${custom.id} donts`);
    assert.equal(custom.related.length, 3, `${custom.id} related count`);
    assert.equal(new Set(custom.related).size, 3, `${custom.id} duplicate related`);
    assert.ok(!custom.related.includes(custom.id), `${custom.id} relates to itself`);
    for (const related of custom.related) {
      assert.ok(catalogDefault.customById.has(related), `${custom.id} related ${related} exists`);
    }
    assert.ok(catalogDefault.stageById.has(custom.stage), `${custom.id} stage`);
    assert.ok(custom.themes.length >= 2, `${custom.id} themes`);
    for (const theme of custom.themes) assert.ok(catalogDefault.themeIds.has(theme), `${custom.id} theme ${theme}`);
    assert.ok(custom.countries.length >= 1, `${custom.id} countries`);
    assert.ok(!/fine-mats|TODO|TBD|lorem ipsum/i.test(JSON.stringify(custom)), `${custom.id} has placeholder text`);
  }
});

test('journeys reference real customs with region variety', () => {
  assert.equal(catalogDefault.journeys.length, 6);
  for (const journey of catalogDefault.journeys) {
    assert.ok(journey.steps.length >= 5, `${journey.id} steps`);
    assert.equal(journey.stepCount, journey.steps.length);
    assert.equal(journey.stepCards.length, journey.steps.length);
    assert.equal(new Set(journey.steps).size, journey.steps.length, `${journey.id} duplicate steps`);
    for (const step of journey.steps) assert.ok(catalogDefault.customById.has(step), `${journey.id} step ${step}`);
    assert.ok(journey.regionIds.length >= 4, `${journey.id} should span at least four regions`);
    const detail = catalogDefault.getJourney(journey.id);
    assert.ok(detail.steps.every((step) => step.id && step.name));
  }
  assert.equal(catalogDefault.getJourney('not-a-journey'), null);
});

test('quiz covers every custom and every answer resolves correctly', () => {
  const rawQuiz = loadCatalog({ validate: false }).quiz;
  assert.equal(rawQuiz.length, 40);
  const covered = new Set(rawQuiz.map((question) => question.customId));
  assert.equal(covered.size, 40, 'every custom should have at least one quiz question');
  for (const question of rawQuiz) {
    assert.equal(question.options.length, 4);
    assert.ok(question.correctIndex >= 0 && question.correctIndex <= 3);
    assert.ok(question.explanation.length > 30);
    assert.equal(new Set(question.options).size, 4);
  }
  const byId = new Map(rawQuiz.map((question) => [question.id, question]));

  for (let attempt = 0; attempt < 15; attempt += 1) {
    const questions = catalogDefault.listQuiz({ count: 8 });
    assert.equal(questions.length, 8);
    assert.equal(new Set(questions.map((question) => question.id)).size, 8);
    for (const question of questions) {
      const original = byId.get(question.id);
      assert.equal(question.options.length, 4);
      assert.equal(question.options[question.correctIndex], original.options[original.correctIndex]);
      assert.deepEqual([...question.options].sort(), [...original.options].sort());
    }
  }

  const southAsia = catalogDefault.listQuiz({ region: 'south-asia', count: 20 });
  assert.equal(southAsia.length, 5);
  assert.ok(southAsia.every((question) => question.regionId === 'south-asia'));

  const all = catalogDefault.listQuiz({ count: 99 });
  assert.equal(all.length, 40);
  const distribution = new Map();
  for (const question of all) distribution.set(question.correctIndex, (distribution.get(question.correctIndex) ?? 0) + 1);
  assert.ok(distribution.size >= 3, 'answers should not always land in the same slot');
});

test('scenarios, glossary and etiquette data are complete', () => {
  assert.equal(catalogDefault.scenarios.length, 8);
  for (const scenario of catalogDefault.scenarios) {
    assert.ok(catalogDefault.customById.has(scenario.customId));
    assert.equal(scenario.options.length, 3);
    assert.ok(scenario.correctIndex >= 0 && scenario.correctIndex < 3);
  }
  assert.equal(catalogDefault.glossary.length, 42);
  assert.equal(new Set(catalogDefault.glossary.map((entry) => entry.term.toLowerCase())).size, 42);
  for (const entry of catalogDefault.glossary) {
    assert.ok(catalogDefault.regionById.has(entry.regionId));
    assert.ok(catalogDefault.customById.has(entry.customId));
    assert.ok(entry.definition.length > 30);
  }
  const terms = catalogDefault.listGlossary({ q: 'henna' });
  assert.ok(terms.length >= 1);
  assert.ok(terms.every((entry) => /henna/i.test(`${entry.term} ${entry.definition}`)));
  assert.ok(catalogDefault.listGlossary({ region: 'africa' }).every((entry) => entry.regionId === 'africa'));
  assert.equal(catalogDefault.getEtiquetteGuides().length, 8);
});

test('custom filtering, search and detail views work', () => {
  assert.equal(catalogDefault.listCustoms().length, 40);
  assert.equal(catalogDefault.listCustoms({ region: 'east-asia' }).length, 5);
  assert.ok(catalogDefault.listCustoms({ region: 'east-asia' }).every((custom) => custom.regionId === 'east-asia'));

  const ceremonies = catalogDefault.listCustoms({ stage: 'ceremony' });
  assert.ok(ceremonies.length >= 8);
  assert.ok(ceremonies.every((custom) => custom.stage === 'ceremony'));

  const union = catalogDefault.listCustoms({ theme: 'Union' });
  assert.ok(union.length >= 5);
  assert.ok(union.every((custom) => custom.themes.includes('Union')));

  const tea = catalogDefault.listCustoms({ q: 'tea' });
  assert.ok(tea.some((custom) => custom.id === 'jing-cha'));
  assert.ok(tea.every((custom) => JSON.stringify(catalogDefault.customById.get(custom.id)).toLowerCase().includes('tea')));

  const none = catalogDefault.listCustoms({ q: 'zzzz-no-such-custom' });
  assert.equal(none.length, 0);

  const detail = catalogDefault.getCustom('saptapadi');
  assert.equal(detail.region.id, 'south-asia');
  assert.equal(detail.relatedCustoms.length, 3);
  assert.ok(detail.relatedCustoms.every((custom) => custom.id && custom.region));
  assert.ok(Array.isArray(detail.journeys));
  assert.ok(detail.journeys.length >= 1);
  assert.equal(catalogDefault.getCustom('missing-custom'), null);
});

test('region detail bundles customs, etiquette, journeys and glossary', () => {
  const region = catalogDefault.getRegion('pacific');
  assert.equal(region.customs.length, 5);
  assert.equal(region.etiquette.regionId, 'pacific');
  assert.ok(region.journeys.length >= 1);
  assert.ok(region.glossary.length >= 1);
  assert.equal(catalogDefault.getRegion('atlantis'), null);
});

test('bundle and meta provide everything the client needs', () => {
  const bundle = catalogDefault.bundle();
  assert.equal(bundle.meta.name, 'Aisle Academy');
  assert.equal(bundle.meta.counts.customs, 40);
  assert.equal(bundle.regions.length, 8);
  assert.equal(bundle.stages.length, 5);
  assert.equal(bundle.themes.length, 8);
  assert.equal(bundle.customs.length, 40);
  assert.equal(bundle.customs[0].region.id, bundle.customs[0].regionId);
  assert.equal(bundle.customs[0].stageName.length > 0, true);
  assert.equal(bundle.journeys.length, 6);
  assert.ok(bundle.journeys.every((journey) => journey.stepCards.length === journey.steps.length));
  assert.equal(bundle.quiz.length, 40);
  assert.equal(bundle.scenarios.length, 8);
  assert.equal(bundle.glossary.length, 42);
  assert.equal(bundle.etiquette.length, 8);
  assert.ok(catalogDefault.listJourneys().every((journey) => !('stepCards' in journey) && Array.isArray(journey.regions) && journey.regions.length >= 4));

  const meta = catalogDefault.meta();
  assert.equal(meta.slug, 'aisle-academy');
  assert.equal(meta.regions.length, 8);
  assert.ok(meta.regions.every((region) => region.customCount === 5 && region.name && region.motif));
  assert.equal(meta.stages.length, 5);
  assert.equal(meta.themes.length, 8);
});

test('catalogue validation catches broken data', () => {
  const raw = loadCatalog({ validate: false });
  const broken = structuredClone(raw);
  broken.customs[0].related = ['not-a-custom', 'also-missing', 'another-missing'];
  broken.customs[1].regionId = 'mars';
  broken.journeys[0].steps.push('ghost-step');
  broken.quiz[0].correctIndex = 7;
  const errors = validateCatalogData(broken);
  assert.ok(errors.some((message) => /unknown related custom/.test(message)));
  assert.ok(errors.some((message) => /unknown region/.test(message)));
  assert.ok(errors.some((message) => /unknown step/.test(message)));
  assert.ok(errors.some((message) => /correctIndex/.test(message)));
  assert.throws(() => createCatalog(broken), /Catalog validation failed/);
  assert.deepEqual(validateCatalogData(raw), []);
});
