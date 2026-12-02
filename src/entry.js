import {
    POKER_HANDS as DATA_POKER_HANDS,
    DECKS as DATA_DECKS,
    BLINDS as DATA_BLINDS,
    ENHANCEMENTS as DATA_ENHANCEMENTS,
    JOKERS as DATA_JOKERS,
    TAROTS as DATA_TAROTS,
    PLANETS as DATA_PLANETS,
    SPECTRALS as DATA_SPECTRALS,
    VOUCHERS as DATA_VOUCHERS,
    BOOSTERS as DATA_BOOSTERS,
    TAGS as DATA_TAGS,
    STAKES as DATA_STAKES,
    CHALLENGES as DATA_CHALLENGES,
    CHALLENGE_RULES as DATA_CHALLENGE_RULES,
} from "balatro_data.js";

import { assertNever } from "./engine/contracts.js";
import { generateRandomSeed } from "./engine/rng.js";
import { DECK_DEFS } from "./engine/items_data.js";
import { BalatroRun } from "./engine/run.js";
import {
    loadSaveData,
    persistSaveData,
    getLastSaveStatus,
    getUnlockedKeysMap,
    recordRunEvent,
} from "./engine/profile.js";
import {
    ui,
    COL_BLACK,
    COL_GOLD,
    initLocalizationIndex,
    playSfx,
    playMusic,
    locName,
    showBanner,
    drawActiveBanner,
    clearScreen,
    flipScreen,
    UI_TITLE,
    UI_NEW_RUN,
    UI_OPTIONS,
    UI_COLLECTION,
    UI_IN_RUN,
    UI_PAUSE,
    UI_RUN_INFO,
    UI_DECK_VIEW,
    UI_PROFILE,
} from "./ui/renderer.js";
import {
    drawTitleScreen,
    handleTitleInput,
    drawProfileScreen,
    handleProfileInput,
    drawNewRunScreen,
    handleNewRunInput,
    drawOptionsScreen,
    handleOptionsInput,
    drawCollectionScreen,
    handleCollectionInput,
} from "./ui/menus.js";
import {
    drawBlindSelectScreen,
    handleBlindSelectInput,
    stepScoringAnimation,
    stepDiscardAnimation,
    drawTableScreen,
    handleTableInput,
    drawRoundEvalScreen,
    handleRoundEvalInput,
    drawShopScreen,
    handleShopInput,
    drawPackOpenScreen,
    handlePackOpenInput,
    drawDeckViewModal,
    handleDeckViewInput,
    drawRunInfoModal,
    handleRunInfoInput,
    drawEndScreen,
    handleEndScreenInput,
} from "./ui/screens.js";

/** @typedef {import("./engine/contracts.js").BalatroRun} BalatroRunType */
/** @typedef {import("./engine/contracts.js").RunStateName} RunStateName */
/** @typedef {import("./ui/renderer.js").NavAdapter} NavAdapter */

initLocalizationIndex({
    pokerHands: DATA_POKER_HANDS,
    decks: DATA_DECKS,
    blinds: DATA_BLINDS,
    enhancements: DATA_ENHANCEMENTS,
    jokers: DATA_JOKERS,
    tarots: DATA_TAROTS,
    planets: DATA_PLANETS,
    spectrals: DATA_SPECTRALS,
    vouchers: DATA_VOUCHERS,
    boosters: DATA_BOOSTERS,
    tags: DATA_TAGS,
    stakes: DATA_STAKES,
    challenges: DATA_CHALLENGES,
    challengeRules: DATA_CHALLENGE_RULES,
});

ui.saveData = loadSaveData();
ui.saveStatus = getLastSaveStatus();
ui.profileCur = ui.saveData.activeProfile || 0;
ui.profile = ui.saveData.profiles[ui.profileCur] || ui.saveData.profiles[0];
if (ui.saveData.settings) {
    ui.gameSpeed = ui.saveData.settings.gameSpeed || 1;
    ui.musicEnabled = ui.saveData.settings.musicOn !== false;
    ui.sfxEnabled = ui.saveData.settings.sfxOn !== false;
    ui.highContrast = !!ui.saveData.settings.highContrast;
    ui.showRunStickers = ui.saveData.settings.showRunStickers !== false;
}

