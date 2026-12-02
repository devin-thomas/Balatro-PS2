// Main Menu, New Run Setup (Deck / Stake / Seed), Options / Pause Modal, and Collection Browser.

import { assertNever } from "../engine/contracts.js";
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
    JOKER_BY_ID,
} from "../engine/items_data.js";
import { CHALLENGE_DEFS } from "../engine/challenges.js";
import {
    isKeyUnlocked,
    isKeyDiscovered,
    getDeckMaxStake,
    getJokerMaxStake,
    isStakeUnlockedForDeck,
    areChallengesUnlocked,
    isChallengeCompleted,
    computeProgressMetrics,
    toggleProfileUnlockAll,
    resetProfile,
    persistSaveData,
    getLastSaveStatus,
} from "../engine/profile.js";
import {
    ui,
    TEX,
    COL_WHITE,
    COL_BLACK,
    COL_HUD_BG,
    COL_HUD_BOX,
    COL_HUD_WELL,
    COL_DARK_PANEL,
    COL_INNER_PANEL,
    COL_MODAL_SCRIM,
    COL_CHIPS,
    COL_MULT,
    COL_GOLD,
    COL_GREEN,
    COL_PURPLE,
    COL_ORANGE,
    COL_GRAY,
    COL_DIM,
    TEX_NORMAL,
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
    locChallengeRuleText,
    locRarityName,
    showBanner,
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
    UI_NEW_RUN,
    UI_OPTIONS,
    UI_COLLECTION,
    UI_IN_RUN,
    UI_PROFILE,
} from "./renderer.js";

/** @typedef {import("../engine/contracts.js").ProfileSlot} ProfileSlot */
/** @typedef {import("../engine/contracts.js").BlindDef} BlindDef */
/** @typedef {import("../engine/contracts.js").TagDef} TagDef */
/** @typedef {import("../engine/contracts.js").VoucherDef} VoucherDef */
/** @typedef {import("./renderer.js").NavAdapter} NavAdapter */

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

const SEED_ALPHABET = "123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/**
 * Persist current UI settings into saveData and update save status indicator.
 * @returns {void}
 */
