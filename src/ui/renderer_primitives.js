// Low-level text measurement, wrapping, pad icons, shapes, swirl background, and chrome rendering.

import {
    UI_TITLE,
    ui,
    font,
    COL_WHITE,
    COL_HUD_BG,
    COL_BAR_BG,
    COL_GOLD,
    COL_SHADOW,
    TEX_NORMAL,
    BG_LAYER2_COL,
    BG_LAYER3_COL,
    TEX,
} from "./renderer_core.js";

/** @typedef {import("./renderer_core.js").PadIconKey} PadIconKey */
/** @typedef {import("./renderer_core.js").PadIconCoord} PadIconCoord */
/** @typedef {import("./renderer_core.js").TextSegmentMeasure} TextSegmentMeasure */
/** @typedef {import("./renderer_core.js").TextTokenSegment} TextTokenSegment */
/** @typedef {import("./renderer_core.js").BottomBarItem} BottomBarItem */

// =========================================================================
// PlayStation Controller Token & Cached Text Drawing
// =========================================================================

/** @type {Record<PadIconKey, PadIconCoord>} */
export const PAD_ICONS = {
    cross: { gx: 0, gy: 0 },
    circle: { gx: 1, gy: 0 },
    square: { gx: 2, gy: 0 },
    triangle: { gx: 3, gy: 0 },
    l1: { gx: 0, gy: 1 },
    r1: { gx: 1, gy: 1 },
    l2: { gx: 2, gy: 1 },
    r2: { gx: 3, gy: 1 },
    start: { gx: 0, gy: 2 },
    select: { gx: 1, gy: 2 },
    left: { gx: 2, gy: 2 },
    right: { gx: 3, gy: 2 },
    up: { gx: 0, gy: 3 },
    down: { gx: 1, gy: 3 },
};

/** @type {Record<string, readonly PadIconKey[]>} */
const BUTTON_TOKEN_MAP = {
    X: ["cross"],
    Square: ["square"],
    Sq: ["square"],
    Circle: ["circle"],
    O: ["circle"],
    Triangle: ["triangle"],
    Tri: ["triangle"],
    Select: ["select"],
    Start: ["start"],
    L1: ["l1"],
    R1: ["r1"],
    L2: ["l2"],
    R2: ["r2"],
    "L1/R1": ["l1", "r1"],
    Left: ["left"],
    Right: ["right"],
    Up: ["up"],
    Down: ["down"],
    "Left / Right": ["left", "right"],
    "Up / Down": ["up", "down"],
};

const FONT_NATIVE_ALIGN_LEFT =
    typeof Font !== "undefined" &&
    /** @type {{ ALIGN_LEFT?: number }} */ (/** @type {unknown} */ (Font)).ALIGN_LEFT !== undefined
        ? /** @type {number} */ (/** @type {{ ALIGN_LEFT?: number }} */ (/** @type {unknown} */ (Font)).ALIGN_LEFT)
        : 0;
const ALIGN_LEFT = 0;
const ALIGN_CENTER = 1;
export const ALIGN_HCENTER = 1;
const ALIGN_RIGHT = 2;

export const TEXT_ALIGN_LEFT = 0;
export const TEXT_ALIGN_CENTER = 1;
export const TEXT_ALIGN_RIGHT = 2;

/** @type {Record<string, TextSegmentMeasure>} */
let textMeasureCache = {};
let textMeasureCacheCount = 0;

/**
 * Measure a plain text segment at a specific font scale with bounded LRU-style eviction.
 * @param {string} txt
 * @param {number} sc
 * @returns {TextSegmentMeasure}
 */
