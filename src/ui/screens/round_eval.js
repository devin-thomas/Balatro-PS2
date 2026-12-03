// In-run Balatro gameplay screens: HUD, Trays, Blind Select, Table, Scoring Animation,
// Run Info (Poker Hands / Blinds / Deck), Round Eval, Shop, Pack Open, Victory & Game Over.

import {
    ui,
    COL_WHITE,
    COL_DARK_PANEL,
    COL_INNER_PANEL,
    COL_CHIPS,
    COL_MULT,
    COL_GOLD,
    COL_GREEN,
    COL_PURPLE,
    COL_DIM,
    TEXT_ALIGN_LEFT,
    TEXT_ALIGN_CENTER,
    TEXT_ALIGN_RIGHT,
    playSfx,
    locName,
    drawFittedText,
    drawBoxText,
    drawPanel,
    drawRoundedBox,
    drawSwirlBackground,
    drawBottomControlsBar,
    UI_IN_RUN,
    UI_PAUSE,
    UI_RUN_INFO,
} from "../renderer.js";

/** @typedef {import("../../engine/contracts.js").Suit} Suit */
/** @typedef {import("../../engine/contracts.js").Enhancement} Enhancement */
/** @typedef {import("../../engine/contracts.js").Seal} Seal */
/** @typedef {import("../../engine/contracts.js").BlindStage} BlindStage */
/** @typedef {import("../../engine/contracts.js").BlindDef} BlindDef */
/** @typedef {import("../../engine/contracts.js").Card} Card */
/** @typedef {import("../../engine/contracts.js").PlayResult} PlayResult */
/** @typedef {import("../../engine/contracts.js").ActionResult} ActionResult */
/** @typedef {import("../../engine/contracts.js").PackItemEntry} PackItemEntry */
/** @typedef {import("../../engine/contracts.js").BalatroRun} BalatroRun */
/** @typedef {import("../renderer.js").NavAdapter} NavAdapter */

import { clampCursors, openDeckViewModal, drawLeftHud, drawTopTrays } from "./shared_hud.js";

/** @typedef {import("./shared_hud.js").DeckStatsBucket} DeckStatsBucket */
/** @typedef {import("./shared_hud.js").DeckStatsSummary} DeckStatsSummary */
/** @typedef {import("./shared_hud.js").StartNewRunCallback} StartNewRunCallback */

// =========================================================================
// 4. Round Eval (Cash Out)
// =========================================================================

/**
 * Draw the post-Blind Round Evaluation (Cash Out) screen.
 * @param {BalatroRun} run
 * @returns {void}
 */
export function drawRoundEvalScreen(run) {
    drawSwirlBackground(3);
    drawLeftHud(run);
    drawTopTrays(run, -1);

    drawPanel(168, 110, 464, 296, COL_DARK_PANEL, COL_GOLD);
    const eb = run.evalBreakdown;
    const title =
        eb && eb.blindProto ? locName(eb.blindProto.id, eb.blindProto.name) + " DEFEATED!" : "ROUND COMPLETE!";
    drawFittedText(400, 118, title, 0.92, COL_GOLD, TEXT_ALIGN_CENTER, 436, 0.6);

    if (eb) {
        const rows = [
            { label: "Blind Reward", val: "+$" + eb.blindDollars, col: COL_GOLD },
            { label: "Remaining Hands (" + eb.handsLeft + ")", val: "+$" + eb.handsBonus, col: COL_CHIPS },
        ];
        if (eb.discardsBonus > 0) {
            rows.push({
                label: "Remaining Discards (" + eb.discardsLeft + ")",
                val: "+$" + eb.discardsBonus,
                col: COL_MULT,
            });
        }
        if (eb.jokerDollars !== 0) {
            rows.push({
                label: "Jokers (Rental / Income)",
                val: (eb.jokerDollars >= 0 ? "+$" : "-$") + Math.abs(eb.jokerDollars),
                col: eb.jokerDollars >= 0 ? COL_GREEN : COL_MULT,
            });
        }
        if (eb.investmentDollars > 0) {
            rows.push({ label: "Investment Tag", val: "+$" + eb.investmentDollars, col: COL_PURPLE });
        }
        rows.push({ label: "Interest", val: "+$" + eb.interestDollars, col: COL_GOLD });

        for (let i = 0; i < rows.length; i++) {
            const ry = 152 + i * 32;
            drawRoundedBox(186, ry, 428, 26, COL_INNER_PANEL, COL_DIM, true);
            drawBoxText(186, ry, 342, 26, rows[i].label, 0.7, COL_WHITE, TEXT_ALIGN_LEFT, 12);
            drawBoxText(520, ry, 94, 26, rows[i].val, 0.76, rows[i].col, TEXT_ALIGN_RIGHT, 12);
        }

        drawRoundedBox(220, 354, 360, 38, COL_GREEN, COL_GOLD, true);
        drawBoxText(
            220,
            354,
            360,
            38,
            "CASH OUT: +$" + eb.totalCashout + "  [X]",
            0.88,
            COL_WHITE,
            TEXT_ALIGN_CENTER,
            12
        );
    }

    drawBottomControlsBar([
        { btn: "cross", label: "Cash Out" },
        { btn: "square", label: "Cash Out" },
        { btn: "select", label: "Run Info" },
        { btn: "r2", label: "Deck" },
    ]);
}

/**
 * Handle controller input on the Round Evaluation screen.
 * @param {AthenaPad} pad
 * @param {BalatroRun} run
 * @returns {void}
 */
export function handleRoundEvalInput(pad, run) {
    if (pad.justPressed(Pads.CROSS) || pad.justPressed(Pads.SQUARE)) {
        const res = run.cashOut();
        if (res.ok) {
            playSfx("coin1");
            ui.shopFocus = 0;
            ui.shopCardCursor = 0;
            ui.shopVoucherCursor = 0;
            ui.shopPackCursor = 0;
            clampCursors(run);
        } else {
            playSfx("cancel");
        }
    } else if (pad.justPressed(Pads.R2)) {
        openDeckViewModal();
    } else if (pad.justPressed(Pads.SELECT)) {
        ui.runInfoTab = 0;
        ui.prevScreen = UI_IN_RUN;
        ui.screen = UI_RUN_INFO;
        playSfx("button");
    } else if (pad.justPressed(Pads.START)) {
        ui.optionsCursor = 0;
        ui.prevScreen = UI_IN_RUN;
        ui.screen = UI_PAUSE;
        playSfx("button");
    }
}
