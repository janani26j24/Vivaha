import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { request as httpRequest } from 'node:http';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { startServer } from '../src/server.js';
import { ProgressStore } from '../src/progress-store.js';

let server;
let port;
let baseUrl;
let tempRoot;
let webDir;
let progressFile;

before(async () => {
  tempRoot = mkdtempSync(path.join(tmpdir(), 'aisle-academy-api-'));
  webDir = path.join(tempRoot, 'web');
  mkdirSync(path.join(webDir, 'fonts'), { recursive: true });
  writeFileSync(path.join(webDir, 'index.html'), '<!doctype html><title>Aisle Academy</title><main id="app">shell</main>', 'utf8');
  writeFileSync(path.join(webDir, 'app.js'), 'console.log("aisle");', 'utf8');
  writeFileSync(path.join(webDir, 'styles.css'), 'body{color:red}', 'utf8');
  writeFileSync(path.join(webDir, 'manifest.webmanifest'), '{"name":"Aisle Academy"}', 'utf8');
  writeFileSync(path.join(webDir, 'fonts', 'test.woff2'), Buffer.from([0x77, 0x4f, 0x46, 0x32]));
  writeFileSync(path.join(tempRoot, 'secret.txt'), 'TOP-SECRET-OUTSIDE-WEBROOT', 'utf8');

  progressFile = path.join(tempRoot, 'storage', 'progress.json');
  const started = await startServer({
    port: 0,
    host: '127.0.0.1',
    webDir,
    progressStore: new ProgressStore({ file: progressFile }),
    logger: { error() {} },
  });
  server = started.server;
  port = started.address.port;
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (tempRoot) rmSync(tempRoot, { recursive: true, force: true });
});

async function api(pathname, options) {
  const res = await fetch(`${baseUrl}${pathname}`, options);
  const text = await res.text();
  let body = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  return { res, body, text };
}