export function measureSegmentText(txt, sc) {
    if (!txt || txt.length === 0) return { width: 0, leadPx: 0, trimmed: "" };
    const key = sc + "|" + txt;
    const cached = textMeasureCache[key];
    if (cached) return cached;
    if (textMeasureCacheCount > 600) {
        textMeasureCache = {};
        textMeasureCacheCount = 0;
    }
    font.scale = sc;
    let leadSpaces = 0;
    while (leadSpaces < txt.length && txt.charCodeAt(leadSpaces) === 32) {
        leadSpaces++;
    }
    if (leadSpaces === txt.length) {
        const spW = Math.round(leadSpaces * 5.5 * sc);
        const res = { width: spW, leadPx: spW, trimmed: "" };
        textMeasureCache[key] = res;
        textMeasureCacheCount++;
        return res;
    }
    let trailSpaces = 0;
    while (trailSpaces < txt.length - leadSpaces && txt.charCodeAt(txt.length - 1 - trailSpaces) === 32) {
        trailSpaces++;
    }
    const core = txt.substring(leadSpaces, txt.length - trailSpaces);
    const rawW = font.getTextSize(core).width;
    const coreW = Math.max(1, rawW);
    const leadPx = Math.round(leadSpaces * 5.5 * sc);
    const trailPx = Math.round(trailSpaces * 5.5 * sc);
    const res = {
        width: leadPx + coreW + trailPx,
        leadPx,
        trimmed: core,
    };
    textMeasureCache[key] = res;
    textMeasureCacheCount++;
    return res;
}

/**
 * Draw a PlayStation controller button icon from pads_sheet.png.
 * @param {PadIconCoord | null | undefined} icon
 * @param {number} x
 * @param {number} y
 * @param {number} size
 * @returns {void}
 */
export function drawPadIcon(icon, x, y, size) {
    if (!icon || !TEX.pads) return;
    const img = TEX.pads;
    img.startx = icon.gx * 32;
    img.starty = icon.gy * 32;
    img.endx = (icon.gx + 1) * 32;
    img.endy = (icon.gy + 1) * 32;
    img.width = size;
    img.height = size;
    img.angle = 0.0;
    img.color = TEX_NORMAL;
    img.draw(x, y);
}

/**
 * Split a string containing [Button] tokens into text and icon segments.
 * @param {string} str
 * @returns {TextTokenSegment[]}
 */
function tokenizeButtonText(str) {
    /** @type {TextTokenSegment[]} */
    const segments = [];
    let pos = 0;
    while (pos < str.length) {
        const openIdx = str.indexOf("[", pos);
        if (openIdx === -1) {
            segments.push({ text: str.substring(pos) });
            break;
        }
        const closeIdx = str.indexOf("]", openIdx + 1);
        if (closeIdx === -1) {
            segments.push({ text: str.substring(pos) });
            break;
        }
        const token = str.substring(openIdx + 1, closeIdx);
        if (BUTTON_TOKEN_MAP[token]) {
            if (openIdx > pos) {
                segments.push({ text: str.substring(pos, openIdx) });
            }
            segments.push({ icons: BUTTON_TOKEN_MAP[token] });
            pos = closeIdx + 1;
        } else {
            segments.push({ text: str.substring(pos, closeIdx + 1) });
            pos = closeIdx + 1;
        }
    }
    return segments;
}

/**
 * Measure total width of a string including embedded PlayStation button icons.
 * @param {string} text
 * @param {number} [scale]
 * @returns {number}
 */
export function measureTextWidth(text, scale) {
    const sc = scale || 0.85;
    // eslint-disable-next-line no-control-regex
    const str = String(text || "").replace(/[^\x00-\xFF]/g, "-");
    if (str.length === 0) return 0;
    if (str.indexOf("[") === -1) {
        return measureSegmentText(str, sc).width;
    }
    const segments = tokenizeButtonText(str);
    const iconSize = Math.max(13, Math.round(18 * sc));
    let totalW = 0;
    for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        if (seg.icons) {
            totalW += seg.icons.length * (iconSize + 2) + 2;
        } else if (seg.text) {
            const cleanTxt = i > 0 && segments[i - 1].icons ? seg.text.replace(/^ +/, "") : seg.text;
            totalW += measureSegmentText(cleanTxt, sc).width;
        }
    }
    return totalW;
}

/**
 * Compute a font scale that fits text within maxW.
 * @param {string} text
 * @param {number} maxW
 * @param {number} [baseScale]
 * @param {number} [minScale]
 * @returns {number}
 */
