// In-run Balatro gameplay screens: HUD, Trays, Blind Select, Table, Scoring Animation,
// Run Info (Poker Hands / Blinds / Deck), Round Eval, Shop, Pack Open, Victory & Game Over.

import { assertNever } from "../engine/contracts.js";
import { HAND_LIST, SUITS } from "../engine/cards.js";
import { BLIND_BY_ID, VOUCHER_BY_ID, TAG_BY_ID } from "../engine/items_data.js";
import { findJoker, getJokerDynamicHint } from "../engine/jokers.js";
import { canUseConsumable, consumableHasAnyUse } from "../engine/consumables.js";
import { canPickPackItem } from "../engine/shop.js";
import { getJokerMaxStake } from "../engine/profile.js";
import {
    ui,
    COL_WHITE,
    COL_BLACK,
    COL_HUD_BG,
    COL_HUD_BORDER,
    COL_HUD_BOX,
    COL_HUD_WELL,
    COL_DARK_PANEL,
    COL_INNER_PANEL,
    COL_FELT_TRAY,
    COL_MODAL_SCRIM,
    COL_CARD_WHITE,
    COL_CARD_PLAYED_BG,
    COL_CARD_PLAYED_FG,
    COL_SUIT_SPADES,
    COL_SUIT_HEARTS,
    COL_SUIT_CLUBS,
    COL_SUIT_DIAMONDS,
    COL_SUIT_DIAMONDS_DK,
    COL_SUIT_SPADES_LT,
    COL_SUIT_CLUBS_LT,
    COL_HC_SPADES,
    COL_HC_SPADES_LT,
    COL_HC_HEARTS,
    COL_HC_CLUBS,
    COL_HC_CLUBS_DK,
    COL_HC_DIAMONDS,
    COL_HC_DIAMONDS_DK,
    COL_ENH_GLASS,
    COL_ENH_STEEL,
    COL_ENH_STONE,
    COL_ENH_GOLD_BG,
    COL_CHIPS,
    COL_MULT,
    COL_GOLD,
    COL_BIG_BLIND,
    COL_BOSS_BLIND,
    COL_GREEN,
    COL_PURPLE,
    COL_ORANGE,
    COL_GRAY,
    COL_DIM,
    COL_SLOT_DASH,
    RARITY_COLORS,
    TEXT_ALIGN_LEFT,
    TEXT_ALIGN_CENTER,
    TEXT_ALIGN_RIGHT,
    playSfx,
    playMusic,
    locName,
    locDesc,
    locRarityName,
    formatNumber,
    formatCardTitle,
    formatCardEffects,
    formatJokerModifiers,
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
    drawPlayingCardSprite,
    drawJokerSprite,
    drawConsumableSprite,
    drawVoucherSprite,
    drawBoosterSprite,
    drawBlindSprite,
    drawTagSprite,
    drawStakeChipSprite,
    UI_TITLE,
    UI_IN_RUN,
    UI_PAUSE,
    UI_RUN_INFO,
    UI_DECK_VIEW,
} from "./renderer.js";

/** @typedef {import("../engine/contracts.js").Suit} Suit */
/** @typedef {import("../engine/contracts.js").Enhancement} Enhancement */
/** @typedef {import("../engine/contracts.js").Seal} Seal */
/** @typedef {import("../engine/contracts.js").BlindStage} BlindStage */
/** @typedef {import("../engine/contracts.js").BlindDef} BlindDef */
/** @typedef {import("../engine/contracts.js").Card} Card */
/** @typedef {import("../engine/contracts.js").PlayResult} PlayResult */
/** @typedef {import("../engine/contracts.js").ActionResult} ActionResult */
/** @typedef {import("../engine/contracts.js").PackItemEntry} PackItemEntry */
/** @typedef {import("../engine/contracts.js").BalatroRun} BalatroRun */
/** @typedef {import("./renderer.js").NavAdapter} NavAdapter */

/**
 * @typedef {object} DeckStatsBucket
 * @property {Record<Suit, number>} suitCounts
 * @property {Record<number, number>} rankCounts
 * @property {Record<Suit, Record<number, number>>} [suitRankCounts]
 * @property {number} stones
 * @property {number} aces
 * @property {number} faceCards
 * @property {number} numberedCards
 */

/**
 * @typedef {object} DeckStatsSummary
 * @property {number} remainingCount
 * @property {number} totalCount
 * @property {boolean} hasFaceDown
 * @property {DeckStatsBucket & { suitRankCounts: Record<Suit, Record<number, number>> }} base
 * @property {DeckStatsBucket} eff
 * @property {boolean} effectiveDiffers
 */

/** @typedef {(challengeId: string | null) => void} StartNewRunCallback */

/**
 * Resolve the Blind prototype for a stage in the current Ante.
 * @param {BalatroRun} run
 * @param {BlindStage} stage
 * @returns {BlindDef}
 */
function getStageBlindProto(run, stage) {
    const id = stage === "Small" ? "bl_small" : stage === "Big" ? "bl_big" : run.bossChoice;
    return BLIND_BY_ID[id] || BLIND_BY_ID["bl_small"];
}

/**
 * Return indices of currently selected cards in hand.
 * @param {BalatroRun | null | undefined} run
 * @returns {number[]}
 */
function selectedHandIndices(run) {
    /** @type {number[]} */
    const out = [];
    if (!run || !run.hand) return out;
    for (let i = 0; i < run.hand.length; i++) {
        if (run.hand[i].selected) out.push(i);
    }
    return out;
}

/**
 * Clamp all in-run UI cursors to valid list bounds.
 * @param {BalatroRun | null | undefined} run
 * @returns {void}
 */
function clampCursors(run) {
    if (!run) return;
    if (ui.handCursor >= run.hand.length) ui.handCursor = Math.max(0, run.hand.length - 1);
    if (ui.jokerCursor >= run.jokers.length) ui.jokerCursor = Math.max(0, run.jokers.length - 1);
    if (ui.consCursor >= run.consumables.length) ui.consCursor = Math.max(0, run.consumables.length - 1);
    if (run.shop) {
        if (ui.shopCardCursor >= run.shop.jokers.length) ui.shopCardCursor = Math.max(0, run.shop.jokers.length - 1);
        if (ui.shopVoucherCursor >= run.shop.vouchers.length)
            ui.shopVoucherCursor = Math.max(0, run.shop.vouchers.length - 1);
        if (ui.shopPackCursor >= run.shop.packs.length) ui.shopPackCursor = Math.max(0, run.shop.packs.length - 1);
    }
    if (run.pack) {
        if (ui.packCursor >= run.pack.items.length) ui.packCursor = Math.max(0, run.pack.items.length - 1);
    }
}

/**
 * Count total cards currently in deck, hand, and discard pile.
 * @param {BalatroRun | null | undefined} run
 * @returns {number}
 */
function getFullDeckCount(run) {
    if (!run) return 0;
    return run.deck.length + run.hand.length + run.discardPile.length;
}

/** @type {readonly number[]} */
const RANKS_DESC = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];

/** @type {Record<number, string>} */
const RANK_SHORT_BY_ID = {
    14: "A",
    13: "K",
    12: "Q",
    11: "J",
    10: "10",
    9: "9",
    8: "8",
    7: "7",
    6: "6",
    5: "5",
    4: "4",
    3: "3",
    2: "2",
};

/**
 * Get dark suit text color for bright mini-cards.
 * @param {Suit} suit
 * @returns {AthenaColor}
 */
function suitDarkTextColor(suit) {
    if (ui.highContrast) {
        switch (suit) {
            case "Hearts":
                return COL_HC_HEARTS;
            case "Diamonds":
                return COL_HC_DIAMONDS_DK;
            case "Clubs":
                return COL_HC_CLUBS_DK;
            case "Spades":
                return COL_HC_SPADES;
            default:
                return assertNever(suit);
        }
    }
    switch (suit) {
        case "Hearts":
            return COL_SUIT_HEARTS;
        case "Diamonds":
            return COL_SUIT_DIAMONDS_DK;
        case "Clubs":
            return COL_SUIT_CLUBS;
        case "Spades":
            return COL_SUIT_SPADES;
        default:
            return assertNever(suit);
    }
}

/**
 * Get bright suit text color for dark panels.
 * @param {Suit} suit
 * @returns {AthenaColor}
 */
function suitPanelTextColor(suit) {
    if (ui.highContrast) {
        switch (suit) {
            case "Hearts":
                return COL_HC_HEARTS;
            case "Diamonds":
                return COL_HC_DIAMONDS;
            case "Clubs":
                return COL_HC_CLUBS;
            case "Spades":
                return COL_HC_SPADES_LT;
            default:
                return assertNever(suit);
        }
    }
    switch (suit) {
        case "Hearts":
            return COL_SUIT_HEARTS;
        case "Diamonds":
            return COL_SUIT_DIAMONDS;
        case "Clubs":
            return COL_SUIT_CLUBS_LT;
        case "Spades":
            return COL_SUIT_SPADES_LT;
        default:
            return assertNever(suit);
    }
}

/**
 * Short 3-letter English suit label.
 * @param {Suit} suit
 * @returns {string}
 */
function suitShortName(suit) {
    switch (suit) {
        case "Spades":
            return "Spd";
        case "Hearts":
            return "Hrt";
        case "Clubs":
            return "Clb";
        case "Diamonds":
            return "Dia";
        default:
            return assertNever(suit);
    }
}

/**
 * Full English suit label.
 * @param {Suit} suit
 * @returns {string}
 */
function suitFullName(suit) {
    return suit;
}

/**
 * Compute base and effective deck composition tallies for Peek and View Deck.
 * @param {BalatroRun | null | undefined} run
 * @param {boolean} remainingOnly
 * @returns {DeckStatsSummary}
 */
export function computeDeckStats(run, remainingOnly) {
    /** @returns {Record<Suit, number>} */
    const emptyCounts = () => ({ Spades: 0, Hearts: 0, Clubs: 0, Diamonds: 0 });
    /** @returns {Record<Suit, Record<number, number>>} */
    const makeSuitRank = () => ({
        Spades: Object.create(null),
        Hearts: Object.create(null),
        Clubs: Object.create(null),
        Diamonds: Object.create(null),
    });

    const base = {
        suitCounts: emptyCounts(),
        rankCounts: /** @type {Record<number, number>} */ (Object.create(null)),
        suitRankCounts: makeSuitRank(),
        stones: 0,
        aces: 0,
        faceCards: 0,
        numberedCards: 0,
    };
    const eff = {
        suitCounts: emptyCounts(),
        rankCounts: /** @type {Record<number, number>} */ (Object.create(null)),
        stones: 0,
        aces: 0,
        faceCards: 0,
        numberedCards: 0,
    };

    if (!run) {
        return { remainingCount: 0, totalCount: 0, hasFaceDown: false, base, eff, effectiveDiffers: false };
    }

    const totalCount = getFullDeckCount(run);
    const hasPareidolia = !!findJoker(run.jokers, "j_pareidolia");
    const hasSmeared = !!findJoker(run.jokers, "j_smeared");
    let hasFaceDown = false;
    let remainingCount = run.deck.length;

    /** @type {Card[]} */
    const list = [];
    for (let i = 0; i < run.deck.length; i++) list.push(run.deck[i]);
    for (let i = 0; i < run.hand.length; i++) {
        if (run.hand[i].faceDown) {
            hasFaceDown = true;
            if (remainingOnly) remainingCount++;
            else list.push(run.hand[i]);
        } else if (!remainingOnly) {
            list.push(run.hand[i]);
        }
    }
    if (!remainingOnly) {
        for (let i = 0; i < run.discardPile.length; i++) list.push(run.discardPile[i]);
    }

    for (let i = 0; i < list.length; i++) {
        const c = list[i];
        const isStone = c.enhancement === "m_stone";
        if (isStone) {
            base.stones += 1;
            if (!c.debuff) eff.stones += 1;
            continue;
        }
        base.suitCounts[c.suit] = (base.suitCounts[c.suit] || 0) + 1;
        base.rankCounts[c.rank] = (base.rankCounts[c.rank] || 0) + 1;
        base.suitRankCounts[c.suit][c.rank] = (base.suitRankCounts[c.suit][c.rank] || 0) + 1;
        if (c.rank === 14) base.aces += 1;
        else if (c.isFace) base.faceCards += 1;
        else base.numberedCards += 1;

        if (!c.debuff) {
            eff.rankCounts[c.rank] = (eff.rankCounts[c.rank] || 0) + 1;
            if (c.enhancement === "m_wild") {
                eff.suitCounts.Spades += 1;
                eff.suitCounts.Hearts += 1;
                eff.suitCounts.Clubs += 1;
                eff.suitCounts.Diamonds += 1;
            } else if (hasSmeared) {
                if (c.suit === "Spades" || c.suit === "Clubs") {
                    eff.suitCounts.Spades += 1;
                    eff.suitCounts.Clubs += 1;
                } else {
                    eff.suitCounts.Hearts += 1;
                    eff.suitCounts.Diamonds += 1;
                }
            } else {
                eff.suitCounts[c.suit] = (eff.suitCounts[c.suit] || 0) + 1;
            }

            if (c.rank === 14) {
                eff.aces += 1;
            } else if (c.isFace || hasPareidolia) {
                eff.faceCards += 1;
            } else {
                eff.numberedCards += 1;
            }
        }
    }

    const effectiveDiffers =
        base.aces !== eff.aces ||
        base.faceCards !== eff.faceCards ||
        base.numberedCards !== eff.numberedCards ||
        base.stones !== eff.stones ||
        base.suitCounts.Spades !== eff.suitCounts.Spades ||
        base.suitCounts.Hearts !== eff.suitCounts.Hearts ||
        base.suitCounts.Clubs !== eff.suitCounts.Clubs ||
        base.suitCounts.Diamonds !== eff.suitCounts.Diamonds;

    return {
        remainingCount,
        totalCount,
        hasFaceDown,
        base,
        eff,
        effectiveDiffers,
    };
}

