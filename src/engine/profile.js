// Profile progression, collection unlocks, C+/C++ Stake Stickers, and PS2 Memory Card persistence.

import {
    JOKER_DEFS,
    TAROT_DEFS,
    PLANET_DEFS,
    SPECTRAL_DEFS,
    VOUCHER_DEFS,
    BLIND_DEFS,
    DECK_DEFS,
} from "./items_data.js";
import { CHALLENGE_DEFS } from "./challenges.js";
import { getPokerHandInfo } from "./handeval.js";

/** @typedef {import("./contracts.js").Card} Card */
/** @typedef {import("./contracts.js").BlindDef} BlindDef */
/** @typedef {import("./contracts.js").HandType} HandType */
/** @typedef {import("./contracts.js").ConsumableSet} ConsumableSet */
/** @typedef {import("./contracts.js").SaveSettings} SaveSettings */
/** @typedef {import("./contracts.js").ProfileStats} ProfileStats */
/** @typedef {import("./contracts.js").ProfileSlot} ProfileSlot */
/** @typedef {import("./contracts.js").SaveData} SaveData */
/** @typedef {import("./contracts.js").ProgressMetrics} ProgressMetrics */
/** @typedef {import("./contracts.js").BalatroRun} BalatroRun */

/**
 * @typedef {object} UnlockNotice
 * @property {string} id
 * @property {string} kind
 */

/**
 * @typedef {object} RunEventPayload
 * @property {string} [key]
 * @property {number} [amount]
 * @property {ConsumableSet | string} [set]
 * @property {string} [kind]
 * @property {readonly Card[]} [playedCards]
 * @property {{ score?: number }} [result]
 * @property {readonly Card[]} [discardedCards]
 * @property {BlindDef} [blindProto]
 * @property {number} [handsPlayedRound]
 * @property {HandType | null} [lastHandPlayed]
 * @property {number} [discardsUsedRound]
 * @property {number} [ante]
 * @property {string | null} [challengeId]
 * @property {number} [stakeLevel]
 * @property {string} [deckKey]
 */

export const SAVE_VERSION = 1;
/** @type {readonly string[]} */
export const SAVE_PATHS = [
    "mc0:/BALATRO/save.json",
    "mc0:BALATRO/save.json",
    "mc1:/BALATRO/save.json",
    "mc1:BALATRO/save.json",
];

/** @type {readonly string[]} */
export const LOCKED_DECK_KEYS = [
    "b_blue",
    "b_yellow",
    "b_green",
    "b_black",
    "b_magic",
    "b_nebula",
    "b_ghost",
    "b_abandoned",
    "b_checkered",
    "b_zodiac",
    "b_painted",
    "b_anaglyph",
    "b_plasma",
    "b_erratic",
];

/** @type {readonly string[]} */
export const LOCKED_VOUCHER_KEYS = [
    "v_overstock_plus",
    "v_liquidation",
    "v_glow_up",
    "v_reroll_glut",
    "v_omen_globe",
    "v_observatory",
    "v_nacho_tong",
    "v_recyclomancy",
    "v_tarot_tycoon",
    "v_planet_tycoon",
    "v_money_tree",
    "v_antimatter",
    "v_illusion",
    "v_petroglyph",
    "v_retcon",
    "v_palette",
];

/** @type {readonly string[]} */
export const LEGENDARY_JOKER_KEYS = ["j_caino", "j_triboulet", "j_yorick", "j_chicot", "j_perkeo"];

/** @type {readonly string[]} */
export const LOCKED_JOKER_KEYS = (
    "j_ticket,j_mr_bones,j_acrobat,j_sock_and_buskin,j_swashbuckler," +
    "j_troubadour,j_certificate,j_smeared,j_throwback,j_hanging_chad," +
    "j_rough_gem,j_bloodstone,j_arrowhead,j_onyx_agate,j_glass," +
    "j_ring_master,j_flower_pot,j_blueprint,j_wee,j_merry_andy," +
    "j_oops,j_idol,j_seeing_double,j_matador,j_hit_the_road," +
    "j_duo,j_trio,j_family,j_order,j_tribe," +
    "j_stuntman,j_invisible,j_brainstorm,j_satellite,j_shoot_the_moon," +
    "j_drivers_license,j_cartomancer,j_astronomer,j_burnt,j_bootstraps," +
    "j_caino,j_triboulet,j_yorick,j_chicot,j_perkeo"
).split(",");

/** @type {Record<string, boolean>} */
const LOCKED_DECK_SET = Object.create(null);
for (let i = 0; i < LOCKED_DECK_KEYS.length; i++) LOCKED_DECK_SET[LOCKED_DECK_KEYS[i]] = true;

/** @type {Record<string, boolean>} */
const LOCKED_VOUCHER_SET = Object.create(null);
for (let i = 0; i < LOCKED_VOUCHER_KEYS.length; i++) LOCKED_VOUCHER_SET[LOCKED_VOUCHER_KEYS[i]] = true;

/** @type {Record<string, boolean>} */
const LOCKED_JOKER_SET = Object.create(null);
for (let i = 0; i < LOCKED_JOKER_KEYS.length; i++) LOCKED_JOKER_SET[LOCKED_JOKER_KEYS[i]] = true;

