# Devpost Submission Draft — Unblur

> **Note:** Drafted in English for AccessED Hacks (https://accessed-hacks.devpost.com/). Update the live demo URL and screenshots link right before final submission.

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

1. **Three Real-Human Natural-Speed Mini-Clips (Public Domain):** Real unaccompanied speech from NASA *Houston We Have a Podcast* (STEM AI mini-lecture, astronaut study advice, and a fast-paced science resource announcement — 163–172 WPM) sliced into hand-verified millisecond breath-phrases so zero first syllables clip.
2. **Deterministic Offline Connected-Speech X-Ray Engine:** Instead of calling an LLM or shipping a heavy WASM model, Unblur combines 247 curated high-frequency reductions/weak forms with a 36.6 KB phonetic boundary table compiled at build time from the Public Domain CMU Pronouncing Dictionary (top 5,000 US English words) plus a deterministic spelling fallback. On **any** English text offline, it flags fused reductions (`≈`), C→V linking arcs (`‿`), consonant-cluster T/D elisions (`(t)`/`(d)`), and unstressed weak forms (`·`) — always pairing color with symbols and borders so color is never the sole signal.
3. **4-Rung Fading Scaffold + "Hear the Link (0.75x → 1.0x)":**
   - **Rung 1:** Blind 1.0x natural-speed listen.
   - **Rung 2:** Pitch-preserved 0.75x slow playback (`preservesPitch = true`).
   - **Rung 3:** Sound-Shape / Link-Map Hint — shows *where* words fuse, link, or drop stops without revealing a single word.
   - **Rung 4:** Full Connected-Speech X-Ray + **"Hear the Link (0.75x → 1.0x)"** back-to-back playback (0.75x slow → 450 ms breath pause → 1.0x natural speed) so the ear locks onto the exact link at full speed, followed by an instant word-level diff.
4. **Before/After Diagnostic + Same-Night → Day 3 → Day 7 Spaced Re-Listening:** Every clip compares **Pass 1 (Blind 1.0x)** against **Pass 2 (Post-Decode Blind 1.0x Re-Check)**. Missed or scaffolded phrases automatically enter a local **Same-Night (+6h) → Day 3 → Day 7** blind 1.0x review deck (with a **"Preview Due Review (Demo)"** button so judges can test the spaced loop immediately).
5. **Use Your Own Material:** Learners can paste any English sentence into the offline X-Ray Sandbox or import their own local `.mp3`/`.wav`/`.m4a` + `.vtt`/`.srt` lecture files with zero uploads.

### 4. One Concrete Before / After Example
Take **Clip 1 (STEM Mini-Lecture — *How NASA Uses AI & Transformer Models*, Kevin Murphy, 172 WPM)**:
- **Before (Pass 1 — Blind 1.0x):** On a first blind pass of Phrase 1 (*"We kind of transitioned into machine learning models, deep learning models,"*) and Phrase 3 (*"And that's what a lot of people, I think, are thinking about AI,"*), a paper-trained listener hears *"kinda"* and *"wadda-lotta"* blur into unfamiliar noise, catching only scattered content nouns (`machine`, `learning`, `models`, `people`, `AI`) — roughly **1/4 phrases clear** on the blind diagnostic.
- **Decode (Rung 3 → Rung 4 + Hear the Link):** The learner steps to Rung 3 to see the two fused rhythm bars and C→V arc (`transitioned‿into`), then unlocks Rung 4 X-Ray (`kind of ≈ kinda`, `what a lot of ≈ wadda-lotta`, `used‿a`, `years‿at`) and clicks **"Hear the Link (0.75x → 1.0x)"**. Hearing `kind of → kinda` and `what a lot of → wadda-lotta` at 0.75x and immediately again at 1.0x lets the ear segment the exact syllables.
- **After (Pass 2 — Blind 1.0x Re-Check):** Returning to **Pass 2** with hints hidden and speed locked to natural 1.0x, the same learner decodes **4/4 phrases cleanly at 1.0x**, and the missed phrases stay queued for Same-Night (+6h) → Day 3 → Day 7 blind re-listening so the acoustic recognition sticks.

### 5. Tools & Architecture
- **Frontend:** 100% vanilla HTML5, CSS3, and ES Modules — zero frameworks, zero build step, zero runtime external dependencies.
- **Audio:** Native `<audio>` with `preservesPitch` / `webkitPreservesPitch`, `requestAnimationFrame` millisecond phrase-boundary control, and lightweight 96-bar static waveform peaks.
- **Offline PWA:** Custom Service Worker (`sw.js`) precaching all 24 runtime assets (842 KB total) with custom **HTTP `206 Partial Content` Range** slicing so offline `<audio>` seeking works reliably with the network completely disabled.
- **Build-time data preparation:** Python 3 + `ffmpeg`/`ffprobe` (`scripts/build-phonetic-data.py`) to compile CMUdict into `data/phonetic-flags.json` and extract static waveform peaks.

### 6. Challenges We Ran Into
- **Offline `<audio>` Range requests in Service Workers:** Browsers send `Range: bytes=0-` headers when loading and seeking MP3 files. A basic `caches.match()` fails or breaks seeking offline; we implemented a clean `206 Partial Content` byte-slicer directly inside `sw.js` and verified offline reload with the HTTP server stopped.
- **First-syllable clipping & MP3 seek inaccuracy:** Coarse seeking (`-ss` before `-i` in `ffmpeg`) and 250 ms `timeupdate` intervals clip opening consonants or bleed into the next phrase. We switched to sample-accurate `atrim` slicing, ear-verified all 14 phrases individually, and used `requestAnimationFrame` boundary polling in `js/audio-player.js`.
- **R-colored vowel linking in CMUdict:** ARPABET codes words like *remember* and *hour* with final vowel `ER`, which initially missed `remember‿all` and `hour‿at`. Treating final `ER` as a linking consonant in `build-phonetic-data.py` fixed rhotic/linking-R detection while still preserving CMUdict's accurate consonant `/j/` handling for *university* and *Europe*.

### 7. What We Learned
- Deterministic, transparent linguistics beats opaque black-box AI for this exact learning barrier: a 36.6 KB phonetic table + 247 rules runs in under 2 ms offline on any old phone and explains *why* a phrase blurred in one plain-English line.
- Designing for accessibility from hour one (Tap Word-Bank, `1–9` keys, Atkinson Hyperlegible, High-Contrast theme, symbol+color coding) made the entire interface faster and cleaner for every learner.

---

## Setup & How to Try It
1. **Live Demo:** `[INSERT GITHUB PAGES / CLOUDFLARE PAGES URL]` (works offline after first visit).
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

---

## Credits, Licenses & Disclosures
- **Pre-existing work:** None — all Unblur application code, UI design, reductions dataset (`data/reductions.json`), and documentation were created new specifically for AccessED Hacks.
- **Bundled Audio (Public Domain):** Excerpts of NASA Johnson Space Center's *Houston We Have a Podcast* (Ep. 424 "AI at NASA" — Kevin Murphy & Nilufar Ramji; Ep. 378 "Pursuit of Lifelong Learning" — Jonny Kim). U.S. Federal Government works under 17 U.S.C. § 105 per [NASA Media Usage Guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Full URLs and timestamps in `SOURCES.md`.
- **Datasets:** Carnegie Mellon University Pronouncing Dictionary (`cmusphinx/cmudict`, Public Domain / BSD-2-Clause) filtered at build time with `first20hours/google-10000-english` (MIT License).
- **Font:** Atkinson Hyperlegible by Braille Institute of America (SIL Open Font License 1.1, bundled locally in `fonts/`).
- **Runtime Libraries:** None (100% vanilla HTML/CSS/JS).
- **AI Assistance Disclosure:** AI coding assistants were used during ideation, code drafting, phonetic data compilation, and automated browser verification, with all audio excerpts, transcripts, millisecond timestamps, licenses, and final code reviewed and verified for this submission.
