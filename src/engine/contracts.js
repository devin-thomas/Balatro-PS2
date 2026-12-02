// Shared JSDoc domain contracts and union exhaustiveness helpers for Balatro-PS2.

export {};

/**
 * Exhaustiveness assertion for closed union branches (JS007).
 * @param {never} value
 * @returns {never}
 */
export function assertNever(value) {
    throw new Error("Unexpected union variant: " + String(value));
}

/** @typedef {"Spades" | "Hearts" | "Clubs" | "Diamonds"} Suit */
/** @typedef {"S" | "H" | "C" | "D"} SuitCode */
/** @typedef {"m_bonus" | "m_mult" | "m_wild" | "m_glass" | "m_steel" | "m_stone" | "m_gold" | "m_lucky"} Enhancement */
/** @typedef {"foil" | "holo" | "polychrome"} CardEdition */
/** @typedef {"foil" | "holo" | "polychrome" | "negative"} JokerEdition */
/** @typedef {"Gold" | "Red" | "Blue" | "Purple"} Seal */
/** @typedef {"rank" | "suit"} HandSortMode */
/** @typedef {"Flush Five" | "Flush House" | "Five of a Kind" | "Straight Flush" | "Four of a Kind" | "Full House" | "Flush" | "Straight" | "Three of a Kind" | "Two Pair" | "Pair" | "High Card"} HandType */
/** @typedef {"Tarot" | "Planet" | "Spectral"} ConsumableSet */
/** @typedef {"Small" | "Big" | "Boss"} BlindStage */
/** @typedef {"BLIND_SELECT" | "PLAYING" | "ROUND_EVAL" | "SHOP" | "PACK_OPEN" | "GAME_OVER" | "WON"} RunStateName */
/** @typedef {"Arcana" | "Celestial" | "Spectral" | "Buffoon" | "Standard"} BoosterKind */

/**
 * @typedef {object} RankInfo
 * @property {number} id
 * @property {string} value
 * @property {string} label
 * @property {number} nominal
 * @property {number} faceNominal
 * @property {number} col
 * @property {boolean} isFace
 * @property {string} key
 */

/**
 * @typedef {object} CardFront
 * @property {Suit} suit
 * @property {number} rank
 */

/**
 * @typedef {object} MakeCardOpts
 * @property {Suit | null} [origSuit]
 * @property {Enhancement | null} [enhancement]
 * @property {CardEdition | null} [edition]
 * @property {Seal | null} [seal]
 * @property {number} [permaBonus]
 */

/**
 * @typedef {object} Card
 * @property {number} uid
 * @property {number} sortId
 * @property {number} rank
 * @property {string} value
 * @property {string} label
 * @property {number} nominal
 * @property {number} faceNominal
 * @property {number} col
 * @property {boolean} isFace
 * @property {Suit} suit
 * @property {Suit | null} origSuit
 * @property {number} row
 * @property {Enhancement | null} enhancement
 * @property {CardEdition | null} edition
 * @property {Seal | null} seal
 * @property {number} permaBonus
 * @property {boolean} debuff
 * @property {boolean} faceDown
 * @property {boolean} forcedSelection
 * @property {boolean} playedThisAnte
 * @property {boolean} selected
 * @property {number} animY
 * @property {number} popScale
 * @property {boolean} [permaDebuff]
 */

/**
 * @typedef {object} HandRow
 * @property {HandType} id
 * @property {number} level
 * @property {number} chips
 * @property {number} mult
 * @property {number} lChips
 * @property {number} lMult
 * @property {number} played
 * @property {number} playedThisRound
 * @property {boolean} visible
 */

/** @typedef {Record<string, HandRow>} HandsTable */

/**
 * @typedef {object} EvalMods
 * @property {boolean} [fourFingers]
 * @property {boolean} [shortcut]
 * @property {boolean} [smeared]
 */

