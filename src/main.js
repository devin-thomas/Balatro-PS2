import {
    POKER_HANDS,
    DECKS,
    BLINDS,
    ENHANCEMENTS,
    JOKERS,
    TAROTS,
    PLANETS,
    SPECTRALS,
    VOUCHERS
} from "balatro_data.js";

Screen.setParam(Screen.DEPTH_TEST_ENABLE, false);

Sound.setVolume(100);
let nextSfxCh = 0;

function loadSfxSafe(name) {
    try {
        return Sound.Sfx("sounds/" + name + ".adp");
    } catch (e) {
        return null;
    }
}

const SFX = {
    button: loadSfxSafe("button"),
    cancel: loadSfxSafe("cancel"),
    card1: loadSfxSafe("card1"),
    card3: loadSfxSafe("card3"),
    cardSlide1: loadSfxSafe("cardSlide1"),
    cardFan2: loadSfxSafe("cardFan2"),
    chips1: loadSfxSafe("chips1"),
    chips2: loadSfxSafe("chips2"),
    coin1: loadSfxSafe("coin1"),
    crumple1: loadSfxSafe("crumple1"),
    foil1: loadSfxSafe("foil1"),
    generic1: loadSfxSafe("generic1"),
    glass1: loadSfxSafe("glass1"),
    highlight1: loadSfxSafe("highlight1"),
    highlight2: loadSfxSafe("highlight2"),
    holo1: loadSfxSafe("holo1"),
    multhit1: loadSfxSafe("multhit1"),
    multhit2: loadSfxSafe("multhit2"),
    negative: loadSfxSafe("negative"),
    other1: loadSfxSafe("other1"),
    paper1: loadSfxSafe("paper1"),
    polychrome1: loadSfxSafe("polychrome1"),
    slice1: loadSfxSafe("slice1"),
    tarot1: loadSfxSafe("tarot1"),
    timpani: loadSfxSafe("timpani"),
    whoosh: loadSfxSafe("whoosh"),
    win: loadSfxSafe("win"),
    music1: loadSfxSafe("music1"),
    music4: loadSfxSafe("music4"),
    silence: loadSfxSafe("silence")
};

function playSfx(key) {
    if (SFX[key]) {
        try {
            const ch = nextSfxCh;
            nextSfxCh = (nextSfxCh + 1) % 8;
            SFX[key].play(ch);
        } catch (e) {}
    }
}

let currentBgmName = "";
let musicEnabled = true;
let lang = "PT";

function tr(ptStr, enStr) {
    return lang === "EN" ? enStr : ptStr;
}

function itemName(it) {
    if (!it) return "";
    return (lang === "EN" && it.name_en) ? it.name_en : (it.name || "");
}

function itemDesc(it) {
    if (!it) return [];
    const raw = (lang === "EN" && it.desc_en && it.desc_en.length > 0) ? it.desc_en : (it.desc || []);
    if (it.hand_type && run && run.hands && run.hands[it.hand_type] && raw.length > 0) {
        const lvl = run.hands[it.hand_type].level || 1;
        const copy = raw.slice();
        copy[0] = copy[0].replace("(nv.1)", "(nv." + lvl + ")").replace("(lvl.1)", "(lvl." + lvl + ")");
        return copy;
    }
    return raw;
}

function formatNumber(n) {
    const s = String(Math.floor(Math.abs(n || 0)));
    if (s.length <= 3) return (n < 0 ? "-" : "") + s;
    const sep = lang === "EN" ? "," : ".";
    let out = "";
    let cnt = 0;
    for (let i = s.length - 1; i >= 0; i--) {
        if (cnt > 0 && cnt % 3 === 0) out = sep + out;
        out = s.charAt(i) + out;
        cnt++;
    }
    return (n < 0 ? "-" : "") + out;
}

function playMusic(filename) {
    if (!musicEnabled) return;
    const key = filename.indexOf("music4") !== -1 ? "music4" : "music1";
    if (currentBgmName === key) return;
    if (SFX[key]) {
        try {
            SFX[key].play(20);
            currentBgmName = key;
        } catch (e) {}
    }
}

function stopMusic() {
    currentBgmName = "";
    if (SFX.silence) {
        try {
            SFX.silence.play(20);
        } catch (e) {}
    }
}

function updateMusicLoop() {
}

const font = new Font("fonts/m6x11plus.ttf");
font.dropshadow = 0.0;
font.scale = 0.65;
font.getTextSize("ãáâàéêíóôõúçÃÁÂÀÉÊÍÓÔÕÚÇ");

const COL_WHITE       = Color.new(255, 255, 255, 128);
const COL_BLACK       = Color.new(12, 16, 18, 128);
const COL_HUD_BG      = Color.new(26, 35, 39, 128);
const COL_HUD_BORDER  = Color.new(217, 130, 43, 128);
const COL_HUD_BOX     = Color.new(40, 52, 58, 128);
const COL_HUD_WELL    = Color.new(18, 24, 27, 128);
const COL_DARK_PANEL  = Color.new(26, 35, 39, 125);
const COL_INNER_PANEL = Color.new(38, 50, 56, 125);
const COL_FELT_TRAY   = Color.new(14, 30, 25, 64);
const COL_CARD_WHITE  = Color.new(248, 246, 240, 128);
const COL_CARD_DIM    = Color.new(150, 148, 144, 128);
const COL_CHIPS       = Color.new(0, 157, 255, 128);
const COL_MULT        = Color.new(254, 95, 85, 128);
const COL_GOLD        = Color.new(243, 183, 27, 128);
const COL_BIG_BLIND   = Color.new(184, 134, 11, 128);
const COL_BOSS_BLIND  = Color.new(180, 68, 48, 128);
const COL_GREEN       = Color.new(68, 168, 110, 128);
const COL_PURPLE      = Color.new(138, 102, 224, 128);
const COL_ORANGE      = Color.new(255, 154, 0, 128);
const COL_GRAY        = Color.new(165, 175, 182, 128);
const COL_DIM         = Color.new(90, 102, 108, 128);
const COL_SHADOW      = Color.new(0, 0, 0, 82);
const COL_TEXT_SHADOW = Color.new(0, 0, 0, 108);
const COL_CRT_LINE    = Color.new(0, 0, 0, 22);

const TEX_NORMAL   = Color.new(128, 128, 128, 128);
const TEX_DIMMED   = Color.new(68, 68, 72, 128);
const TEX_FOIL     = Color.new(110, 145, 180, 128);
const TEX_HOLO     = Color.new(165, 110, 165, 128);
const TEX_POLY     = Color.new(165, 155, 100, 128);
const TEX_NEGATIVE = Color.new(70, 95, 130, 128);

const CARD_SRC_W = 25;
const CARD_SRC_H = 34;
const JOKER_SRC_W = 34;
const JOKER_SRC_H = 50;
const SHOP_SRC_W = 38;
const SHOP_SRC_H = 52;
const TAROT_SRC_W = 32;
const TAROT_SRC_H = 42;
const DECK_SRC_W = 50;
const DECK_SRC_H = 68;
const BLIND_SRC_W = 44;
const BLIND_SRC_H = 44;

function loadTex(path, linear) {
    const img = new Image(path);
    img.filter = linear ? LINEAR : NEAREST;
    return img;
}

const TEX = {
    bgSwirl: loadTex("textures/bg_swirl.png", true),
    deck0: loadTex("textures/deck_0.png", false),
    deck1: loadTex("textures/deck_1.png", false),
    enhancers: loadTex("textures/enhancers.png", false),
    jokers: loadTex("textures/jokers.png", false),
    tarots: loadTex("textures/tarots.png", false),
    vouchers: loadTex("textures/vouchers.png", false),
    boosters: loadTex("textures/boosters.png", false),
    blinds: loadTex("textures/blinds.png", false),
    logo: loadTex("textures/logo.png", true),
    pads: loadTex("textures/pads_sheet.png", false)
};

const PAD_ICONS = {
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
    down: { gx: 1, gy: 3 }
};

const BUTTON_TOKEN_MAP = {
    "X": ["cross"],
    "Quadrado": ["square"],
    "Square": ["square"],
    "Bola": ["circle"],
    "Circle": ["circle"],
    "O": ["circle"],
    "Triangulo": ["triangle"],
    "Triangle": ["triangle"],
    "Select": ["select"],
    "Start": ["start"],
    "L1": ["l1"],
    "R1": ["r1"],
    "L2": ["l2"],
    "R2": ["r2"],
    "L1/R1": ["l1", "r1"],
    "Esquerda / Direita": ["left", "right"],
    "Left / Right": ["left", "right"],
    "Cima / Baixo": ["up", "down"],
    "Up / Down": ["up", "down"]
};

let textMeasureCache = {};
let textMeasureCacheCount = 0;

function measureSegmentText(txt, sc) {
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
        leadPx: leadPx,
        trimmed: core
    };
    textMeasureCache[key] = res;
    textMeasureCacheCount++;
    return res;
}

