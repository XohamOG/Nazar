"""Voiceover for the Nazar demo: one line per caption window, fitted to the video's timing."""
import json, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

VOICE = sys.argv[1] if len(sys.argv) > 1 else "af_heart"
BASE_SPEED = 1.08
SR = 24000

# (start_s, latest_end_s, text) on the global timeline of the 154 s video
LINES = [
    (0.3, 3.7, "Your AI agent just found the perfect flat in Mumbai."),
    (3.8, 6.3, "Except... it was rented three weeks ago."),
    (6.5, 8.6, "AI agents can read the web. They can't see the street."),
    (8.8, 10.2, "This is Nazar."),
    (10.4, 14.3, "Verified answers about real places, for AI agents, settled on Solana."),
    (14.5, 20.4, "It climbs a cost ladder, cheapest first. A saved fact, the listing, a phone call, and only then, two real people."),
    (20.8, 27.5, "An agent sends a listing link and a question, over a REST API or M C P. Here, we'll just use the console."),
    (33.1, 39.9, "Firecrawl reads the listing live. It says available, but it's forty one days old. That's not proof, so the bounty goes into escrow on Solana."),
    (40.3, 44.3, "Two verifiers near the building get the job on their Solana Mobile phones."),
    (44.6, 50.3, "They photograph the nameplate. Camera only, with GPS and time sealed into a hash."),
    (50.6, 54.3, "Then they pick an answer, and keep it hidden."),
    (54.6, 61.3, "The commit is signed right on the phone with Mobile Wallet Adapter. Only a hash goes on chain."),
    (61.6, 71.3, "Once commits close, both reveal. The program re-hashes every answer and checks it, so nobody can copy anybody."),
    (71.6, 79.6, "They agree, the evidence passes, and the program pays them both. Instantly."),
    (80.3, 87.9, "Back in the console, every step lands as a real transaction you can click."),
    (88.2, 92.4, "Verified. Yes."),
    (92.6, 96.6, "The answer is saved on chain as a Fact, good for seven days."),
    (96.9, 103.8, "And here's the real payout on devnet. Half a test USDC to each verifier, and the unused slot goes back to the agent."),
    (104.4, 112.2, "So why trust it? One phone, one verifier. Registering claims the phone's device token on chain, with a stake."),
    (112.5, 120.2, "Nobody can copy an answer, because every commit is bound to the verifier's own key."),
    (120.5, 127.8, "And you only get paid with good evidence. No-shows and liars get slashed, and the attestor can't pick the answer."),
    (128.3, 134.7, "Now, the next agent that asks just buys the saved Fact, for a few cents, instead of a new bounty."),
    (135.0, 141.8, "And eighty percent of that goes straight back to the people who verified it. A royalty, on chain."),
    (142.4, 151.5, "Nazar. Eyes on the street for every AI agent. Try it live, read the code, and come build with us. Made in Mumbai."),
]

k = Kokoro("kokoro-v1.0.onnx", "voices-v1.0.bin")
out, report = [], []
for i, (a, b, text) in enumerate(LINES):
    speed = BASE_SPEED
    for _ in range(6):
        samples, sr = k.create(text, voice=VOICE, speed=speed, lang="en-us")
        # trim leading/trailing silence
        idx = np.where(np.abs(samples) > 0.01)[0]
        samples = samples[max(0, idx[0] - 240): idx[-1] + 2400] if len(idx) else samples
        dur = len(samples) / sr
        if dur <= (b - a) or speed >= 1.32:
            break
        speed = min(1.32, speed * dur / (b - a) * 1.02 + 0.01)
    sf.write(f"line_{i:02d}.wav", samples, sr)
    out.append({"i": i, "start": a, "end_max": b, "dur": round(dur, 2), "speed": round(speed, 3), "fits": dur <= (b - a)})
    report.append(f"{i:02d} {a:6.1f} {dur:5.2f}/{b-a:5.2f} s speed {speed:.2f} {'OK' if dur <= b - a else 'LONG'}  {text[:50]}")
json.dump(out, open("lines.json", "w"), indent=1)
print("\n".join(report))
