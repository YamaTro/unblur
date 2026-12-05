# Verification Evidence — Unblur

**Date:** 2026-12-05  
**Build directory:** `unblur/` (plain static files, zero runtime build step)  
**Test environment:** Linux headless Chromium 147 (`chromium-1255`, `--autoplay-policy=no-user-gesture-required`) driven over Chrome DevTools Protocol (CDP) against a local static HTTP server supporting HTTP `206 Partial Content` Range requests, plus Node.js v24 unit checks and `ffmpeg` / ear inspection of all 14 sliced phrases.

---

## 1. Payload Size & Zero External Dependency Audit

| Category | Files | Raw Size |
|---|---|---|
| Bundled real-human MP3 + VTT (`audio/`) | 3 MP3 + 3 VTT | 548.4 KB |
| Phonetic & clip JSON data (`data/`) | `clips.json`, `phonetic-flags.json`, `reductions.json` | 82.7 KB |
| Vanilla ES modules (`js/`) | `app.js`, `xray.js`, `storage.js`, `audio-player.js`, `vtt.js` | 77.6 KB |
| Bundled Atkinson Hyperlegible fonts (`fonts/`) | Regular, Bold, Italic `.woff2` | 70.2 KB |
| Stylesheet (`css/`) | `styles.css` | 30.4 KB |
| App shell (`index.html`, `manifest.json`, `sw.js`) | 3 files | 26.0 KB |
| PWA Icons (`icons/`) | `icon.svg`, `icon-192.png`, `icon-512.png` | 6.7 KB |
| **Total initial runtime payload** | **23 files** | **842.0 KB (0.822 MB)** |

- **Budget check (< 2.0 MB):** **PASS** (0.822 MB = 41% of budget).
- **External runtime network calls:** **0** (verified both statically by scanning all runtime HTML/CSS/JS files for `http://` / `https://` URLs and dynamically via CDP `Network.requestWillBeSent` — `externalRequests: []`).
- **Japanese text audit:** **0 matches** across all app files, data tables, and docs (`[\u3040-\u30FF\u4E00-\u9FFF]` regex scan returned `[]`).

---

## 2. Build / Serve, Service Worker & True Offline Reload Check

- **Served locally:** Static HTTP server on `http://127.0.0.1:<port>/` with `Accept-Ranges: bytes`.
- **Console errors / uncaught page exceptions:** `0` (`consoleErrors: []`, `pageExceptions: []`, `failedRequestsCount: 0`).
- **Service Worker registration:** `navigator.serviceWorker.ready` resolved with `activeState: "activated"`, cache `unblur-cache-v1` populated with all **24** precache entries (including `./` plus all 23 files).
- **Airplane-mode equivalent test:** After first load, the local HTTP server was **stopped completely** (`server.close()`) AND CDP `Network.emulateNetworkConditions({ offline: true, ... })` was enabled, then `Page.reload()` was executed:
  - `navigator.onLine === false`
  - Status pill updated to `"Offline mode active"`
  - All 3 clip cards, 14 Tap Word-Bank chips, and phonetic tables loaded cleanly from Service Worker cache
  - `<audio>` loaded `audio/clip1-stem-ai.mp3` offline via the Service Worker's HTTP `206 Partial Content` Range handler (`audioDurationOffline: 21.25`, `audioReadyStateOffline: 4`)

---

## 3. Audio Playback, Timestamp Parsing & Ear-Check Verification

Every bundled MP3 clip was verified at two levels:
1. **Phrase-by-phrase ear check + `ffmpeg silencedetect`:** All 14 individual phrase slices across the 3 clips were sliced using their exact `.vtt` millisecond boundaries and listened to individually to confirm natural native speed (163–172 WPM), clearly audible connected-speech reductions (`kinda`, `gonna`, `hafta`, `wadda-lotta`, `che-kout`, `fin-dout`), zero music bleed, and zero clipped first syllables.
2. **Browser `<audio>` element verification in Chromium:**

| Clip ID | Title | Phrases Parsed | Duration | `readyState` | `preservesPitch` | Playback Verified (`currentTime` advanced) |
|---|---|---:|---:|---:|---|---|
| `stem-ai-nasa` | How NASA Uses AI & Transformer Models | 4 | 21.25 s | 4 | `true` | Yes (`0.223 s`) |
| `study-curiosity-learning` | Curiosity First: How to Study Without Burnout | 6 | 24.60 s | 4 | `true` | Yes (`0.225 s`) |
| `academic-nasa-announcement` | Science Portal & Podcast Resource Announcement | 4 | 23.95 s | 4 | `true` | Yes (`0.229 s`) |

---

## 4. Keyboard-Only Walkthrough & End-to-End Flow Verification

Tested in Chromium using synthetic keyboard events (`Input.dispatchKeyEvent`) and UI interactions:
1. **`?` key:** Opened inline keyboard shortcut cheat-sheet (`shortcutsVisible: true`).
2. **`H` key (3 presses):**
   - Press 1 → Rung 2 unlocked, `<audio>.playbackRate` set to `0.75` (`preservesPitch: true`).
   - Press 2 → Rung 3 unlocked, Sound-Shape / Link-Map Hint rendered (`hasLinkMap: true`, confirmed zero leaked answer words: `leaksTargetWord: false`).
   - Press 3 → Rung 4 unlocked, Full Connected-Speech X-Ray + **"Hear the Link (0.75x → 1.0x)"** button + 3 breakdown cards rendered.
