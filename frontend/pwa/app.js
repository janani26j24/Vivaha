const STORAGE = {
  progress: 'ritualatlas.progress.v1',
  data: 'ritualatlas.data.v1',
  device: 'ritualatlas.device.v1',
};

const DECK_LABELS = {
  smart: 'Smart mix',
  review: 'Needs review',
  all: 'Full atlas',
  single: 'Single card',
};

const THEME_LABELS = { system: 'System', light: 'Light', dark: 'Dark' };

const BADGES = [
  { id: 'first-step', name: 'First Step', description: 'Learn your first ritual.', icon: 'sparkle', earned: (s) => s.learnedCount >= 1 },
  { id: 'curious', name: 'Curious Mind', description: 'Learn 10 rituals from the atlas.', icon: 'compass', earned: (s) => s.learnedCount >= 10 },
  { id: 'globe-trekker', name: 'Globe-trekker', description: 'Learn at least one ritual in every region.', icon: 'globe', earned: (s) => s.regionsTouched >= s.regionTotal },
  { id: 'atlas-keeper', name: 'Atlas Keeper', description: 'Learn 25 rituals.', icon: 'book', earned: (s) => s.learnedCount >= 25 },
  { id: 'around-world', name: 'Around the World', description: 'Learn all 40 rituals in the atlas.', icon: 'star', earned: (s) => s.learnedCount >= s.customTotal },
  { id: 'journey-complete', name: 'Journey Complete', description: 'Finish every step of a guided journey.', icon: 'route', earned: (s) => s.journeysCompleted >= 1 },
  { id: 'card-sharp', name: 'Card Sharp', description: 'Master 10 ritual cards.', icon: 'layers', earned: (s) => s.masteredCount >= 10 },
  { id: 'streak-starter', name: 'Streak Starter', description: 'Practice three days in a row.', icon: 'flame', earned: (s) => s.streak >= 3 },
];

const state = {
  ready: false,
  atlas: { lens: 'customs', q: '', region: 'all', category: 'all' },
  practice: { deck: 'smart', singleId: null, session: null, result: null },
  syncStatus: 'local',
  dirty: false,
  lastSyncAt: null,
};

let data = null;
let progress = null;
let byId = new Map();
let regionById = new Map();
let categoryById = new Map();
let journeyById = new Map();
let etiquetteByRegion = new Map();
let orderedCustoms = [];
let bound = false;
let syncTimer = null;
let toastTimer = null;

