# Vidya (on-phone version)

Private learning app for Viral and Ankita. Everything is stored on each phone: likes, saves, reads,
wants, comments, messages and notes. Nothing is hosted and no sign-in is needed.

- `www/index.html` – the app. `www/gita.json` – all 701 Gita verses, bundled.
- `src/native.js` – Android back button and the text export (bundled to `www/native.js`).
- `.github/workflows/android.yml` – builds `Vidya.apk` on each push to `main` and publishes it under Releases.

## Export

Menu (☰ on the Profile tab) → **Export likes, comments and notes (.txt)**.
The app writes `vidya-export-YYYY-MM-DD.txt` and opens the share sheet, so you can save it to Google Drive,
email it to yourself, or send it on WhatsApp. The file lists liked, saved, read and wanted items per person,
all comments and messages with dates, and the notes.

## Install on Android

1. Open the Releases page in Chrome and tap `Vidya.apk`.
2. Allow Chrome to install unknown apps, then tap **Install**. If Play Protect warns, choose **More details → Install anyway**.

Each phone keeps its own data. Use the **Switch** button on Profile to view the other person's entries on the same phone.
