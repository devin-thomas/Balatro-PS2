// Pool culling, resampling, edition polling, and booster pack selection (sim/core/src/items.rs).

import {
    JOKER_DEFS,
    TAROT_DEFS,
    PLANET_DEFS,
    SPECTRAL_DEFS,
    VOUCHER_DEFS,
    TAG_DEFS,
    BOOSTER_DEFS,
    ENHANCED_POOL,
    CONSUMABLE_BY_ID,
} from "./items_data.js";

/** @typedef {import("./contracts.js").BoosterDef} BoosterDef */
/** @typedef {import("./contracts.js").HandType} HandType */
/** @typedef {import("./contracts.js").JokerEdition} JokerEdition */
/** @typedef {import("./contracts.js").PoolSpec} PoolSpec */
/** @typedef {import("./contracts.js").RngState} RngState */
/** @typedef {import("./contracts.js").BalatroRun} BalatroRun */

/**
 * @param {RngState} rng
 * @param {string} key
 * @param {number} len
 * @returns {number}
 */
export function elementIndex(rng, key, len) {
    return rng.randomRange(key, 1, len) - 1;
}

/**
 * @param {RngState} rng
 * @param {readonly string[]} pool
 * @param {string} poolKey
 * @returns {string}
 */
export function poolDraw(rng, pool, poolKey) {
    let center = pool[elementIndex(rng, poolKey, pool.length)];
    let it = 1;
    while (center === "UNAVAILABLE") {
        it += 1;
        center = pool[elementIndex(rng, poolKey + "_resample" + it, pool.length)];
    }
    return center;
}

/**
 * @param {RngState} rng
 * @param {string} key
 * @param {number} mod
 * @param {boolean} noNeg
 * @param {boolean} guaranteed
 * @param {number} editionRate
 * @returns {JokerEdition | null}
 */
export function pollEdition(rng, key, mod, noNeg, guaranteed, editionRate) {
    const poll = rng.random(key);
    const rate = editionRate || 1.0;
    const m = mod || 1.0;
    if (guaranteed) {
        if (poll > 1.0 - 0.003 * 25.0 && !noNeg) return "negative";
        if (poll > 1.0 - 0.006 * 25.0) return "polychrome";
        if (poll > 1.0 - 0.02 * 25.0) return "holo";
        if (poll > 1.0 - 0.04 * 25.0) return "foil";
        return null;
    }
    if (poll > 1.0 - 0.003 * m && !noNeg) return "negative";
    if (poll > 1.0 - 0.006 * rate * m) return "polychrome";
    if (poll > 1.0 - 0.02 * rate * m) return "holo";
    if (poll > 1.0 - 0.04 * rate * m) return "foil";
    return null;
}

/**
 * @param {RngState} rng
 * @param {string} key
 * @param {number} ante
 * @param {Record<string, boolean> | null | undefined} bannedKeys
 * @returns {BoosterDef}
 */
export function getPackRoll(rng, key, ante, bannedKeys) {
    let cume = 0.0;
    /** @type {BoosterDef[]} */
    const eligible = [];
    for (let i = 0; i < BOOSTER_DEFS.length; i++) {
        const b = BOOSTER_DEFS[i];
        if (bannedKeys && bannedKeys[b.id]) continue;
        eligible.push(b);
        cume += b.weight;
    }
    if (eligible.length === 0) return BOOSTER_DEFS[0];
    const poll = rng.random(key + ante) * cume;
    let it = 0.0;
    for (let i = 0; i < eligible.length; i++) {
        const b = eligible[i];
        it += b.weight;
        if (it >= poll && it - b.weight <= poll) return b;
    }
    return eligible[eligible.length - 1];
}

/**
 * @param {BalatroRun} run
 * @param {string} gate
 * @returns {boolean}
 */
function hasEnhancementInRun(run, gate) {
    const lists = [run.deck, run.hand, run.discardPile];
    for (let a = 0; a < lists.length; a++) {
        const arr = lists[a];
        for (let i = 0; i < arr.length; i++) {
            if (arr[i].enhancement === gate) return true;
        }
    }
    return false;
}

/**
 * @param {BalatroRun} run
 * @param {string} key
 * @param {boolean} showman
 * @returns {boolean}
 */
function isUsed(run, key, showman) {
    return !showman && (run.usedKeys[key] || 0) > 0;
}

/**
 * @param {BalatroRun} run
 * @param {PoolSpec} spec
 * @returns {{ pool: string[], poolKey: string }}
 */
