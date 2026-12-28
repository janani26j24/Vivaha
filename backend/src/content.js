import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
export const defaultDataDir = path.join(moduleDir, 'data');

export class ValidationError extends Error {
  constructor(problems) {
    super(`Invalid content data:\n- ${problems.join('\n- ')}`);
    this.name = 'ValidationError';
    this.problems = problems;
  }
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isStringArray(value, { min = 1 } = {}) {
  return Array.isArray(value) && value.length >= min && value.every(isNonEmptyString);
}

export class AtlasContent {
  constructor({ regions, categories, customs, journeys, glossary, etiquette }) {
    this.regions = regions;
    this.categories = categories;
    this.customs = customs;
    this.journeys = journeys;
    this.glossary = [...glossary].sort((a, b) => a.term.localeCompare(b.term, 'en'));
    this.etiquette = etiquette;

    this.regionById = new Map(regions.map((region) => [region.id, region]));
    this.categoryById = new Map(categories.map((category) => [category.id, category]));
    this.customById = new Map(customs.map((custom) => [custom.id, custom]));
    this.journeyById = new Map(journeys.map((journey) => [journey.id, journey]));
    this.glossaryById = new Map(this.glossary.map((entry) => [entry.id, entry]));
    this.etiquetteByRegion = new Map(etiquette.map((entry) => [entry.region, entry]));

    this.validate();

    this.customsByRegion = new Map(regions.map((region) => [region.id, []]));
    for (const custom of customs) this.customsByRegion.get(custom.region).push(custom);

    this.glossaryByCustom = new Map();
    for (const entry of this.glossary) {
      if (!this.glossaryByCustom.has(entry.customId)) this.glossaryByCustom.set(entry.customId, []);
      this.glossaryByCustom.get(entry.customId).push(entry);
    }

    this.journeysByCustom = new Map();
    for (const journey of journeys) {
      for (const customId of journey.steps) {
        if (!this.journeysByCustom.has(customId)) this.journeysByCustom.set(customId, []);
        this.journeysByCustom.get(customId).push(journey);
      }
    }
  }

  validate() {
    const problems = [];
    const checkUniqueIds = (label, items) => {
      const seen = new Set();
      for (const item of items) {
        if (!isNonEmptyString(item?.id)) {
          problems.push(`${label}: an entry is missing an id.`);
          continue;
        }
        if (seen.has(item.id)) problems.push(`${label}: duplicate id "${item.id}".`);
        seen.add(item.id);
      }
    };

    checkUniqueIds('regions', this.regions);
    checkUniqueIds('categories', this.categories);
    checkUniqueIds('customs', this.customs);
    checkUniqueIds('journeys', this.journeys);
    checkUniqueIds('glossary', this.glossary);

    for (const region of this.regions) {
      for (const field of ['name', 'tagline', 'description', 'countries', 'color']) {
        if (!isNonEmptyString(region[field])) problems.push(`region "${region.id}" is missing ${field}.`);
      }
    }

    for (const category of this.categories) {
      for (const field of ['label', 'blurb']) {
        if (!isNonEmptyString(category[field])) problems.push(`category "${category.id}" is missing ${field}.`);
      }
    }

    for (const custom of this.customs) {
      for (const field of ['name', 'altName', 'origin', 'summary', 'what', 'how', 'why', 'guestTip']) {
        if (!isNonEmptyString(custom[field])) problems.push(`custom "${custom.id}" is missing ${field}.`);
      }
      if (!this.regionById.has(custom.region)) {
        problems.push(`custom "${custom.id}" references unknown region "${custom.region}".`);
      }
      if (!this.categoryById.has(custom.category)) {
        problems.push(`custom "${custom.id}" references unknown category "${custom.category}".`);
      }
      if (!isStringArray(custom.dos, { min: 2 })) {
        problems.push(`custom "${custom.id}" needs at least 2 "dos" tips.`);
      }
      if (!isStringArray(custom.donts, { min: 2 })) {
        problems.push(`custom "${custom.id}" needs at least 2 "donts" tips.`);
      }
      if (!isStringArray(custom.related, { min: 1 })) {
        problems.push(`custom "${custom.id}" needs at least one related custom.`);
      } else {
        for (const relatedId of custom.related) {
          if (relatedId === custom.id) problems.push(`custom "${custom.id}" lists itself as related.`);
          else if (!this.customById.has(relatedId)) problems.push(`custom "${custom.id}" relates to unknown custom "${relatedId}".`);
        }
      }
    }

    for (const journey of this.journeys) {
      for (const field of ['title', 'blurb']) {
        if (!isNonEmptyString(journey[field])) problems.push(`journey "${journey.id}" is missing ${field}.`);
      }
      if (!this.regionById.has(journey.region)) {
        problems.push(`journey "${journey.id}" references unknown region "${journey.region}".`);
      }
      if (!isStringArray(journey.steps, { min: 1 })) {
        problems.push(`journey "${journey.id}" needs at least one step.`);
      } else {
        if (new Set(journey.steps).size !== journey.steps.length) {
          problems.push(`journey "${journey.id}" repeats a step.`);
        }
        for (const stepId of journey.steps) {
          if (!this.customById.has(stepId)) problems.push(`journey "${journey.id}" references unknown custom "${stepId}".`);
        }
      }
    }

    for (const entry of this.glossary) {
      for (const field of ['term', 'meaning']) {
        if (!isNonEmptyString(entry[field])) problems.push(`glossary "${entry.id}" is missing ${field}.`);
      }
      if (!this.regionById.has(entry.region)) {
        problems.push(`glossary "${entry.id}" references unknown region "${entry.region}".`);
      }
      if (!this.customById.has(entry.customId)) {
        problems.push(`glossary "${entry.id}" references unknown custom "${entry.customId}".`);
      }
    }

    const etiquetteRegions = new Set();
    for (const entry of this.etiquette) {
      if (!this.regionById.has(entry.region)) {
        problems.push(`etiquette references unknown region "${entry.region}".`);
        continue;
      }
      if (etiquetteRegions.has(entry.region)) problems.push(`etiquette repeats region "${entry.region}".`);
      etiquetteRegions.add(entry.region);
      if (!isNonEmptyString(entry.note)) problems.push(`etiquette for "${entry.region}" is missing a note.`);
      if (!isStringArray(entry.dos, { min: 2 })) problems.push(`etiquette for "${entry.region}" needs at least 2 dos.`);
      if (!isStringArray(entry.donts, { min: 2 })) problems.push(`etiquette for "${entry.region}" needs at least 2 donts.`);
    }
    for (const region of this.regions) {
      if (!etiquetteRegions.has(region.id)) problems.push(`region "${region.id}" has no etiquette entry.`);
    }

    if (problems.length > 0) throw new ValidationError(problems);
  }