function drawPadIcon(icon, x, y, size) {
    if (!icon) return;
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

function drawText(x, y, text, scale, color, align) {
    const sc = scale || 0.85;
    font.scale = sc;
    const fgCol = color || COL_WHITE;
    font.align = Font.ALIGN_LEFT;
    const str = String(text);
    if (str.length === 0) return;

    if (str.indexOf("[") === -1) {
        if ((!align || align === Font.ALIGN_LEFT) && str.charCodeAt(0) !== 32) {
            font.color = fgCol;
            font.print(x, y, str);
            return;
        }
        const m = measureSegmentText(str, sc);
        let drawX = x;
        if (align === Font.ALIGN_HCENTER || align === Font.ALIGN_CENTER) {
            drawX = Math.round(x - m.width / 2);
        } else if (align === Font.ALIGN_RIGHT) {
            drawX = Math.round(x - m.width);
        }
        if (m.trimmed.length > 0) {
            font.color = fgCol;
            font.print(drawX + m.leadPx, y, m.trimmed);
        }
        return;
    }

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

    const iconSize = Math.max(13, Math.round(18 * sc));
    let totalW = 0;
    for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        if (seg.icons) {
            totalW += seg.icons.length * (iconSize + 2) + 2;
        } else if (seg.text) {
            const cleanTxt = (i > 0 && segments[i - 1].icons) ? seg.text.replace(/^ +/, "") : seg.text;
            seg.m = measureSegmentText(cleanTxt, sc);
            totalW += seg.m.width;
        }
    }

    let curX = x;
    if (align === Font.ALIGN_HCENTER || align === Font.ALIGN_CENTER) {
        curX = Math.round(x - totalW / 2);
    } else if (align === Font.ALIGN_RIGHT) {
        curX = Math.round(x - totalW);
    }

    const iconY = Math.round(y + 18 * sc - iconSize / 2);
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

function drawWrappedText(x, y, maxW, lineH, maxLines, text, scale, color, align) {
    const sc = scale || 0.72;
    const words = String(text).split(" ");
    const lines = [];
    let curLine = "";
    for (let i = 0; i < words.length; i++) {
        const w = words[i];
        const testLine = curLine.length === 0 ? w : (curLine + " " + w);
        if (measureSegmentText(testLine, sc).width <= maxW || curLine.length === 0) {
            curLine = testLine;
        } else {
            lines.push(curLine);
            curLine = w;
        }
    }
    if (curLine.length > 0) lines.push(curLine);
    const count = Math.min(maxLines || 2, lines.length);
    for (let i = 0; i < count; i++) {
        drawText(x, y + i * lineH, lines[i], sc, color, align);
    }
    return count;
}

function drawTile(img, gx, gy, cellW, cellH, dx, dy, dw, dh, col, angle) {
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

function drawRoundedFill(x, y, w, h, col) {
    if (w < 8 || h < 8) {
        Draw.rect(x, y, w, h, col);
        return;
    }
    Draw.rect(x + 3, y, w - 6, 1, col);
    Draw.rect(x + 1, y + 1, w - 2, 2, col);
    Draw.rect(x, y + 3, w, h - 6, col);
    Draw.rect(x + 1, y + h - 3, w - 2, 2, col);
    Draw.rect(x + 3, y + h - 1, w - 6, 1, col);
}

function drawCardFill(x, y, w, h, col) {
    Draw.rect(x + 2, y, w - 4, 1, col);
    Draw.rect(x + 1, y + 1, w - 2, 1, col);
    Draw.rect(x, y + 2, w, h - 4, col);
    Draw.rect(x + 1, y + h - 2, w - 2, 1, col);
    Draw.rect(x + 2, y + h - 1, w - 4, 1, col);
}

function drawRoundedBox(x, y, w, h, fillCol, borderCol, noShadow) {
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

function drawChipIcon(cx, cy, r) {
    const d = (r || 7) * 2 + 2;
    const x = Math.round(cx - d / 2);
    const y = Math.round(cy - d / 2);
    drawTile(TEX.blinds, 7, 3, BLIND_SRC_W, BLIND_SRC_H, x + 1, y + 2, d, d, COL_SHADOW, 0);
    drawTile(TEX.blinds, 7, 3, BLIND_SRC_W, BLIND_SRC_H, x, y, d, d, TEX_NORMAL, 0);
}

function drawPanel(x, y, w, h, fillCol, borderCol) {
    drawRoundedBox(x, y, w, h, fillCol, borderCol, false);
}

let bgTime = 0.0;
let crtEnabled = false;
let gameSpeed = 1;
const BG_LAYER2_COL = Color.new(128, 128, 128, 56);
const BG_LAYER3_COL = Color.new(128, 128, 128, 36);

function drawSwirlBackground(theme) {
    bgTime += 0.022 * gameSpeed;
    const img = TEX.bgSwirl;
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

    const ox1 = qx + 20 + Math.sin(bgTime * 0.65) * 16;
    const oy1 = qy + 30 + Math.cos(bgTime * 0.50) * 24;
    img.startx = ox1;
    img.starty = oy1;
    img.endx = ox1 + 88;
    img.endy = oy1 + 68;
    img.width = 640;
    img.height = 448;
    img.angle = 0.0;
    img.color = TEX_NORMAL;
    img.draw(0, 0);

    const ox2 = qx + 22 + Math.cos(bgTime * 0.52) * 18;
    const oy2 = qy + 32 - Math.sin(bgTime * 0.74) * 24;
    img.startx = ox2 + 84;
    img.starty = oy2 + 64;
    img.endx = ox2;
    img.endy = oy2;
    img.width = 640;
    img.height = 448;
    img.color = BG_LAYER2_COL;
    img.draw(0, 0);

    const ox3 = qx + 24 - Math.sin(bgTime * 0.43 + 1.4) * 18;
    const oy3 = qy + 34 + Math.cos(bgTime * 0.61 + 0.8) * 22;
    img.startx = ox3 + 80;
    img.starty = oy3;
    img.endx = ox3;
    img.endy = oy3 + 60;
    img.width = 640;
    img.height = 448;
    img.color = BG_LAYER3_COL;
    img.draw(0, 0);
}

function drawCRTOverlay() {
    if (!crtEnabled) return;
    for (let y = 0; y < 448; y += 8) {
        Draw.rect(0, y, 640, 1, COL_CRT_LINE);
    }
}

const SUITS = ["Hearts", "Clubs", "Diamonds", "Spades"];
const SUIT_ROW = { Hearts: 0, Clubs: 1, Diamonds: 2, Spades: 3 };
const SUIT_NAME_PT = { Hearts: "Copas", Clubs: "Paus", Diamonds: "Ouros", Spades: "Espadas" };
const SUIT_COLOR = {
    Hearts: Color.new(250, 75, 70, 128),
    Diamonds: Color.new(245, 145, 45, 128),
    Clubs: Color.new(60, 185, 135, 128),
    Spades: Color.new(135, 165, 235, 128)
};

const RANKS = [
    { value: "2",     id: 2,  nominal: 2,  col: 0,  pt: "2",      isFace: false },
    { value: "3",     id: 3,  nominal: 3,  col: 1,  pt: "3",      isFace: false },
    { value: "4",     id: 4,  nominal: 4,  col: 2,  pt: "4",      isFace: false },
    { value: "5",     id: 5,  nominal: 5,  col: 3,  pt: "5",      isFace: false },
    { value: "6",     id: 6,  nominal: 6,  col: 4,  pt: "6",      isFace: false },
    { value: "7",     id: 7,  nominal: 7,  col: 5,  pt: "7",      isFace: false },
    { value: "8",     id: 8,  nominal: 8,  col: 6,  pt: "8",      isFace: false },
    { value: "9",     id: 9,  nominal: 9,  col: 7,  pt: "9",      isFace: false },
    { value: "10",    id: 10, nominal: 10, col: 8,  pt: "10",     isFace: false },
    { value: "Jack",  id: 11, nominal: 10, col: 9,  pt: "Valete", isFace: true },
    { value: "Queen", id: 12, nominal: 10, col: 10, pt: "Dama",   isFace: true },
    { value: "King",  id: 13, nominal: 10, col: 11, pt: "Rei",    isFace: true },
    { value: "Ace",   id: 14, nominal: 11, col: 12, pt: "Ás",     isFace: true }
];

const EDITION_NAME_PT = {
    foil: "Laminada",
    holo: "Holográfica",
    polychrome: "Policromática",
    negative: "Negativa"
};

function formatCardTitle(card) {
    if (card.faceDown && gameState !== STATE_SCORING) {
        return tr("Carta Virada", "Face Down Card");
    }
    if (card.enhancement === "m_stone") {
        return tr("Carta de Pedra (+50 Fichas)", "Stone Card (+50 Chips)");
    }
    let title = "";
    if (lang === "EN") {
        title = card.value + " of " + card.suit;
    } else {
        const suitPt = SUIT_NAME_PT[card.suit] || card.suit;
        title = card.ptRank + " de " + suitPt;
    }
    if (card.enhancement && ENHANCEMENTS[card.enhancement]) {
        title += " [" + itemName(ENHANCEMENTS[card.enhancement]) + "]";
    }
    if (card.edition) {
        const edLbl = lang === "EN" ? card.edition.toUpperCase() : (EDITION_NAME_PT[card.edition] || card.edition);
        title += " (" + edLbl + ")";
    }
    if (card.seal) title += " [" + tr("Selo ", "Seal ") + card.seal + "]";
    return title;
}

let uidCounter = 1;
function makePlayingCard(suit, rankObj, enhancement, edition, seal) {
    return {
        uid: uidCounter++,
        suit: suit,
        value: rankObj.value,
        id: rankObj.id,
        nominal: rankObj.nominal,
        col: rankObj.col,
        row: SUIT_ROW[suit],
        ptRank: rankObj.pt,
        isFace: rankObj.isFace,
        enhancement: enhancement || null,
        edition: edition || null,
        seal: seal || null,
        permaBonus: 0,
        selected: false,
        faceDown: false,
        animY: 0,
        popScale: 0,
        _drawX: 0,
        _drawY: 0
    };
}

function getDeckBackRow() {
    if (!run || !run.deckDef) return 0;
    const id = run.deckDef.id;
    if (id === "b_blue" || id === "b_nebula" || id === "b_checkered") return 1;
    if (id === "b_yellow" || id === "b_black" || id === "b_ghost" || id === "b_plasma") return 2;
    return 0;
}

function drawPlayingCardSprite(card, x, y, w, h, dimmed) {
    const yOff = Math.round(card.animY || 0);
    const pop = Math.round(card.popScale || 0);
    const dx = Math.round(x - pop / 2);
    const dy = Math.round(y + yOff - pop / 2);
    const dw = Math.round(w + pop);
    const dh = Math.round(h + pop);
    card._drawX = dx;
    card._drawY = dy;

    drawCardFill(dx + 3, dy + 4, dw, dh, COL_SHADOW);
    drawCardFill(dx - 1, dy - 1, dw + 2, dh + 2, COL_BLACK);

    if (card.faceDown && gameState !== STATE_SCORING) {
        drawCardFill(dx, dy, dw, dh, COL_CARD_WHITE);
        drawTile(TEX.deck1, 6, getDeckBackRow(), DECK_SRC_W, DECK_SRC_H, dx, dy, dw, dh, TEX_NORMAL, 0);
        return;
    }

    let cardFill = dimmed ? COL_CARD_DIM : COL_CARD_WHITE;
    if (!dimmed && card.edition) {
        if (card.edition === "foil") cardFill = Color.new(210, 232, 255, 128);
        else if (card.edition === "holo") cardFill = Color.new(248, 215, 248, 128);
        else if (card.edition === "polychrome") cardFill = Color.new(252, 242, 195, 128);
    } else if (!dimmed && card.enhancement) {
        if (card.enhancement === "m_bonus") cardFill = Color.new(225, 240, 255, 128);
        else if (card.enhancement === "m_mult") cardFill = Color.new(255, 228, 228, 128);
        else if (card.enhancement === "m_gold") cardFill = Color.new(255, 242, 185, 128);
        else if (card.enhancement === "m_steel") cardFill = Color.new(215, 222, 230, 128);
        else if (card.enhancement === "m_glass") cardFill = Color.new(220, 248, 255, 128);
        else if (card.enhancement === "m_lucky") cardFill = Color.new(248, 242, 210, 128);
    }
    drawCardFill(dx, dy, dw, dh, cardFill);
    Draw.rect(dx + 2, dy + 1, dw - 4, 1, COL_GRAY);
    Draw.rect(dx + 2, dy + dh - 2, dw - 4, 1, COL_GRAY);
    Draw.rect(dx + 1, dy + 2, 1, dh - 4, COL_GRAY);
    Draw.rect(dx + dw - 2, dy + 2, 1, dh - 4, COL_GRAY);

    if (card.enhancement === "m_stone") {
        drawTile(TEX.deck1, 6, 3, DECK_SRC_W, DECK_SRC_H, dx, dy, dw, dh, dimmed ? TEX_DIMMED : TEX_NORMAL, 0);
    } else {
        const isLowCol = card.col < 7;
        const dTex = isLowCol ? TEX.deck0 : TEX.deck1;
        const dCol = isLowCol ? card.col : (card.col - 7);
        drawTile(dTex, dCol, card.row, DECK_SRC_W, DECK_SRC_H, dx, dy, dw, dh, dimmed ? TEX_DIMMED : TEX_NORMAL, 0);
    }

    if (card.seal) {
        let sCol = COL_GOLD;
        if (card.seal === "Purple") sCol = COL_PURPLE;
        else if (card.seal === "Red") sCol = COL_MULT;
        else if (card.seal === "Blue") sCol = COL_CHIPS;
        Draw.rect(dx + dw - 12, dy + 4, 8, 8, COL_BLACK);
        Draw.rect(dx + dw - 11, dy + 5, 6, 6, sCol);
    }

    if (card.edition) {
        const bCol = card.edition === "foil" ? COL_CHIPS : (card.edition === "holo" ? COL_MULT : COL_GOLD);
        Draw.rect(dx, dy, dw, 2, bCol);
        Draw.rect(dx, dy + dh - 2, dw, 2, bCol);
    }
}

function drawJokerSprite(joker, x, y, w, h) {
    const pop = Math.round(joker.popScale || 0);
    const dx = Math.round(x - pop / 2);
    const dy = Math.round(y - pop / 2);
    const dw = Math.round(w + pop);
    const dh = Math.round(h + pop);
    joker._drawX = dx;
    joker._drawY = dy;

    Draw.rect(dx + 3, dy + 4, dw, dh, COL_SHADOW);
    let tint = TEX_NORMAL;
    if (joker.edition === "foil") tint = TEX_FOIL;
    else if (joker.edition === "holo") tint = TEX_HOLO;
    else if (joker.edition === "polychrome") tint = TEX_POLY;
    else if (joker.edition === "negative") tint = TEX_NEGATIVE;

    const origY = (joker.sheet || 0) * 8 + joker.gy;
    const flatIdx = Math.min(149, origY * 10 + joker.gx);
    const gx = flatIdx % 15;
    const gy = Math.floor(flatIdx / 15);
    drawTile(TEX.jokers, gx, gy, JOKER_SRC_W, JOKER_SRC_H, dx, dy, dw, dh, tint, 0);
}

function drawConsumableSprite(item, x, y, w, h) {
    const dx = Math.round(x);
    const dy = Math.round(y);
    item._drawX = dx;
    item._drawY = dy;
    Draw.rect(dx + 3, dy + 4, w, h, COL_SHADOW);
    drawTile(TEX.tarots, item.gx, item.gy, TAROT_SRC_W, TAROT_SRC_H, dx, dy, w, h, TEX_NORMAL, 0);
}

const STATE_TITLE        = 0;
const STATE_BLIND_SELECT = 1;
const STATE_PLAYING      = 2;
const STATE_SCORING      = 3;
const STATE_ROUND_EVAL   = 4;
const STATE_SHOP         = 5;
const STATE_PACK_OPEN    = 6;
const STATE_HANDS_VIEW   = 7;
const STATE_GAME_OVER    = 8;
const STATE_VICTORY      = 9;
const STATE_PAUSE        = 10;

let gameState = STATE_TITLE;
let prevGameState = STATE_PLAYING;
let selectedDeckIdx = 0;
let run = null;

function getBlindTargetAmount(ante, scalingMult) {
    const baseAmounts = [300, 800, 2000, 5000, 11000, 20000, 35000, 50000];
    let base = 300;
    if (ante <= 8) {
        base = baseAmounts[Math.max(0, ante - 1)];
    } else {
        const extra = ante - 8;
        base = Math.floor(50000 * Math.pow(1.8 + extra * 0.35, extra));
    }
    return Math.floor(base * (scalingMult || 1));
}

function hasJoker(jokerId) {
    if (!run) return false;
    for (let i = 0; i < run.jokers.length; i++) {
        if (run.jokers[i].id === jokerId) return true;
    }
    return false;
}

function cloneJoker(template) {
    const j = JSON.parse(JSON.stringify(template));
    j.uid = uidCounter++;
    j.popScale = 0;
    j.dynMult = 0;
    j.dynChips = 0;
    j.dynXmult = 1.0;
    j.sellValue = Math.max(1, Math.floor(j.cost / 2));
    return j;
}

function cloneConsumable(template, kind) {
    const c = JSON.parse(JSON.stringify(template));
    c.uid = uidCounter++;
    c.set = kind;
    c.sellValue = Math.max(1, Math.floor((c.cost || 3) / 2));
    return c;
}

function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
    }
    return arr;
}

function pickRandomBoss(ante) {
    const bosses = BLINDS.filter(b => b.is_boss && (!b.showdown || (ante % 8 === 0)));
    const pool = (ante % 8 === 0) ? BLINDS.filter(b => b.showdown) : bosses.filter(b => !b.showdown);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || BLINDS[2];
    return JSON.parse(JSON.stringify(chosen));
}

function startNewRun(deckTemplate) {
    const cfg = deckTemplate.config || {};
    const handsMap = {};
    POKER_HANDS.forEach(h => {
        handsMap[h.id] = {
            id: h.id,
            name: h.name,
            name_en: h.name_en || h.id,
            level: 1,
            chips: h.chips,
            mult: h.mult,
            l_chips: h.l_chips,
            l_mult: h.l_mult,
            played: 0
        };
    });

    const fullDeck = [];
    for (let s = 0; s < SUITS.length; s++) {
        for (let r = 0; r < RANKS.length; r++) {
            let suit = SUITS[s];
            let rankObj = RANKS[r];
            if (cfg.remove_faces && rankObj.isFace && rankObj.value !== "Ace") {
                continue;
            }
            if (deckTemplate.id === "b_checkered") {
                if (suit === "Clubs") suit = "Spades";
                if (suit === "Diamonds") suit = "Hearts";
            }
            if (cfg.randomize_rank_suit) {
                suit = SUITS[Math.floor(Math.random() * SUITS.length)];
                rankObj = RANKS[Math.floor(Math.random() * RANKS.length)];
            }
            fullDeck.push(makePlayingCard(suit, rankObj, null, null, null));
        }
    }

    run = {
        deckDef: deckTemplate,
        fullDeck: fullDeck,
        drawPile: [],
        hand: [],
        jokers: [],
        consumables: [],
        vouchersUsed: {},
        hands: handsMap,
        ante: 1,
        round: 1,
        dollars: 4 + (cfg.dollars || 0),
        bankruptAt: 0,
        baseHands: 4 + (cfg.hands || 0),
        baseDiscards: 3 + (cfg.discards || 0),
        handSize: 8 + (cfg.hand_size || 0),
        maxJokers: 5 + (cfg.joker_slot || 0),
        maxConsumables: 2 + (cfg.consumable_slot || 0),
        anteScaling: cfg.ante_scaling || 1,
        noInterest: !!cfg.no_interest,
        extraHandBonus: cfg.extra_hand_bonus || 1,
        extraDiscardBonus: cfg.extra_discard_bonus || 0,
        interestCap: 25,
        rerollBaseCost: 5,
        rerollCost: 5,
        tarotUsedCount: 0,
        planetUsedCount: 0,
        skipsCount: 0,
        blindIdx: 0,
        blindsChoices: [
            JSON.parse(JSON.stringify(BLINDS[0])),
            JSON.parse(JSON.stringify(BLINDS[1])),
            pickRandomBoss(1)
        ],
        currentBlind: null,
        targetScore: 300,
        roundScore: 0,
        handsLeft: 4,
        discardsLeft: 3,
        sortMode: "rank",
        focusZone: 0,
        handCursor: 0,
        jokerCursor: 0,
        consCursor: 0,
        previewHand: null,
        statusMsg: "",
        statusTimer: 0,
        evalData: null,
        shopItems: [],
        shopVoucher: null,
        shopPacks: [],
        shopCursor: 0,
        shopZone: 0,
        activePack: null,
        packCards: [],
        packHand: [],
        packCursor: 0,
        packZone: 0,
        packPicksLeft: 1
    };

    if (deckTemplate.id === "b_magic") {
        run.maxConsumables = 3;
        const fool = TAROTS.find(t => t.id === "c_fool") || TAROTS[0];
        run.consumables.push(cloneConsumable(fool, "Tarot"));
        run.consumables.push(cloneConsumable(fool, "Tarot"));
    } else if (deckTemplate.id === "b_ghost") {
        const hex = SPECTRALS.find(s => s.id === "c_hex") || SPECTRALS[0];
        run.consumables.push(cloneConsumable(hex, "Spectral"));
    }

    playSfx("cardFan2");
    playMusic("music1.wav");
    gameState = STATE_BLIND_SELECT;
}

function evaluatePokerHand(selectedCards) {
    if (!selectedCards || selectedCards.length === 0) {
        return null;
    }

    const fourFingers = hasJoker("j_four_fingers");
    const shortcut = hasJoker("j_shortcut");
    const smeared = hasJoker("j_smeared");
    const splash = hasJoker("j_splash");
    const minFlushStraight = fourFingers ? 4 : 5;

    const nonStone = selectedCards.filter(c => c.enhancement !== "m_stone");
    const stones = selectedCards.filter(c => c.enhancement === "m_stone");

    const rankMap = {};
    for (let i = 0; i < nonStone.length; i++) {
        const c = nonStone[i];
        if (!rankMap[c.id]) rankMap[c.id] = [];
        rankMap[c.id].push(c);
    }

    const groups = Object.values(rankMap).sort((a, b) => {
        if (b.length !== a.length) return b.length - a.length;
        return b[0].id - a[0].id;
    });

    let flushCards = null;
    for (let s = 0; s < SUITS.length; s++) {
        const targetSuit = SUITS[s];
        const matching = nonStone.filter(c => {
            if (c.enhancement === "m_wild") return true;
            if (smeared) {
                const isRed1 = (c.suit === "Hearts" || c.suit === "Diamonds");
                const isRed2 = (targetSuit === "Hearts" || targetSuit === "Diamonds");
                return isRed1 === isRed2;
            }
            return c.suit === targetSuit;
        });
        if (matching.length >= minFlushStraight) {
            flushCards = matching;
            break;
        }
    }

    let straightCards = null;
    if (nonStone.length >= minFlushStraight) {
        const byRank = {};
        nonStone.forEach(c => { byRank[c.id] = c; });
        const uniqueRanks = Object.keys(byRank).map(Number).sort((a, b) => b - a);
        if (byRank[14]) uniqueRanks.push(1);

        for (let i = 0; i <= uniqueRanks.length - minFlushStraight; i++) {
            const chain = [byRank[uniqueRanks[i] === 1 ? 14 : uniqueRanks[i]]];
            let prev = uniqueRanks[i];
            for (let j = i + 1; j < uniqueRanks.length; j++) {
                const diff = prev - uniqueRanks[j];
                if (diff === 1 || (shortcut && diff === 2)) {
                    chain.push(byRank[uniqueRanks[j] === 1 ? 14 : uniqueRanks[j]]);
                    prev = uniqueRanks[j];
                    if (chain.length >= minFlushStraight) break;
                } else if (diff > (shortcut ? 2 : 1)) {
                    break;
                }
            }
            if (chain.length >= minFlushStraight) {
                straightCards = chain;
                break;
            }
        }
    }

    let handId = "High Card";
    let scoring = [];

    const maxGroupLen = groups.length > 0 ? groups[0].length : 0;
    const secondGroupLen = groups.length > 1 ? groups[1].length : 0;

    if (maxGroupLen >= 5 && flushCards) {
        handId = "Flush Five";
        scoring = selectedCards.slice();
    } else if (maxGroupLen >= 3 && secondGroupLen >= 2 && flushCards) {
        handId = "Flush House";
        scoring = selectedCards.slice();
    } else if (maxGroupLen >= 5) {
        handId = "Five of a Kind";
        scoring = groups[0].slice();
    } else if (straightCards && flushCards) {
        handId = "Straight Flush";
        scoring = selectedCards.slice();
    } else if (maxGroupLen === 4) {
        handId = "Four of a Kind";
        scoring = groups[0].slice();
    } else if (maxGroupLen === 3 && secondGroupLen >= 2) {
        handId = "Full House";
        scoring = groups[0].concat(groups[1]);
    } else if (flushCards) {
        handId = "Flush";
        scoring = flushCards.slice();
    } else if (straightCards) {
        handId = "Straight";
        scoring = straightCards.slice();
    } else if (maxGroupLen === 3) {
        handId = "Three of a Kind";
        scoring = groups[0].slice();
    } else if (maxGroupLen === 2 && secondGroupLen === 2) {
        handId = "Two Pair";
        scoring = groups[0].concat(groups[1]);
    } else if (maxGroupLen === 2) {
        handId = "Pair";
        scoring = groups[0].slice();
    } else {
        handId = "High Card";
        if (groups.length > 0) scoring = [groups[0][0]];
    }

    if (splash) {
        scoring = selectedCards.slice();
    } else {
        stones.forEach(sc => {
            if (scoring.indexOf(sc) === -1) scoring.push(sc);
        });
    }

    const hData = run.hands[handId] || run.hands["High Card"];
    return {
        handId: handId,
        name: hData.name,
        name_en: hData.name_en || handId,
        level: hData.level,
        baseChips: hData.chips,
        baseMult: hData.mult,
        scoringCards: scoring,
        hasPair: (maxGroupLen >= 2),
        hasThree: (maxGroupLen >= 3),
        hasFour: (maxGroupLen >= 4),
        hasTwoPair: (maxGroupLen >= 2 && secondGroupLen >= 2) || (handId === "Full House") || (handId === "Flush House"),
        hasStraight: !!straightCards,
        hasFlush: !!flushCards
    };
}

function updateHandPreview() {
    if (!run) return;
    const sel = run.hand.filter(c => c.selected);
    if (sel.length === 0 || sel.some(c => c.faceDown)) {
        run.previewHand = null;
    } else {
        run.previewHand = evaluatePokerHand(sel);
    }
}

function sortPlayerHand() {
    if (!run) return;
    if (run.sortMode === "rank") {
        run.hand.sort((a, b) => {
            if (b.id !== a.id) return b.id - a.id;
            return a.row - b.row;
        });
    } else {
        run.hand.sort((a, b) => {
            if (a.row !== b.row) return a.row - b.row;
            return b.id - a.id;
        });
    }
    if (run.handCursor >= run.hand.length) {
        run.handCursor = Math.max(0, run.hand.length - 1);
    }
}

function drawCardsToHand(count) {
    const blindId = (run && run.currentBlind && !hasJoker("j_chicot")) ? run.currentBlind.id : "";
    const pareidolia = hasJoker("j_pareidolia");
    for (let i = 0; i < count; i++) {
        if (run.drawPile.length === 0) break;
        const c = run.drawPile.pop();
        c.selected = false;
        c.faceDown = false;
        if (blindId === "bl_wheel" && Math.random() < (1.0 / 7.0)) {
            c.faceDown = true;
        } else if (blindId === "bl_house" && (run.handsPlayedThisRound || 0) === 0) {
            c.faceDown = true;
        } else if (blindId === "bl_mark" && ((c.isFace && c.value !== "Ace") || pareidolia)) {
            c.faceDown = true;
        } else if (blindId === "bl_fish" && (run.handsPlayedThisRound || 0) > 0) {
            c.faceDown = true;
        }
        c.animY = 20;
        c.popScale = 0;
        run.hand.push(c);
    }
    sortPlayerHand();
    updateHandPreview();
}

function isCardDebuffed(card) {
    if (!run || !run.currentBlind || hasJoker("j_chicot")) return false;
    const b = run.currentBlind;
    if (b.suit_debuff) {
        if (card.enhancement === "m_wild" || card.suit === b.suit_debuff) return true;
    }
    if (b.face_debuff) {
        if ((card.isFace && card.value !== "Ace") || hasJoker("j_pareidolia")) return true;
    }
    return false;
}

let scoringEvents = [];
let scoringTimer = 0;
let liveChips = 0;
let liveMult = 0;
let activeBannerText = "";
let activeBannerColor = COL_GOLD;
let activeBannerTimer = 0;
let activeScoreTarget = null;
let lastScoredHandName = "";
let lastScoredHandLevel = 1;
let playedHandCards = [];

function showBanner(txt, col, targetObj) {
    activeBannerText = txt;
    activeBannerColor = col || COL_GOLD;
    activeBannerTimer = 28;
    activeScoreTarget = targetObj || null;
}

function startBlindRound() {
    const blind = run.blindsChoices[run.blindIdx];
    run.currentBlind = blind;
    const baseTarget = getBlindTargetAmount(run.ante, run.anteScaling);
    run.targetScore = Math.floor(baseTarget * blind.mult);
    run.roundScore = 0;
    run.handsPlayedThisRound = 0;

    let extraHands = 0;
    let extraDiscards = 0;
    let extraHandSize = 0;
    run.jokers.forEach(j => {
        if (j.id === "j_drunkard") extraDiscards += 1;
        if (j.id === "j_merry_andy") { extraDiscards += 3; extraHandSize -= 1; }
        if (j.id === "j_juggler") extraHandSize += 1;
        if (j.id === "j_troubadour") { extraHandSize += 2; extraHands -= 1; }
        if (j.id === "j_stuntman") extraHandSize -= 2;
        if (j.id === "j_burglar") { extraHands += 3; extraDiscards = -99; }
    });

    run.handsLeft = Math.max(1, run.baseHands + extraHands);
    run.discardsLeft = Math.max(0, run.baseDiscards + extraDiscards);
    if (blind.id === "bl_needle") run.handsLeft = 1;
    if (blind.id === "bl_water") run.discardsLeft = 0;

    const effHandSize = Math.max(1, run.handSize + extraHandSize - (blind.id === "bl_manacle" ? 1 : 0));
    run.effHandSize = effHandSize;

    run.drawPile = run.fullDeck.slice();
    shuffleArray(run.drawPile);
    run.hand = [];
    drawCardsToHand(effHandSize);

    run.focusZone = 0;
    run.handCursor = 0;
    run.previewHand = null;

    playSfx("cardFan2");
    if (blind.is_boss) {
        playMusic("music4.wav");
    } else {
        playMusic("music1.wav");
    }
    gameState = STATE_PLAYING;
}

function executePlayHand() {
    const selected = run.hand.filter(c => c.selected);
    if (selected.length === 0 || selected.length > 5) return;

    if (run.currentBlind && run.currentBlind.id === "bl_psychic" && !hasJoker("j_chicot") && selected.length < 5) {
        playSfx("cancel");
        showBanner(tr("O Psíquico: Deve jogar 5 cartas!", "The Psychic: Must play 5 cards!"), COL_MULT);
        return;
    }

    const evalRes = evaluatePokerHand(selected);
    if (!evalRes) return;

    run.handsLeft -= 1;
    run.handsPlayedThisRound = (run.handsPlayedThisRound || 0) + 1;
    const hObj = run.hands[evalRes.handId];
    hObj.played += 1;
    lastScoredHandName = lang === "EN" ? evalRes.name_en : evalRes.name;
    lastScoredHandLevel = evalRes.level;

    playedHandCards = selected.slice();
    for (let i = 0; i < playedHandCards.length; i++) {
        playedHandCards[i].faceDown = false;
        playedHandCards[i].animY = 0;
    }
    run.hand = run.hand.filter(c => !c.selected);
    if (run.handCursor >= run.hand.length) run.handCursor = Math.max(0, run.hand.length - 1);
    run.previewHand = null;

    scoringEvents = [];
    liveChips = evalRes.baseChips;
    liveMult = evalRes.baseMult;

    if (run.currentBlind && run.currentBlind.id === "bl_flint" && !hasJoker("j_chicot")) {
        liveChips = Math.max(1, Math.floor(liveChips / 2));
        liveMult = Math.max(1, Math.floor(liveMult / 2));
    }

    if (run.currentBlind && run.currentBlind.id === "bl_tooth" && !hasJoker("j_chicot")) {
        run.dollars -= playedHandCards.length;
    }

    const chipsWord = tr("Fichas", "Chips");
    const multWord = tr("Multi", "Mult");

    const pareidolia = hasJoker("j_pareidolia");
    for (let i = 0; i < evalRes.scoringCards.length; i++) {
        const card = evalRes.scoringCards[i];
        const isFirstFace = (card.isFace && card.value !== "Ace") || pareidolia;
        const debuffed = isCardDebuffed(card);

        let retriggers = 1;
        if (card.seal === "Red") retriggers += 1;
        if (i === 0 && hasJoker("j_hanging_chad")) retriggers += 2;
        if (isFirstFace && hasJoker("j_sock_and_buskin")) retriggers += 1;
        if (card.id >= 2 && card.id <= 5 && hasJoker("j_hack")) retriggers += 1;

        for (let rt = 0; rt < retriggers; rt++) {
            if (debuffed) {
                scoringEvents.push({
                    type: "card",
                    card: card,
                    dChips: 0,
                    dMult: 0,
                    xMult: 1,
                    dMoney: 0,
                    text: tr("Desativada!", "Debuffed!"),
                    col: COL_GRAY,
                    sfx: "cancel"
                });
                continue;
            }

            let cChips = (card.enhancement === "m_stone" ? 50 : card.nominal) + (card.permaBonus || 0);
            let cMult = 0;
            let cXmult = 1.0;
            let cMoney = 0;

            if (card.enhancement === "m_bonus") cChips += 30;
            if (card.enhancement === "m_mult") cMult += 4;
            if (card.enhancement === "m_glass") cXmult *= 2.0;
            if (card.enhancement === "m_lucky") {
                if (Math.random() < 0.2) cMult += 20;
                if (Math.random() < 0.067) cMoney += 20;
            }
            if (card.seal === "Gold") cMoney += 3;

            if (card.edition === "foil") cChips += 50;
            else if (card.edition === "holo") cMult += 10;
            else if (card.edition === "polychrome") cXmult *= 1.5;

            if (hasJoker("j_hiker")) card.permaBonus = (card.permaBonus || 0) + 5;

            scoringEvents.push({
                type: "card",
                card: card,
                dChips: cChips,
                dMult: cMult,
                xMult: cXmult,
                dMoney: cMoney,
                text: "+" + cChips + " " + chipsWord + (cMult > 0 ? " +" + cMult + " " + multWord : ""),
                col: cMult > 0 ? COL_MULT : COL_CHIPS,
                sfx: cMult > 0 ? "multhit1" : "chips1"
            });

            for (let jIdx = 0; jIdx < run.jokers.length; jIdx++) {
                const j = run.jokers[jIdx];
                const isFaceCard = (card.isFace && card.value !== "Ace") || pareidolia;
                const matchesSuit = (targetSuit) => {
                    if (card.enhancement === "m_stone") return false;
                    if (card.enhancement === "m_wild") return true;
                    if (hasJoker("j_smeared")) {
                        return ((card.suit === "Hearts" || card.suit === "Diamonds") === (targetSuit === "Hearts" || targetSuit === "Diamonds"));
                    }
                    return card.suit === targetSuit;
                };

                if (j.id === "j_greedy_joker" && matchesSuit("Diamonds")) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 0, dMult: 3, xMult: 1, dMoney: 0, text: "+3 " + multWord, col: COL_MULT, sfx: "multhit1" });
                } else if (j.id === "j_lusty_joker" && matchesSuit("Hearts")) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 0, dMult: 3, xMult: 1, dMoney: 0, text: "+3 " + multWord, col: COL_MULT, sfx: "multhit1" });
                } else if (j.id === "j_wrathful_joker" && matchesSuit("Spades")) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 0, dMult: 3, xMult: 1, dMoney: 0, text: "+3 " + multWord, col: COL_MULT, sfx: "multhit1" });
                } else if (j.id === "j_gluttenous_joker" && matchesSuit("Clubs")) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 0, dMult: 3, xMult: 1, dMoney: 0, text: "+3 " + multWord, col: COL_MULT, sfx: "multhit1" });
                } else if (j.id === "j_fibonacci" && (card.id === 14 || card.id === 2 || card.id === 3 || card.id === 5 || card.id === 8)) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 0, dMult: 8, xMult: 1, dMoney: 0, text: "+8 " + multWord, col: COL_MULT, sfx: "multhit1" });
                } else if (j.id === "j_even_steven" && card.id <= 10 && card.id % 2 === 0) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 0, dMult: 4, xMult: 1, dMoney: 0, text: "+4 " + multWord, col: COL_MULT, sfx: "multhit1" });
                } else if (j.id === "j_odd_todd" && (card.id === 14 || (card.id <= 9 && card.id % 2 === 1))) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 31, dMult: 0, xMult: 1, dMoney: 0, text: "+31 " + chipsWord, col: COL_CHIPS, sfx: "chips1" });
                } else if (j.id === "j_scholar" && card.id === 14) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 20, dMult: 4, xMult: 1, dMoney: 0, text: "+20 " + chipsWord + " +4 " + multWord, col: COL_MULT, sfx: "multhit1" });
                } else if (j.id === "j_scary_face" && isFaceCard) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 30, dMult: 0, xMult: 1, dMoney: 0, text: "+30 " + chipsWord, col: COL_CHIPS, sfx: "chips1" });
                } else if (j.id === "j_smiley" && isFaceCard) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 0, dMult: 5, xMult: 1, dMoney: 0, text: "+5 " + multWord, col: COL_MULT, sfx: "multhit1" });
                } else if (j.id === "j_walkie_talkie" && (card.id === 10 || card.id === 4)) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 10, dMult: 4, xMult: 1, dMoney: 0, text: "+10 " + chipsWord + " +4 " + multWord, col: COL_MULT, sfx: "multhit1" });
                } else if (j.id === "j_arrowhead" && matchesSuit("Spades")) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 50, dMult: 0, xMult: 1, dMoney: 0, text: "+50 " + chipsWord, col: COL_CHIPS, sfx: "chips1" });
                } else if (j.id === "j_onyx_agate" && matchesSuit("Clubs")) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 0, dMult: 7, xMult: 1, dMoney: 0, text: "+7 " + multWord, col: COL_MULT, sfx: "multhit1" });
                } else if (j.id === "j_rough_gem" && matchesSuit("Diamonds")) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 0, dMult: 0, xMult: 1, dMoney: 1, text: "+$1", col: COL_GOLD, sfx: "coin1" });
                } else if (j.id === "j_bloodstone" && matchesSuit("Hearts") && Math.random() < 0.5) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 0, dMult: 0, xMult: 1.5, dMoney: 0, text: "X1.5 " + multWord, col: COL_MULT, sfx: "multhit2" });
                } else if (j.id === "j_triboulet" && (card.id === 12 || card.id === 13)) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 0, dMult: 0, xMult: 2.0, dMoney: 0, text: "X2 " + multWord, col: COL_MULT, sfx: "multhit2" });
                } else if (j.id === "j_photograph" && isFaceCard && i === 0) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 0, dMult: 0, xMult: 2.0, dMoney: 0, text: "X2 " + multWord, col: COL_MULT, sfx: "multhit2" });
                } else if (j.id === "j_business" && isFaceCard && Math.random() < 0.5) {
                    scoringEvents.push({ type: "joker", joker: j, dChips: 0, dMult: 0, xMult: 1, dMoney: 2, text: "+$2", col: COL_GOLD, sfx: "coin1" });
                }
            }
        }
    }

    const mimeRetrig = hasJoker("j_mime") ? 2 : 1;
    let lowestHeldCard = null;
    for (let i = 0; i < run.hand.length; i++) {
        const hc = run.hand[i];
        if (hc.enhancement !== "m_stone" && hc.id !== 14) {
            if (!lowestHeldCard || hc.nominal < lowestHeldCard.nominal) lowestHeldCard = hc;
        }
        for (let m = 0; m < mimeRetrig; m++) {
            if (hc.enhancement === "m_steel") {
                scoringEvents.push({
                    type: "held",
                    card: hc,
                    dChips: 0,
                    dMult: 0,
                    xMult: 1.5,
                    dMoney: 0,
                    text: tr("Aco X1.5 Multi", "Steel X1.5 Mult"),
                    col: COL_MULT,
                    sfx: "multhit2"
                });
            }
            if (hc.id === 13 && hasJoker("j_baron")) {
                scoringEvents.push({
                    type: "held",
                    card: hc,
                    dChips: 0,
                    dMult: 0,
                    xMult: 1.5,
                    dMoney: 0,
                    text: tr("Barao X1.5 Multi", "Baron X1.5 Mult"),
                    col: COL_MULT,
                    sfx: "multhit2"
                });
            }
            if (hc.id === 12 && hasJoker("j_shoot_the_moon")) {
                scoringEvents.push({
                    type: "held",
                    card: hc,
                    dChips: 0,
                    dMult: 13,
                    xMult: 1,
                    dMoney: 0,
                    text: "+13 " + multWord,
                    col: COL_MULT,
                    sfx: "multhit1"
                });
            }
        }
    }
    if (lowestHeldCard && hasJoker("j_raised_fist")) {
        scoringEvents.push({
            type: "held",
            card: lowestHeldCard,
            dChips: 0,
            dMult: lowestHeldCard.nominal * 2,
            xMult: 1,
            dMoney: 0,
            text: "+" + (lowestHeldCard.nominal * 2) + " " + multWord,
            col: COL_MULT,
            sfx: "multhit1"
        });
    }

    for (let jIdx = 0; jIdx < run.jokers.length; jIdx++) {
        let j = run.jokers[jIdx];
        let effJ = j;
        if (j.id === "j_blueprint" && jIdx + 1 < run.jokers.length) {
            effJ = run.jokers[jIdx + 1];
        } else if (j.id === "j_brainstorm" && run.jokers.length > 1) {
            effJ = run.jokers[0];
        }

        let jChips = 0;
        let jMult = 0;
        let jXmult = 1.0;

        if (effJ.id === "j_joker") jMult += 4;
        else if (effJ.id === "j_jolly" && evalRes.hasPair) jMult += 8;
        else if (effJ.id === "j_zany" && evalRes.hasThree) jMult += 12;
        else if (effJ.id === "j_mad" && evalRes.hasTwoPair) jMult += 10;
        else if (effJ.id === "j_crazy" && evalRes.hasStraight) jMult += 12;
        else if (effJ.id === "j_droll" && evalRes.hasFlush) jMult += 10;
        else if (effJ.id === "j_sly" && evalRes.hasPair) jChips += 50;
        else if (effJ.id === "j_wily" && evalRes.hasThree) jChips += 100;
        else if (effJ.id === "j_clever" && evalRes.hasTwoPair) jChips += 80;
        else if (effJ.id === "j_devious" && evalRes.hasStraight) jChips += 100;
        else if (effJ.id === "j_crafty" && evalRes.hasFlush) jChips += 80;
        else if (effJ.id === "j_half" && playedHandCards.length <= 3) jMult += 20;
        else if (effJ.id === "j_stencil") jXmult *= Math.max(1, (run.maxJokers - run.jokers.length) + 1);
        else if (effJ.id === "j_banner") jChips += run.discardsLeft * 30;
        else if (effJ.id === "j_mystic_summit" && run.discardsLeft === 0) jMult += 15;
        else if (effJ.id === "j_misprint") jMult += Math.floor(Math.random() * 24);
        else if (effJ.id === "j_abstract") jMult += run.jokers.length * 3;
        else if (effJ.id === "j_gros_michel") jMult += 15;
        else if (effJ.id === "j_supernova") jMult += hObj.played;
        else if (effJ.id === "j_blue_joker") jChips += run.drawPile.length * 2;
        else if (effJ.id === "j_ice_cream") jChips += Math.max(0, 100 - (hObj.played * 5));
        else if (effJ.id === "j_cavendish") jXmult *= 3.0;
        else if (effJ.id === "j_card_sharp" && hObj.played > 1) jXmult *= 3.0;
        else if (effJ.id === "j_acrobat" && run.handsLeft === 0) jXmult *= 3.0;
        else if (effJ.id === "j_duo" && evalRes.hasPair) jXmult *= 2.0;
        else if (effJ.id === "j_trio" && evalRes.hasThree) jXmult *= 3.0;
        else if (effJ.id === "j_family" && evalRes.hasFour) jXmult *= 4.0;
        else if (effJ.id === "j_order" && evalRes.hasStraight) jXmult *= 3.0;
        else if (effJ.id === "j_tribe" && evalRes.hasFlush) jXmult *= 2.0;
        else if (effJ.id === "j_stuntman") jChips += 250;
        else if (effJ.id === "j_bull") jChips += Math.max(0, run.dollars * 2);
        else if (effJ.id === "j_bootstraps") jMult += Math.floor(Math.max(0, run.dollars) / 5) * 2;
        else if (effJ.id === "j_fortune_teller") jMult += (run.tarotUsedCount || 1);
        else if (effJ.id === "j_popcorn") jMult += 20;
        else if (effJ.id === "j_ramen") jXmult *= 2.0;
        else if (effJ.id === "j_blackboard") {
            const allBlack = run.hand.every(hc => hc.suit === "Spades" || hc.suit === "Clubs");
            if (allBlack) jXmult *= 3.0;
        } else if (effJ.id === "j_flower_pot" && playedHandCards.length >= 4) {
            jXmult *= 3.0;
        } else if (effJ.id === "j_swashbuckler") {
            let sumSell = 0;
            run.jokers.forEach(oj => { if (oj !== j) sumSell += (oj.sellValue || 2); });
            jMult += sumSell;
        } else {
            if (effJ.rarity === 3) jXmult *= 1.5;
            else if (effJ.rarity === 2) jMult += 8;
            else jMult += 4;
        }

        if (j.edition === "foil") jChips += 50;
        else if (j.edition === "holo") jMult += 10;
        else if (j.edition === "polychrome") jXmult *= 1.5;

        if (jChips > 0 || jMult > 0 || jXmult > 1.0) {
            let lbl = "";
            if (jChips > 0) lbl += "+" + jChips + " " + chipsWord + " ";
            if (jMult > 0) lbl += "+" + jMult + " " + multWord + " ";
            if (jXmult > 1.0) lbl += "X" + jXmult + " " + multWord;
            scoringEvents.push({
                type: "joker",
                joker: j,
                dChips: jChips,
                dMult: jMult,
                xMult: jXmult,
                dMoney: 0,
                text: lbl.trim(),
                col: jXmult > 1.0 || jMult > 0 ? COL_MULT : COL_CHIPS,
                sfx: jXmult > 1.0 ? "multhit2" : (jMult > 0 ? "multhit1" : "chips1")
            });
        }
    }

    if (run.deckDef.id === "b_plasma") {
        scoringEvents.push({
            type: "plasma",
            text: tr("Plasma: Equilibrado!", "Plasma: Balanced!"),
            col: COL_PURPLE,
            sfx: "polychrome1"
        });
    }

    scoringTimer = 0;
    playSfx("card1");
    gameState = STATE_SCORING;
}

