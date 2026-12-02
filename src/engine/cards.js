// Playing card primitives, poker hand table, and sorting logic (cards.rs, scoring.rs, arrange.rs).

/** @typedef {import("./contracts.js").Suit} Suit */
/** @typedef {import("./contracts.js").RankInfo} RankInfo */
/** @typedef {import("./contracts.js").CardFront} CardFront */
/** @typedef {import("./contracts.js").MakeCardOpts} MakeCardOpts */
/** @typedef {import("./contracts.js").Card} Card */
/** @typedef {import("./contracts.js").HandSortMode} HandSortMode */
/** @typedef {import("./contracts.js").HandType} HandType */
/** @typedef {import("./contracts.js").HandRow} HandRow */
/** @typedef {import("./contracts.js").HandsTable} HandsTable */

/** @type {readonly Suit[]} */
export const SUITS = ["Spades", "Hearts", "Clubs", "Diamonds"];

/** @type {Record<Suit, number>} */
export const SUIT_ROW = {
    Hearts: 0,
    Clubs: 1,
    Diamonds: 2,
    Spades: 3,
};

/** @type {Record<Suit, number>} */
export const SUIT_NOMINAL = {
    Diamonds: 0.01,
    Clubs: 0.02,
    Hearts: 0.03,
    Spades: 0.04,
};

/** @type {Record<Suit, number>} */
export const SUIT_NOMINAL_ORIG = {
    Diamonds: 0.001,
    Clubs: 0.002,
    Hearts: 0.003,
    Spades: 0.004,
};

/** @type {Record<Suit, string>} */
export const SUIT_KEY = {
    Spades: "S",
    Hearts: "H",
    Clubs: "C",
    Diamonds: "D",
};

/** @type {readonly RankInfo[]} */
export const RANKS_INFO = [
    { id: 2, value: "2", label: "2", nominal: 2, faceNominal: 0.0, col: 0, isFace: false, key: "2" },
    { id: 3, value: "3", label: "3", nominal: 3, faceNominal: 0.0, col: 1, isFace: false, key: "3" },
    { id: 4, value: "4", label: "4", nominal: 4, faceNominal: 0.0, col: 2, isFace: false, key: "4" },
    { id: 5, value: "5", label: "5", nominal: 5, faceNominal: 0.0, col: 3, isFace: false, key: "5" },
    { id: 6, value: "6", label: "6", nominal: 6, faceNominal: 0.0, col: 4, isFace: false, key: "6" },
    { id: 7, value: "7", label: "7", nominal: 7, faceNominal: 0.0, col: 5, isFace: false, key: "7" },
    { id: 8, value: "8", label: "8", nominal: 8, faceNominal: 0.0, col: 6, isFace: false, key: "8" },
    { id: 9, value: "9", label: "9", nominal: 9, faceNominal: 0.0, col: 7, isFace: false, key: "9" },
    { id: 10, value: "10", label: "10", nominal: 10, faceNominal: 0.0, col: 8, isFace: false, key: "T" },
    { id: 11, value: "Jack", label: "J", nominal: 10, faceNominal: 0.1, col: 9, isFace: true, key: "J" },
    { id: 12, value: "Queen", label: "Q", nominal: 10, faceNominal: 0.2, col: 10, isFace: true, key: "Q" },
    { id: 13, value: "King", label: "K", nominal: 10, faceNominal: 0.3, col: 11, isFace: true, key: "K" },
    { id: 14, value: "Ace", label: "A", nominal: 11, faceNominal: 0.4, col: 12, isFace: false, key: "A" },
];

/** @type {Record<number, RankInfo>} */
export const RANK_BY_ID = Object.create(null);
for (let i = 0; i < RANKS_INFO.length; i++) {
    RANK_BY_ID[RANKS_INFO[i].id] = RANKS_INFO[i];
}

/**
 * @param {number} idx
 * @returns {CardFront}
 */
export function cardFrontFromIndex(idx) {
    /** @type {readonly Suit[]} */
    const SUITS_PROTO = ["Clubs", "Diamonds", "Hearts", "Spades"];
    const RANKS_PROTO = [2, 3, 4, 5, 6, 7, 8, 9, 14, 11, 13, 12, 10];
    return {
        suit: SUITS_PROTO[Math.floor(idx / 13)],
        rank: RANKS_PROTO[idx % 13],
    };
}

/**
 * @param {number} rankId
 * @param {Suit} suit
 * @param {number} sortId
 * @param {MakeCardOpts} [opts]
 * @returns {Card}
 */
