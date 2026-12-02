import test from "node:test";
import assert from "node:assert/strict";

import { BalatroRun } from "../src/engine/run.js";
import { CHALLENGE_DEFS } from "../src/engine/challenges.js";
import {
    LOCKED_DECK_KEYS,
    LOCKED_JOKER_KEYS,
    LOCKED_VOUCHER_KEYS,
    createEmptyProfile,
    createDefaultSaveData,
    normalizeSaveData,
    isKeyUnlocked,
    isKeyDiscovered,
    isStakeUnlockedForDeck,
    areChallengesUnlocked,
    computeProgressMetrics,
    recordRunEvent,
    toggleProfileUnlockAll,
    resetProfile,
    getUnlockedKeysMap,
} from "../src/engine/profile.js";
import { DECK_DEFS, JOKER_DEFS } from "../src/engine/items_data.js";
import { makeCard, createHandsTable } from "../src/engine/cards.js";
import { createJokerInstance } from "../src/engine/jokers.js";
import { evaluatePlay } from "../src/engine/scoring.js";
import { RngState } from "../src/engine/rng.js";

test("all 20 official challenges initialize valid BalatroRun instances and custom decks", () => {
    assert.equal(CHALLENGE_DEFS.length, 20);
    for (const ch of CHALLENGE_DEFS) {
        const run = new BalatroRun({ challengeId: ch.id, seed: "TESTCH1" });
        assert.equal(run.challengeId, ch.id);
        assert.equal(run.deckKey, "b_challenge");
        assert.equal(run.stakeLevel, 1);

        if (ch.id === "c_omelette_1") {
            assert.equal(run.jokers.length, 5);
            assert.ok(run.jokers.every((j) => j.id === "j_egg"));
            assert.equal(run.challengeRules.noReward, true);
            assert.equal(run.challengeRules.noExtraHandMoney, true);
            assert.equal(run.challengeRules.noInterest, true);
        } else if (ch.id === "c_city_1") {
            assert.equal(run.deck.length, 52);
            assert.ok(run.deck.every((c) => c.rank >= 4 && c.rank <= 13));
            assert.equal(run.jokers.length, 2);
            assert.ok(run.jokers.every((j) => j.eternal));
        } else if (ch.id === "c_mad_world_1") {
            assert.equal(run.deck.length, 32);
            assert.ok(run.deck.every((c) => c.rank >= 2 && c.rank <= 9));
            assert.equal(run.jokers[0].edition, "negative");
            assert.equal(run.jokerSlots, 6);
        } else if (ch.id === "c_medusa_1") {
            assert.equal(run.deck.length, 52);
            const stoneFaces = run.deck.filter((c) => c.enhancement === "m_stone");
            assert.equal(stoneFaces.length, 12);
        } else if (ch.id === "c_double_nothing_1") {
            assert.equal(run.deck.length, 52);
            assert.ok(run.deck.every((c) => c.seal === "Red"));
        } else if (ch.id === "c_fragile_1") {
            assert.equal(run.deck.length, 52);
            assert.ok(run.deck.every((c) => c.enhancement === "m_glass"));
            assert.equal(run.jokers.filter((j) => j.id === "j_oops").length, 2);
        } else if (ch.id === "c_jokerless_1") {
            assert.equal(run.jokerSlots, 0);
            assert.equal(run.challengeRules.noShopJokers, true);
        }
    }
});

