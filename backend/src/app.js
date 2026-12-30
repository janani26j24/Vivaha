import { createReadStream, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import defaultCatalog from './catalog.js';
import { ProgressStore, validateSnapshotPayload } from './progress-store.js';

const DEFAULT_WEB_DIR = fileURLToPath(new URL('../../frontend/pwa', import.meta.url));

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

const API_BODY_LIMIT = 16 * 1024;
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'",
};

function sendJson(res, status, payload, extraHeaders = {}) {
  if (res.writableEnded) return;
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function sendText(res, status, message, extraHeaders = {}) {
  if (res.writableEnded) return;
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(message),
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(message);
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        tooLarge = true;
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) {
        const error = new Error('Request body is too large.');
        error.status = 413;
        reject(error);
        return;
      }
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', (error) => reject(error));
  });
}

function cleanPathname(pathname) {
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.slice(0, -1);
  return pathname;
}

function parseApiFilters(url, catalog) {
  const region = (url.searchParams.get('region') ?? '').trim();
  const stage = (url.searchParams.get('stage') ?? '').trim();
  const theme = (url.searchParams.get('theme') ?? '').trim();
  const q = (url.searchParams.get('q') ?? '').trim();
  if (region && !catalog.regionById.has(region)) {
    return { error: `Unknown region: ${region}` };
  }
  if (stage && !catalog.stageById.has(stage)) {
    return { error: `Unknown stage: ${stage}` };
  }
  if (theme && !catalog.themeIds.has(theme)) {
    return { error: `Unknown theme: ${theme}` };
  }
  return { filters: { region, stage, theme, q } };
}

function methodNotAllowed(res, allow) {
  sendJson(res, 405, { error: 'Method not allowed.' }, { Allow: allow });
}

async function handleApi({ req, res, url, catalog, progressStore }) {
  const method = req.method ?? 'GET';
  const pathname = cleanPathname(url.pathname);
  const segments = pathname.split('/').filter(Boolean).map((segment) => {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  });
  // segments[0] === 'api'
  const resource = segments[1];
  const id = segments[2];
  const hasExtra = segments.length > 3;

  if (hasExtra) {
    sendJson(res, 404, { error: 'API route not found.' });
    return;
  }

  if (resource === 'health') {
    if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');
    return sendJson(res, 200, {
      status: 'ok',
      name: catalog.info.name,
      version: catalog.info.version,
      counts: catalog.counts,
      time: new Date().toISOString(),
    });
  }

  if (resource === 'meta') {
    if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');
    return sendJson(res, 200, catalog.meta());
  }

  if (resource === 'bundle') {
    if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');
    return sendJson(res, 200, catalog.bundle());
  }

  if (resource === 'regions') {
    if (id) {
      if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');
      const region = catalog.getRegion(id);
      if (!region) return sendJson(res, 404, { error: `Region not found: ${id}` });
      return sendJson(res, 200, region);
    }
    if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');
    return sendJson(res, 200, {
      count: catalog.regions.length,
      regions: catalog.regions.map((region) => ({ ...region })),
    });
  }

  if (resource === 'customs') {
    if (id) {
      if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');
      const custom = catalog.getCustom(id);
      if (!custom) return sendJson(res, 404, { error: `Custom not found: ${id}` });
      return sendJson(res, 200, custom);
    }
    if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');
    const parsed = parseApiFilters(url, catalog);
    if (parsed.error) return sendJson(res, 400, { error: parsed.error });
    const customs = catalog.listCustoms(parsed.filters);
    return sendJson(res, 200, { count: customs.length, filters: parsed.filters, customs });
  }

  if (resource === 'journeys') {
    if (id) {
      if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');
      const journey = catalog.getJourney(id);
      if (!journey) return sendJson(res, 404, { error: `Journey not found: ${id}` });
      return sendJson(res, 200, journey);
    }
    if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');
    const journeys = catalog.listJourneys();
    return sendJson(res, 200, { count: journeys.length, journeys });
  }

  if (resource === 'quiz') {
    if (id) return sendJson(res, 404, { error: 'API route not found.' });
    if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');
    const region = (url.searchParams.get('region') ?? '').trim();
    if (region && !catalog.regionById.has(region)) return sendJson(res, 400, { error: `Unknown region: ${region}` });
    const countParam = url.searchParams.get('count');
    let count = 5;
    if (countParam !== null) {
      if (!/^\d+$/.test(countParam) || Number(countParam) < 1 || Number(countParam) > 20) {
        return sendJson(res, 400, { error: 'count must be a whole number between 1 and 20.' });
      }
      count = Number(countParam);
    }
    const questions = catalog.listQuiz({ region, count });
    return sendJson(res, 200, { count: questions.length, region: region || null, questions });
  }

  if (resource === 'scenarios') {
    if (id) return sendJson(res, 404, { error: 'API route not found.' });
    if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');
    return sendJson(res, 200, { count: catalog.scenarios.length, scenarios: catalog.scenarios });
  }

  if (resource === 'glossary') {
    if (id) return sendJson(res, 404, { error: 'API route not found.' });
    if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');
    const region = (url.searchParams.get('region') ?? '').trim();
    if (region && !catalog.regionById.has(region)) return sendJson(res, 400, { error: `Unknown region: ${region}` });
    const terms = catalog.listGlossary({ region, q: url.searchParams.get('q') ?? '' });
    return sendJson(res, 200, { count: terms.length, terms });
  }

  if (resource === 'etiquette') {
    if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');
    if (id) {
      const guide = catalog.getEtiquette(id);
      if (!guide) return sendJson(res, 404, { error: `Etiquette guide not found: ${id}` });
      return sendJson(res, 200, guide);
    }
    const guides = catalog.getEtiquetteGuides();
    return sendJson(res, 200, { count: guides.length, guides });
  }

  if (resource === 'progress') {
    if (id) return sendJson(res, 404, { error: 'API route not found.' });
    if (method === 'GET' || method === 'HEAD') {
      const snapshots = progressStore.list();
      return sendJson(res, 200, { summary: progressStore.summary(), snapshots });
    }
    if (method === 'DELETE') {
      progressStore.clear();
      res.writeHead(204, { 'Cache-Control': 'no-store' });
      res.end();
      return undefined;
    }
    if (method === 'POST') {
      const rawBody = await readBody(req, API_BODY_LIMIT);
      let payload;
      try {
        payload = JSON.parse(rawBody || '{}');
      } catch {
        return sendJson(res, 400, { error: 'Request body must be valid JSON.' });
      }
      const { errors, value } = validateSnapshotPayload(payload);
      if (errors.length > 0) return sendJson(res, 400, { error: errors.join(' '), errors });
      const snapshot = progressStore.save(value);
      return sendJson(res, 201, { snapshot, summary: progressStore.summary() });
    }
    return methodNotAllowed(res, 'GET, POST, DELETE');
  }

  return sendJson(res, 404, { error: 'API route not found.' });
}