/**
 * Initialize a new Balatro run from current UI setup state or a Challenge id.
 * @param {string | null} challengeId
 * @returns {void}
 */
export function startNewRunFromUi(challengeId) {
    const isChal = !!challengeId;
    const deckDef = DECK_DEFS[ui.selectedDeckIdx] || DECK_DEFS[0];
    const seedStr = !isChal && ui.seededMode ? ui.seedChars.join("") : generateRandomSeed();
    ui.run = new BalatroRun({
        deckKey: deckDef.id,
        stakeLevel: ui.selectedStakeLevel,
        seed: seedStr,
        seeded: !isChal && ui.seededMode,
        challengeId: challengeId || null,
        unlockedKeys: getUnlockedKeysMap(ui.profile),
        /**
         * @param {string} type
         * @param {Record<string, unknown>} payload
         * @param {BalatroRunType} runObj
         * @returns {void}
         */
        onEvent(type, payload, runObj) {
            const newlyUnlocked = recordRunEvent(ui.profile, type, payload, runObj);
            if (newlyUnlocked && newlyUnlocked.length > 0) {
                for (let i = 0; i < newlyUnlocked.length; i++) {
                    const u = newlyUnlocked[i];
                    showBanner("Unlocked: " + locName(u.id, u.id), COL_GOLD, 180);
                }
                ui.unlockToasts.push(...newlyUnlocked);
                persistSaveData(ui.saveData);
                ui.saveStatus = getLastSaveStatus();
            } else if (type === "win" || type === "game_over" || type === "ante_up") {
                persistSaveData(ui.saveData);
                ui.saveStatus = getLastSaveStatus();
            }
        },
    });
    if (ui.profile && !ui.run.seeded && !ui.run.challengeId && !ui.profile.allUnlocked) {
        ui.profile.discovered[ui.run.deckKey] = true;
        persistSaveData(ui.saveData);
        ui.saveStatus = getLastSaveStatus();
    }
    ui.scoringAnim = null;
    ui.discardAnim = null;
    ui.focusZone = 0;
    ui.handCursor = 0;
    ui.jokerCursor = 0;
    ui.consCursor = 0;
    ui.reorderMode = false;
    ui.deckViewTab = 0;
    ui.shopFocus = 0;
    ui.shopCardCursor = 0;
    ui.shopVoucherCursor = 0;
    ui.shopPackCursor = 0;
    ui.packFocus = 0;
    ui.packCursor = 0;
    ui.screen = UI_IN_RUN;
    playSfx("whoosh");
    playMusic("music1.wav");
}

/** @type {NavAdapter} */
const nav = {
    left(p) {
        if (p.justPressed(Pads.LEFT)) return true;
        if (p.lx < -65 && ui.stickCooldown <= 0) {
            ui.stickCooldown = 10;
            return true;
        }
        return false;
    },
    right(p) {
        if (p.justPressed(Pads.RIGHT)) return true;
        if (p.lx > 65 && ui.stickCooldown <= 0) {
            ui.stickCooldown = 10;
            return true;
        }
        return false;
    },
    up(p) {
        if (p.justPressed(Pads.UP)) return true;
        if (p.ly !== undefined && p.ly < -65 && ui.stickCooldown <= 0) {
            ui.stickCooldown = 10;
            return true;
        }
        return false;
    },
    down(p) {
        if (p.justPressed(Pads.DOWN)) return true;
        if (p.ly !== undefined && p.ly > 65 && ui.stickCooldown <= 0) {
            ui.stickCooldown = 10;
            return true;
        }
        return false;
    },
};

/**
 * Render the active in-run gameplay scene beneath any open modal.
 * @param {BalatroRunType | null} run
 * @returns {void}
 */