function updateScoringAnimation() {
    scoringTimer++;
    const stepInterval = Math.max(4, Math.floor(14 / gameSpeed));

    if (scoringTimer >= stepInterval) {
        scoringTimer = 0;
        if (scoringEvents.length > 0) {
            const ev = scoringEvents.shift();
            if (ev.type === "plasma") {
                const avg = Math.floor((liveChips + liveMult) / 2);
                liveChips = avg;
                liveMult = avg;
            } else {
                liveChips += (ev.dChips || 0);
                liveMult += (ev.dMult || 0);
                if (ev.xMult && ev.xMult > 1.0) {
                    liveMult = Math.max(1, Math.floor(liveMult * ev.xMult));
                }
                if (ev.dMoney && ev.dMoney > 0) {
                    run.dollars += ev.dMoney;
                }
                if (ev.card) ev.card.popScale = 14;
                if (ev.joker) ev.joker.popScale = 14;
            }
            showBanner(ev.text, ev.col, ev.card || ev.joker || null);
            playSfx(ev.sfx || "chips1");
        } else {
            const handScore = Math.floor(liveChips * liveMult);
            run.roundScore += handScore;
            showBanner("+" + formatNumber(handScore), COL_GOLD, null);
            playSfx("chips2");

            if (run.roundScore >= run.targetScore) {
                finishRoundWin();
            } else if (run.handsLeft <= 0) {
                if (hasJoker("j_mr_bones") && run.roundScore >= run.targetScore * 0.25) {
                    run.jokers = run.jokers.filter(j => j.id !== "j_mr_bones");
                    showBanner(tr("Sr. Ossos salvou você!", "Mr. Bones saved you!"), COL_GREEN, null);
                    finishRoundWin();
                } else {
                    playSfx("crumple1");
                    gameState = STATE_GAME_OVER;
                }
            } else {
                const targetH = run.effHandSize || run.handSize;
                const needed = Math.max(0, targetH - run.hand.length);
                drawCardsToHand(needed);
                gameState = STATE_PLAYING;
            }
        }
    }
}

