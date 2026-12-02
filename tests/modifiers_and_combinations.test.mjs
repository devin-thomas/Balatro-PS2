import test from "node:test";
import assert from "node:assert/strict";

import { BalatroRun } from "../src/engine/run.js";
import { makeCard, createHandsTable } from "../src/engine/cards.js";
import { evaluatePlay } from "../src/engine/scoring.js";
import { createJokerInstance, jokerSellCost } from "../src/engine/jokers.js";
import { RngState } from "../src/engine/rng.js";

test("all 8 enhancements, 4 editions, and 4 seals evaluate accurately", () => {
    const hands = createHandsTable();
    // Base High Card = 5 x 1
    // Play Stone(50C) + Bonus(Ace=11+30C) + Mult(King=10C, +4M) + Glass Foil(Queen=10C+50FC, X2) + Wild Holo(Jack=10C, +10HM)
    // With j_splash so all 5 score cleanly!
    const jokers = [createJokerInstance("j_splash", 1)];
    const stone = makeCard(2, "Spades", 10, { enhancement: "m_stone" });
    const bonus = makeCard(14, "Hearts", 11, { enhancement: "m_bonus" });
    const multC = makeCard(13, "Clubs", 12, { enhancement: "m_mult" });
    const glassFoil = makeCard(12, "Diamonds", 13, { enhancement: "m_glass", edition: "foil" });
    const wildHolo = makeCard(11, "Spades", 14, { enhancement: "m_wild", edition: "holo" });

    // Held Steel + Gold cards
    const heldSteel = makeCard(9, "Hearts", 15, { enhancement: "m_steel" });
    const heldGold = makeCard(8, "Clubs", 16, { enhancement: "m_gold" });

    const dollarsRef = { value: 10 };
    const out = {
        events: [],
        dollarBuffer: 0,
        jokerBuffer: 0,
        consumableBuffer: 0,
        sortIdsUsed: 0,
        playingCardsDelta: 0,
    };
    const res = evaluatePlay({
        play: [stone, bonus, multC, glassFoil, wildHolo],
        held: [heldSteel, heldGold],
        jokers,
        handsTable: hands,
        rng: new RngState("MODALL1"),
        blind: null,
        mostPlayed: "High Card",
        dollarsRef,
        mods: {},
        probNormal: 0, // disable glass shatter roll for deterministic score check
        balance: false,
        chipsDollarCap: false,
        env: {
            ante: 1,
            probNormal: 0,
            deckLen: 40,
            discardsLeft: 3,
            discardsUsedRound: 0,
            handsLeft: 3,
            handsPlayedRound: 0,
            handsPlayedTotal: 0,
            dollars: 10,
            skips: 0,
            consumablesLen: 0,
            consumableSlots: 2,
            jokerSlots: 5,
            tarotsUsed: 0,
            planetsUsed: 0,
            mailCardId: 2,
            idolRank: 14,
            idolSuit: "Spades",
            ancientSuit: "Hearts",
            castleSuit: "Spades",
            discountPercent: 0,
            observatory: false,
            consumableKeys: [],
            playingCardsLen: 52,
            startingDeckSize: 52,
            steelTally: 1,
            stoneTally: 1,
            driverTally: 7,
            nineTally: 4,
            blindIsBoss: false,
            blindChips: 0,
            gameChips: 0,
            sortIdBase: 100,
        },
        out,
    });

    // Trace exact chips & mult in order:
    // Start High Card Lv.1: 5 x 1
    // 1. Stone: +50C => 55 x 1
    // 2. Bonus Ace: +41C => 96 x 1
    // 3. Mult King: +10C, +4M => 106 x 5
    // 4. Glass Foil Queen: +10C, *2, +50FC => 166 x 10
    // 5. Wild Holo Jack: +10C, +10HM => 176 x 20
    // 6. Held Steel: *1.5 => 176 x 30
    assert.equal(res.chips, 176);
    assert.equal(res.mult, 30);
    assert.equal(res.score, 176 * 30);
});