function drawCurrentInRunScene(run) {
    if (!run) return;
    if (ui.scoringAnim || ui.discardAnim) {
        drawTableScreen(run);
        return;
    }
    const state = /** @type {RunStateName} */ (run.state);
    switch (state) {
        case "BLIND_SELECT":
            drawBlindSelectScreen(run);
            break;
        case "PLAYING":
            drawTableScreen(run);
            break;
        case "ROUND_EVAL":
            drawRoundEvalScreen(run);
            break;
        case "SHOP":
            drawShopScreen(run);
            break;
        case "PACK_OPEN":
            drawPackOpenScreen(run);
            break;
        case "WON":
            drawEndScreen(run, true);
            break;
        case "GAME_OVER":
            drawEndScreen(run, false);
            break;
        default:
            assertNever(state);
    }
}

/**
 * Step input, animations, and rendering for a single 60Hz frame.
 * @param {AthenaPad} pad
 * @returns {void}
 */
export function stepFrame(pad) {
    if (ui.stickCooldown > 0) ui.stickCooldown--;

    if (ui.screen === UI_TITLE) {
        handleTitleInput(pad, nav);
        drawTitleScreen();
    } else if (ui.screen === UI_PROFILE) {
        handleProfileInput(pad, nav);
        drawProfileScreen();
    } else if (ui.screen === UI_NEW_RUN) {
        handleNewRunInput(pad, nav, startNewRunFromUi);
        drawNewRunScreen();
    } else if (ui.screen === UI_OPTIONS) {
        handleOptionsInput(pad, nav, false, startNewRunFromUi);
        drawOptionsScreen(false);
    } else if (ui.screen === UI_COLLECTION) {
        handleCollectionInput(pad, nav);
        drawCollectionScreen();
    } else if (ui.screen === UI_IN_RUN && ui.run) {
        const run = ui.run;
        if (ui.scoringAnim) {
            handleTableInput(pad, run, nav);
            stepScoringAnimation(run);
        } else if (ui.discardAnim) {
            handleTableInput(pad, run, nav);
            stepDiscardAnimation(run);
        } else {
            const state = /** @type {RunStateName} */ (run.state);
            switch (state) {
                case "BLIND_SELECT":
                    handleBlindSelectInput(pad, run);
                    break;
                case "PLAYING":
                    handleTableInput(pad, run, nav);
                    break;
                case "ROUND_EVAL":
                    handleRoundEvalInput(pad, run);
                    break;
                case "SHOP":
                    handleShopInput(pad, run, nav);
                    break;
                case "PACK_OPEN":
                    handlePackOpenInput(pad, run, nav);
                    break;
                case "WON":
                    handleEndScreenInput(pad, run, true, startNewRunFromUi);
                    break;
                case "GAME_OVER":
                    handleEndScreenInput(pad, run, false, startNewRunFromUi);
                    break;
                default:
                    assertNever(state);
            }
        }
        drawCurrentInRunScene(run);
    } else if (ui.screen === UI_PAUSE) {
        if (ui.run) drawCurrentInRunScene(ui.run);
        handleOptionsInput(pad, nav, true, startNewRunFromUi);
        drawOptionsScreen(true);
    } else if (ui.screen === UI_RUN_INFO && ui.run) {
        drawCurrentInRunScene(ui.run);
        handleRunInfoInput(pad);
        drawRunInfoModal(ui.run);
    } else if (ui.screen === UI_DECK_VIEW && ui.run) {
        drawCurrentInRunScene(ui.run);
        handleDeckViewInput(pad, nav);
        drawDeckViewModal(ui.run);
    }

    drawActiveBanner();
}

/**
 * Run the infinite AthenaEnv PS2 main loop.
 * @returns {never}
 */
export function runMainLoop() {
    const pad = Pads.get(0);
    playMusic("music1.wav");
    while (true) {
        clearScreen(COL_BLACK);
        pad.update();
        stepFrame(pad);
        flipScreen();
    }
}

if (typeof Pads !== "undefined" && typeof Screen !== "undefined" && !globalThis.__BALATRO_HEADLESS_TEST__) {
    runMainLoop();
}