export function fitTextScale(text, maxW, baseScale, minScale) {
    const base = baseScale || 0.8;
    const minS = minScale || 0.42;
    if (!maxW || maxW <= 0) return base;
    const w = measureTextWidth(text, base);
    if (w <= maxW) return base;
    let sc = Math.max(minS, base * (maxW / Math.max(1, w)) * 0.97);
    // Double-check since icon sizes have a 13px floor
    while (sc > minS + 0.01 && measureTextWidth(text, sc) > maxW) {
        sc = Math.max(minS, sc - 0.03);
    }
    return sc;
}

/**
 * Draw single-line text scaled down to fit within maxW.
 * @param {number} x
 * @param {number} y
 * @param {string} text
 * @param {number} scale
 * @param {AthenaColor} color
 * @param {number} align
 * @param {number} maxW
 * @param {number} [minScale]
 * @returns {number}
 */
export function drawFittedText(x, y, text, scale, color, align, maxW, minScale) {
    const sc = fitTextScale(text, maxW, scale, minScale);
    drawText(x, y, text, sc, color, align);
    return sc;
}

/**
 * Draw vertically centered, horizontally aligned text fitted inside a bounding box.
 * @param {number} boxX
 * @param {number} boxY
 * @param {number} boxW
 * @param {number} boxH
 * @param {string} text
 * @param {number} scale
 * @param {AthenaColor} color
 * @param {number} align
 * @param {number} [padX]
 * @returns {number}
 */
export function drawBoxText(boxX, boxY, boxW, boxH, text, scale, color, align, padX) {
    const pad = padX !== undefined ? padX : 4;
    const availW = Math.max(8, boxW - 2 * pad);
    const sc = fitTextScale(text, availW, scale, 0.42);
    const ty = Math.round(boxY + boxH / 2 - 17.5 * sc);
    let tx = boxX + pad;
    if (align === ALIGN_CENTER || align === ALIGN_HCENTER) {
        tx = boxX + Math.round(boxW / 2);
    } else if (align === ALIGN_RIGHT) {
        tx = boxX + boxW - pad;
    }
    drawText(tx, ty, text, sc, color, align);
    return sc;
}

/**
 * Draw text with optional inline PlayStation button icon tokens.
 * @param {number} x
 * @param {number} y
 * @param {string} text
 * @param {number} [scale]
 * @param {AthenaColor} [color]
 * @param {number} [align]
 * @returns {void}
 */
export function drawText(x, y, text, scale, color, align) {
    const sc = scale || 0.85;
    font.scale = sc;
    const fgCol = color || COL_WHITE;
    font.align = FONT_NATIVE_ALIGN_LEFT;
    // eslint-disable-next-line no-control-regex
    const str = String(text).replace(/[^\x00-\xFF]/g, "-");
    if (str.length === 0) return;

    if (str.indexOf("[") === -1) {
        if ((!align || align === ALIGN_LEFT) && str.charCodeAt(0) !== 32) {
            font.color = fgCol;
            font.print(x, y, str);
            return;
        }
        const m = measureSegmentText(str, sc);
        let drawX = x;
        if (align === ALIGN_HCENTER || align === ALIGN_CENTER) {
            drawX = Math.round(x - m.width / 2);
        } else if (align === ALIGN_RIGHT) {
            drawX = Math.round(x - m.width);
        }
        if (m.trimmed.length > 0) {
            font.color = fgCol;
            font.print(drawX + m.leadPx, y, m.trimmed);
        }
        return;
    }

    const segments = tokenizeButtonText(str);

    const iconSize = Math.max(13, Math.round(18 * sc));
    let totalW = 0;
    for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        if (seg.icons) {
            totalW += seg.icons.length * (iconSize + 2) + 2;
        } else if (seg.text) {
            const cleanTxt = i > 0 && segments[i - 1].icons ? seg.text.replace(/^ +/, "") : seg.text;
            seg.m = measureSegmentText(cleanTxt, sc);
            totalW += seg.m.width;
        }
    }

    let curX = x;
    if (align === ALIGN_HCENTER || align === ALIGN_CENTER) {
        curX = Math.round(x - totalW / 2);
    } else if (align === ALIGN_RIGHT) {
        curX = Math.round(x - totalW);
    }

    const iconY = Math.round(y + 18 * sc - iconSize / 2);
    /** @type {{ icon: PadIconCoord; x: number }[]} */
    const iconDraws = [];
    for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        if (seg.icons) {
            for (let k = 0; k < seg.icons.length; k++) {
                iconDraws.push({ icon: PAD_ICONS[seg.icons[k]], x: curX });
                curX += iconSize + 2;
            }
            curX += 2;
        } else if (seg.text && seg.m) {
            if (seg.m.trimmed.length > 0) {
                font.scale = sc;
                font.color = fgCol;
                font.print(curX + seg.m.leadPx, y, seg.m.trimmed);
            }
            curX += seg.m.width;
        }
    }
    for (let i = 0; i < iconDraws.length; i++) {
        drawPadIcon(iconDraws[i].icon, iconDraws[i].x, iconY, iconSize);
    }
}