/** @type {Record<string, boolean>} */
const LEGENDARY_JOKER_SET = Object.create(null);
for (let i = 0; i < LEGENDARY_JOKER_KEYS.length; i++) LEGENDARY_JOKER_SET[LEGENDARY_JOKER_KEYS[i]] = true;

/** @type {Record<string, readonly string[]>} */
export const DECK_UNLOCK_DESC_EN = {
    b_blue: ["Discover at least", "20 items from", "your collection"],
    b_yellow: ["Discover at least", "50 items from", "your collection"],
    b_green: ["Discover at least", "75 items from", "your collection"],
    b_black: ["Discover at least", "100 items from", "your collection"],
    b_magic: ["Win a run with", "Red Deck", "on any difficulty"],
    b_nebula: ["Win a run with", "Blue Deck", "on any difficulty"],
    b_ghost: ["Win a run with", "Yellow Deck", "on any difficulty"],
    b_abandoned: ["Win a run with", "Green Deck", "on any difficulty"],
    b_checkered: ["Win a run with", "Black Deck", "on any difficulty"],
    b_zodiac: ["Win a run with any deck", "on at least", "Red Stake difficulty"],
    b_painted: ["Win a run with any deck", "on at least", "Green Stake difficulty"],
    b_anaglyph: ["Win a run with any deck", "on at least", "Black Stake difficulty"],
    b_plasma: ["Win a run with any deck", "on at least", "Blue Stake difficulty"],
    b_erratic: ["Win a run with any deck", "on at least", "Orange Stake difficulty"],
};

/**
 * @returns {ProfileStats}
 */
function defaultStats() {
    return {
        losses: 0,
        wins: 0,
        handsPlayed: 0,
        faceCardsPlayed: 0,
        cardsPlayed: 0,
        cardsDiscarded: 0,
        jokersSold: 0,
        cardsSold: 0,
        shopDollarsSpent: 0,
        shopRerolls: 0,
        tarotsUsed: 0,
        planetsUsed: 0,
        tarotsBought: 0,
        planetsBought: 0,
        playingCardsBought: 0,
        blankRedeems: 0,
        maxAnte: 1,
        bestHandChips: 0,
        consecOneHandRounds: 0,
        interestStreak: 0,
    };
}

/**
 * @param {string} [name]
 * @returns {ProfileSlot}
 */
export function createEmptyProfile(name) {
    return {
        name: name || "P1",
        allUnlocked: false,
        unlocked: Object.create(null),
        discovered: Object.create(null),
        deckWins: Object.create(null),
        jokerWins: Object.create(null),
        challengesCompleted: Object.create(null),
        stats: defaultStats(),
    };
}

/**
 * @param {unknown} raw
 * @param {string} fallbackName
 * @returns {ProfileSlot}
 */
export function normalizeProfile(raw, fallbackName) {
    const rawObj = raw && typeof raw === "object" ? /** @type {Record<string, unknown>} */ (raw) : null;
    const p = createEmptyProfile(rawObj && rawObj.name ? String(rawObj.name) : fallbackName);
    if (!rawObj) return p;
    p.allUnlocked = !!rawObj.allUnlocked;
    /**
     * @param {unknown} src
     * @param {Record<string, number>} dst
     * @returns {void}
     */
    const copyNumMap = (src, dst) => {
        if (!src || typeof src !== "object") return;
        const srcObj = /** @type {Record<string, unknown>} */ (src);
        const keys = Object.keys(srcObj);
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            const val = srcObj[k];
            if (typeof val === "number" && val > 0) dst[k] = Math.min(8, Math.floor(val));
        }
    };
    /**
     * @param {unknown} src
     * @param {Record<string, boolean>} dst
     * @returns {void}
     */
    const copyBoolMap = (src, dst) => {
        if (!src || typeof src !== "object") return;
        const srcObj = /** @type {Record<string, unknown>} */ (src);
        const keys = Object.keys(srcObj);
        for (let i = 0; i < keys.length; i++) {
            if (srcObj[keys[i]]) dst[keys[i]] = true;
        }
    };
    copyBoolMap(rawObj.unlocked, p.unlocked);
    copyBoolMap(rawObj.discovered, p.discovered);
    copyNumMap(rawObj.deckWins, p.deckWins);
    copyNumMap(rawObj.jokerWins, p.jokerWins);
    copyBoolMap(rawObj.challengesCompleted, p.challengesCompleted);
    if (rawObj.stats && typeof rawObj.stats === "object") {
        const rawStats = /** @type {Record<string, unknown>} */ (rawObj.stats);
        const dstStats = /** @type {Record<string, number>} */ (/** @type {unknown} */ (p.stats));
        const sk = Object.keys(p.stats);
        for (let i = 0; i < sk.length; i++) {
            const k = sk[i];
            const val = rawStats[k];
            if (typeof val === "number" && isFinite(val)) {
                dstStats[k] = val;
            }
        }
    }
    return p;
}

/**
 * @returns {SaveData}
 */
export function createDefaultSaveData() {
    return {
        version: SAVE_VERSION,
        activeProfile: 0,
        settings: {
            gameSpeed: 1,
            musicOn: true,
            sfxOn: true,
            highContrast: false,
            showRunStickers: true,
        },
        profiles: [createEmptyProfile("P1"), createEmptyProfile("P2"), createEmptyProfile("P3")],
    };
}

