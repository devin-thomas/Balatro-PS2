// Complete 150-Joker engine ported from sim/core/src/jokers/mod.rs & effects.rs.

import {
    HANDS_PAIRS_ORDER,
    cardIsSuitFlush,
    cardIsSuitNormal,
    cardIsSuitBypassDebuff,
    cardIsFaceNormal,
    cloneCardFreshCopy,
} from "./cards.js";
import { JOKER_BY_ID, CONSUMABLE_BY_ID } from "./items_data.js";

/** @typedef {import("./contracts.js").Suit} Suit */
/** @typedef {import("./contracts.js").Card} Card */
/** @typedef {import("./contracts.js").HandType} HandType */
/** @typedef {import("./contracts.js").HandsTable} HandsTable */
/** @typedef {import("./contracts.js").EvalMods} EvalMods */
/** @typedef {import("./contracts.js").JokerEdition} JokerEdition */
/** @typedef {import("./contracts.js").JokerInstanceOpts} JokerInstanceOpts */
/** @typedef {import("./contracts.js").JokerInstance} JokerInstance */
/** @typedef {import("./contracts.js").JokerState} JokerState */
/** @typedef {import("./contracts.js").JokerEnv} JokerEnv */
/** @typedef {import("./contracts.js").JokerOutbox} JokerOutbox */
/** @typedef {import("./contracts.js").HandEvalContext} HandEvalContext */
/** @typedef {import("./contracts.js").ScoringEvent} ScoringEvent */
/** @typedef {import("./contracts.js").RngState} RngState */
/** @typedef {import("./contracts.js").BalatroRun} BalatroRun */

/**
 * @param {string} jokerId
 * @param {number} sortId
 * @param {JokerInstanceOpts} [opts]
 * @returns {JokerInstance}
 */
export function createJokerInstance(jokerId, sortId, opts) {
    const o = opts || {};
    const meta = JOKER_BY_ID[jokerId];
    /** @type {JokerState} */
    const state = {
        mult: 0,
        chips: 0,
        xMult: 1.0,
        extra: 0,
        toDoHand: o.toDoHand || "High Card",
    };
    if (jokerId === "j_popcorn") state.mult = 20;
    else if (jokerId === "j_ice_cream") state.chips = 100;
    else if (jokerId === "j_selzer") state.extra = 10;
    else if (jokerId === "j_ramen" || jokerId === "j_duo" || jokerId === "j_tribe") state.xMult = 2.0;
    else if (jokerId === "j_trio" || jokerId === "j_order") state.xMult = 3.0;
    else if (jokerId === "j_family") state.xMult = 4.0;
    else if (jokerId === "j_turtle_bean") state.extra = 5;
    else if (jokerId === "j_rocket") state.extra = 1;
    else if (jokerId === "j_yorick") state.extra = 23;
    else if (jokerId === "j_caino") state.extra = 1.0;
    else if (jokerId === "j_invisible") state.extra = 0;

    return {
        uid: sortId,
        sortId: sortId,
        id: meta.id,
        name: meta.name,
        rarity: meta.rarity,
        cost: meta.cost,
        gx: meta.gx,
        gy: meta.gy,
        edition: o.edition || null, // null | "foil" | "holo" | "polychrome" | "negative"
        eternal: !!o.eternal,
        perishTally: o.perishTally !== undefined ? o.perishTally : null, // null | 0..5
        rental: !!o.rental,
        pinned: !!o.pinned,
        extraValue: o.extraValue || 0,
        debuffed: !!o.debuffed,
        flipped: !!o.flipped,
        handsAtCreate: o.handsAtCreate || 0,
        state: state,
        popScale: 0,
    };
}

/**
 * @param {JokerEdition | null | undefined} edition
 * @returns {number}
 */
export function editionExtraCost(edition) {
    if (edition === "holo") return 3;
    if (edition === "foil") return 2;
    if (edition === "polychrome" || edition === "negative") return 5;
    return 0;
}

/**
 * @param {number} baseCost
 * @param {JokerEdition | null | undefined} edition
 * @param {number} discountPercent
 * @param {boolean} couponed
 * @returns {number}
 */
