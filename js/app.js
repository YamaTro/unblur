import { XRayEngine, diffAttempt, buildWordBank, escapeHtml } from "./xray.js";
import { parseSubtitles, formatTimeMs } from "./vtt.js";
import { UnblurStore, REVIEW_STAGES } from "./storage.js";
import { PhraseAudioPlayer, computeLocalWaveformPeaks } from "./audio-player.js";

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

const engine = new XRayEngine();
const store = new UnblurStore();
const player = new PhraseAudioPlayer($("#audio-engine"));

const appState = {
  activeTab: "listen",
  clips: [],
  cuesByClip: new Map(), // clipId -> [{ index, start, end, text }]
  activeClipId: null,
  phraseIdx: 0,
  passMode: "first", // 'first' | 'recheck'
  currentRung: 1, // 1..4
  wordBank: [],
  wordBankRevealed: false,
  selectedChipIds: [],
  checkedThisPhrase: false,
  // Review session state
  activeReviewItem: null,
  reviewDemoMode: false,
  reviewQueueCursor: 0,
  reviewPool: []
};

function announce(msg) {
  const el = $("#live-region");
  if (!el) return;
  el.textContent = "";
  requestAnimationFrame(() => {
    el.textContent = msg;
  });
}

function getActiveClip() {
  return appState.clips.find((c) => c.id === appState.activeClipId) || appState.clips[0] || null;
}

function getActiveCues() {
  const clip = getActiveClip();
  if (!clip) return [];
  return appState.cuesByClip.get(clip.id) || [];
}

function getActivePhrase() {
  const cues = getActiveCues();
  return cues[appState.phraseIdx] || null;
}

/* =========================================================================
   Initialization
   ========================================================================= */

async function init() {
  applyPreferences();
  bindHeaderAndTabs();
  bindPlayerEvents();
  bindListenControls();
  bindReviewControls();
  bindMaterialControls();
  bindKeyboardShortcuts();
  bindFirstGestureAudioPrime();
  registerServiceWorker();

  try {
    const engineReady = engine.load("data");
    const clipsRes = await fetch("data/clips.json");
    const clipsJson = await clipsRes.json();
    appState.clips = clipsJson.clips || [];

    // Preload all bundled VTT files so phrase counts and offline switching are instant
    await Promise.all(
      appState.clips.map(async (clip) => {
        const res = await fetch(clip.vtt);
        const text = await res.text();
        appState.cuesByClip.set(clip.id, parseSubtitles(text));
      })
    );

    renderClipPicker();
    if (appState.clips.length > 0) {
      selectClip(appState.clips[0].id);
    }
    updateReviewDashboard();
    await engineReady;
    runSandboxAnalysis();
    announce("Unblur loaded and ready offline.");
  } catch (err) {
    console.error(err);
    $("#active-clip-title").textContent = "Could not load clip data. Serve this folder over HTTP or check offline cache.";
  }
}

/* =========================================================================
   Preferences & Accessibility Chrome
   ========================================================================= */

function applyPreferences() {
  const prefs = store.getPrefs();
  document.documentElement.setAttribute("data-theme", prefs.theme || "light");
  $("#theme-select").value = prefs.theme || "light";

  const useAtkinson = Boolean(prefs.dyslexiaFont);
  document.documentElement.setAttribute("data-font", useAtkinson ? "atkinson" : "default");
  $("#font-toggle").setAttribute("aria-pressed", String(useAtkinson));

  const showKeys = Boolean(prefs.showShortcuts);
  $("#shortcuts-panel").hidden = !showKeys;
  $("#shortcuts-toggle").setAttribute("aria-expanded", String(showKeys));

  setInputMode(prefs.inputMode || "bank", false);
}

function bindHeaderAndTabs() {
  $("#theme-select").addEventListener("change", (e) => {
    const val = e.target.value;
    document.documentElement.setAttribute("data-theme", val);
    store.updatePref("theme", val);
    announce(`Switched to ${val} theme.`);
  });

  $("#font-toggle").addEventListener("click", () => {
    const next = !store.getPrefs().dyslexiaFont;
    store.updatePref("dyslexiaFont", next);
    document.documentElement.setAttribute("data-font", next ? "atkinson" : "default");
    $("#font-toggle").setAttribute("aria-pressed", String(next));
    announce(next ? "Atkinson Hyperlegible font enabled." : "Default system font restored.");
  });

  $("#shortcuts-toggle").addEventListener("click", () => {
    toggleShortcutsPanel();
  });

  const tabs = $$(".nav-tab");
  tabs.forEach((tab, idx) => {
    tab.addEventListener("click", () => switchTab(tab.dataset.tab));
    tab.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        const nextTab = tabs[(idx + 1) % tabs.length];
        nextTab.focus();
        switchTab(nextTab.dataset.tab);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        const prevTab = tabs[(idx - 1 + tabs.length) % tabs.length];
        prevTab.focus();
        switchTab(prevTab.dataset.tab);
      } else if (e.key === "Home") {
        e.preventDefault();
        tabs[0].focus();
        switchTab(tabs[0].dataset.tab);
      } else if (e.key === "End") {
        e.preventDefault();
        tabs[tabs.length - 1].focus();
        switchTab(tabs[tabs.length - 1].dataset.tab);
      }
    });
  });

  window.addEventListener("online", updateOfflinePill);
  window.addEventListener("offline", updateOfflinePill);
  updateOfflinePill();
}

function toggleShortcutsPanel() {
  const panel = $("#shortcuts-panel");
  const next = panel.hidden;
  panel.hidden = !next;
  $("#shortcuts-toggle").setAttribute("aria-expanded", String(next));
  store.updatePref("showShortcuts", next);
}

function updateOfflinePill() {
  const pill = $("#offline-status");
  if (!pill) return;
  if (!navigator.onLine) {
    pill.textContent = "Offline mode active";
  } else {
    pill.textContent = "Offline-ready · 0 APIs";
  }
}

function switchTab(tabName) {
  player.stop();
  appState.activeTab = tabName;
  $$(".nav-tab").forEach((t) => {
    const active = t.dataset.tab === tabName;
    t.classList.toggle("is-active", active);
    t.setAttribute("aria-selected", String(active));
  });
  $$(".tab-panel").forEach((p) => {
    p.hidden = p.id !== `panel-${tabName}`;
  });
  if (tabName === "review") {
    updateReviewDashboard();
  }
}

