import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { RngState } from "../src/engine/rng.js";
import { makeCard, createHandsTable } from "../src/engine/cards.js";
import { evaluatePokerHand } from "../src/engine/handeval.js";
import { createJokerInstance } from "../src/engine/jokers.js";
import { evaluatePlay } from "../src/engine/scoring.js";
import { JOKER_DEFS } from "../src/engine/items_data.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const golden = JSON.parse(fs.readFileSync(path.join(__dirname, "golden/scoring.json"), "utf8"));

test("evaluatePokerHand matches sim/core golden cases", () => {
    /**
     * @param {number} r
     * @param {"Spades" | "Hearts" | "Clubs" | "Diamonds"} s
     * @param {import("../src/engine/contracts.js").Enhancement} [enh]
     */
    const c = (r, s, enh) => makeCard(r, s, 1, { enhancement: enh || null });
    /** @type {Record<string, [import("../src/engine/contracts.js").Card[], import("../src/engine/contracts.js").EvalMods]>} */
    const cases = {
        high_card: [[c(14, "Spades"), c(9, "Hearts")], {}],
        pair_with_stone: [[c(7, "Spades"), c(7, "Hearts"), c(14, "Clubs", "m_stone")], {}],
        four_fingers_flush: [
            [c(2, "Hearts"), c(5, "Hearts"), c(9, "Hearts"), c(13, "Hearts"), c(4, "Spades")],
            { fourFingers: true },
        ],
        shortcut_straight: [
            [c(2, "Spades"), c(4, "Hearts"), c(6, "Clubs"), c(7, "Diamonds"), c(9, "Spades")],
            { shortcut: true },
        ],
        smeared_flush: [
            [c(2, "Hearts"), c(5, "Diamonds"), c(8, "Hearts"), c(10, "Diamonds"), c(14, "Hearts")],
            { smeared: true },
        ],
        five_of_a_kind: [
            [c(14, "Spades"), c(14, "Hearts"), c(14, "Clubs"), c(14, "Diamonds"), c(14, "Spades", "m_wild")],
            {},
        ],
        flush_house: [[c(13, "Hearts"), c(13, "Hearts"), c(13, "Hearts"), c(9, "Hearts"), c(9, "Hearts")], {}],
        flush_five: [
            [c(10, "Diamonds"), c(10, "Diamonds"), c(10, "Diamonds"), c(10, "Diamonds"), c(10, "Diamonds")],
            {},
        ],
    };
    for (const g of golden.handeval) {
        const [cards, mods] = cases[g.name];
        const res = evaluatePokerHand(cards, mods);
        assert.ok(res.top);
        assert.equal(res.top, g.top, `${g.name} top`);
        assert.deepEqual(res.results[res.top][0], g.scoring, `${g.name} scoring`);
    }
});

test("evaluatePlay matches sim/core golden case (joker + bull + steel + red seal + holo)", () => {
    const g = golden.play_cases[0];
    const rng = new RngState("SCORE001");
    const handsTable = createHandsTable();
    const dollarsRef = { value: 25 };
    const jokers = [createJokerInstance("j_joker", 1), createJokerInstance("j_bull", 2, { edition: "foil" })];
    const play = [
        makeCard(14, "Spades", 1, { enhancement: "m_bonus", edition: "holo" }),
        makeCard(14, "Hearts", 2, { enhancement: "m_mult" }),
    ];
    const held = [makeCard(13, "Clubs", 3, { enhancement: "m_steel", seal: "Red" })];
    const env = {
        ante: 1,
        probNormal: 1.0,
        deckLen: 40,
        discardsLeft: 2,
        discardsUsedRound: 0,
        handsLeft: 3,
        handsPlayedRound: 0,
        handsPlayedTotal: 0,
        dollars: 25,
        skips: 0,
        consumablesLen: 0,
        consumableSlots: 2,
        jokerSlots: 5,
        tarotsUsed: 0,
        planetsUsed: 0,
        mailCardId: 14,
        idolRank: 14,
        idolSuit: /** @type {"Spades"} */ ("Spades"),
        ancientSuit: null,
        castleSuit: /** @type {"Spades"} */ ("Spades"),
        discountPercent: 0,
        observatory: false,
        consumableKeys: [],
        playingCardsLen: 52,
        startingDeckSize: 52,
        steelTally: 1,
        stoneTally: 0,
        driverTally: 3,
        nineTally: 0,
        blindIsBoss: false,
        blindChips: 0,
        gameChips: 0,
        sortIdBase: 100000,
    };
    const out = {
        events: [],
        dollarBuffer: 0,
        jokerBuffer: 0,
        consumableBuffer: 0,
        sortIdsUsed: 0,
        playingCardsDelta: 0,
    };
    const pr = evaluatePlay({
        play,
        held,
        jokers,
        handsTable,
        rng,
        blind: null,
        mostPlayed: "High Card",
        dollarsRef,
        mods: {},
        probNormal: 1.0,
        balance: false,
        chipsDollarCap: false,
        env,
        out,
    });
    assert.equal(pr.handType, g.hand);
    assert.equal(pr.chips, g.chips);
    assert.equal(pr.mult, g.mult);
    assert.equal(pr.score, g.score);
    assert.equal(dollarsRef.value, g.dollars_after);
});

test("all 150 jokers are explicitly handled across the engine (no generic fallback)", () => {
    /** @param {string} dir @returns {string[]} */
    const collectEngineJs = (dir) => {
        /** @type {string[]} */
        const outFiles = [];
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                outFiles.push(...collectEngineJs(full));
            } else if (entry.name.endsWith(".js") && entry.name !== "items_data.js" && entry.name !== "contracts.js") {
                outFiles.push(full);
            }
        }
        return outFiles;
    };
    const engineCode = collectEngineJs(path.join(__dirname, "../src/engine"))
        .map((p) => fs.readFileSync(p, "utf8"))
        .join("\n");

    const missing = [];
    for (const j of JOKER_DEFS) {
        if (!engineCode.includes(`"${j.id}"`) && !engineCode.includes(`${j.id}:`)) {
            missing.push(j.id);
        }
    }
    assert.deepEqual(missing, [], `Unhandled jokers: ${missing.join(", ")}`);
});
