# Vivaha — Wedding Customs

**Vivaha** (Sanskrit for "marriage") is a learning app for wedding customs, rituals and etiquette from cultures around the world. The repository has two parts:

```text
Vivaha/
  frontend/   Flutter app (Material 3, offline-first) — Android + web targets
  backend/    Node.js + Express REST API and static host for the web build
```

| Part | Stack | Docs |
|---|---|---|
| `frontend/` | Flutter 3.22+ / Dart 3.4+, `shared_preferences` | [`frontend/README.md`](frontend/README.md) |
| `backend/` | Node.js 20+ (tested on 26), Express 5, zero-dependency JSON file store | this file |

The Flutter app bundles all of its content and keeps progress on the device, so it works without the backend. The backend mirrors the same content as JSON over REST and serves the compiled Flutter web build at `/`.

---

## Backend

```powershell
cd backend
npm install
npm start            # http://127.0.0.1:8080
npm run dev          # same, restarting on file changes (node --watch)
npm test             # node --test, 15 API tests
npm run export-data  # regenerate src/data/*.json from frontend/lib/data/*.dart
```

### Configuration

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8080` | Port the API listens on |
| `HOST` | `127.0.0.1` | Interface to bind (use `0.0.0.0` to reach it from a phone on your network) |
| `VIVAHA_PROGRESS_FILE` | `backend/storage/progress.json` | Where saved quiz results are persisted (git-ignored) |
| `VIVAHA_FRONTEND_DIR` | `frontend/build/web` | Compiled web build to host statically |

### Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Service status and content counts |
| `GET` | `/api/meta` | Regions, categories and counts per region |
| `GET` | `/api/customs` | All 32 customs. Optional filters: `region`, `category`, `q` (case-insensitive search). `region=All regions` / `category=All categories` mean no filter |
| `GET` | `/api/customs/:id` | One custom with meaning, how it is practiced, etiquette and related ids (`404` if unknown) |
| `GET` | `/api/quiz/questions` | Up to 5 shuffled questions. Optional `region`, `count` (1–20) |
| `GET` | `/api/progress/quiz-results` | `{ summary: { attempts, bestPercent, averagePercent }, results: [...] }` newest first |
| `POST` | `/api/progress/quiz-results` | Record `{ score, total, region? }`; returns `201` with `{ id, score, total, percent, region, completedAt }` |
| `DELETE` | `/api/progress/quiz-results` | Clear saved results (`204`) |

Errors are JSON: `{ "error": "..." }` with `400` for invalid input, `404` for unknown ids/routes and `413` for oversized bodies.

```powershell
# examples
Invoke-RestMethod http://127.0.0.1:8080/api/customs?region=Europe
Invoke-RestMethod http://127.0.0.1:8080/api/quiz/questions?region=Pacific&count=2
Invoke-RestMethod -Method Post http://127.0.0.1:8080/api/progress/quiz-results `
  -ContentType 'application/json' -Body '{"score":4,"total":5,"region":"Europe"}'
```

### Static hosting

When `frontend/build/web` exists (create it with `flutter build web` inside `frontend/`), the backend serves it at `/` and falls back to `index.html` for client-side routes. Unknown `/api/*` paths still return JSON `404`s. Without a build, `/` returns a short plain-text note explaining how to build the frontend.

### Source layout

```text
backend/
  package.json
  scripts/
    export-data.mjs       Dart content -> JSON exporter with integrity checks
  src/
    server.js             Entry point: reads PORT/HOST, listens
    app.js                createApp(): Express app factory (routes, static, errors)
    catalog.js            Loads customs.json/quiz_questions.json, filtering helpers
    quiz.js               Shuffled question picking
    progress-store.js     ProgressStore: JSON file persistence, summary stats
    routes/
      customs.js          /api/customs
      quiz.js             /api/quiz
      progress.js         /api/progress
    data/
      customs.json        Generated from frontend/lib/data/customs_data.dart
      quiz_questions.json Generated from frontend/lib/data/quiz_data.dart
  test/
    api.test.js           15 node:test cases covering all routes and static hosting
  storage/                Runtime quiz results (git-ignored)
```

### Content data

`src/data/*.json` is generated from the Dart data files in `frontend/lib/data/` by `npm run export-data`. That keeps the offline Flutter content and the API in sync from one source of truth; edit the Dart files, then re-run the exporter. The script checks duplicate ids, option counts, `correctIndex` bounds and related/custom references before writing.

---

## Verification status

| Area | Status |
|---|---|
| Backend | `npm install` done; **15/15 tests pass** on Node v26.15.0 (`node --test`); server smoke-tested with `GET /api/health`, `/api/customs?region=Europe`, `/api/quiz/questions`, `/` |
| Frontend | **Not verified**: this machine has no Flutter/Dart SDK, so `flutter pub get`, `flutter analyze`, `flutter test` and builds have not been run and `frontend/android/` is not generated |
| Static hosting with a real build | Not exercised with a compiled Flutter bundle (no Flutter SDK); covered by tests with a placeholder `index.html` |

To finish the frontend setup on a machine with Flutter (see [`frontend/README.md`](frontend/README.md)):

```powershell
cd frontend
flutter create . --platforms=android,web
flutter pub get
flutter analyze
flutter test
flutter build web
```

Then start the backend and open `http://127.0.0.1:8080/`.
