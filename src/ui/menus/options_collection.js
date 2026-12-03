// Main Menu, New Run Setup (Deck / Stake / Seed), Options / Pause Modal, and Collection Browser.

import { assertNever } from "../../engine/contracts.js";
import {
    DECK_DEFS,
    STAKE_DEFS,
    JOKER_DEFS,
    TAROT_DEFS,
    PLANET_DEFS,
    SPECTRAL_DEFS,
    VOUCHER_DEFS,
    BOOSTER_DEFS,
    TAG_DEFS,
    BLIND_DEFS,
} from "../../engine/items_data.js";
import {
    isKeyUnlocked,
    isKeyDiscovered,
    getDeckMaxStake,
    getJokerMaxStake,
    computeProgressMetrics,
} from "../../engine/profile.js";
import {
    ui,
    COL_WHITE,
    COL_BLACK,
    COL_HUD_BOX,
    COL_HUD_WELL,
    COL_DARK_PANEL,
    COL_INNER_PANEL,
    COL_MODAL_SCRIM,
    COL_CHIPS,
    COL_MULT,
    COL_GOLD,
    COL_PURPLE,
    COL_ORANGE,
    COL_GRAY,
    COL_DIM,
    RARITY_COLORS,
    STAKE_COLORS,
    TEXT_ALIGN_LEFT,
    TEXT_ALIGN_CENTER,
    TEXT_ALIGN_RIGHT,
    playSfx,
    playMusic,
    stopMusic,
    locName,
    locDesc,
    locUnlockText,
    locRarityName,
    drawRect,
    drawText,
    drawFittedText,
    drawBoxText,
    drawWrappedTextFit,
    drawPanel,
    drawRoundedBox,
    drawSwirlBackground,
    drawBottomControlsBar,
    drawDeckBackSprite,
    drawStakeChipSprite,
    drawStakeStickerSprite,
    drawJokerSprite,
    drawConsumableSprite,
    drawVoucherSprite,
    drawBoosterSprite,
    drawTagSprite,
    drawBlindSprite,
    UI_TITLE,
    UI_IN_RUN,
} from "../renderer.js";

/** @typedef {import("../../engine/contracts.js").ProfileSlot} ProfileSlot */
/** @typedef {import("../../engine/contracts.js").BlindDef} BlindDef */
/** @typedef {import("../../engine/contracts.js").TagDef} TagDef */
/** @typedef {import("../../engine/contracts.js").VoucherDef} VoucherDef */
/** @typedef {import("../renderer.js").NavAdapter} NavAdapter */

/** @typedef {import("./title_profile.js").OptionRowId} OptionRowId */
/** @typedef {import("./title_profile.js").OptionRow} OptionRow */
/** @typedef {import("./title_profile.js").CollectionKind} CollectionKind */
/** @typedef {import("./title_profile.js").CollectionItem} CollectionItem */
/** @typedef {import("./title_profile.js").CollectionTabDef} CollectionTabDef */
/** @typedef {import("./title_profile.js").StartNewRunCallback} StartNewRunCallback */
import { syncSettingsAndSave } from "./title_profile.js";

// =========================================================================
// 3. Options / Pause Modal
// =========================================================================

/**
 * Build option rows for either the title Options screen or in-run Pause modal.
 * @param {boolean} isPause
 * @returns {OptionRow[]}
 */
function getOptionRows(isPause) {
    /** @type {OptionRow[]} */
    const rows = [
        {
            id: "speed",
            label: "Game Speed",
            val: ui.gameSpeed + "x",
            col: COL_CHIPS,
        },
        {
            id: "hc",
            label: "High Contrast Cards",
            val: ui.highContrast ? "ON" : "OFF",
            col: COL_ORANGE,
        },
        {
            id: "stickers",
            label: "Display Stake Stickers",
            val: ui.showRunStickers ? "ON" : "OFF",
            col: COL_GOLD,
        },
        {
            id: "music",
            label: "Music",
            val: ui.musicEnabled ? "ON" : "OFF",
            col: COL_PURPLE,
        },
        {
            id: "sfx",
            label: "Sound Effects (SFX)",
            val: ui.sfxEnabled ? "ON" : "OFF",
            col: COL_ORANGE,
        },
    ];
    if (isPause) {
        rows.push({ id: "resume", label: "Resume Run", val: "", col: COL_WHITE });
        rows.push({ id: "newrun", label: "New Run", val: "", col: COL_CHIPS });
        rows.push({ id: "quit", label: "Main Menu", val: "", col: COL_MULT });
    } else {
        rows.push({ id: "back", label: "Back to Menu", val: "", col: COL_WHITE });
    }
    return rows;
}

