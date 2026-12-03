// Tag application, Voucher/Tag rolls, item creation, and shop pricing helpers.

import { JOKER_BY_ID, CONSUMABLE_BY_ID, VOUCHER_BY_ID, BOOSTER_BY_ID } from "./items_data.js";
import { rollFromPool, pollEdition, getCurrentPool, poolDraw } from "./pools.js";
import { createJokerInstance, itemBuyCost, itemSellCost, rollToDoHand } from "./jokers.js";
import { PERISHABLE_ROUNDS, getStakeModifiers } from "./stakes.js";
/** @typedef {import("./contracts.js").HandType} HandType */
/** @typedef {import("./contracts.js").ConsumableSet} ConsumableSet */
/** @typedef {import("./contracts.js").JokerInstance} JokerInstance */
/** @typedef {import("./contracts.js").ConsumableInstance} ConsumableInstance */
/** @typedef {import("./contracts.js").ShopItemOffer} ShopItemOffer */
/** @typedef {import("./contracts.js").PackOffer} PackOffer */
/** @typedef {import("./contracts.js").TagInstance} TagInstance */
/** @typedef {import("./contracts.js").BalatroRun} BalatroRun */

/**
 * @param {string} key
 * @returns {number}
 */
export function baseCenterCost(key) {
    if (JOKER_BY_ID[key]) return JOKER_BY_ID[key].cost;
    if (CONSUMABLE_BY_ID[key]) return CONSUMABLE_BY_ID[key].cost;
    if (VOUCHER_BY_ID[key]) return VOUCHER_BY_ID[key].cost;
    if (BOOSTER_BY_ID[key]) return BOOSTER_BY_ID[key].cost;
    return 1;
}

/**
 * @param {BalatroRun} run
 * @param {ConsumableSet} set
 * @param {string} append
 * @param {boolean} soulable
 * @returns {string}
 */
export function createConsumableKey(run, set, append, soulable) {
    /** @type {string | null} */
    let forced = null;
    if (soulable) {
        const soulKey = "soul_" + set + run.ante;
        if (
            (set === "Tarot" || set === "Spectral") &&
            !(run.bannedKeys && run.bannedKeys["c_soul"]) &&
            !run.usedKeys["c_soul"] &&
            run.rng.random(soulKey) > 0.997
        ) {
            forced = "c_soul";
        }
        if (
            (set === "Planet" || set === "Spectral") &&
            !(run.bannedKeys && run.bannedKeys["c_black_hole"]) &&
            !run.usedKeys["c_black_hole"] &&
            run.rng.random(soulKey) > 0.997
        ) {
            forced = "c_black_hole";
        }
    }
    if (forced) return forced;
    return rollFromPool(run, { type: "Consumable", set, append });
}

/**
 * @param {BalatroRun} run
 * @param {number | null} rarity
 * @param {boolean} legendary
 * @param {string} append
 * @param {string} area
 * @returns {JokerInstance}
 */
export function createJokerForRun(run, rarity, legendary, append, area) {
    const key = rollFromPool(run, { type: "Joker", rarity, legendary, append });
    const meta = JOKER_BY_ID[key];
    const sortId = run.nextSortId();
    run.addUsed(key);

    /** @type {HandType} */
    let toDoHand = "High Card";
    if (key === "j_todo_list") {
        toDoHand = rollToDoHand(run.rng, run.hands, null, sortId);
    }

    let eternal = false;
    /** @type {number | null} */
    let perishTally = null;
    let rental = false;

    if (area === "Shop" || area === "Pack") {
        const pollKey = (area === "Pack" ? "packetper" : "etperpoll") + run.ante;
        const rentalKey = (area === "Pack" ? "packssjr" : "ssjr") + run.ante;
        const mods = getStakeModifiers(run.stakeLevel);
        const poll = run.rng.random(pollKey);
        if (mods.eternalsInShop && poll > 0.7) {
            eternal = meta.eternalCompat;
        } else if (mods.perishablesInShop && poll > 0.4 && poll <= 0.7 && meta.perishableCompat) {
            perishTally = PERISHABLE_ROUNDS;
        }
        if (mods.rentalsInShop && run.rng.random(rentalKey) > 0.7) {
            rental = true;
        }
    }
    if (run.challengeRules && run.challengeRules.allEternal && meta.eternalCompat) {
        eternal = true;
        perishTally = null;
    }

    const edition = pollEdition(run.rng, "edi" + append + run.ante, 1.0, false, false, run.editionRate);

    return createJokerInstance(key, sortId, {
        edition,
        eternal,
        perishTally,
        rental,
        handsAtCreate: run.handsPlayedTotal,
        toDoHand,
    });
}

/**
 * @param {BalatroRun} run
 * @param {string} key
 * @returns {ConsumableInstance}
 */
