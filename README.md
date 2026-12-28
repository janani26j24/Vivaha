# Vivaha — Wedding Customs

**Vivaha** (Sanskrit for "marriage") is a learning app for wedding customs, rituals and etiquette from cultures around the world. It is made for couples planning a wedding, guests preparing to attend one, students, and anyone curious about how different communities celebrate marriage.

The project is split into a `frontend/` and a `backend/`, with screenshots and root scripts at the top level:

```text
Vivaha/
  frontend/
    pwa/        Installable offline-first web app (HTML, CSS, vanilla JS — no build step)
    flutter/    Optional Flutter client for Android and web (requires the Flutter SDK)
  backend/      Node.js + Express REST API, JSON progress store, static host for frontend/pwa/
  assets/       Captured app screenshots in assets/screenshots/
  package.json  Root scripts: start, dev, test, test:e2e, screenshots, export-data
```

| Part | Stack | Docs |
|---|---|---|
| `frontend/pwa/` + `backend/` | Node.js 20+ (tested on 26), Express 5, service worker + localStorage | this file, [`frontend/README.md`](frontend/README.md), [`backend/README.md`](backend/README.md) |
| `frontend/flutter/` | Flutter 3.22+ / Dart 3.4+, `shared_preferences` | [`frontend/flutter/README.md`](frontend/flutter/README.md) |

---

## Features

- **Learn** — daily "custom of the day", a continue-learning card, category shortcuts and a day streak.
- **Explore** — search all 32 customs by title, culture, region or summary, with region and category filters.
- **Custom detail** — meaning, how it is practiced, etiquette, related customs, bookmark and "mark as learned".
- **Quiz** — pick a region or mix all regions, answer up to 5 questions, get an explanation after every answer, then review the round.
- **Progress** — learned customs, bookmarks, day streak, best quiz score, recent attempts, saved customs and reset.
- **Offline-first PWA** — installable, service-worker cached, progress in `localStorage`, theme (system / light / dark) remembered on the device.
- **No login, no ads.** All 32 customs from 7 regions and 26 quiz questions work without an account.

Screenshots: [`01-learn.png`](assets/screenshots/01-learn.png), [`02-explore.png`](assets/screenshots/02-explore.png), [`03-custom-detail.png`](assets/screenshots/03-custom-detail.png), [`04-quiz.png`](assets/screenshots/04-quiz.png), [`05-progress.png`](assets/screenshots/05-progress.png), [`06-mobile.png`](assets/screenshots/06-mobile.png).

---

## Quick start

Requires Node.js 20 or newer. From the repository root:

```powershell
npm install          # installs backend dependencies (Express, Playwright Core)
npm start            # http://127.0.0.1:8080
npm run dev          # same, restarting on file changes (node --watch)
```

Open `http://127.0.0.1:8080/` in a browser. The API shares the same origin, so no separate frontend server is needed.

> On Windows machines where PowerShell blocks `npm.ps1`, use `npm.cmd` in place of `npm`.

### Scripts

| Script | What it does |
|---|---|
| `npm start` | Start the Express API and web app host |
| `npm run dev` | Start with auto-restart on file changes |
| `npm test` | Run the 17 API and static-hosting tests (`node --test`) |
| `npm run test:e2e` | Run the 7 Playwright browser tests (needs Chrome or Edge installed) |
| `npm run screenshots` | Recapture the six screenshots in `assets/screenshots/` |
| `npm run export-data` | Regenerate `backend/src/data/*.json` from `frontend/flutter/lib/data/*.dart` |

### Configuration

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8080` | Port the server listens on |
| `HOST` | `127.0.0.1` | Interface to bind (use `0.0.0.0` to reach it from a phone on your network) |
| `VIVAHA_WEB_DIR` | `frontend/pwa/` | Web app directory served at `/` |
| `VIVAHA_FRONTEND_DIR` | — | Fallback web directory override (for example a Flutter web build) |
| `VIVAHA_PROGRESS_FILE` | `backend/storage/progress.json` | Where saved quiz results are persisted (git-ignored) |
| `CHROME_PATH` | auto-detected | Browser executable used by the test and screenshot scripts |

### API

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Service status and content counts |
| `GET` | `/api/meta` | Regions, categories and counts per region |
| `GET` | `/api/customs` | All 32 customs. Optional filters: `region`, `category`, `q` |
| `GET` | `/api/customs/:id` | One custom with meaning, practice, etiquette and related ids (`404` if unknown) |
| `GET` | `/api/quiz/bank` | The full question bank, used by the web app for offline caching |
| `GET` | `/api/quiz/questions` | Up to 5 shuffled questions. Optional `region`, `count` (1–20) |
| `GET` | `/api/progress/quiz-results` | `{ summary, results }`, newest first |
| `POST` | `/api/progress/quiz-results` | Record `{ score, total, region? }`; returns `201` |
| `DELETE` | `/api/progress/quiz-results` | Clear saved server-side results (`204`) |

Errors are JSON: `{ "error": "..." }` with `400` for invalid input, `404` for unknown ids/routes and `413` for oversized bodies.

```powershell
Invoke-RestMethod http://127.0.0.1:8080/api/customs?region=Europe
Invoke-RestMethod http://127.0.0.1:8080/api/quiz/questions?region=Pacific&count=2
Invoke-RestMethod -Method Post http://127.0.0.1:8080/api/progress/quiz-results `
  -ContentType 'application/json' -Body '{"score":4,"total":5,"region":"Europe"}'
