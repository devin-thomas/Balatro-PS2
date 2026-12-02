// Round flow (blind select, play/discard, scoring hand-off, end-of-round, cash out) for BalatroRun.

import { LuaRandom } from "./rng.js";
import { levelUpHand, mostPlayedPokerHand, sortCards } from "./cards.js";
import { RENTAL_RATE } from "./stakes.js";
import {
    getNewBoss,
    createActiveBlind,
    isCardDebuffedByBlind,
    stayFlippedByBlind,
    disableActiveBlind,
} from "./blinds.js";
import { getPokerHandInfo } from "./handeval.js";
import {
    findJoker,
    resolveEffectiveJoker,
    runSettingBlindHooks,
    runFirstHandDrawnHooks,
    runOnDiscardCardHooks,
    runPreDiscardHooks,
    runOnCardsDestroyedHooks,
    runEndOfRoundJokerHooks,
    getJokerDollarBonus,
} from "./jokers.js";
import { evaluatePlay } from "./scoring.js";
import { elementIndex, planetForHand } from "./pools.js";
import {
    addTag,
    applyTags,
    applyNewBlindChoiceTags,
    nextVoucherKey,
    nextTagKey,
    calculateRerollCost,
    generateShop,
    createConsumableKey,
} from "./shop.js";

/** @typedef {import("./contracts.js").Suit} Suit */
/** @typedef {import("./contracts.js").Card} Card */
/** @typedef {import("./contracts.js").HandType} HandType */
/** @typedef {import("./contracts.js").EvalMods} EvalMods */
/** @typedef {import("./contracts.js").JokerInstance} JokerInstance */
/** @typedef {import("./contracts.js").TagInstance} TagInstance */
/** @typedef {import("./contracts.js").JokerEnv} JokerEnv */
/** @typedef {import("./contracts.js").JokerOutbox} JokerOutbox */
/** @typedef {import("./contracts.js").PlayResult} PlayResult */
/** @typedef {import("./contracts.js").HandPreview} HandPreview */
/** @typedef {import("./contracts.js").EvalBreakdown} EvalBreakdown */
/** @typedef {import("./contracts.js").ActionResult} ActionResult */
/** @typedef {import("./contracts.js").BalatroRun} BalatroRun */

const ROUND_WIN_ANTE = 8;

/**
 * @param {BalatroRun} run
 * @returns {ActionResult}
 */
export function selectBlindImpl(run) {
    if (run.state !== "BLIND_SELECT") return { ok: false, error: "Wrong state" };
    run.round += 1;
    const blindId = run.blindOnDeck === "Small" ? "bl_small" : run.blindOnDeck === "Big" ? "bl_big" : run.bossChoice;
    run.handsLeft = Math.max(1, run.roundResetsHands);
    run.discardsLeft = Math.max(0, run.roundResetsDiscards);
    run.handsPlayedRound = 0;
    run.discardsUsedRound = 0;
    run.heartsPlayedThisRound = 0;

    run.rerollCostIncrease = 0;
    run.freeRerolls = run.jokers.filter((j) => j.id === "j_chaos" && !j.debuffed).length;
    calculateRerollCost(run, true);

    const hKeys = Object.keys(run.hands);
    for (let i = 0; i < hKeys.length; i++) run.hands[hKeys[i]].playedThisRound = 0;

    const blind = createActiveBlind(blindId, run.ante, run.stakeMods.scaling, run.anteScaling);
    run.lastBlindBoss = blind.proto.isBoss;

    [run.deck, run.hand, run.discardPile].forEach((arr) => {
        for (let i = 0; i < arr.length; i++) arr[i].faceDown = false;
    });

    if (!blind.disabled) {
        if (blind.id === "bl_water") {
            blind.discardsSub = run.discardsLeft;
            run.discardsLeft -= blind.discardsSub;
        } else if (blind.id === "bl_needle") {
            blind.handsSub = run.roundResetsHands - 1;
            run.handsLeft -= blind.handsSub;
        } else if (blind.id === "bl_manacle") {
            run.handSize -= 1;
        } else if (blind.id === "bl_final_acorn") {
            for (let i = 0; i < run.jokers.length; i++) run.jokers[i].flipped = true;
            if (run.jokers.length > 1) {
                let seedVal = 0;
                for (let k = 0; k < 3; k++) seedVal = run.rng.pseudoseed("aajk");
                run.jokers.sort((a, b) => a.sortId - b.sortId);
                const lr = LuaRandom.seeded(seedVal);
                for (let i = run.jokers.length - 1; i >= 1; i--) {
                    const j = lr.randomRange(1, i + 1) - 1;
                    const tmp = run.jokers[i];
                    run.jokers[i] = run.jokers[j];
                    run.jokers[j] = tmp;
                }
            }
        }
    }

    const pareidolia = findJoker(run.jokers, "j_pareidolia");
    const smeared = findJoker(run.jokers, "j_smeared");
    [run.deck, run.hand, run.discardPile].forEach((arr) => {
        for (let i = 0; i < arr.length; i++) {
            arr[i].debuff = !!arr[i].permaDebuff || isCardDebuffedByBlind(blind, arr[i], pareidolia, smeared);
        }
    });
    run.activeBlind = blind;

    const env = run.jokerEnv();
    /** @type {JokerOutbox} */
    const out = {
        events: [],
        dollarBuffer: 0,
        jokerBuffer: 0,
        consumableBuffer: 0,
        sortIdsUsed: 0,
        playingCardsDelta: 0,
    };
    runSettingBlindHooks(run.jokers, env, out, run.rng);
    run.applyJokerOutbox(out);

    run.rng.pseudoshuffle(run.deck, "nr" + run.ante);
    applyTags(run, "RoundStartBonus");
    run.drawToHand();
    run.state = "PLAYING";
    run.emitEvent("discover", { key: blind.id, kind: "Blind" });
    return { ok: true };
}