/**
 * @param {unknown} raw
 * @returns {SaveData}
 */
export function normalizeSaveData(raw) {
    const d = createDefaultSaveData();
    if (!raw || typeof raw !== "object") return d;
    const rawObj = /** @type {Record<string, unknown>} */ (raw);
    if (typeof rawObj.activeProfile === "number") {
        d.activeProfile = Math.max(0, Math.min(2, Math.floor(rawObj.activeProfile)));
    }
    if (rawObj.settings && typeof rawObj.settings === "object") {
        const rs = /** @type {Record<string, unknown>} */ (rawObj.settings);
        if (typeof rs.gameSpeed === "number" && [1, 2, 4].indexOf(rs.gameSpeed) !== -1) {
            d.settings.gameSpeed = rs.gameSpeed;
        }
        if (typeof rs.musicOn === "boolean") d.settings.musicOn = rs.musicOn;
        if (typeof rs.sfxOn === "boolean") d.settings.sfxOn = rs.sfxOn;
        if (typeof rs.highContrast === "boolean") d.settings.highContrast = rs.highContrast;
        if (typeof rs.showRunStickers === "boolean") d.settings.showRunStickers = rs.showRunStickers;
    }
    if (Array.isArray(rawObj.profiles)) {
        for (let i = 0; i < 3; i++) {
            d.profiles[i] = normalizeProfile(rawObj.profiles[i], "P" + (i + 1));
        }
    }
    return d;
}

/**
 * @param {string} key
 * @returns {boolean}
 */
export function isKeyInitiallyLocked(key) {
    return !!(LOCKED_DECK_SET[key] || LOCKED_JOKER_SET[key] || LOCKED_VOUCHER_SET[key]);
}

/**
 * @param {ProfileSlot | null | undefined} profile
 * @param {string} key
 * @returns {boolean}
 */
export function isKeyUnlocked(profile, key) {
    if (!profile || profile.allUnlocked) return true;
    if (!isKeyInitiallyLocked(key)) return true;
    return !!(profile.unlocked && profile.unlocked[key]);
}

/**
 * @param {ProfileSlot | null | undefined} profile
 * @param {string} key
 * @returns {boolean}
 */
export function isKeyDiscovered(profile, key) {
    if (!profile) return true;
    if (profile.allUnlocked) return true;
    return !!(profile.discovered && profile.discovered[key]);
}

/**
 * @param {ProfileSlot | null | undefined} profile
 * @returns {Record<string, boolean> | null}
 */
export function getUnlockedKeysMap(profile) {
    if (!profile || profile.allUnlocked) return null;
    /** @type {Record<string, boolean>} */
    const map = Object.create(null);
    for (let i = 0; i < JOKER_DEFS.length; i++) {
        const id = JOKER_DEFS[i].id;
        if (isKeyUnlocked(profile, id)) map[id] = true;
    }
    for (let i = 0; i < VOUCHER_DEFS.length; i++) {
        const id = VOUCHER_DEFS[i].id;
        if (isKeyUnlocked(profile, id)) map[id] = true;
    }
    for (let i = 0; i < DECK_DEFS.length; i++) {
        const id = DECK_DEFS[i].id;
        if (isKeyUnlocked(profile, id)) map[id] = true;
    }
    return map;
}

/**
 * @param {ProfileSlot | null | undefined} profile
 * @param {string} deckId
 * @returns {number}
 */
export function getDeckMaxStake(profile, deckId) {
    if (!profile || !profile.deckWins) return 0;
    return Math.max(0, Math.min(8, profile.deckWins[deckId] || 0));
}

/**
 * @param {ProfileSlot | null | undefined} profile
 * @param {string} jokerId
 * @returns {number}
 */
export function getJokerMaxStake(profile, jokerId) {
    if (!profile || !profile.jokerWins) return 0;
    return Math.max(0, Math.min(8, profile.jokerWins[jokerId] || 0));
}

/**
 * @param {ProfileSlot | null | undefined} profile
 * @param {string} deckId
 * @param {number} stakeLevel
 * @returns {boolean}
 */
export function isStakeUnlockedForDeck(profile, deckId, stakeLevel) {
    if (stakeLevel <= 1) return isKeyUnlocked(profile, deckId);
    if (!profile || profile.allUnlocked) return true;
    if (!isKeyUnlocked(profile, deckId)) return false;
    return getDeckMaxStake(profile, deckId) >= stakeLevel - 1;
}

/**
 * @param {ProfileSlot | null | undefined} profile
 * @returns {number}
 */
export function countDistinctDeckWins(profile) {
    if (!profile || !profile.deckWins) return 0;
    let c = 0;
    for (let i = 0; i < DECK_DEFS.length; i++) {
        if ((profile.deckWins[DECK_DEFS[i].id] || 0) >= 1) c++;
    }
    return c;
}

/**
 * @param {ProfileSlot | null | undefined} profile
 * @returns {boolean}
 */
export function areChallengesUnlocked(profile) {
    if (!profile) return false;
    return !!profile.allUnlocked || countDistinctDeckWins(profile) >= 5;
}

/**
 * @param {ProfileSlot | null | undefined} profile
 * @param {string} challengeId
 * @returns {boolean}
 */