/**
 * Open the View Deck modal overlay.
 * @returns {void}
 */
function openDeckViewModal() {
    ui.deckViewTab = 0;
    ui.prevScreen = UI_IN_RUN;
    ui.screen = UI_DECK_VIEW;
    playSfx("button");
}

// =========================================================================
// 1. Left Run HUD & Top Trays (Jokers / Consumables / Tooltip)
// =========================================================================

/**
 * Draw the persistent left-side run HUD panel.
 * @param {BalatroRun} run
 * @returns {void}
 */
export function drawLeftHud(run) {
    const anim = ui.scoringAnim;
    drawPanel(8, 8, 152, 398, COL_HUD_BG, COL_HUD_BORDER);

    // Top Blind Header Banner
    const active = run.activeBlind;
    const proto = active ? active.proto : getStageBlindProto(run, /** @type {BlindStage} */ (run.blindOnDeck));
    let hdrCol = COL_CHIPS;
    if (proto.id === "bl_big") hdrCol = COL_BIG_BLIND;
    else if (proto.isBoss) hdrCol = COL_BOSS_BLIND;

    drawRoundedBox(14, 13, 140, 24, hdrCol, COL_WHITE, true);
    drawBoxText(14, 13, 140, 24, locName(proto.id, proto.name), 0.7, COL_WHITE, TEXT_ALIGN_CENTER, 6);

    // Target / Blind Well
    drawRoundedBox(14, 41, 140, 48, COL_HUD_WELL, COL_DIM, true);
    drawBlindSprite(proto, 18, 46, 38);
    const targetScore = active ? active.chips : run.blindRequirement(proto, run.blindAnte);
    drawBoxText(58, 43, 94, 16, "Score at least", 0.54, COL_GRAY, TEXT_ALIGN_CENTER, 2);
    drawBoxText(58, 59, 94, 26, formatNumber(targetScore), 0.84, COL_GOLD, TEXT_ALIGN_CENTER, 2);

    // Round Score Box
    const dispScore = anim ? anim.roundScore : run.chips;
    drawRoundedBox(14, 93, 140, 38, COL_HUD_BOX, COL_DIM, true);
    drawBoxText(18, 94, 132, 15, "Round score", 0.54, COL_GRAY, TEXT_ALIGN_LEFT, 2);
    drawBoxText(18, 108, 132, 22, formatNumber(dispScore), 0.86, COL_WHITE, TEXT_ALIGN_CENTER, 2);

    // Poker Hand Preview / Animated Chips x Mult
    let handLabel = "-";
    let levelLbl = "";
    let dChips = 0;
    let dMult = 0;
    if (anim) {
        handLabel = locName(anim.handType, anim.handType);
        levelLbl = "Lv." + anim.level;
        dChips = Math.round(anim.curChips);
        dMult = Number(anim.curMult.toFixed(1));
    } else if (run.state === "PLAYING") {
        const prev = run.previewSelectedHand();
        if (prev) {
            handLabel = locName(prev.handType, prev.handType);
            levelLbl = "Lv." + prev.level;
            dChips = prev.chips;
            dMult = prev.mult;
        }
    }

    drawRoundedBox(14, 135, 140, 68, COL_HUD_WELL, COL_DIM, true);
    drawBoxText(16, 137, 136, 18, handLabel, 0.7, COL_WHITE, TEXT_ALIGN_CENTER, 4);
    if (levelLbl) {
        drawBoxText(16, 154, 136, 15, levelLbl, 0.56, COL_GOLD, TEXT_ALIGN_CENTER, 4);
    }
    drawRoundedBox(19, 171, 58, 26, COL_CHIPS, COL_WHITE, true);
    drawBoxText(19, 171, 58, 26, formatNumber(dChips), 0.78, COL_WHITE, TEXT_ALIGN_CENTER, 3);
    drawBoxText(77, 171, 14, 26, "X", 0.72, COL_MULT, TEXT_ALIGN_CENTER, 1);
    drawRoundedBox(91, 171, 58, 26, COL_MULT, COL_WHITE, true);
    drawBoxText(91, 171, 58, 26, String(dMult), 0.78, COL_WHITE, TEXT_ALIGN_CENTER, 3);

    // Hands & Discards
    drawRoundedBox(14, 207, 68, 42, COL_HUD_BOX, COL_DIM, true);
    drawBoxText(14, 208, 68, 16, "Hands", 0.56, COL_GRAY, TEXT_ALIGN_CENTER, 3);
    drawBoxText(14, 223, 68, 24, String(run.handsLeft), 0.92, COL_CHIPS, TEXT_ALIGN_CENTER, 3);

    drawRoundedBox(86, 207, 68, 42, COL_HUD_BOX, COL_DIM, true);
    drawBoxText(86, 208, 68, 16, "Discards", 0.56, COL_GRAY, TEXT_ALIGN_CENTER, 3);
    drawBoxText(86, 223, 68, 24, String(run.discardsLeft), 0.92, COL_MULT, TEXT_ALIGN_CENTER, 3);

    // Cash
    drawRoundedBox(14, 253, 140, 30, COL_HUD_BOX, COL_DIM, true);
    drawBoxText(14, 253, 140, 30, "$" + run.dollars, 0.94, COL_GOLD, TEXT_ALIGN_CENTER, 6);

    // Ante / Round
    drawRoundedBox(14, 287, 68, 40, COL_HUD_BOX, COL_DIM, true);
    drawBoxText(14, 288, 68, 15, "Ante", 0.56, COL_GRAY, TEXT_ALIGN_CENTER, 3);
    drawBoxText(14, 302, 68, 23, run.ante + "/8", 0.8, COL_ORANGE, TEXT_ALIGN_CENTER, 3);

    drawRoundedBox(86, 287, 68, 40, COL_HUD_BOX, COL_DIM, true);
    drawBoxText(86, 288, 68, 15, "Round", 0.56, COL_GRAY, TEXT_ALIGN_CENTER, 3);
    drawBoxText(86, 302, 68, 23, String(run.round), 0.8, COL_ORANGE, TEXT_ALIGN_CENTER, 3);

    // Footer strip: Always-visible active Deck Back art + Stake chip + remaining/total + Skip Tags
    drawRoundedBox(14, 331, 140, 69, COL_HUD_WELL, COL_DIM, true);
    drawDeckBackSprite(run.deckKey, 19, 338, 38, 52);
    drawStakeChipSprite(run.stakeLevel, 42, 374, 18);

    const deckLabel = run.challengeId
        ? locName(run.challengeId, run.challengeDef ? run.challengeDef.name : run.challengeId)
        : locName(run.deckKey, run.deckDef ? run.deckDef.name : run.deckKey);
    drawBoxText(61, 334, 90, 18, deckLabel, 0.56, COL_GOLD, TEXT_ALIGN_LEFT, 2);
    drawBoxText(61, 353, 90, 20, run.deck.length + "/" + getFullDeckCount(run), 0.74, COL_WHITE, TEXT_ALIGN_LEFT, 2);

    if (run.tags.length > 0) {
        const tagMax = Math.min(4, run.tags.length);
        for (let t = 0; t < tagMax; t++) {
            const td = TAG_BY_ID[run.tags[run.tags.length - 1 - t].id];
            if (td) drawTagSprite(td, 63 + t * 20, 376, 18);
        }
    } else {
        drawBoxText(61, 375, 90, 19, "[R2] Deck", 0.5, COL_GRAY, TEXT_ALIGN_LEFT, 2);
    }
}

/**
 * Draw the top Joker and Consumable trays.
 * @param {BalatroRun} run
 * @param {number} [activeZone] Active focus zone (1 = Jokers, 2 = Consumables, -1 = none).
 * @returns {void}
 */
export function drawTopTrays(run, activeZone = -1) {
    // Jokers tray (168..436, y 8..104)
    const jTrayActive = activeZone === 1;
    drawPanel(168, 8, 268, 96, COL_FELT_TRAY, jTrayActive ? COL_GOLD : COL_DIM);
    drawBoxText(
        174,
        10,
        256,
        18,
        "Jokers " + run.jokers.length + "/" + run.jokerSlots,
        0.62,
        jTrayActive ? COL_GOLD : COL_GRAY,
        TEXT_ALIGN_LEFT,
        2
    );

    const jCount = run.jokers.length;
    const jW = 42;
    const jH = 60;
    const jSpacing = jCount <= 5 ? 48 : Math.max(14, Math.floor((252 - jW) / Math.max(1, jCount - 1)));
    const showStickers = !!(ui.showRunStickers && ui.profile && !run.challengeId);
    for (let i = 0; i < jCount; i++) {
        const j = run.jokers[i];
        const jx = 176 + i * jSpacing;
        const jy = 33;
        const focused = jTrayActive && ui.jokerCursor === i;
        if (focused) {
            drawRoundedBox(jx - 3, jy - 3, jW + 6, jH + 6, COL_HUD_BOX, ui.reorderMode ? COL_CHIPS : COL_GOLD, true);
        }
        drawJokerSprite(j, jx, jy, jW, jH, {
            stakeSticker: showStickers ? getJokerMaxStake(ui.profile, j.id) : 0,
            deckKey: run.deckKey,
        });
    }

    // Consumables tray (444..632, y 8..104)
    const cTrayActive = activeZone === 2;
    drawPanel(444, 8, 188, 96, COL_FELT_TRAY, cTrayActive ? COL_GOLD : COL_DIM);
    drawBoxText(
        450,
        10,
        176,
        18,
        "Consumables " + run.consumables.length + "/" + run.consumableSlots,
        0.62,
        cTrayActive ? COL_GOLD : COL_GRAY,
        TEXT_ALIGN_LEFT,
        2
    );

    const cCount = run.consumables.length;
    const cW = 40;
    const cH = 56;
    const cSpacing = cCount <= 3 ? 52 : Math.max(16, Math.floor((170 - cW) / Math.max(1, cCount - 1)));
    for (let i = 0; i < cCount; i++) {
        const c = run.consumables[i];
        const cx = 454 + i * cSpacing;
        const cy = 35;
        const focused = cTrayActive && ui.consCursor === i;
        if (focused) {
            drawRoundedBox(cx - 3, cy - 3, cW + 6, cH + 6, COL_HUD_BOX, COL_GOLD, true);
        }
        drawConsumableSprite(c, cx, cy, cW, cH);
    }
}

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

// =========================================================================
// 3. Playing Table & Scoring Animation
// =========================================================================

/**
 * Initialize scoring animation state from a played hand result.
 * @param {ActionResult} playRes
 * @param {number} prevChips
 * @returns {void}
 */
function startScoringAnimation(playRes, prevChips) {
    const r = /** @type {PlayResult} */ (playRes.result);
    const playedCards = r.playedCards || [];
    for (let i = 0; i < playedCards.length; i++) {
        playedCards[i].animY = 0;
        playedCards[i].popScale = 0;
    }
    ui.scoringAnim = {
        playedCards,
        events: r.events || [],
        eventIdx: 0,
        tick: 0,
        roundScore: prevChips,
        targetScore: prevChips + r.score,
        curChips: r.baseChips || 0,
        curMult: r.baseMult || 0,
        handType: r.handType,
        level: r.level || 1,
        score: r.score || 0,
        debuffedHand: !!r.debuffedHand,
        popLabel: "",
        popX: 390,
        popY: 162,
        popColor: COL_GOLD,
        finished: false,
    };
}

/**
 * Advance the active hand scoring animation by one frame.
 * @param {BalatroRun} run
 * @returns {void}
 */
