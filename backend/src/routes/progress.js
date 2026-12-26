import { Router } from 'express';

export function createProgressRouter(progressStore, catalog) {
  const router = Router();

  router.get('/quiz-results', (req, res) => {
    res.json({ summary: progressStore.summary(), results: progressStore.list() });
  });

  router.post('/quiz-results', (req, res) => {
    const body = req.body;
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({ error: 'Request body must be a JSON object.' });
    }

    const { score, total } = body;
    const region = body.region === undefined ? catalog.allRegions : body.region;

    if (!Number.isInteger(score) || !Number.isInteger(total)) {
      return res.status(400).json({ error: '"score" and "total" must be integers.' });
    }
    if (total < 1 || total > 50) {
      return res.status(400).json({ error: '"total" must be between 1 and 50.' });
    }
    if (score < 0 || score > total) {
      return res.status(400).json({ error: '"score" must be between 0 and "total".' });
    }
    if (typeof region !== 'string' || !catalog.hasRegion(region)) {
      return res.status(400).json({
        error: `Unknown region "${region}".`,
        regions: [catalog.allRegions, ...catalog.regions],
      });
    }

    const entry = progressStore.add({ score, total, region });
    return res.status(201).json(entry);
  });

  router.delete('/quiz-results', (req, res) => {
    progressStore.clear();
    res.status(204).end();
  });

  return router;
}
