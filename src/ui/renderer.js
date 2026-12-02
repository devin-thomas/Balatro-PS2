// AthenaEnv PS2 low-level graphics, audio, localization, and sprite rendering layer.
// Zero per-frame Color.new allocations so PS2 / PCSX2 runs cleanly at 60 FPS.

import { assertNever } from "../engine/contracts.js";
import { SUIT_ROW } from "../engine/cards.js";
import { ENHANCEMENTS, DECK_BY_ID, BLIND_BY_ID, STAKE_DEFS } from "../engine/items_data.js";
import { DECK_UNLOCK_DESC_EN } from "../engine/profile.js";
import { formatChallengeRuleText } from "../engine/challenges.js";

/** @typedef {import("../engine/contracts.js").Suit} Suit */
/** @typedef {import("../engine/contracts.js").Enhancement} Enhancement */
/** @typedef {import("../engine/contracts.js").CardEdition} CardEdition */
/** @typedef {import("../engine/contracts.js").JokerEdition} JokerEdition */
/** @typedef {import("../engine/contracts.js").Seal} Seal */
/** @typedef {import("../engine/contracts.js").HandType} HandType */
/** @typedef {import("../engine/contracts.js").Card} Card */
/** @typedef {import("../engine/contracts.js").JokerInstance} JokerInstance */
/** @typedef {import("../engine/contracts.js").ConsumableInstance} ConsumableInstance */
/** @typedef {import("../engine/contracts.js").VoucherDef} VoucherDef */
/** @typedef {import("../engine/contracts.js").BoosterDef} BoosterDef */
/** @typedef {import("../engine/contracts.js").TagDef} TagDef */
/** @typedef {import("../engine/contracts.js").BlindDef} BlindDef */
/** @typedef {import("../engine/contracts.js").EnhancementDef} EnhancementDef */
/** @typedef {import("../engine/contracts.js").ChallengeRuleSpec} ChallengeRuleSpec */
/** @typedef {import("../engine/contracts.js").ChallengeRuleLocEntry} ChallengeRuleLocEntry */
/** @typedef {import("../engine/contracts.js").SaveData} SaveData */
/** @typedef {import("../engine/contracts.js").ProfileSlot} ProfileSlot */
/** @typedef {import("../engine/contracts.js").ScoringEvent} ScoringEvent */
/** @typedef {import("../engine/contracts.js").BalatroRun} BalatroRun */

/**
 * @typedef {object} LocEntry
 * @property {string} id
 * @property {string} [name]
 * @property {string} [name_en]
 * @property {readonly string[]} [desc]
 * @property {readonly string[]} [desc_en]
 * @property {readonly string[]} [unlock]
 * @property {readonly string[]} [unlock_en]
 * @property {readonly string[]} [en]
 * @property {HandType | string} [hand_type]
 */

/**
 * @typedef {object} LocSources
 * @property {readonly LocEntry[]} [pokerHands]
 * @property {readonly LocEntry[]} [decks]
 * @property {readonly LocEntry[]} [blinds]
 * @property {Record<string, LocEntry>} [enhancements]
 * @property {readonly LocEntry[]} [jokers]
 * @property {readonly LocEntry[]} [tarots]
 * @property {readonly LocEntry[]} [planets]
 * @property {readonly LocEntry[]} [spectrals]
 * @property {readonly LocEntry[]} [vouchers]
 * @property {readonly LocEntry[]} [boosters]
 * @property {readonly LocEntry[]} [tags]
 * @property {readonly LocEntry[]} [stakes]
 * @property {readonly LocEntry[]} [challenges]
 * @property {Record<string, ChallengeRuleLocEntry>} [challengeRules]
 */

/**
 * @typedef {object} ScoringAnimState
 * @property {Card[]} playedCards
 * @property {ScoringEvent[]} events
 * @property {number} eventIdx
 * @property {number} tick
 * @property {number} roundScore
 * @property {number} targetScore
 * @property {number} curChips
 * @property {number} curMult
 * @property {HandType} handType
 * @property {number} level
 * @property {number} score
 * @property {boolean} debuffedHand
 * @property {string} popLabel
 * @property {number} popX
 * @property {number} popY
 * @property {AthenaColor} popColor
 * @property {boolean} finished
 */

