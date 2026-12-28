const STORAGE_PROGRESS = 'vivaha.progress.v1';
const STORAGE_CACHE = 'vivaha.cache.v1';
const THEME_SETTINGS = ['system', 'light', 'dark'];
const QUIZ_LENGTH = 5;
const ALL_REGIONS = 'All regions';
const ALL_CATEGORIES = 'All categories';

const CATEGORY_META = {
  'Pre-wedding': { icon: 'i-calendar', color: '#b06a12' },
  'Ceremony ritual': { icon: 'i-flame', color: '#a32a52' },
  'Attire & symbols': { icon: 'i-sparkles', color: '#5b3fa8' },
  'Feast & celebration': { icon: 'i-utensils', color: '#b24a2b' },
  'Gifts & blessings': { icon: 'i-gift', color: '#1b7a6b' },
  'Modern & interfaith': { icon: 'i-heart', color: '#2c5fa8' },
};

const DEFAULT_CATEGORY = { icon: 'i-sparkles', color: '#7a5c61' };
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const THEME_LABELS = { system: 'System', light: 'Light', dark: 'Dark' };
const THEME_ICONS = { system: 'i-monitor', light: 'i-sun', dark: 'i-moon' };

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const state = {
  customs: [],
  meta: null,
  bank: [],
  dataReady: false,
  offline: typeof navigator !== 'undefined' && navigator.onLine === false,
  fatal: false,
  refreshing: false,
  progress: loadProgress(),
  explore: { q: '', region: ALL_REGIONS, category: ALL_CATEGORIES },
  quiz: freshQuiz(),
  current: { name: 'learn', id: null, key: 'learn' },
};

const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
let toastTimer = null;

/* --------------------------------------------------------------------------
   Small helpers
   -------------------------------------------------------------------------- */

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function icon(name, extraClass = '') {
  return `<svg class="icon ${extraClass}" aria-hidden="true"><use href="#${name}"></use></svg>`;
}

function categoryMeta(category) {
  return CATEGORY_META[category] ?? DEFAULT_CATEGORY;
}

function categoryStyle(category) {
  return `--cat:${categoryMeta(category).color}`;
}

function categoryBadge(category) {
  const meta = categoryMeta(category);
  return `<span class="cat-badge">${icon(meta.icon)}${escapeHtml(category)}</span>`;
}

function findCustom(id) {
  return state.customs.find((custom) => custom.id === id) ?? null;
}

function regionOptions() {
  if (Array.isArray(state.meta?.regions) && state.meta.regions.length > 0) return state.meta.regions;
  return [...new Set(state.customs.map((custom) => custom.region))];
}

function categoryOptions() {
  if (Array.isArray(state.meta?.categories) && state.meta.categories.length > 0) return state.meta.categories;
  return [...new Set(state.customs.map((custom) => custom.category))];
}

function allRegionsLabel() {
  return state.meta?.allRegions ?? ALL_REGIONS;
}

function allCategoriesLabel() {
  return state.meta?.allCategories ?? ALL_CATEGORIES;
}

function makeId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function formatShortDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

function todayLabel() {
  const now = new Date();
  return `${WEEKDAYS[now.getDay()]}, ${now.getDate()} ${MONTHS_LONG[now.getMonth()]}`;
}

function parseError(percent) {
  return Math.max(0, Math.min(100, Math.round(percent)));
}

/* --------------------------------------------------------------------------
   Progress, persistence and streaks
   -------------------------------------------------------------------------- */

function defaultProgress() {
  return {
    learned: [],
    bookmarked: [],
    quizResults: [],
    streak: 0,
    lastActiveDay: null,
    theme: 'system',
  };
}

function normalizeResult(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!Number.isInteger(raw.score) || !Number.isInteger(raw.total) || raw.total < 1) return null;
  if (raw.score < 0 || raw.score > raw.total) return null;
  const takenAt = typeof raw.takenAt === 'string' && !Number.isNaN(Date.parse(raw.takenAt))
    ? raw.takenAt
    : new Date().toISOString();
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : makeId(),
    takenAt,
    score: raw.score,
    total: raw.total,
    region: typeof raw.region === 'string' && raw.region ? raw.region : ALL_REGIONS,
    percent: parseError((raw.score / raw.total) * 100),
  };
}

function loadProgress() {
  const blank = defaultProgress();
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_PROGRESS) ?? 'null');
    if (!raw || typeof raw !== 'object') return blank;
    const quizResults = Array.isArray(raw.quizResults)
      ? raw.quizResults.map(normalizeResult).filter(Boolean).slice(0, 100)
      : [];
    return {
      learned: Array.isArray(raw.learned)
        ? [...new Set(raw.learned.filter((id) => typeof id === 'string'))]
        : [],
      bookmarked: Array.isArray(raw.bookmarked)
        ? [...new Set(raw.bookmarked.filter((id) => typeof id === 'string'))]
        : [],
      quizResults,
      streak: Number.isInteger(raw.streak) && raw.streak >= 0 ? raw.streak : 0,
      lastActiveDay: typeof raw.lastActiveDay === 'string' ? raw.lastActiveDay : null,
      theme: THEME_SETTINGS.includes(raw.theme) ? raw.theme : 'system',
    };
  } catch {
    return blank;
  }
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_PROGRESS, JSON.stringify(state.progress));
  } catch {
    // Storage can be unavailable in private modes; the session still works in memory.
  }
}

function isLearned(id) {
  return state.progress.learned.includes(id);
}

function isBookmarked(id) {
  return state.progress.bookmarked.includes(id);
}

function dayKey(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function addDays(date, amount) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount, 12, 0, 0, 0);
}

function currentStreak() {
  const progress = state.progress;
  if (!progress.lastActiveDay) return 0;
  const today = new Date();
  const todayKey = dayKey(today);
  const yesterdayKey = dayKey(addDays(today, -1));
  return progress.lastActiveDay === todayKey || progress.lastActiveDay === yesterdayKey
    ? progress.streak
    : 0;
}

function registerActivity() {
  const progress = state.progress;
  const today = new Date();
  const todayKey = dayKey(today);
  if (progress.lastActiveDay === todayKey) return;
  const yesterdayKey = dayKey(addDays(today, -1));
  progress.streak = progress.lastActiveDay === yesterdayKey ? progress.streak + 1 : 1;
  progress.lastActiveDay = todayKey;
}

function bestQuizPercent() {
  let best = 0;
  for (const result of state.progress.quizResults) {
    if (result.percent > best) best = result.percent;
  }
  return best;
}

function recordQuizResult({ score, total, region }) {
  registerActivity();
  const result = {
    id: makeId(),
    takenAt: new Date().toISOString(),
    score,
    total,
    region,
    percent: parseError((score / total) * 100),
  };
  state.progress.quizResults.unshift(result);
  if (state.progress.quizResults.length > 100) state.progress.quizResults.length = 100;
  saveProgress();
  return result;
}

function resetProgress() {
  const theme = state.progress.theme;
  state.progress = { ...defaultProgress(), theme };
  saveProgress();
}

/* --------------------------------------------------------------------------
   Theme
   -------------------------------------------------------------------------- */

function resolvedTheme() {
  const setting = state.progress.theme;
  return setting === 'system' ? (darkModeQuery.matches ? 'dark' : 'light') : setting;
}

function applyTheme() {
  const setting = THEME_SETTINGS.includes(state.progress.theme) ? state.progress.theme : 'system';
  const resolved = resolvedTheme();
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.dataset.themeSetting = setting;

  const themeColor = $('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute('content', resolved === 'dark' ? '#140f12' : '#9b1b4b');

  $$('[data-theme-label]').forEach((label) => {
    label.textContent = THEME_LABELS[setting];
  });

  $$('[data-action="theme"]').forEach((button) => {
    const use = button.querySelector('use');
    if (use) use.setAttribute('href', `#${THEME_ICONS[setting]}`);
    button.setAttribute('aria-label', `Appearance: ${THEME_LABELS[setting]}. Tap to change theme.`);
    button.setAttribute('title', `Appearance: ${THEME_LABELS[setting]}`);
  });

  $$('[data-action="set-theme"]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.theme === setting));
  });
}

function setTheme(setting) {
  if (!THEME_SETTINGS.includes(setting) || state.progress.theme === setting) return;
  state.progress.theme = setting;
  saveProgress();
  applyTheme();
}

