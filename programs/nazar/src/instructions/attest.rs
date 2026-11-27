use anchor_lang::prelude::*;

use crate::constants::*;
use crate::errors::NazarError;
use crate::events::EvidenceAttested;
use crate::state::{Attestation, Commitment, Config, Question, QuestionStatus};

#[derive(Accounts)]
pub struct AttestEvidence<'info> {
    #[account(seeds = [SEED_CONFIG], bump = config.bump, has_one = attestor @ NazarError::Unauthorized)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub question: Account<'info, Question>,
    #[account(
        mut,
        seeds = [SEED_COMMIT, question.key().as_ref(), commitment.verifier.as_ref()],
        bump = commitment.bump
    )]
    pub commitment: Account<'info, Commitment>,
    pub attestor: Signer<'info>,
}

/// The attestor's only power: mark a revealed commitment's evidence Passed or Failed.
/// It cannot move funds or change answers.
pub fn attest_evidence(ctx: Context<AttestEvidence>, passed: bool) -> Result<()> {
    let q = &mut ctx.accounts.question;
    require!(q.status == QuestionStatus::Revealing, NazarError::RevealPhaseNotOpen);

    let c = &mut ctx.accounts.commitment;
    require!(c.revealed, NazarError::NotRevealed);
    require!(c.attestation == Attestation::Pending, NazarError::AlreadyAttested);

    c.attestation = if passed { Attestation::Passed } else { Attestation::Failed };
    q.attested += 1;

    emit!(EvidenceAttested {
        question: q.key(),
        verifier: c.verifier,
        passed,
    });
    Ok(())
}
