const STORAGE_STATE = 'knotlore.state.v1';
const STORAGE_BUNDLE = 'knotlore.bundle.v1';
const STORAGE_DEVICE = 'knotlore.device.v1';
const STORAGE_ACCOUNT = 'knotlore.account.v1';
const STORAGE_SESSION = 'knotlore.session.v1';
const PBKDF2_ITERATIONS = 150000;

const appEl = document.getElementById('app');
const toastEl = document.getElementById('toast');
const offlineChip = document.getElementById('offline-chip');
const themeToggleBtn = document.getElementById('theme-toggle');
const headerLogoutBtn = document.getElementById('header-logout');
const headerSearchBtn = document.getElementById('header-search');
const searchModalEl = document.getElementById('search-modal');
const searchInputEl = document.getElementById('global-search-input');
const searchClearBtn = document.getElementById('global-search-clear');
const searchCloseBtn = document.getElementById('search-modal-close');
const searchResultsEl = document.getElementById('global-search-results');
const searchViewAllBtn = document.getElementById('search-view-all');

const POPULAR_SEARCHES = [
  'Saptapadi',
  'Nikah',
  'Tea Ceremony',
  'Rings',
  'Henna',
  'Kerala',
  'Baraat',
  'Kente',
];
let searchActiveIndex = -1;
let lastFocusedBeforeSearch = null;

let bundle = null;
let state = loadState();
let syncStatus = 'Local only';
let syncTimer = null;
let toastTimer = null;

// Ephemeral view state
const ui = {
  libraryQ: '',
  libraryRegion: '',
  libraryStage: '',
  libraryCategory: '',
  librarySavedOnly: false,
  libraryView: 'grid',
  compareLeft: 'saptapadi',
  compareRight: 'handfasting',
  practiceTab: 'quiz',
  quizRegion: '',
  quizLength: 6,
  quizSession: null,
  scenarioIndex: 0,
  scenarioChoice: null,
  welcomeBanner: null,
};

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function yesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

function defaultState() {
  return {
    theme: 'system',
    profile: {
      displayName: '',
      bio: '',
      favoriteRegion: '',
    },
    learnedIds: [],
    bookmarkedIds: [],
    notes: {},
    quizHistory: [],
    scenariosDone: [],
    streak: 0,
    lastActiveDay: '',
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_STATE);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return {
      ...defaultState(),
      ...parsed,
      profile: {
        ...defaultState().profile,
        ...(parsed.profile && typeof parsed.profile === 'object' ? parsed.profile : {}),
      },
      learnedIds: Array.isArray(parsed.learnedIds) ? parsed.learnedIds : [],
      bookmarkedIds: Array.isArray(parsed.bookmarkedIds) ? parsed.bookmarkedIds : [],
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
      quizHistory: Array.isArray(parsed.quizHistory) ? parsed.quizHistory : [],
      scenariosDone: Array.isArray(parsed.scenariosDone) ? parsed.scenariosDone : [],
    };
  } catch {
    return defaultState();
  }
}

function saveState({ touchStreak = false } = {}) {
  if (touchStreak) {
    const today = todayKey();
    if (state.lastActiveDay !== today) {
      state.streak = state.lastActiveDay === yesterdayKey() ? state.streak + 1 : 1;
      state.lastActiveDay = today;
    }
  }
  try {
    localStorage.setItem(STORAGE_STATE, JSON.stringify(state));
  } catch {
    // Storage quota or privacy mode fallback
  }
  scheduleSync();
}

function getDeviceId() {
  try {
    let id = localStorage.getItem(STORAGE_DEVICE);
    if (!id || id.length < 8) {
      id = `kl_${Math.random().toString(36).slice(2, 12)}_${Date.now().toString(36)}`;
      localStorage.setItem(STORAGE_DEVICE, id);
    }
    return id;
  } catch {
    return 'kl_ephemeral_device';
  }
}

function bestQuizPct() {
  if (state.quizHistory.length === 0) return 0;
  return Math.max(...state.quizHistory.map((h) => Math.round((h.score / h.total) * 100)));
}

function scheduleSync() {
  clearTimeout(syncTimer);
  if (!navigator.onLine) {
    syncStatus = 'Saved offline';
    return;
  }
  syncTimer = setTimeout(async () => {
    try {
      const notesCount = Object.values(state.notes).filter((v) => String(v).trim()).length;
      const res = await fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId: getDeviceId(),
          learned: state.learnedIds.length,
          bookmarked: state.bookmarkedIds.length,
          notesCount,
          quizAttempts: state.quizHistory.length,
          bestScorePct: bestQuizPct(),
          streak: state.streak,
        }),
      });
      syncStatus = res.ok ? 'Synced with server' : 'Saved locally';
    } catch {
      syncStatus = 'Saved offline';
    }
  }, 450);
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2400);
}

function resolveTheme(theme) {
  if (theme === 'light' || theme === 'dark') return theme;
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function applyTheme() {
  const resolved = resolveTheme(state.theme);
  document.documentElement.dataset.theme = resolved;
  themeToggleBtn.innerHTML = `<svg><use href="#${resolved === 'dark' ? 'i-sun' : 'i-moon'}"></use></svg>`;
}

function updateOnlineBadge() {
  offlineChip.hidden = navigator.onLine;
}

function getRegion(id) {
  return bundle.regions.find((r) => r.id === id);
}

function getStage(id) {
  return bundle.stages.find((s) => s.id === id);
}

function getCategory(id) {
  return (bundle.categories || []).find((c) => c.id === id);
}

function getTradition(id) {
  return bundle.traditions.find((t) => t.id === id);
}

function pickDailyTradition() {
  const list = bundle.traditions;
  const d = new Date();
  const seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  return list[seed % list.length];
}

function icon(name) {
  return `<svg aria-hidden="true"><use href="#i-${name}"></use></svg>`;
}

function computeBadges() {
  const notesCount = Object.values(state.notes).filter((v) => String(v).trim()).length;
  const regionsExplored = new Set(
    state.learnedIds.map((id) => getTradition(id)?.regionId).filter(Boolean),
  ).size;

  return [
    {
      title: 'First Knot',
      desc: 'Mark your first tradition learned.',
      earned: state.learnedIds.length >= 1,
    },
    {
      title: 'World Traveler',
      desc: 'Learn customs from 4+ regions.',
      earned: regionsExplored >= 4,
    },
    {
      title: 'Thoughtful Guest',
      desc: 'Complete 3 etiquette scenarios.',
      earned: state.scenariosDone.length >= 3,
    },
    {
      title: 'Field Researcher',
      desc: 'Write personal study notes on 2+ customs.',
      earned: notesCount >= 2,
    },
    {
      title: 'Sharp Scholar',
      desc: 'Score 80%+ on a practice quiz.',
      earned: bestQuizPct() >= 80,
    },
    {
      title: 'Cultural Keeper',
      desc: 'Learn 12 or more global customs.',
      earned: state.learnedIds.length >= 12,
    },
  ];
}

function setActiveNav(key) {
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.classList.toggle('active', el.dataset.nav === key);
  });
}

function renderError(message) {
  appEl.innerHTML = `
    <div class="empty-state">
      <h2>Couldn't open KnotLore</h2>
      <p>${esc(message)}</p>
      <button class="btn btn-primary" type="button" id="retry-load">Try again</button>
    </div>
  `;
  document.getElementById('retry-load')?.addEventListener('click', () => bootstrap());
}

function toggleBookmark(id) {
  const already = state.bookmarkedIds.includes(id);
  if (already) {
    state.bookmarkedIds = state.bookmarkedIds.filter((x) => x !== id);
    showToast('Removed from bookmarks.');
  } else {
    state.bookmarkedIds = [...state.bookmarkedIds, id];
    showToast('Saved to your bookmarks.');
  }
  saveState();
  return !already;
}

function renderBookmarkBtn(id, { className = 'bookmark-fab', showLabel = false } = {}) {
  const saved = state.bookmarkedIds.includes(id);
  const label = saved ? 'Saved' : 'Save';
  return `<button
    type="button"
    class="${className} ${saved ? 'is-saved' : ''}"
    data-bookmark-toggle="${esc(id)}"
    aria-pressed="${saved}"
    aria-label="${saved ? 'Remove bookmark' : 'Save to bookmarks'}"
    title="${saved ? 'Remove from saved favourites' : 'Bookmark this tradition'}"
  >${icon('bookmark')}${showLabel ? `<span>${label}</span>` : ''}</button>`;
}

function renderHome() {
  setActiveNav('home');
  const daily = pickDailyTradition();
  const dailyRegion = getRegion(daily.regionId);
  const dailyStage = getStage(daily.stageId);
  const learnedCount = state.learnedIds.length;
  const totalCount = bundle.counts.traditions;
  const pct = totalCount ? Math.round((learnedCount / totalCount) * 100) : 0;

  appEl.innerHTML = `
    <section class="home-hero">
      <div class="home-hero-motif" aria-hidden="true">
        <svg viewBox="0 0 120 36" fill="none">
          <path d="M4 18h34" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.5" stroke-linecap="round"/>
          <path d="M82 18h34" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.5" stroke-linecap="round"/>
          <circle cx="52" cy="18" r="9.5" stroke="currentColor" stroke-width="2"/>
          <circle cx="68" cy="18" r="9.5" stroke="var(--gold)" stroke-width="2"/>
        </svg>
      </div>
      <h1>Wedding customs,<br />told with warmth.</h1>
      <p class="home-hero-sub">
        A calm guide to ${totalCount} rituals, symbols, and guest etiquette tips across ${bundle.counts.regions} regions of the world.
      </p>
      <form class="home-search-form" id="home-search-form" role="search">
        <div class="home-search-wrap">
          ${icon('search')}
          <input
            id="home-search-input"
            class="home-search-input"
            type="search"
            placeholder="Find a wedding custom (e.g. Haldi, Nikah, Vows, Sadya)…"
            aria-label="Search wedding customs"
          />
          <button class="btn btn-primary btn-sm" type="submit">Search</button>
        </div>
        <div class="home-search-tags" aria-label="Popular searches">
          ${POPULAR_SEARCHES.slice(0, 6)
            .map((term) => `<button type="button" class="chip chip-sm" data-quick-term="${esc(term)}">${esc(term)}</button>`)
            .join('')}
        </div>
      </form>
      <div class="home-hero-actions">
        <a class="btn btn-primary" href="#/library">${icon('book')} Explore traditions</a>
        <a class="btn btn-secondary" href="#/practice">${icon('spark')} Try a quick quiz</a>
      </div>
    </section>

    <article class="home-feature" style="--accent: ${esc(dailyRegion.accent)}">
      ${
        daily.image
          ? `<a class="home-feature-media" href="#/traditions/${encodeURIComponent(daily.id)}"><img src="${esc(daily.image)}" alt="${esc(daily.title)}" loading="eager" /></a>`
          : ''
      }
      <div class="home-feature-body">
        <p class="eyebrow">Featured Today · ${esc(dailyRegion.shortName)}</p>
        <h2>${esc(daily.title)}</h2>
        <p class="home-feature-meta">${esc(daily.origin)} · ${esc(dailyStage.shortName)} · <em>"${esc(daily.pronunciation)}"</em></p>
        <p class="home-feature-summary">${esc(daily.summary)}</p>
      </div>
      <div class="home-feature-cta">
        <a class="btn btn-primary btn-sm" href="#/traditions/${encodeURIComponent(daily.id)}">Read lesson →</a>
        <div class="home-feature-subcta">
          ${renderBookmarkBtn(daily.id, { className: 'btn btn-secondary btn-sm bookmark-inline-btn', showLabel: true })}
          <button class="btn btn-secondary btn-sm" type="button" data-compare-daily="${esc(daily.id)}">Compare</button>
        </div>
      </div>
    </article>

    <section class="home-pillars" aria-label="How KnotLore works">
      <a class="pillar-card" href="#/guides">
        <span class="pillar-icon">${icon('book')}</span>
        <h3>Step-by-Step Guides</h3>
        <p>Follow ${(bundle.ceremonyGuides || []).length} full wedding ceremonies from opening blessings to final feast.</p>
      </a>
      <a class="pillar-card" href="#/compare">
        <span class="pillar-icon">${icon('compare')}</span>
        <h3>Compare</h3>
        <p>Place any two customs side by side to discover shared values.</p>
      </a>
      <a class="pillar-card" href="#/practice">
        <span class="pillar-icon">${icon('spark')}</span>
        <h3>Practice</h3>
        <p>Build confidence with short quizzes and real guest scenarios.</p>
      </a>
    </section>

    ${
      (bundle.ceremonyGuides || []).length
        ? `
      <div class="section-header">
        <div>
          <h2>Ceremony Walkthroughs</h2>
          <p>Step-by-step explanations of beloved wedding ceremonies.</p>
        </div>
        <a class="link-more" href="#/guides">All guides →</a>
      </div>
      <div class="grid-3">
        ${(bundle.ceremonyGuides || [])
          .slice(0, 3)
          .map(
            (g) => `
          <a class="card card-interactive media-card" href="#/guides/${encodeURIComponent(g.id)}" style="--accent:${esc(g.accent)}">
            ${g.image ? `<div class="card-media"><img src="${esc(g.image)}" alt="${esc(g.title)}" loading="lazy" /></div>` : ''}
            <div class="media-card-body">
              <div class="tradition-card-meta">
                <span class="tag accent">${g.steps.length} steps</span>
                <span class="tag">${esc(g.totalDuration)}</span>
              </div>
              <h3>${esc(g.title)}</h3>
              <p class="desc">${esc(g.subtitle)}</p>
            </div>
          </a>
        `,
          )
          .join('')}
      </div>
    `
        : ''
    }

    <div class="section-header">
      <div>
        <h2>Explore by Region</h2>
        <p>Pick a corner of the world to begin.</p>
      </div>
      <a class="link-more" href="#/library">View all ${totalCount} →</a>
    </div>
    <div class="grid-3">
      ${bundle.regions
        .map(
          (r) => `
        <a class="card card-interactive home-region-card" href="#/library" data-jump-region="${esc(r.id)}" style="--accent: ${esc(r.accent)}">
          <div class="home-region-top">
            <span class="region-dot" aria-hidden="true"></span>
            <span class="region-count">${r.count} customs</span>
          </div>
          <h3>${esc(r.name)}</h3>
          <p>${esc(r.tagline)}</p>
        </a>
      `,
        )
        .join('')}
    </div>

    <section class="home-progress-banner">
      <div>
        <strong>${learnedCount} of ${totalCount} traditions learned</strong>
        <span>${state.streak > 0 ? `${state.streak}-day streak · ` : ''}Saved privately on your device</span>
        <div class="progress-track home-progress-track">
          <div class="progress-fill" style="width:${pct}%"></div>
        </div>
      </div>
      <a class="btn btn-secondary btn-sm" href="#/notebook">${learnedCount > 0 ? 'Open Notebook' : 'Start tracking'}</a>
    </section>
  `;

  appEl.querySelectorAll('[data-jump-region]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      ui.libraryRegion = link.dataset.jumpRegion;
      ui.libraryStage = '';
      ui.libraryCategory = '';
      ui.libraryQ = '';
      location.hash = '#/categories';
    });
  });

  appEl.querySelector('#home-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const query = appEl.querySelector('#home-search-input')?.value.trim() || '';
    ui.libraryQ = query;
    ui.libraryRegion = '';
    ui.libraryStage = '';
    ui.libraryCategory = '';
    location.hash = '#/categories';
  });

  appEl.querySelectorAll('[data-quick-term]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openSearchModal(btn.dataset.quickTerm);
    });
  });

  appEl.querySelectorAll('[data-bookmark-toggle]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleBookmark(btn.dataset.bookmarkToggle);
      renderHome();
    });
  });

  appEl.querySelector('[data-compare-daily]')?.addEventListener('click', (e) => {
    const id = e.currentTarget.dataset.compareDaily;
    ui.compareLeft = id;
    ui.compareRight = bundle.traditions.find((t) => t.id !== id)?.id || id;
    location.hash = '#/compare';
  });
}

