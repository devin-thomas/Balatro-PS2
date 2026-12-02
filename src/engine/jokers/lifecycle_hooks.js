// Blind, discard, destruction, and end-of-round Joker lifecycle hooks.

import { HANDS_PAIRS_ORDER, cardIsSuitNormal, cardIsFaceNormal } from "../cards.js";
import { jokerSellCost, findJoker, resolveEffectiveJoker, applyPlayingCardsAdded } from "./common.js";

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
 * @param {JokerEnv} env
 * @param {JokerOutbox} out
 * @param {RngState} rng
 * @returns {void}
 */
export function runSettingBlindHooks(jokers, env, out, rng) {
    /** @type {Record<number, boolean>} */
    const sliced = Object.create(null);
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        const target = jokers[res.idx];
        const bp = res.blueprint;
        if (sliced[target.sortId]) continue;
        const rootSliced = !!sliced[jokers[i].sortId];

        if (target.id === "j_chicot" && !bp && env.blindIsBoss) {
            out.events.push({ type: "disable_boss" });
        } else if (target.id === "j_madness" && !bp && !env.blindIsBoss) {
            target.state.xMult += 0.5;
            /** @type {number[]} */
            const cand = [];
            for (let k = 0; k < jokers.length; k++) {
                const jk = jokers[k];
                if (jk.sortId !== target.sortId && !jk.eternal && !sliced[jk.sortId]) {
                    cand.push(jk.sortId);
                }
            }
            if (cand.length > 0) {
                cand.sort((a, b) => a - b);
                const pick = cand[rng.randomRange("madness", 1, cand.length) - 1];
                if (!rootSliced) {
                    sliced[pick] = true;
                    out.events.push({ type: "destroy_joker", sortId: pick });
                }
            }
        } else if (target.id === "j_burglar" && !rootSliced) {
            out.events.push({ type: "burglar" });
        } else if (target.id === "j_riff_raff" && !rootSliced && jokers.length + out.jokerBuffer < env.jokerSlots) {
            const count = Math.min(2, env.jokerSlots - (jokers.length + out.jokerBuffer));
            if (count > 0) {
                out.jokerBuffer += count;
                out.events.push({ type: "create_jokers", count });
            }
        } else if (
            target.id === "j_cartomancer" &&
            !rootSliced &&
            env.consumablesLen + out.consumableBuffer < env.consumableSlots
        ) {
            out.consumableBuffer += 1;
            out.events.push({ type: "create_consumable", set: "Tarot", append: "car" });
        } else if (target.id === "j_ceremonial" && !bp) {
            if (res.idx + 1 < jokers.length) {
                const victim = jokers[res.idx + 1];
                if (!victim.eternal && !sliced[victim.sortId]) {
                    sliced[victim.sortId] = true;
                    out.jokerBuffer -= 1;
                    const sc = jokerSellCost(victim, env.discountPercent);
                    target.state.mult += 2 * sc;
                    out.events.push({ type: "destroy_joker", sortId: victim.sortId });
                }
            }
        } else if (target.id === "j_marble" && !rootSliced) {
            out.events.push({ type: "create_marble_stone" });
            applyPlayingCardsAdded(jokers, 1);
        }
    }
}

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {JokerOutbox} out
 * @returns {void}
 */
export function runFirstHandDrawnHooks(jokers, out) {
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        if (jokers[res.idx].id === "j_certificate") {
            out.events.push({ type: "create_certificate" });
            applyPlayingCardsAdded(jokers, 1);
        }
    }
}

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {readonly Card[]} fullHand
 * @param {JokerEnv} env
 * @param {JokerOutbox} out
 * @returns {boolean}
 */
export function checkJokerDestroysCard(jokers, fullHand, env, out) {
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res || res.blueprint) continue;
        const j = jokers[res.idx];
        if (
            j.id === "j_sixth_sense" &&
            fullHand.length === 1 &&
            fullHand[0].enhancement !== "m_stone" &&
            fullHand[0].rank === 6 &&
            env.handsPlayedRound === 0
        ) {
            if (env.consumablesLen + out.consumableBuffer < env.consumableSlots) {
                out.consumableBuffer += 1;
                out.events.push({ type: "create_consumable", set: "Spectral", append: "sixth" });
            }
            return true;
        }
    }
    return false;
}

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {readonly Card[]} destroyedCards
 * @returns {void}
 */
