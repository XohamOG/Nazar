use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

use crate::constants::*;
use crate::errors::NazarError;
use crate::events::{QuestionCancelled, QuestionPosted};
use crate::state::{Config, Question, QuestionStatus};

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct PostQuestionParams {
    pub id: u64,
    pub template: u8,
    pub content_hash: [u8; 32],
    pub fact_key: [u8; 32],
    pub lat_e6: i32,
    pub lon_e6: i32,
    pub radius_m: u32,
    pub bounty_per_verifier: u64,
    pub read_price: u64,
    pub fact_ttl_secs: i64,
    pub commit_secs: i64,
    pub reveal_secs: i64,
}

#[derive(Accounts)]
#[instruction(params: PostQuestionParams)]
pub struct PostQuestion<'info> {
    #[account(seeds = [SEED_CONFIG], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        init,
        payer = requester,
        space = 8 + Question::INIT_SPACE,
        seeds = [SEED_QUESTION, requester.key().as_ref(), &params.id.to_le_bytes()],
        bump
    )]
    pub question: Account<'info, Question>,
    #[account(
        init,
        payer = requester,
        seeds = [SEED_ESCROW, question.key().as_ref()],
        bump,
        token::mint = usdc_mint,
        token::authority = question
    )]
    pub escrow: Account<'info, TokenAccount>,
    #[account(mut, token::mint = usdc_mint, token::authority = requester)]
    pub requester_token: Account<'info, TokenAccount>,
    #[account(mut, address = config.treasury)]
    pub treasury: Account<'info, TokenAccount>,
    #[account(address = config.usdc_mint)]
    pub usdc_mint: Account<'info, Mint>,
    #[account(mut)]
    pub requester: Signer<'info>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn post_question(ctx: Context<PostQuestion>, params: PostQuestionParams) -> Result<()> {
    require!(
        (TEMPLATE_LISTING_BUILDING_MATCHES..=TEMPLATE_ITEM_IN_STOCK).contains(&params.template),
        NazarError::InvalidQuestion
    );
    require!(params.radius_m > 0, NazarError::InvalidQuestion);
    require!(params.bounty_per_verifier > 0, NazarError::InvalidQuestion);
    require!(
        params.commit_secs > 0 && params.reveal_secs > 0 && params.fact_ttl_secs > 0,
        NazarError::InvalidQuestion
    );
    require!(
        params.lat_e6.abs() <= 90_000_000 && params.lon_e6.abs() <= 180_000_000,
        NazarError::InvalidQuestion
    );

    let config = &ctx.accounts.config;
    let now = Clock::get()?.unix_timestamp;
    let escrow_amount = params
        .bounty_per_verifier
        .checked_mul(config.max_verifiers as u64)
        .ok_or(NazarError::MathOverflow)?;
    let fee = escrow_amount
        .checked_mul(config.fee_bps as u64)
        .ok_or(NazarError::MathOverflow)?
        / BPS;

    token::transfer(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.requester_token.to_account_info(),
                to: ctx.accounts.escrow.to_account_info(),
                authority: ctx.accounts.requester.to_account_info(),
            },
        ),
        escrow_amount,
    )?;
    if fee > 0 {
        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.requester_token.to_account_info(),
                    to: ctx.accounts.treasury.to_account_info(),
                    authority: ctx.accounts.requester.to_account_info(),
                },
            ),
            fee,
        )?;
    }

    let commit_deadline = now.checked_add(params.commit_secs).ok_or(NazarError::MathOverflow)?;
    let reveal_deadline = commit_deadline
        .checked_add(params.reveal_secs)
        .ok_or(NazarError::MathOverflow)?;

    let q = &mut ctx.accounts.question;
    q.requester = ctx.accounts.requester.key();
    q.id = params.id;
    q.template = params.template;
    q.content_hash = params.content_hash;
    q.fact_key = params.fact_key;
    q.lat_e6 = params.lat_e6;
    q.lon_e6 = params.lon_e6;
    q.radius_m = params.radius_m;
    q.bounty_per_verifier = params.bounty_per_verifier;
    q.read_price = params.read_price;
    q.fact_ttl_secs = params.fact_ttl_secs;
    q.created_at = now;
    q.commit_deadline = commit_deadline;
    q.reveal_deadline = reveal_deadline;
    q.max_verifiers = config.max_verifiers;
    q.quorum = config.quorum;
    q.commits = 0;
    q.reveals = 0;
    q.attested = 0;
    q.status = QuestionStatus::Open;
    q.answer = ANSWER_CANT_TELL;
    q.winners = [Pubkey::default(); 2];
    q.winner_evidence_a = [0; 32];
    q.winner_evidence_b = [0; 32];
    q.fact_recorded = false;
    q.bump = ctx.bumps.question;
    q.escrow_bump = ctx.bumps.escrow;

    emit!(QuestionPosted {
        question: q.key(),
        requester: q.requester,
        template: q.template,
        fact_key: q.fact_key,
        bounty_per_verifier: q.bounty_per_verifier,
        commit_deadline,
        reveal_deadline,
    });
    Ok(())
}

#[derive(Accounts)]
pub struct CancelQuestion<'info> {
    #[account(mut, has_one = requester @ NazarError::Unauthorized)]
    pub question: Account<'info, Question>,
    #[account(mut, seeds = [SEED_ESCROW, question.key().as_ref()], bump = question.escrow_bump)]
    pub escrow: Account<'info, TokenAccount>,
    #[account(mut, token::mint = escrow.mint, token::authority = requester)]
    pub requester_token: Account<'info, TokenAccount>,
    pub requester: Signer<'info>,
    pub token_program: Program<'info, Token>,
}

pub fn cancel_question(ctx: Context<CancelQuestion>) -> Result<()> {
    let q = &ctx.accounts.question;
    require!(
        q.status == QuestionStatus::Open && q.commits == 0,
        NazarError::CannotCancel
    );
    let id_bytes = q.id.to_le_bytes();
    let seeds: &[&[u8]] = &[SEED_QUESTION, q.requester.as_ref(), &id_bytes, &[q.bump]];
    let amount = ctx.accounts.escrow.amount;
    if amount > 0 {
        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.escrow.to_account_info(),
                    to: ctx.accounts.requester_token.to_account_info(),
                    authority: ctx.accounts.question.to_account_info(),
                },
                &[seeds],
            ),
            amount,
        )?;
    }
    let q = &mut ctx.accounts.question;
    q.status = QuestionStatus::Cancelled;
    emit!(QuestionCancelled { question: q.key() });
    Ok(())
}
