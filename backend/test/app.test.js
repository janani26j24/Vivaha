import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';

async function startTestServer() {
  const dir = mkdtempSync(join(tmpdir(), 'knotlore-test-'));
  const progressFile = join(dir, 'progress.json');
  const { server, catalog } = createApp({ progressFile });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    baseUrl,
    catalog,
    progressFile,
    async close() {
      await new Promise((resolve) => server.close(resolve));
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('health and bundle expose valid counts across all datasets', async () => {
  const ctx = await startTestServer();
  try {
    const healthRes = await fetch(`${ctx.baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');
    assert.equal(health.app, 'KnotLore');
    assert.equal(health.counts.regions, 6);
    assert.equal(health.counts.stages, 5);
    assert.equal(health.counts.categories, 6);
    assert.equal(health.counts.traditions, 48);
    assert.equal(health.counts.ceremonyGuides, 6);
    assert.equal(health.counts.quizzes, 48);
    assert.equal(health.counts.scenarios, 12);

    const bundleRes = await fetch(`${ctx.baseUrl}/api/bundle`);
    assert.equal(bundleRes.status, 200);
    const bundle = await bundleRes.json();
    assert.equal(bundle.traditions.length, 48);
    assert.equal(bundle.ceremonyGuides.length, 6);
    assert.ok(bundle.traditions.every((t) => typeof t.image === 'string' && t.image.startsWith('/images/')));
    assert.ok(bundle.categories.every((c) => typeof c.image === 'string' && c.image.startsWith('/images/')));
    assert.equal(bundle.regions.reduce((sum, r) => sum + r.count, 0), 48);
    assert.equal(bundle.stages.reduce((sum, s) => sum + s.count, 0), 48);
    assert.equal(bundle.categories.reduce((sum, c) => sum + c.count, 0), 48);
  } finally {
    await ctx.close();
  }
});

test('traditions endpoint filters by region, stage, and search query', async () => {
  const ctx = await startTestServer();
  try {
    const regionRes = await fetch(`${ctx.baseUrl}/api/traditions?region=east-asia`);
    const regionBody = await regionRes.json();
    assert.equal(regionRes.status, 200);
    assert.equal(regionBody.count, 5);
    assert.ok(regionBody.traditions.every((t) => t.regionId === 'east-asia'));

    const stageRes = await fetch(`${ctx.baseUrl}/api/traditions?stage=ceremony`);
    const stageBody = await stageRes.json();
    assert.ok(stageBody.count >= 5);
    assert.ok(stageBody.traditions.every((t) => t.stageId === 'ceremony'));

    const catRes = await fetch(`${ctx.baseUrl}/api/categories`);
    assert.equal(catRes.status, 200);
    const catBody = await catRes.json();
    assert.equal(catBody.categories.length, 6);

    const byCatRes = await fetch(`${ctx.baseUrl}/api/traditions?category=sacred-vows`);
    const byCatBody = await byCatRes.json();
    assert.equal(byCatRes.status, 200);
    assert.equal(byCatBody.count, 12);
    assert.ok(byCatBody.traditions.every((t) => t.categoryId === 'sacred-vows'));

    const qRes = await fetch(`${ctx.baseUrl}/api/traditions?q=turmeric`);
    const qBody = await qRes.json();
    assert.ok(qBody.count >= 2);
    assert.ok(qBody.traditions.some((t) => t.id === 'haldi-ceremony'));
  } finally {
    await ctx.close();
  }
});

test('tradition detail returns related items and 404 for unknown id', async () => {
  const ctx = await startTestServer();
  try {
    const okRes = await fetch(`${ctx.baseUrl}/api/traditions/saptapadi`);
    assert.equal(okRes.status, 200);
    const item = await okRes.json();
    assert.equal(item.id, 'saptapadi');
    assert.equal(item.region.id, 'south-asia');
    assert.ok(item.related.length >= 2);

    const missRes = await fetch(`${ctx.baseUrl}/api/traditions/does-not-exist`);
    assert.equal(missRes.status, 404);
  } finally {
    await ctx.close();
  }
});

test('compare endpoint pairs traditions and handles missing or unknown params', async () => {
  const ctx = await startTestServer();
  try {
    const badRes = await fetch(`${ctx.baseUrl}/api/compare?left=saptapadi`);
    assert.equal(badRes.status, 400);

    const missRes = await fetch(`${ctx.baseUrl}/api/compare?left=saptapadi&right=nope`);
    assert.equal(missRes.status, 404);

    const okRes = await fetch(`${ctx.baseUrl}/api/compare?left=saptapadi&right=handfasting`);
    assert.equal(okRes.status, 200);
    const cmp = await okRes.json();
    assert.equal(cmp.left.id, 'saptapadi');
    assert.equal(cmp.right.id, 'handfasting');
    assert.ok(cmp.sharedTraits.includes('Same ceremony stage'));
  } finally {
    await ctx.close();
  }
});

test('quizzes and scenarios endpoints return valid educational content', async () => {
  const ctx = await startTestServer();
  try {
    const qRes = await fetch(`${ctx.baseUrl}/api/quizzes?region=europe-nordic`);
    const qBody = await qRes.json();
    assert.equal(qRes.status, 200);
    assert.equal(qBody.count, 7);

    const allQuizzesRes = await fetch(`${ctx.baseUrl}/api/quizzes`);
    const allQuizzesBody = await allQuizzesRes.json();
    assert.equal(allQuizzesBody.count, 48);
    assert.ok(allQuizzesBody.quizzes.every((q) => Array.isArray(q.options) && q.options.length === 4));

    const scRes = await fetch(`${ctx.baseUrl}/api/scenarios`);
    const scBody = await scRes.json();
    assert.equal(scRes.status, 200);
    assert.equal(scBody.count, 12);
    for (const sc of scBody.scenarios) {
      assert.equal(sc.options.filter((o) => o.verdict === 'best').length, 1);
    }

    const guidesRes = await fetch(`${ctx.baseUrl}/api/guides`);
    assert.equal(guidesRes.status, 200);
    const guidesBody = await guidesRes.json();
    assert.equal(guidesBody.count, 6);
    assert.ok(guidesBody.guides.every((g) => Array.isArray(g.steps) && g.steps.length >= 5));

    const guideDetailRes = await fetch(`${ctx.baseUrl}/api/guides/hindu-ceremony-guide`);
    assert.equal(guideDetailRes.status, 200);
    const guideDetail = await guideDetailRes.json();
    assert.equal(guideDetail.id, 'hindu-ceremony-guide');
    assert.equal(guideDetail.steps.length, 7);

    const guideMissRes = await fetch(`${ctx.baseUrl}/api/guides/does-not-exist`);
    assert.equal(guideMissRes.status, 404);
  } finally {
    await ctx.close();
  }
});

test('progress API validates snapshots, persists, and clears cleanly', async () => {
  const ctx = await startTestServer();
  try {
    const invalidId = await fetch(`${ctx.baseUrl}/api/progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: 'bad', learned: 1 }),
    });
    assert.equal(invalidId.status, 400);

    const badRange = await fetch(`${ctx.baseUrl}/api/progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: 'kl_device_1234', bestScorePct: 140 }),
    });
    assert.equal(badRange.status, 400);

    const saveRes = await fetch(`${ctx.baseUrl}/api/progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: 'kl_device_1234',
        learned: 5,
        bookmarked: 3,
        notesCount: 2,
        quizAttempts: 4,
        bestScorePct: 83,
        streak: 2,
      }),
    });
    assert.equal(saveRes.status, 201);

    const listRes = await fetch(`${ctx.baseUrl}/api/progress`);
    const listBody = await listRes.json();
    assert.equal(listBody.snapshots.length, 1);
    assert.equal(listBody.snapshots[0].learned, 5);
    assert.equal(listBody.snapshots[0].bestScorePct, 83);

    const delRes = await fetch(`${ctx.baseUrl}/api/progress`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);
    const after = await (await fetch(`${ctx.baseUrl}/api/progress`)).json();
    assert.equal(after.snapshots.length, 0);
  } finally {
    await ctx.close();
  }
});

