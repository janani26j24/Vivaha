import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

import { catalog as defaultCatalog } from './catalog.js';
import { ProgressStore } from './progress-store.js';
import { createCustomsRouter } from './routes/customs.js';
import { createQuizRouter } from './routes/quiz.js';
import { createProgressRouter } from './routes/progress.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(backendRoot, '..');

export const defaultWebDir = path.resolve(repoRoot, 'frontend', 'pwa');
export const defaultProgressFile = path.resolve(backendRoot, 'storage', 'progress.json');

export function createApp(options = {}) {
  const catalog = options.catalog ?? defaultCatalog;
  const progressFile =
    options.progressFile ?? process.env.VIVAHA_PROGRESS_FILE ?? defaultProgressFile;
  const progressStore = options.progressStore ?? new ProgressStore(progressFile);
  const frontendDir =
    options.frontendDir ??
    process.env.VIVAHA_WEB_DIR ??
    process.env.VIVAHA_FRONTEND_DIR ??
    defaultWebDir;
  const random = options.random ?? Math.random;

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      name: 'Vivaha API',
      customs: catalog.customs.length,
      quizQuestions: catalog.quizQuestions.length,
    });
  });

  app.get('/api/meta', (req, res) => {
    res.json({
      regions: catalog.regions,
      categories: catalog.categories,
      allRegions: catalog.allRegions,
      allCategories: catalog.allCategories,
      counts: {
        customs: catalog.customs.length,
        quizQuestions: catalog.quizQuestions.length,
        byRegion: Object.fromEntries(
          catalog.regions.map((region) => [
            region,
            catalog.customs.filter((custom) => custom.region === region).length,
          ]),
        ),
      },
    });
  });

  app.use('/api/customs', createCustomsRouter(catalog));
  app.use('/api/quiz', createQuizRouter(catalog, { random }));
  app.use('/api/progress', createProgressRouter(progressStore, catalog));

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });

  app.use(
    express.static(frontendDir, {
      index: 'index.html',
      redirect: false,
      setHeaders(res, filePath) {
        if (filePath.endsWith('sw.js')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    }),
  );

  const indexFile = path.join(frontendDir, 'index.html');
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const wantsShell =
      !path.extname(req.path) && req.accepts('html') && fs.existsSync(indexFile);
    if (wantsShell) return res.sendFile(indexFile);

    const missingApp = req.path === '/' && !fs.existsSync(indexFile);
    if (missingApp) {
      return res
        .status(200)
        .type('text/plain; charset=utf-8')
        .send(
          'Vivaha API is running.\n' +
            `No web app was found at ${frontendDir}.\n` +
            'Start the full app from the repository root with: npm start\n' +
            'Health check: /api/health\n',
        );
    }
    return next();
  });

  app.use((req, res) => {
    res.status(404).type('text/plain; charset=utf-8').send('Not found.\n');
  });

  app.use((err, req, res, next) => {
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Request body must be valid JSON.' });
    }
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request body is too large.' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
