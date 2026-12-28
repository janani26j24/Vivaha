import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCatalog } from './catalog.js';
import { ProgressStore } from './progress-store.js';
import { handleContentRoute } from './routes/content.js';
import { handleProgressRoute } from './routes/progress.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const DEFAULT_DATA_DIR = join(__dirname, 'data');
const DEFAULT_WEB_DIR = resolve(__dirname, '..', '..', 'frontend', 'pwa');
const DEFAULT_PROGRESS_FILE = resolve(__dirname, '..', 'storage', 'progress.json');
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
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolvePromise, rejectPromise) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        rejectPromise(Object.assign(new Error('Request body too large.'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolvePromise({});
        return;
      }
      try {
        resolvePromise(JSON.parse(raw));
      } catch {
        rejectPromise(Object.assign(new Error('Invalid JSON payload.'), { status: 400 }));
      }
    });
    req.on('error', (err) => rejectPromise(err));
  });
}

function serveStaticFile(res, webRoot, relPath) {
  const safePath = resolve(webRoot, `.${relPath}`);
  if (safePath !== webRoot && !safePath.startsWith(webRoot + sep)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return true;
  }
  if (!existsSync(safePath) || !statSync(safePath).isFile()) {
    return false;
  }
  const ext = extname(safePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const isUncached = relPath === '/sw.js' || relPath === '/index.html';
  const bytes = readFileSync(safePath);
  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': isUncached ? 'no-cache' : 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Length': bytes.length,
  });
  res.end(bytes);
  return true;
}

export function createApp(options = {}) {
  const dataDir = options.dataDir || DEFAULT_DATA_DIR;
  const webRoot = resolve(options.webDir || process.env.KNOTLORE_WEB_DIR || DEFAULT_WEB_DIR);
  const progressFile = options.progressFile || process.env.KNOTLORE_PROGRESS_FILE || DEFAULT_PROGRESS_FILE;

  const catalog = loadCatalog(dataDir);
  const store = new ProgressStore(progressFile);

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
      const pathname = decodeURIComponent(url.pathname);
      const method = (req.method || 'GET').toUpperCase();

      if (pathname.startsWith('/api/')) {
        if (handleContentRoute({ pathname, method, url, catalog, sendJson, res })) return;
        if (await handleProgressRoute({ pathname, method, req, res, store, sendJson, readJsonBody })) return;
        return sendJson(res, 404, { error: 'API route not found.' });
      }

      if (method !== 'GET' && method !== 'HEAD') {
        return sendJson(res, 405, { error: 'Method not allowed' });
      }

      const target = pathname === '/' ? '/index.html' : pathname;
      if (serveStaticFile(res, webRoot, target)) return;

      const looksLikeAsset = extname(pathname) !== '';
      if (!looksLikeAsset && serveStaticFile(res, webRoot, '/index.html')) return;

      sendJson(res, 404, { error: 'Not found.' });
    } catch (err) {
      const status = err && Number.isInteger(err.status) ? err.status : 500;
      sendJson(res, status, { error: status === 500 ? 'Internal server error.' : err.message });
    }
  });

  return { server, catalog, store };
}
