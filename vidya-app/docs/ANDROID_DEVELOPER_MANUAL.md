# Vidya — Android Developer Manual

Status of this document: written from the repository as of commit `48480d5` on `main` (APK build `vidya-build-36`). Where the requirements and the current build differ, the difference is stated explicitly in Section 14 ("Open gaps").

---

## 1. Product summary

Vidya is a **private, two-person learning app** for Viral and Ankita. It is an Android app (Capacitor wrapper around a single-page web app) that:

- presents reading content (books, art stories, exercises) with illustrations;
- presents the Bhagavad Gita (701 verses, Sanskrit + transliteration + English translation) and the Isha Upanishad (verse 1) in a verse-by-verse reader with a timed "reading time" lock;
- lets each person like, save, mark as read, add to a reading list, comment, message, and write notes on any item;
- stores **all user data on the phone** (no server, no sign-in, no accounts);
- exports the user's data to a `.txt` file through the Android share sheet.

Distribution is **sideloading**: a debug-signed APK attached to a GitHub Release. It is not intended for the Play Store.

---

## 2. Users and identity

| Key | Display name | Initial | Color |
|---|---|---|---|
| `viral` | Viral | V | `#C2410C` |
| `ankita` | Ankita | A | `#0F766E` |

- There is no login. The app has a **Switch** action on the Profile tab that toggles the active person (`S.me`) on the same phone.
- Both people's entries are visible on the same phone after switching. Each phone has its own data; the two phones do not sync with each other.
- The default active person on first launch is Viral.

---

## 3. Platform and build requirements

| Item | Value | Source |
|---|---|---|
| App ID | `app.vidya.learn` | `vidya-app/capacitor.config.json`, `android/app/build.gradle` |
| App name | Vidya | `capacitor.config.json` |
| Min SDK | **26** (Android 8.0) | `android/variables.gradle` |
| Compile / target SDK | **37**, with fallback to **36**, then **35** in CI | `variables.gradle`, CI workflow |
| Version | `versionCode 1`, `versionName "1.0"` | `android/app/build.gradle` |
| Android Gradle Plugin | 9.4.1 (as resolved in CI) | CI log |
| Gradle wrapper | **9.8.2** | `android/gradle/wrapper/gradle-wrapper.properties` |
| Capacitor | 9.x (`@capacitor/core`, `android`, `app`, `browser`, `filesystem`, `share` at ^9.x) | `vidya-app/package.json` |
| Node (CI) | 24 | CI workflow |
| Java (CI) | Temurin 21 | CI workflow |
| Web bundle | `esbuild` bundles `src/native.js` into `www/native.js` (IIFE, ES2020) | `package.json` `build` script |
| Output | **Debug** APK named `Vidya.apk` | CI workflow |

### 3.1 Permissions

- `android.permission.INTERNET` — the only declared permission. It is used to load the optional remote content updates and the source links.
- No camera, location, contacts, storage, or notification permissions are requested.
- `android:allowBackup="true"` is set in the manifest (see Section 14 — review before release).
- `android:usesCleartextTraffic` is not set; `capacitor.config.json` sets `allowMixedContent: false`. Keep all remote calls on HTTPS.

### 3.2 Activity configuration

- Single activity with `android:launchMode="singleTask"`.
- The Android **hardware/gesture Back button** is handled by the web app through `window.VidyaNative.onBack(handler)` (Capacitor `App` `backButton` event). Order: (1) blocked with a message during the reading lock; (2) closes an open sheet; (3) returns to the previous screen, or Home; (4) on Home, exits the app.

---

## 4. Architecture

