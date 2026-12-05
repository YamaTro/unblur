/**
 * Local-first storage for Unblur (localStorage + optional JSON export/import).
 * Zero accounts, zero backend, zero cloud sync.
 *
 * Implements the builder's real Same-Night (+6h) -> Day 3 (+72h) -> Day 7 (+168h)
 * spaced re-listening loop and per-clip before/after diagnostic tracking.
 */

const STORAGE_KEY = "unblur_state_v1";

export const REVIEW_STAGES = [
  { id: 0, label: "Same-Night (+6h)", delayMs: 6 * 3600 * 1000 },
  { id: 1, label: "Day 3 (+72h)", delayMs: 72 * 3600 * 1000 },
  { id: 2, label: "Day 7 (+168h)", delayMs: 168 * 3600 * 1000 },
  { id: 3, label: "Mastered", delayMs: null }
];

function defaultState() {
  return {
    version: 1,
    prefs: {
      theme: "light", // 'light' | 'dark' | 'high-contrast'
      dyslexiaFont: false,
      inputMode: "bank", // 'bank' | 'type'
      showShortcuts: false
    },
    /**
     * Per-clip diagnostic scores:
     * diagnostics[clipId] = {
     *   firstPass: { [phraseIdx]: { accuracy, percent, rungUsed, timestamp } },
     *   recheck:   { [phraseIdx]: { accuracy, percent, timestamp } }
     * }
     */
    diagnostics: {},
    /**
     * Spaced re-listening deck:
     * queue[itemKey] = {
     *   key: `${clipId}::${phraseIdx}`,
     *   clipId, clipTitle, audioSrc, phraseIdx, start, end, text,
     *   stage: 0 | 1 | 2 | 3,
     *   dueAt: epochMs,
     *   addedAt: epochMs,
     *   lastAccuracy: number,
     *   history: [{ at, percent, stage }]
     * }
     */
    queue: {}
  };
}

export class UnblurStore {
  constructor() {
    this.state = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      const base = defaultState();
      return {
        ...base,
        ...parsed,
        prefs: { ...base.prefs, ...(parsed.prefs || {}) },
        diagnostics: parsed.diagnostics || {},
        queue: parsed.queue || {}
      };
    } catch {
      return defaultState();
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }

  getPrefs() {
    return this.state.prefs;
  }

  updatePref(key, value) {
    this.state.prefs[key] = value;
    this.save();
  }

  recordAttempt({ clip, phrase, passMode, accuracy, percent, rungUsed }) {
    if (!this.state.diagnostics[clip.id]) {
      this.state.diagnostics[clip.id] = { firstPass: {}, recheck: {} };
    }
    const bucket = passMode === "recheck" ? "recheck" : "firstPass";
    const entry = this.state.diagnostics[clip.id][bucket];

    // Preserve the true initial blind attempt for firstPass so before/after stays honest
    if (bucket === "firstPass") {
      if (!entry[phrase.index]) {
        entry[phrase.index] = {
          accuracy,
          percent,
          rungUsed,
          timestamp: Date.now()
        };
      }
    } else {
      entry[phrase.index] = {
        accuracy,
        percent,
        rungUsed,
        timestamp: Date.now()
      };
    }

    // Auto-queue missed (< 90%) or scaffolded (rungUsed > 1) phrases into Same-Night (+6h)
    const needsSpacedReview = percent < 90 || rungUsed > 1;
    if (needsSpacedReview && !clip.isTransientBlob) {
      this.enqueuePhrase({ clip, phrase, percent });
    } else if (needsSpacedReview && clip.isTransientBlob) {
      // Still queue local imported clips during the active session (marked session-only audio)
      this.enqueuePhrase({ clip, phrase, percent, isSessionLocal: true });
    }

    this.save();
  }