export function makeCard(rankId, suit, sortId, opts) {
    const o = opts || {};
    const r = RANK_BY_ID[rankId];
    return {
        uid: sortId,
        sortId: sortId,
        rank: rankId,
        value: r.value,
        label: r.label,
        nominal: r.nominal,
        faceNominal: r.faceNominal,
        col: r.col,
        isFace: r.isFace,
        suit: suit,
        origSuit: o.origSuit || null,
        row: SUIT_ROW[suit],
        enhancement: o.enhancement || null, // m_bonus, m_mult, m_wild, m_glass, m_steel, m_stone, m_gold, m_lucky
        edition: o.edition || null, // foil, holo, polychrome
        seal: o.seal || null, // Gold, Red, Blue, Purple
        permaBonus: o.permaBonus || 0,
        debuff: false,
        faceDown: false,
        forcedSelection: false,
        playedThisAnte: false,
        selected: false,
        animY: 0,
        popScale: 0,
    };
}

/**
 * @param {Card} card
 * @param {number} newSortId
 * @returns {Card}
 */
export function cloneCardFreshCopy(card, newSortId) {
    const copy = makeCard(card.rank, card.suit, newSortId, {
        origSuit: null,
        enhancement: card.enhancement,
        edition: card.edition,
        seal: card.seal,
        permaBonus: card.permaBonus,
    });
    return copy;
}

/**
 * @param {Card} card
 * @param {Suit} newSuit
 * @returns {void}
 */
export function changeCardSuit(card, newSuit) {
    if (!card.origSuit) {
        card.origSuit = card.suit;
    }
    card.suit = newSuit;
    card.row = SUIT_ROW[newSuit];
}

/**
 * @param {Card} card
 * @param {number} newRankId
 * @returns {void}
 */
export function changeCardRank(card, newRankId) {
    const r = RANK_BY_ID[newRankId];
    card.rank = r.id;
    card.value = r.value;
    card.label = r.label;
    card.nominal = r.nominal;
    card.faceNominal = r.faceNominal;
    card.col = r.col;
    card.isFace = r.isFace;
}

/**
 * @param {Suit} suitA
 * @param {Suit} suitB
 * @returns {boolean}
 */
export function isSmearedMatch(suitA, suitB) {
    const redA = suitA === "Hearts" || suitA === "Diamonds";
    const redB = suitB === "Hearts" || suitB === "Diamonds";
    return redA === redB;
}

/**
 * Card:is_suit(suit, nil, true) - flush_calc branch (card.lua:4064-4075)
 * @param {Card} card
 * @param {Suit} targetSuit
 * @param {boolean} smeared
 * @returns {boolean}
 */
export function cardIsSuitFlush(card, targetSuit, smeared) {
    if (card.enhancement === "m_stone") return false;
    if (card.enhancement === "m_wild" && !card.debuff) return true;
    return (smeared && isSmearedMatch(card.suit, targetSuit)) || card.suit === targetSuit;
}

/**
 * Card:is_suit(suit) - normal branch (card.lua:4076-4088)
 * @param {Card} card
 * @param {Suit} targetSuit
 * @param {boolean} smeared
 * @returns {boolean}
 */
export function cardIsSuitNormal(card, targetSuit, smeared) {
    if (card.debuff) return false;
    if (card.enhancement === "m_stone") return false;
    if (card.enhancement === "m_wild") return true;
    return (smeared && isSmearedMatch(card.suit, targetSuit)) || card.suit === targetSuit;
}

/**
 * Card:is_suit(suit, true) - bypass_debuff branch (Blind:debuff_card & Flower Pot)
 * @param {Card} card
 * @param {Suit} targetSuit
 * @param {boolean} smeared
 * @returns {boolean}
 */
export function cardIsSuitBypassDebuff(card, targetSuit, smeared) {
    if (card.enhancement === "m_stone") return false;
    if (card.enhancement === "m_wild") return true;
    return (smeared && isSmearedMatch(card.suit, targetSuit)) || card.suit === targetSuit;
}

/**
 * @param {Card} card
 * @param {boolean} pareidolia
 * @returns {boolean}
 */
export function cardIsFaceFromBoss(card, pareidolia) {
    return (card.enhancement !== "m_stone" && card.isFace) || !!pareidolia;
}

/**
 * @param {Card} card
 * @param {boolean} pareidolia
 * @returns {boolean}
 */
export function cardIsFaceNormal(card, pareidolia) {
    if (card.debuff) return false;
    return (card.enhancement !== "m_stone" && card.isFace) || !!pareidolia;
}

/**
 * @param {Card} card
 * @returns {number}
 */
export function cardChipBonus(card) {
    if (card.debuff) return 0;
    let base = card.nominal;
    if (card.enhancement === "m_stone") base = 50;
    else if (card.enhancement === "m_bonus") base += 30;
    return base + (card.permaBonus || 0);
}

/**
 * @param {Card} card
 * @param {boolean} suitMod
 * @returns {number}
 */
export function cardGetNominal(card, suitMod) {
    let mult = suitMod ? 1000.0 : 1.0;
    if (card.enhancement === "m_stone") mult = -1000.0;
    const orig = card.origSuit || card.suit;
    return card.nominal + SUIT_NOMINAL[card.suit] * mult + SUIT_NOMINAL_ORIG[orig] * 0.0001 * mult + card.faceNominal;
}

