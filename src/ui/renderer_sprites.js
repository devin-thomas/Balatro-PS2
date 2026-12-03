// Playing card, Joker, Consumable, Voucher, Booster, Blind, Tag, and Stake sprite composites.

import { assertNever } from "../engine/contracts.js";
import { SUIT_ROW } from "../engine/cards.js";
import { DECK_BY_ID, BLIND_BY_ID, STAKE_DEFS } from "../engine/items_data.js";
import {
    ENHANCEMENT_TABLE,
    ui,
    COL_WHITE,
    COL_BLACK,
    COL_HUD_WELL,
    COL_CARD_WHITE,
    COL_CARD_DIM,
    COL_CARD_FOIL,
    COL_CARD_HOLO,
    COL_CARD_POLY_CYCLE,
    COL_GLASS_BACK,
    COL_CHIPS,
    COL_MULT,
    COL_PURPLE,
    COL_GRAY,
    COL_SHADOW,
    TEX_NORMAL,
    TEX_DIMMED,
    TEX_FOIL,
    TEX_HOLO,
    TEX_NEGATIVE,
    TEX_POLY_CYCLE,
    COL_ED_FOIL_RIM,
    COL_ED_FOIL_SHINE,
    COL_ED_HOLO_RIM,
    COL_ED_HOLO_SHINE,
    COL_ED_NEG_RIM,
    COL_ED_NEG_SHINE,
    COL_ED_POLY_RIM_CYCLE,
    COL_ED_POLY_SHINE_CYCLE,
    DECK_SRC_W,
    DECK_SRC_H,
    ENH_SRC_W,
    ENH_SRC_H,
    JOKER_SRC_W,
    JOKER_SRC_H,
    SHOP_SRC_W,
    SHOP_SRC_H,
    TAROT_SRC_W,
    TAROT_SRC_H,
    BLIND_SRC_W,
    BLIND_SRC_H,
    TAG_SRC_W,
    TAG_SRC_H,
    CHIP_SRC_W,
    CHIP_SRC_H,
    TEX,
} from "./renderer_core.js";
import { ALIGN_HCENTER, drawText, drawRect, drawTile, drawCardFill, drawRoundedBox } from "./renderer_primitives.js";

/** @typedef {import("../engine/contracts.js").CardEdition} CardEdition */
/** @typedef {import("../engine/contracts.js").JokerEdition} JokerEdition */
/** @typedef {import("../engine/contracts.js").Suit} Suit */
/** @typedef {import("../engine/contracts.js").Card} Card */
/** @typedef {import("../engine/contracts.js").JokerInstance} JokerInstance */
/** @typedef {import("../engine/contracts.js").ConsumableInstance} ConsumableInstance */
/** @typedef {import("../engine/contracts.js").VoucherDef} VoucherDef */
/** @typedef {import("../engine/contracts.js").BoosterDef} BoosterDef */
/** @typedef {import("../engine/contracts.js").TagDef} TagDef */
/** @typedef {import("../engine/contracts.js").BlindDef} BlindDef */
/** @typedef {import("../engine/contracts.js").BalatroRun} BalatroRun */
/** @typedef {import("./renderer_core.js").DrawJokerOpts} DrawJokerOpts */

// =========================================================================
// Game Sprite Drawing Helpers
// =========================================================================

/** @type {Record<string, { gx: number; gy: number }>} */
const SEAL_ATLAS_POS = {
    Gold: { gx: 2, gy: 0 },
    Purple: { gx: 4, gy: 4 },
    Red: { gx: 5, gy: 4 },
    Blue: { gx: 6, gy: 4 },
};

/** @type {Record<string, number>} */
const SUIT_ROW_TABLE = SUIT_ROW;

/**
 * Draw the back sprite of a deck.
 * @param {string} deckId
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @returns {void}
 */
export function drawDeckBackSprite(deckId, x, y, w, h) {
    const def = DECK_BY_ID[deckId] || DECK_BY_ID["b_red"];
    const gx = def ? def.backGx : 0;
    const gy = def ? def.backGy : 0;
    drawCardFill(x + 2, y + 3, w, h, COL_SHADOW);
    if (TEX.enhancers) {
        drawTile(TEX.enhancers, gx, gy, ENH_SRC_W, ENH_SRC_H, x, y, w, h, TEX_NORMAL, 0);
    } else {
        drawCardFill(x, y, w, h, COL_MULT);
    }
}