/**
 * @param {BalatroRun} run
 * @returns {void}
 */
export function drawToHandImpl(run) {
    const blind = run.activeBlind;
    const serpent =
        blind &&
        !blind.disabled &&
        blind.id === "bl_serpent" &&
        (run.handsPlayedRound > 0 || run.discardsUsedRound > 0);
    const effHandSize = run.effectiveHandSize();
    const space = serpent
        ? Math.min(run.deck.length, 3)
        : Math.min(run.deck.length, Math.max(0, effHandSize - run.hand.length));
    const pareidolia = findJoker(run.jokers, "j_pareidolia");

    for (let i = 0; i < space; i++) {
        const card = run.deck.pop();
        if (!card) break;
        card.selected = false;
        card.faceDown = stayFlippedByBlind(
            blind,
            run.rng,
            card,
            run.handsPlayedRound,
            run.discardsUsedRound,
            run.probNormal,
            pareidolia
        );
        if (run.challengeRules && run.challengeRules.flippedCards && !card.faceDown) {
            if (run.rng.random("flipped_cards" + run.ante) < 1.0 / run.challengeRules.flippedCards) {
                card.faceDown = true;
            }
        }
        run.hand.push(card);
    }
    sortCards(run.hand, run.handSort);

    if (run.handsPlayedRound === 0 && run.discardsUsedRound === 0) {
        /** @type {JokerOutbox} */
        const out = {
            events: [],
            dollarBuffer: 0,
            jokerBuffer: 0,
            consumableBuffer: 0,
            sortIdsUsed: 0,
            playingCardsDelta: 0,
        };
        runFirstHandDrawnHooks(run.jokers, out);
        run.applyJokerOutbox(out);
    }

    let crimson = false;
    if (blind && !blind.disabled) {
        if (blind.id === "bl_final_bell") {
            const hasForced = run.forcedCard && run.hand.some((c) => c.sortId === run.forcedCard);
            if (!hasForced && run.hand.length > 0) {
                const ids = run.hand.map((c) => c.sortId).sort((a, b) => a - b);
                run.forcedCard = ids[elementIndex(run.rng, "cerulean_bell", ids.length)];
                for (let i = 0; i < run.hand.length; i++) {
                    run.hand[i].forcedSelection = run.hand[i].sortId === run.forcedCard;
                    if (run.hand[i].forcedSelection) run.hand[i].selected = true;
                }
            }
        }
        crimson = blind.id === "bl_final_heart" && blind.prepped;
        blind.prepped = false;
    }

    if (crimson) {
        const cand = run.jokers
            .filter((j) => !j.debuffed || run.jokers.length < 2)
            .map((j) => j.sortId)
            .sort((a, b) => a - b);
        for (let i = 0; i < run.jokers.length; i++) run.setJokerDebuffed(i, false);
        if (cand.length > 0) {
            const sid = cand[elementIndex(run.rng, "crimson_heart", cand.length)];
            const idx = run.jokers.findIndex((j) => j.sortId === sid);
            if (idx !== -1) run.setJokerDebuffed(idx, true);
        }
    }
}

