# Verification Evidence — Unblur

**Date:** 2026-12-05 (post-audit re-verification after Neon `NEON-20261205-FINAL-01` fixes F1–F7)  
**Build directory:** `unblur/` (plain static files, zero runtime build step)  
**Test environment:** Linux headless Chromium 147 (`chromium-1255`, `--autoplay-policy=no-user-gesture-required`) driven over Chrome DevTools Protocol (CDP) against a local static HTTP server supporting HTTP `206 Partial Content` Range requests, plus Node.js v24 syntax/unit checks and `ffmpeg silencedetect` + `.vtt` boundary verification of all 14 sliced phrases.

---

## 1. Payload Size & Zero External Dependency Audit

| Category | Files | Raw Size |
|---|---|---|
| Bundled real-human MP3 + VTT (`audio/`) | 3 MP3 + 3 VTT | 548.4 KB |
| Phonetic & clip JSON data (`data/`) | `clips.json`, `phonetic-flags.json`, `reductions.json` | 82.5 KB |
| Vanilla ES modules (`js/`) | `app.js`, `xray.js`, `storage.js`, `audio-player.js`, `vtt.js` | 80.9 KB |
| Bundled Atkinson Hyperlegible fonts (`fonts/`) | Regular, Bold, Italic `.woff2` | 70.2 KB |
| Stylesheet (`css/`) | `styles.css` | 30.9 KB |
| App shell (`index.html`, `manifest.json`) | 2 precached files (`sw.js` is 3.6 KB, registered separately) | 22.7 KB |
| PWA Icons (`icons/`) | `icon.svg`, `icon-192.png`, `icon-512.png` | 6.7 KB |
| **Precached runtime files (excl. `sw.js`)** | **23 files (24 SW entries incl. `./`)** | **842.3 KB (0.823 MB)** |
| **Total runtime payload (incl. `sw.js`)** | **24 files** | **845.9 KB (0.826 MB)** |

- **Budget check (< 2.0 MB):** **PASS** (0.826 MB = 41.3% of budget).
- **External runtime network calls:** **0** (verified both statically by scanning all runtime HTML/CSS/JS files for `http://` / `https://` URLs and dynamically via CDP `Network.requestWillBeSent` — `externalRequests: []`).
- **JavaScript syntax check (`node --check`):** **PASS** on all 6 runtime modules (`js/app.js`, `js/audio-player.js`, `js/storage.js`, `js/vtt.js`, `js/xray.js`, `sw.js`).
- **Japanese text audit:** **0 matches** across all app files, data tables, and docs (`[\u3040-\u30FF\u4E00-\u9FFF]`).

---

## 2. Post-Audit Fix Evidence (F1–F7)

1. **F1 — Build script path portability (`scripts/build-phonetic-data.py`):**
   - Replaced hardcoded local scratch path with `--src-dir` / `UNBLUR_SRC_DIR` defaulting to `./data-src`.
   - Verified `python3 scripts/build-phonetic-data.py --help` exits 0 with usage docs, default invocation without `./data-src` exits 1 with clear instructions on obtaining `cmudict.dict` and `freq10k.txt`, and `grep` confirms zero hardcoded local machine paths remain in the script.
2. **F2 — Cleaned 5,000-word CMUdict lookup (`data/phonetic-flags.json`):**
   - Added `EXPLICIT_BLOCKLIST` in `scripts/build-phonetic-data.py` and regenerated `data/phonetic-flags.json` (36.7 KB).
   - Verified `meta.wordCount === 5000`, `5000` unique words across all buckets, and `0` matches on regex grep for explicit/NSFW/pharma-spam terms.
3. **F3 — Pre-listen Word-Bank gate (`index.html`, `js/app.js`, `css/styles.css`):**
   - Verified in headless Chromium that on fresh load (Rung 1, Pass 1 and Pass 2) and on Rung 3 Link-Map hint, `#word-bank` is hidden (`hidden === true`, `0` chips in DOM, `leaksTargetWordAnywhereInWorkbench: false`) behind `#btn-reveal-bank` (`"Listen first, or tap to show Word Bank"`), and pressing `1` while hidden selects `0` chips.
   - Verified clicking Play auto-reveals `#word-bank` (`14` chips rendered) and `1`–`9` keys add chips cleanly; also verified 1-tap reveal via `#btn-reveal-bank` on Phrase 2.
