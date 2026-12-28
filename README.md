# KnotLore

An offline-first learning app for exploring wedding customs, rituals, symbolism, and guest etiquette from cultures around the world. Split cleanly into **`frontend/`** and **`backend/`**, with zero external runtime dependencies.

## Project Structure

```text
KnotLore/
├── package.json                 # Root scripts delegating to frontend/ and backend/
├── .gitignore
├── README.md
├── assets/
│   └── screenshots/             # Reserved for app screenshots
├── backend/                     # Node.js HTTP API, progress store & static host
│   ├── package.json
│   ├── .gitignore
│   ├── README.md
│   ├── scripts/
│   │   └── validate-data.mjs    # Standalone dataset integrity checker
│   ├── src/
│   │   ├── server.js            # HTTP entrypoint (PORT / HOST)
│   │   ├── app.js               # createApp() dispatcher + static server + security headers
│   │   ├── catalog.js           # Data loader, validator, search & compare helpers
│   │   ├── progress-store.js    # Atomic JSON snapshot store
│   │   ├── routes/
│   │   │   ├── content.js       # /api/health, /bundle, /regions, /stages, /traditions, /compare, /quizzes, /scenarios
│   │   │   └── progress.js      # /api/progress (GET, POST, DELETE)
│   │   └── data/                # regions, stages, traditions, quizzes, scenarios
│   └── test/
│       └── app.test.js          # node:test suite
└── frontend/                    # Installable offline-first PWA (no build step)
    ├── package.json
    ├── README.md
    └── pwa/
        ├── index.html           # Shell, SVG icon sprite, theme bootstrap
        ├── styles.css           # Light + dark responsive editorial design system
        ├── app.js               # Hash router, all views, quiz/scenarios, compare, notes, sync
        ├── sw.js                # Offline service worker
        ├── manifest.webmanifest
        └── icon.svg
```

| Part | Stack | Docs |
| --- | --- | --- |
| `backend/` | Node.js 20+, built-in `http`, atomic JSON store, `node:test` | [`backend/README.md`](backend/README.md) |
| `frontend/pwa/` | Vanilla HTML/CSS/ES modules, service worker, `localStorage` | [`frontend/README.md`](frontend/README.md) |

## Features

- **Discover** — Daily featured tradition, ceremony-stage quick filters, regional guides, and live learning progress with day streak.
- **Tradition Library** — Search and filter **24 wedding customs** across **6 global regions** and **5 ceremony stages**, with grid and compact index views.
- **Rich Tradition Lessons** — Phonetic pronunciation, step-by-step ritual sequence, symbolism breakdown, do/avoid guest etiquette, cultural nuance notes, bookmarks, learned status, and **personal study notes**.
- **Compare Side-by-Side** — Pick any two customs to compare region, stage, core meaning, symbols, etiquette, and family roles.
- **Practice & Scenarios** — Switch between **Knowledge Quiz** (18 questions with instant explanations, filterable by region) and **Guest Etiquette Scenarios** (8 real-world "You're invited to…" situations).
- **Notebook & Progress** — Learned count, streak, earned badges, saved bookmarks, study notes, quiz history, light/dark/system theme, JSON export, and reset.
- **Offline-first PWA** — Service worker caches the app shell and `/api/bundle` payload so learning continues offline; progress persists in `localStorage` and mirrors to the server when online.

## Quick Start

Requires **Node.js 20+**. From the repository root:

```powershell
cd c:\MyApp\KnotLore
npm start            # http://127.0.0.1:8080
npm run dev          # auto-restart on backend file changes
npm run check        # check frontend syntax + validate datasets + run backend tests
```

| Script | What it runs |
| --- | --- |
| `npm start` | Starts `backend/src/server.js` serving both the API and `frontend/pwa/` |
| `npm run dev` | Starts the backend with `node --watch` |
| `npm test` | Runs backend tests (`npm --prefix backend test`) |
| `npm run validate-data` | Validates JSON datasets and cross-references |
| `npm run check:frontend` | Syntax-checks `frontend/pwa/app.js` and `frontend/pwa/sw.js` |
| `npm run check` | Runs frontend check, data validation, and backend tests |

## API Endpoints

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health status and content counts |
| `GET` | `/api/bundle` | Full dataset payload for the PWA |
| `GET` | `/api/regions` | All 6 cultural regions with counts |
| `GET` | `/api/stages` | All 5 ceremony stages with counts |
| `GET` | `/api/traditions?region=&stage=&q=` | Filtered list of wedding traditions |
| `GET` | `/api/traditions/:id` | Single tradition detail with related traditions (`404` if not found) |
| `GET` | `/api/compare?left=&right=` | Side-by-side comparison payload for two traditions |
| `GET` | `/api/quizzes?region=` | Knowledge quiz questions (optionally filtered by region) |
| `GET` | `/api/scenarios` | Real-world guest etiquette scenarios |
| `GET` | `/api/progress` | Stored device progress snapshots |
| `POST` | `/api/progress` | Save a validated progress snapshot `{ deviceId, learned, bookmarked, notesCount, quizAttempts, bestScorePct, streak }` |
| `DELETE` | `/api/progress` | Clear stored server-side snapshots |

## Notes

Wedding traditions vary widely across countries, regions, faiths, and individual families. KnotLore offers respectful educational overviews as a starting point for curiosity and thoughtful guest etiquette.