export function isChallengeCompleted(profile, challengeId) {
    return !!(profile && profile.challengesCompleted && profile.challengesCompleted[challengeId]);
}

/**
 * @param {ProfileSlot | null | undefined} profile
 * @returns {ProgressMetrics}
 */
export function computeProgressMetrics(profile) {
    const p = profile || createEmptyProfile("P1");
    let deckStickers = 0;
    let decksUnlocked = 0;
    let maxDeckStakeAny = 0;
    for (let i = 0; i < DECK_DEFS.length; i++) {
        const id = DECK_DEFS[i].id;
        const st = getDeckMaxStake(p, id);
        deckStickers += st;
        if (st > maxDeckStakeAny) maxDeckStakeAny = st;
        if (isKeyUnlocked(p, id)) decksUnlocked++;
    }

    let jokerStickers = 0;
    let jokersUnlocked = 0;
    for (let i = 0; i < JOKER_DEFS.length; i++) {
        const id = JOKER_DEFS[i].id;
        jokerStickers += getJokerMaxStake(p, id);
        if (isKeyUnlocked(p, id)) jokersUnlocked++;
    }

    let vouchersUnlocked = 0;
    for (let i = 0; i < VOUCHER_DEFS.length; i++) {
        if (isKeyUnlocked(p, VOUCHER_DEFS[i].id)) vouchersUnlocked++;
    }

    let challengesDone = 0;
    for (let i = 0; i < CHALLENGE_DEFS.length; i++) {
        if (isChallengeCompleted(p, CHALLENGE_DEFS[i].id)) challengesDone++;
    }

    const discoveredTotal = p.allUnlocked
        ? JOKER_DEFS.length +
          TAROT_DEFS.length +
          PLANET_DEFS.length +
          SPECTRAL_DEFS.length +
          VOUCHER_DEFS.length +
          BLIND_DEFS.length
        : Object.keys(p.discovered || {}).length;

    return {
        deckStickers,
        deckStickersMax: DECK_DEFS.length * 8,
        jokerStickers,
        jokerStickersMax: JOKER_DEFS.length * 8,
        challengesDone,
        challengesMax: CHALLENGE_DEFS.length,
        decksUnlocked,
        decksTotal: DECK_DEFS.length,
        jokersUnlocked,
        jokersTotal: JOKER_DEFS.length,
        vouchersUnlocked,
        vouchersTotal: VOUCHER_DEFS.length,
        discoveredTotal,
        distinctDeckWins: countDistinctDeckWins(p),
        maxDeckStakeAny,
        completionistPlus: deckStickers >= DECK_DEFS.length * 8,
        completionistPlusPlus: jokerStickers >= JOKER_DEFS.length * 8,
    };
}

/**
 * @param {ProfileSlot | null | undefined} profile
 * @returns {boolean}
 */
export function toggleProfileUnlockAll(profile) {
    if (!profile) return false;
    profile.allUnlocked = !profile.allUnlocked;
    return profile.allUnlocked;
}

/**
 * @param {SaveData | null | undefined} saveData
 * @param {number} idx
 * @returns {void}
 */
export function resetProfile(saveData, idx) {
    if (!saveData || !Array.isArray(saveData.profiles)) return;
    const i = Math.max(0, Math.min(2, idx));
    saveData.profiles[i] = createEmptyProfile("P" + (i + 1));
}

/**
 * @param {BalatroRun | null | undefined} run
 * @returns {Card[]}
 */
function allRunPlayingCards(run) {
    /** @type {Card[]} */
    const out = [];
    if (!run) return out;
    const arrs = [run.deck, run.hand, run.discardPile];
    for (let a = 0; a < arrs.length; a++) {
        const arr = arrs[a];
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) out.push(arr[i]);
    }
    return out;
}

/**
 * @param {ProfileSlot | null | undefined} profile
 * @param {string} key
 * @param {string} kind
 * @param {UnlockNotice[]} outList
 * @returns {void}
 */
function tryUnlock(profile, key, kind, outList) {
    if (!profile || profile.unlocked[key]) return;
    profile.unlocked[key] = true;
    outList.push({ id: key, kind });
}

/**
 * @param {ProfileSlot | null | undefined} profile
 * @param {BalatroRun | null | undefined} run
 * @param {UnlockNotice[]} outList
 * @returns {void}
 */