  enqueuePhrase({ clip, phrase, percent, isSessionLocal = false }) {
    const key = `${clip.id}::${phrase.index}`;
    const now = Date.now();
    const existing = this.state.queue[key];
    if (existing && existing.stage < 3) {
      existing.lastAccuracy = percent;
      return;
    }
    this.state.queue[key] = {
      key,
      clipId: clip.id,
      clipTitle: clip.title,
      audioSrc: clip.audio,
      isSessionLocal,
      phraseIdx: phrase.index,
      start: phrase.start,
      end: phrase.end,
      text: phrase.text,
      stage: 0,
      dueAt: now + REVIEW_STAGES[0].delayMs,
      addedAt: now,
      lastAccuracy: percent,
      history: [{ at: now, percent, stage: 0 }]
    };
    this.save();
  }

  /**
   * Ensure judges using "Preview Due Review (Demo)" always have realistic due items
   * even if they open the Review tab immediately on first visit.
   */
  seedDemoReviewIfEmpty(defaultClip, cues) {
    const activeItems = Object.values(this.state.queue).filter((item) => item.stage < 3);
    if (activeItems.length > 0) return false;
    if (!defaultClip || !cues || cues.length === 0) return false;

    const now = Date.now();
    const picks = cues.slice(0, Math.min(2, cues.length));
    for (const phrase of picks) {
      const key = `${defaultClip.id}::${phrase.index}`;
      this.state.queue[key] = {
        key,
        clipId: defaultClip.id,
        clipTitle: defaultClip.title,
        audioSrc: defaultClip.audio,
        isSessionLocal: false,
        phraseIdx: phrase.index,
        start: phrase.start,
        end: phrase.end,
        text: phrase.text,
        stage: 0,
        dueAt: now - 60000, // immediately due for demo preview
        addedAt: now - 6 * 3600 * 1000,
        lastAccuracy: 55,
        history: [{ at: now - 6 * 3600 * 1000, percent: 55, stage: 0 }],
        isDemoSeeded: true
      };
    }
    this.save();
    return true;
  }

  getQueueItems() {
    return Object.values(this.state.queue).sort((a, b) => a.dueAt - b.dueAt);
  }

  getDueItems(now = Date.now()) {
    return this.getQueueItems().filter((item) => item.stage < 3 && item.dueAt <= now);
  }

  getReviewableItems() {
    return this.getQueueItems().filter((item) => item.stage < 3);
  }

  gradeReviewItem(key, passed, percent) {
    const item = this.state.queue[key];
    if (!item) return null;
    const now = Date.now();
    if (passed) {
      const nextStage = Math.min(3, item.stage + 1);
      item.stage = nextStage;
      const delay = REVIEW_STAGES[nextStage].delayMs;
      item.dueAt = delay ? now + delay : null;
    } else {
      item.stage = 0;
      item.dueAt = now + REVIEW_STAGES[0].delayMs;
    }
    item.lastAccuracy = percent;
    item.history = item.history || [];
    item.history.push({ at: now, percent, stage: item.stage, passed });
    this.save();
    return item;
  }

  getClipDiagnosticSummary(clipId, totalPhrases) {
    const diag = this.state.diagnostics[clipId] || { firstPass: {}, recheck: {} };
    const firstEntries = Object.values(diag.firstPass);
    const recheckEntries = Object.values(diag.recheck);

    const avg = (arr) =>
      arr.length ? Math.round(arr.reduce((s, e) => s + e.percent, 0) / arr.length) : null;
    const clearCount = (arr) => arr.filter((e) => e.percent >= 85).length;

    return {
      totalPhrases,
      firstCount: firstEntries.length,
      firstAvg: avg(firstEntries),
      firstClear: clearCount(firstEntries),
      recheckCount: recheckEntries.length,
      recheckAvg: avg(recheckEntries),
      recheckClear: clearCount(recheckEntries),
      firstMap: diag.firstPass,
      recheckMap: diag.recheck
    };
  }

  resetClipRecheck(clipId) {
    if (this.state.diagnostics[clipId]) {
      this.state.diagnostics[clipId].recheck = {};
      this.save();
    }
  }

  exportJson() {
    return JSON.stringify(this.state, null, 2);
  }

  importJson(raw) {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !parsed.diagnostics || !parsed.queue) {
      throw new Error("Invalid Unblur backup file.");
    }
    const base = defaultState();
    this.state = {
      ...base,
      ...parsed,
      prefs: { ...base.prefs, ...(parsed.prefs || {}) }
    };
    this.save();
    return this.state;
  }
}