/**
 * @typedef {object} PokerHandEval
 * @property {HandType | null} top
 * @property {Record<string, number[][]>} results
 */

/**
 * @typedef {object} PokerHandInfo
 * @property {HandType} handType
 * @property {number[]} scoring
 * @property {PokerHandEval} pokerHands
 */

/**
 * @typedef {object} StakeModifiers
 * @property {number} level
 * @property {boolean} noSmallBlindReward
 * @property {number} scaling
 * @property {boolean} eternalsInShop
 * @property {number} discardsPenalty
 * @property {boolean} perishablesInShop
 * @property {boolean} rentalsInShop
 */

/**
 * @typedef {object} EnhancementDef
 * @property {Enhancement} id
 * @property {string} name
 * @property {number} gx
 * @property {number} gy
 */

/**
 * @typedef {object} JokerDef
 * @property {string} id
 * @property {string} name
 * @property {number} rarity
 * @property {number} cost
 * @property {string | null} enhancementGate
 * @property {string | null} noPoolFlag
 * @property {string | null} yesPoolFlag
 * @property {boolean} blueprintCompat
 * @property {boolean} perishableCompat
 * @property {boolean} eternalCompat
 * @property {number} gx
 * @property {number} gy
 * @property {Record<string, unknown>} config
 */

/**
 * @typedef {object} ConsumableDef
 * @property {string} id
 * @property {string} name
 * @property {ConsumableSet} set
 * @property {number} cost
 * @property {number} maxHighlighted
 * @property {number} minHighlighted
 * @property {boolean} hidden
 * @property {number} gx
 * @property {number} gy
 * @property {Record<string, unknown>} config
 * @property {HandType} [handType]
 * @property {boolean} [softlock]
 */

/**
 * @typedef {object} VoucherDef
 * @property {string} id
 * @property {string} name
 * @property {number} cost
 * @property {string | null} requires
 * @property {number} gx
 * @property {number} gy
 * @property {Record<string, unknown>} config
 */

/**
 * @typedef {object} BoosterDef
 * @property {string} id
 * @property {string} name
 * @property {BoosterKind} kind
 * @property {number} weight
 * @property {number} cost
 * @property {number} cards
 * @property {number} choose
 * @property {number} gx
 * @property {number} gy
 */

/**
 * @typedef {object} TagDef
 * @property {string} id
 * @property {string} name
 * @property {number} minAnte
 * @property {string | null} requires
 * @property {number} gx
 * @property {number} gy
 */

/**
 * @typedef {object} BlindDebuff
 * @property {Suit} [suit]
 * @property {boolean} [face]
 * @property {number} [minCards]
 */

/**
 * @typedef {object} BlindDef
 * @property {string} id
 * @property {string} name
 * @property {number} dollars
 * @property {number} mult
 * @property {number} bossMin
 * @property {boolean} showdown
 * @property {boolean} isBoss
 * @property {BlindDebuff | null} debuff
 * @property {number} gx
 * @property {number} gy
 */

/**
 * @typedef {object} DeckConfig
 * @property {number} [hands]
 * @property {number} [dollars]
 * @property {boolean} [remove_faces]
 * @property {number} [spectral_rate]
 * @property {number} [discards]
 * @property {boolean} [randomize_rank_suit]
 * @property {number} [joker_slot]
 * @property {number} [hand_size]
 * @property {number} [ante_scaling]
 * @property {number} [consumable_slot]
 * @property {boolean} [no_interest]
 * @property {number} [extra_hand_bonus]
 * @property {number} [extra_discard_bonus]
 * @property {string} [voucher]
 * @property {readonly string[]} [vouchers]
 * @property {readonly string[]} [consumables]
 * @property {boolean} [checkered]
 * @property {boolean} [anaglyph]
 * @property {boolean} [plasma]
 */

/**
 * @typedef {object} DeckDef
 * @property {string} id
 * @property {string} name
 * @property {number} backGx
 * @property {number} backGy
 * @property {DeckConfig} config
 */