function evaluateDeckAndCollectionUnlocks(profile, run, outList) {
    if (!profile || profile.allUnlocked) return;
    const discCount = Object.keys(profile.discovered).length;
    if (discCount >= 20) tryUnlock(profile, "b_blue", "Deck", outList);
    if (discCount >= 50) tryUnlock(profile, "b_yellow", "Deck", outList);
    if (discCount >= 75) tryUnlock(profile, "b_green", "Deck", outList);
    if (discCount >= 100) tryUnlock(profile, "b_black", "Deck", outList);

    const w = profile.deckWins || {};
    if ((w["b_red"] || 0) >= 1) tryUnlock(profile, "b_magic", "Deck", outList);
    if ((w["b_blue"] || 0) >= 1) tryUnlock(profile, "b_nebula", "Deck", outList);
    if ((w["b_yellow"] || 0) >= 1) tryUnlock(profile, "b_ghost", "Deck", outList);
    if ((w["b_green"] || 0) >= 1) tryUnlock(profile, "b_abandoned", "Deck", outList);
    if ((w["b_black"] || 0) >= 1) tryUnlock(profile, "b_checkered", "Deck", outList);

    let maxStake = 0;
    for (let i = 0; i < DECK_DEFS.length; i++) {
        const s = w[DECK_DEFS[i].id] || 0;
        if (s > maxStake) maxStake = s;
    }
    if (maxStake >= 2) tryUnlock(profile, "b_zodiac", "Deck", outList);
    if (maxStake >= 3) tryUnlock(profile, "b_painted", "Deck", outList);
    if (maxStake >= 4) tryUnlock(profile, "b_anaglyph", "Deck", outList);
    if (maxStake >= 5) tryUnlock(profile, "b_plasma", "Deck", outList);
    if (maxStake >= 7) tryUnlock(profile, "b_erratic", "Deck", outList);

    // Tarot / Planet / Blind discovery unlocks
    let allTarots = true;
    for (let i = 0; i < TAROT_DEFS.length; i++) {
        if (!profile.discovered[TAROT_DEFS[i].id]) {
            allTarots = false;
            break;
        }
    }
    if (allTarots) tryUnlock(profile, "j_cartomancer", "Joker", outList);

    let allPlanets = true;
    for (let i = 0; i < PLANET_DEFS.length; i++) {
        if (!profile.discovered[PLANET_DEFS[i].id]) {
            allPlanets = false;
            break;
        }
    }
    if (allPlanets) tryUnlock(profile, "j_astronomer", "Joker", outList);

    let blindDisc = 0;
    for (let i = 0; i < BLIND_DEFS.length; i++) {
        if (profile.discovered[BLIND_DEFS[i].id]) blindDisc++;
    }
    if (blindDisc >= 25) tryUnlock(profile, "v_retcon", "Voucher", outList);

    if (run) {
        if (run.ante >= 4) tryUnlock(profile, "j_ring_master", "Joker", outList);
        if (run.ante >= 8) tryUnlock(profile, "j_flower_pot", "Joker", outList);
        if (run.ante >= 12 || profile.stats.maxAnte >= 12) tryUnlock(profile, "v_petroglyph", "Voucher", outList);
        if (run.dollars >= 400) tryUnlock(profile, "j_satellite", "Joker", outList);
        if (run.effectiveHandSize && run.effectiveHandSize() <= 5) tryUnlock(profile, "v_palette", "Voucher", outList);
    }
}

/**
 * @param {ProfileSlot | null | undefined} profile
 * @param {string} type
 * @param {RunEventPayload | null | undefined} payload
 * @param {BalatroRun | null | undefined} run
 * @returns {UnlockNotice[]}
 */
