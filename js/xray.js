/**
 * Deterministic Offline Connected-Speech X-Ray Engine for Unblur.
 *
 * Uses:
 *  - data/reductions.json (~240 curated high-frequency reductions, coalescences, weak forms)
 *  - data/phonetic-flags.json (top 5,000 CMUdict words with startsVowel / endsConsonant / endsClusterTD / startsH bits)
 *  - Deterministic English spelling fallback for out-of-vocabulary words
 *
 * Zero network calls, zero AI APIs, deterministic output on any English text.
 */

const BIT_STARTS_VOWEL = 1;
const BIT_ENDS_CONSONANT = 2;
const BIT_ENDS_CLUSTER_TD = 4;
const BIT_STARTS_H = 8;

const SILENT_H_PREFIXES = ["honest", "honor", "honour", "hour", "heir"];
const CONSONANT_U_PREFIXES = ["uni", "use", "usu", "uti", "eu", "one", "once"];
const STRONG_PUNCT_RE = /[.!?;:,—–]/;

export class XRayEngine {
  constructor() {
    this.ready = false;
    this.phoneticMap = new Map();
    this.multiWordMap = new Map(); // length -> Map(pattern -> entry)
    this.weakFormMap = new Map();
    this.maxPhraseLen = 4;
    this.reductionCount = 0;
    this.phoneticWordCount = 0;
  }

  initFromData(reductionsData, phoneticData) {
    this.phoneticMap.clear();
    this.multiWordMap.clear();
    this.weakFormMap.clear();

    const buckets = phoneticData?.buckets || {};
    for (const [bitStr, wordList] of Object.entries(buckets)) {
      const bits = parseInt(bitStr, 10);
      if (!wordList) continue;
      for (const w of wordList.split(" ")) {
        if (w) this.phoneticMap.set(w, bits);
      }
    }
    this.phoneticWordCount = this.phoneticMap.size;

    const entries = reductionsData?.entries || [];
    this.reductionCount = entries.length;
    let maxLen = 1;
    for (const entry of entries) {
      const norm = entry.pattern.toLowerCase().trim();
      const parts = norm.split(/\s+/);
      if (parts.length === 1 && entry.kind === "weak") {
        this.weakFormMap.set(norm, entry);
      } else {
        const len = parts.length;
        if (len > maxLen) maxLen = len;
        if (!this.multiWordMap.has(len)) {
          this.multiWordMap.set(len, new Map());
        }
        this.multiWordMap.get(len).set(norm, entry);
      }
    }
    this.maxPhraseLen = maxLen;
    this.ready = true;
  }

  async load(basePath = "data") {
    const [redRes, phoRes] = await Promise.all([
      fetch(`${basePath}/reductions.json`),
      fetch(`${basePath}/phonetic-flags.json`)
    ]);
    if (!redRes.ok || !phoRes.ok) {
      throw new Error("Failed to load offline X-Ray phonetic tables.");
    }
    const [redData, phoData] = await Promise.all([redRes.json(), phoRes.json()]);
    this.initFromData(redData, phoData);
    return this;
  }