function handleStatic({ req, res, url, webDir }) {
  const method = req.method ?? 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    return sendText(res, 405, 'Method not allowed.', { Allow: 'GET, HEAD' });
  }

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return sendText(res, 400, 'Bad request.');
  }
  if (pathname.includes('\0')) return sendText(res, 400, 'Bad request.');

  const root = path.resolve(webDir);
  const relative = pathname.replace(/^[/\\]+/, '') || 'index.html';
  const resolved = path.resolve(root, relative);
  if (resolved !== root && !resolved.startsWith(`${root}${path.sep}`)) {
    return sendText(res, 403, 'Forbidden.');
  }

  let target = null;
  if (existsSync(resolved) && statSync(resolved).isFile()) {
    target = resolved;
  } else if (!path.extname(relative) && String(req.headers.accept ?? '').includes('text/html')) {
    target = path.join(root, 'index.html');
  }

  if (!target || !existsSync(target)) {
    return sendText(res, 404, 'Not found.');
  }

  const ext = path.extname(target).toLowerCase();
  const stat = statSync(target);
  const isShellAsset = ['.html', '.js', '.css', '.webmanifest'].includes(ext);
  const cacheControl = isShellAsset ? 'no-cache' : 'public, max-age=86400';
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': cacheControl,
    'Last-Modified': stat.mtime.toUTCString(),
  });
  if (method === 'HEAD') {
    res.end();
    return undefined;
  }
  const stream = createReadStream(target);
  stream.on('error', () => {
    if (!res.headersSent) sendText(res, 500, 'Could not read the requested file.');
    else res.destroy();
  });
  stream.pipe(res);
  return undefined;
}

export function createApp({
  catalog = defaultCatalog,
  progressStore = new ProgressStore(),
  webDir = DEFAULT_WEB_DIR,
  logger = console,
} = {}) {
  return async function app(req, res) {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      res.setHeader(name, value);
    }

    let url;
    try {
      url = new URL(req.url ?? '/', 'http://localhost');
    } catch {
      sendText(res, 400, 'Bad request.');
      return;
    }

    try {
      if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
        await handleApi({ req, res, url, catalog, progressStore });
      } else {
        handleStatic({ req, res, url, webDir });
      }
    } catch (error) {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (error?.status === 413) {
        sendJson(res, 413, { error: 'Request body is too large.' }, { Connection: 'close' });
        return;
      }
      logger?.error?.('Unhandled request error:', error);
      if (url.pathname.startsWith('/api/')) {
        sendJson(res, 500, { error: 'Something went wrong on the server.' });
      } else {
        sendText(res, 500, 'Something went wrong on the server.');
      }
    }
  };
}

export default createApp;