/**
 * @typedef {object} StakeDef
 * @property {string} id
 * @property {number} level
 * @property {string} name
 * @property {number} chipGx
 * @property {number} chipGy
 */

/**
 * @typedef {object} ActiveBlind
 * @property {string} id
 * @property {BlindDef} proto
 * @property {number} chips
 * @property {boolean} disabled
 * @property {boolean} triggered
 * @property {boolean} prepped
 * @property {Record<string, boolean>} eyeHands
 * @property {string | null} onlyHand
 * @property {number} discardsSub
 * @property {number} handsSub
 */

/**
 * @typedef {object} JokerState
 * @property {number} mult
 * @property {number} chips
 * @property {number} xMult
 * @property {number} extra
 * @property {HandType} toDoHand
 */

/**
 * @typedef {object} JokerInstanceOpts
 * @property {JokerEdition | null} [edition]
 * @property {boolean} [eternal]
 * @property {number | null} [perishTally]
 * @property {boolean} [rental]
 * @property {boolean} [pinned]
 * @property {number} [extraValue]
 * @property {boolean} [debuffed]
 * @property {boolean} [flipped]
 * @property {number} [handsAtCreate]
 * @property {HandType} [toDoHand]
 */

/**
 * @typedef {object} JokerInstance
 * @property {number} uid
 * @property {number} sortId
 * @property {string} id
 * @property {string} name
 * @property {number} rarity
 * @property {number} cost
 * @property {number} gx
 * @property {number} gy
 * @property {JokerEdition | null} edition
 * @property {boolean} eternal
 * @property {number | null} perishTally
 * @property {boolean} rental
 * @property {boolean} pinned
 * @property {number} extraValue
 * @property {boolean} debuffed
 * @property {boolean} flipped
 * @property {number} handsAtCreate
 * @property {JokerState} state
 * @property {number} popScale
 */

/**
 * @typedef {object} ConsumableInstance
 * @property {number} uid
 * @property {number} sortId
 * @property {string} id
 * @property {string} name
 * @property {ConsumableSet} set
 * @property {number} cost
 * @property {number} gx
 * @property {number} gy
 * @property {HandType | null} handType
 * @property {boolean} negative
 * @property {number} extraValue
 */

/**
 * @typedef {object} TagInstance
 * @property {string} id
 * @property {HandType | null} orbitalHand
 */

/**
 * @typedef {object} ShopJokerOffer
 * @property {"Joker"} shopType
 * @property {JokerInstance} item
 * @property {boolean} couponed
 */

/**
 * @typedef {object} ShopConsumableOffer
 * @property {"Consumable"} shopType
 * @property {ConsumableInstance} item
 * @property {boolean} couponed
 */

/**
 * @typedef {object} ShopPlayingCardOffer
 * @property {"PlayingCard"} shopType
 * @property {Card} item
 * @property {boolean} couponed
 */

/** @typedef {ShopJokerOffer | ShopConsumableOffer | ShopPlayingCardOffer} ShopItemOffer */

/**
 * @typedef {object} ShopVoucherOffer
 * @property {string} id
 * @property {number} sortId
 * @property {boolean} shopVoucher
 */

/**
 * @typedef {object} PackOffer
 * @property {string} id
 * @property {string} name
 * @property {BoosterKind} kind
 * @property {number} cards
 * @property {number} choose
 * @property {number} gx
 * @property {number} gy
 * @property {number} sortId
 * @property {boolean} used
 * @property {boolean} couponed
 */

/**
 * @typedef {object} ShopState
 * @property {ShopItemOffer[]} jokers
 * @property {ShopVoucherOffer[]} vouchers
 * @property {PackOffer[]} packs
 */

/**
 * @typedef {object} PackJokerEntry
 * @property {"Joker"} packType
 * @property {JokerInstance} item
 */

