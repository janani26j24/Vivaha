# Vivaha — Wedding Customs

**Vivaha** (Sanskrit for "marriage") is an offline-first Flutter app for learning wedding customs, rituals and etiquette from cultures around the world. It is made for couples planning a wedding, guests preparing to attend one, students, and anyone curious about how different communities celebrate marriage.

The name of the app is **Vivaha**, the Flutter package is `vivaha`, and the bundle ID uses the `com.example.vivaha` org prefix until you set your own.

This Flutter app lives in `frontend/flutter/` as an alternative native client. The default runnable app is the offline-first web PWA in `../pwa/`, served by the companion Node.js + Express API in `../../backend/`; see the repository root `README.md`. The Flutter app bundles its own content and does not call the API.

---

## What the app does

| Tab | What you can do |
|---|---|
| **Learn** | See a daily "custom of the day", continue with customs you have not marked as learned yet, jump into categories, and track your learning streak. |
| **Explore** | Search all customs by title, culture, region or summary, and filter by region and category. |
| **Custom detail** | Read what a custom means, how it is practiced, and how to take part respectfully. Bookmark it, mark it as learned, or jump to related customs. |
| **Quiz** | Choose a region (or all regions), answer up to 5 multiple-choice questions with an explanation after every answer, then review your answers. |
| **Progress** | See customs learned, bookmarks, day streak, best quiz score, saved customs and recent quiz attempts. Reset progress when you want a fresh start. |

- Material 3 design with light and dark themes (follows the system by default; the app bar button cycles system → light → dark).
- No login, no network calls, no ads. All lessons are bundled in the app; all progress stays on the device.
- 32 customs from 7 regions and 26 quiz questions.

---

## Content coverage

| Region | Customs | Examples |
|---|---|---|
| South Asia | 5 | Haldi Ceremony, Mehndi, Saptapadi, Anand Karaj & the Four Laavan, Baraat |
| East Asia | 5 | Chinese Tea Ceremony, Door Games, Double Happiness Symbol, SanSanKudo, Paebaek |
| Middle East & Central Asia | 7 | Nikah, Sofreh Aghd, Kalleh Qand, Kina Gecesi, Chuppah, Breaking the Glass, Bedeken |
| Europe | 5 | Handfasting, Quaich, Stefana, Something Old/New/Borrowed/Blue, Karavai |
| Africa | 3 | Knocking Ceremony (Kokooko), Kente Cloth, Igba Nkwu |
| Americas | 4 | Jumping the Broom, El Lazo, Las Arras, Unity Sand Ceremony |
| Pacific | 3 | Maile Lei, Veil and Cord, Ngatu |

Categories: Pre-wedding, Ceremony ritual, Attire & symbols, Feast & celebration, Gifts & blessings, Modern & interfaith.

> Vivaha is an introduction to living traditions. Customs vary between families, regions and religious communities, and many couples blend or adapt them. Content is written to be respectful and informative, not prescriptive.

---

## How it is built

- **Framework:** Flutter with Material 3, targeting Android and web (`android`, `web`).
- **State:** `AppState` (`ChangeNotifier`) holds learned customs, bookmarks, quiz history, the day streak and the theme mode. It is shared through `AppScope`, an `InheritedNotifier`, so there is no extra state-management package to learn.
- **Persistence (offline-first):** `ProgressStore` abstracts storage. `SharedPreferencesStore` saves progress on the device with `shared_preferences`; `InMemoryProgressStore` is used by tests. Stored values are JSON strings and corrupt entries are ignored safely.
- **Content:** Plain Dart lists in `lib/data/` (`kCustoms`, `kQuizQuestions`) compiled into the app, so everything works with no connection.
- **Streak logic:** Marking a custom as learned or finishing a quiz counts as activity for the day. Consecutive days build the streak; missing a day resets it.
- **Daily custom:** Deterministic rotation by calendar day, so everyone sees the same "custom of the day" and it changes each day.

### Project structure

