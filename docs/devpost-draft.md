# Devpost Submission Draft — Unblur

---

## Project Name
**Unblur**

## Tagline (Short Pitch)
Break the caption trap: an offline Connected-Speech X-Ray, 4-rung fading scaffold, and spaced re-listening bridge that turns blurred natural-speed English lectures into clear spoken comprehension — free, zero APIs, under 1 MB.

---

## Learning Story

### 1. The Problem: The Paper-to-Ear Wall and the Caption Trap
Millions of non-native high-school and first-year university students can read English textbooks, STEM papers, and exams cleanly on paper — yet hit a wall the moment they try to learn from free English-medium lectures, MIT/NASA talks, or academic podcasts.

The barrier is rarely vocabulary. It is **connected speech**. At natural speaking speed (150–175 words per minute), native speakers link consonants into vowels, drop consonant-cluster stops, and compress function words:

> Written on paper: **"You don't have to remember all of it."**  
> Spoken aloud: **"y'don-hafta remem-ber‿all-əv-it."**

Standard video and audio players trap learners in a false choice:
- **Captions OFF:** Natural speech stays an incomprehensible acoustic blur.
- **Captions ON:** The eyes read the text effortlessly while the ear never learns to segment the real sound stream.

Commercial listening-coaching apps charge $20–$40/month, require fast connections, and rely on cloud AI APIs — locking out students on low bandwidth or older phones.

Unblur addresses three AccessED Hacks doors simultaneously:
- **Understand:** Makes invisible acoustic linking, weak forms, and elision visible and audible on demand.
- **Interact:** Replaces passive subtitle reading with a 4-rung fading scaffold and accessible one-handed Tap Word-Bank or Type decoding.
- **Afford:** 100% free, zero-API, static offline PWA (< 0.85 MB initial payload) that runs on any low-end phone without an internet connection after the first visit.

### 2. Intended Users
- Non-native high-school and first-year university students preparing for English-medium STEM courses, university seminars, or listening exams.
- Self-directed learners studying from free open lectures and podcasts on limited data plans or older mobile devices.
- Learners with motor, dysgraphia, visual, or reading-comfort needs (one-handed Tap Word-Bank default, full keyboard operability, Atkinson Hyperlegible font toggle, Light/Dark/High-Contrast themes, symbol + color coding).

### 3. Our Solution (How Unblur Works)
Unblur is a local-first static Progressive Web App built around four tightly integrated ideas:

1. **Three Real-Human Natural-Speed Mini-Clips (Public Domain):** Real unaccompanied speech from NASA *Houston We Have a Podcast* (STEM AI mini-lecture, astronaut study advice, and a fast-paced science resource announcement — 163–172 WPM) sliced into millisecond breath-phrases checked with `ffmpeg silencedetect` and `.vtt` boundary validation.
2. **Deterministic Offline Connected-Speech X-Ray Engine:** Instead of calling an LLM or shipping a heavy WASM model, Unblur combines 247 curated high-frequency reductions/weak forms with a 36.7 KB phonetic boundary table compiled at build time from the Public Domain CMU Pronouncing Dictionary (top 5,000 clean US English words) plus a deterministic spelling fallback. On **any** English text offline, it flags fused reductions (`≈`), C→V linking arcs (`‿`), consonant-cluster T/D elisions (`(t)`/`(d)`), and unstressed weak forms (`·`) — always pairing color with symbols and borders so color is never the sole signal.
3. **4-Rung Fading Scaffold + "Hear the Link (0.75x → 1.0x)":**
   - **Rung 1:** Blind 1.0x natural-speed listen (Tap Word-Bank stays hidden behind a *"Listen first, or tap to show Word Bank"* gate until Play starts or the learner taps to open it, keeping Rung 1–3 and Pass 2 genuinely blind while preserving one-handed motor accessibility).
   - **Rung 2:** Pitch-preserved 0.75x slow playback (`preservesPitch = true`).
   - **Rung 3:** Sound-Shape / Link-Map Hint — shows *where* words fuse, link, or drop stops without revealing a single word.
   - **Rung 4:** Full Connected-Speech X-Ray + **"Hear the Link (0.75x → 1.0x)"** back-to-back playback (0.75x slow → 450 ms breath pause → 1.0x natural speed) so the ear locks onto the exact link at full speed, followed by an instant word-level diff.
