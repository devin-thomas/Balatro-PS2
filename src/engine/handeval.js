// Poker-hand evaluator ported verbatim from sim/core/src/handeval.rs (misc_functions.lua:376-621).

import { SUITS, HAND_LIST, cardIsSuitFlush, cardGetNominal } from "./cards.js";

/** @typedef {import("./contracts.js").Card} Card */
/** @typedef {import("./contracts.js").EvalMods} EvalMods */
/** @typedef {import("./contracts.js").HandType} HandType */
/** @typedef {import("./contracts.js").PokerHandEval} PokerHandEval */
/** @typedef {import("./contracts.js").PokerHandInfo} PokerHandInfo */

/**
 * @param {Card} card
 * @returns {number | null}
 */
function getCardEvalId(card) {
    if (card.enhancement === "m_stone") return null;
    return card.rank;
}

/**
 * @param {number} num
 * @param {readonly Card[]} hand
 * @returns {number[][]}
 */
export function getXSame(num, hand) {
    /** @type {number[][]} */
    const vals = [];
    for (let i = 0; i <= 14; i++) vals.push([]);
    for (let i = hand.length - 1; i >= 0; i--) {
        const idI = getCardEvalId(hand[i]);
        if (idI === null) continue;
        const curr = [i];
        for (let j = 0; j < hand.length; j++) {
            if (i !== j && getCardEvalId(hand[j]) === idI) {
                curr.push(j);
            }
        }
        if (curr.length === num) {
            vals[idI] = curr;
        }
    }
    /** @type {number[][]} */
    const ret = [];
    for (let i = vals.length - 1; i >= 1; i--) {
        if (vals[i].length > 0) {
            ret.push(vals[i]);
        }
    }
    return ret;
}

/**
 * @param {readonly Card[]} hand
 * @param {EvalMods} [mods]
 * @returns {number[][]}
 */
export function getFlush(hand, mods) {
    const fourFingers = !!(mods && mods.fourFingers);
    const smeared = !!(mods && mods.smeared);
    const need = 5 - (fourFingers ? 1 : 0);
    if (hand.length > 5 || hand.length < need) return [];
    for (let s = 0; s < SUITS.length; s++) {
        const suit = SUITS[s];
        /** @type {number[]} */
        const t = [];
        for (let i = 0; i < hand.length; i++) {
            if (cardIsSuitFlush(hand[i], suit, smeared)) {
                t.push(i);
            }
        }
        if (t.length >= need) return [t];
    }
    return [];
}

/**
 * @param {readonly Card[]} hand
 * @param {EvalMods} [mods]
 * @returns {number[][]}
 */
export function getStraight(hand, mods) {
    const fourFingers = !!(mods && mods.fourFingers);
    const canSkip = !!(mods && mods.shortcut);
    const need = 5 - (fourFingers ? 1 : 0);
    if (hand.length > 5 || hand.length < need) return [];

    /** @type {number[][]} */
    const ids = [];
    for (let i = 0; i <= 14; i++) ids.push([]);
    for (let i = 0; i < hand.length; i++) {
        const id = getCardEvalId(hand[i]);
        if (id !== null && id > 1 && id < 15) {
            ids[id].push(i);
        }
    }

    /** @type {number[]} */
    let t = [];
    let straightLength = 0;
    let straight = false;
    let skippedRank = false;

    for (let j = 1; j <= 14; j++) {
        const probe = j === 1 ? 14 : j;
        if (ids[probe].length > 0) {
            straightLength += 1;
            skippedRank = false;
            for (let k = 0; k < ids[probe].length; k++) {
                t.push(ids[probe][k]);
            }
        } else if (canSkip && !skippedRank && j !== 14) {
            skippedRank = true;
        } else {
            straightLength = 0;
            skippedRank = false;
            if (!straight) t = [];
            if (straight) break;
        }
        if (straightLength >= need) straight = true;
    }

    if (!straight) return [];
    return [t];
}