/**
 * @typedef {object} DiscardAnimCardSnap
 * @property {number} uid
 * @property {Card} card
 * @property {number} idx
 * @property {boolean} selected
 */

/**
 * @typedef {object} DiscardAnimState
 * @property {"out" | "in"} phase
 * @property {number} timer
 * @property {DiscardAnimCardSnap[]} prevHand
 * @property {Record<number, boolean>} newUids
 * @property {number} earnedDollars
 */

/**
 * @typedef {object} UnlockToast
 * @property {string} id
 * @property {string} kind
 */

/**
 * @typedef {object} UiState
 * @property {number} screen
 * @property {number} prevScreen
 * @property {BalatroRun | null} run
 * @property {number} gameSpeed
 * @property {boolean} musicEnabled
 * @property {boolean} sfxEnabled
 * @property {boolean} highContrast
 * @property {boolean} showRunStickers
 * @property {SaveData | null} saveData
 * @property {ProfileSlot | null} profile
 * @property {string} saveStatus
 * @property {number} profileCur
 * @property {boolean} profileConfirmReset
 * @property {UnlockToast[]} unlockToasts
 * @property {number} titleCursor
 * @property {number} newRunTab
 * @property {number} challengeIdx
 * @property {number} setupRow
 * @property {number} selectedDeckIdx
 * @property {number} selectedStakeLevel
 * @property {boolean} seededMode
 * @property {string[]} seedChars
 * @property {number} seedCharPos
 * @property {boolean} seedEditing
 * @property {number} optionsCursor
 * @property {number} colTab
 * @property {number} colCursor
 * @property {number} colScroll
 * @property {number} runInfoTab
 * @property {number} deckViewTab
 * @property {number} focusZone
 * @property {number} handCursor
 * @property {number} jokerCursor
 * @property {number} consCursor
 * @property {boolean} reorderMode
 * @property {number} shopFocus
 * @property {number} shopCardCursor
 * @property {number} shopVoucherCursor
 * @property {number} shopPackCursor
 * @property {number} packFocus
 * @property {number} packCursor
 * @property {string} bannerText
 * @property {AthenaColor | null} bannerColor
 * @property {number} bannerTimer
 * @property {ScoringAnimState | null} scoringAnim
 * @property {DiscardAnimState | null} discardAnim
 * @property {number} stickCooldown
 * @property {number} bgTime
 * @property {string} currentBgmName
 */

/**
 * @typedef {object} NavAdapter
 * @property {(pad: AthenaPad) => boolean} left
 * @property {(pad: AthenaPad) => boolean} right
 * @property {(pad: AthenaPad) => boolean} up
 * @property {(pad: AthenaPad) => boolean} down
 */

/** @typedef {"cross" | "circle" | "square" | "triangle" | "l1" | "r1" | "l2" | "r2" | "start" | "select" | "left" | "right" | "up" | "down"} PadIconKey */

/**
 * @typedef {object} PadIconCoord
 * @property {number} gx
 * @property {number} gy
 */

/**
 * @typedef {object} TextSegmentMeasure
 * @property {number} width
 * @property {number} leadPx
 * @property {string} trimmed
 */

/**
 * @typedef {object} TextTokenSegment
 * @property {string} [text]
 * @property {readonly PadIconKey[]} [icons]
 * @property {TextSegmentMeasure} [m]
 */

/**
 * @typedef {object} BottomBarItem
 * @property {PadIconKey} btn
 * @property {string} label
 */

/**
 * @typedef {object} DrawJokerOpts
 * @property {number} [stakeSticker]
 * @property {string} [deckKey]
 */

export const UI_TITLE = 0;
export const UI_NEW_RUN = 1;
export const UI_OPTIONS = 2;
export const UI_COLLECTION = 3;
export const UI_IN_RUN = 4;
export const UI_PAUSE = 5;
export const UI_RUN_INFO = 6;
export const UI_DECK_VIEW = 7;
export const UI_PROFILE = 8;

