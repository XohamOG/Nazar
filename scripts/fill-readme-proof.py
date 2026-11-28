#!/usr/bin/env python3
"""Write the devnet program ID and the smoke-test Explorer links into README.md and docs/SUBMISSION.md.

    python3 scripts/fill-readme-proof.py <PROGRAM_ID> <smoke-output.txt>

Idempotent: rerunning replaces the previous proof block.
"""
import pathlib
import re
import sys

pid, smoke_path = sys.argv[1], sys.argv[2]
root = pathlib.Path(__file__).resolve().parent.parent
smoke = pathlib.Path(smoke_path).read_text() if pathlib.Path(smoke_path).exists() else ""

# The smoke test ends with "## On-chain proof (paste into README)" followed by "- label: url" lines.
links = []
if "## On-chain proof" in smoke:
    tail = smoke.split("## On-chain proof", 1)[1]
    links = [l.strip() for l in tail.splitlines() if l.strip().startswith("- ") and "explorer.solana.com" in l]
extra = []
for name in ("question", "fact"):
    m = re.search(rf"^{name} ([1-9A-HJ-NP-Za-km-z]{{32,44}})$", smoke, re.M)
    if m:
        extra.append(f"- {name} account: https://explorer.solana.com/address/{m.group(1)}?cluster=devnet")

explorer = f"https://explorer.solana.com/address/{pid}?cluster=devnet"
proof = (
    "## On-chain proof\n"
    f"Program on devnet: [`{pid}`]({explorer}). One full question, run by `scripts/smoke-devnet.ts` "
    "(two script verifiers, attestor, resolve with payouts, Fact recorded, Fact bought by a second agent):\n"
    + "\n".join(links + extra)
    + "\n"
)

readme = root / "README.md"
s = readme.read_text()
s = re.sub(r"\| \*\*Program ID \(devnet\)\*\* \|[^\n]*\|", f"| **Program ID (devnet)** | [`{pid}`]({explorer}) |", s)
s = re.sub(r"## On-chain proof\n.*?(?=\n## )", proof, s, flags=re.S)
s = re.sub(r"\| Nazar program \|[^\n]*\|", f"| Nazar program | Real; tested; deployed to devnet at `{pid}` |", s)
readme.write_text(s)

sub = root / "docs" / "SUBMISSION.md"
t = sub.read_text()
t = re.sub(r"\*\*Contract address \(devnet\):\*\* [^\n]*", f"**Contract address (devnet):** `{pid}`", t)
sub.write_text(t)
print(f"README + SUBMISSION updated: program {pid}, {len(links)} proof links")
