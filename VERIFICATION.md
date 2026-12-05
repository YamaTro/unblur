# Verification Evidence — Unblur

**Date:** 2026-12-05 (updated after mobile playback bugfix + strict autoplay-policy CDP verification)  
**Build directory:** `unblur/` (plain static files, zero runtime build step)  
**Test environment:** Linux headless Chromium 147 (`chromium-1255`, `--autoplay-policy=user-gesture-required` via `tools/cdp-audit.mjs` and Range-capable cold-start verification harness) driven over Chrome DevTools Protocol (CDP) with real dispatched clicks, plus Node.js v24 syntax/unit checks and `ffmpeg silencedetect` + `.vtt` boundary verification of all 14 sliced phrases.

---

## 1. Payload Size & Zero External Dependency Audit

| Category | Files | Raw Size |
|---|---|---|
| Bundled real-human MP3 + VTT (`audio/`) | 3 MP3 + 3 VTT | 548.4 KB |
| Phonetic & clip JSON data (`data/`) | `clips.json`, `phonetic-flags.json`, `reductions.json` | 82.5 KB |
| Vanilla ES modules (`js/`) | `app.js`, `xray.js`, `storage.js`, `audio-player.js`, `vtt.js` | 87.8 KB |
| Bundled Atkinson Hyperlegible fonts (`fonts/`) | Regular, Bold, Italic `.woff2` | 70.2 KB |
| Stylesheet (`css/`) | `styles.css` | 30.9 KB |
| App shell (`index.html`, `manifest.json`) | 2 precached files (`sw.js` is 3.6 KB, registered separately) | 22.7 KB |
| PWA Icons (`icons/`) | `icon.svg`, `icon-192.png`, `icon-512.png` | 6.7 KB |
| **Precached runtime files (excl. `sw.js`)** | **23 files (24 SW entries incl. `./`)** | **849.2 KB (0.829 MB)** |
| **Total runtime payload (incl. `sw.js`)** | **24 files** | **852.8 KB (0.833 MB)** |

- **Budget check (< 2.0 MB):** **PASS** (0.833 MB = 41.6% of budget).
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
- **Service Worker registration:** `navigator.serviceWorker.ready` resolved with `activeState: "activated"`, cache `unblur-cache-v3` populated with all **24** precache entries (`./` plus all 23 runtime files; bumped from `unblur-cache-v2` after the mobile playback fix).
- **Airplane-mode equivalent test:** After first load, the local HTTP server was **stopped completely** (`server.close()`) AND CDP `Network.emulateNetworkConditions({ offline: true, ... })` was enabled, then `Page.reload()` was executed:
  - `navigator.onLine === false`
  - Status pill updated to `"Offline mode active"`
  - All 3 clip cards loaded offline, Word Bank remained gated on fresh offline load (`bankHiddenOfflineFresh: true`)
  - `<audio>` loaded `audio/clip1-stem-ai.mp3` offline via the Service Worker's HTTP `206 Partial Content` Range handler (`audioDurationOffline: 21.25`, `audioReadyStateOffline: 4`)

---

## 4. Mobile Playback Bugfix & Strict Autoplay-Policy Verification (2026-12-05)

### Bug Reported & Root Cause
On a physical smartphone (2026-12-05), tapping **Play Phrase** (`#btn-play-phrase`) appeared to do nothing with no visible error. Code inspection and CDP timing confirmed:
1. `PhraseAudioPlayer.playRange()` previously awaited `loadedmetadata` (with a 1500 ms fallback timeout) whenever `audio.readyState < 1` **before** calling `audio.play()`. On iOS Safari and strict mobile browsers, calling `play()` from an async continuation loses the user-gesture token and rejects with `NotAllowedError`.
2. Player errors were routed only to the visually hidden `#live-region` (`aria-live`), leaving sighted mobile users with no visible feedback.
3. Setting `audio.currentTime = activeStart` before metadata existed was silently swallowed, risking wrong start positions when metadata arrived late.