/** @type {UiState} */
export const ui = {
    screen: UI_TITLE,
    prevScreen: UI_TITLE,
    run: null,

    // User preferences
    gameSpeed: 1, // 1, 2, 4
    musicEnabled: true,
    sfxEnabled: true,
    highContrast: false,
    showRunStickers: true,

    // Active Save / Profile state
    saveData: null,
    profile: null,
    saveStatus: "RAM",
    profileCur: 0,
    profileConfirmReset: false,
    unlockToasts: [],

    // Main Menu
    titleCursor: 0,

    // New Run Setup
    newRunTab: 0, // 0=Standard, 1=Challenges
    challengeIdx: 0,
    setupRow: 0, // 0=Deck, 1=Stake, 2=Seed, 3=Start
    selectedDeckIdx: 0,
    selectedStakeLevel: 1,
    seededMode: false,
    seedChars: ["A", "1", "B", "2", "C", "3", "D", "4"],
    seedCharPos: 0,
    seedEditing: false,

    // Options / Pause cursor
    optionsCursor: 0,

    // Collection browser
    colTab: 0,
    colCursor: 0,
    colScroll: 0,

    // Run Info modal tabs (0=Poker Hands, 1=Blinds, 2=Vouchers & Summary)
    runInfoTab: 0,

    // View Deck modal tabs (0=Remaining, 1=Full Deck)
    deckViewTab: 0,

    // In-run cursors & focus
    focusZone: 0, // Table: 0=Hand, 1=Jokers, 2=Consumables, 3=Deck
    handCursor: 0,
    jokerCursor: 0,
    consCursor: 0,
    reorderMode: false,

    shopFocus: 0, // Shop: 0=Cards, 1=Voucher, 2=Packs, 3=OwnedJokers, 4=OwnedCons
    shopCardCursor: 0,
    shopVoucherCursor: 0,
    shopPackCursor: 0,

    packFocus: 0, // Pack: 0=PackItems, 1=DealtHand
    packCursor: 0,

    // Transient feedback banner
    bannerText: "",
    bannerColor: null,
    bannerTimer: 0,

    // Scoring & discard animation state
    scoringAnim: null,
    discardAnim: null,

    // Input & background timers
    stickCooldown: 0,
    bgTime: 0.0,
    currentBgmName: "",
};

// =========================================================================
// AthenaEnv hardware init & Audio
// =========================================================================

/** @type {{ DEPTH_TEST_ENABLE: number; setParam(param: number, value: boolean | number): void; clear(color?: AthenaColor): void; flip(): void } | undefined} */
const athenaScreen =
    typeof Screen !== "undefined"
        ? /** @type {{ DEPTH_TEST_ENABLE: number; setParam(param: number, value: boolean | number): void; clear(color?: AthenaColor): void; flip(): void }} */ (
              /** @type {unknown} */ (Screen)
          )
        : undefined;

if (athenaScreen) {
    athenaScreen.setParam(athenaScreen.DEPTH_TEST_ENABLE, false);
}
if (typeof Sound !== "undefined") {
    Sound.setVolume(100);
}

/**
 * Clear the AthenaEnv framebuffer with a pre-allocated color.
 * @param {AthenaColor} color
 * @returns {void}
 */
export function clearScreen(color) {
    if (athenaScreen && athenaScreen.clear) {
        athenaScreen.clear(color);
    }
}

/**
 * Flip the AthenaEnv double-buffered display.
 * @returns {void}
 */
export function flipScreen() {
    if (athenaScreen && athenaScreen.flip) {
        athenaScreen.flip();
    }
}

let nextSfxCh = 0;

/**
 * Load a sound effect safely, returning null on headless or missing hardware.
 * @param {string} name
 * @returns {AthenaSfx | null}
 */
function loadSfxSafe(name) {
    if (typeof Sound === "undefined" || !Sound.Sfx) return null;
    try {
        return Sound.Sfx("sounds/" + name + ".adp");
    } catch (_e) {
        return null;
    }
}

/** @type {Record<string, AthenaSfx | null>} */
export const SFX = {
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
    silence: loadSfxSafe("silence"),
};

/**
 * Play a round-robined sound effect when SFX are enabled.
 * @param {string} key
 * @returns {void}
 */
export function playSfx(key) {
    if (!ui.sfxEnabled) return;
    const s = SFX[key];
    if (!s) return;
    try {
        const ch = nextSfxCh;
        nextSfxCh = (nextSfxCh + 1) % 8;
        s.play(ch);
    } catch (_e) {}
}

/**
 * Switch the active background music track if music is enabled.
 * @param {string} filename
 * @returns {void}
 */
