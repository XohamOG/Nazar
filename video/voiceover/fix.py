import json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro("kokoro-v1.0.onnx", "voices-v1.0.bin")
FIX = {
 2: (6.4, 8.95, "AI agents read the web. They can't see the street."),
 3: (9.05, 10.3, "This is Nazar."),
 4: (10.4, 14.3, "Verified answers about real places, settled on Solana."),
 5: (14.5, 20.4, "It climbs a cost ladder, cheapest first: a saved fact, the listing, a call, and only then, two real people."),
 7: (33.0, 40.2, "Firecrawl reads it live. Available, but forty one days old. That's not proof, so the bounty goes into escrow on Solana."),
}
lines = json.load(open("lines.json"))
for i, (a, b, text) in FIX.items():
    speed = 1.1
    for _ in range(6):
        s, sr = k.create(text, voice="af_heart", speed=speed, lang="en-us")
        idx = np.where(np.abs(s) > 0.01)[0]; s = s[max(0, idx[0]-240): idx[-1]+2400]
        d = len(s)/sr
        if d <= b-a or speed >= 1.3: break
        speed = min(1.3, speed*d/(b-a)*1.02+0.01)
    sf.write(f"line_{i:02d}.wav", s, sr)
    lines[i].update({"start": a, "end_max": b, "dur": round(d,2), "speed": round(speed,3), "fits": d <= b-a})
    print(i, round(d,2), "/", round(b-a,2), "speed", round(speed,2))
json.dump(lines, open("lines.json","w"), indent=1)