const appEl = () => document.getElementById('app');

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function norm(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

function icon(name, extra = '') {
  return `<svg class="icon${extra ? ` ${extra}` : ''}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
}

function pad2(number) {
  return String(number).padStart(2, '0');
}

function plural(count, one, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}

function regionStyle(region) {
  return `--region-color:${region?.color ?? '#0d6b68'}`;
}

function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function yesterdayKey() {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return dayKey(date);
}

function formatDay(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en', { month: 'short', day: 'numeric' });
}

function formatTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' });
}

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/* --------------------------------------------------------------------------
   Progress persistence
   -------------------------------------------------------------------------- */

function readDeviceId() {
  try {
    const stored = localStorage.getItem(STORAGE.device);
    if (stored && /^[A-Za-z0-9_-]{8,64}$/.test(stored)) return stored;
  } catch {
    /* ignore */
  }
  const random = Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 10);
  const id = `dev_${random}`.slice(0, 32);
  try {
    localStorage.setItem(STORAGE.device, id);
  } catch {
    /* ignore */
  }
  return id;
}

function defaultProgress() {
  return {
    version: 1,
    theme: 'system',
    deviceId: readDeviceId(),
    learned: [],
    bookmarks: [],
    activeJourney: null,
    cards: {},
    cardSessions: [],
    streak: { count: 0, lastDay: null },
  };
}

function loadProgress() {
  const base = defaultProgress();
  let raw = null;
  try {
    raw = JSON.parse(localStorage.getItem(STORAGE.progress) || 'null');
  } catch {
    raw = null;
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const clean = base;
  if (['system', 'light', 'dark'].includes(raw.theme)) clean.theme = raw.theme;
  if (typeof raw.deviceId === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(raw.deviceId)) {
    clean.deviceId = raw.deviceId;
    try {
      localStorage.setItem(STORAGE.device, raw.deviceId);
    } catch {
      /* ignore */
    }
  }
  if (Array.isArray(raw.learned)) clean.learned = raw.learned.filter((id) => typeof id === 'string');
  if (Array.isArray(raw.bookmarks)) clean.bookmarks = raw.bookmarks.filter((id) => typeof id === 'string');
  if (typeof raw.activeJourney === 'string') clean.activeJourney = raw.activeJourney;
  if (raw.cards && typeof raw.cards === 'object' && !Array.isArray(raw.cards)) {
    for (const [id, card] of Object.entries(raw.cards)) {
      if (!card || typeof card !== 'object') continue;
      if (card.box !== 'got' && card.box !== 'again') continue;
      clean.cards[id] = {
        box: card.box,
        reviews: Number.isFinite(card.reviews) ? Math.max(0, Math.trunc(card.reviews)) : 0,
        lastReviewed: typeof card.lastReviewed === 'string' ? card.lastReviewed : null,
      };
    }
  }
  if (Array.isArray(raw.cardSessions)) {
    clean.cardSessions = raw.cardSessions
      .filter((item) => item && typeof item === 'object' && typeof item.date === 'string' && Number.isFinite(item.total) && Number.isFinite(item.got))
      .map((item) => ({ date: item.date, deck: typeof item.deck === 'string' ? item.deck : 'smart', total: item.total, got: item.got }))
      .slice(0, 10);
  }
  if (raw.streak && typeof raw.streak === 'object') {
    clean.streak = {
      count: Number.isFinite(raw.streak.count) && raw.streak.count > 0 ? Math.trunc(raw.streak.count) : 0,
      lastDay: typeof raw.streak.lastDay === 'string' ? raw.streak.lastDay : null,
    };
  }
  return clean;
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE.progress, JSON.stringify(progress));
  } catch {
    /* storage can be unavailable in private mode */
  }
}

function cleanProgress() {
  const ids = new Set(data.customs.map((custom) => custom.id));
  progress.learned = [...new Set(progress.learned)].filter((id) => ids.has(id));
  progress.bookmarks = [...new Set(progress.bookmarks)].filter((id) => ids.has(id));
  if (progress.activeJourney && !journeyById.has(progress.activeJourney)) progress.activeJourney = null;
  for (const id of Object.keys(progress.cards)) {
    if (!ids.has(id)) delete progress.cards[id];
  }
  progress.cardSessions = progress.cardSessions
    .filter((item) => Number.isFinite(item.total) && item.total > 0 && Number.isFinite(item.got) && item.got >= 0 && item.got <= item.total)
    .slice(0, 10);
}

function touchStreak() {
  const today = dayKey();
  if (progress.streak.lastDay === today) return;
  progress.streak.count = progress.streak.lastDay === yesterdayKey() ? progress.streak.count + 1 : 1;
  progress.streak.lastDay = today;
}

function learnedIds() {
  return new Set(progress.learned);
}

function savedIds() {
  return new Set(progress.bookmarks);
}

function masteredCount() {
  return Object.values(progress.cards).filter((card) => card.box === 'got').length;
}

function isJourneyDone(journey, learned = learnedIds()) {
  return journey.steps.length > 0 && journey.steps.every((id) => learned.has(id));
}

function journeysCompletedCount() {
  const learned = learnedIds();
  return data.journeys.filter((journey) => isJourneyDone(journey, learned)).length;
}

function practiceStats() {
  const total = data.customs.length;
  const mastered = masteredCount();
  const review = Object.values(progress.cards).filter((card) => card.box === 'again').length;
  return { total, mastered, review, unseen: Math.max(0, total - mastered - review) };
}

/* --------------------------------------------------------------------------
   Sync mirror
   -------------------------------------------------------------------------- */

function snapshotPayload() {
  return {
    deviceId: progress.deviceId,
    learned: progress.learned.length,
    mastered: masteredCount(),
    journeysCompleted: journeysCompletedCount(),
    streak: progress.streak.count,
  };
}

function queueSync() {
  state.dirty = true;
  clearTimeout(syncTimer);
  if (navigator.onLine === false) {
    state.syncStatus = 'offline';
    updateSyncPanel();
    return;
  }
  state.syncStatus = 'syncing';
  updateSyncPanel();
  syncTimer = setTimeout(() => {
    syncTimer = null;
    syncNow();
  }, 600);
}

async function syncNow() {
  clearTimeout(syncTimer);
  syncTimer = null;
  if (navigator.onLine === false) {
    state.syncStatus = 'offline';
    updateSyncPanel();
    return;
  }
  if (state.syncStatus !== 'syncing') {
    state.syncStatus = 'syncing';
    updateSyncPanel();
  }
  try {
    const response = await fetch('/api/progress', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(snapshotPayload()),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    state.lastSyncAt = new Date().toISOString();
    state.syncStatus = 'synced';
    state.dirty = false;
  } catch {
    state.syncStatus = navigator.onLine === false ? 'offline' : 'error';
  }
  updateSyncPanel();
}

function syncPanelHtml() {
  const content = {
    local: ['Saved on this device', "Backup runs automatically when you're online and something changes."],
    syncing: ['Saving…', 'Mirroring a snapshot of your counts to the app server.'],
    synced: [
      'Backed up to the server',
      state.lastSyncAt
        ? `Last backup at ${formatTime(state.lastSyncAt)}. Only counts are mirrored — your cards and history stay in this browser.`
        : 'Your counts are mirrored.',
    ],
    error: ['Backup unavailable', "The server didn't accept the last snapshot. Your progress is safe on this device and will retry on your next change."],
    offline: ['Offline — saved locally', "You're offline. Your progress is safe on this device and will sync when the connection returns."],
  };
  const status = content[state.syncStatus] ?? content.local;
  return `<h2 id="progress-sync-title">${icon('cloud')} Device backup</h2>
    <div class="sync-line"><span class="sync-dot" aria-hidden="true"></span><span>${esc(status[0])}</span></div>
    <p class="sync-detail">${esc(status[1])}</p>`;
}

function updateSyncPanel() {
  const panel = document.getElementById('sync-panel');
  if (!panel) return;
  panel.className = `card panel sync-card sync-state-${state.syncStatus}`;
  panel.innerHTML = syncPanelHtml();
}

function updateOnlineChip() {
  const chip = document.getElementById('offline-chip');
  if (chip) chip.hidden = navigator.onLine !== false;
}

/* --------------------------------------------------------------------------
   Theme
   -------------------------------------------------------------------------- */

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

function resolvedTheme(theme) {
  if (theme === 'dark' || theme === 'light') return theme;
  return darkQuery.matches ? 'dark' : 'light';
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = resolvedTheme(theme);
}

function updateThemeButton() {
  const button = document.getElementById('theme-toggle');
  if (!button) return;
  const resolved = resolvedTheme(progress.theme);
  const target = resolved === 'dark' ? 'light' : 'dark';
  button.setAttribute('aria-label', `Switch to ${target} theme`);
  button.setAttribute('title', `Switch to ${target} theme`);
  const use = button.querySelector('use');
  if (use) use.setAttribute('href', resolved === 'dark' ? '#i-sun' : '#i-moon');
}

/* --------------------------------------------------------------------------
   Toast
   -------------------------------------------------------------------------- */

function toast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2400);
}

/* --------------------------------------------------------------------------
   Boot + data
   -------------------------------------------------------------------------- */

async function loadAtlas() {
  try {
    const response = await fetch('/api/atlas', { headers: { accept: 'application/json' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json();
    if (!payload || !Array.isArray(payload.customs) || !Array.isArray(payload.regions)) throw new Error('Unexpected atlas payload');
    try {
      localStorage.setItem(STORAGE.data, JSON.stringify(payload));
    } catch {
      /* ignore quota errors */
    }
    return payload;
  } catch (error) {
    try {
      const cached = JSON.parse(localStorage.getItem(STORAGE.data) || 'null');
      if (cached && Array.isArray(cached.customs) && Array.isArray(cached.regions)) return cached;
    } catch {
      /* ignore */
    }
    throw error;
  }
}

function initData(payload) {
  data = payload;
  byId = new Map(data.customs.map((custom) => [custom.id, custom]));
  regionById = new Map(data.regions.map((region) => [region.id, region]));
  categoryById = new Map(data.categories.map((category) => [category.id, category]));
  journeyById = new Map(data.journeys.map((journey) => [journey.id, journey]));
  etiquetteByRegion = new Map(data.etiquette.map((entry) => [entry.region, entry]));
  orderedCustoms = data.regions.flatMap((region) => data.customs.filter((custom) => custom.region === region.id));
  cleanProgress();
}

function customsInRegion(regionId) {
  return orderedCustoms.filter((custom) => custom.region === regionId);
}

function journeysInRegion(regionId) {
  return data.journeys.filter((journey) => journey.region === regionId);
}

function showBoot() {
  const app = appEl();
  if (!app) return;
  app.innerHTML = `<div class="boot" role="status" aria-live="polite">
    <div class="boot-mark" aria-hidden="true"><svg viewBox="0 0 40 40"><rect width="40" height="40" rx="11" fill="currentColor"/><path d="M20 8.5 23.6 16.6 32 20.5 23.6 24.4 20 32.5 16.4 24.4 8 20.5 16.4 16.6Z" fill="#f3a06c"/></svg></div>
    <p class="boot-text">Opening the atlas…</p>
  </div>`;
}

function renderFatal() {
  const app = appEl();
  if (!app) return;
  document.title = 'Offline · RitualAtlas';
  app.innerHTML = `<section class="fatal" role="alert">
    <div class="fatal-icon">${icon('cloud-off')}</div>
    <h1>The atlas couldn't open</h1>
    <p>We couldn't reach the library, and there's no offline copy saved on this device yet. Check your connection and try again.</p>
    <button class="btn btn-primary btn-lg" type="button" data-action="retry-load">${icon('repeat')} Try again</button>
  </section>`;
}

async function boot() {
  if (!data) showBoot();
  applyTheme(progress.theme);
  updateThemeButton();
  updateOnlineChip();
  try {
    const payload = await loadAtlas();
    initData(payload);
    state.ready = true;
    renderRoute({ scroll: true });
  } catch {
    renderFatal();
  }
}

/* --------------------------------------------------------------------------
   Routing
   -------------------------------------------------------------------------- */

function parseRoute() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const parts = raw.split('/').filter(Boolean).map((part) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return part;
    }
  });
  if (parts.length === 0) return { name: 'home' };
  if (parts.length === 1) {
    const single = parts[0];
    if (['about', 'atlas', 'journeys', 'practice', 'progress'].includes(single)) return { name: single };
    return { name: 'notfound' };
  }
  if (parts.length === 2 && ['regions', 'customs', 'journeys'].includes(parts[0])) {
    const map = { regions: 'region', customs: 'custom', journeys: 'journey' };
    return { name: map[parts[0]], id: parts[1] };
  }
  return { name: 'notfound' };
}

function updateNav(active) {
  document.querySelectorAll('[data-nav]').forEach((link) => {
    const on = link.dataset.nav === active;
    link.classList.toggle('is-active', on);
    if (on) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

function renderView({ scroll = false, focus = null } = {}) {
  const route = parseRoute();
  const view = buildView(route);
  const app = appEl();
  if (!app || !view) return;
  app.innerHTML = view.html;
  document.title = view.title;
  updateNav(view.nav);
  if (scroll) window.scrollTo(0, 0);
  if (focus) {
    const target = app.querySelector(focus);
    if (target && typeof target.focus === 'function') target.focus({ preventScroll: true });
  }
}

function renderRoute(options = {}) {
  if (!state.ready) return;
  renderView(options);
}

function buildView(route) {
  switch (route.name) {
    case 'home':
      return viewHome();
    case 'about':
      return viewAbout();
    case 'atlas':
      return viewAtlas();
    case 'region':
      return viewRegion(route.id);
    case 'custom':
      return viewCustom(route.id);
    case 'journeys':
      return viewJourneys();
    case 'journey':
      return viewJourney(route.id);
    case 'practice':
      return viewPractice();
    case 'progress':
      return viewProgress();
    default:
      return viewNotFound();
  }
}

/* --------------------------------------------------------------------------
   Shared view fragments
   -------------------------------------------------------------------------- */

const HERO_ART = `<svg class="hero-svg" viewBox="0 0 420 420" role="img" aria-label="A compass star wreathed in petals over a globe">
  <defs>
    <radialGradient id="hero-glow" cx="50%" cy="46%" r="60%">
      <stop offset="0%" stop-color="#d95c86" stop-opacity=".62"/>
      <stop offset="100%" stop-color="#7a2448" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="hero-star" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffe8c2"/>
      <stop offset="100%" stop-color="#f2b26b"/>
    </linearGradient>
  </defs>
  <circle cx="210" cy="210" r="168" fill="url(#hero-glow)"/>
  <circle cx="210" cy="210" r="150" fill="none" stroke="#f8ead2" stroke-opacity=".3" stroke-width="1.6"/>
  <circle cx="210" cy="210" r="118" fill="none" stroke="#f8ead2" stroke-opacity=".2" stroke-width="1.4" stroke-dasharray="3 9"/>
  <ellipse cx="210" cy="210" rx="62" ry="150" fill="none" stroke="#f8ead2" stroke-opacity=".24" stroke-width="1.4"/>
  <ellipse cx="210" cy="210" rx="112" ry="150" fill="none" stroke="#f8ead2" stroke-opacity=".14" stroke-width="1.2"/>
  <path d="M60 210h300M210 60v300" stroke="#f8ead2" stroke-opacity=".2" stroke-width="1.3"/>
  <path d="M78 150c50 18 110 26 264 14M78 270c50-18 110-26 264-14" fill="none" stroke="#f8ead2" stroke-opacity=".16" stroke-width="1.3"/>
  <g transform="translate(210 210)" fill="none" stroke="#f8ead2" stroke-opacity=".22" stroke-width="1.2">
    ${Array.from({ length: 12 }, (_, i) => `<ellipse rx="12" ry="26" cy="-124" transform="rotate(${i * 30})"/>`).join('')}
  </g>
  <g transform="translate(210 210)">
    <circle r="76" fill="#40102b" fill-opacity=".8" stroke="#f8ead2" stroke-opacity=".34"/>
    <path d="M0-92 16-20 88 0 16 20 0 92-16 20-88 0-16-20Z" fill="url(#hero-star)"/>
    <path d="M0-60 10-13 58 0 10 13 0 60-10 13-58 0-10-13Z" fill="#f8ead2" fill-opacity=".55" transform="rotate(45)"/>
    <path d="M0-92 16-20 0 0-16-20Z" fill="#fff3df" fill-opacity=".5"/>
    <path d="M88 0 16 20 0 0 16-20Z" fill="#fff3df" fill-opacity=".28"/>
    <path d="M-88 0-16-20 0 0-16 20Z" fill="#fff3df" fill-opacity=".28"/>
    <path d="M0 92 16 20 0 0-16 20Z" fill="#fff3df" fill-opacity=".28"/>
    <circle r="9" fill="#fff8ec" stroke="#ea9f52" stroke-width="2.5"/>
  </g>
  <circle cx="210" cy="60" r="6" fill="#f2b26b"/>
  <circle cx="352" cy="150" r="4" fill="#f7a8c4"/>
  <circle cx="84" cy="300" r="5" fill="#ffd9a8"/>
  <circle cx="316" cy="330" r="3.5" fill="#f2b26b"/>
  <circle cx="70" cy="112" r="3" fill="#f7a8c4" fill-opacity=".8"/>
</svg>`;

function tipGroup(kind, items) {
  const isDo = kind === 'do';
  return `<div class="tip-group">
    <p class="tip-heading ${isDo ? 'do' : 'dont'}">${icon(isDo ? 'check' : 'x')} ${isDo ? 'Do' : 'Avoid'}</p>
    <ul class="tip-list ${isDo ? 'do-list' : 'dont-list'}">
      ${items.map((item) => `<li><span class="tip-icon">${icon(isDo ? 'check' : 'x')}</span><span>${esc(item)}</span></li>`).join('')}
    </ul>
  </div>`;
}

function emptyState({ iconName, title, text, actionLabel = 'Clear filters', action = 'clear-filters' }) {
  return `<div class="empty">
    <span class="empty-icon">${icon(iconName)}</span>
    <h3>${esc(title)}</h3>
    <p>${esc(text)}</p>
    <button class="btn btn-primary" type="button" data-action="${action}">${icon('repeat')} ${esc(actionLabel)}</button>
  </div>`;
}

function tipListCard(title, iconName, text) {
  return `<section class="card prose-card">
    <h2>${esc(title)}</h2>
    <p>${esc(text)}</p>
  </section>`;
}

/* --------------------------------------------------------------------------
   Home view
   -------------------------------------------------------------------------- */

function heroArt() {
  return HERO_ART;
}

function regionCard(region, index) {
  const learned = learnedIds();
  const total = customsInRegion(region.id).length;
  const done = customsInRegion(region.id).filter((custom) => learned.has(custom.id)).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return `<a class="card region-card region-scope" href="#/regions/${region.id}" style="${regionStyle(region)}">
    <div class="region-card-top">
      <span class="region-index">${pad2(index + 1)}</span>
      <span class="region-arrow">${icon('arrow-right')}</span>
    </div>
    <h3>${esc(region.name)}</h3>
    <p class="region-tagline">${esc(region.tagline)}</p>
    <div class="region-card-foot">
      <div class="progress region" aria-hidden="true"><span style="width:${pct}%"></span></div>
      <div class="meta"><span>${done} of ${total} learned</span><span>${pct}%</span></div>
    </div>
  </a>`;
}

function spotCard(custom) {
  const region = regionById.get(custom.region);
  const category = categoryById.get(custom.category);
  const saved = savedIds().has(custom.id);
  return `<article class="card spot-card region-scope" style="${regionStyle(region)}">
    <div class="spot-top">
      <span class="spot-label">${icon('sparkle')} Ritual of the day</span>
      <span class="pill pill-cat">${esc(category.label)}</span>
    </div>
    <h2>${esc(custom.name)}</h2>
    <p class="spot-alt">${esc(custom.altName)}</p>
    <p class="spot-summary">${esc(custom.summary)}</p>
    <div class="spot-foot">
      <span class="spot-origin">${icon('pin')} ${esc(custom.origin)}</span>
      <div class="spot-actions">
        <button class="icon-btn${saved ? ' is-on' : ''}" type="button" data-action="toggle-bookmark" data-id="${custom.id}" aria-pressed="${saved}" aria-label="${saved ? 'Remove from saved' : 'Save ritual'}: ${esc(custom.name)}" title="${saved ? 'Saved' : 'Save ritual'}">${icon('bookmark')}</button>
        <a class="btn btn-primary" href="#/customs/${custom.id}">Read ritual ${icon('arrow-right')}</a>
      </div>
    </div>
  </article>`;
}

function continueCard() {
  const learned = learnedIds();
  let journey = progress.activeJourney ? journeyById.get(progress.activeJourney) : null;
  if (journey && isJourneyDone(journey, learned)) journey = null;
  if (!journey) journey = data.journeys.find((item) => !isJourneyDone(item, learned)) ?? journeyById.get(progress.activeJourney) ?? data.journeys[0];
  if (!journey) return '';
  const done = journey.steps.filter((id) => learned.has(id)).length;
  const pct = Math.round((done / journey.stepCount) * 100);
  const complete = isJourneyDone(journey, learned);
  const nextId = journey.steps.find((id) => !learned.has(id));
  const topLabel = done > 0 && !complete ? 'Continue journey' : complete ? 'Journey complete' : 'Start a journey';
  const cta = complete ? 'Review journey' : done > 0 ? 'Continue' : 'Start journey';
  return `<div class="card continue-card region-scope" style="${regionStyle({ color: journey.regionColor })}">
    <div class="continue-top">${icon('route')} ${topLabel}</div>
    <h3>${esc(journey.title)}</h3>
    <p class="continue-blurb">${esc(journey.blurb)}</p>
    <div class="continue-progress">
      <div class="row"><span>${done} of ${journey.stepCount} steps learned</span><span>${pct}%</span></div>
      <div class="progress" aria-hidden="true"><span style="width:${pct}%"></span></div>
    </div>
    <div class="continue-foot">
      ${nextId
        ? `<a class="btn btn-primary btn-sm" href="#/journeys/${journey.id}">${cta} ${icon('arrow-right')}</a>`
        : `<a class="btn btn-secondary btn-sm" href="#/journeys/${journey.id}">${cta} ${icon('arrow-right')}</a>`}
      <a class="text-link" href="#/journeys">All journeys ${icon('arrow-right')}</a>
    </div>
  </div>`;
}

function statsStrip() {
  const learned = progress.learned.length;
  const mastered = masteredCount();
  const doneJourneys = journeysCompletedCount();
  const item = (iconName, tone, value, label) => `<div class="mini-stat">
      <span class="mini-stat-icon${tone ? ` ${tone}` : ''}">${icon(iconName)}</span>
      <div><div class="mini-stat-value">${value}</div><div class="mini-stat-label">${label}</div></div>
    </div>`;
  return `<div class="card stats-strip" aria-label="Your progress at a glance">
    ${item('check', '', `${learned}/${data.customs.length}`, 'Rituals learned')}
    ${item('flame', 'accent', String(progress.streak.count), 'Day streak')}
    ${item('cards', 'success', String(mastered), 'Cards mastered')}
    ${item('route', 'gold', `${doneJourneys}/${data.journeys.length}`, 'Journeys completed')}
  </div>`;
}

function viewHome() {
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now - startOfYear) / 86400000);
  const spot = orderedCustoms[((dayOfYear % orderedCustoms.length) + orderedCustoms.length) % orderedCustoms.length];
  const counts = data.meta.counts;
  return {
    html: `<div class="home">
      <section class="hero" aria-labelledby="hero-title">
        <div class="hero-copy">
          <p class="eyebrow on-dark">Wedding customs of the world</p>
          <h1 id="hero-title">Every wedding tells a story. <em>Learn to read it.</em></h1>
          <p class="hero-sub">From seven steps around a sacred fire to kava shared at a Pacific welcome — explore ${counts.customs} rituals, symbols and guest etiquette from eight regions, with guided journeys and cards you can practise offline.</p>
          <div class="hero-actions">
            <a class="btn btn-primary btn-lg" href="#/atlas">Explore the atlas ${icon('compass')}</a>
            <a class="btn btn-hero-ghost btn-lg" href="#/journeys">Follow a journey ${icon('route')}</a>
          </div>
          <p class="hero-meta">${icon('globe')} ${counts.customs} rituals · ${counts.regions} regions · ${counts.etiquetteTips} guest tips · works offline</p>
        </div>
        <div class="hero-art" aria-hidden="true">${heroArt()}</div>
      </section>
      <div class="home-grid">
        ${spotCard(spot)}
        <div class="home-side">
          ${continueCard()}
          ${statsStrip()}
        </div>
      </div>
      <section class="section" aria-labelledby="regions-title">
        <div class="section-head">
          <div>
            <h2 id="regions-title">Eight regions, one shared celebration</h2>
            <p>Pick a part of the world and see how love is celebrated there.</p>
          </div>
          <a class="section-link" href="#/atlas">Open the atlas ${icon('arrow-right')}</a>
        </div>
        <div class="region-grid">${data.regions.map((region, index) => regionCard(region, index)).join('')}</div>
      </section>
    </div>`,
    title: 'RitualAtlas — Wedding customs of the world',
    nav: 'home',
  };
}

/* --------------------------------------------------------------------------
   Atlas view
   -------------------------------------------------------------------------- */

function atlasFiltersHtml() {
  const { lens, region, category } = state.atlas;
  const regionChips = [`<button class="chip chip-plain${region === 'all' ? ' is-active' : ''}" type="button" data-action="filter-region" data-region="all" aria-pressed="${region === 'all'}">All regions</button>`]
    .concat(data.regions.map((item) => `<button class="chip${region === item.id ? ' is-active' : ''}" type="button" data-action="filter-region" data-region="${item.id}" style="${regionStyle(item)}" aria-pressed="${region === item.id}">${esc(item.name)}</button>`))
    .join('');
  const categoryBlock = lens === 'customs'
    ? `<div class="filter-group">
        <span class="filter-label">Category</span>
        <div class="chip-row" role="group" aria-label="Filter by category">
          <button class="chip chip-plain${category === 'all' ? ' is-active' : ''}" type="button" data-action="filter-category" data-category="all" aria-pressed="${category === 'all'}">All categories</button>
          ${data.categories.map((item) => `<button class="chip chip-plain${category === item.id ? ' is-active' : ''}" type="button" data-action="filter-category" data-category="${item.id}" aria-pressed="${category === item.id}">${esc(item.label)}</button>`).join('')}
        </div>
      </div>`
    : '';
  return `<div class="atlas-toolbar-row">
    <div class="filter-group">
      <span class="filter-label">Region</span>
      <div class="chip-row" role="group" aria-label="Filter by region">${regionChips}</div>
    </div>
    ${categoryBlock}
  </div>`;
}

function filterCustoms() {
  const { region, category } = state.atlas;
  const q = norm(state.atlas.q).trim();
  return orderedCustoms.filter((custom) => {
    if (region !== 'all' && custom.region !== region) return false;
    if (category !== 'all' && custom.category !== category) return false;
    if (!q) return true;
    const regionName = regionById.get(custom.region)?.name ?? '';
    return norm([custom.name, custom.altName, custom.origin, custom.summary, custom.what, custom.how, custom.why, custom.guestTip, regionName].join(' ')).includes(q);
  });
}

function filterEtiquette() {
  const { region } = state.atlas;
  const q = norm(state.atlas.q).trim();
  return data.regions
    .map((item) => etiquetteByRegion.get(item.id))
    .filter(Boolean)
    .filter((entry) => {
      if (region !== 'all' && entry.region !== region) return false;
      if (!q) return true;
      const regionName = regionById.get(entry.region)?.name ?? '';
      return norm([regionName, entry.note, ...entry.dos, ...entry.donts].join(' ')).includes(q);
    });
}

function filterGlossary() {
  const { region } = state.atlas;
  const q = norm(state.atlas.q).trim();
  return data.glossary.filter((entry) => {
    if (region !== 'all' && entry.region !== region) return false;
    if (!q) return true;
    return norm(`${entry.term} ${entry.meaning}`).includes(q);
  });
}

function customCard(custom) {
  const region = regionById.get(custom.region);
  const category = categoryById.get(custom.category);
  const learned = learnedIds().has(custom.id);
  const saved = savedIds().has(custom.id);
  return `<article class="card custom-card region-scope" style="${regionStyle(region)}">
    <div class="custom-card-meta">
      <span class="pill pill-region">${esc(region.name)}</span>
      <span class="pill pill-cat">${esc(category.label)}</span>
    </div>
    <h3><a class="stretched-link" href="#/customs/${custom.id}">${esc(custom.name)}</a></h3>
    <p class="alt-name">${esc(custom.altName)}</p>
    <p class="custom-summary">${esc(custom.summary)}</p>
    <div class="custom-card-foot">
      <span class="custom-origin">${icon('pin')} ${esc(custom.origin)}</span>
      <span class="custom-card-actions">
        ${learned ? `<span class="learned-flag">${icon('check')} Learned</span>` : ''}
        <button class="icon-btn${saved ? ' is-on' : ''}" type="button" data-action="toggle-bookmark" data-id="${custom.id}" aria-pressed="${saved}" aria-label="${saved ? 'Remove from saved' : 'Save ritual'}: ${esc(custom.name)}" title="${saved ? 'Saved' : 'Save ritual'}" style="width:34px;height:34px">${icon('bookmark')}</button>
      </span>
    </div>
  </article>`;
}

function etiquetteCard(entry) {
  const region = regionById.get(entry.region);
  return `<section class="card etiquette-card region-scope" style="${regionStyle(region)}" aria-labelledby="etq-${region.id}">
    <div class="etiquette-head">
      <h2 id="etq-${region.id}">${icon('users')} ${esc(region.name)}</h2>
      <a class="text-link" href="#/regions/${region.id}">Region guide ${icon('chevron')}</a>
    </div>
    <p class="etiquette-note">${esc(entry.note)}</p>
    <div class="etiquette-lists">
      ${tipGroup('do', entry.dos)}
      ${tipGroup('dont', entry.donts)}
    </div>
  </section>`;
}

function glossaryCard(entry) {
  const region = regionById.get(entry.region);
  const custom = byId.get(entry.customId);
  const category = custom ? categoryById.get(custom.category) : null;
  return `<article class="card term-card region-scope" style="${regionStyle(region)}">
    <div class="term-card-top">
      <h3>${esc(entry.term)}</h3>
      <span class="pill pill-region">${esc(region.name)}</span>
    </div>
    <p class="term-meaning">${esc(entry.meaning)}</p>
    <div class="term-foot">
      ${custom ? `<a href="#/customs/${custom.id}">From ${esc(custom.name)}</a>` : '<span></span>'}
      <span>${category ? esc(category.label) : ''}</span>
    </div>
  </article>`;
}

function atlasResultsHtml() {
  const { lens, region, category } = state.atlas;
  const hasQuery = state.atlas.q.trim() !== '';
  const filtersActive = hasQuery || region !== 'all' || (lens === 'customs' && category !== 'all');
  const clearButton = filtersActive ? `<button class="link-btn" type="button" data-action="clear-filters">Clear filters</button>` : '<span></span>';
  let countLine = '';
  let body = '';

  if (lens === 'etiquette') {
    const list = filterEtiquette();
    countLine = `Showing <strong>${list.length}</strong> of ${data.etiquette.length} etiquette guides`;
    body = list.length
      ? `<div class="etiquette-grid">${list.map(etiquetteCard).join('')}</div>`
      : emptyState({
          iconName: 'users',
          title: 'No etiquette guides match',
          text: 'Try a different word or region, or clear the filters to read every guide.',
        });
  } else if (lens === 'glossary') {
    const list = filterGlossary();
    countLine = `Showing <strong>${list.length}</strong> of ${data.glossary.length} terms`;
    body = list.length
      ? `<div class="glossary-grid">${list.map(glossaryCard).join('')}</div>`
      : emptyState({
          iconName: 'book',
          title: 'No terms match',
          text: 'Try a different spelling, or clear the filters to browse every word.',
        });
  } else {
    const list = filterCustoms();
    countLine = `Showing <strong>${list.length}</strong> of ${data.customs.length} rituals`;
    body = list.length
      ? `<div class="custom-grid">${list.map(customCard).join('')}</div>`
      : emptyState({
          iconName: 'compass',
          title: 'No rituals match',
          text: 'Try a different word or region, or clear the filters to see all 40 rituals.',
        });
  }

  return `<div class="results-row">
      <p class="results-count" role="status" aria-live="polite">${countLine}</p>
      ${clearButton}
    </div>
    ${body}`;
}

function updateAtlasResults() {
  const box = document.getElementById('atlas-results');
  if (!box) return;
  box.innerHTML = atlasResultsHtml();
  const clear = document.querySelector('.atlas-toolbar .search-clear');
  if (clear) clear.hidden = !state.atlas.q;
}

function viewAtlas() {
  const { lens, q } = state.atlas;
  const counts = { customs: data.customs.length, etiquette: data.etiquette.length, glossary: data.glossary.length };
  const lensButton = (key, label, iconName) =>
    `<button class="seg-btn${lens === key ? ' is-active' : ''}" type="button" data-action="atlas-lens" data-lens="${key}" aria-pressed="${lens === key}">${icon(iconName)} ${label} <span class="seg-count">${counts[key]}</span></button>`;
  const placeholders = {
    customs: 'Search rituals, origins and meanings…',
    etiquette: 'Search tips and regions…',
    glossary: 'Search terms and meanings…',
  };
  return {
    html: `<div class="atlas">
      <header class="page-head">
        <p class="eyebrow">The atlas</p>
        <h1>Explore wedding customs</h1>
        <p class="page-sub">Search ${counts.customs} rituals from eight regions, pick up guest etiquette, or look up the words you'll hear at the wedding.</p>
      </header>
      <div class="card atlas-toolbar">
        <div class="search-wrap">
          ${icon('search')}
          <input class="search-input" id="atlas-search" type="search" value="${esc(q)}" placeholder="${placeholders[lens]}" aria-label="Search the atlas" autocomplete="off" spellcheck="false">
          <button class="search-clear" type="button" data-action="clear-search" aria-label="Clear search"${q ? '' : ' hidden'}>${icon('x')}</button>
        </div>
        <div class="atlas-toolbar-row">
          <div class="segmented" role="group" aria-label="Atlas lens">
            ${lensButton('customs', 'Rituals', 'compass')}
            ${lensButton('etiquette', 'Etiquette', 'users')}
            ${lensButton('glossary', 'Glossary', 'book')}
          </div>
        </div>
        ${atlasFiltersHtml()}
      </div>
      <div id="atlas-results">${atlasResultsHtml()}</div>
    </div>`,
    title: 'Atlas · RitualAtlas',
    nav: 'atlas',
  };
}

/* --------------------------------------------------------------------------
   Region view
   -------------------------------------------------------------------------- */

function viewRegion(id) {
  const region = regionById.get(id);
  if (!region) return viewNotFound();
  const index = data.regions.findIndex((item) => item.id === id);
  const customs = customsInRegion(id);
  const learned = learnedIds();
  const done = customs.filter((custom) => learned.has(custom.id)).length;
  const total = customs.length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const journey = journeysInRegion(id)[0] ?? null;
  const etiquette = etiquetteByRegion.get(id);
  const terms = data.glossary.filter((entry) => entry.region === id);
  const saved = savedIds();

  const ritualRows = customs
    .map((custom, idx) => {
      const category = categoryById.get(custom.category);
      const isLearned = learned.has(custom.id);
      return `<article class="card ritual-row region-scope" style="${regionStyle(region)}">
        <span class="ritual-index" aria-hidden="true">${pad2(idx + 1)}</span>
        <div>
          <h3><a href="#/customs/${custom.id}">${esc(custom.name)}</a></h3>
          <p class="alt-name">${esc(custom.altName)}</p>
          <p class="summary">${esc(custom.summary)}</p>
          <div class="row-tags">
            <span class="pill pill-cat">${esc(category.label)}</span>
            ${isLearned ? `<span class="learned-flag">${icon('check')} Learned</span>` : ''}
            ${saved.has(custom.id) ? `<span class="pill pill-cat">${icon('bookmark')} Saved</span>` : ''}
          </div>
        </div>
        <span class="ritual-arrow" aria-hidden="true">${icon('chevron')}</span>
      </article>`;
    })
    .join('');

  const sideCards = [];
  if (etiquette) {
    sideCards.push(`<section class="card side-card" aria-labelledby="region-etiquette-title">
      <h2 id="region-etiquette-title">${icon('users')} Guest etiquette</h2>
      <p class="side-note">${esc(etiquette.note)}</p>
      ${tipGroup('do', etiquette.dos)}
      ${tipGroup('dont', etiquette.donts)}
    </section>`);
  }
  if (journey) {
    const journeyDone = journey.steps.filter((stepId) => learned.has(stepId)).length;
    sideCards.push(`<section class="card side-card" aria-labelledby="region-journey-title">
      <h2 id="region-journey-title">${icon('route')} Go deeper</h2>
      <p class="side-note">${esc(journey.blurb)}</p>
      <a class="journey-mini" href="#/journeys/${journey.id}">
        <span class="journey-mini-icon">${icon('route')}</span>
        <span class="journey-mini-text">
          <span class="journey-mini-title">${esc(journey.title)}</span>
          <span class="journey-mini-meta">${journeyDone} of ${journey.stepCount} steps learned</span>
        </span>
        ${icon('chevron')}
      </a>
    </section>`);
  }
  if (terms.length > 0) {
    sideCards.push(`<section class="card side-card" aria-labelledby="region-glossary-title">
      <h2 id="region-glossary-title">${icon('book')} Words to know</h2>
      <dl class="term-mini-list">
        ${terms.map((entry) => `<div class="term-mini"><dt>${esc(entry.term)}</dt><dd>${esc(entry.meaning)}</dd></div>`).join('')}
      </dl>
    </section>`);
  }

  return {
    html: `<div class="region-page region-scope" style="${regionStyle(region)}">
      <a class="back-link" href="#/atlas">${icon('arrow-left')} Back to atlas</a>
      <section class="region-hero" aria-labelledby="region-title">
        <div>
          <p class="eyebrow on-dark">Region ${pad2(index + 1)} of ${pad2(data.regions.length)}</p>
          <h1 id="region-title">${esc(region.name)}</h1>
          <p class="lead">${esc(region.tagline)}</p>
          <p class="description">${esc(region.description)}</p>
          <p class="region-countries">${icon('pin')}<span>${esc(region.countries)}</span></p>
        </div>
        <div class="region-hero-side">
          <div class="region-figure">
            <div class="region-figure-value">${done}<span> / ${total} rituals learned</span></div>
            <div class="region-figure-label">Your progress in this region</div>
            <div class="progress on-dark region" aria-hidden="true"><span style="width:${pct}%"></span></div>
          </div>
          ${journey ? `<a class="btn btn-hero-ghost" href="#/journeys/${journey.id}">${done > 0 ? 'Continue the journey' : 'Start the journey'} ${icon('arrow-right')}</a>` : ''}
        </div>
      </section>
      <div class="region-layout">
        <section aria-labelledby="region-rituals-title">
          <div class="section-head">
            <div>
              <h2 id="region-rituals-title">Rituals &amp; customs</h2>
              <p>${total} rituals from ${esc(region.name)} to explore.</p>
            </div>
          </div>
          <div class="ritual-list">${ritualRows}</div>
        </section>
        <aside class="stack" aria-label="Region essentials">${sideCards.join('')}</aside>
      </div>
    </div>`,
    title: `${region.name} · RitualAtlas`,
    nav: 'atlas',
  };
}

/* --------------------------------------------------------------------------
   Custom detail view
   -------------------------------------------------------------------------- */

function viewCustom(id) {
  const custom = byId.get(id);
  if (!custom) return viewNotFound();
  const region = regionById.get(custom.region);
  const category = categoryById.get(custom.category);
  const learned = learnedIds().has(id);
  const saved = savedIds().has(id);
  const related = custom.related.map((relatedId) => byId.get(relatedId)).filter(Boolean);
  const terms = data.glossary.filter((entry) => entry.customId === id);
  const journeys = data.journeys
    .filter((journey) => journey.steps.includes(id))
    .map((journey) => ({ journey, stepIndex: journey.steps.indexOf(id) + 1 }));

  const relatedCard = related.length
    ? `<section class="card side-card" aria-labelledby="related-title">
        <h2 id="related-title">${icon('compass')} Related rituals</h2>
        <div class="related-list">
          ${related
            .map((item) => {
              const relRegion = regionById.get(item.region);
              return `<a class="related-item region-scope" href="#/customs/${item.id}" style="${regionStyle(relRegion)}">
                <span class="related-dot" aria-hidden="true"></span>
                <span class="related-text">
                  <span class="related-name">${esc(item.name)}</span>
                  <span class="related-meta">${esc(item.altName)} · ${esc(relRegion.name)}</span>
                </span>
                ${icon('chevron')}
              </a>`;
            })
            .join('')}
        </div>
      </section>`
    : '';

  const journeysCard = journeys.length
    ? `<section class="card side-card" aria-labelledby="journey-part-title">
        <h2 id="journey-part-title">${icon('route')} Part of a journey</h2>
        <p class="side-note">${journeys.length === 1 ? 'This ritual is one step' : 'This ritual appears'} in a guided journey.</p>
        ${journeys
          .map(({ journey, stepIndex }) => `<a class="journey-mini" href="#/journeys/${journey.id}">
            <span class="journey-mini-icon">${icon('route')}</span>
            <span class="journey-mini-text">
              <span class="journey-mini-title">${esc(journey.title)}</span>
              <span class="journey-mini-meta">Step ${stepIndex} of ${journey.stepCount} · ${esc(journey.regionName)}</span>
            </span>
            ${icon('chevron')}
          </a>`)
          .join('')}
      </section>`
    : '';

  const glossaryCard = terms.length
    ? `<section class="card side-card" aria-labelledby="custom-glossary-title">
        <h2 id="custom-glossary-title">${icon('book')} Words to know</h2>
        <dl class="term-mini-list">
          ${terms.map((entry) => `<div class="term-mini"><dt>${esc(entry.term)}</dt><dd>${esc(entry.meaning)}</dd></div>`).join('')}
        </dl>
      </section>`
    : '';

  return {
    html: `<div class="custom-page region-scope" style="${regionStyle(region)}">
      <a class="back-link" href="#/regions/${region.id}">${icon('arrow-left')} Back to ${esc(region.name)}</a>
      <header class="card detail-head">
        <div class="detail-head-top">
          <div class="detail-pills">
            <a class="pill pill-region" href="#/regions/${region.id}">${esc(region.name)}</a>
            <span class="pill pill-cat">${esc(category.label)}</span>
            ${learned ? `<span class="pill pill-success">${icon('check')} Learned</span>` : ''}
          </div>
          <button class="icon-btn${saved ? ' is-on' : ''}" type="button" data-action="toggle-bookmark" data-id="${id}" aria-pressed="${saved}" aria-label="${saved ? 'Remove from saved' : 'Save ritual'}: ${esc(custom.name)}" title="${saved ? 'Saved' : 'Save ritual'}">${icon('bookmark')}</button>
        </div>
        <h1>${esc(custom.name)}</h1>
        <p class="detail-alt">${esc(custom.altName)} &nbsp;·&nbsp; <span class="origin">${icon('pin')} ${esc(custom.origin)}</span></p>
        <p class="detail-lead">${esc(custom.summary)}</p>
        <div class="detail-cta">
          <button class="btn btn-lg ${learned ? 'btn-learned' : 'btn-primary'}" type="button" data-action="toggle-learned" data-id="${id}" aria-pressed="${learned}">
            ${icon(learned ? 'check' : 'sparkle')} ${learned ? 'Learned' : 'Mark as learned'}
          </button>
          <button class="btn btn-secondary btn-lg" type="button" data-action="practice-one" data-id="${id}">${icon('cards')} Practice this card</button>
          <span class="learned-note">${learned ? 'Tap the button to undo' : 'Adds this ritual to your progress and streak'}</span>
        </div>
      </header>
      <div class="detail-layout">
        <div class="detail-main">
          ${tipListCard('What it is', 'sparkle', custom.what)}
          ${tipListCard("How it's done", 'layers', custom.how)}
          ${tipListCard('Why it matters', 'heart', custom.why)}
        </div>
        <aside class="detail-side" aria-label="Guest guidance and connections">
          <div class="stack">
            <section class="card side-card guest-card" aria-labelledby="guest-title">
              <h2 id="guest-title">${icon('users')} As a guest</h2>
              <p class="guest-tip">${esc(custom.guestTip)}</p>
              ${tipGroup('do', custom.dos)}
              ${tipGroup('dont', custom.donts)}
            </section>
            ${relatedCard}
            ${journeysCard}
            ${glossaryCard}
          </div>
        </aside>
      </div>
    </div>`,
    title: `${custom.name} · RitualAtlas`,
    nav: 'atlas',
  };
}

/* --------------------------------------------------------------------------
   Journeys views
   -------------------------------------------------------------------------- */

function journeyDoneCount(journey, learned) {
  return journey.steps.filter((stepId) => learned.has(stepId)).length;
}

function viewJourneys() {
  const learned = learnedIds();
  const cards = data.journeys
    .map((journey) => {
      const regionIndex = data.regions.findIndex((region) => region.id === journey.region);
      const done = journeyDoneCount(journey, learned);
      const complete = isJourneyDone(journey, learned);
      const started = done > 0 && !complete;
      return `<article class="card journey-card region-scope" style="${regionStyle({ color: journey.regionColor })}">
        <div class="journey-band">
          <span class="region-index" aria-hidden="true">${pad2(regionIndex + 1)}</span>
          <div class="journey-band-right">
            <span class="pill pill-on-dark">${esc(journey.regionName)}</span>
            <span class="pill pill-on-dark">${plural(journey.stepCount, 'step')}</span>
          </div>
        </div>
        <div class="journey-body">
          <h2><a class="stretched-link" href="#/journeys/${journey.id}">${esc(journey.title)}</a></h2>
          <p class="journey-blurb">${esc(journey.blurb)}</p>
          <div class="step-dots" aria-hidden="true">
            ${journey.steps.map((stepId) => `<span class="step-dot${learned.has(stepId) ? ' is-done' : ''}"></span>`).join('')}
          </div>
          <div class="journey-foot">
            <span>${done} of ${journey.stepCount} learned</span>
            <span class="journey-state${complete ? ' is-done' : ''}">${icon(complete ? 'check' : started ? 'arrow-right' : 'play')} ${complete ? 'Completed' : started ? 'Continue' : 'Start'}</span>
          </div>
        </div>
      </article>`;
    })
    .join('');
  const completed = journeysCompletedCount();
  return {
    html: `<div class="journeys-page">
      <header class="page-head">
        <p class="eyebrow">Guided journeys</p>
        <h1>Learn a wedding, step by step</h1>
        <p class="page-sub">Each journey follows one region's wedding traditions in order, from the first pre-wedding ritual to the final farewell. Mark steps as learned to finish a journey${completed > 0 ? ` — you've completed ${completed} of ${data.journeys.length} so far.` : '.'}</p>
      </header>
      <div class="journey-grid">${cards}</div>
    </div>`,
    title: 'Journeys · RitualAtlas',
    nav: 'journeys',
  };
}

