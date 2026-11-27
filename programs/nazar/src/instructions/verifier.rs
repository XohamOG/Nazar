use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};
use spl_token_2022::extension::{BaseStateWithExtensions, StateWithExtensions};
use spl_token_group_interface::state::TokenGroupMember;

use crate::constants::*;
use crate::errors::NazarError;
use crate::events::{StakeWithdrawn, VerifierRegistered};
use crate::state::{Config, SgtClaim, Verifier};

#[derive(Accounts)]
pub struct RegisterVerifier<'info> {
    #[account(seeds = [SEED_CONFIG], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        init,
        payer = authority,
        space = 8 + Verifier::INIT_SPACE,
        seeds = [SEED_VERIFIER, authority.key().as_ref()],
        bump
    )]
    pub verifier: Account<'info, Verifier>,
    /// One claim per device-token mint: moving the token to another wallet
    /// does not allow a second registration.
    #[account(
        init,
        payer = authority,
        space = 8 + SgtClaim::INIT_SPACE,
        seeds = [SEED_SGT, device_mint.key().as_ref()],
        bump
    )]
    pub sgt_claim: Account<'info, SgtClaim>,
    /// CHECK: when `config.require_sgt`, parsed as a Token-2022 mint with a
    /// TokenGroupMember extension in `verify_device_token`.
    pub device_mint: UncheckedAccount<'info>,
    /// CHECK: when `config.require_sgt`, parsed as a Token-2022 token account
    /// owned by `authority` holding exactly 1 `device_mint` token.
    pub device_token_account: UncheckedAccount<'info>,
    #[account(
        init,
        payer = authority,
        seeds = [SEED_STAKE, authority.key().as_ref()],
        bump,
        token::mint = usdc_mint,
        token::authority = verifier
    )]
    pub stake_vault: Account<'info, TokenAccount>,
    #[account(mut, token::mint = usdc_mint, token::authority = authority)]
    pub authority_token: Account<'info, TokenAccount>,
    #[account(address = config.usdc_mint)]
    pub usdc_mint: Account<'info, Mint>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

/// Checks that `token_ai` is a Token-2022 account owned by `owner` holding exactly
/// one token of `mint_ai`, and that the mint is a member of `group`
/// (Seeker Genesis Token on mainnet, our mock group on devnet).
pub fn verify_device_token(
    mint_ai: &AccountInfo,
    token_ai: &AccountInfo,
    owner: &Pubkey,
    group: &Pubkey,
) -> Result<()> {
    require_keys_eq!(*mint_ai.owner, spl_token_2022::ID, NazarError::DeviceTokenInvalid);
    require_keys_eq!(*token_ai.owner, spl_token_2022::ID, NazarError::DeviceTokenInvalid);

    let mint_data = mint_ai.try_borrow_data()?;
    let mint = StateWithExtensions::<spl_token_2022::state::Mint>::unpack(&mint_data)
        .map_err(|_| error!(NazarError::DeviceTokenInvalid))?;
    let member = mint
        .get_extension::<TokenGroupMember>()
        .map_err(|_| error!(NazarError::DeviceTokenInvalid))?;
    require_keys_eq!(member.group, *group, NazarError::DeviceTokenInvalid);
    require_keys_eq!(member.mint, mint_ai.key(), NazarError::DeviceTokenInvalid);

    let token_data = token_ai.try_borrow_data()?;
    let account = StateWithExtensions::<spl_token_2022::state::Account>::unpack(&token_data)
        .map_err(|_| error!(NazarError::DeviceTokenInvalid))?;
    require_keys_eq!(account.base.mint, mint_ai.key(), NazarError::DeviceTokenInvalid);
    require_keys_eq!(account.base.owner, *owner, NazarError::DeviceTokenInvalid);
    require!(account.base.amount == 1, NazarError::DeviceTokenInvalid);
    Ok(())
}

pub fn register_verifier(ctx: Context<RegisterVerifier>) -> Result<()> {
    let config = &ctx.accounts.config;
    let authority = ctx.accounts.authority.key();

    if config.require_sgt {
        verify_device_token(
            &ctx.accounts.device_mint.to_account_info(),
            &ctx.accounts.device_token_account.to_account_info(),
            &authority,
            &config.sgt_group,
        )?;
    }

    if config.min_stake > 0 {
        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.authority_token.to_account_info(),
                    to: ctx.accounts.stake_vault.to_account_info(),
                    authority: ctx.accounts.authority.to_account_info(),
                },
            ),
            config.min_stake,
        )?;
    }

    let device_mint = ctx.accounts.device_mint.key();
    let verifier = &mut ctx.accounts.verifier;
    verifier.authority = authority;
    verifier.device_mint = device_mint;
    verifier.stake = config.min_stake;
    verifier.reputation = 0;
    verifier.jobs_done = 0;
    verifier.jobs_failed = 0;
    verifier.active_commits = 0;
    verifier.bump = ctx.bumps.verifier;
    verifier.vault_bump = ctx.bumps.stake_vault;

    let claim = &mut ctx.accounts.sgt_claim;
    claim.verifier = authority;
    claim.bump = ctx.bumps.sgt_claim;

    emit!(VerifierRegistered {
        verifier: authority,
        device_mint,
        stake: config.min_stake,
    });
    Ok(())
}

#[derive(Accounts)]
pub struct WithdrawStake<'info> {
    #[account(seeds = [SEED_CONFIG], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        mut,
        seeds = [SEED_VERIFIER, authority.key().as_ref()],
        bump = verifier.bump,
        has_one = authority @ NazarError::Unauthorized
    )]
    pub verifier: Account<'info, Verifier>,
    #[account(mut, seeds = [SEED_STAKE, authority.key().as_ref()], bump = verifier.vault_bump)]
    pub stake_vault: Account<'info, TokenAccount>,
    #[account(mut, token::mint = config.usdc_mint, token::authority = authority)]
    pub authority_token: Account<'info, TokenAccount>,
    pub authority: Signer<'info>,
    pub token_program: Program<'info, Token>,
}

pub fn withdraw_stake(ctx: Context<WithdrawStake>, amount: u64) -> Result<()> {
    let verifier = &ctx.accounts.verifier;
    require!(verifier.active_commits == 0, NazarError::ActiveCommitments);
    require!(amount <= verifier.stake, NazarError::InsufficientStake);

    let authority = ctx.accounts.authority.key();
    let seeds: &[&[u8]] = &[SEED_VERIFIER, authority.as_ref(), &[verifier.bump]];
    token::transfer(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.stake_vault.to_account_info(),
                to: ctx.accounts.authority_token.to_account_info(),
                authority: ctx.accounts.verifier.to_account_info(),
            },
            &[seeds],
        ),
        amount,
    )?;

    let verifier = &mut ctx.accounts.verifier;
    verifier.stake = verifier.stake.checked_sub(amount).ok_or(NazarError::MathOverflow)?;
    emit!(StakeWithdrawn { verifier: authority, amount });
    Ok(())
}
