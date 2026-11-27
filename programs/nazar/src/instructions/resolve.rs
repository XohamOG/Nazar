use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::constants::*;
use crate::errors::NazarError;
use crate::events::{QuestionResolved, VerifierPaid, VerifierSlashed};
use crate::state::{Attestation, Commitment, Config, Question, QuestionStatus, Verifier};

/// Permissionless crank. `remaining_accounts` must contain, for EVERY commitment
/// on the question, a group of 4 accounts (all writable):
///   [commitment PDA, verifier PDA, verifier's payment token account, verifier stake vault]
#[derive(Accounts)]
pub struct ResolveQuestion<'info> {
    #[account(seeds = [SEED_CONFIG], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub question: Account<'info, Question>,
    #[account(mut, seeds = [SEED_ESCROW, question.key().as_ref()], bump = question.escrow_bump)]
    pub escrow: Account<'info, TokenAccount>,
    #[account(mut, token::mint = config.usdc_mint, token::authority = question.requester)]
    pub requester_token: Account<'info, TokenAccount>,
    #[account(mut, address = config.treasury)]
    pub treasury: Account<'info, TokenAccount>,
    pub cranker: Signer<'info>,
    pub token_program: Program<'info, Token>,
}

enum Outcome {
    Pay,
    Slash,
    Nothing,
}

