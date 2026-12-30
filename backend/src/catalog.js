import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_DATA_DIR = fileURLToPath(new URL('./data', import.meta.url));

export const APP_INFO = {
  name: 'Aisle Academy',
  slug: 'aisle-academy',
  version: '1.0.0',
  tagline: "The world's weddings, beautifully explained.",
};

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, 'utf8'));
}

function unique(values) {
  return [...new Set(values)];
}

function normalise(value) {
  return String(value ?? '').trim().toLowerCase();
}

function shuffle(list, random = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeRegionRef(region) {
  return {
    id: region.id,
    name: region.name,
    color: region.color,
    deep: region.deep,
    accent: region.accent,
    tint: region.tint,
    motif: region.motif,
  };
}

function toCustomCard(custom, region, stage) {
  return {
    id: custom.id,
    name: custom.name,
    pronunciation: custom.pronunciation,
    translation: custom.translation,
    regionId: custom.regionId,
    region: makeRegionRef(region),
    countries: custom.countries,
    culture: custom.culture,
    stage: custom.stage,
    stageName: stage.name,
    themes: custom.themes,
    glyph: custom.glyph,
    summary: custom.summary,
    featured: Boolean(custom.featured),
  };
}

export function validateCatalogData(data) {
  const errors = [];
  const warning = (message) => errors.push(message);
  const { regions = [], stages = [], themes = [], customs = [], journeys = [], quiz = [], scenarios = [], glossary = [], etiquette = [] } = data;

  const regionIds = new Set();
  for (const region of regions) {
    if (!region.id) warning('Region is missing an id');
    if (regionIds.has(region.id)) warning(`Duplicate region id: ${region.id}`);
    regionIds.add(region.id);
    for (const key of ['name', 'kicker', 'description', 'color', 'deep', 'accent', 'tint', 'motif']) {
      if (!region[key]) warning(`Region ${region.id} is missing ${key}`);
    }
    if (!Array.isArray(region.countries) || region.countries.length === 0) warning(`Region ${region.id} needs countries`);
  }

  const stageIds = new Set(stages.map((stage) => stage.id));
  const themeIds = new Set(themes.map((theme) => theme.id));

  const customIds = new Set();
  for (const custom of customs) {
    const tag = `Custom ${custom.id || '(missing id)'}`;
    if (!custom.id) warning('A custom is missing an id');
    if (customIds.has(custom.id)) warning(`Duplicate custom id: ${custom.id}`);
    customIds.add(custom.id);
    for (const key of ['name', 'pronunciation', 'translation', 'culture', 'glyph', 'summary', 'meaning', 'funFact']) {
      if (!custom[key] || typeof custom[key] !== 'string') warning(`${tag} is missing ${key}`);
    }
    if (!regionIds.has(custom.regionId)) warning(`${tag} has unknown region ${custom.regionId}`);
    if (!stageIds.has(custom.stage)) warning(`${tag} has unknown stage ${custom.stage}`);
    if (!Array.isArray(custom.themes) || custom.themes.length < 2) warning(`${tag} needs at least two themes`);
    if (Array.isArray(custom.themes)) {
      for (const theme of custom.themes) if (!themeIds.has(theme)) warning(`${tag} has unknown theme ${theme}`);
      if (unique(custom.themes).length !== custom.themes.length) warning(`${tag} has duplicate themes`);
    }
    if (!Array.isArray(custom.countries) || custom.countries.length === 0) warning(`${tag} needs countries`);
    if (!Array.isArray(custom.how) || custom.how.length < 4) warning(`${tag} needs at least four how-it-unfolds steps`);
    if (!Array.isArray(custom.symbols) || custom.symbols.length < 3) warning(`${tag} needs at least three symbols`);
    for (const symbol of custom.symbols ?? []) {
      if (!symbol.name || !symbol.meaning) warning(`${tag} has an incomplete symbol`);
    }
    if (!Array.isArray(custom.dos) || custom.dos.length < 4) warning(`${tag} needs at least four dos`);
    if (!Array.isArray(custom.donts) || custom.donts.length < 4) warning(`${tag} needs at least four donts`);
    if (!Array.isArray(custom.related) || custom.related.length < 3) warning(`${tag} needs at least three related customs`);
    if (custom.phrase && (!custom.phrase.text || !custom.phrase.language || !custom.phrase.meaning)) warning(`${tag} has an incomplete phrase`);
  }

  for (const custom of customs) {
    for (const related of custom.related ?? []) {
      if (!customIds.has(related)) warning(`Custom ${custom.id} references unknown related custom ${related}`);
      if (related === custom.id) warning(`Custom ${custom.id} relates to itself`);
    }
    if (unique(custom.related ?? []).length !== (custom.related ?? []).length) warning(`Custom ${custom.id} has duplicate related customs`);
  }

  const journeyIds = new Set();
  for (const journey of journeys) {
    const tag = `Journey ${journey.id || '(missing id)'}`;
    if (!journey.id) warning('A journey is missing an id');
    if (journeyIds.has(journey.id)) warning(`Duplicate journey id: ${journey.id}`);
    journeyIds.add(journey.id);
    for (const key of ['title', 'kicker', 'description', 'badge', 'color']) {
      if (!journey[key]) warning(`${tag} is missing ${key}`);
    }
    if (!Number.isInteger(journey.minutes) || journey.minutes < 1) warning(`${tag} needs minutes`);
    if (!Array.isArray(journey.steps) || journey.steps.length < 4) warning(`${tag} needs at least four steps`);
    if (unique(journey.steps ?? []).length !== (journey.steps ?? []).length) warning(`${tag} has duplicate steps`);
    for (const step of journey.steps ?? []) if (!customIds.has(step)) warning(`${tag} has unknown step ${step}`);
  }

  const quizIds = new Set();
  for (const question of quiz) {
    const tag = `Question ${question.id || '(missing id)'}`;
    if (!question.id) warning('A quiz question is missing an id');
    if (quizIds.has(question.id)) warning(`Duplicate quiz id: ${question.id}`);
    quizIds.add(question.id);
    if (!customIds.has(question.customId)) warning(`${tag} has unknown custom ${question.customId}`);
    const custom = customs.find((item) => item.id === question.customId);
    if (custom && custom.regionId !== question.regionId) warning(`${tag} region does not match custom region`);
    if (!Array.isArray(question.options) || question.options.length !== 4) warning(`${tag} needs exactly four options`);
    if (!Number.isInteger(question.correctIndex) || question.correctIndex < 0 || question.correctIndex > 3) warning(`${tag} has an invalid correctIndex`);
    if (!question.question || !question.explanation) warning(`${tag} needs question and explanation text`);
    if (unique(question.options ?? []).length !== (question.options ?? []).length) warning(`${tag} has duplicate options`);
  }

  const scenarioIds = new Set();
  for (const scenario of scenarios) {
    const tag = `Scenario ${scenario.id || '(missing id)'}`;
    if (!scenario.id) warning('A scenario is missing an id');
    if (scenarioIds.has(scenario.id)) warning(`Duplicate scenario id: ${scenario.id}`);
    scenarioIds.add(scenario.id);
    if (!customIds.has(scenario.customId)) warning(`${tag} has unknown custom ${scenario.customId}`);
    if (!Array.isArray(scenario.options) || scenario.options.length !== 3) warning(`${tag} needs exactly three options`);
    if (!Number.isInteger(scenario.correctIndex) || scenario.correctIndex < 0 || scenario.correctIndex > 2) warning(`${tag} has an invalid correctIndex`);
    if (!scenario.setup || !scenario.explanation || !scenario.title) warning(`${tag} needs title, setup and explanation`);
  }

  const terms = new Set();
  for (const entry of glossary) {
    const tag = `Glossary entry ${entry.id || entry.term || '(missing)'}`;
    if (!entry.id || !entry.term || !entry.definition) warning(`${tag} is incomplete`);
    const key = normalise(entry.term);
    if (terms.has(key)) warning(`Duplicate glossary term: ${entry.term}`);
    terms.add(key);
    if (!regionIds.has(entry.regionId)) warning(`${tag} has unknown region ${entry.regionId}`);
    if (!customIds.has(entry.customId)) warning(`${tag} has unknown custom ${entry.customId}`);
  }

  const guideRegions = new Set();
  for (const guide of etiquette) {
    const tag = `Etiquette guide ${guide.regionId || '(missing)'}`;
    if (!regionIds.has(guide.regionId)) warning(`${tag} has unknown region ${guide.regionId}`);
    if (guideRegions.has(guide.regionId)) warning(`Duplicate etiquette guide for ${guide.regionId}`);
    guideRegions.add(guide.regionId);
    if (!guide.headline || !guide.intro) warning(`${tag} needs headline and intro`);
    if (!Array.isArray(guide.dos) || guide.dos.length !== 5) warning(`${tag} needs five dos`);
    if (!Array.isArray(guide.donts) || guide.donts.length !== 5) warning(`${tag} needs five donts`);
    if (!guide.phrase || !guide.phrase.text || !guide.phrase.meaning) warning(`${tag} needs a phrase`);
  }
  for (const regionId of regionIds) {
    if (!guideRegions.has(regionId)) warning(`Region ${regionId} has no etiquette guide`);
  }

  if (regions.length !== 8) warning(`Expected 8 regions, found ${regions.length}`);
  if (customs.length < 24) warning(`Expected at least 24 customs, found ${customs.length}`);
  if (journeys.length < 4) warning(`Expected at least 4 journeys, found ${journeys.length}`);
  if (quiz.length < 20) warning(`Expected at least 20 quiz questions, found ${quiz.length}`);
  for (const region of regions) {
    const count = customs.filter((custom) => custom.regionId === region.id).length;
    if (count < 3) warning(`Region ${region.id} has only ${count} customs`);
  }

  return errors;
}

function loadRawData(dataDir) {
  const customsDir = path.join(dataDir, 'customs');
  if (!existsSync(customsDir)) throw new Error(`Missing customs data directory: ${customsDir}`);
  const files = readdirSync(customsDir).filter((file) => file.endsWith('.json')).sort();
  const customs = files.flatMap((file) => {
    const rows = readJson(path.join(customsDir, file));
    if (!Array.isArray(rows)) throw new Error(`Customs file must contain an array: ${file}`);
    return rows;
  });
  return {
    regions: readJson(path.join(dataDir, 'regions.json')),
    stages: readJson(path.join(dataDir, 'stages.json')),
    themes: readJson(path.join(dataDir, 'themes.json')),
    customs,
    journeys: readJson(path.join(dataDir, 'journeys.json')),
    quiz: readJson(path.join(dataDir, 'quiz.json')),
    scenarios: readJson(path.join(dataDir, 'scenarios.json')),
    glossary: readJson(path.join(dataDir, 'glossary.json')),
    etiquette: readJson(path.join(dataDir, 'etiquette.json')),
  };
}

export function createCatalog(rawData) {
  const errors = validateCatalogData(rawData);
  if (errors.length > 0) {
    throw new Error(`Catalog validation failed:\n- ${errors.join('\n- ')}`);
  }

  const stages = [...rawData.stages];
  const stageById = new Map(stages.map((stage) => [stage.id, stage]));
  const regions = rawData.regions.map((region) => ({
    ...region,
    customCount: rawData.customs.filter((custom) => custom.regionId === region.id).length,
  }));
  const regionById = new Map(regions.map((region) => [region.id, region]));
  const themes = [...rawData.themes];
  const themeIds = new Set(themes.map((theme) => theme.id));

  const customs = rawData.customs.map((custom) => ({
    ...custom,
    region: makeRegionRef(regionById.get(custom.regionId)),
    stageName: stageById.get(custom.stage).name,
  }));
  const customById = new Map(customs.map((custom) => [custom.id, custom]));

  const journeys = rawData.journeys.map((journey) => {
    const steps = journey.steps.map((stepId) => customById.get(stepId));
    return {
      ...journey,
      stepCount: steps.length,
      regionIds: unique(steps.map((step) => step.regionId)),
      stepCards: steps.map((step) => toCustomCard(step, regionById.get(step.regionId), stageById.get(step.stage))),
    };
  });
  const journeyById = new Map(journeys.map((journey) => [journey.id, journey]));

  const quiz = rawData.quiz;
  const scenarios = rawData.scenarios;
  const glossary = rawData.glossary;
  const etiquette = regions.map((region) => {
    const guide = rawData.etiquette.find((item) => item.regionId === region.id);
    return { ...guide, region: makeRegionRef(region) };
  });
  const etiquetteByRegion = new Map(etiquette.map((guide) => [guide.regionId, guide]));

  const cardFor = (custom) => toCustomCard(custom, regionById.get(custom.regionId), stageById.get(custom.stage));

  const detailFor = (custom) => {
    const journeysForCustom = journeys
      .filter((journey) => journey.steps.includes(custom.id))
      .map((journey) => ({ id: journey.id, title: journey.title, kicker: journey.kicker, color: journey.color, stepCount: journey.stepCount }));
    return {
      ...custom,
      journeys: journeysForCustom,
      relatedCustoms: custom.related.map((id) => cardFor(customById.get(id))),
      quizCount: quiz.filter((question) => question.customId === custom.id).length,
    };
  };

  const counts = {
    customs: customs.length,
    regions: regions.length,
    stages: stages.length,
    themes: themes.length,
    journeys: journeys.length,
    quiz: quiz.length,
    scenarios: scenarios.length,
    glossary: glossary.length,
    etiquette: etiquette.length,
  };

  function listCustoms(filters = {}) {
    const region = normalise(filters.region);
    const stage = normalise(filters.stage);
    const theme = normalise(filters.theme);
    const query = normalise(filters.q);
    return customs
      .filter((custom) => !region || custom.regionId === region)
      .filter((custom) => !stage || custom.stage === stage)
      .filter((custom) => !theme || custom.themes.some((item) => normalise(item) === theme))
      .filter((custom) => {
        if (!query) return true;
        const haystack = [
          custom.name,
          custom.translation,
          custom.summary,
          custom.meaning,
          custom.culture,
          custom.region.name,
          custom.stageName,
          ...custom.countries,
          ...custom.themes,
          ...custom.symbols.map((symbol) => symbol.name),
        ]
          .join(' ')
          .toLowerCase();
        return query.split(/\s+/).every((token) => haystack.includes(token));
      })
      .map(cardFor);
  }

  function getRegion(id) {
    const region = regionById.get(id);
    if (!region) return null;
    const regionCustoms = customs.filter((custom) => custom.regionId === id).map(cardFor);
    const regionJourneys = journeys
      .filter((journey) => journey.steps.some((stepId) => customById.get(stepId).regionId === id))
      .map((journey) => ({ id: journey.id, title: journey.title, kicker: journey.kicker, color: journey.color, stepCount: journey.stepCount }));
    return {
      ...region,
      customs: regionCustoms,
      etiquette: etiquetteByRegion.get(id) ?? null,
      journeys: regionJourneys,
      glossary: glossary.filter((entry) => entry.regionId === id),
    };
  }

  function getCustom(id) {
    const custom = customById.get(id);
    return custom ? detailFor(custom) : null;
  }

  function getJourney(id) {
    const journey = journeyById.get(id);
    if (!journey) return null;
    return { ...journey, steps: journey.stepCards };
  }

  function listJourneys() {
    return journeys.map(({ stepCards, ...journey }) => ({
      ...journey,
      regions: journey.regionIds.map((id) => regionById.get(id).name),
    }));
  }

  function listQuiz({ region, count = 5, random = Math.random } = {}) {
    const regionId = normalise(region);
    const pool = regionId ? quiz.filter((question) => question.regionId === regionId) : quiz;
    const safeCount = Math.max(1, Math.min(Number(count) || 5, pool.length || 1));
    return shuffle(pool, random)
      .slice(0, Math.min(safeCount, pool.length))
      .map((question) => {
        const options = shuffle(
          question.options.map((text, index) => ({ text, correct: index === question.correctIndex })),
          random,
        );
        return {
          id: question.id,
          customId: question.customId,
          regionId: question.regionId,
          question: question.question,
          options: options.map((option) => option.text),
          correctIndex: options.findIndex((option) => option.correct),
          explanation: question.explanation,
        };
      });
  }

  function listGlossary({ region, q } = {}) {
    const regionId = normalise(region);
    const query = normalise(q);
    return glossary
      .filter((entry) => !regionId || entry.regionId === regionId)
      .filter((entry) => !query || `${entry.term} ${entry.definition}`.toLowerCase().includes(query))
      .sort((a, b) => a.term.localeCompare(b.term));
  }

  function bundle() {
    return {
      meta: {
        ...APP_INFO,
        counts,
        generatedAt: new Date().toISOString(),
      },
      regions,
      stages,
      themes,
      customs,
      journeys,
      quiz,
      scenarios,
      glossary,
      etiquette,
    };
  }

  function meta() {
    return {
      ...APP_INFO,
      counts,
      regions: regions.map((region) => ({
        id: region.id,
        name: region.name,
        kicker: region.kicker,
        description: region.description,
        countries: region.countries,
        color: region.color,
        deep: region.deep,
        accent: region.accent,
        tint: region.tint,
        motif: region.motif,
        customCount: region.customCount,
      })),
      stages,
      themes,
    };
  }

  return {
    info: APP_INFO,
    counts,
    regions,
    stages,
    themes,
    customs,
    journeys,
    quiz,
    scenarios,
    glossary,
    etiquette,
    regionById,
    customById,
    journeyById,
    stageById,
    themeIds,
    cardFor,
    listCustoms,
    getRegion,
    getCustom,
    getJourney,
    listJourneys,
    listQuiz,
    listGlossary,
    meta,
    bundle,
    getEtiquette: (regionId) => etiquetteByRegion.get(regionId) ?? null,
    getEtiquetteGuides: () => etiquette,
  };
}

export function loadCatalog({ dataDir = DEFAULT_DATA_DIR, validate = true } = {}) {
  const raw = loadRawData(dataDir);
  if (!validate) return raw;
  return createCatalog(raw);
}

const defaultCatalog = loadCatalog();

export default defaultCatalog;
