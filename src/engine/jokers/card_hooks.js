// Before-hand, on-scoring card, held-card, and repetition Joker hooks.

import { HANDS_PAIRS_ORDER, cardIsSuitNormal, cardIsFaceNormal, cloneCardFreshCopy } from "../cards.js";
import { JOKER_SUIT_MULT, findJoker, resolveEffectiveJoker, applyPlayingCardsAdded } from "./common.js";

/** @typedef {import("../contracts.js").Suit} Suit */
/** @typedef {import("../contracts.js").Card} Card */
/** @typedef {import("../contracts.js").HandType} HandType */
/** @typedef {import("../contracts.js").HandsTable} HandsTable */
/** @typedef {import("../contracts.js").EvalMods} EvalMods */
/** @typedef {import("../contracts.js").JokerInstance} JokerInstance */
/** @typedef {import("../contracts.js").JokerEnv} JokerEnv */
/** @typedef {import("../contracts.js").JokerOutbox} JokerOutbox */
/** @typedef {import("../contracts.js").HandEvalContext} HandEvalContext */
/** @typedef {import("../contracts.js").ScoringEvent} ScoringEvent */
/** @typedef {import("../contracts.js").RngState} RngState */

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {HandEvalContext} ctx
 * @param {JokerEnv} env
 * @param {JokerOutbox} out
 * @param {{ value: number }} dollarsRef
 * @param {RngState} rng
 * @param {(ht: HandType, amt: number) => void} levelUpFn
 * @param {(idx: number, pareidolia: boolean, smeared: boolean) => void} redebuffFn
 * @returns {void}
 */
export function runBeforeHandHooks(jokers, ctx, env, out, dollarsRef, rng, levelUpFn, redebuffFn) {
    const pareidolia = findJoker(jokers, "j_pareidolia");
    const smeared = findJoker(jokers, "j_smeared");
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        const j = jokers[res.idx];
        const bp = res.blueprint;

        if (j.id === "j_trousers" && !bp) {
            if (ctx.pokerHands.results["Two Pair"].length > 0 || ctx.pokerHands.results["Full House"].length > 0) {
                j.state.mult += 2;
            }
        } else if (j.id === "j_space") {
            if (rng.random("space") < env.probNormal / 4.0) {
                levelUpFn(ctx.handType, 1);
            }
        } else if (j.id === "j_square" && !bp) {
            if (ctx.fullHand.length === 4) {
                j.state.chips += 4;
            }
        } else if (j.id === "j_runner" && !bp) {
            if (ctx.pokerHands.results["Straight"].length > 0) {
                j.state.chips += 15;
            }
        } else if (j.id === "j_midas_mask" && !bp) {
            for (let k = 0; k < ctx.scoring.length; k++) {
                const si = ctx.scoring[k];
                if (cardIsFaceNormal(ctx.fullHand[si], pareidolia)) {
                    ctx.fullHand[si].enhancement = "m_gold";
                    redebuffFn(si, pareidolia, smeared);
                }
            }
        } else if (j.id === "j_vampire" && !bp) {
            let enhCount = 0;
            for (let k = 0; k < ctx.scoring.length; k++) {
                const si = ctx.scoring[k];
                const c = ctx.fullHand[si];
                if (c.enhancement && !c.debuff) {
                    enhCount++;
                    c.enhancement = null;
                    redebuffFn(si, pareidolia, smeared);
                }
            }
            if (enhCount > 0) {
                j.state.xMult += 0.1 * enhCount;
            }
        } else if (j.id === "j_todo_list") {
            if (ctx.handType === j.state.toDoHand) {
                dollarsRef.value += 4;
                out.dollarBuffer += 4;
            }
        } else if (j.id === "j_dna") {
            if (env.handsPlayedRound === 0 && ctx.fullHand.length === 1) {
                const copy = cloneCardFreshCopy(ctx.fullHand[0], env.sortIdBase + ++out.sortIdsUsed);
                out.playingCardsDelta += 1;
                ctx.held.push(copy);
                applyPlayingCardsAdded(jokers, 1);
            }
        } else if (j.id === "j_ride_the_bus" && !bp) {
            let hasFace = false;
            for (let k = 0; k < ctx.scoring.length; k++) {
                if (cardIsFaceNormal(ctx.fullHand[ctx.scoring[k]], pareidolia)) {
                    hasFace = true;
                    break;
                }
            }
            if (hasFace) j.state.mult = 0;
            else j.state.mult += 1;
        } else if (j.id === "j_obelisk" && !bp) {
            const playedCur = ctx.handsTable[ctx.handType].played;
            let reset = true;
            for (let k = 0; k < HANDS_PAIRS_ORDER.length; k++) {
                const ht = HANDS_PAIRS_ORDER[k];
                if (ht === ctx.handType) continue;
                const row = ctx.handsTable[ht];
                if (row.played >= playedCur && row.visible) reset = false;
            }
            if (reset) {
                if (j.state.xMult > 1.0) j.state.xMult = 1.0;
            } else {
                j.state.xMult += 0.2;
            }
        } else if (j.id === "j_green_joker" && !bp) {
            j.state.mult += 1;
        }
    }
}

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {HandEvalContext} ctx
 * @param {Card} card
 * @param {JokerEnv} env
 * @returns {number}
 */