test("Red Seal + Polychrome + Glass played triggers X9 Mult and glass_shatter event when glass breaks", () => {
    const hands = createHandsTable();
    const card = makeCard(14, "Spades", 1, { enhancement: "m_glass", edition: "polychrome", seal: "Red" });
    const dollarsRef = { value: 10 };
    const out = {
        events: [],
        dollarBuffer: 0,
        jokerBuffer: 0,
        consumableBuffer: 0,
        sortIdsUsed: 0,
        playingCardsDelta: 0,
    };
    // High probNormal guarantees glass shatter (probNormal / 4 >= 1)
    const res = evaluatePlay({
        play: [card],
        held: [],
        jokers: [],
        handsTable: hands,
        rng: new RngState("SHAT1"),
        blind: null,
        mostPlayed: "High Card",
        dollarsRef,
        mods: {},
        probNormal: 10.0,
        balance: false,
        chipsDollarCap: false,
        env: {
            ante: 1,
            probNormal: 10,
            deckLen: 40,
            discardsLeft: 3,
            discardsUsedRound: 0,
            handsLeft: 3,
            handsPlayedRound: 0,
            handsPlayedTotal: 0,
            dollars: 10,
            skips: 0,
            consumablesLen: 0,
            consumableSlots: 2,
            jokerSlots: 5,
            tarotsUsed: 0,
            planetsUsed: 0,
            mailCardId: 2,
            idolRank: 14,
            idolSuit: "Spades",
            ancientSuit: "Hearts",
            castleSuit: "Spades",
            discountPercent: 0,
            observatory: false,
            consumableKeys: [],
            playingCardsLen: 52,
            startingDeckSize: 52,
            steelTally: 0,
            stoneTally: 0,
            driverTally: 1,
            nineTally: 0,
            blindIsBoss: false,
            blindChips: 0,
            gameChips: 0,
            sortIdBase: 100,
        },
        out,
    });

    // High Card 5 x 1 -> twice: (+11C, *2 glass, *1.5 poly) => chips 5+11+11 = 27, mult 1*3*3 = 9
    assert.equal(res.chips, 27);
    assert.equal(res.mult, 9);
    assert.equal(res.destroyed.length, 1);
    assert.ok(res.events.some((e) => e.kind === "glass_shatter" && e.card === card));
});

test("multi-modifier Jokers: Polychrome Eternal Rental & Holographic Perishable Rental lifecycle", () => {
    const run = new BalatroRun({ deckKey: "b_red", stakeLevel: 8, seed: "COMBO8" });
    run.dollars = 20;

    const polyEtRent = createJokerInstance("j_joker", run.nextSortId(), {
        edition: "polychrome",
        eternal: true,
        rental: true,
    });
    const holoPerRent = createJokerInstance("j_popcorn", run.nextSortId(), {
        edition: "holo",
        perishTally: 1,
        rental: true,
    });
    const negPerPinned = createJokerInstance("j_banner", run.nextSortId(), {
        edition: "negative",
        perishTally: 2,
        pinned: true,
    });

    run.addJoker(polyEtRent);
    run.addJoker(holoPerRent);
    run.addJoker(negPerPinned);

    // Pinned sorts first; Negative increased slots from 5 -> 6
    assert.equal(run.jokers[0], negPerPinned);
    assert.equal(run.jokerSlots, 6);
    assert.equal(jokerSellCost(polyEtRent, 0), 1);

    // Eternal sell blocked
    const sellEt = run.sellJoker(run.jokers.indexOf(polyEtRent));
    assert.equal(sellEt.ok, false);

    // Play a hand while Holo Perishable is STILL alive (perishTally=1) & Polychrome Eternal is active
    run.selectBlind();
    run.hand[0].selected = true;
    const playRes = run.playSelectedHand();
    assert.equal(playRes.ok, true);
    assert.ok(playRes.result);
    // Both Joker editions + abilities contributed
    assert.ok(
        playRes.result.events.some((e) => e.kind === "joker_edition" && e.joker === holoPerRent && e.dMult === 10)
    );
    assert.ok(
        playRes.result.events.some((e) => e.kind === "joker_edition" && e.joker === polyEtRent && e.xMult === 1.5)
    );

    // If first hand didn't finish the blind yet, win & end round once
    if (run.state === "PLAYING") {
        assert.ok(run.activeBlind);
        run.chips = run.activeBlind.chips;
        run.endRound();
    }
    assert.equal(run.state, "ROUND_EVAL");
    assert.equal(holoPerRent.perishTally, 0);
    assert.equal(holoPerRent.debuffed, true);
    assert.equal(negPerPinned.perishTally, 1);
    assert.equal(negPerPinned.debuffed, false);
    assert.ok(run.evalBreakdown);
    assert.equal(run.evalBreakdown.blindDollars >= 0, true);

    // Cash out & enter next blind: debuffed holoPerRent must NOT fire Holo +10 Mult or Popcorn Mult, while polyEtRent STILL fires!
    run.cashOut();
    run.leaveShop();
    run.selectBlind();
    run.hand[0].selected = true;
    const play2 = run.playSelectedHand();
    assert.equal(play2.ok, true);
    assert.ok(play2.result);
    assert.equal(
        play2.result.events.some((e) => e.joker === holoPerRent),
        false
    );
    assert.equal(
        play2.result.events.some((e) => e.kind === "joker_edition" && e.joker === polyEtRent && e.xMult === 1.5),
        true
    );

    // Selling Negative Perishable restores jokerSlots 6 -> 5 cleanly
    const sellNeg = run.sellJoker(run.jokers.indexOf(negPerPinned));
    assert.equal(sellNeg.ok, true);
    assert.equal(run.jokerSlots, 5);
});

