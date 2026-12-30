export function handleContentRoute({ pathname, method, url, catalog, sendJson, res }) {
  if (pathname === '/api/health') {
    if (method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' }), true;
    sendJson(res, 200, { status: 'ok', app: catalog.name, counts: catalog.counts });
    return true;
  }

  if (pathname === '/api/bundle') {
    if (method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' }), true;
    sendJson(res, 200, catalog.toBundle());
    return true;
  }

  if (pathname === '/api/regions') {
    if (method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' }), true;
    sendJson(res, 200, { regions: catalog.regions });
    return true;
  }

  if (pathname === '/api/stages') {
    if (method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' }), true;
    sendJson(res, 200, { stages: catalog.stages });
    return true;
  }

  if (pathname === '/api/categories') {
    if (method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' }), true;
    sendJson(res, 200, { categories: catalog.categories });
    return true;
  }

  if (pathname === '/api/traditions') {
    if (method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' }), true;
    const items = catalog.filterTraditions({
      region: url.searchParams.get('region') || '',
      stage: url.searchParams.get('stage') || '',
      category: url.searchParams.get('category') || '',
      q: url.searchParams.get('q') || '',
    });
    sendJson(res, 200, { count: items.length, traditions: items });
    return true;
  }

  if (pathname.startsWith('/api/traditions/')) {
    if (method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' }), true;
    const id = pathname.slice('/api/traditions/'.length);
    const detail = catalog.getTraditionDetail(id);
    if (!detail) sendJson(res, 404, { error: 'Tradition not found.' });
    else sendJson(res, 200, detail);
    return true;
  }

  if (pathname === '/api/compare') {
    if (method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' }), true;
    const left = url.searchParams.get('left') || '';
    const right = url.searchParams.get('right') || '';
    if (!left || !right) {
      sendJson(res, 400, { error: 'Both "left" and "right" tradition ids are required.' });
      return true;
    }
    const result = catalog.compareTraditions(left, right);
    if (!result) sendJson(res, 404, { error: 'One or both traditions were not found.' });
    else sendJson(res, 200, result);
    return true;
  }

  if (pathname === '/api/quizzes') {
    if (method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' }), true;
    const items = catalog.getQuizzes({ region: url.searchParams.get('region') || '' });
    sendJson(res, 200, { count: items.length, quizzes: items });
    return true;
  }

  if (pathname === '/api/scenarios') {
    if (method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' }), true;
    sendJson(res, 200, { count: catalog.scenarios.length, scenarios: catalog.scenarios });
    return true;
  }

  if (pathname === '/api/guides') {
    if (method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' }), true;
    sendJson(res, 200, { count: catalog.ceremonyGuides.length, guides: catalog.ceremonyGuides });
    return true;
  }

  if (pathname.startsWith('/api/guides/')) {
    if (method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' }), true;
    const id = pathname.slice('/api/guides/'.length);
    const guide = catalog.getGuideDetail(id);
    if (!guide) sendJson(res, 404, { error: 'Ceremony guide not found.' });
    else sendJson(res, 200, guide);
    return true;
  }

  return false;
}