/**
 * Word-wrap text into lines constrained by maxW at scale sc.
 * @param {string} text
 * @param {number} maxW
 * @param {number} sc
 * @returns {string[]}
 */
function wrapLinesAtScale(text, maxW, sc) {
    const paragraphs = String(text || "").split("\n");
    /** @type {string[]} */
    const lines = [];
    for (let p = 0; p < paragraphs.length; p++) {
        const words = paragraphs[p].split(" ");
        let curLine = "";
        for (let i = 0; i < words.length; i++) {
            const w = words[i];
            if (w.length === 0) continue;
            const testLine = curLine.length === 0 ? w : curLine + " " + w;
            if (measureSegmentText(testLine, sc).width <= maxW || curLine.length === 0) {
                curLine = testLine;
            } else {
                lines.push(curLine);
                curLine = w;
            }
        }
        if (curLine.length > 0) lines.push(curLine);
    }
    return lines;
}

/**
 * Draw word-wrapped text at a fixed scale up to maxLines.
 * @param {number} x
 * @param {number} y
 * @param {number} maxW
 * @param {number} lineH
 * @param {number} maxLines
 * @param {string} text
 * @param {number} scale
 * @param {AthenaColor} color
 * @param {number} align
 * @returns {number}
 */
export function drawWrappedText(x, y, maxW, lineH, maxLines, text, scale, color, align) {
    const sc = scale || 0.72;
    const lines = wrapLinesAtScale(text, maxW, sc);
    const count = Math.min(maxLines || 2, lines.length);
    for (let i = 0; i < count; i++) {
        drawText(x, y + i * lineH, lines[i], sc, color, align);
    }
    return count;
}

/**
 * Draw word-wrapped text shrinking scale until it fits inside maxW x maxH.
 * @param {number} x
 * @param {number} y
 * @param {number} maxW
 * @param {number} maxH
 * @param {string} text
 * @param {number} startScale
 * @param {number} minScale
 * @param {AthenaColor} color
 * @param {number} align
 * @returns {number}
 */
export function drawWrappedTextFit(x, y, maxW, maxH, text, startScale, minScale, color, align) {
    const startSc = startScale || 0.7;
    const minSc = minScale || 0.42;
    // eslint-disable-next-line no-control-regex
    const str = String(text || "").replace(/[^\x00-\xFF]/g, "-");
    if (str.length === 0) return 0;

    let chosenSc = minSc;
    /** @type {string[]} */
    let chosenLines = [];
    let chosenLineH = 11;

    for (let sc = startSc; sc >= minSc - 0.001; sc -= 0.04) {
        const s = Math.max(minSc, Number(sc.toFixed(2)));
        const lines = wrapLinesAtScale(str, maxW, s);
        const lineH = Math.max(10, Math.round(17 * s));
        const totalH = (Math.max(1, lines.length) - 1) * lineH + Math.ceil(13 * s);
        chosenSc = s;
        chosenLines = lines;
        chosenLineH = lineH;
        if (totalH <= maxH) {
            break;
        }
    }

    const maxFitLines = Math.max(1, Math.floor((maxH - Math.ceil(13 * chosenSc)) / chosenLineH) + 1);
    let drawCount = chosenLines.length;
    if (drawCount > maxFitLines) {
        drawCount = maxFitLines;
        let last = chosenLines[drawCount - 1];
        while (last.length > 3 && measureSegmentText(last + "...", chosenSc).width > maxW) {
            last = last.substring(0, last.length - 1).replace(/\s+$/, "");
        }
        chosenLines[drawCount - 1] = last + "...";
    }

    const baseY = Math.round(y - 10 * chosenSc);
    for (let i = 0; i < drawCount; i++) {
        drawText(x, baseY + i * chosenLineH, chosenLines[i], chosenSc, color, align);
    }
    return drawCount;
}

