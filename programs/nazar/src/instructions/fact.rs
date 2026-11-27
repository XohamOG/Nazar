use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::constants::*;
use crate::errors::NazarError;
use crate::events::{FactRead, FactWritten};
use crate::state::{Config, Fact, Question, QuestionStatus};

/// Permissionless: turn a Resolved question into a (new or refreshed) Fact.
#[derive(Accounts)]
pub struct RecordFact<'info> {
    #[account(mut)]
    pub question: Account<'info, Question>,
    #[account(
        init_if_needed,
        payer = payer,
        space = 8 + Fact::INIT_SPACE,
        seeds = [SEED_FACT, question.fact_key.as_ref()],
        bump
    )]
    pub fact: Account<'info, Fact>,
    #[account(mut)]
    pub payer: Signer<'info>,
    pub system_program: Program<'info, System>,
}

pub fn record_fact(ctx: Context<RecordFact>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let q = &mut ctx.accounts.question;
    require!(
        q.status == QuestionStatus::Resolved
            && !q.fact_recorded
            && q.answer != ANSWER_CANT_TELL
            && q.winners[1] != Pubkey::default(),
        NazarError::FactNotRecordable
    );

    let expires_at = now.checked_add(q.fact_ttl_secs).ok_or(NazarError::MathOverflow)?;
    let f = &mut ctx.accounts.fact;
    f.fact_key = q.fact_key;
    f.template = q.template;
    f.answer = q.answer;
    f.source_question = q.key();
    f.verifiers = q.winners;
    f.evidence_hash_a = q.winner_evidence_a;
    f.evidence_hash_b = q.winner_evidence_b;
    f.verified_at = now;
    f.expires_at = expires_at;
    f.read_price = q.read_price;
    f.reads = 0;
    f.bump = ctx.bumps.fact;
    q.fact_recorded = true;

    emit!(FactWritten {
        fact: f.key(),
        fact_key: f.fact_key,
        answer: f.answer,
        expires_at,
    });
    Ok(())
}

/// Pay `read_price` for a Fact's evidence bundle: `royalty_bps` is split equally
/// between the two verifiers, the rest goes to the treasury. The API serves the
/// evidence bundle after checking this transaction.
#[derive(Accounts)]
pub struct ReadFact<'info> {
    #[account(seeds = [SEED_CONFIG], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [SEED_FACT, fact.fact_key.as_ref()], bump = fact.bump)]
    pub fact: Account<'info, Fact>,
    #[account(mut, token::mint = config.usdc_mint, token::authority = reader)]
    pub reader_token: Account<'info, TokenAccount>,
    #[account(
        mut,
        token::mint = config.usdc_mint,
        constraint = verifier_a_token.owner == fact.verifiers[0] @ NazarError::Unauthorized
    )]
    pub verifier_a_token: Account<'info, TokenAccount>,
    #[account(
        mut,
        token::mint = config.usdc_mint,
        constraint = verifier_b_token.owner == fact.verifiers[1] @ NazarError::Unauthorized
    )]
    pub verifier_b_token: Account<'info, TokenAccount>,
    #[account(mut, address = config.treasury)]
    pub treasury: Account<'info, TokenAccount>,
    pub reader: Signer<'info>,
    pub token_program: Program<'info, Token>,
}

pub fn read_fact(ctx: Context<ReadFact>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let fact = &ctx.accounts.fact;
    require!(now <= fact.expires_at, NazarError::FactExpired);

    let price = fact.read_price;
    let royalty = price
        .checked_mul(ctx.accounts.config.royalty_bps as u64)
        .ok_or(NazarError::MathOverflow)?
        / BPS;
    let each = royalty / 2;
    let protocol = price - each * 2;

    for (to, amount) in [
        (ctx.accounts.verifier_a_token.to_account_info(), each),
        (ctx.accounts.verifier_b_token.to_account_info(), each),
        (ctx.accounts.treasury.to_account_info(), protocol),
    ] {
        if amount > 0 {
            token::transfer(
                CpiContext::new(
                    ctx.accounts.token_program.to_account_info(),
                    Transfer {
                        from: ctx.accounts.reader_token.to_account_info(),
                        to,
                        authority: ctx.accounts.reader.to_account_info(),
                    },
                ),
                amount,
            )?;
        }
    }

    let fact = &mut ctx.accounts.fact;
    fact.reads = fact.reads.saturating_add(1);
    emit!(FactRead {
        fact: fact.key(),
        reader: ctx.accounts.reader.key(),
        price,
        royalty_each: each,
    });
    Ok(())
}
