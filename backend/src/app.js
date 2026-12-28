import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadContent } from './content.js';
import { ProgressStore } from './progress-store.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(backendRoot, '..');

export const defaultWebDir = path.join(repoRoot, 'frontend', 'pwa');
export const defaultProgressFile = path.join(backendRoot, 'storage', 'progress.json');

const MAX_BODY_BYTES = 32 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

class HttpError extends Error {
  constructor(status, message, headers = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.headers = headers;
  }
}

function sendJson(res, status, payload, headers = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-cache',
    ...headers,
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;

    req.on('data', (chunk) => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (tooLarge) {
        reject(new HttpError(413, 'Request body is too large.'));
        return;
      }
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        reject(new HttpError(400, 'Request body must be valid JSON.'));
        return;
      }
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch {
        reject(new HttpError(400, 'Request body must be valid JSON.'));
        return;
      }
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        reject(new HttpError(400, 'Request body must be a JSON object.'));
        return;
      }
      resolve(parsed);
    });

    req.on('error', (error) => reject(error));
  });
}

const SNAPSHOT_LIMITS = {
  learned: [0, 500],
  mastered: [0, 500],
  journeysCompleted: [0, 100],
  streak: [0, 3650],
};

function validateSnapshot(payload) {
  const { deviceId } = payload;
  if (typeof deviceId !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(deviceId)) {
    throw new HttpError(400, 'deviceId must be 8-64 letters, digits, hyphens or underscores.');
  }
  const clean = { deviceId };
  for (const [field, [min, max]] of Object.entries(SNAPSHOT_LIMITS)) {
    const value = payload[field];
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new HttpError(400, `${field} must be an integer between ${min} and ${max}.`);
    }
    clean[field] = value;
  }
  return clean;
}

function safeResolve(root, urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;
  const relative = decoded.replace(/^[/\\]+/, '');
  const target = path.resolve(root, relative);
  if (target !== root && !target.startsWith(root + path.sep)) return null;
  return target;
}

function parseUrl(req) {
  try {
    return new URL(req.url ?? '/', 'http://localhost');
  } catch {
    throw new HttpError(400, 'Malformed request URL.');
  }
}

function decodeParam(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    throw new HttpError(400, 'Invalid path encoding.');
  }
}

