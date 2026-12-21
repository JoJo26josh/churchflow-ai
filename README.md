# ChurchFlow AI (`churchflow-ai`)

**Real-Time AI Bible Detection & 16:9 Scripture Presentation Engine — by JOJO TEAMS** — login-free, single-operator, offline-capable web & installable PWA with optional native Electron desktop packaging (Windows `.exe`, macOS `.dmg`, Linux `.AppImage`/`.deb`).

---

## Key Features

- **Zero Login / Private Per Browser**: Opens directly into the main 3-panel broadcast dashboard. Every browser and device keeps its own isolated IndexedDB database, live projector state (`BroadcastChannel` + `localStorage`), themes, preferences, and history — no shared public session by default.
- **Complete Public-Domain KJV Bible (66 Books · 1,189 Chapters · 31,102 Verses)**: Ships locally in `public/bibles/kjv.json` (cached offline by the service worker) with live database readiness status, automatic fallback/retry, canonical navigation, and zero fake verses.
- **Dedicated Manual Bible Navigation**: Located directly under the Scripture Detection Queue, independent of AI detection:
  - Separate dropdowns for **Bible Translation**, **Bible Book**, **Chapter**, and **Verse** (e.g., `Genesis | Chapter 13 | Verse 1`).
  - Scrollable panel displaying all verses in the selected chapter.
  - Reference jump (`Genesis 13:18`, `Psalm 23`, `John 3:16`) and scripture keyword search.
  - Cross-chapter and cross-book **Prev Chapter**, **Prev Verse**, **Next Verse**, and **Next Chapter** controls.
  - **Add to Queue** and **Display on Projector** actions.
- **Real-Time AI Scripture Detection**:
  - Live transcript panel with inline highlighted Bible references.
  - Deterministic spoken reference parser + 19-entry biblical story/concept graph + fast inverted-index TF-IDF semantic search across all 31,102 verses.
  - Assisted Mode (manual approval default) & Automatic Mode (high-confidence exact references only, respects locked items).
- **Audio Input & Mixer Support**:
  - Computer microphones, USB microphones, audio interfaces, USB sound mixers, and **Zoom LiveTrak L-20**.
  - **Unlock Names** button to reveal full USB device labels via browser mic permission.
  - Feature-detected **System Audio** capture (enabled only when supported by the browser).
  - Live RMS/dBFS level meter, clipping indicator, muted-by-default monitor, 2.5 s audio test, and reconnect on device disconnect.
  - Live preaching audio is **never recorded or stored permanently**.
- **Decoupled 16:9 Projector Output (`/#/output`) & Theme Editor**:
  - Standalone fullscreen output synced live across windows/displays with zero operator controls or database error banners.
  - 6 built-in themes + visual Theme Editor with live preview (never interrupts live output until applied).
- **Translations Manager**:
  - Built-in public-domain 1769 KJV (US/worldwide; UK Crown copyright applies).
  - Import authorized custom **JSON**, **CSV**, or **TXT** Bible files locally, compare translations side by side, and edit verse overrides.
- **Installable PWA**:
  - `public/manifest.json` + `public/sw.js` offline application shell + cached `kjv.json`.
  - Works on Windows, macOS, ChromeOS, and mobile browsers with automatic state recovery on refresh.

---

## Project Structure

```text
churchflow-ai/
├── api/                          # Vercel serverless health & AI status routes
├── electron/                     # Electron main/preload scripts, macOS entitlements, icons
├── public/
│   ├── backgrounds/              # Optimized 1920×1080 backdrop JPEGs
│   ├── bibles/kjv.json           # Complete public-domain 1769 KJV (31,102 verses)
│   ├── icons/                    # PWA icons (192×192, 512×512)
│   ├── manifest.json             # Web App Manifest
│   └── sw.js                     # Offline Service Worker
├── server/index.js               # Optional local Node/Express proxy server
├── src/
│   ├── components/               # LiveDashboard, ManualBibleNav, SlideCanvas, ProjectorOutput, modals
│   ├── context/                  # Toast notifications
│   ├── data/                     # Starter fallback corpus, concept graph, themes
│   ├── engines/                  # Audio, STT, Reference Detector, Semantic Search, Presentation Sync
│   ├── lib/bibleData.ts          # Canonical 66-book metadata & reference parser
│   ├── services/bibleDb.ts       # Full KJV loader + IndexedDB custom DB, overrides, themes, prefs
│   └── types/app.ts              # Shared TypeScript interfaces
├── .env.example                  # Optional API key environment variable template
├── .github/workflows/            # GitHub Actions multi-OS Electron installer builder
├── electron-builder.yml          # Windows (.exe), macOS (.dmg), Linux (.AppImage/.deb) config
├── vercel.json                   # Vercel HTTPS SPA + caching configuration
├── BUILD-WINDOWS.bat             # One-click Windows Electron installer builder
├── BUILD-MAC.command             # One-click macOS Electron installer builder
└── BUILD-LINUX.sh                # One-click Linux Electron installer builder
```

