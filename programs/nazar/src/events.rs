use anchor_lang::prelude::*;

use crate::state::QuestionStatus;

#[event]
pub struct ConfigUpdated {
    pub admin: Pubkey,
    pub attestor: Pubkey,
    pub sgt_group: Pubkey,
    pub require_sgt: bool,
}

#[event]
pub struct VerifierRegistered {
    pub verifier: Pubkey,
    pub device_mint: Pubkey,
    pub stake: u64,
}

#[event]
pub struct StakeWithdrawn {
    pub verifier: Pubkey,
    pub amount: u64,
}

#[event]
pub struct QuestionPosted {
    pub question: Pubkey,
    pub requester: Pubkey,
    pub template: u8,
    pub fact_key: [u8; 32],
    pub bounty_per_verifier: u64,
    pub commit_deadline: i64,
    pub reveal_deadline: i64,
}

#[event]
pub struct QuestionCancelled {
    pub question: Pubkey,
}

#[event]
pub struct AnswerCommitted {
    pub question: Pubkey,
    pub verifier: Pubkey,
    pub commits: u8,
}

#[event]
pub struct AnswerRevealed {
    pub question: Pubkey,
    pub verifier: Pubkey,
    pub answer: u8,
    pub evidence_hash: [u8; 32],
}

#[event]
pub struct EvidenceAttested {
    pub question: Pubkey,
    pub verifier: Pubkey,
    pub passed: bool,
}

#[event]
pub struct VerifierPaid {
    pub question: Pubkey,
    pub verifier: Pubkey,
    pub amount: u64,
}

#[event]
pub struct VerifierSlashed {
    pub question: Pubkey,
    pub verifier: Pubkey,
    pub amount: u64,
}

#[event]
pub struct QuestionResolved {
    pub question: Pubkey,
    pub status: QuestionStatus,
    pub answer: u8,
    pub refunded: u64,
}

#[event]
pub struct FactWritten {
    pub fact: Pubkey,
    pub fact_key: [u8; 32],
    pub answer: u8,
    pub expires_at: i64,
}

#[event]
pub struct FactRead {
    pub fact: Pubkey,
    pub reader: Pubkey,
    pub price: u64,
    pub royalty_each: u64,
}
