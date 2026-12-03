// Main Menu Title and Player Profile Management screens.

import {
    computeProgressMetrics,
    toggleProfileUnlockAll,
    resetProfile,
    persistSaveData,
    getLastSaveStatus,
} from "../../engine/profile.js";
import {
    ui,
    TEX,
    COL_WHITE,
    COL_HUD_BG,
    COL_HUD_BOX,
    COL_HUD_WELL,
    COL_DARK_PANEL,
    COL_INNER_PANEL,
    COL_CHIPS,
    COL_MULT,
    COL_GOLD,
    COL_GREEN,
    COL_PURPLE,
    COL_ORANGE,
    COL_GRAY,
    COL_DIM,
    TEX_NORMAL,
    TEXT_ALIGN_LEFT,
    TEXT_ALIGN_CENTER,
    TEXT_ALIGN_RIGHT,
    playSfx,
    showBanner,
    drawText,
    drawBoxText,
    drawPanel,
    drawRoundedBox,
    drawSwirlBackground,
    drawBottomControlsBar,
    UI_TITLE,
    UI_NEW_RUN,
    UI_OPTIONS,
    UI_COLLECTION,
    UI_PROFILE,
} from "../renderer.js";

/** @typedef {import("../../engine/contracts.js").ProfileSlot} ProfileSlot */
/** @typedef {import("../../engine/contracts.js").BlindDef} BlindDef */
/** @typedef {import("../../engine/contracts.js").TagDef} TagDef */
/** @typedef {import("../../engine/contracts.js").VoucherDef} VoucherDef */
/** @typedef {import("../renderer.js").NavAdapter} NavAdapter */

/** @typedef {"speed" | "hc" | "stickers" | "music" | "sfx" | "resume" | "newrun" | "quit" | "back"} OptionRowId */
/** @typedef {"Joker" | "Tarot" | "Planet" | "Spectral" | "Voucher" | "Booster" | "Tag" | "Blind" | "Deck" | "Stake"} CollectionKind */

/**
 * @typedef {object} OptionRow
 * @property {OptionRowId} id
 * @property {string} label
 * @property {string} val
 * @property {AthenaColor} col
 */

/**
 * @typedef {object} CollectionItem
 * @property {string} id
 * @property {string} name
 * @property {number} [gx]
 * @property {number} [gy]
 * @property {number} [rarity]
 * @property {number} [cost]
 * @property {boolean} [isBoss]
 * @property {number} [mult]
 * @property {number} [dollars]
 * @property {number} [level]
 */

/**
 * @typedef {object} CollectionTabDef
 * @property {CollectionKind} kind
 * @property {string} label
 * @property {string} short
 * @property {readonly CollectionItem[]} arr
 * @property {number} cols
 * @property {number} rows
 * @property {number} cellW
 * @property {number} cellH
 */

/** @typedef {(challengeId: string | null) => void} StartNewRunCallback */

export const SEED_ALPHABET = "123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/**
 * Persist current UI settings into saveData and update save status indicator.
 * @returns {void}
 */
export function syncSettingsAndSave() {
    if (!ui.saveData) return;
    if (!ui.saveData.settings) {
        ui.saveData.settings = {
            gameSpeed: ui.gameSpeed,
            musicOn: !!ui.musicEnabled,
            sfxOn: !!ui.sfxEnabled,
            highContrast: !!ui.highContrast,
            showRunStickers: !!ui.showRunStickers,
        };
    } else {
        ui.saveData.settings.gameSpeed = ui.gameSpeed;
        ui.saveData.settings.musicOn = !!ui.musicEnabled;
        ui.saveData.settings.sfxOn = !!ui.sfxEnabled;
        ui.saveData.settings.highContrast = !!ui.highContrast;
        ui.saveData.settings.showRunStickers = !!ui.showRunStickers;
    }
    persistSaveData(ui.saveData);
    ui.saveStatus = getLastSaveStatus();
}

// =========================================================================
// 1. Main Menu (PLAY / OPTIONS / COLLECTION / PROFILE)
// =========================================================================

/**
 * Draw the main title screen.
 * @returns {void}
 */
