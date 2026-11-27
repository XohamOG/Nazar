use anchor_lang::prelude::*;
use solana_sha256_hasher::hashv;

use crate::constants::*;
use crate::errors::NazarError;
use crate::events::{AnswerCommitted, AnswerRevealed};
use crate::state::{Attestation, Commitment, Config, Question, QuestionStatus, Verifier};

/// commitment = sha256(question ‖ verifier ‖ answer ‖ evidence_hash ‖ salt)
///
/// Binding the question stops replay across questions; binding the verifier's key
/// stops a lazy verifier from copying someone else's commitment and reveal.
pub fn compute_commitment(
    question: &Pubkey,
    verifier: &Pubkey,
    answer: u8,
    evidence_hash: &[u8; 32],
    salt: &[u8; 32],
) -> [u8; 32] {
    hashv(&[
        question.as_ref(),
        verifier.as_ref(),
        &[answer],
        evidence_hash.as_ref(),
        salt.as_ref(),
    ])
    .to_bytes()
}

#[derive(Accounts)]
pub struct CommitAnswer<'info> {
    #[account(seeds = [SEED_CONFIG], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub question: Account<'info, Question>,
    #[account(
        mut,
        seeds = [SEED_VERIFIER, authority.key().as_ref()],
        bump = verifier.bump,
        has_one = authority @ NazarError::Unauthorized
    )]
    pub verifier: Account<'info, Verifier>,
    #[account(
        init,
        payer = authority,
        space = 8 + Commitment::INIT_SPACE,
        seeds = [SEED_COMMIT, question.key().as_ref(), authority.key().as_ref()],
        bump
    )]
    pub commitment: Account<'info, Commitment>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

pub fn commit_answer(ctx: Context<CommitAnswer>, commitment_hash: [u8; 32]) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let authority = ctx.accounts.authority.key();
    let q = &mut ctx.accounts.question;

    require!(q.status == QuestionStatus::Open, NazarError::QuestionNotOpen);
    require!(now <= q.commit_deadline, NazarError::CommitPhaseClosed);
    require!(q.commits < q.max_verifiers, NazarError::TooManyCommits);
    require_keys_neq!(authority, q.requester, NazarError::RequesterCannotVerify);
    require!(
        ctx.accounts.verifier.stake >= ctx.accounts.config.min_stake,
        NazarError::InsufficientStake
    );

    q.commits += 1;
    if q.commits == q.max_verifiers {
        q.status = QuestionStatus::Revealing;
    }

    let v = &mut ctx.accounts.verifier;
    v.active_commits = v.active_commits.checked_add(1).ok_or(NazarError::MathOverflow)?;

    let c = &mut ctx.accounts.commitment;
    c.question = q.key();
    c.verifier = authority;
    c.commitment = commitment_hash;
    c.committed_at = now;
    c.revealed = false;
    c.answer = ANSWER_CANT_TELL;
    c.evidence_hash = [0; 32];
    c.attestation = Attestation::Pending;
    c.bump = ctx.bumps.commitment;

    emit!(AnswerCommitted {
        question: q.key(),
        verifier: authority,
        commits: q.commits,
    });
    Ok(())
}

#[derive(Accounts)]
pub struct RevealAnswer<'info> {
    #[account(mut)]
    pub question: Account<'info, Question>,
    #[account(
        mut,
        seeds = [SEED_COMMIT, question.key().as_ref(), authority.key().as_ref()],
        bump = commitment.bump
    )]
    pub commitment: Account<'info, Commitment>,
    pub authority: Signer<'info>,
}

pub fn reveal_answer(
    ctx: Context<RevealAnswer>,
    answer: u8,
    evidence_hash: [u8; 32],
    salt: [u8; 32],
) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let q = &mut ctx.accounts.question;
    let question_key = q.key();

    let commit_phase_over = q.commits >= q.max_verifiers || now > q.commit_deadline;
    require!(
        (q.status == QuestionStatus::Open || q.status == QuestionStatus::Revealing)
            && commit_phase_over,
        NazarError::RevealPhaseNotOpen
    );
    require!(now <= q.reveal_deadline, NazarError::RevealPhaseClosed);
    require!(q.commits >= q.quorum, NazarError::NotEnoughCommits);
    require!(answer <= ANSWER_CANT_TELL, NazarError::InvalidAnswer);

    let c = &mut ctx.accounts.commitment;
    require!(!c.revealed, NazarError::AlreadyRevealed);
    let expected = compute_commitment(
        &question_key,
        &ctx.accounts.authority.key(),
        answer,
        &evidence_hash,
        &salt,
    );
    require!(expected == c.commitment, NazarError::CommitmentMismatch);

    c.revealed = true;
    c.answer = answer;
    c.evidence_hash = evidence_hash;

    q.reveals += 1;
    q.status = QuestionStatus::Revealing;

    emit!(AnswerRevealed {
        question: question_key,
        verifier: c.verifier,
        answer,
        evidence_hash,
    });
    Ok(())
}
