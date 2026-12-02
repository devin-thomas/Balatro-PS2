// Official Balatro Challenge Mode definitions (all 20 challenges from challenges.lua).

import { SUITS, RANKS_INFO, makeCard } from "./cards.js";

/** @typedef {import("./contracts.js").Suit} Suit */
/** @typedef {import("./contracts.js").Card} Card */
/** @typedef {import("./contracts.js").MakeCardOpts} MakeCardOpts */
/** @typedef {import("./contracts.js").DeckDef} DeckDef */
/** @typedef {import("./contracts.js").ChallengeCardSpec} ChallengeCardSpec */
/** @typedef {import("./contracts.js").ChallengeDef} ChallengeDef */
/** @typedef {import("./contracts.js").ChallengeRuleSpec} ChallengeRuleSpec */
/** @typedef {import("./contracts.js").ChallengeRuleLocEntry} ChallengeRuleLocEntry */

/** @type {DeckDef} */
export const CHALLENGE_DECK_DEF = {
    id: "b_challenge",
    name: "Challenge Deck",
    backGx: 0,
    backGy: 4,
    config: {},
};

/** @type {Record<string, Suit>} */
const SUIT_BY_CODE = { S: "Spades", H: "Hearts", C: "Clubs", D: "Diamonds" };
/** @type {Record<string, number>} */
const RANK_BY_CODE = {
    2: 2,
    3: 3,
    4: 4,
    5: 5,
    6: 6,
    7: 7,
    8: 8,
    9: 9,
    T: 10,
    10: 10,
    J: 11,
    Q: 12,
    K: 13,
    A: 14,
};

/**
 * @param {((suit: Suit, rank: number, opts: MakeCardOpts) => void) | null} mutator
 * @returns {ChallengeCardSpec[]}
 */
function makeStandardCustomDeck(mutator) {
    /** @type {ChallengeCardSpec[]} */
    const cards = [];
    for (let s = 0; s < SUITS.length; s++) {
        const suit = SUITS[s];
        for (let r = 0; r < RANKS_INFO.length; r++) {
            const rank = RANKS_INFO[r].id;
            /** @type {MakeCardOpts} */
            const opts = {};
            if (mutator) mutator(suit, rank, opts);
            cards.push({ suit, rank, opts });
        }
    }
    return cards;
}

/**
 * @returns {ChallengeCardSpec[]}
 */
function makeCityDeck() {
    // 15 Minute City: per suit, 4..10 (x1) + J, Q, K (x2) = 52 cards, no A/2/3.
    /** @type {ChallengeCardSpec[]} */
    const specs = [];
    const rankSeq = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 11, 12, 13];
    for (let s = 0; s < SUITS.length; s++) {
        for (let i = 0; i < rankSeq.length; i++) {
            specs.push({ suit: SUITS[s], rank: rankSeq[i], opts: {} });
        }
    }
    return specs;
}

/**
 * @returns {ChallengeCardSpec[]}
 */
function makeMadWorldDeck() {
    // Mad World: per suit, 2..9 = 32 cards (no 10/J/Q/K/A).
    /** @type {ChallengeCardSpec[]} */
    const specs = [];
    for (let s = 0; s < SUITS.length; s++) {
        for (let rank = 2; rank <= 9; rank++) {
            specs.push({ suit: SUITS[s], rank, opts: {} });
        }
    }
    return specs;
}