export function playMusic(filename) {
    if (!ui.musicEnabled) return;
    const key = filename && filename.indexOf("music4") !== -1 ? "music4" : "music1";
    if (ui.currentBgmName === key) return;
    if (SFX[key]) {
        try {
            SFX[key].play(20);
            ui.currentBgmName = key;
        } catch (_e) {}
    }
}

/**
 * Silence the background music channel.
 * @returns {void}
 */
export function stopMusic() {
    ui.currentBgmName = "";
    if (SFX.silence) {
        try {
            SFX.silence.play(20);
        } catch (_e) {}
    }
}

// =========================================================================
// Font & Pre-allocated Color Palette (PS2 GS Color range 0-255 RGB, 0-128 Alpha)
// =========================================================================

/** @type {AthenaFont} */
export const font =
    typeof Font !== "undefined"
        ? new /** @type {{ new(path: string): AthenaFont }} */ (/** @type {unknown} */ (Font))("fonts/m6x11plus.ttf")
        : {
              scale: 0.65,
              color: null,
              align: 0,
              dropshadow: 0,
              getTextSize: () => ({ width: 40, height: 14 }),
              print: () => {},
          };

if (font) {
    font.dropshadow = 0.0;
    font.scale = 0.65;
}

/**
 * Allocate an AthenaEnv GS color once during module initialization.
 * @param {number} r
 * @param {number} g
 * @param {number} b
 * @param {number} a
 * @returns {AthenaColor}
 */
function mkCol(r, g, b, a) {
    const colorApi =
        typeof Color !== "undefined"
            ? /** @type {{ new?: (cr: number, cg: number, cb: number, ca?: number) => AthenaColor }} */ (
                  /** @type {unknown} */ (Color)
              )
            : null;
    if (colorApi && colorApi.new) {
        return colorApi.new(r, g, b, a);
    }
    return { r, g, b, a };
}

export const COL_WHITE = mkCol(255, 255, 255, 128);
export const COL_BLACK = mkCol(12, 16, 18, 128);
export const COL_HUD_BG = mkCol(26, 35, 39, 128);
export const COL_HUD_BORDER = mkCol(217, 130, 43, 128);
export const COL_HUD_BOX = mkCol(40, 52, 58, 128);
export const COL_HUD_WELL = mkCol(18, 24, 27, 128);
export const COL_DARK_PANEL = mkCol(26, 35, 39, 125);
export const COL_INNER_PANEL = mkCol(38, 50, 56, 125);
export const COL_FELT_TRAY = mkCol(14, 30, 25, 64);
export const COL_MODAL_SCRIM = mkCol(6, 10, 14, 106);
export const COL_BAR_BG = mkCol(14, 18, 22, 126);
export const COL_CARD_WHITE = mkCol(248, 246, 240, 128);
export const COL_CARD_DIM = mkCol(140, 138, 134, 128);
export const COL_CARD_FOIL = mkCol(216, 232, 255, 128);
export const COL_CARD_HOLO = mkCol(252, 218, 248, 128);
export const COL_CARD_NEG = mkCol(46, 54, 88, 128);
/** @type {readonly AthenaColor[]} */
export const COL_CARD_POLY_CYCLE = [
    mkCol(255, 224, 230, 128),
    mkCol(255, 244, 212, 128),
    mkCol(220, 252, 228, 128),
    mkCol(214, 242, 255, 128),
    mkCol(234, 222, 255, 128),
    mkCol(255, 222, 248, 128),
];
export const COL_GLASS_BACK = mkCol(186, 226, 248, 68);
export const COL_CHIPS = mkCol(0, 157, 255, 128);
export const COL_MULT = mkCol(254, 95, 85, 128);
export const COL_GOLD = mkCol(243, 183, 27, 128);
export const COL_BIG_BLIND = mkCol(184, 134, 11, 128);
export const COL_BOSS_BLIND = mkCol(180, 68, 48, 128);
export const COL_GREEN = mkCol(68, 168, 110, 128);
export const COL_PURPLE = mkCol(138, 102, 224, 128);
export const COL_ORANGE = mkCol(255, 154, 0, 128);
export const COL_GRAY = mkCol(165, 175, 182, 128);
export const COL_DIM = mkCol(90, 102, 108, 128);
export const COL_SHADOW = mkCol(0, 0, 0, 82);
export const COL_SLOT_DASH = mkCol(60, 74, 80, 96);

