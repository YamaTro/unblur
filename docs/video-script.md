# Demo Video Script & Captions — Unblur (2 min 30 sec)

- **Target length:** 2:25–2:40 (centered around the 90-second before/after demo moment)
- **Format:** Screen recording of Unblur running locally / on static hosting with live system audio from the bundled NASA Public Domain clips + narrator voiceover + burned-in/SRT English captions (included below).
- **Note:** Script & transcript only — no audio recorded here.

---

## Shot-by-Shot Script

### [0:00 – 0:25] Hook: The Paper-to-Ear Wall & Caption Trap
- **Visual:** Open Unblur in desktop browser (`Listen & Decode` tab). Briefly highlight the tagline *"Offline Connected-Speech Decoder"* and the `"Offline-ready · 0 APIs"` pill.
- **Voiceover:**
  > "Millions of non-native high-school and university students can read English textbooks cleanly on paper — yet get completely lost five seconds into a real English lecture. It's not vocabulary. At natural speed, spoken English fuses known words together: *'you don't have to remember all of it'* sounds like *'y'don-hafta remem-ber-all-uv-it.'* Turn captions off, and it's a blur. Turn captions on, and your eyes read while your ear never trains. And coaching apps cost twenty to forty dollars a month."

### [0:25 – 0:50] Before: Blind 1.0x Listen on a Real STEM Lecture
- **Visual:** Select **Clip 1 — How NASA Uses AI & Transformer Models** (`Natural 172 WPM`, Public Domain NASA audio). Keep **Pass 1: Blind Diagnostic** active on Phrase 1. Click **Play Phrase (`Space`)** so viewers hear 5 seconds of Kevin Murphy's real natural-speed speech. Tap only 3–4 scattered words in the **Tap Word-Bank** (`machine`, `learning`, `models`) and press **`Enter`**. Word-level diff appears showing a low first-pass score (`27% match`) and missed words (`kind`, `of`, `transitioned`, `into`).
- **Voiceover:**
  > "That's why I built **Unblur** — a free, offline-first listening bridge under one megabyte, with zero paid APIs. Let's try a real NASA data scientist talking at natural 172 words per minute. On Pass 1, I listen blind at 1.0x. I catch *'machine learning models'*, but the beginning blurs right past me. Unblur scores my attempt word by word and automatically queues this phrase for spaced review."

### [0:50 – 1:30] The Decode: 4-Rung Fading Scaffold + Connected-Speech X-Ray + Hear the Link
- **Visual:** Step to **Phrase 3** (*"And that's what a lot of people, I think, are thinking about AI,"*) or **Clip 2** (*"then it's going to seem like you're studying"*). Press **`H`** once (Rung 2: pitch-preserved `0.75x`), press **`H`** again (Rung 3: **Sound-Shape / Link-Map Hint** — hover over the masked `≈` fused bar and `‿` link arc), then press **`H`** a third time (Rung 4: **Full Connected-Speech X-Ray** showing `kind of ≈ kinda`, `transitioned ‿ into`, `what a lot of ≈ wadda-lotta` with plain-English breakdown cards). Click **"Hear the Link (0.75x → 1.0x)"** so viewers hear the slow 0.75x clip pause for half a second and immediately replay at full 1.0x speed.
- **Voiceover:**
  > "Instead of dumping full subtitles, Unblur gives you a 4-rung fading scaffold. Press `H` for Rung 2: pitch-preserved 0.75x speed. Still stuck? Press `H` for Rung 3: a Sound-Shape Hint that shows *where* words fuse and link without giving away a single word. Press `H` again for Rung 4: our deterministic offline Connected-Speech X-Ray. Powered by a 5,000-word CMUdict phonetic table and 247 reduction rules, it shows *why* the phrase blurred — *'kind of'* becomes *'kinda'*, and *'transitioned'* links right into *'into'*. Then click **Hear the Link**: it plays 0.75x and immediately replays at 1.0x so your ear locks onto the sound at real speed."

### [1:30 – 1:55] After: Blind 1.0x Re-Check & Spaced Re-Listening Loop
- **Visual:** Click **"Start Blind 1.0x Re-Check"** (`Pass 2`). Point out that hints are hidden and speed is locked to `1.0x`. Play blind at 1.0x, complete the phrase cleanly (`100%`), and show the **Before / After Listening Check** card jumping upward. Switch to the **Spaced Review** tab, click **"Preview Due Review (Demo)"**, play blind 1.0x, reveal X-Ray, and click **"Caught it at 1.0x — Advance stage"** to move the phrase from **Same-Night (+6h)** to **Day 3 (+72h)**.
- **Voiceover:**
  > "Now I switch to **Pass 2: Blind 1.0x Re-Check**. Hints disappear and speed locks to 1.0x. This time my ear separates every word cleanly, and the Before/After card proves the jump. Even better, every missed phrase enters a local **Same-Night → Day 3 → Day 7** spaced re-listening loop — replayed blind at 1.0x so your ear actually retains the sound pattern. Judges can test it immediately with **Preview Due Review (Demo)**."

