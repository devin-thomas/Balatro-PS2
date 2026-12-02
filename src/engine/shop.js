// Shop, Booster Packs, Vouchers, Skip Tags, and Selling (sim/core/src/shop.rs).

import { HAND_LIST, cardFrontFromIndex, makeCard, sortCards } from "./cards.js";
import { JOKER_DEFS, JOKER_BY_ID, CONSUMABLE_BY_ID, VOUCHER_BY_ID, BOOSTER_BY_ID } from "./items_data.js";
import {
    elementIndex,
    rollFromPool,
    pollEdition,
    getPackRoll,
    planetForHand,
    getCurrentPool,
    poolDraw,
} from "./pools.js";
import {
    createJokerInstance,
    itemBuyCost,
    itemSellCost,
    jokerSellCost,
    resolveEffectiveJoker,
    rollToDoHand,
    applyPlayingCardsAdded,
} from "./jokers.js";
import { getNewBoss } from "./blinds.js";
import { canUseConsumable, consumableHasAnyUse } from "./consumables.js";
import { PERISHABLE_ROUNDS, getStakeModifiers } from "./stakes.js";

/** @typedef {import("./contracts.js").Card} Card */
/** @typedef {import("./contracts.js").CardEdition} CardEdition */
/** @typedef {import("./contracts.js").Seal} Seal */
/** @typedef {import("./contracts.js").HandType} HandType */
/** @typedef {import("./contracts.js").ConsumableSet} ConsumableSet */
/** @typedef {import("./contracts.js").JokerInstance} JokerInstance */
/** @typedef {import("./contracts.js").ConsumableInstance} ConsumableInstance */
/** @typedef {import("./contracts.js").ShopItemOffer} ShopItemOffer */
/** @typedef {import("./contracts.js").PackOffer} PackOffer */
/** @typedef {import("./contracts.js").PackItemEntry} PackItemEntry */
/** @typedef {import("./contracts.js").TagInstance} TagInstance */
/** @typedef {import("./contracts.js").ActionResult} ActionResult */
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
 * @param {string} key
 * @param {HandType | null} [orbitalHand]
 * @returns {void}
 */
export function addTag(run, key, orbitalHand) {
    let copies = 0;
    if (key !== "tag_double") {
        /** @type {TagInstance[]} */
        const kept = [];
        for (let i = 0; i < run.tags.length; i++) {
            if (run.tags[i].id === "tag_double") copies++;
            else kept.push(run.tags[i]);
        }
        run.tags = kept;
    }
    run.tags.push({ id: key, orbitalHand: orbitalHand || null });
    for (let i = 0; i < copies; i++) {
        run.tags.push({ id: key, orbitalHand: orbitalHand || null });
    }
}

/**
 * @param {BalatroRun} run
 * @param {string} ctxName
 * @returns {void}
 */
export function applyTags(run, ctxName) {
    let i = 0;
    while (i < run.tags.length) {
        const tag = run.tags[i];
        if (applyOneTag(run, tag, ctxName)) {
            run.tags.splice(i, 1);
        } else {
            i++;
        }
    }
}

/**
 * @param {BalatroRun} run
 * @param {TagInstance} tag
 * @param {string} ctxName
 * @returns {boolean}
 */
function applyOneTag(run, tag, ctxName) {
    if (ctxName === "Immediate") {
        if (tag.id === "tag_top_up") {
            for (let k = 0; k < 2; k++) {
                if (run.jokers.length < run.jokerSlots) {
                    const j = createJokerForRun(run, 0.0, false, "top", "Direct");
                    run.addJoker(j);
                }
            }
            return true;
        }
        if (tag.id === "tag_skip") {
            run.dollars += 5 * run.skips;
            return true;
        }
        if (tag.id === "tag_garbage") {
            run.dollars += run.unusedDiscards;
            return true;
        }
        if (tag.id === "tag_handy") {
            run.dollars += run.handsPlayedTotal;
            return true;
        }
        if (tag.id === "tag_economy") {
            run.dollars += Math.max(0, Math.min(40, run.dollars));
            return true;
        }
        if (tag.id === "tag_orbital") {
            if (tag.orbitalHand) run.levelUpHand(tag.orbitalHand, 3);
            return true;
        }
    } else if (ctxName === "RoundStartBonus" && tag.id === "tag_juggle") {
        run.handSize += 3;
        run.tempHandsize = (run.tempHandsize || 0) + 3;
        return true;
    } else if (ctxName === "ShopStart" && tag.id === "tag_d_six") {
        if (!run.shopD6ed) {
            run.shopD6ed = true;
            run.tempRerollCost = 0;
            calculateRerollCost(run, true);
            return true;
        }
    } else if (ctxName === "VoucherAdd" && tag.id === "tag_voucher") {
        const key = nextVoucherKey(run, true);
        const sortId = run.nextSortId();
        run.addUsed(key);
        if (run.shop) {
            run.shop.vouchers.push({ id: key, sortId, shopVoucher: false });
        }
        return true;
    } else if (ctxName === "ShopFinalPass" && tag.id === "tag_coupon" && !run.shopFree) {
        run.shopFree = true;
        if (run.shop) {
            run.shop.jokers.forEach((it) => {
                it.couponed = true;
            });
            run.shop.packs.forEach((p) => {
                p.couponed = true;
            });
        }
        return true;
    }
    return false;
}