export function stepScoringAnimation(run) {
    const anim = ui.scoringAnim;
    if (!anim) return;

    // Decay card popScale
    for (let i = 0; i < anim.playedCards.length; i++) {
        if (anim.playedCards[i].popScale > 0)
            anim.playedCards[i].popScale = Math.max(0, anim.playedCards[i].popScale - 1);
    }
    for (let i = 0; i < run.hand.length; i++) {
        if (run.hand[i].popScale > 0) run.hand[i].popScale = Math.max(0, run.hand[i].popScale - 1);
    }
    for (let i = 0; i < run.jokers.length; i++) {
        if (run.jokers[i].popScale > 0) run.jokers[i].popScale = Math.max(0, run.jokers[i].popScale - 1);
    }

    const stepDelay = ui.gameSpeed >= 4 ? 5 : ui.gameSpeed >= 2 ? 10 : 18;
    anim.tick++;
    if (anim.tick < stepDelay) return;
    anim.tick = 0;

    if (anim.eventIdx < anim.events.length) {
        const ev = anim.events[anim.eventIdx++];
        if (ev.curChips !== undefined) anim.curChips = ev.curChips;
        if (ev.curMult !== undefined) anim.curMult = ev.curMult;
        if (ev.chips !== undefined && ev.kind === "blind_mod") anim.curChips = ev.chips;
        if (ev.mult !== undefined && ev.kind === "blind_mod") anim.curMult = ev.mult;

        if (ev.card) ev.card.popScale = 8;
        if (ev.joker) ev.joker.popScale = 8;

        /** @type {string[]} */
        const parts = [];
        if (ev.dChips) parts.push((ev.dChips > 0 ? "+" : "") + ev.dChips);
        if (ev.dMult) parts.push((ev.dMult > 0 ? "+" : "") + ev.dMult + "M");
        if (ev.xMult && ev.xMult !== 1) parts.push("X" + Number(ev.xMult.toFixed(2)));
        if (ev.dMoney) parts.push((ev.dMoney > 0 ? "+$" : "-$") + Math.abs(ev.dMoney));
        if (ev.retrigger) parts.push("Again!");
        if (ev.kind === "card_debuffed" || ev.kind === "hand_debuffed") parts.push("Debuff!");
        if (ev.kind === "glass_shatter") parts.push("Shattered!");
        if (ev.kind === "plasma") parts.push("Balanced");

        anim.popLabel = parts.join(" ");
        if (ev.kind === "glass_shatter") {
            anim.popColor = COL_ENH_GLASS;
            playSfx("glass1");
        } else if (ev.kind === "joker_edition" && ev.joker) {
            anim.popColor = ev.joker.edition === "foil" ? COL_CHIPS : ev.joker.edition === "holo" ? COL_MULT : COL_GOLD;
            playSfx(ev.joker.edition === "foil" ? "foil1" : ev.joker.edition === "holo" ? "holo1" : "polychrome1");
        } else if (ev.xMult && ev.xMult > 1) {
            anim.popColor = COL_MULT;
            playSfx("multhit2");
        } else if (ev.dMult) {
            anim.popColor = COL_MULT;
            playSfx("multhit1");
        } else if (ev.dMoney) {
            anim.popColor = COL_GOLD;
            playSfx("coin1");
        } else if (ev.kind === "card_debuffed" || ev.kind === "hand_debuffed") {
            anim.popColor = COL_MULT;
            playSfx("cancel");
        } else {
            anim.popColor = COL_CHIPS;
            playSfx("chips1");
        }
        return;
    }

    if (!anim.finished) {
        anim.finished = true;
        anim.roundScore = anim.targetScore;
        anim.popLabel = "+" + formatNumber(anim.score);
        anim.popColor = COL_GOLD;
        playSfx("chips2");
        return;
    }

    // One brief beat after total score shows, then clear animation
    ui.scoringAnim = null;
    clampCursors(run);
    if (run.state === "ROUND_EVAL") {
        playSfx("win");
        playMusic("music1.wav");
    } else if (run.state === "GAME_OVER") {
        playSfx("crumple1");
    }
}

/**
 * Advance the card discard slide-out / deal-in animation by one frame.
 * @param {BalatroRun} run
 * @returns {void}
 */
export function stepDiscardAnimation(run) {
    const da = ui.discardAnim;
    if (!da) return;
    da.timer += 1;
    const spd = ui.gameSpeed || 1;
    const outDur = Math.max(4, Math.round(14 / spd));
    const inDur = Math.max(3, Math.round(10 / spd));

    if (da.phase === "out") {
        if (da.timer >= outDur) {
            da.phase = "in";
            da.timer = 0;
            playSfx("card1");
        }
    } else {
        if (da.timer >= inDur) {
            const earned = da.earnedDollars || 0;
            ui.discardAnim = null;
            clampCursors(run);
            if (earned > 0) {
                playSfx("coin1");
                showBanner("+$" + earned, COL_GOLD, 60);
            }
        }
    }
}

/**
 * Draw the compact in-table remaining deck summary grid when deck focus is active.
 * @param {BalatroRun} run
 * @returns {void}
 */
function drawQuickDeckPeek(run) {
    const stats = computeDeckStats(run, true);
    const deckTitle = locName(run.deckKey, run.deckDef ? run.deckDef.name : run.deckKey);
    const remStr =
        "Remaining: " +
        stats.remainingCount +
        "/" +
        stats.totalCount +
        (stats.hasFaceDown ? " (?)" : "") +
        (stats.base.stones > 0 ? "  |  Stones: " + stats.base.stones : "");

    drawBoxText(174, 112, 134, 20, deckTitle, 0.62, COL_GOLD, TEXT_ALIGN_LEFT, 2);
    drawBoxText(308, 112, 202, 20, remStr, 0.58, COL_WHITE, TEXT_ALIGN_CENTER, 2);
    drawBoxText(510, 112, 116, 20, "[X] View Deck", 0.56, COL_CHIPS, TEXT_ALIGN_RIGHT, 2);

    // Rank headers row
    drawBoxText(174, 134, 72, 30, "Suit / Rank", 0.48, COL_DIM, TEXT_ALIGN_LEFT, 2);
    const col0X = 250;
    const colW = 28;
    for (let c = 0; c < RANKS_DESC.length; c++) {
        const rId = RANKS_DESC[c];
        const cx = col0X + c * colW;
        if (c % 2 === 0) drawRect(cx, 134, colW - 1, 121, COL_HUD_WELL);
        drawBoxText(cx, 134, colW - 1, 15, RANK_SHORT_BY_ID[rId], 0.54, COL_GOLD, TEXT_ALIGN_CENTER, 1);
        const rTot = stats.base.rankCounts[rId] || 0;
        drawBoxText(cx, 149, colW - 1, 15, String(rTot), 0.52, rTot > 0 ? COL_WHITE : COL_DIM, TEXT_ALIGN_CENTER, 1);
    }

    // 4 Suit rows
    for (let s = 0; s < SUITS.length; s++) {
        const suit = SUITS[s];
        const ry = 167 + s * 22;
        const sCol = suitPanelTextColor(suit);
        if (s % 2 === 0) drawRect(174, ry, 452, 20, COL_INNER_PANEL);
        const sTot = stats.base.suitCounts[suit] || 0;
        drawBoxText(175, ry, 73, 20, suitFullName(suit) + " " + sTot, 0.52, sCol, TEXT_ALIGN_LEFT, 2);
        for (let c = 0; c < RANKS_DESC.length; c++) {
            const rId = RANKS_DESC[c];
            const cx = col0X + c * colW;
            const cnt = stats.base.suitRankCounts[suit][rId] || 0;
            drawBoxText(
                cx,
                ry,
                colW - 1,
                20,
                cnt > 0 ? String(cnt) : ".",
                0.52,
                cnt > 0 ? sCol : COL_DIM,
                TEXT_ALIGN_CENTER,
                1
            );
        }
    }
}

/**
 * Draw the main playing table screen (HUD, trays, inspector/play stage, hand, deck).
 * @param {BalatroRun} run
 * @returns {void}
 */
