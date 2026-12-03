// In-run Balatro gameplay screens: HUD, Trays, Blind Select, Table, Scoring Animation,
// Run Info (Poker Hands / Blinds / Deck), Round Eval, Shop, Pack Open, Victory & Game Over.

import { VOUCHER_BY_ID } from "../../engine/items_data.js";
import { getJokerDynamicHint } from "../../engine/jokers.js";
import { consumableHasAnyUse } from "../../engine/consumables.js";
import {
    ui,
    COL_WHITE,
    COL_HUD_BOX,
    COL_HUD_WELL,
    COL_DARK_PANEL,
    COL_INNER_PANEL,
    COL_CHIPS,
    COL_MULT,
    COL_GOLD,
    COL_GREEN,
    COL_GRAY,
    COL_DIM,
    COL_SLOT_DASH,
    TEXT_ALIGN_LEFT,
    TEXT_ALIGN_CENTER,
    TEXT_ALIGN_RIGHT,
    playSfx,
    locName,
    locDesc,
    locRarityName,
    formatCardTitle,
    formatCardEffects,
    formatJokerModifiers,
    showBanner,
    drawFittedText,
    drawBoxText,
    drawWrappedTextFit,
    drawPanel,
    drawRoundedBox,
    drawSwirlBackground,
    drawBottomControlsBar,
    drawPlayingCardSprite,
    drawJokerSprite,
    drawConsumableSprite,
    drawVoucherSprite,
    drawBoosterSprite,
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

import { clampCursors, openDeckViewModal, drawLeftHud, drawTopTrays } from "./shared_hud.js";

/** @typedef {import("./shared_hud.js").DeckStatsBucket} DeckStatsBucket */
/** @typedef {import("./shared_hud.js").DeckStatsSummary} DeckStatsSummary */
/** @typedef {import("./shared_hud.js").StartNewRunCallback} StartNewRunCallback */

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
