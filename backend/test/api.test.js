import assert from 'node:assert/strict';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

import { createApp, defaultWebDir } from '../src/app.js';

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ritualatlas-api-'));
let fileCounter = 0;

function tempFile(name) {
  fileCounter += 1;
  return path.join(tempRoot, `${fileCounter}-${name}`);
}

after(() => {
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

async function withServer(options, run) {
  const progressFile = options.progressFile ?? tempFile('progress.json');
  const server = createApp({ progressFile, ...options });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  try {
    await run(`http://127.0.0.1:${port}`, { progressFile, server });
  } finally {
    server.close();
    server.closeAllConnections?.();
    await once(server, 'close');
  }
}

async function requestJson(url, init) {
  const response = await fetch(url, init);
  const text = await response.text();
  return {
    status: response.status,
    headers: response.headers,
    body: text ? JSON.parse(text) : null,
  };
}

function sendJson(url, method, payload) {
  return requestJson(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: typeof payload === 'string' ? payload : JSON.stringify(payload),
  });
}

function validSnapshot(overrides = {}) {
  return {
    deviceId: 'device-abc-12345',
    learned: 4,
    mastered: 3,
    journeysCompleted: 1,
    streak: 2,
    ...overrides,
  };
}

describe('health, meta and atlas', () => {
  it('reports health with content counts', async () => {
    await withServer({}, async (base) => {
      const { status, body, headers } = await requestJson(`${base}/api/health`);
      assert.equal(status, 200);
      assert.match(headers.get('content-type'), /^application\/json/);
      assert.deepEqual(body, {
        status: 'ok',
        name: 'RitualAtlas API',
        customs: 40,
        regions: 8,
        journeys: 8,
        glossary: 33,
      });
    });
  });

  it('describes meta counts, regions and categories', async () => {
    await withServer({}, async (base) => {
      const { status, body } = await requestJson(`${base}/api/meta`);
      assert.equal(status, 200);
      assert.equal(body.counts.customs, 40);
      assert.equal(body.counts.etiquetteTips, 48);
      assert.equal(body.regions.length, 8);
      assert.equal(body.categories.length, 6);
      assert.equal(body.allRegions, 'All regions');
      assert.ok(body.regions.every((region) => region.customs === 5));
    });
  });

  it('serves one offline-ready atlas payload', async () => {
    await withServer({}, async (base) => {
      const { status, body } = await requestJson(`${base}/api/atlas`);
      assert.equal(status, 200);
      assert.deepEqual(
        Object.keys(body).sort(),
        ['categories', 'customs', 'etiquette', 'glossary', 'journeys', 'meta', 'regions'],
      );
      assert.equal(body.customs.length, 40);
      assert.equal(body.regions.length, 8);
      assert.equal(body.glossary.length, 33);
      assert.equal(body.journeys.length, 8);
      assert.equal(body.etiquette.length, 8);
    });
  });
});

describe('regions', () => {
  it('lists every region with counts and its journey id', async () => {
    await withServer({}, async (base) => {
      const { status, body } = await requestJson(`${base}/api/regions`);
      assert.equal(status, 200);
      assert.equal(body.regions.length, 8);
      for (const region of body.regions) {
        assert.equal(region.customCount, 5);
        assert.ok(region.journeyId);
      }
    });
  });

  it('returns a full region view', async () => {
    await withServer({}, async (base) => {
      const { status, body } = await requestJson(`${base}/api/regions/europe`);
      assert.equal(status, 200);
      assert.equal(body.region.name, 'Europe');
      assert.equal(body.customs.length, 5);
      assert.ok(body.customs.every((custom) => custom.region === 'europe'));
      assert.equal(body.etiquette.region, 'europe');
      assert.equal(body.glossary.length, 4);
      assert.equal(body.journey.id, 'european-wedding');
    });
  });

  it('returns 404 JSON for an unknown region', async () => {
    await withServer({}, async (base) => {
      const { status, body } = await requestJson(`${base}/api/regions/atlantis`);
      assert.equal(status, 404);
      assert.deepEqual(body, { error: 'Region not found.' });
    });
  });
});

describe('customs', () => {
  it('lists all customs and echoes empty filters', async () => {
    await withServer({}, async (base) => {
      const { status, body } = await requestJson(`${base}/api/customs`);
      assert.equal(status, 200);
      assert.equal(body.total, 40);
      assert.equal(body.customs.length, 40);
      assert.deepEqual(body.filters, { region: null, category: null, q: '' });
    });
  });

  it('filters by region, category and search text', async () => {
    await withServer({}, async (base) => {
      const asia = await requestJson(`${base}/api/customs?region=south-asia`);
      assert.equal(asia.body.total, 5);
      assert.ok(asia.body.customs.every((custom) => custom.region === 'south-asia'));

      const filtered = await requestJson(`${base}/api/customs?region=south-asia&category=pre-wedding`);
      assert.deepEqual(filtered.body.customs.map((custom) => custom.id), ['mehndi', 'baraat']);
      assert.deepEqual(filtered.body.filters, { region: 'south-asia', category: 'pre-wedding', q: '' });

      const search = await requestJson(`${base}/api/customs?q=${encodeURIComponent('Türkiye')}`);
      assert.deepEqual(search.body.customs.map((custom) => custom.id).sort(), ['henna_night', 'taki_toreni']);
      assert.equal(search.body.filters.q, 'Türkiye');

      const none = await requestJson(`${base}/api/customs?q=zzzz`);
      assert.deepEqual(none.body, { customs: [], total: 0, filters: { region: null, category: null, q: 'zzzz' } });
    });
  });

  it('rejects unknown region or category filters with 400', async () => {
    await withServer({}, async (base) => {
      const badRegion = await requestJson(`${base}/api/customs?region=mars`);
      assert.equal(badRegion.status, 400);
      assert.match(badRegion.body.error, /Unknown region/);

      const badCategory = await requestJson(`${base}/api/customs?category=snacks`);
      assert.equal(badCategory.status, 400);
      assert.match(badCategory.body.error, /Unknown category/);
    });
  });

  it('returns a custom detail view with related content', async () => {
    await withServer({}, async (base) => {
      const { status, body } = await requestJson(`${base}/api/customs/saptapadi`);
      assert.equal(status, 200);
      assert.equal(body.custom.id, 'saptapadi');
      assert.equal(body.region.id, 'south-asia');
      assert.equal(body.category.label, 'Ceremony');
      assert.equal(body.related.length, 3);
      assert.ok(body.glossary.some((entry) => entry.id === 'saptapadi'));
      assert.equal(body.journeys.length, 1);
      assert.equal(body.journeys[0].id, 'south-asian-wedding');
      assert.equal(body.journeys[0].stepIndex, 3);
    });
  });

  it('returns 404 for an unknown custom', async () => {
    await withServer({}, async (base) => {
      const { status, body } = await requestJson(`${base}/api/customs/does-not-exist`);
      assert.equal(status, 404);
      assert.deepEqual(body, { error: 'Custom not found.' });
    });
  });
});

describe('journeys, glossary and etiquette', () => {
  it('lists journeys and returns the ordered journey view', async () => {
    await withServer({}, async (base) => {
      const list = await requestJson(`${base}/api/journeys`);
      assert.equal(list.status, 200);
      assert.equal(list.body.journeys.length, 8);
      assert.ok(list.body.journeys.every((journey) => journey.stepCount >= 4 && journey.regionName));

      const detail = await requestJson(`${base}/api/journeys/pacific-wedding`);
      assert.equal(detail.status, 200);
      assert.equal(detail.body.region.id, 'pacific');
      assert.equal(detail.body.steps.length, 5);
      assert.equal(detail.body.steps[0].custom.id, 'powhiri');
      assert.equal(detail.body.steps[0].index, 1);
      assert.equal(detail.body.journey.title, 'A Pacific Wedding');
    });
  });

  it('returns 404 for an unknown journey', async () => {
    await withServer({}, async (base) => {
      const { status, body } = await requestJson(`${base}/api/journeys/nowhere`);
      assert.equal(status, 404);
      assert.deepEqual(body, { error: 'Journey not found.' });
    });
  });

  it('lists sorted glossary terms and supports search and region filters', async () => {
    await withServer({}, async (base) => {
      const all = await requestJson(`${base}/api/glossary`);
      assert.equal(all.status, 200);
      assert.equal(all.body.total, 33);
      const terms = all.body.glossary.map((entry) => entry.term);
      assert.deepEqual(terms, [...terms].sort((a, b) => a.localeCompare(b, 'en')));

      const search = await requestJson(`${base}/api/glossary?q=kava`);
      assert.ok(search.body.glossary.some((entry) => entry.id === 'yaqona'));

      const region = await requestJson(`${base}/api/glossary?region=pacific`);
      assert.equal(region.body.total, 4);

      const bad = await requestJson(`${base}/api/glossary?region=mars`);
      assert.equal(bad.status, 400);
    });
  });

  it('lists etiquette guides for every region', async () => {
    await withServer({}, async (base) => {
      const { status, body } = await requestJson(`${base}/api/etiquette`);
      assert.equal(status, 200);
      assert.equal(body.etiquette.length, 8);
      for (const entry of body.etiquette) {
        assert.ok(entry.dos.length >= 2);
        assert.ok(entry.donts.length >= 2);
        assert.ok(entry.note);
      }
    });
  });
});

describe('progress mirror', () => {
  it('starts empty, stores snapshots per device and persists to disk', async () => {
    await withServer({}, async (base, { progressFile }) => {
      const empty = await requestJson(`${base}/api/progress`);
      assert.equal(empty.status, 200);
      assert.deepEqual(empty.body, { snapshots: [], count: 0 });

      const created = await sendJson(`${base}/api/progress`, 'POST', validSnapshot());
      assert.equal(created.status, 201);
      assert.equal(created.body.snapshot.deviceId, 'device-abc-12345');
      assert.equal(created.body.snapshot.learned, 4);
      assert.ok(!Number.isNaN(Date.parse(created.body.snapshot.updatedAt)));
      assert.ok(fs.existsSync(progressFile));
      const stored = JSON.parse(fs.readFileSync(progressFile, 'utf8'));
      assert.equal(stored.snapshots['device-abc-12345'].mastered, 3);

      const updated = await sendJson(`${base}/api/progress`, 'POST', validSnapshot({ learned: 9, streak: 5 }));
      assert.equal(updated.status, 201);
      assert.equal(updated.body.snapshot.learned, 9);

      const other = await sendJson(`${base}/api/progress`, 'POST', validSnapshot({ deviceId: 'second-device-99', learned: 1 }));
      assert.equal(other.status, 201);

      const list = await requestJson(`${base}/api/progress`);
      assert.equal(list.body.count, 2);
      assert.equal(list.body.snapshots[0].learned, 1);
      assert.equal(list.body.snapshots[1].learned, 9);
      assert.equal(list.body.snapshots[1].streak, 5);
    });
  });

  it('reloads persisted snapshots in a new app instance', async () => {
    const progressFile = tempFile('shared-progress.json');
    await withServer({ progressFile }, async (base) => {
      const created = await sendJson(`${base}/api/progress`, 'POST', validSnapshot({ learned: 7 }));
      assert.equal(created.status, 201);
    });
    await withServer({ progressFile }, async (base) => {
      const list = await requestJson(`${base}/api/progress`);
      assert.equal(list.body.count, 1);
      assert.equal(list.body.snapshots[0].learned, 7);
    });
  });

  it('validates the snapshot payload', async () => {
    await withServer({}, async (base) => {
      const cases = [
        validSnapshot({ deviceId: 'short' }),
        validSnapshot({ deviceId: 'has space in it' }),
        validSnapshot({ learned: -1 }),
        validSnapshot({ mastered: 1.5 }),
        validSnapshot({ journeysCompleted: 'two' }),
        validSnapshot({ streak: 99999 }),
      ];
      for (const payload of cases) {
        const { status, body } = await sendJson(`${base}/api/progress`, 'POST', payload);
        assert.equal(status, 400, JSON.stringify(payload));
        assert.ok(body.error);
      }

      const missing = validSnapshot();
      delete missing.mastered;
      const missingResult = await sendJson(`${base}/api/progress`, 'POST', missing);
      assert.equal(missingResult.status, 400);

      const arrayBody = await sendJson(`${base}/api/progress`, 'POST', [1, 2, 3]);
      assert.equal(arrayBody.status, 400);

      const badJson = await sendJson(`${base}/api/progress`, 'POST', '{not json');
      assert.equal(badJson.status, 400);
      assert.deepEqual(badJson.body, { error: 'Request body must be valid JSON.' });

      const empty = await requestJson(`${base}/api/progress`, { method: 'POST' });
      assert.equal(empty.status, 400);

      const count = await requestJson(`${base}/api/progress`);
      assert.equal(count.body.count, 0);
    });
  });

  it('rejects oversized bodies with 413', async () => {
    await withServer({}, async (base) => {
      const payload = validSnapshot({ padding: 'x'.repeat(40 * 1024) });
      const { status, body } = await sendJson(`${base}/api/progress`, 'POST', payload);
      assert.equal(status, 413);
      assert.deepEqual(body, { error: 'Request body is too large.' });
    });
  });

  it('clears snapshots with DELETE', async () => {
    await withServer({}, async (base, { progressFile }) => {
      await sendJson(`${base}/api/progress`, 'POST', validSnapshot());
      const cleared = await requestJson(`${base}/api/progress`, { method: 'DELETE' });
      assert.equal(cleared.status, 204);
      assert.equal(cleared.body, null);
      assert.equal(fs.existsSync(progressFile), false);
      const list = await requestJson(`${base}/api/progress`);
      assert.deepEqual(list.body, { snapshots: [], count: 0 });
    });
  });
});

describe('API errors and methods', () => {
  it('returns JSON 404 for unknown API routes', async () => {
    await withServer({}, async (base) => {
      for (const route of ['/api', '/api/nope', '/api/customs/saptapadi/extra']) {
        const { status, body, headers } = await requestJson(`${base}${route}`);
        assert.equal(status, 404, route);
        assert.match(headers.get('content-type'), /^application\/json/);
        assert.deepEqual(body, { error: 'Not found.' });
      }
    });
  });

  it('returns 405 with an Allow header for unsupported methods', async () => {
    await withServer({}, async (base) => {
      const postCustoms = await requestJson(`${base}/api/customs`, { method: 'POST' });
      assert.equal(postCustoms.status, 405);
      assert.equal(postCustoms.headers.get('allow'), 'GET');
      assert.deepEqual(postCustoms.body, { error: 'Method not allowed.' });

      const putProgress = await requestJson(`${base}/api/progress`, { method: 'PUT' });
      assert.equal(putProgress.status, 405);
      assert.equal(putProgress.headers.get('allow'), 'GET, POST, DELETE');

      const deleteHealth = await requestJson(`${base}/api/health`, { method: 'DELETE' });
      assert.equal(deleteHealth.status, 405);
      assert.equal(deleteHealth.headers.get('allow'), 'GET');
    });
  });

  it('rejects malformed path encodings', async () => {
    await withServer({}, async (base) => {
      const { status, body } = await requestJson(`${base}/api/customs/%E0%A4%A`);
      assert.equal(status, 400);
      assert.deepEqual(body, { error: 'Invalid path encoding.' });
    });
  });
});

describe('static hosting', () => {
  function makeWebDir() {
    const root = fs.mkdtempSync(path.join(tempRoot, 'web-'));
    const webDir = path.join(root, 'site');
    fs.mkdirSync(path.join(webDir, 'icons'), { recursive: true });
    fs.writeFileSync(path.join(webDir, 'index.html'), '<!doctype html><title>Shell</title><h1>Shell</h1>');
    fs.writeFileSync(path.join(webDir, 'styles.css'), 'body { color: red; }');
    fs.writeFileSync(path.join(webDir, 'app.js'), 'console.log("hi");');
    fs.writeFileSync(path.join(webDir, 'sw.js'), 'self.addEventListener("install", () => {});');
    fs.writeFileSync(path.join(webDir, 'manifest.webmanifest'), '{"name":"Test"}');
    fs.writeFileSync(path.join(webDir, 'icons', 'icon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    fs.writeFileSync(path.join(webDir, 'data.json'), '{"ok":true}');
    fs.writeFileSync(path.join(root, 'secret.txt'), 'top-secret');
    return webDir;
  }

  it('serves index.html at the root with safe headers', async () => {
    await withServer({ webDir: makeWebDir() }, async (base) => {
      const response = await fetch(`${base}/`);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
      assert.equal(response.headers.get('cache-control'), 'no-cache');
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(response.headers.get('referrer-policy'), 'same-origin');
      assert.match(await response.text(), /<title>Shell<\/title>/);
    });
  });

  it('serves static files with the right content types', async () => {
    await withServer({ webDir: makeWebDir() }, async (base) => {
      const expectations = [
        ['/styles.css', 'text/css; charset=utf-8'],
        ['/app.js', 'text/javascript; charset=utf-8'],
        ['/manifest.webmanifest', 'application/manifest+json; charset=utf-8'],
        ['/icons/icon.svg', 'image/svg+xml'],
        ['/data.json', 'application/json; charset=utf-8'],
      ];
      for (const [route, contentType] of expectations) {
        const response = await fetch(`${base}${route}`);
        assert.equal(response.status, 200, route);
        assert.equal(response.headers.get('content-type'), contentType, route);
        await response.arrayBuffer();
      }
    });
  });

  it('marks sw.js as no-cache', async () => {
    await withServer({ webDir: makeWebDir() }, async (base) => {
      const response = await fetch(`${base}/sw.js`);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'no-cache');
      assert.equal(response.headers.get('content-type'), 'text/javascript; charset=utf-8');
    });
  });

  it('supports HEAD requests without a body', async () => {
    await withServer({ webDir: makeWebDir() }, async (base) => {
      const response = await fetch(`${base}/styles.css`, { method: 'HEAD' });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('content-type'), 'text/css; charset=utf-8');
      assert.ok(Number(response.headers.get('content-length')) > 0);
      assert.equal(await response.text(), '');
    });
  });

  it('falls back to the shell for extensionless HTML navigations only', async () => {
    await withServer({ webDir: makeWebDir() }, async (base) => {
      const shell = await fetch(`${base}/atlas`, { headers: { accept: 'text/html' } });
      assert.equal(shell.status, 200);
      assert.match(await shell.text(), /<title>Shell<\/title>/);

      const apiLike = await fetch(`${base}/atlas`, { headers: { accept: 'application/json' } });
      assert.equal(apiLike.status, 404);
      assert.match(apiLike.headers.get('content-type'), /^text\/plain/);

      const asset = await fetch(`${base}/missing.js`, { headers: { accept: 'text/html' } });
      assert.equal(asset.status, 404);
      assert.match(await asset.text(), /Not found\./);
    });
  });

  it('blocks directory listings and path traversal', async () => {
    await withServer({ webDir: makeWebDir() }, async (base) => {
      const dir = await fetch(`${base}/icons/`);
      assert.equal(dir.status, 404);

      const encoded = await fetch(`${base}/..%2f..%2fsecret.txt`);
      assert.equal(encoded.status, 404);
      const encodedBody = await encoded.text();
      assert.ok(!encodedBody.includes('top-secret'));
      assert.match(encodedBody, /Not found\./);

      const plain = await fetch(`${base}/../secret.txt`);
      assert.equal(plain.status, 404);
      assert.ok(!(await plain.text()).includes('top-secret'));

      const backslash = await fetch(`${base}/..%5c..%5csecret.txt`);
      assert.equal(backslash.status, 404);
    });
  });

  it('rejects non-GET methods on static files', async () => {
    await withServer({ webDir: makeWebDir() }, async (base) => {
      const response = await fetch(`${base}/index.html`, { method: 'POST' });
      assert.equal(response.status, 405);
      assert.equal(response.headers.get('allow'), 'GET, HEAD');
    });
  });

  it('explains itself when the web app directory is missing', async () => {
    const webDir = path.join(tempRoot, 'does-not-exist');
    await withServer({ webDir }, async (base) => {
      const root = await fetch(`${base}/`);
      assert.equal(root.status, 200);
      assert.match(root.headers.get('content-type'), /^text\/plain/);
      assert.match(await root.text(), /RitualAtlas API is running/);

      const health = await requestJson(`${base}/api/health`);
      assert.equal(health.status, 200);
      assert.equal(health.body.status, 'ok');
    });
  });

  it('ships the real frontend assets in the default web directory', async () => {
    for (const file of ['index.html', 'styles.css', 'app.js', 'sw.js', 'manifest.webmanifest', 'icons/favicon.svg']) {
      assert.ok(fs.existsSync(path.join(defaultWebDir, file)), `expected ${file} in ${defaultWebDir}`);
    }
    await withServer({}, async (base) => {
      const root = await fetch(`${base}/`);
      assert.equal(root.status, 200);
      assert.match(await root.text(), /RitualAtlas/);
      const sw = await fetch(`${base}/sw.js`);
      assert.equal(sw.status, 200);
      assert.equal(sw.headers.get('cache-control'), 'no-cache');
    });
  });
});