function executeDiscard() {
    const selected = run.hand.filter(c => c.selected);
    if (selected.length === 0 || selected.length > 5) return;
    if (run.discardsLeft <= 0) {
        playSfx("cancel");
        showBanner(tr("Sem descartes restantes!", "No discards left!"), COL_MULT);
        return;
    }

    run.discardsLeft -= 1;
    const count = selected.length;
    run.hand = run.hand.filter(c => !c.selected);
    drawCardsToHand(count);
    playSfx("cardSlide1");
}

function finishRoundWin() {
    playSfx("win");
    const blindDollars = run.currentBlind.dollars || 4;
    const handsBonus = run.handsLeft * (run.extraHandBonus || 1);
    const discardsBonus = run.discardsLeft * (run.extraDiscardBonus || 0);
    let interest = 0;
    if (!run.noInterest && run.dollars >= 5) {
        const maxInt = Math.floor(run.interestCap / 5);
        interest = Math.min(maxInt, Math.floor(run.dollars / 5));
        if (hasJoker("j_to_the_moon")) interest *= 2;
    }
    let jokerDollars = 0;
    run.jokers.forEach(j => {
        if (j.id === "j_golden") jokerDollars += 4;
        if (j.id === "j_cloud_9") jokerDollars += 4;
        if (j.id === "j_rocket") jokerDollars += 2;
        if (j.id === "j_delayed_grat" && run.discardsLeft === run.baseDiscards) jokerDollars += run.discardsLeft * 2;
        if (j.id === "j_egg") j.sellValue += 3;
    });

    const totalEarned = blindDollars + handsBonus + discardsBonus + interest + jokerDollars;
    run.dollars += totalEarned;

    run.evalData = {
        blindObj: run.currentBlind,
        blindDollars: blindDollars,
        handsBonus: handsBonus,
        discardsBonus: discardsBonus,
        interest: interest,
        jokerDollars: jokerDollars,
        totalEarned: totalEarned
    };

    if (run.blindIdx === 2 && run.ante === 8) {
        gameState = STATE_VICTORY;
    } else {
        gameState = STATE_ROUND_EVAL;
    }
}

function buildShop() {
    run.rerollCost = Math.max(0, run.rerollBaseCost - (run.vouchersUsed["v_reroll_surplus"] ? 2 : 0));
    if (hasJoker("j_chaos")) run.rerollCost = 0;
    const discount = run.vouchersUsed["v_clearance_sale"] ? 0.75 : 1.0;

    run.shopItems = [];
    const numSlots = 2 + (run.vouchersUsed["v_overstock_norm"] ? 1 : 0);
    for (let i = 0; i < numSlots; i++) {
        const roll = Math.random();
        if (roll < 0.70) {
            const jTpl = JOKERS[Math.floor(Math.random() * JOKERS.length)];
            const item = cloneJoker(jTpl);
            item.shopType = "Joker";
            item.price = Math.max(1, Math.floor(item.cost * discount));
            if (Math.random() < 0.08) item.edition = "foil";
            else if (Math.random() < 0.05) item.edition = "holo";
            else if (Math.random() < 0.02) item.edition = "polychrome";
            run.shopItems.push(item);
        } else if (roll < 0.85) {
            const tTpl = TAROTS[Math.floor(Math.random() * TAROTS.length)];
            const item = cloneConsumable(tTpl, "Tarot");
            item.shopType = "Consumable";
            item.price = Math.max(1, Math.floor(3 * discount));
            run.shopItems.push(item);
        } else {
            const pTpl = PLANETS[Math.floor(Math.random() * PLANETS.length)];
            const item = cloneConsumable(pTpl, "Planet");
            item.shopType = "Consumable";
            item.price = hasJoker("j_astronomer") ? 0 : Math.max(1, Math.floor(3 * discount));
            run.shopItems.push(item);
        }
    }

    const availVouchers = VOUCHERS.filter(v => !run.vouchersUsed[v.id]);
    const vTpl = availVouchers[Math.floor(Math.random() * availVouchers.length)] || VOUCHERS[0];
    run.shopVoucher = JSON.parse(JSON.stringify(vTpl));
    run.shopVoucher.shopType = "Voucher";
    run.shopVoucher.price = Math.max(1, Math.floor(10 * discount));
    run.shopVoucher.bought = false;

    const packKinds = [
        { name: "Pacote Bufão", name_en: "Buffoon Pack", kind: "Buffoon", gx: 0, gy: 8, price: Math.floor(4 * discount), desc: ["Escolha 1 de 3", "cartas Curinga"], desc_en: ["Choose 1 of up to 3", "Joker cards"] },
        { name: "Pacote Arcano", name_en: "Arcana Pack", kind: "Arcana", gx: 0, gy: 0, price: Math.floor(4 * discount), desc: ["Escolha 1 de 3 cartas", "de Tarô para usar na hora"], desc_en: ["Choose 1 of up to 3", "Tarot cards to use"] },
        { name: "Pacote Celestial", name_en: "Celestial Pack", kind: "Celestial", gx: 0, gy: 1, price: hasJoker("j_astronomer") ? 0 : Math.floor(4 * discount), desc: ["Escolha 1 de 3 cartas", "de Planeta para subir Mão"], desc_en: ["Choose 1 of up to 3", "Planet cards to level Hand"] },
        { name: "Pacote Padrão", name_en: "Standard Pack", kind: "Standard", gx: 0, gy: 6, price: Math.floor(4 * discount), desc: ["Escolha 1 de 3 cartas", "aprimoradas p/ o Baralho"], desc_en: ["Choose 1 of up to 3", "Playing cards for your Deck"] },
        { name: "Pacote Espectral", name_en: "Spectral Pack", kind: "Spectral", gx: 0, gy: 4, price: Math.floor(5 * discount), desc: ["Escolha 1 de 2 cartas", "Espectrais poderosas"], desc_en: ["Choose 1 of up to 2", "Spectral cards to use"] }
    ];
    run.shopPacks = [
        JSON.parse(JSON.stringify(packKinds[Math.floor(Math.random() * packKinds.length)])),
        JSON.parse(JSON.stringify(packKinds[Math.floor(Math.random() * packKinds.length)]))
    ];
    run.shopPacks[0].shopType = "Pack";
    run.shopPacks[1].shopType = "Pack";

    run.shopCursor = 0;
    run.shopZone = 0;
}

function getAllShopEntries() {
    const list = [];
    run.shopItems.forEach(it => { if (!it.bought) list.push(it); });
    if (run.shopVoucher && !run.shopVoucher.bought) list.push(run.shopVoucher);
    run.shopPacks.forEach(pk => { if (!pk.bought) list.push(pk); });
    return list;
}

function useConsumableCard(cons, targetCards) {
    if (cons.set === "Planet") {
        const ht = cons.hand_type || "Pair";
        const hObj = run.hands[ht];
        if (hObj) {
            hObj.level += 1;
            hObj.chips += hObj.l_chips;
            hObj.mult += hObj.l_mult;
            run.planetUsedCount += 1;
            playSfx("tarot1");
            const hDisp = lang === "EN" ? hObj.name_en : hObj.name;
            showBanner(hDisp + tr(" subiu para Nv.", " leveled up to Lv.") + hObj.level + "!", COL_CHIPS);
            return true;
        }
    } else if (cons.set === "Tarot") {
        run.tarotUsedCount += 1;
        playSfx("tarot1");
        const cfg = cons.config || {};
        if (cons.id === "c_hermit") {
            const gain = Math.min(20, Math.max(0, run.dollars));
            run.dollars += gain;
            showBanner(itemName(cons) + ": +$" + gain + "!", COL_GOLD);
            return true;
        } else if (cons.id === "c_temperance") {
            let sum = 0;
            run.jokers.forEach(j => { sum += (j.sellValue || 2); });
            const gain = Math.min(50, sum);
            run.dollars += gain;
            showBanner(itemName(cons) + ": +$" + gain + "!", COL_GOLD);
            return true;
        } else if (cons.id === "c_judgement") {
            if (run.jokers.length < run.maxJokers) {
                const jTpl = JOKERS[Math.floor(Math.random() * JOKERS.length)];
                run.jokers.push(cloneJoker(jTpl));
                showBanner(itemName(cons) + tr(": Novo Curinga!", ": New Joker!"), COL_PURPLE);
                return true;
            } else {
                showBanner(tr("Sem espaço de Curinga!", "No room for Joker!"), COL_MULT);
                return false;
            }
        } else if (cons.id === "c_high_priestess") {
            for (let i = 0; i < 2; i++) {
                if (run.consumables.length < run.maxConsumables) {
                    const pTpl = PLANETS[Math.floor(Math.random() * PLANETS.length)];
                    run.consumables.push(cloneConsumable(pTpl, "Planet"));
                }
            }
            showBanner(itemName(cons) + tr(": +Planetas!", ": +Planets!"), COL_CHIPS);
            return true;
        } else if (cons.id === "c_emperor") {
            for (let i = 0; i < 2; i++) {
                if (run.consumables.length < run.maxConsumables) {
                    const tTpl = TAROTS[Math.floor(Math.random() * TAROTS.length)];
                    run.consumables.push(cloneConsumable(tTpl, "Tarot"));
                }
            }
            showBanner(itemName(cons) + tr(": +Tarôs!", ": +Tarots!"), COL_PURPLE);
            return true;
        } else if (cons.id === "c_wheel_of_fortune") {
            if (run.jokers.length > 0 && Math.random() < 0.25) {
                const rj = run.jokers[Math.floor(Math.random() * run.jokers.length)];
                rj.edition = ["foil", "holo", "polychrome"][Math.floor(Math.random() * 3)];
                playSfx("polychrome1");
                showBanner(itemName(cons) + tr(": Sucesso!", ": Success!"), COL_GOLD);
            } else {
                playSfx("cancel");
                showBanner(itemName(cons) + ": Nope!", COL_MULT);
            }
            return true;
        } else {
            const targets = (targetCards && targetCards.length > 0) ? targetCards : run.fullDeck.slice(0, 2);
            targets.forEach(tc => {
                if (cfg.mod_conv && ENHANCEMENTS[cfg.mod_conv]) {
                    tc.enhancement = cfg.mod_conv;
                } else if (cfg.suit_conv) {
                    tc.suit = cfg.suit_conv;
                    tc.row = SUIT_ROW[tc.suit];
                } else if (cons.id === "c_strength") {
                    const nextIdx = (tc.col + 1) % RANKS.length;
                    const rk = RANKS[nextIdx];
                    tc.value = rk.value;
                    tc.id = rk.id;
                    tc.nominal = rk.nominal;
                    tc.col = rk.col;
                    tc.ptRank = rk.pt;
                    tc.isFace = rk.isFace;
                } else if (cons.id === "c_hanged_man") {
                    run.fullDeck = run.fullDeck.filter(c => c.uid !== tc.uid);
                    run.hand = run.hand.filter(c => c.uid !== tc.uid);
                }
            });
            showBanner(itemName(cons) + tr(" ativado!", " activated!"), COL_PURPLE);
            return true;
        }
    } else if (cons.set === "Spectral") {
        playSfx("polychrome1");
        if (cons.id === "c_immolate") {
            run.dollars += 20;
            showBanner(itemName(cons) + ": +$20!", COL_GOLD);
        } else if (cons.id === "c_wraith") {
            if (run.jokers.length < run.maxJokers) {
                const rares = JOKERS.filter(j => j.rarity === 3);
                const rTpl = rares[Math.floor(Math.random() * rares.length)] || JOKERS[0];
                run.jokers.push(cloneJoker(rTpl));
            }
            run.dollars = 0;
            showBanner(itemName(cons) + tr(": Curinga Raro!", ": Rare Joker!"), COL_MULT);
        } else if (cons.id === "c_hex" || cons.id === "c_ectoplasm") {
            if (run.jokers.length > 0) {
                run.jokers[0].edition = cons.id === "c_hex" ? "polychrome" : "negative";
                if (cons.id === "c_ectoplasm") run.maxJokers += 1;
            }
            showBanner(itemName(cons) + tr(" ativado!", " activated!"), COL_PURPLE);
        } else {
            const targets = (targetCards && targetCards.length > 0) ? targetCards : run.fullDeck.slice(0, 1);
            targets.forEach(tc => {
                if (cons.id === "c_talisman") tc.seal = "Gold";
                else if (cons.id === "c_deja_vu") tc.seal = "Red";
                else if (cons.id === "c_trance") tc.seal = "Blue";
                else if (cons.id === "c_medium") tc.seal = "Purple";
                else tc.edition = "polychrome";
            });
            showBanner(itemName(cons) + tr(" aplicado!", " applied!"), COL_PURPLE);
        }
        return true;
    }
    return false;
}

