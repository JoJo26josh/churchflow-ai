# ChurchFlow AI v2.0 — Desktop App Guide

ChurchFlow AI v2.0 is a **login-free, single-operator Real-Time AI Bible Detection & Scripture Presentation Engine** built for church projection computers on **Windows, macOS, and Linux**.

## Quickest Way to Run on Desktop (No Build Tools Needed)

### Option A — Instant Desktop PWA Install (30 seconds)
1. Open ChurchFlow AI in **Chrome** or **Microsoft Edge**.
2. Click the **Install** icon in the address bar (or open **Settings → Install Instant Desktop App (PWA)**).
3. ChurchFlow AI opens as its own standalone desktop window with an icon on your Start Menu / Dock / Desktop and caches the Bible database offline.

### Option B — Build Native Electron Installers (`.exe`, `.dmg`, `.AppImage`, `.deb`)
Native Electron adds:
- **Borderless Multi-Display HDMI Projection**: detects secondary screens automatically and opens fullscreen output on your church projector.
- **Encrypted API Key Storage**: stores optional Deepgram & OpenAI keys using OS `safeStorage`.
- **Background Throttling Disabled**: keeps audio level meters and live detection responsive even while another app is focused.
- **System Audio Loopback Support**: captures worship mixer / livestream outputs via OS audio routing.

#### Windows (`.exe` Installer + Portable)
Double-click **`BUILD-WINDOWS.bat`** (requires Node.js 20+).  
Output: `release-installers/ChurchFlow-AI-Setup-2.0.0.exe` and `ChurchFlow-AI-Portable-2.0.0.exe`.

#### macOS (`.dmg` — Apple Silicon & Intel)
Run `chmod +x BUILD-MAC.command && ./BUILD-MAC.command` (or double-click in Finder).  
Output: `release-installers/ChurchFlow-AI-2.0.0-arm64.dmg` and `x64.dmg`.

#### Linux (`.AppImage` & `.deb`)
Run `chmod +x BUILD-LINUX.sh && ./BUILD-LINUX.sh`.  
Output: `release-installers/ChurchFlow-AI-2.0.0-x86_64.AppImage` and `.deb`.

#### Automatic Cloud Builds (GitHub Actions)
Push this folder to a GitHub repository and push a tag (e.g. `git tag v2.0.0 && git push --tags`) or trigger **Actions → Build ChurchFlow AI Desktop Installers → Run workflow**. GitHub builds Windows, macOS, and Linux installers automatically and uploads them as downloadable artifacts.

## Audio Setup (Mics, USB Interfaces & Digital Mixers)
- Select your **USB microphone, audio interface, or mixer channel** in the left panel.
- Tip: Open **Settings** and disable **Echo Cancellation**, **Noise Suppression**, and **Auto Gain Control** when feeding a line-level signal from a church soundboard.
- Live microphone audio is **never recorded or stored permanently**.

## Optional Cloud AI Keys (Not Required)
ChurchFlow AI detects explicit spoken Bible references, quotations, and 19 major stories/themes completely offline using your local IndexedDB database.  
To add low-latency preaching transcription or deeper LLM semantic detection:
- **Deepgram Live STT**: Open **Settings → Optional Cloud Speech & Semantic AI Keys** and paste your `DEEPGRAM_API_KEY`.
- **OpenAI / Compatible LLM**: Paste your `OPENAI_API_KEY` (and optional custom base URL/model).
- Keys stay strictly in OS-encrypted desktop storage (`safeStorage`) or local server config — never exposed to public browsers.

## Bible Translations
- Ships with the public-domain **1769 King James Version (KJV)** starter corpus.
- Click **Translations → Import** to add authorized **JSON**, **CSV**, or **TXT** Bible files (only upload texts you have permission to use).
- Switch or compare translations side by side at any time.
