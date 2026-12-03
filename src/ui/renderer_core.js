// AthenaEnv PS2 low-level graphics, audio, localization, and sprite rendering layer.
// Zero per-frame Color.new allocations so PS2 / PCSX2 runs cleanly at 60 FPS.

import { ENHANCEMENTS } from "../engine/items_data.js";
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
export const ENHANCEMENT_TABLE = ENHANCEMENTS;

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
