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
- post_question (1.5 tUSDC escrowed): https://explorer.solana.com/tx/4XcVM4iyfWTUvCnkX68DZdtazw7kxuAHR7XZvRW3rC2BpuCJ5yiQKwbDhnKcm3vjWYuefVSnTyHJeopapdfqScTE?cluster=devnet
- commit_answer (2rMZ…): https://explorer.solana.com/tx/jnsHy855XrCGt58jnpTT3aJyz9JE85PqnyK3WNDVejfc3dDuYkfjMbexr2S2kzk2e4VT43XKyVVTV4cAEVFCxsT?cluster=devnet
- commit_answer (Gb3A…): https://explorer.solana.com/tx/5dawspaYmVnQUXkMHaqAErj4cRKRz4GjqY4U9HxBtY2wBWyDhz694uWCQWYEQ1FKLcLC67rruKXrHRbPQGYdYURN?cluster=devnet
waiting for the commit phase to end (chain clock)…
- reveal_answer (2rMZ…): https://explorer.solana.com/tx/qCALub9bU269abFvaDSnhhiS3FtDqpVaFYNcG6ANpsWqRnfqz91H59gHq6izQcVAY7Hgq1ZvZYQ93nWDoepasUp?cluster=devnet
- reveal_answer (Gb3A…): https://explorer.solana.com/tx/5EVYuks5PqntxxCCgQ9KW8hiYUZk4hqYwASedfCLBDZusEpDGE37RJScapgb7qhQxnMF2upe9H7Ka1a9Ap3FZEX1?cluster=devnet
- attest_evidence (2rMZ…): https://explorer.solana.com/tx/4TxGB1YWTAX2QXrt5UpKF7YSXY6WCQbgdetsrsrszGbibHoP5empmzAZXRg3gpGMw4yZbAFnBvnUKXZngWDCFSVA?cluster=devnet
- attest_evidence (Gb3A…): https://explorer.solana.com/tx/2RQGmfsk5UzFai3uSEqh2eCaxgW4NQVtrRV2C3fq94BNAJkKLwDCu9dRdt2hxP5ZPwyKPerJT6am7t5NFeEXQZ8V?cluster=devnet
- resolve_question (2 paid, leftover refunded): https://explorer.solana.com/tx/29Njex7W1xRXngEz9u1cghttPRofdW9QVLNpxYpsTfG7xgJXL4hdkoQkz1DScYi6LqXp9T8sVYeWTDzq8YYrXG3Q?cluster=devnet
- record_fact (7-day Fact): https://explorer.solana.com/tx/4Eg6Z7VN2Sxen9RrNVyqJjdjRV9P6WWaQWijSQGXGnzRn9beiVoYfJC6QVzd5ARAZcJesvXKNbx4NUnk9YbbSmHw?cluster=devnet
- read_fact (80% royalty to verifiers): https://explorer.solana.com/tx/2K54hJtg9NPKmQsr3SzAhUmpHJL4Bx7bXV3uys1UkHxkKudxvN5Yj21gsxtKR91Y24Y4JMA2rHpo6wTQx2qDnK5F?cluster=devnet

question 6wYEGVradKvfFSdNA5Z7r5Bh3pGXxfGAC48HXT37euor
fact 7c1Cs532yrLYkzF9BxZWZZ2wvMJZDMns4ScbF9XbhYyQ

## On-chain proof (paste into README)
- post_question (1.5 tUSDC escrowed): https://explorer.solana.com/tx/4XcVM4iyfWTUvCnkX68DZdtazw7kxuAHR7XZvRW3rC2BpuCJ5yiQKwbDhnKcm3vjWYuefVSnTyHJeopapdfqScTE?cluster=devnet
- commit_answer (2rMZ…): https://explorer.solana.com/tx/jnsHy855XrCGt58jnpTT3aJyz9JE85PqnyK3WNDVejfc3dDuYkfjMbexr2S2kzk2e4VT43XKyVVTV4cAEVFCxsT?cluster=devnet
- commit_answer (Gb3A…): https://explorer.solana.com/tx/5dawspaYmVnQUXkMHaqAErj4cRKRz4GjqY4U9HxBtY2wBWyDhz694uWCQWYEQ1FKLcLC67rruKXrHRbPQGYdYURN?cluster=devnet
- reveal_answer (2rMZ…): https://explorer.solana.com/tx/qCALub9bU269abFvaDSnhhiS3FtDqpVaFYNcG6ANpsWqRnfqz91H59gHq6izQcVAY7Hgq1ZvZYQ93nWDoepasUp?cluster=devnet
- reveal_answer (Gb3A…): https://explorer.solana.com/tx/5EVYuks5PqntxxCCgQ9KW8hiYUZk4hqYwASedfCLBDZusEpDGE37RJScapgb7qhQxnMF2upe9H7Ka1a9Ap3FZEX1?cluster=devnet
- attest_evidence (2rMZ…): https://explorer.solana.com/tx/4TxGB1YWTAX2QXrt5UpKF7YSXY6WCQbgdetsrsrszGbibHoP5empmzAZXRg3gpGMw4yZbAFnBvnUKXZngWDCFSVA?cluster=devnet
- attest_evidence (Gb3A…): https://explorer.solana.com/tx/2RQGmfsk5UzFai3uSEqh2eCaxgW4NQVtrRV2C3fq94BNAJkKLwDCu9dRdt2hxP5ZPwyKPerJT6am7t5NFeEXQZ8V?cluster=devnet
- resolve_question (2 paid, leftover refunded): https://explorer.solana.com/tx/29Njex7W1xRXngEz9u1cghttPRofdW9QVLNpxYpsTfG7xgJXL4hdkoQkz1DScYi6LqXp9T8sVYeWTDzq8YYrXG3Q?cluster=devnet
- record_fact (7-day Fact): https://explorer.solana.com/tx/4Eg6Z7VN2Sxen9RrNVyqJjdjRV9P6WWaQWijSQGXGnzRn9beiVoYfJC6QVzd5ARAZcJesvXKNbx4NUnk9YbbSmHw?cluster=devnet
- read_fact (80% royalty to verifiers): https://explorer.solana.com/tx/2K54hJtg9NPKmQsr3SzAhUmpHJL4Bx7bXV3uys1UkHxkKudxvN5Yj21gsxtKR91Y24Y4JMA2rHpo6wTQx2qDnK5F?cluster=devnet
```
