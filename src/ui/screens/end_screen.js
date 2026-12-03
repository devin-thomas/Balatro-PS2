// In-run Balatro gameplay screens: HUD, Trays, Blind Select, Table, Scoring Animation,
// Run Info (Poker Hands / Blinds / Deck), Round Eval, Shop, Pack Open, Victory & Game Over.

import {
    ui,
    COL_WHITE,
    COL_DARK_PANEL,
    COL_CHIPS,
    COL_MULT,
    COL_GOLD,
    COL_GREEN,
    COL_GRAY,
    TEXT_ALIGN_CENTER,
    playSfx,
    playMusic,
    locName,
    drawText,
    drawFittedText,
    drawPanel,
    drawSwirlBackground,
    drawBottomControlsBar,
    drawDeckBackSprite,
    drawStakeChipSprite,
    UI_TITLE,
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

import {} from "./shared_hud.js";

/** @typedef {import("./shared_hud.js").DeckStatsBucket} DeckStatsBucket */
/** @typedef {import("./shared_hud.js").DeckStatsSummary} DeckStatsSummary */
/** @typedef {import("./shared_hud.js").StartNewRunCallback} StartNewRunCallback */

// =========================================================================
// 8. Victory (Ante 8 + Endless) & Game Over
// =========================================================================

/**
 * Draw the Victory or Game Over summary screen.
 * @param {BalatroRun} run
 * @param {boolean} isVictory
 * @returns {void}
 */
export function drawEndScreen(run, isVictory) {
    drawSwirlBackground(isVictory ? 3 : 2);
    drawPanel(100, 62, 440, 298, COL_DARK_PANEL, isVictory ? COL_GOLD : COL_MULT);

    const hdr = isVictory ? "YOU WIN! ANTE 8 CLEARED!" : "GAME OVER";
    drawFittedText(320, 78, hdr, 1.0, isVictory ? COL_GOLD : COL_MULT, TEXT_ALIGN_CENTER, 412, 0.64);

    drawDeckBackSprite(run.deckKey, 260, 114, 48, 64);
    drawStakeChipSprite(run.stakeLevel, 326, 124, 44);

    drawFittedText(
        320,
        186,
        locName(run.deckKey, run.deckKey) + "  |  Seed: " + run.seed,
        0.76,
        COL_WHITE,
        TEXT_ALIGN_CENTER,
        412,
        0.54
    );
    drawFittedText(
        320,
        212,
        "Ante: " + run.ante + "  |  Round: " + run.round,
        0.78,
        COL_CHIPS,
        TEXT_ALIGN_CENTER,
        412,
        0.54
    );
    drawFittedText(320, 238, "Money: $" + run.dollars, 0.82, COL_GOLD, TEXT_ALIGN_CENTER, 412, 0.54);

    if (isVictory) {
        drawText(320, 276, "Press [X] for ENDLESS MODE", 0.8, COL_GREEN, TEXT_ALIGN_CENTER);
    } else {
        drawText(320, 276, "Press [X] to Retry Deck & Stake", 0.8, COL_GREEN, TEXT_ALIGN_CENTER);
    }
    drawText(320, 308, "Press [Triangle] for Main Menu", 0.74, COL_GRAY, TEXT_ALIGN_CENTER);

    drawBottomControlsBar([
        { btn: "cross", label: isVictory ? "Endless Mode" : "New Run" },
        { btn: "triangle", label: "Main Menu" },
    ]);
}

/**
 * Handle controller input on the Victory or Game Over screen.
 * @param {AthenaPad} pad
 * @param {BalatroRun} run
 * @param {boolean} isVictory
 * @param {StartNewRunCallback} startNewRunCb
 * @returns {void}
 */
export function handleEndScreenInput(pad, run, isVictory, startNewRunCb) {
    if (pad.justPressed(Pads.CROSS)) {
        if (isVictory) {
            const res = run.enterEndlessMode();
            if (res.ok) playSfx("win");
        } else {
            startNewRunCb(run.challengeId || null);
        }
    } else if (pad.justPressed(Pads.TRIANGLE)) {
        ui.run = null;
        ui.scoringAnim = null;
        ui.discardAnim = null;
        ui.screen = UI_TITLE;
        playSfx("button");
        playMusic("music1.wav");
    }
}