/**
 * Draw the Options or Pause screen.
 * @param {boolean} isPause
 * @returns {void}
 */
export function drawOptionsScreen(isPause) {
    if (isPause) {
        drawRect(0, 0, 640, 448, COL_MODAL_SCRIM);
    } else {
        drawSwirlBackground(0);
    }

    const rows = getOptionRows(isPause);
    const rowH = 31;
    const panelH = 60 + rows.length * rowH;
    const py = Math.round((414 - panelH) / 2);
    drawPanel(96, py, 448, panelH, COL_DARK_PANEL, COL_GOLD);
    drawText(320, py + 10, isPause ? "PAUSE" : "OPTIONS", 0.98, COL_GOLD, TEXT_ALIGN_CENTER);

    for (let i = 0; i < rows.length; i++) {
        const ry = py + 44 + i * rowH;
        const active = ui.optionsCursor === i;
        drawRoundedBox(114, ry, 412, 27, active ? COL_HUD_BOX : COL_INNER_PANEL, active ? COL_GOLD : COL_DIM, true);
        if (rows[i].val) {
            drawBoxText(118, ry, 250, 27, rows[i].label, 0.64, active ? COL_WHITE : COL_GRAY, TEXT_ALIGN_LEFT, 8);
            drawBoxText(368, ry, 152, 27, "< " + rows[i].val + " >", 0.64, rows[i].col, TEXT_ALIGN_RIGHT, 8);
        } else {
            drawBoxText(114, ry, 412, 27, rows[i].label, 0.72, rows[i].col, TEXT_ALIGN_CENTER, 8);
        }
    }

    drawBottomControlsBar([
        { btn: "up", label: "Navigate" },
        { btn: "cross", label: "Change / Select" },
        { btn: "circle", label: "Back" },
    ]);
}

/**
 * Activate or cycle an option row by id.
 * @param {OptionRowId} rowId
 * @param {boolean} _isPause
 * @param {StartNewRunCallback} startNewRunCb
 * @returns {void}
 */
function toggleOptionRow(rowId, _isPause, startNewRunCb) {
    switch (rowId) {
        case "speed":
            ui.gameSpeed = ui.gameSpeed === 1 ? 2 : ui.gameSpeed === 2 ? 4 : 1;
            syncSettingsAndSave();
            playSfx("button");
            break;
        case "hc":
            ui.highContrast = !ui.highContrast;
            syncSettingsAndSave();
            playSfx("button");
            break;
        case "stickers":
            ui.showRunStickers = !ui.showRunStickers;
            syncSettingsAndSave();
            playSfx("button");
            break;
        case "music":
            ui.musicEnabled = !ui.musicEnabled;
            if (!ui.musicEnabled) {
                stopMusic();
            } else {
                const isBoss = !!(
                    ui.run &&
                    ui.run.activeBlind &&
                    ui.run.activeBlind.proto &&
                    ui.run.activeBlind.proto.isBoss
                );
                playMusic(isBoss ? "music4.wav" : "music1.wav");
            }
            syncSettingsAndSave();
            playSfx("button");
            break;
        case "sfx":
            ui.sfxEnabled = !ui.sfxEnabled;
            syncSettingsAndSave();
            if (ui.sfxEnabled) playSfx("button");
            break;
        case "resume":
            playSfx("button");
            ui.screen = UI_IN_RUN;
            break;
        case "newrun":
            playSfx("button");
            if (startNewRunCb) startNewRunCb(ui.run ? ui.run.challengeId : null);
            break;
        case "quit":
            playSfx("cancel");
            ui.run = null;
            ui.scoringAnim = null;
            ui.discardAnim = null;
            ui.screen = UI_TITLE;
            playMusic("music1.wav");
            break;
        case "back":
            playSfx("button");
            ui.screen = UI_TITLE;
            break;
        default:
            assertNever(rowId);
    }
}

