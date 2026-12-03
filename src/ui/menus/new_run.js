// New Run Setup screen (Standard Decks/Stakes/Seeded + Challenges).

import { DECK_DEFS, STAKE_DEFS, JOKER_BY_ID } from "../../engine/items_data.js";
import { CHALLENGE_DEFS } from "../../engine/challenges.js";
import {
    isKeyUnlocked,
    getDeckMaxStake,
    isStakeUnlockedForDeck,
    areChallengesUnlocked,
    isChallengeCompleted,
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
    COL_GREEN,
    COL_PURPLE,
    COL_GRAY,
    COL_DIM,
    STAKE_COLORS,
    TEXT_ALIGN_LEFT,
    TEXT_ALIGN_CENTER,
    TEXT_ALIGN_RIGHT,
    playSfx,
    locName,
    locDesc,
    locUnlockText,
    locChallengeRuleText,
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
    UI_TITLE,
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
import { SEED_ALPHABET } from "./title_profile.js";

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
