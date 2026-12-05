/**
 * Pure-JS WebVTT and SubRip (.srt) parser for Unblur.
 * Zero dependencies, works 100% locally in the browser.
 */

export function parseTimestamp(raw) {
  const cleaned = raw.trim().replace(",", ".");
  const parts = cleaned.split(":");
  if (parts.length === 3) {
    return (
      parseInt(parts[0], 10) * 3600 +
      parseInt(parts[1], 10) * 60 +
      parseFloat(parts[2])
    );
  }
  if (parts.length === 2) {
    return parseInt(parts[0], 10) * 60 + parseFloat(parts[1]);
  }
  return parseFloat(cleaned) || 0;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatTimeMs(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00.000";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds - Math.floor(seconds)) * 1000);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(ms).padStart(3, "0")}`;
}

export function parseSubtitles(content) {
  if (!content || typeof content !== "string") return [];
  const normalized = content
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");

  const blocks = normalized.split(/\n{2,}/);
  const cues = [];
  const timeRe = /(\d{1,2}:)?\d{2}:\d{2}[.,]\d{1,3}\s*-->\s*(\d{1,2}:)?\d{2}:\d{2}[.,]\d{1,3}/;

  for (const block of blocks) {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) continue;

    // Skip WEBVTT header, NOTE, STYLE blocks
    if (
      lines[0].startsWith("WEBVTT") ||
      lines[0].startsWith("NOTE") ||
      lines[0].startsWith("STYLE")
    ) {
      continue;
    }

    const tsIdx = lines.findIndex((l) => timeRe.test(l));
    if (tsIdx === -1) continue;

    const tsLine = lines[tsIdx];
    const [startRaw, endRest] = tsLine.split("-->");
    const endRaw = endRest.trim().split(/\s+/)[0];
    const start = parseTimestamp(startRaw);
    const end = parseTimestamp(endRaw);

    const textLines = lines
      .slice(tsIdx + 1)
      .map((l) => l.replace(/<[^>]+>/g, "").trim())
      .filter(Boolean);
    const text = textLines.join(" ").replace(/\s+/g, " ").trim();

    if (text && Number.isFinite(start) && Number.isFinite(end) && end > start) {
      cues.push({
        index: cues.length,
        start,
        end,
        text
      });
    }
  }
  return cues;
}