export function drawTableScreen(run) {
    const isBoss = !!(run.activeBlind && run.activeBlind.proto.isBoss);
    drawSwirlBackground(isBoss ? 2 : 1);
    drawLeftHud(run);
    const da = ui.discardAnim;
    const busyAnim = !!(ui.scoringAnim || da);
    drawTopTrays(run, busyAnim ? -1 : ui.focusZone);

    const anim = ui.scoringAnim;

    // Middle Felt Area (Play Stage / Inspector / Quick Deck Peek)
    drawPanel(168, 110, 464, 152, COL_FELT_TRAY, ui.focusZone === 3 && !busyAnim ? COL_GOLD : COL_DIM);

    if (anim) {
        drawBoxText(
            176,
            113,
            448,
            24,
            locName(anim.handType, anim.handType) + "  (Lv." + anim.level + ")",
            0.84,
            COL_GOLD,
            TEXT_ALIGN_CENTER,
            6
        );
        const pCards = anim.playedCards;
        const spacing = pCards.length <= 5 ? 64 : 52;
        const startX = Math.round(400 - (pCards.length * spacing - (spacing - 50)) / 2);
        for (let i = 0; i < pCards.length; i++) {
            drawPlayingCardSprite(pCards[i], run, startX + i * spacing, 143, 50, 68, false, true);
        }
        if (anim.popLabel) {
            drawRoundedBox(310, 220, 180, 28, COL_HUD_WELL, anim.popColor, true);
            drawBoxText(310, 220, 180, 28, anim.popLabel, 0.8, anim.popColor, TEXT_ALIGN_CENTER, 6);
        }
    } else if (da) {
        drawBoxText(176, 170, 448, 28, "DISCARDING...", 0.86, COL_MULT, TEXT_ALIGN_CENTER, 6);
    } else if (ui.focusZone === 3) {
        drawQuickDeckPeek(run);
    } else if (ui.focusZone === 1 && run.jokers[ui.jokerCursor]) {
        const j = run.jokers[ui.jokerCursor];
        if (j.flipped) {
            drawFittedText(180, 116, "Face Down Joker", 0.88, COL_GRAY, TEXT_ALIGN_LEFT, 244, 0.56);
            drawFittedText(618, 118, "Sell: $" + run.getJokerSellValue(j), 0.64, COL_GOLD, TEXT_ALIGN_RIGHT, 188, 0.46);
            drawWrappedTextFit(
                180,
                144,
                438,
                84,
                "Flipped face down by the Boss Blind. You can reorder with L2 or sell with L1.",
                0.68,
                0.48,
                COL_GRAY,
                TEXT_ALIGN_LEFT
            );
        } else {
            const rCol = RARITY_COLORS[(j.rarity || 1) - 1] || COL_CHIPS;
            drawFittedText(180, 116, locName(j.id, j.name), 0.88, COL_GOLD, TEXT_ALIGN_LEFT, 244, 0.56);
            const dynHint = getJokerDynamicHint(j, run);
            const modText = formatJokerModifiers(j);
            const badge = locRarityName(j.rarity) + "  |  Sell: $" + run.getJokerSellValue(j);
            drawFittedText(618, 118, badge, 0.64, rCol, TEXT_ALIGN_RIGHT, 188, 0.46);
            let desc = locDesc(j.id, run, [j.name]).join(" ");
            if (dynHint) desc += "  [" + dynHint + "]";
            if (modText) desc += "  (" + modText + ")";
            drawWrappedTextFit(180, 144, 438, 84, desc, 0.68, 0.46, COL_WHITE, TEXT_ALIGN_LEFT);
        }
        if (ui.reorderMode) {
            drawBoxText(
                176,
                232,
                448,
                24,
                "REORDER MODE: Left / Right moves Joker",
                0.66,
                COL_CHIPS,
                TEXT_ALIGN_CENTER,
                6
            );
        } else {
            drawBoxText(
                176,
                232,
                448,
                24,
                "[L1] Sell  |  [L2] Move  |  [Circle] Hand  |  [R2] View Deck",
                0.54,
                COL_GRAY,
                TEXT_ALIGN_CENTER,
                6
            );
        }
    } else if (ui.focusZone === 2 && run.consumables[ui.consCursor]) {
        const c = run.consumables[ui.consCursor];
        drawFittedText(
            180,
            116,
            locName(c.id, c.name) + (c.negative ? " (Negative)" : ""),
            0.88,
            COL_PURPLE,
            TEXT_ALIGN_LEFT,
            260,
            0.56
        );
        drawFittedText(
            618,
            118,
            "Sell: $" + run.getConsumableSellValue(c),
            0.66,
            COL_GOLD,
            TEXT_ALIGN_RIGHT,
            170,
            0.48
        );
        const desc = locDesc(c.id, run, [c.name]).join(" ");
        drawWrappedTextFit(180, 144, 438, 84, desc, 0.68, 0.48, COL_WHITE, TEXT_ALIGN_LEFT);
        const canNow = canUseConsumable(run, c.id, selectedHandIndices(run));
        drawBoxText(
            176,
            232,
            448,
            24,
            canNow.ok ? "[X] / [R1] Use  |  [L1] Sell" : canNow.reason || "Select target cards in hand first",
            0.6,
            canNow.ok ? COL_GREEN : COL_GRAY,
            TEXT_ALIGN_CENTER,
            6
        );
    } else {
        // Focused hand card + active Boss reminder if any
        if (run.activeBlind && run.activeBlind.proto.isBoss && !run.activeBlind.disabled) {
            const bp = run.activeBlind.proto;
            drawWrappedTextFit(
                400,
                118,
                444,
                34,
                locName(bp.id, bp.name) + ": " + locDesc(bp.id, run, [""]).join(" "),
                0.62,
                0.46,
                COL_MULT,
                TEXT_ALIGN_CENTER
            );
        }
        const card = run.hand[ui.handCursor];
        if (card) {
            drawFittedText(400, 152, formatCardTitle(card, false), 0.84, COL_WHITE, TEXT_ALIGN_CENTER, 444, 0.52);
            const effText = formatCardEffects(card, false);
            /** @type {string[]} */
            const extras = [];
            if (effText) extras.push(effText);
            if (card.permaBonus) extras.push("+" + card.permaBonus + " Bonus Chips");
            if (card.forcedSelection) extras.push("Forced Selection");
            if (extras.length > 0) {
                drawWrappedTextFit(400, 184, 440, 42, extras.join("  |  "), 0.62, 0.44, COL_CHIPS, TEXT_ALIGN_CENTER);
            }
        }
        if (ui.reorderMode) {
            drawBoxText(
                176,
                232,
                448,
                24,
                "REORDER MODE: Left / Right moves Card",
                0.66,
                COL_CHIPS,
                TEXT_ALIGN_CENTER,
                6
            );
        } else {
            drawBoxText(
                176,
                232,
                448,
                24,
                "[L1] Rank  |  [R1] Suit  |  [Select] Run Info  |  [R2] View Deck",
                0.54,
                COL_GRAY,
                TEXT_ALIGN_CENTER,
                6
            );
        }
    }

    // Bottom Hand Tray (168..548, y 268..406) — always displays Hand count & Selected count
    const selCnt = da ? 0 : selectedHandIndices(run).length;
    const effHandLim = run.effectiveHandSize ? run.effectiveHandSize() : run.handSize;
    const hTrayActive = !busyAnim && ui.focusZone === 0;
    drawPanel(168, 268, 380, 138, COL_FELT_TRAY, hTrayActive ? COL_GOLD : COL_DIM);

    drawBoxText(174, 271, 118, 18, "Hand " + run.hand.length + "/" + effHandLim, 0.6, COL_WHITE, TEXT_ALIGN_LEFT, 2);
    drawBoxText(
        294,
        271,
        128,
        18,
        "Selected: " + selCnt + "/5",
        0.6,
        selCnt > 0 ? COL_GOLD : COL_GRAY,
        TEXT_ALIGN_CENTER,
        2
    );
    drawBoxText(
        424,
        271,
        118,
        18,
        "Sort: " + (run.handSort === "rank" ? "Rank" : "Suit"),
        0.58,
        COL_GRAY,
        TEXT_ALIGN_RIGHT,
        2
    );

    const cardW = 50;
    const cardH = 68;
    const cy = 320;

    if (da && da.phase === "out") {
        const spd = ui.gameSpeed || 1;
        const outDur = Math.max(4, Math.round(14 / spd));
        const pLen = da.prevHand.length;
        const pSpan = pLen <= 1 ? 0 : Math.min(52, Math.floor((360 - cardW) / (pLen - 1)));
        const pTotalW = pLen > 0 ? (pLen - 1) * pSpan + cardW : 0;
        const pStartX = Math.round(358 - pTotalW / 2);
        let selOrder = 0;
        for (let i = 0; i < pLen; i++) {
            const snap = da.prevHand[i];
            const bx = pStartX + i * pSpan;
            if (!snap.selected) {
                snap.card.animY = 0;
                drawPlayingCardSprite(snap.card, run, bx, cy, cardW, cardH, false, false);
            } else {
                const stagger = selOrder * 1.4;
                selOrder++;
                const frac = Math.max(0, Math.min(1, (da.timer - stagger) / Math.max(2, outDur - 3)));
                const ease = frac * frac;
                const sx = Math.round(bx + ease * 260);
                const sy = Math.round(cy - 16 + ease * 26);
                snap.card.animY = 0;
                if (sx < 645) drawPlayingCardSprite(snap.card, run, sx, sy, cardW, cardH, false, false);
            }
        }
    } else {
        const hLen = run.hand.length;
        const hSpan = hLen <= 1 ? 0 : Math.min(52, Math.floor((360 - cardW) / (hLen - 1)));
        const totalHandW = hLen > 0 ? (hLen - 1) * hSpan + cardW : 0;
        const handStartX = Math.round(358 - totalHandW / 2);
        let inFrac = 1;
        if (da && da.phase === "in") {
            const inDur = Math.max(3, Math.round(10 / (ui.gameSpeed || 1)));
            const t = Math.min(1, da.timer / inDur);
            inFrac = 1 - Math.pow(1 - t, 2);
        }

        for (let i = 0; i < hLen; i++) {
            const card = run.hand[i];
            const targetAnimY = !da && card.selected ? -16 : hTrayActive && ui.handCursor === i ? -6 : 0;
            card.animY = (card.animY || 0) + (targetAnimY - (card.animY || 0)) * 0.35;
            let cx = handStartX + i * hSpan;
            let drawY = cy;
            if (da && da.phase === "in" && da.newUids[card.uid]) {
                cx = Math.round(567 + (cx - 567) * inFrac);
                drawY = Math.round(279 + (cy - 279) * inFrac);
            }
            const focused = hTrayActive && ui.handCursor === i;
            drawPlayingCardSprite(card, run, cx, drawY, cardW, cardH, false, false);
            if (focused) {
                const cY = Math.round(drawY + card.animY);
                const curCol = ui.reorderMode ? COL_CHIPS : COL_GOLD;
                drawRect(cx - 2, cY - 3, cardW + 4, 2, curCol);
                drawRect(cx - 2, cY + cardH + 1, cardW + 4, 2, curCol);
                drawText(cx + cardW / 2, 386, "^", 0.68, curCol, TEXT_ALIGN_CENTER);
            }
        }
    }

    // Bottom-Right Vanilla Deck Pile (554..632, y 268..406)
    const deckActive = !busyAnim && ui.focusZone === 3;
    drawPanel(554, 268, 78, 138, COL_FELT_TRAY, deckActive ? COL_GOLD : COL_DIM);
    drawRoundedBox(571, 275, 50, 68, COL_HUD_WELL, COL_DIM, true);
    drawRoundedBox(569, 277, 50, 68, COL_HUD_BOX, COL_GRAY, true);
    drawDeckBackSprite(run.deckKey, 567, 279, 50, 68);
    drawStakeChipSprite(run.stakeLevel, 601, 331, 18);
    drawBoxText(556, 351, 74, 22, run.deck.length + "/" + getFullDeckCount(run), 0.72, COL_WHITE, TEXT_ALIGN_CENTER, 2);
    drawBoxText(
        556,
        376,
        74,
        22,
        deckActive ? "[X] View" : "[R2] Deck",
        0.52,
        deckActive ? COL_GOLD : COL_GRAY,
        TEXT_ALIGN_CENTER,
        2
    );

    // Controls Bar (Official PlayStation Bindings)
    if (busyAnim) {
        drawBottomControlsBar([{ btn: "cross", label: "Skip Animation" }]);
    } else if (ui.focusZone === 0) {
        drawBottomControlsBar([
            { btn: "cross", label: "Select" },
            { btn: "circle", label: "Desel" },
            { btn: "square", label: "Play" },
            { btn: "triangle", label: "Discard" },
            { btn: "l1", label: "Rank" },
            { btn: "r1", label: "Suit" },
            { btn: "select", label: "Info" },
            { btn: "r2", label: "Deck" },
        ]);
    } else if (ui.focusZone === 3) {
        drawBottomControlsBar([
            { btn: "cross", label: "View Deck" },
            { btn: "circle", label: "Hand" },
            { btn: "select", label: "Run Info" },
            { btn: "r2", label: "Deck" },
        ]);
    } else {
        drawBottomControlsBar([
            ui.focusZone === 2 ? { btn: "cross", label: "Use" } : null,
            { btn: "l1", label: "Sell" },
            ui.focusZone === 2 ? { btn: "r1", label: "Use" } : null,
            ui.focusZone === 1 ? { btn: "l2", label: "Move" } : null,
            { btn: "circle", label: "Hand" },
            { btn: "select", label: "Info" },
            { btn: "r2", label: "Deck" },
        ]);
    }
}

/**
 * Handle controller input on the playing table screen.
 * @param {AthenaPad} pad
 * @param {BalatroRun} run
 * @param {NavAdapter} nav
 * @returns {void}
 */