/**
 * Handle controller input on the Options or Pause screen.
 * @param {AthenaPad} pad
 * @param {NavAdapter} nav
 * @param {boolean} isPause
 * @param {StartNewRunCallback} startNewRunCb
 * @returns {void}
 */
export function handleOptionsInput(pad, nav, isPause, startNewRunCb) {
    const rows = getOptionRows(isPause);
    if (ui.optionsCursor >= rows.length) ui.optionsCursor = 0;

    if (nav.up(pad)) {
        ui.optionsCursor = (ui.optionsCursor - 1 + rows.length) % rows.length;
        playSfx("card1");
    } else if (nav.down(pad)) {
        ui.optionsCursor = (ui.optionsCursor + 1) % rows.length;
        playSfx("card1");
    } else if (nav.left(pad) || nav.right(pad)) {
        const cur = rows[ui.optionsCursor];
        if (cur && cur.val) toggleOptionRow(cur.id, isPause, startNewRunCb);
    } else if (pad.justPressed(Pads.CROSS)) {
        toggleOptionRow(rows[ui.optionsCursor].id, isPause, startNewRunCb);
    } else if (pad.justPressed(Pads.CIRCLE) || (isPause && pad.justPressed(Pads.START))) {
        playSfx("button");
        ui.screen = isPause ? UI_IN_RUN : UI_TITLE;
    }
}

// =========================================================================
// 4. Collection Browser (10 Tabs via L1 / R1, Unlock/Discovery & Stake Stickers)
// =========================================================================

/** @type {readonly CollectionTabDef[]} */
const COLLECTION_TABS = [
    { kind: "Joker", label: "Jokers", short: "Jkr", arr: JOKER_DEFS, cols: 6, rows: 3, cellW: 46, cellH: 62 },
    { kind: "Tarot", label: "Tarots", short: "Tar", arr: TAROT_DEFS, cols: 6, rows: 3, cellW: 46, cellH: 62 },
    { kind: "Planet", label: "Planets", short: "Pln", arr: PLANET_DEFS, cols: 6, rows: 2, cellW: 46, cellH: 62 },
    { kind: "Spectral", label: "Spectrals", short: "Spc", arr: SPECTRAL_DEFS, cols: 6, rows: 3, cellW: 46, cellH: 62 },
    { kind: "Voucher", label: "Vouchers", short: "Vch", arr: VOUCHER_DEFS, cols: 6, rows: 3, cellW: 46, cellH: 62 },
    { kind: "Booster", label: "Boosters", short: "Pck", arr: BOOSTER_DEFS, cols: 6, rows: 3, cellW: 46, cellH: 62 },
    { kind: "Tag", label: "Tags", short: "Tag", arr: TAG_DEFS, cols: 6, rows: 4, cellW: 46, cellH: 46 },
    { kind: "Blind", label: "Blinds", short: "Bln", arr: BLIND_DEFS, cols: 6, rows: 3, cellW: 46, cellH: 52 },
    { kind: "Deck", label: "Decks", short: "Dck", arr: DECK_DEFS, cols: 5, rows: 3, cellW: 54, cellH: 72 },
    { kind: "Stake", label: "Stakes", short: "Stk", arr: STAKE_DEFS, cols: 4, rows: 2, cellW: 60, cellH: 60 },
];

/**
 * Determine unlocked and discovered state for a collection entry.
 * @param {CollectionKind} kind
 * @param {CollectionItem} item
 * @param {ProfileSlot | null} prof
 * @returns {{ unlocked: boolean; discovered: boolean }}
 */
function getItemCollectionState(kind, item, prof) {
    const unlocked = kind === "Joker" || kind === "Voucher" || kind === "Deck" ? isKeyUnlocked(prof, item.id) : true;
    let discovered = true;
    if (!unlocked) {
        discovered = false;
    } else if (
        kind === "Joker" ||
        kind === "Tarot" ||
        kind === "Planet" ||
        kind === "Spectral" ||
        kind === "Voucher" ||
        kind === "Blind"
    ) {
        discovered = isKeyDiscovered(prof, item.id);
    }
    return { unlocked, discovered };
}

