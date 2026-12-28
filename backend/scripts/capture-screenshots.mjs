import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

import { createApp } from '../src/app.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(backendRoot, '..');
const outputDir = path.join(repoRoot, 'assets', 'screenshots');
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
  if (!found) throw new Error('No Chrome/Chromium found. Set CHROME_PATH to capture screenshots.');
  return found;
}

function dayKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function daysAgo(days, hour = 18) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 15, 0, 0);
  return date.toISOString();
}

function card(box, days = 0) {
  return { box, reviews: box === 'got' ? 2 : 1, lastReviewed: daysAgo(days) };
}

function seedProgress(overrides = {}) {
  return {
    version: 1,
    theme: 'light',
    learned: [
      'mehndi',
      'baraat',
      'saptapadi',
      'chinese_tea_ceremony',
      'handfasting',
      'yaqona',
      'lei_exchange',
      'el_lazo',
      'knocking_ceremony',
      'stefana',
    ],
    bookmarks: ['vidaai', 'sofreh_aghd', 'koloa'],
    activeJourney: 'south-asian-wedding',
    cards: {
      mehndi: card('got', 2),
      baraat: card('got', 2),
      saptapadi: card('got', 1),
      chinese_tea_ceremony: card('got', 3),
      handfasting: card('got', 4),
      lei_exchange: card('got', 1),
      el_lazo: card('got', 3),
      knocking_ceremony: card('got', 5),
      stefana: card('got', 2),
      yaqona: card('again', 1),
      koloa: card('again', 0),
    },
    cardSessions: [
      { date: daysAgo(0, 9), deck: 'smart', total: 6, got: 4 },
      { date: daysAgo(1, 20), deck: 'review', total: 4, got: 3 },
      { date: daysAgo(3, 19), deck: 'all', total: 10, got: 7 },
    ],
    streak: { count: 4, lastDay: dayKey() },
    ...overrides,
  };
}

function summarySeed() {
  const allIds = [
    'knocking_ceremony', 'kente_cloth', 'dobale', 'libation', 'buna',
    'las_arras', 'el_lazo', 'dollar_dance', 'black_cake', 'jumping_the_broom',
    'chinese_tea_ceremony', 'door_games', 'double_happiness', 'san_san_kudo', 'pyebaek',
    'polterabend', 'stefana', 'bread_and_salt', 'confetti_almonds', 'handfasting',
    'henna_night', 'aqd_kitab', 'zaffa', 'sofreh_aghd', 'taki_toreni',
    'lei_exchange', 'yaqona', 'koloa', 'powhiri', 'earth_oven_feast',
    'mehndi', 'baraat', 'saptapadi', 'mangalsutra', 'vidaai',
    'akad_nikah', 'rod_nam_dam_hua', 'betel_and_areca', 'bersanding', 'pamamanhikan',
  ];
  const cards = {};
  for (const id of allIds) cards[id] = card(id === 'koloa' ? 'again' : 'got', 1);
  return {
    version: 1,
    theme: 'light',
    learned: allIds,
    bookmarks: ['vidaai', 'sofreh_aghd'],
    activeJourney: 'pacific-wedding',
    cards,
    cardSessions: [
      { date: daysAgo(0, 9), deck: 'review', total: 3, got: 2 },
      { date: daysAgo(1, 20), deck: 'smart', total: 12, got: 10 },
    ],
    streak: { count: 6, lastDay: dayKey() },
  };
}