// Pre-allocated suit & mini-card colors for Deck Peek / View Deck
export const COL_SUIT_SPADES = mkCol(56, 74, 108, 128);
export const COL_SUIT_HEARTS = mkCol(235, 68, 68, 128);
export const COL_SUIT_CLUBS = mkCol(38, 140, 104, 128);
export const COL_SUIT_DIAMONDS = mkCol(244, 152, 42, 128);
export const COL_SUIT_DIAMONDS_DK = mkCol(198, 92, 12, 128);
export const COL_SUIT_SPADES_LT = mkCol(120, 168, 245, 128);
export const COL_SUIT_CLUBS_LT = mkCol(78, 198, 152, 128);
export const COL_HC_SPADES = mkCol(79, 49, 185, 128);
export const COL_HC_SPADES_LT = mkCol(152, 132, 240, 128);
export const COL_HC_HEARTS = mkCol(248, 59, 47, 128);
export const COL_HC_CLUBS = mkCol(0, 142, 230, 128);
export const COL_HC_CLUBS_DK = mkCol(0, 114, 196, 128);
export const COL_HC_DIAMONDS = mkCol(226, 144, 0, 128);
export const COL_HC_DIAMONDS_DK = mkCol(196, 108, 0, 128);
export const COL_CARD_PLAYED_BG = mkCol(58, 66, 72, 128);
export const COL_CARD_PLAYED_FG = mkCol(118, 126, 132, 128);
export const COL_ENH_GLASS = mkCol(160, 224, 248, 128);
export const COL_ENH_STEEL = mkCol(164, 174, 186, 128);
export const COL_ENH_STONE = mkCol(124, 132, 140, 128);
export const COL_ENH_GOLD_BG = mkCol(250, 228, 134, 128);

export const TEX_NORMAL = mkCol(128, 128, 128, 128);
export const TEX_DIMMED = mkCol(64, 64, 70, 128);
export const TEX_FOIL = mkCol(104, 144, 196, 128);
export const TEX_HOLO = mkCol(182, 104, 172, 128);
export const TEX_POLY = mkCol(175, 160, 100, 128);
export const TEX_NEGATIVE = mkCol(58, 72, 124, 128);
/** @type {readonly AthenaColor[]} */
export const TEX_POLY_CYCLE = [
    mkCol(182, 124, 136, 128),
    mkCol(182, 166, 106, 128),
    mkCol(116, 178, 132, 128),
    mkCol(110, 162, 192, 128),
    mkCol(148, 120, 190, 128),
    mkCol(186, 118, 172, 128),
];

export const COL_ED_FOIL_RIM = mkCol(120, 200, 255, 128);
export const COL_ED_FOIL_SHINE = mkCol(175, 228, 255, 50);
export const COL_ED_HOLO_RIM = mkCol(255, 102, 204, 128);
export const COL_ED_HOLO_SHINE = mkCol(255, 132, 210, 52);
export const COL_ED_NEG_RIM = mkCol(96, 178, 255, 128);
export const COL_ED_NEG_SHINE = mkCol(70, 128, 220, 54);
/** @type {readonly AthenaColor[]} */
export const COL_ED_POLY_RIM_CYCLE = [
    mkCol(255, 104, 118, 128),
    mkCol(255, 202, 72, 128),
    mkCol(92, 232, 148, 128),
    mkCol(82, 198, 255, 128),
    mkCol(174, 118, 255, 128),
    mkCol(255, 118, 224, 128),
];
/** @type {readonly AthenaColor[]} */
export const COL_ED_POLY_SHINE_CYCLE = [
    mkCol(255, 128, 140, 54),
    mkCol(255, 214, 96, 54),
    mkCol(118, 240, 168, 54),
    mkCol(108, 210, 255, 54),
    mkCol(186, 140, 255, 54),
    mkCol(255, 140, 230, 54),
];

export const BG_LAYER2_COL = mkCol(128, 128, 128, 56);
export const BG_LAYER3_COL = mkCol(128, 128, 128, 36);

/** @type {readonly AthenaColor[]} */
export const RARITY_COLORS = [
    COL_CHIPS, // 1 Common
    COL_GREEN, // 2 Uncommon
    COL_MULT, // 3 Rare
    COL_PURPLE, // 4 Legendary
];