  get meta() {
    const etiquetteTips = this.etiquette.reduce((total, entry) => total + entry.dos.length + entry.donts.length, 0);
    return {
      name: 'RitualAtlas',
      counts: {
        regions: this.regions.length,
        customs: this.customs.length,
        journeys: this.journeys.length,
        glossary: this.glossary.length,
        etiquetteTips,
      },
      regions: this.regions.map((region) => ({
        id: region.id,
        name: region.name,
        color: region.color,
        customs: this.customsByRegion.get(region.id).length,
      })),
      categories: this.categories.map((category) => ({
        id: category.id,
        label: category.label,
        customs: this.customs.filter((custom) => custom.category === category.id).length,
      })),
      allRegions: 'All regions',
      allCategories: 'All categories',
    };
  }

  get atlas() {
    return {
      meta: this.meta,
      regions: this.regions,
      categories: this.categories,
      customs: this.customs,
      journeys: this.listJourneys(),
      glossary: this.glossary,
      etiquette: this.etiquette,
    };
  }

  listRegions() {
    return this.regions.map((region) => {
      const journey = this.journeys.find((item) => item.region === region.id);
      return {
        ...region,
        customCount: this.customsByRegion.get(region.id).length,
        journeyId: journey?.id ?? null,
      };
    });
  }

  listJourneys() {
    return this.journeys.map((journey) => {
      const region = this.regionById.get(journey.region);
      return {
        ...journey,
        regionName: region.name,
        regionColor: region.color,
        stepCount: journey.steps.length,
      };
    });
  }

  listCustoms({ region = null, category = null, q = '' } = {}) {
    const query = normalizeText(q).trim();
    return this.customs.filter((custom) => {
      if (region && custom.region !== region) return false;
      if (category && custom.category !== category) return false;
      if (!query) return true;
      const haystack = normalizeText(
        [
          custom.name,
          custom.altName,
          custom.origin,
          custom.summary,
          custom.what,
          custom.how,
          custom.why,
          custom.guestTip,
          region ? '' : this.regionById.get(custom.region)?.name,
        ].join(' '),
      );
      return haystack.includes(query);
    });
  }

  listGlossary({ q = '', region = null } = {}) {
    const query = normalizeText(q).trim();
    return this.glossary.filter((entry) => {
      if (region && entry.region !== region) return false;
      if (!query) return true;
      return normalizeText(`${entry.term} ${entry.meaning}`).includes(query);
    });
  }

  regionView(id) {
    const region = this.regionById.get(id);
    if (!region) return null;
    const journey = this.journeys.find((item) => item.region === id) ?? null;
    return {
      region,
      customs: this.customsByRegion.get(id),
      etiquette: this.etiquetteByRegion.get(id) ?? null,
      glossary: this.glossary.filter((entry) => entry.region === id),
      journey: journey ? this.listJourneys().find((item) => item.id === journey.id) : null,
    };
  }

  customView(id) {
    const custom = this.customById.get(id);
    if (!custom) return null;
    return {
      custom,
      region: this.regionById.get(custom.region),
      category: this.categoryById.get(custom.category),
      related: custom.related.map((relatedId) => this.customById.get(relatedId)),
      glossary: this.glossaryByCustom.get(id) ?? [],
      journeys: (this.journeysByCustom.get(id) ?? []).map((journey) => ({
        id: journey.id,
        title: journey.title,
        region: journey.region,
        stepIndex: journey.steps.indexOf(id) + 1,
        totalSteps: journey.steps.length,
      })),
    };
  }

  journeyView(id) {
    const journey = this.journeyById.get(id);
    if (!journey) return null;
    return {
      journey: this.listJourneys().find((item) => item.id === id),
      region: this.regionById.get(journey.region),
      steps: journey.steps.map((customId, index) => ({
        index: index + 1,
        custom: this.customById.get(customId),
      })),
    };
  }
}

export function loadContent(dataDir = defaultDataDir) {
  const regions = readJson(path.join(dataDir, 'regions.json'));
  const categories = readJson(path.join(dataDir, 'categories.json'));
  const journeys = readJson(path.join(dataDir, 'journeys.json'));
  const glossary = readJson(path.join(dataDir, 'glossary.json'));
  const etiquette = readJson(path.join(dataDir, 'etiquette.json'));
  const customsDir = path.join(dataDir, 'customs');
  const customs = fs
    .readdirSync(customsDir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .flatMap((name) => readJson(path.join(customsDir, name)));

  return new AtlasContent({ regions, categories, customs, journeys, glossary, etiquette });
}
