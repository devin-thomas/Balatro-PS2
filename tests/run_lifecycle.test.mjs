import test from "node:test";
import assert from "node:assert/strict";
import { BalatroRun } from "../src/engine/run.js";
import { createJokerInstance } from "../src/engine/jokers.js";

test("Black/Orange/Gold stake rules: Eternal sell block & Ankh survival, Perishable 5-round expiry, Gold Rental $1 buy & -$3 rent before interest", () => {
    const run = new BalatroRun({ deckKey: "b_red", stakeLevel: 8, seed: "STAKELIFE1" });

    // Eternal joker cannot be sold and survives Ankh
    const eternalJ = createJokerInstance("j_joker", run.nextSortId(), { eternal: true });
    run.addJoker(eternalJ);
    assert.equal(run.sellJoker(0).ok, false);
    run.addConsumable("c_ankh");
    assert.equal(run.useConsumable(0, []).ok, true);
    assert.equal(run.jokers.length, 2);
    assert.equal(run.jokers[0].eternal, true);
    assert.equal(run.jokers[1].eternal, true);

    // Gold Rental $3 deducted before interest; Perishable counts down 5 -> 0 and permanently debuffs
    const runGold = new BalatroRun({ deckKey: "b_yellow", stakeLevel: 8, seed: "GOLD001" });
    runGold.dollars = 28; // after -$3 rent => 25 => $5 interest (not $5 on 28? wait: 28->25 still $5; test $27 -> $24 => $4 interest!)
    runGold.dollars = 27;
    const rentPerish = createJokerInstance("j_joker", runGold.nextSortId(), { rental: true, perishTally: 5 });
    runGold.addJoker(rentPerish);
    assert.equal(runGold.getJokerSellValue(rentPerish), 1);

    for (let r = 1; r <= 5; r++) {
        runGold.selectBlind();
        runGold.chips = 100000;
        runGold.endRound();
        if (r === 1) {
            // 27 - 3 rent = 24 -> interest = 4 (not 5!)
            assert.ok(runGold.evalBreakdown);
            assert.equal(runGold.evalBreakdown.interestDollars, 4, "rental must deduct before interest calculation");
        }
        runGold.cashOut();
        if (r < 5) {
            assert.equal(runGold.jokers[0].perishTally, 5 - r);
            assert.equal(runGold.jokers[0].debuffed, false);
        } else {
            assert.equal(runGold.jokers[0].perishTally, 0);
            assert.equal(runGold.jokers[0].debuffed, true, "perishable must debuff after 5 rounds and stay debuffed");
        }
        if (runGold.state === "SHOP") runGold.leaveShop();
    }
});

test("Skip tags (Double Tag + Orbital/Economy) and Arcana pack hand dealing + targeting", () => {
    const run = new BalatroRun({ deckKey: "b_red", stakeLevel: 1, seed: "TAGTEST1" });
    run.dollars = 15;
    run.blindTagSmall = "tag_double";
    run.blindTagBig = "tag_economy";
    assert.equal(run.skipBlind().ok, true); // takes Double Tag
    assert.equal(run.tags.length, 1);
    assert.equal(run.skipBlind().ok, true); // Economy Tag duplicated by Double Tag: 15 -> 30 -> 60
    assert.equal(run.dollars, 60);

    // Open Arcana Pack -> deals hand for targeting -> Hanged Man destroys 2 cards -> remaining return to deck on finish
    run.selectBlind();
    run.chips = 10000;
    run.endRound();
    run.cashOut();
    const deckBeforePack = run.deck.length;
    assert.ok(run.shop);
    run.shop.packs[1].id = "p_arcana_normal_1";
    assert.equal(run.buyPack(1).ok, true);
    assert.equal(run.state, "PACK_OPEN");
    assert.ok(run.pack);
    assert.equal(run.pack.handDealt, true);
    assert.equal(run.hand.length, run.handSize);

    // Replace pack item 0 with Hanged Man and use on [0, 1]
    run.pack.items[0] = {
        packType: "Consumable",
        item: {
            uid: 999,
            sortId: 999,
            id: "c_hanged_man",
            name: "The Hanged Man",
            set: "Tarot",
            cost: 3,
            handType: null,
            negative: false,
            extraValue: 0,
            gx: 0,
            gy: 0,
        },
    };
    assert.equal(run.pickPackItem(0, [0, 1]).ok, true);
    assert.equal(run.state, "SHOP");
    assert.equal(run.destroyedCards.length, 2);
    assert.equal(run.deck.length, deckBeforePack - 2);
});

test("Ante 8 Boss win transitions to WON and supports Endless Mode", () => {
    const run = new BalatroRun({ deckKey: "b_red", stakeLevel: 1, seed: "WINRUN1" });
    run.ante = 8;
    run.blindOnDeck = "Boss";
    run.selectBlind();
    run.chips = 1e9;
    run.endRound();
    assert.equal(run.won, true);
    run.cashOut();
    assert.equal(run.state, "WON");
    assert.equal(run.enterEndlessMode().ok, true);
    assert.equal(run.endless, true);
    assert.equal(run.state, "SHOP");
});
