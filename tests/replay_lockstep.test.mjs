import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assertNever } from "../src/engine/contracts.js";
import { PickControl } from "../src/engine/rng.js";
import { BalatroRun } from "../src/engine/run.js";
import { BLIND_BY_ID } from "../src/engine/items_data.js";

/** @typedef {import("../src/engine/contracts.js").HandSortMode} HandSortMode */
/** @typedef {import("../src/engine/contracts.js").HandType} HandType */
/** @typedef {import("../src/engine/contracts.js").RecordedPick} RecordedPick */
/** @typedef {import("../src/engine/contracts.js").RunStateName} RunStateName */

/**
 * @typedef {object} ReplayAction
 * @property {"select_blind" | "skip_blind" | "reroll_boss" | "play" | "discard" | "cash_out" | "buy_card" | "buy_and_use" | "redeem_voucher" | "buy_pack" | "reroll" | "leave_shop" | "use_consumable" | "sell_joker" | "sell_consumable" | "pick_pack" | "skip_pack" | "move_joker" | "move_hand_card" | "sort_hand"} kind
 * @property {number[]} [cards]
 * @property {number} [slot]
 * @property {number[]} [targets]
 * @property {number} [from]
 * @property {number} [to]
 * @property {HandSortMode} [by]
 */

/**
 * @typedef {object} ReplayCheckpoint
 * @property {number} step
 * @property {Record<string, unknown>} observed
 */

/**
 * @typedef {object} ReplayFile
 * @property {string} format
 * @property {number} version
 * @property {string} deck
 * @property {string} stake
 * @property {string} seed
 * @property {{ kind: string }} origin
 * @property {{ os: string }} platform
 * @property {ReplayAction[]} actions
 * @property {RecordedPick[]} picks
 * @property {ReplayCheckpoint[]} checkpoints
 * @property {Record<string, string>} [source]
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPLAY_DIR = path.join(__dirname, "golden/replays");

/** @type {Record<string, number>} */
const STAKE_LEVEL_BY_NAME = {
    WHITE: 1,
    RED: 2,
    GREEN: 3,
    BLACK: 4,
    BLUE: 5,
    PURPLE: 6,
    ORANGE: 7,
    GOLD: 8,
};

/** @type {Record<RunStateName, string>} */
const LIVE_STATE_NAME = {
    BLIND_SELECT: "BLIND_SELECT",
    PLAYING: "SELECTING_HAND",
    ROUND_EVAL: "ROUND_EVAL",
    SHOP: "SHOP",
    PACK_OPEN: "SMODS_BOOSTER_OPENED",
    WON: "GAME_OVER",
    GAME_OVER: "GAME_OVER",
};

/**
 * Known live-vs-vanilla divergences documented in docs/phase1/m3-replay-format.md
 * and docs/decisions/0003-unmodded-played-this-ante.md.
 * @type {Record<string, { reason: string, decisionRef: string, expectedEngineAnte: number, expectedEngineState: RunStateName }>}
 */
const KNOWN_LIVE_EXCEPTIONS = {
    "windows_PKVP92G4_067.replay.json": {
        reason: "Modded live oracle (Steamodded 1814a) failed to apply The Flint's halving and cleared Ante 3 Boss, whereas unmodded Balatro/engine stays in Ante 3 SELECTING_HAND (source.unmatched_live).",
        decisionRef: "docs/phase1/m3-replay-format.md & docs/decisions/0003-unmodded-played-this-ante.md",
        expectedEngineAnte: 3,
        expectedEngineState: "PLAYING",
    },
};

/**
 * Select hand indices cleanly before play/discard.
 * @param {BalatroRun} run
 * @param {readonly number[]} indices
 * @param {string} replayName
 * @param {number} step
 * @returns {void}
 */
function selectHandIndices(run, indices, replayName, step) {
    for (let i = 0; i < run.hand.length; i++) {
        run.hand[i].selected = false;
    }
    for (let i = 0; i < indices.length; i++) {
        const idx = indices[i];
        assert.ok(
            idx >= 0 && idx < run.hand.length,
            `${replayName} step ${step}: hand index ${idx} out of range (hand length ${run.hand.length})`
        );
        run.hand[idx].selected = true;
    }
}

/**
 * Dispatch a recorded replay action onto BalatroRun.
 * @param {BalatroRun} run
 * @param {ReplayAction} action
 * @param {string} replayName
 * @param {number} step
 * @returns {void}
 */
