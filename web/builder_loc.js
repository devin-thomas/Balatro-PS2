/**
 * @typedef {string | number} LuaPrimitive
 */

/**
 * @typedef {Record<string, LuaPrimitive>} LuaExtraConfig
 */

/**
 * @typedef {Record<string, LuaPrimitive | LuaExtraConfig>} LuaItemConfig
 */

/**
 * @typedef {object} LocEntry
 * @property {string} name
 * @property {string[]} lines
 */

/**
 * Strips Balatro inline formatting tags from a localization line.
 * @param {string} str
 * @returns {string}
 */
function cleanLocLine(str) {
    let noTags = String(str || "").replace(/\{(?:[A-Za-z][^}]*)?\}/g, "");
    noTags = noTags.replace(/\{/g, "(").replace(/\}/g, ")");
    return noTags.replace(/  +/g, " ").trim();
}

/**
 * Parses unlock description lines for Jokers and Vouchers from English Lua localization.
 * @param {string} content
 * @returns {Record<string, string[]>}
 */
export function parseUnlockMap(content) {
    /** @type {Record<string, string[]>} */
    const result = {};
    const entryPat = /^\s{12}([jv]_[a-z0-9_]+)\s*=\s*\{([\s\S]*?)^\s{12}\},/gm;
    let em;
    while ((em = entryPat.exec(content)) !== null) {
        const k = em[1];
        const um = /unlock\s*=\s*\{([\s\S]*?)\r?\n\s+\}/.exec(em[2]);
        if (!um) continue;
        const strPat = /"([^"]*)"/g;
        /** @type {string[]} */
        const lines = [];
        let sm;
        while ((sm = strPat.exec(um[1])) !== null) {
            if (sm[1].includes("#2#")) continue;
            const cl = cleanLocLine(sm[1]);
            if (cl) lines.push(cl);
        }
        if (lines.length > 0 && !(k in result)) {
            result[k] = lines;
        }
    }
    return result;
}

/**
 * Parses challenge names and rule lines from English Lua localization.
 * @param {string} content
 * @returns {{ names: Record<string, string>, rules: Record<string, string[]> }}
 */
export function parseChallengeLoc(content) {
    /** @type {Record<string, string>} */
    const names = {};
    const cm = /challenge_names\s*=\s*\{([\s\S]*?)\r?\n\s*\}/.exec(content);
    if (cm) {
        const np = /(c_[a-z0-9_]+)\s*=\s*"([^"]+)"/g;
        let nm;
        while ((nm = np.exec(cm[1])) !== null) {
            names[nm[1]] = cleanLocLine(nm[2]);
        }
    }
    /** @type {Record<string, string[]>} */
    const rules = {};
    const rm = /v_text\s*=\s*\{([\s\S]*?)\r?\n\s{8}\},/.exec(content);
    if (rm) {
        const rp = /(ch_[cm]_[a-zA-Z0-9_]+)\s*=\s*\{([\s\S]*?)\r?\n\s+\},/g;
        let rl;
        while ((rl = rp.exec(rm[1])) !== null) {
            const rk = rl[1];
            const sp = /"([^"]*)"/g;
            /** @type {string[]} */
            const lines = [];
            let sm;
            while ((sm = sp.exec(rl[2])) !== null) {
                const cl = cleanLocLine(sm[1]);
                if (cl) lines.push(cl);
            }
            if (lines.length > 0) rules[rk] = lines;
        }
    }
    return { names, rules };
}

/**
 * Resolves `#1#` placeholders inside unlock requirement lines.
 * @param {readonly string[]} lines
 * @param {string} ucStr
 * @returns {string[]}
 */
