// In-run Balatro gameplay screens: HUD, Trays, Blind Select, Table, Scoring Animation,
// Run Info (Poker Hands / Blinds / Deck), Round Eval, Shop, Pack Open, Victory & Game Over.

import { assertNever } from "../../engine/contracts.js";
import { BLIND_BY_ID, TAG_BY_ID } from "../../engine/items_data.js";
import { findJoker } from "../../engine/jokers.js";
import { getJokerMaxStake } from "../../engine/profile.js";
import {
    ui,
    COL_WHITE,
    COL_HUD_BG,
    COL_HUD_BORDER,
    COL_HUD_BOX,
    COL_HUD_WELL,
    COL_FELT_TRAY,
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
    COL_CHIPS,
    COL_MULT,
    COL_GOLD,
    COL_BIG_BLIND,
    COL_BOSS_BLIND,
    COL_ORANGE,
    COL_GRAY,
    COL_DIM,
    TEXT_ALIGN_LEFT,
    TEXT_ALIGN_CENTER,
    playSfx,
    locName,
    formatNumber,
    drawBoxText,
    drawPanel,
    drawRoundedBox,
    drawDeckBackSprite,
    drawJokerSprite,
    drawConsumableSprite,
    drawBlindSprite,
    drawTagSprite,
    drawStakeChipSprite,
    UI_IN_RUN,
    UI_DECK_VIEW,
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
export function getStageBlindProto(run, stage) {
    const id = stage === "Small" ? "bl_small" : stage === "Big" ? "bl_big" : run.bossChoice;
    return BLIND_BY_ID[id] || BLIND_BY_ID["bl_small"];
}

/**
 * Return indices of currently selected cards in hand.
 * @param {BalatroRun | null | undefined} run
 * @returns {number[]}
 */
export function selectedHandIndices(run) {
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
export function clampCursors(run) {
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
export function getFullDeckCount(run) {
    if (!run) return 0;
    return run.deck.length + run.hand.length + run.discardPile.length;
}

/** @type {readonly number[]} */
export const RANKS_DESC = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];

/** @type {Record<number, string>} */
export const RANK_SHORT_BY_ID = {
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
export function suitDarkTextColor(suit) {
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
export function suitPanelTextColor(suit) {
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
export function suitShortName(suit) {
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
export function suitFullName(suit) {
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
export function openDeckViewModal() {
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