function cycleTheme() {
  const index = THEME_SETTINGS.indexOf(state.progress.theme);
  const next = THEME_SETTINGS[(index + 1) % THEME_SETTINGS.length];
  setTheme(next);
  showToast(`Appearance set to ${THEME_LABELS[next]}`, THEME_ICONS[next]);
}

darkModeQuery.addEventListener('change', () => {
  if (state.progress.theme === 'system') applyTheme();
});

/* --------------------------------------------------------------------------
   Data loading and cache
   -------------------------------------------------------------------------- */

function loadCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_CACHE) ?? 'null');
    if (!raw || typeof raw !== 'object') return null;
    if (!Array.isArray(raw.customs) || raw.customs.length === 0) return null;
    if (!Array.isArray(raw.bank)) return null;
    return {
      customs: raw.customs,
      meta: raw.meta && typeof raw.meta === 'object' ? raw.meta : null,
      bank: raw.bank,
    };
  } catch {
    return null;
  }
}

function saveCache() {
  try {
    localStorage.setItem(
      STORAGE_CACHE,
      JSON.stringify({
        customs: state.customs,
        meta: state.meta,
        bank: state.bank,
        cachedAt: new Date().toISOString(),
      }),
    );
  } catch {
    // Cache is best-effort; the network and service worker still cover reloads.
  }
}

async function requestJson(url, { timeout = 6000, ...options } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: { Accept: 'application/json', ...(options.headers ?? {}) },
    });
    if (!response.ok) throw new Error(`Request failed with ${response.status}`);
    if (response.status === 204) return null;
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function refreshData() {
  const [customs, meta, bank] = await Promise.all([
    requestJson('/api/customs'),
    requestJson('/api/meta'),
    requestJson('/api/quiz/bank'),
  ]);
  if (!Array.isArray(customs) || customs.length === 0) {
    throw new Error('The customs library is empty.');
  }
  if (!Array.isArray(bank)) throw new Error('The quiz bank is malformed.');
  state.customs = customs;
  state.meta = meta && typeof meta === 'object' ? meta : null;
  state.bank = bank;
  state.dataReady = true;
  saveCache();
}

async function refreshInBackground() {
  if (state.refreshing) return;
  state.refreshing = true;
  try {
    await refreshData();
    state.offline = navigator.onLine === false;
    renderCurrent({ scrollTop: false });
  } catch {
    state.offline = true;
    if (state.dataReady) renderCurrent({ scrollTop: false });
  } finally {
    state.refreshing = false;
  }
}

async function retryLoad() {
  state.fatal = false;
  renderCurrent({ scrollTop: false });
  try {
    await refreshData();
    state.offline = navigator.onLine === false;
    renderCurrent({ scrollTop: false });
  } catch {
    state.offline = true;
    state.fatal = !state.dataReady;
    renderCurrent({ scrollTop: false });
  }
}

/* --------------------------------------------------------------------------
   Routing
   -------------------------------------------------------------------------- */

function parseLocation() {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return { name: 'learn', id: null, key: 'learn' };
  if (path === '/explore') return { name: 'explore', id: null, key: 'explore' };
  if (path === '/quiz') return { name: 'quiz', id: null, key: 'quiz' };
  if (path === '/progress') return { name: 'progress', id: null, key: 'progress' };
  const match = path.match(/^\/custom\/([^/]+)$/);
  if (match) {
    let id = match[1];
    try {
      id = decodeURIComponent(match[1]);
    } catch {
      // Keep the raw segment when it is not valid percent-encoding.
    }
    return { name: 'detail', id, key: 'explore' };
  }
  return { name: 'notfound', id: null, key: '' };
}

function syncExploreFromUrl() {
  const params = new URLSearchParams(location.search);
  const regions = regionOptions();
  const categories = categoryOptions();
  const region = params.get('region');
  const category = params.get('category');
  state.explore = {
    q: (params.get('q') ?? '').trim(),
    region: region && regions.includes(region) ? region : allRegionsLabel(),
    category: category && categories.includes(category) ? category : allCategoriesLabel(),
  };
}

