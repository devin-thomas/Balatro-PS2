import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BalatroRun } from "../src/engine/run.js";
import { createCardForShop, createJokerForRun } from "../src/engine/shop.js";
import { rollFromPool } from "../src/engine/pools.js";
import { JOKER_BY_ID } from "../src/engine/items_data.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const golden = JSON.parse(fs.readFileSync(path.join(__dirname, "golden/shop_rolls.json"), "utf8"));
/** @type {Record<string, number>} */
const STAKE_BY_NAME = { WHITE: 1, BLACK: 4, ORANGE: 7, GOLD: 8 };

test("shop and buffoon pack joker/sticker rolls match sim/core across White/Black/Orange/Gold stakes", () => {
    for (const row of golden) {
        const run = new BalatroRun({ deckKey: "b_red", stakeLevel: STAKE_BY_NAME[row.stake], seed: "BXIYWRME" });
        run.ante = 3;
        /** @type {import("../src/engine/contracts.js").ShopItemOffer[]} */
        let prev = [];
        for (let b = 0; b < row.batches.length; b++) {
            for (const it of prev) {
                if (it.shopType === "Joker" || it.shopType === "Consumable") run.removeUsed(it.item.id);
            }
            const batch = [createCardForShop(run), createCardForShop(run)];
            prev = batch;
            const gBatch = row.batches[b];
            for (let s = 0; s < 2; s++) {
                const it = batch[s];
                const git = gBatch[s];
                assert.equal(it.shopType, git.kind, `${row.stake} batch=${b} slot=${s} kind`);
                if (git.kind === "Joker" && it.shopType === "Joker") {
                    assert.equal(it.item.id, git.key, `${row.stake} b=${b} s=${s} key`);
                    assert.equal(it.item.edition, git.edition, `${row.stake} b=${b} s=${s} edition`);
                    assert.equal(it.item.eternal, git.eternal, `${row.stake} b=${b} s=${s} eternal`);
                    assert.equal(it.item.perishTally, git.perish_tally, `${row.stake} b=${b} s=${s} perish`);
                    assert.equal(it.item.rental, git.rental, `${row.stake} b=${b} s=${s} rental`);
                } else if (git.kind === "Consumable" && it.shopType === "Consumable") {
                    assert.equal(it.item.id, git.key, `${row.stake} b=${b} s=${s} key`);
                }
            }
        }
        const packJokers = [
            createJokerForRun(run, null, false, "buf", "Pack"),
            createJokerForRun(run, null, false, "buf", "Pack"),
            createJokerForRun(run, null, false, "buf", "Pack"),
        ];
        for (let i = 0; i < 3; i++) {
            const j = packJokers[i];
            const gj = row.pack_jokers[i];
            assert.equal(j.id, gj.key, `${row.stake} pack[${i}] key`);
            assert.equal(j.edition, gj.edition, `${row.stake} pack[${i}] edition`);
            assert.equal(j.eternal, gj.eternal, `${row.stake} pack[${i}] eternal`);
            assert.equal(j.perishTally, gj.perish_tally, `${row.stake} pack[${i}] perish`);
            assert.equal(j.rental, gj.rental, `${row.stake} pack[${i}] rental`);
        }
    }
});

test("Planet X / Ceres / Eris never appear before secret hands are played, and do appear after", () => {
    const run = new BalatroRun({ deckKey: "b_red", stakeLevel: 1, seed: "SOFTLOCK1" });
    const secretPlanets = new Set(["c_planet_x", "c_ceres", "c_eris"]);
    for (let i = 0; i < 500; i++) {
        const p = rollFromPool(run, { type: "Consumable", set: "Planet", append: "pl1" });
        assert.equal(secretPlanets.has(p), false, `unexpected secret planet ${p} before playing secret hand`);
    }
    run.hands["Five of a Kind"].played = 1;
    run.hands["Five of a Kind"].visible = true;
    let sawPlanetX = false;
    for (let i = 0; i < 200; i++) {
        const p = rollFromPool(run, { type: "Consumable", set: "Planet", append: "pl1" });
        if (p === "c_planet_x") sawPlanetX = true;
        assert.notEqual(p, "c_ceres");
        assert.notEqual(p, "c_eris");
    }
    assert.ok(sawPlanetX, "c_planet_x should enter pool after Five of a Kind is played");
});

test("Legendary jokers never appear in shop pool, Tier-2 vouchers gated, Ante 1 Buffoon pack guaranteed, voucher persists across ante", () => {
    const run = new BalatroRun({ deckKey: "b_red", stakeLevel: 1, seed: "SHOPRULE1" });
    for (let i = 0; i < 300; i++) {
        const jk = rollFromPool(run, { type: "Joker", rarity: null, legendary: false, append: "sho" });
        assert.notEqual(JOKER_BY_ID[jk].rarity, 4, `legendary ${jk} leaked into shop pool`);
    }
    // Tier-2 voucher gating
    const vPool = new Set();
    for (let i = 0; i < 200; i++) {
        vPool.add(rollFromPool(run, { type: "Voucher" }));
    }
    assert.equal(vPool.has("v_overstock_plus"), false);
    assert.equal(vPool.has("v_antimatter"), false);

    // Shop 1 Buffoon Pack + Voucher persistence across Small -> Big
    run.selectBlind();
    run.chips = 1000;
    run.endRound();
    run.cashOut();
    assert.equal(run.state, "SHOP");
    assert.ok(run.shop);
    assert.equal(run.shop.packs[0].id, "p_buffoon_normal_1");
    const anteVoucher = run.currentVoucher;
    assert.equal(run.shop.vouchers[0].id, anteVoucher);
    run.leaveShop();

    run.selectBlind();
    run.chips = 1000;
    run.endRound();
    run.cashOut();
    assert.ok(run.shop);
    assert.equal(
        run.shop.vouchers[0].id,
        anteVoucher,
        "voucher must persist across ante until bought or boss defeated"
    );
});

test("Showman allows duplicate jokers/consumables in pool", () => {
    const run = new BalatroRun({ deckKey: "b_red", stakeLevel: 1, seed: "SHOWMAN1" });
    const j1 = createJokerForRun(run, 0.1, false, "sho", "Shop");
    run.addJoker(j1);
    let sawDup = false;
    for (let i = 0; i < 300; i++) {
        if (rollFromPool(run, { type: "Joker", rarity: 0.1, legendary: false, append: "sho" }) === j1.id) sawDup = true;
    }
    assert.equal(sawDup, false, "owned joker should not reappear without Showman");

    run.addJoker(createJokerForRun(run, 0.8, false, "sho", "Shop"));
    run.jokers[run.jokers.length - 1] = { ...run.jokers[run.jokers.length - 1], id: "j_ring_master", debuffed: false };
    let sawDupWithShowman = false;
    for (let i = 0; i < 400; i++) {
        if (rollFromPool(run, { type: "Joker", rarity: 0.1, legendary: false, append: "sho" }) === j1.id) {
            sawDupWithShowman = true;
            break;
        }
    }
    assert.ok(sawDupWithShowman, "Showman should allow duplicate joker rolls");
});
