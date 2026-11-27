use anchor_lang::prelude::*;

/// Global settings. PDA ["config"].
#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    /// Only key allowed to mark evidence Passed/Failed.
    pub attestor: Pubkey,
    /// Payment mint (devnet: tUSDC test mint).
    pub usdc_mint: Pubkey,
    /// Token account receiving fees, slashes and the protocol share of fact reads.
    pub treasury: Pubkey,
    /// Token-2022 group that verifier device tokens must belong to.
    /// Mainnet: Seeker Genesis Token group. Devnet: our mock group.
    pub sgt_group: Pubkey,
    pub require_sgt: bool,
    pub min_stake: u64,
    pub slash_bps: u16,
    pub fee_bps: u16,
    pub royalty_bps: u16,
    pub max_verifiers: u8,
    pub quorum: u8,
    /// After the reveal deadline, the attestor gets this long before anyone may force-resolve.
    pub attest_grace_secs: i64,
    pub bump: u8,
}

/// One per device-token mint, so one device = one verifier. PDA ["sgt", device_mint].
#[account]
#[derive(InitSpace)]
pub struct SgtClaim {
    pub verifier: Pubkey,
    pub bump: u8,
}

/// PDA ["verifier", authority]. Stake lives in token account PDA ["stake", authority].
#[account]
#[derive(InitSpace)]
pub struct Verifier {
    pub authority: Pubkey,
    pub device_mint: Pubkey,
    pub stake: u64,
    pub reputation: i32,
    pub jobs_done: u32,
    pub jobs_failed: u32,
    pub active_commits: u16,
    pub bump: u8,
    pub vault_bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum QuestionStatus {
    Open,
    Revealing,
    Resolved,
    Unresolved,
    Cancelled,
}

/// PDA ["question", requester, id_le_bytes]. Escrow: token account PDA ["escrow", question].
#[account]
#[derive(InitSpace)]
pub struct Question {
    pub requester: Pubkey,
    pub id: u64,
    pub template: u8,
    /// sha256 of the canonical question JSON stored off-chain.
    pub content_hash: [u8; 32],
    /// sha256(template ‖ canonical subject id), keys the resulting Fact.
    pub fact_key: [u8; 32],
    pub lat_e6: i32,
    pub lon_e6: i32,
    pub radius_m: u32,
    pub bounty_per_verifier: u64,
    pub read_price: u64,
    pub fact_ttl_secs: i64,
    pub created_at: i64,
    pub commit_deadline: i64,
    pub reveal_deadline: i64,
    /// Snapshotted from Config at post time.
    pub max_verifiers: u8,
    pub quorum: u8,
    pub commits: u8,
    pub reveals: u8,
    pub attested: u8,
    pub status: QuestionStatus,
    pub answer: u8,
    pub winners: [Pubkey; 2],
    pub winner_evidence_a: [u8; 32],
    pub winner_evidence_b: [u8; 32],
    pub fact_recorded: bool,
    pub bump: u8,
    pub escrow_bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum Attestation {
    Pending,
    Passed,
    Failed,
}

/// PDA ["commit", question, verifier_authority].
#[account]
#[derive(InitSpace)]
pub struct Commitment {
    pub question: Pubkey,
    /// Verifier authority (wallet), not the Verifier PDA.
    pub verifier: Pubkey,
    pub commitment: [u8; 32],
    pub committed_at: i64,
    pub revealed: bool,
    pub answer: u8,
    pub evidence_hash: [u8; 32],
    pub attestation: Attestation,
    pub bump: u8,
}

/// Verified, expiring answer. PDA ["fact", fact_key].
#[account]
#[derive(InitSpace)]
pub struct Fact {
    pub fact_key: [u8; 32],
    pub template: u8,
    pub answer: u8,
    pub source_question: Pubkey,
    pub verifiers: [Pubkey; 2],
    pub evidence_hash_a: [u8; 32],
    pub evidence_hash_b: [u8; 32],
    pub verified_at: i64,
    pub expires_at: i64,
    pub read_price: u64,
    pub reads: u32,
    pub bump: u8,
}