export function recordRunEvent(profile, type, payload, run) {
    /** @type {UnlockNotice[]} */
    const unlockedNow = [];
    if (!profile) return unlockedNow;
    /** @type {RunEventPayload} */
    const p = payload || {};
    const s = profile.stats;
    const isSeeded = !!(run && run.seeded);
    const isChallenge = !!(run && run.challengeId);
    const trackProgression = !isSeeded && !profile.allUnlocked;

    if (type === "discover" && p.key) {
        if (trackProgression && !isChallenge) {
            profile.discovered[p.key] = true;
            if (LEGENDARY_JOKER_SET[p.key]) {
                tryUnlock(profile, p.key, "Joker", unlockedNow);
            }
        }
        evaluateDeckAndCollectionUnlocks(profile, run, unlockedNow);
        return unlockedNow;
    }

    if (type === "continue_game") {
        if (trackProgression && !isChallenge) tryUnlock(profile, "j_throwback", "Joker", unlockedNow);
        return unlockedNow;
    }

    if (type === "dollars_spent") {
        const amt = Math.max(0, p.amount || 0);
        if (trackProgression) {
            s.shopDollarsSpent += amt;
            if (s.shopDollarsSpent >= 2500) tryUnlock(profile, "v_overstock_plus", "Voucher", unlockedNow);
        }
    } else if (type === "reroll") {
        if (trackProgression) {
            s.shopRerolls += 1;
            if (s.shopRerolls >= 100) tryUnlock(profile, "v_reroll_glut", "Voucher", unlockedNow);
        }
    } else if (type === "tarot_bought") {
        if (trackProgression) {
            s.tarotsBought += 1;
            if (s.tarotsBought >= 50) tryUnlock(profile, "v_tarot_tycoon", "Voucher", unlockedNow);
        }
    } else if (type === "planet_bought") {
        if (trackProgression) {
            s.planetsBought += 1;
            if (s.planetsBought >= 50) tryUnlock(profile, "v_planet_tycoon", "Voucher", unlockedNow);
        }
    } else if (type === "playing_card_bought") {
        if (trackProgression) {
            s.playingCardsBought += 1;
            if (s.playingCardsBought >= 20) tryUnlock(profile, "v_illusion", "Voucher", unlockedNow);
        }
    } else if (type === "consumable_used") {
        if (trackProgression) {
            if (p.set === "Tarot") {
                s.tarotsUsed += 1;
                if (s.tarotsUsed >= 25) tryUnlock(profile, "v_omen_globe", "Voucher", unlockedNow);
            } else if (p.set === "Planet") {
                s.planetsUsed += 1;
                if (s.planetsUsed >= 25) tryUnlock(profile, "v_observatory", "Voucher", unlockedNow);
            }
        }
    } else if (type === "redeem_voucher") {
        if (trackProgression) {
            if (p.key === "v_blank") {
                s.blankRedeems += 1;
                if (s.blankRedeems >= 10) tryUnlock(profile, "v_antimatter", "Voucher", unlockedNow);
            }
            if (run && run.usedVouchers && Object.keys(run.usedVouchers).length >= 10) {
                tryUnlock(profile, "v_liquidation", "Voucher", unlockedNow);
            }
        }
    } else if (type === "sell_card") {
        if (trackProgression) {
            s.cardsSold += 1;
            if (s.cardsSold >= 50) tryUnlock(profile, "j_burnt", "Joker", unlockedNow);
            if (p.kind === "Joker") {
                s.jokersSold += 1;
                if (s.jokersSold >= 20) tryUnlock(profile, "j_swashbuckler", "Joker", unlockedNow);
            }
        }
    } else if (type === "play_hand") {
        const cards = p.playedCards || [];
        const score = (p.result && p.result.score) || 0;
        if (score > s.bestHandChips) s.bestHandChips = score;
        if (trackProgression) {
            s.handsPlayed += 1;
            s.cardsPlayed += cards.length;
            let goldCount = 0;
            let club7Count = 0;
            const pareidolia = !!(run && run.jokers && run.jokers.some((j) => j.id === "j_pareidolia" && !j.debuffed));
            for (let i = 0; i < cards.length; i++) {
                const c = cards[i];
                if (c.isFace || pareidolia) s.faceCardsPlayed += 1;
                if (c.enhancement === "m_gold") goldCount++;
                if (c.rank === 7 && c.suit === "Clubs" && c.enhancement !== "m_stone") club7Count++;
                if (c.enhancement === "m_gold" && c.seal === "Gold")
                    tryUnlock(profile, "j_certificate", "Joker", unlockedNow);
            }
            if (s.handsPlayed >= 200) tryUnlock(profile, "j_acrobat", "Joker", unlockedNow);
            if (s.faceCardsPlayed >= 300) tryUnlock(profile, "j_sock_and_buskin", "Joker", unlockedNow);
            if (s.cardsPlayed >= 2500) tryUnlock(profile, "v_nacho_tong", "Voucher", unlockedNow);
            if (cards.length === 5 && goldCount === 5) tryUnlock(profile, "j_ticket", "Joker", unlockedNow);
            if (club7Count >= 4) tryUnlock(profile, "j_seeing_double", "Joker", unlockedNow);
            if (score >= 10000) tryUnlock(profile, "j_oops", "Joker", unlockedNow);
            if (score >= 1000000) tryUnlock(profile, "j_idol", "Joker", unlockedNow);
            if (score >= 100000000) tryUnlock(profile, "j_stuntman", "Joker", unlockedNow);
            if (run) {
                const allCards = allRunPlayingCards(run);
                let totalHearts = 0;
                for (let i = 0; i < allCards.length; i++) {
                    if (allCards[i].suit === "Hearts" && allCards[i].enhancement !== "m_stone") totalHearts++;
                }
                if (totalHearts > 0 && run.heartsPlayedThisRound >= totalHearts) {
                    tryUnlock(profile, "j_shoot_the_moon", "Joker", unlockedNow);
                }
            }
        }
    } else if (type === "discard") {
        const cards = p.discardedCards || [];
        if (trackProgression) {
            s.cardsDiscarded += cards.length;
            if (s.cardsDiscarded >= 2500) tryUnlock(profile, "v_recyclomancy", "Voucher", unlockedNow);
            if (cards.length === 5 && cards.every((c) => c.rank === 11 && c.enhancement !== "m_stone")) {
                tryUnlock(profile, "j_hit_the_road", "Joker", unlockedNow);
            }
            if (cards.length === 5) {
                const mods = run && run.liveEvalMods ? run.liveEvalMods() : {};
                const info = getPokerHandInfo(cards, mods);
                if (info.handType === "Straight Flush") {
                    const ranks = cards.map((c) => c.rank).sort((a, b) => a - b);
                    if (ranks[0] === 10 && ranks[4] === 14) {
                        tryUnlock(profile, "j_brainstorm", "Joker", unlockedNow);
                    }
                }
            }
        }
    } else if (type === "modify_deck" && run) {
        if (trackProgression) {
            const allCards = allRunPlayingCards(run);
            let wild = 0,
                glass = 0,
                enh = 0,
                sp = 0,
                he = 0,
                cl = 0,
                di = 0;
            for (let i = 0; i < allCards.length; i++) {
                const c = allCards[i];
                if (c.enhancement) enh++;
                if (c.enhancement === "m_wild") wild++;
                if (c.enhancement === "m_glass") glass++;
                if (c.enhancement === "m_gold" && c.seal === "Gold") {
                    tryUnlock(profile, "j_certificate", "Joker", unlockedNow);
                }
                if (c.enhancement !== "m_stone") {
                    if (c.suit === "Spades") sp++;
                    else if (c.suit === "Hearts") he++;
                    else if (c.suit === "Clubs") cl++;
                    else if (c.suit === "Diamonds") di++;
                }
            }
            if (wild >= 3) tryUnlock(profile, "j_smeared", "Joker", unlockedNow);
            if (glass >= 5) tryUnlock(profile, "j_glass", "Joker", unlockedNow);
            if (enh >= 16) tryUnlock(profile, "j_drivers_license", "Joker", unlockedNow);
            if (sp >= 30) tryUnlock(profile, "j_arrowhead", "Joker", unlockedNow);
            if (he >= 30) tryUnlock(profile, "j_bloodstone", "Joker", unlockedNow);
            if (cl >= 30) tryUnlock(profile, "j_onyx_agate", "Joker", unlockedNow);
            if (di >= 30) tryUnlock(profile, "j_rough_gem", "Joker", unlockedNow);
        }
    } else if (type === "modify_jokers" && run) {
        if (trackProgression) {
            let poly = 0,
                ed = 0;
            for (let i = 0; i < run.jokers.length; i++) {
                if (run.jokers[i].edition) ed++;
                if (run.jokers[i].edition === "polychrome") poly++;
            }
            if (poly >= 2) tryUnlock(profile, "j_bootstraps", "Joker", unlockedNow);
            if (ed >= 5) tryUnlock(profile, "v_glow_up", "Voucher", unlockedNow);
        }
    } else if (type === "round_win") {
        if (run && !isChallenge && trackProgression && p.blindProto) {
            profile.discovered[p.blindProto.id] = true;
        }
        if (trackProgression) {
            if ((p.handsPlayedRound || 0) === 1) {
                s.consecOneHandRounds += 1;
                if (s.consecOneHandRounds >= 5) tryUnlock(profile, "j_troubadour", "Joker", unlockedNow);
            } else {
                s.consecOneHandRounds = 0;
            }
            if (p.blindProto && p.blindProto.isBoss) {
                if (p.lastHandPlayed === "High Card") tryUnlock(profile, "j_hanging_chad", "Joker", unlockedNow);
                if (p.handsPlayedRound === 1 && p.discardsUsedRound === 0)
                    tryUnlock(profile, "j_matador", "Joker", unlockedNow);
            }
            if (run && run.evalBreakdown && run.interestCap > 0 && !run.noInterest) {
                const maxPossibleInt = run.interestAmount * Math.floor(run.interestCap / 5);
                if (maxPossibleInt > 0 && run.evalBreakdown.interestDollars >= maxPossibleInt) {
                    s.interestStreak += 1;
                    if (s.interestStreak >= 10) tryUnlock(profile, "v_money_tree", "Voucher", unlockedNow);
                } else {
                    s.interestStreak = 0;
                }
            }
        }
    } else if (type === "ante_up") {
        const ante = p.ante || (run ? run.ante : 1);
        if (ante > s.maxAnte) s.maxAnte = ante;
    } else if (type === "game_over") {
        if (trackProgression) {
            s.losses += 1;
            if (s.losses >= 5) tryUnlock(profile, "j_mr_bones", "Joker", unlockedNow);
        }
    } else if (type === "win") {
        if (!isSeeded && !profile.allUnlocked) {
            s.wins += 1;
            if (isChallenge && p.challengeId) {
                profile.challengesCompleted[p.challengeId] = true;
            } else if (!isChallenge && run) {
                const st = Math.max(1, Math.min(8, p.stakeLevel || run.stakeLevel || 1));
                const dk = p.deckKey || run.deckKey;
                profile.deckWins[dk] = Math.max(profile.deckWins[dk] || 0, st);
                for (let i = 0; i < run.jokers.length; i++) {
                    const jid = run.jokers[i].id;
                    profile.jokerWins[jid] = Math.max(profile.jokerWins[jid] || 0, st);
                }
                tryUnlock(profile, "j_blueprint", "Joker", unlockedNow);
                if (run.round <= 18) tryUnlock(profile, "j_wee", "Joker", unlockedNow);
                if (run.round <= 12) tryUnlock(profile, "j_merry_andy", "Joker", unlockedNow);
                if (!run.everHadFiveOrMoreJokers) tryUnlock(profile, "j_invisible", "Joker", unlockedNow);
                if (run.hands["Pair"] && run.hands["Pair"].played === 0)
                    tryUnlock(profile, "j_duo", "Joker", unlockedNow);
                if (run.hands["Three of a Kind"] && run.hands["Three of a Kind"].played === 0)
                    tryUnlock(profile, "j_trio", "Joker", unlockedNow);
                if (run.hands["Four of a Kind"] && run.hands["Four of a Kind"].played === 0)
                    tryUnlock(profile, "j_family", "Joker", unlockedNow);
                if (run.hands["Straight"] && run.hands["Straight"].played === 0)
                    tryUnlock(profile, "j_order", "Joker", unlockedNow);
                if (run.hands["Flush"] && run.hands["Flush"].played === 0)
                    tryUnlock(profile, "j_tribe", "Joker", unlockedNow);
            }
        }
    }

    evaluateDeckAndCollectionUnlocks(profile, run, unlockedNow);
    return unlockedNow;
}