/**
 * @param {BalatroRun} run
 * @returns {void}
 */
export function disableBossImpl(run) {
    const blind = run.activeBlind;
    if (!blind || blind.disabled) return;
    disableActiveBlind(blind);
    if (blind.id === "bl_water") run.discardsLeft += blind.discardsSub;
    for (let i = 0; i < run.hand.length; i++) run.hand[i].faceDown = false;
    if (blind.id === "bl_needle") run.handsLeft += blind.handsSub;
    if (blind.id === "bl_final_bell") {
        run.forcedCard = null;
        for (let i = 0; i < run.hand.length; i++) run.hand[i].forcedSelection = false;
    }
    if (blind.id === "bl_manacle") {
        run.handSize += 1;
        if (run.deck.length > 0) {
            const card = run.deck.pop();
            if (card) {
                card.selected = false;
                run.hand.push(card);
                sortCards(run.hand, run.handSort);
            }
        }
    }
    [run.deck, run.hand, run.discardPile].forEach((arr) => {
        for (let i = 0; i < arr.length; i++) arr[i].debuff = !!arr[i].permaDebuff;
    });
    if (blind.proto.isBoss && run.chips >= blind.chips && run.state === "PLAYING") {
        run.endRound();
    }
}

/**
 * @param {BalatroRun} run
 * @returns {ActionResult}
 */
export function skipBlindImpl(run) {
    if (run.state !== "BLIND_SELECT") return { ok: false, error: "Wrong state" };
    if (run.blindOnDeck === "Boss") return { ok: false, error: "Cannot skip Boss" };
    run.skips += 1;
    const stage = run.blindOnDeck;
    const key = stage === "Small" ? run.blindTagSmall : run.blindTagBig;
    const orbital = key === "tag_orbital" ? run.orbitalChoice(stage) : null;
    addTag(run, key, orbital);
    if (stage === "Small") {
        run.smallSkipped = true;
        run.blindOnDeck = "Big";
    } else {
        run.bigSkipped = true;
        run.blindOnDeck = "Boss";
    }
    applyTags(run, "Immediate");
    applyNewBlindChoiceTags(run);
    return { ok: true };
}

/**
 * @param {BalatroRun} run
 * @returns {ActionResult}
 */
export function rerollBossImpl(run) {
    if (!run.canRerollBoss()) return { ok: false, error: "Cannot reroll boss" };
    run.bossRerolled = true;
    run.dollars -= 10;
    run.bossChoice = getNewBoss(run.rng, run.bossesUsed, run.ante, ROUND_WIN_ANTE, run.bannedKeys);
    applyNewBlindChoiceTags(run);
    return { ok: true };
}

/**
 * @param {BalatroRun} run
 * @returns {HandPreview | null}
 */
export function previewSelectedHandImpl(run) {
    const sel = run.hand.filter((c) => c.selected);
    if (sel.length === 0) return null;
    const info = getPokerHandInfo(sel, run.liveEvalMods());
    const row = run.hands[info.handType];
    return {
        handType: info.handType,
        level: row.level,
        chips: row.chips,
        mult: row.mult,
        scoring: info.scoring,
    };
}

/**
 * @param {BalatroRun} run
 * @returns {ActionResult}
 */