export function resolveUnlockVars(lines, ucStr) {
    if (!lines || lines.length === 0) return [];
    let val = "";
    if (ucStr) {
        const pats = [
            /count\s*=\s*(\d+)/,
            /chips\s*=\s*(\d+)/,
            /n_rounds\s*=\s*(\d+)/,
            /ante\s*=\s*(\d+)/,
            /tarot_count\s*=\s*(\d+)/,
            /planet_count\s*=\s*(\d+)/,
            /extra\s*=\s*(\d+)/,
        ];
        for (const pat of pats) {
            const mm = pat.exec(ucStr);
            if (mm) {
                val = mm[1];
                break;
            }
        }
        if (!val) {
            const sm = /extra\s*=\s*'([^']+)'/.exec(ucStr);
            if (sm) val = sm[1];
        }
    }
    return lines.map((ln) => ln.replace(/#1#/g, val));
}

/**
 * Parses `key = { name = "...", text = { ... } }` localization entries from `en-us.lua`.
 * @param {string} content
 * @returns {Record<string, LocEntry>}
 */
export function parseLuaLocContent(content) {
    /** @type {Record<string, LocEntry>} */
    const result = {};
    const pat =
        /\b([a-z]+_[a-z0-9_]+)\s*=\s*\{\s*name\s*=\s*"([^"]+)"(?:,\s*text\s*=\s*\{((?:\s*"[^"]*"\s*,?)+)\s*\})?/gs;
    let m;
    while ((m = pat.exec(content)) !== null) {
        const k = m[1];
        const name = cleanLocLine(m[2]);
        const tblock = m[3] || "";
        const strPat = /"([^"]*)"/g;
        /** @type {string[]} */
        const lines = [];
        let sm;
        while ((sm = strPat.exec(tblock)) !== null) {
            const cl = cleanLocLine(sm[1]);
            if (cl) lines.push(cl);
        }
        if (!result[k] || (lines.length > 0 && result[k].lines.length === 0)) {
            result[k] = { name, lines };
        }
    }
    return result;
}

/**
 * Parses a scalar Lua number, fraction, or quoted string literal.
 * @param {string} valStr
 * @returns {LuaPrimitive}
 */
