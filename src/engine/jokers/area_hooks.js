// Independent Joker-area phase scoring hooks.

import { cardIsSuitFlush, cardIsSuitNormal, cardIsSuitBypassDebuff } from "../cards.js";
import { CONSUMABLE_BY_ID } from "../items_data.js";
import {
    JOKER_TYPED_HAND,
    JOKER_T_MULT,
    JOKER_T_CHIPS,
    editionScoringMods,
    findJoker,
    resolveEffectiveJoker,
    swashbucklerMult,
} from "./common.js";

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
 * @param {number} idx
 * @param {JokerEnv} env
 * @returns {number}
 */
function liveJokerXMult(jokers, idx, env) {
    const j = jokers[idx];
    if (j.id === "j_throwback") return 1.0 + env.skips * 0.25;
    if (j.id === "j_stencil") {
        let stencils = 0;
        for (let i = 0; i < jokers.length; i++) {
            if (jokers[i].id === "j_stencil") stencils++;
        }
        return env.jokerSlots - jokers.length + stencils;
    }
    return j.state.xMult;
}

/**
 * @param {JokerInstance} j
 * @param {HandEvalContext} ctx
 * @param {HandsTable} handsTable
 * @param {number} njokers
 * @param {number} swash
 * @param {number} liveX
 * @param {boolean} smeared
 * @param {boolean} blindTriggered
 * @param {JokerEnv} env
 * @param {JokerOutbox} out
 * @param {{ value: number }} dollarsRef
 * @param {RngState} rng
 * @returns {{ multMod: number, chipMod: number, xMultMod: number } | null}
 */