export function createApp(options = {}) {
  const content = options.content ?? loadContent(options.dataDir);
  const webDir = path.resolve(options.webDir ?? process.env.RITUALATLAS_WEB_DIR ?? defaultWebDir);
  const progressFile = path.resolve(
    options.progressFile ?? process.env.RITUALATLAS_PROGRESS_FILE ?? defaultProgressFile,
  );
  const progressStore = options.progressStore ?? new ProgressStore(progressFile);
  const indexFile = path.join(webDir, 'index.html');

  const routes = [
    {
      pattern: /^\/api\/health$/,
      handlers: {
        GET: () => ({
          status: 200,
          body: {
            status: 'ok',
            name: 'RitualAtlas API',
            customs: content.customs.length,
            regions: content.regions.length,
            journeys: content.journeys.length,
            glossary: content.glossary.length,
          },
        }),
      },
    },
    {
      pattern: /^\/api\/meta$/,
      handlers: { GET: () => ({ status: 200, body: content.meta }) },
    },
    {
      pattern: /^\/api\/atlas$/,
      handlers: { GET: () => ({ status: 200, body: content.atlas }) },
    },
    {
      pattern: /^\/api\/regions$/,
      handlers: { GET: () => ({ status: 200, body: { regions: content.listRegions() } }) },
    },
    {
      pattern: /^\/api\/regions\/([^/]+)$/,
      handlers: {
        GET: ({ match }) => {
          const id = decodeParam(match[1]);
          const view = content.regionView(id);
          if (!view) throw new HttpError(404, 'Region not found.');
          return { status: 200, body: view };
        },
      },
    },
    {
      pattern: /^\/api\/customs$/,
      handlers: {
        GET: ({ url }) => {
          const region = url.searchParams.get('region')?.trim() || null;
          const category = url.searchParams.get('category')?.trim() || null;
          const q = url.searchParams.get('q')?.trim() || '';
          if (region && !content.regionById.has(region)) {
            throw new HttpError(400, `Unknown region "${region}".`);
          }
          if (category && !content.categoryById.has(category)) {
            throw new HttpError(400, `Unknown category "${category}".`);
          }
          const customs = content.listCustoms({ region, category, q });
          return { status: 200, body: { customs, total: customs.length, filters: { region, category, q } } };
        },
      },
    },
    {
      pattern: /^\/api\/customs\/([^/]+)$/,
      handlers: {
        GET: ({ match }) => {
          const view = content.customView(decodeParam(match[1]));
          if (!view) throw new HttpError(404, 'Custom not found.');
          return { status: 200, body: view };
        },
      },
    },
    {
      pattern: /^\/api\/journeys$/,
      handlers: { GET: () => ({ status: 200, body: { journeys: content.listJourneys() } }) },
    },
    {
      pattern: /^\/api\/journeys\/([^/]+)$/,
      handlers: {
        GET: ({ match }) => {
          const view = content.journeyView(decodeParam(match[1]));
          if (!view) throw new HttpError(404, 'Journey not found.');
          return { status: 200, body: view };
        },
      },
    },
    {
      pattern: /^\/api\/glossary$/,
      handlers: {
        GET: ({ url }) => {
          const region = url.searchParams.get('region')?.trim() || null;
          const q = url.searchParams.get('q')?.trim() || '';
          if (region && !content.regionById.has(region)) {
            throw new HttpError(400, `Unknown region "${region}".`);
          }
          const glossary = content.listGlossary({ q, region });
          return { status: 200, body: { glossary, total: glossary.length } };
        },
      },
    },
    {
      pattern: /^\/api\/etiquette$/,
      handlers: { GET: () => ({ status: 200, body: { etiquette: content.etiquette } }) },
    },
    {
      pattern: /^\/api\/progress$/,
      handlers: {
        GET: () => {
          const snapshots = progressStore.list();
          return { status: 200, body: { snapshots, count: snapshots.length } };
        },
        POST: async ({ req }) => {
          const payload = await readJsonBody(req);
          const clean = validateSnapshot(payload);
          const snapshot = progressStore.record(clean);
          return { status: 201, body: { snapshot } };
        },
        DELETE: () => {
          progressStore.clear();
          return { status: 204 };
        },
      },
    },
  ];

  async function handleApi(req, res, url) {
    const { pathname } = url;
    const matching = routes.filter((route) => route.pattern.test(pathname));
    if (matching.length === 0) throw new HttpError(404, 'Not found.');

    const allowed = [...new Set(matching.flatMap((route) => Object.keys(route.handlers)))];
    const method = req.method === 'HEAD' ? 'GET' : req.method;
    const route = matching.find((candidate) => candidate.handlers[method]);
    if (!route) throw new HttpError(405, 'Method not allowed.', { allow: allowed.join(', ') });

    const result = await route.handlers[method]({ req, url, match: pathname.match(route.pattern) });
    if (res.writableEnded) return;
    const { status = 200, body, headers = {} } = result;
    if (status === 204) {
      res.writeHead(204, { 'cache-control': 'no-store', ...headers });
      res.end();
      return;
    }
    sendJson(res, status, body, headers);
  }

  function serveIndex(req, res) {
    let stat;
    try {
      stat = fs.statSync(indexFile);
    } catch {
      return false;
    }
    if (!stat.isFile()) return false;
    res.writeHead(200, {
      'content-type': MIME_TYPES['.html'],
      'content-length': stat.size,
      'cache-control': 'no-cache',
    });
    if (req.method === 'HEAD') {
      res.end();
      return true;
    }
    fs.createReadStream(indexFile)
      .on('error', () => res.destroy())
      .pipe(res);
    return true;
  }

  async function serveStatic(req, res, url) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      throw new HttpError(405, 'Method not allowed.', { allow: 'GET, HEAD' });
    }

    if (url.pathname === '/') {
      if (!serveIndex(req, res)) {
        res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
        res.end(
          'RitualAtlas API is running.\n' +
            `No web app was found at ${webDir}.\n` +
            'Start the full app from the repository root with: npm start\n' +
            'Health check: /api/health\n',
        );
      }
      return;
    }

    const target = safeResolve(webDir, url.pathname);
    if (target === null) throw new HttpError(404, 'Not found.');

    let stat = null;
    try {
      stat = fs.statSync(target);
    } catch {
      stat = null;
    }

    if (stat?.isDirectory()) throw new HttpError(404, 'Not found.');

    if (!stat) {
      const acceptsHtml = (req.headers.accept ?? '').includes('text/html');
      if (!path.extname(url.pathname) && acceptsHtml && fs.existsSync(indexFile)) {
        serveIndex(req, res);
        return;
      }
      throw new HttpError(404, 'Not found.');
    }

    if (!stat.isFile()) throw new HttpError(404, 'Not found.');

    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, {
      'content-type': MIME_TYPES[ext] ?? 'application/octet-stream',
      'content-length': stat.size,
      'cache-control': 'no-cache',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(target)
      .on('error', () => res.destroy())
      .pipe(res);
  }

  const server = http.createServer(async (req, res) => {
    let isApi = false;
    try {
      res.setHeader('x-content-type-options', 'nosniff');
      res.setHeader('referrer-policy', 'same-origin');
      const url = parseUrl(req);
      isApi = url.pathname === '/api' || url.pathname.startsWith('/api/');
      if (isApi) {
        await handleApi(req, res, url);
      } else {
        await serveStatic(req, res, url);
      }
    } catch (error) {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      const status = error instanceof HttpError ? error.status : 500;
      const message = error instanceof HttpError ? error.message : 'Internal server error.';
      const headers = error instanceof HttpError ? error.headers : {};
      if (status >= 500) console.error(error);
      if (isApi) {
        sendJson(res, status, { error: message }, headers);
      } else {
        res.writeHead(status, {
          'content-type': 'text/plain; charset=utf-8',
          ...headers,
        });
        res.end(`${message}\n`);
      }
    }
  });

  server.content = content;
  server.webDir = webDir;
  return server;
}