/**
 * Draw a collection item's sprite inside either the grid cell or detail inspector.
 * @param {CollectionKind} kind
 * @param {CollectionItem} item
 * @param {ProfileSlot | null} prof
 * @param {number} ix
 * @param {number} iy
 * @param {boolean} isDetail
 * @returns {void}
 */
function drawCollectionItemSprite(kind, item, prof, ix, iy, isDetail) {
    switch (kind) {
        case "Joker":
            drawJokerSprite(
                item,
                isDetail ? ix - 28 : ix + 5,
                isDetail ? iy : iy + 4,
                isDetail ? 56 : 36,
                isDetail ? 82 : 54,
                { stakeSticker: getJokerMaxStake(prof, item.id) }
            );
            break;
        case "Tarot":
        case "Planet":
        case "Spectral":
            drawConsumableSprite(
                item,
                isDetail ? ix - 28 : ix + 5,
                isDetail ? iy : iy + 4,
                isDetail ? 56 : 36,
                isDetail ? 78 : 52
            );
            break;
        case "Voucher":
            drawVoucherSprite(
                /** @type {VoucherDef} */ (/** @type {unknown} */ (item)),
                isDetail ? ix - 28 : ix + 4,
                isDetail ? iy : iy + 4,
                isDetail ? 56 : 38,
                isDetail ? 78 : 52
            );
            break;
        case "Booster":
            drawBoosterSprite(
                item,
                isDetail ? ix - 28 : ix + 4,
                isDetail ? iy : iy + 4,
                isDetail ? 56 : 38,
                isDetail ? 78 : 52
            );
            break;
        case "Tag":
            drawTagSprite(
                /** @type {TagDef} */ (/** @type {unknown} */ (item)),
                isDetail ? ix - 24 : ix + 6,
                isDetail ? 96 : iy + 6,
                isDetail ? 48 : 34
            );
            break;
        case "Blind":
            drawBlindSprite(
                /** @type {BlindDef} */ (/** @type {unknown} */ (item)),
                isDetail ? ix - 26 : ix + 3,
                isDetail ? 94 : iy + 6,
                isDetail ? 52 : 40
            );
            break;
        case "Deck": {
            const dx = isDetail ? ix - 28 : ix + 2;
            const dy = isDetail ? 84 : iy + 2;
            const dw = isDetail ? 56 : 50;
            const dh = isDetail ? 76 : 68;
            drawDeckBackSprite(item.id, dx, dy, dw, dh);
            const dStake = getDeckMaxStake(prof, item.id);
            if (dStake > 0) drawStakeStickerSprite(dStake, dx, dy, dw, dh);
            break;
        }
        case "Stake":
            drawStakeChipSprite(
                item.level || 1,
                isDetail ? ix - 24 : ix + 10,
                isDetail ? 96 : iy + 10,
                isDetail ? 48 : 40
            );
            break;
        default:
            assertNever(kind);
    }
}

/**
 * Draw the Collection browser screen.
 * @returns {void}
 */
