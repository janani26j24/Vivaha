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
    throw new Error('No Chrome/Chromium found. Set CHROME_PATH to capture screenshots.');
  }
  return found;
}

function dayKey(date) {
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

function seedProgress() {
  return {
    learned: [
      'haldi',
      'mehndi',
      'saptapadi',
      'chinese_tea_ceremony',
      'handfasting',
      'jumping_the_broom',
      'maile_lei',
    ],
    bookmarked: ['anand_karaj', 'sofreh_aghd', 'quaich'],
    quizResults: [
      { id: 'seed-1', takenAt: daysAgo(0, 9), score: 5, total: 5, region: 'All regions', percent: 100 },
      { id: 'seed-2', takenAt: daysAgo(1, 20), score: 4, total: 5, region: 'South Asia', percent: 80 },
      { id: 'seed-3', takenAt: daysAgo(3, 19), score: 3, total: 5, region: 'Europe', percent: 60 },
    ],
    streak: 4,
    lastActiveDay: dayKey(new Date()),
    theme: 'light',
  };
}

async function createSeededContext(browser, options) {
  const { progress = seedProgress(), ...contextOptions } = options;
  const context = await browser.newContext({
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
    ...contextOptions,
  });
  await context.addInitScript((value) => {
    window.localStorage.setItem('vivaha.progress.v1', JSON.stringify(value));
  }, progress);
  return context;
}

async function openSeededPage(browser, base, options) {
  const context = await createSeededContext(browser, options);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.hero');
  return { context, page, errors };
}

async function main() {
  fs.mkdirSync(outputDir, { recursive: true });
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vivaha-shots-'));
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

  try {
    const desktop = await openSeededPage(browser, base, { viewport: { width: 1440, height: 1000 } });
    errors.push(...desktop.errors);
    await desktop.page.screenshot({ path: path.join(outputDir, '01-learn.png') });
    captured.push('01-learn.png');

    await desktop.page.locator('.sidebar [data-nav="explore"]').click();
    await desktop.page.waitForSelector('.explore-panel');
    await desktop.page.screenshot({ path: path.join(outputDir, '02-explore.png') });
    captured.push('02-explore.png');

    await desktop.page.locator('#explore-results [data-custom-id="haldi"] .card-link').click();
    await desktop.page.waitForSelector('.detail-layout');
    await desktop.page.screenshot({ path: path.join(outputDir, '03-custom-detail.png') });
    captured.push('03-custom-detail.png');

    await desktop.page.locator('.sidebar [data-nav="quiz"]').click();
    await desktop.page.waitForSelector('.quiz-setup-grid');
    await desktop.page.screenshot({ path: path.join(outputDir, '04-quiz.png') });
    captured.push('04-quiz.png');

    await desktop.page.locator('.sidebar [data-nav="progress"]').click();
    await desktop.page.waitForSelector('.stat-grid');
    await desktop.page.screenshot({ path: path.join(outputDir, '05-progress.png') });
    captured.push('05-progress.png');
    await desktop.context.close();

    const mobile = await openSeededPage(browser, base, {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    await mobile.page.screenshot({ path: path.join(outputDir, '06-mobile.png') });
    captured.push('06-mobile.png');
    await mobile.context.close();

    if (errors.length > 0) {
      throw new Error(`Browser errors while capturing screenshots:\n${errors.join('\n')}`);
    }
  } finally {
    await browser.close();
    server.close();
    server.closeAllConnections?.();
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }

  console.log(`Captured ${captured.length} screenshots in ${outputDir}:`);
  for (const name of captured) console.log(`- ${name}`);
}

await main();