test("challenge rules enforce chips_dollar_cap, discard_cost, pinned, debuff_played_cards, and inflation", () => {
    // chips_dollar_cap via Rich get Richer run
    const rich = new BalatroRun({ challengeId: "c_rich_1", seed: "CAP1" });
    rich.selectBlind();
    rich.dollars = 12;
    const hands = createHandsTable();
    const cards = [makeCard(14, "Spades", 1), makeCard(14, "Hearts", 2)];
    const dollarsRef = { value: 12 };
    const capped = evaluatePlay({
        play: cards,
        held: [],
        jokers: [],
        handsTable: hands,
        rng: new RngState("CAP1"),
        blind: null,
        mostPlayed: "High Card",
        dollarsRef,
        mods: {},
        probNormal: 1,
        balance: false,
        chipsDollarCap: true,
        env: rich.jokerEnv(cards),
        out: { events: [], dollarBuffer: 0, jokerBuffer: 0, consumableBuffer: 0, sortIdsUsed: 0, playingCardsDelta: 0 },
    });
    assert.equal(capped.chips, 12);
    assert.equal(capped.score, 24);

    // discard_cost + discardSelectedCards return shape
    const goldenNeedle = new BalatroRun({ challengeId: "c_golden_needle_1", seed: "GN1" });
    goldenNeedle.selectBlind();
    const dBefore = goldenNeedle.dollars;
    goldenNeedle.hand[0].selected = true;
    const discRes = goldenNeedle.discardSelectedCards();
    assert.equal(discRes.ok, true);
    assert.ok(discRes.discardedCards);
    assert.equal(discRes.discardedCards.length, 1);
    assert.equal(goldenNeedle.dollars, dBefore - 1);

    // Pinned joker stays locked at slot 0
    const knife = new BalatroRun({ challengeId: "c_knife_1", seed: "KN1" });
    assert.equal(knife.jokers[0].pinned, true);
    assert.equal(knife.moveJoker(0, 0), false);

    // Double or Nothing permanently debuffs played cards
    const don = new BalatroRun({ challengeId: "c_double_nothing_1", seed: "DON1" });
    don.selectBlind();
    don.hand[0].selected = true;
    don.playSelectedHand();
    const allCards = don.deck.concat(don.hand, don.discardPile);
    assert.ok(allCards.some((c) => c.permaDebuff && c.debuff));

    // Inflation raises shop prices by $1 on every purchase
    const inf = new BalatroRun({ challengeId: "c_inflation_1", seed: "INF1" });
    inf.selectBlind();
    assert.ok(inf.activeBlind);
    inf.chips = inf.activeBlind.chips;
    inf.endRound();
    inf.cashOut();
    assert.equal(inf.state, "SHOP");
    assert.ok(inf.shop);
    const vOffer = inf.shop.vouchers[0];
    const pBefore = inf.getPackCost(inf.shop.packs[0]);
    const itemBefore = inf.shop.jokers.length > 0 ? inf.getShopItemCost(inf.shop.jokers[0]) : 0;
    inf.dollars = 100;
    const buyPackRes = inf.buyPack(0);
    assert.equal(buyPackRes.ok, true);
    assert.equal(inf.inflationCount, 1);
    if (inf.pack) inf.skipPack();
    assert.ok(inf.shop);
    const p2After = inf.getPackCost(inf.shop.packs[1]);
    assert.ok(p2After >= Math.min(5, pBefore + 1));
    if (vOffer && inf.shop.vouchers[0]) {
        assert.equal(inf.getVoucherCost(inf.shop.vouchers[0].id), 11);
    }
    if (itemBefore > 0 && inf.shop.jokers[0]) {
        assert.equal(inf.getShopItemCost(inf.shop.jokers[0]), itemBefore + 1);
    }
});

