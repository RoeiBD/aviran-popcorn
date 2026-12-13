# Optional short video loops (gallery)

Drop short real-event clips here. Nothing in this folder is required; the gallery works without it.

For each clip, ship:
- `<name>.mp4` — H.264, muted (no audio track), 6–10 s loop, max 720 px on the long side, CRF 28, `-movflags +faststart`, target ≤ 1.2 MB
- `<name>.webm` (optional) — VP9 / AV1, same specs, usually 30–40% smaller
- `<name>-poster.webp` — first frame, 720 px long side, q≈70

Encode command (run once per raw clip):
```
ffmpeg -i raw.mov -an -t 8 -vf "scale='if(gt(iw,ih),720,-2)':'if(gt(iw,ih),-2,720)',fps=30" -c:v libx264 -crf 28 -preset slow -pix_fmt yuv420p -movflags +faststart <name>.mp4
ffmpeg -i <name>.mp4 -frames:v 1 -q:v 70 <name>-poster.webp
```
Then add an entry to `videos/manifest.json`: `[{ "name": "...", "category": "food|balloons|inflatables|mascots", "alt": "תיאור בעברית", "width": 720, "height": 1280 }]`.
The page shows each clip as a gallery tile: poster first, `preload="none"`, plays muted+loop+playsinline only while ≥50% visible (IntersectionObserver), pauses otherwise, never autoplays on saveData.