/**
 * Compute the current animated polychrome palette index.
 * @param {number} phase
 * @returns {number}
 */
function getEditionCycleIdx(phase) {
    return Math.abs(Math.floor(ui.bgTime * 3.5 + (phase || 0))) % 6;
}

/**
 * Resolve the texture tint color for a card or Joker edition.
 * @param {JokerEdition | CardEdition | null | undefined} edition
 * @param {number} phase
 * @returns {AthenaColor}
 */
function getEditionTint(edition, phase) {
    if (!edition) return TEX_NORMAL;
    switch (edition) {
        case "foil":
            return TEX_FOIL;
        case "holo":
            return TEX_HOLO;
        case "polychrome":
            return TEX_POLY_CYCLE[getEditionCycleIdx(phase)];
        case "negative":
            return TEX_NEGATIVE;
        default:
            return assertNever(edition);
    }
}

/**
 * Draw an animated edition border and shimmer overlay over a card or Joker.
 * @param {JokerEdition | CardEdition | null | undefined} edition
 * @param {number} dx
 * @param {number} dy
 * @param {number} dw
 * @param {number} dh
 * @param {number} phase
 * @returns {void}
 */
function drawEditionOverlay(edition, dx, dy, dw, dh, phase) {
    if (!edition || dw < 8 || dh < 12) return;
    let rimCol = COL_ED_FOIL_RIM;
    let shineCol = COL_ED_FOIL_SHINE;
    switch (edition) {
        case "foil":
            break;
        case "holo":
            rimCol = COL_ED_HOLO_RIM;
            shineCol = COL_ED_HOLO_SHINE;
            break;
        case "polychrome": {
            const ci = getEditionCycleIdx(phase);
            rimCol = COL_ED_POLY_RIM_CYCLE[ci];
            shineCol = COL_ED_POLY_SHINE_CYCLE[ci];
            break;
        }
        case "negative":
            rimCol = COL_ED_NEG_RIM;
            shineCol = COL_ED_NEG_SHINE;
            break;
        default:
            assertNever(edition);
    }
    // 4-sided edition frame
    drawRect(dx, dy, dw, 2, rimCol);
    drawRect(dx, dy + dh - 2, dw, 2, rimCol);
    drawRect(dx, dy, 2, dh, rimCol);
    drawRect(dx + dw - 2, dy, 2, dh, rimCol);

    // Animated shimmer band clipped inside inner card bounds
    const innerH = dh - 4;
    const bandH = Math.max(4, Math.floor(innerH * 0.24));
    const travel = Math.max(1, innerH - bandH);
    const wave = (Math.sin(ui.bgTime * 2.6 + (phase || 0)) + 1) * 0.5;
    const sy = dy + 2 + Math.round(wave * travel);
    drawRect(dx + 2, sy, dw - 4, bandH, shineCol);
}

/**
 * Draw a playing card with enhancement, rank/suit, edition shimmer, seal, and debuff marker.
 * @param {Card} card
 * @param {BalatroRun | null | undefined} runObj
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {boolean} dimmed
 * @param {boolean} revealFaceDown
 * @returns {void}
 */