```

### Static hosting and offline behaviour

- `frontend/pwa/` is served at `/`; extensionless GET requests accepting HTML fall back to `index.html` for client-side routes such as `/explore`, `/quiz` and `/customs/:id`.
- Missing static assets return a real `404` instead of the app shell.
- `frontend/pwa/sw.js` is served with `Cache-Control: no-cache` so updates roll out; the service worker precaches the shell and icons and caches API responses for offline use.
- Progress is kept in `localStorage` under `vivaha.progress.v1`. Quiz results can also sync to the backend, with the server store acting as a mirror.

### Source layout

```text
frontend/
  README.md               Frontend overview
  pwa/                    Default web app
    index.html            App shell, SVG icon sprite, inline theme bootstrap
    styles.css            Responsive Material-inspired design system, light + dark
    app.js                Router, views, state, progress store, API sync, service worker
    sw.js                 Offline cache and navigation fallback
    manifest.webmanifest  Installable PWA metadata and shortcuts
    icons/                Favicon and 192/512 app icons
  flutter/                Optional Flutter client
    lib/, test/, web/, pubspec.yaml, README.md

backend/
  README.md               Backend overview
  src/
    server.js             Entry point: reads PORT/HOST, listens
    app.js                createApp(): Express app factory (routes, static, errors)
    catalog.js            Loads customs.json / quiz_questions.json, filtering helpers
    quiz.js               Shuffled question picking
    progress-store.js     ProgressStore: JSON file persistence and summary stats
    routes/               customs.js, quiz.js, progress.js
    data/                 Generated JSON content
  test/api.test.js        17 node:test cases covering all routes and static hosting
  e2e/app.test.mjs        7 Playwright flows across desktop, mobile and offline mode
  scripts/
    export-data.mjs       Dart content -> JSON exporter with integrity checks
    capture-screenshots.mjs  Real browser captures for assets/screenshots/
  storage/                Runtime quiz results (git-ignored)
```

### Content data

`backend/src/data/*.json` and `frontend/flutter/lib/data/*.dart` hold the same material. `npm run export-data` regenerates the JSON from the Dart files and checks duplicate ids, option counts, `correctIndex` bounds and related-custom references before writing. The web app loads content from the API at runtime and caches it for offline use.

---

## Flutter client

`frontend/flutter/` contains a Material 3 Flutter implementation of the same app, with bundled content, `shared_preferences` persistence and widget/unit tests. It is an alternative native client and is not served by default.

```powershell
cd frontend/flutter
flutter create . --platforms=android,web   # generates android/ once
flutter pub get
flutter run -d chrome --web-port=8080
flutter analyze
flutter test
```

See [`frontend/flutter/README.md`](frontend/flutter/README.md) for details. To host a compiled Flutter web build through the backend instead of `frontend/pwa/`, run `flutter build web` and set `VIVAHA_FRONTEND_DIR` to that build directory.

---

## Verification status

| Area | Status |
|---|---|
| API + static host | **17/17 tests pass** (`npm test`, Node v26.15.0); live smoke test returned `200` for `/` and `/sw.js` with health `{ status: "ok", customs: 32, quizQuestions: 26 }` |
| Browser E2E | **7/7 tests pass** (`npm run test:e2e`): learn, explore, detail, quiz, progress, offline service worker, mobile layout |
| Screenshots | 6 real browser captures in `assets/screenshots/` via `npm run screenshots` |
| Flutter client | **Not verified**: no Flutter/Dart SDK on this machine, so `flutter analyze`, `flutter test` and release builds have not been run and `android/` is not generated |
