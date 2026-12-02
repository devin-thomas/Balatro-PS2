// Joker passives, target resets, environment construction, and outbox application for BalatroRun.

import { cardFrontFromIndex, sortCards, makeCard } from "./cards.js";
import { CONSUMABLE_BY_ID } from "./items_data.js";
import { resolveEffectiveJoker } from "./jokers.js";
import { elementIndex } from "./pools.js";
import { calculateRerollCost, createJokerForRun, createConsumableKey } from "./shop.js";

/** @typedef {import("./contracts.js").Suit} Suit */
/** @typedef {import("./contracts.js").Card} Card */
/** @typedef {import("./contracts.js").HandType} HandType */
/** @typedef {import("./contracts.js").EvalMods} EvalMods */
/** @typedef {import("./contracts.js").JokerInstance} JokerInstance */
/** @typedef {import("./contracts.js").JokerEnv} JokerEnv */
/** @typedef {import("./contracts.js").JokerOutbox} JokerOutbox */
/** @typedef {import("./contracts.js").PlayResult} PlayResult */
/** @typedef {import("./contracts.js").HandPreview} HandPreview */
/** @typedef {import("./contracts.js").EvalBreakdown} EvalBreakdown */
/** @typedef {import("./contracts.js").ActionResult} ActionResult */
/** @typedef {import("./contracts.js").BalatroRun} BalatroRun */

/**
 * @param {BalatroRun} run
 * @param {JokerInstance} j
 * @returns {void}
 */
export function jokerPassivesOnImpl(run, j) {
    if (j.id === "j_juggler") run.handSize += 1;
    else if (j.id === "j_drunkard") {
        run.roundResetsDiscards += 1;
        run.discardsLeft += 1;
    } else if (j.id === "j_merry_andy") {
        run.handSize -= 1;
        run.roundResetsDiscards += 3;
        run.discardsLeft += 3;
    } else if (j.id === "j_credit_card") run.bankruptAt -= 20;
    else if (j.id === "j_chicot") {
        if (run.activeBlind && run.activeBlind.proto.isBoss && !run.activeBlind.disabled) {
            run.disableBoss();
        }
    } else if (j.id === "j_chaos") {
        run.freeRerolls += 1;
        calculateRerollCost(run, true);
    } else if (j.id === "j_turtle_bean") {
        run.handSize += Math.floor(j.state.extra);
    } else if (j.id === "j_oops") {
        run.probNormal *= 2.0;
    } else if (j.id === "j_to_the_moon") {
        run.interestAmount += 1;
    } else if (j.id === "j_troubadour") {
        run.handSize += 2;
        run.roundResetsHands -= 1;
    } else if (j.id === "j_stuntman") {
        run.handSize -= 2;
    }
}

/**
 * @param {BalatroRun} run
 * @param {JokerInstance} j
 * @returns {void}
 */
export function jokerPassivesOffImpl(run, j) {
    if (j.id === "j_juggler") run.handSize -= 1;
    else if (j.id === "j_drunkard") {
        run.roundResetsDiscards -= 1;
        run.discardsLeft -= 1;
    } else if (j.id === "j_merry_andy") {
        run.handSize += 1;
        run.roundResetsDiscards -= 3;
        run.discardsLeft -= 3;
    } else if (j.id === "j_credit_card") run.bankruptAt += 20;
    else if (j.id === "j_chaos") {
        run.freeRerolls -= 1;
        calculateRerollCost(run, true);
    } else if (j.id === "j_turtle_bean") {
        run.handSize -= Math.floor(j.state.extra);
    } else if (j.id === "j_oops") {
        run.probNormal /= 2.0;
    } else if (j.id === "j_to_the_moon") {
        run.interestAmount -= 1;
    } else if (j.id === "j_troubadour") {
        run.handSize -= 2;
        run.roundResetsHands += 1;
    } else if (j.id === "j_stuntman") {
        run.handSize += 2;
    }
}

/**
 * @param {BalatroRun} run
 * @param {number} idx
 * @param {boolean} debuff
 * @returns {void}
 */
