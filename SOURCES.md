# Sources, Licenses, and Verification Notes — Unblur

Every bundled audio clip, dataset, and font in Unblur is explicitly cleared for free educational reuse, slicing, time-stretching, and offline distribution (Public Domain, MIT, or SIL OFL 1.1). Zero CC BY-NC-ND or unverified assets are shipped.

---

## 1. Bundled Real-Human Audio Clips (Public Domain — U.S. Federal Government Works)

All three bundled clips are excerpts of **NASA Johnson Space Center's official podcast (*Houston We Have a Podcast*)**, produced by U.S. Federal Government employees in the course of their official duties.

- **Legal basis:** Works of the U.S. Federal Government are not subject to copyright in the United States under **17 U.S.C. § 105** and are placed in the Public Domain.
- **Written NASA policy verified:** [NASA Media Usage Guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/) explicitly state that NASA audio, video, and imagery are generally not subject to copyright and may be used for educational or informational purposes without requesting permission, provided NASA is acknowledged as the source and no third-party copyrighted music/elements are included.
- **Clean-speech & boundary verification:** Every clip below was sliced strictly from unaccompanied spoken interview/announcement segments (zero background music, zero intro/outro stings, zero third-party audio), encoded to 44.1 kHz mono 64 kbps MP3, and checked against `ffmpeg silencedetect`, millisecond `.vtt` boundary alignment, and headless Chromium `<audio>` playback for natural speed (163–172 WPM). *(Real-device human ear check of all 14 phrases on a physical smartphone is pending.)*

### Clip 1 — `audio/clip1-stem-ai.mp3` & `audio/clip1-stem-ai.vtt`
- **Slot:** STEM / Science Mini-Lecture
- **Title:** *How NASA Uses AI & Transformer Models*
- **Speaker:** Kevin Murphy, Chief Science Data Officer, NASA
- **Source episode:** NASA *Houston We Have a Podcast*, Episode 424 — "AI at NASA" (recorded May 5, 2026)
- **Official source URL:** https://images.nasa.gov/details/Ep424_AI_at_NASA
- **Direct NASA asset:** `https://images-assets.nasa.gov/audio/Ep424_AI_at_NASA/Ep424_AI_at_NASA~128k.mp3` (excerpt `04:26.41 – 04:47.66`, duration `21.25 s`, 4 breath-phrases, ~172 WPM, 166.6 KB)
- **License:** Public Domain (U.S. Government Work, 17 U.S.C. § 105; NASA Media Usage Guidelines)
- **Connected-speech features detected by X-Ray (`js/xray.js`):** `kind of` → *kinda* (×2), `what a lot of` → *wadda-lotta*, `a lot of` → *ə-lotta*, `transitioned‿into`, `used‿a`, `years‿at`, `call(ed) transformer`.

### Clip 2 — `audio/clip2-study-curiosity.mp3` & `audio/clip2-study-curiosity.vtt`
- **Slot:** University Study & Learning Advice
- **Title:** *Curiosity First: How to Study Without Burnout*
- **Speaker:** Jonny Kim, NASA Astronaut, Physician, and Mathematician
- **Source episode:** NASA *Houston We Have a Podcast*, Episode 378 — "Pursuit of Lifelong Learning" (recorded December 5, 2024)
- **Official source URL:** https://images.nasa.gov/details/Ep378_Pursuit_of_Lifelong_Learning
- **Direct NASA asset:** `https://images-assets.nasa.gov/audio/Ep378_Pursuit_of_Lifelong_Learning/Ep378_Pursuit_of_Lifelong_Learning~128k.mp3` (excerpt `50:09.05 – 50:33.65`, duration `24.60 s`, 6 breath-phrases, ~163 WPM, 192.8 KB)
- **License:** Public Domain (U.S. Government Work, 17 U.S.C. § 105; NASA Media Usage Guidelines)
- **Connected-speech features detected by X-Ray (`js/xray.js`):** `going to` → *gonna*, `have to` → *hafta* (×2), `what you're` → *whatchur* (×2), `wants to` → *wantsta*, `for a` → *fer-ə*, `period of time` → *period-ə-time*, `that you're` → *thatchur*, `ingrain(ed) to`, `is‿a`, `fun‿or`, `passionate‿about`.