/**
 * @param {readonly Card[]} hand
 * @returns {number[][]}
 */
export function getHighest(hand) {
    let highest = -1;
    for (let i = 0; i < hand.length; i++) {
        if (highest < 0) {
            highest = i;
        } else {
            const a = cardGetNominal(hand[i], false);
            const b = cardGetNominal(hand[highest], false);
            if (a > b || (a === b && hand[i].sortId < hand[highest].sortId)) {
                highest = i;
            }
        }
    }
    return highest >= 0 && hand.length > 0 ? [[highest]] : [];
}

/**
 * @param {readonly Card[]} hand
 * @param {EvalMods} [mods]
 * @returns {PokerHandEval}
 */
export function evaluatePokerHand(hand, mods) {
    const five = getXSame(5, hand);
    const four = getXSame(4, hand);
    const three = getXSame(3, hand);
    const two = getXSame(2, hand);
    const flush = getFlush(hand, mods);
    const straight = getStraight(hand, mods);
    const highest = getHighest(hand);

    /** @type {Record<string, number[][]>} */
    const results = Object.create(null);
    for (let i = 0; i < HAND_LIST.length; i++) results[HAND_LIST[i]] = [];
    /** @type {HandType | null} */
    let top = null;

    /**
     * @param {HandType} ht
     * @param {number[][]} groups
     * @returns {void}
     */
    function setGroup(ht, groups) {
        if (groups.length > 0 && top === null) top = ht;
        results[ht] = groups;
    }

    if (five.length > 0 && flush.length > 0) setGroup("Flush Five", five.slice());
    if (three.length > 0 && two.length > 0 && flush.length > 0) {
        setGroup("Flush House", [three[0].concat(two[0])]);
    }
    if (five.length > 0) setGroup("Five of a Kind", five.slice());
    if (flush.length > 0 && straight.length > 0) {
        const ret = flush[0].slice();
        for (let i = 0; i < straight[0].length; i++) {
            const v = straight[0][i];
            if (ret.indexOf(v) === -1) ret.push(v);
        }
        setGroup("Straight Flush", [ret]);
    }
    if (four.length > 0) setGroup("Four of a Kind", four.slice());
    if (three.length > 0 && two.length > 0) {
        setGroup("Full House", [three[0].concat(two[0])]);
    }
    if (flush.length > 0) setGroup("Flush", flush.slice());
    if (straight.length > 0) setGroup("Straight", straight.slice());
    if (three.length > 0) setGroup("Three of a Kind", three.slice());
    if (two.length === 2 || (three.length === 1 && two.length === 1)) {
        const a = two[0];
        const b = two.length >= 2 ? two[1] : three[0];
        setGroup("Two Pair", [a.concat(b)]);
    }
    if (two.length > 0) setGroup("Pair", two.slice());
    if (highest.length > 0) setGroup("High Card", highest);

    if (results["Five of a Kind"].length > 0) {
        results["Four of a Kind"] = results["Five of a Kind"].slice(0, 4);
    }
    if (results["Four of a Kind"].length > 0) {
        results["Three of a Kind"] = results["Four of a Kind"].slice(0, 3);
    }
    if (results["Three of a Kind"].length > 0) {
        results["Pair"] = results["Three of a Kind"].slice(0, 2);
    }

    return { top, results };
}

/**
 * @param {readonly Card[]} hand
 * @param {EvalMods} [mods]
 * @returns {PokerHandInfo}
 */
export function getPokerHandInfo(hand, mods) {
    const pokerHands = evaluatePokerHand(hand, mods);
    for (let i = 0; i < HAND_LIST.length; i++) {
        const ht = HAND_LIST[i];
        if (pokerHands.results[ht].length > 0) {
            return {
                handType: ht,
                scoring: pokerHands.results[ht][0].slice(),
                pokerHands,
            };
        }
    }
    return { handType: "High Card", scoring: [], pokerHands };
}