function getFilteredTraditions() {
  const q = ui.libraryQ.trim().toLowerCase();
  return bundle.traditions.filter((t) => {
    if (ui.libraryRegion && t.regionId !== ui.libraryRegion) return false;
    if (ui.libraryStage && t.stageId !== ui.libraryStage) return false;
    if (ui.libraryCategory && t.categoryId !== ui.libraryCategory) return false;
    if (ui.librarySavedOnly && !state.bookmarkedIds.includes(t.id)) return false;
    if (!q) return true;
    const text = [
      t.title,
      t.origin,
      t.summary,
      t.meaning,
      t.literalMeaning,
      t.historicalOrigin || '',
      t.attireAndSetting || '',
      ...(t.traditionalElements || []),
      ...t.symbols.map((s) => `${s.item} ${s.meaning}`),
    ]
      .join(' ')
      .toLowerCase();
    return text.includes(q);
  });
}

function renderLibraryResults() {
  const list = getFilteredTraditions();
  const host = document.getElementById('library-results');
  const countEl = document.getElementById('library-count');
  if (!host || !countEl) return;

  countEl.textContent = `${list.length} ${list.length === 1 ? 'tradition' : 'traditions'}`;
  if (list.length === 0) {
    host.innerHTML = `
      <div class="empty-state">
        <h3>${ui.librarySavedOnly ? 'No saved favourites yet' : 'No matching traditions'}</h3>
        <p>${ui.librarySavedOnly ? 'Tap the bookmark icon on any wedding tradition card to keep your favourites right here.' : 'Try clearing a filter or searching for another symbol like "fire", "tea", or "ribbon".'}</p>
        <button class="btn btn-secondary btn-sm" type="button" id="clear-filters">${ui.librarySavedOnly ? 'Show all traditions' : 'Reset filters'}</button>
      </div>
    `;
    document.getElementById('clear-filters')?.addEventListener('click', () => {
      ui.libraryQ = '';
      ui.libraryRegion = '';
      ui.libraryStage = '';
      ui.libraryCategory = '';
      ui.librarySavedOnly = false;
      renderLibrary();
    });
    return;
  }

  if (ui.libraryView === 'index') {
    host.innerHTML = `
      <div class="index-list">
        ${list
          .map((t) => {
            const region = getRegion(t.regionId);
            const stage = getStage(t.stageId);
            const learned = state.learnedIds.includes(t.id);
            const saved = state.bookmarkedIds.includes(t.id);
            return `
              <div class="index-row index-row-actions" style="--accent: ${esc(region.accent)}">
                <a class="index-row-link" href="#/traditions/${encodeURIComponent(t.id)}">
                  <div>
                    <strong>${esc(t.title)}</strong>
                    <div class="origin">${esc(t.origin)}</div>
                  </div>
                  <div class="idx-region">${esc(region.shortName)}</div>
                  <div class="idx-stage">${esc(stage.shortName)}</div>
                  <div class="tradition-card-meta">
                    ${learned ? '<span class="tag learned">Learned</span>' : ''}
                    ${saved ? '<span class="tag saved">Saved</span>' : ''}
                  </div>
                </a>
                ${renderBookmarkBtn(t.id, { className: 'bookmark-icon-btn' })}
              </div>
            `;
          })
          .join('')}
      </div>
    `;
    host.querySelectorAll('[data-bookmark-toggle]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleBookmark(btn.dataset.bookmarkToggle);
        updateSavedChipCount();
        renderLibraryResults();
      });
    });
    return;
  }

  host.innerHTML = `
    <div class="grid-3">
      ${list
        .map((t) => {
          const region = getRegion(t.regionId);
          const stage = getStage(t.stageId);
          const category = getCategory(t.categoryId);
          const learned = state.learnedIds.includes(t.id);
          const saved = state.bookmarkedIds.includes(t.id);
          return `
            <article class="card card-interactive tradition-card media-card bookmarkable-card" style="--accent: ${esc(region.accent)}">
              ${renderBookmarkBtn(t.id, { className: 'bookmark-fab' })}
              <a class="card-hit" href="#/traditions/${encodeURIComponent(t.id)}">
                ${t.image ? `<div class="card-media"><img src="${esc(t.image)}" alt="${esc(t.title)}" loading="lazy" /></div>` : ''}
                <div class="media-card-body">
                  <div class="tradition-card-meta">
                    <span class="tag accent">${esc(region.shortName)}</span>
                    ${category ? `<span class="tag">${esc(category.shortName)}</span>` : `<span class="tag">${esc(stage.shortName)}</span>`}
                  </div>
                  <h3>${esc(t.title)}</h3>
                  <p class="origin">${esc(t.origin)}</p>
                  <p class="desc">${esc(t.summary)}</p>
                  <div class="tradition-card-meta">
                    ${learned ? '<span class="tag learned">Learned</span>' : ''}
                    ${saved ? '<span class="tag saved">Saved</span>' : ''}
                    ${state.notes[t.id]?.trim() ? '<span class="tag">Note</span>' : ''}
                  </div>
                </div>
              </a>
            </article>
          `;
        })
        .join('')}
    </div>
  `;
  host.querySelectorAll('[data-bookmark-toggle]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleBookmark(btn.dataset.bookmarkToggle);
      updateSavedChipCount();
      renderLibraryResults();
    });
  });
}

function updateSavedChipCount() {
  const chip = document.getElementById('saved-only-chip');
  if (chip) {
    chip.innerHTML = `${icon('bookmark')} Saved (${state.bookmarkedIds.length})`;
  }
}

function renderAbout() {
  setActiveNav('about');
  appEl.innerHTML = `
    <div class="section-header" style="margin-top:0.2rem">
      <div>
        <p class="eyebrow">About KnotLore</p>
        <h1>Celebrating how cultures unite two lives.</h1>
        <p>A respectful, offline-first field guide to wedding customs, symbolism, and guest etiquette.</p>
      </div>
    </div>

    <div class="grid-2">
      <section class="panel">
        <h2>Why KnotLore Exists</h2>
        <p style="margin-top:0">
          Every wedding carries layers of memory—shared meals, auspicious colors, elders' blessings,
          music, and vows shaped across generations. KnotLore makes those traditions easy to understand
          whether you're attending a friend's ceremony, planning a blended wedding, or studying world cultures.
        </p>
        <p style="margin-bottom:0; color:var(--ink-muted)">
          All ${bundle.counts.traditions} traditions, ${bundle.counts.quizzes} quiz questions, and
          ${bundle.counts.scenarios} guest scenarios work offline and require no account or sign-in.
        </p>
      </section>

      <section class="panel">
        <h2>What's Inside</h2>
        <div class="symbol-list">
          <div class="symbol-item">
            <strong>${(bundle.categories || []).length} Culture Categories · ${bundle.counts.regions} Global Regions</strong>
            <span>Explore vows, blessings, attire, music, elder honors, and welcoming feasts.</span>
          </div>
          <div class="symbol-item">
            <strong>Side-by-Side Comparison</strong>
            <span>Pair any two customs to spot shared themes like unity, sweetness, and hospitality.</span>
          </div>
          <div class="symbol-item">
            <strong>Private Study Notes & Progress</strong>
            <span>Bookmark favorites, track your streak, and export your notebook anytime.</span>
          </div>
        </div>
      </section>
    </div>

    <section class="panel">
      <h2>A Note on Cultural Respect</h2>
      <div class="nuance-box">
        Wedding customs vary widely within every country, faith, region, and individual family.
        Treat each lesson as a warm starting point for curiosity and appreciation—and when attending
        a celebration, always follow the host family's guidance.
      </div>
      <div class="hero-actions" style="margin-top:1.15rem">
        <a class="btn btn-primary btn-sm" href="#/categories">${icon('book')} Browse categories</a>
        <a class="btn btn-secondary btn-sm" href="#/guides">${icon('compass')} Step-by-step guides</a>
        <a class="btn btn-secondary btn-sm" href="#/compare">${icon('compare')} Compare customs</a>
        <a class="btn btn-secondary btn-sm" href="#/quiz">${icon('spark')} Take the quiz</a>
      </div>
    </section>
  `;
}