export function drawPlayingCardSprite(card, runObj, x, y, w, h, dimmed, revealFaceDown) {
    const yOff = Math.round(card.animY || 0);
    const pop = Math.round(card.popScale || 0);
    const dx = Math.round(x - pop / 2);
    const dy = Math.round(y + yOff - pop / 2);
    const dw = Math.round(w + pop);
    const dh = Math.round(h + pop);

    drawCardFill(dx + 3, dy + 4, dw, dh, COL_SHADOW);
    drawCardFill(dx - 1, dy - 1, dw + 2, dh + 2, COL_BLACK);

    if (card.faceDown && !revealFaceDown) {
        const deckId = runObj && runObj.deckKey ? runObj.deckKey : "b_red";
        drawDeckBackSprite(deckId, dx, dy, dw, dh);
        return;
    }

    const edTint = dimmed ? TEX_DIMMED : getEditionTint(card.edition, dx * 0.04);
    const enh = card.enhancement ? ENHANCEMENT_TABLE[card.enhancement] : null;

    if (enh && TEX.enhancers) {
        if (card.enhancement === "m_glass") {
            drawCardFill(dx, dy, dw, dh, dimmed ? COL_CARD_DIM : COL_GLASS_BACK);
        }
        drawTile(TEX.enhancers, enh.gx, enh.gy, ENH_SRC_W, ENH_SRC_H, dx, dy, dw, dh, edTint, 0);
    } else {
        let baseFill = COL_CARD_WHITE;
        if (dimmed) baseFill = COL_CARD_DIM;
        else if (card.edition === "foil") baseFill = COL_CARD_FOIL;
        else if (card.edition === "holo") baseFill = COL_CARD_HOLO;
        else if (card.edition === "polychrome") baseFill = COL_CARD_POLY_CYCLE[getEditionCycleIdx(dx * 0.04)];
        drawCardFill(dx, dy, dw, dh, baseFill);
        drawRect(dx + 2, dy + 1, dw - 4, 1, COL_GRAY);
        drawRect(dx + 2, dy + dh - 2, dw - 4, 1, COL_GRAY);
        drawRect(dx + 1, dy + 2, 1, dh - 4, COL_GRAY);
        drawRect(dx + dw - 2, dy + 2, 1, dh - 4, COL_GRAY);
    }

    // Rank & Suit (omitted for Stone Cards; uses High-Contrast deck when enabled)
    if (card.enhancement !== "m_stone") {
        const col = card.col !== undefined ? card.col : 0;
        const row = card.row !== undefined ? card.row : SUIT_ROW_TABLE[card.suit] || 0;
        const isLow = col < 7;
        const useHc = ui.highContrast && TEX.deckHc0 && TEX.deckHc1;
        const dTex = isLow ? (useHc ? TEX.deckHc0 : TEX.deck0) : useHc ? TEX.deckHc1 : TEX.deck1;
        const dCol = isLow ? col : col - 7;
        drawTile(dTex, dCol, row, DECK_SRC_W, DECK_SRC_H, dx, dy, dw, dh, dimmed ? TEX_DIMMED : edTint, 0);
    }

    // Animated Edition trim & shimmer inside frame
    if (card.edition && !dimmed) {
        drawEditionOverlay(card.edition, dx, dy, dw, dh, dx * 0.04);
    }

    // Seal overlay from TEX.enhancers drawn crisp on top
    if (card.seal && SEAL_ATLAS_POS[card.seal] && TEX.enhancers) {
        const sp = SEAL_ATLAS_POS[card.seal];
        drawTile(
            TEX.enhancers,
            sp.gx,
            sp.gy,
            ENH_SRC_W,
            ENH_SRC_H,
            dx,
            dy,
            dw,
            dh,
            dimmed ? TEX_DIMMED : TEX_NORMAL,
            0
        );
    }

    // Debuff slash X
    if (card.debuff) {
        drawRoundedBox(dx + dw / 2 - 9, dy + dh / 2 - 9, 18, 18, COL_HUD_WELL, COL_MULT, true);
        drawText(dx + dw / 2, dy + dh / 2 - 8, "X", 0.72, COL_MULT, ALIGN_HCENTER);
    }
}

/** @type {readonly { gx: number; gy: number }[]} */
export const STAKE_STICKER_POS = [
    { gx: 1, gy: 0 }, // 1 White
    { gx: 2, gy: 0 }, // 2 Red
    { gx: 3, gy: 0 }, // 3 Green
    { gx: 0, gy: 1 }, // 4 Black
    { gx: 4, gy: 0 }, // 5 Blue
    { gx: 1, gy: 1 }, // 6 Purple
    { gx: 2, gy: 1 }, // 7 Orange
    { gx: 3, gy: 1 }, // 8 Gold
];

/**
 * Draw a stake completion sticker overlay at the given bounds.
 * @param {number} stakeLevel
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @returns {void}
 */
export function drawStakeStickerSprite(stakeLevel, x, y, w, h) {
    if (!TEX.stickers || !stakeLevel || stakeLevel < 1) return;
    const pos = STAKE_STICKER_POS[Math.min(8, Math.max(1, stakeLevel)) - 1];
    if (!pos) return;
    drawTile(
        TEX.stickers,
        pos.gx,
        pos.gy,
        JOKER_SRC_W,
        JOKER_SRC_H,
        Math.round(x),
        Math.round(y),
        Math.round(w),
        Math.round(h),
        TEX_NORMAL,
        0
    );
}