/** @type {readonly ChallengeDef[]} */
export const CHALLENGE_DEFS = [
    {
        id: "c_omelette_1",
        order: 1,
        name: "The Omelette",
        rules: {
            custom: [{ id: "no_reward" }, { id: "no_extra_hand_money" }, { id: "no_interest" }],
            modifiers: [],
        },
        jokers: [{ id: "j_egg" }, { id: "j_egg" }, { id: "j_egg" }, { id: "j_egg" }, { id: "j_egg" }],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: {
            banned_cards: ["v_seed_money", "v_money_tree", "j_to_the_moon", "j_rocket", "j_golden", "j_satellite"],
            banned_tags: [],
            banned_other: [],
        },
    },
    {
        id: "c_city_1",
        order: 2,
        name: "15 Minute City",
        rules: { custom: [], modifiers: [] },
        jokers: [
            { id: "j_ride_the_bus", eternal: true },
            { id: "j_shortcut", eternal: true },
        ],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck", customCards: makeCityDeck() },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_rich_1",
        order: 3,
        name: "Rich get Richer",
        rules: {
            custom: [{ id: "chips_dollar_cap" }],
            modifiers: [{ id: "dollars", value: 100 }],
        },
        jokers: [],
        consumeables: [],
        vouchers: ["v_seed_money", "v_money_tree"],
        deck: { type: "Challenge Deck" },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_knife_1",
        order: 4,
        name: "On a Knife's Edge",
        rules: { custom: [], modifiers: [] },
        jokers: [{ id: "j_ceremonial", eternal: true, pinned: true }],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_xray_1",
        order: 5,
        name: "X-ray Vision",
        rules: {
            custom: [{ id: "flipped_cards", value: 4 }],
            modifiers: [],
        },
        jokers: [],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_mad_world_1",
        order: 6,
        name: "Mad World",
        rules: {
            custom: [{ id: "no_extra_hand_money" }, { id: "no_interest" }],
            modifiers: [],
        },
        jokers: [
            { id: "j_pareidolia", edition: "negative", eternal: true },
            { id: "j_business", eternal: true },
        ],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck", customCards: makeMadWorldDeck() },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: ["bl_plant"] },
    },
    {
        id: "c_luxury_1",
        order: 7,
        name: "Luxury Tax",
        rules: {
            custom: [{ id: "minus_hand_size_per_X_dollar", value: 5 }],
            modifiers: [{ id: "hand_size", value: 10 }],
        },
        jokers: [],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_non_perishable_1",
        order: 8,
        name: "Non-Perishable",
        rules: {
            custom: [{ id: "all_eternal" }],
            modifiers: [],
        },
        jokers: [],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: {
            banned_cards: [
                "j_gros_michel",
                "j_ice_cream",
                "j_cavendish",
                "j_turtle_bean",
                "j_ramen",
                "j_diet_cola",
                "j_selzer",
                "j_popcorn",
                "j_mr_bones",
                "j_invisible",
                "j_luchador",
            ],
            banned_tags: [],
            banned_other: ["bl_final_leaf"],
        },
    },
    {
        id: "c_medusa_1",
        order: 9,
        name: "Medusa",
        rules: { custom: [], modifiers: [] },
        jokers: [{ id: "j_marble", eternal: true }],
        consumeables: [],
        vouchers: [],
        deck: {
            type: "Challenge Deck",
            customCards: makeStandardCustomDeck((_suit, rank, opts) => {
                if (rank >= 11 && rank <= 13) opts.enhancement = "m_stone";
            }),
        },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_double_nothing_1",
        order: 10,
        name: "Double or Nothing",
        rules: {
            custom: [{ id: "debuff_played_cards" }],
            modifiers: [],
        },
        jokers: [],
        consumeables: [],
        vouchers: [],
        deck: {
            type: "Challenge Deck",
            customCards: makeStandardCustomDeck((_suit, _rank, opts) => {
                opts.seal = "Red";
            }),
        },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_typecast_1",
        order: 11,
        name: "Typecast",
        rules: {
            custom: [
                { id: "set_eternal_ante", value: 4 },
                { id: "set_joker_slots_ante", value: 4 },
            ],
            modifiers: [],
        },
        jokers: [],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: ["bl_final_leaf"] },
    },
    {
        id: "c_inflation_1",
        order: 12,
        name: "Inflation",
        rules: {
            custom: [{ id: "inflation" }],
            modifiers: [],
        },
        jokers: [{ id: "j_credit_card" }],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: {
            banned_cards: ["v_clearance_sale", "v_liquidation"],
            banned_tags: [],
            banned_other: [],
        },
    },
    {
        id: "c_bram_poker_1",
        order: 13,
        name: "Bram Poker",
        rules: {
            custom: [{ id: "no_shop_jokers" }],
            modifiers: [],
        },
        jokers: [{ id: "j_vampire", eternal: true }],
        consumeables: [{ id: "c_empress" }, { id: "c_emperor" }],
        vouchers: ["v_magic_trick", "v_illusion"],
        deck: { type: "Challenge Deck" },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_fragile_1",
        order: 14,
        name: "Fragile",
        rules: { custom: [], modifiers: [] },
        jokers: [
            { id: "j_oops", eternal: true, edition: "negative" },
            { id: "j_oops", eternal: true, edition: "negative" },
        ],
        consumeables: [],
        vouchers: [],
        deck: {
            type: "Challenge Deck",
            customCards: makeStandardCustomDeck((_suit, _rank, opts) => {
                opts.enhancement = "m_glass";
            }),
        },
        restrictions: {
            banned_cards: [
                "c_magician",
                "c_empress",
                "c_heirophant",
                "c_chariot",
                "c_devil",
                "c_tower",
                "c_lovers",
                "c_incantation",
                "c_grim",
                "c_familiar",
                "p_standard_normal_1",
                "p_standard_normal_2",
                "p_standard_normal_3",
                "p_standard_normal_4",
                "p_standard_jumbo_1",
                "p_standard_jumbo_2",
                "p_standard_mega_1",
                "p_standard_mega_2",
                "j_marble",
                "j_vampire",
                "j_midas_mask",
                "j_certificate",
                "v_magic_trick",
                "v_illusion",
            ],
            banned_tags: ["tag_standard"],
            banned_other: [],
        },
    },
    {
        id: "c_monolith_1",
        order: 15,
        name: "Monolith",
        rules: { custom: [], modifiers: [] },
        jokers: [
            { id: "j_obelisk", eternal: true },
            { id: "j_marble", eternal: true, edition: "negative" },
        ],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_blast_off_1",
        order: 16,
        name: "Blast Off",
        rules: {
            custom: [],
            modifiers: [
                { id: "hands", value: 2 },
                { id: "discards", value: 2 },
                { id: "joker_slots", value: 4 },
            ],
        },
        jokers: [
            { id: "j_constellation", eternal: true },
            { id: "j_rocket", eternal: true },
        ],
        consumeables: [],
        vouchers: ["v_planet_merchant", "v_planet_tycoon"],
        deck: { type: "Challenge Deck" },
        restrictions: {
            banned_cards: ["v_grabber", "v_nacho_tong", "j_burglar"],
            banned_tags: [],
            banned_other: [],
        },
    },
    {
        id: "c_five_card_1",
        order: 17,
        name: "Five-Card Draw",
        rules: {
            custom: [],
            modifiers: [
                { id: "hand_size", value: 5 },
                { id: "joker_slots", value: 7 },
                { id: "discards", value: 6 },
            ],
        },
        jokers: [{ id: "j_card_sharp" }, { id: "j_joker" }],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: {
            banned_cards: ["j_juggler", "j_troubadour", "j_turtle_bean"],
            banned_tags: [],
            banned_other: [],
        },
    },
    {
        id: "c_golden_needle_1",
        order: 18,
        name: "Golden Needle",
        rules: {
            custom: [{ id: "discard_cost", value: 1 }],
            modifiers: [
                { id: "hands", value: 1 },
                { id: "discards", value: 6 },
                { id: "dollars", value: 10 },
            ],
        },
        jokers: [{ id: "j_credit_card" }],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: {
            banned_cards: ["v_grabber", "v_nacho_tong", "j_burglar"],
            banned_tags: [],
            banned_other: [],
        },
    },
    {
        id: "c_cruelty_1",
        order: 19,
        name: "Cruelty",
        rules: {
            custom: [
                { id: "no_reward_specific", value: "Small" },
                { id: "no_reward_specific", value: "Big" },
            ],
            modifiers: [{ id: "joker_slots", value: 3 }],
        },
        jokers: [],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: { banned_cards: [], banned_tags: [], banned_other: [] },
    },
    {
        id: "c_jokerless_1",
        order: 20,
        name: "Jokerless",
        rules: {
            custom: [{ id: "no_shop_jokers" }],
            modifiers: [{ id: "joker_slots", value: 0 }],
        },
        jokers: [],
        consumeables: [],
        vouchers: [],
        deck: { type: "Challenge Deck" },
        restrictions: {
            banned_cards: [
                "c_judgement",
                "c_wraith",
                "c_soul",
                "v_antimatter",
                "p_buffoon_normal_1",
                "p_buffoon_normal_2",
                "p_buffoon_jumbo_1",
                "p_buffoon_mega_1",
            ],
            banned_tags: [
                "tag_rare",
                "tag_uncommon",
                "tag_holo",
                "tag_polychrome",
                "tag_negative",
                "tag_foil",
                "tag_buffoon",
                "tag_top_up",
            ],
            banned_other: ["bl_final_acorn", "bl_final_heart", "bl_final_leaf"],
        },
    },
];