```text
lib/
  main.dart                     App entry: loads preferences and runs VivahaApp
  app.dart                      AppScope (InheritedNotifier), VivahaApp, MaterialApp
  data/
    customs_data.dart           32 wedding customs + lookup by id
    quiz_data.dart              26 quiz questions tied to customs
  models/
    custom.dart                 WeddingCustom, regions and categories
    quiz_question.dart          QuizQuestion
    quiz_result.dart            QuizResult with JSON support
  screens/
    home_shell.dart             App bar, theme switch, bottom navigation
    learn_screen.dart           Learn tab
    explore_screen.dart         Search + region/category filters
    custom_detail_screen.dart   Lesson page
    custom_list_screen.dart     Category / full list page
    quiz_screen.dart            Quiz setup, questions, results, review
    progress_screen.dart        Stats, saved customs, quiz history, reset
  services/
    app_state.dart              ChangeNotifier with persistence
    progress_store.dart         ProgressStore, SharedPreferencesStore, InMemoryProgressStore
  theme/
    app_theme.dart              Material 3 light + dark ColorScheme
  utils/
    daily_custom.dart           Custom of the day
    quiz_builder.dart           Region filtering and question picking
    date_format.dart            Short date labels
  widgets/
    attempt_tile.dart           Quiz attempt row
    category_badge.dart         Category pill
    category_style.dart         Category icons and colours
    custom_card.dart            Custom summary card
    empty_state.dart            Empty / no-results placeholder
    section_header.dart         Section title
    stat_card.dart              Progress stat tile
web/
  index.html                    Web bootstrap page with splash
  manifest.json                 Web app manifest
test/
  app_state_test.dart           Persistence, streak, reset, corrupt data
  custom_content_test.dart      Content integrity (ids, regions, links)
  daily_custom_test.dart        Daily rotation
  quiz_logic_test.dart          Quiz bank integrity and picking
  widget_test.dart              Learn, Explore, Detail, Quiz and theme flows
apk/
  README.md                     Where release binaries are copied (git-ignored)
assets/screenshots/             Screenshots to be captured after first run
```

### On-device storage keys

| Key | Contents |
|---|---|
| `learned_ids` | JSON list of custom ids marked as learned |
| `bookmarked_ids` | JSON list of bookmarked custom ids |
| `quiz_results` | JSON list of `{takenAt, score, total, region}` |
| `streak` | Consecutive active days |
| `last_active_day` | Last activity date (`YYYY-MM-DD`) |
| `theme_mode` | `system`, `light` or `dark` |

---

## Getting started

Prerequisites: Flutter 3.22+ (Dart 3.4+) on your `PATH`, Chrome for the web preview, and the Android SDK for Android builds.

```powershell
# run from the frontend/flutter/ directory
cd frontend/flutter
flutter --version

# One-time: adds the android/ project and any missing platform files
# (web/ and lib/ already exist and are kept)
flutter create . --platforms=android,web

flutter pub get
flutter run -d chrome --web-port=8080   # web preview
flutter run                              # Android device or emulator
```

Quality checks:

```powershell
flutter analyze
flutter test
```

Release builds:

```powershell
flutter build apk --release
Copy-Item build\app\outputs\flutter-apk\app-release.apk apk\vivaha-1.0.0.apk

flutter build appbundle --release
Copy-Item build\app\outputs\bundle\release\app-release.aab apk\vivaha-1.0.0.aab
```

Release binaries are written to `frontend/flutter/apk/` and are git-ignored. To serve the Flutter web build through the backend instead of the default `frontend/pwa/` app, run `flutter build web` here, then start the backend with `VIVAHA_FRONTEND_DIR` pointing at `frontend/flutter/build/web`.

---

## Verification status

This repository was scaffolded on a machine that has Git and Node.js but **no Flutter or Dart SDK on PATH**, so the following have **not** been run yet:

- `flutter create . --platforms=android,web` (the `android/` folder is not generated yet)
- `flutter pub get`
- `flutter analyze`
- `flutter test`
- `flutter run` and release builds

Everything that can be prepared without the SDK has been: application code, web bootstrap files, content, unit tests and widget tests. Once Flutter is installed, run the commands above; `android/` can be generated with `flutter create . --platforms=android,web` and all tests should be executed before shipping.

---

## Ideas for later

- More regions and customs, plus pronunciation clips for terms.
- "Plan your wedding" checklist that combines customs from different traditions.
- Optional cloud sync and text scaling/localisation.
- Share a custom as an image card.
