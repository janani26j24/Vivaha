import assert from 'node:assert/strict';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app.js';
import { ProgressStore } from '../src/progress-store.js';

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vivaha-api-'));
let fileCounter = 0;

function tempFile(name) {
  fileCounter += 1;
  return path.join(tempRoot, `${fileCounter}-${name}`);
}

after(() => {
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

async function withServer(options, run) {
  const app = createApp({ progressFile: tempFile('progress.json'), ...options });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    server.close();
    server.closeAllConnections?.();
    await once(server, 'close');
  }
}

async function getJson(url, init) {
  const response = await fetch(url, init);
  const body = response.status === 204 ? null : await response.json();
  return { status: response.status, body };
}

function postJson(url, payload) {
  return getJson(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

describe('health and meta', () => {
  it('reports health with content counts', async () => {
    await withServer({}, async (base) => {
      const { status, body } = await getJson(`${base}/api/health`);
      assert.equal(status, 200);
      assert.equal(body.status, 'ok');
      assert.equal(body.customs, 32);
      assert.equal(body.quizQuestions, 26);
    });
  });

  it('lists regions, categories and per-region counts', async () => {
    await withServer({}, async (base) => {
      const { status, body } = await getJson(`${base}/api/meta`);
      assert.equal(status, 200);
      assert.deepEqual(body.regions, [
        'South Asia',
        'East Asia',
        'Middle East & Central Asia',
        'Europe',
        'Africa',
        'Americas',
        'Pacific',
      ]);
      assert.equal(body.categories.length, 6);
      assert.equal(body.allRegions, 'All regions');
      assert.equal(body.allCategories, 'All categories');
      assert.equal(body.counts.customs, 32);
      assert.equal(body.counts.quizQuestions, 26);
      assert.equal(body.counts.byRegion.Europe, 5);
      assert.equal(body.counts.byRegion['East Asia'], 5);
    });
  });
});

describe('customs API', () => {
  it('returns every custom with the expected fields', async () => {
    await withServer({}, async (base) => {
      const { status, body } = await getJson(`${base}/api/customs`);
      assert.equal(status, 200);
      assert.equal(body.length, 32);
      assert.equal(new Set(body.map((custom) => custom.id)).size, 32);
      for (const custom of body) {
        assert.equal(typeof custom.title, 'string');
        assert.equal(typeof custom.region, 'string');
        assert.equal(typeof custom.culture, 'string');
        assert.equal(typeof custom.category, 'string');
        assert.equal(typeof custom.summary, 'string');
        assert.equal(typeof custom.meaning, 'string');
        assert.ok(Array.isArray(custom.howItIsPracticed) && custom.howItIsPracticed.length > 0);
        assert.ok(Array.isArray(custom.etiquette) && custom.etiquette.length > 0);
        assert.ok(Array.isArray(custom.relatedIds));
      }
    });
  });

  it('filters by region, category and search text', async () => {
    await withServer({}, async (base) => {
      const europe = await getJson(`${base}/api/customs?region=Europe`);
      assert.equal(europe.status, 200);
      assert.equal(europe.body.length, 5);
      assert.ok(europe.body.every((custom) => custom.region === 'Europe'));

      const all = await getJson(`${base}/api/customs?region=All%20regions`);
      assert.equal(all.body.length, 32);

      const attire = await getJson(`${base}/api/customs?category=Attire%20%26%20symbols`);
      assert.equal(attire.status, 200);
      assert.equal(attire.body.length, 4);
      assert.ok(attire.body.every((custom) => custom.category === 'Attire & symbols'));

      const henna = await getJson(`${base}/api/customs?q=henna&region=South%20Asia`);
      assert.equal(henna.status, 200);
      assert.ok(henna.body.some((custom) => custom.id === 'mehndi'));
      assert.ok(henna.body.every((custom) => custom.region === 'South Asia'));

      const nothing = await getJson(`${base}/api/customs?q=zzzznotfound`);
      assert.equal(nothing.status, 200);
      assert.deepEqual(nothing.body, []);
    });
  });

  it('rejects unknown region and category filters', async () => {
    await withServer({}, async (base) => {
      const region = await getJson(`${base}/api/customs?region=Atlantis`);
      assert.equal(region.status, 400);
      assert.match(region.body.error, /Unknown region/);

      const category = await getJson(`${base}/api/customs?category=Snacks`);
      assert.equal(category.status, 400);
      assert.match(category.body.error, /Unknown category/);

      const repeated = await getJson(`${base}/api/customs?region=Europe&region=Africa`);
      assert.equal(repeated.status, 400);
    });
  });

  it('returns one custom by id or a 404', async () => {
    await withServer({}, async (base) => {
      const found = await getJson(`${base}/api/customs/haldi`);
      assert.equal(found.status, 200);
      assert.equal(found.body.id, 'haldi');
      assert.equal(found.body.title, 'Haldi Ceremony');
      assert.deepEqual(found.body.relatedIds, ['mehndi', 'baraat']);

      const missing = await getJson(`${base}/api/customs/does-not-exist`);
      assert.equal(missing.status, 404);
      assert.match(missing.body.error, /No custom/);
    });
  });
});

describe('quiz API', () => {
  it('returns the full question bank for offline caching', async () => {
    await withServer({}, async (base) => {
      const { status, body } = await getJson(`${base}/api/quiz/bank`);
      assert.equal(status, 200);
      assert.equal(body.length, 26);
      assert.equal(new Set(body.map((question) => question.id)).size, 26);
      assert.ok(body.every((question) => question.options.length === 4));
    });
  });

  it('returns five unique questions by default', async () => {
    await withServer({}, async (base) => {
      const { status, body } = await getJson(`${base}/api/quiz/questions`);
      assert.equal(status, 200);
      assert.equal(body.length, 5);
      assert.equal(new Set(body.map((question) => question.id)).size, 5);
      for (const question of body) {
        assert.equal(question.options.length, 4);
        assert.ok(question.correctIndex >= 0 && question.correctIndex < 4);
        assert.equal(typeof question.explanation, 'string');
        assert.ok(question.explanation.length > 0);
      }
    });
  });

  it('filters by region and caps at the number of available questions', async () => {
    await withServer({}, async (base) => {
      const customs = (await getJson(`${base}/api/customs`)).body;
      const regionOf = new Map(customs.map((custom) => [custom.id, custom.region]));

      const europe = await getJson(`${base}/api/quiz/questions?region=Europe`);
      assert.equal(europe.status, 200);
      assert.equal(europe.body.length, 4);
      assert.ok(europe.body.every((question) => regionOf.get(question.customId) === 'Europe'));

      const pacific = await getJson(`${base}/api/quiz/questions?region=Pacific&count=2`);
      assert.equal(pacific.status, 200);
      assert.equal(pacific.body.length, 2);
      assert.ok(pacific.body.every((question) => regionOf.get(question.customId) === 'Pacific'));

      const all = await getJson(`${base}/api/quiz/questions?count=20`);
      assert.equal(all.status, 200);
      assert.equal(all.body.length, 20);
      assert.equal(new Set(all.body.map((question) => question.id)).size, 20);
    });
  });

  it('is deterministic for a fixed random source', async () => {
    const random = () => 0;
    await withServer({ random }, async (base) => {
      const first = await getJson(`${base}/api/quiz/questions?region=Europe`);
      const second = await getJson(`${base}/api/quiz/questions?region=Europe`);
      assert.deepEqual(
        first.body.map((question) => question.id),
        second.body.map((question) => question.id),
      );
    });
  });

  it('rejects invalid query parameters', async () => {
    await withServer({}, async (base) => {
      for (const query of [
        'count=0',
        'count=21',
        'count=abc',
        'count=-3',
        'region=Mars',
        'region=Europe&region=Pacific',
      ]) {
        const { status, body } = await getJson(`${base}/api/quiz/questions?${query}`);
        assert.equal(status, 400, `expected 400 for ${query}`);
        assert.equal(typeof body.error, 'string');
      }
    });
  });
});

describe('progress API', () => {
  it('records quiz results, computes a summary and persists them', async () => {
    const progressFile = tempFile('progress.json');
    await withServer({ progressFile }, async (base) => {
      const first = await postJson(`${base}/api/progress/quiz-results`, {
        score: 4,
        total: 5,
        region: 'Europe',
      });
      assert.equal(first.status, 201);
      assert.equal(first.body.score, 4);
      assert.equal(first.body.total, 5);
      assert.equal(first.body.percent, 80);
      assert.equal(first.body.region, 'Europe');
      assert.equal(typeof first.body.id, 'string');
      assert.ok(!Number.isNaN(Date.parse(first.body.completedAt)));

      const second = await postJson(`${base}/api/progress/quiz-results`, {
        score: 3,
        total: 5,
      });
      assert.equal(second.status, 201);
      assert.equal(second.body.percent, 60);
      assert.equal(second.body.region, 'All regions');

      const list = await getJson(`${base}/api/progress/quiz-results`);
      assert.equal(list.status, 200);
      assert.equal(list.body.results.length, 2);
      assert.equal(list.body.results[0].id, second.body.id);
      assert.equal(list.body.results[1].id, first.body.id);
      assert.deepEqual(list.body.summary, { attempts: 2, bestPercent: 80, averagePercent: 70 });

      const reloaded = new ProgressStore(progressFile);
      assert.equal(reloaded.list().length, 2);
      assert.equal(reloaded.summary().bestPercent, 80);
    });
  });

  it('rejects invalid results and malformed JSON', async () => {
    await withServer({}, async (base) => {
      for (const payload of [
        { score: 6, total: 5 },
        { score: -1, total: 5 },
        { score: 2.5, total: 5 },
        { score: '4', total: 5 },
        { score: 4, total: 0 },
        { score: 4, total: 51 },
        { score: 4, total: 5, region: 'Mars' },
        { score: 4 },
        [],
      ]) {
        const { status, body } = await postJson(`${base}/api/progress/quiz-results`, payload);
        assert.equal(status, 400, `expected 400 for ${JSON.stringify(payload)}`);
        assert.equal(typeof body.error, 'string');
      }

      const malformed = await getJson(`${base}/api/progress/quiz-results`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{"score": 4,',
      });
      assert.equal(malformed.status, 400);
      assert.match(malformed.body.error, /valid JSON/);

      const remaining = await getJson(`${base}/api/progress/quiz-results`);
      assert.equal(remaining.body.results.length, 0);
    });
  });

  it('clears saved results', async () => {
    await withServer({}, async (base) => {
      await postJson(`${base}/api/progress/quiz-results`, { score: 5, total: 5 });
      const cleared = await getJson(`${base}/api/progress/quiz-results`, { method: 'DELETE' });
      assert.equal(cleared.status, 204);

      const list = await getJson(`${base}/api/progress/quiz-results`);
      assert.deepEqual(list.body.results, []);
      assert.deepEqual(list.body.summary, { attempts: 0, bestPercent: 0, averagePercent: 0 });
    });
  });
});

describe('static hosting', () => {
  it('serves the web app shell with a single-page fallback for routes', async () => {
    const frontendDir = tempFile('web');
    fs.mkdirSync(path.join(frontendDir, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(frontendDir, 'index.html'), '<html><body>Vivaha shell</body></html>');
    fs.writeFileSync(path.join(frontendDir, 'sw.js'), '// service worker');
    fs.writeFileSync(path.join(frontendDir, 'assets', 'app.js'), 'console.log("ok");');

    await withServer({ frontendDir }, async (base) => {
      const root = await fetch(`${base}/`);
      assert.equal(root.status, 200);
      assert.match(await root.text(), /Vivaha shell/);

      const asset = await fetch(`${base}/assets/app.js`);
      assert.equal(asset.status, 200);
      assert.match(await asset.text(), /console\.log/);

      const worker = await fetch(`${base}/sw.js`);
      assert.equal(worker.status, 200);
      assert.equal(worker.headers.get('cache-control'), 'no-cache');

      for (const route of ['/explore', '/custom/haldi', '/quiz?region=Europe']) {
        const deepLink = await fetch(`${base}${route}`, {
          headers: { accept: 'text/html' },
        });
        assert.equal(deepLink.status, 200, `expected shell for ${route}`);
        assert.match(await deepLink.text(), /Vivaha shell/);
      }

      const api = await getJson(`${base}/api/unknown`);
      assert.equal(api.status, 404);
      assert.equal(typeof api.body.error, 'string');

      const health = await getJson(`${base}/api/health`);
      assert.equal(health.status, 200);
    });
  });

  it('returns 404 for missing static files instead of the app shell', async () => {
    const frontendDir = tempFile('web');
    fs.mkdirSync(path.join(frontendDir, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(frontendDir, 'index.html'), '<html><body>Vivaha shell</body></html>');

    await withServer({ frontendDir }, async (base) => {
      for (const missing of ['/assets/missing.js', '/missing.css', '/icons/missing.png']) {
        const response = await fetch(`${base}${missing}`);
        assert.equal(response.status, 404, `expected 404 for ${missing}`);
        assert.doesNotMatch(await response.text(), /Vivaha shell/);
      }
    });
  });

  it('explains how to start the app when the web folder is missing', async () => {
    await withServer({ frontendDir: path.join(tempRoot, 'missing-web') }, async (base) => {
      const root = await fetch(`${base}/`);
      assert.equal(root.status, 200);
      const text = await root.text();
      assert.match(text, /Vivaha API is running/);
      assert.match(text, /npm start/);

      const missing = await fetch(`${base}/explore`);
      assert.equal(missing.status, 404);
    });
  });
});
