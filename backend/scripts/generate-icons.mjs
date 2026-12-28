import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(backendRoot, '..');
const iconsDir = path.join(repoRoot, 'frontend', 'pwa', 'icons');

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
  if (!found) throw new Error('No Chrome/Chromium found. Set CHROME_PATH to generate icons.');
  return found;
}

const STAR = 'M256 100 286 226 412 256 286 286 256 412 226 286 100 256 226 226Z';

const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2a0a1d"/>
      <stop offset="0.6" stop-color="#4d1234"/>
      <stop offset="1" stop-color="#7a2448"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="46%" r="55%">
      <stop offset="0" stop-color="#e0719a" stop-opacity=".5"/>
      <stop offset="1" stop-color="#4d1234" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <circle cx="256" cy="256" r="236" fill="url(#glow)"/>
  <circle cx="256" cy="256" r="178" fill="none" stroke="#f8ead2" stroke-opacity=".55" stroke-width="6"/>
  <circle cx="256" cy="256" r="140" fill="none" stroke="#f8ead2" stroke-opacity=".3" stroke-width="4" stroke-dasharray="4 16"/>
  <path d="${STAR}" fill="#f8ead2" fill-opacity=".55" transform="translate(256 256) rotate(45) scale(0.6) translate(-256 -256)"/>
  <path d="${STAR}" fill="#f4c888"/>
  <circle cx="256" cy="256" r="26" fill="#fff8ec" stroke="#e9a44a" stroke-width="8"/>
</svg>`;

async function main() {
  fs.mkdirSync(iconsDir, { recursive: true });
  const browser = await chromium.launch({
    executablePath: findBrowser(),
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
    await page.setContent(
      `<!doctype html><html><head><style>html,body{margin:0;padding:0;background:#2a0a1d}svg{display:block}</style></head><body>${ICON_SVG}</body></html>`,
    );
    for (const size of [192, 512]) {
      await page.setViewportSize({ width: size, height: size });
      await page.evaluate((px) => {
        const svg = document.querySelector('svg');
        svg.setAttribute('width', String(px));
        svg.setAttribute('height', String(px));
      }, size);
      const outputPath = path.join(iconsDir, `icon-${size}.png`);
      await page.screenshot({ path: outputPath, clip: { x: 0, y: 0, width: size, height: size } });
      console.log(`wrote ${path.relative(repoRoot, outputPath)}`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
