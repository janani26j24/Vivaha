import assert from 'node:assert/strict';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';

import { createApp } from '../src/app.js';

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
  if (!found) {
    throw new Error('No Chrome/Chromium found. Set CHROME_PATH to run the browser tests.');
  }
  return found;
}

let browser;
let tempRoot;

before(async () => {
  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vivaha-e2e-'));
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

async function withApp(run) {
  fileCounter += 1;
  const progressFile = path.join(tempRoot, `progress-${fileCounter}.json`);
  const app = createApp({ progressFile });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(base, progressFile);
  } finally {
    server.close();
    server.closeAllConnections?.();
    await once(server, 'close');
  }
}

async function openPage(base, options = {}) {
  const { viewport = { width: 1440, height: 1000 }, serviceWorkers = 'block', pathName = '/', ...contextOptions } = options;
  const context = await browser.newContext({
    viewport,
    serviceWorkers,
    reducedMotion: 'reduce',
    ...contextOptions,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  await page.goto(`${base}${pathName}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.page, .fatal-screen');
  return { context, page, errors };
}

function localDayKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function assertNoErrors(errors) {
  assert.deepEqual(errors, [], `Expected no browser errors, got:\n${errors.join('\n')}`);
}

function assertNoHorizontalOverflow(page) {
  return page.evaluate(() => {
    const width = document.documentElement.scrollWidth;
    const viewport = document.documentElement.clientWidth;
    return { width, viewport, overflows: width > viewport + 1 };
  }).then(({ width, viewport, overflows }) => {
    assert.equal(overflows, false, `Page overflows horizontally: ${width}px > ${viewport}px`);
  });
}

test('Learn dashboard renders, navigates and shows the daily custom', { timeout: 60000 }, async () => {
  await withApp(async (base) => {
    const { context, page, errors } = await openPage(base);
    try {
      await page.waitForSelector('.hero');
      const heading = (await page.locator('.hero h1').innerText()).replace(/\s+/g, ' ');
      assert.equal(heading, 'Wedding customs, explained with care.');
      assert.equal(await page.title(), 'Vivaha — Wedding customs from around the world');
      assert.match(await page.locator('.hero-meta').innerText(), /32\s+customs/);
      assert.match(await page.locator('.hero-meta').innerText(), /7\s+regions/);
      assert.match(await page.locator('.hero-meta').innerText(), /26\s+quiz questions/);

      assert.equal(await page.locator('.daily-card').count(), 1);
      assert.ok((await page.locator('.daily-card .daily-title').innerText()).trim().length > 3);
      assert.equal(await page.locator('section[aria-labelledby="continue-heading"] .custom-card').count(), 3);
      assert.equal(await page.locator('.category-tile').count(), 6);
      assert.equal(await page.locator('.category-tile').first().locator('.category-tile__count').innerText(), '4 customs');

      assert.equal(await page.locator('.sidebar [data-nav="learn"]').getAttribute('aria-current'), 'page');

      await page.locator('.sidebar [data-nav="explore"]').click();
      await page.waitForURL('**/explore');
      await page.waitForSelector('.explore-panel');
      assert.match(await page.locator('h1').innerText(), /Explore the customs/);
      assert.equal(await page.locator('#explore-results .custom-card').count(), 32);
      assert.equal(await page.locator('.sidebar [data-nav="explore"]').getAttribute('aria-current'), 'page');
      assert.match(await page.locator('#explore-count').innerText(), /Showing 32 of 32 customs/);

      await page.goBack();
      await page.waitForSelector('.hero');
      assert.match(await page.locator('.hero h1').innerText(), /Wedding customs/);
      assertNoErrors(errors);
    } finally {
      await context.close();
    }
  });
});

test('Explore searches, filters by region and theme, and remembers bookmarks', { timeout: 60000 }, async () => {
  await withApp(async (base) => {
    const { context, page, errors } = await openPage(base, { pathName: '/explore' });
    try {
      await page.waitForSelector('#explore-search');
      assert.equal(await page.locator('#explore-results .custom-card').count(), 32);

      await page.fill('#explore-search', 'henna');
      await page.waitForFunction(() => document.querySelectorAll('#explore-results .custom-card').length === 2);
      const titles = await page.locator('#explore-results .card-title').allInnerTexts();
      assert.ok(titles.some((title) => title.includes('Mehndi')));
      assert.ok(titles.some((title) => title.includes('Kina Gecesi')));
      assert.match(page.url(), /[?&]q=henna/);

      await page.locator('[data-action="explore-region"][data-value="Europe"]').click();
      await page.waitForFunction(() => document.querySelectorAll('#explore-results .custom-card').length === 0);
      assert.match(await page.locator('#explore-results .empty-state').innerText(), /No customs match those filters/);
      assert.equal(await page.locator('#explore-clear').isVisible(), true);

      await page.fill('#explore-search', 'bread');
      await page.waitForFunction(() => document.querySelectorAll('#explore-results .custom-card').length === 1);
      assert.match(await page.locator('#explore-results .card-title').innerText(), /Karavai/);
      assert.match(page.url(), /region=Europe/);
      assert.match(page.url(), /q=bread/);

      const bookmark = page.locator('#explore-results .bookmark-button');
      assert.equal(await bookmark.getAttribute('aria-pressed'), 'false');
      await bookmark.click();
      await page.waitForSelector('#explore-results .bookmark-button[aria-pressed="true"]');
      assert.deepEqual(
        await page.evaluate(() => JSON.parse(localStorage.getItem('vivaha.progress.v1')).bookmarked),
        ['karavai'],
      );

      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#explore-results .custom-card');
      assert.equal(await page.inputValue('#explore-search'), 'bread');
      assert.equal(await page.locator('#explore-results .custom-card').count(), 1);
      assert.equal(await page.locator('#explore-results .bookmark-button').getAttribute('aria-pressed'), 'true');

      await page.locator('#explore-clear').click();
      await page.waitForFunction(() => document.querySelectorAll('#explore-results .custom-card').length === 32);
      assert.equal(await page.inputValue('#explore-search'), '');
      assert.equal(await page.locator('#explore-results .custom-card').count(), 32);
      assert.doesNotMatch(page.url(), /\?/);

      await page.fill('#explore-search', 'henna');
      await page.waitForFunction(() => document.querySelectorAll('#explore-results .custom-card').length === 2);
      await page.locator('[data-action="explore-clear-search"]').click();
      await page.waitForFunction(() => document.querySelectorAll('#explore-results .custom-card').length === 32);
      assert.equal(await page.inputValue('#explore-search'), '');

      await page.locator('[data-action="explore-region"][data-value="Europe"]').click();
      await page.waitForFunction(() => document.querySelectorAll('#explore-results .custom-card').length === 5);
      await page.locator('[data-action="explore-category"][data-value="Feast & celebration"]').click();
      await page.waitForFunction(() => document.querySelectorAll('#explore-results .custom-card').length === 2);
      const europeFeastTitles = await page.locator('#explore-results .card-title').allInnerTexts();
      assert.ok(europeFeastTitles.some((title) => title.includes('Karavai')));
      assert.ok(europeFeastTitles.some((title) => title.includes('Quaich')));
      assert.match(page.url(), /region=Europe/);
      assert.match(page.url(), /category=Feast/);

      await page.locator('.sidebar [data-nav="learn"]').click();
      await page.waitForSelector('.hero');
      await page.locator('.category-tile', { hasText: 'Attire & symbols' }).click();
      await page.waitForURL(/\/explore\?category=Attire/);
      await page.waitForFunction(() => document.querySelectorAll('#explore-results .custom-card').length === 4);
      assert.equal(await page.locator('[data-action="explore-category"][data-value="Attire & symbols"]').getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('[data-action="explore-region"][data-value="All regions"]').getAttribute('aria-pressed'), 'true');

      assertNoErrors(errors);
    } finally {
      await context.close();
    }
  });
});

test('Custom detail teaches, marks progress, persists it and links related customs', { timeout: 60000 }, async () => {
  await withApp(async (base) => {
    const { context, page, errors } = await openPage(base, { pathName: '/custom/haldi' });
    try {
      await page.waitForSelector('.detail-hero');
      assert.equal((await page.locator('.detail-title').innerText()).trim(), 'Haldi Ceremony');
      assert.equal(await page.title(), 'Haldi Ceremony · Vivaha');
      const sectionTitles = await page.locator('.story-card h2').allInnerTexts();
      assert.deepEqual(sectionTitles, ['What it means', 'How it is practiced', 'Etiquette & respect']);
      assert.equal(await page.locator('.step-list li').count(), 3);
      assert.equal(await page.locator('.check-list li').count(), 3);
      assert.equal(await page.locator('.related-link').count(), 2);

      const learnButton = page.locator('[data-action="toggle-learned"]');
      assert.equal(await learnButton.getAttribute('aria-pressed'), 'false');
      await learnButton.click();
      await page.waitForSelector('[data-action="toggle-learned"][aria-pressed="true"]');
      assert.match(await page.locator('[data-action="toggle-learned"]').innerText(), /Learned/);
      assert.match(await page.locator('.detail-hero .offline-ready').innerText(), /Learned/);
      assert.match(await page.locator('.toast').innerText(), /Marked “Haldi Ceremony” as learned/);

      await page.locator('.detail-hero__actions .bookmark-button').click();
      await page.waitForSelector('.detail-hero__actions .bookmark-button[aria-pressed="true"]');
      assert.match(await page.locator('.detail-hero__actions .bookmark-button').innerText(), /Saved/);

      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.detail-hero');
      assert.equal(await page.locator('[data-action="toggle-learned"]').getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('.detail-hero__actions .bookmark-button').getAttribute('aria-pressed'), 'true');

      await page.locator('.related-link', { hasText: 'Mehndi (Henna Night)' }).click();
      await page.waitForURL('**/custom/mehndi');
      await page.waitForFunction(() => document.querySelector('.detail-title')?.textContent.includes('Mehndi'));
      assert.equal(await page.locator('[data-action="toggle-learned"]').getAttribute('aria-pressed'), 'false');
      await page.goBack();
      await page.waitForFunction(() => document.querySelector('.detail-title')?.textContent.includes('Haldi'));

      await page.locator('.back-link').click();
      await page.waitForURL('**/explore');
      await page.waitForSelector('.explore-panel');

      await page.goto(`${base}/custom/not-a-real-custom`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.page .empty-state');
      assert.match(await page.locator('h1').innerText(), /We could not find that custom/);
      assert.match(await page.locator('title').innerText(), /Custom not found/);

      await page.goto(`${base}/somewhere/else`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.page .empty-state');
      assert.match(await page.locator('h1').innerText(), /This page wandered off/);
      assertNoErrors(errors);
    } finally {
      await context.close();
    }
  });
});

test('Quiz plays a full regional round, explains answers, records progress and syncs it', { timeout: 90000 }, async () => {
  await withApp(async (base) => {
    const bank = await (await fetch(`${base}/api/quiz/bank`)).json();
    const byPrompt = new Map(bank.map((question) => [question.prompt, question]));
    const { context, page, errors } = await openPage(base, { pathName: '/quiz' });
    try {
      await page.waitForSelector('.quiz-panel');
      assert.match(await page.locator('h1').innerText(), /How well do you know wedding traditions/);
      assert.equal(await page.locator('.region-choice').count(), 8);
      assert.match(await page.locator('[data-action="quiz-start"]').innerText(), /Start 5-question quiz/);

      await page.locator('.region-choice', { hasText: 'Europe' }).click();
      await page.waitForSelector('[data-action="quiz-start"]:not([disabled])');
      assert.match(await page.locator('[data-action="quiz-start"]').innerText(), /Start 4-question quiz/);

      await page.locator('[data-action="quiz-start"]').click();
      await page.waitForSelector('.question-card');

      for (let index = 0; index < 4; index += 1) {
        await page.waitForFunction(
          (expected) => document.querySelector('.question-number')?.textContent.trim() === `Question ${expected}`,
          index + 1,
        );
        const prompt = (await page.locator('.question-prompt').innerText()).trim();
        const question = byPrompt.get(prompt);
        assert.ok(question, `Question not found in bank: ${prompt}`);
        const chosen = index === 0 ? (question.correctIndex + 1) % question.options.length : question.correctIndex;
        await page.locator(`.option-btn[data-index="${chosen}"]`).click();
        await page.waitForSelector('#quiz-feedback');

        if (index === 0) {
          assert.equal(await page.locator('.option-btn.is-wrong').count(), 1);
          assert.equal(await page.locator('.option-btn.is-correct').count(), 1);
          assert.match(await page.locator('#quiz-feedback').innerText(), /Not quite — the answer is:/);
          assert.ok((await page.locator('#quiz-feedback p').innerText()).length > 20);
          assert.match(await page.locator('.quiz-progress-row__score').innerText(), /Score:\s*0/);
        } else {
          assert.match(await page.locator('#quiz-feedback').innerText(), /Correct!/);
        }

        if (index < 3) {
          await page.locator('#quiz-next').click();
        } else {
          assert.match(await page.locator('.quiz-progress-row__score').innerText(), /Score:\s*3/);
          await page.locator('#quiz-next').click();
        }
      }

      await page.waitForSelector('.result-hero');
      assert.equal((await page.locator('.score-ring__label strong').innerText()).trim(), '75%');
      assert.equal((await page.locator('.result-copy h1').innerText()).trim(), 'Well done!');
      assert.match(await page.locator('.result-chips').innerText(), /3 of 4 correct/);
      assert.match(await page.locator('.result-chips').innerText(), /1-day streak/);
      assert.equal(await page.locator('.review-item').count(), 4);
      assert.equal(await page.locator('.review-item[open]').count(), 1);
      assert.equal(await page.locator('.review-status--ok').count(), 3);
      assert.equal(await page.locator('.review-status--bad').count(), 1);
      assert.match(await page.locator('.review-item[open]').innerText(), /Correct answer:/);

      const savedProgress = await page.evaluate(() => JSON.parse(localStorage.getItem('vivaha.progress.v1')));
      assert.equal(savedProgress.quizResults.length, 1);
      assert.equal(savedProgress.quizResults[0].score, 3);
      assert.equal(savedProgress.quizResults[0].total, 4);
      assert.equal(savedProgress.quizResults[0].region, 'Europe');
      assert.equal(savedProgress.quizResults[0].percent, 75);
      assert.equal(savedProgress.streak, 1);
      assert.equal(savedProgress.lastActiveDay, localDayKey());

      let serverResults = { results: [] };
      for (let attempt = 0; attempt < 20; attempt += 1) {
        serverResults = await (await fetch(`${base}/api/progress/quiz-results`)).json();
        if (serverResults.results.length === 1) break;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      assert.equal(serverResults.results.length, 1);
      assert.equal(serverResults.results[0].score, 3);
      assert.equal(serverResults.results[0].total, 4);
      assert.equal(serverResults.results[0].region, 'Europe');

      await page.locator('.sidebar [data-nav="progress"]').click();
      await page.waitForURL('**/progress');
      await page.waitForSelector('.stat-grid');
      const statValues = await page.locator('.stat-card__value').allInnerTexts();
      assert.deepEqual(statValues.map((value) => value.trim()), ['0/32', '0', '1', '75%']);
      assert.equal(await page.locator('.attempt-row').count(), 1);
      assert.match(await page.locator('.attempt-row').innerText(), /3 of 4 correct/);
      assert.match(await page.locator('.attempt-row').innerText(), /Europe/);

      await page.locator('.sidebar [data-nav="quiz"]').click();
      await page.waitForURL('**/quiz');
      await page.waitForSelector('.quiz-panel');
      assert.match(await page.locator('[data-action="quiz-start"]').innerText(), /Start 4-question quiz/);
      assert.match(await page.locator('.quiz-side-card--dark').innerText(), /75%/);
      assert.match(await page.locator('.quiz-side-card--dark').innerText(), /1\s+Day streak/);

      assertNoErrors(errors);
    } finally {
      await context.close();
    }
  });
});

test('Progress shows stats, switches theme, confirms reset and keeps the theme', { timeout: 60000 }, async () => {
  await withApp(async (base) => {
    const { context, page, errors } = await openPage(base);
    try {
      await page.waitForSelector('.hero');
      const seed = {
        learned: ['haldi', 'mehndi'],
        bookmarked: ['haldi', 'chinese_tea_ceremony'],
        quizResults: [
          { id: 'seed-1', takenAt: new Date().toISOString(), score: 4, total: 5, region: 'Europe', percent: 80 },
        ],
        streak: 3,
        lastActiveDay: localDayKey(),
        theme: 'system',
      };
      await page.evaluate((progress) => localStorage.setItem('vivaha.progress.v1', JSON.stringify(progress)), seed);
      await page.goto(`${base}/progress`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.stat-grid');

      let values = (await page.locator('.stat-card__value').allInnerTexts()).map((value) => value.trim());
      assert.deepEqual(values, ['2/32', '2', '3', '80%']);
      assert.equal(await page.locator('section[aria-labelledby="saved-heading"] .custom-card').count(), 2);
      assert.equal(await page.locator('.attempt-row').count(), 1);
      assert.match(await page.locator('.library-progress').innerText(), /2 of 32 customs marked as learned/);

      await page.locator('[data-action="set-theme"][data-theme="dark"]').click();
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
      assert.equal(await page.locator('[data-action="set-theme"][data-theme="dark"]').getAttribute('aria-pressed'), 'true');
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('vivaha.progress.v1')).theme), 'dark');
      assert.equal(await page.locator('meta[name="theme-color"]').getAttribute('content'), '#140f12');

      await page.locator('[data-action="reset-open"]').click();
      await page.waitForSelector('#confirm-dialog[open]');
      assert.match(await page.locator('#confirm-dialog').innerText(), /Reset learning progress/);
      await page.locator('[data-action="reset-cancel"]').click();
      await page.waitForFunction(() => !document.querySelector('#confirm-dialog')?.open);
      values = (await page.locator('.stat-card__value').allInnerTexts()).map((value) => value.trim());
      assert.deepEqual(values, ['2/32', '2', '3', '80%']);

      await page.locator('[data-action="reset-open"]').click();
      await page.waitForSelector('#confirm-dialog[open]');
      await page.locator('[data-action="reset-confirm"]').click();
      await page.waitForFunction(() => document.querySelector('.stat-card__value')?.textContent.trim() === '0/32');
      values = (await page.locator('.stat-card__value').allInnerTexts()).map((value) => value.trim());
      assert.deepEqual(values, ['0/32', '0', '0', '—']);
      assert.equal(await page.locator('.empty-state').count(), 2);
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
      const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('vivaha.progress.v1')));
      assert.deepEqual(stored.learned, []);
      assert.deepEqual(stored.bookmarked, []);
      assert.deepEqual(stored.quizResults, []);
      assert.equal(stored.theme, 'dark');
      assert.equal(stored.streak, 0);

      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.stat-grid');
      values = (await page.locator('.stat-card__value').allInnerTexts()).map((value) => value.trim());
      assert.deepEqual(values, ['0/32', '0', '0', '—']);
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');

      await page.locator('.sidebar [data-action="theme"]').click();
      await page.waitForFunction(() => document.documentElement.dataset.themeSetting === 'system');
      assert.equal(await page.locator('.sidebar [data-theme-label]').innerText(), 'System');
      await page.locator('.sidebar [data-action="theme"]').click();
      await page.waitForFunction(() => document.documentElement.dataset.themeSetting === 'light');
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');

      assertNoErrors(errors);
    } finally {
      await context.close();
    }
  });
});

test('Service worker keeps the app, library and quiz usable offline', { timeout: 90000 }, async () => {
  await withApp(async (base) => {
    const { context, page } = await openPage(base, { serviceWorkers: 'allow' });
    try {
      await page.waitForSelector('.hero');
      await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
        if (!navigator.serviceWorker.controller) {
          await new Promise((resolve) => {
            navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true });
            setTimeout(resolve, 4000);
          });
        }
        const cache = await caches.open('vivaha-shell-v1');
        const keys = await cache.keys();
        const needed = ['/styles.css', '/app.js', '/api/customs', '/api/meta', '/api/quiz/bank'];
        for (let attempt = 0; attempt < 30; attempt += 1) {
          const current = await cache.keys();
          if (needed.every((suffix) => current.some((request) => new URL(request.url).pathname === suffix))) break;
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
        return keys.length;
      });

      await context.setOffline(true);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.hero', { timeout: 10000 });
      await page.waitForSelector('.offline-note');
      assert.match(await page.locator('.offline-note').innerText(), /You are offline/);
      assert.equal(await page.locator('.daily-card').count(), 1);

      await page.locator('.sidebar [data-nav="explore"]').click();
      await page.waitForSelector('#explore-search');
      assert.equal(await page.locator('#explore-results .custom-card').count(), 32);
      await page.fill('#explore-search', 'haldi');
      await page.waitForFunction(() => document.querySelectorAll('#explore-results .custom-card').length === 1);
      assert.match(await page.locator('#explore-results .card-title').innerText(), /Haldi Ceremony/);

      await page.locator('.sidebar [data-nav="quiz"]').click();
      await page.waitForSelector('.quiz-panel');
      await page.locator('.region-choice', { hasText: 'Europe' }).click();
      await page.locator('[data-action="quiz-start"]').click();
      await page.waitForSelector('.question-card', { timeout: 10000 });
      assert.ok((await page.locator('.question-prompt').innerText()).length > 10);
      assert.equal(await page.locator('.option-btn').count(), 4);

      await context.setOffline(false);
      await page.waitForFunction(() => !document.querySelector('.offline-note'), null, { timeout: 10000 });
      assert.equal(await page.locator('.question-card').count(), 1);
    } finally {
      await context.close();
    }
  });
});

test('Mobile layout uses bottom navigation, fits the viewport and remains interactive', { timeout: 60000 }, async () => {
  await withApp(async (base) => {
    const { context, page, errors } = await openPage(base, {
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    try {
      await page.waitForSelector('.hero');
      assert.equal(await page.locator('.sidebar').isVisible(), false);
      assert.equal(await page.locator('.bottom-nav').isVisible(), true);
      assert.equal(await page.locator('.mobile-topbar').isVisible(), true);
      for (const label of ['Learn', 'Explore', 'Quiz', 'Progress']) {
        assert.equal(await page.locator('.bottom-link', { hasText: label }).isVisible(), true);
      }
      await assertNoHorizontalOverflow(page);

      await page.locator('.bottom-link', { hasText: 'Explore' }).click();
      await page.waitForSelector('#explore-search');
      await assertNoHorizontalOverflow(page);
      await page.fill('#explore-search', 'henna');
      await page.waitForFunction(() => document.querySelectorAll('#explore-results .custom-card').length === 2);

      await page.locator('#explore-results .custom-card .card-link').first().click();
      await page.waitForSelector('.detail-hero');
      await assertNoHorizontalOverflow(page);
      assert.match(await page.locator('.bottom-link.is-active').innerText(), /Explore/);

      await page.locator('.bottom-link', { hasText: 'Progress' }).click();
      await page.waitForSelector('.stat-grid');
      await assertNoHorizontalOverflow(page);

      await page.locator('.bottom-link', { hasText: 'Learn' }).click();
      await page.waitForSelector('.hero');
      const beforeSetting = await page.evaluate(() => document.documentElement.dataset.themeSetting);
      await page.locator('.mobile-topbar [data-action="theme"]').click();
      await page.waitForFunction((previous) => document.documentElement.dataset.themeSetting !== previous, beforeSetting);
      assert.ok(['light', 'dark'].includes(await page.evaluate(() => document.documentElement.dataset.theme)));
      await assertNoHorizontalOverflow(page);

      assertNoErrors(errors);
    } finally {
      await context.close();
    }
  });
});
