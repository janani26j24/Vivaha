import { Router } from 'express';

import { DEFAULT_QUIZ_COUNT, MAX_QUIZ_COUNT, pickQuestions } from '../quiz.js';

export function createQuizRouter(catalog, { random = Math.random } = {}) {
  const router = Router();

  router.get('/bank', (req, res) => {
    res.json(catalog.quizQuestions);
  });

  router.get('/questions', (req, res) => {
    const { region, count } = req.query;
    if (region !== undefined && typeof region !== 'string') {
      return res.status(400).json({ error: 'Query parameter "region" must be a single string.' });
    }
    if (region !== undefined && region !== '' && !catalog.hasRegion(region)) {
      return res.status(400).json({
        error: `Unknown region "${region}".`,
        regions: [catalog.allRegions, ...catalog.regions],
      });
    }

    let limit = DEFAULT_QUIZ_COUNT;
    if (count !== undefined && count !== '') {
      if (typeof count !== 'string' || !/^\d+$/.test(count)) {
        return res
          .status(400)
          .json({ error: `Query parameter "count" must be an integer between 1 and ${MAX_QUIZ_COUNT}.` });
      }
      limit = Number(count);
      if (limit < 1 || limit > MAX_QUIZ_COUNT) {
        return res
          .status(400)
          .json({ error: `Query parameter "count" must be between 1 and ${MAX_QUIZ_COUNT}.` });
      }
    }

    const pool = catalog.questionsForRegion(region || catalog.allRegions);
    return res.json(pickQuestions(pool, limit, random));
  });

  return router;
}