/**
 * @param {BalatroRun} run
 * @returns {void}
 */
export function applyNewBlindChoiceTags(run) {
    while (true) {
        const pos = run.tags.findIndex(
            (t) =>
                t.id === "tag_charm" ||
                t.id === "tag_meteor" ||
                t.id === "tag_ethereal" ||
                t.id === "tag_standard" ||
                t.id === "tag_buffoon" ||
                t.id === "tag_boss"
        );
        if (pos === -1) return;
        const tag = run.tags.splice(pos, 1)[0];
        if (tag.id === "tag_charm") {
            openPackKey(run, "p_arcana_mega_1", "BLIND_SELECT");
            return;
        }
        if (tag.id === "tag_meteor") {
            openPackKey(run, "p_celestial_mega_1", "BLIND_SELECT");
            return;
        }
        if (tag.id === "tag_ethereal") {
            openPackKey(run, "p_spectral_normal_1", "BLIND_SELECT");
            return;
        }
        if (tag.id === "tag_standard") {
            openPackKey(run, "p_standard_mega_1", "BLIND_SELECT");
            return;
        }
        if (tag.id === "tag_buffoon") {
            openPackKey(run, "p_buffoon_mega_1", "BLIND_SELECT");
            return;
        }
        if (tag.id === "tag_boss") {
            run.bossRerolled = true;
            run.bossChoice = getNewBoss(run.rng, run.bossesUsed, run.ante, 8, run.bannedKeys);
        }
    }
}

/**
 * @param {BalatroRun} run
 * @param {ShopItemOffer} item
 * @returns {void}
 */
