import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BalatroRun } from "../src/engine/run.js";
import { BLIND_BY_ID } from "../src/engine/items_data.js";
import { getBlindAmountAt } from "../src/engine/stakes.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const golden = JSON.parse(fs.readFileSync(path.join(__dirname, "golden/start_states.json"), "utf8"));

test("all 120 deck x stake start states match sim/core bit-for-bit", () => {
    assert.equal(golden.length, 120);
    for (const g of golden) {
        const run = new BalatroRun({
            deckKey: g.deck,
            stakeLevel: g.stake_level,
            seed: g.seed,
        });
        const label = `${g.deck} / ${g.stake}`;

        assert.equal(run.dollars, g.dollars, `${label} dollars`);
        assert.equal(run.handsLeft, g.hands_left, `${label} hands_left`);
        assert.equal(run.discardsLeft, g.discards_left, `${label} discards_left`);
        assert.equal(run.handSize, g.hand_size, `${label} hand_size`);
        assert.equal(run.jokerSlots, g.joker_slots, `${label} joker_slots`);
        assert.equal(run.consumableSlots, g.consumable_slots, `${label} consumable_slots`);
        assert.equal(run.startingDeckSize, g.starting_deck_size, `${label} starting_deck_size`);
        assert.equal(run.noInterest, g.no_interest, `${label} no_interest`);
        assert.deepEqual(
            [run.moneyPerHand, run.moneyPerDiscard],
            g.money_per_hand_discard,
            `${label} money_per_hand_discard`
        );
        assert.equal(run.anteScaling, g.ante_scaling, `${label} ante_scaling`);
        assert.equal(run.shopJokerMax, g.shop_joker_max, `${label} shop_joker_max`);
        assert.deepEqual(
            [run.jokerRate, run.tarotRate, run.planetRate, run.playingCardRate, run.spectralRate],
            g.shop_rates,
            `${label} shop_rates`
        );
        assert.deepEqual(
            Object.keys(run.usedVouchers).sort(),
            g.used_vouchers.slice().sort(),
            `${label} used_vouchers`
        );
        assert.deepEqual(
            run.consumables.map((c) => c.id),
            g.consumables,
            `${label} consumables`
        );
        assert.equal(run.currentVoucher, g.current_voucher, `${label} current_voucher`);
        assert.deepEqual([run.blindTagSmall, run.blindTagBig], g.blind_tags, `${label} blind_tags`);
        assert.equal(run.bossChoice, g.boss, `${label} boss`);
        assert.equal(run.blindReward(BLIND_BY_ID["bl_small"]), g.small_reward, `${label} small_reward`);
        assert.equal(run.blindReward(BLIND_BY_ID["bl_big"]), g.big_reward, `${label} big_reward`);
        assert.equal(run.blindRequirement(BLIND_BY_ID["bl_small"], 1), g.small_req_a1, `${label} small_req_a1`);
        assert.equal(run.blindRequirement(BLIND_BY_ID["bl_big"], 1), g.big_req_a1, `${label} big_req_a1`);

        for (let a = 1; a <= 10; a++) {
            assert.equal(
                getBlindAmountAt(a, run.stakeMods.scaling),
                g.blind_amounts_1_10[a - 1],
                `${label} blind_amt a=${a}`
            );
        }

        assert.equal(run.deck.length, g.deck_cards.length, `${label} deck len`);
        for (let i = 0; i < g.deck_cards.length; i++) {
            const c = run.deck[i];
            const gc = g.deck_cards[i];
            assert.equal(c.rank, gc.rank, `${label} card ${i} rank`);
            assert.equal(c.suit, gc.suit, `${label} card ${i} suit`);
            assert.equal(c.origSuit, gc.orig_suit, `${label} card ${i} orig_suit`);
            assert.equal(c.sortId, gc.sort_id, `${label} card ${i} sort_id`);
        }
    }
});