export function drawTitleScreen() {
    drawSwirlBackground(0);

    const prof = ui.profile;
    const metrics = computeProgressMetrics(prof);
    const profName = prof ? prof.name : "P1";

    // Profile pill top-left
    drawRoundedBox(14, 12, 192, 42, COL_HUD_BG, COL_GOLD, true);
    const badge = prof && prof.allUnlocked ? " [ALL]" : " [" + ui.saveStatus + "]";
    drawBoxText(20, 14, 180, 18, "[Tri] " + profName + badge, 0.58, COL_GOLD, TEXT_ALIGN_LEFT, 2);
    drawBoxText(
        20,
        33,
        180,
        18,
        "C+ " + metrics.deckStickers + "/120  C++ " + metrics.jokerStickers + "/1200",
        0.5,
        COL_WHITE,
        TEXT_ALIGN_LEFT,
        2
    );

    const bob = Math.sin(ui.bgTime * 2.0) * 4;
    if (TEX.logo) {
        const logoImg = TEX.logo;
        logoImg.startx = 0;
        logoImg.starty = 0;
        logoImg.endx = 260;
        logoImg.endy = 168;
        logoImg.width = 210;
        logoImg.height = 134;
        logoImg.angle = 0.0;
        logoImg.color = TEX_NORMAL;
        logoImg.draw(215, Math.round(10 + bob));
    }

    drawText(320, 150, "PLAYSTATION 2 EDITION  |  PS2", 0.7, COL_GOLD, TEXT_ALIGN_CENTER);

    const buttons = [
        { label: "PLAY", fill: COL_CHIPS },
        { label: "OPTIONS", fill: COL_ORANGE },
        { label: "COLLECTION", fill: COL_GREEN },
        { label: "PROFILE: " + profName, fill: COL_PURPLE },
    ];

    for (let i = 0; i < buttons.length; i++) {
        const sel = ui.titleCursor === i;
        const bx = sel ? 196 : 210;
        const bw = sel ? 248 : 220;
        const by = 176 + i * 48;
        const bh = 38;
        drawPanel(bx, by, bw, bh, sel ? buttons[i].fill : COL_DARK_PANEL, sel ? COL_GOLD : COL_DIM);
        drawBoxText(
            bx,
            by,
            bw,
            bh,
            buttons[i].label,
            sel ? 0.94 : 0.82,
            sel ? COL_WHITE : COL_GRAY,
            TEXT_ALIGN_CENTER,
            10
        );
    }

    drawText(320, 384, "15 Decks  |  8 Stakes  |  150 Jokers  |  20 Challenges", 0.64, COL_GRAY, TEXT_ALIGN_CENTER);

    drawBottomControlsBar([
        { btn: "up", label: "Move" },
        { btn: "cross", label: "Select" },
        { btn: "triangle", label: "Profile" },
    ]);
}

/**
 * Handle controller input on the main title screen.
 * @param {AthenaPad} pad
 * @param {NavAdapter} nav
 * @returns {void}
 */
export function handleTitleInput(pad, nav) {
    if (nav.up(pad)) {
        ui.titleCursor = (ui.titleCursor + 3) % 4;
        playSfx("card1");
    } else if (nav.down(pad)) {
        ui.titleCursor = (ui.titleCursor + 1) % 4;
        playSfx("card1");
    } else if (pad.justPressed(Pads.TRIANGLE)) {
        ui.profileCur = ui.saveData ? ui.saveData.activeProfile : 0;
        ui.profileConfirmReset = false;
        ui.optionsCursor = 0;
        ui.screen = UI_PROFILE;
        playSfx("button");
    } else if (pad.justPressed(Pads.CROSS) || pad.justPressed(Pads.START)) {
        playSfx("button");
        if (ui.titleCursor === 0) {
            ui.newRunTab = 0;
            ui.setupRow = 0;
            ui.seedEditing = false;
            ui.screen = UI_NEW_RUN;
        } else if (ui.titleCursor === 1) {
            ui.prevScreen = UI_TITLE;
            ui.optionsCursor = 0;
            ui.screen = UI_OPTIONS;
        } else if (ui.titleCursor === 2) {
            ui.colTab = 0;
            ui.colCursor = 0;
            ui.colScroll = 0;
            ui.screen = UI_COLLECTION;
        } else {
            ui.profileCur = ui.saveData ? ui.saveData.activeProfile : 0;
            ui.profileConfirmReset = false;
            ui.optionsCursor = 0;
            ui.screen = UI_PROFILE;
        }
    }
}