function rawRequest(pathname, { method = 'GET', headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      {
        host: '127.0.0.1',
        port,
        path: pathname,
        method,
        headers: body ? { 'Content-Length': Buffer.byteLength(body), ...headers } : headers,
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
      },
    );
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

test('health and meta endpoints respond with security headers', async () => {
  const { res, body } = await api('/api/health');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(body.status, 'ok');
  assert.equal(body.name, 'Aisle Academy');
  assert.equal(body.counts.customs, 40);
  assert.ok(!Number.isNaN(Date.parse(body.time)));

  const meta = await api('/api/meta');
  assert.equal(meta.res.status, 200);
  assert.equal(meta.body.name, 'Aisle Academy');
  assert.equal(meta.body.regions.length, 8);
  assert.equal(meta.body.stages.length, 5);
  assert.equal(meta.body.themes.length, 8);
  assert.ok(meta.body.regions.every((region) => region.id && region.name && region.customCount === 5));

  const head = await rawRequest('/api/health', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
});

test('bundle exposes the full catalogue in one payload', async () => {
  const { res, body } = await api('/api/bundle');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(body.meta.name, 'Aisle Academy');
  assert.deepEqual(
    { customs: body.customs.length, regions: body.regions.length, journeys: body.journeys.length, quiz: body.quiz.length },
    { customs: 40, regions: 8, journeys: 6, quiz: 40 },
  );
  assert.equal(body.scenarios.length, 8);
  assert.equal(body.glossary.length, 42);
  assert.equal(body.etiquette.length, 8);
  assert.ok(body.journeys.every((journey) => journey.stepCards.length === journey.steps.length));
  assert.ok(body.journeys.every((journey) => journey.stepCards.every((step) => step.region && step.region.id)));
  const custom = body.customs.find((item) => item.id === 'saptapadi');
  assert.ok(custom);
  assert.equal(custom.region.id, 'south-asia');
  assert.match(custom.stageName, /ceremony/i);
  assert.equal(custom.related.length, 3);
  for (const relatedId of custom.related) assert.ok(body.customs.some((item) => item.id === relatedId));
  assert.ok(custom.meaning.includes('\n\n'));
});

test('regions endpoints list and detail', async () => {
  const list = await api('/api/regions');
  assert.equal(list.res.status, 200);
  assert.equal(list.body.count, 8);
  assert.equal(list.body.regions.length, 8);
  assert.ok(list.body.regions.every((region) => region.customCount === 5 && region.motif));

  const detail = await api('/api/regions/europe');
  assert.equal(detail.res.status, 200);
  assert.equal(detail.body.id, 'europe');
  assert.equal(detail.body.customs.length, 5);
  assert.ok(detail.body.customs.every((custom) => custom.regionId === 'europe'));
  assert.equal(detail.body.etiquette.regionId, 'europe');
  assert.equal(detail.body.etiquette.dos.length, 5);
  assert.ok(detail.body.journeys.length >= 1);
  assert.ok(detail.body.glossary.length >= 1);

  const missing = await api('/api/regions/atlantis');
  assert.equal(missing.res.status, 404);
  assert.match(missing.body.error, /Region not found/);

  const post = await api('/api/regions', { method: 'POST' });
  assert.equal(post.res.status, 405);
  assert.equal(post.res.headers.get('allow'), 'GET, HEAD');
});

test('customs endpoints filter, search and return rich detail', async () => {
  const all = await api('/api/customs');
  assert.equal(all.res.status, 200);
  assert.equal(all.body.count, 40);
  assert.equal(all.body.customs.length, 40);
  assert.ok(all.body.customs.every((custom) => custom.id && custom.region && custom.summary));

  const byRegion = await api('/api/customs?region=east-asia');
  assert.equal(byRegion.body.count, 5);
  assert.ok(byRegion.body.customs.every((custom) => custom.regionId === 'east-asia'));

  const byStage = await api('/api/customs?stage=ceremony');
  assert.equal(byStage.res.status, 200);
  assert.ok(byStage.body.count >= 8);
  assert.ok(byStage.body.customs.every((custom) => custom.stage === 'ceremony'));

  const byTheme = await api('/api/customs?theme=Union');
  assert.equal(byTheme.res.status, 200);
  assert.ok(byTheme.body.count >= 5);
  assert.ok(byTheme.body.customs.every((custom) => custom.themes.includes('Union')));

  const combined = await api('/api/customs?region=south-asia&stage=ceremony');
  assert.ok(combined.body.customs.every((custom) => custom.regionId === 'south-asia' && custom.stage === 'ceremony'));

  const search = await api('/api/customs?q=henna');
  assert.equal(search.res.status, 200);
  assert.ok(search.body.customs.some((custom) => custom.id === 'mehndi'));
  assert.ok(search.body.customs.some((custom) => custom.id === 'henna-night'));

  const none = await api('/api/customs?q=zzzz-no-such-custom');
  assert.equal(none.body.count, 0);

  for (const query of ['region=atlantis', 'stage=nope', 'theme=Nope']) {
    const bad = await api(`/api/customs?${query}`);
    assert.equal(bad.res.status, 400, query);
    assert.ok(bad.body.error, query);
  }

  const detail = await api('/api/customs/saptapadi');
  assert.equal(detail.res.status, 200);
  assert.equal(detail.body.id, 'saptapadi');
  assert.equal(detail.body.region.id, 'south-asia');
  assert.equal(detail.body.related.length, 3);
  assert.equal(detail.body.relatedCustoms.length, 3);
  assert.ok(detail.body.relatedCustoms.every((custom) => custom.id && custom.name && custom.region));
  assert.ok(detail.body.journeys.length >= 1);
  assert.ok(detail.body.how.length >= 4);
  assert.ok(detail.body.dos.length >= 4);
  assert.ok(detail.body.donts.length >= 4);
  assert.ok(detail.body.quizCount >= 1);

  const notFound = await api('/api/customs/not-real');
  assert.equal(notFound.res.status, 404);
  const extra = await api('/api/customs/saptapadi/extra');
  assert.equal(extra.res.status, 404);
  const post = await api('/api/customs/saptapadi', { method: 'POST' });
  assert.equal(post.res.status, 405);
});

test('journeys, scenarios, glossary and etiquette endpoints', async () => {
  const journeys = await api('/api/journeys');
  assert.equal(journeys.res.status, 200);
  assert.equal(journeys.body.count, 6);
  assert.ok(journeys.body.journeys.every((journey) => journey.stepCount >= 5 && !('stepCards' in journey)));

  const journey = await api('/api/journeys/grand-tour');
  assert.equal(journey.res.status, 200);
  assert.ok(journey.body.steps.length >= 5);
  assert.ok(journey.body.steps.every((step) => step.id && step.name && step.region && step.summary));
  assert.equal(journey.body.steps[0].id, journey.body.steps[0].id);

  const missingJourney = await api('/api/journeys/unknown');
  assert.equal(missingJourney.res.status, 404);

  const scenarios = await api('/api/scenarios');
  assert.equal(scenarios.body.count, 8);
  assert.equal(scenarios.body.scenarios.length, 8);
  assert.ok(scenarios.body.scenarios.every((scenario) => scenario.options.length === 3));

  const glossary = await api('/api/glossary');
  assert.equal(glossary.body.count, 42);
  assert.equal(glossary.body.terms.length, 42);
  const africa = await api('/api/glossary?region=africa');
  assert.equal(africa.res.status, 200);
  assert.ok(africa.body.count >= 1);
  assert.ok(africa.body.terms.every((term) => term.regionId === 'africa'));
  const search = await api('/api/glossary?q=henna');
  assert.ok(search.body.terms.length >= 1);
  assert.equal((await api('/api/glossary?region=atlantis')).res.status, 400);

  const etiquette = await api('/api/etiquette');
  assert.equal(etiquette.body.count, 8);
  assert.equal(etiquette.body.guides.length, 8);
  const guide = await api('/api/etiquette/pacific');
  assert.equal(guide.res.status, 200);
  assert.equal(guide.body.regionId, 'pacific');
  assert.equal(guide.body.region.id, 'pacific');
  assert.equal(guide.body.dos.length, 5);
  assert.equal(guide.body.donts.length, 5);
  assert.equal((await api('/api/etiquette/atlantis')).res.status, 404);
});

test('quiz endpoint serves valid shuffled questions', async () => {
  const { res, body } = await api('/api/quiz?count=5');
  assert.equal(res.status, 200);
  assert.equal(body.count, 5);
  assert.equal(body.questions.length, 5);
  assert.equal(body.region, null);
  assert.equal(new Set(body.questions.map((question) => question.id)).size, 5);
  for (const question of body.questions) {
    assert.equal(question.options.length, 4);
    assert.ok(question.correctIndex >= 0 && question.correctIndex <= 3);
    assert.equal(new Set(question.options).size, 4);
    assert.ok(question.question.length > 10);
    assert.ok(question.explanation.length > 20);
  }

  const regional = await api('/api/quiz?region=africa&count=20');
  assert.equal(regional.res.status, 200);
  assert.equal(regional.body.count, 5);
  assert.ok(regional.body.questions.every((question) => question.regionId === 'africa'));

  const single = await api('/api/quiz?count=1');
  assert.equal(single.body.count, 1);

  for (const query of ['count=0', 'count=21', 'count=abc', 'count=-1', 'count=2.5', 'region=atlantis']) {
    const bad = await api(`/api/quiz?${query}`);
    assert.equal(bad.res.status, 400, query);
    assert.ok(bad.body.error, query);
  }
  assert.equal((await api('/api/quiz', { method: 'POST' })).res.status, 405);
});

test('progress endpoint validates, persists and clears snapshots', async () => {
  const initial = await api('/api/progress');
  assert.equal(initial.res.status, 200);
  assert.deepEqual(initial.body.snapshots, []);
  assert.equal(initial.body.summary.devices, 0);

  const post = (payload) =>
    api('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: typeof payload === 'string' ? payload : JSON.stringify(payload),
    });

  const first = await post({
    deviceId: 'device-alpha-1234',
    learned: 12,
    bookmarked: 3,
    journeysCompleted: 1,
    quizzesTaken: 4,
    bestScore: 80,
    streak: 3,
  });
  assert.equal(first.res.status, 201);
  assert.equal(first.body.snapshot.deviceId, 'device-alpha-1234');
  assert.equal(first.body.snapshot.learned, 12);
  assert.ok(!Number.isNaN(Date.parse(first.body.snapshot.updatedAt)));
  assert.ok(!Number.isNaN(Date.parse(first.body.snapshot.createdAt)));
  assert.equal(first.body.summary.devices, 1);
  assert.equal(first.body.summary.totalLearned, 12);
  assert.equal(first.body.summary.bestScore, 80);

  const created = first.body.snapshot.createdAt;
  const update = await post({ deviceId: 'device-alpha-1234', learned: 20, bestScore: 100 });
  assert.equal(update.res.status, 201);
  assert.equal(update.body.snapshot.learned, 20);
  assert.equal(update.body.snapshot.bookmarked, 0);
  assert.equal(update.body.snapshot.createdAt, created);
  assert.equal(update.body.summary.devices, 1);
  assert.equal(update.body.summary.totalLearned, 20);
  assert.equal(update.body.summary.bestScore, 100);

  const second = await post({ deviceId: 'second_device-99', learned: 5, journeysCompleted: 2, quizzesTaken: 5, bestScore: 60 });
  assert.equal(second.res.status, 201);
  assert.equal(second.body.summary.devices, 2);
  assert.equal(second.body.summary.totalLearned, 25);
  assert.equal(second.body.summary.journeysCompleted, 2);
  assert.equal(second.body.summary.quizzesTaken, 5);

  const list = await api('/api/progress');
  assert.equal(list.body.snapshots.length, 2);
  assert.ok(list.body.snapshots.some((item) => item.deviceId === 'device-alpha-1234' && item.learned === 20));
  assert.ok(list.body.snapshots.some((item) => item.deviceId === 'second_device-99' && item.learned === 5));

  const reloaded = new ProgressStore({ file: progressFile });
  assert.equal(reloaded.list().length, 2);
  assert.equal(reloaded.summary().totalLearned, 25);

  const invalidPayloads = [
    '{not json',
    [],
    { learned: 1 },
    { deviceId: 'short', learned: 1 },
    { deviceId: 'has spaces!!', learned: 1 },
    { deviceId: 'device-alpha-1234', learned: -1 },
    { deviceId: 'device-alpha-1234', learned: 1.5 },
    { deviceId: 'device-alpha-1234', learned: '3' },
    { deviceId: 'device-alpha-1234', learned: 2000 },
    { deviceId: 'device-alpha-1234', bestScore: 101 },
    { deviceId: 'device-alpha-1234', bestScore: -5 },
    { deviceId: 'device-alpha-1234', streak: 99999 },
  ];
  for (const payload of invalidPayloads) {
    const bad = await post(payload);
    assert.equal(bad.res.status, 400, JSON.stringify(payload).slice(0, 80));
    assert.ok(bad.body.error);
  }
  const stillTwo = await api('/api/progress');
  assert.equal(stillTwo.body.snapshots.length, 2);

  const tooBig = await post({ deviceId: 'device-alpha-1234', padding: 'x'.repeat(20_000) });
  assert.equal(tooBig.res.status, 413);

  const removed = await api('/api/progress', { method: 'DELETE' });
  assert.equal(removed.res.status, 204);
  assert.equal(removed.text, '');
  const cleared = await api('/api/progress');
  assert.deepEqual(cleared.body.snapshots, []);
  assert.equal(cleared.body.summary.devices, 0);
  assert.deepEqual(new ProgressStore({ file: progressFile }).list(), []);

  const put = await api('/api/progress', { method: 'PUT' });
  assert.equal(put.res.status, 405);
  assert.equal(put.res.headers.get('allow'), 'GET, POST, DELETE');
});

test('unknown API routes and methods return JSON errors', async () => {
  const unknown = await api('/api/nope');
  assert.equal(unknown.res.status, 404);
  assert.match(unknown.res.headers.get('content-type'), /application\/json/);
  assert.ok(unknown.body.error);

  const root = await api('/api');
  assert.equal(root.res.status, 404);
  assert.ok(root.body.error);

  const post = await api('/api/health', { method: 'POST' });
  assert.equal(post.res.status, 405);
  assert.equal(post.res.headers.get('allow'), 'GET, HEAD');
});

test('static hosting serves the PWA shell and assets safely', async () => {
  const index = await api('/');
  assert.equal(index.res.status, 200);
  assert.match(index.res.headers.get('content-type'), /text\/html/);
  assert.equal(index.res.headers.get('cache-control'), 'no-cache');
  assert.equal(index.res.headers.get('x-content-type-options'), 'nosniff');
  assert.match(index.text, /<title>Aisle Academy<\/title>/);

  const js = await api('/app.js');
  assert.equal(js.res.status, 200);
  assert.match(js.res.headers.get('content-type'), /text\/javascript/);

  const css = await api('/styles.css');
  assert.match(css.res.headers.get('content-type'), /text\/css/);

  const manifest = await api('/manifest.webmanifest');
  assert.match(manifest.res.headers.get('content-type'), /application\/manifest\+json/);

  const font = await api('/fonts/test.woff2');
  assert.equal(font.res.status, 200);
  assert.equal(font.res.headers.get('content-type'), 'font/woff2');
  assert.equal(font.res.headers.get('cache-control'), 'public, max-age=86400');

  const spa = await api('/explore', { headers: { Accept: 'text/html' } });
  assert.equal(spa.res.status, 200);
  assert.match(spa.text, /<main id="app">shell<\/main>/);

  const missing = await api('/missing.js');
  assert.equal(missing.res.status, 404);
  assert.equal(missing.text, 'Not found.');

  const head = await rawRequest('/', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.body, '');

  const post = await api('/', { method: 'POST' });
  assert.equal(post.res.status, 405);
  assert.equal(post.res.headers.get('allow'), 'GET, HEAD');

  for (const candidate of ['/%2e%2e%2fsecret.txt', '/..%5csecret.txt', '/%2e%2e/%2e%2e/secret.txt']) {
    const attack = await rawRequest(candidate);
    assert.ok([403, 404].includes(attack.status), `${candidate} returned ${attack.status}`);
    assert.ok(!attack.body.includes('TOP-SECRET-OUTSIDE-WEBROOT'), `${candidate} leaked the file`);
  }
});