export function drawCollectionScreen() {
    drawSwirlBackground(1);
    const tab = COLLECTION_TABS[ui.colTab] || COLLECTION_TABS[0];
    const list = tab.arr;
    const prof = ui.profile;
    const metrics = computeProgressMetrics(prof);

    // Header + Tab Bar
    drawPanel(18, 10, 604, 52, COL_DARK_PANEL, COL_GOLD);
    drawText(28, 13, "COLLECTION", 0.8, COL_GOLD, TEXT_ALIGN_LEFT);
    drawText(
        158,
        15,
        "C+ " + metrics.deckStickers + "/120  C++ " + metrics.jokerStickers + "/1200",
        0.56,
        COL_CHIPS,
        TEXT_ALIGN_LEFT
    );
    drawFittedText(
        610,
        14,
        "[L1] < " + tab.label + " (" + list.length + ") > [R1]",
        0.66,
        COL_WHITE,
        TEXT_ALIGN_RIGHT,
        252,
        0.48
    );

    // Tab pills
    let tx = 30;
    for (let t = 0; t < COLLECTION_TABS.length; t++) {
        const active = t === ui.colTab;
        const lbl = COLLECTION_TABS[t].short;
        drawRoundedBox(tx, 37, 56, 20, active ? COL_GOLD : COL_INNER_PANEL, active ? COL_WHITE : COL_DIM, true);
        drawBoxText(tx, 37, 56, 20, lbl, 0.56, active ? COL_BLACK : COL_GRAY, TEXT_ALIGN_CENTER, 2);
        tx += 58;
    }

    // Left Grid Panel
    drawPanel(18, 68, 344, 336, COL_DARK_PANEL, COL_DIM);
    const perPage = tab.cols * tab.rows;
    const curRow = Math.floor(ui.colCursor / tab.cols);
    const maxRow = Math.floor(Math.max(0, list.length - 1) / tab.cols);
    if (curRow < ui.colScroll) ui.colScroll = curRow;
    if (curRow >= ui.colScroll + tab.rows) ui.colScroll = curRow - tab.rows + 1;

    const startIdx = ui.colScroll * tab.cols;
    const gridW = tab.cols * (tab.cellW + 4);
    const gridStartX = Math.round(18 + (344 - gridW) / 2);
    const gridStartY = 82;

    for (let i = 0; i < perPage; i++) {
        const idx = startIdx + i;
        if (idx >= list.length) break;
        const item = list[idx];
        const c = i % tab.cols;
        const r = Math.floor(i / tab.cols);
        const ix = gridStartX + c * (tab.cellW + 4);
        const iy = gridStartY + r * (tab.cellH + 8);
        const selected = idx === ui.colCursor;
        const st = getItemCollectionState(tab.kind, item, prof);

        if (selected) {
            drawRoundedBox(ix - 3, iy - 3, tab.cellW + 6, tab.cellH + 6, COL_HUD_BOX, COL_GOLD, true);
        }

        if (!st.unlocked) {
            drawRoundedBox(ix + 4, iy + 4, tab.cellW - 8, tab.cellH - 8, COL_HUD_WELL, COL_MULT, true);
            drawBoxText(ix + 4, iy + 4, tab.cellW - 8, tab.cellH - 8, "LCK", 0.52, COL_MULT, TEXT_ALIGN_CENTER, 2);
        } else if (!st.discovered) {
            drawRoundedBox(ix + 4, iy + 4, tab.cellW - 8, tab.cellH - 8, COL_HUD_BOX, COL_DIM, true);
            drawBoxText(ix + 4, iy + 4, tab.cellW - 8, tab.cellH - 8, "?", 0.84, COL_GRAY, TEXT_ALIGN_CENTER, 2);
        } else {
            drawCollectionItemSprite(tab.kind, item, prof, ix, iy, false);
        }
    }

    if (maxRow >= tab.rows) {
        drawText(190, 384, ui.colCursor + 1 + " / " + list.length, 0.68, COL_GRAY, TEXT_ALIGN_CENTER);
    }

    // Right Detail Inspector
    drawPanel(370, 68, 252, 336, COL_DARK_PANEL, COL_GOLD);
    const sel = list[ui.colCursor];
    if (sel) {
        const cx = 496;
        const st = getItemCollectionState(tab.kind, sel, prof);
        if (!st.unlocked) {
            drawRoundedBox(cx - 28, 86, 56, 78, COL_HUD_WELL, COL_MULT, true);
            drawBoxText(cx - 28, 86, 56, 78, "LOCK", 0.72, COL_MULT, TEXT_ALIGN_CENTER, 4);
            drawFittedText(cx, 175, "LOCKED", 0.86, COL_MULT, TEXT_ALIGN_CENTER, 232, 0.54);
            drawRoundedBox(382, 228, 228, 162, COL_INNER_PANEL, COL_MULT, true);
            const uLines = locUnlockText(sel.id);
            drawWrappedTextFit(496, 238, 208, 142, uLines.join(" "), 0.68, 0.46, COL_GOLD, TEXT_ALIGN_CENTER);
        } else if (!st.discovered) {
            drawRoundedBox(cx - 28, 86, 56, 78, COL_HUD_BOX, COL_DIM, true);
            drawBoxText(cx - 28, 86, 56, 78, "?", 1.15, COL_GRAY, TEXT_ALIGN_CENTER, 4);
            drawFittedText(cx, 175, "???", 0.86, COL_GRAY, TEXT_ALIGN_CENTER, 232, 0.54);
            drawRoundedBox(382, 228, 228, 162, COL_INNER_PANEL, COL_DIM, true);
            drawWrappedTextFit(
                496,
                238,
                208,
                142,
                "Unlocked! Find during an unseeded run to discover.",
                0.66,
                0.46,
                COL_GRAY,
                TEXT_ALIGN_CENTER
            );
        } else {
            drawCollectionItemSprite(tab.kind, sel, prof, cx, 86, true);
            drawFittedText(cx, 175, locName(sel.id, sel.name), 0.86, COL_GOLD, TEXT_ALIGN_CENTER, 232, 0.54);

            let badge = "";
            let bCol = COL_GRAY;
            if (tab.kind === "Joker") {
                const jSt = getJokerMaxStake(prof, sel.id);
                const rarity = sel.rarity || 1;
                badge = locRarityName(rarity) + "  |  $" + (sel.cost || 0) + (jSt > 0 ? "  |  " + jSt + "/8" : "");
                bCol = RARITY_COLORS[rarity - 1] || COL_CHIPS;
            } else if (tab.kind === "Deck") {
                const dSt = getDeckMaxStake(prof, sel.id);
                badge = "Best Stake: " + dSt + " / 8";
                bCol = dSt > 0 ? STAKE_COLORS[dSt - 1] || COL_GOLD : COL_GRAY;
            } else if (sel.cost) {
                badge = "Cost: $" + sel.cost;
                bCol = COL_GOLD;
            } else if (tab.kind === "Blind") {
                badge = (sel.isBoss ? "Boss  |  " : "") + (sel.mult || 1) + "x  |  $" + (sel.dollars || 0);
                bCol = COL_MULT;
            } else if (tab.kind === "Stake") {
                const lvl = sel.level || 1;
                badge = "Level " + lvl;
                bCol = STAKE_COLORS[lvl - 1] || COL_WHITE;
            }
            if (badge) {
                drawFittedText(cx, 202, badge, 0.68, bCol, TEXT_ALIGN_CENTER, 232, 0.48);
            }

            drawRoundedBox(382, 228, 228, 162, COL_INNER_PANEL, COL_DIM, true);
            const descLines = locDesc(sel.id, null, [sel.name]);
            drawWrappedTextFit(496, 236, 208, 146, descLines.join(" "), 0.68, 0.46, COL_WHITE, TEXT_ALIGN_CENTER);
        }
    }

    drawBottomControlsBar([
        { btn: "l1", label: "Tab" },
        { btn: "left", label: "Move" },
        { btn: "circle", label: "Back" },
    ]);
}