// =========================================================================
// 1b. Profile Management Screen (P1/P2/P3, C+/C++, Unlock All, Reset)
// =========================================================================

/**
 * Draw the player profile selection and progression summary screen.
 * @returns {void}
 */
export function drawProfileScreen() {
    drawSwirlBackground(1);
    drawPanel(26, 14, 588, 392, COL_DARK_PANEL, COL_GOLD);
    drawText(320, 22, "PLAYER PROFILES", 1.0, COL_GOLD, TEXT_ALIGN_CENTER);

    const saveData = ui.saveData;
    /** @type {(ProfileSlot | null)[]} */
    const profiles = saveData ? saveData.profiles : [ui.profile];

    // 3 Profile Slot Tabs
    for (let i = 0; i < 3; i++) {
        const p = profiles[i] || profiles[0];
        const px = 44 + i * 188;
        const py = 54;
        const selected = ui.profileCur === i;
        const isActive = saveData && saveData.activeProfile === i;
        drawRoundedBox(
            px,
            py,
            176,
            52,
            selected ? COL_HUD_BOX : COL_INNER_PANEL,
            selected ? COL_GOLD : isActive ? COL_GREEN : COL_DIM,
            true
        );
        const title = (p ? p.name : "P" + (i + 1)) + (isActive ? " (ACTIVE)" : "");
        drawBoxText(px + 6, py + 4, 164, 22, title, 0.72, isActive ? COL_GREEN : COL_WHITE, TEXT_ALIGN_CENTER, 4);
        const m = computeProgressMetrics(p);
        const sub = p && p.allUnlocked ? "Unlock All" : "C+ " + m.deckStickers + "/120  Ch " + m.challengesDone + "/20";
        drawBoxText(px + 6, py + 27, 164, 20, sub, 0.54, COL_GOLD, TEXT_ALIGN_CENTER, 4);
    }

    const targetProf = profiles[ui.profileCur] || profiles[0];
    const m = computeProgressMetrics(targetProf);

    // Metrics Summary Card
    drawPanel(44, 116, 552, 134, COL_INNER_PANEL, COL_DIM);
    drawText(58, 122, "COMPLETION PROGRESS  [" + ui.saveStatus + "]", 0.68, COL_GOLD, TEXT_ALIGN_LEFT);

    const statRows = [
        {
            label: "Completionist+ (Decks x Stakes)",
            val: m.deckStickers + " / " + m.deckStickersMax,
            col: m.completionistPlus ? COL_GOLD : COL_CHIPS,
        },
        {
            label: "Completionist++ (Jokers x Stakes)",
            val: m.jokerStickers + " / " + m.jokerStickersMax,
            col: m.completionistPlusPlus ? COL_GOLD : COL_MULT,
        },
        { label: "Challenges Completed", val: m.challengesDone + " / " + m.challengesMax, col: COL_GREEN },
        {
            label: "Unlocked (Decks / Jokers / Vouch.)",
            val: m.decksUnlocked + "/15  |  " + m.jokersUnlocked + "/150  |  " + m.vouchersUnlocked + "/32",
            col: COL_WHITE,
        },
    ];
    for (let r = 0; r < statRows.length; r++) {
        const sy = 148 + r * 24;
        drawRoundedBox(56, sy, 528, 21, COL_HUD_WELL, COL_DIM, true);
        drawBoxText(64, sy, 320, 21, statRows[r].label, 0.56, COL_GRAY, TEXT_ALIGN_LEFT, 4);
        drawBoxText(384, sy, 192, 21, statRows[r].val, 0.58, statRows[r].col, TEXT_ALIGN_RIGHT, 4);
    }

    // Profile Actions
    const actions = [
        {
            label:
                saveData && saveData.activeProfile === ui.profileCur
                    ? "Use This Profile (Active)"
                    : "Load / Activate Profile",
            col: COL_CHIPS,
        },
        {
            label: "Unlock All: " + (targetProf && targetProf.allUnlocked ? "ON (Achievements Off)" : "OFF"),
            col: targetProf && targetProf.allUnlocked ? COL_ORANGE : COL_GREEN,
        },
        {
            label: ui.profileConfirmReset ? "CONFIRM RESET? Press [X] again" : "Reset Profile Progress",
            col: COL_MULT,
        },
    ];
    for (let a = 0; a < actions.length; a++) {
        const ay = 262 + a * 42;
        const active = ui.optionsCursor === a;
        drawRoundedBox(70, ay, 500, 34, active ? COL_HUD_BOX : COL_INNER_PANEL, active ? COL_GOLD : COL_DIM, true);
        drawBoxText(70, ay, 500, 34, actions[a].label, 0.72, actions[a].col, TEXT_ALIGN_CENTER, 8);
    }

    drawBottomControlsBar([
        { btn: "left", label: "Slot P1-P3" },
        { btn: "up", label: "Action" },
        { btn: "cross", label: "Confirm" },
        { btn: "circle", label: "Back" },
    ]);
}