function applyReplayAction(run, action, replayName, step) {
    /** @type {{ ok: boolean, error?: string } | null} */
    let res = null;
    switch (action.kind) {
        case "select_blind":
            res = run.selectBlind();
            break;
        case "skip_blind":
            res = run.skipBlind();
            break;
        case "reroll_boss":
            res = run.rerollBoss();
            break;
        case "play":
            selectHandIndices(run, action.cards || [], replayName, step);
            res = run.playSelectedHand();
            break;
        case "discard":
            selectHandIndices(run, action.cards || [], replayName, step);
            res = run.discardSelectedCards();
            break;
        case "cash_out":
            res = run.cashOut();
            break;
        case "buy_card":
            res = run.buyShopItem(action.slot ?? 0, false);
            break;
        case "buy_and_use":
            res = run.buyShopItem(action.slot ?? 0, true, action.targets || []);
            break;
        case "redeem_voucher":
            res = run.redeemVoucher(action.slot ?? 0);
            break;
        case "buy_pack":
            res = run.buyPack(action.slot ?? 0);
            break;
        case "reroll":
            res = run.rerollShop();
            break;
        case "leave_shop":
            res = run.leaveShop();
            break;
        case "use_consumable":
            res = run.useConsumable(action.slot ?? 0, action.targets || []);
            break;
        case "sell_joker":
            res = run.sellJoker(action.slot ?? 0);
            break;
        case "sell_consumable":
            res = run.sellConsumable(action.slot ?? 0);
            break;
        case "pick_pack":
            res = run.pickPackItem(action.slot ?? 0, action.targets || []);
            break;
        case "skip_pack":
            res = run.skipPack();
            break;
        case "move_joker":
            assert.ok(
                run.moveJoker(action.from ?? 0, action.to ?? 0),
                `${replayName} step ${step}: move_joker(${action.from}, ${action.to}) returned false`
            );
            return;
        case "move_hand_card":
            assert.ok(
                run.moveHandCard(action.from ?? 0, action.to ?? 0),
                `${replayName} step ${step}: move_hand_card(${action.from}, ${action.to}) returned false`
            );
            return;
        case "sort_hand":
            run.sortHand(action.by || "rank");
            return;
        default:
            assertNever(action.kind);
    }
    assert.ok(res && res.ok, `${replayName} step ${step} (${action.kind}): failed with ${res?.error ?? "unknown"}`);
}

/**
 * Snapshot checkpoint fields from BalatroRun using live replay schema.
 * @param {BalatroRun} run
 * @returns {Record<string, unknown>}
 */
function readCheckpointFields(run) {
    const bossDef = BLIND_BY_ID[run.bossChoice];
    /** @type {HandType[]} */
    const todoTargets = [];
    for (let i = 0; i < run.jokers.length; i++) {
        const j = run.jokers[i];
        if (j.id === "j_todo_list") {
            todoTargets.push(j.state.toDoHand);
        }
    }
    return {
        state: LIVE_STATE_NAME[run.state],
        ante: run.ante,
        round: run.round,
        money: run.dollars,
        won: run.won,
        hands_left: run.handsLeft,
        discards_left: run.discardsLeft,
        jokers: run.jokers.map((j) => j.id),
        consumables: run.consumables.map((c) => c.id),
        boss: bossDef ? bossDef.name : run.bossChoice,
        todo_targets: todoTargets,
    };
}

/**
 * Normalize a pick object for comparison across reference & JS engines.
 * @param {RecordedPick} p
 * @returns {Record<string, unknown>}
 */
function normalizePick(p) {
    /** @type {Record<string, unknown>} */
    const out = { step: p.step, kind: p.kind, hand: p.hand };
    if (p.ante !== undefined) out.ante = p.ante;
    if (p.blind !== undefined) out.blind = p.blind;
    return out;
}

/**
 * Execute one replay file against BalatroRun and verify checkpoints and picks.
 * @param {string} fileName
 * @param {ReplayFile} replay
 * @param {"auto" | "check" | "force"} [mode]
 * @returns {{ run: BalatroRun, picks: PickControl }}
 */