export function runOnCardsDestroyedHooks(jokers, destroyedCards) {
    const pareidolia = findJoker(jokers, "j_pareidolia");
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res || res.blueprint) continue;
        const j = jokers[res.idx];
        if (j.id === "j_caino") {
            let faces = 0;
            for (let k = 0; k < destroyedCards.length; k++) {
                if (cardIsFaceNormal(destroyedCards[k], pareidolia)) faces++;
            }
            j.state.extra += faces;
        } else if (j.id === "j_glass") {
            let glass = 0;
            for (let k = 0; k < destroyedCards.length; k++) {
                if (destroyedCards[k].enhancement === "m_glass") glass++;
            }
            j.state.xMult += 0.75 * glass;
        }
    }
}

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {JokerOutbox} out
 * @returns {void}
 */
export function runAfterHandHooks(jokers, out) {
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res || res.blueprint) continue;
        const j = jokers[res.idx];
        if (j.id === "j_ice_cream") {
            if (j.state.chips - 5 <= 0) out.events.push({ type: "destroy_joker", sortId: j.sortId });
            else j.state.chips -= 5;
        } else if (j.id === "j_selzer") {
            if (j.state.extra - 1 <= 0) out.events.push({ type: "destroy_joker", sortId: j.sortId });
            else j.state.extra -= 1;
        }
    }
}

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {boolean} blindTriggered
 * @param {{ value: number }} dollarsRef
 * @param {JokerOutbox} out
 * @returns {void}
 */
export function runOnDebuffedHandHooks(jokers, blindTriggered, dollarsRef, out) {
    if (!blindTriggered) return;
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        if (jokers[res.idx].id === "j_matador") {
            dollarsRef.value += 8;
            out.dollarBuffer += 8;
        }
    }
}

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {readonly Card[]} selected
 * @param {boolean} hook
 * @param {HandsTable} handsTable
 * @param {EvalMods} mods
 * @param {JokerEnv} env
 * @param {(selected: readonly Card[], mods: EvalMods) => void} levelUpFn
 * @returns {void}
 */
export function runPreDiscardHooks(jokers, selected, hook, handsTable, mods, env, levelUpFn) {
    if (hook || env.discardsUsedRound > 0) return;
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        if (jokers[res.idx].id === "j_burnt") {
            levelUpFn(selected, mods);
        }
    }
}

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {Card} card
 * @param {readonly Card[]} selected
 * @param {JokerEnv} env
 * @param {JokerOutbox} out
 * @param {{ value: number }} dollarsRef
 * @returns {boolean}
 */
export function runOnDiscardCardHooks(jokers, card, selected, env, out, dollarsRef) {
    const pareidolia = findJoker(jokers, "j_pareidolia");
    const smeared = findJoker(jokers, "j_smeared");
    const last = selected.length > 0 && selected[selected.length - 1].sortId === card.sortId;
    let removed = false;

    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        const j = jokers[res.idx];
        const bp = res.blueprint;

        if (j.id === "j_ramen" && !bp) {
            if (j.state.xMult - 0.01 <= 1.0) out.events.push({ type: "destroy_joker", sortId: j.sortId });
            else j.state.xMult -= 0.01;
        } else if (j.id === "j_yorick" && !bp) {
            if (j.state.extra <= 1) {
                j.state.extra = 23;
                j.state.xMult += 1.0;
            } else {
                j.state.extra -= 1;
            }
        } else if (j.id === "j_trading" && !bp) {
            if (env.discardsUsedRound <= 0 && selected.length === 1) {
                dollarsRef.value += 3;
                removed = true;
            }
        } else if (j.id === "j_castle" && !bp) {
            if (!card.debuff && cardIsSuitNormal(card, env.castleSuit, smeared)) {
                j.state.chips += 3;
            }
        } else if (j.id === "j_mail") {
            if (!card.debuff && card.enhancement !== "m_stone" && card.rank === env.mailCardId) {
                dollarsRef.value += 5;
            }
        } else if (j.id === "j_hit_the_road" && !bp) {
            if (!card.debuff && card.enhancement !== "m_stone" && card.rank === 11) {
                j.state.xMult += 0.5;
            }
        } else if (j.id === "j_green_joker" && !bp) {
            if (last) j.state.mult = Math.max(0, j.state.mult - 1);
        } else if (j.id === "j_faceless" && last) {
            let faces = 0;
            for (let k = 0; k < selected.length; k++) {
                if (cardIsFaceNormal(selected[k], pareidolia)) faces++;
            }
            if (faces >= 3) dollarsRef.value += 5;
        }
    }
    return removed;
}

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {HandsTable} handsTable
 * @param {boolean} gameOver
 * @param {JokerEnv} env
 * @param {JokerOutbox} out
 * @param {RngState} rng
 * @returns {boolean}
 */