4. **F4 — Silent-`-e` past-tense `-ed` elision (`js/xray.js`):**
   - Re-ran `XRayEngine` across all 3 bundled clips and all spot-check sentences; confirmed non-words (`calle`, `ingraine`, `learne`, `happene`) are eliminated:
     - Clip 1 Phrase 2: `call(ed) transformer` → `call transformer`
     - Clip 2 Phrase 6: `ingrain(ed) to` → `ingrain to`
     - Clip 3 Phrase 1: `lates(t) from` → `lates from`
     - Spot checks: `learn(ed) today` → `learn today`, `happen(ed) next` → `happen next`, `use(d) models` → `use models`, `stop(ped) by` → `stop by`
   - Verified in live DOM on Clip 1 Phrase 2 Rung 4 (`hasCallEd: true`, `hasCallTransformer: true`, `hasBadCalle: false`).
5. **F5 — ARIA `role="tablist"` keyboard navigation (`js/app.js`):**
   - Verified in headless Chromium that with focus on `#tab-listen` (`role="tab"`), pressing `ArrowRight` moves focus and selection to `#tab-review` → `#tab-material`, and `ArrowLeft` moves back without stepping the phrase counter (`"Phrase 1 of 4"` unchanged). With focus outside tabs, `ArrowRight` steps normally to `"Phrase 2 of 4"`.
6. **F6 — Touch target size (`css/styles.css`):**
   - Bumped `.phrase-dot` from `36px` to `44px` (`min-width: 44px; min-height: 44px;`).
   - Verified in Chromium mobile viewport (`390×844`) that `dotMinW === 44`, `dotMinH === 44`, and `minAllBtnH === 44` across all visible interactive buttons.
7. **F7 — Repo & docs hygiene:**
   - Updated `SOURCES.md` (`248` → `247` reductions), cleaned internal comment wording in `js/storage.js`, added root MIT `LICENSE` inside `unblur/`, finalized `docs/devpost-draft.md` and `docs/video-script.md`, and captured 5 real headless screenshots in `docs/screenshots/`.

---

## 3. Build / Serve, Service Worker & True Offline Reload Check

- **Served locally:** Static HTTP server on `http://127.0.0.1:<port>/` with `Accept-Ranges: bytes`. Confirmed HTTP `200` on `/`, `/manifest.json`, `/sw.js`, `/audio/clip1-stem-ai.mp3`, `/data/phonetic-flags.json`, and `/data/reductions.json`.
- **Console errors / uncaught page exceptions:** `0` (`consoleErrors: []`, `pageExceptions: []`, `failedRequestsCount: 0`).
- **Service Worker registration:** `navigator.serviceWorker.ready` resolved with `activeState: "activated"`, cache `unblur-cache-v2` populated with all **24** precache entries (`./` plus all 23 runtime files).
- **Airplane-mode equivalent test:** After first load, the local HTTP server was **stopped completely** (`server.close()`) AND CDP `Network.emulateNetworkConditions({ offline: true, ... })` was enabled, then `Page.reload()` was executed:
  - `navigator.onLine === false`
  - Status pill updated to `"Offline mode active"`
  - All 3 clip cards loaded offline, Word Bank remained gated on fresh offline load (`bankHiddenOfflineFresh: true`)
  - `<audio>` loaded `audio/clip1-stem-ai.mp3` offline via the Service Worker's HTTP `206 Partial Content` Range handler (`audioDurationOffline: 21.25`, `audioReadyStateOffline: 4`)

---

## 4. Audio Playback & Boundary Verification

Every bundled MP3 clip was checked at two automated levels (human real-device ear check remains pending — see §7):
1. **Automated boundary & clean-speech checks:** Sample-accurate `ffmpeg atrim` slicing, `ffmpeg silencedetect` boundary checks, and millisecond `.vtt` validation across all 14 phrases (163–172 WPM).
2. **Browser `<audio>` element verification in headless Chromium:**

| Clip ID | Title | Phrases Parsed | Duration | `readyState` | `preservesPitch` | Playback Verified (`currentTime` advanced) |
|---|---|---:|---:|---:|---|---|
| `stem-ai-nasa` | How NASA Uses AI & Transformer Models | 4 | 21.25 s | 4 | `true` | Yes (`0.223 s`) |
| `study-curiosity-learning` | Curiosity First: How to Study Without Burnout | 6 | 24.60 s | 4 | `true` | Yes (`0.225 s`) |
| `academic-nasa-announcement` | Science Portal & Podcast Resource Announcement | 4 | 23.95 s | 4 | `true` | Yes (`0.229 s`) |

---

## 5. End-to-End UI Flows & Gallery Screenshots