/**
 * Draw a Joker sprite with edition shimmer, stake stickers, and status overlays.
 * @param {{ gx?: number; gy?: number; popScale?: number; flipped?: boolean; debuffed?: boolean; edition?: JokerEdition | null; eternal?: boolean; perishTally?: number | null; rental?: boolean; pinned?: boolean } | null | undefined} joker
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {DrawJokerOpts} [opts]
 * @returns {void}
 */
export function drawJokerSprite(joker, x, y, w, h, opts) {
    if (!joker) return;
    const pop = Math.round(joker.popScale || 0);
    const dx = Math.round(x - pop / 2);
    const dy = Math.round(y - pop / 2);
    const dw = Math.round(w + pop);
    const dh = Math.round(h + pop);

    if (joker.flipped) {
        const deckId = opts && opts.deckKey ? opts.deckKey : "b_red";
        drawDeckBackSprite(deckId, dx, dy, dw, dh);
        return;
    }

    drawRect(dx + 3, dy + 4, dw, dh, COL_SHADOW);
    const tint = joker.debuffed ? TEX_DIMMED : getEditionTint(joker.edition, dx * 0.05);

    drawTile(TEX.jokers, joker.gx || 0, joker.gy || 0, JOKER_SRC_W, JOKER_SRC_H, dx, dy, dw, dh, tint, 0);

    if (joker.edition && !joker.debuffed) {
        drawEditionOverlay(joker.edition, dx, dy, dw, dh, dx * 0.05);
    }

    // Highest beaten Stake sticker (Completionist++ overlay, top-right)
    if (opts && opts.stakeSticker && opts.stakeSticker > 0) {
        drawStakeStickerSprite(opts.stakeSticker, dx, dy, dw, dh);
    }

    // Stake Stickers (Eternal / Perishable / Rental — top-left / mid-left)
    if (TEX.stickers) {
        if (joker.eternal) {
            drawTile(TEX.stickers, 0, 0, JOKER_SRC_W, JOKER_SRC_H, dx, dy, dw, dh, TEX_NORMAL, 0);
        } else if (joker.perishTally !== null && joker.perishTally !== undefined) {
            drawTile(TEX.stickers, 0, 2, JOKER_SRC_W, JOKER_SRC_H, dx, dy, dw, dh, TEX_NORMAL, 0);
            // Bottom-right perish counter badge (never overlaps top-right C++ Stake Sticker)
            drawRoundedBox(
                dx + dw - 14,
                dy + dh - 14,
                13,
                13,
                COL_HUD_WELL,
                joker.perishTally === 0 ? COL_MULT : COL_PURPLE,
                true
            );
            drawText(dx + dw - 8, dy + dh - 15, String(joker.perishTally), 0.54, COL_WHITE, ALIGN_HCENTER);
        }
        if (joker.rental) {
            drawTile(TEX.stickers, 1, 2, JOKER_SRC_W, JOKER_SRC_H, dx, dy, dw, dh, TEX_NORMAL, 0);
        }
    }

    if (joker.pinned) {
        drawRoundedBox(dx + 1, dy + dh - 14, 13, 13, COL_HUD_WELL, COL_CHIPS, true);
        drawText(dx + 7, dy + dh - 15, "P", 0.54, COL_CHIPS, ALIGN_HCENTER);
    }

    if (joker.debuffed) {
        drawRoundedBox(dx + dw / 2 - 9, dy + dh / 2 - 9, 18, 18, COL_HUD_WELL, COL_MULT, true);
        drawText(dx + dw / 2, dy + dh / 2 - 8, "X", 0.72, COL_MULT, ALIGN_HCENTER);
    }
}

/**
 * Draw a Tarot, Planet, or Spectral card sprite.
 * @param {{ id?: string; gx?: number; gy?: number; negative?: boolean } | null | undefined} item
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @returns {void}
 */
