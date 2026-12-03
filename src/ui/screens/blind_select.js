// In-run Balatro gameplay screens: HUD, Trays, Blind Select, Table, Scoring Animation,
// Run Info (Poker Hands / Blinds / Deck), Round Eval, Shop, Pack Open, Victory & Game Over.

import { TAG_BY_ID } from "../../engine/items_data.js";
import {
    ui,
    COL_WHITE,
    COL_HUD_BOX,
    COL_HUD_WELL,
    COL_DARK_PANEL,
    COL_INNER_PANEL,
    COL_CHIPS,
    COL_MULT,
    COL_GOLD,
    COL_BIG_BLIND,
    COL_BOSS_BLIND,
    COL_GREEN,
    COL_GRAY,
    COL_DIM,
    TEXT_ALIGN_CENTER,
    playSfx,
    playMusic,
    locName,
    locDesc,
    formatNumber,
    showBanner,
    drawText,
    drawBoxText,
    drawWrappedTextFit,
    drawPanel,
    drawRoundedBox,
    drawSwirlBackground,
    drawBottomControlsBar,
    drawBlindSprite,
    drawTagSprite,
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

import { getStageBlindProto, clampCursors, openDeckViewModal, drawLeftHud, drawTopTrays } from "./shared_hud.js";

/** @typedef {import("./shared_hud.js").DeckStatsBucket} DeckStatsBucket */
/** @typedef {import("./shared_hud.js").DeckStatsSummary} DeckStatsSummary */
/** @typedef {import("./shared_hud.js").StartNewRunCallback} StartNewRunCallback */

// =========================================================================
// 2. Blind Select
// =========================================================================

/**
 * Draw the Blind Select screen.
 * @param {BalatroRun} run
 * @returns {void}
 */
export function drawBlindSelectScreen(run) {
    drawSwirlBackground(1);
    drawLeftHud(run);
    drawTopTrays(run, -1);

    drawPanel(168, 110, 464, 296, COL_DARK_PANEL, COL_DIM);
    drawText(400, 116, "SELECT YOUR BLIND", 0.86, COL_GOLD, TEXT_ALIGN_CENTER);

    /** @type {readonly BlindStage[]} */
    const stages = ["Small", "Big", "Boss"];
    for (let i = 0; i < 3; i++) {
        const st = stages[i];
        const proto = getStageBlindProto(run, st);
        const isCurrent = run.blindOnDeck === st;
        const defeated = (st === "Small" && run.smallDefeated) || (st === "Big" && run.bigDefeated);
        const skipped = (st === "Small" && run.smallSkipped) || (st === "Big" && run.bigSkipped);

        const bx = 176 + i * 150;
        const by = 144;
        const bw = 144;
        const bh = 252;

        const border = isCurrent ? COL_GOLD : COL_DIM;
        const fill = isCurrent ? COL_HUD_BOX : COL_INNER_PANEL;
        drawPanel(bx, by, bw, bh, fill, border);

        const pillCol = i === 0 ? COL_CHIPS : i === 1 ? COL_BIG_BLIND : COL_BOSS_BLIND;
        drawRoundedBox(bx + 8, by + 8, bw - 16, 22, pillCol, isCurrent ? COL_WHITE : COL_DIM, true);
        drawBoxText(bx + 8, by + 8, bw - 16, 22, locName(proto.id, proto.name), 0.66, COL_WHITE, TEXT_ALIGN_CENTER, 4);

        drawBlindSprite(proto, bx + bw / 2 - 20, by + 35, 40);

        const req = run.blindRequirement(proto, run.blindAnte);
        drawBoxText(bx + 8, by + 77, bw - 16, 15, "Score", 0.54, COL_GRAY, TEXT_ALIGN_CENTER, 2);
        drawBoxText(bx + 8, by + 91, bw - 16, 20, formatNumber(req), 0.8, COL_MULT, TEXT_ALIGN_CENTER, 2);

        const rew = run.blindReward(proto);
        drawBoxText(bx + 8, by + 113, bw - 16, 18, "Reward: $" + rew, 0.62, COL_GOLD, TEXT_ALIGN_CENTER, 2);

        if (defeated) {
            drawRoundedBox(bx + 16, by + 174, bw - 32, 26, COL_GREEN, COL_WHITE, true);
            drawBoxText(bx + 16, by + 174, bw - 32, 26, "DEFEATED", 0.64, COL_WHITE, TEXT_ALIGN_CENTER, 4);
        } else if (skipped) {
            drawRoundedBox(bx + 16, by + 174, bw - 32, 26, COL_HUD_WELL, COL_GRAY, true);
            drawBoxText(bx + 16, by + 174, bw - 32, 26, "SKIPPED", 0.64, COL_GRAY, TEXT_ALIGN_CENTER, 4);
        } else if (i < 2) {
            // Skip Tag panel
            const tagKey = i === 0 ? run.blindTagSmall : run.blindTagBig;
            const td = TAG_BY_ID[tagKey];
            drawRoundedBox(bx + 8, by + 135, bw - 16, 109, COL_HUD_WELL, isCurrent ? COL_CHIPS : COL_DIM, true);
            if (td) {
                drawTagSprite(td, bx + bw / 2 - 13, by + 140, 26);
                drawBoxText(
                    bx + 10,
                    by + 167,
                    bw - 20,
                    17,
                    locName(td.id, td.name),
                    0.56,
                    COL_GOLD,
                    TEXT_ALIGN_CENTER,
                    2
                );
                let tagText = locDesc(td.id, run, [td.name]).join(" ");
                if (td.id === "tag_orbital") {
                    const oh = run.orbitalChoice(st);
                    if (oh) tagText = "+3 " + locName(oh, oh);
                }
                drawWrappedTextFit(
                    bx + bw / 2,
                    by + 188,
                    bw - 22,
                    50,
                    tagText,
                    0.56,
                    0.42,
                    COL_WHITE,
                    TEXT_ALIGN_CENTER
                );
            }
        } else {
            // Boss ability box
            drawRoundedBox(bx + 8, by + 135, bw - 16, 109, COL_HUD_WELL, isCurrent ? COL_BOSS_BLIND : COL_DIM, true);
            const bDesc = locDesc(proto.id, run, [proto.name]).join(" ");
            drawWrappedTextFit(bx + bw / 2, by + 148, bw - 22, 88, bDesc, 0.62, 0.44, COL_WHITE, TEXT_ALIGN_CENTER);
        }
    }

    const canReroll = run.canRerollBoss();
    const canSkip = run.blindOnDeck !== "Boss";
    drawBottomControlsBar([
        { btn: "cross", label: "Select Blind" },
        canSkip ? { btn: "triangle", label: "Skip Blind" } : null,
        canReroll ? { btn: "square", label: "Reroll Boss $10" } : null,
        { btn: "select", label: "Run Info" },
        { btn: "r2", label: "View Deck" },
        { btn: "start", label: "Pause" },
    ]);
}

/**
 * Handle controller input on the Blind Select screen.
 * @param {AthenaPad} pad
 * @param {BalatroRun} run
 * @returns {void}
 */
export function handleBlindSelectInput(pad, run) {
    if (pad.justPressed(Pads.CROSS)) {
        const res = run.selectBlind();
        if (res.ok) {
            playSfx("whoosh");
            playMusic(run.activeBlind && run.activeBlind.proto.isBoss ? "music4.wav" : "music1.wav");
            ui.focusZone = 0;
            ui.reorderMode = false;
            clampCursors(run);
        } else {
            playSfx("cancel");
            showBanner(res.error || "Error", COL_MULT);
        }
    } else if (pad.justPressed(Pads.TRIANGLE) && run.blindOnDeck !== "Boss") {
        const res = run.skipBlind();
        if (res.ok) {
            playSfx("coin1");
            clampCursors(run);
            if (run.state === "SHOP") showBanner("Entering Shop", COL_GOLD);
        } else {
            playSfx("cancel");
        }
    } else if (pad.justPressed(Pads.SQUARE) && run.canRerollBoss()) {
        const res = run.rerollBoss();
        if (res.ok) {
            playSfx("other1");
            showBanner("Boss Rerolled!", COL_GOLD);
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