```
vidya-app/
├── www/                      Web app served inside the WebView (the product)
│   ├── index.html            Entire UI, state, logic, and styles (single file, ~95 KB)
│   ├── gita.json             701 Gita verses (bundled)
│   ├── native.js             Built bundle from src/native.js (do not hand-edit)
│   └── content/              Reading content, loaded at runtime
│       ├── books.json        Book entries
│       ├── arts.json         Art-story entries
│       ├── exercises.json    Exercise and stretching entries
│       ├── exercise-images/  108 folders × 2 JPG illustrations (~14 MB)
│       └── audio/gita/       Placeholder folder for future Sanskrit chant files
├── src/native.js             Capacitor glue (source of www/native.js)
├── android/                  Generated Capacitor Android project (Gradle)
├── capacitor.config.json
├── package.json / package-lock.json
└── docs/                     This manual
```

- The app is **offline-first**: `index.html`, `gita.json`, and the bundled content are in the APK; the WebView loads them from `file:///android_asset/` (Capacitor default).
- Remote content updates are optional (see Section 10).
- State is a single in-memory object `S` persisted with `localStorage` under the key **`vidya-local-v1`** (JSON: `{ me, data }`).

### 4.1 Native bridge (`window.VidyaNative`)

| Method | Behaviour on Android | Behaviour in a browser |
|---|---|---|
| `onBack(handler)` | Registers Capacitor `App.backButton` listener | No-op |
| `exitApp()` | `App.exitApp()` | No-op |
| `openLink(url)` | Opens the URL in the phone's browser (Capacitor `Browser`, Chrome Custom Tab) | `window.open(url, "_blank")` |
| `shareText(name, text)` | Writes `name` to the app cache (`Directory.Cache`, UTF-8), then opens the Android share sheet | Downloads the text as a file |

Plugins used: `@capacitor/app`, `@capacitor/core`, `@capacitor/filesystem`, `@capacitor/share`, `@capacitor/browser`.

---

## 5. Navigation and screens

Screens, as implemented in `index.html` (screen ids in brackets):

- **Home** [`home`] — daily picks (rotating list `DAILY`, prev/next controls), topic row per category, recent items. Pull down to refresh remote content.
- **Explore** [`explore`] — category chips (one per content category, including Exercises), search field, item lists.
- **Reading** [`scripture`] — the Bhagavad Gita (18 chapters, verse grid) and Upanishads (Isha, verse 1 so far), with previous/next verse and a chapter/verse menu sheet.
- **Activity** [`activity`] — liked and saved history (heart icon in the header).
- **Messages** [`chat`] — messages between the two people, with an unread badge.
- **Profile** [`profile`] — active person, Switch, bio editing, export, per-person tabs (`ptab`).
- **Book** [`book`] and **Article** [`article`] — detail and reader for books, and for art stories and exercises (header shows the type label, illustration strip, title, meta, body).

Sheets (bottom sheets): `comments`, `share`, `quick` (quick look), `verses` (chapter/verse picker), `export`, etc.

### 5.1 Item open rules

- `book` → book detail screen.
- `art` or `exercise` → article reader (`go("article")`).
- Gita verse → scripture reader at that chapter and verse.
- Isha → scripture reader, `text: "isha"`.

---

## 6. Content requirements

### 6.1 Categories (`CATS`)

| Id | Label | Notes |
|---|---|---|
| `bias` | Challenging bias | Books |
| `mind` | Mind & brain | Books |
| `funny` | Funny, with a moral | Books |
| `art` | Art stories | Art entries |
| `exercise` | Exercises | Exercises and stretches (added in this build) |

### 6.2 Content inventory (as shipped)

| Content file | Items in repo | Target in earlier requirements | Status |
|---|---|---|---|
| `books.json` | **93** | 100 | **Short by 7** |
| `arts.json` | **97** | 100 | **Short by 3** |
| `exercises.json` | **108** (100 exercises + 8 stretches) | 100 exercises + "a few" stretches | Met |
| `gita.json` | 701 verses | 701 | Met |
| Isha Upanishad | 1 verse (`ISHA` object in `index.html`) | Full text | Partial |
| Sanskrit chant audio | **0 files** | 701 + Isha verse 1 | **Not delivered** (see Section 9) |