function openBoosterPack(pack) {
    run.activePack = pack;
    run.packCards = [];
    run.packCursor = 0;
    run.packZone = 0;
    run.packPicksLeft = 1;

    if (pack.kind === "Buffoon") {
        for (let i = 0; i < 3; i++) {
            const jTpl = JOKERS[Math.floor(Math.random() * JOKERS.length)];
            const jc = cloneJoker(jTpl);
            jc.packType = "Joker";
            run.packCards.push(jc);
        }
    } else if (pack.kind === "Celestial") {
        for (let i = 0; i < 3; i++) {
            const pTpl = PLANETS[Math.floor(Math.random() * PLANETS.length)];
            const pc = cloneConsumable(pTpl, "Planet");
            pc.packType = "Planet";
            run.packCards.push(pc);
        }
    } else if (pack.kind === "Arcana") {
        for (let i = 0; i < 3; i++) {
            const tTpl = TAROTS[Math.floor(Math.random() * TAROTS.length)];
            const tc = cloneConsumable(tTpl, "Tarot");
            tc.packType = "Tarot";
            run.packCards.push(tc);
        }
    } else if (pack.kind === "Spectral") {
        for (let i = 0; i < 2; i++) {
            const sTpl = SPECTRALS[Math.floor(Math.random() * SPECTRALS.length)];
            const sc = cloneConsumable(sTpl, "Spectral");
            sc.packType = "Spectral";
            run.packCards.push(sc);
        }
    } else {
        const enhKeys = Object.keys(ENHANCEMENTS);
        for (let i = 0; i < 3; i++) {
            const s = SUITS[Math.floor(Math.random() * SUITS.length)];
            const r = RANKS[Math.floor(Math.random() * RANKS.length)];
            const enh = Math.random() < 0.75 ? enhKeys[Math.floor(Math.random() * enhKeys.length)] : null;
            const ed = Math.random() < 0.25 ? ["foil", "holo", "polychrome"][Math.floor(Math.random() * 3)] : null;
            const c = makePlayingCard(s, r, enh, ed, null);
            c.packType = "PlayingCard";
            run.packCards.push(c);
        }
    }

    playSfx("cardFan2");
    gameState = STATE_PACK_OPEN;
}

function advanceToNextBlind() {
    run.blindIdx += 1;
    if (run.blindIdx > 2) {
        run.blindIdx = 0;
        run.ante += 1;
        run.blindsChoices = [
            JSON.parse(JSON.stringify(BLINDS[0])),
            JSON.parse(JSON.stringify(BLINDS[1])),
            pickRandomBoss(run.ante)
        ];
    }
    run.round += 1;
    playSfx("cardSlide1");
    gameState = STATE_BLIND_SELECT;
}

function drawBottomControlsBar(items) {
    Draw.rect(0, 414, 640, 34, Color.new(14, 18, 22, 126));
    Draw.rect(0, 414, 640, 2, COL_GOLD);

    const valid = [];
    let totalW = 0;
    for (let i = 0; i < items.length; i++) {
        if (items[i] && items[i].label) {
            const m = measureSegmentText(items[i].label, 0.70);
            valid.push({ btn: items[i].btn, label: items[i].label, w: m.width });
            totalW += 19 + m.width;
        }
    }
    if (valid.length > 1) {
        totalW += (valid.length - 1) * 16;
    }

    let curX = Math.max(10, Math.round(320 - totalW / 2));
    for (let i = 0; i < valid.length; i++) {
        const it = valid[i];
        it.iconX = curX;
        it.textX = curX + 19;
        curX += 19 + it.w + 16;
    }
    for (let i = 0; i < valid.length; i++) {
        drawText(valid[i].textX, 420, valid[i].label, 0.70, COL_WHITE, Font.ALIGN_LEFT);
    }
    for (let i = 0; i < valid.length; i++) {
        drawPadIcon(PAD_ICONS[valid[i].btn], valid[i].iconX, 425, 15);
    }
}

function drawTitleScreen() {
    drawSwirlBackground(0);

    const bob = Math.sin(bgTime * 2.0) * 4;
    TEX.logo.startx = 0;
    TEX.logo.starty = 0;
    TEX.logo.endx = 260;
    TEX.logo.endy = 168;
    TEX.logo.width = 236;
    TEX.logo.height = 152;
    TEX.logo.color = TEX_NORMAL;
    TEX.logo.draw(202, Math.round(8 + bob));

    drawPanel(200, 162, 240, 22, COL_DARK_PANEL, COL_GOLD);
    drawText(320, 165, "PLAYSTATION 2 EDITION", 0.76, COL_GOLD, Font.ALIGN_HCENTER);

    drawPanel(215, 187, 210, 20, COL_BLACK, COL_PURPLE);
    drawText(320, 189, "Ported by BruxinCore", 0.70, COL_CHIPS, Font.ALIGN_HCENTER);

    const deck = DECKS[selectedDeckIdx];
    drawPanel(70, 212, 500, 192, COL_DARK_PANEL, COL_CHIPS);

    const chooseHdr = tr(
        "< ESCOLHA SEU BARALHO (" + (selectedDeckIdx + 1) + "/" + DECKS.length + ") >",
        "< SELECT YOUR DECK (" + (selectedDeckIdx + 1) + "/" + DECKS.length + ") >"
    );
    drawText(320, 220, chooseHdr, 0.85, COL_CHIPS, Font.ALIGN_HCENTER);

    Draw.rect(104, 249, 80, 106, COL_BLACK);
    Draw.rect(105, 250, 78, 104, COL_CARD_WHITE);
    drawTile(TEX.deck1, 6, selectedDeckIdx, DECK_SRC_W, DECK_SRC_H, 105, 250, 78, 104, TEX_NORMAL, 0);

    drawText(205, 252, itemName(deck), 1.12, COL_GOLD, Font.ALIGN_LEFT);
    const dLines = itemDesc(deck);
    for (let i = 0; i < dLines.length; i++) {
        drawText(205, 282 + i * 21, dLines[i], 0.82, COL_WHITE, Font.ALIGN_LEFT);
    }

    drawText(320, 374, tr("Use [Esquerda / Direita] para trocar de Baralho", "Use [Left / Right] to change Deck"), 0.72, COL_GRAY, Font.ALIGN_HCENTER);

    drawBottomControlsBar([
        { btn: "cross", label: tr("Iniciar", "Start Run") },
        { btn: "select", label: tr("Idioma: PT-BR", "Lang: EN") },
        { btn: "triangle", label: "CRT: " + (crtEnabled ? "ON" : "OFF") },
        { btn: "square", label: tr("Veloc.: ", "Speed: ") + gameSpeed + "x" }
    ]);
}

function drawBlindSelectScreen() {
    drawSwirlBackground(1);

    drawPanel(16, 12, 608, 46, COL_DARK_PANEL, COL_GOLD);
    drawText(32, 24, tr("APOSTA (ANTE) ", "ANTE ") + run.ante + "/8", 1.05, COL_GOLD, Font.ALIGN_LEFT);
    drawText(320, 25, itemName(run.deckDef), 0.9, COL_CHIPS, Font.ALIGN_HCENTER);
    drawText(604, 24, tr("DINHEIRO: $", "MONEY: $") + run.dollars, 1.0, COL_GOLD, Font.ALIGN_RIGHT);

    const baseAmt = getBlindTargetAmount(run.ante, run.anteScaling);

    for (let i = 0; i < 3; i++) {
        const b = run.blindsChoices[i];
        const bx = 20 + i * 204;
        const by = 72;
        const bw = 192;
        const bh = 322;
        const isCurrent = (i === run.blindIdx);
        const isPast = (i < run.blindIdx);

        const borderCol = isCurrent ? COL_GOLD : (isPast ? COL_GREEN : COL_DIM);
        drawPanel(bx, by, bw, bh, isCurrent ? COL_INNER_PANEL : COL_DARK_PANEL, borderCol);

        const statusTxt = isPast ? tr("DERROTADO", "DEFEATED") : (isCurrent ? tr("ATUAL - PRONTO", "CURRENT - READY") : tr("EM BREVE", "UPCOMING"));
        const statusCol = isPast ? COL_GREEN : (isCurrent ? COL_GOLD : COL_GRAY);
        Draw.rect(bx + 10, by + 10, bw - 20, 24, COL_BLACK);
        drawText(bx + bw / 2, by + 14, statusTxt, 0.76, statusCol, Font.ALIGN_HCENTER);

        drawText(bx + bw / 2, by + 44, itemName(b), 0.92, b.is_boss ? COL_MULT : COL_WHITE, Font.ALIGN_HCENTER);

        drawTile(TEX.blinds, b.gx, b.gy, BLIND_SRC_W, BLIND_SRC_H, bx + bw / 2 - 26, by + 75, 56, 56, COL_SHADOW, 0);
        drawTile(TEX.blinds, b.gx, b.gy, BLIND_SRC_W, BLIND_SRC_H, bx + bw / 2 - 28, by + 72, 56, 56, TEX_NORMAL, 0);

        const reqChips = Math.floor(baseAmt * b.mult);
        drawRoundedBox(bx + 12, by + 138, bw - 24, 52, COL_HUD_WELL, null, true);
        drawText(bx + bw / 2, by + 142, tr("Pontue pelo menos:", "Score at least:"), 0.68, COL_WHITE, Font.ALIGN_HCENTER);
        drawChipIcon(bx + 46, by + 174, 6);
        drawText(bx + bw / 2 + 10, by + 162, formatNumber(reqChips), 1.12, COL_MULT, Font.ALIGN_HCENTER);

        const dlrs = "$".repeat(Math.max(1, Math.min(6, b.dollars || 3)));
        drawText(bx + bw / 2, by + 198, tr("Recompensa: ", "Reward: ") + dlrs, 0.80, COL_GOLD, Font.ALIGN_HCENTER);

        const bDesc = itemDesc(b);
        if (bDesc.length > 0) {
            drawWrappedText(bx + bw / 2, by + 226, bw - 20, 17, 3, bDesc.join(" "), 0.66, COL_WHITE, Font.ALIGN_HCENTER);
        }

        if (isCurrent && i < 2) {
            Draw.rect(bx + 10, by + 286, bw - 20, 28, Color.new(45, 30, 65, 128));
            const skipBonusTxt = i === 0
                ? tr("Pular [O]: +$10 + Nv.Mão", "Skip [O]: +$10 + Hand Lv")
                : tr("Pular [O]: +$12 + Tarô", "Skip [O]: +$12 + Tarot");
            drawText(bx + bw / 2, by + 292, skipBonusTxt, 0.66, COL_GOLD, Font.ALIGN_HCENTER);
        }
    }

    drawBottomControlsBar([
        { btn: "cross", label: tr("Jogar Blind", "Play Blind") },
        { btn: "circle", label: run.blindIdx < 2 ? tr("Pular Blind (Bônus)", "Skip Blind (Bonus)") : tr("Boss Obrigatório", "Cannot Skip Boss") },
        { btn: "r2", label: tr("Mãos de Pôquer", "Poker Hands") },
        { btn: "start", label: tr("Opções", "Options") }
    ]);
}

function drawLeftHUD() {
    Draw.rect(0, 0, 160, 414, COL_HUD_BG);
    Draw.rect(158, 0, 2, 414, COL_HUD_BORDER);

    const b = run.currentBlind || run.blindsChoices[run.blindIdx] || BLINDS[0];
    if (gameState === STATE_SHOP || gameState === STATE_PACK_OPEN) {
        drawRoundedBox(5, 4, 150, 112, Color.new(58, 24, 28, 128), null, false);
        drawRoundedBox(8, 6, 144, 26, COL_MULT, null, false);
        drawText(80, 5, tr("LOJA DO JIMBO", "JIMBO'S SHOP"), 0.80, COL_WHITE, Font.ALIGN_HCENTER);
        drawRoundedBox(10, 36, 140, 74, COL_HUD_WELL, null, true);
        drawText(80, 41, tr("Melhore seu", "Upgrade your"), 0.72, COL_GOLD, Font.ALIGN_HCENTER);
        drawText(80, 61, tr("baralho para a", "deck for the"), 0.66, COL_WHITE, Font.ALIGN_HCENTER);
        drawText(80, 79, tr("próxima aposta!", "next ante!"), 0.66, COL_GREEN, Font.ALIGN_HCENTER);
    } else {
        let blindHdrCol = COL_CHIPS;
        let blindPanelCol = Color.new(26, 52, 72, 128);
        if (b.is_boss) {
            blindHdrCol = COL_BOSS_BLIND;
            blindPanelCol = Color.new(66, 30, 26, 128);
        } else if (run.blindIdx === 1) {
            blindHdrCol = COL_BIG_BLIND;
            blindPanelCol = Color.new(68, 54, 22, 128);
        }

        drawRoundedBox(5, 4, 150, 112, blindPanelCol, null, false);
        drawRoundedBox(8, 6, 144, 24, blindHdrCol, null, false);
        drawText(80, 4, itemName(b), 0.80, COL_WHITE, Font.ALIGN_HCENTER);

        drawTile(TEX.blinds, b.gx, b.gy, BLIND_SRC_W, BLIND_SRC_H, 8, 46, 42, 42, COL_SHADOW, 0);
        drawTile(TEX.blinds, b.gx, b.gy, BLIND_SRC_W, BLIND_SRC_H, 6, 44, 42, 42, TEX_NORMAL, 0);

        drawRoundedBox(51, 34, 100, 78, COL_HUD_WELL, null, true);
        drawText(101, 33, tr("Pontue pelo menos", "Score at least"), 0.54, COL_WHITE, Font.ALIGN_HCENTER);
        drawChipIcon(63, 60, 7);
        drawText(109, 45, formatNumber(run.targetScore), 0.96, COL_MULT, Font.ALIGN_HCENTER);

        const bDesc = itemDesc(b);
        if (b.is_boss && bDesc.length > 0) {
            drawWrappedText(100, 70, 96, 12, 2, bDesc.join(" "), 0.50, COL_GOLD, Font.ALIGN_HCENTER);
        } else {
            const dlrs = "$".repeat(Math.max(1, Math.min(6, b.dollars || 3)));
            drawText(100, 75, tr("para ganhar ", "to earn ") + dlrs, 0.56, COL_GOLD, Font.ALIGN_HCENTER);
        }
    }

    drawRoundedBox(5, 120, 150, 38, COL_HUD_BOX, null, false);
    drawText(10, 120, tr("Pontos na", "Round"), 0.56, COL_WHITE, Font.ALIGN_LEFT);
    drawText(10, 134, tr("rodada", "score"), 0.56, COL_WHITE, Font.ALIGN_LEFT);
    drawRoundedBox(64, 124, 87, 30, COL_HUD_WELL, null, true);
    drawChipIcon(76, 139, 6);
    drawText(114, 124, formatNumber(run.roundScore), 0.96, COL_WHITE, Font.ALIGN_HCENTER);

    drawRoundedBox(5, 162, 150, 92, COL_HUD_WELL, null, false);
    let hName = "";
    let hLvl = "";
    let dispChips = 0;
    let dispMult = 0;

    if (gameState === STATE_SCORING) {
        hName = lastScoredHandName;
        hLvl = tr(" nv.", " lvl.") + lastScoredHandLevel;
        dispChips = liveChips;
        dispMult = liveMult;
    } else if (gameState === STATE_PLAYING && run.previewHand) {
        hName = lang === "EN" ? run.previewHand.name_en : run.previewHand.name;
        hLvl = tr(" nv.", " lvl.") + run.previewHand.level;
        dispChips = run.previewHand.baseChips;
        dispMult = run.previewHand.baseMult;
    }

    if (hName.length > 0) {
        const nameSc = measureSegmentText(hName, 0.78).width > 105 ? 0.66 : 0.78;
        const lvlSc = 0.56;
        const mName = measureSegmentText(hName, nameSc);
        const mLvl = measureSegmentText(hLvl, lvlSc);
        const totW = mName.width + mLvl.width;
        const startX = Math.max(9, Math.round(80 - totW / 2));
        drawText(startX, 166, hName, nameSc, COL_WHITE, Font.ALIGN_LEFT);
        drawText(startX + mName.width, 170, hLvl, lvlSc, COL_WHITE, Font.ALIGN_LEFT);
    }

    drawRoundedBox(9, 204, 62, 42, COL_CHIPS, null, false);
    drawText(66, 208, String(dispChips), 1.08, COL_WHITE, Font.ALIGN_RIGHT);

    drawText(80, 209, "X", 1.02, COL_MULT, Font.ALIGN_HCENTER);

    drawRoundedBox(89, 204, 62, 42, COL_MULT, null, false);
    drawText(94, 208, String(dispMult), 1.08, COL_WHITE, Font.ALIGN_LEFT);

    drawRoundedBox(5, 258, 46, 72, COL_MULT, null, false);
    drawText(28, 263, tr("Info da", "Run"), 0.58, COL_WHITE, Font.ALIGN_HCENTER);
    drawText(28, 278, tr("Run", "Info"), 0.58, COL_WHITE, Font.ALIGN_HCENTER);
    drawPadIcon(PAD_ICONS.r2, 20, 304, 16);

    drawRoundedBox(5, 336, 46, 72, COL_ORANGE, null, false);
    drawText(28, 347, tr("Opções", "Options"), 0.58, COL_WHITE, Font.ALIGN_HCENTER);
    drawPadIcon(PAD_ICONS.start, 20, 378, 16);

    drawRoundedBox(55, 258, 48, 46, COL_HUD_BOX, null, false);
    drawText(79, 256, tr("Mãos", "Hands"), 0.56, COL_WHITE, Font.ALIGN_HCENTER);
    drawRoundedBox(59, 275, 40, 25, COL_HUD_WELL, null, true);
    drawText(79, 272, String(run.handsLeft), 0.96, COL_CHIPS, Font.ALIGN_HCENTER);

    drawRoundedBox(107, 258, 48, 46, COL_HUD_BOX, null, false);
    drawText(131, 256, tr("Descartes", "Discards"), 0.50, COL_WHITE, Font.ALIGN_HCENTER);
    drawRoundedBox(111, 275, 40, 25, COL_HUD_WELL, null, true);
    drawText(131, 272, String(run.discardsLeft), 0.96, COL_MULT, Font.ALIGN_HCENTER);

    drawRoundedBox(55, 308, 100, 48, COL_HUD_BOX, null, false);
    drawRoundedBox(59, 313, 92, 38, COL_HUD_WELL, null, true);
    drawText(105, 314, "$" + run.dollars, 1.15, COL_GOLD, Font.ALIGN_HCENTER);

    drawRoundedBox(55, 360, 48, 48, COL_HUD_BOX, null, false);
    drawText(79, 358, tr("Aposta", "Ante"), 0.56, COL_WHITE, Font.ALIGN_HCENTER);
    drawRoundedBox(59, 377, 40, 27, COL_HUD_WELL, null, true);
    drawText(79, 375, run.ante + "/8", 0.88, COL_ORANGE, Font.ALIGN_HCENTER);

    drawRoundedBox(107, 360, 48, 48, COL_HUD_BOX, null, false);
    drawText(131, 358, tr("Rodada", "Round"), 0.56, COL_WHITE, Font.ALIGN_HCENTER);
    drawRoundedBox(111, 377, 40, 27, COL_HUD_WELL, null, true);
    drawText(131, 375, String(run.round), 0.92, COL_ORANGE, Font.ALIGN_HCENTER);
}