function renderLibrary() {
  setActiveNav('categories');
  const categories = bundle.categories || [];
  appEl.innerHTML = `
    <div class="section-header" style="margin-top:0.2rem">
      <div>
        <p class="eyebrow">Wedding Culture Categories</p>
        <h1>Explore customs by cultural theme</h1>
        <p id="library-count"></p>
      </div>
      ${
        ui.libraryCategory
          ? `<button class="btn btn-secondary btn-sm" type="button" id="clear-category">Show all categories</button>`
          : ''
      }
    </div>

    ${
      categories.length
        ? `
      <section class="category-grid" aria-label="Wedding culture categories">
        ${categories
          .map(
            (c) => `
          <button
            type="button"
            class="category-card ${c.image ? 'has-media' : ''} ${ui.libraryCategory === c.id ? 'active' : ''}"
            data-cat="${esc(c.id)}"
            style="--accent: ${esc(c.accent)}"
            aria-pressed="${ui.libraryCategory === c.id}"
          >
            ${c.image ? `<div class="category-media"><img src="${esc(c.image)}" alt="${esc(c.name)}" loading="lazy" /></div>` : ''}
            <div class="category-card-body">
              <div class="category-card-top">
                <span class="category-icon" aria-hidden="true">${icon(c.icon)}</span>
                <span class="tag">${c.count} ${c.count === 1 ? 'custom' : 'customs'}</span>
              </div>
              <h3>${esc(c.name)}</h3>
              <p>${esc(c.description)}</p>
              <span class="category-examples">${esc(c.examples)}</span>
            </div>
          </button>
        `,
          )
          .join('')}
      </section>
    `
        : ''
    }

    <div class="filter-panel">
      <div class="search-row">
        <div class="search-wrap">
          ${icon('search')}
          <input
            id="library-search"
            class="search-input"
            type="search"
            placeholder="Search customs, symbols, origins (e.g. henna, fire, bread)…"
            value="${esc(ui.libraryQ)}"
          />
        </div>
        <select id="library-region" class="filter-select" aria-label="Filter by region">
          <option value="">All regions</option>
          ${bundle.regions
            .map(
              (r) =>
                `<option value="${esc(r.id)}" ${ui.libraryRegion === r.id ? 'selected' : ''}>${esc(r.name)}</option>`,
            )
            .join('')}
        </select>
        <div class="view-toggle" role="group" aria-label="Layout view">
          <button type="button" data-view="grid" class="${ui.libraryView === 'grid' ? 'active' : ''}">Grid</button>
          <button type="button" data-view="index" class="${ui.libraryView === 'index' ? 'active' : ''}">Index</button>
        </div>
      </div>

      <div class="chip-row">
        <button class="chip chip-saved ${ui.librarySavedOnly ? 'active' : ''}" type="button" id="saved-only-chip" aria-pressed="${ui.librarySavedOnly}">
          ${icon('bookmark')} Saved (${state.bookmarkedIds.length})
        </button>
        <button class="chip ${ui.libraryStage === '' ? 'active' : ''}" type="button" data-stage="">All stages</button>
        ${bundle.stages
          .map(
            (s) =>
              `<button class="chip ${ui.libraryStage === s.id ? 'active' : ''}" type="button" data-stage="${esc(s.id)}">${esc(s.shortName)}</button>`,
          )
          .join('')}
      </div>
    </div>

    <div id="library-results"></div>
  `;

  document.getElementById('clear-category')?.addEventListener('click', () => {
    ui.libraryCategory = '';
    renderLibrary();
  });

  appEl.querySelectorAll('[data-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.cat;
      ui.libraryCategory = ui.libraryCategory === id ? '' : id;
      renderLibrary();
    });
  });

  document.getElementById('library-search').addEventListener('input', (e) => {
    ui.libraryQ = e.target.value;
    renderLibraryResults();
  });

  document.getElementById('library-region').addEventListener('change', (e) => {
    ui.libraryRegion = e.target.value;
    renderLibraryResults();
  });

  document.getElementById('saved-only-chip')?.addEventListener('click', (e) => {
    ui.librarySavedOnly = !ui.librarySavedOnly;
    e.currentTarget.classList.toggle('active', ui.librarySavedOnly);
    e.currentTarget.setAttribute('aria-pressed', String(ui.librarySavedOnly));
    renderLibraryResults();
  });

  appEl.querySelectorAll('[data-stage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.libraryStage = btn.dataset.stage;
      appEl.querySelectorAll('[data-stage]').forEach((b) =>
        b.classList.toggle('active', b.dataset.stage === ui.libraryStage),
      );
      renderLibraryResults();
    });
  });

  appEl.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.libraryView = btn.dataset.view;
      appEl.querySelectorAll('[data-view]').forEach((b) =>
        b.classList.toggle('active', b.dataset.view === ui.libraryView),
      );
      renderLibraryResults();
    });
  });

  renderLibraryResults();
}

function renderDetail(id) {
  setActiveNav('categories');
  const t = getTradition(id);
  if (!t) {
    appEl.innerHTML = `
      <div class="empty-state">
        <h2>Tradition not found</h2>
        <p>That wedding custom doesn't exist in this edition of KnotLore.</p>
        <a class="btn btn-primary" href="#/library">Return to library</a>
      </div>
    `;
    return;
  }

  const region = getRegion(t.regionId);
  const stage = getStage(t.stageId);
  const category = getCategory(t.categoryId);
  const learned = state.learnedIds.includes(t.id);
  const saved = state.bookmarkedIds.includes(t.id);
  const related = (t.relatedIds || []).map(getTradition).filter(Boolean);
  const currentNote = state.notes[t.id] || '';

  appEl.innerHTML = `
    <a class="back-link" href="#/categories">${icon('arrow-left')} Back to categories</a>

    <section class="detail-hero ${t.image ? 'detail-hero-with-media' : ''}" style="--accent: ${esc(region.accent)}">
      ${
        t.image
          ? `<div class="detail-media"><img src="${esc(t.image)}" alt="${esc(t.title)}" /></div>`
          : ''
      }
      <div class="detail-hero-content">
      <div class="tradition-card-meta">
        <span class="tag accent">${esc(region.name)}</span>
        ${category ? `<span class="tag">${esc(category.shortName)}</span>` : ''}
        <span class="tag">${esc(stage.name)}</span>
        ${learned ? '<span class="tag learned">Learned</span>' : ''}
      </div>
      <h1>${esc(t.title)}</h1>
      <p class="origin">${esc(t.origin)}</p>

      <div class="detail-facts">
        <span><strong>Pronunciation</strong>${esc(t.pronunciation)}</span>
        <span><strong>Literal Meaning</strong>${esc(t.literalMeaning)}</span>
        <span><strong>Typical Duration</strong>${esc(t.duration)}</span>
      </div>

      <p style="font-size:1.02rem; margin:0 0 1.25rem;">${esc(t.summary)}</p>

      <div class="detail-actions">
        <button class="btn ${learned ? 'btn-sage' : 'btn-primary'}" type="button" id="toggle-learned">
          ${icon('check')} ${learned ? 'Marked as learned' : 'Mark as learned'}
        </button>
        <button class="btn ${saved ? 'btn-gold' : 'btn-secondary'} bookmark-inline-btn ${saved ? 'is-saved' : ''}" type="button" id="toggle-saved" aria-pressed="${saved}">
          ${icon('bookmark')} ${saved ? 'Saved in bookmarks' : 'Bookmark'}
        </button>
        <button class="btn btn-secondary" type="button" id="compare-this">
          ${icon('compare')} Compare with another
        </button>
      </div>
      </div>
    </section>

    <div class="detail-grid">
      <div>
        <section class="panel">
          <h2>Why It Matters</h2>
          <p style="margin-top:0">${esc(t.meaning)}</p>
          <h3 style="font-size:1rem; margin:1.1rem 0 0.35rem;">Role of Family & Community</h3>
          <p style="margin:0; color:var(--ink-muted);">${esc(t.familyRole)}</p>
        </section>

        <section class="panel">
          <h2>How the Ritual Unfolds</h2>
          <ol class="step-list">
            ${t.steps.map((s) => `<li><span>${esc(s)}</span></li>`).join('')}
          </ol>
        </section>

        ${
          t.historicalOrigin || t.attireAndSetting
            ? `
          <section class="panel">
            <h2>Origins, Setting & Attire</h2>
            ${
              t.historicalOrigin
                ? `<h3 class="detail-subhead">Historical Roots</h3><p style="margin:0 0 1rem; color:var(--ink);">${esc(t.historicalOrigin)}</p>`
                : ''
            }
            ${
              t.attireAndSetting
                ? `<h3 class="detail-subhead">Setting & Dress</h3><p style="margin:0; color:var(--ink-muted);">${esc(t.attireAndSetting)}</p>`
                : ''
            }
            ${
              Array.isArray(t.traditionalElements) && t.traditionalElements.length
                ? `
                  <h3 class="detail-subhead" style="margin-top:1.1rem">Signature Elements & Terms</h3>
                  <div class="detail-element-chips">
                    ${t.traditionalElements.map((el) => `<span class="tag accent" style="--accent:${esc(region.accent)}">${esc(el)}</span>`).join('')}
                  </div>
                `
                : ''
            }
          </section>
        `
            : ''
        }

        ${
          t.guestChecklist
            ? `
          <section class="panel">
            <h2>Guest Quick Guide</h2>
            <div class="guest-guide-grid">
              <div class="guest-guide-item">
                <strong>Best Moment to Watch</strong>
                <span>${esc(t.guestChecklist.bestMoment)}</span>
              </div>
              <div class="guest-guide-item">
                <strong>What to Wear</strong>
                <span>${esc(t.guestChecklist.whatToWear)}</span>
              </div>
              <div class="guest-guide-item">
                <strong>Greeting & Gift Cue</strong>
                <span>${esc(t.guestChecklist.giftOrGreeting)}</span>
              </div>
            </div>
          </section>
        `
            : ''
        }

        <section class="panel">
          <h2>Cultural Nuance</h2>
          <div class="nuance-box">${esc(t.nuance)}</div>
        </section>
      </div>

      <div>
        <section class="panel">
          <h2>Key Symbols</h2>
          <div class="symbol-list">
            ${t.symbols
              .map(
                (sym) => `
              <div class="symbol-item">
                <strong>${esc(sym.item)}</strong>
                <span>${esc(sym.meaning)}</span>
              </div>
            `,
              )
              .join('')}
          </div>
        </section>

        <section class="panel">
          <h2>Guest Etiquette</h2>
          <p class="etiquette-head do">Thoughtful to do</p>
          <ul class="etiquette-list">
            ${t.etiquette.do.map((item) => `<li>${esc(item)}</li>`).join('')}
          </ul>
          <p class="etiquette-head avoid">Good to avoid</p>
          <ul class="etiquette-list">
            ${t.etiquette.avoid.map((item) => `<li>${esc(item)}</li>`).join('')}
          </ul>
        </section>

        <section class="panel">
          <h2>Personal Study Note</h2>
          <textarea
            id="study-note"
            class="note-textarea"
            placeholder="Jot down a reflection, a friend's family variation, or gift ideas…"
          >${esc(currentNote)}</textarea>
          <div class="hero-actions">
            <button class="btn btn-primary btn-sm" type="button" id="save-note">Save note</button>
            ${currentNote ? '<button class="btn btn-secondary btn-sm" type="button" id="clear-note">Clear</button>' : ''}
          </div>
        </section>
      </div>
    </div>

    ${
      related.length
        ? `
      <div class="section-header">
        <h2>Related Traditions</h2>
      </div>
      <div class="grid-3">
        ${related
          .map((rel) => {
            const relReg = getRegion(rel.regionId);
            return `
              <a class="card card-interactive tradition-card" href="#/traditions/${encodeURIComponent(rel.id)}" style="--accent: ${esc(relReg.accent)}">
                <span class="tag accent" style="width:fit-content">${esc(relReg.shortName)}</span>
                <h3>${esc(rel.title)}</h3>
                <p class="origin">${esc(rel.origin)}</p>
              </a>
            `;
          })
          .join('')}
      </div>
    `
        : ''
    }
  `;

  document.getElementById('toggle-learned').addEventListener('click', () => {
    if (state.learnedIds.includes(t.id)) {
      state.learnedIds = state.learnedIds.filter((x) => x !== t.id);
      saveState();
      showToast('Removed from learned list.');
    } else {
      state.learnedIds = [...state.learnedIds, t.id];
      saveState({ touchStreak: true });
      showToast('Marked as learned!');
    }
    renderDetail(t.id);
  });

  document.getElementById('toggle-saved').addEventListener('click', () => {
    toggleBookmark(t.id);
    renderDetail(t.id);
  });

  document.getElementById('compare-this').addEventListener('click', () => {
    ui.compareLeft = t.id;
    ui.compareRight = (t.relatedIds && t.relatedIds[0]) || bundle.traditions.find((x) => x.id !== t.id).id;
    location.hash = '#/compare';
  });

  document.getElementById('save-note').addEventListener('click', () => {
    const val = document.getElementById('study-note').value.trim();
    if (val) {
      state.notes[t.id] = val;
      saveState({ touchStreak: true });
      showToast('Study note saved locally.');
    } else {
      delete state.notes[t.id];
      saveState();
      showToast('Note cleared.');
    }
    renderDetail(t.id);
  });

  document.getElementById('clear-note')?.addEventListener('click', () => {
    delete state.notes[t.id];
    saveState();
    showToast('Note cleared.');
    renderDetail(t.id);
  });
}

function findSharedThemes(left, right) {
  const shared = [];
  if (left.regionId === right.regionId) shared.push('Same cultural region');
  if (left.stageId === right.stageId) shared.push('Same ceremony stage');
  if (left.categoryId && left.categoryId === right.categoryId) shared.push('Same wedding category');
  const words = ['unity', 'harmony', 'prosperity', 'sweetness', 'family', 'respect', 'blessing', 'warmth', 'protection', 'joyful', 'peace'];
  const lText = left.symbols.map((s) => s.meaning.toLowerCase()).join(' ');
  const rText = right.symbols.map((s) => s.meaning.toLowerCase()).join(' ');
  for (const w of words) {
    if (lText.includes(w) && rText.includes(w)) shared.push(`Shared symbol theme: ${w}`);
  }
  return shared;
}

