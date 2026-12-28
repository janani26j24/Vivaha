import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { AtlasContent, ValidationError, loadContent, normalizeText } from '../src/content.js';

const content = loadContent();

function minimalData(overrides = {}) {
  const base = {
    regions: [
      {
        id: 'test-region',
        name: 'Test Region',
        tagline: 'A test tagline.',
        description: 'A test region used for validation checks.',
        countries: 'Testland',
        color: '#123456',
      },
    ],
    categories: [{ id: 'ceremony', label: 'Ceremony', blurb: 'Test category.' }],
    customs: [
      {
        id: 'test-custom',
        name: 'Test Custom',
        altName: 'Alt',
        region: 'test-region',
        origin: 'Testland',
        category: 'ceremony',
        summary: 'A summary.',
        what: 'What it is.',
        how: 'How it works.',
        why: 'Why it matters.',
        guestTip: 'A guest tip.',
        dos: ['Do this.', 'Do that.'],
        donts: ['Avoid this.', 'Avoid that.'],
        related: ['other-custom'],
      },
      {
        id: 'other-custom',
        name: 'Other Custom',
        altName: 'Other',
        region: 'test-region',
        origin: 'Testland',
        category: 'ceremony',
        summary: 'Another summary.',
        what: 'What it is.',
        how: 'How it works.',
        why: 'Why it matters.',
        guestTip: 'A guest tip.',
        dos: ['Do this.', 'Do that.'],
        donts: ['Avoid this.', 'Avoid that.'],
        related: ['test-custom'],
      },
    ],
    journeys: [
      {
        id: 'test-journey',
        region: 'test-region',
        title: 'Test Journey',
        blurb: 'A journey for tests.',
        steps: ['test-custom', 'other-custom'],
      },
    ],
    glossary: [
      {
        id: 'test-term',
        term: 'Test term',
        meaning: 'A term used in tests.',
        region: 'test-region',
        customId: 'test-custom',
      },
    ],
    etiquette: [
      { region: 'test-region', note: 'A note.', dos: ['Do one.', 'Do two.'], donts: ['Avoid one.', 'Avoid two.'] },
    ],
  };
  return { ...base, ...overrides };
}

describe('content inventory', () => {
  it('loads 8 regions, 40 customs, 8 journeys and 33 glossary terms', () => {
    assert.equal(content.regions.length, 8);
    assert.equal(content.categories.length, 6);
    assert.equal(content.customs.length, 40);
    assert.equal(content.journeys.length, 8);
    assert.equal(content.glossary.length, 33);
    assert.equal(content.etiquette.length, 8);
  });

  it('gives every region five customs, a journey and etiquette', () => {
    for (const region of content.regions) {
      const customs = content.customsByRegion.get(region.id);
      assert.equal(customs.length, 5, `${region.id} should have 5 customs`);
      assert.ok(content.etiquetteByRegion.has(region.id), `${region.id} should have etiquette`);
      const journey = content.journeys.find((item) => item.region === region.id);
      assert.ok(journey, `${region.id} should have a journey`);
      assert.ok(journey.steps.length >= 4, `${journey.id} should have at least 4 steps`);
      assert.ok(journey.steps.every((stepId) => content.customById.get(stepId).region === region.id));
    }
  });

  it('has unique ids and no self-referencing relations', () => {
    for (const custom of content.customs) {
      assert.ok(!custom.related.includes(custom.id), `${custom.id} relates to itself`);
      for (const relatedId of custom.related) {
        assert.ok(content.customById.has(relatedId), `${custom.id} -> ${relatedId}`);
      }
    }
    const regionIds = content.regions.map((region) => region.id);
    assert.deepEqual(content.etiquette.map((entry) => entry.region).sort(), [...regionIds].sort());
  });

  it('covers all six categories with at least two customs each', () => {
    for (const category of content.categories) {
      const count = content.customs.filter((custom) => custom.category === category.id).length;
      assert.ok(count >= 2, `${category.id} has only ${count} customs`);
    }
  });

  it('points glossary entries at real regions and customs', () => {
    for (const entry of content.glossary) {
      assert.ok(content.regionById.has(entry.region), `${entry.id} region`);
      assert.ok(content.customById.has(entry.customId), `${entry.id} custom`);
      assert.equal(content.customById.get(entry.customId).region, entry.region, `${entry.id} region matches custom`);
    }
  });
});

