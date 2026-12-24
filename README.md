# Kreier ToDo

![GitHub License](https://img.shields.io/github/license/kreier/todo)

> Organize recurring obligations (rent, maintenance, internet), active tasks with linked Google Drive documents, projects, email queues, and calming long-term productivity statistics (since `2018-03-07`).

**Live Web Apps (same codebase, identical public view without login):**
- **Firebase Hosting (Spark plan):** [https://todo-kreier.web.app](https://todo-kreier.web.app)
- **GitHub Pages mirror:** [https://kreier.github.io/todo](https://kreier.github.io/todo)

---

## 🌟 Architecture (Firebase Spark Plan — Free Tier)

```text
┌────────────────────────────────────────────────────────────────────────┐
│   Frontend PWA ("ToDo") at todo-kreier.web.app & kreier.github.io/todo │
│   • Installable on smartphones via manifest.webmanifest + sw.js          │
├───────────────────────────────────┬────────────────────────────────────┤
│   Public View (No Login Needed)   │   Private View (Firebase Auth)     │
│  • Calming velocity statistics    │  • Recurring Checks (rent, bills)  │
│  • Monthly history (2018–present) │  • Active tasks + Drive doc links  │
│  • Active GitHub repositories     │  • Email queue & project tracking  │
│  • Historical milestone timeline  │  • Notes archive (since 2018)      │
│                                   │  • Live sync (desktop ↔ mobile)    │
└─────────────────▲─────────────────┴───────────────▲────────────────────┘
                  │                                 │
                  │ public/stats or                 │ Cloud Firestore
                  │ data/public_stats.json          │ (offline cache)
┌─────────────────┴─────────────────┐ ┌─────────────┴────────────────────┐
│     GitHub Actions (Free Jobs)    │ │    Firebase (Spark Plan — Free)  │
│  • deploy-pages.yml               │ │  • Hosting: todo-kreier.web.app  │
│  • deploy-firebase.yml            │ │  • Auth: Google Sign-In          │
│  • update-stats.yml               │ │  • Firestore:                    │
│     - GitHub repos & metrics      │ │     - users/{uid}/app/state      │
│     - Optional Drive SA scan      │ │     - users/{uid}/notes/{id}     │
│       (anonymized counts only)    │ │     - public/stats (read-only)   │
└───────────────────────────────────┘ └──────────────────────────────────┘
```

> **Why GitHub Actions instead of Cloud Functions?**  
> On Firebase's free **Spark** plan, **Hosting**, **Authentication**, and **Cloud Firestore** are free, while Cloud Functions and Cloud Storage require the Blaze plan. Running scheduled jobs (stats aggregation & optional Google Drive service account scans) in GitHub Actions keeps everything 100% free and keeps service account keys completely off the browser.

> **Service Worker vs. Service Account:**  
> - `sw.js` (PWA Service Worker) runs on your phone/browser to make the app installable as **"ToDo"** and cache the app shell offline. It has no Google email identity to share a Drive folder with.  
> - A **Google Cloud Service Account** (`...@todo-kreier.iam.gserviceaccount.com`) is what you share your additional Google Drive folder with, and its JSON key is stored **only in GitHub Actions Secrets** (`GOOGLE_SERVICE_ACCOUNT_JSON`).

---

## 📱 Install as "ToDo" App on Your Smartphone

Open [https://todo-kreier.web.app](https://todo-kreier.web.app) in your phone's browser:
- **Android (Chrome):** Tap the **"+ Install ToDo"** button in the header (or browser menu → **Add to Home screen / Install app**).
- **iOS (Safari):** Tap **Share** → **Add to Home Screen**. The home screen name defaults to **ToDo**.

---

## 🔗 Linking & Opening Google Drive Documents

Every **Active Task** and **Recurring Bill** has a paperclip (**📎**) button to attach documents:
1. **Pick from Google Drive** via the Google Picker API (selects any existing Drive file, Doc, Sheet, Slide, PDF, or folder using the narrow `drive.file` scope).
2. **Paste any URL** (`https://drive.google.com/...`, `https://docs.google.com/...`, or any web link) with an optional label.

Because links are stored in **Firestore**, clicking a linked chip opens the document directly in a new tab using your browser's existing Google login—no Drive token refresh needed just to open documents.

---

## ⚙️ Firebase & GitHub Setup Checklist

### 1. Firebase Project (`todo-kreier`, Spark plan)
1. In the [Firebase Console](https://console.firebase.google.com/), create or open project **`todo-kreier`** (Spark plan).
2. **Authentication → Sign-in method:** Enable **Google**. Verify `todo-kreier.web.app` is listed under **Authorized domains** (add `kreier.github.io` too if you want login to work on the GitHub Pages mirror).
3. **Firestore Database:** Create the database in Production mode. Rules are deployed from [`firestore.rules`](firestore.rules).
   - *Optional single-user lockdown:* Uncomment the email check in `isOwner(userId)` inside `firestore.rules` with your Google email address.
4. **Web App config (for GitHub Pages / localhost):**  
   - On `https://todo-kreier.web.app/`, the app automatically reads `/__/firebase/init.json` served by Firebase Hosting.  
   - To enable Firebase login on `https://kreier.github.io/todo/` and `localhost`, copy your Web App config into [`js/firebase-config.js`](js/firebase-config.js) (or paste it in the **⚙️ Settings** modal).

### 2. Google Drive Folder Access for Background Jobs (GitHub Actions)
1. In Google Cloud Console for `todo-kreier`, enable **Google Drive API** (and **Google Picker API** if using the in-app Picker).
2. Create a **Service Account** (e.g., `todo-drive-sync@todo-kreier.iam.gserviceaccount.com`) and generate a JSON key.
3. In Google Drive, **Share** your additional ToDo folder with that service account email (Viewer is enough for read-only stats/metadata scans).
4. Add the following **GitHub Repository Secrets** (`Settings → Secrets and variables → Actions`):

| Secret | Required? | Purpose |
|---|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | For auto-deploy & Firestore publish | Service account JSON with Firebase Hosting Admin + Firestore access |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | For Drive folder background scan | Service account JSON shared with your Google Drive folder |
| `DRIVE_SHARED_FOLDER_ID` | For Drive folder background scan | Folder ID or URL of the shared Drive folder |

*Privacy note:* [`scripts/sync_drive_and_firestore.py`](scripts/sync_drive_and_firestore.py) writes **only anonymized counts and timestamps** (`file_count`, `folder_count`, `markdown_count`, `last_synced_at`) to `data/public_stats.json` and Firestore `public/stats`. Private filenames and contents are never exposed.

*Quota note:* On personal Gmail accounts, service accounts have no personal Drive storage quota—they can read/update existing files in a shared folder, while uploading new files works seamlessly through your signed-in browser session.

---

## 💻 Local Development

```bash
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000).

To deploy manually with Firebase CLI:

```bash
firebase deploy --project todo-kreier
```

---

## 📄 License

MIT License. See [LICENSE](LICENSE) for details.
