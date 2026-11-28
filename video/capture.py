"""Capture the real Nazar console (local production build) in the states the video needs.

Ladder steps 1-4 use the data from the live run on nazar-plum.vercel.app (question aaa26872…, post tx 1kCAu7ek…).
Verifier steps use the real devnet transactions from scripts/smoke-devnet.ts (README "On-chain proof").
Location is removed (lat/lon null) so no map or coordinates appear on screen.
"""
import json, copy
from playwright.sync_api import sync_playwright

BASE = "http://localhost:3100"
OUT = "/home/claude/video/shots"
W, H = 1440, 810

LISTING = "https://nazar-plum.vercel.app/demo/listing/shanti-niwas-302"
QTEXT = "Is this flat still available, and is the building real?"

V1, V2 = "2rMZA9M2EtqpRLfQyN2ExaS7fw53rViqZG3XQ1p9pGRJ", "Gb3AwHKoJpVz7tQrc7P9twxUFRkUSnMMCFigHLHNQRGH"
s = lambda k: f"{k[:4]}…{k[-4:]}"
TX = {
    "post": "1kCAu7ekuMqMaDVMvrDwMMnfLPgk3t298t7tbgpp65kVTJiFy13sZtYc2KEffNJycKNw4cMDrgFzPHhsyqjvd5h",
    "a1": "LipHyM1vegCqyHJeBpQFdJLGCQ3Gd2AXjW9HaUvFJvW6o68cEuUN9fMXzhUtJKXhHZcTf8rL97RjRijogSQiuLs",
    "a2": "5xkWF6HJ3pdrRPYrsEBosRSvHNiihbCop84GetX73YhE7thPeusdNvMu8XGmpeAxTReqfKJuD2fVY87SNCMZ2WTi",
    "resolve": "4Y2xutUKjHR2mwRcaQ6g1QE1VZb7K7w6xBaqCZYAbhRaxoQZDqrAgp25sXedCEDsrihB71U1iB5QT1jeraBXNsSu",
    "fact": "65daHULTqhiqwLeUYG3UrNWgfUWxeZtpXqNmg8q587mFu4VNmWdpMpaByB1E3Hdvj9SmzgtPKSbvybs5MaT7gBp9",
    "read": "5hwSGRVYRYc4DL24qB8fRgyzUoD2nTEeP4Tzz2VCMF4gU7E4UZG9Q8EpEscGcDdfGVuYnzX1LmfHpBofJgaeLBo7",
}
FIELDS = {"title": "2 BHK flat for rent, 3rd floor, semi-furnished", "building_name": "Shanti Niwas CHS", "bhk": "2 BHK",
          "rent": "₹42,000 / month", "deposit": "₹2,50,000", "posted_date": "41 days ago",
          "availability_text": "Available immediately", "availability_status": "available"}

def ev(i, t, step, status, title, tx=None, detail=None):
    return {"id": i, "created_at": f"2026-11-28T21:{t}+00:00", "step": step, "status": status, "title": title, "detail": detail, "tx_sig": tx}

EVENTS = [
    ev(1, "37:32", "web", "started", "Reading the listing with Firecrawl"),
    ev(2, "37:37", "web", "done", "Firecrawl extracted the listing", detail={"fields": FIELDS, "source": "firecrawl"}),
    ev(3, "37:38", "call", "skipped", "Phone call skipped: ElevenLabs isn't connected on this deployment"),
    ev(4, "37:40", "post", "started", "Posted on Solana: 3 × 0.50 tUSDC escrowed. Waiting for verifiers within 150 m", TX["post"]),
    ev(5, "38:52", "commit", "info", f"Verifier {s(V1)} committed a hidden answer"),
    ev(6, "39:20", "commit", "info", f"Verifier {s(V2)} committed a hidden answer"),
    ev(7, "41:44", "reveal", "info", f"Verifier {s(V1)} revealed: YES"),
    ev(8, "41:51", "reveal", "info", f"Verifier {s(V2)} revealed: YES"),
    ev(9, "41:53", "attest", "done", f"Evidence from {s(V1)} passed (demo mode, location not checked, nameplate matches)", TX["a1"]),
    ev(10, "41:55", "attest", "done", f"Evidence from {s(V2)} passed (demo mode, location not checked, nameplate matches)", TX["a2"]),
    ev(11, "46:42", "resolve", "done", "Resolved YES: agreeing verifiers paid 0.50 tUSDC each, leftover refunded", TX["resolve"]),
    ev(12, "46:44", "fact", "done", "Fact recorded on-chain until Sat, 05 Dec 2026 21:46:44 GMT: the next agent pays 0.05 tUSDC instead of a new bounty", TX["fact"]),
]