/**
 * Handle controller input on the Collection browser screen.
 * @param {AthenaPad} pad
 * @param {NavAdapter} nav
 * @returns {void}
 */
export function handleCollectionInput(pad, nav) {
    const tab = COLLECTION_TABS[ui.colTab] || COLLECTION_TABS[0];
    const len = tab.arr.length;

    if (pad.justPressed(Pads.L1)) {
        ui.colTab = (ui.colTab - 1 + COLLECTION_TABS.length) % COLLECTION_TABS.length;
        ui.colCursor = 0;
        ui.colScroll = 0;
        playSfx("card1");
    } else if (pad.justPressed(Pads.R1)) {
        ui.colTab = (ui.colTab + 1) % COLLECTION_TABS.length;
        ui.colCursor = 0;
        ui.colScroll = 0;
        playSfx("card1");
    } else if (nav.left(pad)) {
        ui.colCursor = (ui.colCursor - 1 + len) % len;
        playSfx("card1");
    } else if (nav.right(pad)) {
        ui.colCursor = (ui.colCursor + 1) % len;
        playSfx("card1");
    } else if (nav.up(pad)) {
        ui.colCursor = ui.colCursor - tab.cols;
        if (ui.colCursor < 0) ui.colCursor = Math.max(0, len - 1);
        playSfx("card1");
    } else if (nav.down(pad)) {
        ui.colCursor = ui.colCursor + tab.cols;
        if (ui.colCursor >= len) ui.colCursor = 0;
        playSfx("card1");
    } else if (pad.justPressed(Pads.CIRCLE) || pad.justPressed(Pads.CROSS)) {
        playSfx("cancel");
        ui.screen = UI_TITLE;
    }
}
