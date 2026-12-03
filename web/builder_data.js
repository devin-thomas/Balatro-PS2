import {
    parseUnlockMap,
    parseChallengeLoc,
    resolveUnlockVars,
    parseLuaLocContent,
    parseLuaNum,
    resolveVars,
    applyVars,
} from "./builder_loc.js";

/** @typedef {import("./builder_loc.js").LuaExtraConfig} LuaExtraConfig */
/** @typedef {import("./builder_loc.js").LuaItemConfig} LuaItemConfig */
/** @typedef {import("./builder_loc.js").LocEntry} LocEntry */

/**
 * @typedef {object} GameItemBase
 * @property {string} id
 * @property {number} [order]
 * @property {number} [level]
 * @property {string} name
 * @property {string[]} [desc]
 * @property {string[]} [unlock]
 * @property {string} [loc_key]
 * @property {string} [hand_type]
 * @property {number} [rarity]
 * @property {number} [cost]
 * @property {number} [sheet]
 * @property {number} [gx]
 * @property {number} [gy]
 * @property {number} [back_gx]
 * @property {number} [back_gy]
 * @property {boolean} [hidden]
 * @property {number} [dollars]
 * @property {number} [mult]
 * @property {boolean} [is_boss]
 * @property {boolean} [showdown]
 * @property {string | null} [suit_debuff]
 * @property {boolean} [face_debuff]
 * @property {LuaItemConfig} [config]
 */

/**
 * @typedef {object} PokerHandItem
 * @property {string} id
 * @property {string} name
 * @property {number} chips
 * @property {number} mult
 * @property {number} l_chips
 * @property {number} l_mult
 */

/**
 * Extracts the embedded LOVE/ZIP payload from a `Balatro.exe` or `.love`/`.zip` buffer.
 * @param {ArrayBuffer} arrayBuffer
 * @returns {ArrayBuffer}
 */
export function extractZipPayload(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const view = new DataView(arrayBuffer);
    if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
        return arrayBuffer;
    }
    const minSearch = Math.max(0, bytes.length - 65558);
    let eocdPos = -1;
    for (let i = bytes.length - 22; i >= minSearch; i--) {
        if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
            eocdPos = i;
            break;
        }
    }
    if (eocdPos === -1) {
        throw new Error("Invalid file: LOVE/ZIP signature not found in Balatro.exe.");
    }
    const cdSize = view.getUint32(eocdPos + 12, true);
    const cdOffset = view.getUint32(eocdPos + 16, true);
    const actualCdStart = eocdPos - cdSize;
    const zipStart = actualCdStart - cdOffset;
    if (zipStart > 0 && zipStart < bytes.length && bytes[zipStart] === 0x50 && bytes[zipStart + 1] === 0x4b) {
        return arrayBuffer.slice(zipStart);
    }
    for (let i = 0; i < bytes.length - 4; i++) {
        if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x03 && bytes[i + 3] === 0x04) {
            return arrayBuffer.slice(i);
        }
    }
    throw new Error("Could not locate the embedded game archive inside the executable.");
}

/**
 * Generates the English-only `balatro_data.js` module string from `en-us.lua` and `game.lua`.
 * @param {string} enText
 * @param {string} gameLua
 * @returns {string}
 */
