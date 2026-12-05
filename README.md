# Unblur — Offline Connected-Speech Decoder & Spaced Listening Bridge

Unblur is a static, offline-first Progressive Web App (PWA) built for **AccessED Hacks** to help non-native high-school and university learners cross the **Paper-to-Ear Wall** and break the **Caption Trap**.

Learners who know English vocabulary on paper often cannot parse natural-speed lectures because spoken English fuses, links, and weakens known words (*"you don't have to remember all of it"* sounds like *"y'don-hafta remem-ber‿all-əv-it"*). Captions off leaves natural speech an incomprehensible blur; captions on lets the eyes read while the ear never trains.

Unblur solves this with **zero paid APIs, zero backend, zero accounts, and zero remote network calls** (< 0.85 MB total initial payload, including real-human Public Domain audio clips, phonetic boundary data, and Atkinson Hyperlegible fonts).

---

## Core Features

1. **Three Bundled Real-Human Mini-Clips (Public Domain):**
   - **STEM Mini-Lecture** (*How NASA Uses AI & Transformer Models*, Kevin Murphy, ~172 WPM, 4 phrases)
   - **University & Study Advice** (*Curiosity First: How to Study Without Burnout*, Jonny Kim, ~163 WPM, 6 phrases)
   - **Academic Announcement** (*Science Portal & Podcast Resource Announcement*, Nilufar Ramji, ~170 WPM, 4 phrases)
   - Millisecond `.vtt` phrase boundaries checked with `ffmpeg silencedetect` and 44.1 kHz mono MP3 encoding. See [`SOURCES.md`](SOURCES.md) for full license provenance.
2. **Deterministic Offline Connected-Speech X-Ray Engine (`js/xray.js`):**
   - 247 curated reductions, yod coalescences, and weak forms (`data/reductions.json`) paired with a 5,000-word phonetic boundary table compiled from Public Domain CMUdict (`data/phonetic-flags.json`) plus a spelling fallback.
   - Detects multi-word reductions (`≈`), consonant-to-vowel linking (`‿`), consonant-cluster T/D elision (`(t)` / `(d)`), and weak forms (`·`) on **any** English text offline, coded with both color and symbols/patterns (never color alone).
3. **4-Rung Fading-Scaffold Listening Player:**
   - Pitch-preserved native `<audio>` (`preservesPitch = true`) at `1.0x`, `0.75x`, and `0.65x` with millisecond phrase looping and real static waveform progress bars.
   - **Rung 1:** Blind 1.0x listen → **Rung 2:** Slow 0.75x → **Rung 3:** Sound-Shape / Link-Map Hint (shows where words link and fuse without giving away the answer) → **Rung 4:** Full X-Ray Reveal + **"Hear the Link (0.75x → 1.0x)"** back-to-back playback + word-level diff.
   - Dual input mode: **Tap Word-Bank** (default, mobile/motor/dysgraphia friendly) or **Type Answer**.
4. **Before/After Diagnostic + Same-Night → Day 3 → Day 7 Spaced Re-Listening:**
   - Tracks Pass 1 Blind 1.0x accuracy against Pass 2 Post-Decode Blind 1.0x Re-Check accuracy on every clip.
   - Auto-queues missed or scaffolded phrases into a local Same-Night (+6h) → Day 3 → Day 7 blind 1.0x review deck, with a **"Preview Due Review (Demo)"** button to test immediately and optional JSON backup export/import.
5. **Use Your Own Material:**
   - **Paste-Any-Sentence X-Ray Sandbox** (100% offline analysis + optional browser TTS clearly labeled as synthetic preview).
   - **Import Local Audio + Transcript** (`.mp3`/`.wav`/`.m4a` + `.vtt`/`.srt` parsed and played locally with zero uploads).