/**
 * @typedef {object} PackConsumableEntry
 * @property {"Consumable"} packType
 * @property {ConsumableInstance} item
 */

/**
 * @typedef {object} PackPlayingCardEntry
 * @property {"PlayingCard"} packType
 * @property {Card} item
 */

/** @typedef {PackJokerEntry | PackConsumableEntry | PackPlayingCardEntry} PackItemEntry */

/**
 * @typedef {object} PackState
 * @property {string} id
 * @property {string} name
 * @property {BoosterKind} kind
 * @property {number} choicesLeft
 * @property {PackItemEntry[]} items
 * @property {"SHOP" | "BLIND_SELECT"} returnTo
 * @property {boolean} handDealt
 */

/**
 * @typedef {object} ChallengeRuleSpec
 * @property {string} id
 * @property {number | string} [value]
 */

/**
 * @typedef {object} ChallengeCardSpec
 * @property {Suit | SuitCode} suit
 * @property {number | string} rank
 * @property {MakeCardOpts} opts
 */

/**
 * @typedef {object} ChallengeJokerSpec
 * @property {string} id
 * @property {JokerEdition} [edition]
 * @property {boolean} [eternal]
 * @property {boolean} [pinned]
 */

/**
 * @typedef {object} ChallengeDef
 * @property {string} id
 * @property {number} order
 * @property {string} name
 * @property {{ custom: ChallengeRuleSpec[], modifiers: ChallengeRuleSpec[] }} rules
 * @property {ChallengeJokerSpec[]} jokers
 * @property {{ id: string }[]} consumeables
 * @property {string[]} vouchers
 * @property {{ type: string, customCards?: ChallengeCardSpec[] }} deck
 * @property {{ banned_cards: string[], banned_tags: string[], banned_other: string[] }} restrictions
 */

/**
 * @typedef {object} ChallengeRulesState
 * @property {boolean} [noReward]
 * @property {Record<string, boolean>} [noRewardSpecific]
 * @property {boolean} [noExtraHandMoney]
 * @property {boolean} [noInterest]
 * @property {boolean} [chipsDollarCap]
 * @property {number} [flippedCards]
 * @property {number} [minusHandSizePerXDollar]
 * @property {boolean} [allEternal]
 * @property {boolean} [debuffPlayedCards]
 * @property {number} [setEternalAnte]
 * @property {number} [setJokerSlotsAnte]
 * @property {boolean} [inflation]
 * @property {boolean} [noShopJokers]
 * @property {number} [discardCost]
 */

/**
 * @typedef {object} ChallengeRuleLocObject
 * @property {readonly string[]} [en]
 * @property {readonly string[]} [text]
 * @property {readonly string[]} [desc]
 */

/** @typedef {readonly string[] | ChallengeRuleLocObject} ChallengeRuleLocEntry */

/**
 * @typedef {object} SaveSettings
 * @property {number} gameSpeed
 * @property {boolean} musicOn
 * @property {boolean} sfxOn
 * @property {boolean} highContrast
 * @property {boolean} showRunStickers
 */

/**
 * @typedef {object} ProfileStats
 * @property {number} losses
 * @property {number} wins
 * @property {number} handsPlayed
 * @property {number} faceCardsPlayed
 * @property {number} cardsPlayed
 * @property {number} cardsDiscarded
 * @property {number} jokersSold
 * @property {number} cardsSold
 * @property {number} shopDollarsSpent
 * @property {number} shopRerolls
 * @property {number} tarotsUsed
 * @property {number} planetsUsed
 * @property {number} tarotsBought
 * @property {number} planetsBought
 * @property {number} playingCardsBought
 * @property {number} blankRedeems
 * @property {number} maxAnte
 * @property {number} bestHandChips
 * @property {number} consecOneHandRounds
 * @property {number} interestStreak
 */

