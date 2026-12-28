# RitualAtlas

An offline-first learning app for wedding customs, symbols and guest etiquette around the world.
Explore 40 rituals from 8 regions, follow 8 guided journeys, practise with flashcard decks and keep
your progress on your own device.

Zero build step, zero runtime dependencies: a small Node.js HTTP server serves the API and a vanilla
HTML/CSS/JS progressive web app.

![RitualAtlas home](assets/screenshots/01-home.png)

## Features

- **Atlas with three lenses** — search and filter 40 rituals (by region and category), browse 8 guest
  etiquette guides (48 do/don't tips) and look up 33 glossary terms.
- **Ritual handbooks** — every ritual has a plain-language guide (what it is, how it's done, why it
  matters), guest tips, related rituals, a matching journey and key terms. Bookmark rituals or mark
  them as learned.
- **Guided journeys** — 8 ordered paths, one per region (4–5 steps each). Mark steps learned to
  complete a journey.
- **Practice cards** — four decks: *Smart mix* (needs-review first, then unseen, up to 12 cards),
  *Needs review*, *Full atlas* and a single-card session started from any ritual page. Flip with
  click/Space/Enter, grade with the buttons or `1` (Again) / `2` (Got it), and review a session summary.
- **Progress dashboard** — learned/mastered counts, streak, earned badges, region breakdown, saved
  rituals and session history. Progress is stored locally in `localStorage` and mirrored to the
  server when online.
- **Works offline** — a service worker pre-caches the app shell; the atlas payload and progress are
  cached so the app keeps working without a network connection and syncs back when you reconnect.
- **Accessible and responsive** — keyboard-friendly navigation, focus states, reduced-motion
  support, light/dark/system themes, a mobile bottom navigation bar and a hash-based router.
- **Friendly failure** — a "can't open the atlas" screen with retry, and a fallback to the last
  cached atlas payload if the network is unavailable.
- **Clear navigation** — Home, About, Categories, Quiz and Profile links in the top bar (and bottom
  bar on mobile), with an About page explaining the project and how to explore it.

## Quick start

Requires **Node.js 20 or newer** on Windows, macOS or Linux.

```sh
npm install      # also installs the backend dev dependencies (playwright-core)
npm start        # http://127.0.0.1:8080
```

`npm run dev` starts the server with `node --watch` for development.

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8080` | HTTP port |
| `HOST` | `127.0.0.1` | Interface to bind |
| `RITUALATLAS_PROGRESS_FILE` | `backend/storage/progress.json` | Progress snapshot store |
| `RITUALATLAS_WEB_DIR` | `frontend/pwa` | Static web root |
| `CHROME_PATH` | auto-detected | Browser used by E2E tests and screenshots |

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Run the app at `http://127.0.0.1:8080` |
| `npm run dev` | Same, restarting on server file changes |
| `npm test` | Backend content + API tests (50 tests, no browser needed) |
| `npm run test:e2e` | 13 end-to-end browser tests (Playwright driving system Chrome/Edge) |
| `npm run screenshots` | Regenerate the 12 screenshots in `assets/screenshots/` |
| `npm run icons` | Regenerate `icon-192.png` and `icon-512.png` |

`playwright-core` does not download a browser: the E2E and screenshot scripts look for an installed
Chrome or Edge (set `CHROME_PATH` if yours is elsewhere).

## Project structure

```
RitualAtlas/
├── package.json                 # root scripts (delegates to backend)
├── assets/screenshots/          # 12 captured app screenshots
├── backend/
│   ├── src/
│   │   ├── server.js            # entry point (PORT/HOST)
│   │   ├── app.js               # createApp(): API routes + static file server
│   │   ├── content.js           # loads and validates the data files
│   │   ├── progress-store.js    # JSON file store for progress snapshots
│   │   └── data/                # content: regions, categories, customs/, journeys,
│   │                            #          glossary, etiquette
│   ├── test/                    # node:test unit/API tests
│   ├── e2e/app.test.mjs         # Playwright end-to-end tests
│   └── scripts/                 # generate-icons.mjs, capture-screenshots.mjs
└── frontend/pwa/
    ├── index.html               # app shell, SVG icon sprite, theme bootstrapping
    ├── styles.css               # design system, responsive + dark theme
    ├── app.js                   # router, views, state, progress, sync, SW registration
    ├── sw.js                    # service worker (shell + API cache)
    ├── manifest.webmanifest
    └── icons/
```

## How it works

### Routes

Hash-based client routes: `#/` (Home), `#/about`, `#/atlas`, `#/regions/:id`, `#/customs/:id`,
`#/journeys`, `#/journeys/:id`, `#/practice`, `#/progress`. The navigation bar labels them Home,
About, Categories, Quiz and Profile. Unknown routes show a friendly "off the map" screen.

### Content

All content lives in `backend/src/data/`: one JSON file per region under `customs/`, plus
`regions.json`, `categories.json`, `journeys.json`, `glossary.json` and `etiquette.json`. The
server loads the data once at startup, validates it (ids, references, journey steps, cross-links)
and exposes it through the API. The frontend fetches `/api/atlas` and renders everything from that
payload. Run `npm test` after editing content to catch broken references.

### Local state

| `localStorage` key | Contents |
| --- | --- |
| `ritualatlas.progress.v1` | theme, learned/bookmarked ids, practice cards, sessions, streak |
| `ritualatlas.data.v1` | last atlas payload (offline/failure fallback) |
| `ritualatlas.device.v1` | random device id used for server snapshots |

Resetting progress from the Progress page clears local learning data (keeping the theme and device
id), pushes a zeroed snapshot to the server and keeps the streak/cards consistent.

### Offline and sync

`sw.js` precaches the app shell (cache-first for static assets) and keeps the latest `/api/*`
responses (network-first with cache fallback).
The UI shows an **Offline** chip while disconnected. Learning actions are saved locally immediately;
when online, the app debounces a snapshot to `POST /api/progress` and shows its sync state on the
Progress page. Failed or offline posts are retried on reconnect. Nothing is posted while offline.

### API

| Method | Route | Returns |
| --- | --- | --- |
| GET | `/api/health` | status + counts |
| GET | `/api/meta` | name, counts, region/category summaries |
| GET | `/api/atlas` | full atlas payload used by the frontend |
| GET | `/api/regions` | all region summaries |
| GET | `/api/regions/:id` | region detail (rituals, etiquette, journey, glossary) |
| GET | `/api/customs?region=&category=&q=` | filtered ritual list |
| GET | `/api/customs/:id` | ritual detail with related items |
| GET | `/api/journeys` | journey list with step counts |
| GET | `/api/journeys/:id` | journey with ordered steps |
| GET | `/api/glossary?region=&q=` | filtered glossary terms |
| GET | `/api/etiquette` | all guest etiquette guides |
| GET | `/api/progress` | stored snapshots (all devices) |
| POST | `/api/progress` | record a snapshot; body `{deviceId, learned, mastered, journeysCompleted, streak}` (counts, not arrays) |
| DELETE | `/api/progress` | clear all stored snapshots |

Snapshots are validated (device id `^[A-Za-z0-9_-]{8,64}$`, counts within sensible bounds, 32 KB
body limit) and written atomically to `backend/storage/progress.json` by default; the storage
folder is gitignored. Responses are JSON; errors use `{ "error": "message" }` with 400, 404, 405
or 413 statuses.

## Testing

```sh
npm test            # content validation + API/static server tests (50 tests)
npm run test:e2e    # 13 browser tests: nav, views, filters, practice, sync, offline, mobile, errors
```

The E2E suite uses `node:test` + `playwright-core` against system Chrome/Edge. It covers the
primary navigation and About page, the home page, atlas search/filter/lenses, ritual detail
persistence across reloads, region pages, journey
completion with server sync, keyboard-driven practice sessions and summaries, single-card practice,
progress/theme/reset flows, service-worker offline support with reconnect sync, the mobile layout,
deep links, and fatal-error retry with cached fallback. Set `CHROME_PATH` if no browser is found.

## Screenshots

| | |
| --- | --- |
| ![Atlas](assets/screenshots/02-atlas.png) | ![Region](assets/screenshots/03-region.png) |
| ![Ritual detail](assets/screenshots/04-ritual-detail.png) | ![Journeys](assets/screenshots/05-journeys.png) |
| ![Journey detail](assets/screenshots/06-journey-detail.png) | ![Practice setup](assets/screenshots/07-practice.png) |
| ![Practice card](assets/screenshots/08-practice-card.png) | ![Practice summary](assets/screenshots/09-practice-summary.png) |
| ![Progress](assets/screenshots/10-progress.png) | ![Mobile home](assets/screenshots/11-mobile-home.png) |
| ![Dark home](assets/screenshots/12-dark-home.png) | |

## Notes

- RitualAtlas is an educational overview. Wedding traditions vary within every region, community
  and family — treat the guides as a starting point for curiosity and respect, not a rulebook.
- The server is designed for local/personal use (no accounts or auth); progress snapshots are
  keyed by a random per-browser device id.
