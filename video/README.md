# Demo video source

How `web/public/nazar-demo.mp4` was made (D31):
- `capture.py` films the real console (`web/`, production build on :3100) with Playwright. Ladder steps 1–4 use the data from the live run on nazar-plum.vercel.app; verifier steps use the real devnet transactions from `scripts/smoke-devnet.ts`. Location is removed so no map appears.
- `scenes.html` holds every scene as HTML with a `renderScene(name, t)` function. Phone screens are recreated from the verifier app's theme and strings and are labeled as such in the video.
- `render.py <scene>` renders one scene to MP4 (Playwright JPEG frames → ffmpeg, 1920×1080, 30 fps). Scenes are joined with the ffmpeg concat demuxer.

Fonts (Hind, Hind Devanagari) come from `@fontsource/hind` in `web/node_modules`; copy them into `video/fonts/` before rendering.

## Voiceover
`voiceover/vo.py` generates one line per caption window with the open Kokoro TTS model (`kokoro-onnx`, voice `af_heart`, model files from the kokoro-onnx GitHub release), speeding a line up only as much as needed to fit its window. `fix.py` / `fix2.py` regenerate the lines we reworded, and force "Nazar" to the Hindi stress (nəzˈɑːɹ) via phonemes. The voice is mixed over the music, which drops under speech.