/**
 * @typedef {object} ProfileSlot
 * @property {string} name
 * @property {boolean} allUnlocked
 * @property {Record<string, boolean>} unlocked
 * @property {Record<string, boolean>} discovered
 * @property {Record<string, number>} deckWins
 * @property {Record<string, number>} jokerWins
 * @property {Record<string, boolean>} challengesCompleted
 * @property {ProfileStats} stats
 */

/**
 * @typedef {object} SaveData
 * @property {number} version
 * @property {number} activeProfile
 * @property {SaveSettings} settings
 * @property {ProfileSlot[]} profiles
 */

/**
 * @typedef {object} ProgressMetrics
 * @property {number} deckStickers
 * @property {number} deckStickersMax
 * @property {number} jokerStickers
 * @property {number} jokerStickersMax
 * @property {number} challengesDone
 * @property {number} challengesMax
 * @property {number} decksUnlocked
 * @property {number} decksTotal
 * @property {number} jokersUnlocked
 * @property {number} jokersTotal
 * @property {number} vouchersUnlocked
 * @property {number} vouchersTotal
 * @property {number} discoveredTotal
 * @property {number} distinctDeckWins
 * @property {number} maxDeckStakeAny
 * @property {boolean} completionistPlus
 * @property {boolean} completionistPlusPlus
 */

/**
 * @typedef {object} DeckStartingParams
 * @property {number} dollars
 * @property {number} handSize
 * @property {number} discards
 * @property {number} hands
 * @property {number} rerollCost
 * @property {number} jokerSlots
 * @property {number} consumableSlots
 * @property {number} anteScaling
 * @property {boolean} noFaces
 * @property {boolean} erratic
 * @property {boolean} noInterest
 * @property {number} moneyPerHand
 * @property {number} moneyPerDiscard
 * @property {number} spectralRate
 * @property {string[]} vouchers
 * @property {string[]} consumables
 * @property {boolean} checkered
 * @property {boolean} anaglyph
 * @property {boolean} plasma
 */

/**
 * @typedef {object} JokerEnv
 * @property {number} ante
 * @property {number} probNormal
 * @property {number} deckLen
 * @property {number} discardsLeft
 * @property {number} discardsUsedRound
 * @property {number} handsLeft
 * @property {number} handsPlayedRound
 * @property {number} handsPlayedTotal
 * @property {number} dollars
 * @property {number} skips
 * @property {number} consumablesLen
 * @property {number} consumableSlots
 * @property {number} jokerSlots
 * @property {number} tarotsUsed
 * @property {number} planetsUsed
 * @property {number} mailCardId
 * @property {number} idolRank
 * @property {Suit} idolSuit
 * @property {Suit | null} ancientSuit
 * @property {Suit} castleSuit
 * @property {number} discountPercent
 * @property {boolean} observatory
 * @property {string[]} consumableKeys
 * @property {number} playingCardsLen
 * @property {number} startingDeckSize
 * @property {number} steelTally
 * @property {number} stoneTally
 * @property {number} driverTally
 * @property {number} nineTally
 * @property {boolean} blindIsBoss
 * @property {number} blindChips
 * @property {number} gameChips
 * @property {number} sortIdBase
 */

/**
 * @typedef { { type: "disable_boss" }
 *   | { type: "destroy_joker", sortId: number }
 *   | { type: "burglar" }
 *   | { type: "create_jokers", count: number }
 *   | { type: "create_consumable", set: ConsumableSet, append: string }
 *   | { type: "create_marble_stone" }
 *   | { type: "create_certificate" }
 *   | { type: "turtle_bean_shrink" }
 *   | { type: "gift_card" }
 *   | { type: "set_gros_michel_extinct" } } JokerOutboxEvent
 */

/**
 * @typedef {object} JokerOutbox
 * @property {JokerOutboxEvent[]} events
 * @property {number} dollarBuffer
 * @property {number} jokerBuffer
 * @property {number} consumableBuffer
 * @property {number} sortIdsUsed
 * @property {number} playingCardsDelta
 */