function runReplay(fileName, replay, mode = "auto") {
    assert.equal(replay.format, "balatro-replay", `${fileName}: invalid replay format`);
    const stakeLevel = STAKE_LEVEL_BY_NAME[replay.stake];
    assert.ok(stakeLevel !== undefined, `${fileName}: unknown stake ${replay.stake}`);

    const useForce =
        mode === "force" || (mode === "auto" && (replay.platform.os !== "windows" || replay.origin.kind !== "fresh"));
    const picks = new PickControl(useForce ? replay.picks : null);
    const run = new BalatroRun({
        deckKey: "b_" + replay.deck.toLowerCase(),
        stakeLevel,
        seed: replay.seed,
        picks,
    });

    /** @type {Map<number, Record<string, unknown>>} */
    const cpByStep = new Map();
    for (let i = 0; i < replay.checkpoints.length; i++) {
        cpByStep.set(replay.checkpoints[i].step, replay.checkpoints[i].observed);
    }

    const step0Cp = cpByStep.get(0);
    if (step0Cp) {
        const actual = readCheckpointFields(run);
        for (const [field, expected] of Object.entries(step0Cp)) {
            assert.deepEqual(
                actual[field],
                expected,
                `${fileName} step 0 field '${field}' mismatch: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual[field])}`
            );
        }
    }

    for (let i = 0; i < replay.actions.length; i++) {
        const step = i + 1;
        picks.step = step;
        applyReplayAction(run, replay.actions[i], fileName, step);
        const cp = cpByStep.get(step);
        if (cp) {
            const actual = readCheckpointFields(run);
            for (const [field, expected] of Object.entries(cp)) {
                assert.deepEqual(
                    actual[field],
                    expected,
                    `${fileName} step ${step} field '${field}' mismatch: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual[field])}`
                );
            }
        }
    }

    assert.deepEqual(picks.problems, [], `${fileName}: PickControl reported problems: ${picks.problems.join("; ")}`);
    assert.deepEqual(picks.unused(), [], `${fileName}: unused forced picks remained`);
    assert.deepEqual(
        picks.log.map(normalizePick),
        replay.picks.map(normalizePick),
        `${fileName}: realized picks diverged from recorded replay picks`
    );

    const exceptionInfo = KNOWN_LIVE_EXCEPTIONS[fileName];
    if (exceptionInfo) {
        assert.equal(
            run.ante,
            exceptionInfo.expectedEngineAnte,
            `${fileName} (${exceptionInfo.decisionRef}): expected engine ante ${exceptionInfo.expectedEngineAnte}, got ${run.ante}`
        );
        assert.equal(
            run.state,
            exceptionInfo.expectedEngineState,
            `${fileName} (${exceptionInfo.decisionRef}): expected engine state ${exceptionInfo.expectedEngineState}, got ${run.state}`
        );
    }

    return { run, picks };
}

test("all 28 recorded live-game replays match BalatroRun in lockstep", () => {
    const files = fs
        .readdirSync(REPLAY_DIR)
        .filter((f) => f.endsWith(".replay.json"))
        .sort();
    assert.equal(files.length, 28, `Expected 28 replay fixtures in ${REPLAY_DIR}, found ${files.length}`);

    for (const fileName of files) {
        /** @type {ReplayFile} */
        const replay = JSON.parse(fs.readFileSync(path.join(REPLAY_DIR, fileName), "utf8"));
        runReplay(fileName, replay, "auto");
    }
});

test("forced picks override hidden To Do List roll without breaking RNG streams (windows_USW3TKZD_053)", () => {
    const fileName = "windows_USW3TKZD_053.replay.json";
    /** @type {ReplayFile} */
    const replay = JSON.parse(fs.readFileSync(path.join(REPLAY_DIR, fileName), "utf8"));

    // Per docs/phase1/m3-replay-format.md: forcing the step-48 todo_reroll to Full House
    // causes step 53 to finish with $3 instead of the live $7.
    const modifiedPicks = replay.picks.map((p) =>
        p.kind === "todo_reroll" && p.step === 48 ? { ...p, hand: /** @type {HandType} */ ("Full House") } : p
    );
    const picks = new PickControl(modifiedPicks);
    const run = new BalatroRun({ deckKey: "b_red", stakeLevel: 1, seed: replay.seed, picks });

    for (let i = 0; i < replay.actions.length; i++) {
        picks.step = i + 1;
        applyReplayAction(run, replay.actions[i], fileName, i + 1);
    }

    assert.ok(picks.overridden >= 1, `Expected at least 1 overridden hidden pick, got ${picks.overridden}`);
    assert.deepEqual(picks.problems, [], "Expected zero forcing problems");
    assert.deepEqual(picks.unused(), [], "Expected all forced picks to be consumed");
    assert.equal(run.dollars, 3, "Expected overridden To Do List pick to produce $3 at step 53");
});