function viewJourney(id) {
  const journey = journeyById.get(id);
  if (!journey) return viewNotFound();
  if (progress.activeJourney !== id) {
    progress.activeJourney = id;
    saveProgress();
  }
  const learned = learnedIds();
  const done = journeyDoneCount(journey, learned);
  const complete = isJourneyDone(journey, learned);
  const pct = Math.round((done / journey.stepCount) * 100);
  const nextStep = journey.steps.find((stepId) => !learned.has(stepId));
  const nextCustom = nextStep ? byId.get(nextStep) : null;

  const steps = journey.steps
    .map((stepId, idx) => {
      const custom = byId.get(stepId);
      const category = categoryById.get(custom.category);
      const isLearned = learned.has(stepId);
      return `<article class="card step-card region-scope${isLearned ? ' is-learned' : ''}" style="${regionStyle({ color: journey.regionColor })}">
        <span class="step-marker" aria-hidden="true">${isLearned ? icon('check') : idx + 1}</span>
        <div class="step-body">
          <div class="step-meta">
            <span class="step-number">Step ${idx + 1} of ${journey.stepCount}</span>
            <span class="pill pill-cat">${esc(category.label)}</span>
          </div>
          <h2><a href="#/customs/${custom.id}">${esc(custom.name)}</a></h2>
          <p class="alt-name">${esc(custom.altName)}</p>
          <p class="summary">${esc(custom.summary)}</p>
        </div>
        <div class="step-actions">
          <button class="btn btn-sm ${isLearned ? 'btn-step-done' : 'btn-secondary'}" type="button" data-action="step-toggle" data-id="${custom.id}" aria-pressed="${isLearned}">${icon('check')} ${isLearned ? 'Learned' : 'Mark learned'}</button>
          <a class="btn btn-ghost btn-sm" href="#/customs/${custom.id}">Read ritual ${icon('arrow-right')}</a>
        </div>
      </article>`;
    })
    .join('');

  return {
    html: `<div class="journey-page region-scope" style="${regionStyle({ color: journey.regionColor })}">
      <a class="back-link" href="#/journeys">${icon('arrow-left')} All journeys</a>
      <section class="journey-hero" aria-labelledby="journey-title">
        <p class="eyebrow on-dark">Guided journey · ${esc(journey.regionName)}</p>
        <h1 id="journey-title">${esc(journey.title)}</h1>
        <p class="lead">${esc(journey.blurb)}</p>
        <div class="journey-hero-foot">
          <div class="journey-hero-progress">
            <div class="row"><span>${done} of ${journey.stepCount} steps learned</span><span>${pct}%</span></div>
            <div class="progress on-dark" role="progressbar" aria-label="Journey progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>
          </div>
          ${nextCustom
            ? `<a class="btn btn-hero-ghost" href="#/customs/${nextCustom.id}">${done > 0 ? 'Next' : 'Begin'}: ${esc(nextCustom.name)} ${icon('arrow-right')}</a>`
            : `<a class="btn btn-hero-ghost" href="#/practice">Practice these cards ${icon('cards')}</a>`}
        </div>
      </section>
      ${complete
        ? `<div class="banner" role="status">${icon('award')}<span><strong>Journey complete!</strong> You've learned all ${journey.stepCount} steps of ${esc(journey.title)}.</span></div>`
        : ''}
      <div class="steps">${steps}</div>
    </div>`,
    title: `${journey.title} · RitualAtlas`,
    nav: 'journeys',
  };
}

/* --------------------------------------------------------------------------
   Practice views
   -------------------------------------------------------------------------- */

function buildDeck(kind, singleId = null) {
  if (kind === 'single') return singleId && byId.has(singleId) ? [singleId] : [];
  const ids = orderedCustoms.map((custom) => custom.id);
  if (kind === 'review') {
    return shuffle(ids.filter((id) => progress.cards[id]?.box === 'again')).slice(0, 12);
  }
  if (kind === 'all') return shuffle(ids);
  const review = shuffle(ids.filter((id) => progress.cards[id]?.box === 'again'));
  const unseen = shuffle(ids.filter((id) => !progress.cards[id]));
  const due = [...review, ...unseen];
  if (due.length > 0) return due.slice(0, 12);
  return shuffle(ids).slice(0, 12);
}

function startSession(kind, singleId = null) {
  const ids = buildDeck(kind, singleId);
  if (ids.length === 0) return false;
  state.practice.session = { deck: kind, ids, index: 0, flipped: false, grades: [] };
  state.practice.singleId = kind === 'single' ? singleId : null;
  state.practice.result = null;
  return true;
}

function viewPractice() {
  if (state.practice.session) return viewPracticeSession();
  if (state.practice.result) return viewPracticeSummary(state.practice.result);
  return viewPracticeSetup();
}

function viewPracticeSetup() {
  const { total, mastered, review, unseen } = practiceStats();
  const selected = state.practice.deck;
  const decks = { smart: buildDeck('smart'), review: buildDeck('review'), all: buildDeck('all') };
  const allMastered = orderedCustoms.every((custom) => progress.cards[custom.id]?.box === 'got');
  const descriptions = {
    smart: allMastered ? `${decks.smart.length} cards · all caught up, time for a refresh` : `${decks.smart.length} cards · review first, then unseen`,
    review: `${decks.review.length} cards · ones you marked Again`,
    all: `${decks.all.length} cards · the whole atlas, shuffled`,
  };
  const options = [
    ['smart', 'Smart mix', 'sparkle'],
    ['review', 'Needs review', 'repeat'],
    ['all', 'Full atlas', 'layers'],
  ];
  const chosen = decks[selected] ?? decks.smart;
  const history = progress.cardSessions.slice(0, 5);
  const emptyChosen = chosen.length === 0;

  return {
    html: `<div class="practice-page">
      <header class="page-head">
        <p class="eyebrow">Practice</p>
        <h1>Make it stick with ritual cards</h1>
        <p class="page-sub">Flip a card, recall what the ritual is and why it matters, then grade yourself. Cards marked Again come back first.</p>
      </header>
      <div class="practice-grid">
        <section class="card practice-panel" aria-labelledby="deck-title">
          <h2 id="deck-title">Choose a deck</h2>
          <p class="hint">Sessions mix up to 12 cards. Smart mix starts with anything you marked Again, then adds rituals you haven't seen yet.</p>
          <div class="card-stats">
            <div class="card-stat mastered"><div class="card-stat-value">${mastered}</div><div class="card-stat-label">Mastered</div></div>
            <div class="card-stat review"><div class="card-stat-value">${review}</div><div class="card-stat-label">To review</div></div>
            <div class="card-stat unseen"><div class="card-stat-value">${unseen}</div><div class="card-stat-label">Unseen</div></div>
          </div>
          <div class="deck-block">
            <span class="filter-label">Deck</span>
            <div class="deck-options" role="group" aria-label="Deck">
              ${options
                .map(([key, label, iconName]) => `<button class="deck-option${selected === key ? ' is-active' : ''}" type="button" data-action="choose-deck" data-deck="${key}" aria-pressed="${selected === key}">
                  <strong>${icon(iconName)} ${label}</strong>
                  <span>${esc(descriptions[key])}</span>
                </button>`)
                .join('')}
            </div>
          </div>
          <div class="practice-start">
            <button class="btn btn-primary btn-lg" type="button" data-action="start-session"${emptyChosen ? ' disabled' : ''}>${icon('play')} Start session</button>
            <span class="practice-start-note">${emptyChosen ? 'Nothing to review yet — try the smart mix or the full atlas.' : `${plural(chosen.length, 'card')} in this session · ${total} rituals in the atlas`}</span>
          </div>
        </section>
        <aside class="stack" aria-label="Practice tips and history">
          <section class="card practice-tip-card">
            <h2>${icon('sparkle')} How smart practice works</h2>
            <p>Smart mix shows cards you marked <strong>Again</strong> first, then fills the session with rituals you haven't seen yet.</p>
            <p>Grading a card <strong>Got it</strong> marks it mastered and adds the ritual to your learned list. On a keyboard, press <kbd>Space</kbd> to flip and <kbd>1</kbd> or <kbd>2</kbd> to grade.</p>
          </section>
          <section class="card practice-tip-card">
            <h2>${icon('clock')} Recent sessions</h2>
            ${history.length > 0
              ? `<div class="session-list">${history.map((entry) => `<div class="session-item"><span>${esc(formatDay(entry.date))} · ${esc(DECK_LABELS[entry.deck] ?? entry.deck)}</span><strong>${entry.got}/${entry.total}</strong></div>`).join('')}</div>`
              : '<p>No sessions yet. Finish one and it will show up here.</p>'}
          </section>
        </aside>
      </div>
    </div>`,
    title: 'Practice · RitualAtlas',
    nav: 'practice',
  };
}

function viewPracticeSession() {
  const session = state.practice.session;
  const custom = byId.get(session.ids[session.index]);
  if (!custom) {
    state.practice.session = null;
    return viewPracticeSetup();
  }
  const region = regionById.get(custom.region);
  const category = categoryById.get(custom.category);
  const total = session.ids.length;
  const pct = Math.round((session.index / total) * 100);
  const label = DECK_LABELS[session.deck] ?? 'Practice';
  const flipped = session.flipped;

  return {
    html: `<div class="session">
      <div class="session-top">
        <button class="back-link" type="button" data-action="end-session">${icon('arrow-left')} End session</button>
        <div class="session-meta">
          <div class="row">
            <span class="session-deck-label">${icon('cards')} ${esc(label)}</span>
            <strong>Card ${session.index + 1} of ${total}</strong>
          </div>
          <div class="progress" role="progressbar" aria-label="Session progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>
        </div>
      </div>
      <div class="flashcard region-scope${flipped ? ' is-flipped' : ''}" role="button" tabindex="0" data-action="flip-card" style="${regionStyle(region)}" aria-label="${flipped ? 'Show the front of the card' : 'Flip the card to reveal the answer'}: ${esc(custom.name)}" aria-pressed="${flipped}">
        <div class="flashcard-inner">
          <div class="flashcard-face flashcard-front">
            <div class="flash-eyebrow">
              <span class="pill pill-region">${esc(region.name)}</span>
              <span class="pill pill-cat">${esc(category.label)}</span>
            </div>
            <p class="flash-title">${esc(custom.name)}</p>
            <p class="flash-alt">${esc(custom.altName)}</p>
            <p class="flash-prompt">What happens in this ritual, how is it done, and why does it matter?</p>
            <p class="flash-hint">${icon('flip')} Tap or press Space to flip</p>
          </div>
          <div class="flashcard-face flashcard-back">
            <div class="flash-back-inner">
              <p class="flash-back-title">${esc(custom.name)}</p>
              <p class="flash-back-answer">${esc(custom.summary)}</p>
              <div class="flash-back-section">
                <span class="flash-back-label">What it is</span>
                <p>${esc(custom.what)}</p>
              </div>
              <div class="flash-back-section">
                <span class="flash-back-label">How it's done</span>
                <p>${esc(custom.how)}</p>
              </div>
              <div class="flash-back-section">
                <span class="flash-back-label">Why it matters</span>
                <p>${esc(custom.why)}</p>
              </div>
              <div class="flash-back-foot">
                <span>${esc(custom.origin)}</span>
                <span>${esc(region.name)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="grade-bar">
        ${flipped
          ? `<button class="btn btn-grade-again" type="button" data-action="grade" data-grade="again">${icon('repeat')} Again <kbd>1</kbd></button>
             <button class="btn btn-grade-got" type="button" data-action="grade" data-grade="got">${icon('check')} Got it <kbd>2</kbd></button>
             <p class="grade-hint">Grade yourself honestly — cards marked Again come back sooner.</p>`
          : '<p class="grade-hint">Flip the card to reveal the answer, then grade yourself.</p>'}
      </div>
    </div>`,
    title: `${custom.name} · Practice · RitualAtlas`,
    nav: 'practice',
  };
}

function viewPracticeSummary(result) {
  const pct = result.total > 0 ? Math.round((result.got / result.total) * 100) : 0;
  const verdict = result.got === result.total
    ? 'Every card recalled — beautifully done.'
    : result.got === 0
      ? 'Good effort — these cards will come back first next time.'
      : 'Solid session. Keep the streak going.';
  return {
    html: `<div class="session">
      <div class="card summary-card" tabindex="-1">
        <div class="summary-ring" style="--score:${pct}" role="img" aria-label="${pct}% recalled">
          <span class="summary-ring-value">${pct}<span>%</span></span>
        </div>
        <h2>Session complete</h2>
        <p>${result.got} of ${plural(result.total, 'card')} marked Got it${result.deck === 'single' ? '.' : ` from the ${esc(DECK_LABELS[result.deck] ?? result.deck)} deck.`} ${esc(verdict)}</p>
        <div class="summary-list">
          ${result.items
            .map((item) => `<div class="summary-row ${item.grade === 'got' ? 'got' : 'again'}">
              ${icon(item.grade === 'got' ? 'check' : 'repeat')}
              <span>${esc(item.name)}</span>
              <span class="tag">${item.grade === 'got' ? 'Got it' : 'Again'}</span>
            </div>`)
            .join('')}
        </div>
        <div class="summary-actions">
          <button class="btn btn-primary" type="button" data-action="practice-again">${icon('repeat')} Practice again</button>
          <button class="btn btn-secondary" type="button" data-action="practice-setup">${icon('cards')} Back to decks</button>
        </div>
      </div>
    </div>`,
    title: 'Session complete · Practice · RitualAtlas',
    nav: 'practice',
  };
}

/* --------------------------------------------------------------------------
   Progress view
   -------------------------------------------------------------------------- */

function badgeContext() {
  const learned = learnedIds();
  const touched = new Set(orderedCustoms.filter((custom) => learned.has(custom.id)).map((custom) => custom.region));
  return {
    learnedCount: learned.size,
    customTotal: data.customs.length,
    regionTotal: data.regions.length,
    regionsTouched: touched.size,
    journeysCompleted: journeysCompletedCount(),
    masteredCount: masteredCount(),
    streak: progress.streak.count,
  };
}

function viewProgress() {
  const learned = learnedIds();
  const saved = savedIds();
  const { mastered } = practiceStats();
  const doneJourneys = journeysCompletedCount();
  const context = badgeContext();
  const earnedCount = BADGES.filter((badge) => badge.earned(context)).length;
  const savedCustoms = progress.bookmarks.map((id) => byId.get(id)).filter(Boolean);
  const history = progress.cardSessions.slice(0, 5);

  const statCard = (iconName, tone, valueHtml, label) => `<div class="card stat-card">
    <span class="stat-icon${tone ? ` ${tone}` : ''}">${icon(iconName)}</span>
    <div>
      <div class="stat-value">${valueHtml}</div>
      <div class="stat-label">${label}</div>
    </div>
  </div>`;

  const regionRows = data.regions
    .map((region) => {
      const total = customsInRegion(region.id).length;
      const done = customsInRegion(region.id).filter((custom) => learned.has(custom.id)).length;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      return `<a class="region-progress-row region-scope" href="#/regions/${region.id}" style="${regionStyle(region)}">
        <span class="region-progress-name">${esc(region.name)}</span>
        <span class="progress region" aria-hidden="true"><span style="width:${pct}%"></span></span>
        <span class="region-progress-value">${done}/${total}</span>
      </a>`;
    })
    .join('');

  const badgeCards = BADGES
    .map((badge) => {
      const earned = badge.earned(context);
      return `<div class="badge${earned ? ' is-earned' : ''}">
        <span class="badge-icon">${icon(badge.icon)}</span>
        <div>
          <h3>${esc(badge.name)}</h3>
          <p>${esc(badge.description)}${earned ? ' Earned.' : ''}</p>
        </div>
      </div>`;
    })
    .join('');

  const savedBlock = savedCustoms.length > 0
    ? `<div class="saved-list">${savedCustoms
        .map((custom) => {
          const region = regionById.get(custom.region);
          return `<a class="saved-item region-scope" href="#/customs/${custom.id}" style="${regionStyle(region)}">
            <span class="related-dot" aria-hidden="true"></span>
            <span><span class="saved-name">${esc(custom.name)}</span><br><span class="saved-meta">${esc(custom.altName)} · ${esc(region.name)}</span></span>
            ${icon('chevron')}
          </a>`;
        })
        .join('')}</div>`
    : `<div class="saved-empty"><strong>Nothing saved yet</strong><span>Tap the bookmark on any ritual to keep it here for later.</span><a class="text-link" href="#/atlas">Browse the atlas ${icon('arrow-right')}</a></div>`;

  const themeButton = (value, label, iconName) => `<button class="seg-btn${progress.theme === value ? ' is-active' : ''}" type="button" data-action="set-theme" data-theme="${value}" aria-pressed="${progress.theme === value}">${icon(iconName)} ${label}</button>`;

  return {
    html: `<div class="progress-page">
      <header class="page-head">
        <p class="eyebrow">Your progress</p>
        <h1>Your learning so far</h1>
        <p class="page-sub">Everything here is stored on this device so the atlas keeps working offline. Counts are mirrored to the server as a backup.</p>
      </header>
      <div class="stat-grid">
        ${statCard('check', '', `${progress.learned.length}<span> / ${data.customs.length}</span>`, 'Rituals learned')}
        ${statCard('cards', 'success', `${mastered}<span> / ${data.customs.length}</span>`, 'Cards mastered')}
        ${statCard('flame', 'accent', `${progress.streak.count}<span> ${progress.streak.count === 1 ? 'day' : 'days'}</span>`, 'Current streak')}
        ${statCard('route', 'gold', `${doneJourneys}<span> / ${data.journeys.length}</span>`, 'Journeys completed')}
      </div>
      <div class="progress-layout">
        <div class="stack">
          <section class="card panel" aria-labelledby="progress-regions-title">
            <div class="panel-head">
              <h2 id="progress-regions-title">${icon('globe')} By region</h2>
              <span class="count">${doneJourneys}/${data.journeys.length} journeys complete</span>
            </div>
            <p class="panel-sub">How many rituals you've learned in each part of the world.</p>
            <div class="region-progress-list">${regionRows}</div>
          </section>
          <section class="card panel" aria-labelledby="progress-badges-title">
            <div class="panel-head">
              <h2 id="progress-badges-title">${icon('award')} Badges</h2>
              <span class="count">${earnedCount} of ${BADGES.length} earned</span>
            </div>
            <p class="panel-sub">Milestones you unlock as you learn, practise and keep your streak alive.</p>
            <div class="badge-grid">${badgeCards}</div>
          </section>
          <section class="card panel" aria-labelledby="progress-saved-title">
            <div class="panel-head">
              <h2 id="progress-saved-title">${icon('bookmark')} Saved rituals</h2>
              <span class="count">${plural(savedCustoms.length, 'ritual')}</span>
            </div>
            ${savedBlock}
          </section>
        </div>
        <aside class="stack" aria-label="Settings and backup">
          <section class="card panel" aria-labelledby="progress-appearance-title">
            <div class="panel-head">
              <h2 id="progress-appearance-title">${icon('sun')} Appearance</h2>
            </div>
            <div class="settings-row">
              <span class="settings-label">Theme</span>
              <div class="segmented" role="group" aria-label="Theme">
                ${themeButton('system', 'System', 'monitor')}
                ${themeButton('light', 'Light', 'sun')}
                ${themeButton('dark', 'Dark', 'moon')}
              </div>
            </div>
          </section>
          <section id="sync-panel" class="card panel sync-card sync-state-${state.syncStatus}" aria-labelledby="progress-sync-title">
            ${syncPanelHtml()}
          </section>
          <section class="card panel" aria-labelledby="progress-history-title">
            <div class="panel-head">
              <h2 id="progress-history-title">${icon('clock')} Practice history</h2>
              <span class="count">${plural(history.length, 'session')}</span>
            </div>
            ${history.length > 0
              ? `<div class="session-list">${history.map((entry) => `<div class="session-item"><span>${esc(formatDay(entry.date))} · ${esc(DECK_LABELS[entry.deck] ?? entry.deck)}</span><strong>${entry.got}/${entry.total}</strong></div>`).join('')}</div>`
              : '<p class="panel-sub">No practice sessions yet — flip a few cards to get started.</p>'}
          </section>
          <section class="card panel danger-zone" aria-labelledby="progress-danger-title">
            <div class="panel-head">
              <h2 id="progress-danger-title">${icon('trash')} Start over</h2>
            </div>
            <p>Reset clears your learned rituals, saved cards, practice history, badges and streak on this device, and resets your backup snapshot.</p>
            <button class="btn btn-danger-outline btn-sm" type="button" data-action="reset-open">${icon('trash')} Reset progress</button>
          </section>
        </aside>
      </div>
    </div>`,
    title: 'Progress · RitualAtlas',
    nav: 'progress',
  };
}

function viewAbout() {
  const counts = data.meta.counts;
  const facts = [
    ['Regions', counts.regions],
    ['Rituals', counts.customs],
    ['Categories', data.categories.length],
    ['Guided journeys', counts.journeys],
    ['Glossary terms', counts.glossary],
    ['Guest tips', counts.etiquetteTips],
  ];
  return {
    html: `<div class="about">
      <header class="page-head">
        <p class="eyebrow">About RitualAtlas</p>
        <h1>Every wedding is a window into a culture</h1>
        <p class="page-sub">RitualAtlas is a small, offline-friendly field guide to the rituals, symbols and guest etiquette that surround weddings around the world. It exists to help you arrive curious, informed and respectful — whether you are attending a friend's henna night or simply exploring how love is celebrated elsewhere.</p>
      </header>
      <div class="detail-layout">
        <div class="detail-main stack">
          <section class="card prose-card">
            <h2>Why it exists</h2>
            <p>A wedding invitation can raise a hundred quiet questions: what should I wear, what happens next, is there a gift I should bring, and what do the words mean? RitualAtlas gathers the essentials in plain language, with context and care.</p>
            <p>Each guide focuses on understanding rather than rules, so learning about someone else's celebration feels like a journey — never a test.</p>
          </section>
          <section class="card prose-card">
            <h2>What's inside</h2>
            <p>The atlas covers ${counts.customs} rituals across ${counts.regions} regions, grouped into ${data.categories.length} categories. Every ritual includes a handbook explaining what it is, how it is done and why it matters, plus practical guest tips.</p>
            <p>Alongside the rituals you will find ${counts.journeys} guided journeys, ${counts.glossary} glossary terms and ${counts.etiquetteTips} pieces of guest etiquette — all bundled so the app keeps working offline.</p>
          </section>
          <section class="card prose-card">
            <h2>How to explore</h2>
            <ul class="about-steps">
              <li><span class="about-step-num" aria-hidden="true">1</span><div><h3>Browse the categories</h3><p>Search, filter by region or category, and switch between rituals, etiquette and glossary lenses.</p></div></li>
              <li><span class="about-step-num" aria-hidden="true">2</span><div><h3>Follow a guided journey</h3><p>Walk through a region's wedding traditions in order, from the first pre-wedding ritual to the final farewell.</p></div></li>
              <li><span class="about-step-num" aria-hidden="true">3</span><div><h3>Take a quiz</h3><p>Flip ritual cards, grade yourself with “Again” or “Got it”, and let the smart deck decide what to show next.</p></div></li>
              <li><span class="about-step-num" aria-hidden="true">4</span><div><h3>Check your profile</h3><p>Visit your profile to see stats, streaks, badges and saved rituals. Progress stays on this device and backs up when you are online.</p></div></li>
            </ul>
          </section>
          <section class="card prose-card">
            <h2>A gentle note</h2>
            <p>Wedding traditions vary within every region, community and family. Treat these guides as a starting point for curiosity and conversation, not a rulebook — and when in doubt, ask your host with warmth.</p>
          </section>
        </div>
        <aside class="detail-side stack">
          <section class="card side-card" aria-labelledby="about-facts-title">
            <h2 id="about-facts-title">${icon('compass')} The atlas in numbers</h2>
            <dl class="about-fact-list">
              ${facts.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${value}</dd></div>`).join('')}
            </dl>
          </section>
          <section class="card side-card" aria-labelledby="about-offline-title">
            <h2 id="about-offline-title">${icon('cloud')} Works offline</h2>
            <p class="side-note">The app shell and the latest atlas are cached on your device, so you can keep reading and practising without a connection.</p>
            <p class="side-note">Progress is saved locally first and backed up to the server when you are online — no accounts, no ads.</p>
          </section>
          <section class="card side-card" aria-labelledby="about-start-title">
            <h2 id="about-start-title">${icon('heart')} Start exploring</h2>
            <p class="side-note">Pick a category, or jump straight into a quiz and see what you already know.</p>
            <a class="btn btn-primary btn-block" href="#/atlas">Browse categories ${icon('layers')}</a>
          </section>
        </aside>
      </div>
    </div>`,
    title: 'About · RitualAtlas',
    nav: 'about',
  };
}

function viewNotFound() {
  return {
    html: `<section class="fatal">
      <div class="fatal-icon">${icon('compass')}</div>
      <h1>This page isn't on the map</h1>
      <p>The route you followed doesn't exist in the atlas. Head back to Home and pick up where you left off.</p>
      <a class="btn btn-primary btn-lg" href="#/">${icon('home')} Back to Home</a>
    </section>`,
    title: 'Not found · RitualAtlas',
    nav: '',
  };
}

/* --------------------------------------------------------------------------
   Actions
   -------------------------------------------------------------------------- */

function ensureDialog() {
  if (document.getElementById('confirm-dialog')) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'confirm-dialog';
  dialog.id = 'confirm-dialog';
  dialog.setAttribute('aria-labelledby', 'confirm-title');
  dialog.innerHTML = `<h2 id="confirm-title">Reset your progress?</h2>
    <p>This clears your learned rituals, saved cards, practice history, badges and streak on this device, and resets your backup snapshot. Your theme stays as it is. This can't be undone.</p>
    <div class="dialog-actions">
      <button class="btn btn-secondary" type="button" data-action="reset-cancel">Keep my progress</button>
      <button class="btn btn-danger" type="button" data-action="reset-confirm">${icon('trash')} Reset everything</button>
    </div>`;
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  document.body.appendChild(dialog);
}

function toggleBookmark(id) {
  const custom = byId.get(id);
  if (!custom) return;
  const index = progress.bookmarks.indexOf(id);
  const saved = index === -1;
  if (saved) progress.bookmarks.push(id);
  else progress.bookmarks.splice(index, 1);
  saveProgress();
  toast(saved ? `Saved ${custom.name}` : `Removed ${custom.name} from saved`);
  renderView({ focus: `[data-action="toggle-bookmark"][data-id="${id}"]` });
}

function toggleLearned(id) {
  const custom = byId.get(id);
  if (!custom) return;
  const index = progress.learned.indexOf(id);
  const learned = index === -1;
  if (learned) {
    progress.learned.push(id);
    touchStreak();
  } else {
    progress.learned.splice(index, 1);
  }
  saveProgress();
  queueSync();
  toast(learned ? `Learned: ${custom.name}` : `Removed ${custom.name} from learned`);
  renderView({ focus: `[data-action="toggle-learned"][data-id="${id}"]` });
}

function toggleStep(id) {
  const custom = byId.get(id);
  if (!custom) return;
  const journey = data.journeys.find((item) => item.steps.includes(id));
  const before = journey ? isJourneyDone(journey, new Set(progress.learned)) : false;
  const index = progress.learned.indexOf(id);
  const learned = index === -1;
  if (learned) {
    progress.learned.push(id);
    touchStreak();
  } else {
    progress.learned.splice(index, 1);
  }
  saveProgress();
  queueSync();
  const after = journey ? isJourneyDone(journey, new Set(progress.learned)) : false;
  if (journey && after && !before) toast(`Journey complete — all ${plural(journey.stepCount, 'step')} learned.`);
  else toast(learned ? `${custom.name} marked as learned` : `${custom.name} unmarked`);
  renderView({ focus: `[data-action="step-toggle"][data-id="${id}"]` });
}

function flipCard() {
  const session = state.practice.session;
  if (!session) return;
  session.flipped = !session.flipped;
  renderView({ focus: '.flashcard' });
}

function gradeCard(grade) {
  const session = state.practice.session;
  if (!session || !session.flipped) return;
  if (grade !== 'got' && grade !== 'again') return;
  const id = session.ids[session.index];
  const previous = progress.cards[id];
  progress.cards[id] = {
    box: grade,
    reviews: (previous?.reviews ?? 0) + 1,
    lastReviewed: new Date().toISOString(),
  };
  if (grade === 'got' && !progress.learned.includes(id)) progress.learned.push(id);
  touchStreak();
  session.grades.push({ id, grade });
  session.index += 1;
  session.flipped = false;

  if (session.index >= session.ids.length) {
    const total = session.ids.length;
    const got = session.grades.filter((entry) => entry.grade === 'got').length;
    progress.cardSessions.unshift({ date: new Date().toISOString(), deck: session.deck, total, got });
    progress.cardSessions = progress.cardSessions.slice(0, 10);
    state.practice.result = {
      deck: session.deck,
      singleId: state.practice.singleId,
      total,
      got,
      items: session.grades.map((entry) => ({ id: entry.id, name: byId.get(entry.id)?.name ?? entry.id, grade: entry.grade })),
    };
    state.practice.session = null;
    saveProgress();
    queueSync();
    renderView({ focus: '.summary-card' });
    return;
  }

  saveProgress();
  queueSync();
  renderView({ focus: '.flashcard' });
}

function resetProgress() {
  const keepTheme = progress.theme;
  const keepDevice = progress.deviceId;
  progress = { ...defaultProgress(), theme: keepTheme, deviceId: keepDevice };
  state.practice = { deck: 'smart', singleId: null, session: null, result: null };
  saveProgress();
  queueSync();
}

async function handleAction(action, element) {
  switch (action) {
    case 'toggle-theme': {
      const next = resolvedTheme(progress.theme) === 'dark' ? 'light' : 'dark';
      progress.theme = next;
      applyTheme(next);
      updateThemeButton();
      saveProgress();
      toast(`${THEME_LABELS[next]} theme`);
      break;
    }
    case 'retry-load':
      if (state.ready) renderRoute();
      else boot();
      break;
    case 'toggle-bookmark':
      toggleBookmark(element.dataset.id);
      break;
    case 'toggle-learned':
      toggleLearned(element.dataset.id);
      break;
    case 'step-toggle':
      toggleStep(element.dataset.id);
      break;
    case 'practice-one': {
      const id = element.dataset.id;
      if (!startSession('single', id)) break;
      const onPractice = parseRoute().name === 'practice';
      location.hash = '#/practice';
      if (onPractice) renderRoute({ focus: '.flashcard' });
      break;
    }
    case 'atlas-lens': {
      const lens = element.dataset.lens;
      if (!['customs', 'etiquette', 'glossary'].includes(lens)) break;
      state.atlas.lens = lens;
      renderView({ focus: `[data-action="atlas-lens"][data-lens="${lens}"]` });
      break;
    }
    case 'filter-region': {
      const region = element.dataset.region;
      state.atlas.region = region === 'all' || regionById.has(region) ? region : 'all';
      renderView();
      break;
    }
    case 'filter-category': {
      const category = element.dataset.category;
      state.atlas.category = category === 'all' || categoryById.has(category) ? category : 'all';
      renderView();
      break;
    }
    case 'clear-filters':
      state.atlas.q = '';
      state.atlas.region = 'all';
      state.atlas.category = 'all';
      renderView({ focus: '#atlas-search' });
      break;
    case 'clear-search':
      state.atlas.q = '';
      renderView({ focus: '#atlas-search' });
      break;
    case 'choose-deck': {
      const deck = element.dataset.deck;
      if (!['smart', 'review', 'all'].includes(deck)) break;
      state.practice.deck = deck;
      renderView({ focus: `[data-action="choose-deck"][data-deck="${deck}"]` });
      break;
    }
    case 'start-session':
      if (startSession(state.practice.deck)) renderView({ focus: '.flashcard' });
      else toast('This deck is empty — pick another one.');
      break;
    case 'end-session':
      state.practice.session = null;
      renderView();
      break;
    case 'flip-card':
      flipCard();
      break;
    case 'grade':
      gradeCard(element.dataset.grade);
      break;
    case 'practice-again': {
      const result = state.practice.result;
      if (!result) {
        renderView();
        break;
      }
      if (startSession(result.deck, result.singleId)) {
        renderView({ focus: '.flashcard' });
      } else {
        state.practice.result = null;
        toast('Nothing left in that deck — choose another one.');
        renderView();
      }
      break;
    }
    case 'practice-setup':
      state.practice.result = null;
      state.practice.session = null;
      renderView();
      break;
    case 'set-theme': {
      const theme = element.dataset.theme;
      if (!['system', 'light', 'dark'].includes(theme)) break;
      progress.theme = theme;
      applyTheme(theme);
      updateThemeButton();
      saveProgress();
      renderView({ focus: `[data-action="set-theme"][data-theme="${theme}"]` });
      break;
    }
    case 'reset-open': {
      const dialog = document.getElementById('confirm-dialog');
      if (dialog && !dialog.open) dialog.showModal();
      break;
    }
    case 'reset-cancel': {
      const dialog = document.getElementById('confirm-dialog');
      if (dialog?.open) dialog.close();
      break;
    }
    case 'reset-confirm': {
      const dialog = document.getElementById('confirm-dialog');
      if (dialog?.open) dialog.close();
      resetProgress();
      toast('Progress reset — a fresh atlas awaits.');
      renderView();
      break;
    }
    default:
      break;
  }
}

/* --------------------------------------------------------------------------
   Events
   -------------------------------------------------------------------------- */

function bindEvents() {
  if (bound) return;
  bound = true;

  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target.closest('[data-action]') : null;
    if (!target || target.disabled) return;
    const action = target.dataset.action;
    if (!action) return;
    if (target.tagName === 'A' && target.getAttribute('href')?.startsWith('#')) return;
    handleAction(action, target);
  });

  document.addEventListener('input', (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.id === 'atlas-search') {
      state.atlas.q = target.value;
      updateAtlasResults();
    }
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.id === 'atlas-search' && event.key === 'Escape' && target.value) {
      event.preventDefault();
      state.atlas.q = '';
      target.value = '';
      updateAtlasResults();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    if (!state.ready || parseRoute().name !== 'practice') return;
    const session = state.practice.session;
    if (!session) return;
    const tag = target && target.tagName ? target.tagName : '';
    if (event.key === ' ' || event.key === 'Enter') {
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A') return;
      event.preventDefault();
      flipCard();
      return;
    }
    if (event.key === '1' && session.flipped) {
      event.preventDefault();
      gradeCard('again');
    } else if (event.key === '2' && session.flipped) {
      event.preventDefault();
      gradeCard('got');
    }
  });

  window.addEventListener('hashchange', () => {
    if (!state.ready) return;
    renderRoute({ scroll: true });
  });

  window.addEventListener('online', () => {
    updateOnlineChip();
    if (state.dirty) syncNow();
    else if (state.syncStatus === 'offline') {
      state.syncStatus = state.lastSyncAt ? 'synced' : 'local';
      updateSyncPanel();
    }
  });

  window.addEventListener('offline', () => {
    updateOnlineChip();
    if (state.dirty) {
      state.syncStatus = 'offline';
      updateSyncPanel();
    }
  });

  if (typeof darkQuery.addEventListener === 'function') {
    darkQuery.addEventListener('change', () => {
      if (progress.theme === 'system') {
        applyTheme('system');
        updateThemeButton();
      }
    });
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('/sw.js').catch(() => {
    /* the app still works without offline caching */
  });
}

progress = loadProgress();
ensureDialog();
bindEvents();
registerServiceWorker();
boot();
