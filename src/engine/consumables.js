// All 22 Tarots, 12 Planets, and 18 Spectrals + legality checks (sim/core/src/tarots.rs).

import { makeCard, cloneCardFreshCopy, changeCardSuit, changeCardRank, levelUpHand, HAND_LIST } from "./cards.js";
import { CONSUMABLE_BY_ID, ENHANCED_POOL } from "./items_data.js";
import { elementIndex, pollEdition, handForPlanet } from "./pools.js";
import { applyPlayingCardsAdded, rollToDoHand } from "./jokers.js";

/** @typedef {import("./contracts.js").Suit} Suit */
/** @typedef {import("./contracts.js").ConsumableSet} ConsumableSet */
/** @typedef {import("./contracts.js").ConsumableInstance} ConsumableInstance */
/** @typedef {import("./contracts.js").JokerInstance} JokerInstance */
/** @typedef {import("./contracts.js").ActionResult} ActionResult */
/** @typedef {import("./contracts.js").BalatroRun} BalatroRun */

/**
 * @typedef {object} UseConsumableHelpers
 * @property {(j: JokerInstance) => number} jokerSellValue
 * @property {(key: string) => ConsumableInstance} addConsumable
 * @property {(set: ConsumableSet, app: string, soulable: boolean) => string} createConsumableKey
 * @property {(rarity: number | null, legendary: boolean, app: string, area: string) => JokerInstance} createJoker
 * @property {(j: JokerInstance) => void} addJoker
 * @property {(j: JokerInstance) => void} addCopiedJoker
 * @property {(idx: number) => void} removeJokerAt
 * @property {(key: string) => void} addUsed
 * @property {(idx: number) => { idx: number, blueprint: boolean } | null} resolveEffective
 */

/**
 * @param {BalatroRun} run
 * @returns {boolean}
 */
function isTargetingState(run) {
    if (run.state === "PLAYING") return true;
    if (run.state === "PACK_OPEN" && run.pack) {
        return run.pack.kind === "Arcana" || run.pack.kind === "Spectral" || run.pack.kind === "Celestial";
    }
    return false;
}

/**
 * @param {BalatroRun} run
 * @returns {number[]}
 */
function editionlessJokerSortIds(run) {
    /** @type {number[]} */
    const ids = [];
    for (let i = 0; i < run.jokers.length; i++) {
        if (!run.jokers[i].edition) ids.push(run.jokers[i].sortId);
    }
    return ids;
}

/**
 * @param {BalatroRun} run
 * @param {string} key
 * @param {readonly number[]} [targets]
 * @returns {{ ok: boolean, reason?: string }}
 */