// =========================================================================
// PS2 Memory Card / AthenaEnv Persistence
// =========================================================================

/** @typedef {{ loadFile?: (p: string) => string | null, open?: (p: string, m: string, err?: { errno?: number }) => { readAsString?: () => string | null, puts: (s: string) => void, flush?: () => void, close?: () => void } | null }} StdDynamic */

/** @type {string} */
let lastSaveStatus = "RAM";

/**
 * @returns {string}
 */
export function getLastSaveStatus() {
    return lastSaveStatus;
}

let mcDriversAttempted = false;

/**
 * @returns {void}
 */
function ensureMemoryCardDrivers() {
    if (mcDriversAttempted) return;
    mcDriversAttempted = true;
    if (typeof IOP !== "undefined" && IOP) {
        const iopDyn = /** @type {{ loadModule?: (name: string) => unknown }} */ (/** @type {unknown} */ (IOP));
        if (typeof iopDyn.loadModule === "function") {
            const mods = ["sio2man", "mcman", "mcserv"];
            for (let i = 0; i < mods.length; i++) {
                try {
                    iopDyn.loadModule(mods[i]);
                } catch (_e) {
                    // Module may already be loaded by athena.ini
                }
            }
        }
    }
    if (typeof System !== "undefined" && System && typeof System.getMCInfo === "function") {
        try {
            System.getMCInfo(0);
        } catch (_e) {}
    }
}