/** @type {readonly AthenaColor[]} */
export const STAKE_COLORS = [
    COL_WHITE, // 1 White
    COL_MULT, // 2 Red
    COL_GREEN, // 3 Green
    COL_GRAY, // 4 Black
    COL_CHIPS, // 5 Blue
    COL_PURPLE, // 6 Purple
    COL_ORANGE, // 7 Orange
    COL_GOLD, // 8 Gold
];

// =========================================================================
// Texture Loading & Dimensions
// =========================================================================

export const DECK_SRC_W = 50;
export const DECK_SRC_H = 68;
export const ENH_SRC_W = 36;
export const ENH_SRC_H = 48;
export const JOKER_SRC_W = 34;
export const JOKER_SRC_H = 50;
export const SHOP_SRC_W = 38;
export const SHOP_SRC_H = 52;
export const TAROT_SRC_W = 32;
export const TAROT_SRC_H = 42;
export const BLIND_SRC_W = 44;
export const BLIND_SRC_H = 44;
export const TAG_SRC_W = 34;
export const TAG_SRC_H = 34;
export const CHIP_SRC_W = 32;
export const CHIP_SRC_H = 32;

const TEX_FILTER_LINEAR = typeof LINEAR !== "undefined" ? LINEAR : 1;
const TEX_FILTER_NEAREST = typeof NEAREST !== "undefined" ? NEAREST : 0;

/**
 * Load an AthenaEnv texture safely, returning null when running headless.
 * @param {string} path
 * @param {boolean} linear
 * @returns {AthenaImage | null}
 */
function loadTexSafe(path, linear) {
    if (typeof Image === "undefined") return null;
    try {
        const ImageCtor = /** @type {{ new(texPath: string): AthenaImage }} */ (/** @type {unknown} */ (Image));
        const img = new ImageCtor(path);
        img.filter = linear ? TEX_FILTER_LINEAR : TEX_FILTER_NEAREST;
        return img;
    } catch (_e) {
        return null;
    }
}

export const TEX = {
    bgSwirl: loadTexSafe("textures/bg_swirl.png", true),
    deck0: loadTexSafe("textures/deck_0.png", false),
    deck1: loadTexSafe("textures/deck_1.png", false),
    deckHc0: loadTexSafe("textures/deck_hc_0.png", false),
    deckHc1: loadTexSafe("textures/deck_hc_1.png", false),
    enhancers: loadTexSafe("textures/enhancers.png", false),
    jokers: loadTexSafe("textures/jokers.png", false),
    tarots: loadTexSafe("textures/tarots.png", false),
    vouchers: loadTexSafe("textures/vouchers.png", false),
    boosters: loadTexSafe("textures/boosters.png", false),
    blinds: loadTexSafe("textures/blinds.png", false),
    tags: loadTexSafe("textures/tags.png", false),
    stickers: loadTexSafe("textures/stickers.png", false),
    chips: loadTexSafe("textures/chips.png", false),
    logo: loadTexSafe("textures/logo.png", true),
    pads: loadTexSafe("textures/pads_sheet.png", false),
};

// =========================================================================
// English Text Lookup Index (built once at boot from balatro_data.js)
// =========================================================================

/** @type {Record<string, LocEntry>} */
export const LOC_BY_ID = Object.create(null);

/**
 * Register an array of localized data entries by id.
 * @param {readonly LocEntry[] | undefined} arr
 * @returns {void}
 */
function registerLocList(arr) {
    if (!arr) return;
    for (let i = 0; i < arr.length; i++) {
        if (arr[i] && arr[i].id) LOC_BY_ID[arr[i].id] = arr[i];
    }
}

/**
 * Populate the localization lookup table from imported balatro_data.js tables.
 * @param {LocSources} [locData]
 * @returns {void}
 */