describe('meta and atlas payloads', () => {
  it('summarises counts and per-region totals', () => {
    const meta = content.meta;
    assert.equal(meta.name, 'RitualAtlas');
    assert.deepEqual(meta.counts, { regions: 8, customs: 40, journeys: 8, glossary: 33, etiquetteTips: 48 });
    assert.equal(meta.regions.length, 8);
    assert.ok(meta.regions.every((region) => region.customs === 5));
    assert.equal(meta.categories.reduce((total, category) => total + category.customs, 0), 40);
    assert.equal(meta.allRegions, 'All regions');
  });

  it('builds a self-contained atlas payload', () => {
    const atlas = content.atlas;
    assert.deepEqual(
      Object.keys(atlas).sort(),
      ['categories', 'customs', 'etiquette', 'glossary', 'journeys', 'meta', 'regions'],
    );
    assert.equal(atlas.customs.length, 40);
    assert.equal(atlas.journeys[0].regionName, 'South Asia');
    assert.ok(atlas.journeys[0].regionColor.startsWith('#'));
    assert.equal(atlas.glossary[0].term.localeCompare(atlas.glossary[1].term, 'en') <= 0, true);
  });

  it('enriches regions with counts and journey ids', () => {
    const regions = content.listRegions();
    assert.equal(regions.length, 8);
    assert.ok(regions.every((region) => region.customCount === 5 && region.journeyId));
    assert.equal(regions.find((region) => region.id === 'pacific').journeyId, 'pacific-wedding');
  });
});

describe('filtering and search', () => {
  it('filters customs by region and category', () => {
    assert.equal(content.listCustoms({ region: 'south-asia' }).length, 5);
    const preWedding = content.listCustoms({ region: 'south-asia', category: 'pre-wedding' });
    assert.deepEqual(preWedding.map((custom) => custom.id), ['mehndi', 'baraat']);
    assert.equal(content.listCustoms({ category: 'post-wedding' }).length, 4);
    assert.equal(content.listCustoms().length, 40);
  });

  it('searches customs across names and text, ignoring accents and case', () => {
    assert.deepEqual(content.listCustoms({ q: 'SAPTAPADI' }).map((custom) => custom.id), ['saptapadi']);
    assert.ok(content.listCustoms({ q: 'seven steps' }).some((custom) => custom.id === 'saptapadi'));
    assert.deepEqual(content.listCustoms({ q: 'turkiye' }).map((custom) => custom.id).sort(), ['henna_night', 'taki_toreni']);
    assert.ok(content.listCustoms({ q: 'powhiri' }).some((custom) => custom.id === 'powhiri'));
    assert.ok(content.listCustoms({ q: 'lasso' }).some((custom) => custom.id === 'el_lazo'));
    assert.equal(content.listCustoms({ q: 'zzzz-no-match' }).length, 0);
  });

  it('searches and filters the glossary', () => {
    assert.equal(content.listGlossary({ region: 'europe' }).length, 4);
    assert.ok(content.listGlossary({ q: 'kava' }).some((entry) => entry.id === 'yaqona'));
    assert.ok(content.listGlossary({ q: 'barkcloth', region: 'pacific' }).some((entry) => entry.id === 'koloa'));
    assert.equal(content.listGlossary({ q: 'zzzz-no-match' }).length, 0);
    const terms = content.glossary.map((entry) => entry.term);
    assert.deepEqual(terms, [...terms].sort((a, b) => a.localeCompare(b, 'en')));
  });

  it('normalises diacritics for search', () => {
    assert.equal(normalizeText('Pōwhiri / Türkiye / Trầu cau'), 'powhiri / turkiye / trau cau');
  });
});