export function playSelectedHandImpl(run) {
    if (run.state !== "PLAYING") return { ok: false, error: "Wrong state" };
    /** @type {number[]} */
    const indices = [];
    for (let i = 0; i < run.hand.length; i++) {
        if (run.hand[i].selected) indices.push(i);
    }
    if (indices.length === 0 || indices.length > 5) return { ok: false, error: "Select 1-5 cards" };
    if (run.forcedCard) {
        const fi = run.hand.findIndex((c) => c.sortId === run.forcedCard);
        if (fi !== -1 && indices.indexOf(fi) === -1) return { ok: false, error: "Forced card must be played" };
    }

    /** @type {Card[]} */
    const play = [];
    for (let i = indices.length - 1; i >= 0; i--) {
        const c = run.hand.splice(indices[i], 1)[0];
        c.faceDown = false;
        c.selected = false;
        c.forcedSelection = false;
        play.unshift(c);
    }

    // Blind:press_play
    const blind = run.activeBlind;
    if (blind && !blind.disabled) {
        if (blind.id === "bl_hook") {
            blind.triggered = true;
            let candidates = run.hand.map((c) => c.sortId);
            /** @type {number[]} */
            const picked = [];
            for (let k = 0; k < 2; k++) {
                if (run.hand.length > k && candidates.length > 0) {
                    const sorted = candidates.slice().sort((a, b) => a - b);
                    const sid = sorted[elementIndex(run.rng, "hook", sorted.length)];
                    candidates = candidates.filter((s) => s !== sid);
                    picked.push(sid);
                }
            }
            if (picked.length > 0) {
                /** @type {Card[]} */
                const hooked = [];
                for (let i = run.hand.length - 1; i >= 0; i--) {
                    if (picked.indexOf(run.hand[i].sortId) !== -1) {
                        hooked.unshift(run.hand.splice(i, 1)[0]);
                    }
                }
                run.discardCardsInternal(hooked, true);
            }
        } else if (blind.id === "bl_tooth") {
            blind.triggered = true;
            run.dollars -= play.length;
        } else if (blind.id === "bl_fish") {
            blind.prepped = true;
        } else if (blind.id === "bl_final_heart" && run.jokers.length > 0) {
            blind.prepped = true;
        }
    }

    run.handsLeft -= 1;
    const env = run.jokerEnv(play);
    /** @type {JokerOutbox} */
    const out = {
        events: [],
        dollarBuffer: 0,
        jokerBuffer: 0,
        consumableBuffer: 0,
        sortIdsUsed: 0,
        playingCardsDelta: 0,
    };
    const dollarsRef = { value: run.dollars };

    const result = evaluatePlay({
        play,
        held: run.hand,
        jokers: run.jokers,
        handsTable: run.hands,
        rng: run.rng,
        blind: run.activeBlind,
        mostPlayed: run.mostPlayedHand,
        dollarsRef,
        mods: run.liveEvalMods(),
        probNormal: run.probNormal,
        balance: !!run.deckDef.config.plasma,
        chipsDollarCap: !!(run.challengeRules && run.challengeRules.chipsDollarCap),
        env,
        out,
    });

    run.dollars = dollarsRef.value;
    run.applyJokerOutbox(out);
    run.chips += result.score;
    run.lastHandPlayed = result.handType;
    run.handsPlayedRound += 1;
    run.handsPlayedTotal += 1;

    for (let i = 0; i < play.length; i++) {
        if (play[i].suit === "Hearts" && play[i].enhancement !== "m_stone") {
            run.heartsPlayedThisRound += 1;
        }
        if (run.challengeRules && run.challengeRules.debuffPlayedCards) {
            play[i].permaDebuff = true;
            play[i].debuff = true;
        }
    }

    for (let i = play.length - 1; i >= 0; i--) {
        if (result.destroyed.indexOf(i) !== -1) {
            run.destroyedCards.push(play[i]);
        } else {
            play[i].playedThisAnte = true;
            run.discardPile.push(play[i]);
        }
    }

    run.lastPlay = Object.assign({}, result, { playedCards: play });
    run.emitEvent("play_hand", {
        result: run.lastPlay,
        playedCards: play,
        handsLeft: run.handsLeft,
        discardsUsed: run.discardsUsedRound,
    });
    const wonBlind = run.activeBlind && run.chips >= run.activeBlind.chips;
    if (wonBlind || run.handsLeft <= 0) {
        run.endRound();
    } else {
        run.drawToHand();
    }
    return { ok: true, result: run.lastPlay };
}

/**
 * @param {BalatroRun} run
 * @returns {ActionResult}
 */