export function parseLuaNum(valStr) {
    const s = String(valStr).trim();
    if (s.includes("/")) {
        const parts = s.split("/");
        const a = parseFloat(parts[0]);
        const b = parseFloat(parts[1]);
        if (!isNaN(a) && !isNaN(b) && b !== 0) {
            return Math.round((a / b) * 100) / 100;
        }
    }
    if (/^-?\d+(\.\d+)?$/.test(s)) {
        return s.includes(".") ? parseFloat(s) : parseInt(s, 10);
    }
    return s.replace(/^['"]|['"]$/g, "");
}

/** @type {Record<string, string>} */
const HAND_EN = {
    "Flush Five": "Flush Five",
    "Flush House": "Flush House",
    "Five of a Kind": "Five of a Kind",
    "Straight Flush": "Straight Flush",
    "Four of a Kind": "Four of a Kind",
    "Full House": "Full House",
    Flush: "Flush",
    Straight: "Straight",
    "Three of a Kind": "Three of a Kind",
    "Two Pair": "Two Pair",
    Pair: "Pair",
    "High Card": "High Card",
};

/** @type {Record<string, string>} */
const SUIT_EN = {
    Hearts: "Hearts",
    Diamonds: "Diamonds",
    Spades: "Spades",
    Clubs: "Clubs",
};

/** @type {Record<string, string>} */
const ENH_EN = {
    m_bonus: "Bonus Card",
    m_mult: "Mult Card",
    m_wild: "Wild Card",
    m_glass: "Glass Card",
    m_steel: "Steel Card",
    m_stone: "Stone Card",
    m_gold: "Gold Card",
    m_lucky: "Lucky Card",
};

/**
 * Resolves `#1#..#4#` placeholder values for a Balatro item config.
 * @param {string} cSetType
 * @param {LuaItemConfig} cfgObj
 * @param {string} itemKey
 * @returns {Record<string, string>}
 */
export function resolveVars(cSetType, cfgObj, itemKey) {
    let v1 = "";
    let v2 = "";
    let v3 = "";
    let v4 = "";
    const rawEx = cfgObj && typeof cfgObj === "object" ? cfgObj.extra : undefined;
    const exObj = rawEx && typeof rawEx === "object" ? rawEx : null;

    if (cSetType === "Joker") {
        if ("mult" in cfgObj && typeof cfgObj.mult === "number" && cfgObj.mult > 0) {
            v1 = String(cfgObj.mult);
        } else if ("t_mult" in cfgObj) {
            const handKey = typeof cfgObj.type === "string" ? cfgObj.type : "Pair";
            v1 = String(cfgObj.t_mult);
            v2 = HAND_EN[handKey] || handKey;
        } else if ("t_chips" in cfgObj) {
            const handKey = typeof cfgObj.type === "string" ? cfgObj.type : "Pair";
            v1 = String(cfgObj.t_chips);
            v2 = HAND_EN[handKey] || handKey;
        } else if ("Xmult" in cfgObj && "type" in cfgObj) {
            const handKey = typeof cfgObj.type === "string" ? cfgObj.type : "Pair";
            v1 = String(cfgObj.Xmult);
            v2 = HAND_EN[handKey] || handKey;
        } else if (exObj) {
            if ("s_mult" in exObj) {
                const suitKey = typeof exObj.suit === "string" ? exObj.suit : "Hearts";
                v1 = String(exObj.s_mult);
                v2 = SUIT_EN[suitKey] || "Hearts";
            } else if ("mult" in exObj && "size" in exObj) {
                v1 = String(exObj.mult);
                v2 = String(exObj.size);
            } else if ("mult" in exObj && "d_remaining" in exObj) {
                v1 = String(exObj.mult);
                v2 = String(exObj.d_remaining);
            } else if ("mult" in exObj && "chips" in exObj) {
                v1 = String(exObj.mult);
                v2 = String(exObj.chips);
            } else if ("mult" in exObj && "odds" in exObj) {
                v1 = String(exObj.mult);
                v2 = "1";
                v3 = String(exObj.odds);
            } else if ("Xmult" in exObj && "odds" in exObj) {
                if (itemKey === "j_bloodstone") {
                    v1 = "1";
                    v2 = String(exObj.odds);
                    v3 = String(exObj.Xmult);
                } else {
                    v1 = String(exObj.Xmult);
                    v2 = "1";
                    v3 = String(exObj.odds);
                }
            } else if ("Xmult" in exObj && "every" in exObj) {
                v1 = String(exObj.Xmult);
                v2 = String(Number(exObj.every) + 1);
                v3 = String(exObj.every);
            } else if ("Xmult" in exObj) {
                v1 = String(exObj.Xmult);
            } else if ("xmult" in exObj) {
                v1 = String(exObj.xmult);
                v2 = String(exObj.discards || 23);
                v3 = String(exObj.discards || 23);
                v4 = "1";
            } else if ("chips" in exObj && "chip_mod" in exObj) {
                if (itemKey === "j_castle") {
                    v1 = String(exObj.chip_mod);
                    v2 = SUIT_EN.Spades;
                    v3 = String(exObj.chips);
                } else {
                    v1 = String(exObj.chips);
                    v2 = String(exObj.chip_mod);
                }
            } else if ("chip_mod" in exObj && "h_size" in exObj) {
                v1 = String(exObj.chip_mod);
                v2 = String(exObj.h_size);
            } else if ("h_size" in exObj && "h_mod" in exObj) {
                v1 = String(exObj.h_size);
                v2 = String(exObj.h_mod);
            } else if ("h_size" in exObj && "h_plays" in exObj) {
                v1 = String(exObj.h_size);
                v2 = String(Math.abs(parseInt(String(exObj.h_plays), 10)));
            } else if ("dollars" in exObj && "faces" in exObj) {
                v1 = String(exObj.dollars);
                v2 = String(exObj.faces);
            } else if ("dollars" in exObj && "odds" in exObj) {
                v1 = String(exObj.dollars);
                v2 = "1";
                v3 = String(exObj.odds);
            } else if ("dollars" in exObj && "increase" in exObj) {
                v1 = String(exObj.dollars);
                v2 = String(exObj.increase);
            } else if ("dollars" in exObj && "poker_hand" in exObj) {
                const handKey = typeof exObj.poker_hand === "string" ? exObj.poker_hand : "High Card";
                v1 = String(exObj.dollars);
                v2 = HAND_EN[handKey] || "High Card";
            } else if ("mult" in exObj && "dollars" in exObj) {
                v1 = String(exObj.mult);
                v2 = String(exObj.dollars);
                v3 = "0";
            } else if ("hand_add" in exObj) {
                v1 = String(exObj.hand_add);
                v2 = String(exObj.discard_sub);
                v3 = "0";
            } else if ("poker_hand" in exObj) {
                const handKey = typeof exObj.poker_hand === "string" ? exObj.poker_hand : "Straight Flush";
                v1 = HAND_EN[handKey] || "Straight Flush";
            }
        } else if (rawEx !== undefined && rawEx !== null) {
            if (["j_8_ball", "j_space", "j_business", "j_hallucination"].includes(itemKey)) {
                v1 = "1";
                v2 = String(rawEx);
            } else if (itemKey === "j_blackboard") {
                v1 = String(rawEx);
                v2 = SUIT_EN.Spades;
                v3 = SUIT_EN.Clubs;
            } else if (itemKey === "j_trousers") {
                v1 = String(rawEx);
                v2 = HAND_EN["Two Pair"];
                v3 = "0";
            } else if (itemKey === "j_ancient") {
                v1 = String(rawEx);
                v2 = SUIT_EN.Spades;
            } else if (itemKey === "j_mail") {
                v1 = String(rawEx);
                v2 = "Ace";
            } else if (itemKey === "j_idol") {
                v1 = String(rawEx);
                v2 = "Ace";
                v3 = SUIT_EN.Spades;
            } else if (itemKey === "j_ramen") {
                v1 = String(cfgObj.Xmult || 2);
                v2 = String(rawEx);
            } else if (itemKey === "j_popcorn") {
                v1 = String(cfgObj.mult || 20);
                v2 = String(rawEx);
            } else if (
                [
                    "j_constellation",
                    "j_vampire",
                    "j_hologram",
                    "j_obelisk",
                    "j_lucky_cat",
                    "j_glass",
                    "j_campfire",
                    "j_throwback",
                    "j_hit_the_road",
                    "j_madness",
                    "j_steel_joker",
                    "j_caino",
                ].includes(itemKey)
            ) {
                v1 = String(rawEx);
                v2 = String(cfgObj.Xmult || 1);
            } else {
                v1 = String(rawEx);
                v2 = "0";
                v3 = "0";
            }
        } else if ("h_size" in cfgObj) {
            v1 = String(cfgObj.d_size || cfgObj.h_size);
            v2 = String(cfgObj.h_size);
        } else if ("d_size" in cfgObj) {
            v1 = String(cfgObj.d_size);
        } else {
            v1 = "1";
            v2 = "0";
        }
    } else if (cSetType === "Tarot" || cSetType === "Spectral") {
        if ("max_highlighted" in cfgObj) {
            v1 = String(cfgObj.max_highlighted);
            const modC = typeof cfgObj.mod_conv === "string" ? cfgObj.mod_conv : "";
            if (modC in ENH_EN) v2 = ENH_EN[modC];
            else if ("suit_conv" in cfgObj) {
                const suitKey = String(cfgObj.suit_conv);
                v2 = SUIT_EN[suitKey] || suitKey;
            } else if ("extra" in cfgObj) v2 = String(cfgObj.extra);
        } else if ("planets" in cfgObj) {
            v1 = String(cfgObj.planets);
        } else if ("tarots" in cfgObj) {
            v1 = String(cfgObj.tarots);
        } else if (exObj) {
            v1 = String(exObj.destroy || 5);
            v2 = String(exObj.dollars || 20);
        } else if (rawEx !== undefined && rawEx !== null) {
            if (itemKey === "c_wheel_of_fortune") {
                v1 = "1";
                v2 = String(rawEx);
            } else {
                v1 = String(rawEx);
            }
        }
    } else if (cSetType === "Voucher") {
        v1 = String(cfgObj.extra_disp || cfgObj.extra || 1);
    } else if (cSetType === "Back") {
        if (itemKey === "b_black") {
            v1 = "1";
            v2 = "1";
        } else if (itemKey === "b_blue" || itemKey === "b_red") {
            v1 = "1";
        } else if (itemKey === "b_yellow") {
            v1 = "10";
        } else if (itemKey === "b_green") {
            v1 = "2";
            v2 = "1";
        } else if (itemKey === "b_painted") {
            v1 = "2";
            v2 = "-1";
        } else if (itemKey === "b_plasma") {
            v1 = "2";
        } else if (itemKey === "b_magic") {
            v1 = "Crystal Ball";
            v2 = "The Fool";
        } else if (itemKey === "b_nebula") {
            v1 = "Telescope";
            v2 = "-1";
        } else if (itemKey === "b_anaglyph") {
            v1 = "Double Tag";
        }
    } else if (cSetType === "Booster") {
        v1 = String(cfgObj.choose || 1);
        v2 = String(cfgObj.extra || 3);
    } else if (cSetType === "Tag") {
        if (itemKey === "tag_orbital") {
            v1 = "Poker Hand";
            v2 = "3";
        } else if (itemKey === "tag_juggle") {
            v1 = "3";
        } else if (itemKey === "tag_investment") {
            v1 = "25";
        } else if (itemKey === "tag_economy") {
            v1 = "40";
        } else if (itemKey === "tag_skip") {
            v1 = "5";
            v2 = "0";
        } else if (itemKey === "tag_top_up") {
            v1 = "2";
        } else {
            v1 = "1";
            v2 = "0";
        }
    }
    return { 1: v1, 2: v2, 3: v3, 4: v4 };
}

/**
 * Substitutes `#n#` placeholders into localization lines.
 * @param {readonly string[]} linesList
 * @param {Record<string, string>} vmap
 * @returns {string[]}
 */
export function applyVars(linesList, vmap) {
    return (linesList || [])
        .map((ln) => {
            let out = ln;
            for (const [pk, pv] of Object.entries(vmap)) {
                out = out.replaceAll(`#${pk}#`, pv);
            }
            return out.replace(/#\d+#/g, "1");
        })
        .filter(Boolean);
}
