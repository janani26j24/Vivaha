# Vivaha backend

Node.js + Express REST API, JSON-file progress store, and static host for the PWA in `../frontend/pwa/`.

```powershell
# from the repository root
npm install
npm start            # http://127.0.0.1:8080
npm run dev          # restart on file changes
npm test             # API and static-hosting tests
npm run test:e2e     # Playwright browser tests
npm run screenshots  # recapture assets/screenshots/
npm run export-data  # regenerate src/data/*.json from frontend/flutter/lib/data/*.dart
```

## Layout

```text
backend/
  src/
    server.js           Entry point: reads PORT / HOST, starts listening
    app.js              createApp(): Express factory for routes, static hosting, errors
    catalog.js          Content loading and filtering helpers
    quiz.js             Shuffled question picking
    progress-store.js   JSON-file persistence and summary stats
    routes/             customs.js, quiz.js, progress.js
    data/               Generated customs.json and quiz_questions.json
  test/api.test.js      API and static-host tests (node:test)
  e2e/app.test.mjs      Browser flows: learn, explore, detail, quiz, progress, offline, mobile
  scripts/              export-data.mjs, capture-screenshots.mjs
  storage/              Runtime quiz results (git-ignored)
```

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8080` | Port to listen on |
| `HOST` | `127.0.0.1` | Interface to bind (`0.0.0.0` for devices on your network) |
| `VIVAHA_WEB_DIR` | `frontend/pwa` | Frontend directory served at `/` |
| `VIVAHA_FRONTEND_DIR` | — | Fallback override, e.g. a Flutter web build |
| `VIVAHA_PROGRESS_FILE` | `backend/storage/progress.json` | Saved quiz results |
| `CHROME_PATH` | auto-detected | Browser used by E2E and screenshot scripts |

See the repository root [`README.md`](../README.md) for the API reference, feature list, and verification status.