export function discardSelectedCardsImpl(run) {
    if (run.state !== "PLAYING") return { ok: false, error: "Wrong state" };
    if (run.discardsLeft <= 0) return { ok: false, error: "No discards left" };
    /** @type {number[]} */
    const indices = [];
    for (let i = 0; i < run.hand.length; i++) {
        if (run.hand[i].selected) indices.push(i);
    }
    if (indices.length === 0 || indices.length > 5) return { ok: false, error: "Select 1-5 cards" };
    if (run.forcedCard) {
        const fi = run.hand.findIndex((c) => c.sortId === run.forcedCard);
        if (fi !== -1 && indices.indexOf(fi) === -1) return { ok: false, error: "Forced card must be included" };
    }
    const dCost = (run.challengeRules && run.challengeRules.discardCost) || 0;
    if (dCost > 0 && !run.affordable(dCost)) {
        return { ok: false, error: "Not enough money" };
    }
    if (dCost > 0) {
        run.dollars -= dCost;
    }

    /** @type {Card[]} */
    const cards = [];
    for (let i = indices.length - 1; i >= 0; i--) {
        const c = run.hand.splice(indices[i], 1)[0];
        c.selected = false;
        c.forcedSelection = false;
        cards.unshift(c);
    }
    run.discardsLeft -= 1;
    const prevDollars = run.dollars;
    run.discardCardsInternal(cards, false);
    const earnedDollars = run.dollars - prevDollars;
    run.discardsUsedRound += 1;
    run.emitEvent("discard", { discardedCards: cards, earnedDollars });
    run.drawToHand();
    return { ok: true, discardedCards: cards, earnedDollars };
}

/**
 * @param {BalatroRun} run
 * @param {readonly Card[]} cards
 * @param {boolean} hook
 * @returns {void}
 */
export function discardCardsInternalImpl(run, cards, hook) {
    const env = run.jokerEnv();
    const mods = run.liveEvalMods();
    /** @type {JokerOutbox} */
    const out = {
        events: [],
        dollarBuffer: 0,
        jokerBuffer: 0,
        consumableBuffer: 0,
        sortIdsUsed: 0,
        playingCardsDelta: 0,
    };
    const dollarsRef = { value: run.dollars };

    runPreDiscardHooks(run.jokers, cards, hook, run.hands, mods, env, (sel, m) => {
        const info = getPokerHandInfo(sel, m);
        levelUpHand(run.hands, info.handType, 1);
    });

    let purpleTriggers = 0;
    /** @type {Card[]} */
    const destroyedNow = [];
    for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        if (card.seal === "Purple" && !card.debuff && run.consumables.length + purpleTriggers < run.consumableSlots) {
            purpleTriggers++;
        }
        const removed = runOnDiscardCardHooks(run.jokers, card, cards, env, out, dollarsRef);
        if (removed) {
            destroyedNow.push(card);
            run.destroyedCards.push(card);
        } else {
            card.faceDown = false;
            run.discardPile.push(card);
        }
    }
    if (destroyedNow.length > 0) runOnCardsDestroyedHooks(run.jokers, destroyedNow);
    run.dollars = dollarsRef.value;
    run.applyJokerOutbox(out);

    for (let i = 0; i < purpleTriggers; i++) {
        const key = createConsumableKey(run, "Tarot", "8ba", false);
        run.addConsumable(key);
    }
}

/**
 * @param {BalatroRun} run
 * @returns {void}
 */