function syncSettingsAndSave() {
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

// =========================================================================
// 2. New Run Setup (Standard: 15 Decks / 8 Stakes / Seeded + 20 Challenges)
// =========================================================================

/**
 * Draw the New Run setup screen (Standard or Challenges tab).
 * @returns {void}
 */
export function drawNewRunScreen() {
    drawSwirlBackground(0);
    drawPanel(24, 10, 592, 398, COL_DARK_PANEL, COL_GOLD);
    drawText(42, 16, "NEW RUN", 0.88, COL_GOLD, TEXT_ALIGN_LEFT);

    // Standard / Challenges Tabs
    const tabs = ["STANDARD", "CHALLENGES (20)"];
    for (let t = 0; t < 2; t++) {
        const tx = t === 0 ? 318 : 458;
        const tw = t === 0 ? 132 : 144;
        const active = ui.newRunTab === t;
        drawRoundedBox(tx, 15, tw, 24, active ? COL_GOLD : COL_INNER_PANEL, active ? COL_WHITE : COL_DIM, true);
        drawBoxText(tx, 15, tw, 24, tabs[t], 0.58, active ? COL_BLACK : COL_GRAY, TEXT_ALIGN_CENTER, 4);
    }

    if (ui.newRunTab === 1) {
        drawNewRunChallengesTab();
        return;
    }

    const prof = ui.profile;
    const deckDef = DECK_DEFS[ui.selectedDeckIdx] || DECK_DEFS[0];
    const stakeDef = STAKE_DEFS[ui.selectedStakeLevel - 1] || STAKE_DEFS[0];
    const deckUnlocked = isKeyUnlocked(prof, deckDef.id);
    const deckMaxStake = getDeckMaxStake(prof, deckDef.id);
    const stakeUnlocked = isStakeUnlockedForDeck(prof, deckDef.id, ui.selectedStakeLevel);

    // Row 0: Deck selection panel
    const row0Active = ui.setupRow === 0;
    drawPanel(40, 48, 560, 120, COL_INNER_PANEL, row0Active ? COL_GOLD : COL_DIM);
    drawText(
        54,
        53,
        "DECK (" + (ui.selectedDeckIdx + 1) + "/" + DECK_DEFS.length + ")",
        0.68,
        row0Active ? COL_GOLD : COL_GRAY,
        TEXT_ALIGN_LEFT
    );
    if (row0Active) {
        drawText(586, 53, "< [Left / Right] >", 0.6, COL_GOLD, TEXT_ALIGN_RIGHT);
    }
    if (deckUnlocked) {
        drawDeckBackSprite(deckDef.id, 56, 78, 54, 74);
        if (deckMaxStake > 0) drawStakeStickerSprite(deckMaxStake, 56, 78, 54, 74);
    } else {
        drawRect(56, 78, 54, 74, COL_HUD_WELL);
        drawRoundedBox(56, 78, 54, 74, COL_HUD_WELL, COL_MULT, true);
        drawBoxText(56, 78, 54, 74, "LOCK", 0.64, COL_MULT, TEXT_ALIGN_CENTER, 4);
    }
    drawFittedText(
        124,
        74,
        deckUnlocked ? locName(deckDef.id, deckDef.name) : locName(deckDef.id, deckDef.name) + "  [LOCKED]",
        0.88,
        deckUnlocked ? COL_WHITE : COL_MULT,
        TEXT_ALIGN_LEFT,
        458,
        0.6
    );
    const dDesc = deckUnlocked ? locDesc(deckDef.id, null, [deckDef.name]) : locUnlockText(deckDef.id);
    drawWrappedTextFit(
        124,
        106,
        458,
        54,
        dDesc.join(" "),
        0.66,
        0.46,
        deckUnlocked ? COL_GRAY : COL_GOLD,
        TEXT_ALIGN_LEFT
    );

    // Row 1: Stake selection panel
    const row1Active = ui.setupRow === 1;
    drawPanel(40, 176, 560, 98, COL_INNER_PANEL, row1Active ? COL_GOLD : COL_DIM);
    drawText(
        54,
        181,
        "STAKE (" + ui.selectedStakeLevel + "/" + STAKE_DEFS.length + ")",
        0.68,
        row1Active ? COL_GOLD : COL_GRAY,
        TEXT_ALIGN_LEFT
    );
    for (let s = 0; s < STAKE_DEFS.length; s++) {
        const cx = 336 + s * 30;
        const cy = 180;
        const stUnl = isStakeUnlockedForDeck(prof, deckDef.id, s + 1);
        if (s + 1 === ui.selectedStakeLevel) {
            drawRoundedBox(cx - 2, cy - 2, 26, 26, COL_HUD_WELL, stUnl ? COL_GOLD : COL_MULT, true);
        }
        drawStakeChipSprite(s + 1, cx, cy, 22);
        if (!stUnl) {
            drawRoundedBox(cx + 4, cy + 4, 14, 14, COL_MODAL_SCRIM, COL_MULT, true);
            drawBoxText(cx + 4, cy + 4, 14, 14, "x", 0.44, COL_MULT, TEXT_ALIGN_CENTER, 1);
        }
    }
    drawStakeChipSprite(ui.selectedStakeLevel, 60, 214, 42);
    const sCol = stakeUnlocked ? STAKE_COLORS[ui.selectedStakeLevel - 1] || COL_WHITE : COL_MULT;
    drawFittedText(
        118,
        202,
        locName(stakeDef.id, stakeDef.name) + (stakeUnlocked ? "" : "  [LOCKED]"),
        0.84,
        sCol,
        TEXT_ALIGN_LEFT,
        458,
        0.58
    );
    const sDesc = stakeUnlocked
        ? locDesc(stakeDef.id, null, [stakeDef.name])
        : !deckUnlocked
          ? ["Unlock this deck first"]
          : ["Win with this deck on the previous Stake to unlock"];
    drawWrappedTextFit(
        118,
        232,
        464,
        38,
        sDesc.join(" "),
        0.64,
        0.46,
        stakeUnlocked ? COL_GRAY : COL_GOLD,
        TEXT_ALIGN_LEFT
    );

    // Row 2: Seeded Run panel
    const row2Active = ui.setupRow === 2;
    drawPanel(40, 282, 560, 56, COL_INNER_PANEL, row2Active ? COL_GOLD : COL_DIM);
    drawText(54, 287, "SEEDED RUN", 0.7, row2Active ? COL_GOLD : COL_GRAY, TEXT_ALIGN_LEFT);
    drawFittedText(
        54,
        310,
        ui.seededMode
            ? ui.seedEditing
                ? "Editing: Up/Down changes char"
                : "Enabled - press [X] to edit"
            : "Random (Off) - press [Square] to Enable",
        0.62,
        ui.seededMode ? COL_CHIPS : COL_DIM,
        TEXT_ALIGN_LEFT,
        294,
        0.46
    );

    for (let i = 0; i < 8; i++) {
        const sx = 354 + i * 28;
        const sy = 292;
        const editingThis = ui.seededMode && ui.seedEditing && ui.seedCharPos === i;
        drawRoundedBox(
            sx,
            sy,
            24,
            34,
            editingThis ? COL_HUD_BOX : COL_HUD_WELL,
            editingThis ? COL_GOLD : ui.seededMode ? COL_CHIPS : COL_DIM,
            true
        );
        drawBoxText(
            sx,
            sy,
            24,
            34,
            ui.seededMode ? ui.seedChars[i] : "-",
            0.84,
            ui.seededMode ? COL_WHITE : COL_DIM,
            TEXT_ALIGN_CENTER,
            2
        );
    }

    // Row 3: Play button
    const row3Active = ui.setupRow === 3;
    const canStart = deckUnlocked && stakeUnlocked;
    drawPanel(
        180,
        348,
        280,
        44,
        canStart ? (row3Active ? COL_GREEN : COL_HUD_BOX) : COL_HUD_WELL,
        canStart ? (row3Active ? COL_GOLD : COL_WHITE) : COL_MULT
    );
    drawBoxText(
        180,
        348,
        280,
        44,
        canStart ? "PLAY" : "LOCKED",
        0.94,
        canStart ? COL_WHITE : COL_MULT,
        TEXT_ALIGN_CENTER,
        10
    );

    drawBottomControlsBar(
        ui.seedEditing
            ? [
                  { btn: "left", label: "Cursor" },
                  { btn: "up", label: "Char" },
                  { btn: "cross", label: "Done" },
                  { btn: "circle", label: "Back" },
              ]
            : [
                  { btn: "l1", label: "Tab" },
                  { btn: "up", label: "Row" },
                  { btn: "left", label: "Cycle" },
                  { btn: "square", label: "Seed" },
                  { btn: "cross", label: canStart ? (ui.setupRow === 3 ? "Play!" : "Select") : "Locked" },
                  { btn: "circle", label: "Back" },
              ]
    );
}

/**
 * Draw the Challenges selection tab inside the New Run screen.
 * @returns {void}
 */
function drawNewRunChallengesTab() {
    const prof = ui.profile;
    const metrics = computeProgressMetrics(prof);
    const unlocked = areChallengesUnlocked(prof);

    if (!unlocked) {
        drawPanel(60, 74, 520, 290, COL_INNER_PANEL, COL_MULT);
        drawBoxText(80, 102, 480, 36, "CHALLENGES LOCKED", 1.0, COL_MULT, TEXT_ALIGN_CENTER, 4);
        drawWrappedTextFit(
            320,
            158,
            460,
            90,
            "Win a run with at least 5 different decks to unlock all 20 Challenges (or toggle 'Unlock All' in the Profile menu).",
            0.76,
            0.52,
            COL_WHITE,
            TEXT_ALIGN_CENTER
        );
        drawRoundedBox(170, 270, 300, 36, COL_HUD_WELL, COL_GOLD, true);
        drawBoxText(
            170,
            270,
            300,
            36,
            "Progress: " + metrics.distinctDeckWins + " / 5 decks",
            0.72,
            COL_GOLD,
            TEXT_ALIGN_CENTER,
            6
        );
        drawBottomControlsBar([
            { btn: "l1", label: "Standard Tab" },
            { btn: "circle", label: "Back" },
        ]);
        return;
    }

    // Left scrollable 20-challenge list
    drawPanel(36, 48, 220, 348, COL_INNER_PANEL, COL_DIM);
    const perPage = 10;
    const scroll = Math.max(0, Math.min(CHALLENGE_DEFS.length - perPage, Math.max(0, ui.challengeIdx - 4)));
    for (let i = 0; i < perPage; i++) {
        const idx = scroll + i;
        if (idx >= CHALLENGE_DEFS.length) break;
        const ch = CHALLENGE_DEFS[idx];
        const ry = 54 + i * 33;
        const sel = idx === ui.challengeIdx;
        const won = isChallengeCompleted(prof, ch.id);
        drawRoundedBox(
            42,
            ry,
            208,
            30,
            sel ? COL_HUD_BOX : COL_HUD_WELL,
            sel ? COL_GOLD : won ? COL_GREEN : COL_DIM,
            true
        );
        const prefix = idx + 1 + ". ";
        const cTitle = prefix + locName(ch.id, ch.name);
        drawBoxText(46, ry, 174, 30, cTitle, 0.56, sel ? COL_WHITE : won ? COL_GREEN : COL_GRAY, TEXT_ALIGN_LEFT, 4);
        if (won) drawBoxText(218, ry, 28, 30, "OK", 0.5, COL_GOLD, TEXT_ALIGN_CENTER, 2);
    }

    // Right selected challenge detail + Play button
    const ch = CHALLENGE_DEFS[ui.challengeIdx] || CHALLENGE_DEFS[0];
    const chWon = isChallengeCompleted(prof, ch.id);
    drawPanel(264, 48, 340, 348, COL_INNER_PANEL, COL_GOLD);
    drawFittedText(276, 56, "#" + ch.order + "  " + locName(ch.id, ch.name), 0.9, COL_GOLD, TEXT_ALIGN_LEFT, 260, 0.58);
    if (chWon) {
        drawRoundedBox(534, 54, 62, 22, COL_HUD_WELL, COL_GREEN, true);
        drawBoxText(534, 54, 62, 22, "WON", 0.54, COL_GREEN, TEXT_ALIGN_CENTER, 2);
    }

    // Rules box
    drawRoundedBox(274, 86, 320, 148, COL_HUD_WELL, COL_DIM, true);
    drawText(282, 90, "RULES", 0.56, COL_CHIPS, TEXT_ALIGN_LEFT);
    /** @type {string[]} */
    const rulesText = [];
    const customRules = (ch.rules && ch.rules.custom) || [];
    const modRules = (ch.rules && ch.rules.modifiers) || [];
    for (let i = 0; i < customRules.length; i++) rulesText.push("- " + locChallengeRuleText(customRules[i], true));
    for (let i = 0; i < modRules.length; i++) rulesText.push("- " + locChallengeRuleText(modRules[i], false));
    if (rulesText.length === 0) rulesText.push("- Special starting Jokers / Deck");
    drawWrappedTextFit(282, 108, 304, 122, rulesText.join("  "), 0.56, 0.42, COL_WHITE, TEXT_ALIGN_LEFT);

    // Starting Loadout box
    drawRoundedBox(274, 240, 320, 96, COL_HUD_WELL, COL_DIM, true);
    drawText(282, 244, "STARTING LOADOUT", 0.54, COL_PURPLE, TEXT_ALIGN_LEFT);
    /** @type {string[]} */
    const loadout = [];
    if (ch.jokers && ch.jokers.length > 0) {
        const jNames = ch.jokers.map((j) => {
            const def = JOKER_BY_ID[j.id];
            let s = locName(j.id, def ? def.name : j.id);
            if (j.eternal) s += " [Et]";
            if (j.edition === "negative") s += " [Neg]";
            if (j.pinned) s += " [Pin]";
            return s;
        });
        loadout.push("Jokers: " + jNames.join(", "));
    }
    if (ch.vouchers && ch.vouchers.length > 0) {
        loadout.push("Vouchers: " + ch.vouchers.map((v) => locName(v, v)).join(", "));
    }
    if (ch.consumeables && ch.consumeables.length > 0) {
        loadout.push("Consumables: " + ch.consumeables.map((c) => locName(c.id, c.id)).join(", "));
    }
    if (
        ch.restrictions &&
        ((ch.restrictions.banned_cards && ch.restrictions.banned_cards.length) ||
            (ch.restrictions.banned_other && ch.restrictions.banned_other.length))
    ) {
        loadout.push(
            "Banned items: " +
                ((ch.restrictions.banned_cards ? ch.restrictions.banned_cards.length : 0) +
                    (ch.restrictions.banned_other ? ch.restrictions.banned_other.length : 0))
        );
    }
    drawWrappedTextFit(
        282,
        262,
        304,
        70,
        loadout.length > 0 ? loadout.join(" | ") : "Standard Challenge Deck",
        0.54,
        0.42,
        COL_GRAY,
        TEXT_ALIGN_LEFT
    );

    // Start Challenge Button
    drawPanel(294, 344, 280, 42, COL_GREEN, COL_GOLD);
    drawBoxText(294, 344, 280, 42, "START CHALLENGE", 0.84, COL_WHITE, TEXT_ALIGN_CENTER, 8);

    drawBottomControlsBar([
        { btn: "l1", label: "Standard Tab" },
        { btn: "up", label: "Select Challenge" },
        { btn: "cross", label: "Play!" },
        { btn: "circle", label: "Back" },
    ]);
}

/**
 * Handle controller input on the New Run setup screen.
 * @param {AthenaPad} pad
 * @param {NavAdapter} nav
 * @param {StartNewRunCallback} startNewRunCb
 * @returns {void}
 */
export function handleNewRunInput(pad, nav, startNewRunCb) {
    if (pad.justPressed(Pads.L1) || pad.justPressed(Pads.R1)) {
        ui.seedEditing = false;
        ui.newRunTab = ui.newRunTab === 0 ? 1 : 0;
        playSfx("card1");
        return;
    }

    if (ui.newRunTab === 1) {
        const unlocked = areChallengesUnlocked(ui.profile);
        if (unlocked) {
            if (nav.up(pad)) {
                ui.challengeIdx = (ui.challengeIdx - 1 + CHALLENGE_DEFS.length) % CHALLENGE_DEFS.length;
                playSfx("card1");
            } else if (nav.down(pad)) {
                ui.challengeIdx = (ui.challengeIdx + 1) % CHALLENGE_DEFS.length;
                playSfx("card1");
            } else if (pad.justPressed(Pads.CROSS) || pad.justPressed(Pads.START)) {
                const ch = CHALLENGE_DEFS[ui.challengeIdx] || CHALLENGE_DEFS[0];
                startNewRunCb(ch.id);
            }
        }
        if (pad.justPressed(Pads.CIRCLE)) {
            playSfx("cancel");
            ui.screen = UI_TITLE;
        }
        return;
    }

    if (ui.seedEditing) {
        if (nav.left(pad)) {
            ui.seedCharPos = (ui.seedCharPos + 7) % 8;
            playSfx("card1");
        } else if (nav.right(pad)) {
            ui.seedCharPos = (ui.seedCharPos + 1) % 8;
            playSfx("card1");
        } else if (nav.up(pad)) {
            const idx = SEED_ALPHABET.indexOf(ui.seedChars[ui.seedCharPos]);
            ui.seedChars[ui.seedCharPos] = SEED_ALPHABET[(idx + 1) % SEED_ALPHABET.length];
            playSfx("highlight1");
        } else if (nav.down(pad)) {
            const idx = SEED_ALPHABET.indexOf(ui.seedChars[ui.seedCharPos]);
            ui.seedChars[ui.seedCharPos] = SEED_ALPHABET[(idx - 1 + SEED_ALPHABET.length) % SEED_ALPHABET.length];
            playSfx("highlight1");
        } else if (pad.justPressed(Pads.CROSS) || pad.justPressed(Pads.CIRCLE)) {
            ui.seedEditing = false;
            playSfx("button");
        } else if (pad.justPressed(Pads.START)) {
            ui.seedEditing = false;
            tryLaunchStandardRun(startNewRunCb);
        }
        return;
    }

    if (nav.up(pad)) {
        ui.setupRow = (ui.setupRow + 3) % 4;
        playSfx("card1");
    } else if (nav.down(pad)) {
        ui.setupRow = (ui.setupRow + 1) % 4;
        playSfx("card1");
    } else if (nav.left(pad)) {
        if (ui.setupRow === 0) {
            ui.selectedDeckIdx = (ui.selectedDeckIdx - 1 + DECK_DEFS.length) % DECK_DEFS.length;
            clampSelectedStakeToDeck();
            playSfx("card1");
        } else if (ui.setupRow === 1) {
            ui.selectedStakeLevel = ui.selectedStakeLevel > 1 ? ui.selectedStakeLevel - 1 : STAKE_DEFS.length;
            playSfx("chips1");
        } else if (ui.setupRow === 2) {
            ui.seededMode = !ui.seededMode;
            playSfx("button");
        }
    } else if (nav.right(pad)) {
        if (ui.setupRow === 0) {
            ui.selectedDeckIdx = (ui.selectedDeckIdx + 1) % DECK_DEFS.length;
            clampSelectedStakeToDeck();
            playSfx("card1");
        } else if (ui.setupRow === 1) {
            ui.selectedStakeLevel = ui.selectedStakeLevel < STAKE_DEFS.length ? ui.selectedStakeLevel + 1 : 1;
            playSfx("chips1");
        } else if (ui.setupRow === 2) {
            ui.seededMode = !ui.seededMode;
            playSfx("button");
        }
    } else if (pad.justPressed(Pads.SQUARE)) {
        ui.seededMode = !ui.seededMode;
        playSfx("button");
    } else if (pad.justPressed(Pads.START)) {
        tryLaunchStandardRun(startNewRunCb);
    } else if (pad.justPressed(Pads.CROSS)) {
        if (ui.setupRow === 2) {
            if (!ui.seededMode) ui.seededMode = true;
            ui.seedEditing = true;
            ui.seedCharPos = 0;
            playSfx("button");
        } else if (ui.setupRow === 3) {
            tryLaunchStandardRun(startNewRunCb);
        } else {
            ui.setupRow = 3;
            playSfx("button");
        }
    } else if (pad.justPressed(Pads.CIRCLE)) {
        playSfx("cancel");
        ui.screen = UI_TITLE;
    }
}

/**
 * Clamp selected stake back to White Stake if locked for the selected deck.
 * @returns {void}
 */
function clampSelectedStakeToDeck() {
    const deckDef = DECK_DEFS[ui.selectedDeckIdx] || DECK_DEFS[0];
    if (!isStakeUnlockedForDeck(ui.profile, deckDef.id, ui.selectedStakeLevel)) {
        ui.selectedStakeLevel = 1;
    }
}

/**
 * Validate deck and stake unlock state before launching a standard run.
 * @param {StartNewRunCallback} startNewRunCb
 * @returns {void}
 */
function tryLaunchStandardRun(startNewRunCb) {
    const deckDef = DECK_DEFS[ui.selectedDeckIdx] || DECK_DEFS[0];
    if (
        !isKeyUnlocked(ui.profile, deckDef.id) ||
        !isStakeUnlockedForDeck(ui.profile, deckDef.id, ui.selectedStakeLevel)
    ) {
        playSfx("cancel");
        showBanner("Deck or Stake is locked!", COL_MULT, 90);
        return;
    }
    startNewRunCb(null);
}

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