4. **Before/After Diagnostic + Same-Night → Day 3 → Day 7 Spaced Re-Listening:** Every clip compares **Pass 1 (Blind 1.0x)** against **Pass 2 (Post-Decode Blind 1.0x Re-Check)**. Missed or scaffolded phrases automatically enter a local **Same-Night (+6h) → Day 3 → Day 7** blind 1.0x review deck (with a **"Preview Due Review (Demo)"** button so judges can test the spaced loop immediately).
5. **Use Your Own Material:** Learners can paste any English sentence into the offline X-Ray Sandbox or import their own local `.mp3`/`.wav`/`.m4a` + `.vtt`/`.srt` lecture files with zero uploads.

### 4. Concrete Walkthrough Example on Clip 1
*(Illustrative walkthrough scenario showing the learner loop on Clip 1 — not a clinical or measured study result.)*

Take **Clip 1 (STEM Mini-Lecture — *How NASA Uses AI & Transformer Models*, Kevin Murphy, 172 WPM)**:
- **Before (Pass 1 — Blind 1.0x):** Starting blind on **Phrase 1** (*"We kind of transitioned into machine learning models, deep learning models,"*) with the Word Bank hidden until Play starts, a paper-trained listener hears *"kinda"* and *"transitioned‿into"* glide past quickly, catching content nouns (`machine`, `learning`, `models`) while missing the fused opening. Across the rest of the clip, **Phrase 3** (*"And that's what a lot of people, I think, are thinking about AI,"*) compresses `what a lot of` into *wadda-lotta*, and **Phrase 4** (*"but we certainly have used a lot of those different AI techniques throughout the years at NASA."*) links `used‿a` and `years‿at`.
- **Decode (Rung 3 → Rung 4 + Hear the Link):** On **Phrase 1**, stepping to Rung 3 reveals **1** fused reduction bar, **1** weak-form dot, and **1** C→V linking arc without revealing any words. Unlocking Rung 4 X-Ray maps the exact features — **Phrase 1:** `kind of ≈ kinda`, weak `into · ɪntə`, and `transitioned‿into` (and similarly across the clip: **Phrase 2** `call(ed) transformer`, **Phrase 3** `what a lot of ≈ wadda-lotta`, **Phrase 4** `a lot of ≈ ə-lotta`, `used‿a`, `years‿at`). Clicking **"Hear the Link (0.75x → 1.0x)"** plays the phrase at 0.75x and immediately again at 1.0x so the ear segments the exact syllables at natural speed.
- **After (Pass 2 — Blind 1.0x Re-Check):** Returning to **Pass 2** with scaffold hints hidden and speed locked to natural 1.0x lets the learner test their ear blind against their Pass 1 baseline on the Before/After card, while any missed or scaffolded phrase stays queued for Same-Night (+6h) → Day 3 → Day 7 blind re-listening.

### 5. Tools & Architecture
- **Frontend:** 100% vanilla HTML5, CSS3, and ES Modules — zero frameworks, zero build step, zero runtime external dependencies.
- **Audio:** Native `<audio>` with `preservesPitch` / `webkitPreservesPitch`, `requestAnimationFrame` millisecond phrase-boundary control, and lightweight 96-bar static waveform peaks.
- **Offline PWA:** Custom Service Worker (`sw.js`) precaching all 23 runtime files (24 precached Service Worker entries including `./`, 842 KB total) with custom **HTTP `206 Partial Content` Range** slicing so offline `<audio>` seeking works reliably with the network completely disabled.
- **Build-time data preparation:** Python 3 + `ffmpeg`/`ffprobe` (`scripts/build-phonetic-data.py`) to compile CMUdict into `data/phonetic-flags.json` and extract static waveform peaks.

### 6. Challenges We Ran Into
- **Offline `<audio>` Range requests in Service Workers:** Browsers send `Range: bytes=0-` headers when loading and seeking MP3 files. A basic `caches.match()` fails or breaks seeking offline; we implemented a clean `206 Partial Content` byte-slicer directly inside `sw.js` and verified offline reload with the HTTP server stopped.
- **First-syllable clipping & MP3 seek inaccuracy:** Coarse seeking (`-ss` before `-i` in `ffmpeg`) and 250 ms `timeupdate` intervals can clip opening consonants or bleed into the next phrase. We switched to sample-accurate `atrim` slicing, verified all 14 phrase boundaries with `ffmpeg silencedetect`, `.vtt` timestamp checks, and headless Chromium `<audio>` playback (real-device human ear check on a physical phone is pending), and used `requestAnimationFrame` boundary polling in `js/audio-player.js`.
- **R-colored vowel linking in CMUdict:** ARPABET codes words like *remember* and *hour* with final vowel `ER`, which initially missed `remember‿all` and `hour‿at`. Treating final `ER` as a linking consonant in `build-phonetic-data.py` fixed rhotic/linking-R detection while still preserving CMUdict's accurate consonant `/j/` handling for *university* and *Europe*.