export function setJokerDebuffedImpl(run, idx, debuff) {
    const j = run.jokers[idx];
    if (!j) return;
    if (j.perishTally === 0 && !debuff) return;
    if (j.debuffed === debuff) return;
    j.debuffed = debuff;
    if (debuff) run.jokerPassivesOff(j);
    else run.jokerPassivesOn(j);
}

/**
 * @param {BalatroRun} run
 * @returns {void}
 */
export function jokerSellingCardPassImpl(run) {
    for (let i = 0; i < run.jokers.length; i++) {
        const res = resolveEffectiveJoker(run.jokers, i);
        if (!res || res.blueprint) continue;
        if (run.jokers[res.idx].id === "j_campfire") run.jokers[res.idx].state.xMult += 0.25;
    }
}

/**
 * @param {BalatroRun} run
 * @returns {{ sortId: number, rank: number, suit: Suit }[]}
 */
export function validResetCardsImpl(run) {
    /** @type {{ sortId: number, rank: number, suit: Suit }[]} */
    const all = [];
    const lists = [run.deck, run.hand, run.discardPile];
    for (let a = 0; a < lists.length; a++) {
        for (let i = 0; i < lists[a].length; i++) {
            const c = lists[a][i];
            if (c.enhancement !== "m_stone") all.push({ sortId: c.sortId, rank: c.rank, suit: c.suit });
        }
    }
    all.sort((a, b) => a.sortId - b.sortId);
    return all;
}

/**
 * @param {BalatroRun} run
 * @returns {void}
 */
export function resetIdolCardImpl(run) {
    run.idolRank = 14;
    run.idolSuit = "Spades";
    const cards = run.validResetCards();
    if (cards.length > 0) {
        const pick = cards[elementIndex(run.rng, "idol" + run.ante, cards.length)];
        run.idolRank = pick.rank;
        run.idolSuit = pick.suit;
    }
}

/**
 * @param {BalatroRun} run
 * @returns {void}
 */
export function resetMailRankImpl(run) {
    run.mailCardId = 14;
    const cards = run.validResetCards();
    if (cards.length > 0) {
        const pick = cards[elementIndex(run.rng, "mail" + run.ante, cards.length)];
        run.mailCardId = pick.rank;
    }
}

/**
 * @param {BalatroRun} run
 * @returns {void}
 */
export function resetAncientCardImpl(run) {
    /** @type {readonly Suit[]} */
    const order = ["Spades", "Hearts", "Clubs", "Diamonds"];
    const pool = order.filter((s) => s !== run.ancientSuit);
    run.ancientSuit = pool[elementIndex(run.rng, "anc" + run.ante, pool.length)];
}

/**
 * @param {BalatroRun} run
 * @returns {void}
 */
export function resetCastleCardImpl(run) {
    run.castleSuit = "Spades";
    const cards = run.validResetCards();
    if (cards.length > 0) {
        const pick = cards[elementIndex(run.rng, "cas" + run.ante, cards.length)];
        run.castleSuit = pick.suit;
    }
}

/**
 * @param {BalatroRun} run
 * @param {readonly Card[]} [inPlay]
 * @returns {JokerEnv}
 */