describe('detail views', () => {
  it('returns a full custom view with related items, journeys and terms', () => {
    const view = content.customView('saptapadi');
    assert.equal(view.custom.name, 'Saptapadi');
    assert.equal(view.region.id, 'south-asia');
    assert.equal(view.category.label, 'Ceremony');
    assert.equal(view.related.length, 3);
    assert.ok(view.related.every((item) => item.id));
    assert.ok(view.glossary.some((entry) => entry.id === 'saptapadi'));
    assert.deepEqual(view.journeys, [
      { id: 'south-asian-wedding', title: 'A South Asian Wedding', region: 'south-asia', stepIndex: 3, totalSteps: 4 },
    ]);
    assert.equal(content.customView('missing'), null);
  });

  it('returns a region view with customs, etiquette, glossary and journey', () => {
    const view = content.regionView('pacific');
    assert.equal(view.region.name, 'Pacific');
    assert.equal(view.customs.length, 5);
    assert.equal(view.etiquette.dos.length, 3);
    assert.equal(view.glossary.length, 4);
    assert.equal(view.journey.id, 'pacific-wedding');
    assert.equal(content.regionView('missing'), null);
  });

  it('returns a journey view with ordered steps', () => {
    const view = content.journeyView('south-asian-wedding');
    assert.equal(view.region.id, 'south-asia');
    assert.deepEqual(view.steps.map((step) => [step.index, step.custom.id]), [
      [1, 'mehndi'],
      [2, 'baraat'],
      [3, 'saptapadi'],
      [4, 'vidaai'],
    ]);
    assert.equal(view.journey.stepCount, 4);
    assert.equal(content.journeyView('missing'), null);
  });
});

describe('validation', () => {
  it('accepts minimal well-formed data', () => {
    const instance = new AtlasContent(minimalData());
    assert.equal(instance.customs.length, 2);
    assert.equal(instance.listCustoms({ q: 'test' }).length, 2);
    const view = instance.customView('test-custom');
    assert.equal(view.journeys[0].stepIndex, 1);
    assert.equal(instance.regionView('test-region').journey.id, 'test-journey');
  });

  it('reports broken references and missing fields', () => {
    const data = minimalData();
    data.customs[0].region = 'unknown-region';
    data.customs[0].related = ['test-custom', 'ghost'];
    data.customs[0].dos = ['only one'];
    data.journeys[0].steps = ['test-custom', 'missing-step'];
    data.glossary[0].customId = 'missing-custom';
    delete data.etiquette[0].note;

    assert.throws(
      () => new AtlasContent(data),
      (error) => {
        assert.ok(error instanceof ValidationError);
        assert.ok(error.problems.some((problem) => problem.includes('unknown region')));
        assert.ok(error.problems.some((problem) => problem.includes('relates to unknown custom "ghost"')));
        assert.ok(error.problems.some((problem) => problem.includes('lists itself as related')));
        assert.ok(error.problems.some((problem) => problem.includes('at least 2 "dos"')));
        assert.ok(error.problems.some((problem) => problem.includes('unknown custom "missing-step"')));
        assert.ok(error.problems.some((problem) => problem.includes('glossary "test-term"')));
        assert.ok(error.problems.some((problem) => problem.includes('missing a note')));
        return true;
      },
    );
  });

  it('reports duplicate ids and missing etiquette for a region', () => {
    const data = minimalData();
    data.customs[1].id = 'test-custom';
    data.etiquette = [];
    assert.throws(
      () => new AtlasContent(data),
      (error) => {
        assert.ok(error instanceof ValidationError);
        assert.ok(error.problems.some((problem) => problem.includes('duplicate id "test-custom"')));
        assert.ok(error.problems.some((problem) => problem.includes('has no etiquette entry')));
        return true;
      },
    );
  });
});
