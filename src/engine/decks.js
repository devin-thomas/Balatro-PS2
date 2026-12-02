// The 15 decks: starting parameters and deck construction (decks.rs).

import { cardFrontFromIndex, makeCard, changeCardSuit } from "./cards.js";
import { DECK_BY_ID } from "./items_data.js";

/** @typedef {import("./contracts.js").Suit} Suit */
/** @typedef {import("./contracts.js").CardFront} CardFront */
/** @typedef {import("./contracts.js").Card} Card */
/** @typedef {import("./contracts.js").DeckStartingParams} DeckStartingParams */
/** @typedef {import("./contracts.js").RngState} RngState */

/**
 * @param {string} deckKey
 * @returns {DeckStartingParams}
 */
export function startingParams(deckKey) {
    const def = DECK_BY_ID[deckKey] || DECK_BY_ID["b_red"];
    const c = def.config || {};
    /** @type {DeckStartingParams} */
    const p = {
        dollars: 4,
        handSize: 8,
        discards: 3,
        hands: 4,
        rerollCost: 5,
        jokerSlots: 5,
        consumableSlots: 2,
        anteScaling: 1.0,
        noFaces: false,
        erratic: false,
        noInterest: false,
        moneyPerHand: 1,
        moneyPerDiscard: 0,
        spectralRate: 0,
        vouchers: [],
        consumables: [],
        checkered: !!c.checkered,
        anaglyph: !!c.anaglyph,
        plasma: !!c.plasma,
    };
    if (c.hands !== undefined) p.hands += c.hands;
    if (c.dollars !== undefined) p.dollars += c.dollars;
    if (c.remove_faces) p.noFaces = true;
    if (c.spectral_rate !== undefined) p.spectralRate = c.spectral_rate;
    if (c.discards !== undefined) p.discards += c.discards;
    if (c.randomize_rank_suit) p.erratic = true;
    if (c.joker_slot !== undefined) p.jokerSlots += c.joker_slot;
    if (c.hand_size !== undefined) p.handSize += c.hand_size;
    if (c.ante_scaling !== undefined) p.anteScaling = c.ante_scaling;
    if (c.consumable_slot !== undefined) p.consumableSlots += c.consumable_slot;
    if (c.no_interest) p.noInterest = true;
    if (c.extra_hand_bonus !== undefined) p.moneyPerHand = c.extra_hand_bonus;
    if (c.extra_discard_bonus !== undefined) p.moneyPerDiscard = c.extra_discard_bonus;
    if (c.voucher) p.vouchers.push(c.voucher);
    if (c.vouchers) {
        for (let i = 0; i < c.vouchers.length; i++) p.vouchers.push(c.vouchers[i]);
    }
    if (c.consumables) {
        for (let i = 0; i < c.consumables.length; i++) p.consumables.push(c.consumables[i]);
    }
    return p;
}

/** @type {Record<Suit, number>} */
const SUIT_ORDER = { Clubs: 0, Diamonds: 1, Hearts: 2, Spades: 3 };
/** @type {Record<number, number>} */
const RANK_CHAR_ORDER = { 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 14: 10, 11: 11, 13: 12, 12: 13, 10: 14 };

/**
 * @param {DeckStartingParams} params
 * @param {RngState} rng
 * @returns {Card[]}
 */
export function buildDeck(params, rng) {
    /** @type {CardFront[]} */
    const protos = [];
    for (let k = 0; k < 52; k++) {
        let front = cardFrontFromIndex(k);
        if (params.erratic) {
            const idx = rng.randomRange("erratic", 1, 52) - 1;
            front = cardFrontFromIndex(idx);
        }
        if (params.noFaces && front.rank >= 11 && front.rank <= 13) {
            continue;
        }
        protos.push(front);
    }
    protos.sort((a, b) => {
        const sa = SUIT_ORDER[a.suit];
        const sb = SUIT_ORDER[b.suit];
        if (sa !== sb) return sa - sb;
        return RANK_CHAR_ORDER[a.rank] - RANK_CHAR_ORDER[b.rank];
    });
    /** @type {Card[]} */
    const cards = [];
    for (let i = 0; i < protos.length; i++) {
        const card = makeCard(protos[i].rank, protos[i].suit, i + 1);
        if (params.checkered) {
            if (card.suit === "Clubs") changeCardSuit(card, "Spades");
            else if (card.suit === "Diamonds") changeCardSuit(card, "Hearts");
        }
        cards.push(card);
    }
    return cards;
}