export function handleTableInput(pad, run, nav) {
    clampCursors(run);

    if (ui.scoringAnim) {
        if (pad.justPressed(Pads.CROSS)) {
            ui.scoringAnim = null;
            clampCursors(run);
            playSfx("chips2");
        }
        return;
    }

    if (ui.discardAnim) {
        if (pad.justPressed(Pads.CROSS)) {
            const earned = ui.discardAnim.earnedDollars || 0;
            ui.discardAnim = null;
            clampCursors(run);
            playSfx("card1");
            if (earned > 0) showBanner("+$" + earned, COL_GOLD, 60);
        }
        return;
    }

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

    if (pad.justPressed(Pads.L1)) {
        if (ui.focusZone === 0) {
            run.sortHand("rank");
            playSfx("card1");
        } else if (ui.focusZone === 1 && run.jokers[ui.jokerCursor]) {
            const res = run.sellJoker(ui.jokerCursor);
            if (res.ok) {
                playSfx("coin1");
                clampCursors(run);
                if (run.jokers.length === 0) ui.focusZone = 0;
            } else {
                playSfx("cancel");
                showBanner(res.error || "Eternal Joker!", COL_MULT);
            }
        } else if (ui.focusZone === 2 && run.consumables[ui.consCursor]) {
            const res = run.sellConsumable(ui.consCursor);
            if (res.ok) {
                playSfx("coin1");
                clampCursors(run);
                if (run.consumables.length === 0) ui.focusZone = 0;
            } else {
                playSfx("cancel");
            }
        }
        return;
    }

    if (pad.justPressed(Pads.R1)) {
        if (ui.focusZone === 0) {
            run.sortHand("suit");
            playSfx("card1");
        } else if (ui.focusZone === 2 && run.consumables[ui.consCursor]) {
            const res = run.useConsumable(ui.consCursor, selectedHandIndices(run));
            if (res.ok) {
                playSfx("tarot1");
                clampCursors(run);
                if (run.consumables.length === 0) ui.focusZone = 0;
            } else {
                playSfx("cancel");
                showBanner(res.error || "Cannot use", COL_MULT);
            }
        }
        return;
    }

    if (pad.justPressed(Pads.L2)) {
        if (ui.focusZone === 0 || ui.focusZone === 1) {
            ui.reorderMode = !ui.reorderMode;
            playSfx("button");
        }
        return;
    }

    // 2D Spatial Navigation
    if (nav.up(pad)) {
        ui.reorderMode = false;
        if (ui.focusZone === 0) {
            if (run.jokers.length > 0) ui.focusZone = 1;
            else if (run.consumables.length > 0) ui.focusZone = 2;
        } else if (ui.focusZone === 3) {
            if (run.consumables.length > 0) ui.focusZone = 2;
            else if (run.jokers.length > 0) ui.focusZone = 1;
            else if (run.hand.length > 0) ui.focusZone = 0;
        }
        playSfx("card1");
    } else if (nav.down(pad)) {
        ui.reorderMode = false;
        if (ui.focusZone === 1 || ui.focusZone === 2) {
            ui.focusZone = run.hand.length > 0 ? 0 : 3;
        } else if (ui.focusZone === 0) {
            ui.focusZone = 3;
        }
        playSfx("card1");
    } else if (nav.left(pad)) {
        if (ui.focusZone === 3 && run.hand.length > 0) {
            ui.focusZone = 0;
            ui.handCursor = run.hand.length - 1;
            playSfx("card1");
        } else if (ui.focusZone === 0 && run.hand.length > 0) {
            if (ui.reorderMode && ui.handCursor > 0) {
                run.moveHandCard(ui.handCursor, ui.handCursor - 1);
                ui.handCursor -= 1;
                playSfx("cardSlide1");
            } else {
                ui.handCursor = (ui.handCursor - 1 + run.hand.length) % run.hand.length;
                playSfx("card1");
            }
        } else if (ui.focusZone === 1 && run.jokers.length > 0) {
            if (ui.reorderMode && ui.jokerCursor > 0) {
                if (run.moveJoker(ui.jokerCursor, ui.jokerCursor - 1)) {
                    ui.jokerCursor -= 1;
                    playSfx("cardSlide1");
                } else {
                    playSfx("cancel");
                }
            } else {
                ui.jokerCursor = (ui.jokerCursor - 1 + run.jokers.length) % run.jokers.length;
                playSfx("card1");
            }
        } else if (ui.focusZone === 2 && run.consumables.length > 0) {
            if (ui.consCursor > 0) {
                ui.consCursor -= 1;
            } else if (run.jokers.length > 0) {
                ui.focusZone = 1;
                ui.jokerCursor = run.jokers.length - 1;
            }
            playSfx("card1");
        }
    } else if (nav.right(pad)) {
        if (ui.focusZone === 0 && run.hand.length > 0) {
            if (ui.reorderMode && ui.handCursor < run.hand.length - 1) {
                run.moveHandCard(ui.handCursor, ui.handCursor + 1);
                ui.handCursor += 1;
                playSfx("cardSlide1");
            } else if (ui.handCursor < run.hand.length - 1) {
                ui.handCursor += 1;
                playSfx("card1");
            } else if (!ui.reorderMode) {
                ui.focusZone = 3;
                playSfx("card1");
            }
        } else if (ui.focusZone === 1 && run.jokers.length > 0) {
            if (ui.reorderMode && ui.jokerCursor < run.jokers.length - 1) {
                if (run.moveJoker(ui.jokerCursor, ui.jokerCursor + 1)) {
                    ui.jokerCursor += 1;
                    playSfx("cardSlide1");
                } else {
                    playSfx("cancel");
                }
            } else if (ui.jokerCursor < run.jokers.length - 1) {
                ui.jokerCursor += 1;
                playSfx("card1");
            } else if (!ui.reorderMode && run.consumables.length > 0) {
                ui.focusZone = 2;
                ui.consCursor = 0;
                playSfx("card1");
            }
        } else if (ui.focusZone === 2 && run.consumables.length > 0) {
            ui.consCursor = (ui.consCursor + 1) % run.consumables.length;
            playSfx("card1");
        }
    } else if (pad.justPressed(Pads.CROSS)) {
        if (ui.focusZone === 3) {
            openDeckViewModal();
        } else if (ui.focusZone === 0 && run.hand[ui.handCursor]) {
            const c = run.hand[ui.handCursor];
            if (c.forcedSelection) {
                playSfx("cancel");
                showBanner("Forced by Boss!", COL_MULT);
            } else if (c.selected) {
                c.selected = false;
                playSfx("card1");
            } else if (selectedHandIndices(run).length < 5) {
                c.selected = true;
                playSfx("card1");
            } else {
                playSfx("cancel");
                showBanner("Max 5 cards!", COL_MULT);
            }
        } else if (ui.focusZone === 2 && run.consumables[ui.consCursor]) {
            const res = run.useConsumable(ui.consCursor, selectedHandIndices(run));
            if (res.ok) {
                playSfx("tarot1");
                clampCursors(run);
                if (run.consumables.length === 0) ui.focusZone = 0;
            } else {
                playSfx("cancel");
                showBanner(res.error || "Cannot use", COL_MULT);
            }
        }
    } else if (pad.justPressed(Pads.CIRCLE)) {
        ui.reorderMode = false;
        if (ui.focusZone === 0) {
            let cleared = false;
            for (let i = 0; i < run.hand.length; i++) {
                if (run.hand[i].selected && !run.hand[i].forcedSelection) {
                    run.hand[i].selected = false;
                    cleared = true;
                }
            }
            playSfx(cleared ? "card1" : "highlight1");
        } else {
            ui.focusZone = 0;
            playSfx("card1");
        }
    } else if (pad.justPressed(Pads.SQUARE)) {
        // Official PlayStation binding: Square = Play Hand
        const prevChips = run.chips;
        const res = run.playSelectedHand();
        if (res.ok) {
            playSfx("cardFan2");
            ui.reorderMode = false;
            startScoringAnimation(res, prevChips);
        } else {
            playSfx("cancel");
            showBanner(res.error || "Select 1-5 cards!", COL_MULT);
        }
    } else if (pad.justPressed(Pads.TRIANGLE)) {
        // Official PlayStation binding: Triangle = Discard (with animated slide)
        const prevHand = run.hand.map((c, idx) => ({ uid: c.uid, card: c, idx, selected: !!c.selected }));
        const res = run.discardSelectedCards();
        if (res.ok) {
            playSfx("cardSlide1");
            ui.reorderMode = false;
            /** @type {Record<number, boolean>} */
            const keptUids = Object.create(null);
            for (let i = 0; i < prevHand.length; i++) {
                if (!prevHand[i].selected) keptUids[prevHand[i].uid] = true;
            }
            /** @type {Record<number, boolean>} */
            const newUids = Object.create(null);
            for (let i = 0; i < run.hand.length; i++) {
                if (!keptUids[run.hand[i].uid]) newUids[run.hand[i].uid] = true;
            }
            ui.discardAnim = {
                phase: "out",
                timer: 0,
                prevHand,
                newUids,
                earnedDollars: res.earnedDollars || 0,
            };
            clampCursors(run);
        } else {
            playSfx("cancel");
            showBanner(res.error || "Cannot discard!", COL_MULT);
        }
    }
}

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

// =========================================================================
// 5. Shop Screen
// =========================================================================

/**
 * Describe the currently focused item in the Shop inspector footer.
 * @param {BalatroRun} run
 * @returns {{ name: string; badge: string; desc: string }}
 */
function getShopFocusedDescription(run) {
    if (!run || !run.shop) return { name: "", badge: "", desc: "" };
    if (ui.shopFocus === 0 && run.shop.jokers[ui.shopCardCursor]) {
        const entry = run.shop.jokers[ui.shopCardCursor];
        if (entry.shopType === "PlayingCard") {
            const effText = formatCardEffects(entry.item, true);
            return {
                name: formatCardTitle(entry.item, true),
                badge: "Playing Card  |  $" + run.getShopItemCost(entry),
                desc: effText ? effText : "Adds this playing card to your full deck.",
            };
        }
        if (entry.shopType === "Joker") {
            const dyn = getJokerDynamicHint(entry.item, run);
            const modText = formatJokerModifiers(entry.item);
            let desc = locDesc(entry.item.id, run, [entry.item.name]).join(" ");
            if (dyn) desc += "  [" + dyn + "]";
            if (modText) desc += "  (" + modText + ")";
            return {
                name: locName(entry.item.id, entry.item.name),
                badge: locRarityName(entry.item.rarity) + "  |  $" + run.getShopItemCost(entry),
                desc,
            };
        }
        const desc = locDesc(entry.item.id, run, [entry.item.name]).join(" ");
        return {
            name: locName(entry.item.id, entry.item.name),
            badge: entry.item.set + "  |  $" + run.getShopItemCost(entry),
            desc,
        };
    }
    if (ui.shopFocus === 1 && run.shop.vouchers[ui.shopVoucherCursor]) {
        const v = VOUCHER_BY_ID[run.shop.vouchers[ui.shopVoucherCursor].id];
        if (v) {
            return {
                name: locName(v.id, v.name),
                badge: "Voucher  |  $" + run.getVoucherCost(v.id),
                desc: locDesc(v.id, run, [v.name]).join(" "),
            };
        }
    }
    if (ui.shopFocus === 2 && run.shop.packs[ui.shopPackCursor]) {
        const pk = run.shop.packs[ui.shopPackCursor];
        const cost = run.getPackCost(pk);
        return {
            name: locName(pk.id, pk.name),
            badge: (cost === 0 ? "FREE" : "$" + cost) + (pk.used ? " (Opened)" : ""),
            desc: locDesc(pk.id, run, [pk.name]).join(" "),
        };
    }
    if (ui.shopFocus === 3 && run.jokers[ui.jokerCursor]) {
        const j = run.jokers[ui.jokerCursor];
        if (j.flipped) {
            return {
                name: "Face Down Joker",
                badge: "Sell: $" + run.getJokerSellValue(j),
                desc: "Flipped face down by Boss Blind.",
            };
        }
        const dyn = getJokerDynamicHint(j, run);
        const modText = formatJokerModifiers(j);
        let desc = locDesc(j.id, run, [j.name]).join(" ");
        if (dyn) desc += "  [" + dyn + "]";
        if (modText) desc += "  (" + modText + ")";
        return {
            name: locName(j.id, j.name),
            badge: "Sell: $" + run.getJokerSellValue(j),
            desc,
        };
    }
    if (ui.shopFocus === 4 && run.consumables[ui.consCursor]) {
        const c = run.consumables[ui.consCursor];
        return {
            name: locName(c.id, c.name) + (c.negative ? " (Negative)" : ""),
            badge: "Sell: $" + run.getConsumableSellValue(c),
            desc: locDesc(c.id, run, [c.name]).join(" "),
        };
    }
    return { name: "Shop", badge: "", desc: "Buy Jokers, Vouchers, or Booster Packs." };
}

/**
 * Draw the Shop screen (cards, multi-voucher slot, booster packs, and inspector).
 * @param {BalatroRun} run
 * @returns {void}
 */