/**
 * @typedef {object} HandEvalContext
 * @property {Card[]} fullHand
 * @property {number[]} scoring
 * @property {HandType} handType
 * @property {Card[]} held
 * @property {PokerHandEval} pokerHands
 * @property {HandsTable} handsTable
 */

/**
 * @typedef {object} ScoringEvent
 * @property {string} kind
 * @property {Card} [card]
 * @property {JokerInstance} [joker]
 * @property {JokerInstance} [target]
 * @property {string} [key]
 * @property {string} [label]
 * @property {boolean} [retrigger]
 * @property {number} [chips]
 * @property {number} [mult]
 * @property {number} [dChips]
 * @property {number} [dMult]
 * @property {number} [xMult]
 * @property {number} [dMoney]
 * @property {number} [permaBonus]
 * @property {number} [curChips]
 * @property {number} [curMult]
 */

/**
 * @typedef {object} PlayResult
 * @property {HandType} handType
 * @property {number[]} scoring
 * @property {number} chips
 * @property {number} mult
 * @property {number} score
 * @property {boolean} debuffedHand
 * @property {number[]} destroyed
 * @property {number} dollarsDelta
 * @property {ScoringEvent[]} events
 * @property {number} baseChips
 * @property {number} baseMult
 * @property {number} level
 * @property {Card[]} [playedCards]
 */

/**
 * @typedef {object} HandPreview
 * @property {HandType} handType
 * @property {number} level
 * @property {number} chips
 * @property {number} mult
 * @property {number[]} scoring
 */

/**
 * @typedef {object} EvalBreakdown
 * @property {BlindDef} blindProto
 * @property {number} blindDollars
 * @property {number} handsLeft
 * @property {number} handsBonus
 * @property {number} discardsLeft
 * @property {number} discardsBonus
 * @property {number} jokerDollars
 * @property {number} investmentDollars
 * @property {number} interestDollars
 * @property {number} totalCashout
 */

/**
 * @typedef {object} PoolSpec
 * @property {"Joker" | "Consumable" | "Voucher" | "Tag" | "Enhanced"} type
 * @property {number | null} [rarity]
 * @property {boolean} [legendary]
 * @property {ConsumableSet} [set]
 * @property {string} [append]
 */

/**
 * @typedef {object} ActionResult
 * @property {boolean} ok
 * @property {string} [error]
 * @property {string} [reason]
 * @property {string} [msg]
 * @property {PlayResult} [result]
 * @property {Card[]} [discardedCards]
 * @property {number} [earnedDollars]
 */

/** @typedef {"todo_create" | "todo_reroll" | "orbital" | "ox_most_played"} PickKind */

/**
 * @typedef {object} PickSite
 * @property {PickKind} kind
 * @property {number} [sort_id]
 * @property {number} [ante]
 * @property {"small" | "big" | "boss"} [blind]
 */

/**
 * @typedef {object} RecordedPick
 * @property {PickKind} kind
 * @property {HandType} hand
 * @property {number} [sort_id]
 * @property {number} [ante]
 * @property {"small" | "big" | "boss"} [blind]
 * @property {number} [step]
 */

/**
 * @typedef {object} RunOptions
 * @property {string | null} [seed]
 * @property {string | null} [challengeId]
 * @property {string} [deckKey]
 * @property {number} [stakeLevel]
 * @property {boolean} [seeded]
 * @property {Record<string, boolean> | null} [unlockedKeys]
 * @property {import("./rng.js").PickControl | null} [picks]
 * @property {(type: string, payload: Record<string, unknown>, run: import("./run.js").BalatroRun) => void} [onEvent]
 */

/** @typedef {import("./rng.js").RngState} RngState */
/** @typedef {import("./run.js").BalatroRun} BalatroRun */