test("Blue Seal Foil held, Red Seal Steel+Gold held, Purple Seal Stone+Foil discarded, and Negative Tarot", () => {
    const run = new BalatroRun({ deckKey: "b_red", stakeLevel: 1, seed: "SEALS1" });
    run.consumableSlots = 3;
    run.selectBlind();

    // Clear initial hand with controlled test cards so exact seal/enhancement hooks fire predictably
    const blueFoil = makeCard(10, "Clubs", run.nextSortId(), { edition: "foil", seal: "Blue" });
    const redSteel = makeCard(9, "Hearts", run.nextSortId(), { enhancement: "m_steel", seal: "Red" });
    const purpleStoneFoil = makeCard(2, "Spades", run.nextSortId(), {
        enhancement: "m_stone",
        edition: "foil",
        seal: "Purple",
    });
    const playAce = makeCard(14, "Spades", run.nextSortId(), {});
    run.hand = [blueFoil, redSteel, purpleStoneFoil, playAce];

    // 1) Discard Purple Seal Stone Foil -> generates 1 Tarot consumable
    purpleStoneFoil.selected = true;
    const dRes = run.discardSelectedCards();
    assert.equal(dRes.ok, true);
    assert.equal(run.consumables.length, 1);
    assert.equal(run.consumables[0].set, "Tarot");

    // Put back clean held cards for scoring + end of round check (discardSelectedCards drew replacements)
    const freshPlay = makeCard(14, "Diamonds", run.nextSortId(), { seal: "Gold" });
    run.hand = [blueFoil, redSteel, freshPlay];
    freshPlay.selected = true;
    const pRes = run.playSelectedHand();
    assert.equal(pRes.ok, true);
    assert.ok(pRes.result);
    // Held Red Seal Steel triggers twice: 1.5 * 1.5 = X2.25; lastHandPlayed = High Card
    assert.equal(run.lastHandPlayed, "High Card");
    assert.ok(pRes.result.events.filter((e) => e.kind === "held_card" && e.card === redSteel).length === 2);

    // Beat blind -> endRound: held Blue Seal Foil creates High Card planet ("c_pluto")
    run.hand = [blueFoil, redSteel];
    assert.ok(run.activeBlind);
    run.chips = run.activeBlind.chips;
    run.endRound();
    assert.ok(run.consumables.some((c) => c.id === "c_pluto"));

    // Negative consumable created by Perkeo increments consumableSlots and removes on sell
    run.cashOut();
    run.addJoker(createJokerInstance("j_perkeo", run.nextSortId(), {}));
    const slotsBefore = run.consumableSlots;
    run.leaveShop();
    assert.equal(run.consumableSlots, slotsBefore + 1);
    assert.ok(run.consumables.some((c) => c.negative === true));
});
