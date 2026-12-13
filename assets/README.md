# Aviran v3 asset pack

| Folder | What | Size |
|---|---|---|
| film/desktop/f000–f105.webp | 106 frames, 1280×720, WebP q66 — the full opening (pop & fill → push-in → dive → cream hand-off) | 4.17 MB |
| film/mobile/f000–f071.webp | 72 frames, 720×810 centre crop (source x 480–1440 of 1920), WebP q65 | 2.06 MB |
| film/tiny/t000–t027.webp | 28 frames, 320×180 (every 4th desktop frame), WebP q55 — loads first | 170 KB |
| film/poster.webp / poster-mobile.webp | frame 0, 1280×720 / 720×810 — LCP image | 11.4 / 12.1 KB |
| film/poster-end.webp | final cream frame (#FFF4DC tones) | 7.2 KB |
| film/manifest.json | per-set frame count, size, crop and timeline position t (0–1) of every frame, plus segment boundaries | 3 KB |
| film/legacy-poster-*.webp | v2 posters, kept for OG image / fallbacks | 426 KB |
| photos/ | 14 real photos × 480/960/1600w (capped at the original width) WebP q78 + AVIF where ≥20% smaller; manifest.json with category, Hebrew alt, size | 5.3 MB (only srcset picks are downloaded) |
| photos/packages-flyer.webp | the packages flyer (reference only, not a gallery image) | — |
| bg/festive-pattern.svg + background.css | 1.5 KB tiling pattern (popcorn, balloons, confetti) + CSS-only blobs | 2.3 KB |
| fonts/ | Fredoka (display, 500–700) + Heebo (body, 400–800), variable, Hebrew + basic-Latin subsets, fonts.css, OFL licences | 60 KB woff2 |
| brand/logo.webp | logo, 400×388 | 23 KB |
| js/film-sequence.js | reference frame-sequence engine (ES module, no deps) | 10 KB |
| videos/ | empty slot for optional short gallery loops (see videos/README.md) | — |

Timeline (film/manifest.json → segments, as fractions of t): A pop & fill 0–0.383 · B push-in 0.387–0.767 · C dive 0.770–0.942 · END cream hand-off 0.946–1.
Privacy: balloon-arch-soccer-* had the child's photos and name blurred; the street version is flagged gallery:false. Confirm consent with the client before publishing either.