Captured in headless Chromium (`deviceScaleFactor: 2`) from the live fixed app into `docs/screenshots/`:
1. `docs/screenshots/01-rung3-link-map.png` — Clip 1 Phrase 1 at Rung 3 Sound-Shape Link-Map hint with Word-Bank gate visible (`"Listen first, or tap to show Word Bank"`, zero spoilers).
2. `docs/screenshots/02-rung4-xray-hear-link.png` — Clip 1 Phrase 1 at Rung 4 Connected-Speech X-Ray + **"Hear the Link (0.75x → 1.0x)"** + 3 breakdown cards (`kind of ≈ kinda`, `into · ɪntə`, `transitioned‿into`).
3. `docs/screenshots/03-before-after-card.png` — Pass 2 Blind 1.0x Re-Check word-level diff (`100%`) and Before/After Listening Check card (`27% → 100%`, `+73 percentage points`).
4. `docs/screenshots/04-spaced-review.png` — Spaced Review tab with Demo Preview active, X-Ray revealed, and stage advancement controls (verified advancing Same-Night → Day 3 counter `0` → `1`).
5. `docs/screenshots/05-mobile-high-contrast-atkinson.png` — Mobile `390×844` viewport in High-Contrast theme with locally bundled Atkinson Hyperlegible (`atkinsonFontLoaded: true`, `mobileOverflowPx: 0`, all touch targets `≥ 44 px`).

---

## 6. Connected-Speech X-Ray Engine Spot-Checks (Re-Verified on Cleaned Dataset)

Verified deterministically offline against `data/reductions.json` (247 entries) + cleaned `data/phonetic-flags.json` (5,000 CMUdict words):

1. **Input:** `You don't have to remember all of it.`
   - **Outputs:** `[reduction] You don't have to → y'don-hafta`, `[link] remember ‿ all → remember‿all`, `[reduction] all of it → all-əv-it`
2. **Input:** `Did you kind of want to find out what you're going to need for the lab?`
   - **Outputs:** `[coalescence] Did you → didja`, `[reduction] kind of → kinda`, `[reduction] want to → wanna`, `[reduction] find out → fin-dout`, `[coalescence] what you're → whatchur`, `[reduction] going to → gonna`, `[reduction] for the → fer-ðə`
3. **Input:** `We're going to look at a lot of different models and talk about what happened next.`
   - **Outputs:** `[weak] We're → wər`, `of → əv`, `and → ən`; `[reduction] going to → gonna`, `at a → ad-ə`, `talk about → talk-ə-bout`; `[link] look ‿ at`, `lot ‿ of`, `models ‿ and`; `[elision] differen(t) models → differen models`, `happen(ed) next → happen next`
4. **Input:** `An honest hour at a university in Europe.` *(phonetic edge-case test)*
   - **Outputs:** `[link] An ‿ honest`, `honest ‿ hour`, `hour ‿ at`; `[reduction] at a → ad-ə`; **no false C→V link** before `university` or `Europe`.
5. **Input:** `Just ask him what a lot of people learned today.`
   - **Outputs:** `[link] Just ‿ ask`; `[reduction] ask him → ask-im`, `what a lot of → wadda-lotta`; `[elision] learn(ed) today → learn today`

---

## 7. Honest Scope & Pending Human Checks

- **Verified:** Static HTTP 200 serving, `node --check` across all JS modules, build script portability and error path, 5,000-word clean phonetic dataset (0 explicit matches), Word-Bank pre-listen gate (load, Rung 3, Pass 2, Play auto-reveal, 1-tap reveal, `1–9` keys), silent-`-e` elision fix across all clips, ARIA `role="tablist"` Left/Right keyboard navigation, `≥ 44 px` touch targets including `.phrase-dot`, offline Service Worker (`unblur-cache-v2`) + airplane-mode reload with HTTP server stopped, offline HTTP `206` audio seeking, `<audio>` loading/playback/`preservesPitch` flag in headless Chromium, Before/After diagnostics, Spaced Review loop, X-Ray deterministic outputs, zero console errors, zero external runtime URLs, and visual inspection of all 5 Devpost screenshots.
- **Pending / NOT verified in this headless Linux environment:**
  - **Real-device physical smartphone & human ear check (pending entrant check):** Listening to all 14 sliced phrases on a physical smartphone (iOS Safari / Android Chrome) to confirm zero clipped syllables, audible `0.75x` pitch preservation, `Hear the Link (0.75x → 1.0x)` chained playback under mobile gesture policy, and real-device offline reload. *(Device/browser log to be added here once completed.)*
  - **Live screen-reader vocalization (pending):** ARIA roles, `role="tablist"` keyboard navigation, `aria-live="polite"`, and focus rings were verified in DOM/CDP, not yet heard through live NVDA / VoiceOver / TalkBack.
  - **Web Speech API (`speechSynthesis`) optional synthetic preview in the Sandbox:** Headless Linux Chromium has no system TTS voices installed, so the button is guarded and labeled as an optional synthetic preview.
  - **Accent coverage:** All three bundled clips are General American English (NASA Public Domain); learners can import any regional accent locally via **Your Material**.
