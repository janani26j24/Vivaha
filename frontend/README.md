# Vivaha frontend

The frontend holds two clients for the same wedding-customs content. The PWA in `pwa/` is the default app served by the backend; the Flutter project in `flutter/` is an optional native client.

```text
frontend/
  pwa/        Installable offline-first web app (HTML, CSS, vanilla JS — no build step)
  flutter/    Flutter client for Android and web (requires the Flutter SDK)
```

## PWA (`pwa/`)

The PWA is served by the Express backend at `/`. Start it from the repository root:

```powershell
npm start            # http://127.0.0.1:8080
```

| File | Purpose |
|---|---|
| `index.html` | App shell, SVG icon sprite, inline theme bootstrap |
| `styles.css` | Responsive Material-inspired design system, light and dark themes |
| `app.js` | Hash-free router, views, state, localStorage progress, API sync, service worker registration |
| `sw.js` | Precaches the shell and icons and caches API responses for offline use |
| `manifest.webmanifest` | Installable PWA metadata and shortcuts |
| `icons/` | Favicon and 192/512 app icons |

The backend locates this folder through `defaultWebDir` in `backend/src/app.js`; override it with `VIVAHA_WEB_DIR` if needed. There is no bundler or install step for the PWA itself. When you change cached assets, bump the cache name in `sw.js` so installed clients pick up the update.

## Flutter (`flutter/`)

`flutter/` is a Material 3 Flutter implementation of the same app with bundled content, `shared_preferences` persistence, and unit/widget tests. It is not served by default and was not built on this machine because the Flutter SDK is not installed.

```powershell
cd frontend/flutter
flutter create . --platforms=android,web
flutter pub get
flutter run -d chrome --web-port=8080
flutter analyze
flutter test
```

To host a compiled Flutter web build through the backend instead of `pwa/`, run `flutter build web` inside `flutter/` and start the backend with `VIVAHA_FRONTEND_DIR` set to `frontend/flutter/build/web`.

See [`flutter/README.md`](flutter/README.md) for its full design notes, data model, and verification status.
