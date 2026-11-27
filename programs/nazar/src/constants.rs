pub const SEED_CONFIG: &[u8] = b"config";
pub const SEED_VERIFIER: &[u8] = b"verifier";
pub const SEED_SGT: &[u8] = b"sgt";
pub const SEED_STAKE: &[u8] = b"stake";
pub const SEED_QUESTION: &[u8] = b"question";
pub const SEED_ESCROW: &[u8] = b"escrow";
pub const SEED_COMMIT: &[u8] = b"commit";
pub const SEED_FACT: &[u8] = b"fact";

/// Answers a verifier can give.
pub const ANSWER_NO: u8 = 0;
pub const ANSWER_YES: u8 = 1;
pub const ANSWER_CANT_TELL: u8 = 2;

/// Question templates (see docs/PRD.md §4).
pub const TEMPLATE_LISTING_BUILDING_MATCHES: u8 = 1;
pub const TEMPLATE_SHOP_OPEN_NOW: u8 = 2;
pub const TEMPLATE_ITEM_IN_STOCK: u8 = 3;

/// Recommended attest grace period for devnet/mainnet configs (see Config::attest_grace_secs).
pub const DEFAULT_ATTEST_GRACE_SECS: i64 = 600;

pub const BPS: u64 = 10_000;
pub const MAX_VERIFIERS_CAP: u8 = 5;