export function initLocalizationIndex(locData = {}) {
    registerLocList(locData.pokerHands);
    registerLocList(locData.decks);
    registerLocList(locData.blinds);
    registerLocList(locData.jokers);
    registerLocList(locData.tarots);
    registerLocList(locData.planets);
    registerLocList(locData.spectrals);
    registerLocList(locData.vouchers);
    registerLocList(locData.boosters);
    registerLocList(locData.tags);
    registerLocList(locData.stakes);
    registerLocList(locData.challenges);
    if (locData.enhancements && typeof locData.enhancements === "object") {
        const keys = Object.keys(locData.enhancements);
        for (let i = 0; i < keys.length; i++) {
            LOC_BY_ID[keys[i]] = locData.enhancements[keys[i]];
        }
    }
    if (locData.challengeRules && typeof locData.challengeRules === "object") {
        const keys = Object.keys(locData.challengeRules);
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            const entry = locData.challengeRules[k];
            /** @type {readonly string[]} */
            let lines = [];
            if (Array.isArray(entry)) {
                lines = entry;
            } else if (entry && typeof entry === "object") {
                const obj =
                    /** @type {{ en?: readonly string[]; desc_en?: readonly string[]; desc?: readonly string[] }} */ (
                        entry
                    );
                lines = obj.en || obj.desc_en || obj.desc || [];
            }
            LOC_BY_ID[k] = {
                id: k,
                desc: lines,
                desc_en: lines,
                en: lines,
            };
        }
    }
}

/** @type {Record<string, readonly string[]>} */
const DECK_UNLOCK_TABLE = DECK_UNLOCK_DESC_EN;

/**
 * Resolve English unlock instructions for a collection item or deck.
 * @param {string} id
 * @returns {readonly string[]}
 */
export function locUnlockText(id) {
    const it = LOC_BY_ID[id];
    if (it) {
        const lines = it.unlock_en && it.unlock_en.length > 0 ? it.unlock_en : it.unlock;
        if (lines && lines.length > 0) return lines;
    }
    if (DECK_UNLOCK_TABLE[id]) return DECK_UNLOCK_TABLE[id];
    return ["Locked"];
}

/**
 * Format a challenge rule description in English.
 * @param {ChallengeRuleSpec} rule
 * @param {boolean} isCustom
 * @returns {string}
 */
export function locChallengeRuleText(rule, isCustom) {
    return formatChallengeRuleText(rule, isCustom, LOC_BY_ID);
}

/**
 * Resolve the English display name for an item id.
 * @param {string} id
 * @param {string} [fallback]
 * @returns {string}
 */
export function locName(id, fallback) {
    const it = LOC_BY_ID[id];
    if (!it) return fallback || id || "";
    return it.name_en || it.name || fallback || id || "";
}

/**
 * Resolve English description lines for an item id, interpolating hand level for Planets.
 * @param {string} id
 * @param {BalatroRun | null | undefined} runObj
 * @param {readonly string[]} [fallbackLines]
 * @returns {readonly string[]}
 */
export function locDesc(id, runObj, fallbackLines) {
    const it = LOC_BY_ID[id];
    if (!it) return fallbackLines || [];
    const raw = it.desc_en && it.desc_en.length > 0 ? it.desc_en : it.desc || fallbackLines || [];
    if (it.hand_type && runObj && runObj.hands && runObj.hands[it.hand_type] && raw.length > 0) {
        const lvl = runObj.hands[it.hand_type].level || 1;
        const copy = raw.slice();
        copy[0] = copy[0].replace("(lvl.1)", "(lvl." + lvl + ")");
        return copy;
    }
    return raw;
}

/**
 * Format a Joker rarity tier as English text.
 * @param {number} rarity
 * @returns {string}
 */
export function locRarityName(rarity) {
    if (rarity === 1) return "Common";
    if (rarity === 2) return "Uncommon";
    if (rarity === 3) return "Rare";
    if (rarity === 4) return "Legendary";
    return "";
}

/**
 * Format an integer or score with comma thousands separators (or M suffix >= 1B).
 * @param {number} n
 * @returns {string}
 */
export function formatNumber(n) {
    const num = Math.floor(Math.abs(n || 0));
    if (num >= 1000000000) return (n < 0 ? "-" : "") + (num / 1000000).toFixed(0) + "M";
    const s = String(num);
    if (s.length <= 3) return (n < 0 ? "-" : "") + s;
    let out = "";
    let cnt = 0;
    for (let i = s.length - 1; i >= 0; i--) {
        if (cnt > 0 && cnt % 3 === 0) out = "," + out;
        out = s.charAt(i) + out;
        cnt++;
    }
    return (n < 0 ? "-" : "") + out;
}

/** @type {Record<string, string>} */
const EDITION_NAME_EN = {
    foil: "Foil",
    holo: "Holographic",
    polychrome: "Polychrome",
    negative: "Negative",
};