export function generateBalatroDataJs(enText, gameLua) {
    /** @type {GameItemBase[]} */
    const jokersList = [];
    /** @type {GameItemBase[]} */
    const tarotsList = [];
    /** @type {GameItemBase[]} */
    const planetsList = [];
    /** @type {GameItemBase[]} */
    const spectralsList = [];
    /** @type {GameItemBase[]} */
    const vouchersList = [];
    /** @type {GameItemBase[]} */
    const decksList = [];
    /** @type {GameItemBase[]} */
    const boostersList = [];

    const centersMatch = /self\.P_CENTERS\s*=\s*\{([\s\S]*?)self\.P_CENTER_POOLS/.exec(gameLua);
    const centersBlock = centersMatch ? centersMatch[1] : "";

    for (const rawLine of centersBlock.split(/\r?\n/)) {
        const lineS = rawLine.trim();
        const m = /^([a-z0-9_]+)\s*=\s*\{(.*)\},?$/.exec(lineS);
        if (!m) continue;
        const key = m[1];
        const props = m[2];

        const setM = /set\s*=\s*['"]([^'"]+)['"]/.exec(props);
        if (!setM) continue;
        const cSet = setM[1];

        const nameM = /name\s*=\s*['"]([^'"]+)['"]/.exec(props);
        const enName = nameM ? nameM[1] : key;

        const orderM = /order\s*=\s*(\d+)/.exec(props);
        const order = orderM ? parseInt(orderM[1], 10) : 999;

        const costM = /cost\s*=\s*(\d+)/.exec(props);
        const cost = costM ? parseInt(costM[1], 10) : 4;

        const rarityM = /rarity\s*=\s*(\d+)/.exec(props);
        const rarity = rarityM ? parseInt(rarityM[1], 10) : 1;

        const posM = /pos\s*=\s*\{\s*x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)\s*\}/.exec(props);
        const posX = posM ? parseInt(posM[1], 10) : 0;
        const posY = posM ? parseInt(posM[2], 10) : 0;

        /** @type {LuaItemConfig} */
        const cfg = {};
        const cfgM = /config\s*=\s*\{(.*)\}/.exec(props);
        if (cfgM) {
            let cbody = cfgM[1];
            const extraM = /extra\s*=\s*\{([^}]*)\}/.exec(cbody);
            if (extraM) {
                /** @type {LuaExtraConfig} */
                const extraDict = {};
                const kvPat = /([a-zA-Z0-9_]+)\s*=\s*([^\s,}]+)/g;
                let kv;
                while ((kv = kvPat.exec(extraM[1])) !== null) {
                    extraDict[kv[1]] = parseLuaNum(kv[2]);
                }
                cfg.extra = extraDict;
                cbody = cbody.slice(0, extraM.index) + cbody.slice(extraM.index + extraM[0].length);
            }
            const kvPat2 = /([a-zA-Z0-9_]+)\s*=\s*(['"][^'"]+['"]|[^\s,}]+)/g;
            let kv2;
            while ((kv2 = kvPat2.exec(cbody)) !== null) {
                if (!(kv2[1] in cfg)) {
                    cfg[kv2[1]] = parseLuaNum(kv2[2]);
                }
            }
        }

        if (cSet === "Joker") {
            const packedIdx = (posY > 9 ? posY - 1 : posY) * 10 + posX;
            jokersList.push({
                id: key,
                order,
                name: enName,
                desc: [enName],
                rarity,
                cost,
                sheet: 0,
                gx: packedIdx % 15,
                gy: Math.floor(packedIdx / 15),
                config: cfg,
            });
        } else if (cSet === "Tarot") {
            tarotsList.push({
                id: key,
                order,
                name: enName,
                desc: [enName],
                cost,
                gx: posX,
                gy: posY,
                config: cfg,
            });
        } else if (cSet === "Planet") {
            const ht = typeof cfg.hand_type === "string" ? cfg.hand_type : "Pair";
            planetsList.push({
                id: key,
                order,
                name: enName,
                hand_type: ht,
                desc: [`(lvl.1) Level up ${ht}`, "+1 Mult and +10 Chips"],
                cost,
                gx: posX,
                gy: posY,
            });
        } else if (cSet === "Spectral") {
            spectralsList.push({
                id: key,
                order,
                name: enName,
                desc: [enName],
                cost,
                gx: posX,
                gy: posY,
                hidden: key === "c_soul" || key === "c_black_hole",
                config: cfg,
            });
        } else if (cSet === "Voucher") {
            vouchersList.push({
                id: key,
                order,
                name: enName,
                desc: [enName],
                cost,
                gx: posX,
                gy: posY,
                config: cfg,
            });
        } else if (cSet === "Back") {
            if (key === "b_challenge") continue;
            decksList.push({
                id: key,
                order,
                name: enName,
                desc: [enName],
                gx: posX,
                gy: posY,
                back_gx: posX,
                back_gy: posY,
                config: cfg,
            });
        } else if (cSet === "Booster") {
            if (key === "p_undiscovered") continue;
            boostersList.push({
                id: key,
                loc_key: key.replace(/_\d+$/, ""),
                order,
                name: enName,
                cost,
                gx: posX,
                gy: posY,
                config: cfg,
            });
        }
    }

    const byOrder = (/** @type {GameItemBase} */ a, /** @type {GameItemBase} */ b) =>
        (a.order ?? 999) - (b.order ?? 999);
    jokersList.sort(byOrder);
    tarotsList.sort(byOrder);
    planetsList.sort(byOrder);
    spectralsList.sort(byOrder);
    vouchersList.sort(byOrder);
    decksList.sort(byOrder);
    boostersList.sort(byOrder);

    /** @type {GameItemBase[]} */
    const tagsList = [];
    const tagsM = /self\.P_TAGS\s*=\s*\{([\s\S]*?)self\.P_SEALS/.exec(gameLua);
    if (tagsM) {
        for (const rawLine of tagsM[1].split(/\r?\n/)) {
            const m = /^\s*(tag_[a-z0-9_]+)\s*=\s*\{(.*)\},?$/.exec(rawLine.trim());
            if (!m || m[1] === "tag_undiscovered") continue;
            const tkey = m[1];
            const tprops = m[2];
            const nm = /name\s*=\s*['"]([^'"]+)['"]/.exec(tprops);
            const om = /order\s*=\s*(\d+)/.exec(tprops);
            const pm = /pos\s*=\s*\{\s*x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)\s*\}/.exec(tprops);
            tagsList.push({
                id: tkey,
                order: om ? parseInt(om[1], 10) : 99,
                name: nm ? nm[1] : tkey,
                gx: pm ? parseInt(pm[1], 10) : 0,
                gy: pm ? parseInt(pm[2], 10) : 0,
                config: {},
            });
        }
        tagsList.sort(byOrder);
    }

    /** @type {GameItemBase[]} */
    const stakesList = [];
    const stakesM = /self\.P_STAKES\s*=\s*\{([\s\S]*?)self\.P_BLINDS/.exec(gameLua);
    if (stakesM) {
        for (const rawLine of stakesM[1].split(/\r?\n/)) {
            const m = /^\s*(stake_[a-z0-9_]+)\s*=\s*\{(.*)\},?$/.exec(rawLine.trim());
            if (!m) continue;
            const skey = m[1];
            const sprops = m[2];
            const nm = /name\s*=\s*['"]([^'"]+)['"]/.exec(sprops);
            const om = /stake_level\s*=\s*(\d+)/.exec(sprops);
            const pm = /pos\s*=\s*\{\s*x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)\s*\}/.exec(sprops);
            stakesList.push({
                id: skey,
                level: om ? parseInt(om[1], 10) : 1,
                name: nm ? nm[1] : skey,
                gx: pm ? parseInt(pm[1], 10) : 0,
                gy: pm ? parseInt(pm[2], 10) : 0,
                config: {},
            });
        }
        stakesList.sort((a, b) => (a.level ?? 1) - (b.level ?? 1));
    }

    const blindsMatch = /self\.P_BLINDS\s*=\s*\{([\s\S]*?)self\.b_undiscovered/.exec(gameLua);
    const blindsBlock = blindsMatch ? blindsMatch[1] : "";
    /** @type {GameItemBase[]} */
    const blindsList = [];
    for (const rawLine of blindsBlock.split(/\r?\n/)) {
        const lineS = rawLine.trim();
        const m = /^([a-z0-9_]+)\s*=\s*\{(.*)\},?$/.exec(lineS);
        if (!m) continue;
        const key = m[1];
        const props = m[2];
        const nameM = /name\s*=\s*['"]([^'"]+)['"]/.exec(props);
        const enName = nameM ? nameM[1] : key;
        const dollarsM = /dollars\s*=\s*(\d+)/.exec(props);
        const dollars = dollarsM ? parseInt(dollarsM[1], 10) : 5;
        const multM = /mult\s*=\s*([0-9.]+)/.exec(props);
        const mult = multM ? parseFloat(multM[1]) : 2.0;
        const posM = /pos\s*=\s*\{\s*x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)\s*\}/.exec(props);
        const origRow = posM ? parseInt(posM[2], 10) : 0;
        const gx = origRow % 8;
        const gy = Math.floor(origRow / 8);
        /** @type {string[]} */
        let descLines = [];
        if (key === "bl_small") descLines = ["Opening Ante Blind", "No negative effect"];
        else if (key === "bl_big") descLines = ["Middle Ante Blind", "No negative effect"];
        const sdM = /suit\s*=\s*'([^']+)'/.exec(props);
        const suitDebuff = sdM ? sdM[1] : null;
        const faceDebuff = props.includes("is_face");
        blindsList.push({
            id: key,
            name: enName,
            desc: descLines,
            dollars,
            mult,
            gx,
            gy,
            is_boss: key !== "bl_small" && key !== "bl_big",
            showdown: props.includes("showdown = true"),
            suit_debuff: suitDebuff,
            face_debuff: faceDebuff,
        });
    }

    /** @type {PokerHandItem[]} */
    const pokerHandsData = [
        { id: "Flush Five", name: "Flush Five", chips: 160, mult: 16, l_chips: 50, l_mult: 3 },
        { id: "Flush House", name: "Flush House", chips: 140, mult: 14, l_chips: 40, l_mult: 4 },
        { id: "Five of a Kind", name: "Five of a Kind", chips: 120, mult: 12, l_chips: 35, l_mult: 3 },
        { id: "Straight Flush", name: "Straight Flush", chips: 100, mult: 8, l_chips: 40, l_mult: 4 },
        { id: "Four of a Kind", name: "Four of a Kind", chips: 60, mult: 7, l_chips: 30, l_mult: 3 },
        { id: "Full House", name: "Full House", chips: 40, mult: 4, l_chips: 25, l_mult: 2 },
        { id: "Flush", name: "Flush", chips: 35, mult: 4, l_chips: 15, l_mult: 2 },
        { id: "Straight", name: "Straight", chips: 30, mult: 4, l_chips: 30, l_mult: 3 },
        { id: "Three of a Kind", name: "Three of a Kind", chips: 30, mult: 3, l_chips: 20, l_mult: 2 },
        { id: "Two Pair", name: "Two Pair", chips: 20, mult: 2, l_chips: 20, l_mult: 1 },
        { id: "Pair", name: "Pair", chips: 10, mult: 2, l_chips: 15, l_mult: 1 },
        { id: "High Card", name: "High Card", chips: 5, mult: 1, l_chips: 10, l_mult: 1 },
    ];

    const enLoc = parseLuaLocContent(enText);
    const enUnlock = parseUnlockMap(enText);
    const { names: enChNames, rules: enChRules } = parseChallengeLoc(enText);

    /** @type {Record<string, string>} */
    const unlockCondMap = {};
    for (const rawLine of centersBlock.split(/\r?\n/)) {
        const mUc = /^([jv]_[a-z0-9_]+)\s*=.*unlock_condition\s*=\s*(\{.*?\})\s*[},]/.exec(rawLine.trim());
        if (mUc) unlockCondMap[mUc[1]] = mUc[2];
    }

    /** @type {Record<string, PokerHandItem>} */
    const pokerHandsById = {};
    for (const h of pokerHandsData) {
        pokerHandsById[h.id] = h;
    }

    /** @type {Record<string, { name: string, desc: string[] }>} */
    const customOverrides = {
        bl_small: {
            name: "Small Blind",
            desc: ["Opening Ante Blind", "No negative effect"],
        },
        bl_big: {
            name: "Big Blind",
            desc: ["Middle Ante Blind", "No negative effect"],
        },
        bl_wheel: {
            name: "The Wheel",
            desc: ["1 in 7 cards get", "drawn face down"],
        },
        j_arrowhead: {
            name: "Arrowhead",
            desc: ["Played cards with", "Spade suit give", "+50 Chips when scored"],
        },
        j_onyx_agate: {
            name: "Onyx Agate",
            desc: ["Played cards with", "Club suit give", "+7 Mult when scored"],
        },
        j_glass: {
            name: "Glass Joker",
            desc: ["This Joker gains X0.75 Mult", "for every Glass Card", "that is destroyed"],
        },
        j_drivers_license: {
            name: "Driver's License",
            desc: ["X3 Mult if you have", "at least 16 Enhanced", "cards in your full deck"],
        },
        j_diet_cola: {
            name: "Diet Cola",
            desc: ["Sell this card to", "create a free", "Double Tag"],
        },
        c_cryptid: {
            name: "Cryptid",
            desc: ["Create 2 copies of", "1 selected card", "in your hand"],
        },
    };

    /** @type {Array<[string, GameItemBase[] | PokerHandItem[], string]>} */
    const sections = [
        ["POKER_HANDS", pokerHandsData, ""],
        ["DECKS", decksList, "Back"],
        ["BLINDS", blindsList, "Blind"],
        ["JOKERS", jokersList, "Joker"],
        ["TAROTS", tarotsList, "Tarot"],
        ["PLANETS", planetsList, "Planet"],
        ["SPECTRALS", spectralsList, "Spectral"],
        ["VOUCHERS", vouchersList, "Voucher"],
        ["BOOSTERS", boostersList, "Booster"],
        ["TAGS", tagsList, "Tag"],
        ["STAKES", stakesList, "Stake"],
    ];

    /** @type {string[]} */
    const outParts = [];
    for (const [varName, arr, secType] of sections) {
        if (varName !== "POKER_HANDS") {
            const items = /** @type {GameItemBase[]} */ (arr);
            for (const item of items) {
                const itemId = item.id || "";
                const locId = item.loc_key || itemId;
                if ((varName === "JOKERS" || varName === "VOUCHERS") && enUnlock[itemId]) {
                    const ucStr = unlockCondMap[itemId] || "";
                    item.unlock = resolveUnlockVars(enUnlock[itemId], ucStr);
                }
                if (itemId in customOverrides) {
                    const ov = customOverrides[itemId];
                    item.name = ov.name;
                    item.desc = ov.desc;
                    continue;
                }
                if (varName === "PLANETS") {
                    const ht = item.hand_type || "Pair";
                    const ph = pokerHandsById[ht] || { id: ht, name: ht, chips: 10, mult: 2, l_mult: 1, l_chips: 10 };
                    if (enLoc[itemId] && enLoc[itemId].name) {
                        item.name = enLoc[itemId].name;
                    }
                    item.desc = [`(lvl.1) Level up ${ph.name}`, `+${ph.l_mult} Mult and +${ph.l_chips} Chips`];
                    continue;
                }
                if (itemId === "b_zodiac") {
                    item.name = "Zodiac Deck";
                    item.desc = ["Start run with", "Tarot Merchant, Planet", "Merchant, and Overstock"];
                    continue;
                }
                const cfgItem = item.config || {};
                const varMap = resolveVars(secType, cfgItem, itemId);
                if (secType === "Blind") {
                    varMap["1"] = "Most played hand";
                }
                if (enLoc[locId]) {
                    const { name: enNameLoc, lines: enLines } = enLoc[locId];
                    if (enNameLoc) {
                        item.name = enNameLoc;
                    }
                    if (enLines && enLines.length > 0) {
                        item.desc = applyVars(enLines, varMap);
                    }
                }
            }
        }
        if (arr.length >= 20) {
            const compact = JSON.stringify(arr);
            outParts.push(`export const ${varName} = JSON.parse(${JSON.stringify(compact)});`);
        } else {
            outParts.push(`export const ${varName} = ${JSON.stringify(arr, null, 2)};`);
        }
    }

    const challengeIds = [
        "c_omelette_1",
        "c_city_1",
        "c_rich_1",
        "c_knife_1",
        "c_xray_1",
        "c_mad_world_1",
        "c_luxury_1",
        "c_non_perishable_1",
        "c_medusa_1",
        "c_double_nothing_1",
        "c_typecast_1",
        "c_inflation_1",
        "c_bram_poker_1",
        "c_fragile_1",
        "c_monolith_1",
        "c_blast_off_1",
        "c_five_card_1",
        "c_golden_needle_1",
        "c_cruelty_1",
        "c_jokerless_1",
    ];
    const challengesOut = challengeIds.map((cid) => ({
        id: cid,
        name: enChNames[cid] || cid,
    }));
    outParts.push(`export const CHALLENGES = ${JSON.stringify(challengesOut, null, 2)};`);

    /** @type {Record<string, string[]>} */
    const challengeRulesOut = {};
    for (const rk of Object.keys(enChRules).sort()) {
        challengeRulesOut[rk] = enChRules[rk];
    }
    outParts.push(`export const CHALLENGE_RULES = ${JSON.stringify(challengeRulesOut, null, 2)};`);

    const enhancementsObj = {
        m_bonus: { id: "m_bonus", name: "Bonus Card", gx: 1, gy: 1 },
        m_mult: { id: "m_mult", name: "Mult Card", gx: 2, gy: 1 },
        m_wild: { id: "m_wild", name: "Wild Card", gx: 3, gy: 1 },
        m_glass: { id: "m_glass", name: "Glass Card", gx: 5, gy: 1 },
        m_steel: { id: "m_steel", name: "Steel Card", gx: 6, gy: 1 },
        m_stone: { id: "m_stone", name: "Stone Card", gx: 5, gy: 0 },
        m_gold: { id: "m_gold", name: "Gold Card", gx: 6, gy: 0 },
        m_lucky: { id: "m_lucky", name: "Lucky Card", gx: 4, gy: 1 },
    };
    outParts.push(`export const ENHANCEMENTS = ${JSON.stringify(enhancementsObj, null, 2)};`);
    return outParts.join("\n") + "\n";
}