export function getScoringCardRepetitions(jokers, ctx, card, env) {
    const pareidolia = findJoker(jokers, "j_pareidolia");
    let reps = 0;
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        const j = jokers[res.idx];
        if (j.id === "j_sock_and_buskin") {
            if (cardIsFaceNormal(card, pareidolia)) reps += 1;
        } else if (j.id === "j_hanging_chad") {
            const firstSortId = ctx.scoring.length > 0 ? ctx.fullHand[ctx.scoring[0]].sortId : -1;
            if (firstSortId === card.sortId) reps += 2;
        } else if (j.id === "j_dusk") {
            if (env.handsLeft === 0) reps += 1;
        } else if (j.id === "j_selzer") {
            reps += 1;
        } else if (j.id === "j_hack") {
            if (card.enhancement !== "m_stone" && card.rank >= 2 && card.rank <= 5) reps += 1;
        }
    }
    return reps;
}

/**
 * @typedef {object} ScoringCardEffect
 * @property {JokerInstance} joker
 * @property {number} chips
 * @property {number} mult
 * @property {number} xMult
 * @property {number} dollars
 * @property {number} permaBonus
 */

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {HandEvalContext} ctx
 * @param {Card} card
 * @param {boolean} luckyTrigger
 * @param {JokerEnv} env
 * @param {JokerOutbox} out
 * @param {RngState} rng
 * @returns {ScoringCardEffect[]}
 */
export function getOnScoringCardEffects(jokers, ctx, card, luckyTrigger, env, out, rng) {
    const pareidolia = findJoker(jokers, "j_pareidolia");
    const smeared = findJoker(jokers, "j_smeared");
    const id = card.enhancement === "m_stone" ? null : card.rank;
    /** @type {ScoringCardEffect[]} */
    const effs = [];

    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        const j = jokers[res.idx];
        const bp = res.blueprint;
        const rootJoker = jokers[i];
        const eff = { joker: rootJoker, chips: 0, mult: 0, xMult: 0, dollars: 0, permaBonus: 0 };
        let triggered = false;

        if (j.id === "j_hiker") {
            eff.permaBonus = 5;
            triggered = true;
        } else if (j.id === "j_lucky_cat" && !bp) {
            if (luckyTrigger) {
                j.state.xMult += 0.25;
                triggered = true;
            }
        } else if (j.id === "j_wee" && !bp) {
            if (id === 2) {
                j.state.chips += 8;
                triggered = true;
            }
        } else if (j.id === "j_idol") {
            if (id === env.idolRank && cardIsSuitNormal(card, env.idolSuit, smeared)) {
                eff.xMult = 2.0;
                triggered = true;
            }
        } else if (j.id === "j_fibonacci") {
            if (id === 2 || id === 3 || id === 5 || id === 8 || id === 14) {
                eff.mult = 8;
                triggered = true;
            }
        } else if (j.id === "j_rough_gem") {
            if (cardIsSuitNormal(card, "Diamonds", smeared)) {
                eff.dollars = 1;
                out.dollarBuffer += 1;
                triggered = true;
            }
        } else if (j.id === "j_onyx_agate") {
            if (cardIsSuitNormal(card, "Clubs", smeared)) {
                eff.mult = 7;
                triggered = true;
            }
        } else if (j.id === "j_arrowhead") {
            if (cardIsSuitNormal(card, "Spades", smeared)) {
                eff.chips = 50;
                triggered = true;
            }
        } else if (j.id === "j_bloodstone") {
            if (cardIsSuitNormal(card, "Hearts", smeared) && rng.random("bloodstone") < env.probNormal / 2.0) {
                eff.xMult = 1.5;
                triggered = true;
            }
        } else if (j.id === "j_ancient") {
            if (env.ancientSuit && cardIsSuitNormal(card, env.ancientSuit, smeared)) {
                eff.xMult = 1.5;
                triggered = true;
            }
        } else if (j.id === "j_triboulet") {
            if (id === 12 || id === 13) {
                eff.xMult = 2.0;
                triggered = true;
            }
        } else if (j.id === "j_photograph") {
            let firstFaceSortId = -1;
            for (let k = 0; k < ctx.scoring.length; k++) {
                const sc = ctx.fullHand[ctx.scoring[k]];
                if (cardIsFaceNormal(sc, pareidolia)) {
                    firstFaceSortId = sc.sortId;
                    break;
                }
            }
            if (firstFaceSortId === card.sortId) {
                eff.xMult = 2.0;
                triggered = true;
            }
        } else if (j.id === "j_8_ball") {
            if (
                env.consumablesLen + out.consumableBuffer < env.consumableSlots &&
                id === 8 &&
                rng.random("8ball") < env.probNormal / 4.0
            ) {
                out.consumableBuffer += 1;
                out.events.push({ type: "create_consumable", set: "Tarot", append: "8ba" });
                triggered = true;
            }
        } else if (j.id === "j_scary_face") {
            if (cardIsFaceNormal(card, pareidolia)) {
                eff.chips = 30;
                triggered = true;
            }
        } else if (j.id === "j_smiley") {
            if (cardIsFaceNormal(card, pareidolia)) {
                eff.mult = 5;
                triggered = true;
            }
        } else if (j.id === "j_ticket") {
            if (card.enhancement === "m_gold") {
                eff.dollars = 4;
                out.dollarBuffer += 4;
                triggered = true;
            }
        } else if (j.id === "j_scholar") {
            if (id === 14) {
                eff.chips = 20;
                eff.mult = 4;
                triggered = true;
            }
        } else if (j.id === "j_walkie_talkie") {
            if (id === 10 || id === 4) {
                eff.chips = 10;
                eff.mult = 4;
                triggered = true;
            }
        } else if (j.id === "j_business") {
            if (cardIsFaceNormal(card, pareidolia) && rng.random("business") < env.probNormal / 2.0) {
                eff.dollars = 2;
                out.dollarBuffer += 2;
                triggered = true;
            }
        } else if (j.id === "j_even_steven") {
            if (id !== null && id <= 10 && id % 2 === 0) {
                eff.mult = 4;
                triggered = true;
            }
        } else if (j.id === "j_odd_todd") {
            if (id !== null && ((id <= 10 && id % 2 === 1) || id === 14)) {
                eff.chips = 31;
                triggered = true;
            }
        } else if (JOKER_SUIT_MULT[j.id]) {
            if (cardIsSuitNormal(card, JOKER_SUIT_MULT[j.id], smeared)) {
                eff.mult = 3;
                triggered = true;
            }
        }

        if (triggered) effs.push(eff);
    }
    return effs;
}

