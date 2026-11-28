import sys, subprocess, os
from playwright.sync_api import sync_playwright
name = sys.argv[1]
FPS = 30
out = f"/home/claude/video/out/{name}.mp4"; tmp = out.replace(".mp4", ".tmp.mp4")
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1920, "height": 1080})
    pg.goto("file:///home/claude/video/scenes.html"); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(600)
    dur = pg.evaluate(f"SCENES_DUR['{name}']")
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(FPS), tmp], stdin=subprocess.PIPE)
    n = int(round(dur * FPS))
    for i in range(n):
        pg.evaluate(f"renderScene('{name}', {i / FPS})")
        ff.stdin.write(pg.screenshot(type="jpeg", quality=92))
    ff.stdin.close(); rc = ff.wait(); b.close()
if rc == 0: os.replace(tmp, out); print(name, "ok", n)
else: print(name, "ffmpeg failed", rc)