export function createConsumableInstance(run, key) {
    const meta = CONSUMABLE_BY_ID[key];
    const sortId = run.nextSortId();
    run.addUsed(key);
    return {
        uid: sortId,
        sortId: sortId,
        id: meta.id,
        name: meta.name,
        set: meta.set,
        cost: meta.cost,
        gx: meta.gx,
        gy: meta.gy,
        handType: meta.handType || null,
        negative: false,
        extraValue: 0,
    };
}

/**
 * @param {BalatroRun} run
 * @param {boolean} fromTag
 * @returns {string}
 */
export function nextVoucherKey(run, fromTag) {
    const res = getCurrentPool(run, { type: "Voucher" });
    return poolDraw(run.rng, res.pool, fromTag ? "Voucher_fromtag" : res.poolKey);
}

/**
 * @param {BalatroRun} run
 * @returns {string}
 */
export function nextTagKey(run) {
    if (run.forcedTag) return run.forcedTag;
    return rollFromPool(run, { type: "Tag" });
}

/**
 * @param {BalatroRun} run
 * @param {boolean} skipIncrement
 * @returns {void}
 */
export function calculateRerollCost(run, skipIncrement) {
    if (run.freeRerolls < 0) run.freeRerolls = 0;
    if (run.freeRerolls > 0) {
        run.rerollCost = 0;
        return;
    }
    if (!skipIncrement) run.rerollCostIncrease += 1;
    const base =
        run.tempRerollCost !== null && run.tempRerollCost !== undefined ? run.tempRerollCost : run.baseRerollCost;
    run.rerollCost = base + run.rerollCostIncrease;
}

/**
 * @param {BalatroRun} run
 * @param {ShopItemOffer} item
 * @returns {number}
 */
export function shopItemCost(run, item) {
    if (item.shopType === "Consumable" && run.astronomerOwned()) {
        const m = CONSUMABLE_BY_ID[item.item.id];
        if (m && m.set === "Planet") return 0;
    }
    if (item.shopType === "Joker" && item.item.rental) {
        return item.couponed ? 0 : 1;
    }
    let base = 1;
    /** @type {import("./contracts.js").JokerEdition | null} */
    let ed = null;
    if (item.shopType === "Joker") {
        base = JOKER_BY_ID[item.item.id].cost;
        ed = item.item.edition;
    } else if (item.shopType === "Consumable") {
        base = baseCenterCost(item.item.id);
    } else if (item.shopType === "PlayingCard") {
        base = 1;
        ed = item.item.edition;
    }
    const basePrice = itemBuyCost(base, ed, run.discountPercent, item.couponed);
    if (run.challengeRules && run.challengeRules.inflation && !item.couponed) {
        return basePrice + (run.inflationCount || 0);
    }
    return basePrice;
}

/**
 * @param {BalatroRun} run
 * @param {string} key
 * @returns {number}
 */
export function voucherCost(run, key) {
    const basePrice = itemBuyCost(baseCenterCost(key), null, run.discountPercent, false);
    return run.challengeRules && run.challengeRules.inflation ? basePrice + (run.inflationCount || 0) : basePrice;
}

/**
 * @param {BalatroRun} run
 * @param {PackOffer} offer
 * @returns {number}
 */
export function packCost(run, offer) {
    if (run.astronomerOwned() && offer.id.indexOf("p_celestial") === 0) return 0;
    const basePrice = itemBuyCost(baseCenterCost(offer.id), null, run.discountPercent, offer.couponed);
    if (run.challengeRules && run.challengeRules.inflation && !offer.couponed) {
        return basePrice + (run.inflationCount || 0);
    }
    return basePrice;
}

/**
 * @param {BalatroRun} run
 * @param {ConsumableInstance} c
 * @returns {number}
 */
export function consumableSellValue(run, c) {
    if (run.astronomerOwned()) {
        const m = CONSUMABLE_BY_ID[c.id];
        if (m && m.set === "Planet") return 1 + (c.extraValue || 0);
    }
    return itemSellCost(baseCenterCost(c.id), null, run.discountPercent, c.extraValue || 0);
}

/**
 * @param {BalatroRun} run
 * @param {ShopItemOffer} item
 * @returns {void}
 */
export function modifyTagsForItem(run, item) {
    if (item.shopType !== "Joker") return;
    const j = item.item;
    if (j.edition) return;
    const pos = run.tags.findIndex(
        (t) => t.id === "tag_foil" || t.id === "tag_holo" || t.id === "tag_polychrome" || t.id === "tag_negative"
    );
    if (pos === -1) return;
    const tag = run.tags.splice(pos, 1)[0];
    if (tag.id === "tag_foil") j.edition = "foil";
    else if (tag.id === "tag_holo") j.edition = "holo";
    else if (tag.id === "tag_polychrome") j.edition = "polychrome";
    else if (tag.id === "tag_negative") j.edition = "negative";
    item.couponed = true;
}
