/**
 * Unblur Offline-First Service Worker.
 * Precaches the entire static app, phonetic data, Atkinson Hyperlegible fonts,
 * and all 3 bundled Public Domain MP3 + VTT clips.
 * Supports HTTP 206 Partial Content Range requests so offline <audio> seeking
 * works reliably across Chrome, Firefox, and Safari.
 */

const CACHE_NAME = "unblur-cache-v3";

const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/styles.css",
  "./js/app.js",
  "./js/xray.js",
  "./js/vtt.js",
  "./js/storage.js",
  "./js/audio-player.js",
  "./data/clips.json",
  "./data/reductions.json",
  "./data/phonetic-flags.json",
  "./fonts/AtkinsonHyperlegible-Regular.woff2",
  "./fonts/AtkinsonHyperlegible-Bold.woff2",
  "./fonts/AtkinsonHyperlegible-Italic.woff2",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./audio/clip1-stem-ai.mp3",
  "./audio/clip1-stem-ai.vtt",
  "./audio/clip2-study-curiosity.mp3",
  "./audio/clip2-study-curiosity.vtt",
  "./audio/clip3-campus-announcement.mp3",
  "./audio/clip3-campus-announcement.vtt"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Handle HTTP Range requests (used by <audio> seeking offline)
  if (req.headers.has("range")) {
    event.respondWith(handleRangeRequest(req));
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((networkRes) => {
        if (networkRes && networkRes.status === 200 && networkRes.type === "basic") {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return networkRes;
      });
    })
  );
});

async function handleRangeRequest(request) {
  const cache = await caches.open(CACHE_NAME);
  let cached = await cache.match(request.url, { ignoreSearch: true });
  if (!cached) {
    cached = await fetch(request.url);
    if (cached && cached.status === 200) {
      await cache.put(request.url, cached.clone());
    }
  }
  if (!cached) return fetch(request);

  const arrayBuffer = await cached.arrayBuffer();
  const total = arrayBuffer.byteLength;
  const rangeHeader = request.headers.get("range") || "";
  const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);

  if (!match) {
    return new Response(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": cached.headers.get("Content-Type") || "audio/mpeg",
        "Content-Length": String(total),
        "Accept-Ranges": "bytes"
      }
    });
  }

  const start = match[1] ? parseInt(match[1], 10) : 0;
  const end = match[2] ? Math.min(total - 1, parseInt(match[2], 10)) : total - 1;
  const sliced = arrayBuffer.slice(start, end + 1);

  return new Response(sliced, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type": cached.headers.get("Content-Type") || "audio/mpeg",
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Content-Length": String(sliced.byteLength),
      "Accept-Ranges": "bytes"
    }
  });
}