---

## Local Development

**Requirements:** Node.js 20+ and npm.

```bash
npm install
cp .env.example .env   # Optional — leave blank for 100% offline/free mode
npm run dev            # Vite dev server on http://localhost:5173
```

To build and run with the optional local Express server (serves `dist/` + host-side AI key endpoints):

```bash
npm run build
npm run start          # Runs server/index.js on http://localhost:3000
```

---

## Environment Variables (Optional)

See `.env.example`. **Never commit `.env` or `.churchflow-ai-config.json`.**

| Variable | Purpose | Required? |
| --- | --- | --- |
| `DEEPGRAM_API_KEY` | Low-latency Deepgram live WebSocket STT | No (Browser Web Speech works free) |
| `OPENAI_API_KEY` | Extended LLM semantic paraphrase detection | No (Local KJV semantic index works offline) |
| `OPENAI_BASE_URL` | Custom OpenAI-compatible API endpoint | No (defaults to `https://api.openai.com/v1`) |
| `OPENAI_MODEL` | LLM model name | No (defaults to `gpt-4o-mini`) |

---

## Push to GitHub (`churchflow-ai`)

1. Create a new empty repository named **`churchflow-ai`** on GitHub (`https://github.com/new` — do **not** initialize with README or `.gitignore`).
2. Run inside this project directory:

```bash
git remote add origin https://github.com/<YOUR_USERNAME>/churchflow-ai.git
git branch -M main
git push -u origin main
```

3. Verify `.churchflow-ai-config.json` and `.env` are **excluded** by `.gitignore` (`git status` should never list them).

---

## Deploy as a Public HTTPS Website (Vercel)

1. Go to [vercel.com](https://vercel.com) → **Add New Project** → import your GitHub repository **`churchflow-ai`**.
2. Vercel auto-detects `vercel.json` (**Framework:** Vite, **Build:** `npm run build`, **Output:** `dist`).
3. Click **Deploy**. Your public HTTPS site is live within ~60 seconds.
   - Zero login required; opens directly to the main dashboard.
   - Every visitor's Bible DB, queue, theme, and projector state remain isolated in their own browser.
   - Optional: add `DEEPGRAM_API_KEY` / `OPENAI_API_KEY` in Vercel **Environment Variables** if desired.

---

## Windows Installable App

### Option A — Instant Windows App (PWA, no build required)
Open the deployed HTTPS URL in **Google Chrome** or **Microsoft Edge**, then click the **Install** icon in the address bar (or **Install App** in the top bar). Launches as a standalone window and caches the entire 31,102-verse KJV Bible offline.

### Option B — Native Windows `.exe` Installer (Electron)
- **Locally:** Double-click `BUILD-WINDOWS.bat` (requires Node.js 20+). Outputs `release-installers/ChurchFlow-AI-Setup-2.0.0.exe` and `ChurchFlow-AI-Portable-2.0.0.exe`.
- **Cloud CI:** Push a version tag (`git tag v2.0.0 && git push --tags`) or manually run **Actions → Build ChurchFlow AI Desktop Installers** on GitHub to build Windows `.exe`, macOS `.dmg`, and Linux `.AppImage`/`.deb` automatically.

---

## License & Bible Text Attribution

- Application source code: project-owned.
- **King James Version (1769 Oxford Standard text):** Public domain in the United States and worldwide (in the UK, rights are held under Crown letters patent). Source JSON derived from [`thiagobodruk/bible`](https://github.com/thiagobodruk/bible) (`en_kjv.json`) with punctuation whitespace normalized; verified 66 books, 1,189 chapters, 31,102 verses.
- Custom translations imported by operators must be properly licensed/authorized by the operator.