/**
 * @param {Card[]} cards
 * @param {HandSortMode | string} mode
 * @returns {void}
 */
export function sortCards(cards, mode) {
    const suitMod = mode === "suit";
    cards.sort((a, b) => {
        const na = cardGetNominal(a, suitMod);
        const nb = cardGetNominal(b, suitMod);
        if (nb !== na) return nb - na;
        return a.sortId - b.sortId;
    });
}

// Top-down hand list (globals.lua:487-500)
/** @type {readonly HandType[]} */
export const HAND_LIST = [
    "Flush Five",
    "Flush House",
    "Five of a Kind",
    "Straight Flush",
    "Four of a Kind",
    "Full House",
    "Flush",
    "Straight",
    "Three of a Kind",
    "Two Pair",
    "Pair",
    "High Card",
];

// pairs(G.GAME.hands) order from Windows LuaJIT 2.0.5 (scoring.rs)
/** @type {readonly HandType[]} */
export const HANDS_PAIRS_ORDER = [
    "Flush House",
    "Full House",
    "Flush",
    "Pair",
    "High Card",
    "Straight Flush",
    "Straight",
    "Two Pair",
    "Flush Five",
    "Five of a Kind",
    "Three of a Kind",
    "Four of a Kind",
];

/** @type {Record<HandType, { chips: number, mult: number, lChips: number, lMult: number, secret: boolean }>} */
export const HAND_BASE_VALUES = {
    "Flush Five": { chips: 160, mult: 16, lChips: 50, lMult: 3, secret: true },
    "Flush House": { chips: 140, mult: 14, lChips: 40, lMult: 4, secret: true },
    "Five of a Kind": { chips: 120, mult: 12, lChips: 35, lMult: 3, secret: true },
    "Straight Flush": { chips: 100, mult: 8, lChips: 40, lMult: 4, secret: false },
    "Four of a Kind": { chips: 60, mult: 7, lChips: 30, lMult: 3, secret: false },
    "Full House": { chips: 40, mult: 4, lChips: 25, lMult: 2, secret: false },
    Flush: { chips: 35, mult: 4, lChips: 15, lMult: 2, secret: false },
    Straight: { chips: 30, mult: 4, lChips: 30, lMult: 3, secret: false },
    "Three of a Kind": { chips: 30, mult: 3, lChips: 20, lMult: 2, secret: false },
    "Two Pair": { chips: 20, mult: 2, lChips: 20, lMult: 1, secret: false },
    Pair: { chips: 10, mult: 2, lChips: 15, lMult: 1, secret: false },
    "High Card": { chips: 5, mult: 1, lChips: 10, lMult: 1, secret: false },
};

/**
 * @returns {HandsTable}
 */
export function createHandsTable() {
    /** @type {HandsTable} */
    const tbl = Object.create(null);
    for (let i = 0; i < HAND_LIST.length; i++) {
        const id = HAND_LIST[i];
        const v = HAND_BASE_VALUES[id];
        tbl[id] = {
            id: id,
            level: 1,
            chips: v.chips,
            mult: v.mult,
            lChips: v.lChips,
            lMult: v.lMult,
            played: 0,
            playedThisRound: 0,
            visible: !v.secret,
        };
    }
    return tbl;
}

/**
 * @param {HandsTable} hands
 * @param {HandType} handId
 * @param {number} amount
 * @returns {void}
 */
export function levelUpHand(hands, handId, amount) {
    const row = hands[handId];
    const v = HAND_BASE_VALUES[handId];
    if (!row || !v) return;
    row.level = Math.max(0, row.level + amount);
    row.mult = Math.max(1, v.mult + v.lMult * (row.level - 1));
    row.chips = Math.max(0, v.chips + v.lChips * (row.level - 1));
}

/**
 * @param {HandsTable} hands
 * @returns {HandType[]}
 */
export function visibleHandsInPairsOrder(hands) {
    /** @type {HandType[]} */
    const out = [];
    for (let i = 0; i < HANDS_PAIRS_ORDER.length; i++) {
        const ht = HANDS_PAIRS_ORDER[i];
        if (hands[ht] && hands[ht].visible) out.push(ht);
    }
    return out;
}

/**
 * @param {HandsTable} hands
 * @returns {HandType}
 */
export function mostPlayedPokerHand(hands) {
    /** @type {HandType} */
    let best = "High Card";
    let bestPlayed = -1;
    for (let i = 0; i < HANDS_PAIRS_ORDER.length; i++) {
        const ht = HANDS_PAIRS_ORDER[i];
        const played = hands[ht].played;
        if (played >= bestPlayed) {
            bestPlayed = played;
            best = ht;
        }
    }
    return best;
}