export function canUseConsumable(run, key, targets) {
    if (run.state === "GAME_OVER" || run.state === "WON") return { ok: false, reason: "Game ended" };
    const tList = targets || [];
    /** @type {Record<number, boolean>} */
    const seen = Object.create(null);
    for (let i = 0; i < tList.length; i++) {
        const idx = tList[i];
        if (idx < 0 || idx >= run.hand.length || seen[idx]) return { ok: false, reason: "Invalid target" };
        seen[idx] = true;
    }

    const meta = CONSUMABLE_BY_ID[key];
    if (!meta) return { ok: false, reason: "Unknown consumable" };

    if (
        key === "c_hermit" ||
        key === "c_temperance" ||
        key === "c_black_hole" ||
        key === "c_high_priestess" ||
        key === "c_emperor" ||
        meta.set === "Planet"
    ) {
        if (
            (key === "c_high_priestess" || key === "c_emperor") &&
            !run.consumables.some((c) => c.id === key) &&
            run.consumables.length >= run.consumableSlots
        ) {
            return { ok: false, reason: "No consumable slot" };
        }
        return { ok: true };
    }

    if (key === "c_wheel_of_fortune" || key === "c_ectoplasm" || key === "c_hex") {
        if (editionlessJokerSortIds(run).length === 0) {
            return { ok: false, reason: "Needs an editionless Joker" };
        }
        return { ok: true };
    }

    if (key === "c_ankh") {
        if (run.jokers.length === 0 || run.jokerSlots <= 1) return { ok: false, reason: "Needs Joker & >1 slot" };
        if (run.jokers.length >= run.jokerSlots) return { ok: false, reason: "Joker slots full" };
        return { ok: true };
    }

    if (key === "c_aura") {
        if (!isTargetingState(run) || tList.length !== 1 || run.hand[tList[0]].edition) {
            return { ok: false, reason: "Select 1 editionless card" };
        }
        return { ok: true };
    }

    if (key === "c_fool") {
        if (!run.consumables.some((c) => c.id === "c_fool") && run.consumables.length >= run.consumableSlots) {
            return { ok: false, reason: "No consumable slot" };
        }
        if (!run.lastTarotPlanet || run.lastTarotPlanet === "c_fool") {
            return { ok: false, reason: "No Tarot/Planet to copy" };
        }
        return { ok: true };
    }

    if (key === "c_judgement" || key === "c_soul" || key === "c_wraith") {
        if (run.jokers.length >= run.jokerSlots) return { ok: false, reason: "Joker slots full" };
        return { ok: true };
    }

    if (meta.maxHighlighted > 0) {
        if (!isTargetingState(run)) return { ok: false, reason: "No hand to target" };
        const modNum = Math.min(5, meta.maxHighlighted);
        const minNum = Math.max(1, meta.minHighlighted);
        if (tList.length < minNum || tList.length > modNum) {
            return { ok: false, reason: "Select " + (minNum === modNum ? minNum : minNum + "-" + modNum) + " card(s)" };
        }
        return { ok: true };
    }

    if (
        key === "c_familiar" ||
        key === "c_grim" ||
        key === "c_incantation" ||
        key === "c_immolate" ||
        key === "c_sigil" ||
        key === "c_ouija"
    ) {
        if (!isTargetingState(run) || run.hand.length <= 1) {
            return { ok: false, reason: "Needs 2+ cards in hand" };
        }
        return { ok: true };
    }

    return { ok: false, reason: "Cannot use here" };
}

/**
 * @param {BalatroRun} run
 * @param {string} key
 * @returns {boolean}
 */
export function consumableHasAnyUse(run, key) {
    if (canUseConsumable(run, key, []).ok) return true;
    const meta = CONSUMABLE_BY_ID[key];
    if (!meta) return false;
    if (key === "c_aura") {
        return isTargetingState(run) && run.hand.some((c) => !c.edition);
    }
    if (meta.maxHighlighted > 0) {
        const minNum = Math.max(1, meta.minHighlighted);
        return isTargetingState(run) && run.hand.length >= minNum;
    }
    return false;
}

/** @type {Record<string, Suit>} */
const CHAR_TO_SUIT = { S: "Spades", H: "Hearts", D: "Diamonds", C: "Clubs" };
/** @type {Record<string, number>} */
const CHAR_TO_RANK = {
    2: 2,
    3: 3,
    4: 4,
    5: 5,
    6: 6,
    7: 7,
    8: 8,
    9: 9,
    T: 10,
    J: 11,
    Q: 12,
    K: 13,
    A: 14,
};

/**
 * @param {BalatroRun} run
 * @param {number} extra
 * @param {"Familiar" | "Grim" | "Incantation"} kind
 * @returns {void}
 */
