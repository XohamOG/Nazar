/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/nazar.json`.
 */
export type Nazar = {
  "address": "CQSHq7MXmWPkPRD8ACFh7vkvX4aqm4bKVm6KpSk9Tmm6",
  "metadata": {
    "name": "nazar",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Nazar: verified answers about the physical world for AI agents"
  },
  "instructions": [
    {
      "name": "attestEvidence",
      "discriminator": [
        122,
        211,
        209,
        50,
        248,
        188,
        73,
        213
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "question",
          "writable": true
        },
        {
          "name": "commitment",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  109,
                  109,
                  105,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "question"
              },
              {
                "kind": "account",
                "path": "commitment.verifier",
                "account": "commitment"
              }
            ]
          }
        },
        {
          "name": "attestor",
          "signer": true,
          "relations": [
            "config"
          ]
        }
      ],
      "args": [
        {
          "name": "passed",
          "type": "bool"
        }
      ]
    },
    {
      "name": "cancelQuestion",
      "discriminator": [
        57,
        69,
        230,
        44,
        178,
        6,
        162,
        177
      ],
      "accounts": [
        {
          "name": "question",
          "writable": true
        },
        {
          "name": "escrow",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  115,
                  99,
                  114,
                  111,
                  119
                ]
              },
              {
                "kind": "account",
                "path": "question"
              }
            ]
          }
        },
        {
          "name": "requesterToken",
          "writable": true
        },
        {
          "name": "requester",
          "signer": true,
          "relations": [
            "question"
          ]
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "commitAnswer",
      "discriminator": [
        119,
        52,
        56,
        79,
        116,
        29,
        97,
        31
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "question",
          "writable": true
        },
        {
          "name": "verifier",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  101,
                  114,
                  105,
                  102,
                  105,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "authority"
              }
            ]
          }
        },
        {
          "name": "commitment",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  109,
                  109,
                  105,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "question"
              },
              {
                "kind": "account",
                "path": "authority"
              }
            ]
          }
        },
        {
          "name": "authority",
          "writable": true,
          "signer": true,
          "relations": [
            "verifier"
          ]
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "commitment",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "initializeConfig",
      "discriminator": [
        208,
        127,
        21,
        1,
        194,
        190,
        196,
        70
      ],
      "accounts": [
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "treasury"
        },
        {
          "name": "admin",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "params",
          "type": {
            "defined": {
              "name": "configParams"
            }
          }
        }
      ]
    },
    {
      "name": "postQuestion",
      "discriminator": [
        195,
        64,
        202,
        177,
        235,
        15,
        22,
        206
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "question",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  113,
                  117,
                  101,
                  115,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "requester"
              },
              {
                "kind": "arg",
                "path": "params.id"
              }
            ]
          }
        },
        {
          "name": "escrow",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  115,
                  99,
                  114,
                  111,
                  119
                ]
              },
              {
                "kind": "account",
                "path": "question"
              }
            ]
          }
        },
        {
          "name": "requesterToken",
          "writable": true
        },
        {
          "name": "treasury",
          "writable": true
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "requester",
          "writable": true,
          "signer": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "params",
          "type": {
            "defined": {
              "name": "postQuestionParams"
            }
          }
        }
      ]
    },
    {
      "name": "readFact",
      "discriminator": [
        36,
        91,
        34,
        230,
        169,
        134,
        103,
        194
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "fact",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  102,
                  97,
                  99,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "fact.fact_key",
                "account": "fact"
              }
            ]
          }
        },
        {
          "name": "readerToken",
          "writable": true
        },
        {
          "name": "verifierAToken",
          "writable": true
        },
        {
          "name": "verifierBToken",
          "writable": true
        },
        {
          "name": "treasury",
          "writable": true
        },
        {
          "name": "reader",
          "signer": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "recordFact",
      "discriminator": [
        7,
        215,
        193,
        234,
        10,
        0,
        192,
        124
      ],
      "accounts": [
        {
          "name": "question",
          "writable": true
        },
        {
          "name": "fact",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  102,
                  97,
                  99,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "question.fact_key",
                "account": "question"
              }
            ]
          }
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "registerVerifier",
      "discriminator": [
        67,
        234,
        172,
        169,
        184,
        188,
        145,
        156
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "verifier",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  101,
                  114,
                  105,
                  102,
                  105,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "authority"
              }
            ]
          }
        },
        {
          "name": "sgtClaim",
          "docs": [
            "One claim per device-token mint: moving the token to another wallet",
            "does not allow a second registration."
          ],
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  103,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "deviceMint"
              }
            ]
          }
        },
        {
          "name": "deviceMint",
          "docs": [
            "TokenGroupMember extension in `verify_device_token`."
          ]
        },
        {
          "name": "deviceTokenAccount",
          "docs": [
            "owned by `authority` holding exactly 1 `device_mint` token."
          ]
        },
        {
          "name": "stakeVault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  116,
                  97,
                  107,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "authority"
              }
            ]
          }
        },
        {
          "name": "authorityToken",
          "writable": true
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "authority",
          "writable": true,
          "signer": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "resolveQuestion",
      "discriminator": [
        52,
        32,
        224,
        179,
        180,
        8,
        0,
        246
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "question",
          "writable": true
        },
        {
          "name": "escrow",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  115,
                  99,
                  114,
                  111,
                  119
                ]
              },
              {
                "kind": "account",
                "path": "question"
              }
            ]
          }
        },
        {
          "name": "requesterToken",
          "writable": true
        },
        {
          "name": "treasury",
          "writable": true
        },
        {
          "name": "cranker",
          "signer": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "revealAnswer",
      "discriminator": [
        238,
        203,
        43,
        175,
        46,
        127,
        5,
        50
      ],
      "accounts": [
        {
          "name": "question",
          "writable": true
        },
        {
          "name": "commitment",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  109,
                  109,
                  105,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "question"
              },
              {
                "kind": "account",
                "path": "authority"
              }
            ]
          }
        },
        {
          "name": "authority",
          "signer": true
        }
      ],
      "args": [
        {
          "name": "answer",
          "type": "u8"
        },
        {
          "name": "evidenceHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "salt",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "updateConfig",
      "discriminator": [
        29,
        158,
        252,
        191,
        10,
        83,
        219,
        99
      ],
      "accounts": [
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "treasury"
        },
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        }
      ],
      "args": [
        {
          "name": "params",
          "type": {
            "defined": {
              "name": "configParams"
            }
          }
        }
      ]
    },
    {
      "name": "withdrawStake",
      "discriminator": [
        153,
        8,
        22,
        138,
        105,
        176,
        87,
        66
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "verifier",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  101,
                  114,
                  105,
                  102,
                  105,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "authority"
              }
            ]
          }
        },
        {
          "name": "stakeVault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  116,
                  97,
                  107,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "authority"
              }
            ]
          }
        },
        {
          "name": "authorityToken",
          "writable": true
        },
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "verifier"
          ]
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "commitment",
      "discriminator": [
        61,
        112,
        129,
        128,
        24,
        147,
        77,
        87
      ]
    },
    {
      "name": "config",
      "discriminator": [
        155,
        12,
        170,
        224,
        30,
        250,
        204,
        130
      ]
    },
    {
      "name": "fact",
      "discriminator": [
        143,
        81,
        227,
        159,
        73,
        5,
        27,
        26
      ]
    },
    {
      "name": "question",
      "discriminator": [
        111,
        22,
        150,
        220,
        181,
        122,
        118,
        127
      ]
    },
    {
      "name": "sgtClaim",
      "discriminator": [
        183,
        0,
        102,
        153,
        41,
        89,
        222,
        230
      ]
    },
    {
      "name": "verifier",
      "discriminator": [
        195,
        177,
        185,
        71,
        72,
        61,
        77,
        112
      ]
    }
  ],
  "events": [
    {
      "name": "answerCommitted",
      "discriminator": [
        69,
        235,
        42,
        8,
        75,
        102,
        55,
        136
      ]
    },
    {
      "name": "answerRevealed",
      "discriminator": [
        108,
        185,
        191,
        223,
        25,
        20,
        238,
        193
      ]
    },
    {
      "name": "configUpdated",
      "discriminator": [
        40,
        241,
        230,
        122,
        11,
        19,
        198,
        194
      ]
    },
    {
      "name": "evidenceAttested",
      "discriminator": [
        251,
        28,
        22,
        115,
        125,
        154,
        228,
        23
      ]
    },
    {
      "name": "factRead",
      "discriminator": [
        247,
        244,
        179,
        249,
        213,
        223,
        248,
        250
      ]
    },
    {
      "name": "factWritten",
      "discriminator": [
        50,
        201,
        232,
        74,
        86,
        210,
        116,
        224
      ]
    },
    {
      "name": "questionCancelled",
      "discriminator": [
        17,
        60,
        255,
        149,
        225,
        125,
        212,
        78
      ]
    },
    {
      "name": "questionPosted",
      "discriminator": [
        132,
        76,
        23,
        143,
        186,
        180,
        235,
        229
      ]
    },
    {
      "name": "questionResolved",
      "discriminator": [
        74,
        141,
        0,
        82,
        29,
        11,
        142,
        187
      ]
    },
    {
      "name": "stakeWithdrawn",
      "discriminator": [
        33,
        120,
        159,
        58,
        140,
        255,
        174,
        79
      ]
    },
    {
      "name": "verifierPaid",
      "discriminator": [
        2,
        148,
        150,
        221,
        40,
        202,
        191,
        1
      ]
    },
    {
      "name": "verifierRegistered",
      "discriminator": [
        203,
        97,
        26,
        57,
        161,
        104,
        177,
        144
      ]
    },
    {
      "name": "verifierSlashed",
      "discriminator": [
        41,
        11,
        233,
        16,
        87,
        34,
        95,
        136
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "unauthorized",
      "msg": "Signer is not allowed to do this"
    },
    {
      "code": 6001,
      "name": "invalidConfig",
      "msg": "Invalid config parameters"
    },
    {
      "code": 6002,
      "name": "invalidQuestion",
      "msg": "Invalid question parameters"
    },
    {
      "code": 6003,
      "name": "questionNotOpen",
      "msg": "Question is not open"
    },
    {
      "code": 6004,
      "name": "commitPhaseClosed",
      "msg": "Commit phase is closed"
    },
    {
      "code": 6005,
      "name": "revealPhaseNotOpen",
      "msg": "Reveal phase has not started"
    },
    {
      "code": 6006,
      "name": "revealPhaseClosed",
      "msg": "Reveal phase is closed"
    },
    {
      "code": 6007,
      "name": "tooManyCommits",
      "msg": "Question already has the maximum number of commitments"
    },
    {
      "code": 6008,
      "name": "notEnoughCommits",
      "msg": "Not enough commitments to reveal"
    },
    {
      "code": 6009,
      "name": "commitmentMismatch",
      "msg": "Revealed values do not match the commitment"
    },
    {
      "code": 6010,
      "name": "invalidAnswer",
      "msg": "Answer must be 0 (NO), 1 (YES) or 2 (CAN'T TELL)"
    },
    {
      "code": 6011,
      "name": "alreadyRevealed",
      "msg": "Commitment already revealed"
    },
    {
      "code": 6012,
      "name": "alreadyAttested",
      "msg": "Evidence already attested"
    },
    {
      "code": 6013,
      "name": "notRevealed",
      "msg": "Commitment not revealed yet"
    },
    {
      "code": 6014,
      "name": "notResolvable",
      "msg": "Question cannot be resolved yet"
    },
    {
      "code": 6015,
      "name": "invalidRemainingAccounts",
      "msg": "Remaining accounts do not match the question's commitments"
    },
    {
      "code": 6016,
      "name": "deviceTokenInvalid",
      "msg": "Device token is not a valid member of the configured group"
    },
    {
      "code": 6017,
      "name": "requesterCannotVerify",
      "msg": "Requester cannot verify their own question"
    },
    {
      "code": 6018,
      "name": "insufficientStake",
      "msg": "Verifier stake is below the minimum"
    },
    {
      "code": 6019,
      "name": "factExpired",
      "msg": "Fact has expired"
    },
    {
      "code": 6020,
      "name": "factNotRecordable",
      "msg": "Fact already recorded or question not resolved with a YES/NO answer"
    },
    {
      "code": 6021,
      "name": "activeCommitments",
      "msg": "Verifier has active commitments"
    },
    {
      "code": 6022,
      "name": "cannotCancel",
      "msg": "Question can only be cancelled before any commitment"
    },
    {
      "code": 6023,
      "name": "mathOverflow",
      "msg": "Arithmetic overflow"
    }
  ],
  "types": [
    {
      "name": "answerCommitted",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "question",
            "type": "pubkey"
          },
          {
            "name": "verifier",
            "type": "pubkey"
          },
          {
            "name": "commits",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "answerRevealed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "question",
            "type": "pubkey"
          },
          {
            "name": "verifier",
            "type": "pubkey"
          },
          {
            "name": "answer",
            "type": "u8"
          },
          {
            "name": "evidenceHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    },
    {
      "name": "attestation",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "pending"
          },
          {
            "name": "passed"
          },
          {
            "name": "failed"
          }
        ]
      }
    },
    {
      "name": "commitment",
      "docs": [
        "PDA [\"commit\", question, verifier_authority]."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "question",
            "type": "pubkey"
          },
          {
            "name": "verifier",
            "docs": [
              "Verifier authority (wallet), not the Verifier PDA."
            ],
            "type": "pubkey"
          },
          {
            "name": "commitment",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "committedAt",
            "type": "i64"
          },
          {
            "name": "revealed",
            "type": "bool"
          },
          {
            "name": "answer",
            "type": "u8"
          },
          {
            "name": "evidenceHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "attestation",
            "type": {
              "defined": {
                "name": "attestation"
              }
            }
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "config",
      "docs": [
        "Global settings. PDA [\"config\"]."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "admin",
            "type": "pubkey"
          },
          {
            "name": "attestor",
            "docs": [
              "Only key allowed to mark evidence Passed/Failed."
            ],
            "type": "pubkey"
          },
          {
            "name": "usdcMint",
            "docs": [
              "Payment mint (devnet: tUSDC test mint)."
            ],
            "type": "pubkey"
          },
          {
            "name": "treasury",
            "docs": [
              "Token account receiving fees, slashes and the protocol share of fact reads."
            ],
            "type": "pubkey"
          },
          {
            "name": "sgtGroup",
            "docs": [
              "Token-2022 group that verifier device tokens must belong to.",
              "Mainnet: Seeker Genesis Token group. Devnet: our mock group."
            ],
            "type": "pubkey"
          },
          {
            "name": "requireSgt",
            "type": "bool"
          },
          {
            "name": "minStake",
            "type": "u64"
          },
          {
            "name": "slashBps",
            "type": "u16"
          },
          {
            "name": "feeBps",
            "type": "u16"
          },
          {
            "name": "royaltyBps",
            "type": "u16"
          },
          {
            "name": "maxVerifiers",
            "type": "u8"
          },
          {
            "name": "quorum",
            "type": "u8"
          },
          {
            "name": "attestGraceSecs",
            "docs": [
              "After the reveal deadline, the attestor gets this long before anyone may force-resolve."
            ],
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "configParams",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "attestor",
            "type": "pubkey"
          },
          {
            "name": "sgtGroup",
            "type": "pubkey"
          },
          {
            "name": "requireSgt",
            "type": "bool"
          },
          {
            "name": "minStake",
            "type": "u64"
          },
          {
            "name": "slashBps",
            "type": "u16"
          },
          {
            "name": "feeBps",
            "type": "u16"
          },
          {
            "name": "royaltyBps",
            "type": "u16"
          },
          {
            "name": "maxVerifiers",
            "type": "u8"
          },
          {
            "name": "quorum",
            "type": "u8"
          },
          {
            "name": "attestGraceSecs",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "configUpdated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "admin",
            "type": "pubkey"
          },
          {
            "name": "attestor",
            "type": "pubkey"
          },
          {
            "name": "sgtGroup",
            "type": "pubkey"
          },
          {
            "name": "requireSgt",
            "type": "bool"
          }
        ]
      }
    },
    {
      "name": "evidenceAttested",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "question",
            "type": "pubkey"
          },
          {
            "name": "verifier",
            "type": "pubkey"
          },
          {
            "name": "passed",
            "type": "bool"
          }
        ]
      }
    },
    {
      "name": "fact",
      "docs": [
        "Verified, expiring answer. PDA [\"fact\", fact_key]."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "factKey",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "template",
            "type": "u8"
          },
          {
            "name": "answer",
            "type": "u8"
          },
          {
            "name": "sourceQuestion",
            "type": "pubkey"
          },
          {
            "name": "verifiers",
            "type": {
              "array": [
                "pubkey",
                2
              ]
            }
          },
          {
            "name": "evidenceHashA",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "evidenceHashB",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "verifiedAt",
            "type": "i64"
          },
          {
            "name": "expiresAt",
            "type": "i64"
          },
          {
            "name": "readPrice",
            "type": "u64"
          },
          {
            "name": "reads",
            "type": "u32"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "factRead",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "fact",
            "type": "pubkey"
          },
          {
            "name": "reader",
            "type": "pubkey"
          },
          {
            "name": "price",
            "type": "u64"
          },
          {
            "name": "royaltyEach",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "factWritten",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "fact",
            "type": "pubkey"
          },
          {
            "name": "factKey",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "answer",
            "type": "u8"
          },
          {
            "name": "expiresAt",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "postQuestionParams",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "id",
            "type": "u64"
          },
          {
            "name": "template",
            "type": "u8"
          },
          {
            "name": "contentHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "factKey",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "latE6",
            "type": "i32"
          },
          {
            "name": "lonE6",
            "type": "i32"
          },
          {
            "name": "radiusM",
            "type": "u32"
          },
          {
            "name": "bountyPerVerifier",
            "type": "u64"
          },
          {
            "name": "readPrice",
            "type": "u64"
          },
          {
            "name": "factTtlSecs",
            "type": "i64"
          },
          {
            "name": "commitSecs",
            "type": "i64"
          },
          {
            "name": "revealSecs",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "question",
      "docs": [
        "PDA [\"question\", requester, id_le_bytes]. Escrow: token account PDA [\"escrow\", question]."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "requester",
            "type": "pubkey"
          },
          {
            "name": "id",
            "type": "u64"
          },
          {
            "name": "template",
            "type": "u8"
          },
          {
            "name": "contentHash",
            "docs": [
              "sha256 of the canonical question JSON stored off-chain."
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "factKey",
            "docs": [
              "sha256(template ‖ canonical subject id), keys the resulting Fact."
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "latE6",
            "type": "i32"
          },
          {
            "name": "lonE6",
            "type": "i32"
          },
          {
            "name": "radiusM",
            "type": "u32"
          },
          {
            "name": "bountyPerVerifier",
            "type": "u64"
          },
          {
            "name": "readPrice",
            "type": "u64"
          },
          {
            "name": "factTtlSecs",
            "type": "i64"
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "commitDeadline",
            "type": "i64"
          },
          {
            "name": "revealDeadline",
            "type": "i64"
          },
          {
            "name": "maxVerifiers",
            "docs": [
              "Snapshotted from Config at post time."
            ],
            "type": "u8"
          },
          {
            "name": "quorum",
            "type": "u8"
          },
          {
            "name": "commits",
            "type": "u8"
          },
          {
            "name": "reveals",
            "type": "u8"
          },
          {
            "name": "attested",
            "type": "u8"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "questionStatus"
              }
            }
          },
          {
            "name": "answer",
            "type": "u8"
          },
          {
            "name": "winners",
            "type": {
              "array": [
                "pubkey",
                2
              ]
            }
          },
          {
            "name": "winnerEvidenceA",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "winnerEvidenceB",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "factRecorded",
            "type": "bool"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "escrowBump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "questionCancelled",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "question",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "questionPosted",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "question",
            "type": "pubkey"
          },
          {
            "name": "requester",
            "type": "pubkey"
          },
          {
            "name": "template",
            "type": "u8"
          },
          {
            "name": "factKey",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "bountyPerVerifier",
            "type": "u64"
          },
          {
            "name": "commitDeadline",
            "type": "i64"
          },
          {
            "name": "revealDeadline",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "questionResolved",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "question",
            "type": "pubkey"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "questionStatus"
              }
            }
          },
          {
            "name": "answer",
            "type": "u8"
          },
          {
            "name": "refunded",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "questionStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "open"
          },
          {
            "name": "revealing"
          },
          {
            "name": "resolved"
          },
          {
            "name": "unresolved"
          },
          {
            "name": "cancelled"
          }
        ]
      }
    },
    {
      "name": "sgtClaim",
      "docs": [
        "One per device-token mint, so one device = one verifier. PDA [\"sgt\", device_mint]."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "verifier",
            "type": "pubkey"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "stakeWithdrawn",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "verifier",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "verifier",
      "docs": [
        "PDA [\"verifier\", authority]. Stake lives in token account PDA [\"stake\", authority]."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "authority",
            "type": "pubkey"
          },
          {
            "name": "deviceMint",
            "type": "pubkey"
          },
          {
            "name": "stake",
            "type": "u64"
          },
          {
            "name": "reputation",
            "type": "i32"
          },
          {
            "name": "jobsDone",
            "type": "u32"
          },
          {
            "name": "jobsFailed",
            "type": "u32"
          },
          {
            "name": "activeCommits",
            "type": "u16"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "vaultBump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "verifierPaid",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "question",
            "type": "pubkey"
          },
          {
            "name": "verifier",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "verifierRegistered",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "verifier",
            "type": "pubkey"
          },
          {
            "name": "deviceMint",
            "type": "pubkey"
          },
          {
            "name": "stake",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "verifierSlashed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "question",
            "type": "pubkey"
          },
          {
            "name": "verifier",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    }
  ]
};