/* =========================================================================
   Clip Picker & Workbench State
   ========================================================================= */

function renderClipPicker() {
  const container = $("#clip-list");
  container.innerHTML = "";
  for (const clip of appState.clips) {
    const cues = appState.cuesByClip.get(clip.id) || [];
    const summary = store.getClipDiagnosticSummary(clip.id, cues.length);
    const isSelected = clip.id === appState.activeClipId;

    let badgeText = `${cues.length} phrases`;
    if (summary.firstAvg !== null && summary.recheckAvg !== null) {
      badgeText = `${summary.firstAvg}% → ${summary.recheckAvg}%`;
    } else if (summary.firstAvg !== null) {
      badgeText = `Pass 1: ${summary.firstAvg}%`;
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `clip-card${isSelected ? " is-selected" : ""}`;
    btn.setAttribute("role", "listitem");
    btn.setAttribute("aria-pressed", String(isSelected));
    btn.dataset.clipId = clip.id;
    btn.innerHTML = `
      <span class="clip-card-top">
        <span>${escapeHtml(clip.category)}</span>
        <span>${escapeHtml(badgeText)}</span>
      </span>
      <span class="clip-card-title">${escapeHtml(clip.title)}</span>
      <span class="clip-card-meta">${escapeHtml(clip.level || "")} · ${escapeHtml(clip.speaker || "Local audio")}</span>
    `;
    btn.addEventListener("click", () => selectClip(clip.id));
    container.appendChild(btn);
  }
}

function selectClip(clipId) {
  player.stop();
  appState.activeClipId = clipId;
  appState.phraseIdx = 0;
  appState.passMode = "first";
  const clip = getActiveClip();
  if (!clip) return;

  player.loadSource(clip.audio);
  $("#active-clip-category").textContent = clip.category;
  $("#active-clip-wpm").textContent = clip.level || "Local clip";
  $("#active-clip-speaker").textContent = clip.speaker || "";
  $("#active-clip-title").textContent = clip.title;

  renderClipPicker();
  renderWaveformBars(clip);
  setPassMode("first", false);
  loadPhrase(0);
  updateDiagnosticCard();
  announce(`Loaded clip: ${clip.title}`);
}

function setPassMode(mode, resetPhrase = true) {
  player.stop();
  appState.passMode = mode;
  $("#mode-first").classList.toggle("is-active", mode === "first");
  $("#mode-first").setAttribute("aria-pressed", String(mode === "first"));
  $("#mode-recheck").classList.toggle("is-active", mode === "recheck");
  $("#mode-recheck").setAttribute("aria-pressed", String(mode === "recheck"));
  $("#recheck-banner").hidden = mode !== "recheck";

  if (mode === "recheck") {
    // Blind 1.0x re-check locks speed to natural 1.0x and hides hints
    setPlaybackSpeed(1.0);
    $$(".speed-btn").forEach((b) => {
      b.disabled = b.dataset.rate !== "1";
    });
    $("#btn-next-rung").hidden = true;
  } else {
    $$(".speed-btn").forEach((b) => {
      b.disabled = false;
    });
    $("#btn-next-rung").hidden = false;
  }

  if (resetPhrase) {
    loadPhrase(0);
  } else {
    renderPhraseDots();
    renderRungState();
  }
}

function loadPhrase(idx) {
  const cues = getActiveCues();
  if (!cues.length) return;
  player.stop();

  appState.phraseIdx = Math.max(0, Math.min(cues.length - 1, idx));
  appState.currentRung = 1;
  appState.checkedThisPhrase = false;
  appState.selectedChipIds = [];

  if (appState.passMode === "recheck") {
    setPlaybackSpeed(1.0);
  } else {
    setPlaybackSpeed(1.0);
  }

  const phrase = getActivePhrase();
  $("#phrase-counter").textContent = `Phrase ${appState.phraseIdx + 1} of ${cues.length}`;
  $("#btn-prev-phrase").disabled = appState.phraseIdx === 0;
  $("#btn-next-phrase").disabled = appState.phraseIdx === cues.length - 1;
  $("#phrase-time-range").textContent = `${formatTimeMs(phrase.start)} – ${formatTimeMs(phrase.end)}`;

  // Reset input & feedback
  appState.wordBank = buildWordBank(phrase.text, appState.phraseIdx + 1);
  appState.wordBankRevealed = false;
  $("#type-answer-input").value = "";
  const fb = $("#feedback-box");
  delete fb.dataset.playbackError;
  fb.hidden = true;
  fb.innerHTML = "";
  $("#btn-try-again").hidden = true;

  renderPhraseDots();
  highlightWaveformPhrase();
  renderRungState();
  renderWordBank();
  renderAnswerTray();
}

function renderPhraseDots() {
  const clip = getActiveClip();
  const cues = getActiveCues();
  const summary = store.getClipDiagnosticSummary(clip.id, cues.length);
  const map = appState.passMode === "recheck" ? summary.recheckMap : summary.firstMap;

  const wrap = $("#phrase-dots");
  wrap.innerHTML = "";
  cues.forEach((cue, i) => {
    const rec = map[i];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "phrase-dot";
    if (i === appState.phraseIdx) btn.classList.add("is-current");
    let sym = String(i + 1);
    let label = `Phrase ${i + 1}`;
    if (rec) {
      if (rec.percent >= 85) {
        btn.classList.add("is-clear");
        sym = `${i + 1}✓`;
        label += `, ${rec.percent}% clear`;
      } else {
        btn.classList.add("is-missed");
        sym = `${i + 1}△`;
        label += `, ${rec.percent}% needs review`;
      }
    }
    btn.textContent = sym;
    btn.setAttribute("aria-label", label);
    btn.setAttribute("aria-current", i === appState.phraseIdx ? "step" : "false");
    btn.addEventListener("click", () => loadPhrase(i));
    wrap.appendChild(btn);
  });
}

/* =========================================================================
   Waveform & Audio Deck
   ========================================================================= */

function renderWaveformBars(clip) {
  const wrap = $("#waveform-bars");
  wrap.innerHTML = "";
  const peaks = clip.peaks && clip.peaks.length ? clip.peaks : Array(96).fill(0.35);
  peaks.forEach((p, idx) => {
    const bar = document.createElement("span");
    bar.className = "wave-bar";
    bar.dataset.idx = String(idx);
    bar.style.height = `${Math.max(10, Math.round(p * 100))}%`;
    wrap.appendChild(bar);
  });
}

function highlightWaveformPhrase() {
  const clip = getActiveClip();
  const phrase = getActivePhrase();
  if (!clip || !phrase) return;
  const cues = getActiveCues();
  const totalDur = clip.duration || (cues.length ? cues[cues.length - 1].end : 1);

  const startPct = Math.max(0, Math.min(100, (phrase.start / totalDur) * 100));
  const endPct = Math.max(startPct + 1, Math.min(100, (phrase.end / totalDur) * 100));

  const region = $("#waveform-region");
  region.style.left = `${startPct}%`;
  region.style.width = `${endPct - startPct}%`;
  $("#waveform-playhead").style.left = `${startPct}%`;

  const bars = $$("#waveform-bars .wave-bar");
  const totalBars = bars.length || 1;
  bars.forEach((b, i) => {
    const pct = ((i + 0.5) / totalBars) * 100;
    b.classList.toggle("is-in-phrase", pct >= startPct && pct <= endPct);
  });
}

function bindFirstGestureAudioPrime() {
  const onFirstPointerDown = () => {
    const activeClip = getActiveClip();
    if (!activeClip) return;
    document.removeEventListener("pointerdown", onFirstPointerDown, true);
    player.loadSource(activeClip.audio);
  };
  document.addEventListener("pointerdown", onFirstPointerDown, true);
}

function showPlaybackNotice(msg) {
  const fb = $("#feedback-box");
  if (fb) {
    fb.hidden = false;
    fb.dataset.playbackError = "true";
    fb.innerHTML = `
      <div class="feedback-head">
        <span class="score-pill is-needs-work">Playback notice</span>
      </div>
      <p class="queue-notice">${escapeHtml(msg)}</p>
    `;
  }
  if (appState.activeTab === "review") {
    const card = $("#review-session-card");
    if (card && !card.hidden) {
      let notice = $("#review-playback-notice");
      if (!notice) {
        notice = document.createElement("p");
        notice.id = "review-playback-notice";
        notice.className = "queue-notice";
        const deck = card.querySelector(".deck-controls");
        if (deck) deck.insertAdjacentElement("afterend", notice);
      }
      notice.hidden = false;
      notice.textContent = msg;
    }
  }
}

function clearPlaybackNotice() {
  const fb = $("#feedback-box");
  if (fb && fb.dataset.playbackError === "true") {
    delete fb.dataset.playbackError;
    fb.hidden = true;
    fb.innerHTML = "";
  }
  const revNotice = $("#review-playback-notice");
  if (revNotice) {
    revNotice.hidden = true;
    revNotice.textContent = "";
  }
}

function bindPlayerEvents() {
  player.on("state", (st) => {
    if (st.isPlaying) {
      clearPlaybackNotice();
    }
    const playBtnLabel = $("#play-label");
    const playIcon = $("#play-icon");
    if (appState.activeTab === "listen") {
      if (st.isLoading) {
        playBtnLabel.textContent = "Loading…";
        playIcon.textContent = "…";
      } else if (st.chainMode === "hear-link-slow") {
        playBtnLabel.textContent = "Playing 0.75x...";
        playIcon.textContent = "■";
      } else if (st.chainMode === "hear-link-gap") {
        playBtnLabel.textContent = "Next: 1.0x...";
        playIcon.textContent = "■";
      } else if (st.chainMode === "hear-link-fast") {
        playBtnLabel.textContent = "Playing 1.0x...";
        playIcon.textContent = "■";
      } else if (st.isPlaying) {
        playBtnLabel.textContent = `Stop (${st.rate}x)`;
        playIcon.textContent = "■";
      } else {
        playBtnLabel.textContent = "Play Phrase";
        playIcon.textContent = "▶";
      }
    } else if (appState.activeTab === "review") {
      const revPlayBtn = $("#btn-review-play");
      if (revPlayBtn) {
        if (st.isLoading) {
          revPlayBtn.innerHTML = `<span aria-hidden="true">…</span> Loading…`;
        } else {
          revPlayBtn.innerHTML = `<span aria-hidden="true">▶</span> Play Blind 1.0x`;
        }
      }
    }
  });

  player.on("progress", ({ currentTime }) => {
    const clip = getActiveClip();
    if (!clip || appState.activeTab !== "listen") return;
    const cues = getActiveCues();
    const totalDur = clip.duration || (cues.length ? cues[cues.length - 1].end : 1);
    const pct = Math.max(0, Math.min(100, (currentTime / totalDur) * 100));
    $("#waveform-playhead").style.left = `${pct}%`;
  });

  player.on("error", (msg, meta) => {
    if (meta && meta.code === "hear-link-chain-blocked") {
      $$(".speed-btn").forEach((b) => {
        const match = parseFloat(b.dataset.rate) === 1.0;
        b.classList.toggle("is-active", match);
        b.setAttribute("aria-pressed", String(match));
      });
    }
    showPlaybackNotice(msg);
    announce(msg);
  });
}

function setPlaybackSpeed(rate) {
  player.setRate(rate);
  $$(".speed-btn").forEach((b) => {
    const match = parseFloat(b.dataset.rate) === rate;
    b.classList.toggle("is-active", match);
    b.setAttribute("aria-pressed", String(match));
  });
}

function playCurrentPhrase() {
  const phrase = getActivePhrase();
  if (!phrase) {
    const msg = "Clip is still loading — tap Play again in a moment.";
    showPlaybackNotice(msg);
    announce(msg);
    return;
  }
  if (player.isPending) return;
  if (player.isPlaying || player.chainTimer) {
    player.stop();
    return;
  }
  const clip = getActiveClip();
  player.loadSource(clip.audio);
  player.playRange(phrase.start, phrase.end, appState.passMode === "recheck" ? 1.0 : player.rate);
  if (!appState.wordBankRevealed) {
    revealWordBank(false);
  }
}

/* =========================================================================
   4-Rung Fading Scaffold
   ========================================================================= */

function advanceRung() {
  if (appState.passMode === "recheck") return;
  if (appState.currentRung >= 4) return;
  appState.currentRung += 1;

  if (appState.currentRung === 2) {
    setPlaybackSpeed(0.75);
    announce("Rung 2 unlocked: pitch-preserved 0.75x slow playback.");
    const phrase = getActivePhrase();
    if (phrase) {
      player.loadSource(getActiveClip().audio);
      player.playRange(phrase.start, phrase.end, 0.75);
    }
  } else if (appState.currentRung === 3) {
    announce("Rung 3 unlocked: Sound-Shape Link-Map hint shown without revealing words.");
  } else if (appState.currentRung === 4) {
    announce("Rung 4 unlocked: Full Connected-Speech X-Ray revealed.");
  }

  renderRungState();
}

function renderRungState() {
  const rung = appState.passMode === "recheck" ? 1 : appState.currentRung;

  $$("#rung-ladder .rung-step").forEach((el) => {
    const n = parseInt(el.dataset.rung, 10);
    el.classList.toggle("is-current", n === rung);
    el.classList.toggle("is-reached", n <= rung);
  });

  const advBtn = $("#btn-next-rung");
  if (rung === 1) {
    advBtn.disabled = false;
    advBtn.querySelector("span").textContent = "Step to Rung 2 (0.75x Slow)";
  } else if (rung === 2) {
    advBtn.disabled = false;
    advBtn.querySelector("span").textContent = "Step to Rung 3 (Sound-Shape Hint)";
  } else if (rung === 3) {
    advBtn.disabled = false;
    advBtn.querySelector("span").textContent = "Step to Rung 4 (Full X-Ray)";
  } else {
    advBtn.disabled = true;
    advBtn.querySelector("span").textContent = "Rung 4 Active (Full X-Ray)";
  }

  const stage = $("#scaffold-stage");
  const phrase = getActivePhrase();
  if (!phrase || rung < 3) {
    stage.hidden = true;
    stage.innerHTML = "";
    return;
  }

  const analysis = engine.analyze(phrase.text);
  stage.hidden = false;

  if (rung === 3) {
    const featSummary = formatFeatureSummary(analysis.counts);
    stage.innerHTML = `
      <div class="stage-banner">
        <h3 class="stage-title">Rung 3 · Sound-Shape &amp; Link-Map Hint</h3>
        <span class="meta-tag">${escapeHtml(featSummary)}</span>
      </div>
      <p class="stage-hint-caption">
        Bars show word lengths and where words fuse (<strong>≈</strong>), link consonant-to-vowel (<strong>‿</strong>), drop <strong>(t)/(d)</strong>, or weaken (<strong>·</strong>) — without giving away the answer.
      </p>
      ${engine.renderLinkMapHint(analysis)}
    `;
  } else {
    stage.innerHTML = buildFullXRayStageHtml(analysis, {
      title: "Rung 4 · Connected-Speech X-Ray",
      includeHearLinkBtn: true,
      hearBtnId: "btn-hear-the-link"
    });
    const hearBtn = $("#btn-hear-the-link");
    if (hearBtn) {
      hearBtn.addEventListener("click", () => {
        if (player.isPending) return;
        player.loadSource(getActiveClip().audio);
        player.hearTheLink(phrase.start, phrase.end);
        announce("Playing Hear the Link: 0.75x slow followed immediately by 1.0x natural speed.");
      });
    }
    bindXRayTokenHighlight(stage);
  }
}

function formatFeatureSummary(counts) {
  const parts = [];
  if (counts.reduction) parts.push(`${counts.reduction} reduction${counts.reduction > 1 ? "s" : ""}`);
  if (counts.link) parts.push(`${counts.link} C→V link${counts.link > 1 ? "s" : ""}`);
  if (counts.elision) parts.push(`${counts.elision} elision${counts.elision > 1 ? "s" : ""}`);
  if (counts.weak) parts.push(`${counts.weak} weak form${counts.weak > 1 ? "s" : ""}`);
  return parts.length ? parts.join(" · ") : "Clear boundaries";
}

function buildFullXRayStageHtml(analysis, { title, includeHearLinkBtn, hearBtnId }) {
  const featSummary = formatFeatureSummary(analysis.counts);
  const cardsHtml = analysis.features.length
    ? `<div class="xray-breakdown">
        ${analysis.features
          .map(
            (f) => `
          <div class="feature-card" data-feature-card="${escapeHtml(f.id)}" data-type="${escapeHtml(f.type)}">
            <div class="feature-card-head">
              <span>${escapeHtml(f.written)}</span>
              <span class="feature-spoken">${escapeHtml(f.spoken)}</span>
            </div>
            <p class="feature-note">${escapeHtml(f.note)}</p>
          </div>`
          )
          .join("")}
      </div>`
    : `<p class="stage-hint-caption">No reductions or links detected in this short line — every word keeps its full boundary.</p>`;

  const hearBtn = includeHearLinkBtn
    ? `<button type="button" id="${hearBtnId}" class="primary-btn">Hear the Link (0.75x → 1.0x)</button>`
    : "";

  return `
    <div class="stage-banner">
      <div>
        <h3 class="stage-title">${escapeHtml(title)}</h3>
        <span class="meta-tag">${escapeHtml(featSummary)}</span>
      </div>
      ${hearBtn}
    </div>
    ${engine.renderXRayHtml(analysis)}
    ${cardsHtml}
  `;
}

function bindXRayTokenHighlight(container) {
  container.querySelectorAll("[data-feature-id]").forEach((el) => {
    const highlight = () => {
      const id = el.getAttribute("data-feature-id");
      container.querySelectorAll(".feature-card").forEach((c) => {
        c.classList.toggle("is-highlighted", c.getAttribute("data-feature-card") === id);
      });
    };
    el.addEventListener("click", highlight);
    el.addEventListener("focus", highlight);
  });
}

/* =========================================================================
   Response Area: Tap Word-Bank & Type Answer + Word-Level Diff
   ========================================================================= */

function setInputMode(mode, persist = true) {
  const isBank = mode !== "type";
  $("#input-mode-bank").classList.toggle("is-active", isBank);
  $("#input-mode-bank").setAttribute("aria-pressed", String(isBank));
  $("#input-mode-type").classList.toggle("is-active", !isBank);
  $("#input-mode-type").setAttribute("aria-pressed", String(!isBank));

  $("#bank-mode-wrap").hidden = !isBank;
  $("#type-mode-wrap").hidden = isBank;

  if (persist) {
    store.updatePref("inputMode", isBank ? "bank" : "type");
  }
}

function revealWordBank(focusFirst = false) {
  if (appState.wordBankRevealed) return;
  appState.wordBankRevealed = true;
  renderWordBank();
  renderAnswerTray();
  if (focusFirst) {
    const firstChip = $("#word-bank .bank-chip:not(:disabled)");
    if (firstChip) firstChip.focus();
  }
  announce("Word Bank revealed. Tap words or press keys 1 through 9.");
}

function renderWordBank() {
  const gateEl = $("#word-bank-gate");
  const bankEl = $("#word-bank");
  const isRevealed = appState.wordBankRevealed;

  if (gateEl) gateEl.hidden = isRevealed;
  bankEl.hidden = !isRevealed;
  bankEl.innerHTML = "";
  if (!isRevealed) return;

  const used = new Set(appState.selectedChipIds);

  // Number the first 9 available chips for keyboard 1-9 access
  let shortcutNum = 1;
  appState.wordBank.forEach((item) => {
    const isUsed = used.has(item.id);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "bank-chip";
    btn.disabled = isUsed;
    btn.dataset.chipId = item.id;
    let numHtml = "";
    if (!isUsed && shortcutNum <= 9) {
      btn.dataset.shortcut = String(shortcutNum);
      numHtml = `<span class="bank-num" aria-hidden="true">${shortcutNum}</span>`;
      shortcutNum++;
    }
    btn.innerHTML = `${numHtml}<span>${escapeHtml(item.word)}</span>`;
    btn.addEventListener("click", () => selectBankChip(item.id));
    bankEl.appendChild(btn);
  });
}

function renderAnswerTray() {
  const tray = $("#answer-tray");
  tray.innerHTML = "";
  if (!appState.selectedChipIds.length) {
    const msg = appState.wordBankRevealed
      ? "Tap words below (or press keys 1–9) to build what you heard..."
      : "Press Play (Space) to listen blind first, then tap words (or press 1–9)...";
    tray.innerHTML = `<span class="tray-placeholder">${msg}</span>`;
    return;
  }
  const byId = new Map(appState.wordBank.map((w) => [w.id, w]));
  appState.selectedChipIds.forEach((cid, pos) => {
    const item = byId.get(cid);
    if (!item) return;
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "tray-chip";
    chip.setAttribute("role", "listitem");
    chip.title = "Tap to remove this word";
    chip.innerHTML = `<span>${escapeHtml(item.word)}</span><span aria-hidden="true">×</span>`;
    chip.addEventListener("click", () => {
      appState.selectedChipIds.splice(pos, 1);
      renderAnswerTray();
      renderWordBank();
    });
    tray.appendChild(chip);
  });
}

function selectBankChip(chipId) {
  if (appState.selectedChipIds.includes(chipId)) return;
  appState.selectedChipIds.push(chipId);
  renderAnswerTray();
  renderWordBank();
}

function getCurrentAttemptText() {
  const mode = store.getPrefs().inputMode || "bank";
  if (mode === "type") {
    return $("#type-answer-input").value.trim();
  }
  const byId = new Map(appState.wordBank.map((w) => [w.id, w]));
  return appState.selectedChipIds
    .map((id) => byId.get(id)?.word || "")
    .filter(Boolean)
    .join(" ");
}

function checkCurrentAnswer() {
  const clip = getActiveClip();
  const phrase = getActivePhrase();
  if (!clip || !phrase) return;

  const attempt = getCurrentAttemptText();
  if (!attempt) {
    announce("Enter or tap at least one word before checking.");
    return;
  }

  const diff = diffAttempt(attempt, phrase.text);
  appState.checkedThisPhrase = true;

  store.recordAttempt({
    clip,
    phrase,
    passMode: appState.passMode,
    accuracy: diff.accuracy,
    percent: diff.percent,
    rungUsed: appState.passMode === "recheck" ? 1 : appState.currentRung
  });

  // Render accessible word-level diff (color + icon + border style)
  const fb = $("#feedback-box");
  delete fb.dataset.playbackError;
  fb.hidden = false;
  const isClear = diff.percent >= 85;
  const queued = diff.percent < 90 || (appState.passMode === "first" && appState.currentRung > 1);

  const opsHtml = diff.ops
    .map((op) => {
      if (op.type === "match") {
        return `<span class="diff-tok diff-match"><span aria-hidden="true">✓</span> ${escapeHtml(op.word)}</span>`;
      }
      if (op.type === "miss") {
        return `<span class="diff-tok diff-miss"><span aria-hidden="true">✗</span> ${escapeHtml(op.word)}</span>`;
      }
      return `<span class="diff-tok diff-extra"><span aria-hidden="true">+</span> ${escapeHtml(op.word)}</span>`;
    })
    .join("");

  const queueNote = queued
    ? `<p class="queue-notice">Added to your <strong>Same-Night (+6h)</strong> spaced re-listening deck so your ear re-tests it blind at 1.0x.</p>`
    : `<p class="queue-notice">Clean blind decode at natural speed! Step to the next phrase when ready.</p>`;

  const nextActionBtn =
    appState.phraseIdx < getActiveCues().length - 1
      ? `<button type="button" id="btn-fb-next" class="primary-btn">Next Phrase →</button>`
      : appState.passMode === "first"
      ? `<button type="button" id="btn-fb-recheck" class="primary-btn">Start Blind 1.0x Re-Check →</button>`
      : "";

  fb.innerHTML = `
    <div class="feedback-head">
      <span class="score-pill ${isClear ? "is-good" : "is-needs-work"}">
        ${diff.percent}% match (${diff.matchedCount}/${diff.totalRef} words)
      </span>
      ${nextActionBtn}
    </div>
    <div class="diff-line" aria-label="Word-by-word comparison">${opsHtml}</div>
    ${queueNote}
  `;

  $("#btn-try-again").hidden = false;

  const fbNext = $("#btn-fb-next");
  if (fbNext) fbNext.addEventListener("click", () => loadPhrase(appState.phraseIdx + 1));
  const fbRecheck = $("#btn-fb-recheck");
  if (fbRecheck) fbRecheck.addEventListener("click", () => setPassMode("recheck", true));

  // If in Pass 1 and learner missed words, automatically reveal Rung 4 X-Ray so they immediately see why it blurred
  if (appState.passMode === "first" && !isClear && appState.currentRung < 4) {
    appState.currentRung = 4;
    renderRungState();
  }

  renderPhraseDots();
  renderClipPicker();
  updateDiagnosticCard();
  updateReviewDashboard();
  announce(`${diff.percent} percent match. ${diff.matchedCount} of ${diff.totalRef} words decoded.`);
}

/* =========================================================================
   Before / After Diagnostic Summary Card
   ========================================================================= */

function updateDiagnosticCard() {
  const clip = getActiveClip();
  const cues = getActiveCues();
  if (!clip) return;

  const s = store.getClipDiagnosticSummary(clip.id, cues.length);

  $("#diag-first-val").textContent = s.firstAvg !== null ? `${s.firstAvg}%` : "—";
  $("#diag-first-bar").style.width = `${s.firstAvg || 0}%`;
  $("#diag-first-sub").textContent = `${s.firstCount} of ${s.totalPhrases} phrases checked (${s.firstClear} clear)`;

  $("#diag-recheck-val").textContent = s.recheckAvg !== null ? `${s.recheckAvg}%` : "—";
  $("#diag-recheck-bar").style.width = `${s.recheckAvg || 0}%`;
  $("#diag-recheck-sub").textContent =
    s.recheckCount > 0
      ? `${s.recheckCount} of ${s.totalPhrases} phrases re-checked (${s.recheckClear} clear)`
      : "Decode with X-Ray, then re-check blind at 1.0x";

  const deltaEl = $("#diag-delta-note");
  if (s.firstAvg !== null && s.recheckAvg !== null) {
    const diff = s.recheckAvg - s.firstAvg;
    const sign = diff >= 0 ? "+" : "";
    deltaEl.hidden = false;
    deltaEl.textContent = `Before → After at natural 1.0x: ${s.firstAvg}% (${s.firstClear}/${s.totalPhrases} clear) → ${s.recheckAvg}% (${s.recheckClear}/${s.totalPhrases} clear) · ${sign}${diff} percentage points.`;
  } else {
    deltaEl.hidden = true;
  }
}

function bindListenControls() {
  $("#mode-first").addEventListener("click", () => setPassMode("first", true));
  $("#mode-recheck").addEventListener("click", () => setPassMode("recheck", true));
  $("#btn-start-recheck").addEventListener("click", () => {
    setPassMode("recheck", true);
    $("#panel-listen").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  $("#btn-prev-phrase").addEventListener("click", () => loadPhrase(appState.phraseIdx - 1));
  $("#btn-next-phrase").addEventListener("click", () => loadPhrase(appState.phraseIdx + 1));
  $("#btn-play-phrase").addEventListener("click", playCurrentPhrase);

  $$(".speed-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const rate = parseFloat(btn.dataset.rate);
      setPlaybackSpeed(rate);
      if (rate < 1.0 && appState.passMode === "first" && appState.currentRung < 2) {
        appState.currentRung = 2;
        renderRungState();
      }
      announce(`Playback speed set to ${rate}x with pitch preserved.`);
    });
  });

  $("#btn-next-rung").addEventListener("click", advanceRung);

  $("#input-mode-bank").addEventListener("click", () => setInputMode("bank", true));
  $("#input-mode-type").addEventListener("click", () => {
    setInputMode("type", true);
    $("#type-answer-input").focus();
  });

  $("#btn-undo-word").addEventListener("click", () => {
    if (!appState.selectedChipIds.length) return;
    appState.selectedChipIds.pop();
    renderAnswerTray();
    renderWordBank();
  });

  $("#btn-clear-words").addEventListener("click", () => {
    appState.selectedChipIds = [];
    renderAnswerTray();
    renderWordBank();
  });

  $("#btn-reveal-bank").addEventListener("click", () => revealWordBank(true));

  $("#btn-check-answer").addEventListener("click", checkCurrentAnswer);
  $("#btn-try-again").addEventListener("click", () => {
    appState.selectedChipIds = [];
    $("#type-answer-input").value = "";
    $("#feedback-box").hidden = true;
    $("#btn-try-again").hidden = true;
    renderAnswerTray();
    renderWordBank();
  });

  $("#type-answer-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      checkCurrentAnswer();
    }
  });
}

