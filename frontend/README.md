# KnotLore Frontend

Installable, offline-first Progressive Web App (HTML, CSS, vanilla ES modules — no bundler or build step required) served by `../backend/`.

## Layout

```text
frontend/
├── package.json             # syntax-check script
├── README.md
└── pwa/
    ├── index.html           # Accessible shell, SVG icon sprite, theme bootstrap
    ├── styles.css           # Editorial light + dark responsive design system
    ├── app.js               # Hash router, 5 views, local state, notes, quiz, sync
    ├── sw.js                # Service worker (shell + /api/ offline cache)
    ├── manifest.webmanifest # Installable PWA metadata
    └── icon.svg             # Woven-knot brand icon
```

## Views & Routes

- `#/` — **Discover** (daily featured tradition, stage chips, region cards)
- `#/library` — **Library** (search, region/stage filters, grid & index toggle)
- `#/traditions/:id` — **Lesson Detail** (pronunciation, steps, symbols, guest etiquette, personal study note)
- `#/compare` — **Compare** (side-by-side comparison with shared theme detection)
- `#/practice` — **Practice** (Knowledge Quiz & Guest Etiquette Scenarios)
- `#/notebook` — **Notebook** (stats, streak, badges, bookmarks, notes, quiz history, theme, export/reset)

## Running & Checking

Start the app from the repository root with `npm start` (served at `http://127.0.0.1:8080`). To override which static directory the backend serves, set `KNOTLORE_WEB_DIR`.

```powershell
# from frontend/
npm run check
```