export function endRoundImpl(run) {
    let gameOver = !!(run.activeBlind && run.chips - run.activeBlind.chips < 0);
    const env = run.jokerEnv();
    /** @type {JokerOutbox} */
    const out = {
        events: [],
        dollarBuffer: 0,
        jokerBuffer: 0,
        consumableBuffer: 0,
        sortIdsUsed: 0,
        playingCardsDelta: 0,
    };
    const saved = runEndOfRoundJokerHooks(run.jokers, run.hands, gameOver, env, out, run.rng);

    // Rental & Perishable countdown in the same end_of_round loop before outbox destructions
    for (let i = 0; i < run.jokers.length; i++) {
        if (run.jokers[i].rental) run.dollars -= RENTAL_RATE;
        const pt = run.jokers[i].perishTally;
        if (pt === 1) {
            run.jokers[i].perishTally = 0;
            run.setJokerDebuffed(i, true);
        } else if (pt !== null && pt > 1) {
            run.jokers[i].perishTally = pt - 1;
        }
    }
    run.applyJokerOutbox(out);

    if (saved) gameOver = false;
    if (gameOver) {
        run.state = "GAME_OVER";
        run.emitEvent("game_over", {});
        return;
    }

    run.unusedDiscards += run.discardsLeft;
    const blind = run.activeBlind;
    if (!blind) return;
    const blindProto = blind.proto;
    const blindDisabled = blind.disabled;
    const defeatedAnte = run.ante;

    if (run.ante === ROUND_WIN_ANTE && blindProto.isBoss && !run.endless) {
        run.won = true;
    }
    if (blindProto.isBoss) {
        const drawnMost = mostPlayedPokerHand(run.hands);
        run.mostPlayedHand = run.rng.picks
            ? run.rng.picks.decide({ kind: "ox_most_played", ante: run.ante }, drawnMost, null)
            : drawnMost;
    }

    if (blindProto.isBoss && run.challengeRules) {
        if (run.challengeRules.setEternalAnte === defeatedAnte) {
            for (let i = 0; i < run.jokers.length; i++) {
                run.jokers[i].eternal = true;
                run.jokers[i].perishTally = null;
            }
        }
        if (run.challengeRules.setJokerSlotsAnte === defeatedAnte) {
            let negCount = 0;
            for (let i = 0; i < run.jokers.length; i++) {
                if (run.jokers[i].edition === "negative") negCount++;
            }
            run.jokerSlots = negCount;
        }
    }

    // Held-in-hand end-of-round (Gold cards, Blue seals, Red seals, Mime)
    let planetTriggers = 0;
    for (let i = 0; i < run.hand.length; i++) {
        const card = run.hand[i];
        let total = 1;
        let rep = 0;
        while (rep < total) {
            let hDollars = 0;
            let blueFired = false;
            if (!card.debuff) {
                if (card.enhancement === "m_gold") hDollars = 3;
                if (card.seal === "Blue" && run.consumables.length + planetTriggers < run.consumableSlots) {
                    planetTriggers++;
                    blueFired = true;
                }
            }
            if (rep === 0) {
                const has = hDollars > 0 || blueFired;
                if (card.seal === "Red" && !card.debuff && has) total += 1;
                if (has) {
                    for (let m = 0; m < run.jokers.length; m++) {
                        const r = resolveEffectiveJoker(run.jokers, m);
                        if (r && run.jokers[r.idx].id === "j_mime") total += 1;
                    }
                }
            }
            run.dollars += hDollars;
            rep++;
        }
    }

    const jokerDollars = getJokerDollarBonus(run.jokers, run.jokerEnv());
    if (run.lastHandPlayed) {
        for (let i = 0; i < planetTriggers; i++) {
            run.addConsumable(planetForHand(run.lastHandPlayed));
        }
    }

    // Cashout breakdown
    const blindDollars = run.chips >= blind.chips ? run.blindReward(blindProto) : 0;
    const handsBonus =
        run.handsLeft > 0 && !(run.challengeRules && run.challengeRules.noExtraHandMoney)
            ? run.handsLeft * run.moneyPerHand
            : 0;
    const discardsBonus =
        run.discardsLeft > 0 && run.moneyPerDiscard !== 0 ? run.discardsLeft * run.moneyPerDiscard : 0;
    let investmentDollars = 0;
    if (run.lastBlindBoss) {
        /** @type {TagInstance[]} */
        const keptTags = [];
        for (let i = 0; i < run.tags.length; i++) {
            if (run.tags[i].id === "tag_investment") investmentDollars += 25;
            else keptTags.push(run.tags[i]);
        }
        run.tags = keptTags;
    }
    const anaglyphTag = !!run.deckDef.config.anaglyph && run.lastBlindBoss;
    let interestDollars = 0;
    if (run.dollars >= 5 && !run.noInterest) {
        interestDollars = run.interestAmount * Math.min(Math.floor(run.dollars / 5), Math.floor(run.interestCap / 5));
    }

    const totalCashout = blindDollars + handsBonus + discardsBonus + jokerDollars + investmentDollars + interestDollars;
    run.pendingCashout = totalCashout;
    run.evalBreakdown = {
        blindProto,
        blindDollars,
        handsLeft: run.handsLeft,
        handsBonus,
        discardsLeft: run.discardsLeft,
        discardsBonus,
        jokerDollars,
        investmentDollars,
        interestDollars,
        totalCashout,
    };
    if (anaglyphTag) addTag(run, "tag_double", null);

    if (blindProto.id === "bl_manacle" && !blindDisabled) run.handSize += 1;

    [run.deck, run.hand, run.discardPile].forEach((arr) => {
        for (let i = 0; i < arr.length; i++) arr[i].debuff = !!arr[i].permaDebuff;
    });

    while (run.hand.length > 0) {
        const c = run.hand.shift();
        if (c) {
            c.faceDown = false;
            c.selected = false;
            run.discardPile.push(c);
        }
    }

    if (blindProto.isBoss) {
        run.ante += 1;
        run.currentVoucher = nextVoucherKey(run, false);
        [run.deck, run.discardPile].forEach((arr) => {
            for (let i = 0; i < arr.length; i++) arr[i].playedThisAnte = false;
        });
    }

    const returned = run.discardPile.splice(0, run.discardPile.length);
    run.deck = returned.concat(run.deck);

    if (run.tempHandsize) {
        run.handSize -= run.tempHandsize;
        run.tempHandsize = null;
    }
    if (run.tempRerollCost !== null) {
        run.tempRerollCost = null;
        calculateRerollCost(run, true);
    }

    run.resetIdolCard();
    run.resetMailRank();
    run.resetAncientCard();
    run.resetCastleCard();

    for (let i = 0; i < run.jokers.length; i++) {
        run.jokers[i].flipped = false;
        run.setJokerDebuffed(i, false);
    }
    run.forcedCard = null;
    run.state = "ROUND_EVAL";
    run.emitEvent("round_win", {
        blindProto,
        round: run.round,
        handsPlayedRound: run.handsPlayedRound,
        discardsUsedRound: run.discardsUsedRound,
        lastHandPlayed: run.lastHandPlayed,
        defeatedAnte,
    });
    if (blindProto.isBoss) {
        run.emitEvent("ante_up", { ante: run.ante });
    }
    if (run.won && blindProto.isBoss && run.ante === ROUND_WIN_ANTE + 1 && !run.endless) {
        run.emitEvent("win", {
            deckKey: run.deckKey,
            stakeLevel: run.stakeLevel,
            challengeId: run.challengeId,
            seeded: run.seeded,
            round: run.round,
            handsPlayedTotal: run.handsPlayedTotal,
            everHadFiveOrMoreJokers: run.everHadFiveOrMoreJokers,
        });
    }
}