// =========================================================================
// Geometric & Sprite Helpers
// =========================================================================

/**
 * Draw a filled screen-space rectangle via AthenaEnv GS.
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {AthenaColor} col
 * @returns {void}
 */
export function drawRect(x, y, w, h, col) {
    if (typeof Draw !== "undefined" && Draw.rect) {
        Draw.rect(x, y, w, h, col);
    }
}

/**
 * Draw one tile cell from a sprite sheet texture.
 * @param {AthenaImage | null} img
 * @param {number} gx
 * @param {number} gy
 * @param {number} cellW
 * @param {number} cellH
 * @param {number} dx
 * @param {number} dy
 * @param {number} dw
 * @param {number} dh
 * @param {AthenaColor | null} [col]
 * @param {number} [angle]
 * @returns {void}
 */
export function drawTile(img, gx, gy, cellW, cellH, dx, dy, dw, dh, col, angle) {
    if (!img) return;
    img.startx = gx * cellW;
    img.starty = gy * cellH;
    img.endx = (gx + 1) * cellW;
    img.endy = (gy + 1) * cellH;
    img.width = dw;
    img.height = dh;
    img.angle = angle || 0.0;
    img.color = col || TEX_NORMAL;
    img.draw(dx, dy);
}

/**
 * Draw a solid panel fill rectangle.
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {AthenaColor} col
 * @returns {void}
 */
export function drawRoundedFill(x, y, w, h, col) {
    drawRect(x, y, w, h, col);
}

/**
 * Draw a solid card fill rectangle.
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {AthenaColor} col
 * @returns {void}
 */
export function drawCardFill(x, y, w, h, col) {
    drawRect(x, y, w, h, col);
}

/**
 * Draw a bordered panel box with optional drop shadow.
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {AthenaColor} fillCol
 * @param {AthenaColor | null} borderCol
 * @param {boolean} [noShadow]
 * @returns {void}
 */
export function drawRoundedBox(x, y, w, h, fillCol, borderCol, noShadow) {
    if (!noShadow) {
        drawRoundedFill(x + 2, y + 3, w, h, COL_SHADOW);
    }
    if (borderCol) {
        drawRoundedFill(x, y, w, h, borderCol);
        drawRoundedFill(x + 2, y + 2, w - 4, h - 4, fillCol);
    } else {
        drawRoundedFill(x, y, w, h, fillCol);
    }
}

/**
 * Draw a shadowed bordered panel.
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {AthenaColor} fillCol
 * @param {AthenaColor | null} borderCol
 * @returns {void}
 */
export function drawPanel(x, y, w, h, fillCol, borderCol) {
    drawRoundedBox(x, y, w, h, fillCol, borderCol, false);
}

/**
 * Animate and draw the 3-layer Balatro swirl background.
 * @param {number} theme
 * @returns {void}
 */