export function itemBuyCost(baseCost, edition, discountPercent, couponed) {
    if (couponed) return 0;
    const raw = ((baseCost + editionExtraCost(edition) + 0.5) * (100 - (discountPercent || 0))) / 100.0;
    return Math.max(1, Math.floor(raw));
}

/**
 * @param {number} baseCost
 * @param {JokerEdition | null | undefined} edition
 * @param {number} discountPercent
 * @param {number} extraValue
 * @returns {number}
 */
export function itemSellCost(baseCost, edition, discountPercent, extraValue) {
    const cost = itemBuyCost(baseCost, edition, discountPercent, false);
    return Math.max(1, Math.floor(cost / 2)) + (extraValue || 0);
}

/**
 * @param {JokerInstance} j
 * @param {number} discountPercent
 * @returns {number}
 */
export function jokerSellCost(j, discountPercent) {
    if (j.rental) return 1 + (j.extraValue || 0);
    return itemSellCost(JOKER_BY_ID[j.id].cost, j.edition, discountPercent, j.extraValue);
}

/**
 * @param {JokerEdition | string | null | undefined} edition
 * @returns {{ chips: number, mult: number, xMult: number }}
 */
export function editionScoringMods(edition) {
    if (edition === "foil") return { chips: 50, mult: 0, xMult: 0 };
    if (edition === "holo") return { chips: 0, mult: 10, xMult: 0 };
    if (edition === "polychrome") return { chips: 0, mult: 0, xMult: 1.5 };
    return { chips: 0, mult: 0, xMult: 0 };
}

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {string} id
 * @returns {boolean}
 */
export function findJoker(jokers, id) {
    for (let i = 0; i < jokers.length; i++) {
        if (jokers[i].id === id && !jokers[i].debuffed) return true;
    }
    return false;
}

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {number} startIdx
 * @returns {{ idx: number, blueprint: boolean } | null}
 */
export function resolveEffectiveJoker(jokers, startIdx) {
    let idx = startIdx;
    let depth = 0;
    let blueprint = false;
    while (true) {
        const j = jokers[idx];
        if (!j || j.debuffed) return null;
        if (j.id === "j_blueprint") {
            if (idx + 1 >= jokers.length) return null;
            depth++;
            if (depth > jokers.length + 1) return null;
            blueprint = true;
            idx = idx + 1;
        } else if (j.id === "j_brainstorm") {
            if (idx === 0) return null;
            depth++;
            if (depth > jokers.length + 1) return null;
            blueprint = true;
            idx = 0;
        } else {
            return { idx, blueprint };
        }
    }
}

/**
 * @param {RngState} rng
 * @param {HandsTable} handsTable
 * @param {HandType | null} oldHand
 * @param {number | null} [sortId]
 * @returns {HandType}
 */
export function rollToDoHand(rng, handsTable, oldHand, sortId = null) {
    /** @type {HandType[]} */
    const pool = [];
    for (let i = 0; i < HANDS_PAIRS_ORDER.length; i++) {
        const ht = HANDS_PAIRS_ORDER[i];
        if (handsTable[ht] && handsTable[ht].visible) pool.push(ht);
    }
    if (pool.length === 0) return "High Card";
    while (true) {
        const idx = rng.randomRange("to_do", 1, pool.length) - 1;
        const pick = pool[idx];
        if (pick !== oldHand || pool.length === 1) {
            if (sortId !== null && rng.picks) {
                return rng.picks.decide({ kind: "todo_create", sort_id: sortId }, pick, pool);
            }
            return pick;
        }
    }
}

/** @type {Record<string, HandType>} */
const JOKER_TYPED_HAND = {
    j_jolly: "Pair",
    j_sly: "Pair",
    j_duo: "Pair",
    j_zany: "Three of a Kind",
    j_wily: "Three of a Kind",
    j_trio: "Three of a Kind",
    j_mad: "Two Pair",
    j_clever: "Two Pair",
    j_crazy: "Straight",
    j_devious: "Straight",
    j_order: "Straight",
    j_droll: "Flush",
    j_crafty: "Flush",
    j_tribe: "Flush",
    j_family: "Four of a Kind",
};

