# KnotLore Backend

Zero-dependency Node.js REST API, atomic JSON progress store, and static host for the PWA in `../frontend/pwa/`.

## Commands

```powershell
# from backend/
npm start            # start server on http://127.0.0.1:8080
npm run dev          # restart on file changes (node --watch)
npm test             # run API + catalog + static-hosting tests (node:test)
npm run validate-data # verify JSON datasets and cross-references
```

## Layout

```text
backend/
├── package.json
├── .gitignore
├── README.md
├── src/
│   ├── server.js            # Entrypoint: reads PORT and HOST
│   ├── app.js               # createApp(): route dispatch, static serving, errors
│   ├── catalog.js           # Dataset loader, validator, search & compare helpers
│   ├── progress-store.js    # Atomic JSON file persistence & snapshot validation
│   ├── routes/
│   │   ├── content.js       # Read-only catalog & compare API routes
│   │   └── progress.js      # Device progress snapshot API routes
│   └── data/                # regions, stages, traditions, quizzes, scenarios
├── scripts/
│   └── validate-data.mjs    # Standalone content integrity checker
├── test/
│   └── app.test.js          # node:test suite
└── storage/                 # Runtime progress.json (git-ignored)
```

## Environment Variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8080` | HTTP listening port |
| `HOST` | `127.0.0.1` | Interface to bind |
| `KNOTLORE_WEB_DIR` | `frontend/pwa` | Static frontend root served at `/` |
| `KNOTLORE_PROGRESS_FILE` | `backend/storage/progress.json` | Persisted progress snapshots |
