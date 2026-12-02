// Shared Joker instance builders, cost/edition helpers, lookup tables, and hints.

import { HANDS_PAIRS_ORDER } from "../cards.js";
import { JOKER_BY_ID } from "../items_data.js";

/** @typedef {import("../contracts.js").Suit} Suit */
/** @typedef {import("../contracts.js").HandType} HandType */
/** @typedef {import("../contracts.js").HandsTable} HandsTable */
/** @typedef {import("../contracts.js").JokerEdition} JokerEdition */
/** @typedef {import("../contracts.js").JokerInstanceOpts} JokerInstanceOpts */
/** @typedef {import("../contracts.js").JokerInstance} JokerInstance */
/** @typedef {import("../contracts.js").JokerState} JokerState */
/** @typedef {import("../contracts.js").RngState} RngState */
/** @typedef {import("../contracts.js").BalatroRun} BalatroRun */

/**
 * @param {string} jokerId
 * @param {number} sortId
 * @param {JokerInstanceOpts} [opts]
 * @returns {JokerInstance}
 */
export function createJokerInstance(jokerId, sortId, opts) {
    const o = opts || {};
    const meta = JOKER_BY_ID[jokerId];
    /** @type {JokerState} */
    const state = {
        mult: 0,
        chips: 0,
        xMult: 1.0,
        extra: 0,
        toDoHand: o.toDoHand || "High Card",
    };
    if (jokerId === "j_popcorn") state.mult = 20;
    else if (jokerId === "j_ice_cream") state.chips = 100;
    else if (jokerId === "j_selzer") state.extra = 10;
    else if (jokerId === "j_ramen" || jokerId === "j_duo" || jokerId === "j_tribe") state.xMult = 2.0;
    else if (jokerId === "j_trio" || jokerId === "j_order") state.xMult = 3.0;
    else if (jokerId === "j_family") state.xMult = 4.0;
    else if (jokerId === "j_turtle_bean") state.extra = 5;
    else if (jokerId === "j_rocket") state.extra = 1;
    else if (jokerId === "j_yorick") state.extra = 23;
    else if (jokerId === "j_caino") state.extra = 1.0;
    else if (jokerId === "j_invisible") state.extra = 0;

    return {
        uid: sortId,
        sortId: sortId,
        id: meta.id,
        name: meta.name,
        rarity: meta.rarity,
        cost: meta.cost,
        gx: meta.gx,
        gy: meta.gy,
        edition: o.edition || null, // null | "foil" | "holo" | "polychrome" | "negative"
        eternal: !!o.eternal,
        perishTally: o.perishTally !== undefined ? o.perishTally : null, // null | 0..5
        rental: !!o.rental,
        pinned: !!o.pinned,
        extraValue: o.extraValue || 0,
        debuffed: !!o.debuffed,
        flipped: !!o.flipped,
        handsAtCreate: o.handsAtCreate || 0,
        state: state,
        popScale: 0,
    };
}

/**
 * @param {JokerEdition | null | undefined} edition
 * @returns {number}
 */
export function editionExtraCost(edition) {
    if (edition === "holo") return 3;
    if (edition === "foil") return 2;
    if (edition === "polychrome" || edition === "negative") return 5;
    return 0;
}

/**
 * @param {number} baseCost
 * @param {JokerEdition | null | undefined} edition
 * @param {number} discountPercent
 * @param {boolean} couponed
 * @returns {number}
 */
export function itemBuyCost(baseCost, edition, discountPercent, couponed) {
    if (couponed) return 0;
    const raw = ((baseCost + editionExtraCost(edition) + 0.5) * (100 - (discountPercent || 0))) / 100.0;
    return Math.max(1, Math.floor(raw));
}

/**
 * @param {number} baseCost
 * @param {JokerEdition | null | undefined} edition
 * @param {number} discountPercent
 * @param {number} extraValue
 * @returns {number}
 */
export function itemSellCost(baseCost, edition, discountPercent, extraValue) {
    const cost = itemBuyCost(baseCost, edition, discountPercent, false);
    return Math.max(1, Math.floor(cost / 2)) + (extraValue || 0);
}

/**
 * @param {JokerInstance} j
 * @param {number} discountPercent
 * @returns {number}
 */
export function jokerSellCost(j, discountPercent) {
    if (j.rental) return 1 + (j.extraValue || 0);
    return itemSellCost(JOKER_BY_ID[j.id].cost, j.edition, discountPercent, j.extraValue);
}

/**
 * @param {JokerEdition | string | null | undefined} edition
 * @returns {{ chips: number, mult: number, xMult: number }}
 */
export function editionScoringMods(edition) {
    if (edition === "foil") return { chips: 50, mult: 0, xMult: 0 };
    if (edition === "holo") return { chips: 0, mult: 10, xMult: 0 };
    if (edition === "polychrome") return { chips: 0, mult: 0, xMult: 1.5 };
    return { chips: 0, mult: 0, xMult: 0 };
}

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {string} id
 * @returns {boolean}
 */
export function findJoker(jokers, id) {
    for (let i = 0; i < jokers.length; i++) {
        if (jokers[i].id === id && !jokers[i].debuffed) return true;
    }
    return false;
}

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {number} startIdx
 * @returns {{ idx: number, blueprint: boolean } | null}
 */
export function resolveEffectiveJoker(jokers, startIdx) {
    let idx = startIdx;
    let depth = 0;
    let blueprint = false;
    while (true) {
        const j = jokers[idx];
        if (!j || j.debuffed) return null;
        if (j.id === "j_blueprint") {
            if (idx + 1 >= jokers.length) return null;
            depth++;
            if (depth > jokers.length + 1) return null;
            blueprint = true;
            idx = idx + 1;
        } else if (j.id === "j_brainstorm") {
            if (idx === 0) return null;
            depth++;
            if (depth > jokers.length + 1) return null;
            blueprint = true;
            idx = 0;
        } else {
            return { idx, blueprint };
        }
    }
}