/** @type {Record<string, ChallengeDef>} */
export const CHALLENGE_BY_ID = Object.create(null);
for (let i = 0; i < CHALLENGE_DEFS.length; i++) {
    CHALLENGE_BY_ID[CHALLENGE_DEFS[i].id] = CHALLENGE_DEFS[i];
}

/**
 * @param {ChallengeDef | null | undefined} challengeDef
 * @param {() => number} nextSortId
 * @returns {Card[]}
 */
export function buildChallengeDeck(challengeDef, nextSortId) {
    const specs =
        challengeDef && challengeDef.deck && challengeDef.deck.customCards
            ? challengeDef.deck.customCards
            : makeStandardCustomDeck(null);
    /** @type {Card[]} */
    const out = [];
    for (let i = 0; i < specs.length; i++) {
        const sp = specs[i];
        const suit = /** @type {Suit} */ (SUIT_BY_CODE[sp.suit] || sp.suit);
        const rank = Number(RANK_BY_CODE[String(sp.rank)] || sp.rank);
        out.push(makeCard(rank, suit, nextSortId(), sp.opts));
    }
    return out;
}

/** @type {Record<string, string>} */
const FALLBACK_RULE_TEXT_EN = {
    ch_c_no_reward: "Blinds give no reward money",
    ch_c_no_reward_specific: "#1# Blinds give no reward money",
    ch_c_no_extra_hand_money: "Extra Hands no longer earn money",
    ch_c_no_interest: "Earn no Interest at end of round",
    ch_c_chips_dollar_cap: "Chips cannot exceed the current $",
    ch_c_flipped_cards: "1 in #1# cards are drawn face down",
    ch_c_minus_hand_size_per_X_dollar: "Hold -1 cards in hand for every $#1# you have",
    ch_c_all_eternal: "All Jokers become Eternal",
    ch_c_debuff_played_cards: "All Played cards become debuffed after scoring",
    ch_c_set_eternal_ante: "When ante #1# boss is defeated, all Jokers become eternal",
    ch_c_set_joker_slots_ante: "When ante #1# boss is defeated, set Joker slots to 0",
    ch_c_inflation: "Permanently raise all prices by $1 on every purchase",
    ch_c_no_shop_jokers: "Jokers no longer appear in the shop",
    ch_c_discard_cost: "Discards each cost $#1#",
    ch_m_dollars: "Start with $#1#",
    ch_m_discards: "#1# discards per round",
    ch_m_hands: "#1# hands per round",
    ch_m_reroll_cost: "$#1# base reroll cost",
    ch_m_joker_slots: "#1# Joker Slots",
    ch_m_consumable_slots: "#1# Consumable Slots",
    ch_m_hand_size: "#1# hand size",
};

/**
 * @param {ChallengeRuleSpec} rule
 * @param {boolean} isCustom
 * @param {Record<string, ChallengeRuleLocEntry> | null | undefined} locRuleMap
 * @returns {string}
 */
export function formatChallengeRuleText(rule, isCustom, locRuleMap) {
    const key = (isCustom ? "ch_c_" : "ch_m_") + rule.id;
    /** @type {string | null} */
    let raw = null;
    if (locRuleMap && locRuleMap[key]) {
        const entry = locRuleMap[key];
        /** @type {readonly string[] | undefined} */
        let arr;
        if (Array.isArray(entry)) {
            arr = entry;
        } else {
            const obj = /** @type {import("./contracts.js").ChallengeRuleLocObject} */ (entry);
            arr = obj.en || obj.text || obj.desc;
        }
        if (arr && arr.length > 0) raw = arr.join(" ");
    }
    if (!raw) raw = FALLBACK_RULE_TEXT_EN[key] || rule.id;
    if (rule.value !== undefined && rule.value !== null) {
        raw = raw.replace("#1#", String(rule.value));
    }
    return raw;
}
