import { validateSnapshot } from '../progress-store.js';

export async function handleProgressRoute({ pathname, method, req, res, store, sendJson, readJsonBody }) {
  if (pathname !== '/api/progress') return false;

  if (method === 'GET') {
    sendJson(res, 200, { snapshots: store.list() });
    return true;
  }

  if (method === 'POST') {
    const payload = await readJsonBody(req);
    const checked = validateSnapshot(payload);
    if (!checked.ok) {
      sendJson(res, 400, { error: checked.error });
      return true;
    }
    const saved = store.save(checked.value);
    sendJson(res, 201, { snapshot: saved });
    return true;
  }

  if (method === 'DELETE') {
    store.clear();
    sendJson(res, 200, { cleared: true });
    return true;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
  return true;
}