/**
 * @typedef {object} HeldCardEffect
 * @property {JokerInstance} joker
 * @property {number} hMult
 * @property {number} xMult
 * @property {number} dollars
 */

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {HandEvalContext} ctx
 * @param {Card} card
 * @param {JokerEnv} env
 * @param {JokerOutbox} out
 * @param {RngState} rng
 * @returns {HeldCardEffect[]}
 */
export function getOnHeldCardEffects(jokers, ctx, card, env, out, rng) {
    const pareidolia = findJoker(jokers, "j_pareidolia");
    /** @type {HeldCardEffect[]} */
    const effs = [];
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        const j = jokers[res.idx];
        const eff = { joker: jokers[i], hMult: 0, xMult: 0, dollars: 0 };
        let triggered = false;

        if (j.id === "j_shoot_the_moon") {
            if (card.rank === 12 && card.enhancement !== "m_stone") {
                if (!card.debuff) eff.hMult = 13;
                triggered = true;
            }
        } else if (j.id === "j_baron") {
            if (card.rank === 13 && card.enhancement !== "m_stone") {
                if (!card.debuff) eff.xMult = 1.5;
                triggered = true;
            }
        } else if (j.id === "j_reserved_parking") {
            if (cardIsFaceNormal(card, pareidolia) && rng.random("parking") < env.probNormal / 2.0) {
                eff.dollars = 1;
                out.dollarBuffer += 1;
                triggered = true;
            }
        } else if (j.id === "j_raised_fist") {
            let tempMult = 15;
            let tempId = 15;
            let raisedSortId = -1;
            for (let k = 0; k < ctx.held.length; k++) {
                const hc = ctx.held[k];
                if (tempId >= hc.rank && hc.enhancement !== "m_stone") {
                    tempMult = hc.nominal;
                    tempId = hc.rank;
                    raisedSortId = hc.sortId;
                }
            }
            if (raisedSortId === card.sortId) {
                if (!card.debuff) eff.hMult = 2 * tempMult;
                triggered = true;
            }
        }

        if (triggered) effs.push(eff);
    }
    return effs;
}

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {boolean} hasEffects
 * @returns {number}
 */
export function getHeldCardRepetitions(jokers, hasEffects) {
    if (!hasEffects) return 0;
    let reps = 0;
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        if (jokers[res.idx].id === "j_mime") reps += 1;
    }
    return reps;
}
