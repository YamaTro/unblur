/**
 * Precision Phrase Audio Player for Unblur.
 *
 * Uses native <audio> with pitch preservation across 1.0x / 0.75x / 0.65x,
 * requestAnimationFrame millisecond boundary enforcement (preventing phrase bleed
 * and first-syllable clipping), "Hear the Link (0.75x -> 1.0x)" chained playback,
 * and lightweight static SVG/DOM waveform visualization.
 */

export class PhraseAudioPlayer {
  constructor(audioElement) {
    this.audio = audioElement;
    this.rate = 1.0;
    this.activeStart = 0;
    this.activeEnd = 0;
    this.isPlaying = false;
    this.isPending = false;
    this.isLoading = false;
    this.rafId = null;
    this.chainTimer = null;
    this.loadingTimer = null;
    this.chainMode = null; // null | 'hear-link-slow' | 'hear-link-gap' | 'hear-link-fast'
    this.currentSrc = "";
    this.playToken = 0;
    this.seekPending = false;
    this.pendingMetadataHandler = null;
    this.listeners = {
      state: [],
      progress: [],
      error: []
    };

    this.applyPitchPreservation();

    this.audio.addEventListener("ended", () => {
      if (this.isPlaying) this.handleStop();
    });
    this.audio.addEventListener("pause", () => {
      if (!this.chainTimer && !this.isPending) {
        this.isPlaying = false;
        this.cancelLoop();
        this.emit("state", this.getState());
      }
    });
    this.audio.addEventListener("error", () => {
      this.playToken += 1;
      this.isPlaying = false;
      this.isPending = false;
      this.isLoading = false;
      this.chainMode = null;
      this.cancelLoop();
      this.clearLoadingTimer();
      this.clearPendingSeek();
      this.emit("state", this.getState());
      this.emit("error", "Could not load audio file. Check that the file is readable offline.");
    });
  }

  applyPitchPreservation() {
    this.audio.preservesPitch = true;
    this.audio.webkitPreservesPitch = true;
    this.audio.mozPreservesPitch = true;
  }

  on(event, fn) {
    if (this.listeners[event]) this.listeners[event].push(fn);
  }

  emit(event, payload, meta) {
    for (const fn of this.listeners[event] || []) fn(payload, meta);
  }

  getState() {
    return {
      isPlaying: this.isPlaying,
      isPending: this.isPending,
      isLoading: this.isLoading,
      rate: this.rate,
      chainMode: this.chainMode,
      currentTime: this.audio.currentTime || 0,
      duration: Number.isFinite(this.audio.duration) ? this.audio.duration : 0
    };
  }

  loadSource(src) {
    if (this.currentSrc === src) {
      // If a mobile browser deferred preload until a user gesture, trigger load now
      // without interrupting active playback, a pending play, or an in-flight download.
      if (
        this.audio.readyState < 1 &&
        !this.isPlaying &&
        !this.isPending &&
        this.audio.networkState !== this.audio.NETWORK_LOADING
      ) {
        this.audio.preload = "auto";
        this.audio.load();
      }
      return;
    }
    this.stop();
    this.currentSrc = src;
    this.audio.src = src;
    this.audio.preload = "auto";
    this.audio.load();
  }

  setRate(rate) {
    this.rate = rate;
    this.applyPitchPreservation();
    this.audio.playbackRate = rate;
    this.emit("state", this.getState());
  }

  cancelLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.chainTimer !== null) {
      clearTimeout(this.chainTimer);
      this.chainTimer = null;
    }
  }

  clearLoadingTimer() {
    if (this.loadingTimer !== null) {
      clearTimeout(this.loadingTimer);
      this.loadingTimer = null;
    }
  }

  clearPendingSeek() {
    if (this.pendingMetadataHandler) {
      this.audio.removeEventListener("loadedmetadata", this.pendingMetadataHandler);
      this.pendingMetadataHandler = null;
    }
    this.seekPending = false;
  }

  stop() {
    this.playToken += 1;
    this.cancelLoop();
    this.clearLoadingTimer();
    this.clearPendingSeek();
    this.chainMode = null;
    this.isPlaying = false;
    this.isPending = false;
    this.isLoading = false;
    try {
      this.audio.pause();
    } catch {
      // Ignore
    }
    this.emit("state", this.getState());
  }

  handleStop() {
    const completedChain = this.chainMode;
    this.cancelLoop();
    this.isPlaying = false;

    if (completedChain === "hear-link-slow") {
      // Brief 450ms pause, then automatically replay at natural 1.0x speed
      this.chainMode = "hear-link-gap";
      this.emit("state", this.getState());
      this.chainTimer = setTimeout(() => {
        this.chainTimer = null;
        this.playRange(this.activeStart, this.activeEnd, 1.0, "hear-link-fast");
      }, 450);
      return;
    }

    this.chainMode = null;
    this.emit("state", this.getState());
  }

  playRange(start, end, rateOverride = null, chainMode = null) {
    const token = ++this.playToken;
    this.cancelLoop();
    this.clearLoadingTimer();
    this.clearPendingSeek();

    this.activeStart = Math.max(0, start);
    this.activeEnd = Math.max(this.activeStart + 0.1, end);
    this.chainMode = chainMode;
    this.isPlaying = false;
    this.isPending = true;
    this.isLoading = false;

    const targetRate = rateOverride !== null ? rateOverride : this.rate;
    this.applyPitchPreservation();
    this.audio.playbackRate = targetRate;

    const applyPendingSeek = () => {
      if (token !== this.playToken) return;
      this.clearPendingSeek();
      this.applyPitchPreservation();
      this.audio.playbackRate = targetRate;
      try {
        if (this.activeStart > 0 || Math.abs(this.audio.currentTime - this.activeStart) > 0.05) {
          this.audio.currentTime = this.activeStart;
        }
      } catch {
        // Ignore if media is not yet seekable
      }
    };

    if (this.audio.readyState >= 1) {
      this.seekPending = false;
      try {
        this.audio.currentTime = this.activeStart;
      } catch {
        // Ignore
      }
    } else {
      this.seekPending = true;
      this.pendingMetadataHandler = applyPendingSeek;
      this.audio.addEventListener("loadedmetadata", applyPendingSeek, { once: true });
    }

    // Surface a visible loading label if playback takes > 300ms to begin
    this.loadingTimer = setTimeout(() => {
      this.loadingTimer = null;
      if (token !== this.playToken || !this.isPending) return;
      this.isLoading = true;
      this.emit("state", this.getState());
    }, 300);

    // Call audio.play() synchronously inside the user-gesture call stack
    let playPromise;
    try {
      playPromise = this.audio.play();
    } catch (err) {
      playPromise = Promise.reject(err);
    }

    const onPlayResolved = () => {
      if (token !== this.playToken) return;
      this.isPending = false;
      this.clearLoadingTimer();
      this.isLoading = false;
      if (this.seekPending && this.audio.readyState >= 1) {
        applyPendingSeek();
      }
      this.applyPitchPreservation();
      this.audio.playbackRate = targetRate;
      this.isPlaying = true;
      this.emit("state", this.getState());
      this.startBoundaryWatch();
    };

    const onPlayRejected = (err) => {
      if (token !== this.playToken) return;
      this.isPending = false;
      this.clearLoadingTimer();
      this.isLoading = false;
      this.clearPendingSeek();
      this.isPlaying = false;
      const failedChain = this.chainMode;
      this.chainMode = null;

      if (failedChain === "hear-link-fast") {
        // Leave player state ready so tapping Play replays the same phrase at 1.0x
        this.rate = 1.0;
        this.applyPitchPreservation();
        this.audio.playbackRate = 1.0;
        this.emit("state", this.getState());
        this.emit("error", "Tap Play to hear it at natural speed", {
          code: "hear-link-chain-blocked",
          err
        });
      } else {
        this.emit("state", this.getState());
        this.emit("error", "Playback requires a direct click or key press.", {
          code: "play-rejected",
          err
        });
      }
    };

    if (playPromise && typeof playPromise.then === "function") {
      return playPromise.then(onPlayResolved, onPlayRejected);
    }

    onPlayResolved();
    return Promise.resolve();
  }

  /**
   * "Hear the Link (0.75x -> 1.0x)" back-to-back playback:
   * Plays the phrase at 0.75x pitch-preserved, pauses 450ms, then immediately
   * replays at natural 1.0x so the ear locks onto the connected-speech link.
   */
  hearTheLink(start, end) {
    return this.playRange(start, end, 0.75, "hear-link-slow");
  }

  startBoundaryWatch() {
    const tick = () => {
      if (!this.isPlaying) return;
      const now = this.audio.currentTime;
      // Treat pre-seek timestamps as not started: don't emit negative progress
      // and don't trigger the end-boundary stop until the seek has landed
      if (this.seekPending || this.audio.seeking || now < this.activeStart - 0.05) {
        this.rafId = requestAnimationFrame(tick);
        return;
      }
      if (now < this.activeStart) {
        this.emit("progress", {
          currentTime: this.activeStart,
          start: this.activeStart,
          end: this.activeEnd,
          ratio: 0
        });
        this.rafId = requestAnimationFrame(tick);
        return;
      }
      this.emit("progress", {
        currentTime: now,
        start: this.activeStart,
        end: this.activeEnd,
        ratio: Math.max(0, Math.min(1, (now - this.activeStart) / Math.max(0.01, this.activeEnd - this.activeStart)))
      });
      // Stop slightly ahead of next phrase boundary (15ms guard)
      if (now >= this.activeEnd - 0.015) {
        try {
          this.audio.pause();
        } catch {
          // Ignore
        }
        this.handleStop();
        return;
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }
}

/**
 * Compute lightweight waveform peaks locally from an imported File/Blob via Web Audio API.
 * Falls back cleanly to a gentle placeholder wave if decodeAudioData is unavailable.
 */
export async function computeLocalWaveformPeaks(file, bars = 96) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return fallbackPeaks(bars);
    const ctx = new AudioCtx();
    const buf = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(buf);
    const data = decoded.getChannelData(0);
    const step = Math.max(1, Math.floor(data.length / bars));
    const peaks = [];
    for (let i = 0; i < bars; i++) {
      let sum = 0;
      const start = i * step;
      const end = Math.min(data.length, start + step);
      for (let j = start; j < end; j++) {
        sum += data[j] * data[j];
      }
      const rms = Math.sqrt(sum / Math.max(1, end - start));
      peaks.push(Math.pow(rms, 0.65));
    }
    const mx = Math.max(...peaks, 0.01);
    try {
      await ctx.close();
    } catch {
      // Ignore
    }
    return {
      duration: decoded.duration,
      peaks: peaks.map((p) => Number(Math.max(0.08, p / mx).toFixed(3)))
    };
  } catch {
    return { duration: 0, peaks: fallbackPeaks(bars) };
  }
}

function fallbackPeaks(bars) {
  return Array.from({ length: bars }, (_, i) =>
    Number((0.28 + 0.32 * Math.abs(Math.sin(i * 0.43)) + 0.18 * Math.abs(Math.cos(i * 0.19))).toFixed(3))
  );
}