/**
 * @param {RngState} rng
 * @param {HandsTable} handsTable
 * @param {HandType | null} oldHand
 * @param {number | null} [sortId]
 * @returns {HandType}
 */
export function rollToDoHand(rng, handsTable, oldHand, sortId = null) {
    /** @type {HandType[]} */
    const pool = [];
    for (let i = 0; i < HANDS_PAIRS_ORDER.length; i++) {
        const ht = HANDS_PAIRS_ORDER[i];
        if (handsTable[ht] && handsTable[ht].visible) pool.push(ht);
    }
    if (pool.length === 0) return "High Card";
    while (true) {
        const idx = rng.randomRange("to_do", 1, pool.length) - 1;
        const pick = pool[idx];
        if (pick !== oldHand || pool.length === 1) {
            if (sortId !== null && rng.picks) {
                return rng.picks.decide({ kind: "todo_create", sort_id: sortId }, pick, pool);
            }
            return pick;
        }
    }
}

/** @type {Record<string, HandType>} */
export const JOKER_TYPED_HAND = {
    j_jolly: "Pair",
    j_sly: "Pair",
    j_duo: "Pair",
    j_zany: "Three of a Kind",
    j_wily: "Three of a Kind",
    j_trio: "Three of a Kind",
    j_mad: "Two Pair",
    j_clever: "Two Pair",
    j_crazy: "Straight",
    j_devious: "Straight",
    j_order: "Straight",
    j_droll: "Flush",
    j_crafty: "Flush",
    j_tribe: "Flush",
    j_family: "Four of a Kind",
};

/** @type {Record<string, number>} */
export const JOKER_T_MULT = { j_jolly: 8, j_zany: 12, j_mad: 10, j_crazy: 12, j_droll: 10 };
/** @type {Record<string, number>} */
export const JOKER_T_CHIPS = { j_sly: 50, j_wily: 100, j_clever: 80, j_devious: 100, j_crafty: 80 };
/** @type {Record<string, Suit>} */
export const JOKER_SUIT_MULT = {
    j_greedy_joker: "Diamonds",
    j_lusty_joker: "Hearts",
    j_wrathful_joker: "Spades",
    j_gluttenous_joker: "Clubs",
};

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {number} count
 * @returns {void}
 */
export function applyPlayingCardsAdded(jokers, count) {
    if (count <= 0) return;
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        if (jokers[res.idx].id === "j_hologram" && !res.blueprint) {
            jokers[res.idx].state.xMult += 0.25 * count;
        }
    }
}

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {number} ownIdx
 * @param {number} discountPercent
 * @returns {number}
 */
export function swashbucklerMult(jokers, ownIdx, discountPercent) {
    let sum = 0;
    for (let i = 0; i < jokers.length; i++) {
        if (i !== ownIdx) sum += jokerSellCost(jokers[i], discountPercent);
    }
    return sum;
}

/**
 * @param {JokerInstance | null | undefined} j
 * @param {BalatroRun | null | undefined} run
 * @returns {string}
 */
export function getJokerDynamicHint(j, run) {
    if (!j) return "";
    const s = j.state;
    if (j.id === "j_todo_list") return "Hand: " + s.toDoHand;
    if (j.id === "j_stencil" && run) {
        let st = 0;
        for (let i = 0; i < run.jokers.length; i++) if (run.jokers[i].id === "j_stencil") st++;
        const x = Math.max(1, run.jokerSlots - run.jokers.length + st);
        return "X" + x + " Mult";
    }
    if (j.id === "j_throwback" && run) return "X" + (1 + run.skips * 0.25).toFixed(2) + " Mult";
    if (j.id === "j_swashbuckler" && run) {
        const idx = run.jokers.indexOf(j);
        return "+" + swashbucklerMult(run.jokers, idx, run.discountPercent || 0) + " Mult";
    }
    if (j.id === "j_invisible") return Math.floor(s.extra) + "/2 rounds";
    if (j.id === "j_yorick") return Math.floor(s.extra) + " discards left (X" + s.xMult + ")";
    if (j.id === "j_caino") return "X" + s.extra.toFixed(1) + " Mult";
    if (j.id === "j_rocket") return "+$" + Math.floor(s.extra);
    if (j.id === "j_turtle_bean") return "+" + Math.floor(s.extra) + " hand size";
    if (j.id === "j_selzer") return Math.floor(s.extra) + " hands left";
    if (j.id === "j_loyalty_card" && run) {
        const n = (run.handsPlayedTotal || 0) - j.handsAtCreate;
        const rem = (((4 - n) % 6) + 6) % 6;
        return rem === 0 ? "Active next!" : rem + " hands left";
    }
    if (j.id === "j_idol" && run) return run.idolRank + " of " + run.idolSuit;
    if (j.id === "j_mail" && run) return "Rank: " + run.mailCardId;
    if (j.id === "j_ancient" && run && run.ancientSuit) return "Suit: " + run.ancientSuit;
    if (j.id === "j_castle" && run) return "+" + s.chips + " Chips (" + run.castleSuit + ")";
    if (s.xMult > 1.0 && !JOKER_TYPED_HAND[j.id]) return "X" + Number(s.xMult.toFixed(2)) + " Mult";
    if (s.mult > 0) return "+" + s.mult + " Mult";
    if (s.chips > 0) return "+" + s.chips + " Chips";
    return "";
}
