import { readFileSync } from 'node:fs';
import { join } from 'node:path';

function readJson(dataDir, filename) {
  return JSON.parse(readFileSync(join(dataDir, filename), 'utf8'));
}

export function loadCatalog(dataDir) {
  const regions = readJson(dataDir, 'regions.json');
  const stages = readJson(dataDir, 'stages.json');
  const categories = readJson(dataDir, 'categories.json');
  const traditions = readJson(dataDir, 'traditions.json');
  const ceremonyGuides = readJson(dataDir, 'ceremony_guides.json');
  const quizzes = readJson(dataDir, 'quizzes.json');
  const scenarios = readJson(dataDir, 'scenarios.json');

  const regionIds = new Set();
  for (const r of regions) {
    if (!r.id || regionIds.has(r.id)) {
      throw new Error(`Invalid or duplicate region id: ${r.id}`);
    }
    regionIds.add(r.id);
  }

  const stageIds = new Set();
  for (const s of stages) {
    if (!s.id || stageIds.has(s.id)) {
      throw new Error(`Invalid or duplicate stage id: ${s.id}`);
    }
    stageIds.add(s.id);
  }

  const categoryIds = new Set();
  for (const c of categories) {
    if (!c.id || categoryIds.has(c.id)) {
      throw new Error(`Invalid or duplicate category id: ${c.id}`);
    }
    categoryIds.add(c.id);
  }

  const traditionMap = new Map();
  for (const t of traditions) {
    if (!t.id || traditionMap.has(t.id)) {
      throw new Error(`Invalid or duplicate tradition id: ${t.id}`);
    }
    if (!regionIds.has(t.regionId)) {
      throw new Error(`Tradition "${t.id}" references unknown region "${t.regionId}"`);
    }
    if (!stageIds.has(t.stageId)) {
      throw new Error(`Tradition "${t.id}" references unknown stage "${t.stageId}"`);
    }
    if (!categoryIds.has(t.categoryId)) {
      throw new Error(`Tradition "${t.id}" references unknown category "${t.categoryId}"`);
    }
    if (!Array.isArray(t.steps) || t.steps.length === 0) {
      throw new Error(`Tradition "${t.id}" must include at least one step`);
    }
    if (!Array.isArray(t.symbols) || t.symbols.length === 0) {
      throw new Error(`Tradition "${t.id}" must include at least one symbol`);
    }
    if (!t.historicalOrigin || !t.attireAndSetting) {
      throw new Error(`Tradition "${t.id}" must include historicalOrigin and attireAndSetting`);
    }
    if (!Array.isArray(t.traditionalElements) || t.traditionalElements.length === 0) {
      throw new Error(`Tradition "${t.id}" must include at least one traditionalElement`);
    }
    if (!t.guestChecklist || !t.guestChecklist.bestMoment || !t.guestChecklist.whatToWear || !t.guestChecklist.giftOrGreeting) {
      throw new Error(`Tradition "${t.id}" must include complete guestChecklist`);
    }
    traditionMap.set(t.id, t);
  }

  for (const t of traditions) {
    for (const relId of t.relatedIds || []) {
      if (!traditionMap.has(relId)) {
        throw new Error(`Tradition "${t.id}" references unknown related tradition "${relId}"`);
      }
      if (relId === t.id) {
        throw new Error(`Tradition "${t.id}" cannot relate to itself`);
      }
    }
  }

  const guideMap = new Map();
  for (const g of ceremonyGuides) {
    if (!g.id || guideMap.has(g.id)) {
      throw new Error(`Invalid or duplicate ceremony guide id: ${g.id}`);
    }
    if (!regionIds.has(g.regionId)) {
      throw new Error(`Ceremony guide "${g.id}" references unknown region "${g.regionId}"`);
    }
    if (!Array.isArray(g.steps) || g.steps.length < 3) {
      throw new Error(`Ceremony guide "${g.id}" must have at least 3 steps`);
    }
    for (const step of g.steps) {
      if (!step.title || !step.whatHappens || !step.whyItMatters || !step.guestCue) {
        throw new Error(`Ceremony guide "${g.id}" has an incomplete step`);
      }
      if (step.traditionId && !traditionMap.has(step.traditionId)) {
        throw new Error(`Ceremony guide "${g.id}" references unknown tradition "${step.traditionId}"`);
      }
    }
    guideMap.set(g.id, g);
  }

  const quizIds = new Set();
  for (const q of quizzes) {
    if (!q.id || quizIds.has(q.id)) {
      throw new Error(`Invalid or duplicate quiz id: ${q.id}`);
    }
    if (!regionIds.has(q.regionId)) {
      throw new Error(`Quiz "${q.id}" references unknown region "${q.regionId}"`);
    }
    if (!traditionMap.has(q.traditionId)) {
      throw new Error(`Quiz "${q.id}" references unknown tradition "${q.traditionId}"`);
    }
    if (!Array.isArray(q.options) || q.options.length !== 4) {
      throw new Error(`Quiz "${q.id}" must have exactly 4 options`);
    }
    if (!Number.isInteger(q.answerIndex) || q.answerIndex < 0 || q.answerIndex >= q.options.length) {
      throw new Error(`Quiz "${q.id}" has out-of-range answerIndex`);
    }
    quizIds.add(q.id);
  }

  const scenarioIds = new Set();
  for (const sc of scenarios) {
    if (!sc.id || scenarioIds.has(sc.id)) {
      throw new Error(`Invalid or duplicate scenario id: ${sc.id}`);
    }
    if (!regionIds.has(sc.regionId)) {
      throw new Error(`Scenario "${sc.id}" references unknown region "${sc.regionId}"`);
    }
    if (!traditionMap.has(sc.traditionId)) {
      throw new Error(`Scenario "${sc.id}" references unknown tradition "${sc.traditionId}"`);
    }
    if (!Array.isArray(sc.options) || sc.options.length < 2) {
      throw new Error(`Scenario "${sc.id}" must have at least 2 options`);
    }
    const bestCount = sc.options.filter((o) => o.verdict === 'best').length;
    if (bestCount !== 1) {
      throw new Error(`Scenario "${sc.id}" must have exactly one "best" option (found ${bestCount})`);
    }
    scenarioIds.add(sc.id);
  }

  const regionCounts = Object.fromEntries(regions.map((r) => [r.id, 0]));
  const stageCounts = Object.fromEntries(stages.map((s) => [s.id, 0]));
  const categoryCounts = Object.fromEntries(categories.map((c) => [c.id, 0]));
  for (const t of traditions) {
    regionCounts[t.regionId] += 1;
    stageCounts[t.stageId] += 1;
    categoryCounts[t.categoryId] += 1;
  }

  const regionsWithCounts = regions.map((r) => ({ ...r, count: regionCounts[r.id] }));
  const stagesWithCounts = stages.map((s) => ({ ...s, count: stageCounts[s.id] }));
  const categoriesWithCounts = categories.map((c) => ({ ...c, count: categoryCounts[c.id] }));

  return {
    name: 'KnotLore',
    tagline: 'Explore how the world ties the knot.',
    counts: {
      regions: regions.length,
      stages: stages.length,
      categories: categories.length,
      traditions: traditions.length,
      ceremonyGuides: ceremonyGuides.length,
      quizzes: quizzes.length,
      scenarios: scenarios.length,
    },
    regions: regionsWithCounts,
    stages: stagesWithCounts,
    categories: categoriesWithCounts,
    traditions,
    ceremonyGuides,
    quizzes,
    scenarios,
    filterTraditions({ region = '', stage = '', category = '', q = '' } = {}) {
      const needle = String(q).trim().toLowerCase();
      return traditions.filter((t) => {
        if (region && t.regionId !== region) return false;
        if (stage && t.stageId !== stage) return false;
        if (category && t.categoryId !== category) return false;
        if (!needle) return true;
        const haystack = [
          t.title,
          t.origin,
          t.literalMeaning,
          t.summary,
          t.meaning,
          t.familyRole,
          t.nuance,
          t.historicalOrigin,
          t.attireAndSetting,
          ...(t.traditionalElements || []),
          ...t.symbols.map((s) => `${s.item} ${s.meaning}`),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(needle);
      });
    },
    getTraditionDetail(id) {
      const item = traditionMap.get(id);
      if (!item) return null;
      return {
        ...item,
        region: regionsWithCounts.find((r) => r.id === item.regionId),
        stage: stagesWithCounts.find((s) => s.id === item.stageId),
        category: categoriesWithCounts.find((c) => c.id === item.categoryId),
        related: (item.relatedIds || []).map((relId) => {
          const rel = traditionMap.get(relId);
          return {
            id: rel.id,
            title: rel.title,
            origin: rel.origin,
            regionId: rel.regionId,
            stageId: rel.stageId,
          };
        }),
      };
    },
    compareTraditions(leftId, rightId) {
      const left = this.getTraditionDetail(leftId);
      const right = this.getTraditionDetail(rightId);
      if (!left || !right) return null;
      const sharedTraits = [];
      if (left.regionId === right.regionId) sharedTraits.push('Same cultural region');
      if (left.stageId === right.stageId) sharedTraits.push('Same ceremony stage');
      if (left.categoryId === right.categoryId) sharedTraits.push('Same wedding category');
      const leftWords = new Set(
        left.symbols.map((s) => s.meaning.toLowerCase()).join(' ').match(/\b[a-z]{5,}\b/g) || [],
      );
      const rightWords = new Set(
        right.symbols.map((s) => s.meaning.toLowerCase()).join(' ').match(/\b[a-z]{5,}\b/g) || [],
      );
      const themeWords = ['unity', 'harmony', 'prosperity', 'sweetness', 'family', 'respect', 'blessing', 'warmth', 'protection', 'joyful', 'peace'];
      for (const word of themeWords) {
        if (leftWords.has(word) && rightWords.has(word)) {
          sharedTraits.push(`Shared theme: ${word}`);
        }
      }
      return { left, right, sharedTraits };
    },
    getGuideDetail(id) {
      return guideMap.get(id) || null;
    },
    getQuizzes({ region = '' } = {}) {
      return region ? quizzes.filter((q) => q.regionId === region) : quizzes;
    },
    toBundle() {
      return {
        name: this.name,
        tagline: this.tagline,
        counts: this.counts,
        regions: this.regions,
        stages: this.stages,
        categories: this.categories,
        traditions: this.traditions,
        ceremonyGuides: this.ceremonyGuides,
        quizzes: this.quizzes,
        scenarios: this.scenarios,
      };
    },
  };
}
