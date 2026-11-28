# Devnet deployment

- Program: `CQSHq7MXmWPkPRD8ACFh7vkvX4aqm4bKVm6KpSk9Tmm6`
- Upgrade authority / deployer: `5fKRmRvYhhARw8dmcy4XxkZ9etSnvaEHUi289UV1Qpqa`
- tUSDC mint: `5R1YEvNQter6qCYRjynb8s7xnQfTgSRmFcLukx92DX24`
- Device-token group: `Cutes9nhQxDPu44MVFErnVxCbkuedmkHHNYtFVXQrG4R`
- Treasury: `3jji6TSKBLvXHFrNCaVa6s1or6MowQwfcreG1FLLxTD9`
- Agent: `C813d4Ly6Hwq9LhRoD2wsLQvWUk9N25daw6SGSs5KiTU`
- Attestor: `21oPFm3q5fwvr1DpWpxkSsQyf7KZBUE7ahaT6Mhxb1vD`

## Smoke test output

```
- register_verifier (2rMZ…, device-token group check): https://explorer.solana.com/tx/5cuqqqg7DhF4M1AQNCqiiv9PGenSR82RSeWY3Hf3xhJZB7muMg4PT9jvFpwG51N466Ah5TabcaQo2H8hC6YjUwLf?cluster=devnet
- register_verifier (Gb3A…, device-token group check): https://explorer.solana.com/tx/2kN8QdkWNM3NPusF2rRhygGsmwXkDwJCNbfWHuF1cvBJjs47mm2nz1LMseXeetMuHaoeNFQSHzxP8mFwZc5ysmFY?cluster=devnet
- post_question (1.5 tUSDC escrowed): https://explorer.solana.com/tx/5CbSpgg7q7kYSiK3bSn2qrfJDSSAJA6vQ7c8XvGXg7RANmnYfs7hmcr7ueAxUSkfaHpiVAMjP8WKwvTsfsZStNzZ?cluster=devnet
Server responded with 429 Too Many Requests.  Retrying after 500ms delay...
- commit_answer (2rMZ…): https://explorer.solana.com/tx/5zkrXfdijN2BKooamrsJ7oBJCaMMJReNntTGmb4P9BBqMLycXYMWSfoCdewSmWtKYjhE5Y4b79ACVmGvQAMqBgti?cluster=devnet
Server responded with 429 Too Many Requests.  Retrying after 500ms delay...
Server responded with 429 Too Many Requests.  Retrying after 1000ms delay...
Server responded with 429 Too Many Requests.  Retrying after 1000ms delay...
Server responded with 429 Too Many Requests.  Retrying after 500ms delay...
- commit_answer (Gb3A…): https://explorer.solana.com/tx/4FDMuVbwN4TMQepfLuLKLysvaVKy79jY7ZrFb6DFx2MYzF6pszdpCoGW3v5Qmit21AFWabi1qzTYSvZvb9XSPQcd?cluster=devnet
Server responded with 429 Too Many Requests.  Retrying after 1000ms delay...
waiting for the commit phase to end (chain clock)…
Server responded with 429 Too Many Requests.  Retrying after 2000ms delay...
- reveal_answer (2rMZ…): https://explorer.solana.com/tx/5Zb736XQ4V1WvSh38zEh6k4ufH5WnwHCz5ukamuC7WiqJoiFvyfTeCsUHSyKHS4owbhWhEYPQZSdMndPRUkcpoBh?cluster=devnet
- reveal_answer (Gb3A…): https://explorer.solana.com/tx/53mspC63VA9HQuV473jRWcXhMHyQuZ8C7DwQJHLbcYoAfpDxix2QGG5UncRayPbfSVg9a3GWCmDL12NebN7rDEdb?cluster=devnet
- attest_evidence (2rMZ…): https://explorer.solana.com/tx/LipHyM1vegCqyHJeBpQFdJLGCQ3Gd2AXjW9HaUvFJvW6o68cEuUN9fMXzhUtJKXhHZcTf8rL97RjRijogSQiuLs?cluster=devnet
- attest_evidence (Gb3A…): https://explorer.solana.com/tx/5xkWF6HJ3pdrRPYrsEBosRSvHNiihbCop84GetX73YhE7thPeusdNvMu8XGmpeAxTReqfKJuD2fVY87SNCMZ2WTi?cluster=devnet
- resolve_question (2 paid, leftover refunded): https://explorer.solana.com/tx/4Y2xutUKjHR2mwRcaQ6g1QE1VZb7K7w6xBaqCZYAbhRaxoQZDqrAgp25sXedCEDsrihB71U1iB5QT1jeraBXNsSu?cluster=devnet
- record_fact (7-day Fact): https://explorer.solana.com/tx/65daHULTqhiqwLeUYG3UrNWgfUWxeZtpXqNmg8q587mFu4VNmWdpMpaByB1E3Hdvj9SmzgtPKSbvybs5MaT7gBp9?cluster=devnet
- read_fact (80% royalty to verifiers): https://explorer.solana.com/tx/5hwSGRVYRYc4DL24qB8fRgyzUoD2nTEeP4Tzz2VCMF4gU7E4UZG9Q8EpEscGcDdfGVuYnzX1LmfHpBofJgaeLBo7?cluster=devnet

question 34YJvoJ2TpU6w5jmac3SBw7JrAsqajjLMkB41QQbqdht
fact 9sGLkR6tZidTahMqabvAq4AeutrFcTTZuKJj6DUAPRDw

## On-chain proof (paste into README)
- register_verifier (2rMZ…, device-token group check): https://explorer.solana.com/tx/5cuqqqg7DhF4M1AQNCqiiv9PGenSR82RSeWY3Hf3xhJZB7muMg4PT9jvFpwG51N466Ah5TabcaQo2H8hC6YjUwLf?cluster=devnet
- register_verifier (Gb3A…, device-token group check): https://explorer.solana.com/tx/2kN8QdkWNM3NPusF2rRhygGsmwXkDwJCNbfWHuF1cvBJjs47mm2nz1LMseXeetMuHaoeNFQSHzxP8mFwZc5ysmFY?cluster=devnet
- post_question (1.5 tUSDC escrowed): https://explorer.solana.com/tx/5CbSpgg7q7kYSiK3bSn2qrfJDSSAJA6vQ7c8XvGXg7RANmnYfs7hmcr7ueAxUSkfaHpiVAMjP8WKwvTsfsZStNzZ?cluster=devnet
- commit_answer (2rMZ…): https://explorer.solana.com/tx/5zkrXfdijN2BKooamrsJ7oBJCaMMJReNntTGmb4P9BBqMLycXYMWSfoCdewSmWtKYjhE5Y4b79ACVmGvQAMqBgti?cluster=devnet
- commit_answer (Gb3A…): https://explorer.solana.com/tx/4FDMuVbwN4TMQepfLuLKLysvaVKy79jY7ZrFb6DFx2MYzF6pszdpCoGW3v5Qmit21AFWabi1qzTYSvZvb9XSPQcd?cluster=devnet
- reveal_answer (2rMZ…): https://explorer.solana.com/tx/5Zb736XQ4V1WvSh38zEh6k4ufH5WnwHCz5ukamuC7WiqJoiFvyfTeCsUHSyKHS4owbhWhEYPQZSdMndPRUkcpoBh?cluster=devnet
- reveal_answer (Gb3A…): https://explorer.solana.com/tx/53mspC63VA9HQuV473jRWcXhMHyQuZ8C7DwQJHLbcYoAfpDxix2QGG5UncRayPbfSVg9a3GWCmDL12NebN7rDEdb?cluster=devnet
- attest_evidence (2rMZ…): https://explorer.solana.com/tx/LipHyM1vegCqyHJeBpQFdJLGCQ3Gd2AXjW9HaUvFJvW6o68cEuUN9fMXzhUtJKXhHZcTf8rL97RjRijogSQiuLs?cluster=devnet
- attest_evidence (Gb3A…): https://explorer.solana.com/tx/5xkWF6HJ3pdrRPYrsEBosRSvHNiihbCop84GetX73YhE7thPeusdNvMu8XGmpeAxTReqfKJuD2fVY87SNCMZ2WTi?cluster=devnet
- resolve_question (2 paid, leftover refunded): https://explorer.solana.com/tx/4Y2xutUKjHR2mwRcaQ6g1QE1VZb7K7w6xBaqCZYAbhRaxoQZDqrAgp25sXedCEDsrihB71U1iB5QT1jeraBXNsSu?cluster=devnet
- record_fact (7-day Fact): https://explorer.solana.com/tx/65daHULTqhiqwLeUYG3UrNWgfUWxeZtpXqNmg8q587mFu4VNmWdpMpaByB1E3Hdvj9SmzgtPKSbvybs5MaT7gBp9?cluster=devnet
- read_fact (80% royalty to verifiers): https://explorer.solana.com/tx/5hwSGRVYRYc4DL24qB8fRgyzUoD2nTEeP4Tzz2VCMF4gU7E4UZG9Q8EpEscGcDdfGVuYnzX1LmfHpBofJgaeLBo7?cluster=devnet
```