/** @type {Record<string, EnhancementDef>} */
const ENHANCEMENT_TABLE = ENHANCEMENTS;

/**
 * Build a readable English title for a playing card with modifiers.
 * @param {Card | null | undefined} card
 * @param {boolean} revealFaceDown
 * @returns {string}
 */
export function formatCardTitle(card, revealFaceDown) {
    if (!card) return "";
    if (card.faceDown && !revealFaceDown) {
        return "Face Down Card";
    }
    let title = card.enhancement === "m_stone" ? "Stone Card" : card.value + " of " + card.suit;
    if (card.enhancement && card.enhancement !== "m_stone" && ENHANCEMENT_TABLE[card.enhancement]) {
        title += " [" + locName(card.enhancement, ENHANCEMENT_TABLE[card.enhancement].name) + "]";
    }
    if (card.edition) {
        const edLbl = EDITION_NAME_EN[card.edition] || card.edition;
        title += " (" + edLbl + ")";
    }
    if (card.seal) {
        title += " [" + card.seal + " Seal]";
    }
    if (card.debuff) {
        title += " [DEBUFFED]";
    }
    return title;
}

/**
 * Summarize a playing card's enhancement, edition, and seal effects.
 * @param {Card | null | undefined} card
 * @param {boolean} revealFaceDown
 * @returns {string}
 */
export function formatCardEffects(card, revealFaceDown) {
    if (!card || (card.faceDown && !revealFaceDown)) return "";
    /** @type {string[]} */
    const parts = [];
    if (card.enhancement === "m_bonus") parts.push("+30 Chips");
    else if (card.enhancement === "m_mult") parts.push("+4 Mult");
    else if (card.enhancement === "m_wild") parts.push("Wild (any suit)");
    else if (card.enhancement === "m_glass") parts.push("Glass: X2 Mult (1/4 break)");
    else if (card.enhancement === "m_steel") parts.push("Steel: X1.5 Mult held");
    else if (card.enhancement === "m_stone") parts.push("Stone: +50 Chips (no rank/suit)");
    else if (card.enhancement === "m_gold") parts.push("Gold: +$3 held end of round");
    else if (card.enhancement === "m_lucky") parts.push("Lucky: 1/5 +20M, 1/15 +$20");

    if (card.edition === "foil") parts.push("Foil: +50 Chips");
    else if (card.edition === "holo") parts.push("Holo: +10 Mult");
    else if (card.edition === "polychrome") parts.push("Polychrome: X1.5 Mult");

    if (card.seal === "Gold") parts.push("Gold Seal: +$3 when played");
    else if (card.seal === "Red") parts.push("Red Seal: Retrigger");
    else if (card.seal === "Blue") parts.push("Blue Seal: Planet held");
    else if (card.seal === "Purple") parts.push("Purple Seal: Tarot on discard");
    return parts.join("  |  ");
}

/**
 * Summarize a Joker's edition and stake sticker modifiers.
 * @param {JokerInstance | null | undefined} joker
 * @returns {string}
 */
export function formatJokerModifiers(joker) {
    if (!joker || joker.flipped) return "";
    /** @type {string[]} */
    const parts = [];
    if (joker.edition === "foil") parts.push("Foil (+50C)");
    else if (joker.edition === "holo") parts.push("Holo (+10M)");
    else if (joker.edition === "polychrome") parts.push("Polychrome (X1.5)");
    else if (joker.edition === "negative") parts.push("Negative (+1Slot)");

    if (joker.eternal) parts.push("Eternal");
    else if (joker.perishTally !== null && joker.perishTally !== undefined) {
        parts.push(joker.perishTally === 0 ? "Perished (Debuffed)" : "Perishable " + joker.perishTally + "/5");
    }
    if (joker.rental) parts.push("Rental (-$3)");
    if (joker.pinned) parts.push("Pinned");
    return parts.join(" | ");
}

/**
 * Display a transient feedback banner across the screen.
 * @param {string} text
 * @param {AthenaColor | null} [color]
 * @param {number} [duration]
 * @returns {void}
 */
export function showBanner(text, color, duration = 110) {
    ui.bannerText = text || "";
    ui.bannerColor = color || COL_GOLD;
    ui.bannerTimer = duration;
}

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
const ALIGN_HCENTER = 1;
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