### Fixes Implemented (`js/audio-player.js`, `js/app.js`, `sw.js`)
1. **Synchronous `audio.play()` with zero `await` before `play()`:** `playRange()` now sets pitch preservation + `playbackRate`, applies `currentTime = activeStart` immediately if `readyState >= 1`, or registers a one-time `loadedmetadata` seek handler if `readyState < 1`, and invokes `this.audio.play()` synchronously inside the click handler's call stack. `startBoundaryWatch()` guards against pre-seek timestamps (`seekPending`, `audio.seeking`, or `currentTime < activeStart - 0.05`) so it neither emits negative progress ratios nor prematurely stops playback before the seek lands.
2. **First-gesture priming & faster cold init:** Added a one-time capture `pointerdown` listener in `app.js` `init()` calling `player.loadSource(activeClip.audio)` (without autoplaying, and without interrupting an in-flight `NETWORK_LOADING` fetch). Parallelized `engine.load("data")` with `clips.json` + VTT loading and added a visible notice if Play is tapped while initial clip metadata is still loading.
3. **Visible playback feedback & pending-load UX:** `player.on("error", ...)` now renders a visible notice in `#feedback-box` (and inline on the Review tab) in addition to `announce()`, clearing automatically once playback succeeds. While `play()` is pending > 300 ms, the Play button displays `"Loading…"` and a second tap does not toggle-stop or restart mid-load.
4. **Hear the Link resilience:** Kept the `0.75x → 450 ms → 1.0x` chain; if the chained `1.0x` `play()` rejects, the player resets to `1.0x` (syncing speed buttons), surfaces `"Tap Play to hear it at natural speed"` visibly in `#feedback-box`, and leaves the main Play button ready to replay the same phrase at `1.0x`.
5. **Service Worker cache bump:** Updated `CACHE_NAME` in `sw.js` to `unblur-cache-v3`.