export function runEndOfRoundJokerHooks(jokers, handsTable, gameOver, env, out, rng) {
    let go = gameOver;
    let savedAny = false;
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res || res.blueprint) continue;
        const j = jokers[res.idx];
        if (j.id === "j_campfire") {
            if (env.blindIsBoss && j.state.xMult > 1.0) j.state.xMult = 1.0;
        } else if (j.id === "j_rocket") {
            if (env.blindIsBoss) j.state.extra += 2;
        } else if (j.id === "j_turtle_bean") {
            if (j.state.extra - 1 <= 0) {
                out.events.push({ type: "destroy_joker", sortId: j.sortId });
            } else {
                j.state.extra -= 1;
                out.events.push({ type: "turtle_bean_shrink" });
            }
        } else if (j.id === "j_invisible") {
            j.state.extra += 1;
        } else if (j.id === "j_popcorn") {
            if (j.state.mult - 4 <= 0) out.events.push({ type: "destroy_joker", sortId: j.sortId });
            else j.state.mult -= 4;
        } else if (j.id === "j_todo_list") {
            /** @type {HandType[]} */
            const pool = [];
            for (let k = 0; k < HANDS_PAIRS_ORDER.length; k++) {
                const ht = HANDS_PAIRS_ORDER[k];
                if (handsTable[ht] && handsTable[ht].visible && ht !== j.state.toDoHand) pool.push(ht);
            }
            if (pool.length === 0) {
                j.state.toDoHand = "High Card";
            } else {
                const drawn = pool[rng.randomRange("to_do", 1, pool.length) - 1];
                j.state.toDoHand = rng.picks
                    ? rng.picks.decide({ kind: "todo_reroll", sort_id: j.sortId }, drawn, pool)
                    : drawn;
            }
        } else if (j.id === "j_egg") {
            j.extraValue += 3;
        } else if (j.id === "j_gift") {
            out.events.push({ type: "gift_card" });
        } else if (j.id === "j_hit_the_road") {
            if (j.state.xMult > 1.0) j.state.xMult = 1.0;
        } else if (j.id === "j_gros_michel") {
            if (rng.random("gros_michel") < env.probNormal / 6.0) {
                out.events.push({ type: "destroy_joker", sortId: j.sortId });
                out.events.push({ type: "set_gros_michel_extinct" });
            }
        } else if (j.id === "j_cavendish") {
            if (rng.random("cavendish") < env.probNormal / 1000.0) {
                out.events.push({ type: "destroy_joker", sortId: j.sortId });
            }
        } else if (j.id === "j_mr_bones") {
            if (go && env.blindChips > 0 && env.gameChips / env.blindChips >= 0.25) {
                out.events.push({ type: "destroy_joker", sortId: j.sortId });
                go = false;
                savedAny = true;
            }
        }
    }
    return savedAny;
}

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {JokerEnv} env
 * @returns {number}
 */
export function getJokerDollarBonus(jokers, env) {
    let total = 0;
    for (let i = 0; i < jokers.length; i++) {
        const j = jokers[i];
        if (j.debuffed) continue;
        if (j.id === "j_golden") total += 4;
        else if (j.id === "j_cloud_9") total += env.nineTally;
        else if (j.id === "j_rocket") total += Math.floor(j.state.extra);
        else if (j.id === "j_satellite") total += env.planetsUsed;
        else if (j.id === "j_delayed_grat" && env.discardsUsedRound === 0 && env.discardsLeft > 0) {
            total += 2 * env.discardsLeft;
        }
    }
    return total;
}