/** @type {Record<string, number>} */
const JOKER_T_MULT = { j_jolly: 8, j_zany: 12, j_mad: 10, j_crazy: 12, j_droll: 10 };
/** @type {Record<string, number>} */
const JOKER_T_CHIPS = { j_sly: 50, j_wily: 100, j_clever: 80, j_devious: 100, j_crafty: 80 };
/** @type {Record<string, Suit>} */
const JOKER_SUIT_MULT = {
    j_greedy_joker: "Diamonds",
    j_lusty_joker: "Hearts",
    j_wrathful_joker: "Spades",
    j_gluttenous_joker: "Clubs",
};

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {number} count
 * @returns {void}
 */
export function applyPlayingCardsAdded(jokers, count) {
    if (count <= 0) return;
    for (let i = 0; i < jokers.length; i++) {
        const res = resolveEffectiveJoker(jokers, i);
        if (!res) continue;
        if (jokers[res.idx].id === "j_hologram" && !res.blueprint) {
            jokers[res.idx].state.xMult += 0.25 * count;
        }
    }
}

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

/**
 * @param {readonly JokerInstance[]} jokers
 * @param {number} ownIdx
 * @param {number} discountPercent
 * @returns {number}
 */
function swashbucklerMult(jokers, ownIdx, discountPercent) {
    let sum = 0;
    for (let i = 0; i < jokers.length; i++) {
        if (i !== ownIdx) sum += jokerSellCost(jokers[i], discountPercent);
    }
    return sum;
}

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

/**
 * @param {JokerInstance | null | undefined} j
 * @param {BalatroRun | null | undefined} run
 * @returns {string}
 */
export function getJokerDynamicHint(j, run) {
    if (!j) return "";
    const s = j.state;
    if (j.id === "j_todo_list") return "Hand: " + s.toDoHand;
    if (j.id === "j_stencil" && run) {
        let st = 0;
        for (let i = 0; i < run.jokers.length; i++) if (run.jokers[i].id === "j_stencil") st++;
        const x = Math.max(1, run.jokerSlots - run.jokers.length + st);
        return "X" + x + " Mult";
    }
    if (j.id === "j_throwback" && run) return "X" + (1 + run.skips * 0.25).toFixed(2) + " Mult";
    if (j.id === "j_swashbuckler" && run) {
        const idx = run.jokers.indexOf(j);
        return "+" + swashbucklerMult(run.jokers, idx, run.discountPercent || 0) + " Mult";
    }
    if (j.id === "j_invisible") return Math.floor(s.extra) + "/2 rounds";
    if (j.id === "j_yorick") return Math.floor(s.extra) + " discards left (X" + s.xMult + ")";
    if (j.id === "j_caino") return "X" + s.extra.toFixed(1) + " Mult";
    if (j.id === "j_rocket") return "+$" + Math.floor(s.extra);
    if (j.id === "j_turtle_bean") return "+" + Math.floor(s.extra) + " hand size";
    if (j.id === "j_selzer") return Math.floor(s.extra) + " hands left";
    if (j.id === "j_loyalty_card" && run) {
        const n = (run.handsPlayedTotal || 0) - j.handsAtCreate;
        const rem = (((4 - n) % 6) + 6) % 6;
        return rem === 0 ? "Active next!" : rem + " hands left";
    }
    if (j.id === "j_idol" && run) return run.idolRank + " of " + run.idolSuit;
    if (j.id === "j_mail" && run) return "Rank: " + run.mailCardId;
    if (j.id === "j_ancient" && run && run.ancientSuit) return "Suit: " + run.ancientSuit;
    if (j.id === "j_castle" && run) return "+" + s.chips + " Chips (" + run.castleSuit + ")";
    if (s.xMult > 1.0 && !JOKER_TYPED_HAND[j.id]) return "X" + Number(s.xMult.toFixed(2)) + " Mult";
    if (s.mult > 0) return "+" + s.mult + " Mult";
    if (s.chips > 0) return "+" + s.chips + " Chips";
    return "";
}