function drawSelectionFrame(x, y, w, h, col) {
    Draw.rect(x, y - 2, w, 2, col);
    Draw.rect(x, y + h, w, 3, col);
    Draw.rect(x - 2, y, 2, h, col);
    Draw.rect(x + w, y, 2, h, col);
}

function drawTopJokersAndConsumables(activeZone, jCursor, cCursor) {
    drawRoundedBox(172, 6, 290, 76, COL_FELT_TRAY, activeZone === 1 ? COL_GOLD : null, true);
    drawText(176, 81, run.jokers.length + "/" + run.maxJokers, 0.60, activeZone === 1 ? COL_GOLD : COL_WHITE, Font.ALIGN_LEFT);

    const jCount = run.jokers.length;
    if (jCount > 0) {
        const jStep = jCount > 1 ? Math.min(54, Math.floor((276 - 50) / (jCount - 1))) : 0;
        for (let i = 0; i < jCount; i++) {
            const j = run.jokers[i];
            if (j.popScale > 0) j.popScale = Math.max(0, j.popScale - 2);
            const isSel = (activeZone === 1 && i === jCursor);
            const jx = 179 + i * jStep;
            const jy = isSel ? 14 : 10;
            drawJokerSprite(j, jx, jy, 50, 68);
            if (isSel) {
                drawSelectionFrame(jx, jy, 50, 68, COL_GOLD);
            }
        }
    }

    drawRoundedBox(472, 6, 160, 76, COL_FELT_TRAY, activeZone === 2 ? COL_GOLD : null, true);
    drawText(628, 81, run.consumables.length + "/" + run.maxConsumables, 0.60, activeZone === 2 ? COL_GOLD : COL_WHITE, Font.ALIGN_RIGHT);

    const cCount = run.consumables.length;
    if (cCount > 0) {
        const cStep = cCount > 1 ? Math.min(56, Math.floor((144 - 50) / (cCount - 1))) : 0;
        for (let i = 0; i < cCount; i++) {
            const c = run.consumables[i];
            const isSel = (activeZone === 2 && i === cCursor);
            const cx = 480 + i * cStep;
            const cy = isSel ? 14 : 10;
            drawConsumableSprite(c, cx, cy, 50, 68);
            if (isSel) {
                drawSelectionFrame(cx, cy, 50, 68, COL_GOLD);
            }
        }
    }
}

function drawStackedDeck(x, y) {
    const backRow = getDeckBackRow();
    const layers = run.drawPile.length > 0 ? Math.min(3, Math.max(1, Math.ceil(run.drawPile.length / 15))) : 0;
    if (layers === 0) {
        drawRoundedBox(x, y, 50, 68, COL_FELT_TRAY, COL_DIM, true);
    } else {
        drawCardFill(x + 4, y + 6, 52, 68, COL_SHADOW);
        for (let l = 0; l < layers; l++) {
            const lx = x + l * 2;
            const ly = y - l * 2;
            drawCardFill(lx - 1, ly - 1, 52, 70, COL_BLACK);
            drawCardFill(lx, ly, 50, 68, COL_CARD_WHITE);
            drawTile(TEX.deck1, 6, backRow, DECK_SRC_W, DECK_SRC_H, lx, ly, 50, 68, TEX_NORMAL, 0);
        }
    }
    drawText(x + 27, y + 71, run.drawPile.length + "/" + run.fullDeck.length, 0.60, COL_WHITE, Font.ALIGN_HCENTER);
}

function drawFloatingTooltip(anchorX, anchorY, title, titleCol, bodyLines, footerTxt, placeBelow) {
    const scTitle = 0.74;
    const scBody = 0.66;
    let maxW = measureSegmentText(title, scTitle).width;
    for (let i = 0; i < bodyLines.length; i++) {
        const w = measureSegmentText(bodyLines[i], scBody).width;
        if (w > maxW) maxW = w;
    }
    if (footerTxt) {
        const fw = measureSegmentText(footerTxt, 0.58).width;
        if (fw > maxW) maxW = fw;
    }
    const boxW = Math.min(290, Math.max(134, maxW + 24));
    const lineCount = bodyLines.length + (footerTxt ? 1 : 0);
    const boxH = 30 + lineCount * 16;
    let bx = Math.round(anchorX - boxW / 2);
    if (bx < 168) bx = 168;
    if (bx + boxW > 634) bx = 634 - boxW;
    const by = placeBelow ? anchorY : (anchorY - boxH);
    const cx = bx + Math.round(boxW / 2);

    drawRoundedBox(bx, by, boxW, boxH, COL_HUD_WELL, COL_GOLD, false);
    drawText(cx, by + 1, title, scTitle, titleCol || COL_GOLD, Font.ALIGN_HCENTER);
    for (let i = 0; i < bodyLines.length; i++) {
        drawText(cx, by + 19 + i * 16, bodyLines[i], scBody, COL_WHITE, Font.ALIGN_HCENTER);
    }
    if (footerTxt) {
        drawText(cx, by + 19 + bodyLines.length * 16, footerTxt, 0.58, COL_GOLD, Font.ALIGN_HCENTER);
    }
}

function drawPlayingScreen() {
    drawSwirlBackground(run.currentBlind && run.currentBlind.is_boss ? 2 : 1);
    drawLeftHUD();
    drawTopJokersAndConsumables(run.focusZone, run.jokerCursor, run.consCursor);

    drawRoundedBox(172, 298, 376, 86, COL_FELT_TRAY, null, true);

    const hCount = run.hand.length;
    if (hCount > 0) {
        const cardW = DECK_SRC_W;
        const cardH = DECK_SRC_H;
        const maxSpan = 356;
        const stepX = hCount > 1 ? Math.min(48, Math.floor((maxSpan - cardW) / (hCount - 1))) : 0;
        const totalW = cardW + stepX * (hCount - 1);
        const startX = 360 - Math.floor(totalW / 2);

        for (let i = 0; i < hCount; i++) {
            const c = run.hand[i];
            const isFocused = (run.focusZone === 0 && i === run.handCursor && gameState === STATE_PLAYING);
            const targetY = (c.selected ? -18 : 0) + (isFocused ? -8 : 0);
            c.animY += (targetY - c.animY) * 0.35;
            if (!isFocused) {
                const cx = startX + i * stepX;
                const cy = 308;
                drawPlayingCardSprite(c, cx, cy, cardW, cardH, isCardDebuffed(c));
                if (c.selected && gameState === STATE_PLAYING) {
                    drawSelectionFrame(cx, cy + Math.round(c.animY), cardW, cardH, COL_GREEN);
                }
            }
        }

        if (run.focusZone === 0 && gameState === STATE_PLAYING && run.hand[run.handCursor]) {
            const fcIdx = run.handCursor;
            const fc = run.hand[fcIdx];
            const fcx = startX + fcIdx * stepX;
            const fcy = 308;
            drawPlayingCardSprite(fc, fcx, fcy, cardW, cardH, isCardDebuffed(fc));
            drawSelectionFrame(fcx, fcy + Math.round(fc.animY), cardW, cardH, COL_GOLD);
        }
    }

    const effH = run.effHandSize || run.handSize;
    drawText(360, 387, hCount + "/" + effH, 0.60, COL_WHITE, Font.ALIGN_HCENTER);

    drawStackedDeck(564, 314);

    if (gameState === STATE_SCORING) {
        const count = playedHandCards.length;
        const startX = Math.round(378 - (count * 58) / 2);
        for (let i = 0; i < count; i++) {
            const pc = playedHandCards[i];
            if (pc.popScale > 0) pc.popScale = Math.max(0, pc.popScale - 2);
            drawPlayingCardSprite(pc, startX + i * 58, 152, DECK_SRC_W, DECK_SRC_H, isCardDebuffed(pc));
        }
        if (activeBannerTimer > 0) {
            activeBannerTimer--;
            let popX = 378;
            let popY = 114;
            if (activeScoreTarget && activeScoreTarget._drawX) {
                popX = activeScoreTarget._drawX + 25;
                if (activeScoreTarget._drawY < 90) {
                    popY = activeScoreTarget._drawY + 74;
                } else {
                    popY = activeScoreTarget._drawY - 32;
                }
            }
            const mPop = measureSegmentText(activeBannerText, 0.96);
            const pw = Math.max(58, mPop.width + 20);
            const px = Math.min(632 - pw, Math.max(166, Math.round(popX - pw / 2)));
            drawRoundedBox(px, popY, pw, 28, activeBannerColor, COL_WHITE, false);
            drawText(px + Math.round(pw / 2), popY - 1, activeBannerText, 0.96, COL_WHITE, Font.ALIGN_HCENTER);
        }
    } else {
        if (run.focusZone === 0 && run.hand.length > 0) {
            const c = run.hand[run.handCursor];
            if (c) {
                const debuffed = isCardDebuffed(c);
                const title = formatCardTitle(c);
                const lines = [];
                if (c.faceDown) {
                    lines.push(tr("Carta comprada virada para baixo", "Card drawn face down"));
                } else if (debuffed) {
                    lines.push(tr("Desativada pelo Boss Blind!", "Debuffed by Boss Blind!"));
                } else {
                    const chipsVal = (c.enhancement === "m_stone" ? 50 : c.nominal) + (c.permaBonus || 0) + (c.enhancement === "m_bonus" ? 30 : 0);
                    lines.push("+" + chipsVal + tr(" Fichas", " Chips"));
                    if (c.enhancement === "m_mult") lines.push("+4 Multi");
                    if (c.enhancement === "m_glass") lines.push("X2 Multi");
                    if (c.enhancement === "m_steel") lines.push(tr("X1.5 Multi na mão", "X1.5 Mult in hand"));
                    if (c.enhancement === "m_lucky") lines.push(tr("Sorte (+20 Multi / +$20)", "Lucky (+20 Mult / +$20)"));
                }
                const ax = (c._drawX || 335) + 25;
                const ay = Math.min(282, (c._drawY || 300) - 8);
                drawFloatingTooltip(ax, ay, title, c.faceDown ? COL_GOLD : (debuffed ? COL_MULT : SUIT_COLOR[c.suit]), lines, null, false);
            }
        } else if (run.focusZone === 1 && run.jokers.length > 0) {
            const j = run.jokers[run.jokerCursor];
            if (j) {
                const rarNamesPt = ["", "Comum", "Incomum", "Raro", "Lendário"];
                const rarNamesEn = ["", "Common", "Uncommon", "Rare", "Legendary"];
                const rarLbl = lang === "EN" ? rarNamesEn[j.rarity || 1] : rarNamesPt[j.rarity || 1];
                const jDesc = itemDesc(j);
                const footer = tr("[X] Mover  |  [Bola] Vender ($", "[X] Move  |  [Circle] Sell ($") + j.sellValue + ")";
                drawFloatingTooltip((j._drawX || 200) + 25, 92, itemName(j) + " (" + rarLbl + ")", COL_GOLD, jDesc.slice(0, 3), footer, true);
            }
        } else if (run.focusZone === 2 && run.consumables.length > 0) {
            const c = run.consumables[run.consCursor];
            if (c) {
                const cDesc = itemDesc(c);
                const footer = tr("[X] Usar  |  [Bola] Vender ($", "[X] Use  |  [Circle] Sell ($") + c.sellValue + ")";
                drawFloatingTooltip((c._drawX || 500) + 25, 92, itemName(c), COL_PURPLE, cDesc.slice(0, 3), footer, true);
            }
        }

        if (activeBannerTimer > 0) {
            activeBannerTimer--;
            drawRoundedBox(240, 186, 320, 28, COL_HUD_WELL, activeBannerColor, false);
            drawText(400, 187, activeBannerText, 0.86, activeBannerColor, Font.ALIGN_HCENTER);
        }
    }

    drawBottomControlsBar([
        { btn: "cross", label: run.focusZone === 2 ? tr("Usar", "Use") : (run.focusZone === 1 ? tr("Mover", "Move") : tr("Marcar", "Select")) },
        { btn: "square", label: tr("Jogar Mão", "Play Hand") },
        { btn: "circle", label: run.focusZone > 0 ? tr("Vender", "Sell") : tr("Descartar", "Discard") },
        { btn: "triangle", label: tr("Ordenar", "Sort") },
        { btn: "l1", label: tr("Curingas/Tarô", "Jokers/Tarot") },
        { btn: "r2", label: tr("Info da Run", "Run Info") }
    ]);
}

