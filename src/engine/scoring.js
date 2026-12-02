// Full evaluate_play scoring pipeline ported from sim/core/src/scoring.rs.

import { cardChipBonus, levelUpHand } from "./cards.js";
import { getPokerHandInfo } from "./handeval.js";
import { debuffHandForBlind, modifyHandForBlind, isCardDebuffedByBlind } from "./blinds.js";
import {
    findJoker,
    editionScoringMods,
    runBeforeHandHooks,
    getScoringCardRepetitions,
    getOnScoringCardEffects,
    getOnHeldCardEffects,
    getHeldCardRepetitions,
    runJokerAreaPhase,
    checkJokerDestroysCard,
    runOnCardsDestroyedHooks,
    runAfterHandHooks,
    runOnDebuffedHandHooks,
} from "./jokers.js";

/** @typedef {import("./contracts.js").Card} Card */
/** @typedef {import("./contracts.js").JokerInstance} JokerInstance */
/** @typedef {import("./contracts.js").HandsTable} HandsTable */
/** @typedef {import("./contracts.js").ActiveBlind} ActiveBlind */
/** @typedef {import("./contracts.js").EvalMods} EvalMods */
/** @typedef {import("./contracts.js").HandType} HandType */
/** @typedef {import("./contracts.js").JokerEnv} JokerEnv */
/** @typedef {import("./contracts.js").JokerOutbox} JokerOutbox */
/** @typedef {import("./contracts.js").HandEvalContext} HandEvalContext */
/** @typedef {import("./contracts.js").ScoringEvent} ScoringEvent */
/** @typedef {import("./contracts.js").PlayResult} PlayResult */
/** @typedef {import("./contracts.js").RngState} RngState */

/**
 * @typedef {object} EvaluatePlayContext
 * @property {Card[]} play
 * @property {Card[]} held
 * @property {JokerInstance[]} jokers
 * @property {HandsTable} handsTable
 * @property {RngState} rng
 * @property {ActiveBlind | null} blind
 * @property {HandType} mostPlayed
 * @property {{ value: number }} dollarsRef
 * @property {EvalMods} mods
 * @property {number} probNormal
 * @property {boolean} balance
 * @property {boolean} [chipsDollarCap]
 * @property {JokerEnv} env
 * @property {JokerOutbox} out
 */

/**
 * @param {Card} card
 * @param {number} probNormal
 * @param {RngState} rng
 * @returns {{ eff: { chips: number, mult: number, xMult: number, pDollars: number, edChips: number, edMult: number, edXMult: number }, luckyTrigger: boolean }}
 */
function evalCardPlay(card, probNormal, rng) {
    const eff = {
        chips: 0,
        mult: 0,
        xMult: 0,
        pDollars: 0,
        edChips: 0,
        edMult: 0,
        edXMult: 0,
    };
    let luckyTrigger = false;
    if (card.debuff) return { eff, luckyTrigger };

    eff.chips = cardChipBonus(card);
    if (card.enhancement === "m_mult") {
        eff.mult = 4;
    } else if (card.enhancement === "m_lucky") {
        if (rng.random("lucky_mult") < probNormal / 5.0) {
            luckyTrigger = true;
            eff.mult = 20;
        }
    }
    if (card.enhancement === "m_glass") {
        eff.xMult = 2.0;
    }

    let pDollars = 0;
    if (card.seal === "Gold") pDollars += 3;
    if (card.enhancement === "m_lucky" && rng.random("lucky_money") < probNormal / 15.0) {
        luckyTrigger = true;
        pDollars += 20;
    }
    eff.pDollars = pDollars;

    const ed = editionScoringMods(card.edition);
    eff.edChips = ed.chips;
    eff.edMult = ed.mult;
    eff.edXMult = ed.xMult;
    return { eff, luckyTrigger };
}

/**
 * @param {Card} card
 * @returns {{ xMult: number }}
 */
function evalCardHeld(card) {
    if (card.debuff) return { xMult: 0 };
    if (card.enhancement === "m_steel") return { xMult: 1.5 };
    return { xMult: 0 };
}

/**
 * @param {EvaluatePlayContext} ctx
 * @returns {PlayResult}
 */
