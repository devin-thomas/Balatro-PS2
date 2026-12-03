// In-run Balatro gameplay screens: HUD, Trays, Blind Select, Table, Scoring Animation,
// Run Info (Poker Hands / Blinds / Deck), Round Eval, Shop, Pack Open, Victory & Game Over.

import { SUITS } from "../../engine/cards.js";
import { getJokerDynamicHint } from "../../engine/jokers.js";
import { canUseConsumable } from "../../engine/consumables.js";
import {
    ui,
    COL_WHITE,
    COL_HUD_BOX,
    COL_HUD_WELL,
    COL_INNER_PANEL,
    COL_FELT_TRAY,
    COL_ENH_GLASS,
    COL_CHIPS,
    COL_MULT,
    COL_GOLD,
    COL_GREEN,
    COL_PURPLE,
    COL_GRAY,
    COL_DIM,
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
    drawStakeChipSprite,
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

import {
    RANKS_DESC,
    RANK_SHORT_BY_ID,
    selectedHandIndices,
    clampCursors,
    getFullDeckCount,
    suitPanelTextColor,
    suitFullName,
    computeDeckStats,
    openDeckViewModal,
    drawLeftHud,
    drawTopTrays,
} from "./shared_hud.js";

/** @typedef {import("./shared_hud.js").DeckStatsBucket} DeckStatsBucket */
/** @typedef {import("./shared_hud.js").DeckStatsSummary} DeckStatsSummary */
/** @typedef {import("./shared_hud.js").StartNewRunCallback} StartNewRunCallback */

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