/**
 * @param {BalatroRun} run
 * @returns {ActionResult}
 */
export function cashOutImpl(run) {
    if (run.state !== "ROUND_EVAL") return { ok: false, error: "Wrong state" };
    run.rng.pseudoshuffle(run.deck, "cashout" + run.ante);
    run.discardsLeft = Math.max(0, run.roundResetsDiscards);
    run.handsLeft = Math.max(1, run.roundResetsHands);
    run.shopFree = false;
    run.shopD6ed = false;

    run.dollars += run.pendingCashout;
    run.pendingCashout = 0;
    run.chips = 0;

    const wasBoss = !!(run.activeBlind && run.activeBlind.proto.isBoss);
    if (run.activeBlind) {
        if (run.activeBlind.id === "bl_small") run.smallDefeated = true;
        else if (run.activeBlind.id === "bl_big") run.bigDefeated = true;
    }
    run.activeBlind = null;

    if (wasBoss) {
        run.blindAnte = run.ante;
        run.blindTagSmall = nextTagKey(run);
        run.blindTagBig = nextTagKey(run);
        run.smallDefeated = false;
        run.bigDefeated = false;
        run.smallSkipped = false;
        run.bigSkipped = false;
        run.bossChoice = getNewBoss(run.rng, run.bossesUsed, run.ante, ROUND_WIN_ANTE, run.bannedKeys);
        run.bossRerolled = false;
    }

    if (!run.smallDefeated && !run.smallSkipped) run.blindOnDeck = "Small";
    else if (!run.bigDefeated && !run.bigSkipped) run.blindOnDeck = "Big";
    else run.blindOnDeck = "Boss";

    if (run.won && !run.endless) {
        run.state = "WON";
    } else {
        run.state = "SHOP";
        generateShop(run);
    }
    return { ok: true };
}