export function drawShopScreen(run) {
    drawSwirlBackground(0);
    drawLeftHud(run);

    // Highlight owned Jokers or Consumables when shopFocus === 3 or 4 without mutating ui.focusZone
    drawTopTrays(run, ui.shopFocus === 3 ? 1 : ui.shopFocus === 4 ? 2 : -1);

    const shop = run.shop;
    drawPanel(168, 110, 464, 296, COL_DARK_PANEL, COL_GOLD);

    // Shop Header + Reroll & Next Round indicator (Official PS2 mapping)
    drawBoxText(176, 114, 102, 24, "SHOP", 0.9, COL_GOLD, TEXT_ALIGN_LEFT, 4);
    const rrLabel = run.rerollCost === 0 ? "[Sq] Reroll FREE" : "[Sq] Reroll $" + run.rerollCost;
    drawRoundedBox(282, 114, 174, 24, COL_GREEN, run.canRerollShop() ? COL_WHITE : COL_DIM, true);
    drawBoxText(282, 114, 174, 24, rrLabel, 0.64, COL_WHITE, TEXT_ALIGN_CENTER, 6);

    drawRoundedBox(462, 114, 158, 24, COL_MULT, COL_WHITE, true);
    drawBoxText(462, 114, 158, 24, "[Tri] Next Round", 0.64, COL_WHITE, TEXT_ALIGN_CENTER, 6);

    // Row 0: Shop Cards (texture-batched: focus boxes -> Jokers -> Consumables -> PlayingCards -> prices)
    drawRoundedBox(176, 142, 448, 94, COL_INNER_PANEL, ui.shopFocus === 0 ? COL_GOLD : COL_DIM, true);
    if (shop) {
        const sCount = shop.jokers.length;
        for (let i = 0; i < sCount; i++) {
            const sx = 194 + i * 96;
            const sy = 148;
            if (ui.shopFocus === 0 && ui.shopCardCursor === i) {
                drawRoundedBox(sx - 4, sy - 4, 52, 86, COL_HUD_BOX, COL_GOLD, true);
            }
        }
        /** @type {readonly ("Joker" | "Consumable" | "PlayingCard")[]} */
        const typeOrder = ["Joker", "Consumable", "PlayingCard"];
        for (let t = 0; t < typeOrder.length; t++) {
            const targetType = typeOrder[t];
            for (let i = 0; i < sCount; i++) {
                const entry = shop.jokers[i];
                if (entry.shopType !== targetType) continue;
                const sx = 194 + i * 96;
                const sy = 148;
                if (entry.shopType === "Joker") drawJokerSprite(entry.item, sx, sy, 44, 60, { deckKey: run.deckKey });
                else if (entry.shopType === "Consumable") drawConsumableSprite(entry.item, sx + 1, sy, 42, 58);
                else drawPlayingCardSprite(entry.item, run, sx, sy, 44, 58, false, true);
            }
        }
        for (let i = 0; i < sCount; i++) {
            const entry = shop.jokers[i];
            const sx = 194 + i * 96;
            const sy = 148;
            const price = run.getShopItemCost(entry);
            drawRoundedBox(sx + 1, sy + 62, 42, 17, COL_HUD_WELL, COL_GOLD, true);
            drawBoxText(
                sx + 1,
                sy + 62,
                42,
                17,
                price === 0 ? "FREE" : "$" + price,
                0.58,
                COL_GOLD,
                TEXT_ALIGN_CENTER,
                2
            );
        }
        if (sCount === 0) {
            drawBoxText(176, 142, 448, 94, "Shop shelf empty", 0.7, COL_DIM, TEXT_ALIGN_CENTER, 10);
        }
    }

    // Bottom Left: Vouchers (ui.shopFocus === 1) — supports 1 or multiple vouchers cleanly
    const vCount = shop ? shop.vouchers.length : 0;
    drawRoundedBox(176, 240, 158, 96, COL_INNER_PANEL, ui.shopFocus === 1 ? COL_GOLD : COL_DIM, true);
    drawBoxText(
        176,
        242,
        158,
        16,
        vCount > 1 ? "Vouchers" : "Voucher",
        0.6,
        ui.shopFocus === 1 ? COL_GOLD : COL_GRAY,
        TEXT_ALIGN_CENTER,
        4
    );
    if (shop && vCount > 0) {
        const vW = vCount <= 1 ? 38 : vCount === 2 ? 36 : 32;
        const vH = 50;
        const vSpacing = vCount <= 1 ? 0 : vCount === 2 ? 56 : Math.max(22, Math.floor((144 - vW) / (vCount - 1)));
        const totalVW = (vCount - 1) * vSpacing + vW;
        const vStartX = Math.round(255 - totalVW / 2);

        for (let i = 0; i < vCount; i++) {
            const vx = vStartX + i * vSpacing;
            if (ui.shopFocus === 1 && ui.shopVoucherCursor === i) {
                drawRoundedBox(vx - 4, 257, vW + 8, 74, COL_HUD_BOX, COL_GOLD, true);
            }
        }
        for (let i = 0; i < vCount; i++) {
            const vo = shop.vouchers[i];
            const vDef = VOUCHER_BY_ID[vo.id];
            if (!vDef) continue;
            const vx = vStartX + i * vSpacing;
            drawVoucherSprite(vDef, vx, 260, vW, vH);
            const vc = run.getVoucherCost(vDef.id);
            drawRoundedBox(vx - 3, 312, vW + 6, 17, COL_HUD_WELL, COL_GOLD, true);
            drawBoxText(vx - 3, 312, vW + 6, 17, vc === 0 ? "FREE" : "$" + vc, 0.58, COL_GOLD, TEXT_ALIGN_CENTER, 2);
        }
    } else {
        drawBoxText(176, 268, 158, 52, "Sold Out", 0.64, COL_DIM, TEXT_ALIGN_CENTER, 4);
    }

    // Bottom Right: Booster Packs (ui.shopFocus === 2)
    drawRoundedBox(340, 240, 284, 96, COL_INNER_PANEL, ui.shopFocus === 2 ? COL_GOLD : COL_DIM, true);
    drawBoxText(
        340,
        242,
        284,
        16,
        "Booster Packs",
        0.6,
        ui.shopFocus === 2 ? COL_GOLD : COL_GRAY,
        TEXT_ALIGN_CENTER,
        4
    );
    if (shop) {
        const pCount = shop.packs.length;
        const pW = 40;
        const pSpacing = pCount <= 1 ? 0 : Math.min(100, Math.floor((240 - pW) / (pCount - 1)));
        const totalPW = pCount > 0 ? (pCount - 1) * pSpacing + pW : 0;
        const pStartX = Math.round(482 - totalPW / 2);

        for (let i = 0; i < pCount; i++) {
            const pk = shop.packs[i];
            const px = pStartX + i * pSpacing;
            const py = 260;
            const focused = ui.shopFocus === 2 && ui.shopPackCursor === i;
            if (focused) drawRoundedBox(px - 5, py - 3, 50, 74, COL_HUD_BOX, COL_GOLD, true);
            if (!pk.used) {
                drawBoosterSprite(pk, px, py, 40, 50);
                const pc = run.getPackCost(pk);
                drawRoundedBox(px - 2, py + 52, 44, 17, COL_HUD_WELL, COL_GOLD, true);
                drawBoxText(
                    px - 2,
                    py + 52,
                    44,
                    17,
                    pc === 0 ? "FREE" : "$" + pc,
                    0.58,
                    COL_GOLD,
                    TEXT_ALIGN_CENTER,
                    2
                );
            } else {
                drawRoundedBox(px, py, 40, 50, COL_HUD_WELL, COL_SLOT_DASH, true);
                drawBoxText(px, py, 40, 50, "Empty", 0.52, COL_DIM, TEXT_ALIGN_CENTER, 2);
            }
        }
    }

    // Description footer inside Shop
    const info = getShopFocusedDescription(run);
    drawRoundedBox(176, 340, 448, 60, COL_HUD_WELL, COL_DIM, true);
    drawFittedText(184, 342, info.name, 0.7, COL_GOLD, TEXT_ALIGN_LEFT, 270, 0.5);
    drawFittedText(616, 343, info.badge, 0.62, COL_CHIPS, TEXT_ALIGN_RIGHT, 154, 0.46);
    drawWrappedTextFit(184, 365, 432, 30, info.desc, 0.62, 0.46, COL_WHITE, TEXT_ALIGN_LEFT);

    const focusedEntry = ui.shopFocus === 0 && shop ? shop.jokers[ui.shopCardCursor] : null;
    const canBuyUse =
        focusedEntry && focusedEntry.shopType === "Consumable" && consumableHasAnyUse(run, focusedEntry.item.id);
    const selling = ui.shopFocus === 3 || ui.shopFocus === 4;

    drawBottomControlsBar([
        {
            btn: "cross",
            label: ui.shopFocus === 2 ? "Open" : ui.shopFocus === 1 ? "Redeem" : ui.shopFocus === 4 ? "Use" : "Buy",
        },
        canBuyUse ? { btn: "l1", label: "Buy & Use" } : selling ? { btn: "l1", label: "Sell" } : null,
        { btn: "square", label: "Reroll" },
        { btn: "triangle", label: "Next" },
        selling ? { btn: "circle", label: "Shop" } : null,
        { btn: "select", label: "Info" },
        { btn: "r2", label: "Deck" },
    ]);
}

/**
 * Handle controller input on the Shop screen.
 * @param {AthenaPad} pad
 * @param {BalatroRun} run
 * @param {NavAdapter} nav
 * @returns {void}
 */
export function handleShopInput(pad, run, nav) {
    clampCursors(run);
    const shop = run.shop;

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

    if (pad.justPressed(Pads.L2)) {
        if (ui.shopFocus === 3 && run.jokers.length > 1) {
            ui.reorderMode = !ui.reorderMode;
            playSfx("button");
        }
        return;
    }

    // 2D Spatial Shop D-Pad Navigation
    if (nav.up(pad)) {
        ui.reorderMode = false;
        if (ui.shopFocus === 1 || ui.shopFocus === 2) {
            const prevFocus = ui.shopFocus;
            if (shop && shop.jokers.length > 0) {
                ui.shopFocus = 0;
                ui.shopCardCursor = prevFocus === 1 ? 0 : Math.min(shop.jokers.length - 1, ui.shopCardCursor);
            } else if (run.jokers.length > 0) {
                ui.shopFocus = 3;
            } else if (run.consumables.length > 0) {
                ui.shopFocus = 4;
            }
        } else if (ui.shopFocus === 0) {
            if (run.jokers.length > 0) ui.shopFocus = 3;
            else if (run.consumables.length > 0) ui.shopFocus = 4;
        }
        playSfx("card1");
    } else if (nav.down(pad)) {
        ui.reorderMode = false;
        if (ui.shopFocus === 3 || ui.shopFocus === 4) {
            if (shop && shop.jokers.length > 0) ui.shopFocus = 0;
            else ui.shopFocus = ui.shopFocus === 3 && shop && shop.vouchers.length > 0 ? 1 : 2;
        } else if (ui.shopFocus === 0) {
            ui.shopFocus = ui.shopCardCursor === 0 && shop && shop.vouchers.length > 0 ? 1 : 2;
        }
        playSfx("card1");
    } else if (nav.left(pad)) {
        if (ui.shopFocus === 0 && shop && shop.jokers.length > 0) {
            ui.shopCardCursor = (ui.shopCardCursor - 1 + shop.jokers.length) % shop.jokers.length;
        } else if (ui.shopFocus === 1) {
            if (shop && ui.shopVoucherCursor > 0) {
                ui.shopVoucherCursor -= 1;
            }
        } else if (ui.shopFocus === 2) {
            if (ui.shopPackCursor > 0) {
                ui.shopPackCursor -= 1;
            } else {
                ui.shopFocus = 1;
                ui.shopVoucherCursor = shop && shop.vouchers.length > 0 ? shop.vouchers.length - 1 : 0;
            }
        } else if (ui.shopFocus === 3 && run.jokers.length > 0) {
            if (ui.reorderMode && ui.jokerCursor > 0) {
                if (run.moveJoker(ui.jokerCursor, ui.jokerCursor - 1)) {
                    ui.jokerCursor -= 1;
                    playSfx("cardSlide1");
                } else {
                    playSfx("cancel");
                }
                return;
            }
            ui.jokerCursor = (ui.jokerCursor - 1 + run.jokers.length) % run.jokers.length;
        } else if (ui.shopFocus === 4 && run.consumables.length > 0) {
            if (ui.consCursor > 0) {
                ui.consCursor -= 1;
            } else if (run.jokers.length > 0) {
                ui.shopFocus = 3;
                ui.jokerCursor = run.jokers.length - 1;
            }
        }
        playSfx("card1");
    } else if (nav.right(pad)) {
        if (ui.shopFocus === 0 && shop && shop.jokers.length > 0) {
            ui.shopCardCursor = (ui.shopCardCursor + 1) % shop.jokers.length;
        } else if (ui.shopFocus === 1) {
            if (shop && ui.shopVoucherCursor < shop.vouchers.length - 1) {
                ui.shopVoucherCursor += 1;
            } else {
                ui.shopFocus = 2;
                ui.shopPackCursor = 0;
            }
        } else if (ui.shopFocus === 2 && shop && shop.packs.length > 0) {
            if (ui.shopPackCursor < shop.packs.length - 1) {
                ui.shopPackCursor += 1;
            } else {
                ui.shopFocus = 1;
                ui.shopVoucherCursor = 0;
            }
        } else if (ui.shopFocus === 3 && run.jokers.length > 0) {
            if (ui.reorderMode && ui.jokerCursor < run.jokers.length - 1) {
                if (run.moveJoker(ui.jokerCursor, ui.jokerCursor + 1)) {
                    ui.jokerCursor += 1;
                    playSfx("cardSlide1");
                } else {
                    playSfx("cancel");
                }
                return;
            }
            if (ui.jokerCursor < run.jokers.length - 1) {
                ui.jokerCursor += 1;
            } else if (run.consumables.length > 0) {
                ui.shopFocus = 4;
                ui.consCursor = 0;
            }
        } else if (ui.shopFocus === 4 && run.consumables.length > 0) {
            ui.consCursor = (ui.consCursor + 1) % run.consumables.length;
        }
        playSfx("card1");
    } else if (pad.justPressed(Pads.CROSS) || pad.justPressed(Pads.R1)) {
        if (ui.shopFocus === 0) {
            const res = run.buyShopItem(ui.shopCardCursor, false, []);
            if (res.ok) {
                playSfx("coin1");
                clampCursors(run);
            } else {
                playSfx("cancel");
                showBanner(res.error || "Cannot buy", COL_MULT);
            }
        } else if (ui.shopFocus === 1) {
            const res = run.redeemVoucher(ui.shopVoucherCursor);
            if (res.ok) {
                playSfx("polychrome1");
                clampCursors(run);
                showBanner("Voucher Redeemed!", COL_GOLD);
            } else {
                playSfx("cancel");
                showBanner(res.error || "Cannot redeem", COL_MULT);
            }
        } else if (ui.shopFocus === 2) {
            const res = run.buyPack(ui.shopPackCursor);
            if (res.ok) {
                playSfx("paper1");
                ui.packFocus = 0;
                ui.packCursor = 0;
                clampCursors(run);
            } else {
                playSfx("cancel");
                showBanner(res.error || "Cannot open pack", COL_MULT);
            }
        } else if (ui.shopFocus === 4 && run.consumables[ui.consCursor]) {
            const res = run.useConsumable(ui.consCursor, []);
            if (res.ok) {
                playSfx("tarot1");
                clampCursors(run);
            } else {
                playSfx("cancel");
                showBanner(res.error || "Requires cards in hand", COL_MULT);
            }
        }
    } else if (pad.justPressed(Pads.L1)) {
        // Official PlayStation binding: L1 = Buy & Use (Shop Consumable) or Sell (Owned Joker/Consumable)
        if (ui.shopFocus === 0) {
            const res = run.buyShopItem(ui.shopCardCursor, true, []);
            if (res.ok) {
                playSfx("tarot1");
                clampCursors(run);
            } else {
                playSfx("cancel");
                showBanner(res.error || "Cannot buy & use", COL_MULT);
            }
        } else if (ui.shopFocus === 3 && run.jokers[ui.jokerCursor]) {
            const res = run.sellJoker(ui.jokerCursor);
            if (res.ok) {
                playSfx("coin1");
                clampCursors(run);
                if (run.jokers.length === 0) ui.shopFocus = 0;
            } else {
                playSfx("cancel");
                showBanner(res.error || "Eternal!", COL_MULT);
            }
        } else if (ui.shopFocus === 4 && run.consumables[ui.consCursor]) {
            const res = run.sellConsumable(ui.consCursor);
            if (res.ok) {
                playSfx("coin1");
                clampCursors(run);
                if (run.consumables.length === 0) ui.shopFocus = 0;
            } else {
                playSfx("cancel");
            }
        }
    } else if (pad.justPressed(Pads.SQUARE)) {
        // Official PlayStation binding: Square = Reroll
        const res = run.rerollShop();
        if (res.ok) {
            playSfx("other1");
            clampCursors(run);
        } else {
            playSfx("cancel");
            showBanner(res.error || "Not enough money!", COL_MULT);
        }
    } else if (pad.justPressed(Pads.CIRCLE)) {
        ui.reorderMode = false;
        if (ui.shopFocus === 3 || ui.shopFocus === 4) {
            ui.shopFocus = 0;
            playSfx("card1");
        }
    } else if (pad.justPressed(Pads.TRIANGLE)) {
        // Official PlayStation binding: Triangle = Next Round
        ui.reorderMode = false;
        const res = run.leaveShop();
        if (res.ok) {
            playSfx("whoosh");
            clampCursors(run);
        } else {
            playSfx("cancel");
        }
    }
}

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

