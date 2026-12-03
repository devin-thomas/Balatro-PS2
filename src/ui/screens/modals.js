// In-run Balatro gameplay screens: HUD, Trays, Blind Select, Table, Scoring Animation,
// Run Info (Poker Hands / Blinds / Deck), Round Eval, Shop, Pack Open, Victory & Game Over.

import { assertNever } from "../../engine/contracts.js";
import { HAND_LIST, SUITS } from "../../engine/cards.js";
import {
    ui,
    COL_WHITE,
    COL_BLACK,
    COL_HUD_BOX,
    COL_HUD_WELL,
    COL_DARK_PANEL,
    COL_INNER_PANEL,
    COL_MODAL_SCRIM,
    COL_CARD_WHITE,
    COL_CARD_PLAYED_BG,
    COL_CARD_PLAYED_FG,
    COL_ENH_GLASS,
    COL_ENH_STEEL,
    COL_ENH_STONE,
    COL_ENH_GOLD_BG,
    COL_CHIPS,
    COL_MULT,
    COL_GOLD,
    COL_GREEN,
    COL_PURPLE,
    COL_ORANGE,
    COL_GRAY,
    COL_DIM,
    TEXT_ALIGN_LEFT,
    TEXT_ALIGN_CENTER,
    TEXT_ALIGN_RIGHT,
    playSfx,
    locName,
    locDesc,
    formatNumber,
    drawRect,
    drawFittedText,
    drawBoxText,
    drawWrappedTextFit,
    drawPanel,
    drawRoundedBox,
    drawBottomControlsBar,
    drawDeckBackSprite,
    drawBlindSprite,
    drawStakeChipSprite,
    UI_IN_RUN,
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

import {
    RANKS_DESC,
    RANK_SHORT_BY_ID,
    getStageBlindProto,
    suitDarkTextColor,
    suitPanelTextColor,
    suitShortName,
    suitFullName,
    computeDeckStats,
    openDeckViewModal,
} from "./shared_hud.js";

/** @typedef {import("./shared_hud.js").DeckStatsBucket} DeckStatsBucket */
/** @typedef {import("./shared_hud.js").DeckStatsSummary} DeckStatsSummary */
/** @typedef {import("./shared_hud.js").StartNewRunCallback} StartNewRunCallback */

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