/* =========================================================================
   Tab 2: Spaced Re-Listening Review Loop (+ Preview Due Review Demo)
   ========================================================================= */

function updateReviewDashboard() {
  const all = store.getQueueItems();
  const due = store.getDueItems();

  $("#review-badge").textContent = String(due.length);
  for (let st = 0; st <= 3; st++) {
    const count = all.filter((item) => item.stage === st).length;
    const el = $(`#stage-count-${st}`);
    if (el) el.textContent = String(count);
  }

  const list = $("#review-queue-list");
  if (!all.length) {
    list.innerHTML = `
      <div class="empty-state">
        No phrases queued yet. Any phrase you miss or decode with hints automatically joins <strong>Same-Night (+6h)</strong> — or click <strong>Preview Due Review (Demo)</strong> above to test the spaced listening loop right now.
      </div>
    `;
    return;
  }

  list.innerHTML = "";
  const now = Date.now();
  all.forEach((item) => {
    const stageInfo = REVIEW_STAGES[item.stage] || REVIEW_STAGES[0];
    const isDue = item.stage < 3 && item.dueAt <= now;
    const dueLabel =
      item.stage === 3
        ? "Mastered"
        : isDue
        ? "Due now"
        : `Due in ${formatRelativeDelay(item.dueAt - now)}`;

    const row = document.createElement("div");
    row.className = "queue-item";
    row.innerHTML = `
      <div>
        <div class="queue-item-meta">${escapeHtml(item.clipTitle)} · Phrase ${item.phraseIdx + 1} · ${escapeHtml(stageInfo.label)} · <strong>${escapeHtml(dueLabel)}</strong></div>
        <div class="queue-item-text">${item.stage === 3 ? escapeHtml(item.text) : "Hidden until blind 1.0x review"}</div>
      </div>
      <button type="button" class="secondary-btn" data-review-key="${escapeHtml(item.key)}">
        Review Blind 1.0x
      </button>
    `;
    row.querySelector("button").addEventListener("click", () => {
      startReviewSession([item], !isDue);
    });
    list.appendChild(row);
  });
}