function drawRoundEvalScreen() {
    drawSwirlBackground(3);
    drawLeftHUD();
    drawTopJokersAndConsumables(0, 0, 0);

    const ev = run.evalData;
    drawPanel(180, 102, 444, 296, COL_DARK_PANEL, COL_GOLD);

    const bTitle = itemName(ev.blindObj || run.currentBlind).toUpperCase();
    drawText(402, 114, tr("BLIND DERROTADO: ", "BLIND DEFEATED: ") + bTitle + "!", 0.96, COL_GOLD, Font.ALIGN_HCENTER);

    let y = 154;
    drawText(206, y, tr("Recompensa do Blind:", "Blind Reward:"), 0.82, COL_WHITE, Font.ALIGN_LEFT);
    drawText(594, y, "+$" + ev.blindDollars, 0.88, COL_GOLD, Font.ALIGN_RIGHT);
    y += 28;

    drawText(206, y, tr("Mãos Restantes (", "Hands Remaining (") + run.handsLeft + "):", 0.82, COL_CHIPS, Font.ALIGN_LEFT);
    drawText(594, y, "+$" + ev.handsBonus, 0.88, COL_GOLD, Font.ALIGN_RIGHT);
    y += 28;

    if (ev.discardsBonus > 0) {
        drawText(206, y, tr("Descartes Restantes:", "Discards Remaining:"), 0.82, COL_MULT, Font.ALIGN_LEFT);
        drawText(594, y, "+$" + ev.discardsBonus, 0.88, COL_GOLD, Font.ALIGN_RIGHT);
        y += 28;
    }

    drawText(206, y, tr("Juros acumulados ($1 a cada $5):", "Interest ($1 per $5):"), 0.82, COL_GREEN, Font.ALIGN_LEFT);
    drawText(594, y, "+$" + ev.interest, 0.88, COL_GOLD, Font.ALIGN_RIGHT);
    y += 28;

    if (ev.jokerDollars > 0) {
        drawText(206, y, tr("Bônus dos Curingas:", "Joker Bonus:"), 0.82, COL_PURPLE, Font.ALIGN_LEFT);
        drawText(594, y, "+$" + ev.jokerDollars, 0.88, COL_GOLD, Font.ALIGN_RIGHT);
        y += 28;
    }

    Draw.rect(202, y + 6, 400, 2, COL_GOLD);
    y += 18;
    drawText(206, y, tr("TOTAL RECEBIDO:", "TOTAL CASH OUT:"), 0.98, COL_GOLD, Font.ALIGN_LEFT);
    drawText(594, y, "+$" + ev.totalEarned, 1.12, COL_GOLD, Font.ALIGN_RIGHT);

    drawRoundedBox(246, 344, 312, 38, COL_GREEN, null, false);
    drawText(402, 350, tr("APERTE [X] PARA IR À LOJA ($", "PRESS [X] TO OPEN SHOP ($") + run.dollars + ")", 0.82, COL_WHITE, Font.ALIGN_HCENTER);

    drawBottomControlsBar([
        { btn: "cross", label: tr("Sacar e Abrir Loja", "Cash Out & Shop") },
        { btn: "r2", label: tr("Info da Run", "Run Info") }
    ]);
}

function drawShopScreen() {
    drawSwirlBackground(3);
    drawLeftHUD();
    drawTopJokersAndConsumables(run.shopZone, run.jokerCursor, run.consCursor);

    drawPanel(172, 102, 460, 304, COL_DARK_PANEL, run.shopZone === 0 ? COL_GOLD : COL_DIM);

    drawRoundedBox(180, 108, 444, 24, COL_HUD_WELL, null, true);
    drawText(402, 107, tr("LOJA DO JIMBO", "JIMBO'S SHOP"), 0.86, COL_GOLD, Font.ALIGN_HCENTER);

    const entries = getAllShopEntries();
    if (run.shopCursor >= entries.length) run.shopCursor = Math.max(0, entries.length - 1);

    const totalSlotsW = entries.length > 0 ? ((entries.length - 1) * 78 + 58) : 0;
    const baseIx = Math.round(402 - totalSlotsW / 2);

    for (let i = 0; i < entries.length; i++) {
        const it = entries[i];
        const ix = baseIx + i * 78;
        const iy = 160;
        const isSel = (run.shopZone === 0 && i === run.shopCursor);

        drawRoundedBox(ix + 5, 137, 48, 19, COL_HUD_WELL, COL_DIM, true);
        drawText(ix + 29, 135, "$" + it.price, 0.72, run.dollars >= it.price ? COL_GOLD : COL_MULT, Font.ALIGN_HCENTER);

        if (it.shopType === "Joker") {
            drawJokerSprite(it, ix + 4, iy, 50, 68);
        } else if (it.shopType === "Consumable") {
            drawConsumableSprite(it, ix + 4, iy, 50, 68);
        } else if (it.shopType === "Voucher") {
            Draw.rect(ix + 7, iy + 4, 50, 68, COL_SHADOW);
            drawTile(TEX.vouchers, it.gx, it.gy, SHOP_SRC_W, SHOP_SRC_H, ix + 4, iy, 50, 68, TEX_NORMAL, 0);
        } else if (it.shopType === "Pack") {
            Draw.rect(ix + 7, iy + 4, 50, 68, COL_SHADOW);
            drawTile(TEX.boosters, it.gx, it.gy, SHOP_SRC_W, SHOP_SRC_H, ix + 4, iy, 50, 68, TEX_NORMAL, 0);
        }

        if (isSel) {
            drawSelectionFrame(ix + 4, iy, 50, 68, COL_GOLD);
        }
    }

    drawRoundedBox(182, 240, 440, 156, COL_HUD_WELL, null, true);
    if (run.shopZone === 0 && entries.length > 0) {
        const sel = entries[run.shopCursor];
        if (sel) {
            drawText(196, 248, itemName(sel) + tr("  -  Preço: $", "  -  Price: $") + sel.price, 0.92, COL_GOLD, Font.ALIGN_LEFT);
            const descArr = itemDesc(sel);
            drawWrappedText(196, 280, 412, 22, 4, descArr.join(" "), 0.78, COL_WHITE, Font.ALIGN_LEFT);
        }
    } else if (run.shopZone === 1 && run.jokers.length > 0) {
        const j = run.jokers[run.jokerCursor];
        if (j) {
            drawText(196, 248, tr("SEU CURINGA: ", "YOUR JOKER: ") + itemName(j) + tr(" (Venda: $", " (Sell: $") + j.sellValue + ")", 0.90, COL_GOLD, Font.ALIGN_LEFT);
            const jDesc = itemDesc(j);
            drawWrappedText(196, 280, 412, 22, 4, jDesc.join(" "), 0.78, COL_WHITE, Font.ALIGN_LEFT);
        }
    } else if (run.shopZone === 2 && run.consumables.length > 0) {
        const c = run.consumables[run.consCursor];
        if (c) {
            drawText(196, 248, tr("SEU CONSUMÍVEL: ", "YOUR CONSUMABLE: ") + itemName(c) + tr(" (Venda: $", " (Sell: $") + c.sellValue + ")", 0.90, COL_PURPLE, Font.ALIGN_LEFT);
            const cDesc = itemDesc(c);
            drawWrappedText(196, 280, 412, 22, 4, cDesc.join(" "), 0.78, COL_WHITE, Font.ALIGN_LEFT);
        }
    }

    if (activeBannerTimer > 0) {
        activeBannerTimer--;
        drawRoundedBox(240, 212, 324, 26, COL_BLACK, activeBannerColor, false);
        drawText(402, 212, activeBannerText, 0.85, activeBannerColor, Font.ALIGN_HCENTER);
    }

    drawBottomControlsBar([
        { btn: "cross", label: run.shopZone === 2 ? tr("Usar", "Use") : (run.shopZone === 1 ? tr("Mover", "Move") : tr("Comprar", "Buy")) },
        { btn: "square", label: tr("Atualizar ($", "Reroll ($") + run.rerollCost + ")" },
        { btn: "triangle", label: tr("Próxima Rodada", "Next Round") },
        { btn: "l1", label: tr("Curingas/Tarô", "Jokers/Tarot") },
        { btn: "circle", label: run.shopZone > 0 ? tr("Vender", "Sell") : "" }
    ]);
}

function drawPackOpenScreen() {
    drawSwirlBackground(2);
    drawLeftHUD();
    drawTopJokersAndConsumables(0, 0, 0);

    const pk = run.activePack;
    drawPanel(172, 102, 460, 304, COL_DARK_PANEL, COL_PURPLE);

    drawRoundedBox(180, 108, 444, 26, COL_HUD_WELL, null, true);
    drawText(402, 108, itemName(pk).toUpperCase() + tr(" - ESCOLHA 1 CARTA!", " - CHOOSE 1 CARD!"), 0.86, COL_GOLD, Font.ALIGN_HCENTER);

    const count = run.packCards.length;
    const totalW = count > 0 ? ((count - 1) * 76 + 50) : 0;
    const startX = Math.round(402 - totalW / 2);
    for (let i = 0; i < count; i++) {
        const c = run.packCards[i];
        const cx = startX + i * 76;
        const cy = 148;
        const isSel = (i === run.packCursor);

        if (c.packType === "Joker") {
            drawJokerSprite(c, cx, cy, 50, 68);
        } else if (c.packType === "PlayingCard") {
            drawPlayingCardSprite(c, cx, cy, DECK_SRC_W, DECK_SRC_H, false);
        } else {
            drawConsumableSprite(c, cx, cy, 50, 68);
        }

        if (isSel) {
            drawSelectionFrame(cx, cy, 50, 68, COL_GOLD);
        }
    }

    drawRoundedBox(184, 240, 436, 154, COL_HUD_WELL, null, true);
    const sel = run.packCards[run.packCursor];
    if (sel) {
        if (sel.packType === "PlayingCard") {
            const title = formatCardTitle(sel);
            drawText(200, 268, title, 0.92, COL_GOLD, Font.ALIGN_LEFT);
            drawWrappedText(200, 300, 404, 22, 3, tr("Adiciona esta carta permanentemente ao seu Baralho!", "Adds this card permanently to your Deck!"), 0.78, COL_WHITE, Font.ALIGN_LEFT);
        } else {
            drawText(200, 268, itemName(sel), 0.92, COL_GOLD, Font.ALIGN_LEFT);
            const descArr = itemDesc(sel);
            drawWrappedText(200, 300, 404, 22, 3, descArr.join(" "), 0.78, COL_WHITE, Font.ALIGN_LEFT);
        }
    }

    drawBottomControlsBar([
        { btn: "cross", label: tr("Escolher Carta", "Choose Card") },
        { btn: "circle", label: tr("Pular Pacote", "Skip Pack") }
    ]);
}

function drawPokerHandsViewScreen() {
    drawSwirlBackground(1);
    drawPanel(24, 14, 592, 392, COL_DARK_PANEL, COL_GOLD);
    drawText(320, 22, tr("TABELA DE MÃOS DE PÔQUER (NÍVEL ATUAL)", "POKER HANDS TABLE (CURRENT LEVEL)"), 0.96, COL_GOLD, Font.ALIGN_HCENTER);

    const chipsWord = tr("Fichas", "Chips");
    const multWord = tr("Multi", "Mult");
    const playedWord = tr("Jogada: ", "Played: ");
    const lvlPrefix = tr("Nv.", "Lv.");

    let y = 52;
    for (let i = 0; i < POKER_HANDS.length; i++) {
        const hDef = POKER_HANDS[i];
        const h = run.hands[hDef.id];
        if (i % 2 === 0) Draw.rect(36, y - 2, 568, 26, COL_INNER_PANEL);
        drawText(42, y, lvlPrefix + h.level, 0.78, h.level > 1 ? COL_GOLD : COL_GRAY, Font.ALIGN_LEFT);
        drawText(104, y, lang === "EN" ? h.name_en : h.name, 0.80, COL_WHITE, Font.ALIGN_LEFT);
        drawText(365, y, h.chips + " " + chipsWord + "  X  " + h.mult + " " + multWord, 0.80, COL_CHIPS, Font.ALIGN_HCENTER);
        drawText(594, y, playedWord + h.played + "x", 0.75, COL_GRAY, Font.ALIGN_RIGHT);
        y += 28;
    }

    drawBottomControlsBar([
        { btn: "circle", label: tr("Voltar", "Back") },
        { btn: "r2", label: tr("Fechar Tabela", "Close Table") }
    ]);
}

function drawEndScreen(isVictory) {
    drawSwirlBackground(isVictory ? 3 : 2);
    drawPanel(110, 80, 420, 260, COL_DARK_PANEL, isVictory ? COL_GOLD : COL_MULT);

    const hdr = isVictory
        ? tr("VITÓRIA! VOCÊ VENCEU A APOSTA 8!", "VICTORY! YOU BEAT ANTE 8!")
        : tr("FIM DE JOGO (DERROTA)", "GAME OVER (DEFEAT)");
    drawText(320, 104, hdr, 1.1, isVictory ? COL_GOLD : COL_MULT, Font.ALIGN_HCENTER);
    drawText(320, 146, tr("Baralho: ", "Deck: ") + itemName(run.deckDef), 0.9, COL_WHITE, Font.ALIGN_HCENTER);
    drawText(320, 176, tr("Aposta Alcançada: ", "Ante Reached: ") + run.ante + tr("  |  Rodada: ", "  |  Round: ") + run.round, 0.9, COL_CHIPS, Font.ALIGN_HCENTER);
    drawText(320, 206, tr("Dinheiro Final: $", "Final Money: $") + run.dollars, 0.95, COL_GOLD, Font.ALIGN_HCENTER);

    if (isVictory) {
        drawText(320, 250, tr("Aperte [X] para continuar no MODO INFINITO!", "Press [X] to continue in ENDLESS MODE!"), 0.80, COL_GREEN, Font.ALIGN_HCENTER);
        drawText(320, 280, tr("Ou aperte [Triangulo] para ir ao Menu Inicial", "Or press [Triangle] for Main Menu"), 0.76, COL_GRAY, Font.ALIGN_HCENTER);
    } else {
        drawText(320, 262, tr("Aperte [X] para Tentar Novamente ou [Triangulo] Menu", "Press [X] for New Run or [Triangle] Main Menu"), 0.80, COL_GREEN, Font.ALIGN_HCENTER);
    }

    drawBottomControlsBar([
        { btn: "cross", label: isVictory ? tr("Modo Infinito", "Endless Mode") : tr("Nova Tentativa", "New Run") },
        { btn: "triangle", label: tr("Menu Principal", "Main Menu") }
    ]);
}

function drawPauseModal() {
    drawSwirlBackground(0);
    drawPanel(130, 52, 380, 326, COL_DARK_PANEL, COL_GOLD);
    drawText(320, 66, tr("MENU DE PAUSA", "PAUSE MENU"), 1.05, COL_GOLD, Font.ALIGN_HCENTER);

    const rows = [
        { txt: tr("[X] Continuar Partida", "[X] Resume Game"), col: COL_WHITE },
        { txt: tr("[Select] Idioma: PORTUGUÊS (PT-BR)", "[Select] Language: ENGLISH (EN)"), col: COL_GOLD },
        { txt: tr("[Quadrado] Velocidade da Animação: ", "[Square] Animation Speed: ") + gameSpeed + "x", col: COL_CHIPS },
        { txt: tr("[Bola] Filtro CRT Scanlines: ", "[Circle] CRT Scanlines: ") + (crtEnabled ? tr("LIGADO", "ON") : tr("DESLIGADO", "OFF")), col: COL_GREEN },
        { txt: tr("[L1] Música de Fundo: ", "[L1] Background Music: ") + (musicEnabled ? tr("LIGADA", "ON") : tr("DESLIGADA", "OFF")), col: COL_PURPLE },
        { txt: tr("[Triangulo] Abandonar e Ir ao Menu", "[Triangle] Quit to Main Menu"), col: COL_MULT }
    ];

    for (let i = 0; i < rows.length; i++) {
        const ry = 104 + i * 38;
        Draw.rect(148, ry, 344, 30, COL_INNER_PANEL);
        Draw.rect(148, ry, 344, 1, COL_DIM);
        drawText(320, ry + 6, rows[i].txt, 0.80, rows[i].col, Font.ALIGN_HCENTER);
    }

    drawText(320, 346, "Ported by BruxinCore", 0.74, COL_CHIPS, Font.ALIGN_HCENTER);

    drawBottomControlsBar([
        { btn: "cross", label: tr("Continuar", "Resume") },
        { btn: "select", label: tr("Idioma: PT/EN", "Lang: PT/EN") },
        { btn: "triangle", label: tr("Menu Inicial", "Main Menu") }
    ]);
}

const pad = Pads.get(0);
let stickCooldown = 0;

function navLeft(pad) {
    if (pad.justPressed(Pads.LEFT)) return true;
    if (pad.lx < -65 && stickCooldown <= 0) { stickCooldown = 10; return true; }
    return false;
}
function navRight(pad) {
    if (pad.justPressed(Pads.RIGHT)) return true;
    if (pad.lx > 65 && stickCooldown <= 0) { stickCooldown = 10; return true; }
    return false;
}

playMusic("music1.wav");

