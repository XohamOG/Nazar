use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, TokenAccount};

use crate::constants::*;
use crate::errors::NazarError;
use crate::events::ConfigUpdated;
use crate::state::Config;

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct ConfigParams {
    pub attestor: Pubkey,
    pub sgt_group: Pubkey,
    pub require_sgt: bool,
    pub min_stake: u64,
    pub slash_bps: u16,
    pub fee_bps: u16,
    pub royalty_bps: u16,
    pub max_verifiers: u8,
    pub quorum: u8,
    pub attest_grace_secs: i64,
}

impl ConfigParams {
    fn validate(&self) -> Result<()> {
        require!(self.quorum >= 2, NazarError::InvalidConfig);
        require!(
            self.max_verifiers >= self.quorum && self.max_verifiers <= MAX_VERIFIERS_CAP,
            NazarError::InvalidConfig
        );
        require!(self.attest_grace_secs >= 0, NazarError::InvalidConfig);
        require!(
            (self.slash_bps as u64) <= BPS
                && (self.fee_bps as u64) <= BPS
                && (self.royalty_bps as u64) <= BPS,
            NazarError::InvalidConfig
        );
        Ok(())
    }

    fn apply(&self, config: &mut Config) {
        config.attestor = self.attestor;
        config.sgt_group = self.sgt_group;
        config.require_sgt = self.require_sgt;
        config.min_stake = self.min_stake;
        config.slash_bps = self.slash_bps;
        config.fee_bps = self.fee_bps;
        config.royalty_bps = self.royalty_bps;
        config.max_verifiers = self.max_verifiers;
        config.quorum = self.quorum;
        config.attest_grace_secs = self.attest_grace_secs;
    }
}

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    #[account(
        init,
        payer = admin,
        space = 8 + Config::INIT_SPACE,
        seeds = [SEED_CONFIG],
        bump
    )]
    pub config: Account<'info, Config>,
    pub usdc_mint: Account<'info, Mint>,
    #[account(token::mint = usdc_mint)]
    pub treasury: Account<'info, TokenAccount>,
    #[account(mut)]
    pub admin: Signer<'info>,
    pub system_program: Program<'info, System>,
}

pub fn initialize_config(ctx: Context<InitializeConfig>, params: ConfigParams) -> Result<()> {
    params.validate()?;
    let config = &mut ctx.accounts.config;
    config.admin = ctx.accounts.admin.key();
    config.usdc_mint = ctx.accounts.usdc_mint.key();
    config.treasury = ctx.accounts.treasury.key();
    config.bump = ctx.bumps.config;
    params.apply(config);
    emit!(ConfigUpdated {
        admin: config.admin,
        attestor: config.attestor,
        sgt_group: config.sgt_group,
        require_sgt: config.require_sgt,
    });
    Ok(())
}

#[derive(Accounts)]
pub struct UpdateConfig<'info> {
    #[account(mut, seeds = [SEED_CONFIG], bump = config.bump, has_one = admin @ NazarError::Unauthorized)]
    pub config: Account<'info, Config>,
    #[account(token::mint = config.usdc_mint)]
    pub treasury: Account<'info, TokenAccount>,
    pub admin: Signer<'info>,
}

pub fn update_config(ctx: Context<UpdateConfig>, params: ConfigParams) -> Result<()> {
    params.validate()?;
    let config = &mut ctx.accounts.config;
    config.treasury = ctx.accounts.treasury.key();
    params.apply(config);
    emit!(ConfigUpdated {
        admin: config.admin,
        attestor: config.attestor,
        sgt_group: config.sgt_group,
        require_sgt: config.require_sgt,
    });
    Ok(())
}