// =========================================================================
// 7. Full View Deck Modal (Vanilla Remaining / Full Deck parity) & Run Info
// =========================================================================

/**
 * Resolve mini-card background fill color in View Deck.
 * @param {Card} card
 * @param {boolean} bright
 * @returns {AthenaColor}
 */
function miniCardBgCol(card, bright) {
    if (!bright) return COL_CARD_PLAYED_BG;
    if (card.enhancement === "m_stone") return COL_ENH_STONE;
    if (card.enhancement === "m_glass") return COL_ENH_GLASS;
    if (card.enhancement === "m_steel") return COL_ENH_STEEL;
    if (card.enhancement === "m_gold") return COL_ENH_GOLD_BG;
    return COL_CARD_WHITE;
}

/**
 * Resolve enhancement highlight color for mini-cards in View Deck.
 * @param {Enhancement | null | undefined} enh
 * @returns {AthenaColor | null}
 */
function miniCardEnhCol(enh) {
    if (!enh) return null;
    switch (enh) {
        case "m_bonus":
            return COL_CHIPS;
        case "m_mult":
            return COL_MULT;
        case "m_wild":
            return COL_GREEN;
        case "m_glass":
            return COL_ENH_GLASS;
        case "m_steel":
            return COL_ENH_STEEL;
        case "m_stone":
            return COL_ENH_STONE;
        case "m_gold":
            return COL_GOLD;
        case "m_lucky":
            return COL_ORANGE;
        default:
            return assertNever(enh);
    }
}

/**
 * Resolve mini-card border color based on edition or enhancement.
 * @param {Card} card
 * @param {boolean} bright
 * @returns {AthenaColor}
 */
function miniCardBorderCol(card, bright) {
    if (!bright) return COL_DIM;
    if (card.edition === "foil") return COL_CHIPS;
    if (card.edition === "holo") return COL_MULT;
    if (card.edition === "polychrome") return COL_GOLD;
    return miniCardEnhCol(card.enhancement) || COL_GRAY;
}

/**
 * Resolve seal indicator color for mini-cards in View Deck.
 * @param {Seal | null | undefined} seal
 * @returns {AthenaColor | null}
 */
function miniCardSealCol(seal) {
    if (!seal) return null;
    switch (seal) {
        case "Gold":
            return COL_GOLD;
        case "Red":
            return COL_MULT;
        case "Blue":
            return COL_CHIPS;
        case "Purple":
            return COL_PURPLE;
        default:
            return assertNever(seal);
    }
}

/**
 * Draw the View Deck modal overlay.
 * @param {BalatroRun} run
 * @returns {void}
 */
export function drawDeckViewModal(run) {
    drawRect(0, 0, 640, 448, COL_MODAL_SCRIM);
    drawPanel(20, 12, 600, 396, COL_DARK_PANEL, COL_GOLD);

    const remainingOnly = ui.deckViewTab === 0;
    const stats = computeDeckStats(run, remainingOnly);

    // Header: active Deck Back sprite + Stake Chip + Name + Vanilla Tabs
    drawDeckBackSprite(run.deckKey, 30, 16, 22, 30);
    drawStakeChipSprite(run.stakeLevel, 44, 34, 13);

    const deckTitle = run.challengeId
        ? locName(run.challengeId, run.challengeDef ? run.challengeDef.name : run.challengeId)
        : locName(run.deckKey, run.deckDef ? run.deckDef.name : run.deckKey);
    const countSuffix = "  (" + stats.remainingCount + "/" + stats.totalCount + (stats.hasFaceDown ? "?" : "") + ")";
    drawBoxText(60, 15, 272, 32, deckTitle + countSuffix, 0.76, COL_GOLD, TEXT_ALIGN_LEFT, 2);

    const tabLabels = ["Remaining", "Full Deck"];
    for (let t = 0; t < 2; t++) {
        const tx = t === 0 ? 338 : 472;
        const tw = t === 0 ? 128 : 138;
        const active = ui.deckViewTab === t;
        drawRoundedBox(tx, 18, tw, 26, active ? COL_GOLD : COL_INNER_PANEL, active ? COL_WHITE : COL_DIM, true);
        drawBoxText(tx, 18, tw, 26, tabLabels[t], 0.62, active ? COL_BLACK : COL_GRAY, TEXT_ALIGN_CENTER, 4);
    }

    // Col 1: Left Summary Stats Column (x=28, w=146)
    drawRoundedBox(28, 52, 146, 346, COL_INNER_PANEL, COL_DIM, true);
    drawBoxText(
        31,
        55,
        140,
        18,
        stats.effectiveDiffers ? "Base Cards (Eff.)" : "Base Cards",
        0.54,
        stats.effectiveDiffers ? COL_CHIPS : COL_GOLD,
        TEXT_ALIGN_CENTER,
        2
    );

    /**
     * @param {number} bVal
     * @param {number} eVal
     * @returns {string}
     */
    const fmtStat = (bVal, eVal) => (stats.effectiveDiffers && bVal !== eVal ? bVal + "(" + eVal + ")" : String(bVal));

    const catRows = [
        { label: "Aces", val: fmtStat(stats.base.aces, stats.eff.aces), col: COL_WHITE },
        { label: "Face Cards", val: fmtStat(stats.base.faceCards, stats.eff.faceCards), col: COL_WHITE },
        { label: "Numbered", val: fmtStat(stats.base.numberedCards, stats.eff.numberedCards), col: COL_WHITE },
    ];
    for (let i = 0; i < catRows.length; i++) {
        const ry = 76 + i * 22;
        drawRoundedBox(32, ry, 138, 20, COL_HUD_WELL, COL_DIM, true);
        drawBoxText(35, ry, 92, 20, catRows[i].label, 0.5, COL_GRAY, TEXT_ALIGN_LEFT, 2);
        drawBoxText(124, ry, 44, 20, catRows[i].val, 0.54, catRows[i].col, TEXT_ALIGN_RIGHT, 2);
    }

    drawRect(34, 144, 134, 1, COL_DIM);

    for (let s = 0; s < SUITS.length; s++) {
        const suit = SUITS[s];
        const ry = 148 + s * 22;
        const sCol = suitPanelTextColor(suit);
        drawRoundedBox(32, ry, 138, 20, COL_HUD_WELL, COL_DIM, true);
        drawBoxText(35, ry, 86, 20, suitFullName(suit), 0.52, sCol, TEXT_ALIGN_LEFT, 2);
        drawBoxText(
            120,
            ry,
            48,
            20,
            fmtStat(stats.base.suitCounts[suit], stats.eff.suitCounts[suit]),
            0.56,
            sCol,
            TEXT_ALIGN_RIGHT,
            2
        );
    }

    if (stats.base.stones > 0) {
        drawRoundedBox(32, 238, 138, 20, COL_HUD_WELL, COL_ENH_STONE, true);
        drawBoxText(35, 238, 86, 20, "Stones", 0.52, COL_WHITE, TEXT_ALIGN_LEFT, 2);
        drawBoxText(120, 238, 48, 20, String(stats.base.stones), 0.56, COL_WHITE, TEXT_ALIGN_RIGHT, 2);
    }

    // Bottom Pile Breakdown Box
    drawRoundedBox(32, 294, 138, 98, COL_HUD_BOX, COL_DIM, true);
    const pileRows = [
        { label: "Remaining", val: run.deck.length, col: COL_CHIPS },
        { label: "In Hand", val: run.hand.length, col: COL_WHITE },
        { label: "Discard", val: run.discardPile.length, col: COL_GRAY },
        { label: "Destroyed", val: run.destroyedCards.length, col: COL_MULT },
    ];
    for (let p = 0; p < pileRows.length; p++) {
        const py = 298 + p * 23;
        drawBoxText(36, py, 92, 20, pileRows[p].label, 0.52, pileRows[p].col, TEXT_ALIGN_LEFT, 2);
        drawBoxText(126, py, 40, 20, String(pileRows[p].val), 0.56, pileRows[p].col, TEXT_ALIGN_RIGHT, 2);
    }

    // Col 2: Dedicated Glanceable Per-Rank Tally Column (A, K, Q, J, 10..2) (x=178, w=68)
    drawRoundedBox(178, 52, 68, 346, COL_INNER_PANEL, COL_DIM, true);
    drawBoxText(180, 53, 64, 15, "Ranks", 0.48, COL_GOLD, TEXT_ALIGN_CENTER, 1);
    for (let i = 0; i < RANKS_DESC.length; i++) {
        const rId = RANKS_DESC[i];
        const ry = 69 + i * 25;
        const cnt = stats.base.rankCounts[rId] || 0;
        const cntCol = cnt > 4 ? COL_GOLD : cnt > 0 ? COL_WHITE : COL_DIM;
        const rCol = rId === 14 ? COL_GOLD : rId >= 11 ? COL_CHIPS : COL_GRAY;
        drawRoundedBox(182, ry, 60, 22, COL_HUD_WELL, cnt > 0 ? COL_DIM : COL_HUD_BOX, true);
        drawBoxText(185, ry, 26, 22, RANK_SHORT_BY_ID[rId], 0.54, rCol, TEXT_ALIGN_LEFT, 2);
        drawBoxText(210, ry, 29, 22, String(cnt), 0.58, cntCol, TEXT_ALIGN_RIGHT, 2);
    }

    // Col 3: Right 4-Suit Card Grid (x=250, w=362)
    drawRoundedBox(250, 52, 362, 346, COL_INNER_PANEL, COL_DIM, true);
    /** @type {Record<Suit, { card: Card; inDeck: boolean }[]>} */
    const bySuit = { Spades: [], Hearts: [], Clubs: [], Diamonds: [] };
    /** @type {{ card: Card; inDeck: boolean }[]} */
    const stones = [];

    /**
     * @param {readonly Card[]} arr
     * @param {boolean} isInDeck
     * @returns {void}
     */
    const pushCards = (arr, isInDeck) => {
        for (let i = 0; i < arr.length; i++) {
            const card = arr[i];
            const entry = { card, inDeck: isInDeck };
            if (card.enhancement === "m_stone") stones.push(entry);
            else if (bySuit[card.suit]) bySuit[card.suit].push(entry);
        }
    };
    pushCards(run.deck, true);
    pushCards(run.hand, false);
    pushCards(run.discardPile, false);

    for (let s = 0; s < SUITS.length; s++) {
        bySuit[SUITS[s]].sort((a, b) => b.card.rank - a.card.rank || (a.inDeck === b.inDeck ? 0 : a.inDeck ? -1 : 1));
    }

    const hasStones = stones.length > 0;
    const stripGap = hasStones ? 3 : 4;
    const stripH = hasStones ? 68 : 80;
    const trayX = 300;
    const trayW = 304;

    for (let s = 0; s < SUITS.length; s++) {
        const suit = SUITS[s];
        const list = bySuit[suit];
        const sy = 58 + s * (stripH + stripGap);
        const sColPanel = suitPanelTextColor(suit);
        const sColCard = suitDarkTextColor(suit);

        drawRoundedBox(255, sy, 352, stripH, COL_HUD_WELL, COL_DIM, true);
        drawBoxText(
            256,
            sy + 6,
            42,
            Math.floor((stripH - 12) / 2),
            suitShortName(suit),
            0.54,
            sColPanel,
            TEXT_ALIGN_CENTER,
            2
        );
        const dispCount = remainingOnly ? stats.base.suitCounts[suit] : list.length;
        drawBoxText(
            256,
            sy + Math.floor(stripH / 2),
            42,
            Math.floor((stripH - 12) / 2),
            String(dispCount),
            0.6,
            COL_WHITE,
            TEXT_ALIGN_CENTER,
            2
        );

        const n = list.length;
        if (n === 0) {
            drawBoxText(trayX, sy, trayW, stripH, "-", 0.62, COL_DIM, TEXT_ALIGN_CENTER, 4);
            continue;
        }

        const twoRows = n > 13;
        const perRow = twoRows ? Math.ceil(n / 2) : n;
        const cw = twoRows ? 20 : 21;
        const ch = twoRows ? Math.floor((stripH - 10) / 2) : Math.min(44, stripH - 14);
        const step = perRow <= 1 ? 0 : Math.min(23, Math.floor((trayW - cw) / (perRow - 1)));

        for (let i = 0; i < n; i++) {
            const rowIdx = twoRows ? Math.floor(i / perRow) : 0;
            const colIdx = twoRows ? i % perRow : i;
            const cx = trayX + colIdx * step;
            const cy = twoRows ? sy + 4 + rowIdx * (ch + 2) : Math.round(sy + (stripH - ch) / 2);

            const entry = list[i];
            const card = entry.card;
            const faceHidden = card.faceDown && remainingOnly;
            const bright = !remainingOnly || entry.inDeck || faceHidden;

            if (faceHidden) {
                drawRoundedBox(cx, cy, cw, ch, COL_HUD_BOX, COL_GRAY, true);
                drawBoxText(cx, cy, cw, ch, "?", 0.54, COL_GOLD, TEXT_ALIGN_CENTER, 1);
                continue;
            }

            const bg = miniCardBgCol(card, bright);
            const border = miniCardBorderCol(card, bright);
            drawRect(cx, cy, cw, ch, border);
            drawRect(cx + 1, cy + 1, cw - 2, ch - 2, bg);

            if (bright && card.edition) {
                drawRect(cx + 1, cy + 1, cw - 2, 2, border);
            }
            const enhBadgeCol = bright ? miniCardEnhCol(card.enhancement) : null;
            if (enhBadgeCol && card.edition) {
                drawRect(cx + 2, cy + 4, 3, 3, enhBadgeCol);
            }

            const fg = bright ? sColCard : COL_CARD_PLAYED_FG;
            drawBoxText(cx, cy, cw, ch, card.label, cw >= 21 ? 0.52 : 0.46, fg, TEXT_ALIGN_CENTER, 1);

            const sealCol = miniCardSealCol(card.seal);
            if (sealCol && bright) {
                drawRect(cx + cw - 5, cy + ch - 5, 4, 4, sealCol);
            }
            if (card.debuff) {
                drawRect(cx + 1, cy + 1, 5, 5, COL_MULT);
            }
        }
    }

    if (hasStones) {
        const sy = 344;
        drawRoundedBox(255, sy, 352, 48, COL_HUD_WELL, COL_ENH_STONE, true);
        drawBoxText(256, sy + 4, 42, 20, "Stone", 0.5, COL_GRAY, TEXT_ALIGN_CENTER, 2);
        drawBoxText(
            256,
            sy + 24,
            42,
            20,
            String(remainingOnly ? stats.base.stones : stones.length),
            0.56,
            COL_WHITE,
            TEXT_ALIGN_CENTER,
            2
        );
        const sn = stones.length;
        const scw = 21;
        const sch = 32;
        const sStep = sn <= 1 ? 0 : Math.min(23, Math.floor((trayW - scw) / (sn - 1)));
        for (let i = 0; i < Math.min(sn, 14); i++) {
            const entry = stones[i];
            const card = entry.card;
            const bright = !remainingOnly || entry.inDeck;
            const cx = trayX + i * sStep;
            const cy = sy + 8;
            const sBorder = bright ? (card.edition ? miniCardBorderCol(card, true) : COL_WHITE) : COL_DIM;
            drawRect(cx, cy, scw, sch, sBorder);
            drawRect(cx + 1, cy + 1, scw - 2, sch - 2, bright ? COL_ENH_STONE : COL_CARD_PLAYED_BG);
            if (bright && card.edition) {
                drawRect(cx + 1, cy + 1, scw - 2, 2, sBorder);
            }
            drawBoxText(cx, cy, scw, sch, "S", 0.5, bright ? COL_WHITE : COL_CARD_PLAYED_FG, TEXT_ALIGN_CENTER, 1);
            const sealCol = miniCardSealCol(card.seal);
            if (sealCol && bright) {
                drawRect(cx + scw - 5, cy + sch - 5, 4, 4, sealCol);
            }
            if (card.debuff) {
                drawRect(cx + 1, cy + 1, 5, 5, COL_MULT);
            }
        }
    }

    drawBottomControlsBar([
        { btn: "l1", label: remainingOnly ? "Full Deck" : "Remaining" },
        { btn: "circle", label: "Close" },
        { btn: "r2", label: "Close" },
    ]);
}