Earlier progress notes recorded the book and art targets as reached. The repository counts above are the authoritative figures; the shortfall must be resolved before the content is called complete.

### 6.3 Item schema

Books (`books.json`):
`id`, `c` (category), `title`, `author`, `year`, `blurb`, `synopsis`, `five` (key points), `works`, `why`, `tags[]`, `src` (source URL), `srcName`.

Art and exercise entries (`arts.json`, `exercises.json`):
`id`, `c` (`art` / `exercise`), `title`, `short`, `meta`, `tags[]`, `blurb`, `synopsis`, `why`, `body[]`, `src`, `srcName`.
Exercises additionally have `images[]` (paths relative to `content/`) and `category_label` (`Exercise` or `Stretching`).

Rules for every entry:
- `id` is unique and prefixed by type (`ex-…` for exercises).
- `src` must be a page that actually supports the content; `srcName` is the human-readable name shown to users.
- Entries must not contain unverified factual claims (see Section 14, carried-over content notes).
- Text is in English; Sanskrit appears only in the Gita data.

### 6.4 Exercise content rules

- Source: **Free Exercise DB** (`https://github.com/yuhonas/free-exercise-db`), released as public domain (Unlicense). Credit it with `srcName`.
- **Every exercise must have illustrations** (the requirement is mandatory). Each exercise has 2 images: start and end position.
- Each exercise body includes: overview, "How to do it" steps, best practices, and "Also remember" notes.
- Mix: strength, plyometrics, cardio, powerlifting, Olympic weightlifting, strongman; beginner and intermediate; non-expert; balanced across primary muscle groups.
- 8 stretches are included as a separate `Stretching` label.
- Images are bundled in the APK (about 14 MB). The `exercise-images/` folder is 108 directories, each with `0.jpg` and `1.jpg`.

### 6.5 Gita and Isha data

- `gita.json`: array of 701 objects `{ c, v, sa, tr, en, … }`:
  - `c` chapter 1–18, `v` verse number;
  - `sa` Devanagari Sanskrit; `tr` transliteration; `en` English translation (Shri Purohit Swami, 1935, credited in the UI).
- Isha verse 1 is the `ISHA` object in `index.html` (id `isha-1`, category `vedic`). It has Sanskrit, transliteration, and plain-words/explanation text.
- Explanations are generated and saved per verse (`S.data.explanations`); verses without a saved explanation show a note that an explanation will come in a later update.

---

## 7. Reading experience rules

- **Reading time lock:** when a verse is opened, a **30-second** lock (`LOCK_MS = 30000`) runs. While locked, verse navigation and the chapter/verse menu are disabled, a progress bar shows the remaining seconds, and the Back button shows "Keep reading for N more seconds" instead of leaving. The lock starts on each verse change and clears when it expires or the user leaves the reader.
- Verse display order: Sanskrit (Devanagari), transliteration, translation, explanation (if any), "In daily life" box, then actions (like, save, read, comment, share).
- Chapter intro text is shown on verse 1 of each chapter (`CHAPTERS` array).
- The verse grid shows every verse of the selected chapter; the current verse is highlighted.
- **Per-verse Play chant button (implemented, audio not yet delivered):**
  - Shown under the Sanskrit text on every Gita verse and on Isha verse 1.
  - Plays `content/audio/gita/<chapter>-<verse>.mp3` (Isha: `content/audio/isha/1.mp3`).
  - Plays only the current verse's file.
  - If the file is missing, shows the toast "The chant for this verse isn't available yet."

---

## 8. Interaction and data rules (per person)

For each item, per person:

| Action | Data stored | UI |
|---|---|---|
| Like | `marks` (kind `like`) | Heart button, pressed state |
| Save | `marks` (kind `save`) | Save button |
| Mark as read | `marks` (kind `read`) | Toggle, toast "Marked as read for <name>" |
| Reading list | `marks` (kind `want`) | Toggle, toast "Added to <name>'s reading list" |
| Comment | `comments` (with date) | Comments sheet |
| Message | `messages` | Messages area |
| Explanation (Gita) | `explanations` | Saved with date |

`marks` are keyed per kind, person, and item. Notes are included in the export; confirm their storage key in `index.html` before relying on it (not verified in this review).

- Profile holds a bio (editable, stored under `profiles`) and per-person activity tabs.
- Writes go through `saveLocal()`, which saves to `localStorage` only in local mode.

### 8.1 Export

- Menu on the Profile tab: **Export likes, comments and notes (.txt)**.
- Produces `vidya-export-YYYY-MM-DD.txt` (UTF-8).
- Contents: liked, saved, read, and wanted items per person; all comments and messages with dates; all notes.
- On Android the file is written to the app cache and passed to the share sheet (Drive, email, WhatsApp, Files, etc.). On the web it downloads.

---

## 9. Audio requirements (not yet delivered)

Requirements as given by the owner:

- **Sanskrit only.** No translations or English narration in the audio.
- **Read as a chant** (sung/chanted recitation style), not plain speech.
- **One file per verse** for all 701 Gita verses, plus Isha verse 1 (and later Isha verses).
- **Per-verse play button** in the Reading section. Each button plays only its verse.
- **Storage:** the owner accepts the size cost (bundle or remote, see below).

Current state:
- The button and the playback path are implemented.
- **No audio files exist** in the repository.
- Generating audio needs a source. Options considered: a reachable recorded chant set (the owner is sourcing recordings), or a text-to-speech service (requires an API key; not provided). Text-to-speech does not produce a true chant.

Developer notes:
- Filename pattern: `<chapter>-<verse>.mp3`, e.g. `2-47.mp3`.
- Location: `www/content/audio/gita/` and `www/content/audio/isha/1.mp3`. Bundle in the APK, or move to a remote host later; estimate size before choosing (701 MP3s at about 1–3 MB each).
- Playback uses the WebView `Audio` element. No extra Capacitor plugin is needed. Check that playback works with the phone's silent switch and with the reader in the background.
- Verify the licence of every audio file before it is committed.

---

## 10. Content updates (remote)

