//! Nazar: verified answers about the physical world, for AI agents.
//!
//! An agent escrows a bounty for a question about a real place. Verifiers (one per
//! physical device) commit hidden answers + evidence hashes, reveal after the commit
//! phase, an attestor checks the evidence, and a permissionless crank pays the
//! verifiers who agree, slashes those who didn't play fair, refunds the rest and
//! records an expiring Fact that later readers pay a royalty to access.
//!
//! See docs/PROGRAM_SPEC.md for the full specification.

use anchor_lang::prelude::*;

pub mod constants;
pub mod errors;
pub mod events;
pub mod instructions;
pub mod state;

use instructions::*;

declare_id!("CQSHq7MXmWPkPRD8ACFh7vkvX4aqm4bKVm6KpSk9Tmm6");

#[program]
pub mod nazar {
    use super::*;

    pub fn initialize_config(ctx: Context<InitializeConfig>, params: ConfigParams) -> Result<()> {
        instructions::config::initialize_config(ctx, params)
    }

    pub fn update_config(ctx: Context<UpdateConfig>, params: ConfigParams) -> Result<()> {
        instructions::config::update_config(ctx, params)
    }

    pub fn register_verifier(ctx: Context<RegisterVerifier>) -> Result<()> {
        instructions::verifier::register_verifier(ctx)
    }

    pub fn withdraw_stake(ctx: Context<WithdrawStake>, amount: u64) -> Result<()> {
        instructions::verifier::withdraw_stake(ctx, amount)
    }

    pub fn post_question(ctx: Context<PostQuestion>, params: PostQuestionParams) -> Result<()> {
        instructions::question::post_question(ctx, params)
    }

    pub fn cancel_question(ctx: Context<CancelQuestion>) -> Result<()> {
        instructions::question::cancel_question(ctx)
    }

    pub fn commit_answer(ctx: Context<CommitAnswer>, commitment: [u8; 32]) -> Result<()> {
        instructions::commit::commit_answer(ctx, commitment)
    }

    pub fn reveal_answer(
        ctx: Context<RevealAnswer>,
        answer: u8,
        evidence_hash: [u8; 32],
        salt: [u8; 32],
    ) -> Result<()> {
        instructions::commit::reveal_answer(ctx, answer, evidence_hash, salt)
    }

    pub fn attest_evidence(ctx: Context<AttestEvidence>, passed: bool) -> Result<()> {
        instructions::attest::attest_evidence(ctx, passed)
    }

    pub fn resolve_question<'info>(
        ctx: Context<'_, '_, 'info, 'info, ResolveQuestion<'info>>,
    ) -> Result<()> {
        instructions::resolve::resolve_question(ctx)
    }

    pub fn record_fact(ctx: Context<RecordFact>) -> Result<()> {
        instructions::fact::record_fact(ctx)
    }

    pub fn read_fact(ctx: Context<ReadFact>) -> Result<()> {
        instructions::fact::read_fact(ctx)
    }
}