function renderCompareColumn(t) {
  const region = getRegion(t.regionId);
  const stage = getStage(t.stageId);
  return `
    <article class="compare-col" style="--accent: ${esc(region.accent)}">
      <div>
        <div class="tradition-card-meta">
          <span class="tag accent">${esc(region.shortName)}</span>
          <span class="tag">${esc(stage.shortName)}</span>
        </div>
        <h2 style="margin:0.4rem 0 0.15rem"><a href="#/traditions/${encodeURIComponent(t.id)}">${esc(t.title)}</a></h2>
        <p class="origin" style="margin:0">${esc(t.origin)}</p>
      </div>
      <div class="compare-block">
        <strong class="label">Pronunciation & Meaning</strong>
        <span>"${esc(t.pronunciation)}" — ${esc(t.literalMeaning)}</span>
      </div>
      <div class="compare-block">
        <strong class="label">Core Purpose</strong>
        <span>${esc(t.meaning)}</span>
      </div>
      <div class="compare-block">
        <strong class="label">Family & Community Role</strong>
        <span>${esc(t.familyRole)}</span>
      </div>
      <div class="compare-block">
        <strong class="label">Signature Symbols</strong>
        <ul class="etiquette-list">
          ${t.symbols.map((s) => `<li><strong>${esc(s.item)}:</strong> ${esc(s.meaning)}</li>`).join('')}
        </ul>
      </div>
      <div class="compare-block">
        <strong class="label">Guest Tip</strong>
        <span>${esc(t.etiquette.do[0])}</span>
      </div>
    </article>
  `;
}

function renderCompare() {
  setActiveNav('categories');
  const left = getTradition(ui.compareLeft) || bundle.traditions[0];
  const right = getTradition(ui.compareRight) || bundle.traditions[1];
  const shared = findSharedThemes(left, right);

  const optionsHtml = (selectedId) =>
    bundle.traditions
      .map(
        (t) =>
          `<option value="${esc(t.id)}" ${t.id === selectedId ? 'selected' : ''}>${esc(t.title)} (${esc(getRegion(t.regionId).shortName)})</option>`,
      )
      .join('');

  appEl.innerHTML = `
    <div class="section-header" style="margin-top:0.2rem">
      <div>
        <p class="eyebrow">Side-by-Side Lens</p>
        <h1>Compare two wedding traditions</h1>
        <p>Spot shared human values—unity, sweetness, family blessing, and hospitality—across borders.</p>
      </div>
    </div>

    <div class="compare-pickers">
      <div class="picker-group">
        <label for="cmp-left">First tradition</label>
        <select id="cmp-left">${optionsHtml(left.id)}</select>
      </div>
      <button class="btn btn-secondary btn-sm" type="button" id="cmp-swap" aria-label="Swap traditions">Swap</button>
      <div class="picker-group">
        <label for="cmp-right">Second tradition</label>
        <select id="cmp-right">${optionsHtml(right.id)}</select>
      </div>
    </div>

    <div class="compare-banner">
      <strong>${shared.length ? 'Connections spotted:' : 'Unique pairing:'}</strong>
      ${
        shared.length
          ? shared.map((s) => `<span class="tag" style="margin-left:0.35rem">${esc(s)}</span>`).join('')
          : ' These customs express commitment through beautifully distinct symbols and pacing.'
      }
    </div>

    <div class="compare-table">
      ${renderCompareColumn(left)}
      ${renderCompareColumn(right)}
    </div>
  `;

  document.getElementById('cmp-left').addEventListener('change', (e) => {
    ui.compareLeft = e.target.value;
    renderCompare();
  });
  document.getElementById('cmp-right').addEventListener('change', (e) => {
    ui.compareRight = e.target.value;
    renderCompare();
  });
  document.getElementById('cmp-swap').addEventListener('click', () => {
    const tmp = ui.compareLeft;
    ui.compareLeft = ui.compareRight;
    ui.compareRight = tmp;
    renderCompare();
  });
}

function startQuiz(customQuestions = null) {
  let pool = customQuestions;
  if (!pool) {
    const filtered = ui.quizRegion
      ? bundle.quizzes.filter((q) => q.regionId === ui.quizRegion)
      : [...bundle.quizzes];
    const targetLen = Math.min(ui.quizLength || 6, filtered.length);
    pool = [...filtered].sort(() => Math.random() - 0.5).slice(0, targetLen);
  }
  ui.quizSession = {
    questions: pool,
    index: 0,
    score: 0,
    answerStreak: 0,
    bestStreak: 0,
    selected: null,
    hintShown: false,
    answers: [],
    finished: false,
    region: customQuestions
      ? 'Missed review'
      : ui.quizRegion
        ? getRegion(ui.quizRegion)?.name || ui.quizRegion
        : 'All regions',
  };
}

function renderQuizTab(host) {
  if (!ui.quizSession) {
    const available = ui.quizRegion
      ? bundle.quizzes.filter((q) => q.regionId === ui.quizRegion).length
      : bundle.quizzes.length;
    const lengths = [5, 8, 12].filter((n) => n <= available);
    if (!lengths.length && available > 0) lengths.push(available);
    if (!lengths.includes(ui.quizLength)) {
      ui.quizLength = lengths[0] || available;
    }

    host.innerHTML = `
      <section class="quiz-card quiz-setup-card">
        <div class="quiz-setup-top">
          <div>
            <p class="eyebrow">Interactive Wedding Quiz</p>
            <h2 style="margin:0.15rem 0 0.45rem; font-size:1.55rem;">Test your cultural knowledge</h2>
            <p style="color:var(--ink-muted); margin:0;">
              Pick a region and round length. Every question includes an optional hint, instant feedback, and a full review at the end.
            </p>
          </div>
          <div class="quiz-mini-stats">
            <div><strong>${bundle.quizzes.length}</strong><span>Questions</span></div>
            <div><strong>${bestQuizPct()}%</strong><span>Best score</span></div>
            <div><strong>${state.quizHistory.length}</strong><span>Rounds</span></div>
          </div>
        </div>

        <div class="quiz-setup-controls">
          <div class="picker-group">
            <label for="quiz-region">Focus region</label>
            <select id="quiz-region">
              <option value="">All regions (${bundle.quizzes.length} questions)</option>
              ${bundle.regions
                .map((r) => {
                  const cnt = bundle.quizzes.filter((q) => q.regionId === r.id).length;
                  return `<option value="${esc(r.id)}" ${ui.quizRegion === r.id ? 'selected' : ''}>${esc(r.name)} (${cnt})</option>`;
                })
                .join('')}
            </select>
          </div>

          <div class="picker-group">
            <label>Round length</label>
            <div class="chip-row" role="group" aria-label="Quiz round length">
              ${lengths
                .map(
                  (n) =>
                    `<button type="button" class="chip ${ui.quizLength === n ? 'active' : ''}" data-qlen="${n}">${n} questions</button>`,
                )
                .join('')}
            </div>
          </div>
        </div>

        <div class="hero-actions" style="margin-top:1.35rem;">
          <button class="btn btn-primary" type="button" id="start-quiz-btn">${icon('spark')} Start quiz</button>
          <button class="btn btn-secondary btn-sm" type="button" id="jump-scenarios">Try guest scenarios instead</button>
        </div>
        <p class="quiz-kbd-note">Tip: Press <strong>1–4</strong> to pick an answer and <strong>Enter</strong> for the next question.</p>
      </section>
    `;

    document.getElementById('quiz-region').addEventListener('change', (e) => {
      ui.quizRegion = e.target.value;
      renderQuizTab(host);
    });
    host.querySelectorAll('[data-qlen]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.quizLength = Number(btn.dataset.qlen);
        renderQuizTab(host);
      });
    });
    document.getElementById('start-quiz-btn').addEventListener('click', () => {
      startQuiz();
      renderQuizTab(host);
    });
    document.getElementById('jump-scenarios').addEventListener('click', () => {
      ui.practiceTab = 'scenarios';
      renderPractice();
    });
    return;
  }

  const sess = ui.quizSession;
  if (sess.finished) {
    const pct = Math.round((sess.score / sess.questions.length) * 100);
    const missed = sess.answers.filter((a) => !a.isCorrect).map((a) => a.question);
    const title =
      pct === 100
        ? 'Perfect score!'
        : pct >= 80
          ? 'Wonderful cultural fluency!'
          : pct >= 50
            ? 'Lovely progress!'
            : 'Great warm-up!';

    host.innerHTML = `
      <section class="quiz-card">
        <div class="quiz-result-hero">
          <div class="score-ring" style="--pct:${pct}" role="img" aria-label="${pct}% score">
            <div class="score-ring-inner">
              <strong>${pct}%</strong>
              <span>${sess.score}/${sess.questions.length}</span>
            </div>
          </div>
          <div>
            <p class="eyebrow">Quiz Complete · ${esc(sess.region)}</p>
            <h2 style="font-size:1.85rem; margin:0.15rem 0 0.45rem;">${esc(title)}</h2>
            <p style="color:var(--ink-muted); margin:0 0 1rem;">
              Best streak this round: <strong>${sess.bestStreak}</strong> in a row.
              ${missed.length ? `Review the ${missed.length} missed ${missed.length === 1 ? 'question' : 'questions'} below or retry them immediately.` : 'You answered every single custom right!'}
            </p>
            <div class="hero-actions">
              ${missed.length ? `<button class="btn btn-primary" type="button" id="retry-missed">Retry missed (${missed.length})</button>` : ''}
              <button class="btn ${missed.length ? 'btn-secondary' : 'btn-primary'}" type="button" id="retry-quiz">Play another round</button>
              <button class="btn btn-secondary btn-sm" type="button" id="switch-scenario">Guest scenarios</button>
            </div>
          </div>
        </div>

        <div class="quiz-review">
          <h3>Round Review</h3>
          <div class="quiz-review-list">
            ${sess.answers
              .map(
                (entry, idx) => `
              <article class="quiz-review-item ${entry.isCorrect ? 'is-ok' : 'is-miss'}">
                <div class="quiz-review-head">
                  <span class="tag ${entry.isCorrect ? 'learned' : 'accent'}">${entry.isCorrect ? 'Correct' : 'Missed'}</span>
                  <span style="font-size:0.8rem; color:var(--ink-muted);">Q${idx + 1}</span>
                </div>
                <p class="quiz-review-q">${esc(entry.question.question)}</p>
                <p class="quiz-review-a">
                  ${
                    entry.isCorrect
                      ? `<strong>Answer:</strong> ${esc(entry.question.options[entry.question.answerIndex])}`
                      : `<strong>Your pick:</strong> ${esc(entry.question.options[entry.selected])} · <strong>Correct:</strong> ${esc(entry.question.options[entry.question.answerIndex])}`
                  }
                </p>
                <a class="link-more" style="font-size:0.82rem" href="#/traditions/${encodeURIComponent(entry.question.traditionId)}">Open lesson →</a>
              </article>
            `,
              )
              .join('')}
          </div>
        </div>
      </section>
    `;
    document.getElementById('retry-missed')?.addEventListener('click', () => {
      startQuiz(missed);
      renderQuizTab(host);
    });
    document.getElementById('retry-quiz').addEventListener('click', () => {
      ui.quizSession = null;
      renderQuizTab(host);
    });
    document.getElementById('switch-scenario').addEventListener('click', () => {
      ui.practiceTab = 'scenarios';
      renderPractice();
    });
    return;
  }

  const q = sess.questions[sess.index];
  const tradition = getTradition(q.traditionId);
  const region = getRegion(q.regionId);
  const progressPct = Math.round(((sess.index + (sess.selected !== null ? 1 : 0)) / sess.questions.length) * 100);
  const answered = sess.selected !== null;
  const letters = ['A', 'B', 'C', 'D'];

  host.innerHTML = `
    <section class="quiz-card">
      <div class="progress-track"><div class="progress-fill" style="width:${progressPct}%"></div></div>
      <div class="quiz-hud">
        <div class="tradition-card-meta">
          <span class="tag accent" style="--accent:${esc(region?.accent || 'var(--primary)')}">${esc(region?.shortName || 'Global')}</span>
          <span class="tag">Q${sess.index + 1} / ${sess.questions.length}</span>
          <span class="tag learned">Score ${sess.score}</span>
          ${sess.answerStreak >= 2 ? `<span class="tag saved">${sess.answerStreak} streak</span>` : ''}
        </div>
        <button type="button" class="link-more btn-link" id="exit-quiz" style="font-size:0.82rem">Change setup</button>
      </div>

      ${
        tradition?.image
          ? `<div class="quiz-media"><img src="${esc(tradition.image)}" alt="" /></div>`
          : ''
      }

      <h2 style="margin:0.15rem 0 0; font-size:1.32rem;">${esc(q.question)}</h2>

      ${
        !answered && tradition
          ? `
        <div class="quiz-hint-wrap">
          ${
            sess.hintShown
              ? `<div class="quiz-hint-box"><strong>Hint:</strong> Origin — ${esc(tradition.origin)} · Literal meaning: <em>"${esc(tradition.literalMeaning)}"</em>.</div>`
              : `<button type="button" class="btn btn-secondary btn-sm" id="show-hint-btn">Need a hint?</button>`
          }
        </div>
      `
          : ''
      }

      <div class="option-list">
        ${q.options
          .map((opt, idx) => {
            let cls = 'option-btn option-lettered';
            if (answered) {
              if (idx === q.answerIndex) cls += ' correct';
              else if (idx === sess.selected) cls += ' wrong';
            }
            return `
              <button type="button" class="${cls}" data-opt="${idx}" ${answered ? 'disabled' : ''}>
                <span class="option-key" aria-hidden="true">${letters[idx] || idx + 1}</span>
                <span>${esc(opt)}</span>
              </button>
            `;
          })
          .join('')}
      </div>

      ${
        answered
          ? `
        <div class="feedback-box ${sess.selected === q.answerIndex ? 'ok' : 'warn'}" role="status" aria-live="polite">
          <strong>${sess.selected === q.answerIndex ? 'Spot on!' : 'Good to know:'}</strong>
          ${esc(q.explanation)}
        </div>
        <div class="hero-actions">
          <button class="btn btn-primary" type="button" id="next-question">
            ${sess.index + 1 < sess.questions.length ? 'Next question →' : 'See results'}
          </button>
          <a class="btn btn-secondary btn-sm" href="#/traditions/${encodeURIComponent(q.traditionId)}">Review custom</a>
        </div>
      `
          : ''
      }
    </section>
  `;

  document.getElementById('exit-quiz')?.addEventListener('click', () => {
    ui.quizSession = null;
    renderQuizTab(host);
  });

  document.getElementById('show-hint-btn')?.addEventListener('click', () => {
    sess.hintShown = true;
    renderQuizTab(host);
  });

  host.querySelectorAll('[data-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.opt);
      const isCorrect = idx === q.answerIndex;
      sess.selected = idx;
      if (isCorrect) {
        sess.score += 1;
        sess.answerStreak += 1;
        if (sess.answerStreak > sess.bestStreak) sess.bestStreak = sess.answerStreak;
      } else {
        sess.answerStreak = 0;
      }
      sess.answers.push({ question: q, selected: idx, isCorrect });
      renderQuizTab(host);
    });
  });

  document.getElementById('next-question')?.addEventListener('click', () => {
    if (sess.index + 1 < sess.questions.length) {
      sess.index += 1;
      sess.selected = null;
      sess.hintShown = false;
    } else {
      sess.finished = true;
      state.quizHistory.unshift({
        score: sess.score,
        total: sess.questions.length,
        region: sess.region,
        date: todayKey(),
      });
      state.quizHistory = state.quizHistory.slice(0, 20);
      saveState({ touchStreak: true });
    }
    renderQuizTab(host);
  });
}

