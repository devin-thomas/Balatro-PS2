// In-run Balatro gameplay screens: HUD, Trays, Blind Select, Table, Scoring Animation,
// Run Info (Poker Hands / Blinds / Deck), Round Eval, Shop, Pack Open, Victory & Game Over.

import { assertNever } from "../../engine/contracts.js";
import { canPickPackItem } from "../../engine/shop.js";
import {
    ui,
    COL_WHITE,
    COL_HUD_BOX,
    COL_DARK_PANEL,
    COL_INNER_PANEL,
    COL_FELT_TRAY,
    COL_CHIPS,
    COL_MULT,
    COL_GOLD,
    COL_PURPLE,
    COL_GRAY,
    COL_DIM,
    TEXT_ALIGN_LEFT,
    TEXT_ALIGN_CENTER,
    TEXT_ALIGN_RIGHT,
    playSfx,
    locName,
    locDesc,
    formatCardTitle,
    formatCardEffects,
    formatJokerModifiers,
    showBanner,
    drawRect,
    drawFittedText,
    drawBoxText,
    drawWrappedTextFit,
    drawPanel,
    drawRoundedBox,
    drawSwirlBackground,
    drawBottomControlsBar,
    drawPlayingCardSprite,
    drawJokerSprite,
    drawConsumableSprite,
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

import { selectedHandIndices, clampCursors, openDeckViewModal, drawLeftHud, drawTopTrays } from "./shared_hud.js";

/** @typedef {import("./shared_hud.js").DeckStatsBucket} DeckStatsBucket */
/** @typedef {import("./shared_hud.js").DeckStatsSummary} DeckStatsSummary */
/** @typedef {import("./shared_hud.js").StartNewRunCallback} StartNewRunCallback */

// =========================================================================
// 6. Booster Pack Open (with Hand Targeting for Arcana / Spectral Packs)
// =========================================================================

/**
 * Draw the Booster Pack opening screen.
 * @param {BalatroRun} run
 * @returns {void}
 */
export function drawPackOpenScreen(run) {
    drawSwirlBackground(1);
    drawLeftHud(run);
    drawTopTrays(run, -1);

    const pk = run.pack;
    if (!pk) return;

    const hasHand = !!(pk.handDealt && run.hand.length > 0);
    drawPanel(168, 110, 464, 296, COL_DARK_PANEL, COL_PURPLE);
    drawFittedText(182, 115, locName(pk.id, pk.name), 0.86, COL_GOLD, TEXT_ALIGN_LEFT, 276, 0.56);
    drawFittedText(618, 117, "Choose: " + pk.choicesLeft, 0.7, COL_CHIPS, TEXT_ALIGN_RIGHT, 150, 0.5);

    // Pack items row (texture-batched)
    const count = pk.items.length;
    const spacing = Math.min(82, Math.floor(420 / Math.max(1, count)));
    const startX = Math.round(400 - (count * spacing - (spacing - 48)) / 2);

    for (let i = 0; i < count; i++) {
        const ix = startX + i * spacing;
        const iy = 142;
        if (ui.packFocus === 0 && ui.packCursor === i) {
            drawRoundedBox(ix - 4, iy - 4, 56, 74, COL_HUD_BOX, COL_GOLD, true);
        }
    }
    /** @type {readonly ("Joker" | "Consumable" | "PlayingCard")[]} */
    const pOrder = ["Joker", "Consumable", "PlayingCard"];
    for (let t = 0; t < pOrder.length; t++) {
        const targetType = pOrder[t];
        for (let i = 0; i < count; i++) {
            const entry = pk.items[i];
            if (entry.packType !== targetType) continue;
            const ix = startX + i * spacing;
            const iy = 142;
            if (entry.packType === "Joker") drawJokerSprite(entry.item, ix, iy, 48, 66, { deckKey: run.deckKey });
            else if (entry.packType === "Consumable") drawConsumableSprite(entry.item, ix, iy, 48, 64);
            else drawPlayingCardSprite(entry.item, run, ix, iy, 48, 64, false, true);
        }
    }

    // Selected Pack Item Description
    const sel = /** @type {PackItemEntry | undefined} */ (pk.items[ui.packCursor]);
    const descY = hasHand ? 216 : 238;
    const descH = hasHand ? 70 : 122;
    drawRoundedBox(178, descY, 444, descH, COL_INNER_PANEL, COL_DIM, true);
    if (sel) {
        let sName = "";
        let sDesc = "";
        switch (sel.packType) {
            case "PlayingCard": {
                sName = formatCardTitle(sel.item, true);
                const effText = formatCardEffects(sel.item, true);
                sDesc = effText ? effText : "Add this card permanently to your deck.";
                break;
            }
            case "Joker": {
                sName = locName(sel.item.id, sel.item.name);
                const modText = formatJokerModifiers(sel.item);
                sDesc = locDesc(sel.item.id, run, [sName]).join(" ") + (modText ? "  (" + modText + ")" : "");
                break;
            }
            case "Consumable": {
                sName = locName(sel.item.id, sel.item.name);
                sDesc = locDesc(sel.item.id, run, [sName]).join(" ");
                break;
            }
            default:
                assertNever(sel);
        }
        drawFittedText(400, descY + 5, sName, 0.76, COL_GOLD, TEXT_ALIGN_CENTER, 424, 0.5);
        drawWrappedTextFit(400, descY + 28, 420, descH - 34, sDesc, 0.64, 0.44, COL_WHITE, TEXT_ALIGN_CENTER);
    }

    // Dealt hand row when Arcana / Spectral pack deals hand
    if (hasHand) {
        const selCnt = selectedHandIndices(run).length;
        drawRoundedBox(178, 290, 444, 108, COL_FELT_TRAY, ui.packFocus === 1 ? COL_GOLD : COL_DIM, true);
        drawBoxText(
            184,
            292,
            190,
            16,
            "Hand " + run.hand.length + "/" + run.handSize,
            0.56,
            COL_WHITE,
            TEXT_ALIGN_LEFT,
            2
        );
        drawBoxText(
            426,
            292,
            190,
            16,
            "Selected: " + selCnt,
            0.56,
            selCnt > 0 ? COL_GOLD : COL_GRAY,
            TEXT_ALIGN_RIGHT,
            2
        );
        const hLen = run.hand.length;
        const cw = 46;
        const ch = 62;
        const hSpan = hLen <= 1 ? 0 : Math.min(50, Math.floor((426 - cw) / (hLen - 1)));
        const hStartX = Math.round(400 - ((hLen - 1) * hSpan + cw) / 2);
        for (let i = 0; i < hLen; i++) {
            const c = run.hand[i];
            const targetAnimY = c.selected ? -14 : ui.packFocus === 1 && ui.handCursor === i ? -5 : 0;
            c.animY = (c.animY || 0) + (targetAnimY - (c.animY || 0)) * 0.35;
            const cx = hStartX + i * hSpan;
            const cy = 326;
            drawPlayingCardSprite(c, run, cx, cy, cw, ch, false, true);
            if (ui.packFocus === 1 && ui.handCursor === i) {
                drawRect(cx - 2, Math.round(cy + c.animY) - 3, cw + 4, 2, COL_GOLD);
            }
        }
    }

    drawBottomControlsBar([
        hasHand ? { btn: "up", label: ui.packFocus === 0 ? "Target Hand" : "Pack" } : null,
        { btn: "cross", label: ui.packFocus === 1 ? "Select Target" : "Choose" },
        hasHand && ui.packFocus === 1 ? { btn: "circle", label: "Deselect" } : null,
        { btn: "triangle", label: "Skip Pack" },
        { btn: "select", label: "Run Info" },
        { btn: "r2", label: "Deck" },
    ]);
}

/**
 * Handle controller input on the Booster Pack opening screen.
 * @param {AthenaPad} pad
 * @param {BalatroRun} run
 * @param {NavAdapter} nav
 * @returns {void}
 */
export function handlePackOpenInput(pad, run, nav) {
    clampCursors(run);
    const pk = run.pack;
    if (!pk) return;
    const hasHand = !!(pk.handDealt && run.hand.length > 0);
    if (!hasHand) ui.packFocus = 0;

    if (pad.justPressed(Pads.R2)) {
        openDeckViewModal();
        return;
    }
    if (pad.justPressed(Pads.SELECT)) {
        ui.runInfoTab = 0;
        ui.prevScreen = UI_IN_RUN;
        ui.screen = UI_RUN_INFO;
        playSfx("button");
        return;
    }
    if (pad.justPressed(Pads.START)) {
        ui.optionsCursor = 0;
        ui.prevScreen = UI_IN_RUN;
        ui.screen = UI_PAUSE;
        playSfx("button");
        return;
    }

    if (hasHand && (nav.up(pad) || nav.down(pad))) {
        ui.packFocus = ui.packFocus === 0 ? 1 : 0;
        playSfx("card1");
    } else if (nav.left(pad)) {
        if (ui.packFocus === 0 && pk.items.length > 0) {
            ui.packCursor = (ui.packCursor - 1 + pk.items.length) % pk.items.length;
        } else if (ui.packFocus === 1 && run.hand.length > 0) {
            ui.handCursor = (ui.handCursor - 1 + run.hand.length) % run.hand.length;
        }
        playSfx("card1");
    } else if (nav.right(pad)) {
        if (ui.packFocus === 0 && pk.items.length > 0) {
            ui.packCursor = (ui.packCursor + 1) % pk.items.length;
        } else if (ui.packFocus === 1 && run.hand.length > 0) {
            ui.handCursor = (ui.handCursor + 1) % run.hand.length;
        }
        playSfx("card1");
    } else if (pad.justPressed(Pads.CROSS) || pad.justPressed(Pads.R1)) {
        if (ui.packFocus === 1 && run.hand[ui.handCursor]) {
            const c = run.hand[ui.handCursor];
            c.selected = !c.selected;
            playSfx("card1");
        } else {
            const res = run.pickPackItem(ui.packCursor, selectedHandIndices(run));
            if (res.ok) {
                playSfx("tarot1");
                clampCursors(run);
            } else {
                playSfx("cancel");
                showBanner(res.error || "Select target cards below!", COL_MULT);
                if (hasHand && canPickPackItem(run, ui.packCursor)) {
                    ui.packFocus = 1;
                }
            }
        }
    } else if (pad.justPressed(Pads.CIRCLE)) {
        if (ui.packFocus === 1 && selectedHandIndices(run).length > 0) {
            for (let i = 0; i < run.hand.length; i++) run.hand[i].selected = false;
            playSfx("card1");
        } else {
            const res = run.skipPack();
            if (res.ok) {
                playSfx("cancel");
                clampCursors(run);
            }
        }
    } else if (pad.justPressed(Pads.TRIANGLE)) {
        const res = run.skipPack();
        if (res.ok) {
            playSfx("cancel");
            clampCursors(run);
        }
    }
}
