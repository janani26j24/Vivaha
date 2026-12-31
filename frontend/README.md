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

- `#/` — **Home** (hero, featured daily tradition, pillars, region gallery, progress ribbon)
- `#/about` — **About** (mission, contents overview, cultural respect note)
- `#/categories` (alias `#/library`) — **Categories** (interactive culture categories with images, search, region/stage filters, grid & index toggle)
- `#/guides` & `#/guides/:id` — **Step-by-Step Ceremony Guides** (6 full ceremony walkthroughs with timeline steps, meaning, and guest cues)
- `#/traditions/:id` — **Lesson Detail** (image banner, pronunciation, steps, symbols, guest etiquette, personal study note)
- `#/compare` — **Compare** (side-by-side comparison with shared theme detection)
- `#/quiz` (alias `#/practice`) — **Quiz** (Knowledge Quiz & Guest Etiquette Scenarios)
- `#/profile` (alias `#/notebook`) — **Profile** (local account card, stats, streak, badges, bookmarks, notes, quiz history, theme, export/reset)
- `#/register` — **Register** (local name, email, and password form with inline validation, strength meter, and PBKDF2-SHA-256 hashing)
- `#/login` — **Login** (sign in against the local PBKDF2-hashed account with constant-time verification and session state)

## Running & Checking

Start the app from the repository root with `npm start` (served at `http://127.0.0.1:8080`). To override which static directory the backend serves, set `KNOTLORE_WEB_DIR`.

```powershell
# from frontend/
npm run check
```
