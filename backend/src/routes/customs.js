import { Router } from 'express';

export function createCustomsRouter(catalog) {
  const router = Router();

  router.get('/', (req, res) => {
    const { region, category, q } = req.query;
    const params = [
      ['region', region],
      ['category', category],
      ['q', q],
    ];
    for (const [name, value] of params) {
      if (value !== undefined && typeof value !== 'string') {
        return res.status(400).json({ error: `Query parameter "${name}" must be a single string.` });
      }
    }
    if (region !== undefined && region !== '' && !catalog.hasRegion(region)) {
      return res.status(400).json({
        error: `Unknown region "${region}".`,
        regions: [catalog.allRegions, ...catalog.regions],
      });
    }
    if (category !== undefined && category !== '' && !catalog.hasCategory(category)) {
      return res.status(400).json({
        error: `Unknown category "${category}".`,
        categories: [catalog.allCategories, ...catalog.categories],
      });
    }
    return res.json(catalog.filterCustoms({ region, category, query: q }));
  });

  router.get('/:id', (req, res) => {
    const custom = catalog.getCustom(req.params.id);
    if (!custom) {
      return res.status(404).json({ error: `No custom with id "${req.params.id}".` });
    }
    return res.json(custom);
  });

  return router;
}
