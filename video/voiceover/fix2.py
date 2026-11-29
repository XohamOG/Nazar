import json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro("kokoro-v1.0.onnx", "voices-v1.0.bin")
lines = json.load(open("lines.json"))
def make(i, a, b, text, base=1.1):
    ph = k.tokenizer.phonemize(text, "en-us").replace("nˈæzɑːɹ", "nəzˈɑːɹ")
    speed = base
    for _ in range(6):
        s, sr = k.create(ph, voice="af_heart", speed=speed, lang="en-us", is_phonemes=True)
        idx = np.where(np.abs(s) > 0.01)[0]; s = s[max(0, idx[0]-240): idx[-1]+2400]
        d = len(s)/sr
        if d <= b-a or speed >= 1.3: break
        speed = min(1.3, speed*d/(b-a)*1.02+0.01)
    sf.write(f"line_{i:02d}.wav", s, sr)
    lines[i].update({"start": a, "end_max": b, "dur": round(d,2), "speed": round(speed,3), "fits": d <= b-a})
    print(i, ph, round(d,2), "/", round(b-a,2), "speed", round(speed,2))
make(3, 9.05, 10.3, "This is Nazar.")
make(17, 96.9, 103.8, "Here's the real payout on dev net. Half a test dollar to each verifier, and the unused slot goes back to the agent.")
make(23, 142.4, 151.5, "Nazar. Eyes on the street for every AI agent. Try it live, read the code, and come build with us. Made in Mumbai.", base=1.05)
json.dump(lines, open("lines.json","w"), indent=1)
