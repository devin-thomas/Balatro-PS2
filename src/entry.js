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
    tr,
    locName,
    showBanner,
    drawActiveBanner,
    drawCRTOverlay,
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

initLocalizationIndex();

ui.saveData = loadSaveData();
ui.saveStatus = getLastSaveStatus();
ui.profileCur = ui.saveData.activeProfile || 0;
ui.profile = ui.saveData.profiles[ui.profileCur] || ui.saveData.profiles[0];
if (ui.saveData.settings) {
    ui.lang = (ui.saveData.settings.lang === "PT" || ui.saveData.settings.lang === "PT-BR") ? "PT" : "EN";
    ui.crtEnabled = !!ui.saveData.settings.crt;
    ui.gameSpeed = ui.saveData.settings.gameSpeed || 1;
    ui.musicEnabled = ui.saveData.settings.musicOn !== false;
    ui.sfxEnabled = ui.saveData.settings.sfxOn !== false;
    ui.highContrast = !!ui.saveData.settings.highContrast;
    ui.showRunStickers = ui.saveData.settings.showRunStickers !== false;
}

export function startNewRunFromUi(challengeId) {
    const isChal = !!challengeId;
    const deckDef = DECK_DEFS[ui.selectedDeckIdx] || DECK_DEFS[0];
    const seedStr = (!isChal && ui.seededMode) ? ui.seedChars.join("") : generateRandomSeed();
    ui.run = new BalatroRun({
        deckKey: deckDef.id,
        stakeLevel: ui.selectedStakeLevel,
        seed: seedStr,
        seeded: !isChal && ui.seededMode,
        challengeId: challengeId || null,
        unlockedKeys: getUnlockedKeysMap(ui.profile),
        onEvent(type, payload, runObj) {
            const newlyUnlocked = recordRunEvent(ui.profile, type, payload, runObj);
            if (newlyUnlocked && newlyUnlocked.length > 0) {
                for (let i = 0; i < newlyUnlocked.length; i++) {
                    const u = newlyUnlocked[i];
                    showBanner(tr("Desbloqueado: ", "Unlocked: ") + locName(u.id, u.id), COL_GOLD, 180);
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

const nav = {
    left(p) {
        if (p.justPressed(Pads.LEFT)) return true;
        if (p.lx < -65 && ui.stickCooldown <= 0) { ui.stickCooldown = 10; return true; }
        return false;
    },
    right(p) {
        if (p.justPressed(Pads.RIGHT)) return true;
        if (p.lx > 65 && ui.stickCooldown <= 0) { ui.stickCooldown = 10; return true; }
        return false;
    },
    up(p) {
        if (p.justPressed(Pads.UP)) return true;
        if (p.ly !== undefined && p.ly < -65 && ui.stickCooldown <= 0) { ui.stickCooldown = 10; return true; }
        return false;
    },
    down(p) {
        if (p.justPressed(Pads.DOWN)) return true;
        if (p.ly !== undefined && p.ly > 65 && ui.stickCooldown <= 0) { ui.stickCooldown = 10; return true; }
        return false;
    },
};

function drawCurrentInRunScene(run) {
    if (!run) return;
    if (run.state === "BLIND_SELECT") drawBlindSelectScreen(run);
    else if (run.state === "PLAYING" || ui.scoringAnim || ui.discardAnim) drawTableScreen(run);
    else if (run.state === "ROUND_EVAL") drawRoundEvalScreen(run);
    else if (run.state === "SHOP") drawShopScreen(run);
    else if (run.state === "PACK_OPEN") drawPackOpenScreen(run);
    else if (run.state === "WON") drawEndScreen(run, true);
    else if (run.state === "GAME_OVER") drawEndScreen(run, false);
}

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
        } else if (run.state === "BLIND_SELECT") {
            handleBlindSelectInput(pad, run);
        } else if (run.state === "PLAYING") {
            handleTableInput(pad, run, nav);
        } else if (run.state === "ROUND_EVAL") {
            handleRoundEvalInput(pad, run);
        } else if (run.state === "SHOP") {
            handleShopInput(pad, run, nav);
        } else if (run.state === "PACK_OPEN") {
            handlePackOpenInput(pad, run, nav);
        } else if (run.state === "WON") {
            handleEndScreenInput(pad, run, true, startNewRunFromUi);
        } else if (run.state === "GAME_OVER") {
            handleEndScreenInput(pad, run, false, startNewRunFromUi);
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
    drawCRTOverlay();
}

export function runMainLoop() {
    const pad = Pads.get(0);
    playMusic("music1.wav");
    while (true) {
        Screen.clear(COL_BLACK);
        pad.update();
        stepFrame(pad);
        Screen.flip();
    }
}

if (typeof Pads !== "undefined" && typeof Screen !== "undefined" && !globalThis.__BALATRO_HEADLESS_TEST__) {
    runMainLoop();
}