function destroyAndCreate(run, extra, kind) {
    const ids = run.hand.map((c) => c.sortId).sort((a, b) => a - b);
    const sid = ids[elementIndex(run.rng, "random_destroy", ids.length)];
    const pos = run.hand.findIndex((c) => c.sortId === sid);
    if (pos !== -1) {
        const removed = run.hand.splice(pos, 1)[0];
        run.destroyedCards.push(removed);
    }
    const cenPool = ENHANCED_POOL.filter((k) => k !== "m_stone");
    for (let i = 0; i < extra; i++) {
        let rankChar = "A";
        let suitChar = "S";
        if (kind === "Familiar") {
            rankChar = ["J", "Q", "K"][elementIndex(run.rng, "familiar_create", 3)];
            suitChar = ["S", "H", "D", "C"][elementIndex(run.rng, "familiar_create", 4)];
        } else if (kind === "Grim") {
            rankChar = "A";
            suitChar = ["S", "H", "D", "C"][elementIndex(run.rng, "grim_create", 4)];
        } else {
            rankChar = ["2", "3", "4", "5", "6", "7", "8", "9", "T"][elementIndex(run.rng, "incantation_create", 9)];
            suitChar = ["S", "H", "D", "C"][elementIndex(run.rng, "incantation_create", 4)];
        }
        const cen = cenPool[elementIndex(run.rng, "spe_card", cenPool.length)];
        run.playingCardCounter += 1;
        const sortId = run.nextSortId();
        const card = makeCard(CHAR_TO_RANK[rankChar], CHAR_TO_SUIT[suitChar], sortId, { enhancement: cen });
        run.hand.push(card);
    }
    applyPlayingCardsAdded(run.jokers, extra);
}

/**
 * @param {BalatroRun} run
 * @param {string} key
 * @param {readonly number[]} targets
 * @param {UseConsumableHelpers} helpers
 * @returns {ActionResult}
 */