export function drawSwirlBackground(theme) {
    ui.bgTime += 0.022 * ui.gameSpeed;
    const img = TEX.bgSwirl;
    if (!img) return;
    let qx = 128;
    let qy = 0;
    if (theme === 0) {
        qx = 0;
        qy = 0;
    } else if (theme === 2) {
        qx = 0;
        qy = 128;
    } else if (theme === 3) {
        qx = 128;
        qy = 128;
    }

    const ox1 = qx + 20 + Math.sin(ui.bgTime * 0.65) * 16;
    const oy1 = qy + 30 + Math.cos(ui.bgTime * 0.5) * 24;
    img.startx = ox1;
    img.starty = oy1;
    img.endx = ox1 + 88;
    img.endy = oy1 + 68;
    img.width = 640;
    img.height = 448;
    img.angle = 0.0;
    img.color = TEX_NORMAL;
    img.draw(0, 0);

    const ox2 = qx + 22 + Math.cos(ui.bgTime * 0.52) * 18;
    const oy2 = qy + 32 - Math.sin(ui.bgTime * 0.74) * 24;
    img.startx = ox2 + 84;
    img.starty = oy2 + 64;
    img.endx = ox2;
    img.endy = oy2;
    img.width = 640;
    img.height = 448;
    img.color = BG_LAYER2_COL;
    img.draw(0, 0);

    const ox3 = qx + 24 - Math.sin(ui.bgTime * 0.43 + 1.4) * 18;
    const oy3 = qy + 34 + Math.cos(ui.bgTime * 0.61 + 0.8) * 22;
    img.startx = ox3 + 80;
    img.starty = oy3;
    img.endx = ox3;
    img.endy = oy3 + 60;
    img.width = 640;
    img.height = 448;
    img.color = BG_LAYER3_COL;
    img.draw(0, 0);
}

/**
 * Draw the bottom PlayStation controls prompt bar.
 * @param {readonly (BottomBarItem | null | undefined)[]} items
 * @returns {void}
 */
export function drawBottomControlsBar(items) {
    drawRect(0, 414, 640, 34, COL_BAR_BG);
    drawRect(0, 414, 640, 2, COL_GOLD);

    /** @type {{ btn: PadIconKey; label: string; w: number; iconX: number; textX: number }[]} */
    const valid = [];
    for (let i = 0; i < items.length; i++) {
        const entry = items[i];
        if (entry && entry.label) {
            valid.push({ btn: entry.btn, label: entry.label, w: 0, iconX: 0, textX: 0 });
        }
    }
    if (valid.length === 0) return;

    let sc = 0.68;
    let iconSize = 15;
    let gap = 14;
    let totalW = 0;

    /**
     * @param {number} s
     * @param {number} iSz
     * @param {number} g
     * @returns {number}
     */
    function measureBar(s, iSz, g) {
        let sum = 0;
        for (let i = 0; i < valid.length; i++) {
            const w = measureSegmentText(valid[i].label, s).width;
            valid[i].w = w;
            sum += iSz + 4 + w;
        }
        if (valid.length > 1) sum += (valid.length - 1) * g;
        return sum;
    }

    totalW = measureBar(sc, iconSize, gap);
    if (totalW > 622) {
        gap = 9;
        totalW = measureBar(sc, iconSize, gap);
    }
    if (totalW > 622) {
        sc = Math.max(0.48, sc * (614 / totalW));
        iconSize = Math.max(12, Math.round(15 * (sc / 0.68)));
        totalW = measureBar(sc, iconSize, gap);
    }

    let curX = Math.max(8, Math.round(320 - totalW / 2));
    for (let i = 0; i < valid.length; i++) {
        const it = valid[i];
        it.iconX = curX;
        it.textX = curX + iconSize + 4;
        curX += iconSize + 4 + it.w + gap;
    }
    const textY = Math.round(416 + 16 - 17.5 * sc);
    const iconY = Math.round(416 + 16 - iconSize / 2);
    for (let i = 0; i < valid.length; i++) {
        drawText(valid[i].textX, textY, valid[i].label, sc, COL_WHITE, ALIGN_LEFT);
    }
    for (let i = 0; i < valid.length; i++) {
        drawPadIcon(PAD_ICONS[valid[i].btn], valid[i].iconX, iconY, iconSize);
    }
}

/**
 * Tick and draw the active feedback banner if any.
 * @returns {void}
 */
export function drawActiveBanner() {
    if (ui.bannerTimer <= 0 || !ui.bannerText) return;
    ui.bannerTimer--;
    const by = ui.screen === UI_TITLE ? 374 : 8;
    drawRoundedBox(130, by, 380, 28, COL_HUD_BG, ui.bannerColor || COL_GOLD, false);
    drawBoxText(130, by, 380, 28, ui.bannerText, 0.76, ui.bannerColor || COL_GOLD, ALIGN_HCENTER, 10);
}