### Clip 3 — `audio/clip3-campus-announcement.mp3` & `audio/clip3-campus-announcement.vtt`
- **Slot:** Everyday Academic / Public-Science Announcement
- **Title:** *Science Portal & Podcast Resource Announcement*
- **Speaker:** Nilufar Ramji, Host, NASA Johnson Space Center
- **Source episode:** NASA *Houston We Have a Podcast*, Episode 424 — "AI at NASA" closing resource announcement (unaccompanied speech after closing sting)
- **Official source URL:** https://images.nasa.gov/details/Ep424_AI_at_NASA
- **Direct NASA asset:** `https://images-assets.nasa.gov/audio/Ep424_AI_at_NASA/Ep424_AI_at_NASA~128k.mp3` (excerpt `33:06.85 – 33:30.80`, duration `23.95 s`, 4 breath-phrases, ~170 WPM, 187.6 KB)
- **License:** Public Domain (U.S. Government Work, 17 U.S.C. § 105; NASA Media Usage Guidelines)
- **Connected-speech features detected by X-Ray (`js/xray.js`):** `you can` → *yə-kən* (×2), `check out` → *che-kout*, `find out` → *fin-dout*, `from around` → *frəm-ə-round*, `all of the` → *all-əv-ðə*, `can be` → *kən-bi*, `we are on` → *we-er-on*, `lates(t) from`, `collection‿of`, `of‿episodes`, `found‿at`, `pages‿of`.

---

## 2. Linguistic & Phonetic Datasets

### CMU Pronouncing Dictionary (`data/phonetic-flags.json`)
- **Source:** Carnegie Mellon University Pronouncing Dictionary (`cmusphinx/cmudict`)
- **URL:** https://github.com/cmusphinx/cmudict (`cmudict.dict`)
- **License:** Public Domain / BSD-2-Clause permissive (CMUdict open release)
- **How used:** Compiled at build time by `scripts/build-phonetic-data.py` into a compact 36.7 KB bitmask JSON lookup (`startsVowel`, `endsConsonant`, `endsClusterTD`, `startsH`) covering the top 5,000 clean US English words (with explicit/NSFW terms filtered out) so connected-speech C→V linking and consonant-cluster T/D elision work deterministically offline.

### English Frequency Word List (build-time filter only; not shipped)
- **Source:** `first20hours/google-10000-english` (`google-10000-english-usa.txt`)
- **URL:** https://github.com/first20hours/google-10000-english
- **License:** MIT License
- **How used:** Used solely during build time in `scripts/build-phonetic-data.py` to select the 5,000 highest-frequency words from CMUdict.

### Connected-Speech Reductions Table (`data/reductions.json`)
- **Source:** Original pedagogical dataset authored for Unblur (247 curated high-frequency English reductions, yod coalescences, and weak forms with 1-line plain-English explanations).
- **License:** Original work for AccessED Hacks (MIT).

---

## 3. Bundled Fonts (Local Offline Assets)

### Atkinson Hyperlegible (`fonts/AtkinsonHyperlegible-*.woff2`)
- **Author:** Braille Institute of America / Applied Design Works (distributed via Google Fonts)
- **URL:** https://github.com/googlefonts/atkinson-hyperlegible
- **License:** SIL Open Font License 1.1 (full license included in `fonts/OFL.txt`)
- **How used:** Bundled locally (`Regular`, `Bold`, `Italic` WOFF2, 70.2 KB total) to power the dyslexia- and low-vision-friendly font toggle with zero external network requests.

---

## 4. Runtime Libraries & External Dependencies
- **Runtime JavaScript frameworks/libraries:** None (100% vanilla HTML5, CSS3, and ES modules).
- **External APIs / CDNs / Analytics:** None.