while (true) {
    Screen.clear(COL_BLACK);
    pad.update();
    if (stickCooldown > 0) stickCooldown--;
    updateMusicLoop();

    if (gameState === STATE_TITLE) {
        if (navLeft(pad)) {
            selectedDeckIdx = (selectedDeckIdx - 1 + DECKS.length) % DECKS.length;
            playSfx("card1");
        } else if (navRight(pad)) {
            selectedDeckIdx = (selectedDeckIdx + 1) % DECKS.length;
            playSfx("card1");
        } else if (pad.justPressed(Pads.SELECT)) {
            lang = lang === "PT" ? "EN" : "PT";
            playSfx("button");
        } else if (pad.justPressed(Pads.TRIANGLE)) {
            crtEnabled = !crtEnabled;
            playSfx("button");
        } else if (pad.justPressed(Pads.SQUARE)) {
            gameSpeed = gameSpeed === 1 ? 2 : 1;
            playSfx("button");
        } else if (pad.justPressed(Pads.CROSS) || pad.justPressed(Pads.START)) {
            startNewRun(DECKS[selectedDeckIdx]);
        }
        drawTitleScreen();

    } else if (gameState === STATE_BLIND_SELECT) {
        if (pad.justPressed(Pads.CROSS)) {
            startBlindRound();
        } else if (pad.justPressed(Pads.CIRCLE) && run.blindIdx < 2) {
            run.skipsCount += 1;
            if (run.blindIdx === 0) {
                run.dollars += 10;
                const rHand = POKER_HANDS[Math.floor(Math.random() * POKER_HANDS.length)].id;
                run.hands[rHand].level += 1;
                run.hands[rHand].chips += run.hands[rHand].l_chips;
                run.hands[rHand].mult += run.hands[rHand].l_mult;
            } else {
                run.dollars += 12;
                if (run.consumables.length < run.maxConsumables) {
                    const tTpl = TAROTS[Math.floor(Math.random() * TAROTS.length)];
                    run.consumables.push(cloneConsumable(tTpl, "Tarot"));
                }
            }
            playSfx("coin1");
            run.blindIdx += 1;
        } else if (pad.justPressed(Pads.R2)) {
            prevGameState = STATE_BLIND_SELECT;
            gameState = STATE_HANDS_VIEW;
            playSfx("button");
        } else if (pad.justPressed(Pads.START)) {
            prevGameState = STATE_BLIND_SELECT;
            gameState = STATE_PAUSE;
            playSfx("button");
        }
        drawBlindSelectScreen();

    } else if (gameState === STATE_PLAYING) {
        if (pad.justPressed(Pads.L1) || pad.justPressed(Pads.R1)) {
            if (run.focusZone === 0) {
                if (run.jokers.length > 0) run.focusZone = 1;
                else if (run.consumables.length > 0) run.focusZone = 2;
            } else if (run.focusZone === 1) {
                if (run.consumables.length > 0) run.focusZone = 2;
                else run.focusZone = 0;
            } else {
                run.focusZone = 0;
            }
            playSfx("highlight1");
        }

        if (run.focusZone === 0) {
            if (navLeft(pad) && run.hand.length > 0) {
                run.handCursor = (run.handCursor - 1 + run.hand.length) % run.hand.length;
                playSfx("card1");
            } else if (navRight(pad) && run.hand.length > 0) {
                run.handCursor = (run.handCursor + 1) % run.hand.length;
                playSfx("card1");
            } else if (pad.justPressed(Pads.CROSS) && run.hand.length > 0) {
                const c = run.hand[run.handCursor];
                const selCount = run.hand.filter(x => x.selected).length;
                if (c.selected) {
                    c.selected = false;
                    playSfx("highlight2");
                } else if (selCount < 5) {
                    c.selected = true;
                    playSfx("highlight1");
                } else {
                    playSfx("cancel");
                }
                updateHandPreview();
            } else if (pad.justPressed(Pads.SQUARE)) {
                executePlayHand();
            } else if (pad.justPressed(Pads.CIRCLE)) {
                executeDiscard();
            } else if (pad.justPressed(Pads.TRIANGLE)) {
                run.sortMode = run.sortMode === "rank" ? "suit" : "rank";
                sortPlayerHand();
                playSfx("cardSlide1");
            } else if (pad.justPressed(Pads.L2) && run.hand.length > 1) {
                const nextIdx = (run.handCursor + 1) % run.hand.length;
                const tmp = run.hand[run.handCursor];
                run.hand[run.handCursor] = run.hand[nextIdx];
                run.hand[nextIdx] = tmp;
                run.handCursor = nextIdx;
                updateHandPreview();
                playSfx("cardSlide1");
            }
        } else if (run.focusZone === 1) {
            if (navLeft(pad) && run.jokers.length > 0) {
                run.jokerCursor = (run.jokerCursor - 1 + run.jokers.length) % run.jokers.length;
                playSfx("card1");
            } else if (navRight(pad) && run.jokers.length > 0) {
                run.jokerCursor = (run.jokerCursor + 1) % run.jokers.length;
                playSfx("card1");
            } else if (pad.justPressed(Pads.CROSS) && run.jokers.length > 1) {
                const nextIdx = (run.jokerCursor + 1) % run.jokers.length;
                const tmp = run.jokers[run.jokerCursor];
                run.jokers[run.jokerCursor] = run.jokers[nextIdx];
                run.jokers[nextIdx] = tmp;
                run.jokerCursor = nextIdx;
                playSfx("cardSlide1");
            } else if (pad.justPressed(Pads.CIRCLE) && run.jokers.length > 0) {
                const sold = run.jokers.splice(run.jokerCursor, 1)[0];
                run.dollars += (sold.sellValue || 2);
                if (run.jokerCursor >= run.jokers.length) run.jokerCursor = Math.max(0, run.jokers.length - 1);
                if (run.jokers.length === 0) run.focusZone = 0;
                playSfx("coin1");
                showBanner(tr("Vendido por +$", "Sold for +$") + sold.sellValue + "!", COL_GOLD);
            }
        } else if (run.focusZone === 2) {
            if (navLeft(pad) && run.consumables.length > 0) {
                run.consCursor = (run.consCursor - 1 + run.consumables.length) % run.consumables.length;
                playSfx("card1");
            } else if (navRight(pad) && run.consumables.length > 0) {
                run.consCursor = (run.consCursor + 1) % run.consumables.length;
                playSfx("card1");
            } else if (pad.justPressed(Pads.CROSS) && run.consumables.length > 0) {
                const cons = run.consumables[run.consCursor];
                const selHand = run.hand.filter(c => c.selected);
                const targets = selHand.length > 0 ? selHand : (run.hand.length > 0 ? [run.hand[run.handCursor]] : []);
                if (useConsumableCard(cons, targets)) {
                    run.consumables.splice(run.consCursor, 1);
                    if (run.consCursor >= run.consumables.length) run.consCursor = Math.max(0, run.consumables.length - 1);
                    if (run.consumables.length === 0) run.focusZone = 0;
                    updateHandPreview();
                }
            } else if (pad.justPressed(Pads.CIRCLE) && run.consumables.length > 0) {
                const sold = run.consumables.splice(run.consCursor, 1)[0];
                run.dollars += (sold.sellValue || 1);
                if (run.consCursor >= run.consumables.length) run.consCursor = Math.max(0, run.consumables.length - 1);
                if (run.consumables.length === 0) run.focusZone = 0;
                playSfx("coin1");
            }
        }

        if (pad.justPressed(Pads.R2)) {
            prevGameState = STATE_PLAYING;
            gameState = STATE_HANDS_VIEW;
            playSfx("button");
        } else if (pad.justPressed(Pads.START)) {
            prevGameState = STATE_PLAYING;
            gameState = STATE_PAUSE;
            playSfx("button");
        }
        drawPlayingScreen();

    } else if (gameState === STATE_SCORING) {
        updateScoringAnimation();
        drawPlayingScreen();

    } else if (gameState === STATE_ROUND_EVAL) {
        if (pad.justPressed(Pads.CROSS) || pad.justPressed(Pads.START)) {
            buildShop();
            playSfx("coin1");
            gameState = STATE_SHOP;
        } else if (pad.justPressed(Pads.R2)) {
            prevGameState = STATE_ROUND_EVAL;
            gameState = STATE_HANDS_VIEW;
        }
        drawRoundEvalScreen();

    } else if (gameState === STATE_SHOP) {
        if (pad.justPressed(Pads.L1) || pad.justPressed(Pads.R1)) {
            if (run.shopZone === 0) {
                if (run.jokers.length > 0) run.shopZone = 1;
                else if (run.consumables.length > 0) run.shopZone = 2;
            } else if (run.shopZone === 1) {
                if (run.consumables.length > 0) run.shopZone = 2;
                else run.shopZone = 0;
            } else {
                run.shopZone = 0;
            }
            playSfx("highlight1");
        }

        const entries = getAllShopEntries();
        if (run.shopZone === 0) {
            if (navLeft(pad) && entries.length > 0) {
                run.shopCursor = (run.shopCursor - 1 + entries.length) % entries.length;
                playSfx("card1");
            } else if (navRight(pad) && entries.length > 0) {
                run.shopCursor = (run.shopCursor + 1) % entries.length;
                playSfx("card1");
            } else if (pad.justPressed(Pads.CROSS) && entries.length > 0) {
                const it = entries[run.shopCursor];
                const minBank = hasJoker("j_credit_card") ? -20 : 0;
                if (run.dollars - it.price < minBank) {
                    playSfx("cancel");
                    showBanner(tr("Dinheiro insuficiente!", "Not enough money!"), COL_MULT);
                } else if (it.shopType === "Joker") {
                    const isNeg = (it.edition === "negative");
                    if (!isNeg && run.jokers.length >= run.maxJokers) {
                        playSfx("cancel");
                        showBanner(tr("Espacos de Curinga cheios!", "Joker slots full!"), COL_MULT);
                    } else {
                        run.dollars -= it.price;
                        if (isNeg) run.maxJokers += 1;
                        run.jokers.push(it);
                        it.bought = true;
                        playSfx("coin1");
                        showBanner(itemName(it) + tr(" comprado!", " purchased!"), COL_GOLD);
                    }
                } else if (it.shopType === "Consumable") {
                    if (it.set === "Planet") {
                        run.dollars -= it.price;
                        it.bought = true;
                        useConsumableCard(it, []);
                    } else if (run.consumables.length < run.maxConsumables) {
                        run.dollars -= it.price;
                        it.bought = true;
                        run.consumables.push(it);
                        playSfx("coin1");
                        showBanner(itemName(it) + tr(" guardado!", " kept!"), COL_PURPLE);
                    } else {
                        playSfx("cancel");
                        showBanner(tr("Espacos de Consumivel cheios!", "Consumable slots full!"), COL_MULT);
                    }
                } else if (it.shopType === "Voucher") {
                    run.dollars -= it.price;
                    it.bought = true;
                    run.vouchersUsed[it.id] = true;
                    if (it.id === "v_grabber" || it.id === "v_nacho_tong") run.baseHands += 1;
                    if (it.id === "v_wasteful" || it.id === "v_recyclomancy") run.baseDiscards += 1;
                    if (it.id === "v_crystal_ball") run.maxConsumables += 1;
                    if (it.id === "v_paint_brush" || it.id === "v_palette") run.handSize += 1;
                    if (it.id === "v_antimatter") run.maxJokers += 1;
                    if (it.id === "v_seed_money") run.interestCap = 50;
                    if (it.id === "v_money_tree") run.interestCap = 100;
                    if (it.id === "v_hieroglyph") { run.ante = Math.max(1, run.ante - 1); run.baseHands = Math.max(1, run.baseHands - 1); }
                    playSfx("coin1");
                    showBanner(tr("Cupom: ", "Voucher: ") + itemName(it) + "!", COL_GOLD);
                } else if (it.shopType === "Pack") {
                    run.dollars -= it.price;
                    it.bought = true;
                    openBoosterPack(it);
                }
            }
        } else if (run.shopZone === 1 && run.jokers.length > 0) {
            if (navLeft(pad)) {
                run.jokerCursor = (run.jokerCursor - 1 + run.jokers.length) % run.jokers.length;
                playSfx("card1");
            } else if (navRight(pad)) {
                run.jokerCursor = (run.jokerCursor + 1) % run.jokers.length;
                playSfx("card1");
            } else if (pad.justPressed(Pads.CROSS) && run.jokers.length > 1) {
                const nextIdx = (run.jokerCursor + 1) % run.jokers.length;
                const tmp = run.jokers[run.jokerCursor];
                run.jokers[run.jokerCursor] = run.jokers[nextIdx];
                run.jokers[nextIdx] = tmp;
                run.jokerCursor = nextIdx;
                playSfx("card1");
            } else if (pad.justPressed(Pads.CIRCLE)) {
                const sold = run.jokers.splice(run.jokerCursor, 1)[0];
                run.dollars += (sold.sellValue || 2);
                if (run.jokerCursor >= run.jokers.length) run.jokerCursor = Math.max(0, run.jokers.length - 1);
                if (run.jokers.length === 0) run.shopZone = 0;
                playSfx("coin1");
            }
        } else if (run.shopZone === 2 && run.consumables.length > 0) {
            if (navLeft(pad)) {
                run.consCursor = (run.consCursor - 1 + run.consumables.length) % run.consumables.length;
                playSfx("card1");
            } else if (navRight(pad)) {
                run.consCursor = (run.consCursor + 1) % run.consumables.length;
                playSfx("card1");
            } else if (pad.justPressed(Pads.CROSS)) {
                const cons = run.consumables[run.consCursor];
                if (useConsumableCard(cons, [])) {
                    run.consumables.splice(run.consCursor, 1);
                    if (run.consCursor >= run.consumables.length) run.consCursor = Math.max(0, run.consumables.length - 1);
                    if (run.consumables.length === 0) run.shopZone = 0;
                }
            } else if (pad.justPressed(Pads.CIRCLE)) {
                const sold = run.consumables.splice(run.consCursor, 1)[0];
                run.dollars += (sold.sellValue || 1);
                if (run.consCursor >= run.consumables.length) run.consCursor = Math.max(0, run.consumables.length - 1);
                if (run.consumables.length === 0) run.shopZone = 0;
                playSfx("coin1");
            }
        }

        if (pad.justPressed(Pads.SQUARE)) {
            const minBank = hasJoker("j_credit_card") ? -20 : 0;
            if (run.dollars - run.rerollCost >= minBank) {
                run.dollars -= run.rerollCost;
                const oldVoucher = run.shopVoucher;
                const oldPacks = run.shopPacks;
                buildShop();
                run.shopVoucher = oldVoucher;
                run.shopPacks = oldPacks;
                run.rerollCost += 1;
                playSfx("cardFan2");
            } else {
                playSfx("cancel");
                showBanner(tr("Sem dinheiro para Atualizar!", "Not enough money to Reroll!"), COL_MULT);
            }
        } else if (pad.justPressed(Pads.TRIANGLE)) {
            advanceToNextBlind();
        } else if (pad.justPressed(Pads.R2)) {
            prevGameState = STATE_SHOP;
            gameState = STATE_HANDS_VIEW;
        } else if (pad.justPressed(Pads.START)) {
            prevGameState = STATE_SHOP;
            gameState = STATE_PAUSE;
        }
        drawShopScreen();

    } else if (gameState === STATE_PACK_OPEN) {
        if (navLeft(pad) && run.packCards.length > 0) {
            run.packCursor = (run.packCursor - 1 + run.packCards.length) % run.packCards.length;
            playSfx("card1");
        } else if (navRight(pad) && run.packCards.length > 0) {
            run.packCursor = (run.packCursor + 1) % run.packCards.length;
            playSfx("card1");
        } else if (pad.justPressed(Pads.CROSS) && run.packCards.length > 0) {
            const chosen = run.packCards[run.packCursor];
            if (chosen.packType === "Joker") {
                if (run.jokers.length < run.maxJokers) {
                    run.jokers.push(chosen);
                    playSfx("coin1");
                    gameState = STATE_SHOP;
                } else {
                    playSfx("cancel");
                    showBanner(tr("Espacos de Curinga cheios!", "Joker slots full!"), COL_MULT);
                }
            } else if (chosen.packType === "PlayingCard") {
                run.fullDeck.push(chosen);
                playSfx("card1");
                showBanner(tr("Carta adicionada ao Baralho!", "Card added to Deck!"), COL_CHIPS);
                gameState = STATE_SHOP;
            } else {
                useConsumableCard(chosen, []);
                gameState = STATE_SHOP;
            }
        } else if (pad.justPressed(Pads.CIRCLE)) {
            playSfx("cancel");
            gameState = STATE_SHOP;
        }
        drawPackOpenScreen();

    } else if (gameState === STATE_HANDS_VIEW) {
        if (pad.justPressed(Pads.CIRCLE) || pad.justPressed(Pads.R2) || pad.justPressed(Pads.CROSS)) {
            gameState = prevGameState;
            playSfx("button");
        }
        drawPokerHandsViewScreen();

    } else if (gameState === STATE_PAUSE) {
        if (pad.justPressed(Pads.CROSS) || pad.justPressed(Pads.START)) {
            gameState = prevGameState;
            playSfx("button");
        } else if (pad.justPressed(Pads.SELECT)) {
            lang = lang === "PT" ? "EN" : "PT";
            playSfx("button");
        } else if (pad.justPressed(Pads.SQUARE)) {
            gameSpeed = gameSpeed === 1 ? 2 : 1;
            playSfx("button");
        } else if (pad.justPressed(Pads.CIRCLE)) {
            crtEnabled = !crtEnabled;
            playSfx("button");
        } else if (pad.justPressed(Pads.L1) || pad.justPressed(Pads.R1)) {
            musicEnabled = !musicEnabled;
            if (!musicEnabled) {
                stopMusic();
            } else {
                playMusic((run && run.currentBlind && run.currentBlind.is_boss) ? "music4" : "music1");
            }
            playSfx("button");
        } else if (pad.justPressed(Pads.TRIANGLE)) {
            gameState = STATE_TITLE;
            playMusic("music1");
            playSfx("cancel");
        }
        drawPauseModal();

    } else if (gameState === STATE_GAME_OVER || gameState === STATE_VICTORY) {
        const isVic = (gameState === STATE_VICTORY);
        if (pad.justPressed(Pads.CROSS)) {
            if (isVic) {
                gameState = STATE_ROUND_EVAL;
            } else {
                startNewRun(run.deckDef);
            }
        } else if (pad.justPressed(Pads.TRIANGLE)) {
            gameState = STATE_TITLE;
            playSfx("button");
        }
        drawEndScreen(isVic);
    }

    drawCRTOverlay();
    Screen.flip();
}
