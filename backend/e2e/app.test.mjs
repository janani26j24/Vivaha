import assert from 'node:assert/strict';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';

import { createApp } from '../src/app.js';

const PROGRESS_KEY = 'ritualatlas.progress.v1';

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

function findBrowser() {
  const found = CHROME_CANDIDATES.find((candidate) => fs.existsSync(candidate));
  if (!found) throw new Error('No Chrome/Chromium found. Set CHROME_PATH to run the browser tests.');
  return found;
}

let browser;
let tempRoot;

before(async () => {
  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ritualatlas-e2e-'));
  browser = await chromium.launch({
    executablePath: findBrowser(),
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
});

after(async () => {
  await browser?.close();
  if (tempRoot) fs.rmSync(tempRoot, { recursive: true, force: true });
});

let fileCounter = 0;
let openContexts = new Set();

function trackContext(context) {
  openContexts.add(context);
  return context;
}

async function withApp(run) {
  fileCounter += 1;
  const progressFile = path.join(tempRoot, `progress-${fileCounter}.json`);
  const app = createApp({ progressFile });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  openContexts = new Set();
  try {
    await run(base, progressFile);
  } finally {
    const contexts = [...openContexts];
    openContexts = new Set();
    await Promise.allSettled(contexts.map((context) => context.close()));
    server.close();
    server.closeAllConnections?.();
    await once(server, 'close');
  }
}

async function openPage(base, options = {}) {
  const {
    progress = null,
    pathName = '/',
    viewport = { width: 1440, height: 1000 },
    serviceWorkers = 'block',
    waitFor = '#app > :not(.boot)',
    ignoreErrors = [],
    ...contextOptions
  } = options;
  const context = trackContext(await browser.newContext({
    viewport,
    serviceWorkers,
    reducedMotion: 'reduce',
    ...contextOptions,
  }));
  if (progress) {
    await context.addInitScript(
      ({ key, value }) => {
        try {
          if (!window.localStorage.getItem(key)) window.localStorage.setItem(key, JSON.stringify(value));
        } catch {
          /* ignore */
        }
      },
      { key: PROGRESS_KEY, value: progress },
    );
  }
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    if (ignoreErrors.some((pattern) => text.includes(pattern))) return;
    errors.push(`console: ${text}`);
  });
  await page.goto(`${base}${pathName}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(waitFor);
  return { context, page, errors };
}

function storedProgress(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), PROGRESS_KEY);
}

function localDayKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

async function waitForSnapshot(progressFile, predicate, timeout = 5000) {
  const started = Date.now();
  for (;;) {
    if (fs.existsSync(progressFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(progressFile, 'utf8'));
        const snapshots = Object.values(parsed.snapshots ?? {});
        if (snapshots.length > 0 && predicate(snapshots)) return snapshots;
      } catch {
        /* file may be mid-write */
      }
    }
    if (Date.now() - started > timeout) {
      throw new Error(`Timed out waiting for a progress snapshot matching the predicate (${progressFile}).`);
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

function seedForProgress() {
  const now = new Date().toISOString();
  const got = ['mehndi', 'baraat', 'saptapadi', 'stefana', 'handfasting', 'yaqona', 'lei_exchange', 'powhiri', 'el_lazo', 'kente_cloth'];
  const cards = {};
  for (const id of got) cards[id] = { box: 'got', reviews: 2, lastReviewed: now };
  return {
    version: 1,
    theme: 'light',
    learned: ['mehndi', 'baraat', 'saptapadi', 'stefana', 'handfasting', 'yaqona', 'koloa', 'lei_exchange', 'powhiri', 'el_lazo', 'black_cake', 'kente_cloth', 'buna', 'henna_night', 'zaffa'],
    bookmarks: ['vidaai', 'sofreh_aghd'],
    activeJourney: 'south-asian-wedding',
    cards,
    cardSessions: [],
    streak: { count: 3, lastDay: localDayKey() },
  };
}

test('home renders hero, ritual of the day, journey, stats and all regions', async () => {
  await withApp(async (base) => {
    const { context, page, errors } = await openPage(base);
    assert.match(await page.title(), /RitualAtlas/);
    const heading = (await page.locator('.hero h1').innerText()).replace(/\s+/g, ' ').trim();
    assert.equal(heading, 'Every wedding tells a story. Learn to read it.');
    assert.ok((await page.locator('.spot-card h2').innerText()).trim().length > 2);
    assert.equal(await page.locator('.spot-card .spot-label').innerText().then((text) => text.trim().toLowerCase()), 'ritual of the day');
    assert.equal(await page.locator('.continue-card').count(), 1);
    assert.equal(await page.locator('.stats-strip .mini-stat').count(), 4);
    assert.equal(await page.locator('.region-grid .region-card').count(), 8);
    assert.equal(await page.locator('.topnav .nav-link.is-active').getAttribute('data-nav'), 'home');
    assert.equal(await page.locator('.bottom-link.is-active').getAttribute('data-nav'), 'home');
    assert.deepEqual(errors, []);
    await context.close();
  });
});

test('atlas searches, filters, switches lenses and shows empty states', async () => {
  await withApp(async (base) => {
    const { context, page, errors } = await openPage(base, { pathName: '/#/atlas' });
    assert.equal(await page.locator('.custom-grid .custom-card').count(), 40);
    const search = page.locator('#atlas-search');

    await search.fill('Türkiye');
    assert.deepEqual(await page.locator('.custom-card h3').allInnerTexts(), ['Henna Night', 'Takı Töreni']);
    assert.match(await page.locator('.results-count').innerText(), /Showing 2 of 40 rituals/);

    await page.locator('.search-clear').click();
    assert.equal(await search.inputValue(), '');
    assert.equal(await page.locator('.custom-card').count(), 40);

    await page.locator('[data-action="filter-region"][data-region="south-asia"]').click();
    assert.equal(await page.locator('.custom-card').count(), 5);
    await page.locator('[data-action="filter-category"][data-category="pre-wedding"]').click();
    assert.equal(await page.locator('.custom-card').count(), 2);
    await page.locator('[data-action="filter-region"][data-region="all"]').click();
    assert.equal(await page.locator('.custom-card').count(), 8);
    await page.locator('.results-row [data-action="clear-filters"]').click();
    assert.equal(await page.locator('.custom-card').count(), 40);

    await search.fill('zzzz');
    await page.waitForSelector('.empty');
    assert.match(await page.locator('.empty h3').innerText(), /No rituals match/);
    await page.locator('.empty [data-action="clear-filters"]').click();
    assert.equal(await page.locator('.custom-card').count(), 40);

    await page.locator('[data-action="atlas-lens"][data-lens="etiquette"]').click();
    assert.equal(await page.locator('.etiquette-card').count(), 8);
    await search.fill('red envelope');
    const etiquetteCount = await page.locator('.etiquette-card').count();
    assert.ok(etiquetteCount >= 1 && etiquetteCount < 8, `expected a narrowed etiquette list, got ${etiquetteCount}`);
    await page.locator('.search-clear').click();
    assert.equal(await page.locator('.etiquette-card').count(), 8);

    await page.locator('[data-action="atlas-lens"][data-lens="glossary"]').click();
    assert.equal(await page.locator('.term-card').count(), 33);
    await page.locator('#atlas-search').fill('kava');
    assert.deepEqual(await page.locator('.term-card h3').allInnerTexts(), ['Yaqona']);
    await page.locator('.search-clear').click();
    assert.equal(await page.locator('.term-card').count(), 33);

    assert.deepEqual(errors, []);
    await context.close();
  });
});

test('custom detail shows the handbook, keeps bookmarks and learned state across reloads', async () => {
  await withApp(async (base) => {
    const { context, page, errors } = await openPage(base, { pathName: '/#/customs/saptapadi' });
    assert.equal(await page.locator('.detail-head h1').innerText(), 'Saptapadi');
    assert.equal(await page.locator('.prose-card').count(), 3);
    assert.equal(await page.locator('.prose-card h2').allInnerTexts().then((titles) => titles.join('|')), 'What it is|How it\'s done|Why it matters');
    assert.equal(await page.locator('.related-item').count(), 3);
    assert.equal(await page.locator('.journey-mini').count(), 1);
    assert.equal((await page.locator('#guest-title').innerText()).trim(), 'As a guest');
    assert.equal(await page.locator('.guest-card .tip-list li').count(), 4);

    await page.locator('.detail-head [data-action="toggle-bookmark"]').click();
    assert.equal(await page.locator('.detail-head [data-action="toggle-bookmark"]').getAttribute('aria-pressed'), 'true');
    await page.locator('[data-action="toggle-learned"]').click();
    assert.equal(await page.locator('[data-action="toggle-learned"]').getAttribute('aria-pressed'), 'true');
    assert.match(await page.locator('[data-action="toggle-learned"]').innerText(), /Learned/);
    assert.equal(await page.locator('.detail-pills .pill-success').count(), 1);

    const stored = await storedProgress(page);
    assert.deepEqual(stored.learned, ['saptapadi']);
    assert.deepEqual(stored.bookmarks, ['saptapadi']);
    assert.equal(stored.streak.count, 1);
    assert.equal(stored.streak.lastDay, localDayKey());

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.detail-head');
    assert.equal(await page.locator('[data-action="toggle-learned"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.detail-head [data-action="toggle-bookmark"]').getAttribute('aria-pressed'), 'true');

    await page.locator('[data-action="toggle-learned"]').click();
    assert.equal(await page.locator('[data-action="toggle-learned"]').getAttribute('aria-pressed'), 'false');
    assert.equal((await storedProgress(page)).learned.length, 0);
    assert.equal((await storedProgress(page)).bookmarks.length, 1);

    assert.deepEqual(errors, []);
    await context.close();
  });
});

test('region page lists rituals, etiquette, journey and glossary and links into a ritual', async () => {
  await withApp(async (base) => {
    const { context, page, errors } = await openPage(base, { pathName: '/#/regions/south-asia' });
    assert.equal(await page.locator('.region-hero h1').innerText(), 'South Asia');
    assert.equal(await page.locator('.ritual-row').count(), 5);
    assert.equal(await page.locator('.side-card').count(), 3);
    assert.equal(await page.locator('.side-card .tip-list li').count(), 6);
    assert.equal(await page.locator('.term-mini').count(), 4);
    assert.match(await page.locator('.region-figure-value').innerText(), /0\s*\/\s*5 rituals learned/);
    assert.equal(await page.locator('.topnav .nav-link.is-active').getAttribute('data-nav'), 'atlas');

    await page.locator('.ritual-row h3 a').first().click();
    await page.waitForSelector('.detail-head');
    assert.equal(await page.locator('.detail-head h1').innerText(), 'Mehndi');

    assert.deepEqual(errors, []);
    await context.close();
  });
});

test('journeys track progress, complete a journey and mirror a snapshot to the server', async () => {
  await withApp(async (base, progressFile) => {
    const { context, page, errors } = await openPage(base, { pathName: '/#/journeys' });
    assert.equal(await page.locator('.journey-card').count(), 8);

    await page.locator('a[href="#/journeys/south-asian-wedding"]').click();
    await page.waitForSelector('.journey-hero');
    assert.equal(await page.locator('.step-card').count(), 4);
    assert.equal(await page.locator('.step-card.is-learned').count(), 0);

    for (const id of ['mehndi', 'baraat', 'saptapadi', 'vidaai']) {
      await page.locator(`[data-action="step-toggle"][data-id="${id}"]`).click();
    }
    await page.waitForSelector('.banner');
    assert.match(await page.locator('.banner').innerText(), /Journey complete!/);
    assert.equal(await page.locator('.step-card.is-learned').count(), 4);
    assert.match(await page.locator('.journey-hero-progress').innerText(), /4 of 4 steps learned/);

    const stored = await storedProgress(page);
    assert.deepEqual([...stored.learned].sort(), ['baraat', 'mehndi', 'saptapadi', 'vidaai']);
    assert.equal(stored.activeJourney, 'south-asian-wedding');
    assert.equal(stored.streak.count, 1);

    const snapshots = await waitForSnapshot(progressFile, (values) => values.some((item) => item.learned === 4));
    const snapshot = snapshots.find((item) => item.learned === 4);
    assert.equal(snapshot.mastered, 0);
    assert.equal(snapshot.journeysCompleted, 1);
    assert.equal(snapshot.streak, 1);
    assert.ok(snapshot.updatedAt);

    await page.locator('.topnav [data-nav="home"]').click();
    await page.waitForSelector('.hero');
    assert.equal(await page.locator('.continue-card h3').innerText(), 'Weddings of East Asia');
    assert.match(await page.locator('.stats-strip').innerText(), /4\/40/);
    assert.match(await page.locator('.stats-strip').innerText(), /1\/8/);

    assert.deepEqual(errors, []);
    await context.close();
  });
});

test('practice: keyboard flip and grading, deck stats, summary and history', async () => {
  await withApp(async (base, progressFile) => {
    const { context, page, errors } = await openPage(base, { pathName: '/#/practice' });
    assert.equal(await page.locator('.deck-option').count(), 3);

    await page.locator('[data-action="choose-deck"][data-deck="review"]').click();
    assert.equal(await page.locator('[data-action="start-session"]').isDisabled(), true);
    await page.locator('[data-action="choose-deck"][data-deck="smart"]').click();
    await page.locator('[data-action="start-session"]').click();
    await page.waitForSelector('.flashcard');
    assert.match(await page.locator('.session-meta').innerText(), /Card 1 of 12/);
    assert.equal(await page.locator('[data-action="grade"]').count(), 0);

    const firstName = (await page.locator('.flash-title').innerText()).trim();
    await page.keyboard.press('Space');
    await page.waitForSelector('.flashcard.is-flipped');
    assert.equal(await page.locator('.flashcard').getAttribute('aria-pressed'), 'true');
    await page.keyboard.press('1');
    await page.waitForFunction(() => document.querySelector('.session-meta strong')?.textContent.includes('Card 2 of 12'));

    const secondName = (await page.locator('.flash-title').innerText()).trim();
    assert.notEqual(secondName, firstName);
    await page.locator('.flashcard').click();
    await page.waitForSelector('.flashcard.is-flipped');
    await page.keyboard.press('2');
    await page.waitForFunction(() => document.querySelector('.session-meta strong')?.textContent.includes('Card 3 of 12'));

    await page.locator('[data-action="end-session"]').click();
    await page.waitForSelector('.practice-panel');
    const stored = await storedProgress(page);
    const cardValues = Object.values(stored.cards);
    assert.equal(cardValues.filter((card) => card.box === 'again').length, 1);
    assert.equal(cardValues.filter((card) => card.box === 'got').length, 1);
    assert.equal(stored.learned.length, 1);
    assert.equal(stored.streak.count, 1);
    assert.equal(stored.cardSessions.length, 0);
    const statsText = (await page.locator('.card-stats').innerText()).replace(/\s+/g, ' ');
    assert.match(statsText, /1 Mastered/);
    assert.match(statsText, /1 To review/);
    assert.match(statsText, /38 Unseen/);

    await page.locator('[data-action="choose-deck"][data-deck="review"]').click();
    assert.match((await page.locator('.deck-option.is-active').innerText()).replace(/\s+/g, ' '), /Needs review 1 cards? ·/);
    await page.locator('[data-action="start-session"]').click();
    await page.waitForSelector('.flashcard');
    assert.match(await page.locator('.session-meta').innerText(), /Card 1 of 1/);
    await page.locator('.flashcard').click();
    await page.waitForSelector('.flashcard.is-flipped');
    await page.locator('[data-action="grade"][data-grade="got"]').click();
    await page.waitForSelector('.summary-card');
    const summaryText = (await page.locator('.summary-card').innerText()).replace(/\s+/g, ' ');
    assert.match(summaryText, /1 of 1 card marked Got it/);
    assert.match(summaryText, /Session complete/);
    assert.ok((await page.locator('.summary-ring-value').innerText()).includes('100'));
    assert.equal(await page.locator('.summary-row.got').count(), 1);

    const afterSession = await storedProgress(page);
    assert.equal(afterSession.cardSessions.length, 1);
    assert.equal(afterSession.cardSessions[0].total, 1);
    assert.equal(afterSession.cardSessions[0].got, 1);
    assert.equal(afterSession.cardSessions[0].deck, 'review');
    assert.equal(Object.values(afterSession.cards).filter((card) => card.box === 'again').length, 0);
    assert.equal(Object.values(afterSession.cards).filter((card) => card.box === 'got').length, 2);

    const snapshots = await waitForSnapshot(progressFile, (values) => values.some((item) => item.mastered === 2));
    assert.ok(snapshots.some((item) => item.mastered === 2 && item.learned === 2 && item.streak === 1));

    await page.locator('[data-action="practice-again"]').click();
    await page.waitForSelector('.practice-panel');
    assert.equal(await page.locator('[data-action="start-session"]').isDisabled(), true);
    const backToDecks = (await page.locator('.card-stats').innerText()).replace(/\s+/g, ' ');
    assert.match(backToDecks, /2 Mastered/);
    assert.match(backToDecks, /0 To review/);
    assert.match((await page.locator('.practice-tip-card').last().innerText()).replace(/\s+/g, ' '), /1\/1/);

    assert.deepEqual(errors, []);
    await context.close();
  });
});

test('practice this card starts a single-card session from a ritual page', async () => {
  await withApp(async (base) => {
    const { context, page, errors } = await openPage(base, { pathName: '/#/customs/handfasting' });
    await page.locator('[data-action="practice-one"]').click();
    await page.waitForSelector('.flashcard');
    assert.equal(new URL(page.url()).hash, '#/practice');
    assert.match(await page.locator('.session-meta').innerText(), /Card 1 of 1/);
    assert.equal((await page.locator('.flash-title').innerText()).trim(), 'Handfasting');

    await page.locator('.flashcard').click();
    await page.waitForSelector('.flashcard.is-flipped');
    await page.locator('[data-action="grade"][data-grade="got"]').click();
    await page.waitForSelector('.summary-card');
    assert.match((await page.locator('.summary-card').innerText()).replace(/\s+/g, ' '), /1 of 1 card marked Got it\./);

    const stored = await storedProgress(page);
    assert.deepEqual(stored.learned, ['handfasting']);
    assert.equal(stored.cards.handfasting.box, 'got');

    await page.locator('[data-action="practice-setup"]').click();
    await page.waitForSelector('.practice-panel');

    assert.deepEqual(errors, []);
    await context.close();
  });
});

test('progress page shows stats, badges, theme switching, saved list and reset flow', async () => {
  await withApp(async (base, progressFile) => {
    const { context, page, errors } = await openPage(base, { pathName: '/#/progress', progress: seedForProgress() });
    const statText = (await page.locator('.stat-grid').innerText()).replace(/\s+/g, ' ');
    assert.match(statText, /15 \/ 40 Rituals learned/);
    assert.match(statText, /10 \/ 40 Cards mastered/);
    assert.match(statText, /3 days Current streak/);
    assert.match(statText, /0 \/ 8 Journeys completed/);
    assert.equal(await page.locator('.badge').count(), 8);
    assert.equal(await page.locator('.badge.is-earned').count(), 4);
    assert.equal(await page.locator('.region-progress-row').count(), 8);
    assert.equal((await page.locator('.region-progress-row').first().innerText()).replace(/\s+/g, ' ').trim(), 'South Asia 3/5');
    assert.equal(await page.locator('.saved-item').count(), 2);
    assert.equal(await page.locator('.sync-state-local, .sync-state-synced').count(), 1);

    await page.locator('[data-action="set-theme"][data-theme="dark"]').click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    assert.equal((await storedProgress(page)).theme, 'dark');
    assert.equal(await page.locator('#theme-toggle').getAttribute('aria-label'), 'Switch to light theme');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.stat-grid');
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');

    await page.locator('[data-action="set-theme"][data-theme="light"]').click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');

    await page.locator('[data-action="toggle-theme"]').click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    await page.locator('[data-action="toggle-theme"]').click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');

    await page.locator('[data-action="reset-open"]').click();
    assert.equal(await page.locator('#confirm-dialog').getAttribute('open'), '');
    await page.locator('[data-action="reset-cancel"]').click();
    assert.equal(await page.locator('#confirm-dialog').getAttribute('open'), null);
    assert.equal((await storedProgress(page)).learned.length, 15);

    await page.locator('[data-action="reset-open"]').click();
    await page.locator('[data-action="reset-confirm"]').click();
    await page.waitForFunction(() => !document.getElementById('confirm-dialog')?.open);
    const resetText = (await page.locator('.stat-grid').innerText()).replace(/\s+/g, ' ');
    assert.match(resetText, /0 \/ 40 Rituals learned/);
    assert.match(resetText, /0 days Current streak/);
    assert.equal(await page.locator('.badge.is-earned').count(), 0);
    assert.equal(await page.locator('.saved-item').count(), 0);
    const afterReset = await storedProgress(page);
    assert.deepEqual(afterReset.learned, []);
    assert.deepEqual(afterReset.bookmarks, []);
    assert.deepEqual(afterReset.cards, {});
    assert.deepEqual(afterReset.streak, { count: 0, lastDay: null });
    assert.equal(afterReset.theme, 'light');

    const snapshots = await waitForSnapshot(progressFile, (values) => values.some((item) => item.learned === 0 && item.mastered === 0 && item.streak === 0));
    assert.ok(snapshots.some((item) => item.learned === 0 && item.mastered === 0 && item.journeysCompleted === 0));

    assert.deepEqual(errors, []);
    await context.close();
  });
});

test('service worker serves the cached shell and atlas offline, then syncs progress when back online', async () => {
  await withApp(async (base, progressFile) => {
    const context = trackContext(await browser.newContext({
      viewport: { width: 1280, height: 900 },
      serviceWorkers: 'allow',
      reducedMotion: 'reduce',
    }));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() !== 'error') return;
      const text = message.text();
      if (/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(text)) return;
      errors.push(`console: ${text}`);
    });

    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app .hero');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 5000 });

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app .hero');
    await page.waitForFunction(async () => Boolean(await caches.match('/api/atlas')), null, { timeout: 5000 });

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app .hero', { timeout: 8000 });
    assert.equal(await page.locator('#offline-chip').isVisible(), true);

    await page.evaluate(() => {
      location.hash = '#/customs/handfasting';
    });
    await page.waitForSelector('.detail-head');
    await page.locator('[data-action="toggle-learned"]').click();
    assert.equal(await page.locator('[data-action="toggle-learned"]').getAttribute('aria-pressed'), 'true');
    assert.deepEqual((await storedProgress(page)).learned, ['handfasting']);

    await page.waitForTimeout(1000);
    assert.equal(fs.existsSync(progressFile), false, 'nothing should be posted while offline');

    await page.evaluate(() => {
      location.hash = '#/progress';
    });
    await page.waitForSelector('#sync-panel');
    assert.ok(await page.locator('#sync-panel').getAttribute('class').then((value) => value.includes('sync-state-offline')));

    await context.setOffline(false);
    const snapshots = await waitForSnapshot(progressFile, (values) => values.some((item) => item.learned === 1));
    const snapshot = snapshots.find((item) => item.learned === 1);
    assert.equal(snapshot.mastered, 0);
    assert.equal(snapshot.journeysCompleted, 0);
    assert.equal(snapshot.streak, 1);

    await page.waitForFunction(() => Boolean(document.getElementById('offline-chip')?.hidden), null, { timeout: 5000 });
    await page.waitForFunction(() => document.getElementById('sync-panel')?.classList.contains('sync-state-synced'), null, { timeout: 5000 });
    assert.match(await page.locator('#sync-panel').innerText(), /Backed up to the server/);

    assert.deepEqual(errors, []);
    await context.close();
  });
});

test('mobile layout uses the bottom navigation and avoids horizontal overflow', async () => {
  await withApp(async (base) => {
    const { context, page, errors } = await openPage(base, {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      pathName: '/#/atlas',
    });
    assert.equal(await page.locator('.bottomnav').isVisible(), true);
    assert.equal(await page.locator('.topnav').isVisible(), false);
    assert.equal(await page.locator('.custom-grid .custom-card').count(), 40);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true);

    await page.locator('.bottom-link[data-nav="practice"]').click();
    await page.waitForSelector('.practice-panel');
    assert.equal(await page.locator('.bottom-link.is-active').getAttribute('data-nav'), 'practice');
    const deckWidths = await page.locator('.deck-option').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().width)));
    assert.ok(deckWidths.every((width) => width > 280), `deck options should stack on mobile: ${deckWidths.join(', ')}`);

    await page.locator('.bottom-link[data-nav="home"]').click();
    await page.waitForSelector('.hero');
    assert.equal(await page.locator('.topnav').isVisible(), false);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true);
    assert.equal(await page.locator('.region-grid .region-card').first().evaluate((el) => Math.round(el.getBoundingClientRect().width) > 330), true);

    assert.deepEqual(errors, []);
    await context.close();
  });
});

test('deep links, unknown routes and hash navigation behave correctly', async () => {
  await withApp(async (base) => {
    const { context, page, errors } = await openPage(base, { pathName: '/#/regions/europe' });
    assert.equal(await page.locator('.region-hero h1').innerText(), 'Europe');
    assert.equal(await page.locator('.ritual-row').count(), 5);

    await page.evaluate(() => {
      location.hash = '#/journeys/pacific-wedding';
    });
    await page.waitForSelector('.journey-hero');
    assert.equal(await page.locator('.step-card').count(), 5);
    assert.equal(await page.locator('.step-body h2').first().innerText(), 'Pōwhiri');

    await page.evaluate(() => {
      location.hash = '#/customs/not-a-real-ritual';
    });
    await page.waitForSelector('.fatal');
    assert.equal(await page.locator('.fatal h1').innerText(), "This page isn't on the map");
    assert.equal(await page.locator('.nav-link.is-active').count(), 0);

    await page.locator('.fatal a.btn').click();
    await page.waitForSelector('.hero');
    assert.equal(await page.locator('.topnav .nav-link.is-active').getAttribute('data-nav'), 'home');

    await page.evaluate(() => {
      location.hash = '#/atlas';
    });
    await page.waitForSelector('.custom-grid');
    await page.locator('.custom-card h3 a').first().click();
    await page.waitForSelector('.detail-head');
    assert.equal(await page.locator('.topnav .nav-link.is-active').getAttribute('data-nav'), 'atlas');

    assert.deepEqual(errors, []);
    await context.close();
  });
});

test('primary navigation links Home, About, Categories, Quiz and Profile to working pages', async () => {
  await withApp(async (base) => {
    const { context, page, errors } = await openPage(base);
    const labels = (selector) => page.locator(selector).allInnerTexts().then((items) => items.map((item) => item.trim()));
    assert.deepEqual(await labels('.topnav .nav-link'), ['Home', 'About', 'Categories', 'Quiz', 'Profile']);
    assert.deepEqual(await labels('.bottomnav .bottom-link'), ['Home', 'About', 'Categories', 'Quiz', 'Profile']);
    assert.equal(await page.locator('.topnav .nav-link.is-active').innerText().then((text) => text.trim()), 'Home');

    await page.locator('.topnav [data-nav="about"]').click();
    await page.waitForSelector('.about');
    assert.equal(await page.locator('.page-head h1').innerText(), 'Every wedding is a window into a culture');
    assert.equal(await page.locator('.about-fact-list > div').count(), 6);
    assert.equal(await page.locator('.about-steps li').count(), 4);
    assert.equal(await page.locator('.topnav .nav-link.is-active').getAttribute('data-nav'), 'about');
    assert.equal(await page.locator('.bottom-link.is-active').getAttribute('data-nav'), 'about');
    assert.equal(await page.title(), 'About · RitualAtlas');

    await page.locator('.topnav [data-nav="atlas"]').click();
    await page.waitForSelector('.custom-grid');
    assert.equal(await page.locator('.topnav .nav-link.is-active').innerText().then((text) => text.trim()), 'Categories');

    await page.locator('.topnav [data-nav="practice"]').click();
    await page.waitForSelector('.practice-panel');
    assert.equal(await page.locator('.topnav .nav-link.is-active').innerText().then((text) => text.trim()), 'Quiz');

    await page.locator('.topnav [data-nav="progress"]').click();
    await page.waitForSelector('.stat-grid');
    assert.equal(await page.locator('.topnav .nav-link.is-active').innerText().then((text) => text.trim()), 'Profile');

    await page.locator('.topnav [data-nav="home"]').click();
    await page.waitForSelector('.hero');

    assert.deepEqual(errors, []);
    await context.close();
  });
});

test('fatal screen recovers with retry and falls back to the cached atlas payload', async () => {
  await withApp(async (base) => {
    const context = trackContext(await browser.newContext({ serviceWorkers: 'block', reducedMotion: 'reduce', viewport: { width: 1280, height: 900 } }));
    const page = await context.newPage();
    let fail = true;
    await page.route('**/api/atlas', (route) => (fail ? route.abort() : route.continue()));

    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.fatal');
    assert.match(await page.locator('.fatal h1').innerText(), /The atlas couldn't open/);
    assert.equal(await page.locator('.fatal [data-action="retry-load"]').count(), 1);

    fail = false;
    await page.locator('[data-action="retry-load"]').click();
    await page.waitForSelector('.hero');
    assert.equal(await page.locator('.region-grid .region-card').count(), 8);
    assert.equal(await page.evaluate(() => Boolean(localStorage.getItem('ritualatlas.data.v1'))), true);

    fail = true;
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.hero');
    assert.equal(await page.locator('.region-grid .region-card').count(), 8);

    await context.close();
  });
});