export function drawConsumableSprite(item, x, y, w, h) {
    if (!item) return;
    const dx = Math.round(x);
    const dy = Math.round(y);
    drawRect(dx + 3, dy + 4, w, h, COL_SHADOW);
    const tint = item.negative ? TEX_NEGATIVE : TEX_NORMAL;
    drawTile(TEX.tarots, item.gx || 0, item.gy || 0, TAROT_SRC_W, TAROT_SRC_H, dx, dy, w, h, tint, 0);
    if (item.negative) {
        drawEditionOverlay("negative", dx, dy, w, h, dx * 0.05);
    }
    if (item.id === "c_soul") {
        // Floating Soul crystal pre-composited into tarots.png cell (9, 5) — zero extra texture bind
        const bobY = Math.round(Math.sin(ui.bgTime * 4.0) * 2);
        drawTile(TEX.tarots, 9, 5, TAROT_SRC_W, TAROT_SRC_H, dx, dy + bobY, w, h, TEX_NORMAL, 0);
    }
}

/**
 * Draw a Voucher sprite from vouchers.png.
 * @param {VoucherDef | null | undefined} voucherDef
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @returns {void}
 */
export function drawVoucherSprite(voucherDef, x, y, w, h) {
    if (!voucherDef) return;
    drawRect(x + 3, y + 4, w, h, COL_SHADOW);
    drawTile(TEX.vouchers, voucherDef.gx || 0, voucherDef.gy || 0, SHOP_SRC_W, SHOP_SRC_H, x, y, w, h, TEX_NORMAL, 0);
}

/**
 * Draw a Booster Pack sprite from boosters.png.
 * @param {{ gx?: number; gy?: number } | null | undefined} boosterDef
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @returns {void}
 */
export function drawBoosterSprite(boosterDef, x, y, w, h) {
    if (!boosterDef) return;
    drawRect(x + 3, y + 4, w, h, COL_SHADOW);
    drawTile(TEX.boosters, boosterDef.gx || 0, boosterDef.gy || 0, SHOP_SRC_W, SHOP_SRC_H, x, y, w, h, TEX_NORMAL, 0);
}

/**
 * Draw a Blind token sprite from blinds.png.
 * @param {string | BlindDef | null | undefined} blindIdOrProto
 * @param {number} x
 * @param {number} y
 * @param {number} size
 * @returns {void}
 */
export function drawBlindSprite(blindIdOrProto, x, y, size) {
    const p = typeof blindIdOrProto === "string" ? BLIND_BY_ID[blindIdOrProto] : blindIdOrProto;
    const gx = p ? p.gx || 0 : 0;
    const gy = p ? p.gy || 0 : 0;
    drawTile(TEX.blinds, gx, gy, BLIND_SRC_W, BLIND_SRC_H, x + 1, y + 2, size, size, COL_SHADOW, 0);
    drawTile(TEX.blinds, gx, gy, BLIND_SRC_W, BLIND_SRC_H, x, y, size, size, TEX_NORMAL, 0);
}

/**
 * Draw a Skip Tag icon from tags.png.
 * @param {TagDef | null | undefined} tagDef
 * @param {number} x
 * @param {number} y
 * @param {number} size
 * @returns {void}
 */
export function drawTagSprite(tagDef, x, y, size) {
    if (!tagDef) return;
    drawTile(TEX.tags, tagDef.gx || 0, tagDef.gy || 0, TAG_SRC_W, TAG_SRC_H, x + 1, y + 2, size, size, COL_SHADOW, 0);
    drawTile(TEX.tags, tagDef.gx || 0, tagDef.gy || 0, TAG_SRC_W, TAG_SRC_H, x, y, size, size, TEX_NORMAL, 0);
}

/**
 * Draw a Stake Chip icon from chips.png.
 * @param {number} stakeLevel
 * @param {number} x
 * @param {number} y
 * @param {number} size
 * @returns {void}
 */
export function drawStakeChipSprite(stakeLevel, x, y, size) {
    const st = STAKE_DEFS[(stakeLevel || 1) - 1] || STAKE_DEFS[0];
    drawTile(
        TEX.chips,
        st.chipGx || 0,
        st.chipGy || 0,
        CHIP_SRC_W,
        CHIP_SRC_H,
        x + 1,
        y + 2,
        size,
        size,
        COL_SHADOW,
        0
    );
    drawTile(TEX.chips, st.chipGx || 0, st.chipGy || 0, CHIP_SRC_W, CHIP_SRC_H, x, y, size, size, TEX_NORMAL, 0);
}