function singleJokerMain(
    j,
    ctx,
    handsTable,
    njokers,
    swash,
    liveX,
    smeared,
    blindTriggered,
    env,
    out,
    dollarsRef,
    rng
) {
    const eff = { multMod: 0, chipMod: 0, xMultMod: 0 };

    if (j.id === "j_loyalty_card") {
        const n = env.handsPlayedTotal - j.handsAtCreate;
        const rem = (((4 - n) % 6) + 6) % 6;
        if (rem === 5) {
            eff.xMultMod = 4.0;
            return eff;
        }
        return null;
    }

    if (j.id !== "j_seeing_double" && liveX > 1.0) {
        const th = JOKER_TYPED_HAND[j.id];
        if (!th || ctx.pokerHands.results[th].length > 0) {
            eff.xMultMod = liveX;
            return eff;
        }
    }

    if (JOKER_T_MULT[j.id] && ctx.pokerHands.results[JOKER_TYPED_HAND[j.id]].length > 0) {
        eff.multMod = JOKER_T_MULT[j.id];
        return eff;
    }
    if (JOKER_T_CHIPS[j.id] && ctx.pokerHands.results[JOKER_TYPED_HAND[j.id]].length > 0) {
        eff.chipMod = JOKER_T_CHIPS[j.id];
        return eff;
    }

    if (j.id === "j_half") {
        if (ctx.fullHand.length <= 3) {
            eff.multMod = 20;
            return eff;
        }
    } else if (j.id === "j_abstract") {
        eff.multMod = 3 * njokers;
        return eff;
    } else if (j.id === "j_acrobat") {
        if (env.handsLeft === 0) {
            eff.xMultMod = 3.0;
            return eff;
        }
    } else if (j.id === "j_mystic_summit") {
        if (env.discardsLeft === 0) {
            eff.multMod = 15;
            return eff;
        }
    } else if (j.id === "j_misprint") {
        eff.multMod = rng.randomRange("misprint", 0, 23);
        return eff;
    } else if (j.id === "j_banner") {
        if (env.discardsLeft > 0) {
            eff.chipMod = 30 * env.discardsLeft;
            return eff;
        }
    } else if (j.id === "j_stuntman") {
        eff.chipMod = 250;
        return eff;
    } else if (j.id === "j_matador") {
        if (blindTriggered) {
            dollarsRef.value += 8;
            out.dollarBuffer += 8;
            return eff;
        }
    } else if (j.id === "j_supernova") {
        eff.multMod = handsTable[ctx.handType].played;
        return eff;
    } else if (j.id === "j_ceremonial") {
        if (j.state.mult > 0) {
            eff.multMod = j.state.mult;
            return eff;
        }
    } else if (j.id === "j_vagabond") {
        if (env.consumablesLen + out.consumableBuffer < env.consumableSlots && env.dollars <= 4) {
            out.consumableBuffer += 1;
            out.events.push({ type: "create_consumable", set: "Tarot", append: "vag" });
            return eff;
        }
    } else if (j.id === "j_superposition") {
        if (env.consumablesLen + out.consumableBuffer < env.consumableSlots) {
            let hasAce = false;
            for (let k = 0; k < ctx.scoring.length; k++) {
                const sc = ctx.fullHand[ctx.scoring[k]];
                if (sc.enhancement !== "m_stone" && sc.rank === 14) {
                    hasAce = true;
                    break;
                }
            }
            if (hasAce && ctx.pokerHands.results["Straight"].length > 0) {
                out.consumableBuffer += 1;
                out.events.push({ type: "create_consumable", set: "Tarot", append: "sup" });
                return null;
            }
        }
    } else if (j.id === "j_seance") {
        if (
            env.consumablesLen + out.consumableBuffer < env.consumableSlots &&
            ctx.pokerHands.results["Straight Flush"].length > 0
        ) {
            out.consumableBuffer += 1;
            out.events.push({ type: "create_consumable", set: "Spectral", append: "sea" });
            return null;
        }
    } else if (j.id === "j_flower_pot") {
        /** @type {readonly Suit[]} */
        const order = ["Hearts", "Diamonds", "Spades", "Clubs"];
        const suits = [0, 0, 0, 0];
        for (let k = 0; k < ctx.scoring.length; k++) {
            const c = ctx.fullHand[ctx.scoring[k]];
            if (c.enhancement !== "m_wild") {
                for (let s = 0; s < 4; s++) {
                    if (cardIsSuitBypassDebuff(c, order[s], smeared) && suits[s] === 0) {
                        suits[s]++;
                        break;
                    }
                }
            }
        }
        for (let k = 0; k < ctx.scoring.length; k++) {
            const c = ctx.fullHand[ctx.scoring[k]];
            if (c.enhancement === "m_wild") {
                for (let s = 0; s < 4; s++) {
                    if (cardIsSuitNormal(c, order[s], smeared) && suits[s] === 0) {
                        suits[s]++;
                        break;
                    }
                }
            }
        }
        if (suits[0] > 0 && suits[1] > 0 && suits[2] > 0 && suits[3] > 0) {
            eff.xMultMod = 3.0;
            return eff;
        }
    } else if (j.id === "j_seeing_double") {
        /** @type {readonly Suit[]} */
        const order = ["Hearts", "Diamonds", "Spades", "Clubs"];
        const suits = [0, 0, 0, 0];
        for (let k = 0; k < ctx.scoring.length; k++) {
            const c = ctx.fullHand[ctx.scoring[k]];
            if (c.enhancement !== "m_wild") {
                for (let s = 0; s < 4; s++) {
                    if (cardIsSuitNormal(c, order[s], smeared)) suits[s]++;
                }
            }
        }
        /** @type {readonly [number, Suit][]} */
        const wildOrder = [
            [3, "Clubs"],
            [1, "Diamonds"],
            [2, "Spades"],
            [0, "Hearts"],
        ];
        for (let k = 0; k < ctx.scoring.length; k++) {
            const c = ctx.fullHand[ctx.scoring[k]];
            if (c.enhancement === "m_wild") {
                for (let s = 0; s < 4; s++) {
                    const idxS = wildOrder[s][0];
                    if (cardIsSuitNormal(c, wildOrder[s][1], smeared) && suits[idxS] === 0) {
                        suits[idxS]++;
                        break;
                    }
                }
            }
        }
        if (suits[3] > 0 && (suits[0] > 0 || suits[1] > 0 || suits[2] > 0)) {
            eff.xMultMod = 2.0;
            return eff;
        }
    } else if (j.id === "j_wee") {
        eff.chipMod = j.state.chips;
        return eff;
    } else if (j.id === "j_castle") {
        if (j.state.chips > 0) {
            eff.chipMod = j.state.chips;
            return eff;
        }
    } else if (j.id === "j_blue_joker") {
        if (env.deckLen > 0) {
            eff.chipMod = 2 * env.deckLen;
            return eff;
        }
    } else if (j.id === "j_erosion") {
        const liveCards = env.playingCardsLen + out.playingCardsDelta;
        const missing = env.startingDeckSize - liveCards;
        if (missing > 0) {
            eff.multMod = 4 * missing;
            return eff;
        }
    } else if (j.id === "j_square" || j.id === "j_runner" || j.id === "j_ice_cream") {
        eff.chipMod = j.state.chips;
        return eff;
    } else if (j.id === "j_stone") {
        if (env.stoneTally > 0) {
            eff.chipMod = 25 * env.stoneTally;
            return eff;
        }
    } else if (j.id === "j_steel_joker") {
        if (env.steelTally > 0) {
            eff.xMultMod = 1.0 + 0.2 * env.steelTally;
            return eff;
        }
    } else if (j.id === "j_bull") {
        const total = env.dollars + out.dollarBuffer;
        if (total > 0) {
            eff.chipMod = 2 * total;
            return eff;
        }
    } else if (j.id === "j_drivers_license") {
        if (env.driverTally >= 16) {
            eff.xMultMod = 3.0;
            return eff;
        }
    } else if (j.id === "j_blackboard") {
        let allBlack = true;
        for (let k = 0; k < ctx.held.length; k++) {
            const hc = ctx.held[k];
            if (!cardIsSuitFlush(hc, "Clubs", smeared) && !cardIsSuitFlush(hc, "Spades", smeared)) {
                allBlack = false;
                break;
            }
        }
        if (allBlack) {
            eff.xMultMod = 3.0;
            return eff;
        }
    } else if (j.id === "j_stencil") {
        if (env.jokerSlots - njokers > 0) {
            eff.xMultMod = liveX;
            return eff;
        }
    } else if (j.id === "j_swashbuckler") {
        if (swash > 0) {
            eff.multMod = swash;
            return eff;
        }
    } else if (j.id === "j_joker") {
        eff.multMod = 4;
        return eff;
    } else if (
        j.id === "j_trousers" ||
        j.id === "j_ride_the_bus" ||
        j.id === "j_flash" ||
        j.id === "j_popcorn" ||
        j.id === "j_green_joker" ||
        j.id === "j_red_card"
    ) {
        if (j.state.mult > 0) {
            eff.multMod = j.state.mult;
            return eff;
        }
    } else if (j.id === "j_fortune_teller") {
        if (env.tarotsUsed > 0) {
            eff.multMod = env.tarotsUsed;
            return eff;
        }
    } else if (j.id === "j_gros_michel") {
        eff.multMod = 15;
        return eff;
    } else if (j.id === "j_cavendish") {
        eff.xMultMod = 3.0;
        return eff;
    } else if (j.id === "j_card_sharp") {
        if (handsTable[ctx.handType].playedThisRound > 1) {
            eff.xMultMod = 3.0;
            return eff;
        }
    } else if (j.id === "j_bootstraps") {
        const total = env.dollars + out.dollarBuffer;
        const steps = Math.floor(total / 5.0);
        if (steps >= 1) {
            eff.multMod = 2 * steps;
            return eff;
        }
    } else if (j.id === "j_caino") {
        if (j.state.extra > 1.0) {
            eff.xMultMod = j.state.extra;
            return eff;
        }
    }

    return null;
}

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {HandEvalContext} ctx
 * @param {HandsTable} handsTable
 * @param {boolean} blindTriggered
 * @param {JokerEnv} env
 * @param {JokerOutbox} out
 * @param {{ value: number }} dollarsRef
 * @param {RngState} rng
 * @param {(ev: ScoringEvent) => void} emitEvent
 * @returns {void}
 */