### 7. What We Learned
- Deterministic, transparent linguistics beats opaque black-box AI for this exact learning barrier: a 36.7 KB phonetic table + 247 rules runs in under 2 ms offline on any old phone and explains *why* a phrase blurred in one plain-English line.
- Designing for accessibility from hour one (Tap Word-Bank, `1–9` keys, Atkinson Hyperlegible, High-Contrast theme, symbol+color coding) made the entire interface faster and cleaner for every learner.

---

## Setup & How to Try It
1. **Live Demo:** https://yamatro.github.io/unblur/ (works offline after first visit)  
   **Source Repository:** https://github.com/YamaTro/unblur
2. **Run Locally:**
   ```bash
   cd unblur
   python3 -m http.server 8080
   ```
   Open `http://127.0.0.1:8080/`.
3. **Quick Judge Walkthrough (90 seconds):**
   - On **Listen & Decode**, click **Play Phrase (`Space`)** at 1.0x, then press **`H`** to step through Rung 2 (0.75x) → Rung 3 (Sound-Shape Hint) → Rung 4 (Full X-Ray + **Hear the Link**).
   - Tap words (or press `1–9`) and press **`Enter`** to see the word-level diff and auto-queuing.
   - Switch to **Pass 2: Blind 1.0x Re-Check** to see the Before/After card update.
   - Open **Spaced Review** and click **"Preview Due Review (Demo)"** to test the Same-Night → Day 3 → Day 7 blind loop immediately.
   - Open **Your Material** to test the Paste-Any-Sentence X-Ray Sandbox or import a local `.mp3` + `.vtt`/`.srt` file.

---

## Limitations
- Bundled clips currently feature General American English speakers (NASA Public Domain); learners wanting British, Australian, or other accents can import local audio + `.vtt`/`.srt` in **Your Material**.
- The deterministic X-Ray engine predicts canonical connected-speech reductions and phonetic boundary links from text rather than acoustic forced alignment; individual speakers may articulate carefully on stressed words.
- Local imported audio uses session `blob:` URLs (not persisted across full browser restarts to stay well within mobile storage quotas); built-in clips and spaced-review progress persist across restarts.
- ARIA semantics, keyboard navigation, and contrast/font modes were tested in-browser, while full live screen-reader vocalization across NVDA/VoiceOver/TalkBack has not yet been tested.
- Real-device human ear verification of all 14 phrase slices on a physical smartphone is pending (automated `ffmpeg silencedetect`, `.vtt` boundary checks, and headless Chromium `<audio>` playback are complete).

---

## Credits, Licenses & Disclosures
- **Pre-existing work:** None — all Unblur application code, UI design, reductions dataset (`data/reductions.json`), and documentation were created new specifically for AccessED Hacks.
- **Bundled Audio (Public Domain):** Excerpts of NASA Johnson Space Center's *Houston We Have a Podcast* (Ep. 424 "AI at NASA" — Kevin Murphy & Nilufar Ramji; Ep. 378 "Pursuit of Lifelong Learning" — Jonny Kim). U.S. Federal Government works under 17 U.S.C. § 105 per [NASA Media Usage Guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Full URLs and timestamps in `SOURCES.md`.
- **Datasets:** Carnegie Mellon University Pronouncing Dictionary (`cmusphinx/cmudict`, Public Domain / BSD-2-Clause) filtered at build time with `first20hours/google-10000-english` (MIT License).
- **Font:** Atkinson Hyperlegible by Braille Institute of America (SIL Open Font License 1.1, bundled locally in `fonts/`).
- **Runtime Libraries:** None (100% vanilla HTML/CSS/JS).
- **AI Assistance Disclosure:** AI-assisted during development; zero AI models or APIs run in the shipped app. AI coding assistants were used during ideation, code drafting, phonetic data compilation, and automated browser verification, with all audio excerpts, transcripts, millisecond timestamps, licenses, and final code reviewed and verified for this submission.