/**
 * Handle controller input on the player profile screen.
 * @param {AthenaPad} pad
 * @param {NavAdapter} nav
 * @returns {void}
 */
export function handleProfileInput(pad, nav) {
    if (!ui.saveData) return;
    if (nav.left(pad) || pad.justPressed(Pads.L1)) {
        ui.profileCur = (ui.profileCur + 2) % 3;
        ui.profileConfirmReset = false;
        playSfx("card1");
    } else if (nav.right(pad) || pad.justPressed(Pads.R1)) {
        ui.profileCur = (ui.profileCur + 1) % 3;
        ui.profileConfirmReset = false;
        playSfx("card1");
    } else if (nav.up(pad)) {
        ui.optionsCursor = (ui.optionsCursor + 2) % 3;
        ui.profileConfirmReset = false;
        playSfx("card1");
    } else if (nav.down(pad)) {
        ui.optionsCursor = (ui.optionsCursor + 1) % 3;
        ui.profileConfirmReset = false;
        playSfx("card1");
    } else if (pad.justPressed(Pads.CROSS)) {
        const target = ui.saveData.profiles[ui.profileCur];
        if (ui.optionsCursor === 0) {
            ui.saveData.activeProfile = ui.profileCur;
            ui.profile = target;
            persistSaveData(ui.saveData);
            ui.saveStatus = getLastSaveStatus();
            playSfx("button");
            showBanner("Active profile: " + target.name, COL_GOLD, 90);
        } else if (ui.optionsCursor === 1) {
            const on = toggleProfileUnlockAll(target);
            if (ui.saveData.activeProfile === ui.profileCur) ui.profile = target;
            persistSaveData(ui.saveData);
            ui.saveStatus = getLastSaveStatus();
            playSfx("button");
            showBanner(on ? "Unlock All: ON" : "Unlock All: OFF", COL_ORANGE, 90);
        } else if (ui.optionsCursor === 2) {
            if (!ui.profileConfirmReset) {
                ui.profileConfirmReset = true;
                playSfx("highlight1");
            } else {
                resetProfile(ui.saveData, ui.profileCur);
                if (ui.saveData.activeProfile === ui.profileCur) {
                    ui.profile = ui.saveData.profiles[ui.profileCur];
                }
                ui.profileConfirmReset = false;
                ui.selectedDeckIdx = 0;
                ui.selectedStakeLevel = 1;
                persistSaveData(ui.saveData);
                ui.saveStatus = getLastSaveStatus();
                playSfx("cancel");
                showBanner("Profile reset!", COL_MULT, 90);
            }
        }
    } else if (pad.justPressed(Pads.CIRCLE)) {
        ui.profileConfirmReset = false;
        playSfx("cancel");
        ui.screen = UI_TITLE;
    }
}