function formatRelativeDelay(ms) {
  const mins = Math.max(1, Math.round(ms / 60000));
  if (mins < 60) return `${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs}h`;
  return `${Math.round(hrs / 24)}d`;
}

function startReviewSession(pool, isDemoPreview = false) {
  if (!pool.length) return;
  appState.reviewPool = pool;
  appState.reviewQueueCursor = 0;
  appState.reviewDemoMode = isDemoPreview;
  loadReviewItem(pool[0]);
}

function loadReviewItem(item) {
  player.stop();
  appState.activeReviewItem = item;
  const stageInfo = REVIEW_STAGES[item.stage] || REVIEW_STAGES[0];

  $("#review-session-card").hidden = false;
  $("#review-stage-pill").textContent = stageInfo.label;
  $("#review-demo-tag").hidden = !(appState.reviewDemoMode || item.isDemoSeeded);
  $("#review-clip-name").textContent = `${item.clipTitle} — Phrase ${item.phraseIdx + 1}`;
  $("#review-answer-input").value = "";
  $("#review-reveal-box").hidden = true;
  $("#review-reveal-box").innerHTML = "";
  $("#review-grade-row").hidden = true;
  $("#btn-review-hear-link").hidden = true;
  clearPlaybackNotice();

  player.loadSource(item.audioSrc);
  announce(`Review session opened for ${item.clipTitle}, phrase ${item.phraseIdx + 1}.`);
}