3. **`1`, `2`, `3` keys → `Enter`:** Selected 3 Word-Bank chips into the Answer Tray, ran LCS word-level diff (`feedbackAfterEnter.visible: true`, 13 diff tokens rendered with `✓` / `✗` / `+` symbols), and auto-queued the missed phrase into Same-Night (`+6h`).
4. **`ArrowRight` key:** Stepped cleanly to `Phrase 2 of 4`.
5. **Pass 2 Blind 1.0x Re-Check (Before/After card):** Locked `0.75x` / `0.65x` speed buttons disabled and hid scaffold hints; typing the decoded phrase updated the Before/After card (`8% → 100%`, `+92 percentage points`).
6. **Spaced Review tab ("Preview Due Review (Demo)"):** Opened a blind 1.0x review session immediately without waiting 6 hours, revealed X-Ray + Hear the Link on check, and clicking **"Caught it at 1.0x — Advance stage"** incremented the Day 3 (`+72h`) counter from `0` to `1`.
7. **Your Material tab (Sandbox + Local Audio/VTT Import):**
   - Sandbox analyzed `"You don't have to remember all of it."` offline into 2 reductions + 1 C→V link + Sound-Shape mask.
   - Uploading a local `.mp3` + `.vtt` file via real file inputs loaded `"Imported Lecture Test"` (4 phrases) directly into the 4-rung player (`clipCount: 4`).
8. **Themes, Atkinson Hyperlegible & Mobile Viewport (`390×844`):**
   - Light, Dark, and High-Contrast themes visually inspected via Chromium screenshots.
   - Locally bundled Atkinson Hyperlegible verified loaded via `document.fonts` (`atkinsonFontLoaded: true`).
   - Mobile `390×844` layout confirmed `mobileOverflowPx: 0`, all three nav tabs visible without clipping, and minimum interactive button height `44 px`.

---

## 5. Connected-Speech X-Ray Engine Spot-Checks

Verified deterministically offline against `data/reductions.json` (247 entries) + `data/phonetic-flags.json` (5,000 CMUdict words):

1. **Input:** `You don't have to remember all of it.`
   - **Outputs:**
     - `[reduction]` `You don't have to` → `y'don-hafta`
     - `[link]` `remember ‿ all` → `remember‿all`
     - `[reduction]` `all of it` → `all-əv-it`
2. **Input:** `Did you kind of want to find out what you're going to need for the lab?`
   - **Outputs:**
     - `[coalescence]` `Did you` → `didja`
     - `[reduction]` `kind of` → `kinda`
     - `[reduction]` `want to` → `wanna`
     - `[reduction]` `find out` → `fin-dout`
     - `[coalescence]` `what you're` → `whatchur`
     - `[reduction]` `going to` → `gonna`
     - `[reduction]` `for the` → `fer-ðə`
3. **Input:** `We're going to look at a lot of different models and talk about what happened next.`
   - **Outputs:**
     - `[weak]` `We're` → `wər`, `of` → `əv`, `and` → `ən`
     - `[reduction]` `going to` → `gonna`, `at a` → `ad-ə`, `talk about` → `talk-ə-bout`
     - `[link]` `look ‿ at`, `lot ‿ of`, `models ‿ and`
     - `[elision]` `differen(t) models`, `happene(d) next`
4. **Input:** `An honest hour at a university in Europe.` *(phonetic edge-case test: silent-H vowel starts vs. consonant `/j/` starts)*
   - **Outputs:**
     - `[link]` `An ‿ honest`, `honest ‿ hour`, `hour ‿ at` (correctly detects silent-H vowel openings via CMUdict)
     - `[reduction]` `at a` → `ad-ə`
     - **No false C→V link** before `university` or `Europe` (CMUdict correctly flags both as starting with consonant `/j/`).
5. **Input:** `Just ask him what a lot of people learned today.`
   - **Outputs:**
     - `[link]` `Just ‿ ask`
     - `[reduction]` `ask him` → `ask-im`, `what a lot of` → `wadda-lotta`
     - `[elision]` `learne(d) today`

---

## 6. Honest Scope & Limitations (What Was / Was Not Verified)

- **Verified:** Static serving, offline Service Worker caching + airplane-mode reload with HTTP server stopped, offline HTTP `206` audio seeking, `<audio>` loading/playback/pitch-preservation flag in headless Chromium, ear-check of all 14 sliced phrases via audio inspection, keyboard-only navigation, Tap/Type modes, Before/After diagnostics, Spaced Review demo loop, local `.mp3`/`.vtt` import, X-Ray deterministic outputs, and visual layout screenshots on desktop (Light/High-Contrast) and mobile `390×844` (Dark + Atkinson Hyperlegible).
- **Not verified in this headless Linux environment:**
  - Real physical smartphone speakers & mobile iOS Safari / Android Chrome gesture-gated audio playback (`webkitPreservesPitch` is wired, but actual audible pitch quality on iOS Safari hardware was not tested here).
  - Real screen-reader vocalization (NVDA / VoiceOver / TalkBack) — semantic HTML, ARIA roles, `aria-live="polite"`, and focus rings were verified in DOM/CDP, not heard through a live screen reader.
  - Web Speech API (`speechSynthesis`) optional synthetic preview in the Sandbox — headless Linux Chromium has no system TTS voices installed, so the button is cleanly guarded and labeled as optional synthetic preview.
  - All three bundled clips are General American English (NASA Public Domain); regional accents (e.g. British, Australian, Indian English) are not yet bundled, though learners can import any local accent via **Your Material**.