/**
 * Handle controller input on the View Deck modal.
 * @param {AthenaPad} pad
 * @param {NavAdapter | null | undefined} nav
 * @returns {void}
 */
export function handleDeckViewInput(pad, nav) {
    if (
        pad.justPressed(Pads.L1) ||
        pad.justPressed(Pads.R1) ||
        pad.justPressed(Pads.TRIANGLE) ||
        (nav && (nav.left(pad) || nav.right(pad)))
    ) {
        ui.deckViewTab = ui.deckViewTab === 0 ? 1 : 0;
        playSfx("card1");
    } else if (pad.justPressed(Pads.CIRCLE) || pad.justPressed(Pads.R2) || pad.justPressed(Pads.CROSS)) {
        ui.screen = UI_IN_RUN;
        playSfx("button");
    } else if (pad.justPressed(Pads.SELECT)) {
        ui.runInfoTab = 0;
        ui.screen = UI_RUN_INFO;
        playSfx("button");
    }
}

/**
 * Draw the Run Info modal overlay (Poker Hands, Blinds, Vouchers & Deck).
 * @param {BalatroRun} run
 * @returns {void}
 */
export function drawRunInfoModal(run) {
    drawRect(0, 0, 640, 448, COL_MODAL_SCRIM);
    drawPanel(20, 14, 600, 392, COL_DARK_PANEL, COL_GOLD);

    const tabs = ["Hands", "Blinds", "Vouchers / Deck"];
    drawFittedText(34, 20, "RUN INFO  |  Seed: " + run.seed, 0.76, COL_GOLD, TEXT_ALIGN_LEFT, 248, 0.52);
    for (let t = 0; t < tabs.length; t++) {
        const tx = 290 + t * 108;
        const active = ui.runInfoTab === t;
        drawRoundedBox(tx, 18, 104, 24, active ? COL_GOLD : COL_INNER_PANEL, active ? COL_WHITE : COL_DIM, true);
        drawBoxText(tx, 18, 104, 24, tabs[t], 0.6, active ? COL_BLACK : COL_GRAY, TEXT_ALIGN_CENTER, 4);
    }

    if (ui.runInfoTab === 0) {
        // Only visible poker hands (secret hands hidden until played!)
        /** @type {string[]} */
        const visibleHands = [];
        for (let i = 0; i < HAND_LIST.length; i++) {
            const hKey = HAND_LIST[i];
            if (run.hands[hKey] && run.hands[hKey].visible) visibleHands.push(hKey);
        }
        let y = 52;
        const rowH = visibleHands.length > 9 ? 26 : 34;
        const scale = visibleHands.length > 9 ? 0.66 : 0.74;
        for (let i = 0; i < visibleHands.length; i++) {
            const hKey = visibleHands[i];
            const h = run.hands[hKey];
            if (i % 2 === 0) drawRect(32, y - 1, 576, rowH - 2, COL_INNER_PANEL);
            drawBoxText(
                36,
                y,
                58,
                rowH - 2,
                "Lv." + h.level,
                scale,
                h.level > 1 ? COL_GOLD : COL_GRAY,
                TEXT_ALIGN_LEFT,
                4
            );
            drawBoxText(96, y, 198, rowH - 2, locName(hKey, hKey), scale, COL_WHITE, TEXT_ALIGN_LEFT, 4);
            drawBoxText(
                298,
                y,
                160,
                rowH - 2,
                formatNumber(h.chips) + " x " + h.mult,
                scale,
                COL_CHIPS,
                TEXT_ALIGN_CENTER,
                4
            );
            drawBoxText(464, y, 138, rowH - 2, "Played: " + h.played + "x", scale, COL_GRAY, TEXT_ALIGN_RIGHT, 4);
            y += rowH;
        }
    } else if (ui.runInfoTab === 1) {
        /** @type {readonly BlindStage[]} */
        const stages = ["Small", "Big", "Boss"];
        for (let i = 0; i < 3; i++) {
            const st = stages[i];
            const proto = getStageBlindProto(run, st);
            const y = 62 + i * 106;
            drawRoundedBox(36, y, 568, 94, COL_INNER_PANEL, run.blindOnDeck === st ? COL_GOLD : COL_DIM, true);
            drawBlindSprite(proto, 50, y + 20, 52);
            drawFittedText(118, y + 12, locName(proto.id, proto.name), 0.88, COL_GOLD, TEXT_ALIGN_LEFT, 230, 0.56);
            drawFittedText(
                588,
                y + 14,
                formatNumber(run.blindRequirement(proto, run.blindAnte)) + " Chips  |  $" + run.blindReward(proto),
                0.7,
                COL_CHIPS,
                TEXT_ALIGN_RIGHT,
                224,
                0.48
            );
            const desc = proto.isBoss ? locDesc(proto.id, run, [proto.name]).join(" ") : "No special Boss effect.";
            drawWrappedTextFit(118, y + 44, 466, 40, desc, 0.66, 0.48, COL_WHITE, TEXT_ALIGN_LEFT);
        }
    } else {
        const allCards = run.deck.concat(run.hand, run.discardPile);
        /** @type {Record<Suit, number>} */
        const suitCounts = { Spades: 0, Hearts: 0, Clubs: 0, Diamonds: 0 };
        for (let i = 0; i < allCards.length; i++) {
            if (allCards[i].enhancement === "m_stone") continue;
            suitCounts[allCards[i].suit] = (suitCounts[allCards[i].suit] || 0) + 1;
        }
        drawRoundedBox(36, 56, 272, 180, COL_INNER_PANEL, COL_DIM, true);
        drawFittedText(50, 62, "Full Deck (" + allCards.length + ")", 0.76, COL_GOLD, TEXT_ALIGN_LEFT, 244, 0.52);
        for (let i = 0; i < SUITS.length; i++) {
            const sk = SUITS[i];
            drawBoxText(50, 92 + i * 32, 168, 24, suitFullName(sk), 0.72, suitPanelTextColor(sk), TEXT_ALIGN_LEFT, 4);
            drawBoxText(222, 92 + i * 32, 72, 24, String(suitCounts[sk]), 0.76, COL_CHIPS, TEXT_ALIGN_RIGHT, 4);
        }

        // Redeemed Vouchers list
        drawRoundedBox(322, 56, 282, 332, COL_INNER_PANEL, COL_DIM, true);
        const vKeys = Object.keys(run.usedVouchers || {});
        drawFittedText(336, 62, "Redeemed Vouchers (" + vKeys.length + ")", 0.74, COL_GOLD, TEXT_ALIGN_LEFT, 254, 0.52);
        for (let i = 0; i < Math.min(10, vKeys.length); i++) {
            drawFittedText(
                338,
                94 + i * 26,
                "- " + locName(vKeys[i], vKeys[i]),
                0.66,
                COL_WHITE,
                TEXT_ALIGN_LEFT,
                252,
                0.48
            );
        }
        if (vKeys.length === 0) {
            drawBoxText(322, 160, 282, 40, "None yet", 0.7, COL_DIM, TEXT_ALIGN_CENTER, 8);
        }

        // Remaining vs Full Deck + shortcut
        drawRoundedBox(36, 246, 272, 142, COL_INNER_PANEL, COL_DIM, true);
        drawBoxText(
            46,
            254,
            252,
            24,
            "Remaining: " + run.deck.length + "/" + allCards.length,
            0.72,
            COL_WHITE,
            TEXT_ALIGN_LEFT,
            4
        );
        drawBoxText(46, 282, 252, 24, "Discard Pile: " + run.discardPile.length, 0.72, COL_GRAY, TEXT_ALIGN_LEFT, 4);
        drawBoxText(46, 310, 252, 24, "Destroyed: " + run.destroyedCards.length, 0.72, COL_MULT, TEXT_ALIGN_LEFT, 4);
        drawBoxText(46, 344, 252, 30, "[R2] Open View Deck", 0.58, COL_GOLD, TEXT_ALIGN_LEFT, 4);
    }

    drawBottomControlsBar([
        { btn: "l1", label: "Tab" },
        { btn: "r2", label: "View Deck" },
        { btn: "circle", label: "Close" },
        { btn: "select", label: "Close" },
    ]);
}

/**
 * Handle controller input on the Run Info modal.
 * @param {AthenaPad} pad
 * @returns {void}
 */
export function handleRunInfoInput(pad) {
    if (pad.justPressed(Pads.L1)) {
        ui.runInfoTab = (ui.runInfoTab + 2) % 3;
        playSfx("card1");
    } else if (pad.justPressed(Pads.R1)) {
        ui.runInfoTab = (ui.runInfoTab + 1) % 3;
        playSfx("card1");
    } else if (pad.justPressed(Pads.R2)) {
        openDeckViewModal();
    } else if (pad.justPressed(Pads.CIRCLE) || pad.justPressed(Pads.SELECT) || pad.justPressed(Pads.CROSS)) {
        ui.screen = UI_IN_RUN;
        playSfx("button");
    }
}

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