Q = {"id": "replay", "stage": "human", "question_text": QTEXT, "subject_url": LISTING, "building_name": "Shanti Niwas CHS",
     "answer": None, "answered_by": None, "lat": None, "lon": None, "radius_m": 150, "bounty": 0.5,
     "onchain_pubkey": "6MYskMrVcKiHZcnPbDjAD37nghvR2gb2UMWRGMqyLCt3", "onchain_status": "open",
     "commit_deadline": None, "reveal_deadline": None, "commits": 0, "reveals": 0, "attested": 0, "fact_pubkey": None}

def state(n, **kw):
    q = copy.deepcopy(Q); q.update(kw)
    return {"question": q, "events": EVENTS[:n]}

STATES = {
    "q1": state(1, stage="web", onchain_pubkey=None),
    "q2": state(2, stage="web", onchain_pubkey=None),
    "q4": state(4),
    "q6": state(6, commits=2),
    "q8": state(8, commits=2, reveals=2, onchain_status="revealing"),
    "q10": state(10, commits=2, reveals=2, attested=2, onchain_status="revealing"),
    "q12": state(12, stage="resolved", answer=1, answered_by="humans", commits=2, reveals=2, attested=2,
                 onchain_status="resolved", fact_pubkey="9sGLkR6tZidTahMqabvAq4AeutrFcTTZuKJj6DUAPRDw"),
    "qfact": {"question": {**Q, "id": "replay2", "stage": "answered", "answer": 1, "answered_by": "fact", "onchain_pubkey": None,
                           "question_text": "Is flat 302 in Shanti Niwas still available?"},
              "events": [ev(1, "52:10", "fact", "info", "Already verified on-chain: buying the Fact instead of a new bounty"),
                         ev(2, "52:11", "fact_read", "done", "Bought the Fact for 0.05 tUSDC: 0.02 to each verifier as royalty. Answer: YES", TX["read"])]},
}
CUR = {"k": "q1"}

def box(page, sel):
    b = page.locator(sel).first.bounding_box()
    return {k: round(v, 1) for k, v in b.items()}

with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={"width": W, "height": H}, device_scale_factor=2, timezone_id="Asia/Kolkata", locale="en-IN")
    page = ctx.new_page()
    page.route("**/api/questions/replay*", lambda r: r.fulfill(json=STATES[CUR["k"]]))
    page.route("**/api/tick", lambda r: r.fulfill(json=STATES[CUR["k"]]))
    page.route("**/*supabase*/**", lambda r: r.abort())
    page.route("**/*openstreetmap*/**", lambda r: r.abort())
    meta = {}

    page.goto(BASE + "/", wait_until="networkidle")
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(400)
    page.screenshot(path=f"{OUT}/home_top.jpg", type="jpeg", quality=92)
    # scroll so the route and the ask form fill the frame
    y = page.evaluate("document.querySelector('form.panel').getBoundingClientRect().top + scrollY - 28")
    page.evaluate(f"scrollTo(0,{y})")
    page.wait_for_timeout(300)
    page.screenshot(path=f"{OUT}/form_empty.jpg", type="jpeg", quality=92)
    meta["scroll_form"] = y
    meta["url"] = box(page, "#url")
    meta["ask"] = box(page, "form.panel button.btn.full")
    meta["form"] = box(page, "form.panel")
    meta["route"] = box(page, "ol.route")
    page.fill("#url", LISTING)
    page.locator("#url").blur()
    page.wait_for_timeout(200)
    page.screenshot(path=f"{OUT}/form_filled.jpg", type="jpeg", quality=92)

    for k in ["q1", "q2", "q4", "q6", "q8", "q10", "q12"]:
        CUR["k"] = k
        page.goto(BASE + "/q/replay", wait_until="networkidle")
        page.wait_for_selector(".qgrid")
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(350)
        page.screenshot(path=f"{OUT}/{k}.jpg", type="jpeg", quality=92)
        if k == "q12":
            page.screenshot(path=f"{OUT}/q12_full.jpg", type="jpeg", quality=92, full_page=True)
            meta["verdict"] = box(page, ".verdict")
            meta["route_q"] = box(page, "ol.route")
            meta["last_stop"] = box(page, "ol.route li:last-child")
            meta["resolve_stop"] = box(page, "ol.route li:nth-child(11)")
            meta["page_h"] = page.evaluate("document.documentElement.scrollHeight")
    CUR["k"] = "qfact"
    page.route("**/api/questions/replay2*", lambda r: r.fulfill(json=STATES["qfact"]))
    page.goto(BASE + "/q/replay2", wait_until="networkidle")
    page.wait_for_selector(".qgrid")
    page.wait_for_timeout(350)
    page.screenshot(path=f"{OUT}/qfact.jpg", type="jpeg", quality=92)
    meta["fact_stop"] = box(page, "ol.route li:last-child")
    json.dump(meta, open(f"{OUT}/meta.json", "w"), indent=1)
    print(json.dumps(meta))
    br.close()
