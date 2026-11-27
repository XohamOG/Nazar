use anchor_lang::prelude::*;

#[error_code]
pub enum NazarError {
    #[msg("Signer is not allowed to do this")]
    Unauthorized,
    #[msg("Invalid config parameters")]
    InvalidConfig,
    #[msg("Invalid question parameters")]
    InvalidQuestion,
    #[msg("Question is not open")]
    QuestionNotOpen,
    #[msg("Commit phase is closed")]
    CommitPhaseClosed,
    #[msg("Reveal phase has not started")]
    RevealPhaseNotOpen,
    #[msg("Reveal phase is closed")]
    RevealPhaseClosed,
    #[msg("Question already has the maximum number of commitments")]
    TooManyCommits,
    #[msg("Not enough commitments to reveal")]
    NotEnoughCommits,
    #[msg("Revealed values do not match the commitment")]
    CommitmentMismatch,
    #[msg("Answer must be 0 (NO), 1 (YES) or 2 (CAN'T TELL)")]
    InvalidAnswer,
    #[msg("Commitment already revealed")]
    AlreadyRevealed,
    #[msg("Evidence already attested")]
    AlreadyAttested,
    #[msg("Commitment not revealed yet")]
    NotRevealed,
    #[msg("Question cannot be resolved yet")]
    NotResolvable,
    #[msg("Remaining accounts do not match the question's commitments")]
    InvalidRemainingAccounts,
    #[msg("Device token is not a valid member of the configured group")]
    DeviceTokenInvalid,
    #[msg("Requester cannot verify their own question")]
    RequesterCannotVerify,
    #[msg("Verifier stake is below the minimum")]
    InsufficientStake,
    #[msg("Fact has expired")]
    FactExpired,
    #[msg("Fact already recorded or question not resolved with a YES/NO answer")]
    FactNotRecordable,
    #[msg("Verifier has active commitments")]
    ActiveCommitments,
    #[msg("Question can only be cancelled before any commitment")]
    CannotCancel,
    #[msg("Arithmetic overflow")]
    MathOverflow,
}