function modifyTagsForItem(run, item) {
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

/**
 * @param {BalatroRun} run
 * @returns {ShopItemOffer}
 */
export function createCardForShop(run) {
    const tagPos = run.tags.findIndex((t) => t.id === "tag_uncommon" || t.id === "tag_rare");
    if (tagPos !== -1) {
        const tag = run.tags.splice(tagPos, 1)[0];
        /** @type {JokerInstance | null} */
        let forced = null;
        if (tag.id === "tag_rare") {
            /** @type {Record<string, boolean>} */
            const ownedRares = Object.create(null);
            for (let i = 0; i < run.jokers.length; i++) {
                if (run.jokers[i].rarity === 3) ownedRares[run.jokers[i].id] = true;
            }
            const totalRares = JOKER_DEFS.filter((m) => m.rarity === 3).length;
            if (Object.keys(ownedRares).length < totalRares) {
                forced = createJokerForRun(run, 1.0, false, "rta", "Shop");
            }
        } else {
            forced = createJokerForRun(run, 0.9, false, "uta", "Shop");
        }
        if (forced) {
            /** @type {ShopItemOffer} */
            const item = { shopType: "Joker", item: forced, couponed: true };
            modifyTagsForItem(run, item);
            return item;
        }
    }

    const jokerRate = run.challengeRules && run.challengeRules.noShopJokers ? 0 : run.jokerRate;
    const rates = [jokerRate, run.tarotRate, run.planetRate, run.playingCardRate, run.spectralRate];
    const totalRate = rates[0] + rates[1] + rates[2] + rates[3] + rates[4];
    const polledRate = run.rng.random("cdt" + run.ante) * totalRate;
    const playingCardEnhanced = !!run.usedVouchers["v_illusion"] && run.rng.random("illusion") > 0.6;

    let checkRate = 0.0;
    let chosen = 0;
    for (let i = 0; i < rates.length; i++) {
        if (polledRate > checkRate && polledRate <= checkRate + rates[i]) {
            chosen = i;
            break;
        }
        checkRate += rates[i];
    }

    if (chosen === 0) {
        return { shopType: "Joker", item: createJokerForRun(run, null, false, "sho", "Shop"), couponed: false };
    }
    if (chosen === 1 || chosen === 2 || chosen === 4) {
        /** @type {ConsumableSet} */
        const set = chosen === 1 ? "Tarot" : chosen === 2 ? "Planet" : "Spectral";
        const key = createConsumableKey(run, set, "sho", false);
        return { shopType: "Consumable", item: createConsumableInstance(run, key), couponed: false };
    }

    // Playing card (Magic Trick / Illusion)
    const enh = playingCardEnhanced
        ? /** @type {import("./contracts.js").Enhancement} */ (rollFromPool(run, { type: "Enhanced", append: "sho" }))
        : null;
    const fIdx = elementIndex(run.rng, "frontsho" + run.ante, 52);
    const front = cardFrontFromIndex(fIdx);
    const sortId = run.nextSortId();
    /** @type {CardEdition | null} */
    let ed = null;
    if (run.usedVouchers["v_illusion"] && run.rng.random("illusion") > 0.8) {
        const poll = run.rng.random("illusion");
        if (poll > 1.0 - 0.15) ed = "polychrome";
        else if (poll > 0.5) ed = "holo";
        else ed = "foil";
    }
    const card = makeCard(front.rank, front.suit, sortId, { enhancement: enh, edition: ed });
    return { shopType: "PlayingCard", item: card, couponed: false };
}

/**
 * @param {BalatroRun} run
 * @returns {void}
 */
export function generateShop(run) {
    applyTags(run, "ShopStart");
    run.shop = { jokers: [], vouchers: [], packs: [] };

    for (let i = 0; i < run.shopJokerMax; i++) {
        run.shop.jokers.push(createCardForShop(run));
    }
    for (let i = 0; i < run.shop.jokers.length; i++) {
        modifyTagsForItem(run, run.shop.jokers[i]);
    }

    if (run.currentVoucher) {
        const sortId = run.nextSortId();
        run.addUsed(run.currentVoucher);
        run.shop.vouchers.push({ id: run.currentVoucher, sortId, shopVoucher: true });
    }

    for (let i = 0; i < 2; i++) {
        /** @type {string} */
        let key;
        if (!run.firstShopBuffoon && !(run.bannedKeys && run.bannedKeys["p_buffoon_normal_1"])) {
            run.firstShopBuffoon = true;
            key = "p_buffoon_normal_1";
        } else {
            run.firstShopBuffoon = true;
            key = getPackRoll(run.rng, "shop_pack", run.ante, run.bannedKeys).id;
        }
        const meta = BOOSTER_BY_ID[key];
        run.shop.packs.push({
            id: key,
            name: meta.name,
            kind: meta.kind,
            cards: meta.cards,
            choose: meta.choose,
            gx: meta.gx,
            gy: meta.gy,
            sortId: run.nextSortId(),
            used: false,
            couponed: false,
        });
    }

    applyTags(run, "VoucherAdd");
    applyTags(run, "ShopFinalPass");
}

/**
 * @param {BalatroRun} run
 * @param {ShopItemOffer} item
 * @returns {void}
 */
function removeShopItemUsed(run, item) {
    if (item.shopType === "Joker") run.removeUsed(item.item.id);
    else if (item.shopType === "Consumable") run.removeUsed(item.item.id);
}

/**
 * @param {BalatroRun} run
 * @returns {ActionResult}
 */
export function rerollShop(run) {
    if (run.state !== "SHOP" || !run.shop) return { ok: false, error: "Wrong state" };
    if (!run.canRerollShop()) return { ok: false, error: "Not enough money" };
    if (run.rerollCost > 0) run.dollars -= run.rerollCost;
    const finalFree = run.freeRerolls > 0;
    run.freeRerolls = Math.max(0, run.freeRerolls - 1);
    calculateRerollCost(run, finalFree);

    for (let i = 0; i < run.jokers.length; i++) {
        const res = resolveEffectiveJoker(run.jokers, i);
        if (!res || res.blueprint) continue;
        if (run.jokers[res.idx].id === "j_flash") run.jokers[res.idx].state.mult += 2;
    }

    const old = run.shop.jokers;
    for (let i = 0; i < old.length; i++) removeShopItemUsed(run, old[i]);
    run.shop.jokers = [];

    for (let i = 0; i < run.shopJokerMax; i++) {
        run.shop.jokers.push(createCardForShop(run));
    }
    for (let i = 0; i < run.shop.jokers.length; i++) {
        modifyTagsForItem(run, run.shop.jokers[i]);
    }
    if (run.emitEvent) run.emitEvent("reroll", {});
    return { ok: true };
}

/**
 * @param {BalatroRun} run
 * @param {number} slot
 * @param {boolean} [andUse]
 * @param {readonly number[]} [targets]
 * @returns {ActionResult}
 */
export function buyShopItem(run, slot, andUse, targets) {
    if (run.state !== "SHOP" || !run.shop) return { ok: false, error: "Wrong state" };
    const item = run.shop.jokers[slot];
    if (!item) return { ok: false, error: "Invalid slot" };
    const cost = shopItemCost(run, item);
    if (!run.affordable(cost)) return { ok: false, error: "Not enough money" };

    if (andUse) {
        if (item.shopType !== "Consumable") return { ok: false, error: "Not a consumable" };
        const check = canUseConsumable(run, item.item.id, targets || []);
        if (!check.ok) return { ok: false, error: check.reason };
    } else {
        if (item.shopType === "Joker") {
            const extra = item.item.edition === "negative" ? 1 : 0;
            if (run.jokers.length >= run.jokerSlots + extra) return { ok: false, error: "Joker slots full" };
        } else if (item.shopType === "Consumable") {
            if (run.consumables.length >= run.consumableSlots) return { ok: false, error: "Consumable slots full" };
        }
    }

    run.shop.jokers.splice(slot, 1);
    if (run.challengeRules && run.challengeRules.inflation) run.inflationCount += 1;
    /** @type {ActionResult} */
    let outRes = { ok: true };
    if (item.shopType === "PlayingCard") {
        run.playingCardCounter += 1;
        run.deck.unshift(item.item);
        applyPlayingCardsAdded(run.jokers, 1);
        if (cost !== 0) run.dollars -= cost;
        if (run.emitEvent) run.emitEvent("playing_card_bought", { card: item.item, cost });
    } else if (item.shopType === "Joker") {
        run.addJoker(item.item);
        if (cost !== 0) run.dollars -= cost;
        if (run.emitEvent) run.emitEvent("discover", { key: item.item.id, kind: "Joker" });
        if (run.emitEvent) run.emitEvent("modify_jokers", {});
    } else if (item.shopType === "Consumable") {
        const meta = CONSUMABLE_BY_ID[item.item.id];
        if (run.emitEvent) {
            run.emitEvent("discover", { key: item.item.id, kind: meta ? meta.set : "Consumable" });
            if (meta && meta.set === "Tarot") run.emitEvent("tarot_bought", { key: item.item.id });
            else if (meta && meta.set === "Planet") run.emitEvent("planet_bought", { key: item.item.id });
        }
        if (andUse) {
            run.dollars -= cost;
            outRes = run.useConsumableKeyDirect(item.item.id, targets || []);
            run.removeUsed(item.item.id);
            if (run.emitEvent) {
                run.emitEvent("consumable_used", { key: item.item.id, set: meta ? meta.set : "Consumable" });
                run.emitEvent("modify_deck", {});
                run.emitEvent("modify_jokers", {});
            }
        } else {
            run.consumables.push(item.item);
            if (cost !== 0) run.dollars -= cost;
        }
    }
    if (run.emitEvent && cost > 0) run.emitEvent("dollars_spent", { amount: cost });
    return outRes;
}

/**
 * @param {BalatroRun} run
 * @param {number} slot
 * @returns {ActionResult}
 */
export function redeemVoucher(run, slot) {
    if (run.state !== "SHOP" || !run.shop) return { ok: false, error: "Wrong state" };
    const offer = run.shop.vouchers[slot];
    if (!offer) return { ok: false, error: "Invalid slot" };
    const cost = voucherCost(run, offer.id);
    if (run.dollars - run.bankruptAt < cost) return { ok: false, error: "Not enough money" };

    run.shop.vouchers.splice(slot, 1);
    run.removeUsed(offer.id);
    run.usedVouchers[offer.id] = true;
    run.dollars -= cost;
    if (run.challengeRules && run.challengeRules.inflation) run.inflationCount += 1;
    if (offer.shopVoucher) run.currentVoucher = null;
    run.applyVoucher(offer.id);
    if (run.emitEvent) {
        if (cost > 0) run.emitEvent("dollars_spent", { amount: cost });
        run.emitEvent("discover", { key: offer.id, kind: "Voucher" });
        run.emitEvent("redeem_voucher", { key: offer.id });
    }
    return { ok: true };
}

/**
 * @param {BalatroRun} run
 * @param {string} key
 * @returns {void}
 */
export function applyVoucherEffect(run, key) {
    if (key === "v_overstock_norm" || key === "v_overstock_plus") {
        run.shopJokerMax += 1;
        if (run.shop) {
            const need = Math.max(0, run.shopJokerMax - run.shop.jokers.length);
            for (let i = 0; i < need; i++) {
                const it = createCardForShop(run);
                run.shop.jokers.push(it);
                modifyTagsForItem(run, it);
            }
        }
    } else if (key === "v_tarot_merchant") run.tarotRate = 9.6;
    else if (key === "v_tarot_tycoon") run.tarotRate = 32.0;
    else if (key === "v_planet_merchant") run.planetRate = 9.6;
    else if (key === "v_planet_tycoon") run.planetRate = 32.0;
    else if (key === "v_hone") run.editionRate = 2.0;
    else if (key === "v_glow_up") run.editionRate = 4.0;
    else if (key === "v_magic_trick" || key === "v_illusion") run.playingCardRate = 4.0;
    else if (key === "v_crystal_ball") run.consumableSlots += 1;
    else if (key === "v_clearance_sale") run.discountPercent = 25;
    else if (key === "v_liquidation") run.discountPercent = 50;
    else if (key === "v_reroll_surplus" || key === "v_reroll_glut") {
        run.baseRerollCost -= 2;
        run.rerollCost = Math.max(0, run.rerollCost - 2);
    } else if (key === "v_seed_money") run.interestCap = 50;
    else if (key === "v_money_tree") run.interestCap = 100;
    else if (key === "v_grabber" || key === "v_nacho_tong") {
        run.roundResetsHands += 1;
        run.handsLeft += 1;
    } else if (key === "v_paint_brush" || key === "v_palette") {
        run.handSize += 1;
    } else if (key === "v_wasteful" || key === "v_recyclomancy") {
        run.roundResetsDiscards += 1;
        run.discardsLeft += 1;
    } else if (key === "v_antimatter") {
        run.jokerSlots += 1;
    } else if (key === "v_hieroglyph" || key === "v_petroglyph") {
        run.ante -= 1;
        run.blindAnte -= 1;
        if (key === "v_hieroglyph") {
            run.roundResetsHands -= 1;
            run.handsLeft -= 1;
        } else {
            run.roundResetsDiscards -= 1;
            run.discardsLeft -= 1;
        }
    }
}

/**
 * @param {BalatroRun} run
 * @param {number} slot
 * @returns {ActionResult}
 */
export function buyPack(run, slot) {
    if (run.state !== "SHOP" || !run.shop) return { ok: false, error: "Wrong state" };
    const offer = run.shop.packs[slot];
    if (!offer || offer.used) return { ok: false, error: "Pack unavailable" };
    const cost = packCost(run, offer);
    if (!run.affordable(cost)) return { ok: false, error: "Not enough money" };
    offer.used = true;
    if (run.challengeRules && run.challengeRules.inflation) run.inflationCount += 1;
    if (cost > 0) run.dollars -= cost;
    if (run.emitEvent && cost > 0) run.emitEvent("dollars_spent", { amount: cost });
    openPack(run, offer.id, "SHOP");
    return { ok: true };
}

/**
 * @param {BalatroRun} run
 * @param {string} key
 * @param {"SHOP" | "BLIND_SELECT"} returnTo
 * @returns {void}
 */
function openPackKey(run, key, returnTo) {
    run.nextSortId();
    openPack(run, key, returnTo);
}

/**
 * @param {BalatroRun} run
 * @returns {Card}
 */
function newStandardPackCard(run) {
    const enhanced = run.rng.random("stdset" + run.ante) > 0.6;
    const enh = enhanced
        ? /** @type {import("./contracts.js").Enhancement} */ (rollFromPool(run, { type: "Enhanced", append: "sta" }))
        : null;
    const fIdx = elementIndex(run.rng, "frontsta" + run.ante, 52);
    const front = cardFrontFromIndex(fIdx);
    const sortId = run.nextSortId();
    const ed = /** @type {CardEdition | null} */ (
        pollEdition(run.rng, "standard_edition" + run.ante, 2.0, true, false, run.editionRate)
    );
    /** @type {Seal | null} */
    let seal = null;
    const sealPoll = run.rng.random("stdseal" + run.ante);
    if (sealPoll > 1.0 - 0.02 * 10.0) {
        const sealType = run.rng.random("stdsealtype" + run.ante);
        if (sealType > 0.75) seal = "Red";
        else if (sealType > 0.5) seal = "Blue";
        else if (sealType > 0.25) seal = "Gold";
        else seal = "Purple";
    }
    return makeCard(front.rank, front.suit, sortId, { enhancement: enh, edition: ed, seal: seal });
}

/**
 * @param {BalatroRun} run
 * @param {string} key
 * @param {"SHOP" | "BLIND_SELECT"} returnTo
 * @returns {void}
 */
export function openPack(run, key, returnTo) {
    const meta = BOOSTER_BY_ID[key];
    /** @type {PackItemEntry[]} */
    const items = [];
    for (let i = 0; i < meta.cards; i++) {
        if (meta.kind === "Arcana") {
            /** @type {string} */
            let ck;
            if (run.usedVouchers["v_omen_globe"] && run.rng.random("omen_globe") > 0.8) {
                ck = createConsumableKey(run, "Spectral", "ar2", true);
            } else {
                ck = createConsumableKey(run, "Tarot", "ar1", true);
            }
            items.push({ packType: "Consumable", item: createConsumableInstance(run, ck) });
        } else if (meta.kind === "Celestial") {
            /** @type {string | null} */
            let forced = null;
            if (run.usedVouchers["v_telescope"] && i === 0) {
                /** @type {HandType | null} */
                let best = null;
                let tally = 0;
                for (let h = 0; h < HAND_LIST.length; h++) {
                    const ht = HAND_LIST[h];
                    const row = run.hands[ht];
                    if (row.visible && row.played > tally) {
                        best = ht;
                        tally = row.played;
                    }
                }
                if (best) forced = planetForHand(best);
            }
            const ck = forced || createConsumableKey(run, "Planet", "pl1", true);
            items.push({ packType: "Consumable", item: createConsumableInstance(run, ck) });
        } else if (meta.kind === "Spectral") {
            const ck = createConsumableKey(run, "Spectral", "spe", true);
            items.push({ packType: "Consumable", item: createConsumableInstance(run, ck) });
        } else if (meta.kind === "Buffoon") {
            items.push({ packType: "Joker", item: createJokerForRun(run, null, false, "buf", "Pack") });
        } else {
            items.push({ packType: "PlayingCard", item: newStandardPackCard(run) });
        }
    }

    // Hallucination
    let haluCreates = 0;
    for (let i = 0; i < run.jokers.length; i++) {
        const res = resolveEffectiveJoker(run.jokers, i);
        if (!res) continue;
        if (
            run.jokers[res.idx].id === "j_hallucination" &&
            run.consumables.length + haluCreates < run.consumableSlots &&
            run.rng.random("halu" + run.ante) < run.probNormal / 2.0
        ) {
            haluCreates++;
        }
    }
    for (let i = 0; i < haluCreates; i++) {
        const ck = createConsumableKey(run, "Tarot", "hal", false);
        run.addConsumable(ck);
    }

    run.pack = {
        id: key,
        name: meta.name,
        kind: meta.kind,
        choicesLeft: meta.choose,
        items: items,
        returnTo: returnTo,
        handDealt: false,
    };
    run.state = "PACK_OPEN";

    if (meta.kind === "Arcana" || meta.kind === "Spectral") {
        const n = Math.min(run.deck.length, Math.max(0, run.handSize - run.hand.length));
        for (let i = 0; i < n; i++) {
            const c = run.deck.pop();
            if (c) run.hand.push(c);
        }
        sortCards(run.hand, run.handSort);
        run.pack.handDealt = true;
    }
}

/**
 * @param {BalatroRun} run
 * @param {number} idx
 * @returns {boolean}
 */
export function canPickPackItem(run, idx) {
    if (!run.pack || !run.pack.items[idx]) return false;
    const entry = run.pack.items[idx];
    if (entry.packType === "Joker") {
        const extra = entry.item.edition === "negative" ? 1 : 0;
        return run.jokers.length < run.jokerSlots + extra;
    }
    if (entry.packType === "Consumable") {
        return consumableHasAnyUse(run, entry.item.id);
    }
    return true;
}

/**
 * @param {BalatroRun} run
 * @param {number} idx
 * @param {readonly number[]} [targets]
 * @returns {ActionResult}
 */
export function pickPackItem(run, idx, targets) {
    if (run.state !== "PACK_OPEN" || !run.pack) return { ok: false, error: "Wrong state" };
    const entry = run.pack.items[idx];
    if (!entry) return { ok: false, error: "Invalid slot" };
    const tList = targets || [];

    if (entry.packType === "Joker") {
        const extra = entry.item.edition === "negative" ? 1 : 0;
        if (run.jokers.length >= run.jokerSlots + extra) return { ok: false, error: "Joker slots full" };
    } else if (entry.packType === "Consumable") {
        const check = canUseConsumable(run, entry.item.id, tList);
        if (!check.ok) return { ok: false, error: check.reason };
    }

    run.pack.items.splice(idx, 1);
    let msg = "";
    if (entry.packType === "Joker") {
        run.addJoker(entry.item);
        if (run.emitEvent) {
            run.emitEvent("discover", { key: entry.item.id, kind: "Joker" });
            run.emitEvent("modify_jokers", {});
        }
    } else if (entry.packType === "Consumable") {
        const meta = CONSUMABLE_BY_ID[entry.item.id];
        if (run.emitEvent) run.emitEvent("discover", { key: entry.item.id, kind: meta ? meta.set : "Consumable" });
        const res = run.useConsumableKeyDirect(entry.item.id, tList);
        msg = res.msg || "";
        run.removeUsed(entry.item.id);
        if (run.emitEvent) {
            run.emitEvent("consumable_used", { key: entry.item.id, set: meta ? meta.set : "Consumable" });
            run.emitEvent("modify_deck", {});
            run.emitEvent("modify_jokers", {});
        }
    } else if (entry.packType === "PlayingCard") {
        run.playingCardCounter += 1;
        run.deck.unshift(entry.item);
        applyPlayingCardsAdded(run.jokers, 1);
        if (run.emitEvent) run.emitEvent("modify_deck", {});
    }

    if (run.pack.choicesLeft > 1 && run.pack.items.length > 0) {
        run.pack.choicesLeft -= 1;
    } else {
        finishPack(run);
    }
    return { ok: true, msg };
}

/**
 * @param {BalatroRun} run
 * @returns {ActionResult}
 */
export function skipPack(run) {
    if (run.state !== "PACK_OPEN" || !run.pack) return { ok: false, error: "Wrong state" };
    for (let i = 0; i < run.jokers.length; i++) {
        const res = resolveEffectiveJoker(run.jokers, i);
        if (!res || res.blueprint) continue;
        if (run.jokers[res.idx].id === "j_red_card") {
            run.jokers[res.idx].state.mult += 3;
        }
    }
    finishPack(run);
    return { ok: true };
}

/**
 * @param {BalatroRun} run
 * @returns {void}
 */
function finishPack(run) {
    const pack = run.pack;
    if (!pack) return;
    run.pack = null;
    for (let i = 0; i < pack.items.length; i++) {
        const it = pack.items[i];
        if (it.packType === "Joker" || it.packType === "Consumable") {
            run.removeUsed(it.item.id);
        }
    }
    if (pack.handDealt) {
        while (run.hand.length > 0) {
            const c = run.hand.shift();
            if (c) {
                c.selected = false;
                run.deck.unshift(c);
            }
        }
    }
    if (pack.returnTo === "SHOP") {
        run.state = "SHOP";
    } else {
        run.state = "BLIND_SELECT";
        applyNewBlindChoiceTags(run);
    }
}

/**
 * @param {BalatroRun} run
 * @returns {ActionResult}
 */
export function leaveShop(run) {
    if (run.state !== "SHOP") return { ok: false, error: "Wrong state" };
    for (let i = 0; i < run.jokers.length; i++) {
        const res = resolveEffectiveJoker(run.jokers, i);
        if (!res) continue;
        if (run.jokers[res.idx].id === "j_perkeo" && run.consumables.length > 0) {
            const ids = run.consumables.map((c) => c.sortId).sort((a, b) => a - b);
            const pickSid = ids[elementIndex(run.rng, "perkeo", ids.length)];
            const chosen = run.consumables.find((c) => c.sortId === pickSid);
            if (chosen) {
                run.consumableSlots += 1;
                run.addUsed(chosen.id);
                const sortId = run.nextSortId();
                run.consumables.push({
                    uid: sortId,
                    sortId: sortId,
                    id: chosen.id,
                    name: chosen.name,
                    set: chosen.set,
                    cost: chosen.cost,
                    gx: chosen.gx,
                    gy: chosen.gy,
                    handType: chosen.handType,
                    negative: true,
                    extraValue: chosen.extraValue || 0,
                });
            }
        }
    }
    if (run.shop) {
        for (let i = 0; i < run.shop.jokers.length; i++) removeShopItemUsed(run, run.shop.jokers[i]);
        for (let i = 0; i < run.shop.vouchers.length; i++) run.removeUsed(run.shop.vouchers[i].id);
        run.shop = null;
    }
    run.enterBlindSelect();
    return { ok: true };
}

/**
 * @param {BalatroRun} run
 * @param {number} idx
 * @returns {ActionResult}
 */
export function sellJoker(run, idx) {
    if (run.state === "GAME_OVER" || run.state === "WON") return { ok: false, error: "Wrong state" };
    if (idx < 0 || idx >= run.jokers.length) return { ok: false, error: "Invalid slot" };
    if (run.jokers[idx].eternal) return { ok: false, error: "Eternal joker cannot be sold" };

    const res = resolveEffectiveJoker(run.jokers, idx);
    if (res) {
        const target = run.jokers[res.idx];
        if (target.id === "j_luchador") {
            if (run.activeBlind && run.activeBlind.proto.isBoss && !run.activeBlind.disabled) {
                run.disableBoss();
            }
        } else if (target.id === "j_diet_cola") {
            addTag(run, "tag_double", null);
        } else if (target.id === "j_invisible" && !res.blueprint && target.state.extra >= 2) {
            const others = run.jokers
                .filter((j) => j.sortId !== target.sortId)
                .map((j) => j.sortId)
                .sort((a, b) => a - b);
            if (others.length > 0 && run.jokers.length <= run.jokerSlots) {
                const pickSid = others[elementIndex(run.rng, "invisible", others.length)];
                const chosen = run.jokers.find((j) => j.sortId === pickSid);
                if (chosen) {
                    if (chosen.id === "j_todo_list") rollToDoHand(run.rng, run.hands, null);
                    const copy = Object.assign({}, chosen, {
                        sortId: run.nextSortId(),
                        uid: 0,
                        edition: chosen.edition === "negative" ? null : chosen.edition,
                        state: Object.assign({}, chosen.state),
                    });
                    copy.uid = copy.sortId;
                    if (copy.id === "j_invisible") copy.state.extra = 0;
                    run.addUsed(copy.id);
                    run.addCopiedJoker(copy);
                }
            }
        }
    }

    const j = run.jokers.splice(idx, 1)[0];
    run.dollars += jokerSellCost(j, run.discountPercent);
    if (j.edition === "negative") run.jokerSlots -= 1;
    if (!j.debuffed) run.jokerPassivesOff(j);
    run.removeUsed(j.id);

    if (run.activeBlind && run.activeBlind.id === "bl_final_leaf" && !run.activeBlind.disabled) {
        run.disableBoss();
    }
    run.jokerSellingCardPass();
    if (run.emitEvent) run.emitEvent("sell_card", { kind: "Joker", key: j.id });
    return { ok: true };
}

/**
 * @param {BalatroRun} run
 * @param {number} idx
 * @returns {ActionResult}
 */
export function sellConsumable(run, idx) {
    if (run.state === "GAME_OVER" || run.state === "WON") return { ok: false, error: "Wrong state" };
    if (idx < 0 || idx >= run.consumables.length) return { ok: false, error: "Invalid slot" };
    const c = run.consumables.splice(idx, 1)[0];
    run.dollars += consumableSellValue(run, c);
    if (c.negative) run.consumableSlots -= 1;
    run.removeUsed(c.id);
    run.jokerSellingCardPass();
    if (run.emitEvent) run.emitEvent("sell_card", { kind: "Consumable", key: c.id });
    return { ok: true };
}