function bindReviewControls() {
  $("#btn-demo-review").addEventListener("click", () => {
    const firstClip = appState.clips[0];
    const firstCues = firstClip ? appState.cuesByClip.get(firstClip.id) : [];
    store.seedDemoReviewIfEmpty(firstClip, firstCues);
    updateReviewDashboard();
    const pool = store.getReviewableItems();
    if (pool.length) {
      startReviewSession(pool, true);
    }
  });

  $("#btn-exit-review").addEventListener("click", () => {
    player.stop();
    appState.activeReviewItem = null;
    $("#review-session-card").hidden = true;
  });

  $("#btn-review-play").addEventListener("click", () => {
    const item = appState.activeReviewItem;
    if (!item || player.isPending) return;
    player.loadSource(item.audioSrc);
    player.playRange(item.start, item.end, 1.0);
  });

  $("#btn-review-hear-link").addEventListener("click", () => {
    const item = appState.activeReviewItem;
    if (!item || player.isPending) return;
    player.loadSource(item.audioSrc);
    player.hearTheLink(item.start, item.end);
  });

  $("#btn-review-check").addEventListener("click", () => {
    const item = appState.activeReviewItem;
    if (!item) return;
    const attempt = $("#review-answer-input").value.trim();
    const diff = attempt ? diffAttempt(attempt, item.text) : null;
    const analysis = engine.analyze(item.text);

    const diffBanner = diff
      ? `<div class="feedback-head"><span class="score-pill ${diff.percent >= 85 ? "is-good" : "is-needs-work"}">Blind 1.0x Check: ${diff.percent}% (${diff.matchedCount}/${diff.totalRef} words)</span></div>`
      : "";

    const reveal = $("#review-reveal-box");
    reveal.hidden = false;
    reveal.innerHTML =
      diffBanner +
      buildFullXRayStageHtml(analysis, {
        title: "Connected-Speech X-Ray Reveal",
        includeHearLinkBtn: false,
        hearBtnId: ""
      });
    bindXRayTokenHighlight(reveal);

    $("#btn-review-hear-link").hidden = false;
    $("#review-grade-row").hidden = false;
    announce("X-Ray revealed. Grade whether you caught the phrase cleanly at 1.0x.");
  });

  const finishGrade = (passed) => {
    const item = appState.activeReviewItem;
    if (!item) return;
    const attempt = $("#review-answer-input").value.trim();
    const pct = attempt ? diffAttempt(attempt, item.text).percent : passed ? 100 : 50;
    const updated = store.gradeReviewItem(item.key, passed, pct);
    const nextStageLabel = REVIEW_STAGES[updated.stage]?.label || "Mastered";
    announce(passed ? `Advanced to ${nextStageLabel}.` : "Kept in Same-Night (+6h) review.");

    updateReviewDashboard();
    appState.reviewQueueCursor += 1;
    if (appState.reviewQueueCursor < appState.reviewPool.length) {
      loadReviewItem(appState.reviewPool[appState.reviewQueueCursor]);
    } else {
      player.stop();
      appState.activeReviewItem = null;
      $("#review-session-card").hidden = true;
      announce("Spaced review session complete.");
    }
  };

  $("#btn-grade-pass").addEventListener("click", () => finishGrade(true));
  $("#btn-grade-retry").addEventListener("click", () => finishGrade(false));

  // Optional local JSON backup export / import
  $("#btn-export-json").addEventListener("click", () => {
    const blob = new Blob([store.exportJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `unblur-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    announce("Local progress backup exported as JSON.");
  });

  $("#import-json-input").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      store.importJson(txt);
      applyPreferences();
      updateReviewDashboard();
      updateDiagnosticCard();
      renderClipPicker();
      announce("Progress backup imported locally.");
    } catch (err) {
      announce(err.message || "Could not import backup JSON.");
    }
    e.target.value = "";
  });
}

/* =========================================================================
   Tab 3: Your Material (Paste-Any-Sentence Sandbox + Local Audio/VTT Import)
   ========================================================================= */

function runSandboxAnalysis() {
  const text = $("#sandbox-input").value.trim();
  const out = $("#sandbox-output");
  if (!text) {
    out.innerHTML = `<p class="stage-hint-caption">Paste any English sentence above to inspect its connected-speech links, weak forms, and elisions offline.</p>`;
    return;
  }
  const analysis = engine.analyze(text);
  out.innerHTML = `
    ${buildFullXRayStageHtml(analysis, {
      title: "Offline Connected-Speech X-Ray",
      includeHearLinkBtn: false,
      hearBtnId: ""
    })}
    <div style="margin-top:14px">
      <h4 class="stage-title" style="margin-bottom:8px">Sound-Shape Preview (Rung 3 Mask)</h4>
      ${engine.renderLinkMapHint(analysis)}
    </div>
  `;
  bindXRayTokenHighlight(out);
}

function bindMaterialControls() {
  $("#btn-sandbox-analyze").addEventListener("click", () => {
    runSandboxAnalysis();
    announce("Connected-speech X-Ray updated.");
  });

  $$(".chip-btn").forEach((chip) => {
    chip.addEventListener("click", () => {
      $("#sandbox-input").value = chip.dataset.sample || "";
      runSandboxAnalysis();
      announce("Loaded sample sentence into X-Ray sandbox.");
    });
  });

  // Optional synthetic preview clearly labeled as browser TTS
  const ttsBtn = $("#btn-sandbox-tts");
  if (!("speechSynthesis" in window)) {
    ttsBtn.disabled = true;
    ttsBtn.textContent = "Synthetic Speech Preview (Unavailable in this browser)";
  } else {
    ttsBtn.addEventListener("click", () => {
      const txt = $("#sandbox-input").value.trim();
      if (!txt) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(txt);
        utter.lang = "en-US";
        utter.rate = 1.0;
        window.speechSynthesis.speak(utter);
        announce("Playing synthetic browser speech preview.");
      } catch {
        announce("Synthetic speech preview unavailable.");
      }
    });
  }

  // Import Local Audio + Transcript (.vtt / .srt)
  $("#import-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const statusEl = $("#import-status");
    const title = $("#import-title").value.trim() || "Imported Local Clip";
    const audioFile = $("#import-audio-file").files?.[0];
    const subFile = $("#import-sub-file").files?.[0];
    const pastedSub = $("#import-sub-text").value.trim();

    if (!audioFile) {
      statusEl.textContent = "Please select a local audio file (.mp3, .wav, or .m4a).";
      return;
    }

    let subText = pastedSub;
    if (subFile) {
      subText = await subFile.text();
    }
    if (!subText) {
      statusEl.textContent = "Please choose a .vtt/.srt subtitle file or paste timestamped lines.";
      return;
    }

    const cues = parseSubtitles(subText);
    if (!cues.length) {
      statusEl.textContent = "No valid WebVTT or SRT timestamps found. Check format (e.g. 00:00.000 --> 00:04.200).";
      return;
    }

    statusEl.textContent = "Analyzing local audio waveform offline...";
    const blobUrl = URL.createObjectURL(audioFile);
    const { duration, peaks } = await computeLocalWaveformPeaks(audioFile, 96);

    const wordCount = cues.reduce((s, c) => s + c.text.split(/\s+/).length, 0);
    const estDur = duration || cues[cues.length - 1].end || 1;
    const estWpm = Math.round((wordCount / Math.max(1, estDur)) * 60);

    const newClip = {
      id: `local-${Date.now()}`,
      title,
      category: "Your Material (Local)",
      level: `Local ~${estWpm} WPM`,
      speaker: audioFile.name,
      wpm: estWpm,
      audio: blobUrl,
      duration: estDur,
      peaks,
      isTransientBlob: true
    };

    appState.clips.push(newClip);
    appState.cuesByClip.set(newClip.id, cues);
    statusEl.textContent = `Loaded "${title}" (${cues.length} phrases) locally.`;

    switchTab("listen");
    selectClip(newClip.id);
    announce(`Imported local clip ${title} with ${cues.length} phrases.`);
  });
}

/* =========================================================================
   Keyboard-First Navigation (100% Keyboard Operable)
   ========================================================================= */

function bindKeyboardShortcuts() {
  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    const isTypingField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

    if (e.key === "?" && !isTypingField) {
      e.preventDefault();
      toggleShortcutsPanel();
      return;
    }

    if (e.key === "Escape" && !$("#shortcuts-panel").hidden) {
      toggleShortcutsPanel();
      return;
    }

    if (appState.activeTab !== "listen" || isTypingField) return;

    if (e.code === "Space" && tag !== "BUTTON") {
      e.preventDefault();
      playCurrentPhrase();
    } else if ((e.key === "s" || e.key === "S") && !e.ctrlKey && !e.metaKey) {
      if (appState.passMode === "recheck") return;
      e.preventDefault();
      const nextRate = player.rate === 0.75 ? 1.0 : 0.75;
      setPlaybackSpeed(nextRate);
      if (nextRate === 0.75 && appState.currentRung < 2) {
        appState.currentRung = 2;
        renderRungState();
      }
      announce(`Speed toggled to ${nextRate}x.`);
    } else if ((e.key === "h" || e.key === "H") && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      advanceRung();
    } else if (e.key === "ArrowLeft") {
      if (document.activeElement?.getAttribute("role") === "tab") return;
      e.preventDefault();
      if (appState.phraseIdx > 0) loadPhrase(appState.phraseIdx - 1);
    } else if (e.key === "ArrowRight") {
      if (document.activeElement?.getAttribute("role") === "tab") return;
      e.preventDefault();
      if (appState.phraseIdx < getActiveCues().length - 1) loadPhrase(appState.phraseIdx + 1);
    } else if (
      /^[1-9]$/.test(e.key) &&
      (store.getPrefs().inputMode || "bank") === "bank" &&
      appState.wordBankRevealed
    ) {
      const chipBtn = $(`#word-bank .bank-chip[data-shortcut="${e.key}"]`);
      if (chipBtn && !chipBtn.disabled) {
        e.preventDefault();
        selectBankChip(chipBtn.dataset.chipId);
      }
    } else if (e.key === "Enter" && tag !== "BUTTON") {
      e.preventDefault();
      checkCurrentAnswer();
    }
  });
}

/* =========================================================================
   Offline PWA Service Worker Registration
   ========================================================================= */

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .then(() => updateOfflinePill())
      .catch(() => {
        // Running via file:// or restricted context — app still works locally
      });
  });
}

init();
