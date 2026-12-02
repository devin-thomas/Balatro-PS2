// The 8 stakes (White -> Gold) and blind ante scaling tables (stakes.rs, blinds.rs).

/** @typedef {import("./contracts.js").StakeModifiers} StakeModifiers */

/**
 * @param {number} stakeLevel
 * @returns {StakeModifiers}
 */
export function getStakeModifiers(stakeLevel) {
    const lv = Math.max(1, Math.min(8, stakeLevel || 1));
    return {
        level: lv,
        noSmallBlindReward: lv >= 2,
        scaling: lv >= 6 ? 3 : lv >= 3 ? 2 : 1,
        eternalsInShop: lv >= 4,
        discardsPenalty: lv >= 5 ? 1 : 0,
        perishablesInShop: lv >= 7,
        rentalsInShop: lv >= 8,
    };
}

export const PERISHABLE_ROUNDS = 5;
export const RENTAL_RATE = 3;

/** @type {readonly (readonly number[])[]} */
const BLIND_AMOUNTS = [
    [300, 800, 2000, 5000, 11000, 20000, 35000, 50000],
    [300, 900, 2600, 8000, 20000, 36000, 60000, 100000],
    [300, 1000, 3200, 9000, 25000, 60000, 110000, 200000],
];

/**
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
function luaFmod(a, b) {
    return a - Math.floor(a / b) * b;
}

/**
 * @param {number} ante
 * @param {number} scaling
 * @returns {number}
 */
export function getBlindAmountAt(ante, scaling) {
    const idx = Math.max(1, Math.min(3, scaling || 1)) - 1;
    const amounts = BLIND_AMOUNTS[idx];
    if (ante < 1) return 100;
    if (ante <= 8) return amounts[ante - 1];
    const k = 0.75;
    const a = amounts[7];
    const b = 1.6;
    const c = ante - 8;
    const d = 1.0 + 0.2 * c;
    let amount = Math.floor(a * Math.pow(b + Math.pow(k * c, d), c));
    const mag = Math.pow(10, Math.floor(Math.log10(amount) - 1));
    amount -= luaFmod(amount, mag);
    return amount;
}