export function getCurrentPool(run, spec) {
    /** @type {string[]} */
    const pool = [];
    let poolSize = 0;
    const showman = !!run.showmanOwned();
    const banned = run.bannedKeys || null;
    const unlocked = run.unlockedKeys || null;

    /**
     * @param {string} key
     * @param {boolean} add
     * @returns {void}
     */
    function push(key, add) {
        if (add) {
            pool.push(key);
            poolSize++;
        } else {
            pool.push("UNAVAILABLE");
        }
    }

    let poolKey = "";
    let fallback = "j_joker";
    let legendary = false;

    if (spec.type === "Joker") {
        legendary = !!spec.legendary;
        let r = 1;
        if (legendary) {
            r = 4;
        } else {
            const poll =
                spec.rarity !== null && spec.rarity !== undefined
                    ? spec.rarity
                    : run.rng.random("rarity" + run.ante + (spec.append || ""));
            if (poll > 0.95) r = 3;
            else if (poll > 0.7) r = 2;
            else r = 1;
        }
        for (let i = 0; i < JOKER_DEFS.length; i++) {
            const m = JOKER_DEFS[i];
            if (m.rarity !== r) continue;
            let add = !isUsed(run, m.id, showman);
            if (add && banned && banned[m.id]) add = false;
            if (add && !legendary && unlocked && !unlocked[m.id]) add = false;
            if (add && m.enhancementGate) {
                add = hasEnhancementInRun(run, m.enhancementGate);
            }
            if (m.noPoolFlag && run.poolFlags[m.noPoolFlag]) add = false;
            if (m.yesPoolFlag && !run.poolFlags[m.yesPoolFlag]) add = false;
            push(m.id, add);
        }
        const app = legendary ? "" : spec.append || "";
        poolKey = "Joker" + r + app;
        fallback = "j_joker";
    } else if (spec.type === "Consumable") {
        const set = spec.set || "Tarot";
        if (set === "Tarot") {
            for (let i = 0; i < TAROT_DEFS.length; i++) {
                const id = TAROT_DEFS[i].id;
                push(id, (!banned || !banned[id]) && !isUsed(run, id, showman));
            }
            fallback = "c_strength";
        } else if (set === "Planet") {
            for (let i = 0; i < PLANET_DEFS.length; i++) {
                const m = PLANET_DEFS[i];
                let add = (!banned || !banned[m.id]) && !isUsed(run, m.id, showman);
                if (add && m.softlock && m.handType) {
                    const row = run.hands[m.handType];
                    add = !!(row && row.played > 0);
                }
                push(m.id, add);
            }
            fallback = "c_pluto";
        } else {
            for (let i = 0; i < SPECTRAL_DEFS.length; i++) {
                const m = SPECTRAL_DEFS[i];
                push(m.id, !m.hidden && (!banned || !banned[m.id]) && !isUsed(run, m.id, showman));
            }
            fallback = "c_incantation";
        }
        poolKey = set + (spec.append || "");
    } else if (spec.type === "Voucher") {
        const shopVouchers = run.shop && run.shop.vouchers ? run.shop.vouchers.map((v) => v.id) : [];
        for (let i = 0; i < VOUCHER_DEFS.length; i++) {
            const m = VOUCHER_DEFS[i];
            let add = !isUsed(run, m.id, showman) && !run.usedVouchers[m.id];
            if (add && banned && banned[m.id]) add = false;
            if (add && unlocked && !unlocked[m.id]) add = false;
            if (add && m.requires) {
                add = !!run.usedVouchers[m.requires];
            }
            if (add && shopVouchers.indexOf(m.id) !== -1) {
                add = false;
            }
            push(m.id, add);
        }
        poolKey = "Voucher";
        fallback = "v_blank";
    } else if (spec.type === "Tag") {
        for (let i = 0; i < TAG_DEFS.length; i++) {
            const m = TAG_DEFS[i];
            const add = (!m.minAnte || m.minAnte <= run.ante) && (!banned || !banned[m.id]);
            push(m.id, add);
        }
        poolKey = "Tag";
        fallback = "tag_handy";
    } else if (spec.type === "Enhanced") {
        for (let i = 0; i < ENHANCED_POOL.length; i++) {
            push(ENHANCED_POOL[i], true);
        }
        poolKey = "Enhanced" + (spec.append || "");
        fallback = "m_bonus";
    }

    const finalPool = poolSize === 0 ? [fallback] : pool;
    const finalKey = legendary ? poolKey : poolKey + run.ante;
    return { pool: finalPool, poolKey: finalKey };
}

/**
 * @param {BalatroRun} run
 * @param {PoolSpec} spec
 * @returns {string}
 */
export function rollFromPool(run, spec) {
    const { pool, poolKey } = getCurrentPool(run, spec);
    return poolDraw(run.rng, pool, poolKey);
}

/**
 * @param {HandType} handType
 * @returns {string}
 */
export function planetForHand(handType) {
    for (let i = 0; i < PLANET_DEFS.length; i++) {
        if (PLANET_DEFS[i].handType === handType) return PLANET_DEFS[i].id;
    }
    return "c_pluto";
}

/**
 * @param {string} key
 * @returns {HandType | null}
 */
export function handForPlanet(key) {
    const m = CONSUMABLE_BY_ID[key];
    return m && m.handType ? m.handType : null;
}