### Verification Evidence (Headless Chromium, `--autoplay-policy=user-gesture-required`)
- **`node tools/cdp-audit.mjs audit`:** All 12 steps returned `ok: true`; `play-phrase-first-tap` invoked `play()` immediately at `readyState: 0` with `outcome: "resolved"` and advanced (`0 → 0.652 s`); `stop-toggle`, `speed-075-and-play`, `next-phrase-and-play`, `prev-phrase`, `word-bank-gate-and-chip`, `check-answer`, `rung-step-to-2-autoplay`, `rung-step-to-3`, `rung-step-to-4-hear-link`, `tab-review-demo-play-grade`, and `tab-material-sandbox` all passed with **0 `rejected:*` entries** across all 6 calls in `playLogAll`. *(Note: `cdp-audit.mjs`'s `rung-step-to-4-hear-link` sleeps 8.2 s on Clip 1 Phrase 1, which runs slightly longer than 8.2 s at `0.75x` under headless software decode; the full two-call `0.75x → 1.0x` completion was additionally verified below.)*
- **`node tools/cdp-audit.mjs repro` (throttled clip switch):** Immediately after switching to Clip 2 (`readyState: 0`), click→`play()` gap was **0.6 ms**, `outcome: "resolved"`, and playback completed cleanly to the phrase boundary (`3.096 s`).
- **Cold-start SW-bypassed + 2500 ms latency checks (Range-capable server):**
  - Phrase 1 (`activeStart = 0`, 2500 ms CDP network latency, SW bypassed): `preTap.readyState === 0`, click→`play()` gap **0.2 ms**, Play label switched to `"Loading…"` while pending, `outcome: "resolved"`, advanced to `1.337 s`.
  - Phrase 2 (`activeStart = 5.96 s`, 2500 ms MP3 delay, SW bypassed): `preTap.readyState === 0`, click→`play()` gap **0.8 ms**, Play label showed `"Loading…"`, a second tap mid-load did not cancel or duplicate `play()` (`playLog.length === 1`), and once metadata arrived playback sought cleanly to `5.96 s` and advanced to `6.656 s`.
- **Hear the Link full chain & rejection fallback:** Verified Clip 2 Phrase 1 completes both `play()` calls (`0.75x` `resolved` → 450 ms → `1.0x` `resolved`, `preservesPitch: true`, label `"Playing 1.0x..."`). With a simulated `NotAllowedError` on the chained `1.0x` call, verified `#feedback-box` displays `"Tap Play to hear it at natural speed"`, active speed button resets to `1.0x`, and tapping `#btn-play-phrase` replays the same phrase at `1.0x` and clears the error notice.
- **Service Worker & Pass 2 speed lock:** Confirmed `unblur-cache-v3` activated with 24 cached entries and Pass 2 locks speed buttons to `1.0x`.

---

## 5. Audio Playback & Boundary Verification

Every bundled MP3 clip was checked at two automated levels (for the human real-device report, see §8):
1. **Automated boundary & clean-speech checks:** Sample-accurate `ffmpeg atrim` slicing, `ffmpeg silencedetect` boundary checks, and millisecond `.vtt` validation across all 14 phrases (163–172 WPM).
2. **Browser `<audio>` element verification in headless Chromium:**

| Clip ID | Title | Phrases Parsed | Duration | `readyState` | `preservesPitch` | Playback Verified (`currentTime` advanced) |
|---|---|---:|---:|---:|---|---|
| `stem-ai-nasa` | How NASA Uses AI & Transformer Models | 4 | 21.25 s | 4 | `true` | Yes (`0.223 s`) |
| `study-curiosity-learning` | Curiosity First: How to Study Without Burnout | 6 | 24.60 s | 4 | `true` | Yes (`0.225 s`) |
| `academic-nasa-announcement` | Science Portal & Podcast Resource Announcement | 4 | 23.95 s | 4 | `true` | Yes (`0.229 s`) |

---

## 6. End-to-End UI Flows & Gallery Screenshots

Captured in headless Chromium (`deviceScaleFactor: 2`) from the live fixed app into `docs/screenshots/`:
1. `docs/screenshots/01-rung3-link-map.png` — Clip 1 Phrase 1 at Rung 3 Sound-Shape Link-Map hint with Word-Bank gate visible (`"Listen first, or tap to show Word Bank"`, zero spoilers).
2. `docs/screenshots/02-rung4-xray-hear-link.png` — Clip 1 Phrase 1 at Rung 4 Connected-Speech X-Ray + **"Hear the Link (0.75x → 1.0x)"** + 3 breakdown cards (`kind of ≈ kinda`, `into · ɪntə`, `transitioned‿into`).
3. `docs/screenshots/03-before-after-card.png` — Pass 2 Blind 1.0x Re-Check word-level diff (`100%`) and Before/After Listening Check card (`27% → 100%`, `+73 percentage points`).
4. `docs/screenshots/04-spaced-review.png` — Spaced Review tab with Demo Preview active, X-Ray revealed, and stage advancement controls (verified advancing Same-Night → Day 3 counter `0` → `1`).
5. `docs/screenshots/05-mobile-high-contrast-atkinson.png` — Mobile `390×844` viewport in High-Contrast theme with locally bundled Atkinson Hyperlegible (`atkinsonFontLoaded: true`, `mobileOverflowPx: 0`, all touch targets `≥ 44 px`).

---

## 7. Connected-Speech X-Ray Engine Spot-Checks (Re-Verified on Cleaned Dataset)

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

## 8. Honest Scope & Pending Human Checks

- **Verified:** Static HTTP 200 serving, `node --check` across all JS modules, build script portability and error path, 5,000-word clean phonetic dataset (0 explicit matches), Word-Bank pre-listen gate (load, Rung 3, Pass 2, Play auto-reveal, 1-tap reveal, `1–9` keys), silent-`-e` elision fix across all clips, ARIA `role="tablist"` Left/Right keyboard navigation, `≥ 44 px` touch targets including `.phrase-dot`, offline Service Worker (`unblur-cache-v3`) + airplane-mode reload with HTTP server stopped, offline HTTP `206` audio seeking, synchronous gesture-safe `play()` with `< 1 ms` click→`play()` gap on cold-start `readyState === 0`, non-zero phrase pending seek (`5.96 s`), `"Loading…"` pending label and mid-load tap guard, visible `#feedback-box` error notices, full `Hear the Link (0.75x → 1.0x)` chain and chained-rejection `1.0x` fallback under strict `--autoplay-policy=user-gesture-required` in headless Chromium, Before/After diagnostics, Spaced Review loop, X-Ray deterministic outputs, zero console errors, zero external runtime URLs, and visual inspection of all 5 Devpost screenshots.
- **Pending / NOT verified in this headless Linux environment:**
  - **Real-device physical smartphone check (entrant report received 2026-12-05, after the `unblur-cache-v3` redeploy):** The entrant re-tested the live demo on their physical smartphone and reported that it seemed OK ("多分スマホ確認okです" — roughly, "the phone check is probably OK"), i.e. no problem was felt with playback after the fix, where the Play button had previously appeared unresponsive. This was a brief overall confirmation, **not** an itemized check: the device model, browser, per-phrase listening results for all 14 phrases, `0.75x` pitch preservation, offline reload, and a Pass 1 / Pass 2 score were not individually reported. Judges should read the headless-Chromium evidence above as the detailed verification record, and this line as a real-device smoke confirmation only.
  - **Entrant's follow-up impression (2026-12-05, verbatim):** 「まあまあ聞き取れた。2個目はむずかった」 — "I could make out a fair amount. The second one was hard." A qualitative impression only (no counts): Clip 1 was reasonably intelligible to the entrant on first listening; Clip 2 (`study-curiosity-learning`, 6 phrases, the longest clip) felt difficult. This is consistent with Clip 2 being the most demanding of the three clips, and is recorded here as an honest first-person data point rather than a measured score.
  - **Live screen-reader vocalization (pending):** ARIA roles, `role="tablist"` keyboard navigation, `aria-live="polite"`, and focus rings were verified in DOM/CDP, not yet heard through live NVDA / VoiceOver / TalkBack.
  - **Web Speech API (`speechSynthesis`) optional synthetic preview in the Sandbox:** Headless Linux Chromium has no system TTS voices installed, so the button is guarded and labeled as an optional synthetic preview.
  - **Accent coverage:** All three bundled clips are General American English (NASA Public Domain); learners can import any regional accent locally via **Your Material**.