- Pull-to-refresh loads content from `CONTENT_REMOTE`, a raw GitHub URL that points to the `content/` folder on the `claude/beautiful-rubin-gh5cgb` branch.
- On boot the app loads `"content/"` from the bundle. If a remote load fails, the bundled content is used.
- Developer rule: before release, point `CONTENT_REMOTE` at the branch that is meant to be live (currently the feature branch; switching to `main` needs the owner's approval).

---

## 11. Build and release pipeline

Workflow: `.github/workflows/vidya-apk.yml` ("Build Vidya APK").

Triggers:
- `push` to `main` or `claude/beautiful-rubin-gh5cgb` when `vidya-app/**` or the workflow file changes;
- `workflow_dispatch` (manual).

Steps:
1. Checkout; set up Node 24 (npm cache keyed on `vidya-app/package-lock.json`) and Temurin Java 21.
2. Install an Android platform: tries API **37**, then **36**, then **35**; accepts licences; writes `android/local.properties`.
3. `npm ci`, `npm run build` (esbuild → `www/native.js`), `npx cap sync android`.
4. `./gradlew assembleDebug -PcompileSdkVersion=$PLATFORM -PtargetSdkVersion=$PLATFORM`.
5. Copy the APK to `vidya-app/Vidya.apk`; upload as workflow artifact `Vidya-apk`.
6. Publish a GitHub Release tagged `vidya-build-<run_number>` (not marked latest) with `Vidya.apk` attached.

Local build (for a developer with Android Studio or SDK installed):
```bash
cd vidya-app
npm ci
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/
```

Known build issue: the Gradle dependency download can fail with HTTP 429 from Maven Central. Re-running the failed job resolves it (this happened once during the current build cycle).

Signing: **debug** signing only. A release build for Play Store distribution needs a release keystore, a `release` signing config, and a version bump.

---

## 12. Acceptance checklist (developer)

Before each APK is handed over:

- [ ] `npm run build` succeeds and `www/native.js` is regenerated.
- [ ] `npx cap sync android` succeeds.
- [ ] `assembleDebug` succeeds on CI and the APK is attached to the release.
- [ ] App launches offline (airplane mode) and opens Home, Explore, Reading, Activity, Messages, and Profile.
- [ ] Gita: all 18 chapters load; each verse shows Sanskrit, transliteration, translation; the 30-second lock works.
- [ ] Play chant button: present on every Gita verse and Isha verse 1; plays the right file when it exists; shows the toast when it does not.
- [ ] Exercises: all 108 entries open; each shows its illustrations (2 per entry); images render at phone width.
- [ ] Books and art entries open; source links open in the phone browser.
- [ ] Like, save, read, reading list, comment, message, note work for both Viral and Ankita; Switch changes the active person without losing data.
- [ ] Export: produces `vidya-export-YYYY-MM-DD.txt` and opens the share sheet.
- [ ] Hardware Back button navigates within the app and exits from Home.
- [ ] Data survives app restart (`vidya-local-v1` in localStorage).
- [ ] Test on at least one phone running Android 8.0 (min SDK) and one on a recent version.

---

## 13. Non-functional requirements

- **Privacy:** no analytics, no tracking, no accounts, no server-side storage. Data stays on the device. The only network use is optional content refresh and user-initiated source links.
- **Offline:** core reading, exercises, and Gita text work with no network.
- **Storage:** content and images are bundled; expected APK size is dominated by the ~14 MB of exercise images and the Gita data. Audio, when added, will increase the APK or require a remote host.
- **Accessibility:** buttons carry `aria-label`s; verse text uses `lang="sa"` for Sanskrit; tap targets should stay at least 44 px (not measured in this review).
- **Performance:** single-file app; the verse grid and lists render from in-memory data. Keep images at a size that loads quickly on a mid-range phone.
- **Copyright/licences:** public-domain or openly licensed sources only, each credited in the entry (`src`, `srcName`). Translations of the Gita are credited to the 1935 Purohit Swami edition.

---

## 14. Open gaps and decisions (read before release)

1. **Content counts short of target:** 93 books (target 100) and 97 art stories (target 100).
2. **Sanskrit chant audio not delivered:** the button exists; the files do not. Audio source pending from the owner.
3. **Isha Upanishad:** only verse 1 is present.
4. **Remote content points to the feature branch:** `CONTENT_REMOTE` uses `claude/beautiful-rubin-gh5cgb`; decide the live branch before release.
5. **Carried-over content notes to verify before release:** the Gulf Stream "black sailor" detail, the Medusa Uffizi attribution, the "Whaam!" entry, the Monet "Impression" blurb, and the Velázquez restoration claim. Each needs a source check or removal.
6. **Backup setting:** `android:allowBackup="true"` lets Android back up app data to Google; decide whether personal notes and comments should be included.
7. **Debug-signed APK:** fine for sideloading; a Play Store release needs a release keystore and signing config.
8. **Not device-tested:** the Exercises category and the chant button have been checked in a desktop browser only; test on a phone before sharing widely.
9. **Maven Central rate limits** can fail CI builds; the workaround is to re-run the job.

---

## 15. Glossary

- **Shloka / verse** — one numbered unit of the Gita or Isha Upanishad.
- **Chant** — Sanskrit recitation in a sung/chanted style, the audio requirement.
- **Reading time lock** — the 30-second wait before a verse can be left or changed.
- **Export** — the `.txt` file of all likes, comments, messages, and notes.
- **Switch** — toggles the active person on the same phone.