pub fn resolve_question<'info>(
    ctx: Context<'_, '_, 'info, 'info, ResolveQuestion<'info>>,
) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let config = &ctx.accounts.config;
    let question_key = ctx.accounts.question.key();

    // ---- snapshot question state ----
    let (requester, id, q_bump, status, commits, reveals, attested, quorum, max_verifiers) = {
        let q = &ctx.accounts.question;
        (
            q.requester, q.id, q.bump, q.status, q.commits, q.reveals, q.attested, q.quorum,
            q.max_verifiers,
        )
    };
    let (commit_deadline, reveal_deadline, bounty) = {
        let q = &ctx.accounts.question;
        (q.commit_deadline, q.reveal_deadline, q.bounty_per_verifier)
    };

    require!(
        status == QuestionStatus::Open || status == QuestionStatus::Revealing,
        NazarError::NotResolvable
    );
    let commit_phase_over = commits >= max_verifiers || now > commit_deadline;
    require!(commit_phase_over, NazarError::NotResolvable);
    let insufficient = commits < quorum;
    if !insufficient {
        let all_done = reveals == commits && attested == reveals;
        let grace_over = now
            > reveal_deadline
                .checked_add(config.attest_grace_secs)
                .ok_or(NazarError::MathOverflow)?;
        require!(all_done || grace_over, NazarError::NotResolvable);
    }

    let ra = ctx.remaining_accounts;
    require!(
        ra.len() == commits as usize * 4,
        NazarError::InvalidRemainingAccounts
    );

    // ---- pass 1: validate commitments and tally attested answers ----
    let mut seen: Vec<Pubkey> = Vec::with_capacity(commits as usize);
    let mut yes: u8 = 0;
    let mut no: u8 = 0;
    for group in ra.chunks(4) {
        let c: Account<'info, Commitment> = Account::try_from(&group[0])?;
        require_keys_eq!(c.question, question_key, NazarError::InvalidRemainingAccounts);
        let expected = Pubkey::create_program_address(
            &[SEED_COMMIT, question_key.as_ref(), c.verifier.as_ref(), &[c.bump]],
            &crate::ID,
        )
        .map_err(|_| error!(NazarError::InvalidRemainingAccounts))?;
        require_keys_eq!(expected, group[0].key(), NazarError::InvalidRemainingAccounts);
        require!(!seen.contains(&c.verifier), NazarError::InvalidRemainingAccounts);
        seen.push(c.verifier);

        if c.revealed && c.attestation == Attestation::Passed {
            match c.answer {
                ANSWER_YES => yes += 1,
                ANSWER_NO => no += 1,
                _ => {}
            }
        }
    }

    let winner: Option<u8> = if insufficient {
        None
    } else if yes >= quorum {
        Some(ANSWER_YES)
    } else if no >= quorum {
        Some(ANSWER_NO)
    } else {
        None
    };

    // ---- pass 2: pay, slash, release ----
    let id_bytes = id.to_le_bytes();
    let question_seeds: &[&[u8]] = &[SEED_QUESTION, requester.as_ref(), &id_bytes, &[q_bump]];
    let slash_amount_cfg = config
        .min_stake
        .checked_mul(config.slash_bps as u64)
        .ok_or(NazarError::MathOverflow)?
        / BPS;
    let mut winners: Vec<(Pubkey, [u8; 32])> = Vec::with_capacity(2);

    for group in ra.chunks(4) {
        let c: Account<'info, Commitment> = Account::try_from(&group[0])?;
        let mut v: Account<'info, Verifier> = Account::try_from(&group[1])?;
        require_keys_eq!(v.authority, c.verifier, NazarError::InvalidRemainingAccounts);
        let expected_v = Pubkey::create_program_address(
            &[SEED_VERIFIER, c.verifier.as_ref(), &[v.bump]],
            &crate::ID,
        )
        .map_err(|_| error!(NazarError::InvalidRemainingAccounts))?;
        require_keys_eq!(expected_v, group[1].key(), NazarError::InvalidRemainingAccounts);

        let payee: Account<'info, TokenAccount> = Account::try_from(&group[2])?;
        require_keys_eq!(payee.mint, config.usdc_mint, NazarError::InvalidRemainingAccounts);
        require_keys_eq!(payee.owner, c.verifier, NazarError::InvalidRemainingAccounts);

        let expected_vault = Pubkey::create_program_address(
            &[SEED_STAKE, c.verifier.as_ref(), &[v.vault_bump]],
            &crate::ID,
        )
        .map_err(|_| error!(NazarError::InvalidRemainingAccounts))?;
        require_keys_eq!(expected_vault, group[3].key(), NazarError::InvalidRemainingAccounts);

        let counted = c.revealed && c.attestation == Attestation::Passed;
        let outcome = match winner {
            Some(w) => {
                if counted && c.answer == w {
                    Outcome::Pay
                } else if !c.revealed || c.attestation == Attestation::Failed {
                    Outcome::Slash
                } else if c.attestation == Attestation::Passed && c.answer != ANSWER_CANT_TELL {
                    // attested, but contradicted the quorum
                    Outcome::Slash
                } else {
                    Outcome::Nothing
                }
            }
            None => {
                if !insufficient && !c.revealed {
                    Outcome::Slash
                } else {
                    Outcome::Nothing
                }
            }
        };

        match outcome {
            Outcome::Pay => {
                token::transfer(
                    CpiContext::new_with_signer(
                        ctx.accounts.token_program.to_account_info(),
                        Transfer {
                            from: ctx.accounts.escrow.to_account_info(),
                            to: group[2].clone(),
                            authority: ctx.accounts.question.to_account_info(),
                        },
                        &[question_seeds],
                    ),
                    bounty,
                )?;
                v.reputation = v.reputation.saturating_add(1);
                v.jobs_done = v.jobs_done.saturating_add(1);
                if winners.len() < 2 {
                    winners.push((c.verifier, c.evidence_hash));
                }
                emit!(VerifierPaid {
                    question: question_key,
                    verifier: c.verifier,
                    amount: bounty,
                });
            }
            Outcome::Slash => {
                let amount = slash_amount_cfg.min(v.stake);
                if amount > 0 {
                    let verifier_seeds: &[&[u8]] =
                        &[SEED_VERIFIER, c.verifier.as_ref(), &[v.bump]];
                    token::transfer(
                        CpiContext::new_with_signer(
                            ctx.accounts.token_program.to_account_info(),
                            Transfer {
                                from: group[3].clone(),
                                to: ctx.accounts.treasury.to_account_info(),
                                authority: group[1].clone(),
                            },
                            &[verifier_seeds],
                        ),
                        amount,
                    )?;
                    v.stake -= amount;
                }
                v.reputation = v.reputation.saturating_sub(1);
                v.jobs_failed = v.jobs_failed.saturating_add(1);
                emit!(VerifierSlashed {
                    question: question_key,
                    verifier: c.verifier,
                    amount,
                });
            }
            Outcome::Nothing => {}
        }

        v.active_commits = v.active_commits.saturating_sub(1);
        v.exit(&crate::ID)?;
    }

    // ---- refund leftover escrow to the requester ----
    ctx.accounts.escrow.reload()?;
    let refund = ctx.accounts.escrow.amount;
    if refund > 0 {
        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.escrow.to_account_info(),
                    to: ctx.accounts.requester_token.to_account_info(),
                    authority: ctx.accounts.question.to_account_info(),
                },
                &[question_seeds],
            ),
            refund,
        )?;
    }

    // ---- final state ----
    let q = &mut ctx.accounts.question;
    match winner {
        Some(w) => {
            q.status = QuestionStatus::Resolved;
            q.answer = w;
            if let Some((k, e)) = winners.first() {
                q.winners[0] = *k;
                q.winner_evidence_a = *e;
            }
            if let Some((k, e)) = winners.get(1) {
                q.winners[1] = *k;
                q.winner_evidence_b = *e;
            }
        }
        None => {
            q.status = QuestionStatus::Unresolved;
            q.answer = ANSWER_CANT_TELL;
        }
    }

    emit!(QuestionResolved {
        question: question_key,
        status: q.status,
        answer: q.answer,
        refunded: refund,
    });
    Ok(())
}