export function useConsumableKey(run, key, targets, helpers) {
    const meta = CONSUMABLE_BY_ID[key];
    const set = meta.set;
    const tList = targets || [];
    let hangedGlass = 0;

    run.consumableUsage[key] = (run.consumableUsage[key] || 0) + 1;
    if (set === "Tarot") run.tarotsUsed += 1;

    let msg = "";

    if (key === "c_magician") {
        tList.forEach((i) => {
            run.hand[i].enhancement = "m_lucky";
        });
    } else if (key === "c_empress") {
        tList.forEach((i) => {
            run.hand[i].enhancement = "m_mult";
        });
    } else if (key === "c_heirophant") {
        tList.forEach((i) => {
            run.hand[i].enhancement = "m_bonus";
        });
    } else if (key === "c_lovers") {
        tList.forEach((i) => {
            run.hand[i].enhancement = "m_wild";
        });
    } else if (key === "c_chariot") {
        tList.forEach((i) => {
            run.hand[i].enhancement = "m_steel";
        });
    } else if (key === "c_justice") {
        tList.forEach((i) => {
            run.hand[i].enhancement = "m_glass";
        });
    } else if (key === "c_devil") {
        tList.forEach((i) => {
            run.hand[i].enhancement = "m_gold";
        });
    } else if (key === "c_tower") {
        tList.forEach((i) => {
            run.hand[i].enhancement = "m_stone";
        });
    } else if (key === "c_death") {
        let right = tList[0];
        for (let i = 1; i < tList.length; i++) if (tList[i] > right) right = tList[i];
        const src = run.hand[right];
        for (let i = 0; i < tList.length; i++) {
            const idx = tList[i];
            if (idx === right) continue;
            const dst = run.hand[idx];
            changeCardRank(dst, src.rank);
            changeCardSuit(dst, src.suit);
            dst.enhancement = src.enhancement;
            dst.edition = src.edition;
            dst.seal = src.seal;
            dst.permaBonus = src.permaBonus;
        }
    } else if (key === "c_strength") {
        for (let i = 0; i < tList.length; i++) {
            const c = run.hand[tList[i]];
            const nextRank = c.rank === 14 ? 2 : Math.min(14, c.rank + 1);
            changeCardRank(c, nextRank);
        }
    } else if (key === "c_star") {
        tList.forEach((i) => changeCardSuit(run.hand[i], "Diamonds"));
    } else if (key === "c_moon") {
        tList.forEach((i) => changeCardSuit(run.hand[i], "Clubs"));
    } else if (key === "c_sun") {
        tList.forEach((i) => changeCardSuit(run.hand[i], "Hearts"));
    } else if (key === "c_world") {
        tList.forEach((i) => changeCardSuit(run.hand[i], "Spades"));
    } else if (key === "c_talisman") {
        run.hand[tList[0]].seal = "Gold";
    } else if (key === "c_deja_vu") {
        run.hand[tList[0]].seal = "Red";
    } else if (key === "c_trance") {
        run.hand[tList[0]].seal = "Blue";
    } else if (key === "c_medium") {
        run.hand[tList[0]].seal = "Purple";
    } else if (key === "c_aura") {
        run.hand[tList[0]].edition = /** @type {import("./contracts.js").CardEdition | null} */ (
            pollEdition(run.rng, "aura", 1.0, true, true, run.editionRate)
        );
    } else if (key === "c_sigil") {
        const suit = CHAR_TO_SUIT[["S", "H", "D", "C"][elementIndex(run.rng, "sigil", 4)]];
        run.hand.forEach((c) => changeCardSuit(c, suit));
    } else if (key === "c_ouija") {
        const rChar = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"][
            elementIndex(run.rng, "ouija", 13)
        ];
        const rId = CHAR_TO_RANK[rChar];
        run.hand.forEach((c) => changeCardRank(c, rId));
        run.handSize -= 1;
    } else if (key === "c_cryptid") {
        const src = run.hand[tList[0]];
        for (let i = 0; i < 2; i++) {
            run.playingCardCounter += 1;
            const copy = cloneCardFreshCopy(src, run.nextSortId());
            run.hand.push(copy);
        }
        applyPlayingCardsAdded(run.jokers, 2);
    } else if (key === "c_hanged_man") {
        const sorted = tList.slice().sort((a, b) => a - b);
        for (let i = 0; i < sorted.length; i++) {
            if (run.hand[sorted[i]].enhancement === "m_glass") hangedGlass++;
        }
        for (let i = sorted.length - 1; i >= 0; i--) {
            const rem = run.hand.splice(sorted[i], 1)[0];
            run.destroyedCards.push(rem);
        }
    } else if (key === "c_familiar") {
        destroyAndCreate(run, 3, "Familiar");
    } else if (key === "c_grim") {
        destroyAndCreate(run, 2, "Grim");
    } else if (key === "c_incantation") {
        destroyAndCreate(run, 4, "Incantation");
    } else if (key === "c_immolate") {
        const temp = run.hand.slice();
        run.rng.pseudoshuffle(temp, "immolate");
        const n = Math.min(5, temp.length);
        for (let i = 0; i < n; i++) {
            const pos = run.hand.findIndex((c) => c.sortId === temp[i].sortId);
            if (pos !== -1) {
                const rem = run.hand.splice(pos, 1)[0];
                run.destroyedCards.push(rem);
            }
        }
        run.dollars += 20;
    } else if (key === "c_hermit") {
        run.dollars += Math.max(0, Math.min(20, run.dollars));
    } else if (key === "c_temperance") {
        let sum = 0;
        for (let i = 0; i < run.jokers.length; i++) sum += helpers.jokerSellValue(run.jokers[i]);
        run.dollars += Math.min(50, sum);
    } else if (key === "c_fool") {
        if (run.consumables.length < run.consumableSlots && run.lastTarotPlanet) {
            helpers.addConsumable(run.lastTarotPlanet);
        }
    } else if (key === "c_emperor" || key === "c_high_priestess") {
        const cset = key === "c_emperor" ? "Tarot" : "Planet";
        const app = key === "c_emperor" ? "emp" : "pri";
        const n = Math.min(2, Math.max(0, run.consumableSlots - run.consumables.length));
        for (let i = 0; i < n; i++) {
            if (run.consumables.length < run.consumableSlots) {
                const k = helpers.createConsumableKey(cset, app, false);
                helpers.addConsumable(k);
            }
        }
    } else if (key === "c_judgement") {
        const j = helpers.createJoker(null, false, "jud", "Direct");
        helpers.addJoker(j);
    } else if (key === "c_soul") {
        const j = helpers.createJoker(null, true, "sou", "Direct");
        helpers.addJoker(j);
    } else if (key === "c_wraith") {
        const j = helpers.createJoker(0.99, false, "wra", "Direct");
        helpers.addJoker(j);
        run.dollars = 0;
    } else if (key === "c_ankh") {
        const ids = run.jokers.map((j) => j.sortId).sort((a, b) => a - b);
        const pickSid = ids[elementIndex(run.rng, "ankh_choice", ids.length)];
        const chosen = run.jokers.find((j) => j.sortId === pickSid);
        for (let i = run.jokers.length - 1; i >= 0; i--) {
            if (run.jokers[i].sortId !== pickSid && !run.jokers[i].eternal) {
                helpers.removeJokerAt(i);
            }
        }
        if (chosen) {
            if (chosen.id === "j_todo_list") {
                rollToDoHand(run.rng, run.hands, null);
            }
            const copy = Object.assign({}, chosen, {
                sortId: run.nextSortId(),
                uid: 0,
                edition: chosen.edition === "negative" ? null : chosen.edition,
                debuffed: chosen.perishTally === 0,
                flipped: false,
                state: Object.assign({}, chosen.state),
            });
            copy.uid = copy.sortId;
            helpers.addUsed(copy.id);
            helpers.addCopiedJoker(copy);
        }
    } else if (key === "c_wheel_of_fortune") {
        if (run.rng.random("wheel_of_fortune") < run.probNormal / 4.0) {
            const pool = editionlessJokerSortIds(run).sort((a, b) => a - b);
            const sid = pool[elementIndex(run.rng, "wheel_of_fortune", pool.length)];
            const ed = pollEdition(run.rng, "wheel_of_fortune", 1.0, true, true, run.editionRate);
            const target = run.jokers.find((j) => j.sortId === sid);
            if (target) target.edition = ed;
            msg = ed ? "Edition: " + ed + "!" : "Nope!";
        } else {
            msg = "Nope!";
        }
    } else if (key === "c_ectoplasm") {
        const pool = editionlessJokerSortIds(run).sort((a, b) => a - b);
        const sid = pool[elementIndex(run.rng, "ectoplasm", pool.length)];
        const target = run.jokers.find((j) => j.sortId === sid);
        if (target) target.edition = "negative";
        run.jokerSlots += 1;
        run.handSize -= run.ectoMinus;
        run.ectoMinus += 1;
    } else if (key === "c_hex") {
        const pool = editionlessJokerSortIds(run).sort((a, b) => a - b);
        const sid = pool[elementIndex(run.rng, "hex", pool.length)];
        const target = run.jokers.find((j) => j.sortId === sid);
        if (target) target.edition = "polychrome";
        for (let i = run.jokers.length - 1; i >= 0; i--) {
            if (run.jokers[i].sortId !== sid && !run.jokers[i].eternal) {
                helpers.removeJokerAt(i);
            }
        }
    } else if (key === "c_black_hole") {
        for (let i = 0; i < HAND_LIST.length; i++) {
            levelUpHand(run.hands, HAND_LIST[i], 1);
        }
    } else if (set === "Planet") {
        const ht = handForPlanet(key);
        if (ht) levelUpHand(run.hands, ht, 1);
    }

    if (set === "Tarot" || set === "Planet") {
        run.lastTarotPlanet = key;
    }

    // Constellation & Glass Joker using_consumeable hooks
    for (let i = 0; i < run.jokers.length; i++) {
        const res = helpers.resolveEffective(i);
        if (!res || res.blueprint) continue;
        const j = run.jokers[res.idx];
        if (j.id === "j_constellation" && set === "Planet") {
            j.state.xMult += 0.1;
        } else if (j.id === "j_glass" && key === "c_hanged_man" && hangedGlass > 0) {
            j.state.xMult += 0.75 * hangedGlass;
        }
    }

    return { ok: true, msg };
}