function renderScenariosTab(host) {
  const sc = bundle.scenarios[ui.scenarioIndex % bundle.scenarios.length];
  const done = state.scenariosDone.includes(sc.id);
  const chosen = ui.scenarioChoice !== null ? sc.options[ui.scenarioChoice] : null;

  host.innerHTML = `
    <section class="quiz-card">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.5rem;">
        <span class="tag accent">${esc(getRegion(sc.regionId).shortName)}</span>
        <span style="font-size:0.84rem; color:var(--ink-muted);">
          Scenario ${ui.scenarioIndex + 1} of ${bundle.scenarios.length}
          ${done ? ' · Completed' : ''}
        </span>
      </div>
      <h2 style="margin:0.2rem 0 0.5rem;">${esc(sc.title)}</h2>
      <p style="font-size:1rem; margin:0 0 0.9rem;">${esc(sc.prompt)}</p>

      <div class="option-list">
        ${sc.options
          .map((opt, idx) => {
            let cls = 'option-btn';
            if (chosen) {
              if (opt.verdict === 'best') cls += ' correct';
              else if (idx === ui.scenarioChoice) cls += ' wrong';
            }
            return `<button type="button" class="${cls}" data-sc-opt="${idx}" ${chosen ? 'disabled' : ''}>${esc(opt.label)}</button>`;
          })
          .join('')}
      </div>

      ${
        chosen
          ? `
        <div class="feedback-box ${chosen.verdict === 'best' ? 'ok' : 'warn'}">
          <strong>${chosen.verdict === 'best' ? 'Thoughtful choice!' : 'Worth reconsidering:'}</strong>
          ${esc(chosen.feedback)}
        </div>
      `
          : ''
      }

      <div class="hero-actions">
        <button class="btn btn-secondary btn-sm" type="button" id="prev-sc">Previous</button>
        <button class="btn btn-primary btn-sm" type="button" id="next-sc">Next scenario</button>
        <a class="btn btn-secondary btn-sm" href="#/traditions/${encodeURIComponent(sc.traditionId)}">Open lesson</a>
      </div>
    </section>
  `;

  host.querySelectorAll('[data-sc-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.scOpt);
      ui.scenarioChoice = idx;
      if (sc.options[idx].verdict === 'best' && !state.scenariosDone.includes(sc.id)) {
        state.scenariosDone = [...state.scenariosDone, sc.id];
        saveState({ touchStreak: true });
      }
      renderScenariosTab(host);
    });
  });

  document.getElementById('prev-sc').addEventListener('click', () => {
    ui.scenarioIndex = (ui.scenarioIndex - 1 + bundle.scenarios.length) % bundle.scenarios.length;
    ui.scenarioChoice = null;
    renderScenariosTab(host);
  });

  document.getElementById('next-sc').addEventListener('click', () => {
    ui.scenarioIndex = (ui.scenarioIndex + 1) % bundle.scenarios.length;
    ui.scenarioChoice = null;
    renderScenariosTab(host);
  });
}

function renderPractice() {
  setActiveNav('quiz');
  appEl.innerHTML = `
    <div class="section-header" style="margin-top:0.2rem">
      <div>
        <p class="eyebrow">Practice & Etiquette</p>
        <h1>Ready to attend any wedding?</h1>
        <p>Switch between quick knowledge quizzes and real-world guest etiquette scenarios.</p>
      </div>
    </div>

    <div class="tabs" role="tablist">
      <button type="button" role="tab" class="${ui.practiceTab === 'quiz' ? 'active' : ''}" data-tab="quiz">Knowledge Quiz</button>
      <button type="button" role="tab" class="${ui.practiceTab === 'scenarios' ? 'active' : ''}" data-tab="scenarios">Etiquette Scenarios</button>
    </div>

    <div id="practice-host"></div>
  `;

  const host = document.getElementById('practice-host');
  appEl.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.practiceTab = btn.dataset.tab;
      renderPractice();
    });
  });

  if (ui.practiceTab === 'scenarios') renderScenariosTab(host);
  else renderQuizTab(host);
}

function loadAccount() {
  try {
    const raw = localStorage.getItem(STORAGE_ACCOUNT);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.name && parsed.email ? parsed : null;
  } catch {
    return null;
  }
}

function clearAccount() {
  try {
    localStorage.removeItem(STORAGE_ACCOUNT);
    localStorage.removeItem(STORAGE_SESSION);
  } catch {
    // ignore storage errors
  }
}

function loadSession() {
  try {
    const raw = localStorage.getItem(STORAGE_SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.email ? parsed : null;
  } catch {
    return null;
  }
}

function saveSession(email) {
  try {
    localStorage.setItem(
      STORAGE_SESSION,
      JSON.stringify({ email, signedInAt: new Date().toISOString() }),
    );
  } catch {
    // ignore storage errors
  }
}

function clearSession() {
  try {
    localStorage.removeItem(STORAGE_SESSION);
  } catch {
    // ignore storage errors
  }
}

function isUserSignedIn() {
  const account = loadAccount();
  const session = loadSession();
  return Boolean(account && session && session.email === account.email);
}

function updateAuthControls() {
  if (!headerLogoutBtn) return;
  const signedIn = isUserSignedIn();
  headerLogoutBtn.hidden = !signedIn;
}

function timeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function performLogout({ redirectTo = '#/login' } = {}) {
  ui.welcomeBanner = null;
  clearSession();
  updateAuthControls();
  showToast('Logged out successfully.');
  if (location.hash === redirectTo) {
    route();
  } else {
    location.hash = redirectTo;
  }
}

function fromBase64(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function verifyPasswordPBKDF2(password, account) {
  if (!window.crypto || !window.crypto.subtle) {
    throw new Error('Secure password verification requires localhost or HTTPS.');
  }
  const encoder = new TextEncoder();
  const salt = fromBase64(account.salt);
  const expected = fromBase64(account.passwordHash);
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );
  const bits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: Number(account.iterations) || PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return constantTimeEqual(new Uint8Array(bits), expected);
}

function evaluatePassword(pw) {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (!pw) return { score: 0, label: 'Enter a password', tone: '' };
  if (pw.length < 8) return { score: 1, label: 'Too short (min 8 chars)', tone: 'weak' };
  if (score <= 2) return { score: 2, label: 'Fair', tone: 'fair' };
  if (score <= 3) return { score: 3, label: 'Good', tone: 'good' };
  return { score: 4, label: 'Strong', tone: 'strong' };
}

function toBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

async function hashPasswordPBKDF2(password) {
  if (!window.crypto || !window.crypto.subtle) {
    throw new Error('Secure password hashing requires localhost or HTTPS.');
  }
  const encoder = new TextEncoder();
  const salt = new Uint8Array(16);
  window.crypto.getRandomValues(salt);
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );
  const bits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return {
    algorithm: 'PBKDF2-SHA-256',
    iterations: PBKDF2_ITERATIONS,
    salt: toBase64(salt),
    passwordHash: toBase64(new Uint8Array(bits)),
  };
}

function initialsOf(name) {
  return String(name || 'KL')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'KL';
}