  getPhoneticFlags(rawWord) {
    const w = rawWord.toLowerCase().replace(/^[^a-z']+|[^a-z']+$/g, "");
    if (!w) {
      return { startsVowel: false, endsConsonant: false, endsClusterTD: false, startsH: false, source: "empty" };
    }
    if (this.phoneticMap.has(w)) {
      const bits = this.phoneticMap.get(w);
      return {
        startsVowel: Boolean(bits & BIT_STARTS_VOWEL),
        endsConsonant: Boolean(bits & BIT_ENDS_CONSONANT),
        endsClusterTD: Boolean(bits & BIT_ENDS_CLUSTER_TD),
        startsH: Boolean(bits & BIT_STARTS_H),
        source: "cmudict"
      };
    }

    // Spelling-based fallback for OOV words
    const clean = w.replace(/'/g, "");
    let startsVowel = /^[aeiou]/.test(clean);
    if (SILENT_H_PREFIXES.some((p) => clean.startsWith(p))) {
      startsVowel = true;
    } else if (CONSONANT_U_PREFIXES.some((p) => clean.startsWith(p))) {
      startsVowel = false;
    }

    const startsH = clean.startsWith("h") && !startsVowel;

    // Silent trailing -e usually leaves the preceding consonant audible (e.g. "make", "time")
    let effective = clean;
    if (effective.length > 2 && effective.endsWith("e") && !/[aeiou]e$/.test(effective)) {
      effective = effective.slice(0, -1);
    }
    // Trailing -y, -ow, -aw, -ew, -ay, -oy are vowel sounds
    const endsVowelSound =
      /[aeiouy]$/.test(effective) ||
      /(ow|aw|ew|ay|oy|igh|ough)$/.test(clean);
    const endsConsonant = !endsVowelSound && /[a-z]$/.test(effective);

    // Consonant cluster ending in t/d (e.g. "worked", "passed", "next", "hand", "don't")
    const endsClusterTD =
      /([bcdfghjklmnpqrstvwxz][td]|n't)$/.test(w) ||
      /[bcdfghjklmnpqrstvwxz]ed$/.test(clean);

    return { startsVowel, endsConsonant, endsClusterTD, startsH, source: "fallback" };
  }

  tokenize(text) {
    const rawTokens = text.trim().split(/\s+/).filter(Boolean);
    return rawTokens.map((raw, idx) => {
      const m = raw.match(/^([^A-Za-z0-9']*)([A-Za-z0-9'.-]+?)([^A-Za-z0-9']*)$/);
      const lead = m ? m[1] : "";
      const core = m ? m[2] : raw;
      const trail = m ? m[3] : "";
      const norm = core.toLowerCase();
      return {
        index: idx,
        raw,
        lead,
        core,
        trail,
        norm,
        hasClauseBreakAfter: STRONG_PUNCT_RE.test(trail),
        flags: this.getPhoneticFlags(norm)
      };
    });
  }

  analyze(text) {
    const tokens = this.tokenize(text);
    const n = tokens.length;

    // Track annotations per token / span
    const spans = []; // { start, end, type: 'reduction'|'coalescence'|'weak'|'word', entry?, tokens, elision?, linkAfter? }
    const features = []; // Plain-English breakdown items for learner inspection

    let i = 0;
    while (i < n) {
      let matched = null;
      // 1. Greedy multi-word reduction / coalescence match
      for (let len = Math.min(this.maxPhraseLen, n - i); len >= 2; len--) {
        const mapForLen = this.multiWordMap.get(len);
        if (!mapForLen) continue;
        // Do not cross clause punctuation between words in the phrase
        let crossesBreak = false;
        for (let k = i; k < i + len - 1; k++) {
          if (tokens[k].hasClauseBreakAfter) {
            crossesBreak = true;
            break;
          }
        }
        if (crossesBreak) continue;

        const phraseKey = tokens
          .slice(i, i + len)
          .map((t) => t.norm)
          .join(" ");
        if (mapForLen.has(phraseKey)) {
          matched = { len, entry: mapForLen.get(phraseKey) };
          break;
        }
      }

      if (matched) {
        const spanTokens = tokens.slice(i, i + matched.len);
        const span = {
          id: `f-${spans.length}`,
          start: i,
          end: i + matched.len - 1,
          type: matched.entry.kind, // 'reduction' or 'coalescence'
          entry: matched.entry,
          tokens: spanTokens,
          elision: null,
          linkAfter: null
        };
        spans.push(span);
        features.push({
          id: span.id,
          type: span.type,
          written: spanTokens.map((t) => t.core).join(" "),
          spoken: matched.entry.spoken,
          note: matched.entry.note
        });
        i += matched.len;
        continue;
      }

      // 2. Single-word weak form (avoid sentence-final or clause-final function words, which stay strong)
      const tok = tokens[i];
      const isClauseFinal = i === n - 1 || tok.hasClauseBreakAfter;
      const weakEntry = !isClauseFinal ? this.weakFormMap.get(tok.norm) : null;

      spans.push({
        id: `f-${spans.length}`,
        start: i,
        end: i,
        type: weakEntry ? "weak" : "word",
        entry: weakEntry || null,
        tokens: [tok],
        elision: null,
        linkAfter: null
      });
      if (weakEntry) {
        features.push({
          id: `f-${spans.length - 1}`,
          type: "weak",
          written: tok.core,
          spoken: weakEntry.spoken,
          note: weakEntry.note
        });
      }
      i += 1;
    }

    // 3. Cross-boundary C->V linking & T/D cluster elision between adjacent spans
    for (let s = 0; s < spans.length - 1; s++) {
      const cur = spans[s];
      const next = spans[s + 1];
      const lastTok = cur.tokens[cur.tokens.length - 1];
      const nextTok = next.tokens[0];

      if (lastTok.hasClauseBreakAfter) continue;

      // C -> V linking
      if (lastTok.flags.endsConsonant && nextTok.flags.startsVowel) {
        const linkId = `link-${s}`;
        cur.linkAfter = {
          id: linkId,
          from: lastTok.core,
          to: nextTok.core,
          note: `Final consonant of "${lastTok.core}" glides smoothly onto the opening vowel of "${nextTok.core}".`
        };
        features.push({
          id: linkId,
          type: "link",
          written: `${lastTok.core} ‿ ${nextTok.core}`,
          spoken: `${lastTok.core}‿${nextTok.core}`,
          note: cur.linkAfter.note
        });
      } else if (
        cur.type === "word" &&
        lastTok.flags.endsClusterTD &&
        !nextTok.flags.startsVowel &&
        /[td]$/i.test(lastTok.core)
      ) {
        // Consonant-cluster T/D elision before a following consonant
        const droppedChar = lastTok.core.slice(-1);
        const elisionId = `elide-${s}`;
        let writtenStem = lastTok.core.slice(0, -1);
        let writtenDrop = droppedChar;
        let spokenStem = writtenStem;

        // Handle silent-'e' past-tense -ed forms (e.g. called -> call, ingrained -> ingrain, learned -> learn)
        // endsClusterTD already guarantees a consonant phoneme precedes /d/ or /t/.
        if (lastTok.core.length > 3 && /[bcdfghjklmnpqrstvwxz]ed$/i.test(lastTok.core)) {
          const withoutD = lastTok.core.slice(0, -1);
          if (!this.phoneticMap.has(withoutD.toLowerCase())) {
            const withoutED = lastTok.core.slice(0, -2);
            const doubledMatch = withoutED.match(/([bcdfgmnprt])\1$/i);
            if (
              doubledMatch &&
              withoutED.length > 2 &&
              this.phoneticMap.has(withoutED.slice(0, -1).toLowerCase())
            ) {
              writtenStem = withoutED.slice(0, -1);
              writtenDrop = lastTok.core.slice(writtenStem.length);
              spokenStem = writtenStem;
            } else {
              writtenStem = withoutED;
              writtenDrop = lastTok.core.slice(-2);
              spokenStem = withoutED;
            }
          }
        }

        cur.elision = {
          id: elisionId,
          char: droppedChar,
          stem: writtenStem,
          droppedText: writtenDrop,
          spokenStem,
          nextWord: nextTok.core,
          note: `Final "${droppedChar}" in "${lastTok.core}" sits between consonants before "${nextTok.core}" and often softens or drops.`
        };
        features.push({
          id: elisionId,
          type: "elision",
          written: `${cur.elision.stem}(${cur.elision.droppedText}) ${nextTok.core}`,
          spoken: `${cur.elision.spokenStem} ${nextTok.core}`,
          note: cur.elision.note
        });
      }
    }

    const counts = {
      reduction: features.filter((f) => f.type === "reduction" || f.type === "coalescence").length,
      link: features.filter((f) => f.type === "link").length,
      elision: features.filter((f) => f.type === "elision").length,
      weak: features.filter((f) => f.type === "weak").length
    };

    return { text, tokens, spans, features, counts };
  }

  /**
   * Rung 3: Sound-Shape / Link-Map Hint.
   * Shows WHERE reductions, weak forms, C->V links, and (t)/(d) elisions occur
   * WITHOUT revealing the actual words.
   */
  renderLinkMapHint(analysis) {
    const parts = [];
    for (const span of analysis.spans) {
      const wordCount = span.tokens.length;
      const totalChars = span.tokens.reduce((acc, t) => acc + t.core.length, 0);
      const widthCh = Math.max(2, Math.min(12, Math.round(totalChars * 0.7)));

      if (span.type === "reduction" || span.type === "coalescence") {
        parts.push(
          `<span class="hint-chip hint-reduction" title="${wordCount} words fused together">` +
            `<span class="hint-sym" aria-hidden="true">≈</span>` +
            `<span class="hint-bar" style="width:${Math.max(4, widthCh)}ch"></span>` +
            `<span class="hint-tag">${wordCount} fused</span>` +
          `</span>`
        );
      } else if (span.type === "weak") {
        parts.push(
          `<span class="hint-chip hint-weak" title="Quick unstressed function word">` +
            `<span class="hint-sym" aria-hidden="true">·</span>` +
            `<span class="hint-bar hint-bar-short" style="width:2ch"></span>` +
          `</span>`
        );
      } else if (span.elision) {
        parts.push(
          `<span class="hint-chip hint-elision" title="Final (${span.elision.char}) softens or drops">` +
            `<span class="hint-bar" style="width:${widthCh}ch"></span>` +
            `<span class="hint-elide-mark">(${escapeHtml(span.elision.char)})</span>` +
          `</span>`
        );
      } else {
        parts.push(
          `<span class="hint-chip hint-word" title="Content word">` +
            `<span class="hint-bar" style="width:${widthCh}ch"></span>` +
          `</span>`
        );
      }

      const lastTok = span.tokens[span.tokens.length - 1];
      if (span.linkAfter) {
        parts.push(`<span class="hint-link-arc" title="Consonant links into next vowel" aria-label="links to">‿</span>`);
      } else if (lastTok.trail) {
        parts.push(`<span class="hint-punct">${escapeHtml(lastTok.trail)}</span>`);
      }
    }
    return `<div class="link-map-row" aria-label="Sound-shape hint without revealing words">${parts.join(" ")}</div>`;
  }

  /**
   * Rung 4 & Sandbox: Full X-Ray Reveal HTML.
   * Encodes every feature with color + symbol/pattern + text cue (never color alone).
   */
  renderXRayHtml(analysis) {
    const parts = [];
    for (const span of analysis.spans) {
      const firstLead = escapeHtml(span.tokens[0].lead);
      const lastTrail = escapeHtml(span.tokens[span.tokens.length - 1].trail);

      if (span.type === "reduction" || span.type === "coalescence") {
        const phraseText = span.tokens
          .map((t, idx) => (idx === 0 ? t.core : t.raw))
          .join(" ")
          .replace(/[.,!?;:]+$/, "");
        parts.push(
          `<span class="xr-cluster">${firstLead}<span class="xr-token xr-reduction" tabindex="0" data-feature-id="${span.id}" title="${escapeHtml(span.entry.note)}">` +
            `<span class="xr-written">${escapeHtml(phraseText)}</span>` +
            `<span class="xr-cue"><span class="xr-ico" aria-hidden="true">≈</span>${escapeHtml(span.entry.spoken)}</span>` +
          `</span>${lastTrail}</span>`
        );
      } else if (span.type === "weak") {
        const tok = span.tokens[0];
        parts.push(
          `<span class="xr-cluster">${firstLead}<span class="xr-token xr-weak" tabindex="0" data-feature-id="${span.id}" title="${escapeHtml(span.entry.note)}">` +
            `<span class="xr-written">${escapeHtml(tok.core)}</span>` +
            `<span class="xr-cue"><span class="xr-ico" aria-hidden="true">·</span>${escapeHtml(span.entry.spoken)}</span>` +
          `</span>${lastTrail}</span>`
        );
      } else if (span.elision) {
        const dropDisplay = span.elision.droppedText || span.elision.char;
        parts.push(
          `<span class="xr-cluster">${firstLead}<span class="xr-token xr-elision" tabindex="0" data-feature-id="${span.elision.id}" title="${escapeHtml(span.elision.note)}">` +
            `<span class="xr-written">${escapeHtml(span.elision.stem)}<span class="xr-dropped">(${escapeHtml(dropDisplay)})</span></span>` +
            `<span class="xr-cue"><span class="xr-ico" aria-hidden="true">⊘</span>drop ${escapeHtml(span.elision.char)}</span>` +
          `</span>${lastTrail}</span>`
        );
      } else {
        const tok = span.tokens[0];
        parts.push(`<span class="xr-plain">${firstLead}${escapeHtml(tok.core)}${lastTrail}</span>`);
      }

      if (span.linkAfter) {
        parts.push(
          `<span class="xr-link-arc" tabindex="0" data-feature-id="${span.linkAfter.id}" title="${escapeHtml(span.linkAfter.note)}" aria-label="Consonant to vowel link">‿</span>`
        );
      }
    }
    return `<div class="xray-line">${parts.join(" ")}</div>`;
  }
}

export function normalizeWord(w) {
  return w
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, "");
}

export function splitWords(text) {
  return text
    .trim()
    .split(/\s+/)
    .map(normalizeWord)
    .filter(Boolean);
}

/**
 * Longest Common Subsequence word-level diff between learner's attempt and reference phrase.
 * Returns { accuracy (0..1), matchedCount, totalRef, ops: [{ type: 'match'|'miss'|'extra', word }] }
 */
export function compareKey(w) {
  return normalizeWord(w).replace(/'/g, "");
}

export function diffAttempt(attemptText, referenceText) {
  const ref = splitWords(referenceText);
  const att = splitWords(attemptText);
  const m = ref.length;
  const n = att.length;

  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (compareKey(ref[i - 1]) === compareKey(att[j - 1])) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  const ops = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && compareKey(ref[i - 1]) === compareKey(att[j - 1])) {
      ops.push({ type: "match", word: ref[i - 1] });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      ops.push({ type: "extra", word: att[j - 1] });
      j--;
    } else {
      ops.push({ type: "miss", word: ref[i - 1] });
      i--;
    }
  }
  ops.reverse();

  const matchedCount = dp[m][n];
  // Penalize extra hallucinated words lightly so spamming words can't score 100%
  const extraCount = Math.max(0, n - matchedCount);
  const denom = Math.max(1, m + Math.floor(extraCount * 0.5));
  const accuracy = Math.max(0, Math.min(1, matchedCount / denom));

  return {
    accuracy,
    percent: Math.round(accuracy * 100),
    matchedCount,
    totalRef: m,
    extraCount,
    ops
  };
}

/**
 * Deterministic word-bank generator for Tap Mode.
 * Includes every word from the phrase plus 3 plausible connected-speech distractors.
 */
const DISTRACTOR_POOL = [
  "to", "of", "the", "a", "for", "and", "in", "on", "at", "have",
  "going", "kind", "want", "need", "are", "you", "your", "that", "about", "from"
];

export function buildWordBank(referenceText, seedOffset = 0) {
  const refWords = splitWords(referenceText);
  const uniqueSet = new Set(refWords);

  // Pick up to 3 distractors not already in the phrase
  const distractors = [];
  for (let k = 0; k < DISTRACTOR_POOL.length && distractors.length < 3; k++) {
    const cand = DISTRACTOR_POOL[(k + seedOffset * 5) % DISTRACTOR_POOL.length];
    if (!uniqueSet.has(cand)) {
      distractors.push(cand);
      uniqueSet.add(cand);
    }
  }

  const items = [
    ...refWords.map((w, idx) => ({ id: `w-${idx}`, word: w, isDistractor: false })),
    ...distractors.map((w, idx) => ({ id: `d-${idx}`, word: w, isDistractor: true }))
  ];

  // Deterministic Fisher-Yates shuffle based on phrase hash
  let hash = 2166136261 ^ seedOffset;
  for (let c = 0; c < referenceText.length; c++) {
    hash ^= referenceText.charCodeAt(c);
    hash = Math.imul(hash, 16777619);
  }
  const nextRand = () => {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    return ((hash >>> 0) % 10000) / 10000;
  };
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