function exploreHref(filters = state.explore, pathname = '/explore') {
  const params = new URLSearchParams();
  if (filters.q && filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.region && filters.region !== allRegionsLabel()) params.set('region', filters.region);
  if (filters.category && filters.category !== allCategoriesLabel()) params.set('category', filters.category);
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

function updateExploreUrl() {
  if (state.current.name !== 'explore') return;
  const href = exploreHref();
  if (`${location.pathname}${location.search}` !== href) {
    history.replaceState({}, '', href);
  }
}

function navigate(href, { replace = false } = {}) {
  const url = new URL(href, location.origin);
  if (url.origin !== location.origin) {
    location.href = href;
    return;
  }
  const oldPath = location.pathname;
  const oldSearch = location.search;
  if (replace) history.replaceState({}, '', url);
  else history.pushState({}, '', url);

  const next = parseLocation();
  if (state.current.name === 'quiz' && next.name !== 'quiz') {
    state.quiz = freshQuiz(state.quiz.region);
  }
  state.current = next;
  if (next.name === 'explore') syncExploreFromUrl();
  const changed = oldPath !== url.pathname || oldSearch !== url.search;
  renderRoute({ scrollTop: changed });
}

function setRouteFromLocation({ scrollTop = true, resetQuizOnLeave = true } = {}) {
  const next = parseLocation();
  if (resetQuizOnLeave && state.current.name === 'quiz' && next.name !== 'quiz') {
    state.quiz = freshQuiz(state.quiz.region);
  }
  state.current = next;
  if (next.name === 'explore') syncExploreFromUrl();
  renderRoute({ scrollTop });
}

function updateNav(activeKey) {
  $$('[data-nav]').forEach((link) => {
    const active = link.dataset.nav === activeKey;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

const PAGE_TITLES = {
  learn: 'Vivaha — Wedding customs from around the world',
  explore: 'Explore customs · Vivaha',
  quiz: 'Quiz · Vivaha',
  progress: 'Your progress · Vivaha',
  notfound: 'Page not found · Vivaha',
};

function updateDocumentTitle() {
  const current = state.current;
  if (current.name === 'detail') {
    const custom = findCustom(current.id);
    document.title = custom ? `${custom.title} · Vivaha` : 'Custom not found · Vivaha';
    return;
  }
  document.title = PAGE_TITLES[current.name] ?? PAGE_TITLES.learn;
}

function renderCurrent({ scrollTop = false } = {}) {
  renderRoute({ scrollTop });
}

function renderRoute({ scrollTop = false } = {}) {
  const main = $('#main');
  if (!main) return;
  updateDocumentTitle();

  if (state.fatal) {
    updateNav('');
    main.innerHTML = renderFatalScreen();
    return;
  }
  if (!state.dataReady) return;

  const current = state.current;
  let content = '';
  switch (current.name) {
    case 'learn':
      content = renderLearnPage();
      break;
    case 'explore':
      content = renderExplorePage();
      break;
    case 'detail':
      content = renderDetailPage(current.id);
      break;
    case 'quiz':
      content = renderQuizPage();
      break;
    case 'progress':
      content = renderProgressPage();
      break;
    default:
      content = renderNotFoundPage();
  }

  updateNav(current.key);
  main.innerHTML = `${state.offline ? offlineNoteHtml() : ''}<div class="page">${content}</div>`;
  if (scrollTop) window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
}

/* --------------------------------------------------------------------------
   Shared view fragments
   -------------------------------------------------------------------------- */

function offlineNoteHtml() {
  return `
    <div class="offline-note" role="status">
      ${icon('i-wifi-off')}
      <span><strong>You are offline.</strong> Lessons, saved progress and the quiz bank still work.</span>
    </div>`;
}

function renderFatalScreen() {
  return `
    <div class="fatal-screen">
      <span class="boot-rings" aria-hidden="true">${icon('i-wifi-off')}</span>
      <h1>We could not reach the library.</h1>
      <p>Vivaha needs a connection once to download the customs and quiz bank. Check that the server is running, then try again.</p>
      <button class="btn btn-primary btn-lg" type="button" data-action="retry-load">${icon('i-refresh')} Try again</button>
    </div>`;
}

function emptyStateHtml({ iconName = 'i-compass', title, message, action = '' }) {
  return `
    <div class="empty-state">
      <span class="empty-state__icon">${icon(iconName)}</span>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(message)}</p>
      ${action}
    </div>`;
}

function attemptRowHtml(result) {
  const strong = result.percent >= 60;
  return `
    <div class="attempt-row">
      <span class="attempt-score ${strong ? 'is-strong' : ''}">${result.score}/${result.total}</span>
      <div class="attempt-copy">
        <strong>${result.score} of ${result.total} correct</strong>
        <span>${escapeHtml(result.region)} · ${escapeHtml(formatShortDate(result.takenAt))}</span>
      </div>
      <span class="attempt-percent">${result.percent}%</span>
    </div>`;
}

function customCardHtml(custom) {
  const meta = categoryMeta(custom.category);
  const learned = isLearned(custom.id);
  const bookmarked = isBookmarked(custom.id);
  const link = `/custom/${encodeURIComponent(custom.id)}`;
  return `
    <article class="custom-card" style="${categoryStyle(custom.category)}" data-custom-id="${escapeHtml(custom.id)}">
      <div class="card-top">
        <span class="cat-icon">${icon(meta.icon)}</span>
        <button class="bookmark-button" type="button" data-action="bookmark" data-id="${escapeHtml(custom.id)}"
          aria-pressed="${bookmarked}" aria-label="${bookmarked ? 'Remove bookmark from' : 'Bookmark'} ${escapeHtml(custom.title)}"
          title="${bookmarked ? 'Remove bookmark' : 'Bookmark'}">
          ${icon('i-bookmark')}
        </button>
      </div>
      <span class="card-culture">${escapeHtml(custom.culture)}</span>
      <h3 class="card-title"><a class="card-link" href="${link}" data-link>${escapeHtml(custom.title)}</a></h3>
      <p class="card-summary">${escapeHtml(custom.summary)}</p>
      <div class="card-foot">
        <span class="cat-badge">${icon(meta.icon)}${escapeHtml(custom.category)}</span>
        ${learned ? `<span class="card-status">${icon('i-check-circle')}Learned</span>` : ''}
      </div>
    </article>`;
}

function renderNotFoundPage(message = 'The page you were looking for is not part of this atlas.') {
  return `
    <div class="page-head">
      <div class="page-head__copy">
        <span class="eyebrow">Lost in the atlas</span>
        <h1 class="page-title">This page <em>wandered off.</em></h1>
        <p class="lede">${escapeHtml(message)}</p>
      </div>
    </div>
    <div class="empty-state">
      <span class="empty-state__icon">${icon('i-compass')}</span>
      <h3>Let us guide you back</h3>
      <p>Browse the customs library or return to today's lesson.</p>
      <div class="result-actions">
        <a class="btn btn-primary" href="/explore" data-link>${icon('i-compass')} Explore customs</a>
        <a class="btn btn-outline" href="/" data-link>${icon('i-home')} Back to Learn</a>
      </div>
    </div>`;
}

/* --------------------------------------------------------------------------
   Learn
   -------------------------------------------------------------------------- */

function customOfTheDay(date) {
  if (state.customs.length === 0) return null;
  const startOfYear = Date.UTC(date.getFullYear(), 0, 1);
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const dayOfYear = Math.floor((day - startOfYear) / 86400000);
  const index = Math.abs(date.getFullYear() * 366 + dayOfYear) % state.customs.length;
  return state.customs[index];
}

function heroArtHtml() {
  return `
    <div class="hero-art" aria-hidden="true">
      ${icon('i-sparkles', 'hero-spark hero-spark--one')}
      ${icon('i-sparkles', 'hero-spark hero-spark--two')}
      <span class="hero-petal hero-petal--one"></span>
      <span class="hero-petal hero-petal--two"></span>
      <svg class="hero-rings" viewBox="0 0 220 220" role="presentation">
        <defs>
          <linearGradient id="hero-ring-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#ffe0b5"/>
            <stop offset="1" stop-color="#d68a3a"/>
          </linearGradient>
          <linearGradient id="hero-ring-cream" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#fffaf5"/>
            <stop offset="1" stop-color="#ffc9ba"/>
          </linearGradient>
        </defs>
        <circle cx="88" cy="126" r="51" fill="none" stroke="url(#hero-ring-gold)" stroke-width="7"/>
        <circle cx="132" cy="126" r="51" fill="none" stroke="url(#hero-ring-cream)" stroke-width="7"/>
        <path d="M110 30 124 52 110 74 96 52 110 30Z" fill="url(#hero-ring-gold)"/>
        <path d="M110 45 116 52 110 59 104 52 110 45Z" fill="#6d1635" opacity=".65"/>
        <circle cx="63" cy="60" r="3.5" fill="#ffd9b0" opacity=".85"/>
        <circle cx="168" cy="181" r="4" fill="#ffd9b0" opacity=".6"/>
        <circle cx="45" cy="187" r="2.5" fill="#ffffff" opacity=".55"/>
      </svg>
    </div>`;
}

function dailyCardHtml(custom) {
  const meta = categoryMeta(custom.category);
  const bookmarked = isBookmarked(custom.id);
  const link = `/custom/${encodeURIComponent(custom.id)}`;
  return `
    <article class="daily-card" style="${categoryStyle(custom.category)}">
      <div class="daily-art" aria-hidden="true">
        ${icon(meta.icon)}
        <span class="daily-art-label">${escapeHtml(custom.category)}</span>
      </div>
      <div class="daily-body">
        <div class="daily-meta">
          <span>${escapeHtml(custom.culture)}</span>
          <span class="dot"></span>
          <span>${escapeHtml(custom.region)}</span>
        </div>
        <h3 class="daily-title">${escapeHtml(custom.title)}</h3>
        <p class="daily-summary">${escapeHtml(custom.summary)}</p>
        <div class="daily-foot">
          <a class="btn btn-primary" href="${link}" data-link>Read the story ${icon('i-arrow-right')}</a>
          <button class="btn btn-outline" type="button" data-action="bookmark" data-id="${escapeHtml(custom.id)}" aria-pressed="${bookmarked}">
            ${icon('i-bookmark')} ${bookmarked ? 'Saved' : 'Save for later'}
          </button>
        </div>
      </div>
    </article>`;
}

function renderLearnPage() {
  const total = state.customs.length;
  const daily = customOfTheDay(new Date());
  const learnedCount = state.customs.filter((custom) => isLearned(custom.id)).length;
  const savedCount = state.customs.filter((custom) => isBookmarked(custom.id)).length;
  const progressPercent = total > 0 ? parseError((learnedCount / total) * 100) : 0;
  const streak = currentStreak();
  const hasQuizHistory = state.progress.quizResults.length > 0;
  const nextUp = state.customs.filter((custom) => !isLearned(custom.id)).slice(0, 3);
  const categories = categoryOptions();

  const dailySection = daily
    ? `
      <section aria-labelledby="daily-heading">
        <div class="section-head">
          <div>
            <h2 class="section-head__title" id="daily-heading">Custom of the day</h2>
            <p class="section-head__sub">A fresh tradition to sit with today.</p>
          </div>
          <span class="chip chip--gold">${escapeHtml(todayLabel())}</span>
        </div>
        ${dailyCardHtml(daily)}
      </section>`
    : '';

  const continueSection = `
    <section aria-labelledby="continue-heading">
      <div class="section-head">
        <div>
          <h2 class="section-head__title" id="continue-heading">Continue learning</h2>
          <p class="section-head__sub">${nextUp.length > 0 ? 'Pick up with customs you have not marked as learned yet.' : 'You have explored every custom in the atlas.'}</p>
        </div>
        ${nextUp.length > 0 ? `<a class="text-link" href="/explore" data-link>See all ${icon('i-arrow-right')}</a>` : ''}
      </div>
      ${nextUp.length > 0
        ? `<div class="card-grid">${nextUp.map(customCardHtml).join('')}</div>`
        : `<div class="all-done">
            <span class="all-done__icon">${icon('i-trophy')}</span>
            <div>
              <h3>Every custom marked as learned</h3>
              <p>That is ${learnedCount} traditions explored. Revisit your saved customs, or test yourself with a quiz.</p>
            </div>
          </div>`}
    </section>`;

  const categorySection = categories.length > 0
    ? `
      <section aria-labelledby="category-heading">
        <div class="section-head">
          <div>
            <h2 class="section-head__title" id="category-heading">Browse by theme</h2>
            <p class="section-head__sub">Follow a thread — from pre-wedding rituals to modern blends.</p>
          </div>
        </div>
        <div class="category-grid">
          ${categories.map((category) => {
            const meta = categoryMeta(category);
            const count = state.customs.filter((custom) => custom.category === category).length;
            const href = exploreHref({ q: '', region: allRegionsLabel(), category });
            return `
              <a class="category-tile" href="${escapeHtml(href)}" data-link style="${categoryStyle(category)}">
                <span class="cat-icon">${icon(meta.icon)}</span>
                <span class="category-tile__copy">
                  <span class="category-tile__name">${escapeHtml(category)}</span>
                  <span class="category-tile__count">${count} custom${count === 1 ? '' : 's'}</span>
                </span>
                ${icon('i-chevron')}
              </a>`;
          }).join('')}
        </div>
      </section>`
    : '';

  const hint = learnedCount === 0
    ? 'Start with the custom of the day, or browse the full library.'
    : nextUp.length > 0
      ? `Next up: ${nextUp[0].title}`
      : 'You have explored every custom. Revisit your favourites any time.';

  return `
    <section class="hero" aria-labelledby="hero-heading">
      <div class="hero-copy">
        <span class="hero-eyebrow">${icon('i-sparkles')} A living atlas of love</span>
        <h1 id="hero-heading">Wedding customs, <em>explained with care.</em></h1>
        <p class="hero-lede">From haldi mornings to midnight door games — discover the rituals, symbols and small acts of respect behind weddings around the world.</p>
        <div class="hero-actions">
          <a class="btn btn-light btn-lg" href="/explore" data-link>Explore the library ${icon('i-arrow-right')}</a>
          <a class="btn btn-ghost-light btn-lg" href="/quiz" data-link>${icon('i-play')} Take a quiz</a>
        </div>
        <div class="hero-meta">
          <span><strong>${total}</strong> customs</span>
          <span><strong>${regionOptions().length}</strong> regions</span>
          <span><strong>${state.bank.length}</strong> quiz questions</span>
        </div>
      </div>
      ${heroArtHtml()}
    </section>

    <section class="journey-card" aria-label="Your learning journey">
      <div class="journey-main">
        <div class="journey-kicker">
          <span>Your journey</span>
          <span class="journey-count">${learnedCount} of ${total} learned · ${progressPercent}%</span>
        </div>
        <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progressPercent}" aria-label="Customs learned">
          <div class="progress-fill" style="width:${progressPercent}%"></div>
        </div>
        <p class="journey-hint">${escapeHtml(hint)}</p>
      </div>
      <div class="journey-stats">
        <div class="journey-stat">
          <strong>${icon('i-flame')}${streak}</strong>
          <span>day streak</span>
        </div>
        <div class="journey-stat">
          <strong>${savedCount}</strong>
          <span>saved</span>
        </div>
        <div class="journey-stat">
          <strong>${hasQuizHistory ? `${bestQuizPercent()}%` : '—'}</strong>
          <span>best quiz</span>
        </div>
      </div>
      <a class="btn btn-soft" href="/explore" data-link>Browse all ${icon('i-arrow-right')}</a>
    </section>

    ${dailySection}
    ${continueSection}
    ${categorySection}

    <p class="page-footnote">Vivaha is an introduction to living traditions. Customs vary between families, regions and faiths, and many couples blend or adapt them. Learn the meaning, then ask how it is celebrated at home.</p>`;
}

/* --------------------------------------------------------------------------
   Explore
   -------------------------------------------------------------------------- */

function filteredCustoms() {
  const query = state.explore.q.trim().toLowerCase();
  const region = state.explore.region;
  const category = state.explore.category;
  return state.customs.filter((custom) => {
    if (region !== allRegionsLabel() && custom.region !== region) return false;
    if (category !== allCategoriesLabel() && custom.category !== category) return false;
    if (!query) return true;
    const haystack = [
      custom.title,
      custom.culture,
      custom.region,
      custom.category,
      custom.summary,
      custom.meaning,
      ...(Array.isArray(custom.howItIsPracticed) ? custom.howItIsPracticed : []),
      ...(Array.isArray(custom.etiquette) ? custom.etiquette : []),
    ].join(' ').toLowerCase();
    return haystack.includes(query);
  });
}

function hasExploreFilters() {
  return Boolean(state.explore.q.trim()) ||
    state.explore.region !== allRegionsLabel() ||
    state.explore.category !== allCategoriesLabel();
}

function exploreResultsHtml(results) {
  if (results.length === 0) {
    return emptyStateHtml({
      iconName: 'i-search',
      title: 'No customs match those filters',
      message: `Try a broader search, a different region, or clear the filters to see all ${state.customs.length} customs.`,
      action: `<button class="btn btn-primary" type="button" data-action="explore-clear">${icon('i-refresh')} Clear all filters</button>`,
    });
  }
  return `<div class="card-grid card-grid--wide">${results.map(customCardHtml).join('')}</div>`;
}

function exploreCountHtml(count) {
  return `Showing <strong>${count}</strong> of ${state.customs.length} custom${state.customs.length === 1 ? '' : 's'}`;
}

function renderExplorePage() {
  const regions = [allRegionsLabel(), ...regionOptions()];
  const categories = [allCategoriesLabel(), ...categoryOptions()];
  const results = filteredCustoms();
  const filtersActive = hasExploreFilters();

  return `
    <div class="page-head">
      <div class="page-head__copy">
        <span class="eyebrow">The library</span>
        <h1 class="page-title">Explore the <em>customs.</em></h1>
        <p class="lede">Search ${state.customs.length} traditions across ${regionOptions().length} regions, or narrow the atlas by place and theme.</p>
      </div>
    </div>

    <section class="explore-panel" aria-label="Search and filters">
      <div class="search-field">
        ${icon('i-search')}
        <label class="sr-only" for="explore-search">Search customs, cultures or regions</label>
        <input class="search-input" id="explore-search" type="search" inputmode="search" autocomplete="off"
          placeholder="Search customs, cultures or regions…" value="${escapeHtml(state.explore.q)}">
        <button class="search-clear" type="button" data-action="explore-clear-search" aria-label="Clear search" ${state.explore.q ? '' : 'hidden'}>
          ${icon('i-x')}
        </button>
      </div>

      <div class="filter-group">
        <div class="filter-label">${icon('i-globe')} Region</div>
        <div class="chip-row" role="group" aria-label="Filter by region">
          ${regions.map((region) => {
            const active = state.explore.region === region;
            return `<button class="chip ${active ? 'is-active' : ''}" type="button" data-action="explore-region" data-value="${escapeHtml(region)}" aria-pressed="${active}">${escapeHtml(region)}</button>`;
          }).join('')}
        </div>
      </div>

      <div class="filter-group">
        <div class="filter-label">${icon('i-sparkles')} Theme</div>
        <div class="chip-row" role="group" aria-label="Filter by theme">
          ${categories.map((category) => {
            const active = state.explore.category === category;
            return `<button class="chip ${active ? 'is-active' : ''}" type="button" data-action="explore-category" data-value="${escapeHtml(category)}" aria-pressed="${active}">${escapeHtml(category)}</button>`;
          }).join('')}
        </div>
      </div>
    </section>

    <div class="explore-summary">
      <p class="explore-count" id="explore-count">${exploreCountHtml(results.length)}</p>
      <button class="link-button" type="button" data-action="explore-clear" id="explore-clear" ${filtersActive ? '' : 'hidden'}>Clear all filters</button>
    </div>

    <div id="explore-results">${exploreResultsHtml(results)}</div>`;
}

function paintExploreControls() {
  if (state.current.name !== 'explore') return;
  $$('[data-action="explore-region"]').forEach((button) => {
    const active = button.dataset.value === state.explore.region;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  $$('[data-action="explore-category"]').forEach((button) => {
    const active = button.dataset.value === state.explore.category;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const clearSearch = $('[data-action="explore-clear-search"]');
  if (clearSearch) clearSearch.hidden = !state.explore.q;
  const clearAll = $('#explore-clear');
  if (clearAll) clearAll.hidden = !hasExploreFilters();
}

function paintExploreResults() {
  if (state.current.name !== 'explore') return;
  const results = filteredCustoms();
  const resultsHost = $('#explore-results');
  if (resultsHost) resultsHost.innerHTML = exploreResultsHtml(results);
  const count = $('#explore-count');
  if (count) count.innerHTML = exploreCountHtml(results.length);
}

function applyExploreFilters({ syncInput = true, updateUrl = true } = {}) {
  if (state.current.name !== 'explore') return;
  if (syncInput) {
    const input = $('#explore-search');
    if (input && input.value !== state.explore.q) input.value = state.explore.q;
  }
  paintExploreControls();
  paintExploreResults();
  if (updateUrl) updateExploreUrl();
}

function clearExploreSearch() {
  state.explore.q = '';
  const input = $('#explore-search');
  if (input) {
    input.value = '';
    input.focus();
  }
  applyExploreFilters({ syncInput: false });
}

function clearExploreFilters() {
  state.explore = { q: '', region: allRegionsLabel(), category: allCategoriesLabel() };
  applyExploreFilters();
}

/* --------------------------------------------------------------------------
   Custom detail
   -------------------------------------------------------------------------- */

function renderDetailPage(customId) {
  const custom = findCustom(customId);
  if (!custom) {
    return `
      <div class="page-head">
        <div class="page-head__copy">
          <span class="eyebrow">Custom not found</span>
          <h1 class="page-title">We could not find <em>that custom.</em></h1>
          <p class="lede">It may have moved, or the link may be incomplete. Every tradition in the atlas is waiting in Explore.</p>
        </div>
      </div>
      ${emptyStateHtml({
        iconName: 'i-compass',
        title: 'Try the library instead',
        message: 'Search by culture, region or theme to find the custom you had in mind.',
        action: `<a class="btn btn-primary" href="/explore" data-link>${icon('i-compass')} Explore customs</a>`,
      })}`;
  }

  const meta = categoryMeta(custom.category);
  const learned = isLearned(custom.id);
  const bookmarked = isBookmarked(custom.id);
  const related = (Array.isArray(custom.relatedIds) ? custom.relatedIds : [])
    .map((id) => findCustom(id))
    .filter(Boolean);
  const practices = Array.isArray(custom.howItIsPracticed) ? custom.howItIsPracticed : [];
  const etiquette = Array.isArray(custom.etiquette) ? custom.etiquette : [];

  return `
    <a class="back-link" href="/explore" data-link>${icon('i-arrow-left')} Back to explore</a>
    <article style="${categoryStyle(custom.category)}">
      <header class="detail-hero">
        <div class="detail-hero__main">
          <div class="detail-hero__badges">
            ${categoryBadge(custom.category)}
            ${learned ? `<span class="offline-ready">${icon('i-check-circle')} Learned</span>` : ''}
          </div>
          <span class="cat-icon">${icon(meta.icon)}</span>
          <h1 class="detail-title">${escapeHtml(custom.title)}</h1>
          <p class="detail-meta">${icon('i-globe')} ${escapeHtml(custom.culture)} <span aria-hidden="true">·</span> ${escapeHtml(custom.region)}</p>
          <p class="detail-summary">${escapeHtml(custom.summary)}</p>
        </div>
        <div class="detail-hero__actions">
          <button class="btn ${learned ? 'btn-soft' : 'btn-primary'}" type="button" data-action="toggle-learned" data-id="${escapeHtml(custom.id)}" aria-pressed="${learned}">
            ${icon(learned ? 'i-check-circle' : 'i-check')} ${learned ? 'Learned' : 'Mark as learned'}
          </button>
          <button class="bookmark-button" type="button" data-action="bookmark" data-id="${escapeHtml(custom.id)}" aria-pressed="${bookmarked}">
            ${icon('i-bookmark')} <span>${bookmarked ? 'Saved' : 'Save'}</span>
          </button>
        </div>
      </header>

      <div class="detail-layout">
        <div class="story-stack">
          <section class="story-card" aria-labelledby="meaning-heading">
            <div class="story-card__head">
              <span class="story-card__icon">${icon('i-book')}</span>
              <h2 id="meaning-heading">What it means</h2>
            </div>
            <p class="story-card__body">${escapeHtml(custom.meaning)}</p>
          </section>

          <section class="story-card" aria-labelledby="practice-heading">
            <div class="story-card__head">
              <span class="story-card__icon">${icon('i-sparkles')}</span>
              <h2 id="practice-heading">How it is practiced</h2>
            </div>
            <ol class="step-list">
              ${practices.map((step, index) => `
                <li>
                  <span class="step-num" aria-hidden="true">${index + 1}</span>
                  <span>${escapeHtml(step)}</span>
                </li>`).join('')}
            </ol>
          </section>

          <section class="story-card" aria-labelledby="etiquette-heading">
            <div class="story-card__head">
              <span class="story-card__icon">${icon('i-shield')}</span>
              <h2 id="etiquette-heading">Etiquette &amp; respect</h2>
            </div>
            <ul class="check-list">
              ${etiquette.map((tip) => `<li>${icon('i-check-circle')}<span>${escapeHtml(tip)}</span></li>`).join('')}
            </ul>
          </section>
        </div>

        <aside class="detail-aside" aria-label="Custom details">
          <section class="aside-card">
            <h2>At a glance</h2>
            <ul class="fact-list">
              <li>${icon('i-globe')}<div><strong>Culture</strong>${escapeHtml(custom.culture)}</div></li>
              <li>${icon('i-compass')}<div><strong>Region</strong>${escapeHtml(custom.region)}</div></li>
              <li>${icon(meta.icon)}<div><strong>Theme</strong>${escapeHtml(custom.category)}</div></li>
              <li>${icon(learned ? 'i-check-circle' : 'i-book')}<div><strong>Your progress</strong>${learned ? 'Marked as learned' : 'Not marked as learned yet'}</div></li>
            </ul>
          </section>

          ${related.length > 0 ? `
            <section class="aside-card" aria-labelledby="related-heading">
              <h2 id="related-heading">Related customs</h2>
              <div class="related-list">
                ${related.map((item) => {
                  const itemMeta = categoryMeta(item.category);
                  return `
                    <a class="related-link" href="/custom/${encodeURIComponent(item.id)}" data-link style="${categoryStyle(item.category)}">
                      <span class="cat-icon">${icon(itemMeta.icon)}</span>
                      <span class="related-link__copy">
                        <span class="related-link__title">${escapeHtml(item.title)}</span>
                        <span class="related-link__meta">${escapeHtml(item.region)}</span>
                      </span>
                      ${icon('i-chevron')}
                    </a>`;
                }).join('')}
              </div>
            </section>` : ''}

          <p class="disclaimer"><strong>A note on respect:</strong> traditions vary between families and communities. This guide is an introduction, not a rulebook — when in doubt, ask your host.</p>
        </aside>
      </div>
    </article>`;
}

/* --------------------------------------------------------------------------
   Quiz
   -------------------------------------------------------------------------- */

function freshQuiz(region = null) {
  return {
    phase: 'setup',
    region: region ?? ALL_REGIONS,
    questions: [],
    answers: {},
    current: 0,
    score: 0,
    busy: false,
  };
}

function quizAvailableCount(region) {
  if (region === allRegionsLabel()) return state.bank.length;
  return state.bank.filter((question) => findCustom(question.customId)?.region === region).length;
}

function localQuizQuestions(region) {
  let pool = state.bank.filter((question) => question && Array.isArray(question.options));
  if (region !== allRegionsLabel()) {
    pool = pool.filter((question) => findCustom(question.customId)?.region === region);
  } else {
    pool = pool.slice();
  }
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, QUIZ_LENGTH);
}

function syncResultToServer(result) {
  requestJson('/api/progress/quiz-results', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ score: result.score, total: result.total, region: result.region }),
    timeout: 5000,
  }).catch(() => {
    // The result is already saved locally; server sync is best-effort.
  });
}

function renderQuizPage() {
  if (state.quiz.phase === 'playing' && state.quiz.questions.length > 0) return renderQuizPlaying();
  if (state.quiz.phase === 'results') return renderQuizResults();
  return renderQuizSetup();
}

function renderQuizSetup() {
  const quiz = state.quiz;
  const regions = [allRegionsLabel(), ...regionOptions()];
  const available = quizAvailableCount(quiz.region);
  const results = state.progress.quizResults;
  const best = results.length > 0 ? bestQuizPercent() : null;
  const startCount = Math.min(QUIZ_LENGTH, available);
  const regionLabel = quiz.region === allRegionsLabel() ? 'all regions' : quiz.region;

  return `
    <div class="page-head">
      <div class="page-head__copy">
        <span class="eyebrow">Test yourself</span>
        <h1 class="page-title">How well do you know <em>wedding traditions?</em></h1>
        <p class="lede">Five quick questions, an explanation after every answer, and a fresh set each time you play.</p>
      </div>
    </div>

    <div class="quiz-setup-grid">
      <section class="quiz-panel" aria-labelledby="quiz-step-heading">
        <div class="quiz-panel__step"><span class="num" aria-hidden="true">1</span> Choose your ground</div>
        <h2 id="quiz-step-heading">Pick a region to focus on</h2>
        <p class="quiz-panel__hint">Choose one part of the world, or mix the whole atlas together. You can change this before every round.</p>

        <div class="quiz-region-grid" role="group" aria-label="Quiz region">
          ${regions.map((region) => {
            const count = quizAvailableCount(region);
            const active = quiz.region === region;
            return `
              <button class="region-choice" type="button" data-action="quiz-select-region" data-region="${escapeHtml(region)}" aria-pressed="${active}">
                ${escapeHtml(region)} <small>${count}</small>
              </button>`;
          }).join('')}
        </div>

        <div class="quiz-start-row">
          <button class="btn btn-primary btn-lg" type="button" data-action="quiz-start" ${available === 0 || quiz.busy ? 'disabled' : ''}>
            ${icon('i-play')} ${quiz.busy ? 'Shuffling questions…' : `Start ${startCount}-question quiz`}
          </button>
          <p class="quiz-start-row__note">
            ${available === 0
              ? 'No questions are available for this region yet. Try another region.'
              : `${available} question${available === 1 ? '' : 's'} in the bank for ${escapeHtml(regionLabel)}.`}
          </p>
        </div>
      </section>

      <aside class="quiz-side" aria-label="Quiz record">
        <div class="quiz-side-card quiz-side-card--dark">
          <span class="eyebrow">Your quiz record</span>
          <h2>Small steps, remembered.</h2>
          <p>Every finished round counts toward your daily streak and is saved on this device.</p>
          <div class="quiz-side-card__stats">
            <div><strong>${best === null ? '—' : `${best}%`}</strong><span>Best score</span></div>
            <div><strong>${results.length}</strong><span>Attempts</span></div>
            <div><strong>${currentStreak()}</strong><span>Day streak</span></div>
          </div>
        </div>
        <div class="quiz-side-card">
          <h3>Recent attempts</h3>
          ${results.length > 0
            ? `<div class="attempt-list">${results.slice(0, 3).map(attemptRowHtml).join('')}</div>`
            : '<p class="quiz-panel__hint">No rounds yet. Your first score will appear here.</p>'}
        </div>
      </aside>
    </div>`;
}

function optionState(question, index, selected) {
  if (selected === null) return 'idle';
  if (index === question.correctIndex) return 'correct';
  if (index === selected) return 'wrong';
  return 'dimmed';
}

function renderQuizPlaying() {
  const quiz = state.quiz;
  const question = quiz.questions[quiz.current];
  const selected = quiz.answers[quiz.current] ?? null;
  const answered = selected !== null;
  const correct = answered && question.correctIndex === selected;
  const source = findCustom(question.customId);
  const questionMeta = source ? categoryMeta(source.category) : DEFAULT_CATEGORY;
  const total = quiz.questions.length;
  const progress = Math.round(((quiz.current + (answered ? 1 : 0)) / total) * 100);
  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
  const regionLabel = quiz.region === allRegionsLabel() ? 'All regions' : quiz.region;

  const options = question.options.map((option, index) => {
    const optionVisual = optionState(question, index, selected);
    const classes = optionVisual === 'idle' ? '' : `is-${optionVisual}`;
    const trailing = optionVisual === 'correct'
      ? icon('i-check-circle', 'option-icon')
      : optionVisual === 'wrong'
        ? icon('i-x-circle', 'option-icon')
        : `<span class="option-icon" aria-hidden="true"></span>`;
    return `
      <button class="option-btn ${classes}" type="button" data-action="quiz-option" data-index="${index}" ${answered ? 'disabled' : ''}>
        <span class="option-letter" aria-hidden="true">${letters[index] ?? index + 1}</span>
        <span class="option-text">${escapeHtml(option)}</span>
        ${trailing}
      </button>`;
  }).join('');

  const nextLabel = quiz.current + 1 < total ? 'Next question' : 'See my results';

  return `
    <div class="quiz-stage" style="${categoryStyle(source?.category ?? '')}">
      <div class="quiz-topline">
        <button class="back-link" type="button" data-action="quiz-exit">${icon('i-arrow-left')} Exit quiz</button>
        <span class="quiz-topline__region">${icon('i-globe')} ${escapeHtml(regionLabel)}</span>
      </div>

      <div class="quiz-progress-row">
        <span>Question <strong>${quiz.current + 1}</strong> of ${total}</span>
        <span class="quiz-progress-row__score">${icon('i-trophy')} Score: <strong>${quiz.score}</strong></span>
      </div>
      <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}" aria-label="Quiz progress">
        <div class="progress-fill" style="width:${progress}%"></div>
      </div>

      <section class="question-card" aria-labelledby="question-prompt">
        <div class="question-card__head">
          <span class="question-number">Question ${quiz.current + 1}</span>
          ${source ? categoryBadge(source.category) : ''}
        </div>
        <h1 class="question-prompt" id="question-prompt">${escapeHtml(question.prompt)}</h1>

        <div class="option-list" role="group" aria-label="Answer choices">
          ${options}
        </div>

        ${answered ? `
          <div class="feedback ${correct ? 'is-correct' : 'is-wrong'}" id="quiz-feedback" role="status">
            <div class="feedback__head">
              ${icon(correct ? 'i-check-circle' : 'i-x-circle')}
              <span>${correct ? 'Correct!' : `Not quite — the answer is: ${escapeHtml(question.options[question.correctIndex])}`}</span>
            </div>
            <p>${escapeHtml(question.explanation)}</p>
            ${source ? `<a class="feedback__source" href="/custom/${encodeURIComponent(source.id)}" data-link>From: ${escapeHtml(source.title)} ${icon('i-arrow-right', 'icon-sm')}</a>` : ''}
          </div>
          <div class="quiz-actions">
            <button class="btn btn-primary btn-lg" type="button" data-action="quiz-next" id="quiz-next">
              ${nextLabel} ${icon(quiz.current + 1 < total ? 'i-arrow-right' : 'i-trophy')}
            </button>
          </div>` : ''}
      </section>
    </div>`;
}

function reviewItemHtml(question, chosenIndex, index) {
  const chosen = Number.isInteger(chosenIndex) ? chosenIndex : null;
  const correct = chosen !== null && question.correctIndex === chosen;
  const source = findCustom(question.customId);
  const yourAnswer = chosen === null ? 'Not answered' : question.options[chosen] ?? 'Not answered';
  return `
    <details class="review-item" ${correct ? '' : 'open'}>
      <summary>
        <span class="review-status ${correct ? 'review-status--ok' : 'review-status--bad'}">${icon(correct ? 'i-check-circle' : 'i-x-circle')}</span>
        <span class="review-item__copy">
          <span class="review-item__prompt">Q${index + 1}. ${escapeHtml(question.prompt)}</span>
          <span class="review-item__sub">${correct ? 'Correct' : `Your answer: ${escapeHtml(yourAnswer)}`}</span>
        </span>
        ${icon('i-chevron', 'review-chevron')}
      </summary>
      <div class="review-item__body">
        <div class="review-answer ${correct ? 'review-answer--right' : 'review-answer--wrong'}">
          <span>Your answer: <strong>${escapeHtml(yourAnswer)}</strong></span>
        </div>
        ${correct ? '' : `<div class="review-answer review-answer--right"><span>Correct answer: <strong>${escapeHtml(question.options[question.correctIndex])}</strong></span></div>`}
        <p>${escapeHtml(question.explanation)}</p>
        ${source ? `<p style="margin-top:8px"><a class="text-link" href="/custom/${encodeURIComponent(source.id)}" data-link>Read ${escapeHtml(source.title)} ${icon('i-arrow-right')}</a></p>` : ''}
      </div>
    </details>`;
}

function renderQuizResults() {
  const quiz = state.quiz;
  const total = quiz.questions.length;
  const score = quiz.score;
  const percent = total > 0 ? parseError((score / total) * 100) : 0;
  const regionLabel = quiz.region === allRegionsLabel() ? 'All regions' : quiz.region;

  let headline;
  let message;
  if (percent === 100) {
    headline = 'Tradition expert!';
    message = 'A perfect round. You know these customs inside out — see if you can keep the streak going.';
  } else if (percent >= 60) {
    headline = 'Well done!';
    message = 'You have a strong grasp of these customs. Open the questions you missed below to make the details stick.';
  } else {
    headline = 'A good place to begin.';
    message = 'Every tradition you learn makes the next one easier. Read the explanations below, then try a fresh set of questions.';
  }

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - percent / 100);

  return `
    <div class="quiz-stage">
      <section class="result-hero" aria-labelledby="result-heading">
        <div class="score-ring" role="img" aria-label="${percent} percent correct">
          <svg viewBox="0 0 142 142" aria-hidden="true">
            <circle class="score-ring__track" cx="71" cy="71" r="${radius}"></circle>
            <circle class="score-ring__value" cx="71" cy="71" r="${radius}" stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"></circle>
          </svg>
          <div class="score-ring__label"><strong>${percent}%</strong><span>score</span></div>
        </div>
        <div class="result-copy">
          <span class="eyebrow">${escapeHtml(regionLabel)}</span>
          <h1 id="result-heading">${headline}</h1>
          <p>${message}</p>
          <div class="result-chips">
            <span class="result-chip">${icon('i-check-circle')} ${score} of ${total} correct</span>
            <span class="result-chip">${icon('i-flame')} ${currentStreak()}-day streak</span>
            <span class="result-chip">${icon('i-star')} Best: ${bestQuizPercent()}%</span>
          </div>
          <div class="result-actions">
            <button class="btn btn-light" type="button" data-action="quiz-retry">${icon('i-refresh')} Try again</button>
            <button class="btn btn-ghost-light" type="button" data-action="quiz-change-region">${icon('i-compass')} Change region</button>
          </div>
        </div>
      </section>

      <div class="section-head">
        <div>
          <h2 class="section-head__title">Review your answers</h2>
          <p class="section-head__sub">Questions you missed are opened for you.</p>
        </div>
      </div>
      <div class="review-list">
        ${quiz.questions.map((question, index) => reviewItemHtml(question, quiz.answers[index], index)).join('')}
      </div>
    </div>`;
}

async function startQuiz() {
  const region = state.quiz.region;
  state.quiz = { ...freshQuiz(region), busy: true };
  renderCurrent({ scrollTop: false });

  let questions = [];
  try {
    const fetched = await requestJson(
      `/api/quiz/questions?region=${encodeURIComponent(region)}&count=${QUIZ_LENGTH}`,
      { timeout: 3500 },
    );
    if (Array.isArray(fetched) && fetched.length > 0) questions = fetched;
  } catch {
    // Fall back to the cached bank below.
  }
  if (questions.length === 0) questions = localQuizQuestions(region);

  if (questions.length === 0) {
    state.quiz = freshQuiz(region);
    renderCurrent({ scrollTop: false });
    showToast('No quiz questions are available yet. Connect once to download the bank.', 'i-wifi-off');
    return;
  }

  state.quiz = {
    phase: 'playing',
    region,
    questions,
    answers: {},
    current: 0,
    score: 0,
    busy: false,
  };
  renderRoute({ scrollTop: true });
}

function selectQuizOption(index) {
  const quiz = state.quiz;
  if (quiz.phase !== 'playing') return;
  if (quiz.answers[quiz.current] !== undefined) return;
  const question = quiz.questions[quiz.current];
  if (!Number.isInteger(index) || index < 0 || index >= question.options.length) return;
  quiz.answers[quiz.current] = index;
  if (index === question.correctIndex) quiz.score += 1;
  renderCurrent({ scrollTop: false });
  requestAnimationFrame(() => {
    $('#quiz-feedback')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}

function advanceQuiz() {
  const quiz = state.quiz;
  if (quiz.phase !== 'playing') return;
  if (quiz.answers[quiz.current] === undefined) return;
  if (quiz.current + 1 < quiz.questions.length) {
    quiz.current += 1;
    renderRoute({ scrollTop: true });
    return;
  }
  finishQuiz();
}

function finishQuiz() {
  const quiz = state.quiz;
  if (quiz.phase !== 'playing') return;
  const total = quiz.questions.length;
  const score = quiz.score;
  const region = quiz.region;
  quiz.phase = 'results';
  const result = recordQuizResult({ score, total, region });
  syncResultToServer(result);
  renderRoute({ scrollTop: true });
}

/* --------------------------------------------------------------------------
   Progress
   -------------------------------------------------------------------------- */

function renderProgressPage() {
  const total = state.customs.length;
  const learnedCount = state.customs.filter((custom) => isLearned(custom.id)).length;
  const saved = state.customs.filter((custom) => isBookmarked(custom.id));
  const results = state.progress.quizResults;
  const progressPercent = total > 0 ? parseError((learnedCount / total) * 100) : 0;
  const hasResults = results.length > 0;
  const theme = state.progress.theme;

  const statCards = [
    { iconName: 'i-book', label: 'Customs learned', value: `${learnedCount}/${total}`, tone: '' },
    { iconName: 'i-bookmark', label: 'Saved for later', value: `${saved.length}`, tone: 'stat-card--gold' },
    { iconName: 'i-flame', label: 'Day streak', value: `${currentStreak()}`, tone: 'stat-card--gold' },
    { iconName: 'i-trophy', label: 'Best quiz score', value: hasResults ? `${bestQuizPercent()}%` : '—', tone: 'stat-card--green' },
  ];

  return `
    <div class="page-head">
      <div class="page-head__copy">
        <span class="eyebrow">Your progress</span>
        <h1 class="page-title">Look how far <em>you have wandered.</em></h1>
        <p class="lede">Everything here is stored on this device, so your streak and saved customs are waiting even when you are offline.</p>
      </div>
      <span class="offline-ready">${icon('i-shield')} Offline-first</span>
    </div>

    <section class="stat-grid" aria-label="Learning statistics">
      ${statCards.map((stat) => `
        <div class="stat-card ${stat.tone}">
          <span class="stat-card__icon">${icon(stat.iconName)}</span>
          <div>
            <div class="stat-card__value">${stat.value}</div>
            <div class="stat-card__label">${stat.label}</div>
          </div>
        </div>`).join('')}
    </section>

    <section class="library-progress" aria-label="Library progress">
      <div class="library-progress__copy">
        <strong>${learnedCount} of ${total} customs marked as learned</strong>
        <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progressPercent}" aria-label="Library progress">
          <div class="progress-fill" style="width:${progressPercent}%"></div>
        </div>
        <p>${progressPercent}% of the library explored. ${learnedCount === total ? 'You have visited every tradition.' : 'There is always one more story to discover.'}</p>
      </div>
      <a class="btn btn-soft" href="/explore" data-link>Find something new ${icon('i-arrow-right')}</a>
    </section>

    <section aria-labelledby="saved-heading">
      <div class="section-head">
        <div>
          <h2 class="section-head__title" id="saved-heading">Saved customs</h2>
          <p class="section-head__sub">${saved.length > 0 ? `${saved.length} bookmark${saved.length === 1 ? '' : 's'} for quick revisiting.` : 'Your bookmarked traditions will live here.'}</p>
        </div>
        ${saved.length > 0 ? `<a class="text-link" href="/explore" data-link>Find more ${icon('i-arrow-right')}</a>` : ''}
      </div>
      ${saved.length > 0
        ? `<div class="card-grid">${saved.map(customCardHtml).join('')}</div>`
        : emptyStateHtml({
            iconName: 'i-bookmark',
            title: 'No saved customs yet',
            message: 'Tap the bookmark on any custom to keep it here for later. It works offline, too.',
            action: `<a class="btn btn-primary" href="/explore" data-link>${icon('i-compass')} Explore customs</a>`,
          })}
    </section>

    <section aria-labelledby="history-heading">
      <div class="section-head">
        <div>
          <h2 class="section-head__title" id="history-heading">Quiz history</h2>
          <p class="section-head__sub">${hasResults ? 'Your latest rounds, newest first.' : 'Your quiz results will appear here.'}</p>
        </div>
        ${hasResults ? `<a class="text-link" href="/quiz" data-link>Take another quiz ${icon('i-arrow-right')}</a>` : ''}
      </div>
      ${hasResults
        ? `<div class="attempt-list">${results.map(attemptRowHtml).join('')}</div>`
        : emptyStateHtml({
            iconName: 'i-quiz',
            title: 'No quizzes taken yet',
            message: 'Try a five-question round and see which traditions have already found a place in your memory.',
            action: `<a class="btn btn-primary" href="/quiz" data-link>${icon('i-play')} Start a quiz</a>`,
          })}
    </section>

    <div class="settings-grid">
      <section class="settings-card" aria-labelledby="appearance-heading">
        <h2 id="appearance-heading">${icon('i-sun')} Appearance</h2>
        <p>Follow your device, or choose the light or dark look for Vivaha.</p>
        <div class="segmented" role="group" aria-label="Appearance">
          ${THEME_SETTINGS.map((setting) => `
            <button class="segmented__option" type="button" data-action="set-theme" data-theme="${setting}" aria-pressed="${theme === setting}">
              ${icon(THEME_ICONS[setting])} ${THEME_LABELS[setting]}
            </button>`).join('')}
        </div>
      </section>

      <section class="settings-card" aria-labelledby="reset-heading">
        <h2 id="reset-heading">${icon('i-trash')} Start fresh</h2>
        <p>Clear learned customs, bookmarks, quiz history and streak on this device. Your appearance choice stays.</p>
        <button class="btn danger-button" type="button" data-action="reset-open">${icon('i-trash')} Reset learning progress</button>
      </section>
    </div>`;
}

function openResetDialog() {
  const dialog = $('#confirm-dialog');
  if (dialog && !dialog.open) dialog.showModal();
}

function closeResetDialog() {
  const dialog = $('#confirm-dialog');
  if (dialog?.open) dialog.close();
}

function confirmReset() {
  closeResetDialog();
  resetProgress();
  applyTheme();
  renderRoute({ scrollTop: false });
  showToast('Learning progress reset. A fresh page.', 'i-refresh');
}

/* --------------------------------------------------------------------------
   Toasts
   -------------------------------------------------------------------------- */

function showToast(message, iconName = 'i-check-circle') {
  const host = $('#toast-region');
  if (!host) return;
  host.innerHTML = `<div class="toast">${icon(iconName)}<span>${escapeHtml(message)}</span></div>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    const toast = host.querySelector('.toast');
    if (!toast) return;
    toast.classList.add('is-leaving');
    setTimeout(() => {
      if (toast.parentNode === host) host.innerHTML = '';
    }, 220);
  }, 2600);
}

/* --------------------------------------------------------------------------
   Actions
   -------------------------------------------------------------------------- */

function toggleBookmark(customId) {
  const custom = findCustom(customId);
  if (!custom) return;
  const bookmarks = state.progress.bookmarked;
  const index = bookmarks.indexOf(customId);
  let nowSaved;
  if (index >= 0) {
    bookmarks.splice(index, 1);
    nowSaved = false;
  } else {
    bookmarks.push(customId);
    nowSaved = true;
  }
  saveProgress();
  renderCurrent({ scrollTop: false });
  showToast(nowSaved ? `Saved “${custom.title}” for later` : `Removed “${custom.title}” from saved`, 'i-bookmark');
}

function toggleLearned(customId) {
  const custom = findCustom(customId);
  if (!custom) return;
  const learned = state.progress.learned;
  const index = learned.indexOf(customId);
  const nowLearned = index < 0;
  if (nowLearned) {
    learned.push(customId);
    registerActivity();
  } else {
    learned.splice(index, 1);
  }
  saveProgress();
  renderCurrent({ scrollTop: false });
  showToast(
    nowLearned
      ? `Marked “${custom.title}” as learned`
      : `Moved “${custom.title}” back to unlearned`,
    nowLearned ? 'i-check-circle' : 'i-book',
  );
}

async function handleAction(button) {
  const action = button.dataset.action;
  switch (action) {
    case 'theme':
      cycleTheme();
      break;
    case 'set-theme':
      setTheme(button.dataset.theme);
      break;
    case 'bookmark':
      toggleBookmark(button.dataset.id);
      break;
    case 'toggle-learned':
      toggleLearned(button.dataset.id);
      break;
    case 'explore-region': {
      const value = button.dataset.value;
      state.explore.region = value === state.explore.region && value !== allRegionsLabel()
        ? allRegionsLabel()
        : value;
      applyExploreFilters();
      break;
    }
    case 'explore-category': {
      const value = button.dataset.value;
      state.explore.category = value === state.explore.category && value !== allCategoriesLabel()
        ? allCategoriesLabel()
        : value;
      applyExploreFilters();
      break;
    }
    case 'explore-clear-search':
      clearExploreSearch();
      break;
    case 'explore-clear':
      clearExploreFilters();
      break;
    case 'quiz-select-region':
      if (state.quiz.phase === 'setup' && !state.quiz.busy) {
        state.quiz.region = button.dataset.region;
        renderCurrent({ scrollTop: false });
      }
      break;
    case 'quiz-start':
    case 'quiz-retry':
      await startQuiz();
      break;
    case 'quiz-option':
      selectQuizOption(Number(button.dataset.index));
      break;
    case 'quiz-next':
      advanceQuiz();
      break;
    case 'quiz-change-region':
    case 'quiz-exit': {
      const region = state.quiz.region;
      state.quiz = freshQuiz(region);
      renderRoute({ scrollTop: true });
      break;
    }
    case 'reset-open':
      openResetDialog();
      break;
    case 'reset-cancel':
      closeResetDialog();
      break;
    case 'reset-confirm':
      confirmReset();
      break;
    case 'retry-load':
      await retryLoad();
      break;
    default:
      break;
  }
}

/* --------------------------------------------------------------------------
   Event wiring
   -------------------------------------------------------------------------- */

document.addEventListener('click', (event) => {
  const actionTarget = event.target.closest('[data-action]');
  if (actionTarget) {
    handleAction(actionTarget);
    return;
  }

  const link = event.target.closest('a[data-link]');
  if (!link) return;
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (link.target === '_blank' || link.hasAttribute('download')) return;
  const href = link.getAttribute('href');
  if (!href || /^[a-z]+:/i.test(href) || href.startsWith('//')) return;
  event.preventDefault();
  navigate(href);
});

document.addEventListener('input', (event) => {
  const target = event.target;
  if (target instanceof HTMLInputElement && target.id === 'explore-search' && state.current.name === 'explore') {
    state.explore.q = target.value;
    applyExploreFilters({ syncInput: false });
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    const dialog = $('#confirm-dialog');
    if (dialog?.open) dialog.close();
  }
});

const confirmDialog = $('#confirm-dialog');
if (confirmDialog) {
  confirmDialog.addEventListener('click', (event) => {
    if (event.target === confirmDialog) confirmDialog.close();
  });
}

window.addEventListener('popstate', () => {
  setRouteFromLocation({ scrollTop: true });
});

window.addEventListener('offline', () => {
  state.offline = true;
  if (state.dataReady) renderCurrent({ scrollTop: false });
});

window.addEventListener('online', () => {
  if (!state.offline && state.dataReady) return;
  if (!state.dataReady) retryLoad();
  else refreshInBackground();
});

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('/sw.js').catch(() => {
    // The app still runs online when service workers are unavailable.
  });
}

async function boot() {
  applyTheme();
  registerServiceWorker();
  setRouteFromLocation({ scrollTop: false, resetQuizOnLeave: false });

  const cached = loadCache();
  if (cached) {
    state.customs = cached.customs;
    state.meta = cached.meta;
    state.bank = cached.bank;
    state.dataReady = true;
    // Route parsing may have depended on metadata, so normalise explore once more.
    if (state.current.name === 'explore') syncExploreFromUrl();
    renderRoute({ scrollTop: false });
  }

  try {
    await refreshData();
    state.offline = navigator.onLine === false;
    if (!cached || state.offline || state.current.name !== 'explore') {
      if (state.current.name === 'explore') syncExploreFromUrl();
      renderRoute({ scrollTop: false });
    } else {
      const input = $('#explore-search');
      if (input && document.activeElement !== input) applyExploreFilters({ updateUrl: false });
    }
  } catch {
    state.offline = true;
    if (cached) {
      if (state.current.name === 'explore') syncExploreFromUrl();
      renderRoute({ scrollTop: false });
    } else {
      state.fatal = true;
      renderRoute({ scrollTop: false });
    }
  }
}

boot();