function renderRegister() {
  setActiveNav('profile');
  const existing = loadAccount();

  appEl.innerHTML = `
    <a class="back-link" href="#/profile">${icon('arrow-left')} Back to Profile</a>

    <section class="auth-shell">
      <div class="auth-card">
        <div class="auth-header">
          <p class="eyebrow">Local Account</p>
          <h1>Create your account</h1>
          <p class="auth-sub">
            Save your personal KnotLore profile on this device. Your password is hashed locally with
            PBKDF2-SHA-256 and never leaves your browser.
          </p>
        </div>

        ${
          existing
            ? `
          <div class="nuance-box" style="margin-bottom:1.1rem">
            Currently registered as <strong>${esc(existing.name)}</strong> (${esc(existing.email)}).
            Submitting this form replaces the local profile on this device.
          </div>
        `
            : ''
        }

        <form id="register-form" novalidate>
          <div class="field">
            <label for="reg-name">Full Name</label>
            <input
              id="reg-name"
              name="name"
              type="text"
              autocomplete="name"
              placeholder="e.g. Janani R."
              value=""
              required
            />
            <span class="field-error" id="err-name" aria-live="polite"></span>
          </div>

          <div class="field">
            <label for="reg-email">Email Address</label>
            <input
              id="reg-email"
              name="email"
              type="email"
              autocomplete="email"
              placeholder="you@example.com"
              required
            />
            <span class="field-error" id="err-email" aria-live="polite"></span>
          </div>

          <div class="field">
            <label for="reg-password">Password</label>
            <div class="password-wrap">
              <input
                id="reg-password"
                name="password"
                type="password"
                autocomplete="new-password"
                placeholder="At least 8 characters"
                required
              />
              <button type="button" class="pw-toggle" id="toggle-pw" aria-label="Show password">Show</button>
            </div>
            <div class="strength-meter" aria-hidden="true">
              <div class="strength-bar" id="pw-bar"></div>
            </div>
            <div class="strength-row">
              <span class="strength-label" id="pw-label">Enter a password</span>
              <span class="field-error" id="err-password" aria-live="polite"></span>
            </div>
          </div>

          <div class="field-error" id="err-form" role="alert" style="margin-bottom:0.75rem"></div>

          <div class="hero-actions" style="margin-top:0.4rem">
            <button type="submit" class="btn btn-primary" id="reg-submit" style="flex:1">Create account</button>
            <a class="btn btn-secondary" href="#/profile">Cancel</a>
          </div>
          <p class="auth-switch">
            Already have an account? <a href="#/login">Sign in</a>
          </p>
        </form>
      </div>
    </section>
  `;

  const form = document.getElementById('register-form');
  const nameInput = document.getElementById('reg-name');
  const emailInput = document.getElementById('reg-email');
  const pwInput = document.getElementById('reg-password');
  const pwToggle = document.getElementById('toggle-pw');
  const pwBar = document.getElementById('pw-bar');
  const pwLabel = document.getElementById('pw-label');
  const submitBtn = document.getElementById('reg-submit');
  const errName = document.getElementById('err-name');
  const errEmail = document.getElementById('err-email');
  const errPw = document.getElementById('err-password');
  const errForm = document.getElementById('err-form');

  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function setFieldError(input, errEl, msg) {
    errEl.textContent = msg;
    if (msg) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  pwToggle.addEventListener('click', () => {
    const showing = pwInput.type === 'text';
    pwInput.type = showing ? 'password' : 'text';
    pwToggle.textContent = showing ? 'Show' : 'Hide';
    pwToggle.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
  });

  pwInput.addEventListener('input', () => {
    const result = evaluatePassword(pwInput.value);
    pwBar.dataset.tone = result.tone;
    pwBar.style.width = `${(result.score / 4) * 100}%`;
    pwLabel.textContent = result.label;
    if (errPw.textContent) setFieldError(pwInput, errPw, '');
  });

  nameInput.addEventListener('input', () => {
    if (errName.textContent) setFieldError(nameInput, errName, '');
  });

  emailInput.addEventListener('input', () => {
    if (errEmail.textContent) setFieldError(emailInput, errEmail, '');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errForm.textContent = '';

    const name = nameInput.value.trim();
    const email = emailInput.value.trim().toLowerCase();
    const password = pwInput.value;

    let valid = true;
    if (name.length < 2) {
      setFieldError(nameInput, errName, 'Please enter at least 2 characters.');
      valid = false;
    } else {
      setFieldError(nameInput, errName, '');
    }

    if (!emailRe.test(email)) {
      setFieldError(emailInput, errEmail, 'Please enter a valid email address.');
      valid = false;
    } else {
      setFieldError(emailInput, errEmail, '');
    }

    if (password.length < 8) {
      setFieldError(pwInput, errPw, 'Use at least 8 characters.');
      valid = false;
    } else {
      setFieldError(pwInput, errPw, '');
    }

    if (!valid) return;

    submitBtn.disabled = true;
    submitBtn.textContent = 'Securing profile…';
    try {
      const hashed = await hashPasswordPBKDF2(password);
      const account = {
        name,
        email,
        createdAt: todayKey(),
        ...hashed,
      };
      localStorage.setItem(STORAGE_ACCOUNT, JSON.stringify(account));
      saveSession(email);
      updateAuthControls();
      pwInput.value = '';
      showToast('Account created locally!');
      renderRegisterSuccess(account);
    } catch (err) {
      errForm.textContent = err.message || 'Unable to save your local account.';
      submitBtn.disabled = false;
      submitBtn.textContent = 'Create account';
    }
  });
}

function renderRegisterSuccess(account) {
  setActiveNav('profile');
  appEl.innerHTML = `
    <section class="auth-shell">
      <div class="auth-card" style="text-align:center">
        <div class="account-avatar account-avatar-lg">${esc(initialsOf(account.name))}</div>
        <p class="eyebrow">Profile Ready</p>
        <h1>Welcome, ${esc(account.name)}!</h1>
        <p class="auth-sub">
          Your local account (<strong>${esc(account.email)}</strong>) is saved securely on this device
          with ${esc(account.algorithm)} (${Number(account.iterations).toLocaleString()} iterations).
        </p>
        <div class="hero-actions" style="justify-content:center">
          <a class="btn btn-primary" href="#/profile">Go to Profile</a>
          <a class="btn btn-secondary" href="#/categories">Explore Categories</a>
          <button class="btn btn-secondary btn-sm" type="button" id="register-another">Register another</button>
        </div>
      </div>
    </section>
  `;
  document.getElementById('register-another').addEventListener('click', () => renderRegister());
}

function renderLogin() {
  setActiveNav('profile');
  const account = loadAccount();
  const session = loadSession();
  const isSignedIn = Boolean(account && session && session.email === account.email);

  appEl.innerHTML = `
    <a class="back-link" href="#/profile">${icon('arrow-left')} Back to Profile</a>

    <section class="auth-shell">
      <div class="auth-card">
        <div class="auth-header">
          <p class="eyebrow">Welcome Back</p>
          <h1>Sign in to KnotLore</h1>
          <p class="auth-sub">
            Sign in using the email and password registered on this device. Verification runs
            entirely in your browser via PBKDF2-SHA-256.
          </p>
        </div>

        ${
          !account
            ? `
          <div class="nuance-box" style="margin-bottom:1.15rem">
            No local account found on this device yet.
            <a href="#/register" class="link-more">Create an account first →</a>
          </div>
        `
            : isSignedIn
              ? `
          <div class="feedback-box ok signed-in-banner" style="margin-bottom:1.15rem">
            <span>You're already signed in as <strong>${esc(account.name)}</strong> (${esc(account.email)}).</span>
            <button type="button" class="btn btn-secondary btn-sm" id="login-banner-logout">${icon('logout')} Log out</button>
          </div>
        `
              : ''
        }

        <form id="login-form" novalidate>
          <div class="field">
            <label for="login-email">Email Address</label>
            <input
              id="login-email"
              name="email"
              type="email"
              autocomplete="email"
              placeholder="you@example.com"
              value="${esc(account?.email || '')}"
              required
            />
            <span class="field-error" id="err-login-email" aria-live="polite"></span>
          </div>

          <div class="field">
            <label for="login-password">Password</label>
            <div class="password-wrap">
              <input
                id="login-password"
                name="password"
                type="password"
                autocomplete="current-password"
                placeholder="Enter your password"
                required
              />
              <button type="button" class="pw-toggle" id="toggle-login-pw" aria-label="Show password">Show</button>
            </div>
            <span class="field-error" id="err-login-password" aria-live="polite"></span>
          </div>

          <div class="field-error" id="err-login-form" role="alert" style="margin-bottom:0.75rem"></div>

          <div class="hero-actions" style="margin-top:0.4rem">
            <button type="submit" class="btn btn-primary" id="login-submit" style="flex:1">Sign in</button>
            <a class="btn btn-secondary" href="#/profile">Cancel</a>
          </div>
          <p class="auth-switch">
            New to KnotLore? <a href="#/register">Create an account</a>
          </p>
        </form>
      </div>
    </section>
  `;

  const form = document.getElementById('login-form');
  const emailInput = document.getElementById('login-email');
  const pwInput = document.getElementById('login-password');
  const pwToggle = document.getElementById('toggle-login-pw');
  const submitBtn = document.getElementById('login-submit');
  const errEmail = document.getElementById('err-login-email');
  const errPw = document.getElementById('err-login-password');
  const errForm = document.getElementById('err-login-form');

  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function setFieldError(input, errEl, msg) {
    errEl.textContent = msg;
    if (msg) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  document.getElementById('login-banner-logout')?.addEventListener('click', () => {
    performLogout({ redirectTo: '#/login' });
  });

  pwToggle.addEventListener('click', () => {
    const showing = pwInput.type === 'text';
    pwInput.type = showing ? 'password' : 'text';
    pwToggle.textContent = showing ? 'Show' : 'Hide';
    pwToggle.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
  });

  emailInput.addEventListener('input', () => {
    if (errEmail.textContent) setFieldError(emailInput, errEmail, '');
    if (errForm.textContent) errForm.textContent = '';
  });

  pwInput.addEventListener('input', () => {
    if (errPw.textContent) setFieldError(pwInput, errPw, '');
    if (errForm.textContent) errForm.textContent = '';
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errForm.textContent = '';

    const email = emailInput.value.trim().toLowerCase();
    const password = pwInput.value;

    let valid = true;
    if (!emailRe.test(email)) {
      setFieldError(emailInput, errEmail, 'Please enter a valid email address.');
      valid = false;
    } else {
      setFieldError(emailInput, errEmail, '');
    }

    if (!password) {
      setFieldError(pwInput, errPw, 'Please enter your password.');
      valid = false;
    } else {
      setFieldError(pwInput, errPw, '');
    }

    if (!valid) return;

    const stored = loadAccount();
    if (!stored) {
      errForm.textContent = 'No account is registered on this device yet. Create an account first.';
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Checking…';
    try {
      const emailMatches = stored.email.toLowerCase() === email;
      const passwordMatches = emailMatches ? await verifyPasswordPBKDF2(password, stored) : false;
      if (!emailMatches || !passwordMatches) {
        errForm.textContent = 'Incorrect email or password. Please try again.';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign in';
        return;
      }
      saveSession(stored.email);
      ui.welcomeBanner = { name: stored.name, email: stored.email };
      updateAuthControls();
      pwInput.value = '';
      showToast(`Welcome back, ${stored.name}!`);
      location.hash = '#/profile';
    } catch (err) {
      errForm.textContent = err.message || 'Unable to verify your password.';
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign in';
    }
  });
}

function renderNotebook() {
  setActiveNav('profile');
  const account = loadAccount();
  const session = loadSession();
  const isSignedIn = Boolean(account && session && session.email === account.email);
  const badges = computeBadges();
  const earnedCount = badges.filter((b) => b.earned).length;
  const savedItems = state.bookmarkedIds.map(getTradition).filter(Boolean);
  const noteEntries = Object.entries(state.notes)
    .filter(([, text]) => String(text).trim())
    .map(([id, text]) => ({ tradition: getTradition(id), text }))
    .filter((x) => x.tradition);

  const displayName = (state.profile.displayName || '').trim() || account?.name || 'Wedding Explorer';
  const bio =
    (state.profile.bio || '').trim() ||
    'Exploring rituals, symbolism, and respectful guest etiquette around the world.';
  const favRegion = state.profile.favoriteRegion ? getRegion(state.profile.favoriteRegion) : null;
  const overallPct = bundle.counts.traditions
    ? Math.round((state.learnedIds.length / bundle.counts.traditions) * 100)
    : 0;

  const welcomeName = ui.welcomeBanner?.name || displayName;
  const showWelcome = Boolean(isSignedIn && ui.welcomeBanner && ui.welcomeBanner.email === account.email);

  appEl.innerHTML = `
    ${
      showWelcome
        ? `
      <section class="welcome-banner" role="status" aria-live="polite">
        <div class="welcome-banner-main">
          <span class="welcome-badge" aria-hidden="true">${icon('spark')}</span>
          <div>
            <p class="eyebrow" style="margin-bottom:0.2rem">${esc(timeGreeting())} · Login successful</p>
            <h2>Welcome back, ${esc(welcomeName)}!</h2>
            <p>
              Great to see you again. You've learned <strong>${state.learnedIds.length} of ${bundle.counts.traditions}</strong> wedding traditions${state.streak > 0 ? ` and kept a <strong>${state.streak}-day streak</strong>` : ''}.
            </p>
          </div>
        </div>
        <div class="welcome-banner-actions">
          <a class="btn btn-primary btn-sm" href="#/categories">Explore customs</a>
          <a class="btn btn-secondary btn-sm" href="#/quiz">Take a quiz</a>
          <button class="btn btn-secondary btn-sm" type="button" id="dismiss-welcome" aria-label="Dismiss welcome message">Dismiss</button>
        </div>
      </section>
    `
        : ''
    }
    <section class="profile-hero">
      <div class="profile-hero-top">
        <div class="profile-identity">
          <div class="account-avatar account-avatar-xl">${esc(initialsOf(displayName))}</div>
          <div>
            <div class="tradition-card-meta" style="margin-bottom:0.35rem">
              <span class="tag ${isSignedIn ? 'learned' : account ? 'saved' : ''}">
                ${isSignedIn ? 'Signed in' : account ? 'Signed out' : 'Guest profile'}
              </span>
              ${favRegion ? `<span class="tag accent" style="--accent:${esc(favRegion.accent)}">Fav: ${esc(favRegion.shortName)}</span>` : ''}
            </div>
            <h1>${esc(displayName)}</h1>
            <p class="profile-bio">${esc(bio)}</p>
            <p class="profile-meta-line">
              ${account ? `${esc(account.email)} · Joined ${esc(account.createdAt)} · ` : ''}
              Sync: <strong>${esc(syncStatus)}</strong>
            </p>
          </div>
        </div>

        <div class="profile-actions">
          <button class="btn btn-secondary btn-sm" type="button" id="toggle-edit-profile">Edit profile</button>
          ${
            account
              ? isSignedIn
                ? `<button class="btn btn-secondary btn-sm" type="button" id="sign-out-btn">${icon('logout')} Log out</button>`
                : `<a class="btn btn-primary btn-sm" href="#/login">Sign in</a>`
              : `
                <a class="btn btn-secondary btn-sm" href="#/login">Sign in</a>
                <a class="btn btn-primary btn-sm" href="#/register">${icon('user')} Register</a>
              `
          }
        </div>
      </div>

      <form id="profile-edit-form" class="profile-edit-panel" hidden>
        <div class="grid-2">
          <div class="field">
            <label for="prof-name">Display Name</label>
            <input id="prof-name" type="text" maxlength="48" placeholder="Your name" value="${esc(state.profile.displayName || account?.name || '')}" />
          </div>
          <div class="field">
            <label for="prof-region">Favorite Region</label>
            <select id="prof-region" class="filter-select" style="width:100%; border-radius:var(--radius-sm); padding:0.72rem 0.9rem;">
              <option value="">No preference</option>
              ${bundle.regions
                .map(
                  (r) =>
                    `<option value="${esc(r.id)}" ${state.profile.favoriteRegion === r.id ? 'selected' : ''}>${esc(r.name)}</option>`,
                )
                .join('')}
            </select>
          </div>
        </div>
        <div class="field">
          <label for="prof-bio">Learning Goal / Bio</label>
          <input id="prof-bio" type="text" maxlength="120" placeholder="e.g. Preparing for a friend's multicultural wedding!" value="${esc(state.profile.bio || '')}" />
        </div>
        <div class="hero-actions">
          <button type="submit" class="btn btn-primary btn-sm">Save profile</button>
          <button type="button" class="btn btn-secondary btn-sm" id="cancel-edit-profile">Cancel</button>
        </div>
      </form>

      <div class="profile-overall">
        <div style="display:flex; justify-content:space-between; font-size:0.86rem; margin-bottom:0.4rem;">
          <strong>Overall Wedding Customs Journey</strong>
          <span>${overallPct}% complete (${state.learnedIds.length}/${bundle.counts.traditions})</span>
        </div>
        <div class="progress-track" style="margin-bottom:0"><div class="progress-fill" style="width:${overallPct}%"></div></div>
      </div>
    </section>

    <div class="stat-grid">
      <div class="stat-card">
        <strong>${state.learnedIds.length}/${bundle.counts.traditions}</strong>
        <span>Customs learned</span>
      </div>
      <div class="stat-card">
        <strong>${state.streak}</strong>
        <span>Day streak</span>
      </div>
      <div class="stat-card">
        <strong>${bestQuizPct()}%</strong>
        <span>Best quiz score</span>
      </div>
      <div class="stat-card">
        <strong>${earnedCount}/${badges.length}</strong>
        <span>Badges earned</span>
      </div>
    </div>

    <div class="grid-2">
      <section class="panel">
        <h2>Progress by Region</h2>
        <div class="region-progress-list">
          ${bundle.regions
            .map((r) => {
              const total = r.count || 1;
              const done = state.learnedIds.filter((id) => getTradition(id)?.regionId === r.id).length;
              const rPct = Math.round((done / total) * 100);
              return `
                <div class="region-progress-row" style="--accent:${esc(r.accent)}">
                  <div class="region-progress-head">
                    <span><span class="region-dot-sm" aria-hidden="true"></span>${esc(r.name)}</span>
                    <strong>${done}/${r.count}</strong>
                  </div>
                  <div class="progress-track progress-track-sm"><div class="progress-fill" style="width:${rPct}%; background:var(--accent)"></div></div>
                </div>
              `;
            })
            .join('')}
        </div>
      </section>

      <section class="panel">
        <h2>Milestones & Badges</h2>
        <div class="badge-grid" style="grid-template-columns: repeat(2, minmax(0, 1fr));">
          ${badges
            .map(
              (b) => `
            <div class="badge-card ${b.earned ? 'earned' : ''}">
              <strong>${b.earned ? '★ ' : ''}${esc(b.title)}</strong>
              <span>${esc(b.desc)}</span>
            </div>
          `,
            )
            .join('')}
        </div>
      </section>
    </div>

    <div class="grid-2">
      <section class="panel">
        <div class="panel-head-row">
          <h2>Bookmarked Customs (${savedItems.length})</h2>
          <button type="button" class="link-more btn-link" id="view-saved-in-cat">Filter in Categories →</button>
        </div>
        ${
          savedItems.length
            ? `<div class="index-list">
                ${savedItems
                  .map(
                    (t) =>
                      `<div class="index-row index-row-actions" style="--accent:${esc(getRegion(t.regionId).accent)}">
                        <a class="index-row-link" style="grid-template-columns:1fr auto;" href="#/traditions/${encodeURIComponent(t.id)}">
                          <div><strong>${esc(t.title)}</strong><div class="origin">${esc(t.origin)}</div></div>
                          <span class="tag accent">${esc(getRegion(t.regionId).shortName)}</span>
                        </a>
                        ${renderBookmarkBtn(t.id, { className: 'bookmark-icon-btn' })}
                      </div>`,
                  )
                  .join('')}
              </div>`
            : '<p style="color:var(--ink-muted); margin:0;">No bookmarks yet. Tap the bookmark icon on any tradition card or lesson to save your favourites here.</p>'
        }
      </section>

      <section class="panel">
        <h2>Personal Study Notes (${noteEntries.length})</h2>
        ${
          noteEntries.length
            ? `<div class="symbol-list">
                ${noteEntries
                  .map(
                    (entry) => `
                  <a class="symbol-item" href="#/traditions/${encodeURIComponent(entry.tradition.id)}">
                    <strong>${esc(entry.tradition.title)}</strong>
                    <span>${esc(entry.text)}</span>
                  </a>
                `,
                  )
                  .join('')}
              </div>`
            : '<p style="color:var(--ink-muted); margin:0;">Add notes on any tradition page to keep family variations or reflections handy.</p>'
        }
      </section>
    </div>

    <div class="grid-2">
      <section class="panel">
        <h2>Recent Quiz Attempts</h2>
        ${
          state.quizHistory.length
            ? `<ul class="etiquette-list" style="list-style:none; padding-left:0;">
                ${state.quizHistory
                  .slice(0, 6)
                  .map(
                    (h) =>
                      `<li><strong>${h.score}/${h.total}</strong> (${Math.round((h.score / h.total) * 100)}%) — ${esc(h.region)} · <span style="color:var(--ink-muted)">${esc(h.date)}</span></li>`,
                  )
                  .join('')}
              </ul>`
            : '<p style="color:var(--ink-muted); margin:0;">Complete a quiz to track your scores here.</p>'
        }
      </section>

      <section class="panel">
        <h2>Settings & Account</h2>
        <p style="margin-top:0; color:var(--ink-muted); font-size:0.88rem;">Theme preference:</p>
        <div class="chip-row" style="margin-bottom:1.15rem">
          ${['system', 'light', 'dark']
            .map(
              (mode) =>
                `<button type="button" class="chip ${state.theme === mode ? 'active' : ''}" data-theme-mode="${mode}">${mode[0].toUpperCase() + mode.slice(1)}</button>`,
            )
            .join('')}
        </div>
        <div class="hero-actions">
          <button class="btn btn-secondary btn-sm" type="button" id="export-json">Export JSON</button>
          <a class="btn btn-secondary btn-sm" href="#/register">${account ? 'Switch account' : 'Register account'}</a>
          ${account ? '<button class="btn btn-danger btn-sm" type="button" id="remove-account">Remove account</button>' : ''}
          <button class="btn btn-danger btn-sm" type="button" id="reset-progress">Reset progress</button>
        </div>
      </section>
    </div>
  `;

  document.getElementById('view-saved-in-cat')?.addEventListener('click', () => {
    ui.librarySavedOnly = true;
    ui.libraryRegion = '';
    ui.libraryStage = '';
    ui.libraryCategory = '';
    ui.libraryQ = '';
    location.hash = '#/categories';
  });

  appEl.querySelectorAll('[data-bookmark-toggle]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleBookmark(btn.dataset.bookmarkToggle);
      renderNotebook();
    });
  });

  document.getElementById('dismiss-welcome')?.addEventListener('click', () => {
    ui.welcomeBanner = null;
    renderNotebook();
  });

  const editForm = document.getElementById('profile-edit-form');
  document.getElementById('toggle-edit-profile').addEventListener('click', () => {
    editForm.hidden = !editForm.hidden;
  });
  document.getElementById('cancel-edit-profile').addEventListener('click', () => {
    editForm.hidden = true;
  });
  editForm.addEventListener('submit', (e) => {
    e.preventDefault();
    state.profile = {
      displayName: document.getElementById('prof-name').value.trim(),
      bio: document.getElementById('prof-bio').value.trim(),
      favoriteRegion: document.getElementById('prof-region').value,
    };
    saveState();
    showToast('Profile updated!');
    renderNotebook();
  });

  appEl.querySelectorAll('[data-theme-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.theme = btn.dataset.themeMode;
      applyTheme();
      saveState();
      renderNotebook();
    });
  });

  document.getElementById('export-json').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `knotlore-notebook-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Notebook exported as JSON.');
  });

  document.getElementById('sign-out-btn')?.addEventListener('click', () => {
    performLogout({ redirectTo: '#/profile' });
  });

  document.getElementById('remove-account')?.addEventListener('click', () => {
    if (!window.confirm('Remove the local account profile from this device?')) return;
    ui.welcomeBanner = null;
    clearAccount();
    updateAuthControls();
    showToast('Local account removed.');
    renderNotebook();
  });

  document.getElementById('reset-progress').addEventListener('click', () => {
    if (!window.confirm('Reset all learned customs, bookmarks, notes, and quiz history?')) return;
    const keptTheme = state.theme;
    state = { ...defaultState(), theme: keptTheme };
    saveState();
    showToast('Progress cleared.');
    renderNotebook();
  });
}

function renderGuides() {
  setActiveNav('categories');
  const guides = bundle.ceremonyGuides || [];
  appEl.innerHTML = `
    <a class="back-link" href="#/categories">${icon('arrow-left')} Back to categories</a>
    <div class="section-header" style="margin-top:0.2rem">
      <div>
        <p class="eyebrow">Step-by-Step Ceremony Guides</p>
        <h1>Walk through complete wedding ceremonies</h1>
        <p>Clear phase-by-phase explanations covering what happens, why it matters, and how to participate respectfully as a guest.</p>
      </div>
    </div>

    <div class="grid-3">
      ${guides
        .map((g) => {
          const region = getRegion(g.regionId);
          return `
            <a class="card card-interactive media-card" href="#/guides/${encodeURIComponent(g.id)}" style="--accent:${esc(g.accent || region?.accent || 'var(--primary)')}">
              ${g.image ? `<div class="card-media"><img src="${esc(g.image)}" alt="${esc(g.title)}" loading="lazy" /></div>` : ''}
              <div class="media-card-body">
                <div class="tradition-card-meta">
                  ${region ? `<span class="tag accent">${esc(region.shortName)}</span>` : ''}
                  <span class="tag">${g.steps.length} steps</span>
                </div>
                <h3>${esc(g.title)}</h3>
                <p class="origin">${esc(g.totalDuration)}</p>
                <p class="desc">${esc(g.subtitle)}</p>
                <span class="link-more">Open walkthrough →</span>
              </div>
            </a>
          `;
        })
        .join('')}
    </div>
  `;
}

function renderGuideDetail(id) {
  setActiveNav('categories');
  const guides = bundle.ceremonyGuides || [];
  const guide = guides.find((g) => g.id === id);
  if (!guide) {
    appEl.innerHTML = `
      <div class="empty-state">
        <h2>Ceremony guide not found</h2>
        <p>That step-by-step walkthrough isn't available in this edition of KnotLore.</p>
        <a class="btn btn-primary" href="#/guides">View all guides</a>
      </div>
    `;
    return;
  }

  const region = getRegion(guide.regionId);
  const accent = guide.accent || region?.accent || 'var(--primary)';

  appEl.innerHTML = `
    <a class="back-link" href="#/guides">${icon('arrow-left')} All ceremony guides</a>

    <section class="detail-hero ${guide.image ? 'detail-hero-with-media' : ''}" style="--accent:${esc(accent)}">
      ${guide.image ? `<div class="detail-media"><img src="${esc(guide.image)}" alt="${esc(guide.title)}" /></div>` : ''}
      <div class="detail-hero-content">
        <div class="tradition-card-meta">
          ${region ? `<span class="tag accent">${esc(region.name)}</span>` : ''}
          <span class="tag">${guide.steps.length} steps</span>
          <span class="tag">${esc(guide.totalDuration)}</span>
        </div>
        <h1>${esc(guide.title)}</h1>
        <p style="font-size:1.02rem; margin:0.5rem 0 0.9rem;">${esc(guide.intro)}</p>
        <div class="detail-actions">
          <a class="btn btn-secondary btn-sm" href="#/categories">${icon('book')} Browse all customs</a>
          <a class="btn btn-primary btn-sm" href="#/quiz">${icon('spark')} Test your knowledge</a>
        </div>
      </div>
    </section>

    <section class="guide-timeline" aria-label="Step-by-step ceremony timeline" style="--accent:${esc(accent)}">
      ${guide.steps
        .map(
          (step, idx) => `
        <article class="timeline-step">
          <div class="timeline-marker" aria-hidden="true"><span>${idx + 1}</span></div>
          <div class="timeline-card">
            <div class="timeline-card-head">
              <div class="tradition-card-meta">
                <span class="tag accent">${esc(step.phase)}</span>
                ${step.duration ? `<span class="tag">${esc(step.duration)}</span>` : ''}
              </div>
              <h2>${esc(step.title)}</h2>
            </div>
            <div class="timeline-grid">
              <div class="timeline-block">
                <strong>What happens</strong>
                <p>${esc(step.whatHappens)}</p>
              </div>
              <div class="timeline-block">
                <strong>Why it matters</strong>
                <p>${esc(step.whyItMatters)}</p>
              </div>
              <div class="timeline-block timeline-cue">
                <strong>Guest cue</strong>
                <p>${esc(step.guestCue)}</p>
              </div>
            </div>
            ${
              step.traditionId && getTradition(step.traditionId)
                ? `<div style="margin-top:0.85rem"><a class="link-more" href="#/traditions/${encodeURIComponent(step.traditionId)}">Read full lesson: ${esc(getTradition(step.traditionId).title)} →</a></div>`
                : ''
            }
          </div>
        </article>
      `,
        )
        .join('')}
    </section>
  `;
}

function route() {
  if (!bundle) return;
  const hash = location.hash || '#/';
  if (hash === '#/' || hash === '#') {
    renderHome();
  } else if (hash === '#/about') {
    renderAbout();
  } else if (hash === '#/categories' || hash === '#/library') {
    renderLibrary();
  } else if (hash === '#/guides') {
    renderGuides();
  } else if (hash.startsWith('#/guides/')) {
    const id = decodeURIComponent(hash.slice('#/guides/'.length));
    renderGuideDetail(id);
  } else if (hash.startsWith('#/traditions/')) {
    const id = decodeURIComponent(hash.slice('#/traditions/'.length));
    renderDetail(id);
  } else if (hash === '#/compare') {
    renderCompare();
  } else if (hash === '#/quiz' || hash === '#/practice') {
    if (hash === '#/quiz') ui.practiceTab = 'quiz';
    renderPractice();
  } else if (hash === '#/login') {
    renderLogin();
  } else if (hash === '#/register') {
    renderRegister();
  } else if (hash === '#/profile' || hash === '#/notebook') {
    renderNotebook();
  } else {
    renderHome();
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
}

async function fetchBundle() {
  try {
    const res = await fetch('/api/bundle', { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    try {
      localStorage.setItem(STORAGE_BUNDLE, JSON.stringify(data));
    } catch {
      // ignore storage errors
    }
    return data;
  } catch (err) {
    const cached = localStorage.getItem(STORAGE_BUNDLE);
    if (cached) {
      syncStatus = 'Offline cache';
      return JSON.parse(cached);
    }
    throw err;
  }
}

async function bootstrap() {
  applyTheme();
  updateOnlineBadge();
  updateAuthControls();
  try {
    bundle = await fetchBundle();
    route();
    scheduleSync();
  } catch (err) {
    renderError(`Unable to load wedding customs data (${err.message}).`);
  }
}

function searchCatalog(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q || !bundle) return { traditions: [], guides: [], categories: [] };

  const traditions = bundle.traditions.filter((t) => {
    const region = getRegion(t.regionId);
    const category = getCategory(t.categoryId);
    const stage = getStage(t.stageId);
    const haystack = [
      t.title,
      t.origin,
      t.pronunciation,
      t.literalMeaning,
      t.summary,
      t.meaning,
      t.historicalOrigin || '',
      t.attireAndSetting || '',
      region?.name || '',
      category?.name || '',
      stage?.name || '',
      ...(t.traditionalElements || []),
      ...t.symbols.map((s) => `${s.item} ${s.meaning}`),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  const guides = (bundle.ceremonyGuides || []).filter((g) => {
    const text = [
      g.title,
      g.subtitle,
      g.intro,
      ...g.steps.map((s) => `${s.title} ${s.phase} ${s.whatHappens}`),
    ]
      .join(' ')
      .toLowerCase();
    return text.includes(q);
  });

  const categories = (bundle.categories || []).filter((c) => {
    const text = `${c.name} ${c.description} ${c.examples}`.toLowerCase();
    return text.includes(q);
  });

  return { traditions, guides, categories };
}

function renderGlobalSearchResults() {
  if (!searchResultsEl || !searchInputEl) return;
  const query = searchInputEl.value.trim();
  if (searchClearBtn) searchClearBtn.hidden = !query;
  searchActiveIndex = -1;

  if (!bundle) {
    searchResultsEl.innerHTML = '<div class="search-empty"><p>Loading wedding customs…</p></div>';
    return;
  }

  if (!query) {
    const suggested = bundle.traditions.slice(0, 4);
    searchResultsEl.innerHTML = `
      <div class="search-section">
        <p class="search-section-label">Popular Searches</p>
        <div class="chip-row">
          ${POPULAR_SEARCHES.map((term) => `<button type="button" class="chip" data-modal-term="${esc(term)}">${esc(term)}</button>`).join('')}
        </div>
      </div>
      <div class="search-section">
        <p class="search-section-label">Featured Customs</p>
        <div class="search-result-list">
          ${suggested
            .map((t) => {
              const region = getRegion(t.regionId);
              return `
                <a class="search-result-item" href="#/traditions/${encodeURIComponent(t.id)}" data-search-item>
                  ${t.image ? `<img class="search-thumb" src="${esc(t.image)}" alt="" />` : '<span class="search-thumb search-thumb-ph"></span>'}
                  <div class="search-result-copy">
                    <strong>${esc(t.title)}</strong>
                    <span>${esc(t.origin)} · ${esc(region?.shortName || '')}</span>
                  </div>
                  <span class="tag accent" style="--accent:${esc(region?.accent || 'var(--primary)')}">Custom</span>
                </a>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
    searchResultsEl.querySelectorAll('[data-modal-term]').forEach((btn) => {
      btn.addEventListener('click', () => {
        searchInputEl.value = btn.dataset.modalTerm;
        renderGlobalSearchResults();
        searchInputEl.focus();
      });
    });
    return;
  }

  const { traditions, guides, categories } = searchCatalog(query);
  const total = traditions.length + guides.length + categories.length;

  if (total === 0) {
    searchResultsEl.innerHTML = `
      <div class="search-empty">
        <h3>No matches for "${esc(query)}"</h3>
        <p>Try searching by custom name, culture, country, or symbol like "fire", "tea", "henna", or "rings".</p>
        <div class="chip-row" style="justify-content:center; margin-top:0.75rem">
          ${POPULAR_SEARCHES.slice(0, 4).map((term) => `<button type="button" class="chip" data-modal-term="${esc(term)}">${esc(term)}</button>`).join('')}
        </div>
      </div>
    `;
    searchResultsEl.querySelectorAll('[data-modal-term]').forEach((btn) => {
      btn.addEventListener('click', () => {
        searchInputEl.value = btn.dataset.modalTerm;
        renderGlobalSearchResults();
        searchInputEl.focus();
      });
    });
    return;
  }

  const parts = [];
  if (traditions.length) {
    parts.push(`
      <div class="search-section">
        <p class="search-section-label">Wedding Customs (${traditions.length})</p>
        <div class="search-result-list">
          ${traditions
            .slice(0, 8)
            .map((t) => {
              const region = getRegion(t.regionId);
              const cat = getCategory(t.categoryId);
              return `
                <a class="search-result-item" href="#/traditions/${encodeURIComponent(t.id)}" data-search-item>
                  ${t.image ? `<img class="search-thumb" src="${esc(t.image)}" alt="" />` : '<span class="search-thumb search-thumb-ph"></span>'}
                  <div class="search-result-copy">
                    <strong>${esc(t.title)}</strong>
                    <span>${esc(t.origin)}${cat ? ` · ${esc(cat.shortName)}` : ''}</span>
                  </div>
                  <span class="tag accent" style="--accent:${esc(region?.accent || 'var(--primary)')}">${esc(region?.shortName || 'Custom')}</span>
                </a>
              `;
            })
            .join('')}
        </div>
      </div>
    `);
  }

  if (guides.length) {
    parts.push(`
      <div class="search-section">
        <p class="search-section-label">Ceremony Walkthroughs (${guides.length})</p>
        <div class="search-result-list">
          ${guides
            .map(
              (g) => `
              <a class="search-result-item" href="#/guides/${encodeURIComponent(g.id)}" data-search-item>
                ${g.image ? `<img class="search-thumb" src="${esc(g.image)}" alt="" />` : '<span class="search-thumb search-thumb-ph"></span>'}
                <div class="search-result-copy">
                  <strong>${esc(g.title)}</strong>
                  <span>${g.steps.length} steps · ${esc(g.totalDuration)}</span>
                </div>
                <span class="tag">Guide</span>
              </a>
            `,
            )
            .join('')}
        </div>
      </div>
    `);
  }

  if (categories.length) {
    parts.push(`
      <div class="search-section">
        <p class="search-section-label">Categories (${categories.length})</p>
        <div class="search-result-list">
          ${categories
            .map(
              (c) => `
              <button type="button" class="search-result-item search-result-btn" data-search-cat="${esc(c.id)}" data-search-item>
                ${c.image ? `<img class="search-thumb" src="${esc(c.image)}" alt="" />` : '<span class="search-thumb search-thumb-ph"></span>'}
                <div class="search-result-copy">
                  <strong>${esc(c.name)}</strong>
                  <span>${esc(c.examples)}</span>
                </div>
                <span class="tag">${c.count} customs</span>
              </button>
            `,
            )
            .join('')}
        </div>
      </div>
    `);
  }

  searchResultsEl.innerHTML = parts.join('');
  searchResultsEl.querySelectorAll('[data-search-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.libraryCategory = btn.dataset.searchCat;
      ui.libraryRegion = '';
      ui.libraryStage = '';
      ui.libraryQ = '';
      closeSearchModal();
      location.hash = '#/categories';
    });
  });
}

function updateSearchActiveItem(items) {
  items.forEach((el, idx) => {
    const active = idx === searchActiveIndex;
    el.classList.toggle('is-active', active);
    if (active) el.scrollIntoView({ block: 'nearest' });
  });
}

function openSearchModal(initialQuery = '') {
  if (!searchModalEl || !searchInputEl) return;
  lastFocusedBeforeSearch = document.activeElement;
  searchModalEl.hidden = false;
  document.body.classList.add('modal-open');
  if (typeof initialQuery === 'string') {
    searchInputEl.value = initialQuery;
  }
  renderGlobalSearchResults();
  requestAnimationFrame(() => searchInputEl.focus());
}

function closeSearchModal() {
  if (!searchModalEl || searchModalEl.hidden) return;
  searchModalEl.hidden = true;
  document.body.classList.remove('modal-open');
  if (lastFocusedBeforeSearch && typeof lastFocusedBeforeSearch.focus === 'function') {
    lastFocusedBeforeSearch.focus();
  }
}

headerSearchBtn?.addEventListener('click', () => openSearchModal(''));
searchCloseBtn?.addEventListener('click', () => closeSearchModal());
searchClearBtn?.addEventListener('click', () => {
  if (!searchInputEl) return;
  searchInputEl.value = '';
  renderGlobalSearchResults();
  searchInputEl.focus();
});

searchModalEl?.addEventListener('click', (e) => {
  if (e.target === searchModalEl) closeSearchModal();
});

searchResultsEl?.addEventListener('click', (e) => {
  const link = e.target.closest('a[data-search-item]');
  if (link) closeSearchModal();
});

searchInputEl?.addEventListener('input', () => renderGlobalSearchResults());

searchViewAllBtn?.addEventListener('click', () => {
  ui.libraryQ = searchInputEl?.value.trim() || '';
  ui.libraryRegion = '';
  ui.libraryStage = '';
  ui.libraryCategory = '';
  closeSearchModal();
  if (location.hash === '#/categories') renderLibrary();
  else location.hash = '#/categories';
});

document.addEventListener('keydown', (e) => {
  const isModK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
  const targetTag = (e.target?.tagName || '').toLowerCase();
  const isTypingField = targetTag === 'input' || targetTag === 'textarea' || targetTag === 'select';

  if (isModK) {
    e.preventDefault();
    if (searchModalEl && !searchModalEl.hidden) closeSearchModal();
    else openSearchModal('');
    return;
  }

  if (e.key === '/' && !isTypingField && searchModalEl?.hidden) {
    e.preventDefault();
    openSearchModal('');
    return;
  }

  // Interactive Quiz keyboard shortcuts (1-4 to pick, Enter to advance)
  if (
    searchModalEl?.hidden &&
    !isTypingField &&
    (location.hash === '#/quiz' || location.hash === '#/practice') &&
    ui.practiceTab === 'quiz' &&
    ui.quizSession &&
    !ui.quizSession.finished
  ) {
    if (ui.quizSession.selected === null && ['1', '2', '3', '4'].includes(e.key)) {
      const idx = Number(e.key) - 1;
      const optBtn = appEl.querySelector(`[data-opt="${idx}"]`);
      if (optBtn) {
        e.preventDefault();
        optBtn.click();
        return;
      }
    } else if (ui.quizSession.selected !== null && e.key === 'Enter') {
      const nextBtn = document.getElementById('next-question');
      if (nextBtn) {
        e.preventDefault();
        nextBtn.click();
        return;
      }
    }
  }

  if (!searchModalEl || searchModalEl.hidden) return;

  if (e.key === 'Escape') {
    e.preventDefault();
    closeSearchModal();
    return;
  }

  const items = Array.from(searchResultsEl?.querySelectorAll('[data-search-item]') || []);
  if (!items.length) return;

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    searchActiveIndex = (searchActiveIndex + 1) % items.length;
    updateSearchActiveItem(items);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    searchActiveIndex = (searchActiveIndex - 1 + items.length) % items.length;
    updateSearchActiveItem(items);
  } else if (e.key === 'Enter' && searchActiveIndex >= 0 && items[searchActiveIndex]) {
    e.preventDefault();
    items[searchActiveIndex].click();
  }
});

headerLogoutBtn?.addEventListener('click', () => {
  performLogout({ redirectTo: '#/login' });
});

themeToggleBtn.addEventListener('click', () => {
  const current = resolveTheme(state.theme);
  state.theme = current === 'dark' ? 'light' : 'dark';
  applyTheme();
  saveState();
});

window.addEventListener('hashchange', route);
window.addEventListener('online', () => {
  updateOnlineBadge();
  scheduleSync();
});
window.addEventListener('offline', updateOnlineBadge);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

bootstrap();