export function evaluatePlay(ctx) {
    const {
        play,
        held,
        jokers,
        handsTable,
        rng,
        blind,
        mostPlayed,
        dollarsRef,
        mods,
        probNormal,
        balance,
        chipsDollarCap,
        env,
        out,
    } = ctx;

    const dollarsBefore = dollarsRef.value;
    const info = getPokerHandInfo(play, mods);
    const handType = info.handType;
    let scoring = info.scoring;
    const pokerHands = info.pokerHands;

    const row = handsTable[handType];
    row.played += 1;
    row.playedThisRound += 1;
    row.visible = true;

    if (findJoker(jokers, "j_splash")) {
        scoring = [];
        for (let i = 0; i < play.length; i++) scoring.push(i);
    } else {
        for (let i = 0; i < play.length; i++) {
            if (play[i].enhancement === "m_stone" && scoring.indexOf(i) === -1) {
                scoring.push(i);
            }
        }
    }
    scoring.sort((a, b) => a - b);

    const dollarsBeforeBlind = dollarsRef.value;
    const debuffedHand = debuffHandForBlind(blind, play.length, handType, handsTable, dollarsRef, mostPlayed);
    if (dollarsRef.value !== dollarsBeforeBlind) {
        env.dollars = dollarsRef.value;
    }

    let handChips = 0;
    let mult = 0;
    /** @type {number[]} */
    const destroyed = [];
    /** @type {ScoringEvent[]} */
    const events = [];

    /** @type {HandEvalContext} */
    const hCtx = {
        fullHand: play,
        scoring: scoring,
        handType: handType,
        held: held,
        pokerHands: pokerHands,
        handsTable: handsTable,
    };

    /**
     * @param {number} idx
     * @param {boolean} pareidolia
     * @param {boolean} smeared
     * @returns {void}
     */
    function redebuffPlayCard(idx, pareidolia, smeared) {
        play[idx].debuff = isCardDebuffedByBlind(blind, play[idx], pareidolia, smeared);
        play[idx].playedThisAnte = false;
    }

    if (!debuffedHand) {
        runBeforeHandHooks(
            jokers,
            hCtx,
            env,
            out,
            dollarsRef,
            rng,
            (ht, amt) => levelUpHand(handsTable, ht, amt),
            redebuffPlayCard
        );

        mult = handsTable[handType].mult;
        handChips = handsTable[handType].chips;

        if (blind) {
            const modRes = modifyHandForBlind(blind, mult, handChips);
            mult = modRes.mult;
            handChips = modRes.handChips;
            if (modRes.modded) {
                events.push({ kind: "blind_mod", chips: handChips, mult: mult });
            }
        }

        // Scoring cards phase
        for (let sIdx = 0; sIdx < scoring.length; sIdx++) {
            const i = scoring[sIdx];
            if (play[i].debuff) {
                if (blind) blind.triggered = true;
                events.push({ kind: "card_debuffed", card: play[i] });
                continue;
            }
            let reps = 1;
            if (play[i].seal === "Red") reps += 1;
            reps += getScoringCardRepetitions(jokers, hCtx, play[i], env);

            for (let r = 0; r < reps; r++) {
                const { eff: baseEff, luckyTrigger } = evalCardPlay(play[i], probNormal, rng);
                if (baseEff.pDollars > 0) out.dollarBuffer += baseEff.pDollars;

                const jEffs = getOnScoringCardEffects(jokers, hCtx, play[i], luckyTrigger, env, out, rng);

                if (baseEff.chips !== 0) handChips += baseEff.chips;
                if (baseEff.mult !== 0) mult += baseEff.mult;
                if (baseEff.pDollars !== 0) dollarsRef.value += baseEff.pDollars;
                if (baseEff.xMult !== 0) mult *= baseEff.xMult;
                if (baseEff.edChips !== 0) handChips += baseEff.edChips;
                if (baseEff.edMult !== 0) mult += baseEff.edMult;
                if (baseEff.edXMult !== 0) mult *= baseEff.edXMult;

                events.push({
                    kind: "card",
                    card: play[i],
                    retrigger: r > 0,
                    dChips: baseEff.chips + baseEff.edChips,
                    dMult: baseEff.mult + baseEff.edMult,
                    xMult: (baseEff.xMult || 1) * (baseEff.edXMult || 1),
                    dMoney: baseEff.pDollars,
                    curChips: handChips,
                    curMult: mult,
                });

                for (let k = 0; k < jEffs.length; k++) {
                    const je = jEffs[k];
                    if (je.chips !== 0) handChips += je.chips;
                    if (je.mult !== 0) mult += je.mult;
                    if (je.dollars !== 0) dollarsRef.value += je.dollars;
                    if (je.xMult !== 0) mult *= je.xMult;
                    if (je.permaBonus !== 0) play[i].permaBonus = (play[i].permaBonus || 0) + je.permaBonus;

                    events.push({
                        kind: "card_joker",
                        card: play[i],
                        joker: je.joker,
                        dChips: je.chips,
                        dMult: je.mult,
                        xMult: je.xMult || 1,
                        dMoney: je.dollars,
                        permaBonus: je.permaBonus,
                        curChips: handChips,
                        curMult: mult,
                    });
                }
            }
        }

        // Held cards phase
        for (let hi = 0; hi < held.length; hi++) {
            let total = 1;
            let j = 0;
            while (j < total) {
                const card = held[hi];
                const baseEff = evalCardHeld(card);
                const jEffs = getOnHeldCardEffects(jokers, hCtx, card, env, out, rng);
                if (j === 0) {
                    const hasEffects = baseEff.xMult !== 0 || jEffs.length > 0;
                    if (card.seal === "Red" && !card.debuff && hasEffects) total += 1;
                    total += getHeldCardRepetitions(jokers, hasEffects);
                }
                if (baseEff.xMult !== 0) {
                    mult *= baseEff.xMult;
                    events.push({
                        kind: "held_card",
                        card: card,
                        xMult: baseEff.xMult,
                        curChips: handChips,
                        curMult: mult,
                    });
                }
                for (let k = 0; k < jEffs.length; k++) {
                    const je = jEffs[k];
                    if (je.dollars !== 0) dollarsRef.value += je.dollars;
                    if (je.hMult !== 0) mult += je.hMult;
                    if (je.xMult !== 0) mult *= je.xMult;
                    events.push({
                        kind: "held_joker",
                        card: card,
                        joker: je.joker,
                        dMult: je.hMult,
                        xMult: je.xMult || 1,
                        dMoney: je.dollars,
                        curChips: handChips,
                        curMult: mult,
                    });
                }
                j++;
            }
        }

        // Joker area phase
        const blindTriggered = blind ? !!blind.triggered : false;
        runJokerAreaPhase(jokers, hCtx, handsTable, blindTriggered, env, out, dollarsRef, rng, (ev) => {
            if (ev.dChips) handChips += ev.dChips;
            if (ev.dMult) mult += ev.dMult;
            if (ev.xMult) mult *= ev.xMult;
            ev.curChips = handChips;
            ev.curMult = mult;
            events.push(ev);
        });

        // Plasma balance
        if (balance) {
            const half = Math.floor((handChips + mult) / 2.0);
            handChips = half;
            mult = half;
            events.push({ kind: "plasma", curChips: handChips, curMult: mult });
        }

        // Challenge: Rich get Richer (Chips cannot exceed current $)
        if (chipsDollarCap) {
            const cap = Math.max(0, dollarsRef.value);
            if (handChips > cap) {
                handChips = cap;
                events.push({ kind: "chips_cap", curChips: handChips, curMult: mult });
            }
        }

        // Destruction pass
        for (let sIdx = 0; sIdx < scoring.length; sIdx++) {
            const idx = scoring[sIdx];
            const card = play[idx];
            let d = checkJokerDestroysCard(jokers, play, env, out);
            if (card.enhancement === "m_glass" && !card.debuff && rng.random("glass") < probNormal / 4.0) {
                d = true;
            }
            if (d) {
                destroyed.push(idx);
                if (card.enhancement === "m_glass" && !card.debuff) {
                    events.push({ kind: "glass_shatter", card: play[idx] });
                }
            }
        }
        if (destroyed.length > 0) {
            const dCards = destroyed.map((i) => play[i]);
            runOnCardsDestroyedHooks(jokers, dCards);
        }
    } else {
        mult = 0;
        handChips = 0;
        const blindTriggered = blind ? !!blind.triggered : false;
        runOnDebuffedHandHooks(jokers, blindTriggered, dollarsRef, out);
        events.push({ kind: "hand_debuffed", curChips: 0, curMult: 0 });
    }

    const score = Math.floor(handChips * mult);
    runAfterHandHooks(jokers, out);

    return {
        handType,
        scoring,
        chips: handChips,
        mult,
        score,
        debuffedHand,
        destroyed,
        dollarsDelta: dollarsRef.value - dollarsBefore,
        events,
        baseChips: handsTable[handType].chips,
        baseMult: handsTable[handType].mult,
        level: handsTable[handType].level,
    };
}