export function jokerEnvImpl(run, inPlay) {
    const extraPlay = inPlay || [];
    let steel = 0,
        stone = 0,
        driver = 0,
        nine = 0,
        len = 0;
    const lists = [run.deck, run.hand, run.discardPile, extraPlay];
    for (let a = 0; a < lists.length; a++) {
        for (let i = 0; i < lists[a].length; i++) {
            const c = lists[a][i];
            len++;
            if (c.enhancement === "m_steel") steel++;
            else if (c.enhancement === "m_stone") stone++;
            if (c.enhancement) driver++;
            if (c.enhancement !== "m_stone" && c.rank === 9) nine++;
        }
    }
    let planetsUsed = 0;
    const uKeys = Object.keys(run.consumableUsage);
    for (let i = 0; i < uKeys.length; i++) {
        const m = CONSUMABLE_BY_ID[uKeys[i]];
        if (m && m.set === "Planet") planetsUsed++;
    }
    return {
        ante: run.ante,
        probNormal: run.probNormal,
        deckLen: run.deck.length,
        discardsLeft: run.discardsLeft,
        discardsUsedRound: run.discardsUsedRound,
        handsLeft: run.handsLeft,
        handsPlayedRound: run.handsPlayedRound,
        handsPlayedTotal: run.handsPlayedTotal,
        dollars: run.dollars,
        skips: run.skips,
        consumablesLen: run.consumables.length,
        consumableSlots: run.consumableSlots,
        jokerSlots: run.jokerSlots,
        tarotsUsed: run.tarotsUsed,
        planetsUsed: planetsUsed,
        mailCardId: run.mailCardId,
        idolRank: run.idolRank,
        idolSuit: run.idolSuit,
        ancientSuit: run.ancientSuit,
        castleSuit: run.castleSuit,
        discountPercent: run.discountPercent,
        observatory: !!run.usedVouchers["v_observatory"],
        consumableKeys: run.consumables.map((c) => c.id),
        playingCardsLen: len,
        startingDeckSize: run.startingDeckSize,
        steelTally: steel,
        stoneTally: stone,
        driverTally: driver,
        nineTally: nine,
        blindIsBoss: !!(run.activeBlind && run.activeBlind.proto.isBoss),
        blindChips: run.activeBlind ? run.activeBlind.chips : 0,
        gameChips: run.chips,
        sortIdBase: run.sortIdCounter,
    };
}

/**
 * @param {BalatroRun} run
 * @param {JokerOutbox} out
 * @returns {void}
 */
export function applyJokerOutboxImpl(run, out) {
    run.sortIdCounter += out.sortIdsUsed || 0;
    run.playingCardCounter += out.playingCardsDelta || 0;
    for (let i = 0; i < out.events.length; i++) {
        const ev = out.events[i];
        if (ev.type === "create_consumable") {
            const k = createConsumableKey(run, ev.set, ev.append, false);
            run.addConsumable(k);
        } else if (ev.type === "destroy_joker") {
            const pos = run.jokers.findIndex((j) => j.sortId === ev.sortId);
            if (pos !== -1) run.removeJokerAt(pos);
        } else if (ev.type === "set_gros_michel_extinct") {
            run.poolFlags["gros_michel_extinct"] = true;
        } else if (ev.type === "create_jokers") {
            for (let k = 0; k < ev.count; k++) {
                const j = createJokerForRun(run, 0.0, false, "rif", "Direct");
                run.addJoker(j);
            }
        } else if (ev.type === "disable_boss") {
            run.disableBoss();
        } else if (ev.type === "burglar") {
            run.handsLeft += 3;
            run.discardsLeft = 0;
        } else if (ev.type === "create_marble_stone") {
            const fIdx = elementIndex(run.rng, "marb_fr" + run.ante, 52);
            const front = cardFrontFromIndex(fIdx);
            run.playingCardCounter += 1;
            const card = makeCard(front.rank, front.suit, run.nextSortId(), { enhancement: "m_stone" });
            run.deck.unshift(card);
        } else if (ev.type === "create_certificate") {
            const fIdx = elementIndex(run.rng, "cert_fr" + run.ante, 52);
            const front = cardFrontFromIndex(fIdx);
            const sPoll = run.rng.random("certsl" + run.ante);
            /** @type {import("./contracts.js").Seal} */
            let seal = "Purple";
            if (sPoll > 0.75) seal = "Red";
            else if (sPoll > 0.5) seal = "Blue";
            else if (sPoll > 0.25) seal = "Gold";
            run.playingCardCounter += 1;
            const card = makeCard(front.rank, front.suit, run.nextSortId(), { seal });
            run.hand.push(card);
            sortCards(run.hand, run.handSort);
        } else if (ev.type === "gift_card") {
            for (let k = 0; k < run.jokers.length; k++) run.jokers[k].extraValue += 1;
            for (let k = 0; k < run.consumables.length; k++) run.consumables[k].extraValue += 1;
        } else if (ev.type === "turtle_bean_shrink") {
            run.handSize -= 1;
        }
    }
}
