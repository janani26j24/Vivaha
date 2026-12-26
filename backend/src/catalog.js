import fs from 'node:fs';

function loadJson(name) {
  const file = new URL(`./data/${name}`, import.meta.url);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export const ALL_REGIONS = 'All regions';
export const ALL_CATEGORIES = 'All categories';

const customs = Object.freeze(loadJson('customs.json'));
const quizQuestions = Object.freeze(loadJson('quiz_questions.json'));
const customsById = new Map(customs.map((custom) => [custom.id, custom]));
const regions = Object.freeze([...new Set(customs.map((custom) => custom.region))]);
const categories = Object.freeze([...new Set(customs.map((custom) => custom.category))]);

export const catalog = Object.freeze({
  customs,
  quizQuestions,
  regions,
  categories,
  allRegions: ALL_REGIONS,
  allCategories: ALL_CATEGORIES,

  getCustom(id) {
    return customsById.get(id) ?? null;
  },

  hasRegion(region) {
    return region === ALL_REGIONS || regions.includes(region);
  },

  hasCategory(category) {
    return category === ALL_CATEGORIES || categories.includes(category);
  },

  filterCustoms({ region, category, query } = {}) {
    const needle = (query ?? '').trim().toLowerCase();
    return customs.filter((custom) => {
      if (region && region !== ALL_REGIONS && custom.region !== region) return false;
      if (category && category !== ALL_CATEGORIES && custom.category !== category) return false;
      if (needle) {
        const haystack = [
          custom.title,
          custom.culture,
          custom.region,
          custom.category,
          custom.summary,
          custom.meaning,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  },

  questionsForRegion(region) {
    if (!region || region === ALL_REGIONS) return quizQuestions.slice();
    return quizQuestions.filter((question) => {
      const custom = customsById.get(question.customId);
      return custom !== undefined && custom.region === region;
    });
  },
});