6. **Inclusive Experience:**
   - 100% keyboard operable (`Space`, `S`, `H`, `←/→`, `1–9`, `Enter`, `?`), visible focus rings, `aria-live="polite"` feedback, Light / Dark / High-Contrast themes, locally bundled **Atkinson Hyperlegible** font toggle, `prefers-reduced-motion` support, ≥ 44 px touch targets, and full Service Worker offline caching (including HTTP `206 Partial Content` Range support for offline audio seeking).

---

## Run Locally (Zero Build Step)

Unblur runs directly as plain static files. Serve the `unblur/` folder from any static HTTP server (needed for ES modules and Service Worker registration):

```bash
cd unblur
python3 -m http.server 8080
```

Then open **http://127.0.0.1:8080/** in any modern browser.

After the first visit, the Service Worker precaches all 23 runtime files (24 precached Service Worker entries including `./`: HTML, CSS, JS, JSON, WOFF2 fonts, SVG/PNG icons, MP3s, and VTTs). You can enable airplane mode or stop the local server and reload — Unblur continues running fully offline.

---

## Deploy to Free Static Hosting

### GitHub Pages
1. Push the contents of `unblur/` to a repository (or `docs/` / `gh-pages` branch).
2. In **Settings → Pages**, set the source to that branch/folder.
3. All asset paths (`./`, `css/`, `js/`, `data/`, `audio/`, `fonts/`, `icons/`, `sw.js`) are relative, so Unblur works both at root (`/`) and under a subpath (`/repo-name/`).

### Cloudflare Pages
1. Connect the repository or upload the `unblur/` folder via **Direct Upload** (`wrangler pages deploy unblur`).
2. Build command: *(none — plain static files)*. Publish directory: `unblur`.

---

## Rebuilding Phonetic Data (Optional)

The shipped `data/phonetic-flags.json` and `data/clips.json` are already compiled. To regenerate them from CMUdict (`cmudict.dict`) and `google-10000-english-usa.txt` (`freq10k.txt`), place both files in `./data-src` (or pass `--src-dir` / set `UNBLUR_SRC_DIR`) and run:

```bash
python3 scripts/build-phonetic-data.py
```

---

## Project Structure

```text
unblur/
├── index.html                  # Semantic HTML5 shell (3-tab workbench)
├── manifest.json               # Installable PWA manifest
├── sw.js                       # Offline-first Service Worker (with 206 Range audio support)
├── css/styles.css              # Light / Dark / High-Contrast + Atkinson Hyperlegible styles
├── js/
│   ├── app.js                  # Main UI controller, keyboard shortcuts, Review & Material tabs
│   ├── xray.js                 # Deterministic Connected-Speech X-Ray engine, diff, word-bank
│   ├── audio-player.js         # Pitch-preserved phrase player & Hear the Link (0.75x -> 1.0x)
│   ├── storage.js              # Local-first progress, Before/After diagnostics, Same-Night/D3/D7 deck
│   └── vtt.js                  # Local WebVTT & SRT subtitle parser
├── data/
│   ├── clips.json              # Clip metadata + 96-bar static waveform peak arrays
│   ├── phonetic-flags.json     # Top 5,000 CMUdict words (startsVowel/endsConsonant/endsClusterTD/startsH)
│   └── reductions.json         # 247 curated reductions, coalescences, and weak forms
├── audio/                      # 3 Public Domain NASA MP3 clips + hand-verified millisecond .vtt files
├── fonts/                      # Locally bundled Atkinson Hyperlegible WOFF2 + OFL.txt
├── icons/                      # Acoustic Lens SVG + 192px/512px PNG PWA icons
├── scripts/                    # Build-time CMUdict & waveform compiler
├── SOURCES.md                  # Audio, dataset, and font licenses & verification notes
├── VERIFICATION.md             # Test evidence, offline audit, X-Ray spot-checks, payload audit
└── docs/
    ├── devpost-draft.md        # Devpost submission copy & disclosures
    └── video-script.md         # 2–3 min demo video script + verbatim captions/transcript
```