/**
 * @param {string} path
 * @returns {string | null}
 */
function tryReadFileStd(path) {
    if (typeof std === "undefined" || !std) return null;
    const stdDyn = /** @type {StdDynamic} */ (/** @type {unknown} */ (std));
    try {
        if (typeof stdDyn.loadFile === "function") {
            const text = stdDyn.loadFile(path);
            if (text && text.length > 0) return text;
        }
        if (typeof stdDyn.open === "function") {
            const f = stdDyn.open(path, "r");
            if (f) {
                const text = f.readAsString ? f.readAsString() : null;
                if (f.close) f.close();
                if (text && text.length > 0) return text;
            }
        }
    } catch (_e) {
        return null;
    }
    return null;
}

/**
 * @param {string} path
 * @returns {number | null}
 */
function ensureDirForFile(path) {
    if (typeof os === "undefined" || !os || typeof os.mkdir !== "function") return null;
    const slash = path.lastIndexOf("/");
    /** @type {number | null} */
    let mkRes = null;
    if (slash > 0) {
        try {
            mkRes = os.mkdir(path.slice(0, slash));
        } catch (_e) {}
    }
    return mkRes;
}

/**
 * @param {string} path
 * @param {string} content
 * @param {string[]} [diagErrOut]
 * @returns {boolean}
 */
function tryWriteFileStd(path, content, diagErrOut) {
    if (typeof std === "undefined" || !std) return false;
    const stdDyn = /** @type {StdDynamic} */ (/** @type {unknown} */ (std));
    if (typeof stdDyn.open !== "function") return false;
    try {
        const mkRes = ensureDirForFile(path);
        /** @type {{ errno?: number }} */
        const errObj = {};
        const f = stdDyn.open(path, "w", errObj);
        if (!f) {
            if (diagErrOut) diagErrOut.push(path + ":mkdir=" + mkRes + ",errno=" + errObj.errno);
            return false;
        }
        f.puts(content);
        if (typeof f.flush === "function") f.flush();
        if (f.close) f.close();
        return true;
    } catch (e) {
        if (diagErrOut) diagErrOut.push(path + ":ex=" + e);
        return false;
    }
}

/**
 * @returns {SaveData}
 */
export function loadSaveData() {
    ensureMemoryCardDrivers();
    for (let i = 0; i < SAVE_PATHS.length; i++) {
        const path = SAVE_PATHS[i];
        const raw = tryReadFileStd(path);
        if (raw) {
            try {
                const parsed = /** @type {unknown} */ (JSON.parse(raw));
                lastSaveStatus = i < 2 ? "MC0" : "MC1";
                return normalizeSaveData(parsed);
            } catch (_e) {
                // Corrupt file; continue probing
            }
        }
    }
    // No existing save found; write default save directly to probe mc0:/mc1: cleanly
    const defSave = createDefaultSaveData();
    /** @type {string[]} */
    const diag = [];
    if (typeof std !== "undefined" && std && typeof std.open === "function") {
        let defJson = "";
        try {
            defJson = JSON.stringify(defSave);
        } catch (_e) {}
        if (defJson) {
            for (let i = 0; i < SAVE_PATHS.length; i++) {
                if (tryWriteFileStd(SAVE_PATHS[i], defJson, diag)) {
                    lastSaveStatus = i < 2 ? "MC0" : "MC1";
                    return defSave;
                }
            }
        }
    }
    lastSaveStatus = "RAM";
    return defSave;
}

/**
 * @param {SaveData | null | undefined} saveData
 * @returns {boolean}
 */
export function persistSaveData(saveData) {
    if (!saveData) return false;
    ensureMemoryCardDrivers();
    let json = "";
    try {
        json = JSON.stringify(saveData);
    } catch (_e) {
        return false;
    }
    for (let i = 0; i < SAVE_PATHS.length; i++) {
        if (tryWriteFileStd(SAVE_PATHS[i], json)) {
            lastSaveStatus = i < 2 ? "MC0" : "MC1";
            return true;
        }
    }
    lastSaveStatus = "RAM";
    return false;
}