async function openSeededPage(browser, base, { progress, pathName = '/', errors, ...contextOptions }) {
  const context = await browser.newContext({
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
    ...contextOptions,
  });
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
  const collected = errors ?? [];
  page.on('pageerror', (error) => collected.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') collected.push(`console: ${message.text()}`);
  });
  await page.goto(`${base}${pathName}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .hero, #app .page-head, #app .fatal');
  return { context, page, errors: collected };
}

async function main() {
  fs.mkdirSync(outputDir, { recursive: true });
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ritualatlas-shots-'));
  const app = createApp({ progressFile: path.join(tempRoot, 'progress.json') });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({
    executablePath: findBrowser(),
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const captured = [];
  const errors = [];

  async function snap(page, name, options = {}) {
    await page.waitForTimeout(180);
    await page.screenshot({ path: path.join(outputDir, name), ...options });
    captured.push(name);
  }

  async function goHash(page, hash, selector) {
    await page.evaluate((value) => {
      location.hash = value;
    }, hash);
    await page.waitForSelector(selector);
  }

  try {
    const desktop = await openSeededPage(browser, base, {
      progress: seedProgress(),
      viewport: { width: 1440, height: 1000 },
      errors,
    });
    await snap(desktop.page, '01-home.png');

    await goHash(desktop.page, '#/atlas', '.custom-grid .custom-card');
    await snap(desktop.page, '02-atlas.png');

    await goHash(desktop.page, '#/regions/south-asia', '.region-hero');
    await desktop.page.waitForSelector('.ritual-row');
    await snap(desktop.page, '03-region.png', { fullPage: true });

    await goHash(desktop.page, '#/customs/saptapadi', '.detail-head');
    await snap(desktop.page, '04-ritual-detail.png', { fullPage: true });

    await goHash(desktop.page, '#/journeys', '.journey-grid .journey-card');
    await snap(desktop.page, '05-journeys.png');

    await goHash(desktop.page, '#/journeys/south-asian-wedding', '.journey-hero');
    await desktop.page.waitForSelector('.step-card');
    await snap(desktop.page, '06-journey-detail.png', { fullPage: true });

    await goHash(desktop.page, '#/practice', '.practice-panel');
    await snap(desktop.page, '07-practice.png');

    await desktop.page.locator('[data-action="start-session"]').click();
    await desktop.page.waitForSelector('.flashcard');
    await snap(desktop.page, '08-practice-card.png');

    await desktop.page.locator('[data-action="end-session"]').click();
    await desktop.page.waitForSelector('.practice-panel');

    await goHash(desktop.page, '#/progress', '.stat-grid');
    await snap(desktop.page, '10-progress.png', { fullPage: true });
    await desktop.context.close();

    const summary = await openSeededPage(browser, base, {
      progress: summarySeed(),
      viewport: { width: 1440, height: 1000 },
      pathName: '/#/practice',
      errors,
    });
    await summary.page.waitForSelector('.practice-panel');
    await summary.page.locator('[data-action="choose-deck"][data-deck="review"]').click();
    await summary.page.locator('[data-action="start-session"]').click();
    await summary.page.waitForSelector('.flashcard');
    await summary.page.locator('.flashcard').click();
    await summary.page.waitForSelector('.flashcard.is-flipped');
    await summary.page.locator('[data-action="grade"][data-grade="got"]').click();
    await summary.page.waitForSelector('.summary-card');
    await snap(summary.page, '09-practice-summary.png');
    await summary.context.close();

    const mobile = await openSeededPage(browser, base, {
      progress: seedProgress(),
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      errors,
    });
    await snap(mobile.page, '11-mobile-home.png');
    await mobile.context.close();

    const dark = await openSeededPage(browser, base, {
      progress: seedProgress({ theme: 'dark' }),
      viewport: { width: 1440, height: 1000 },
      errors,
    });
    await snap(dark.page, '12-dark-home.png');
    await dark.context.close();

    if (errors.length > 0) {
      throw new Error(`Browser errors while capturing screenshots:\n${errors.join('\n')}`);
    }
  } finally {
    await browser.close();
    server.close();
    server.closeAllConnections?.();
    await once(server, 'close');
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }

  console.log(`Captured ${captured.length} screenshots in ${outputDir}:`);
  for (const name of captured) console.log(`- ${name}`);
}

await main();