test("fresh profile enforces vanilla locks, Challenge 5-deck gate, C+ (0-120) and C++ (0-1200) stickers", () => {
    const p = createEmptyProfile("P1");
    assert.equal(p.allUnlocked, false);
    assert.equal(LOCKED_DECK_KEYS.length, 14);
    assert.equal(LOCKED_JOKER_KEYS.length, 45);
    assert.equal(LOCKED_VOUCHER_KEYS.length, 16);

    // Fresh locks
    assert.equal(isKeyUnlocked(p, "b_red"), true);
    assert.equal(isKeyUnlocked(p, "b_blue"), false);
    assert.equal(isKeyUnlocked(p, "j_joker"), true);
    assert.equal(isKeyUnlocked(p, "j_blueprint"), false);
    assert.equal(isKeyUnlocked(p, "j_caino"), false);
    assert.equal(isKeyUnlocked(p, "v_overstock_norm"), true);
    assert.equal(isKeyUnlocked(p, "v_overstock_plus"), false);
    assert.equal(areChallengesUnlocked(p), false);
    assert.equal(isStakeUnlockedForDeck(p, "b_red", 1), true);
    assert.equal(isStakeUnlockedForDeck(p, "b_red", 2), false);

    // Filtered pool map excludes locked jokers/vouchers
    const uMap = getUnlockedKeysMap(p);
    assert.ok(uMap);
    assert.equal(uMap["j_joker"], true);
    assert.equal(Boolean(uMap["j_blueprint"]), false);
    assert.equal(Boolean(uMap["v_overstock_plus"]), false);

    // Win on Gold Stake (8) with b_red holding j_joker -> C+ gains 8/120, C++ gains 8/1200 (backfilling 1..8)
    const run = new BalatroRun({ deckKey: "b_red", stakeLevel: 8, seed: "WIN1" });
    run.jokers.push(createJokerInstance("j_joker", run.nextSortId()));
    const newly = recordRunEvent(
        p,
        "win",
        {
            deckKey: "b_red",
            stakeLevel: 8,
            challengeId: null,
        },
        run
    );
    assert.ok(newly.some((u) => u.id === "b_magic"));
    assert.ok(newly.some((u) => u.id === "j_blueprint"));
    assert.equal(isStakeUnlockedForDeck(p, "b_red", 8), true);

    const m1 = computeProgressMetrics(p);
    assert.equal(m1.deckStickers, 8);
    assert.equal(m1.deckStickersMax, DECK_DEFS.length * 8);
    assert.equal(m1.jokerStickers, 8);
    assert.equal(m1.jokerStickersMax, JOKER_DEFS.length * 8);
    assert.equal(DECK_DEFS.length * 8, 120);
    assert.equal(JOKER_DEFS.length * 8, 1200);

    // 5 distinct deck wins unlocks Challenges
    for (const dk of ["b_blue", "b_yellow", "b_green", "b_black"]) {
        const r = new BalatroRun({ deckKey: dk, stakeLevel: 1, seed: "W" + dk });
        recordRunEvent(p, "win", { deckKey: dk, stakeLevel: 1, challengeId: null }, r);
    }
    assert.equal(areChallengesUnlocked(p), true);

    // Completing a challenge records challenge completion without inflating C+
    const cRun = new BalatroRun({ challengeId: "c_omelette_1", seed: "CHW" });
    recordRunEvent(p, "win", { challengeId: "c_omelette_1" }, cRun);
    const m2 = computeProgressMetrics(p);
    assert.equal(m2.challengesDone, 1);
    assert.equal(m2.deckStickers, 12);

    // Unlock All enables everything temporarily; Reset restores fresh locks
    toggleProfileUnlockAll(p);
    assert.equal(p.allUnlocked, true);
    assert.equal(isKeyUnlocked(p, "b_erratic"), true);
    assert.equal(isKeyDiscovered(p, "j_caino"), true);
    assert.equal(getUnlockedKeysMap(p), null);

    const sd = createDefaultSaveData();
    assert.equal("lang" in sd.settings, false);
    assert.equal("crt" in sd.settings, false);
    sd.profiles[0] = p;
    const serialized = JSON.parse(JSON.stringify(sd));
    serialized.settings.lang = "PT-BR";
    serialized.settings.crt = true;
    serialized.settings.gameSpeed = 2;
    const roundTripped = normalizeSaveData(serialized);
    assert.equal(roundTripped.profiles[0].deckWins["b_red"], 8);
    assert.equal(roundTripped.profiles[0].jokerWins["j_joker"], 8);
    assert.equal(roundTripped.settings.gameSpeed, 2);
    assert.equal("lang" in roundTripped.settings, false);
    assert.equal("crt" in roundTripped.settings, false);

    resetProfile(sd, 0);
    assert.equal(sd.profiles[0].allUnlocked, false);
    assert.equal(isKeyUnlocked(sd.profiles[0], "b_blue"), false);
    assert.equal(computeProgressMetrics(sd.profiles[0]).deckStickers, 0);
});