### [1:55 – 2:20] Your Material + Accessibility + True Offline Mode
- **Visual:** Open **Your Material** tab. Click the sample chip `"You don't have to remember all of it."` to show instant offline X-Ray (`You don't have to ≈ y'don-hafta`, `remember ‿ all`, `all of it ≈ all-əv-it`). Scroll briefly to **Import Local Audio + Transcript** (`.mp3`/`.wav`/`.m4a` + `.vtt`/`.srt`). In the top bar, toggle **Atkinson Hyperlegible**, switch to **High contrast** and **Dark theme**, press **`?`** to show keyboard shortcuts, and toggle browser DevTools Offline mode + reload to prove the app still runs with zero network.
- **Voiceover:**
  > "Unblur isn't a hardcoded demo. In **Your Material**, paste any English sentence for instant offline X-Ray, or import your own lecture audio and `.vtt` or `.srt` subtitles — nothing leaves your device. Everything is 100% keyboard operable, supports Tap Word-Bank or Type Answer, includes Light, Dark, and High-Contrast themes plus locally bundled Atkinson Hyperlegible, and reloads completely offline via its Service Worker."

### [2:20 – 2:30] Closing
- **Visual:** Return cleanly to the Listen workbench on Dark theme with the waveform visible.
- **Voiceover:**
  > "Unblur removes the barrier between reading English on paper and understanding real lectures by ear — free, inclusive, and offline for every student. Thanks for watching."

---

## Verbatim Captions / Transcript (Accessible Text)

```text
00:00  Millions of non-native high-school and university students can read English textbooks cleanly on paper, yet get completely lost five seconds into a real English lecture.
00:10  It is not vocabulary. At natural speed, spoken English fuses known words together: "you don't have to remember all of it" sounds like "y'don-hafta remember-all-uv-it."
00:19  Turn captions off, and it is a blur. Turn captions on, and your eyes read while your ear never trains. And coaching apps cost twenty to forty dollars a month.
00:27  That is why I built Unblur: a free, offline-first listening bridge under one megabyte, with zero paid APIs.
00:34  Let's try a real NASA data scientist talking at natural 172 words per minute. On Pass 1, I listen blind at 1.0x.
00:41  [Audio clip plays: "We kind of transitioned into machine learning models, deep learning models..."]
00:47  I catch "machine learning models," but the beginning blurs right past me. Unblur scores my attempt word by word and automatically queues this phrase for spaced review.
00:56  Instead of dumping full subtitles, Unblur gives you a 4-rung fading scaffold. Press H for Rung 2: pitch-preserved 0.75x speed.
01:04  Still stuck? Press H for Rung 3: a Sound-Shape Hint that shows where words fuse and link without giving away a single word.
01:11  Press H again for Rung 4: our deterministic offline Connected-Speech X-Ray. Powered by a 5,000-word CMUdict phonetic table and 247 reduction rules, it shows why the phrase blurred: "kind of" becomes "kinda," and "transitioned" links right into "into."
01:24  Then click Hear the Link: it plays 0.75x and immediately replays at 1.0x so your ear locks onto the sound at real speed.
01:31  Now I switch to Pass 2: Blind 1.0x Re-Check. Hints disappear and speed locks to 1.0x. This time my ear separates every word cleanly, and the Before/After card proves the jump.
01:42  Even better, every missed phrase enters a local Same-Night, Day 3, and Day 7 spaced re-listening loop, replayed blind at 1.0x so your ear actually retains the sound pattern. Judges can test it immediately with Preview Due Review (Demo).
01:56  Unblur is not a hardcoded demo. In Your Material, paste any English sentence for instant offline X-Ray, or import your own lecture audio and VTT or SRT subtitles. Nothing leaves your device.
02:07  Everything is 100 percent keyboard operable, supports Tap Word-Bank or Type Answer, includes Light, Dark, and High-Contrast themes plus locally bundled Atkinson Hyperlegible, and reloads completely offline via its Service Worker.
02:21  Unblur removes the barrier between reading English on paper and understanding real lectures by ear: free, inclusive, and offline for every student. Thanks for watching.
```