test('static hosting serves shell, no-cache sw.js, real 404s, and blocks traversal', async () => {
  const ctx = await startTestServer();
  try {
    const home = await fetch(`${ctx.baseUrl}/`);
    assert.equal(home.status, 200);
    const html = await home.text();
    assert.match(html, /KnotLore/);

    const sw = await fetch(`${ctx.baseUrl}/sw.js`);
    assert.equal(sw.status, 200);
    assert.equal(sw.headers.get('cache-control'), 'no-cache');

    const imgRes = await fetch(`${ctx.baseUrl}/images/vows-hindu-saptapadi.jpg`);
    assert.equal(imgRes.status, 200);
    assert.equal(imgRes.headers.get('content-type'), 'image/jpeg');

    const missAsset = await fetch(`${ctx.baseUrl}/does-not-exist.js`);
    assert.equal(missAsset.status, 404);

    const spaRoute = await fetch(`${ctx.baseUrl}/library`);
    assert.equal(spaRoute.status, 200);
    assert.match(await spaRoute.text(), /KnotLore/);

    const traversal = await fetch(`${ctx.baseUrl}/%2e%2e/%2e%2e/package.json`);
    assert.ok(traversal.status === 403 || traversal.status === 404);
  } finally {
    await ctx.close();
  }
});