export function runJokerAreaPhase(jokers, ctx, handsTable, blindTriggered, env, out, dollarsRef, rng, emitEvent) {
    const njokers = jokers.length;
    const total = njokers + env.consumableKeys.length;
    const smeared = findJoker(jokers, "j_smeared");

    for (let i = 0; i < total; i++) {
        const edition = i < njokers && !jokers[i].debuffed ? jokers[i].edition : null;
        const edMods = editionScoringMods(edition);
        if (edMods.chips > 0) {
            emitEvent({
                kind: "joker_edition",
                joker: jokers[i],
                dChips: edMods.chips,
                dMult: 0,
                xMult: 0,
                label: "+" + edMods.chips,
            });
        }
        if (edMods.mult > 0) {
            emitEvent({
                kind: "joker_edition",
                joker: jokers[i],
                dChips: 0,
                dMult: edMods.mult,
                xMult: 0,
                label: "+" + edMods.mult,
            });
        }

        if (i < njokers) {
            const res = resolveEffectiveJoker(jokers, i);
            if (res) {
                const target = jokers[res.idx];
                const swash = swashbucklerMult(jokers, res.idx, env.discountPercent);
                const liveX = liveJokerXMult(jokers, res.idx, env);
                const eff = singleJokerMain(
                    target,
                    ctx,
                    handsTable,
                    njokers,
                    swash,
                    liveX,
                    smeared,
                    blindTriggered,
                    env,
                    out,
                    dollarsRef,
                    rng
                );
                if (eff && (eff.multMod !== 0 || eff.chipMod !== 0 || eff.xMultMod !== 0)) {
                    emitEvent({
                        kind: "joker_main",
                        joker: jokers[i],
                        dChips: eff.chipMod,
                        dMult: eff.multMod,
                        xMult: eff.xMultMod,
                    });
                }
            }
        } else {
            const cKey = env.consumableKeys[i - njokers];
            const cMeta = CONSUMABLE_BY_ID[cKey];
            if (env.observatory && cMeta && cMeta.handType === ctx.handType) {
                emitEvent({ kind: "observatory", key: cKey, xMult: 1.5 });
            }
        }

        if (i < njokers) {
            const otherRarity = jokers[i].rarity;
            const otherSortId = jokers[i].sortId;
            for (let v = 0; v < njokers; v++) {
                const resV = resolveEffectiveJoker(jokers, v);
                if (!resV) continue;
                const jv = jokers[resV.idx];
                if (jv.id === "j_baseball" && otherRarity === 2 && jv.sortId !== otherSortId) {
                    emitEvent({ kind: "joker_on_joker", joker: jokers[v], target: jokers[i], xMult: 1.5 });
                }
            }
        }

        if (edMods.xMult > 0) {
            emitEvent({
                kind: "joker_edition",
                joker: jokers[i],
                dChips: 0,
                dMult: 0,
                xMult: edMods.xMult,
                label: "X" + edMods.xMult,
            });
        }
    }
}
